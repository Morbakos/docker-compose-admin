//! Docker CLI invocation: argument building, blocking and streaming execution.

use super::{ActiveOperation, active_operations, discovery::ComposeProject, status::watched_service_names};
use crate::app_error::AppError;
use crate::process_output::forward_process_output;
use serde_json::Value;
use std::{
    path::Path,
    process::{Child, Command, Output, Stdio},
    sync::{
        Arc, Mutex,
        atomic::{AtomicBool, Ordering},
    },
    thread,
    time::Duration,
};

pub(super) fn compose_base_args(project: &ComposeProject) -> Vec<String> {
    let mut args = vec!["compose".to_string()];

    // Resolve .env from the selected repository root, not from the
    // desktop app's working directory or a nested Compose file directory.
    let relative_depth = if project.relative_directory == "." {
        0
    } else {
        Path::new(&project.relative_directory).components().count()
    };
    let project_root = Path::new(&project.directory)
        .ancestors()
        .nth(relative_depth)
        .unwrap_or_else(|| Path::new(&project.directory));
    let env_file = project_root.join(".env");
    if env_file.is_file() {
        args.push("--env-file".to_string());
        args.push(env_file.to_string_lossy().to_string());
    }

    args.extend(["--project-directory".to_string(), project.directory.clone()]);

    for file in &project.compose_files {
        args.push("--file".to_string());
        args.push(file.clone());
    }

    args
}

pub(super) fn run_docker(args: &[String]) -> Result<Output, crate::app_error::AppError> {
    let output = Command::new("docker")
        .args(args)
        .output()
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                "Docker CLI introuvable. Installez Docker Desktop ou Docker Engine et vérifiez que « docker » est disponible dans le PATH.".to_string()
            } else {
                format!("Impossible de lancer Docker : {error}")
            }
        })?;

    if !output.status.success() {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        let stdout = String::from_utf8_lossy(&output.stdout).trim().to_string();
        let details = if stderr.is_empty() { stdout } else { stderr };

        return Err(AppError::from(if details.is_empty() {
            format!(
                "Docker a quitté avec le code {}.",
                output.status.code().unwrap_or(-1)
            )
        } else {
            details
        }));
    }

    Ok(output)
}

pub(super) fn purge_compose_images(
    project: &ComposeProject,
    app: tauri::AppHandle,
) -> Result<String, crate::app_error::AppError> {
    if project.status == "running" {
        return Err("Arrêtez l’environnement avant de purger ses images.".into());
    }

    let mut args = compose_base_args(project);
    args.extend(["down".to_string(), "--rmi".to_string(), "all".to_string()]);
    run_docker_streaming(&args, app, project.directory.clone(), "purge")
}

#[cfg(unix)]
pub(super) fn terminate_process_tree(child: &mut Child) -> Result<(), String> {
    let process_group = format!("-{}", child.id());
    let status = Command::new("kill")
        .arg("-TERM")
        .arg("--")
        .arg(process_group)
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|error| format!("Impossible d'interrompre le groupe Docker : {error}"))?;
    if status.success() {
        Ok(())
    } else {
        child
            .kill()
            .map_err(|error| format!("Impossible d'interrompre Docker : {error}"))
    }
}

#[cfg(windows)]
pub(super) fn terminate_process_tree(child: &mut Child) -> Result<(), String> {
    let status = Command::new("taskkill")
        .args(["/PID", &child.id().to_string(), "/T", "/F"])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map_err(|error| format!("Impossible d'interrompre l'arborescence Docker : {error}"))?;
    if status.success() {
        Ok(())
    } else {
        child
            .kill()
            .map_err(|error| format!("Impossible d'interrompre Docker : {error}"))
    }
}

pub(super) fn run_docker_streaming(
    args: &[String],
    app: tauri::AppHandle,
    project_directory: String,
    operation: &str,
) -> Result<String, crate::app_error::AppError> {
    {
        let active = active_operations()
            .lock()
            .map_err(|_| "Gestionnaire des opérations indisponible.".to_string())?;
        if active.contains_key(&project_directory) {
            return Err("Une opération est déjà en cours pour ce projet.".into());
        }
    }

    let mut command = Command::new("docker");
    command
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .env("BUILDKIT_PROGRESS", "plain");
    #[cfg(unix)]
    {
        use std::os::unix::process::CommandExt;
        command.process_group(0);
    }
    let mut child = command
        .spawn()
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                "Docker CLI introuvable. Installez Docker Desktop ou Docker Engine et vérifiez que « docker » est disponible dans le PATH.".to_string()
            } else {
                format!("Impossible de démarrer Docker : {error}")
            }
        })?;

    let stdout = child.stdout.take().map(|reader| {
        forward_process_output(
            reader,
            app.clone(),
            project_directory.clone(),
            "action",
            Some(operation.to_string()),
            "stdout",
        )
    });
    let stderr = child.stderr.take().map(|reader| {
        forward_process_output(
            reader,
            app,
            project_directory.clone(),
            "action",
            Some(operation.to_string()),
            "stderr",
        )
    });

    let child = Arc::new(Mutex::new(child));
    let cancelled = Arc::new(AtomicBool::new(false));
    {
        let mut active = active_operations()
            .lock()
            .map_err(|_| "Gestionnaire des opérations indisponible.".to_string())?;
        if active.contains_key(&project_directory) {
            if let Ok(mut process) = child.lock() {
                let _ = terminate_process_tree(&mut process);
                let _ = process.wait();
            }
            return Err("Une opération est déjà en cours pour ce projet.".into());
        }
        active.insert(
            project_directory.clone(),
            ActiveOperation {
                child: Arc::clone(&child),
                cancelled: Arc::clone(&cancelled),
            },
        );
    }

    let status = loop {
        if cancelled.load(Ordering::Acquire) {
            if let Ok(mut process) = child.lock() {
                let _ = process.wait();
            }
            break None;
        }
        let result = child
            .lock()
            .map_err(|_| "Suivi du processus Docker indisponible.".to_string())?
            .try_wait()
            .map_err(|error| format!("Impossible de suivre Docker : {error}"))?;
        if let Some(status) = result {
            break Some(status);
        }
        thread::sleep(Duration::from_millis(100));
    };

    if let Ok(mut active) = active_operations().lock() {
        active.remove(&project_directory);
    }

    let mut output_lines = Vec::new();
    for handle in [stdout, stderr].into_iter().flatten() {
        if let Ok(mut lines) = handle.join() {
            output_lines.append(&mut lines);
        }
    }

    if cancelled.load(Ordering::Acquire) {
        return Err("Opération annulée.".into());
    }
    let status =
        status.ok_or_else(|| AppError::from("Le processus Docker s'est arrêté sans résultat."))?;
    if !status.success() {
        let details = output_lines.join("\n");
        return Err(AppError::from(if details.trim().is_empty() {
            format!(
                "Docker a quitté avec le code {}.",
                status.code().unwrap_or(-1)
            )
        } else {
            details
        }));
    }

    // Successful command output is already available in the live console.
    // Keep the command result short so it can be used as a user-facing notice.
    Ok(String::new())
}

pub(crate) fn compose_services(
    project: &ComposeProject,
) -> Result<Vec<String>, crate::app_error::AppError> {
    let mut args = compose_base_args(project);
    args.extend(["config".to_string(), "--services".to_string()]);
    let output = run_docker(&args)?;
    let text = String::from_utf8_lossy(&output.stdout);
    let mut services: Vec<String> = text
        .lines()
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(str::to_string)
        .collect();
    services.sort();
    services.dedup();
    Ok(services)
}

pub(crate) fn compose_watch_services(
    project: &ComposeProject,
) -> Result<Vec<String>, crate::app_error::AppError> {
    let mut args = compose_base_args(project);
    args.extend([
        "config".to_string(),
        "--format".to_string(),
        "json".to_string(),
    ]);
    let output = run_docker(&args)?;
    let config: Value = serde_json::from_slice(&output.stdout)
        .map_err(|error| format!("Configuration Compose JSON invalide : {error}"))?;
    Ok(watched_service_names(&config))
}

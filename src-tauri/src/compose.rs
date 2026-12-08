use crate::process_output::forward_process_output;
use std::{
    collections::{BTreeMap, BTreeSet},
    path::PathBuf,
    process::{Child, Command, Stdio},
    sync::{
        Arc, Mutex, OnceLock,
        atomic::{AtomicBool, Ordering},
    },
};

mod containers;
mod discovery;
mod runner;
mod status;

pub use self::containers::ComposeContainer;
pub use self::discovery::ComposeProject;
pub(crate) use self::runner::{compose_services, compose_watch_services};

use self::containers::container_list;
use self::discovery::{collect_compose_files, declared_project_name, sort_compose_files};
use self::runner::{
    compose_base_args, purge_compose_images, run_docker, run_docker_streaming, terminate_process_tree,
};
use self::status::project_status;

static WATCH_PROCESSES: OnceLock<Mutex<BTreeMap<String, Child>>> = OnceLock::new();
static LOG_PROCESSES: OnceLock<Mutex<BTreeMap<String, Child>>> = OnceLock::new();

struct ActiveOperation {
    child: Arc<Mutex<Child>>,
    cancelled: Arc<AtomicBool>,
}

static ACTIVE_OPERATIONS: OnceLock<Mutex<BTreeMap<String, ActiveOperation>>> = OnceLock::new();

fn active_operations() -> &'static Mutex<BTreeMap<String, ActiveOperation>> {
    ACTIVE_OPERATIONS.get_or_init(|| Mutex::new(BTreeMap::new()))
}

fn watch_processes() -> &'static Mutex<BTreeMap<String, Child>> {
    WATCH_PROCESSES.get_or_init(|| Mutex::new(BTreeMap::new()))
}

fn log_processes() -> &'static Mutex<BTreeMap<String, Child>> {
    LOG_PROCESSES.get_or_init(|| Mutex::new(BTreeMap::new()))
}

fn stop_log_process(directory: &str) {
    if let Ok(mut processes) = log_processes().lock() {
        if let Some(mut child) = processes.remove(directory) {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn stop_watch_process(directory: &str) {
    if let Ok(mut processes) = watch_processes().lock() {
        if let Some(mut child) = processes.remove(directory) {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn validate_selected_services(
    project: &ComposeProject,
    selected_services: &[String],
    required: bool,
) -> Result<Vec<String>, crate::app_error::AppError> {
    if selected_services.is_empty() {
        return if required {
            Err("Sélectionnez au moins un service.".into())
        } else {
            Ok(Vec::new())
        };
    }

    let available: BTreeSet<&str> = project.services.iter().map(String::as_str).collect();
    if selected_services
        .iter()
        .any(|service| !available.contains(service.as_str()))
    {
        return Err("La sélection contient un service inconnu pour ce projet.".into());
    }

    let mut unique = BTreeSet::new();
    Ok(selected_services
        .iter()
        .filter(|service| unique.insert(service.as_str()))
        .cloned()
        .collect())
}

fn start_watch_process(
    project: &ComposeProject,
    selected_services: &[String],
    app: tauri::AppHandle,
) -> Result<String, crate::app_error::AppError> {
    stop_watch_process(&project.directory);
    let mut args = compose_base_args(project);
    args.extend([
        "up".to_string(),
        "--build".to_string(),
        "--watch".to_string(),
    ]);
    args.extend(selected_services.iter().cloned());
    let mut child = Command::new("docker")
        .args(&args)
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
		.env("BUILDKIT_PROGRESS", "plain")
        .spawn()
        .map_err(|error| {
            if error.kind() == std::io::ErrorKind::NotFound {
                "Docker CLI introuvable. Installez Docker Desktop ou Docker Engine et vérifiez que « docker » est disponible dans le PATH.".to_string()
            } else {
                format!("Impossible de démarrer Docker Compose Watch : {error}")
            }
        })?;

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();
    let project_directory = project.directory.clone();

    // Lecture de stdout et stderr
    // Et "forward" de ces logs vers le front
    if let Some(stdout) = stdout {
        forward_process_output(
            stdout,
            app.clone(),
            project_directory.clone(),
            "watch",
            None,
            "stdout",
        );
    }

    if let Some(stderr) = stderr {
        forward_process_output(
            stderr,
            app.clone(),
            project_directory.clone(),
            "watch",
            None,
            "stderr",
        );
    }

    watch_processes()
        .lock()
        .map_err(|_| "Gestionnaire de surveillance indisponible.".to_string())?
        .insert(project.directory.clone(), child);
    Ok("Environnement démarré avec la synchronisation automatique du code.".to_string())
}




pub fn scan_directory(
    root_directory: &str,
) -> Result<Vec<ComposeProject>, crate::app_error::AppError> {
    let root = PathBuf::from(root_directory)
        .canonicalize()
        .map_err(|error| format!("Dossier inaccessible : {error}"))?;

    if !root.is_dir() {
        return Err("Le chemin sélectionné n'est pas un dossier.".into());
    }

    let mut compose_files = Vec::new();
    collect_compose_files(&root, 0, &mut compose_files)?;
    let mut by_directory: BTreeMap<PathBuf, Vec<PathBuf>> = BTreeMap::new();

    for file in compose_files {
        if let Some(parent) = file.parent() {
            by_directory
                .entry(parent.to_path_buf())
                .or_default()
                .push(file);
        }
    }

    let mut projects = Vec::new();

    for (directory, files) in by_directory {
        let mut files = files;
        sort_compose_files(&mut files);
        let directory_name = directory
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("compose-project");
        let name = declared_project_name(&files).unwrap_or_else(|| directory_name.to_string());

        let relative_directory = directory
            .strip_prefix(&root)
            .map(|path| {
                if path.as_os_str().is_empty() {
                    ".".to_string()
                } else {
                    path.to_string_lossy().to_string()
                }
            })
            .unwrap_or_else(|_| ".".to_string());

        let mut project = ComposeProject {
            name,
            directory: directory.to_string_lossy().to_string(),
            relative_directory,
            compose_files: files
                .iter()
                .map(|file| file.to_string_lossy().to_string())
                .collect(),
            available_compose_files: files
                .iter()
                .map(|file| file.to_string_lossy().to_string())
                .collect(),
            services: Vec::new(),
            status: "unknown".to_string(),
            root_directory: root.to_string_lossy().to_string(),
            selected_services: Vec::new(),
            watch_services: Vec::new(),
            accessible: true,
        };

        project.services = compose_services(&project).unwrap_or_default();
        project.watch_services = compose_watch_services(&project).unwrap_or_default();
        project.selected_services = project.services.clone();
        project.status = project_status(&project);
        projects.push(project);
    }

    projects.sort_by(|left, right| left.name.to_lowercase().cmp(&right.name.to_lowercase()));
    Ok(projects)
}

fn resolve_project(
    app: &tauri::AppHandle,
    root_directory: &str,
    project_directory: &str,
) -> Result<ComposeProject, crate::app_error::AppError> {
    let root = PathBuf::from(root_directory)
        .canonicalize()
        .map_err(|error| format!("Dossier racine inaccessible : {error}"))?;
    let selected = PathBuf::from(project_directory)
        .canonicalize()
        .map_err(|error| format!("Projet introuvable : {error}"))?;

    if !selected.starts_with(&root) || !selected.is_dir() {
        return Err("Le projet sélectionné est en dehors du dossier autorisé.".into());
    }

    crate::project_manager::resolve_registered_project(
        app,
        root.to_string_lossy().as_ref(),
        selected.to_string_lossy().as_ref(),
    )
}

#[tauri::command]
#[specta::specta]
pub async fn pick_compose_directory(
    app: tauri::AppHandle,
) -> Result<Option<String>, crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        use tauri_plugin_dialog::DialogExt;

        app.dialog()
            .file()
            .blocking_pick_folder()
            .map(|path| {
                path.into_path()
                    .map(|path| path.to_string_lossy().to_string())
                    .map_err(|error| format!("Chemin sélectionné invalide : {error}"))
            })
            .transpose()
    })
    .await
    .map_err(|error| {
        crate::app_error::AppError::from(format!("Le sélecteur de dossier a échoué : {error}"))
    })?
    .map_err(crate::app_error::AppError::from)
}

#[tauri::command]
#[specta::specta]
pub async fn scan_compose_directory(
    root_directory: String,
) -> Result<Vec<ComposeProject>, crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || scan_directory(&root_directory))
        .await
        .map_err(|error| format!("L'analyse du dossier a échoué : {error}"))?
}

#[tauri::command]
#[specta::specta]
pub async fn run_compose_action(
    app: tauri::AppHandle,
    root_directory: String,
    project_directory: String,
    action: String,
    services: Vec<String>,
) -> Result<String, crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        let project = resolve_project(&app, &root_directory, &project_directory)?;
        let selected_services = validate_selected_services(
            &project,
            &services,
            action == "start" || action == "restart" || action == "build",
        )?;
        match action.as_str() {
            "start" | "restart" => start_watch_process(&project, &selected_services, app),
            "stop" => {
                stop_watch_process(&project.directory);
                let mut args = compose_base_args(&project);
                args.push("stop".to_string());
                args.extend(selected_services);
                run_docker_streaming(&args, app.clone(), project.directory.clone(), "stop")
            }
            "pull" => {
                let mut args = compose_base_args(&project);
                args.push("pull".to_string());
                args.extend(selected_services);
                run_docker_streaming(&args, app.clone(), project.directory.clone(), "pull")
            }
            "build" => {
                let mut args = compose_base_args(&project);
                args.push("build".to_string());
                args.extend(selected_services);
                run_docker_streaming(&args, app.clone(), project.directory.clone(), "build")
            }
            "purge" => purge_compose_images(&project, app.clone()),
            _ => Err("Action non autorisée.".into()),
        }
    })
    .await
    .map_err(|error| format!("L'action Docker a échoué : {error}"))?
}

#[tauri::command]
#[specta::specta]
pub async fn cancel_compose_operation(
    project_directory: String,
) -> Result<(), crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        if project_directory.trim().is_empty() {
            return Err("Répertoire de projet invalide.".into());
        }

        let active = active_operations()
            .lock()
            .map_err(|_| "Gestionnaire des opérations indisponible.".to_string())?;
        let Some(operation) = active.get(&project_directory) else {
            return Err("Aucune opération annulable n'est en cours pour ce projet.".into());
        };

        let mut child = operation
            .child
            .lock()
            .map_err(|_| "Processus Docker indisponible pour l'annulation.".to_string())?;
        if child
            .try_wait()
            .map_err(|error| format!("Impossible de vérifier l'état de Docker : {error}"))?
            .is_some()
        {
            return Err("L'opération est déjà terminée.".into());
        }

        operation.cancelled.store(true, Ordering::Release);
        terminate_process_tree(&mut child).map_err(crate::app_error::AppError::from)?;
        Ok(())
    })
    .await
    .map_err(|error| format!("Annulation de l'opération impossible : {error}"))?
}

#[tauri::command]
#[specta::specta]
pub async fn start_compose_logs(
    app: tauri::AppHandle,
    root_directory: String,
    project_directory: String,
) -> Result<(), crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        let project = resolve_project(&app, &root_directory, &project_directory)?;
        stop_log_process(&project.directory);

        let mut args = compose_base_args(&project);
        args.extend([
            "logs".to_string(),
            "--follow".to_string(),
            "--tail".to_string(),
            "250".to_string(),
            "--no-color".to_string(),
            "--timestamps".to_string(),
        ]);

        let mut child = Command::new("docker")
            .args(&args)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped())
            .spawn()
            .map_err(|error| {
                if error.kind() == std::io::ErrorKind::NotFound {
                    "Docker CLI introuvable. Vérifiez que Docker est installé et accessible depuis le PATH."
                        .to_string()
                } else {
                    format!("Impossible de démarrer le flux des logs : {error}")
                }
            })?;

        let stdout = child.stdout.take();
        let stderr = child.stderr.take();
        let directory = project.directory.clone();

        if let Some(stdout) = stdout {
            forward_process_output(
                stdout,
                app.clone(),
                directory.clone(),
                "container",
                None,
                "stdout",
            );
        }
        if let Some(stderr) = stderr {
            forward_process_output(
                stderr,
                app.clone(),
                directory.clone(),
                "container",
                None,
                "stderr",
            );
        }

        log_processes()
            .lock()
            .map_err(|_| "Gestionnaire des flux de logs indisponible.".to_string())?
            .insert(directory, child);

        Ok(())
    })
    .await
    .map_err(|error| format!("Démarrage du flux des logs impossible : {error}"))?
}

#[tauri::command]
#[specta::specta]
pub async fn stop_compose_logs(
    project_directory: String,
) -> Result<(), crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        if project_directory.trim().is_empty() {
            return Err("Répertoire de projet invalide.".into());
        }

        stop_log_process(&project_directory);
        Ok(())
    })
    .await
    .map_err(|error| format!("Arrêt du flux des logs impossible : {error}"))?
}


#[tauri::command]
#[specta::specta]
pub async fn get_compose_containers(
    app: tauri::AppHandle,
    root_directory: String,
    project_directory: String,
) -> Result<Vec<ComposeContainer>, crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        container_list(&app, &root_directory, &project_directory)
    })
    .await
    .map_err(|e| format!("Récupération des containers impossible : {e}"))?
}

#[tauri::command]
#[specta::specta]
pub async fn run_compose_service_action(
    app: tauri::AppHandle,
    root_directory: String,
    project_directory: String,
    service: String,
    action: String,
) -> Result<String, crate::app_error::AppError> {
    tauri::async_runtime::spawn_blocking(move || {
        if service.is_empty()
            || !service
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || matches!(c, '_' | '-' | '.'))
        {
            return Err("Nom de service invalide.".into());
        }
        let project = resolve_project(&app, &root_directory, &project_directory)?;
        let verb = match action.as_str() {
            "start" => "start",
            "stop" => "stop",
            "restart" => "restart",
            _ => return Err("Action de service non autorisée.".into()),
        };
        let mut args = compose_base_args(&project);
        args.extend([verb.to_string(), service]);
        run_docker_streaming(
            &args,
            app.clone(),
            project.directory.clone(),
            &format!("service_{verb}"),
        )
    })
    .await
    .map_err(|e| format!("Action service échouée : {e}"))?
}

#[tauri::command]
#[specta::specta]
pub fn list_all_compose_stacks(_app: tauri::AppHandle) -> Result<String, String> {
    let args: Vec<String> = vec!["compose".to_string(), "ps".to_string()];

    let result = run_docker(&args)
        .map(|res| String::from_utf8_lossy(&res.stdout).to_string())
        .map_err(|error| format!("Impossible de lister les stacks Compose : {error}"))?;

    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::{
        ComposeProject,
        containers::parse_port_list,
        discovery::{is_compose_file_name, is_ignored_directory},
        status::{project_status_from_output, watched_service_names},
        validate_selected_services,
    };
    use serde_json::json;

    fn project() -> ComposeProject {
        ComposeProject {
            name: "example".into(),
            directory: "/tmp/example".into(),
            relative_directory: ".".into(),
            compose_files: vec!["/tmp/example/compose.yaml".into()],
            available_compose_files: vec!["/tmp/example/compose.yaml".into()],
            services: vec!["api".into(), "worker".into()],
            watch_services: Vec::new(),
            status: "stopped".into(),
            root_directory: "/tmp/example".into(),
            selected_services: vec!["api".into()],
            accessible: true,
        }
    }

    #[test]
    fn recognizes_supported_compose_yaml_names() {
        for file in [
            "compose.yaml",
            "compose.yml",
            "docker-compose.yaml",
            "docker-compose.yml",
            "compose.override.yaml",
            "docker-compose.prod.yml",
        ] {
            assert!(is_compose_file_name(file), "{file} should be recognized");
        }
    }

    #[test]
    fn ignores_non_compose_and_non_yaml_files() {
        for file in [
            "config.yaml",
            "compose.yaml.example",
            "docker-compose.json",
            "compose.txt",
            "my-compose.yaml",
        ] {
            assert!(!is_compose_file_name(file), "{file} should be ignored");
        }
    }

    #[test]
    fn skips_generated_and_dependency_directories() {
        assert!(is_ignored_directory("node_modules"));
        assert!(is_ignored_directory(".git"));
        assert!(is_ignored_directory("target"));
        assert!(!is_ignored_directory("my-app"));
    }

    #[test]
    fn validates_required_optional_and_duplicate_service_selections() {
        let project = project();
        assert_eq!(
            validate_selected_services(&project, &[], false).unwrap(),
            Vec::<String>::new()
        );
        assert!(validate_selected_services(&project, &[], true).is_err());
        assert_eq!(
            validate_selected_services(
                &project,
                &["api".into(), "api".into(), "worker".into()],
                true
            )
            .unwrap(),
            vec!["api".to_string(), "worker".to_string()]
        );
        assert!(validate_selected_services(&project, &["unknown".into()], false).is_err());
    }

    #[test]
    fn extracts_only_services_with_non_empty_watch_rules() {
        let config = json!({
            "services": {
                "web": { "develop": { "watch": [{ "action": "sync" }] } },
                "api": { "develop": { "watch": [] } },
                "worker": { "develop": { "watch": [{ "action": "rebuild" }] } },
                "db": {}
            }
        });
        assert_eq!(watched_service_names(&config), vec!["web", "worker"]);
        assert!(watched_service_names(&json!({ "services": [] })).is_empty());
    }

    #[test]
    fn determines_project_status_from_compose_json_output() {
        assert_eq!(project_status_from_output(""), "stopped");
        assert_eq!(
            project_status_from_output(r#"[{"State":"running"},{"State":"exited"}]"#),
            "running"
        );
        assert_eq!(
            project_status_from_output(r#"{"Status":"Up 2 minutes"}"#),
            "running"
        );
        assert_eq!(
            project_status_from_output("{\"State\":\"exited\"}\n{\"State\":\"created\"}"),
            "stopped"
        );
        assert_eq!(project_status_from_output("not json"), "unknown");
    }

    #[test]
    fn parses_container_ports_from_string_and_publisher_objects() {
        assert_eq!(
            parse_port_list(&json!({ "Ports": "8080:80/tcp, 5353:53/udp" })),
            vec!["8080:80/tcp", "5353:53/udp"]
        );
        assert_eq!(
            parse_port_list(&json!({ "Publishers": [
                { "PublishedPort": 8081, "TargetPort": 80, "Protocol": "tcp" },
                { "TargetPort": 53, "Protocol": "udp" }
            ] })),
            vec!["8081:80/tcp", "53/udp"]
        );
        assert!(parse_port_list(&json!({})).is_empty());
    }
}

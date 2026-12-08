//! Compose file discovery and project scanning helpers.

use serde::{Deserialize, Serialize};
use std::{
    fs,
    path::{Path, PathBuf},
};

pub(super) const MAX_SCAN_DEPTH: usize = 16;
pub(super) const MAX_COMPOSE_FILES: usize = 500;

#[derive(Debug, Clone, Serialize, Deserialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ComposeProject {
    pub name: String,
    pub directory: String,
    pub relative_directory: String,
    pub compose_files: Vec<String>,
    pub available_compose_files: Vec<String>,
    pub services: Vec<String>,
    pub watch_services: Vec<String>,
    pub status: String,
    pub root_directory: String,
    pub selected_services: Vec<String>,
    pub accessible: bool,
}

pub(super) fn is_compose_file_name(file_name: &str) -> bool {
    let name = file_name.to_ascii_lowercase();
    let yaml_extension = name.ends_with(".yml") || name.ends_with(".yaml");

    if !yaml_extension {
        return false;
    }

    let stem = name
        .strip_suffix(".yaml")
        .or_else(|| name.strip_suffix(".yml"))
        .unwrap_or(&name);

    stem == "compose"
        || stem == "docker-compose"
        || stem.starts_with("compose.")
        || stem.starts_with("docker-compose.")
}

pub(super) fn is_ignored_directory(name: &str) -> bool {
    matches!(
        name,
        ".git"
            | ".hg"
            | ".svn"
            | "node_modules"
            | "target"
            | "dist"
            | "vendor"
            | ".venv"
            | "venv"
            | ".idea"
            | ".angular"
    )
}

pub(super) fn collect_compose_files(
    directory: &Path,
    depth: usize,
    files: &mut Vec<PathBuf>,
) -> Result<(), crate::app_error::AppError> {
    if depth > MAX_SCAN_DEPTH || files.len() >= MAX_COMPOSE_FILES {
        return Ok(());
    }

    let entries = fs::read_dir(directory)
        .map_err(|error| format!("Impossible de lire « {} » : {error}", directory.display()))?;

    for entry in entries.flatten() {
        if files.len() >= MAX_COMPOSE_FILES {
            break;
        }

        let path = entry.path();
        let file_type = match entry.file_type() {
            Ok(file_type) => file_type,
            Err(_) => continue,
        };

        if file_type.is_symlink() {
            continue;
        }

        if file_type.is_dir() {
            let name = entry.file_name();
            if name.to_str().is_some_and(is_ignored_directory) {
                continue;
            }
            collect_compose_files(&path, depth + 1, files)?;
        } else if file_type.is_file()
            && entry.file_name().to_str().is_some_and(is_compose_file_name)
        {
            files.push(path);
        }
    }

    Ok(())
}

pub(super) fn compose_file_order(path: &Path) -> (u8, String) {
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();

    let priority = match name.as_str() {
        "compose.yaml" => 0,
        "compose.yml" => 1,
        "docker-compose.yaml" => 2,
        "docker-compose.yml" => 3,
        _ if name.contains(".override.") => 5,
        _ => 4,
    };

    (priority, name)
}

pub(super) fn sort_compose_files(files: &mut [PathBuf]) {
    files.sort_by_key(|file| compose_file_order(file));
}

pub(super) fn declared_project_name(files: &[PathBuf]) -> Option<String> {
    let first_file = files.first()?;
    let contents = fs::read_to_string(first_file).ok()?;

    for line in contents.lines() {
        if line.starts_with("name:") {
            let value = line
                .trim_start_matches("name:")
                .split('#')
                .next()
                .unwrap_or_default()
                .trim()
                .trim_matches('"')
                .trim_matches('\'');
            if !value.is_empty() {
                return Some(value.to_string());
            }
        }
    }

    None
}

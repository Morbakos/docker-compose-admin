//! Container listing for a Compose project.

use super::{
    resolve_project,
    runner::{compose_base_args, run_docker},
};
use serde::Serialize;
use serde_json::Value;
use std::{collections::BTreeMap, process::Command};

#[derive(Debug, Clone, Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct ComposeContainer {
    pub id: String,
    pub name: String,
    pub service: String,
    pub state: String,
    pub status: String,
    pub ports: Vec<String>,
    pub cpu: Option<String>,
    pub memory: Option<String>,
}

pub(super) fn parse_port_list(row: &Value) -> Vec<String> {
    let Some(publishers) = row.get("Publishers").or_else(|| row.get("Ports")) else {
        return Vec::new();
    };
    if let Some(text) = publishers.as_str() {
        return text
            .split(',')
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .collect();
    }
    publishers
        .as_array()
        .map(|items| {
            items
                .iter()
                .filter_map(|item| {
                    let host = item
                        .get("PublishedPort")
                        .and_then(Value::as_u64)
                        .map(|p| p.to_string());
                    let target = item
                        .get("TargetPort")
                        .and_then(Value::as_u64)
                        .map(|p| p.to_string());
                    let protocol = item
                        .get("Protocol")
                        .and_then(Value::as_str)
                        .unwrap_or("tcp");
                    match (host, target) {
                        (Some(h), Some(t)) => Some(format!("{h}:{t}/{protocol}")),
                        (None, Some(t)) => Some(format!("{t}/{protocol}")),
                        _ => None,
                    }
                })
                .collect()
        })
        .unwrap_or_default()
}

pub(super) fn container_stats() -> BTreeMap<String, (String, String)> {
    let output = Command::new("docker")
        .args(["stats", "--no-stream", "--format", "{{json .}}"])
        .output();
    let Ok(output) = output else {
        return BTreeMap::new();
    };
    if !output.status.success() {
        return BTreeMap::new();
    }
    let mut stats = BTreeMap::new();
    for line in String::from_utf8_lossy(&output.stdout).lines() {
        if let Ok(row) = serde_json::from_str::<Value>(line) {
            let name = row.get("Name").and_then(Value::as_str).unwrap_or_default();
            let cpu = row.get("CPUPerc").and_then(Value::as_str).unwrap_or("--");
            let mem = row.get("MemUsage").and_then(Value::as_str).unwrap_or("--");
            if !name.is_empty() {
                stats.insert(name.to_string(), (cpu.to_string(), mem.to_string()));
            }
        }
    }
    stats
}

pub(super) fn container_list(
    app: &tauri::AppHandle,
    root_directory: &str,
    project_directory: &str,
) -> Result<Vec<ComposeContainer>, crate::app_error::AppError> {
    let project = resolve_project(app, root_directory, project_directory)?;
    let mut args = compose_base_args(&project);
    args.extend(
        ["ps", "--all", "--format", "json"]
            .iter()
            .map(|s| s.to_string()),
    );
    let output = run_docker(&args)?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut rows = Vec::new();
    if let Ok(value) = serde_json::from_str::<Value>(&stdout) {
        if let Some(array) = value.as_array() {
            rows.extend(array.iter().cloned());
        } else {
            rows.push(value);
        }
    } else {
        for line in stdout.lines() {
            if let Ok(row) = serde_json::from_str::<Value>(line) {
                rows.push(row);
            }
        }
    }
    let stats = container_stats();
    Ok(rows
        .into_iter()
        .map(|row| {
            let id = row
                .get("ID")
                .or_else(|| row.get("Id"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let name = row
                .get("Name")
                .or_else(|| row.get("Names"))
                .and_then(Value::as_str)
                .unwrap_or("")
                .trim_start_matches('/')
                .to_string();
            let service = row
                .get("Service")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            let state = row
                .get("State")
                .or_else(|| row.get("Status"))
                .and_then(Value::as_str)
                .unwrap_or("unknown")
                .to_lowercase();
            let status = row
                .get("Status")
                .and_then(Value::as_str)
                .unwrap_or(&state)
                .to_string();
            let (cpu, memory) = stats.get(&name).cloned().unwrap_or_default();
            ComposeContainer {
                id,
                name,
                service,
                state,
                status,
                ports: parse_port_list(&row),
                cpu: if cpu.is_empty() { None } else { Some(cpu) },
                memory: if memory.is_empty() {
                    None
                } else {
                    Some(memory)
                },
            }
        })
        .collect())
}

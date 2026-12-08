//! Compose configuration and project status parsing.

use super::{
    discovery::ComposeProject,
    runner::{compose_base_args, run_docker},
};
use serde_json::Value;

pub(super) fn watched_service_names(config: &Value) -> Vec<String> {
    let mut watched = config
        .get("services")
        .and_then(Value::as_object)
        .map(|services| {
            services
                .iter()
                .filter_map(|(name, service)| {
                    let has_watch = service
                        .get("develop")
                        .and_then(|develop| develop.get("watch"))
                        .and_then(Value::as_array)
                        .is_some_and(|rules| !rules.is_empty());
                    has_watch.then(|| name.clone())
                })
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();
    watched.sort();
    watched
}

pub(super) fn project_status_from_output(text: &str) -> String {
    if text.trim().is_empty() {
        return "stopped".to_string();
    }

    let mut states = Vec::new();
    if let Ok(value) = serde_json::from_str::<Value>(text) {
        if let Some(rows) = value.as_array() {
            for row in rows {
                if let Some(state) = row
                    .get("State")
                    .or_else(|| row.get("Status"))
                    .and_then(Value::as_str)
                {
                    states.push(state.to_ascii_lowercase());
                }
            }
        } else if let Some(state) = value
            .get("State")
            .or_else(|| value.get("Status"))
            .and_then(Value::as_str)
        {
            states.push(state.to_ascii_lowercase());
        }
    } else {
        for line in text.lines() {
            if let Ok(row) = serde_json::from_str::<Value>(line) {
                if let Some(state) = row
                    .get("State")
                    .or_else(|| row.get("Status"))
                    .and_then(Value::as_str)
                {
                    states.push(state.to_ascii_lowercase());
                }
            }
        }
    }

    if states.is_empty() {
        "unknown".to_string()
    } else if states
        .iter()
        .any(|state| state == "running" || state.starts_with("up "))
    {
        "running".to_string()
    } else {
        "stopped".to_string()
    }
}

pub(super) fn project_status(project: &ComposeProject) -> String {
    let mut args = compose_base_args(project);
    args.extend([
        "ps".to_string(),
        "--all".to_string(),
        "--format".to_string(),
        "json".to_string(),
    ]);

    let output = match run_docker(&args) {
        Ok(output) => output,
        Err(_) => return "unknown".to_string(),
    };

    project_status_from_output(&String::from_utf8_lossy(&output.stdout))
}

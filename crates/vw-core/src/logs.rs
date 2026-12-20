use std::path::{Path, PathBuf};
use std::time::SystemTime;

use crate::error::Result;
use crate::install::Install;

#[derive(Debug, Clone, serde::Serialize)]
pub struct LogEntry {
    pub path: PathBuf,
    pub modified_ms: u128,
}

pub fn list(install: &Install) -> Result<Vec<LogEntry>> {
    let mut entries = Vec::new();
    let Ok(dir) = std::fs::read_dir(install.logs_dir()) else {
        return Ok(entries);
    };
    for entry in dir.flatten() {
        let path = entry.path();
        if !path.extension().is_some_and(|ext| ext == "log") {
            continue;
        }
        let Ok(metadata) = entry.metadata() else { continue };
        entries.push(LogEntry {
            path,
            modified_ms: modified_ms(metadata.modified().ok()),
        });
    }
    entries.sort_by(|a, b| b.modified_ms.cmp(&a.modified_ms));
    Ok(entries)
}

pub fn newest(install: &Install) -> Result<Option<LogEntry>> {
    Ok(list(install)?.into_iter().next())
}

pub fn tail(path: &Path, lines: usize) -> Result<Vec<String>> {
    let text = std::fs::read_to_string(path)?;
    let all: Vec<&str> = text.lines().collect();
    let start = all.len().saturating_sub(lines);
    Ok(all[start..]
        .iter()
        .map(|line| strip_prefixes(line).to_string())
        .collect())
}

fn strip_prefixes(line: &str) -> &str {
    line.rsplit_once("] ")
        .map(|(_, rest)| rest)
        .unwrap_or(line)
        .trim()
}

fn modified_ms(time: Option<SystemTime>) -> u128 {
    time.and_then(|t| t.duration_since(SystemTime::UNIX_EPOCH).ok())
        .map(|d| d.as_millis())
        .unwrap_or(0)
}

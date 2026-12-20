use std::path::{Path, PathBuf};

use serde::Serialize;

use crate::error::Result;
use crate::fs_guard;
use crate::install::Install;

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum Action {
    ClearCache { dirs: Vec<PathBuf> },
    MoveFile { path: PathBuf },
}

#[derive(Debug, Serialize)]
pub struct Plan {
    pub actions: Vec<Action>,
    pub backup_dir: PathBuf,
}

#[derive(Debug, Serialize)]
pub struct Outcome {
    pub moved: Vec<PathBuf>,
    pub backup_dir: PathBuf,
}

const CACHE_DIRS: [&str; 3] = ["data/cache", "data/server-cache", "data/server-cache-priv"];

pub fn plan(install: &Install, rules: &[String], backup_dir: &Path) -> Plan {
    let mut actions = Vec::new();

    let wants_cache_clear = rules.iter().any(|rule| {
        matches!(rule.as_str(), "missing_asset" | "cache_lock" | "resource_failed")
    });
    if wants_cache_clear {
        actions.push(Action::ClearCache {
            dirs: cache_dirs(install),
        });
    }

    if rules.iter().any(|rule| rule == "missing_asset") {
        actions.push(Action::MoveFile {
            path: install.app_dir.join("caches.xml"),
        });
    }

    Plan {
        actions,
        backup_dir: backup_dir.to_path_buf(),
    }
}

fn cache_dirs(install: &Install) -> Vec<PathBuf> {
    CACHE_DIRS
        .iter()
        .map(|dir| install.app_dir.join(dir))
        .collect()
}

pub fn apply(install: &Install, plan: &Plan) -> Result<Outcome> {
    let mut moved = Vec::new();

    for action in &plan.actions {
        match action {
            Action::ClearCache { dirs } => {
                for dir in dirs {
                    let Ok(entries) = std::fs::read_dir(dir) else {
                        continue;
                    };
                    for entry in entries.flatten() {
                        if move_to_backup(install, entry.path(), &plan.backup_dir)? {
                            moved.push(entry.path());
                        }
                    }
                }
            }
            Action::MoveFile { path } => {
                if path.exists() && move_to_backup(install, path.clone(), &plan.backup_dir)? {
                    moved.push(path.clone());
                }
            }
        }
    }

    Ok(Outcome {
        moved,
        backup_dir: plan.backup_dir.clone(),
    })
}

fn move_to_backup(install: &Install, path: PathBuf, backup_dir: &Path) -> Result<bool> {
    fs_guard::ensure_allowed(&install.app_dir, &path)?;
    let relative = path
        .strip_prefix(&install.app_dir)
        .map_err(|_| crate::error::Error::PathNotAllowed(path.clone()))?;
    let target = backup_dir.join(relative);
    if let Some(parent) = target.parent() {
        std::fs::create_dir_all(parent)?;
    }
    std::fs::rename(&path, &target)?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::{plan, Plan};
    use crate::install::Install;
    use std::path::Path;

    fn install(app_dir: &Path) -> Install {
        std::fs::create_dir_all(app_dir.join("data/cache")).unwrap();
        Install {
            root_dir: app_dir.to_path_buf(),
            app_dir: app_dir.to_path_buf(),
            executable: app_dir.join("FiveM.exe"),
            game_path: None,
            default_build: None,
            update_channel: None,
            pure_level: None,
            edition: crate::install::Edition::Legacy,
        }
    }

    #[test]
    fn cache_rules_produce_a_plan() {
        let dir = std::env::temp_dir().join("vw-plan-test");
        let install = install(&dir);
        let plan: Plan = plan(&install, &["cache_lock".to_string()], &dir.join("backup"));
        assert_eq!(plan.actions.len(), 1);
    }
}

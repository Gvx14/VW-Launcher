use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

use crate::error::Result;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    Th,
    En,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ServerTarget {
    /// Join address: `cfx.re/join/<code>` or `host:port`.
    pub host: String,
    /// Base URL used for status polling.
    pub status_url: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Config {
    pub language: Language,
    pub server: ServerTarget,
    pub five_m_root: Option<PathBuf>,
    /// GitHub repository (`owner/name`) that hosts launcher releases.
    #[serde(default)]
    pub update_repo: Option<String>,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            language: Language::Th,
            server: ServerTarget {
                host: "cfx.re/join/vqj3ymq".to_string(),
                status_url: "http://127.0.0.1:30120".to_string(),
                label: "VW Server".to_string(),
            },
            five_m_root: None,
            update_repo: None,
        }
    }
}

pub fn dir() -> PathBuf {
    if let Ok(path) = std::env::var("VW_CONFIG_DIR") {
        return PathBuf::from(path);
    }
    let appdata = std::env::var("APPDATA").unwrap_or_default();
    PathBuf::from(appdata).join("VWLauncher")
}

pub fn load() -> Config {
    read(&dir().join("config.json")).unwrap_or_default()
}

pub fn save(config: &Config) -> Result<()> {
    let dir = dir();
    std::fs::create_dir_all(&dir)?;
    std::fs::write(dir.join("config.json"), serde_json::to_string_pretty(config)?)?;
    Ok(())
}

fn read(path: &Path) -> Option<Config> {
    serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()
}

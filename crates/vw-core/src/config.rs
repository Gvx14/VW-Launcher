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
    /// Status source: the Cfx.re public server list URL or a direct FiveM server base URL.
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
    /// True after the player finishes the first-run setup screen.
    #[serde(default)]
    pub setup_done: bool,
}

impl Default for Config {
    fn default() -> Self {
        Self {
            language: Language::Th,
            server: ServerTarget {
                host: "cfx.re/join/vqj3ymq".to_string(),
                status_url: PUBLIC_STATUS_URL.to_string(),
                label: "VW Server".to_string(),
            },
            five_m_root: None,
            update_repo: None,
            setup_done: false,
        }
    }
}

/// Real public source for the VW Server entry (keyed by the join code).
const PUBLIC_STATUS_URL: &str =
    "https://frontend.cfx-services.net/api/servers/single/vqj3ymq";
/// Old local default; stored configs with this value move to the public source.
const LEGACY_STATUS_URL: &str = "http://127.0.0.1:30120";

fn migrate(mut config: Config) -> Config {
    let status_url = config.server.status_url.trim();
    if status_url.is_empty() || status_url == LEGACY_STATUS_URL {
        config.server.status_url = PUBLIC_STATUS_URL.to_string();
    }
    config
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
    let config: Config = serde_json::from_str(&std::fs::read_to_string(path).ok()?).ok()?;
    Some(migrate(config))
}

#[cfg(test)]
mod tests {
    use super::{migrate, Config, PUBLIC_STATUS_URL};

    #[test]
    fn default_status_url_uses_public_list() {
        let config = Config::default();
        assert_eq!(config.server.status_url, PUBLIC_STATUS_URL);
        assert!(!config.server.status_url.contains("127.0.0.1"));
    }

    #[test]
    fn migrates_legacy_local_status_url() {
        let mut config = Config::default();
        config.server.status_url = "http://127.0.0.1:30120".to_string();
        let migrated = migrate(config);
        assert_eq!(migrated.server.status_url, PUBLIC_STATUS_URL);
    }

    #[test]
    fn keeps_custom_status_url() {
        let mut config = Config::default();
        config.server.status_url = "http://203.0.113.5:30120".to_string();
        let migrated = migrate(config);
        assert_eq!(migrated.server.status_url, "http://203.0.113.5:30120");
    }
}

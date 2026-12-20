use std::path::{Path, PathBuf};

use crate::error::{Error, Result};
use crate::ini::Ini;

#[derive(Debug, Clone, Copy, PartialEq, Eq, serde::Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Edition {
    Legacy,
    Enhanced,
}

#[derive(Debug, Clone, serde::Serialize)]
pub struct Install {
    pub root_dir: PathBuf,
    pub app_dir: PathBuf,
    pub executable: PathBuf,
    pub game_path: Option<PathBuf>,
    pub default_build: Option<u32>,
    pub update_channel: Option<String>,
    pub pure_level: Option<u32>,
    pub edition: Edition,
}

impl Install {
    pub fn detect() -> Result<Self> {
        if let Ok(path) = std::env::var("VW_FIVEM_ROOT") {
            return Self::at(&PathBuf::from(path));
        }
        if let Some(hint) = installer_root() {
            if let Ok(install) = Self::at(&hint) {
                return Ok(install);
            }
        }
        Self::at(&root_dir()?)
    }

    pub fn at(root_dir: &Path) -> Result<Self> {
        let app_dir = root_dir.join("FiveM.app");
        if !app_dir.is_dir() {
            return Err(Error::InstallNotFound(app_dir));
        }

        let ini = Ini::load(&app_dir.join("CitizenFX.ini")).unwrap_or_default();
        let edition = match ini.get("Game", "GameName") {
            Some(name) if name.to_lowercase().contains("enhanced") => Edition::Enhanced,
            _ => Edition::Legacy,
        };

        Ok(Self {
            executable: root_dir.join("FiveM.exe"),
            game_path: ini.get("Game", "IVPath").map(PathBuf::from),
            default_build: ini.get("Game", "DefaultBuild").and_then(|v| v.parse().ok()),
            update_channel: ini.get("Game", "UpdateChannel").map(str::to_string),
            pure_level: ini.get("Game", "PureLevel").and_then(|v| v.parse().ok()),
            edition,
            app_dir,
            root_dir: root_dir.to_path_buf(),
        })
    }

    pub fn logs_dir(&self) -> PathBuf {
        self.app_dir.join("logs")
    }
}

pub fn root_dir() -> Result<PathBuf> {
    if let Ok(path) = std::env::var("VW_FIVEM_ROOT") {
        return Ok(PathBuf::from(path));
    }
    let local = std::env::var("LOCALAPPDATA").map_err(|_| Error::EnvMissing("LOCALAPPDATA"))?;
    Ok(PathBuf::from(local).join("FiveM"))
}

/// FiveM folder saved by the installer setup page.
#[cfg(windows)]
pub fn installer_root() -> Option<PathBuf> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let key = RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey("Software\\VWLauncher")
        .ok()?;
    let value: String = key.get_value("FiveMRoot").ok()?;
    let value = value.trim();
    if value.is_empty() {
        None
    } else {
        Some(PathBuf::from(value))
    }
}

#[cfg(not(windows))]
pub fn installer_root() -> Option<PathBuf> {
    None
}

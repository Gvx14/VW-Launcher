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

    /// Write a new GTA V folder into FiveM's own CitizenFX.ini.
    pub fn set_game_path(&self, game_dir: &Path) -> Result<()> {
        if !game_dir.is_dir() {
            return Err(std::io::Error::new(std::io::ErrorKind::NotFound, "folder not found").into());
        }
        let ini_path = self.app_dir.join("CitizenFX.ini");
        let text = std::fs::read_to_string(&ini_path)?;
        let newline = if text.contains("\r\n") { "\r\n" } else { "\n" };
        let value = game_dir.display().to_string();
        let mut lines: Vec<String> = text.lines().map(str::to_string).collect();
        let mut section = String::new();
        let mut game_section: Option<usize> = None;
        let mut iv_index: Option<usize> = None;
        for (index, line) in lines.iter().enumerate() {
            let trimmed = line.trim();
            if trimmed.starts_with('[') && trimmed.ends_with(']') {
                section = trimmed[1..trimmed.len() - 1].trim().to_lowercase();
                if section == "game" && game_section.is_none() {
                    game_section = Some(index);
                }
                continue;
            }
            if section == "game" && iv_index.is_none() {
                if let Some((key, _)) = trimmed.split_once('=') {
                    if key.trim().eq_ignore_ascii_case("IVPath") {
                        iv_index = Some(index);
                    }
                }
            }
        }
        match iv_index {
            Some(index) => lines[index] = format!("IVPath={value}"),
            None => match game_section {
                Some(index) => lines.insert(index + 1, format!("IVPath={value}")),
                None => {
                    lines.push("[Game]".to_string());
                    lines.push(format!("IVPath={value}"));
                }
            },
        }
        let mut out = lines.join(newline);
        if text.ends_with('\n') {
            out.push_str(newline);
        }
        std::fs::write(&ini_path, out)?;
        Ok(())
    }
}

/// Save the FiveM folder chosen by the player for the installer setup page.
#[cfg(windows)]
pub fn remember_root(path: &Path) -> Result<()> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;

    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let (key, _) = hkcu
        .create_subkey("Software\\VWLauncher")
        .map_err(std::io::Error::other)?;
    key.set_value("FiveMRoot", &path.to_string_lossy().to_string())
        .map_err(std::io::Error::other)?;
    Ok(())
}

#[cfg(not(windows))]
pub fn remember_root(_path: &Path) -> Result<()> {
    Ok(())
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

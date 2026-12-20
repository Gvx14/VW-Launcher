use std::io::Read;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use walkdir::WalkDir;

use crate::error::{Error, Result};
use crate::install::Install;

/// Reference list compiled into the launcher, so a fresh machine can check files.
pub const EMBEDDED: &str = include_str!("../assets/manifest.json");

/// Only client binaries are part of the manifest. Everything else under
/// `FiveM.app` is either per-machine data or downloaded content.
const SCANNED_DIRS: [&str; 3] = ["citizen", "bin", "platform"];
const SCANNED_EXTENSIONS: [&str; 4] = ["dll", "exe", "com", "bin"];

#[derive(Debug, Serialize, Deserialize)]
pub struct Manifest {
    pub schema: u32,
    pub game_build: Option<u32>,
    pub files: Vec<ManifestFile>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ManifestFile {
    pub path: String,
    pub size: u64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub sha256: Option<String>,
}

#[derive(Debug, Default, Serialize)]
pub struct CheckReport {
    pub checked: usize,
    pub missing: Vec<String>,
    pub changed: Vec<String>,
    pub stale_manifest: bool,
    pub manifest_build: Option<u32>,
}

impl Manifest {
    pub const SCHEMA: u32 = 1;

    pub fn scan(install: &Install) -> Self {
        let files = WalkDir::new(&install.app_dir)
            .into_iter()
            .filter_entry(|entry| keep(entry.path(), &install.app_dir, entry.file_type().is_dir()))
            .filter_map(|entry| entry.ok())
            .filter(|entry| entry.file_type().is_file())
            .filter_map(|entry| {
                let relative = entry.path().strip_prefix(&install.app_dir).ok()?;
                Some(ManifestFile {
                    path: relative.to_string_lossy().replace('\\', "/"),
                    size: entry.metadata().ok()?.len(),
                    sha256: None,
                })
            })
            .collect();

        Self {
            schema: Self::SCHEMA,
            game_build: install.default_build,
            files,
        }
    }

    pub fn read(path: &Path) -> Result<Self> {
        Ok(serde_json::from_str(&std::fs::read_to_string(path)?)?)
    }

    pub fn bundled() -> Result<Self> {
        Self::parse(EMBEDDED, "bundled manifest")
    }

    fn parse(raw: &str, source: &str) -> Result<Self> {
        let manifest: Self = serde_json::from_str(raw)
            .map_err(|error| Error::Manifest(format!("{source}: {error}")))?;
        if manifest.schema != Self::SCHEMA || manifest.files.is_empty() {
            return Err(Error::Manifest(format!(
                "{source}: unsupported schema or no files"
            )));
        }
        Ok(manifest)
    }

    pub fn write(&self, path: &Path) -> Result<()> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(path, serde_json::to_string_pretty(self)?)?;
        Ok(())
    }

    pub fn check(&self, install: &Install, verify_hash: bool) -> CheckReport {
        let mut report = CheckReport {
            manifest_build: self.game_build,
            stale_manifest: self.game_build.is_some() && self.game_build != install.default_build,
            ..Default::default()
        };

        for file in &self.files {
            report.checked += 1;
            let path = install.app_dir.join(&file.path);
            let Ok(metadata) = std::fs::metadata(&path) else {
                report.missing.push(file.path.clone());
                continue;
            };
            if metadata.len() != file.size {
                report.changed.push(file.path.clone());
                continue;
            }
            if verify_hash {
                if let Some(expected) = &file.sha256 {
                    if hash_file(&path).ok().as_deref() != Some(expected.as_str()) {
                        report.changed.push(file.path.clone());
                    }
                }
            }
        }

        report
    }
}

pub fn hash_file(path: &Path) -> Result<String> {
    let mut file = std::fs::File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 64 * 1024];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    Ok(hasher.finalize().iter().map(|b| format!("{b:02x}")).collect())
}

fn keep(path: &Path, app_dir: &Path, is_dir: bool) -> bool {
    if path == app_dir {
        return true;
    }
    let Ok(relative) = path.strip_prefix(app_dir) else {
        return false;
    };
    let name = relative.to_string_lossy().replace('\\', "/").to_lowercase();
    let top = name.split('/').next().unwrap_or_default();

    if is_dir {
        return SCANNED_DIRS.contains(&top);
    }
    if name.contains('/') {
        return SCANNED_DIRS.contains(&top);
    }
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| SCANNED_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
}

pub fn default_path(config_dir: &Path) -> PathBuf {
    config_dir.join("manifest.json")
}

/// Use the local manifest override when present, otherwise the bundled one.
pub fn load(config_dir: &Path) -> Result<Manifest> {
    let path = default_path(config_dir);
    if !path.exists() {
        return Manifest::bundled();
    }
    let raw = std::fs::read_to_string(&path)
        .map_err(|error| Error::Manifest(format!("local manifest: {error}")))?;
    Manifest::parse(&raw, "local manifest")
}

#[cfg(test)]
mod tests {
    use super::{load, Manifest};

    #[test]
    fn bundled_manifest_is_usable() {
        let manifest = Manifest::bundled().unwrap();
        assert_eq!(manifest.schema, Manifest::SCHEMA);
        assert!(!manifest.files.is_empty());
    }

    #[test]
    fn load_falls_back_to_bundled_when_local_is_missing() {
        let dir = std::env::temp_dir().join("vw-manifest-test-missing");
        let _ = std::fs::remove_dir_all(&dir);
        let manifest = load(&dir).unwrap();
        assert_eq!(manifest.files.len(), Manifest::bundled().unwrap().files.len());
    }
}

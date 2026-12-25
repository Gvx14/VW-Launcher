use std::io::Read;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use sha2::{Digest, Sha256};
use walkdir::WalkDir;

use crate::error::{Error, Result};
use crate::install::Install;
use crate::update;

/// Reference list compiled into the launcher, so a fresh machine can check files.
pub const EMBEDDED: &str = include_str!("../assets/manifest.json");

/// Only client binaries are part of the manifest. Everything else under
/// `FiveM.app` is either per-machine data or downloaded content.
const SCANNED_DIRS: [&str; 3] = ["citizen", "bin", "platform"];
const SCANNED_EXTENSIONS: [&str; 4] = ["dll", "exe", "com", "bin"];

/// Name of the release asset that carries a refreshed manifest.
const RELEASE_ASSET: &str = "manifest.json";
const MAX_MANIFEST_BYTES: usize = 2 * 1024 * 1024;
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(20);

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

/// Where the manifest in use comes from and what it describes.
#[derive(Debug, Serialize)]
pub struct ManifestInfo {
    /// `bundled` (compiled into the app) or `downloaded` (cached from a release).
    pub source: String,
    pub build: Option<u32>,
    pub files: usize,
}

#[derive(Debug, Serialize)]
pub struct RefreshOutcome {
    pub updated: bool,
    pub source: String,
    pub build: Option<u32>,
    pub files: usize,
}

struct ManifestAsset {
    url: String,
    sha256: String,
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

/// Describe the manifest currently in use (downloaded copy or the bundled one).
pub fn info(config_dir: &Path) -> Result<ManifestInfo> {
    let manifest = load(config_dir)?;
    let source = if default_path(config_dir).exists() {
        "downloaded"
    } else {
        "bundled"
    };
    Ok(ManifestInfo {
        source: source.to_string(),
        build: manifest.game_build,
        files: manifest.files.len(),
    })
}

/// Fetch the latest release and install its `manifest.json` asset when it is newer.
/// `force` also replaces the local copy when the release carries the same game build.
pub fn refresh(config_dir: &Path, repo: &str, force: bool) -> Result<RefreshOutcome> {
    let release = update::fetch_latest(repo)?;
    apply_release(config_dir, &release, force, download)
}

fn apply_release(
    config_dir: &Path,
    release: &Value,
    force: bool,
    fetch: impl Fn(&str) -> Result<Vec<u8>>,
) -> Result<RefreshOutcome> {
    // A corrupt local file must not block a refresh: fall back to the bundled manifest.
    let (current, local_ok) = match load(config_dir) {
        Ok(manifest) => (manifest, true),
        Err(_) => (Manifest::bundled()?, false),
    };
    let source = if local_ok && default_path(config_dir).exists() {
        "downloaded"
    } else {
        "bundled"
    };
    let Some(asset) = select_manifest_asset(release)? else {
        return Ok(outcome(&current, source, false));
    };
    let raw = fetch(&asset.url)?;
    verify_sha256(&raw, &asset.sha256)?;
    let remote = Manifest::parse(
        std::str::from_utf8(&raw)
            .map_err(|error| Error::Manifest(format!("release manifest: {error}")))?,
        "release manifest",
    )?;
    if remote.game_build.is_none() {
        return Err(Error::Manifest(
            "release manifest: no game build".into(),
        ));
    }
    if !should_replace(current.game_build, remote.game_build, force) {
        return Ok(outcome(&current, source, false));
    }
    write_atomic(&default_path(config_dir), &raw)?;
    Ok(RefreshOutcome {
        updated: true,
        source: "downloaded".to_string(),
        build: remote.game_build,
        files: remote.files.len(),
    })
}

fn outcome(manifest: &Manifest, source: &str, updated: bool) -> RefreshOutcome {
    RefreshOutcome {
        updated,
        source: source.to_string(),
        build: manifest.game_build,
        files: manifest.files.len(),
    }
}

fn select_manifest_asset(release: &Value) -> Result<Option<ManifestAsset>> {
    let Some(assets) = release["assets"].as_array() else {
        return Ok(None);
    };
    let Some(asset) = assets.iter().find(|asset| {
        asset["name"]
            .as_str()
            .is_some_and(|name| name.eq_ignore_ascii_case(RELEASE_ASSET))
    }) else {
        return Ok(None);
    };
    let url = asset["browser_download_url"]
        .as_str()
        .filter(|url| !url.is_empty())
        .ok_or_else(|| Error::Manifest("release manifest has no download URL".into()))?
        .to_string();
    let sha256 = asset["digest"]
        .as_str()
        .and_then(|digest| digest.strip_prefix("sha256:"))
        .filter(|digest| !digest.is_empty())
        .ok_or_else(|| Error::Manifest("release manifest has no sha256 digest".into()))?
        .to_string();
    Ok(Some(ManifestAsset { url, sha256 }))
}

fn should_replace(current: Option<u32>, remote: Option<u32>, force: bool) -> bool {
    match (current, remote) {
        (_, None) => false,
        (None, Some(_)) => true,
        (Some(current), Some(remote)) => remote > current || (force && remote == current),
    }
}

fn download(url: &str) -> Result<Vec<u8>> {
    let client = reqwest::blocking::Client::builder()
        .timeout(DOWNLOAD_TIMEOUT)
        .build()
        .map_err(|error| Error::Network(error.to_string()))?;
    let response = client
        .get(url)
        .header("User-Agent", "VW-Launcher")
        .send()
        .and_then(|response| response.error_for_status())
        .map_err(|error| Error::Network(error.to_string()))?;
    if response
        .content_length()
        .is_some_and(|length| length > MAX_MANIFEST_BYTES as u64)
    {
        return Err(Error::Manifest("release manifest is too large".into()));
    }
    let mut raw = Vec::new();
    response
        .take(MAX_MANIFEST_BYTES as u64 + 1)
        .read_to_end(&mut raw)?;
    if raw.len() > MAX_MANIFEST_BYTES {
        return Err(Error::Manifest("release manifest is too large".into()));
    }
    Ok(raw)
}

fn verify_sha256(raw: &[u8], expected: &str) -> Result<()> {
    let actual: String = Sha256::digest(raw)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect();
    if !actual.eq_ignore_ascii_case(expected) {
        return Err(Error::Manifest(
            "release manifest checksum does not match".into(),
        ));
    }
    Ok(())
}

fn write_atomic(path: &Path, raw: &[u8]) -> Result<()> {
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let tmp = path.with_extension("json.tmp");
    std::fs::write(&tmp, raw)?;
    std::fs::rename(&tmp, path)?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{
        apply_release, info, load, select_manifest_asset, should_replace, verify_sha256, Manifest,
    };
    use serde_json::json;
    use sha2::{Digest, Sha256};

    fn temp_dir(name: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!("vw-manifest-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&dir);
        dir
    }

    fn sha_hex(bytes: &[u8]) -> String {
        Sha256::digest(bytes)
            .iter()
            .map(|byte| format!("{byte:02x}"))
            .collect()
    }

    fn release_with_manifest(build: u32, digest: Option<String>) -> (serde_json::Value, String) {
        let manifest = format!(
            r#"{{"schema":1,"game_build":{build},"files":[{{"path":"FiveM.app/ci.dll","size":10}}]}}"#
        );
        let mut asset = json!({
            "name": "manifest.json",
            "browser_download_url": "https://example.test/manifest.json",
            "size": manifest.len(),
        });
        if let Some(digest) = digest {
            asset["digest"] = json!(digest);
        }
        (json!({ "assets": [asset] }), manifest)
    }

    #[test]
    fn bundled_manifest_is_usable() {
        let manifest = Manifest::bundled().unwrap();
        assert_eq!(manifest.schema, Manifest::SCHEMA);
        assert!(!manifest.files.is_empty());
    }

    #[test]
    fn load_falls_back_to_bundled_when_local_is_missing() {
        let dir = temp_dir("missing");
        let manifest = load(&dir).unwrap();
        assert_eq!(manifest.files.len(), Manifest::bundled().unwrap().files.len());
        let state = info(&dir).unwrap();
        assert_eq!(state.source, "bundled");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn compares_game_builds() {
        assert!(should_replace(Some(3258), Some(3407), false));
        assert!(!should_replace(Some(3407), Some(3407), false));
        assert!(should_replace(Some(3407), Some(3407), true));
        assert!(!should_replace(Some(3407), Some(3258), true));
        assert!(!should_replace(Some(3258), None, true));
        assert!(should_replace(None, Some(3258), false));
    }

    #[test]
    fn checks_sha256() {
        let raw = b"hello";
        let sha = sha_hex(raw);
        assert!(verify_sha256(raw, &sha).is_ok());
        assert!(verify_sha256(raw, &sha.to_uppercase()).is_ok());
        assert!(verify_sha256(b"other", &sha).is_err());
    }

    #[test]
    fn selects_manifest_asset() {
        let (release, _) = release_with_manifest(3407, Some("sha256:abc".into()));
        let asset = select_manifest_asset(&release).unwrap().unwrap();
        assert_eq!(asset.sha256, "abc");
        assert_eq!(asset.url, "https://example.test/manifest.json");

        let (no_digest, _) = release_with_manifest(3407, None);
        assert!(select_manifest_asset(&no_digest).is_err());

        let no_manifest = json!({ "assets": [{ "name": "VW.Launcher_1.0.0_x64-setup.exe" }] });
        assert!(select_manifest_asset(&no_manifest).unwrap().is_none());
    }

    #[test]
    fn downloads_newer_manifest_and_skips_same_build() {
        let dir = temp_dir("refresh");
        let build = Manifest::bundled().unwrap().game_build.unwrap_or(0) + 1;
        let (mut release, manifest) = release_with_manifest(build, Some("sha256:wrong".into()));

        // Wrong digest must not replace the manifest.
        let error = apply_release(&dir, &release, false, |_| Ok(manifest.clone().into_bytes()));
        assert!(error.is_err());
        assert!(!super::default_path(&dir).exists());

        release["assets"][0]["digest"] = json!(format!("sha256:{}", sha_hex(manifest.as_bytes())));
        let fetched = manifest.clone().into_bytes();
        let first = apply_release(&dir, &release, false, |_| Ok(fetched.clone())).unwrap();
        assert!(first.updated);
        assert_eq!(first.source, "downloaded");
        assert_eq!(first.build, Some(build));

        let second = apply_release(&dir, &release, false, |_| Ok(fetched.clone())).unwrap();
        assert!(!second.updated);
        assert_eq!(second.source, "downloaded");

        let forced = apply_release(&dir, &release, true, |_| Ok(fetched.clone())).unwrap();
        assert!(forced.updated);

        let state = info(&dir).unwrap();
        assert_eq!(state.source, "downloaded");
        assert_eq!(state.build, Some(build));
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn release_without_manifest_asset_keeps_current() {
        let dir = temp_dir("no-asset");
        let release = json!({ "assets": [] });
        let result = apply_release(&dir, &release, true, |_| unreachable!()).unwrap();
        assert!(!result.updated);
        assert_eq!(result.source, "bundled");
        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn refresh_recovers_from_corrupt_local_manifest() {
        let dir = temp_dir("corrupt");
        let build = Manifest::bundled().unwrap().game_build.unwrap_or(0) + 1;
        let (mut release, manifest) = release_with_manifest(build, Some("sha256:unused".into()));
        release["assets"][0]["digest"] =
            json!(format!("sha256:{}", sha_hex(manifest.as_bytes())));

        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(super::default_path(&dir), b"{ not valid json").unwrap();
        assert!(load(&dir).is_err());

        let fetched = manifest.clone().into_bytes();
        let result = apply_release(&dir, &release, false, |_| Ok(fetched.clone())).unwrap();
        assert!(result.updated);
        assert_eq!(result.source, "downloaded");
        assert_eq!(result.build, Some(build));
        assert_eq!(load(&dir).unwrap().game_build, Some(build));
        let _ = std::fs::remove_dir_all(&dir);
    }
}

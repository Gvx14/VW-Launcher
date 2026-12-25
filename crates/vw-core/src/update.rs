use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Serialize;
use serde_json::Value;

use crate::error::{Error, Result};
use crate::manifest::hash_file;

const API_BASE: &str = "https://api.github.com";
const USER_AGENT: &str = "VW-Launcher";
const CHECK_TIMEOUT: Duration = Duration::from_secs(15);
const DOWNLOAD_TIMEOUT: Duration = Duration::from_secs(300);

/// Default GitHub repository (`owner/name`) that hosts launcher releases.
pub const DEFAULT_REPO: &str = "Gvx14/VW-Launcher";

/// Repo used for updates and manifest downloads: env override, then config, then default.
pub fn repo_or_default(configured: Option<&str>) -> String {
    if let Ok(value) = std::env::var("VW_UPDATE_REPO") {
        let trimmed = value.trim();
        if !trimmed.is_empty() {
            return trimmed.to_string();
        }
    }
    configured
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| DEFAULT_REPO.to_string())
}

/// Read the latest release JSON from GitHub (or the mock set by `VW_UPDATE_API_BASE`).
pub(crate) fn fetch_latest(repo: &str) -> Result<Value> {
    let repo = repo.trim().trim_matches('/');
    if repo.is_empty() || !repo.contains('/') {
        return Err(Error::Update("update repo must look like owner/name".into()));
    }

    let client = reqwest::blocking::Client::builder()
        .timeout(CHECK_TIMEOUT)
        .build()
        .map_err(|error| Error::Network(error.to_string()))?;

    let base = std::env::var("VW_UPDATE_API_BASE")
        .ok()
        .filter(|value| !value.trim().is_empty())
        .unwrap_or_else(|| API_BASE.to_string());
    let url = format!("{}/repos/{repo}/releases/latest", base.trim_end_matches('/'));
    let response = client
        .get(&url)
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/vnd.github+json")
        .send()
        .map_err(|error| Error::Network(error.to_string()))?;

    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Err(Error::Update(format!("no release found in {repo}")));
    }

    response
        .error_for_status()
        .map_err(|error| Error::Network(error.to_string()))?
        .json()
        .map_err(|error| Error::Network(error.to_string()))
}

#[derive(Debug, Clone, Serialize)]
pub struct UpdateInfo {
    pub current: String,
    pub latest: String,
    pub available: bool,
    pub notes: String,
    pub url: String,
    pub size: u64,
    pub published_at: Option<String>,
}

#[derive(Debug, Clone)]
pub struct Release {
    pub info: UpdateInfo,
    asset_name: String,
    asset_url: String,
    sha256: String,
}

pub fn check(repo: &str, current: &str) -> Result<Release> {
    let value = fetch_latest(repo)?;
    parse_release(&value, current)
}

fn parse_release(release: &Value, current: &str) -> Result<Release> {
    let tag = release["tag_name"]
        .as_str()
        .ok_or_else(|| Error::Update("release has no tag".into()))?;
    let latest = tag.trim().trim_start_matches(['v', 'V']).to_string();
    if latest.is_empty() {
        return Err(Error::Update("release tag is empty".into()));
    }

    let available = is_newer(current, &latest);
    let notes = release["body"].as_str().unwrap_or("").trim().to_string();
    let url = release["html_url"].as_str().unwrap_or("").to_string();
    let published_at = release["published_at"].as_str().map(str::to_string);

    let assets = release["assets"].as_array().cloned().unwrap_or_default();
    let asset = pick_installer(&assets, &latest)
        .ok_or_else(|| Error::Update("release has no Windows setup asset".into()))?;

    let asset_name = asset["name"].as_str().unwrap_or("").to_string();
    let asset_url = asset["browser_download_url"]
        .as_str()
        .ok_or_else(|| Error::Update("release asset has no download URL".into()))?
        .to_string();
    let size = asset["size"].as_u64().unwrap_or(0);
    let sha256 = asset["digest"]
        .as_str()
        .and_then(|digest| digest.strip_prefix("sha256:"))
        .filter(|digest| !digest.is_empty())
        .map(str::to_string)
        .ok_or_else(|| Error::Update("release asset has no sha256 digest".into()))?;

    Ok(Release {
        info: UpdateInfo {
            current: current.to_string(),
            latest,
            available,
            notes,
            url,
            size,
            published_at,
        },
        asset_name,
        asset_url,
        sha256,
    })
}

/// Pick the setup executable from the release assets.
fn pick_installer<'a>(assets: &'a [Value], version: &str) -> Option<&'a Value> {
    let mut candidates: Vec<&Value> = assets
        .iter()
        .filter(|asset| {
            asset["name"]
                .as_str()
                .is_some_and(|name| name.to_lowercase().ends_with("-setup.exe"))
        })
        .collect();
    if candidates.len() > 1 {
        let with_version: Vec<&Value> = candidates
            .iter()
            .copied()
            .filter(|asset| {
                asset["name"]
                    .as_str()
                    .is_some_and(|name| name.contains(version))
            })
            .collect();
        if !with_version.is_empty() {
            candidates = with_version;
        }
        if let Some(x64) = candidates.iter().copied().find(|asset| {
            asset["name"]
                .as_str()
                .is_some_and(|name| name.to_lowercase().contains("x64"))
        }) {
            return Some(x64);
        }
    }
    candidates.into_iter().next()
}

/// Compare major.minor.patch numbers. A leading `v` and any `-suffix` are ignored.
pub fn is_newer(current: &str, latest: &str) -> bool {
    let parse = |value: &str| -> Vec<u64> {
        let core = value
            .trim()
            .trim_start_matches(['v', 'V'])
            .split(['-', '+'])
            .next()
            .unwrap_or("");
        let mut parts: Vec<u64> = core
            .split('.')
            .map(|part| part.parse::<u64>().unwrap_or(0))
            .collect();
        while parts.len() < 3 {
            parts.push(0);
        }
        parts
    };
    parse(latest) > parse(current)
}

pub fn download(
    release: &Release,
    dir: &Path,
    mut progress: impl FnMut(&'static str, u64, u64),
) -> Result<PathBuf> {
    fs::create_dir_all(dir)?;
    let path = dir.join(&release.asset_name);

    let client = reqwest::blocking::Client::builder()
        .timeout(DOWNLOAD_TIMEOUT)
        .build()
        .map_err(|error| Error::Network(error.to_string()))?;
    let mut response = client
        .get(&release.asset_url)
        .header("User-Agent", USER_AGENT)
        .send()
        .and_then(|response| response.error_for_status())
        .map_err(|error| Error::Network(error.to_string()))?;
    let total = response.content_length().unwrap_or(release.info.size);

    let mut file = File::create(&path)?;
    let mut buffer = vec![0u8; 64 * 1024];
    let mut received: u64 = 0;
    loop {
        let count = response.read(&mut buffer)?;
        if count == 0 {
            break;
        }
        file.write_all(&buffer[..count])?;
        received += count as u64;
        progress("downloading", received, total);
    }
    file.sync_all()?;
    drop(file);

    progress("verifying", received, total);
    let actual = hash_file(&path)?;
    if !actual.eq_ignore_ascii_case(&release.sha256) {
        let _ = fs::remove_file(&path);
        return Err(Error::Update("downloaded file checksum does not match".into()));
    }

    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::{is_newer, parse_release, pick_installer};
    use serde_json::json;

    fn release_json() -> serde_json::Value {
        json!({
            "tag_name": "v0.2.0",
            "html_url": "https://github.com/owner/repo/releases/tag/v0.2.0",
            "published_at": "2026-12-20T00:00:00Z",
            "body": "Fixes and updates",
            "assets": [
                { "name": "notes.txt", "browser_download_url": "https://example.test/notes.txt", "size": 10 },
                {
                    "name": "VW Launcher_0.2.0_x64-setup.exe",
                    "browser_download_url": "https://example.test/setup.exe",
                    "size": 1234,
                    "digest": "sha256:ABC123"
                }
            ]
        })
    }

    #[test]
    fn compares_versions() {
        assert!(is_newer("0.1.0", "0.2.0"));
        assert!(is_newer("0.1.0", "v0.1.1"));
        assert!(is_newer("1.2.3", "1.10.0"));
        assert!(!is_newer("0.2.0", "0.2.0"));
        assert!(!is_newer("0.2.0", "0.1.9"));
        assert!(!is_newer("0.2.0", "v0.2.0-beta"));
    }

    #[test]
    fn reads_latest_release() {
        let release = parse_release(&release_json(), "0.1.0").unwrap();
        assert!(release.info.available);
        assert_eq!(release.info.latest, "0.2.0");
        assert_eq!(release.info.size, 1234);
        assert_eq!(release.sha256, "ABC123");
        assert_eq!(release.asset_name, "VW Launcher_0.2.0_x64-setup.exe");
    }

    #[test]
    fn no_update_when_same_version() {
        let release = parse_release(&release_json(), "0.2.0").unwrap();
        assert!(!release.info.available);
    }

    #[test]
    fn asset_without_digest_is_rejected() {
        let mut release = release_json();
        release["assets"][1].as_object_mut().unwrap().remove("digest");
        let error = parse_release(&release, "0.1.0").unwrap_err();
        assert!(
            matches!(error, crate::error::Error::Update(_)),
            "asset without digest should be rejected"
        );
    }

    #[test]
    fn rejects_assets_with_wrong_file_name() {
        for name in [
            "VW Launcher_0.2.0_x64.msi",
            "VW Launcher_0.2.0_x64-setup.zip",
            "VW Launcher_0.2.0_x64.exe",
            "setup.exe",
        ] {
            let mut release = release_json();
            release["assets"] = json!([
                { "name": name, "browser_download_url": "https://example.test/file", "size": 10 }
            ]);
            let error = parse_release(&release, "0.1.0").unwrap_err();
            assert!(
                matches!(error, crate::error::Error::Update(_)),
                "{name} should be rejected"
            );
        }
    }

    #[test]
    fn picks_installer_with_version() {
        let assets = vec![
            json!({ "name": "VW Launcher_0.1.0_x64-setup.exe" }),
            json!({ "name": "VW Launcher_0.2.0_x64-setup.exe" }),
            json!({ "name": "VW Launcher_0.2.0_x64.msi" }),
        ];
        let picked = pick_installer(&assets, "0.2.0").unwrap();
        assert_eq!(picked["name"], "VW Launcher_0.2.0_x64-setup.exe");
    }
}

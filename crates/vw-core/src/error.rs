use std::path::PathBuf;

pub type Result<T> = std::result::Result<T, Error>;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error(transparent)]
    Json(#[from] serde_json::Error),
    #[error("environment variable {0} is not set")]
    EnvMissing(&'static str),
    #[error("FiveM install not found at {0}")]
    InstallNotFound(PathBuf),
    #[error("path is outside the allow-list: {0}")]
    PathNotAllowed(PathBuf),
    #[error("network error: {0}")]
    Network(String),
    #[error("manifest missing or unreadable: {0}")]
    Manifest(String),
    #[error("update failed: {0}")]
    Update(String),
}

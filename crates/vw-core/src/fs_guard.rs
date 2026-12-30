use std::path::{Path, PathBuf};

use crate::error::{Error, Result};

const ALLOWED_DIRS: [&str; 4] = [
    "plugins/",
    "data/cache/",
    "data/server-cache/",
    "data/server-cache-priv/",
];

const ALLOWED_FILES: [&str; 2] = ["citizenfx.ini", "caches.xml"];

/// Allow a file listed in the manifest when it sits safely inside `app_dir`.
pub fn ensure_manifest_file_allowed(app_dir: &Path, target: &Path) -> Result<()> {
    let app = normalize(app_dir);
    let relative = normalize(target)
        .strip_prefix(&app)
        .map_err(|_| Error::PathNotAllowed(target.to_path_buf()))?
        .to_string_lossy()
        .replace('\\', "/");
    let safe = !relative.is_empty()
        && !relative.contains(':')
        && relative
            .split('/')
            .all(|part| !part.is_empty() && part != "." && part != "..");
    if safe {
        Ok(())
    } else {
        Err(Error::PathNotAllowed(target.to_path_buf()))
    }
}

pub fn ensure_allowed(app_dir: &Path, target: &Path) -> Result<()> {
    let app = normalize(app_dir);
    let relative = normalize(target)
        .strip_prefix(&app)
        .map_err(|_| Error::PathNotAllowed(target.to_path_buf()))?
        .to_string_lossy()
        .replace('\\', "/");

    if ALLOWED_FILES.contains(&relative.as_str())
        || ALLOWED_DIRS.iter().any(|dir| relative.starts_with(dir))
    {
        Ok(())
    } else {
        Err(Error::PathNotAllowed(target.to_path_buf()))
    }
}

fn normalize(path: &Path) -> PathBuf {
    PathBuf::from(path.to_string_lossy().to_lowercase().replace('/', "\\"))
}

#[cfg(test)]
mod tests {
    use std::path::Path;

    use super::ensure_allowed;

    const APP: &str = r"C:\Users\me\AppData\Local\FiveM\FiveM.app";

    #[test]
    fn allows_listed_paths() {
        assert!(ensure_allowed(Path::new(APP), Path::new(&format!(r"{APP}\plugins\dxgi.dll"))).is_ok());
        assert!(ensure_allowed(Path::new(APP), Path::new(&format!(r"{APP}\CitizenFX.ini"))).is_ok());
    }

    #[test]
    fn rejects_game_and_outside_paths() {
        assert!(ensure_allowed(Path::new(APP), Path::new(&format!(r"{APP}\adhesive.dll"))).is_err());
        assert!(ensure_allowed(Path::new(APP), Path::new(r"D:\GTAV\GTA5.exe")).is_err());
        assert!(ensure_allowed(Path::new(APP), Path::new(&format!(r"{APP}\logs\x.log"))).is_err());
    }

    #[test]
    fn allows_manifest_files_only_inside_the_app_folder() {
        use super::ensure_manifest_file_allowed;
        assert!(
            ensure_manifest_file_allowed(
                Path::new(APP),
                Path::new(&format!(r"{APP}\bin\adhesive.dll")),
            )
            .is_ok()
        );
        assert!(
            ensure_manifest_file_allowed(
                Path::new(APP),
                Path::new(&format!(r"{APP}\..\..\evil.dll")),
            )
            .is_err()
        );
        assert!(
            ensure_manifest_file_allowed(Path::new(APP), Path::new(r"D:\GTAV\GTA5.exe")).is_err()
        );
    }
}

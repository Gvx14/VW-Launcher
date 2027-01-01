use serde::Serialize;
use tauri::Emitter;
use tauri_plugin_dialog::DialogExt;
use vw_core::{config, connect, diagnose, install::Install, logs, manifest, repair, server, update};

type CommandResult<T> = Result<T, String>;

#[derive(Serialize)]
struct InstallView {
    found: bool,
    install: Option<Install>,
}

#[derive(Serialize)]
struct LogView {
    path: String,
    lines: Vec<String>,
}

#[derive(Clone, Serialize)]
struct UpdateProgress {
    stage: &'static str,
    received: u64,
    total: u64,
}

fn install() -> Option<Install> {
    let config = config::load();
    match config.five_m_root {
        Some(root) => Install::at(&root).ok(),
        None => Install::detect().ok(),
    }
}

fn install_view(install: Option<Install>) -> InstallView {
    match install {
        Some(install) => InstallView {
            found: true,
            install: Some(install),
        },
        None => InstallView {
            found: false,
            install: None,
        },
    }
}

#[tauri::command]
async fn pick_path(
    app: tauri::AppHandle,
    kind: String,
    title: String,
    default_path: Option<String>,
) -> CommandResult<Option<String>> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        let mut builder = app.dialog().file().set_title(title);
        if let Some(current) = default_path.filter(|value| !value.trim().is_empty()) {
            let current = std::path::PathBuf::from(current);
            let folder = if current.is_dir() {
                Some(current)
            } else {
                current.parent().map(std::path::Path::to_path_buf)
            };
            if let Some(folder) = folder.filter(|folder| folder.is_dir()) {
                builder = builder.set_directory(folder);
            }
        }
        if kind == "file" {
            builder = builder.add_filter("FiveM", &["exe"]);
        }
        let chosen = if kind == "file" {
            builder.blocking_pick_file()
        } else {
            builder.blocking_pick_folder()
        };
        chosen
            .and_then(|path| path.into_path().ok())
            .map(|path| path.to_string_lossy().into_owned())
    })
    .await
    .map_err(|error| error.to_string())?;
    Ok(picked)
}

#[tauri::command]
fn set_fivem_root(path: String) -> CommandResult<InstallView> {
    let root = std::path::PathBuf::from(path);
    let install = Install::at(&root).map_err(|error| error.to_string())?;
    let mut current = config::load();
    current.five_m_root = Some(root.clone());
    config::save(&current).map_err(|error| error.to_string())?;
    let _ = vw_core::install::remember_root(&root);
    Ok(install_view(Some(install)))
}

#[tauri::command]
fn set_game_path(path: String) -> CommandResult<InstallView> {
    let existing = install().ok_or_else(|| "FiveM install not found".to_string())?;
    existing
        .set_game_path(std::path::Path::new(&path))
        .map_err(|error| error.to_string())?;
    Ok(install_view(install()))
}

#[tauri::command]
fn app_version() -> &'static str {
    env!("CARGO_PKG_VERSION")
}

#[tauri::command]
fn install_info() -> InstallView {
    install_view(install())
}

#[tauri::command]
async fn check_files(verify_hash: bool) -> CommandResult<serde_json::Value> {
    tauri::async_runtime::spawn_blocking(move || {
        let install = install().ok_or("FiveM install not found")?;
        let found = manifest::load(&config::dir()).map_err(|error| error.to_string())?;
        let report = found.check(&install, verify_hash);
        serde_json::to_value(report).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn play() -> CommandResult<String> {
    let uri = connect::uri(&config::load().server.host);
    connect::open(&uri).map_err(|error| error.to_string())?;
    Ok(uri)
}

#[tauri::command]
fn read_log(lines: usize) -> CommandResult<Option<LogView>> {
    let Some(install) = install() else {
        return Ok(None);
    };
    let Some(entry) = logs::newest(&install).map_err(|error| error.to_string())? else {
        return Ok(None);
    };
    let tail = logs::tail(&entry.path, lines).map_err(|error| error.to_string())?;
    Ok(Some(LogView {
        path: entry.path.display().to_string(),
        lines: tail,
    }))
}

#[tauri::command]
fn run_diagnosis() -> CommandResult<diagnose::Diagnosis> {
    let install = install().ok_or("FiveM install not found")?;
    let entry = logs::newest(&install)
        .map_err(|error| error.to_string())?
        .ok_or("no logs found")?;
    let lines = logs::tail(&entry.path, 4000).map_err(|error| error.to_string())?;
    Ok(diagnose::run(&lines))
}

#[tauri::command]
async fn server_status() -> CommandResult<server::Status> {
    let target = config::load().server.status_url;
    let cache = config::dir().join("server_endpoint.json");
    tauri::async_runtime::spawn_blocking(move || server::live_status(&target, &cache))
    .await
    .map_err(|error| error.to_string())
}

fn backup_dir() -> std::path::PathBuf {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis())
        .unwrap_or(0);
    config::dir().join("backup").join(stamp.to_string())
}

fn repair_rules(install: &Install) -> Vec<String> {
    let Ok(Some(entry)) = logs::newest(install) else {
        return Vec::new();
    };
    let Ok(lines) = logs::tail(&entry.path, 4000) else {
        return Vec::new();
    };
    let mut rules: Vec<String> = diagnose::run(&lines)
        .findings
        .into_iter()
        .map(|finding| finding.rule.to_string())
        .collect();
    rules.sort();
    rules.dedup();
    rules
}

#[tauri::command]
async fn repair_plan() -> CommandResult<repair::Plan> {
    tauri::async_runtime::spawn_blocking(|| {
        let install = install().ok_or_else(|| "FiveM install not found".to_string())?;
        let rules = repair_rules(&install);
        Ok(repair::plan(&install, &rules, &backup_dir()))
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn repair_apply() -> CommandResult<repair::Outcome> {
    tauri::async_runtime::spawn_blocking(|| {
        let install = install().ok_or_else(|| "FiveM install not found".to_string())?;
        let rules = repair_rules(&install);
        let plan = repair::plan(&install, &rules, &backup_dir());
        repair::apply(&install, &plan).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn repair_game_files() -> CommandResult<repair::FileOutcome> {
    tauri::async_runtime::spawn_blocking(|| {
        let install = install().ok_or_else(|| "FiveM install not found".to_string())?;
        let manifest = manifest::load(&config::dir()).map_err(|error| error.to_string())?;
        repair::backup_changed(&install, &manifest, &backup_dir()).map_err(|error| error.to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn start_fivem() -> CommandResult<()> {
    let install = install().ok_or_else(|| "FiveM install not found".to_string())?;
    if !install.executable.is_file() {
        return Err("FiveM file not found".to_string());
    }
    std::process::Command::new(&install.executable)
        .current_dir(&install.root_dir)
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn open_folder(path: String) -> CommandResult<()> {
    if !std::path::Path::new(&path).is_dir() {
        return Err("folder not found".to_string());
    }
    launch(&path)
}

#[tauri::command]
fn open_url(url: String) -> CommandResult<()> {
    let safe = url.starts_with("https://")
        && !url.contains('"')
        && !url.chars().any(char::is_whitespace);
    if !safe {
        return Err("only https links are allowed".to_string());
    }
    launch(&url)
}

#[cfg(target_os = "windows")]
fn launch(target: &str) -> CommandResult<()> {
    std::process::Command::new("cmd")
        .args(["/C", "start", "", target])
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(target_os = "macos")]
fn launch(target: &str) -> CommandResult<()> {
    std::process::Command::new("open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(all(unix, not(target_os = "macos")))]
fn launch(target: &str) -> CommandResult<()> {
    std::process::Command::new("xdg-open")
        .arg(target)
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[tauri::command]
fn get_settings() -> config::Config {
    config::load()
}

#[tauri::command]
fn set_language(language: config::Language) -> CommandResult<()> {
    let mut current = config::load();
    current.language = language;
    config::save(&current).map_err(|error| error.to_string())
}

#[tauri::command]
fn complete_setup() -> CommandResult<()> {
    let mut current = config::load();
    current.setup_done = true;
    config::save(&current).map_err(|error| error.to_string())
}

fn update_repo() -> String {
    update::repo_or_default(config::load().update_repo.as_deref())
}

#[tauri::command]
async fn refresh_manifest(force: bool) -> CommandResult<manifest::RefreshOutcome> {
    tauri::async_runtime::spawn_blocking(move || {
        manifest::refresh(&config::dir(), &update_repo(), force)
    })
    .await
    .map_err(|error| error.to_string())?
    .map_err(|error| error.to_string())
}

#[tauri::command]
async fn update_check() -> CommandResult<update::UpdateInfo> {
    tauri::async_runtime::spawn_blocking(|| {
        let release = update::check(&update_repo(), env!("CARGO_PKG_VERSION"))?;
        Ok::<_, vw_core::Error>(release.info)
    })
    .await
    .map_err(|error| error.to_string())?
    .map_err(|error| error.to_string())
}

#[tauri::command]
async fn update_install(app: tauri::AppHandle) -> CommandResult<()> {
    let release = tauri::async_runtime::spawn_blocking(|| {
        let repo = update_repo();
        let release = update::check(&repo, env!("CARGO_PKG_VERSION"))?;
        if !release.info.available {
            return Err(vw_core::Error::Update("already up to date".into()));
        }
        Ok::<_, vw_core::Error>(release)
    })
    .await
    .map_err(|error| error.to_string())?
    .map_err(|error| error.to_string())?;

    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: "downloading",
            received: 0,
            total: release.info.size,
        },
    );

    let latest = release.info.latest.clone();
    let dir = config::dir().join("update");
    let handle = app.clone();
    let downloaded = tauri::async_runtime::spawn_blocking(move || {
        let mut last_percent: u64 = u64::MAX;
        let result = update::download(&release, &dir, |stage, received, total| {
            if stage == "verifying" {
                let _ = handle.emit(
                    "update-progress",
                    UpdateProgress {
                        stage,
                        received,
                        total,
                    },
                );
                return;
            }
            let percent = if total > 0 {
                received.saturating_mul(100) / total
            } else {
                0
            };
            if percent == last_percent {
                return;
            }
            last_percent = percent;
            let _ = handle.emit(
                "update-progress",
                UpdateProgress {
                    stage,
                    received,
                    total,
                },
            );
            // Hold the completed download briefly so the 100% state is visible.
            if percent == 100 {
                std::thread::sleep(std::time::Duration::from_millis(400));
            }
        });
        result
    })
    .await
    .map_err(|error| error.to_string())?;
    let installer = downloaded.map_err(|error| error.to_string())?;
    // Keep the verifying state on screen long enough for the user to see it.
    let _ = tauri::async_runtime::spawn_blocking(|| {
        std::thread::sleep(std::time::Duration::from_millis(600));
    })
    .await;

    let _ = app.emit(
        "update-progress",
        UpdateProgress {
            stage: "installing",
            received: 0,
            total: 0,
        },
    );
    launch_installer(&installer, &latest).map_err(|error| error.to_string())?;
    // Let the UI paint the installing state before the app closes.
    let _ = tauri::async_runtime::spawn_blocking(|| {
        std::thread::sleep(std::time::Duration::from_millis(1200));
    })
    .await;
    app.exit(0);
    Ok(())
}

#[derive(Serialize)]
struct UpdateFailure {
    version: String,
    code: i32,
}

/// Parse the `version|code` marker written by the update script.
fn parse_update_failure(text: &str) -> Option<UpdateFailure> {
    let (version, code) = text.trim().split_once('|')?;
    let version = version.trim();
    if version.is_empty()
        || !version
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '+'))
    {
        return None;
    }
    let code = code.trim().parse::<i32>().ok()?;
    Some(UpdateFailure {
        version: version.to_string(),
        code,
    })
}

/// Read the marker that the update script writes when an install fails.
/// Reading keeps a valid file, so a repeated call or a closed app does not lose it.
/// A malformed or unreadable marker is removed so it does not stay behind.
fn read_update_failure(path: &std::path::Path) -> Option<UpdateFailure> {
    match std::fs::read_to_string(path) {
        Ok(text) => {
            let failure = parse_update_failure(&text);
            if failure.is_none() {
                let _ = std::fs::remove_file(path);
            }
            failure
        }
        Err(error) => {
            if error.kind() != std::io::ErrorKind::NotFound {
                let _ = std::fs::remove_file(path);
            }
            None
        }
    }
}

#[tauri::command]
fn update_failure() -> Option<UpdateFailure> {
    read_update_failure(&config::dir().join("update_failed.txt"))
}

/// Remove the marker after the player closes the dialog or tries again.
#[tauri::command]
fn clear_update_failure() {
    let path = config::dir().join("update_failed.txt");
    let _ = std::fs::remove_file(&path);
}

#[cfg(target_os = "windows")]
fn update_script(
    pid: u32,
    app: &std::path::Path,
    marker: &std::path::Path,
    version: &str,
    inst: &std::path::Path,
) -> String {
    // Wait for this process to exit, back up the current exe, run the installer,
    // and restore the backup if it fails so a bad update cannot brick the app.
    // On failure: restore, delete the backup and downloaded setup files, write a
    // marker so the restored app can tell the user, then relaunch the app.
    format!(
        "Wait-Process -Id {pid} -Timeout 30 -ErrorAction SilentlyContinue; \
         $app='{app}'; $bak=\"$app.bak\"; $marker='{marker}'; $ver='{version}'; $code=-1; \
         if (Test-Path $app) {{ Copy-Item $app $bak -Force }}; \
         try {{ \
             $p = Start-Process -FilePath '{inst}' -ArgumentList '/VERYSILENT /NORESTART' -Wait -PassThru -ErrorAction Stop; \
             $code = $p.ExitCode; \
             if ($p.ExitCode -ne 0 -or -not (Test-Path $app)) {{ \
                 if ($code -eq 0) {{ $code = -1 }}; \
                 throw 'install failed' \
             }}; \
             if (Test-Path $bak) {{ Remove-Item $bak -Force -ErrorAction SilentlyContinue }}; \
             if (Test-Path $marker) {{ Remove-Item $marker -Force -ErrorAction SilentlyContinue }} \
         }} catch {{ \
             if ($code -eq 0) {{ $code = -1 }}; \
             if (Test-Path $bak) {{ try {{ Copy-Item $bak $app -Force -ErrorAction Stop; Remove-Item $bak -Force -ErrorAction SilentlyContinue }} catch {{}} }}; \
             Set-Content -LiteralPath $marker -Value (\"{{0}}|{{1}}\" -f $ver, $code) -Encoding ASCII -ErrorAction SilentlyContinue \
         }} finally {{ \
             Get-ChildItem -Path (Split-Path -Parent '{inst}') -Filter '*-setup.exe' -File | Remove-Item -Force -ErrorAction SilentlyContinue; \
             Start-Sleep -Seconds 2; \
             if (-not (Get-Process -Name 'vw-launcher' -ErrorAction SilentlyContinue)) {{ Start-Process -FilePath $app -ErrorAction SilentlyContinue }} \
         }}",
        pid = pid,
        app = app.display().to_string().replace('\'', "''"),
        marker = marker.display().to_string().replace('\'', "''"),
        version = version.replace('\'', "''"),
        inst = inst.display().to_string().replace('\'', "''")
    )
}

#[cfg(target_os = "windows")]
fn launch_installer(path: &std::path::Path, version: &str) -> CommandResult<()> {
    let app_exe = std::env::current_exe().map_err(|error| error.to_string())?;
    let marker = config::dir().join("update_failed.txt");
    let script = update_script(std::process::id(), &app_exe, &marker, version, path);
    std::process::Command::new("powershell")
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod update_failure_tests {
    use super::{parse_update_failure, read_update_failure};
    use std::path::PathBuf;

    fn temp_marker(name: &str) -> PathBuf {
        let dir = std::env::temp_dir().join(format!("vw-update-failure-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).expect("temp dir");
        dir.join(name)
    }

    #[test]
    fn valid_marker_is_kept() {
        let path = temp_marker("valid.txt");
        std::fs::write(&path, "1.2.6|5\n").unwrap();
        let failure = read_update_failure(&path).expect("valid marker");
        assert_eq!(failure.version, "1.2.6");
        assert_eq!(failure.code, 5);
        assert!(path.exists(), "valid marker must stay");
        let _ = std::fs::remove_file(&path);
    }

    #[test]
    fn malformed_or_empty_version_markers_are_removed() {
        for (i, content) in ["", "|5", "1.2.6|", "1.2.6|abc", "garbage", "bad version|5"]
            .iter()
            .enumerate()
        {
            let path = temp_marker(&format!("bad-{i}.txt"));
            std::fs::write(&path, content).unwrap();
            assert!(read_update_failure(&path).is_none(), "content: {content:?}");
            assert!(!path.exists(), "marker must be removed for {content:?}");
        }
    }

    #[test]
    fn non_utf8_marker_is_removed() {
        let path = temp_marker("binary.txt");
        std::fs::write(&path, [0xff, 0xfe, 0x00]).unwrap();
        assert!(read_update_failure(&path).is_none());
        assert!(!path.exists());
    }

    #[test]
    fn missing_marker_is_fine() {
        let path = temp_marker("missing.txt");
        let _ = std::fs::remove_file(&path);
        assert!(read_update_failure(&path).is_none());
        assert!(parse_update_failure("1.2.6|0").is_some());
    }
}

#[cfg(all(test, target_os = "windows"))]
mod update_script_tests {
    use super::update_script;
    use std::path::Path;

    #[test]
    fn failure_path_restores_then_removes_backup_setup_and_writes_marker() {
        let script = update_script(
            42,
            Path::new("C:/Apps/vw-launcher.exe"),
            Path::new("C:/Data/update_failed.txt"),
            "1.2.6",
            Path::new("C:/Data/update/VW.Launcher_1.2.6_x64-setup.exe"),
        );
        assert!(script.contains("Wait-Process -Id 42"));
        assert!(script.contains("$app='C:/Apps/vw-launcher.exe'"));
        assert!(script.contains("$marker='C:/Data/update_failed.txt'"));
        let catch_start = script.find("} catch {").expect("catch block");
        let finally_start = script.find("} finally {").expect("finally block");
        let catch = &script[catch_start..finally_start];
        let finally = &script[finally_start..];
        let restore = catch
            .find("Copy-Item $bak $app -Force -ErrorAction Stop; Remove-Item $bak -Force")
            .expect("restore then remove backup");
        let marker = catch.find("Set-Content -LiteralPath $marker").expect("write marker");
        assert!(restore < marker);
        let setup = finally
            .find("Get-ChildItem -Path (Split-Path -Parent 'C:/Data/update/VW.Launcher_1.2.6_x64-setup.exe') -Filter '*-setup.exe' -File | Remove-Item -Force")
            .expect("remove setup files in finally");
        let sleep = finally.find("Start-Sleep -Seconds 2").expect("sleep in finally");
        assert!(setup < sleep);
        // Setup cleanup must appear exactly once and only in finally.
        assert_eq!(
            script.matches("Get-ChildItem -Path (Split-Path -Parent").count(),
            1
        );
        assert!(!catch.contains("Get-ChildItem"));
    }

    #[test]
    fn single_quotes_in_paths_are_escaped() {
        let script = update_script(
            7,
            Path::new("C:/O'Brien/vw-launcher.exe"),
            Path::new("C:/O'Brien/update_failed.txt"),
            "1.2.6",
            Path::new("C:/O'Brien/update/setup.exe"),
        );
        assert!(script.contains("$app='C:/O''Brien/vw-launcher.exe'"));
        assert!(script.contains("$marker='C:/O''Brien/update_failed.txt'"));
        assert!(script.contains("Split-Path -Parent 'C:/O''Brien/update/setup.exe'"));
    }
}

#[cfg(not(target_os = "windows"))]
fn launch_installer(_path: &std::path::Path, _version: &str) -> CommandResult<()> {
    Err("self-update is only supported on Windows".to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            app_version,
            install_info,
            pick_path,
            set_fivem_root,
            set_game_path,
            check_files,
            play,
            read_log,
            run_diagnosis,
            server_status,
            update_check,
            update_install,
            update_failure,
            clear_update_failure,
            refresh_manifest,
            get_settings,
            set_language,
            complete_setup,
            repair_plan,
            repair_apply,
            repair_game_files,
            start_fivem,
            open_folder,
            open_url
        ])
        .run(tauri::generate_context!())
        .expect("failed to start VW Launcher");
}

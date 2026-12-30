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
    tauri::async_runtime::spawn_blocking(move || match server::status(&target) {
        Ok(status) => status,
        Err(_) => server::offline(0),
    })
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
    launch_installer(&installer).map_err(|error| error.to_string())?;
    // Let the UI paint the installing state before the app closes.
    let _ = tauri::async_runtime::spawn_blocking(|| {
        std::thread::sleep(std::time::Duration::from_millis(1200));
    })
    .await;
    app.exit(0);
    Ok(())
}

#[cfg(target_os = "windows")]
fn launch_installer(path: &std::path::Path) -> CommandResult<()> {
    let app_exe = std::env::current_exe().map_err(|error| error.to_string())?;
    // Wait for this process to exit, back up the current exe, run the installer,
    // and restore the backup if it fails so a bad update cannot brick the app.
    let script = format!(
        "Wait-Process -Id {pid} -Timeout 30 -ErrorAction SilentlyContinue; \
         $app='{app}'; $bak=\"$app.bak\"; \
         if (Test-Path $app) {{ Copy-Item $app $bak -Force }}; \
         $p = Start-Process -FilePath '{inst}' -ArgumentList '/VERYSILENT /NORESTART' -Wait -PassThru; \
         if ($p.ExitCode -ne 0 -or -not (Test-Path $app)) {{ \
             if (Test-Path $bak) {{ Copy-Item $bak $app -Force }}; \
             Start-Process -FilePath $app \
         }} else {{ \
             if (Test-Path $bak) {{ Remove-Item $bak -Force }}; \
             Get-ChildItem -Path (Split-Path -Parent '{inst}') -Filter '*-setup.exe' -File | Remove-Item -Force -ErrorAction SilentlyContinue; \
             Start-Sleep -Seconds 2; \
             if (-not (Get-Process -Name 'vw-launcher' -ErrorAction SilentlyContinue)) {{ Start-Process -FilePath $app }} \
         }}",
        pid = std::process::id(),
        app = app_exe.display().to_string().replace('\'', "''"),
        inst = path.display().to_string().replace('\'', "''")
    );
    std::process::Command::new("powershell")
        .args(["-NoProfile", "-WindowStyle", "Hidden", "-Command", &script])
        .stdin(std::process::Stdio::null())
        .stdout(std::process::Stdio::null())
        .stderr(std::process::Stdio::null())
        .spawn()
        .map(|_| ())
        .map_err(|error| error.to_string())
}

#[cfg(not(target_os = "windows"))]
fn launch_installer(_path: &std::path::Path) -> CommandResult<()> {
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

use std::path::PathBuf;
use std::process::ExitCode;

use vw_core::{config, connect, diagnose, install::Install, logs, manifest, repair, server, update};

fn main() -> ExitCode {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let command = args.first().map(String::as_str).unwrap_or("help");
    let rest = &args[args.len().min(1)..];

    match run(command, rest) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("error: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run(command: &str, rest: &[String]) -> Result<(), Box<dyn std::error::Error>> {
    let config = config::load();
    let install = match &config.five_m_root {
        Some(root) => Install::at(root).ok(),
        None => Install::detect().ok(),
    };

    match command {
        "info" => {
            let install = install.ok_or("FiveM install not found")?;
            print_json(&install)?;
        }
        "snapshot" => {
            let install = install.ok_or("FiveM install not found")?;
            let path = rest
                .first()
                .map(PathBuf::from)
                .unwrap_or_else(|| manifest::default_path(&config::dir()));
            let scanned = manifest::Manifest::scan(&install);
            scanned.write(&path)?;
            println!("wrote {} entries to {}", scanned.files.len(), path.display());
        }
        "check" => {
            let install = install.ok_or("FiveM install not found")?;
            let found = match rest.first() {
                Some(path) => manifest::Manifest::read(&PathBuf::from(path))?,
                None => manifest::load(&config::dir())?,
            };
            let report = found.check(&install, false);
            print_json(&report)?;
        }
        "manifest" => print_json(&manifest::info(&config::dir())?)?,
        "manifest-refresh" => {
            let repo = update::repo_or_default(config.update_repo.as_deref());
            let outcome = manifest::refresh(&config::dir(), &repo, true)?;
            print_json(&outcome)?;
        }
        "play" => {
            let uri = connect::uri(&config.server.host);
            println!("{uri}");
            connect::open(&uri)?;
        }
        "logs" => {
            let install = install.ok_or("FiveM install not found")?;
            let lines: usize = rest.first().and_then(|v| v.parse().ok()).unwrap_or(40);
            match logs::newest(&install)? {
                Some(entry) => {
                    println!("{}", entry.path.display());
                    for line in logs::tail(&entry.path, lines)? {
                        println!("{line}");
                    }
                }
                None => println!("no logs found"),
            }
        }
        "diagnose" => {
            let install = install.ok_or("FiveM install not found")?;
            let entry = logs::newest(&install)?.ok_or("no logs found")?;
            let lines = logs::tail(&entry.path, 4000)?;
            print_json(&diagnose::run(&lines))?;
        }
        "repair" => {
            let install = install.ok_or("FiveM install not found")?;
            let entry = logs::newest(&install)?.ok_or("no logs found")?;
            let lines = logs::tail(&entry.path, 4000)?;
            let rules: Vec<String> = diagnose::run(&lines)
                .findings
                .iter()
                .map(|finding| finding.rule.to_string())
                .collect();
            let backup = config::dir().join("backup").join("latest");
            let plan = repair::plan(&install, &rules, &backup);
            if rest.first().is_some_and(|flag| flag == "--apply") {
                print_json(&repair::apply(&install, &plan)?)?;
            } else {
                print_json(&plan)?;
            }
        }
        "status" => print_json(&server::status(&config.server.status_url)?)?,
        _ => print_help(),
    }

    Ok(())
}

fn print_json<T: serde::Serialize>(value: &T) -> Result<(), Box<dyn std::error::Error>> {
    println!("{}", serde_json::to_string_pretty(value)?);
    Ok(())
}

fn print_help() {
    println!(
        "vw-cli <command>\n\n\
         info              show the detected FiveM install\n\
         snapshot [path]   write manifest.json from this machine\n\
         check [path]      compare the install against a manifest\n\
         manifest          show which manifest is in use\n\
         manifest-refresh  download the newest manifest from the latest release\n\
         play              open the server from config\n\
         logs [n]          show the last n lines of the newest log\n\
         diagnose          run the crash rules on the newest log\n\
         repair [--apply]  show or run the repair plan\n\
         status            read the server status endpoint"
    );
}

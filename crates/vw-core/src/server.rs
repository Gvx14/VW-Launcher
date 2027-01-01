use std::path::Path;
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{Error, Result};

const PUBLIC_LIST_MARKER: &str = "/api/servers/single/";
const USER_AGENT: &str = concat!("VW-Launcher/", env!("CARGO_PKG_VERSION"));

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Status {
    pub online: bool,
    /// True when the server process answers on its own address but is not listed yet.
    #[serde(default)]
    pub starting: bool,
    pub clients: usize,
    pub max_clients: usize,
    pub resources: usize,
    pub latency_ms: u128,
    /// Direct server address from the public list. Internal only.
    #[serde(skip)]
    pub endpoint: Option<String>,
}

/// Read server status from either:
/// - the Cfx.re public server list entry (`.../api/servers/single/<join code>`), or
/// - a direct FiveM server base URL (`/info.json` + `/players.json`).
pub fn status(base_url: &str) -> Result<Status> {
    let url = base_url.trim().trim_end_matches('/');
    if url.contains(PUBLIC_LIST_MARKER) {
        public_list_status(url)
    } else {
        direct_status(url)
    }
}

fn http_client(timeout: Duration) -> Result<reqwest::blocking::Client> {
    reqwest::blocking::Client::builder()
        .timeout(timeout)
        .user_agent(USER_AGENT)
        .build()
        .map_err(|error| Error::Network(error.to_string()))
}

fn public_list_status(url: &str) -> Result<Status> {
    let client = http_client(Duration::from_secs(8))?;
    let started = Instant::now();
    let payload = client
        .get(url)
        .send()
        .and_then(|response| response.error_for_status())
        .and_then(|response| response.json::<Value>())
        .map_err(|error| Error::Network(error.to_string()))?;

    let mut status = parse_public_list(&payload)?;
    status.latency_ms = started.elapsed().as_millis();
    Ok(status)
}

fn parse_public_list(value: &Value) -> Result<Status> {
    let data = match value.get("Data") {
        Some(data) if data.is_object() => data,
        _ if value.get("EndPoint").is_some() && value.is_object() => value,
        _ => return Err(Error::Network("server is not listed".into())),
    };

    let number = |key: &str| data.get(key).and_then(Value::as_u64).map(|n| n as usize);
    let vars_max = data
        .pointer("/vars/sv_maxclients")
        .and_then(|value| {
            value
                .as_u64()
                .map(|n| n as usize)
                .or_else(|| value.as_str().and_then(|text| text.parse().ok()))
        })
        .unwrap_or(0);

    Ok(Status {
        online: true,
        clients: number("clients")
            .or_else(|| number("selfReportedClients"))
            .unwrap_or(0),
        max_clients: number("sv_maxclients")
            .or_else(|| number("svMaxclients"))
            .unwrap_or(vars_max),
        resources: data
            .get("resources")
            .and_then(Value::as_array)
            .map(Vec::len)
            .unwrap_or(0),
        latency_ms: 0,
        starting: false,
        endpoint: first_endpoint(data),
    })
}

/// Pick the first direct server address from `connectEndPoints`.
fn first_endpoint(data: &Value) -> Option<String> {
    let raw = data
        .get("connectEndPoints")
        .and_then(Value::as_array)?
        .iter()
        .filter_map(Value::as_str)
        .map(str::trim)
        .find(|value| !value.is_empty())?;
    if raw.starts_with("http://") || raw.starts_with("https://") {
        Some(raw.trim_end_matches('/').to_string())
    } else {
        Some(format!("http://{}", raw.trim_end_matches('/')))
    }
}

fn fetch_info(client: &reqwest::blocking::Client, base: &str) -> Result<Value> {
    client
        .get(format!("{base}/info.json"))
        .send()
        .and_then(|response| response.error_for_status())
        .and_then(|response| response.json::<Value>())
        .map_err(|error| Error::Network(error.to_string()))
}

fn direct_status(base: &str) -> Result<Status> {
    let client = http_client(Duration::from_secs(4))?;

    let started = Instant::now();
    let info = fetch_info(&client, base)?;

    let vars = info.get("vars").cloned().unwrap_or_default();
    let text = |key: &str| {
        vars.get(key)
            .and_then(|value| value.as_str())
            .map(str::to_string)
    };

    let clients = client
        .get(format!("{base}/players.json"))
        .send()
        .and_then(|response| response.json::<Vec<Value>>())
        .map(|players| players.len())
        .unwrap_or(0);

    Ok(Status {
        online: true,
        clients,
        max_clients: text("sv_maxclients")
            .and_then(|value| value.parse().ok())
            .unwrap_or(0),
        resources: info
            .get("resources")
            .and_then(|value| value.as_array())
            .map(Vec::len)
            .unwrap_or(0),
        latency_ms: started.elapsed().as_millis(),
        starting: false,
        endpoint: None,
    })
}

pub fn offline(latency_ms: u128) -> Status {
    Status {
        latency_ms,
        ..Default::default()
    }
}

/// The server listens on its game port before it is listed on Cfx.re.
pub fn starting() -> Status {
    Status {
        starting: true,
        ..Default::default()
    }
}

/// Read the status with a cached direct endpoint.
///
/// The public list only has two states. While the server boots, its own
/// `/info.json` answers before Cfx.re lists it, so a quick probe of the last
/// known direct address separates "starting" from "offline".
pub fn live_status(base_url: &str, cache_file: &Path) -> Status {
    match status(base_url) {
        Ok(result) => {
            if let Some(endpoint) = result.endpoint.as_deref() {
                save_endpoint(cache_file, base_url, endpoint);
            }
            result
        }
        Err(_) => {
            if let Some(endpoint) = load_endpoint(cache_file, base_url)
                && probe_direct(&endpoint).is_ok()
            {
                return starting();
            }
            offline(0)
        }
    }
}

#[derive(Serialize, Deserialize)]
struct CachedEndpoint {
    status_url: String,
    endpoint: String,
}

fn load_endpoint(cache_file: &Path, base_url: &str) -> Option<String> {
    let text = std::fs::read_to_string(cache_file).ok()?;
    let cached: CachedEndpoint = serde_json::from_str(&text).ok()?;
    (cached.status_url == base_url).then_some(cached.endpoint)
}

fn save_endpoint(cache_file: &Path, base_url: &str, endpoint: &str) {
    if load_endpoint(cache_file, base_url).as_deref() == Some(endpoint) {
        return;
    }
    let cached = CachedEndpoint {
        status_url: base_url.to_string(),
        endpoint: endpoint.to_string(),
    };
    if let Some(parent) = cache_file.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(text) = serde_json::to_string(&cached) {
        let _ = std::fs::write(cache_file, text);
    }
}

/// Check that the server answers on its own game port.
pub fn probe_direct(base: &str) -> Result<()> {
    let client = http_client(Duration::from_secs(2))?;
    let payload = fetch_info(&client, base.trim_end_matches('/'))?;
    if payload.is_object() {
        Ok(())
    } else {
        Err(Error::Network("server is not answering".into()))
    }
}

#[cfg(test)]
mod tests {
    use super::{live_status, parse_public_list, starting, status};
    use serde_json::json;
    use std::io::{Read, Write};

    #[test]
    fn parses_public_list_entry() {
        let payload = json!({
            "EndPoint": "abc123",
            "Data": {
                "clients": 969,
                "sv_maxclients": 2048,
                "resources": ["a", "b", "c"],
                "vars": { "sv_maxclients": "2048" }
            }
        });
        let parsed = parse_public_list(&payload).unwrap();
        assert!(parsed.online);
        assert_eq!(parsed.clients, 969);
        assert_eq!(parsed.max_clients, 2048);
        assert_eq!(parsed.resources, 3);
    }

    #[test]
    fn uses_vars_when_max_clients_missing() {
        let payload = json!({
            "Data": {
                "selfReportedClients": 12,
                "vars": { "sv_maxclients": "64" }
            }
        });
        let parsed = parse_public_list(&payload).unwrap();
        assert_eq!(parsed.clients, 12);
        assert_eq!(parsed.max_clients, 64);
    }

    #[test]
    fn rejects_response_without_server_data() {
        assert!(parse_public_list(&json!({ "error": "404 Not Found" })).is_err());
        assert!(parse_public_list(&json!({ "Data": null })).is_err());
    }

    #[test]
    fn rejects_unreachable_public_list_entry() {
        let result = status("http://127.0.0.1:9/api/servers/single/none");
        assert!(result.is_err());
    }

    #[test]
    fn reads_endpoint_and_online_is_not_starting() {
        let payload = json!({
            "Data": {
                "clients": 0,
                "connectEndPoints": ["203.0.113.5:30120"],
                "vars": { "sv_maxclients": "32" }
            }
        });
        let parsed = parse_public_list(&payload).unwrap();
        assert!(parsed.online);
        assert!(!parsed.starting);
        assert_eq!(parsed.endpoint.as_deref(), Some("http://203.0.113.5:30120"));
    }

    #[test]
    fn live_status_is_starting_when_server_answers_but_is_not_listed() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut buffer = [0u8; 512];
                let _ = stream.read(&mut buffer);
                let body = r#"{"vars":{"sv_maxclients":"32"}}"#;
                let response = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(response.as_bytes());
            }
        });
        let cache = std::env::temp_dir().join(format!("vw-endpoint-{port}.json"));
        let base_url = "http://127.0.0.1:9/api/servers/single/none";
        let endpoint = format!("http://127.0.0.1:{port}");
        let cached = json!({ "status_url": base_url, "endpoint": endpoint });
        std::fs::write(&cache, cached.to_string()).unwrap();

        let result = live_status(base_url, &cache);
        let _ = std::fs::remove_file(&cache);
        assert!(result.starting);
        assert!(!result.online);
    }

    #[test]
    fn live_status_is_offline_without_cache() {
        let cache = std::env::temp_dir().join("vw-endpoint-missing.json");
        let result = live_status("http://127.0.0.1:9/api/servers/single/none", &cache);
        assert!(!result.online);
        assert!(!result.starting);
    }

    #[test]
    fn starting_status_has_no_counts() {
        let status = starting();
        assert!(status.starting);
        assert!(!status.online);
        assert_eq!(status.clients, 0);
    }
}

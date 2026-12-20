use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::{Error, Result};

const PUBLIC_LIST_MARKER: &str = "/api/servers/single/";
const USER_AGENT: &str = concat!("VW-Launcher/", env!("CARGO_PKG_VERSION"));

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Status {
    pub online: bool,
    pub clients: usize,
    pub max_clients: usize,
    pub resources: usize,
    pub latency_ms: u128,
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
    })
}

fn direct_status(base: &str) -> Result<Status> {
    let client = http_client(Duration::from_secs(4))?;

    let started = Instant::now();
    let info = client
        .get(format!("{base}/info.json"))
        .send()
        .and_then(|response| response.json::<Value>())
        .map_err(|error| Error::Network(error.to_string()))?;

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
    })
}

pub fn offline(latency_ms: u128) -> Status {
    Status {
        latency_ms,
        ..Default::default()
    }
}

#[cfg(test)]
mod tests {
    use super::{parse_public_list, status};
    use serde_json::json;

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
}

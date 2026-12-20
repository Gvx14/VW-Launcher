use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};

use crate::error::{Error, Result};

#[derive(Debug, Default, Serialize, Deserialize)]
pub struct Status {
    pub online: bool,
    pub clients: usize,
    pub max_clients: usize,
    pub resources: usize,
    pub latency_ms: u128,
}

pub fn status(base_url: &str) -> Result<Status> {
    let base = base_url.trim_end_matches('/');
    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(4))
        .build()
        .map_err(|error| Error::Network(error.to_string()))?;

    let started = Instant::now();
    let info = client
        .get(format!("{base}/info.json"))
        .send()
        .and_then(|response| response.json::<serde_json::Value>())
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
        .and_then(|response| response.json::<Vec<serde_json::Value>>())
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

use serde::Serialize;

const EVIDENCE_LIMIT: usize = 3;
const EVIDENCE_WIDTH: usize = 180;

struct Rule {
    id: &'static str,
    needles: &'static [&'static str],
}

const RULES: &[Rule] = &[
    Rule {
        id: "connect_failed",
        needles: &["failed to connect", "connection timed out", "connection refused"],
    },
    Rule {
        id: "resource_failed",
        needles: &["failed to start resource", "could not start resource", "resource failed"],
    },
    Rule {
        id: "script_error",
        needles: &["script error", "attempt to index a nil value", "stack traceback"],
    },
    Rule {
        id: "missing_asset",
        needles: &["failed to load", "could not find", "err_gen_invalid"],
    },
    Rule {
        id: "out_of_memory",
        needles: &["out of memory", "failed to allocate", "heap limit"],
    },
    Rule {
        id: "gpu_device_lost",
        needles: &["device lost", "dxgi_error_device_removed", "gpu hang"],
    },
    Rule {
        id: "cache_lock",
        needles: &["could not lock file", "privcache", "database is locked"],
    },
    Rule {
        id: "reshade_blocked",
        needles: &["reshade", "blocked plugin"],
    },
];

#[derive(Debug, Serialize)]
pub struct Finding {
    pub rule: &'static str,
    pub evidence: Vec<String>,
}

#[derive(Debug, Default, Serialize)]
pub struct Diagnosis {
    pub lines_inspected: usize,
    pub findings: Vec<Finding>,
}

pub fn run(lines: &[String]) -> Diagnosis {
    let mut diagnosis = Diagnosis {
        lines_inspected: lines.len(),
        findings: Vec::new(),
    };

    for rule in RULES {
        let mut evidence = Vec::new();
        for line in lines {
            let lower = line.to_lowercase();
            if rule.needles.iter().any(|needle| lower.contains(needle)) {
                evidence.push(truncate(line));
                if evidence.len() == EVIDENCE_LIMIT {
                    break;
                }
            }
        }
        if !evidence.is_empty() {
            diagnosis.findings.push(Finding {
                rule: rule.id,
                evidence,
            });
        }
    }

    diagnosis
}

fn truncate(line: &str) -> String {
    if line.chars().count() <= EVIDENCE_WIDTH {
        return line.to_string();
    }
    let cut: String = line.chars().take(EVIDENCE_WIDTH).collect();
    format!("{cut}...")
}

#[cfg(test)]
mod tests {
    use super::run;

    #[test]
    fn finds_known_rules() {
        let lines = vec![
            "Loading resource".to_string(),
            "script error: attempt to index a nil value (global 'x')".to_string(),
            "Queue is full".to_string(),
        ];
        let diagnosis = run(&lines);
        let ids: Vec<&str> = diagnosis.findings.iter().map(|f| f.rule).collect();
        assert!(ids.contains(&"script_error"));
        assert_eq!(diagnosis.lines_inspected, 3);
    }
}

use std::collections::HashMap;
use std::path::Path;

use crate::error::Result;

#[derive(Debug, Default)]
pub struct Ini {
    sections: HashMap<String, HashMap<String, String>>,
}

impl Ini {
    pub fn load(path: &Path) -> Result<Self> {
        Ok(Self::parse(&std::fs::read_to_string(path)?))
    }

    pub fn parse(text: &str) -> Self {
        let mut sections: HashMap<String, HashMap<String, String>> = HashMap::new();
        let mut current = String::new();

        for raw in text.lines() {
            let line = raw.trim();
            if line.is_empty() || line.starts_with(';') || line.starts_with('#') {
                continue;
            }
            if let Some(name) = line.strip_prefix('[').and_then(|l| l.strip_suffix(']')) {
                current = name.trim().to_lowercase();
                sections.entry(current.clone()).or_default();
                continue;
            }
            if let Some((key, value)) = line.split_once('=') {
                sections
                    .entry(current.clone())
                    .or_default()
                    .insert(key.trim().to_lowercase(), value.trim().to_string());
            }
        }

        Self { sections }
    }

    pub fn get(&self, section: &str, key: &str) -> Option<&str> {
        self.sections
            .get(&section.to_lowercase())?
            .get(&key.to_lowercase())
            .map(String::as_str)
    }
}

#[cfg(test)]
mod tests {
    use super::Ini;

    const SAMPLE: &str = "[Game]\r\nIVPath=D:\\GTAV\r\nDefaultBuild=3258\r\n\r\n[Addons]\r\n    ReShade5=ID:f81014c2 acknowledged\r\n";

    #[test]
    fn reads_values_and_ignores_indent() {
        let ini = Ini::parse(SAMPLE);
        assert_eq!(ini.get("game", "ivpath"), Some("D:\\GTAV"));
        assert_eq!(ini.get("Game", "DefaultBuild"), Some("3258"));
        assert_eq!(ini.get("addons", "ReShade5"), Some("ID:f81014c2 acknowledged"));
    }
}

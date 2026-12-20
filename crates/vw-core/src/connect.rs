use crate::error::Result;

pub fn uri(host: &str) -> String {
    format!("fivem://connect/{}", host.trim())
}

pub fn open(uri: &str) -> Result<()> {
    std::process::Command::new("explorer")
        .arg(uri)
        .spawn()?
        .wait()?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::uri;

    #[test]
    fn builds_join_uri() {
        assert_eq!(uri("cfx.re/join/vqj3ymq"), "fivem://connect/cfx.re/join/vqj3ymq");
        assert_eq!(uri(" 127.0.0.1:30120 "), "fivem://connect/127.0.0.1:30120");
    }
}

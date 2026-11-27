//! Environment-based configuration. Secrets stay server-side; nothing here is logged verbatim.

/// Runtime configuration parsed from environment variables.
#[derive(Debug, Clone)]
pub struct Config {
    /// Port the API listens on.
    pub port: u16,
    /// SQLite connection string (`sqlite:<path>`).
    pub database_url: String,
    /// Base URL of an OpenAI-compatible provider (P1+). Empty means "not configured".
    pub ai_base_url: String,
    /// API key for the AI provider (P1+). Empty means "not configured".
    pub ai_api_key: String,
    /// Model name for the AI provider (P1+).
    pub ai_model: String,
}

impl Config {
    /// Reads configuration from the process environment with safe defaults.
    pub fn from_env() -> Self {
        Self {
            port: env_parse("PORT", 8000),
            database_url: env_or("DATABASE_URL", "sqlite:./data/kisan_sathi.db"),
            ai_base_url: env_string("AI_BASE_URL"),
            ai_api_key: env_string("AI_API_KEY"),
            ai_model: env_string("AI_MODEL"),
        }
    }

    /// Whether an AI provider is fully configured (base URL + key + model).
    pub fn ai_configured(&self) -> bool {
        !self.ai_base_url.is_empty() && !self.ai_api_key.is_empty() && !self.ai_model.is_empty()
    }
}

fn env_or(key: &str, default: &str) -> String {
    std::env::var(key).unwrap_or_else(|_| default.to_string())
}

/// Parses an env var as a number, falling back to `default` on missing/invalid values.
fn env_parse<T: std::str::FromStr>(key: &str, default: T) -> T {
    std::env::var(key)
        .ok()
        .and_then(|v| v.trim().parse().ok())
        .unwrap_or(default)
}

/// Reads an env var, treating missing or blank values as empty (unset).
fn env_string(key: &str) -> String {
    std::env::var(key).map(|v| v.trim().to_string()).unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ai_configured_requires_all_three() {
        let mut cfg = Config::from_env();
        cfg.ai_base_url = "https://example.test/v1".into();
        cfg.ai_model = "test-model".into();
        cfg.ai_api_key = String::new();
        assert!(!cfg.ai_configured(), "missing key must mean unconfigured");

        cfg.ai_api_key = "k".into();
        assert!(cfg.ai_configured());
    }
}

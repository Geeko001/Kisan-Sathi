//! Honest registry of external data sources: what's integrated, key-gated,
//! curated, official-link-only, or not integrated. No fabrication.

use axum::Json;
use serde_json::Value;

const SOURCES_JSON: &str = include_str!("../data/sources.json");

/// `GET /api/sources`
pub async fn list() -> Json<Value> {
    let sources: Vec<Value> = serde_json::from_str(SOURCES_JSON).unwrap_or_default();
    Json(serde_json::json!({
        "source": { "provider": "curated-registry", "retrieved_at": chrono::Utc::now().to_rfc3339() },
        "rule": "Only accessible, verified sources are integrated. Inaccessible or key-gated sources are documented with official links; nothing is fabricated. No scraping against access restrictions or CAPTCHA bypass; no fake data.",
        "count": sources.len(),
        "sources": sources,
    }))
}

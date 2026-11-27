//! Government schemes: curated catalogue with official sources. Not fake live
//! data — every entry carries official URL + verification date; users verify.

use axum::extract::Query;
use axum::Json;
use serde::Deserialize;
use serde_json::Value;

const SCHEMES_JSON: &str = include_str!("../data/schemes.json");

#[derive(Debug, Deserialize)]
pub struct SchemesParams {
    /// Case-insensitive substring filter over name/summary/category.
    #[serde(default)]
    pub q: Option<String>,
    /// `central` | `state`.
    #[serde(default)]
    pub level: Option<String>,
}

/// `GET /api/schemes?q=&level=`
pub async fn list(Query(params): Query<SchemesParams>) -> Json<Value> {
    let all: Vec<Value> = serde_json::from_str(SCHEMES_JSON).unwrap_or_default();
    let q = params.q.as_deref().unwrap_or("").trim().to_lowercase();
    let level = params.level.as_deref().unwrap_or("").trim().to_lowercase();

    let filtered: Vec<Value> = all
        .into_iter()
        .filter(|s| {
            if !level.is_empty()
                && s.get("level").and_then(|v| v.as_str()).map(|l| l.to_lowercase())
                    != Some(level.clone())
            {
                return false;
            }
            if q.is_empty() {
                return true;
            }
            let hay = format!(
                "{} {} {} {} {}",
                s.get("name").and_then(|v| v.as_str()).unwrap_or(""),
                s.get("name_hi").and_then(|v| v.as_str()).unwrap_or(""),
                s.get("summary").and_then(|v| v.as_str()).unwrap_or(""),
                s.get("summary_hi").and_then(|v| v.as_str()).unwrap_or(""),
                s.get("category").and_then(|v| v.as_str()).unwrap_or(""),
            )
            .to_lowercase();
            hay.contains(&q)
        })
        .collect();

    Json(serde_json::json!({
        "source": {
            "provider": "curated-official",
            "attribution": "Curated catalogue; official sources linked per scheme. Verify on the official portal.",
            "retrieved_at": chrono::Utc::now().to_rfc3339(),
        },
        "no_eligibility_guarantee": true,
        "count": filtered.len(),
        "schemes": filtered,
    }))
}

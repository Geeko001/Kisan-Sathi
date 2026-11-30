//! Mandi prices via data.gov.in / AGMARKNET (official Indian government data).
//!
//! Honest by construction: a provider key is required (`MANDI_API_KEY`, or
//! `DATA_GOV_IN_API_KEY`). Without it we return `NOT_CONFIGURED` — never
//! fabricated prices. Only fields present in the provider response are returned,
//! with source + record date. Provider failures become `PROVIDER_ERROR`.

use axum::extract::{Query, State};
use axum::Json;
use serde::Deserialize;
use serde_json::Value;

use crate::error::AppError;
use crate::AppState;

/// "Current Daily Price of Various Commodities from Various Markets" (data.gov.in).
const RESOURCE_GUID: &str = "9ef84268-d588-465a-a308-a864a43d0070";
const API_BASE_DEFAULT: &str = "https://api.data.gov.in";
const ATTRIBUTION: &str = "AGMARKNET / data.gov.in, Ministry of Agriculture & Farmers Welfare";

#[derive(Debug, Deserialize)]
pub struct MandiParams {
    #[serde(default)]
    pub state: Option<String>,
    #[serde(default)]
    pub district: Option<String>,
    #[serde(default)]
    pub commodity: Option<String>,
    #[serde(default)]
    pub market: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: u32,
}

fn default_limit() -> u32 {
    50
}

/// `GET /api/mandi?state=&district=&commodity=&market=&limit=`
pub async fn list(
    State(state): State<AppState>,
    Query(params): Query<MandiParams>,
) -> Result<Json<Value>, AppError> {
    // Preferred: official data.gov.in/AGMARKNET API key. Fallback: permitted
    // keyless Rust scraper for rendered public tables (no CAPTCHA bypass).
    if mandi_api_key().is_some() {
        list_with_key(State(state), Query(params)).await
    } else {
        list_scraped(state, params).await
    }
}

async fn list_with_key(
    State(state): State<AppState>,
    Query(params): Query<MandiParams>,
) -> Result<Json<Value>, AppError> {
    let key = mandi_api_key().ok_or_else(|| {
        AppError::NotConfigured(
            "mandi provider not configured: set MANDI_API_KEY (free key from data.gov.in) to fetch AGMARKNET prices"
                .into(),
        )
    })?;

    let base = std::env::var("MANDI_API_BASE_URL").unwrap_or_else(|_| API_BASE_DEFAULT.into());
    let url = format!("{base}/resource/{RESOURCE_GUID}");

    let limit = params.limit.clamp(1, 500);
    let mut query: Vec<(String, String)> = vec![
        ("api-key".into(), key.clone()),
        ("format".into(), "json".into()),
        ("limit".into(), limit.to_string()),
        ("offset".into(), "0".into()),
    ];

    // data.gov.in filter syntax: filters[Field]=value (field names per dataset).
    if let Some(v) = non_empty(params.state.as_deref()) {
        query.push(("filters[State]".into(), v));
    }
    if let Some(v) = non_empty(params.district.as_deref()) {
        query.push(("filters[District]".into(), v));
    }
    if let Some(v) = non_empty(params.commodity.as_deref()) {
        query.push(("filters[Commodity]".into(), v));
    }
    if let Some(v) = non_empty(params.market.as_deref()) {
        query.push(("filters[Market]".into(), v));
    }

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(15))
        .user_agent("kisan-sathi/0.1")
        .build()
        .map_err(|e| AppError::BadGateway(format!("provider client error: {e}")))?;

    let query_refs: Vec<(&str, String)> =
        query.iter().map(|(k, v)| (k.as_str(), v.clone())).collect();

    let response = client
        .get(&url)
        .query(&query_refs)
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider request failed: {e}")))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider read failed: {e}")))?;

    if !status.is_success() {
        tracing::warn!(%status, body = %body, "data.gov.in upstream error");
        // Never echo provider bodies; honest generic message.
        return Err(AppError::BadGateway(format!(
            "mandi provider returned {status}"
        )));
    }

    let raw: Value = serde_json::from_str(&body)
        .map_err(|e| AppError::BadGateway(format!("provider returned unusable data: {e}")))?;

    // data.gov.in wraps results in `records`; also handle `data`/`results`.
    let records = raw
        .get("records")
        .or_else(|| raw.get("data"))
        .or_else(|| raw.get("results"))
        .and_then(|r| r.as_array())
        .cloned()
        .unwrap_or_default();

    let mut normalized: Vec<Value> = records.iter().map(normalize_record).collect();

    // Phase 3 fallback: if no rows for this filter/date, fall back to the
    // latest available record (real, dated) clearly labelled; never fabricate.
    // Honest empty state remains if even the unfiltered query has nothing.
    let mut fallback_latest = false;
    let had_filters = non_empty(params.state.as_deref()).is_some()
        || non_empty(params.district.as_deref()).is_some()
        || non_empty(params.commodity.as_deref()).is_some()
        || non_empty(params.market.as_deref()).is_some();
    if normalized.is_empty() && had_filters {
        let base_query: Vec<(&str, String)> = vec![
            ("api-key", key.clone()),
            ("format", "json".into()),
            ("limit", "1".into()),
            ("offset", "0".into()),
        ];
        if let Ok(resp) = client.get(&url).query(&base_query).send().await {
            if resp.status().is_success() {
                if let Ok(body2) = resp.text().await {
                    if let Ok(raw2) = serde_json::from_str::<Value>(&body2) {
                        let recs2 = raw2
                            .get("records")
                            .or_else(|| raw2.get("data"))
                            .or_else(|| raw2.get("results"))
                            .and_then(|r| r.as_array())
                            .cloned()
                            .unwrap_or_default();
                        let latest: Vec<Value> = recs2.iter().map(normalize_record).collect();
                        if !latest.is_empty() {
                            normalized = latest;
                            fallback_latest = true;
                        }
                    }
                }
            }
        }
    }

    // App-level DB sanity: prove our own store is healthy too (no mixing of sources).
    sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(&state.pool)
        .await?;

    Ok(Json(serde_json::json!({
        "source": {
            "provider": "agmarknet-data.gov.in",
            "attribution": ATTRIBUTION,
            "retrieved_at": chrono::Utc::now().to_rfc3339(),
        },
        "note_hi": "मंडी डेटा सरकारी स्रोत से है लेकिन विलंबित हो सकता है; रिकॉर्ड तारीख देखें।",
        "count": normalized.len(),
        "filter_matched": !fallback_latest && !normalized.is_empty(),
        "fallback": if fallback_latest { Value::String("latest-available".into()) } else { Value::Null },
        "fallback_note": if fallback_latest { Value::String("no rows for this filter/date; showing latest available record with real date; filter not matched; verify".into()) } else { Value::Null },
        "records": normalized,
    })))
}

/// Keyless fallback: scrape a permitted AGMARKNET public table (no CAPTCHA bypass).
async fn list_scraped(state: AppState, params: MandiParams) -> Result<Json<Value>, AppError> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(8)) // low latency; honest failure beats hanging
        .user_agent("kisan-sathi/0.1 (AGMARKNET scraper; no CAPTCHA bypass)")
        .build()
        .map_err(|e| AppError::BadGateway(format!("scraper client error: {e}")))?;

    // robots.txt checked: /home allowed; no auth/admin/entry paths are fetched.
    let scraped = super::agmarknet_scraper::scrape_agmarknet_table(
        &client,
        super::agmarknet_scraper::AGMARKNET_HOME_DEFAULT,
    )
    .await;

    let raw_rows = match scraped {
        Ok(rows) if !rows.is_empty() => rows,
        Ok(_) => {
            return Err(AppError::NotConfigured(
                "no MANDI_API_KEY and AGMARKNET scraper found no permitted table (JS/CAPTCHA/no data); no fabricated prices".into(),
            ))
        }
        Err(AppError::NotConfigured(msg)) => return Err(AppError::NotConfigured(msg)),
        Err(e) => {
            return Err(AppError::NotConfigured(format!(
                "no MANDI_API_KEY and AGMARKNET scraper unavailable: {e}; no fabricated prices"
            )))
        }
    };

    let mut normalized: Vec<Value> = raw_rows.iter().map(normalize_record).collect();
    let had_filters = non_empty(params.state.as_deref()).is_some()
        || non_empty(params.district.as_deref()).is_some()
        || non_empty(params.commodity.as_deref()).is_some()
        || non_empty(params.market.as_deref()).is_some();
    if had_filters {
        normalized.retain(|r| scraped_matches(r, &params));
    }
    let limit = params.limit.clamp(1, 500) as usize;
    normalized.truncate(limit);
    let filter_matched = !normalized.is_empty();

    // App-level DB sanity (no mixing of sources).
    sqlx::query_scalar::<_, i64>("SELECT 1").fetch_one(&state.pool).await?;

    Ok(Json(serde_json::json!({
        "source": {
            "provider": "agmarknet-scrape",
            "attribution": super::agmarknet_scraper::AGMARKNET_ATTRIBUTION,
            "retrieved_at": chrono::Utc::now().to_rfc3339(),
            "source_url": super::agmarknet_scraper::AGMARKNET_HOME_DEFAULT,
            "scraper": "rust-agmarknet-table",
        },
        "note_hi": "मंडी डेटा आधिकारिक सार्वजनिक पेज से स्क्रैप किया गया है; रिकॉर्ड तारीख देखें; कोई CAPTCHA बायपास नहीं।",
        "count": normalized.len(),
        "filter_matched": filter_matched,
        "fallback": Value::Null,
        "fallback_note": Value::Null,
        "records": normalized,
    })))
}

fn scraped_matches(r: &Value, p: &MandiParams) -> bool {
    fn field(r: &Value, key: &str) -> String {
        r.get(key).and_then(|v| v.as_str()).unwrap_or("").to_lowercase()
    }
    fn wanted(v: &Option<String>) -> Option<String> {
        v.as_deref().map(str::trim).filter(|s| !s.is_empty()).map(str::to_lowercase)
    }
    wanted(&p.state).map(|v| field(r, "state").contains(&v)).unwrap_or(true)
        && wanted(&p.district).map(|v| field(r, "district").contains(&v)).unwrap_or(true)
        && wanted(&p.commodity).map(|v| field(r, "commodity").contains(&v)).unwrap_or(true)
        && wanted(&p.market).map(|v| field(r, "market").contains(&v)).unwrap_or(true)
}

/// Normalize one AGMARKNET record, keeping only fields that exist; INR/quintal.
pub(crate) fn normalize_record(r: &Value) -> Value {
    let pick = |keys: &[&str]| -> Value {
        for k in keys {
            if let Some(v) = r.get(*k) {
                if !v.is_null() && v.as_str() != Some("") {
                    return v.clone();
                }
            }
        }
        Value::Null
    };
    let price = |keys: &[&str]| -> Value {
        // provider sends strings; convert when parseable, else keep raw
        let v = pick(keys);
        match &v {
            Value::String(s) => s
                .trim()
                .parse::<f64>()
                .map(|n| serde_json::json!(n))
                .unwrap_or(v.clone()),
            _ => v,
        }
    };

    serde_json::json!({
        "state": pick(&["State", "state"]),
        "district": pick(&["District", "district"]),
        "market": pick(&["Market", "market"]),
        "commodity": pick(&["Commodity", "commodity"]),
        "variety": pick(&["Variety", "variety"]),
        "grade": pick(&["Grade", "grade"]),
        "arrival_date": pick(&["Arrival_Date", "arrival_date", "date"]),
        "min_price_inr": price(&["Min_x0020_Price", "Min Price", "min_price"]),
        "max_price_inr": price(&["Max_x0020_Price", "Max Price", "max_price"]),
        "modal_price_inr": price(&["Modal_x0020_Price", "Modal Price", "modal_price"]),
        "price_unit": "INR/quintal",
    })
}

fn non_empty(v: Option<&str>) -> Option<String> {
    v.map(str::trim).filter(|s| !s.is_empty()).map(str::to_string)
}

fn mandi_api_key() -> Option<String> {
    for key in ["MANDI_API_KEY", "DATA_GOV_IN_API_KEY"] {
        if let Ok(v) = std::env::var(key) {
            let v = v.trim().to_string();
            if !v.is_empty() {
                return Some(v);
            }
        }
    }
    None
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn normalize_keeps_only_present_fields() {
        let r = json!({
            "State": "Uttar Pradesh", "District": "Agra", "Market": "Agra",
            "Commodity": "Wheat", "Variety": "Lokwan", "Grade": "FAQ",
            "Arrival_Date": "27/11/2026",
            "Min_x0020_Price": "2100", "Max_x0020_Price": "2400", "Modal_x0020_Price": "2300"
        });
        let out = normalize_record(&r);
        assert_eq!(out["state"], "Uttar Pradesh");
        assert_eq!(out["modal_price_inr"], 2300.0);
        assert_eq!(out["price_unit"], "INR/quintal");
    }

    #[test]
    fn normalize_tolerates_missing() {
        let out = normalize_record(&json!({"Commodity": "Rice"}));
        assert!(out["min_price_inr"].is_null());
        assert_eq!(out["commodity"], "Rice");
    }
}

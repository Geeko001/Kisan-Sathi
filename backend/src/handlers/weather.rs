//! Weather intelligence backed by the Open-Meteo provider (no API key required).
//!
//! Everything returned to clients is *normalized provider data*; nothing is
//! invented. Every response carries `source` + `retrieved_at`. Provider
//! failures surface as a `PROVIDER_ERROR`, never silently become fake values.

use axum::extract::Query;
use axum::Json;
use chrono::Utc;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::AppError;

/// Open-Meteo public endpoints; overridable for tests/proxies via env.
const FORECAST_URL_DEFAULT: &str = "https://api.open-meteo.com/v1/forecast";
const GEOCODING_URL_DEFAULT: &str = "https://geocoding-api.open-meteo.com/v1/search";
const ATTRIBUTION: &str = "Weather data by Open-Meteo.com (https://open-meteo.com/)";
/// Reverse geocoding (no API key): OSM Nominatim. Used to map a device's
/// coordinates to a real place name + admin district/state for Mandi filters.
const REVERSE_URL_DEFAULT: &str = "https://nominatim.openstreetmap.org/reverse";
const REVERSE_ATTRIBUTION: &str = "© OpenStreetMap contributors (Nominatim)";

fn forecast_url() -> String {
    std::env::var("OPEN_METEO_FORECAST_URL").unwrap_or_else(|_| FORECAST_URL_DEFAULT.into())
}

fn geocoding_url() -> String {
    std::env::var("OPEN_METEO_GEOCODING_URL").unwrap_or_else(|_| GEOCODING_URL_DEFAULT.into())
}

fn reverse_url() -> String {
    std::env::var("REVERSE_GEOCODE_URL").unwrap_or_else(|_| REVERSE_URL_DEFAULT.into())
}

// ---------------------------------------------------------------------------
// Shared provider payloads (subset we consume; extra fields are ignored).
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
struct ProviderCurrent {
    time: String,
    #[serde(default)]
    temperature_2m: Option<f64>,
    #[serde(default)]
    relative_humidity_2m: Option<f64>,
    #[serde(default)]
    weather_code: Option<i64>,
    #[serde(default)]
    wind_speed_10m: Option<f64>,
}

#[derive(Debug, Deserialize)]
struct ProviderDaily {
    time: Vec<String>,
    #[serde(default)]
    weather_code: Vec<Option<i64>>,
    #[serde(default)]
    temperature_2m_max: Vec<Option<f64>>,
    #[serde(default)]
    temperature_2m_min: Vec<Option<f64>>,
    #[serde(default)]
    precipitation_probability_max: Vec<Option<f64>>,
}

#[derive(Debug, Deserialize)]
pub struct ProviderForecast {
    latitude: f64,
    longitude: f64,
    #[serde(default)]
    elevation: Option<f64>,
    #[serde(default)]
    timezone: Option<String>,
    #[serde(default)]
    current: Option<ProviderCurrent>,
    #[serde(default)]
    daily: Option<ProviderDaily>,
}

// ---------------------------------------------------------------------------
// Normalized output contract (mirrored in frontend/src/types/api.ts).
// ---------------------------------------------------------------------------

/// Provenance attached to every external-data response.
#[derive(Debug, Serialize, Clone)]
pub struct Source {
    pub provider: &'static str,
    pub attribution: &'static str,
    pub retrieved_at: String,
}

/// WMO weather interpretation code with bilingual label.
#[derive(Debug, Serialize, Clone, PartialEq, Eq)]
pub struct Condition {
    pub weather_code: i64,
    pub label_en: &'static str,
    pub label_hi: &'static str,
}

#[derive(Debug, Serialize)]
pub struct CurrentWeather {
    pub time: String,
    pub temperature_c: Option<f64>,
    pub humidity_pct: Option<f64>,
    pub wind_kmh: Option<f64>,
    #[serde(flatten)]
    pub condition: Condition,
}

#[derive(Debug, Serialize)]
pub struct DailyWeather {
    pub date: String,
    pub temp_max_c: Option<f64>,
    pub temp_min_c: Option<f64>,
    pub precipitation_probability_max_pct: Option<f64>,
    #[serde(flatten)]
    pub condition: Condition,
}

#[derive(Debug, Serialize)]
pub struct WeatherLocation {
    pub latitude: f64,
    pub longitude: f64,
    pub timezone: Option<String>,
    pub elevation_m: Option<f64>,
}

#[derive(Debug, Serialize)]
pub struct WeatherResponse {
    pub source: Source,
    pub location: WeatherLocation,
    pub current: Option<CurrentWeather>,
    pub daily: Vec<DailyWeather>,
    /// Conservative advisories derived only from this forecast; not a substitute
    /// for local agronomic advice.
    pub advisory_hi: Vec<String>,
    pub advisory_disclaimer_hi: &'static str,
}

// ---------------------------------------------------------------------------
// Query parameters.
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct ForecastParams {
    pub lat: f64,
    pub lon: f64,
    /// Number of forecast days (1..=7); provider supports up to 16, MVP shows 7.
    #[serde(default = "default_days")]
    pub days: u8,
}

fn default_days() -> u8 {
    7
}

#[derive(Debug, Deserialize)]
pub struct GeocodeParams {
    pub q: String,
    #[serde(default = "default_count")]
    pub count: u8,
    /// UI language for result names; Open-Meteo accepts e.g. `hi`, `en`.
    #[serde(default = "default_language")]
    pub language: String,
    /// ISO-3166 alpha-2 country filter; Kisan Sathi defaults to India.
    #[serde(default = "default_country")]
    pub country_code: String,
}

fn default_count() -> u8 {
    5
}

fn default_language() -> String {
    "hi".into()
}

fn default_country() -> String {
    "IN".into()
}

// ---------------------------------------------------------------------------
// Handlers.
// ---------------------------------------------------------------------------

/// `GET /api/weather/forecast?lat=&lon=&days=`
pub async fn forecast(
    Query(params): Query<ForecastParams>,
) -> Result<Json<WeatherResponse>, AppError> {
    validate_coords(params.lat, params.lon)?;
    let days = params.days.clamp(1, 7);

    let url = forecast_url();
    let query = [
        ("latitude", params.lat.to_string()),
        ("longitude", params.lon.to_string()),
        (
            "current",
            "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m".into(),
        ),
        (
            "daily",
            "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max"
                .into(),
        ),
        ("timezone", "auto".into()),
        ("forecast_days", days.to_string()),
    ];

    let response: ProviderForecast = http_get_json(&url, &query).await?;
    Ok(Json(normalize_forecast(response, now_rfc3339())))
}

/// `GET /api/weather/geocode?q=&count=&language=&country_code=`
pub async fn geocode(
    Query(params): Query<GeocodeParams>,
) -> Result<Json<Value>, AppError> {
    let q = params.q.trim();
    if q.is_empty() {
        return Err(AppError::BadRequest("q must not be empty".into()));
    }
    if q.chars().count() > 200 {
        return Err(AppError::BadRequest("q too long".into()));
    }

    let url = geocoding_url();
    let query = [
        ("name", q.to_string()),
        ("count", params.count.clamp(1, 20).to_string()),
        ("language", params.language.clone()),
        ("format", "json".into()),
        ("countryCode", params.country_code.clone()),
    ];

    let raw: Value = http_get_json(&url, &query).await?;
    Ok(Json(normalize_geocode(raw, now_rfc3339())))
}

// ---------------------------------------------------------------------------
// Reverse geocoding (keyless OSM Nominatim): coordinates -> real place.
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct ReverseParams {
    pub lat: f64,
    pub lon: f64,
    /// UI language for the returned names; OSM accepts e.g. `hi`, `en`.
    #[serde(default = "default_language")]
    pub language: String,
}

/// `GET /api/weather/reverse?lat=&lon=&language=`
/// Returns a real place label + admin `state`/`district`. Nothing is invented:
/// missing fields are `null`; upstream failures are `PROVIDER_ERROR`.
pub async fn reverse(Query(params): Query<ReverseParams>) -> Result<Json<Value>, AppError> {
    validate_coords(params.lat, params.lon)?;

    let url = reverse_url();
    let query = [
        ("format".into(), "jsonv2".into()),
        ("lat".into(), params.lat.to_string()),
        ("lon".into(), params.lon.to_string()),
        ("zoom".into(), "10".into()),
        ("addressdetails".into(), "1".into()),
        ("accept-language".into(), params.language.clone()),
    ];

    let raw: Value = http_get_json(&url, &query).await?;

    // Nominatim signals "Unable to geocode" with a string `error` field.
    if let Some(err) = raw.get("error").and_then(|e| e.as_str()) {
        return Err(AppError::BadGateway(format!("reverse geocoder: {err}")));
    }

    Ok(Json(parse_reverse(raw, now_rfc3339())))
}

/// Normalize a Nominatim reverse response; keep only real fields present.
pub fn parse_reverse(raw: Value, retrieved_at: String) -> Value {
    let addr = raw.get("address").cloned().unwrap_or(Value::Null);
    let pick = |keys: &[&str]| -> Value {
        for k in keys {
            if let Some(v) = addr.get(*k) {
                if !v.is_null() && v.as_str().map(|s| !s.trim().is_empty()).unwrap_or(true) {
                    return v.clone();
                }
            }
        }
        Value::Null
    };

    // District name varies by region; prefer explicit district/county, then admin.
    let district = pick(&["district", "county", "state_district", "city", "town", "village", "suburb"]);
    let state = pick(&["state", "region"]);
    let city = pick(&["city", "town", "village", "suburb", "county"]);
    let country = pick(&["country"]);

    let label = raw
        .get("display_name")
        .and_then(|d| d.as_str())
        .map(|s| s.to_string())
        .unwrap_or_default();

    serde_json::json!({
        "source": {
            "provider": "osm-nominatim",
            "attribution": REVERSE_ATTRIBUTION,
            "retrieved_at": retrieved_at,
        },
        "label": if label.is_empty() { Value::Null } else { Value::String(label) },
        // data.gov.in mandi filters use Indian `State`/`District` names; these are
        // the raw provider values (not remapped/fabricated).
        "state": state,
        "district": district,
        "city": city,
        "country": country,
    })
}

// ---------------------------------------------------------------------------
// Pure normalization (unit-tested; no network).
// ---------------------------------------------------------------------------

/// WMO weather interpretation codes (Open-Meteo docs) → bilingual labels.
pub fn condition_for(weather_code: Option<i64>) -> Condition {
    let code = weather_code.unwrap_or(-1);
    let (label_en, label_hi) = match code {
        0 => ("Clear sky", "साफ़ आसमान"),
        1 => ("Mainly clear", "ज़्यादातर साफ़"),
        2 => ("Partly cloudy", "आंशिक बादल"),
        3 => ("Overcast", "घने बादल"),
        45 => ("Fog", "कोहरा"),
        48 => ("Depositing rime fog", "घना कोहरा"),
        51 => ("Light drizzle", "हल्की बूंदाबांदी"),
        53 => ("Moderate drizzle", "मध्यम बूंदाबांदी"),
        55 => ("Dense drizzle", "तेज़ बूंदाबांदी"),
        56 => ("Light freezing drizzle", "हल्की जमने वाली बूंदाबांदी"),
        57 => ("Dense freezing drizzle", "तेज़ जमने वाली बूंदाबांदी"),
        61 => ("Slight rain", "हल्की बारिश"),
        63 => ("Moderate rain", "मध्यम बारिश"),
        65 => ("Heavy rain", "तेज़ बारिश"),
        66 => ("Light freezing rain", "हल्की जमने वाली बारिश"),
        67 => ("Heavy freezing rain", "तेज़ जमने वाली बारिश"),
        71 => ("Slight snowfall", "हल्की बर्फ़बारी"),
        73 => ("Moderate snowfall", "मध्यम बर्फ़बारी"),
        75 => ("Heavy snowfall", "तेज़ बर्फ़बारी"),
        77 => ("Snow grains", "बर्फ़ के दाने"),
        80 => ("Slight rain showers", "हल्की बारिश की फुहार"),
        81 => ("Moderate rain showers", "मध्यम बारिश की फुहार"),
        82 => ("Violent rain showers", "भारी बारिश की फुहार"),
        85 => ("Slight snow showers", "हल्की बर्फ़ की फुहार"),
        86 => ("Heavy snow showers", "भारी बर्फ़ की फुहार"),
        95 => ("Thunderstorm", "तूफ़ानी बारिश (आंधी-तूफ़ान)"),
        96 => ("Thunderstorm with slight hail", "ओलों के साथ आंधी-तूफ़ान"),
        99 => ("Thunderstorm with heavy hail", "भारी ओलों के साथ आंधी-तूफ़ान"),
        _ => ("Unknown", "अज्ञात"),
    };
    Condition {
        weather_code: code,
        label_en,
        label_hi,
    }
}

pub fn normalize_forecast(p: ProviderForecast, retrieved_at: String) -> WeatherResponse {
    let current = p.current.map(|c| {
        let condition = condition_for(c.weather_code);
        CurrentWeather {
            time: c.time,
            temperature_c: c.temperature_2m,
            humidity_pct: c.relative_humidity_2m,
            wind_kmh: c.wind_speed_10m,
            condition,
        }
    });

    let mut daily: Vec<DailyWeather> = Vec::new();
    if let Some(d) = p.daily {
        for (i, date) in d.time.iter().enumerate() {
            daily.push(DailyWeather {
                date: date.clone(),
                temp_max_c: d.temperature_2m_max.get(i).copied().flatten(),
                temp_min_c: d.temperature_2m_min.get(i).copied().flatten(),
                precipitation_probability_max_pct: d
                    .precipitation_probability_max
                    .get(i)
                    .copied()
                    .flatten(),
                condition: condition_for(d.weather_code.get(i).copied().flatten()),
            });
        }
    }

    let advisory_hi = advisory_hi(current.as_ref(), &daily);

    WeatherResponse {
        source: Source {
            provider: "open-meteo",
            attribution: ATTRIBUTION,
            retrieved_at,
        },
        location: WeatherLocation {
            latitude: p.latitude,
            longitude: p.longitude,
            timezone: p.timezone,
            elevation_m: p.elevation,
        },
        current,
        daily,
        advisory_hi,
        advisory_disclaimer_hi: "यह सलाह केवल मौसम आँकड़ों पर आधारित सामान्य चेतावनी है — कृषि निर्णय अपनी फसल और खेत के हिसाब से करें।",
    }
}

/// Conservative, forecast-only cautions. No soil/agronomy claims.
fn advisory_hi(current: Option<&CurrentWeather>, daily: &[DailyWeather]) -> Vec<String> {
    let mut out = Vec::new();

    let rain_today = daily
        .first()
        .and_then(|d| d.precipitation_probability_max_pct)
        .unwrap_or(0.0);
    let rain_tomorrow = daily
        .get(1)
        .and_then(|d| d.precipitation_probability_max_pct)
        .unwrap_or(0.0);
    let wind = current.and_then(|c| c.wind_kmh).unwrap_or(0.0);

    if rain_today >= 60.0 {
        out.push("आज बारिश की अच्छी संभावना — छिड़काव न करें और पानी भरने के लिए सावधान रहें।".into());
    } else if rain_tomorrow >= 60.0 {
        out.push("कल बारिश की अच्छी संभावना — आज छिड़काव से पहले मौसम देख लें।".into());
    }
    if wind >= 20.0 {
        out.push(format!(
            "तेज़ हवा ({wind:.0} km/h) — छिड़काव और कीटनाशक का उपयोग रोकें।"
        ));
    }
    if out.is_empty() {
        out.push("इस पूर्वानुमान में कोई विशेष मौसमी चेतावनी नहीं है।".into());
    }
    out
}

pub fn normalize_geocode(raw: Value, retrieved_at: String) -> Value {
    let results = raw
        .get("results")
        .and_then(|r| r.as_array())
        .map(|items| {
            items
                .iter()
                .map(|r| {
                    serde_json::json!({
                        "name": r.get("name").cloned().unwrap_or(Value::Null),
                        "latitude": r.get("latitude").cloned().unwrap_or(Value::Null),
                        "longitude": r.get("longitude").cloned().unwrap_or(Value::Null),
                        "elevation_m": r.get("elevation").cloned().unwrap_or(Value::Null),
                        "admin1": r.get("admin1").cloned().unwrap_or(Value::Null),
                        "country": r.get("country").cloned().unwrap_or(Value::Null),
                        "country_code": r.get("country_code").cloned().unwrap_or(Value::Null),
                        "timezone": r.get("timezone").cloned().unwrap_or(Value::Null),
                        "population": r.get("population").cloned().unwrap_or(Value::Null),
                    })
                })
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();

    serde_json::json!({
        "source": {
            "provider": "open-meteo-geocoding",
            "attribution": ATTRIBUTION,
            "retrieved_at": retrieved_at,
        },
        "results": results,
    })
}

// ---------------------------------------------------------------------------
// HTTP plumbing.
// ---------------------------------------------------------------------------

async fn http_get_json<T: serde::de::DeserializeOwned>(url: &str, query: &[( &str, String)]) -> Result<T, AppError> {
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .user_agent("kisan-sathi/0.1")
        .build()
        .map_err(|e| AppError::BadGateway(format!("provider client error: {e}")))?;

    let response = client
        .get(url)
        .query(query)
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider request failed: {e}")))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider read failed: {e}")))?;

    if !status.is_success() {
        // Provider body may hint at the problem; log it, don't leak internals.
        tracing::warn!(%status, body = %body, "open-meteo upstream error");
        return Err(AppError::BadGateway(format!(
            "weather provider returned {status}"
        )));
    }

    // Open-Meteo signals its own errors with 200 + {"error":true,"reason":...}.
    if let Ok(v) = serde_json::from_str::<Value>(&body) {
        if v.get("error").and_then(|e| e.as_bool()) == Some(true) {
            let reason = v
                .get("reason")
                .and_then(|r| r.as_str())
                .unwrap_or("unknown reason");
            return Err(AppError::BadGateway(format!(
                "weather provider rejected request: {reason}"
            )));
        }
    }

    serde_json::from_str(&body)
        .map_err(|e| AppError::BadGateway(format!("provider returned unusable data: {e}")))
}

fn validate_coords(lat: f64, lon: f64) -> Result<(), AppError> {
    if !(-90.0..=90.0).contains(&lat) || !(-180.0..=180.0).contains(&lon) {
        return Err(AppError::BadRequest(
            "lat must be in [-90,90] and lon in [-180,180]".into(),
        ));
    }
    Ok(())
}

fn now_rfc3339() -> String {
    Utc::now().to_rfc3339()
}

// ---------------------------------------------------------------------------
// Unit tests — pure normalization only; no network in tests.
// ---------------------------------------------------------------------------

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn condition_mapping_covers_common_codes() {
        assert_eq!(condition_for(Some(0)).label_en, "Clear sky");
        assert_eq!(condition_for(Some(63)).label_en, "Moderate rain");
        assert_eq!(condition_for(Some(95)).label_en, "Thunderstorm");
        assert_eq!(condition_for(Some(12345)).label_en, "Unknown");
        assert_eq!(condition_for(None).label_en, "Unknown");
        assert_eq!(condition_for(Some(3)).label_hi, "घने बादल");
    }

    #[test]
    fn normalize_forecast_maps_fields_and_provenance() {
        let p: ProviderForecast = serde_json::from_value(json!({
            "latitude": 28.61,
            "longitude": 77.21,
            "elevation": 217.0,
            "timezone": "Asia/Kolkata",
            "current": {
                "time": "2026-11-27T19:00",
                "temperature_2m": 18.9,
                "relative_humidity_2m": 65,
                "weather_code": 0,
                "wind_speed_10m": 1.7
            },
            "daily": {
                "time": ["2026-11-27", "2026-11-28"],
                "weather_code": [0, 61],
                "temperature_2m_max": [29.0, 26.0],
                "temperature_2m_min": [15.0, 14.0],
                "precipitation_probability_max": [5.0, 72.0]
            }
        }))
        .unwrap();

        let out = normalize_forecast(p, "2026-11-27T19:01:00+00:00".into());
        assert_eq!(out.source.provider, "open-meteo");
        assert_eq!(out.location.timezone.as_deref(), Some("Asia/Kolkata"));
        let cur = out.current.unwrap();
        assert_eq!(cur.temperature_c, Some(18.9));
        assert_eq!(cur.condition.label_en, "Clear sky");
        assert_eq!(out.daily.len(), 2);
        assert_eq!(out.daily[1].condition.label_en, "Slight rain");
        assert_eq!(out.daily[1].precipitation_probability_max_pct, Some(72.0));
        // tomorrow rain -> conservative advisory
        assert!(out.advisory_hi.iter().any(|a| a.contains("बारिश")));
    }

    #[test]
    fn advisory_wind_and_default() {
        let p: ProviderForecast = serde_json::from_value(json!({
            "latitude": 0.0, "longitude": 0.0,
            "current": {"time": "t", "weather_code": 0, "wind_speed_10m": 25.0}
        }))
        .unwrap();
        let out = normalize_forecast(p, "now".into());
        assert!(out.advisory_hi.iter().any(|a| a.contains("हवा")));
    }

    #[test]
    fn normalize_geocode_extracts_results() {
        let raw = json!({
            "results": [{
                "name": "Delhi", "latitude": 28.65, "longitude": 77.23,
                "elevation": 227.0, "country_code": "IN", "country": "India",
                "admin1": "Delhi", "timezone": "Asia/Kolkata", "population": 11000000
            }]
        });
        let out = normalize_geocode(raw, "now".into());
        assert_eq!(out["results"][0]["name"], "Delhi");
        assert_eq!(out["results"][0]["country_code"], "IN");
        assert_eq!(out["source"]["provider"], "open-meteo-geocoding");
    }

    #[test]
    fn parse_reverse_extracts_admin_and_keeps_missing_null() {
        let raw = json!({
            "display_name": "Agra, Uttar Pradesh, India",
            "address": {
                "city": "Agra",
                "county": "Agra",
                "state": "Uttar Pradesh",
                "country": "India"
            }
        });
        let out = parse_reverse(raw, "now".into());
        assert_eq!(out["state"], "Uttar Pradesh");
        assert_eq!(out["district"], "Agra");
        assert_eq!(out["country"], "India");
        assert_eq!(out["source"]["provider"], "osm-nominatim");
        // missing address -> nulls, never invented
        let empty = parse_reverse(json!({}), "now".into());
        assert!(empty["state"].is_null());
        assert!(empty["district"].is_null());
        assert!(empty["label"].is_null());
    }

    #[test]
    fn coords_validation() {
        assert!(validate_coords(28.6, 77.2).is_ok());
        assert!(validate_coords(91.0, 0.0).is_err());
        assert!(validate_coords(0.0, 181.0).is_err());
    }
}


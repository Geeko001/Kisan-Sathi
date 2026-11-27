//! P0 acceptance tests: health endpoint and error envelope shape.

use axum::body::Body;
use axum::http::{Request, StatusCode};
use http_body_util::BodyExt;
use tower::ServiceExt;

use kisan_sathi_api::routes;

/// Builds a test app against an in-memory database with migrations applied.
async fn test_app() -> axum::Router {
    let config = std::sync::Arc::new(kisan_sathi_api::config::Config::from_env());
    let pool = kisan_sathi_api::db::memory_pool().await;
    kisan_sathi_api::db::run_migrations(&pool)
        .await
        .expect("migrations run");
    routes::router(kisan_sathi_api::AppState { config, pool })
}

async fn get(app: axum::Router, path: &str) -> (StatusCode, serde_json::Value) {
    let response = app
        .oneshot(
            Request::builder()
                .uri(path)
                .body(Body::empty())
                .expect("request"),
        )
        .await
        .expect("request sent");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap_or(serde_json::Value::Null);
    (status, json)
}

#[tokio::test]
async fn health_returns_ok() {
    let (status, body) = get(test_app().await, "/api/health").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["status"], "ok");
}

#[tokio::test]
async fn unknown_route_returns_error_envelope() {
    let (status, body) = get(test_app().await, "/api/nope").await;
    assert_eq!(status, StatusCode::NOT_FOUND);
    assert_eq!(body["error"]["code"], "NOT_FOUND");
    assert!(body["error"]["message"].is_string());
}

/// POST helper for JSON bodies.
async fn post(app: axum::Router, path: &str, body: serde_json::Value) -> (StatusCode, serde_json::Value) {
    let response = app
        .oneshot(
            Request::builder()
                .method("POST")
                .uri(path)
                .header("content-type", "application/json")
                .body(Body::from(body.to_string()))
                .expect("request"),
        )
        .await
        .expect("request sent");
    let status = response.status();
    let bytes = response.into_body().collect().await.expect("body").to_bytes();
    let json: serde_json::Value = serde_json::from_slice(&bytes).unwrap_or(serde_json::Value::Null);
    (status, json)
}

async fn test_app_keyless_ai() -> axum::Router {
    let mut config = kisan_sathi_api::config::Config::from_env();
    config.ai_base_url = String::new();
    config.ai_api_key = String::new();
    config.ai_model = String::new();
    let pool = kisan_sathi_api::db::memory_pool().await;
    kisan_sathi_api::db::run_migrations(&pool).await.expect("migrations run");
    routes::router(kisan_sathi_api::AppState {
        config: std::sync::Arc::new(config),
        pool,
    })
}

// ---- P1 voice-first feature check ----

#[tokio::test]
async fn assistant_status_is_honest_keyless() {
    let (status, body) = get(test_app_keyless_ai().await, "/api/assistant/status").await;
    assert_eq!(status, StatusCode::OK);
    assert_eq!(body["ai_configured"], false);
    assert_eq!(body["base_url_set"], false);
    assert_eq!(body["model_set"], false);
}

#[tokio::test]
async fn assistant_message_without_provider_is_not_configured() {
    // Voice input sends TEXT only; without an AI provider, an honest 503, never a fake reply.
    let (status, body) = post(
        test_app_keyless_ai().await,
        "/api/assistant/message",
        serde_json::json!({ "text": "namaste", "language": "hi-IN" }),
    )
    .await;
    assert_eq!(status, StatusCode::SERVICE_UNAVAILABLE);
    assert_eq!(body["error"]["code"], "NOT_CONFIGURED");
    assert!(body["error"]["message"].is_string());
}

#[tokio::test]
async fn assistant_message_rejects_empty_text() {
    let (status, body) = post(
        test_app_keyless_ai().await,
        "/api/assistant/message",
        serde_json::json!({ "text": "   " }),
    )
    .await;
    assert_eq!(status, StatusCode::BAD_REQUEST);
    assert_eq!(body["error"]["code"], "VALIDATION_ERROR");
}

#[tokio::test]
async fn sources_registry_lists_honest_findings() {
    let (status, body) = get(test_app().await, "/api/sources").await;
    assert_eq!(status, StatusCode::OK);
    let sources = body["sources"].as_array().expect("sources array");
    assert!(sources.len() >= 11);
    // Open-Meteo is the verified keyless-live source.
    let om = sources.iter().find(|s| s["id"] == "open-meteo").expect("open-meteo");
    assert_eq!(om["status"], "integrated-live");
    assert_eq!(om["keyless"], true);
    // Bhashini is honestly not integrated.
    let bh = sources.iter().find(|s| s["id"] == "bhashini").expect("bhashini");
    assert_eq!(bh["status"], "not-integrated");
}

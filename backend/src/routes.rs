//! Route registration. One place to see every endpoint.
//! API under `/api/*`; unknown API paths keep the JSON error envelope;
//! everything else serves the built frontend SPA (no separate web server).

use axum::http::StatusCode;
use axum::routing::{delete, get, post, put};
use axum::Router;
use serde_json::json;
use tower_http::limit::RequestBodyLimitLayer;
use tower_http::services::{ServeDir, ServeFile};
use tower_http::trace::TraceLayer;

use crate::handlers;
use crate::AppState;

/// 64 KB JSON bodies are plenty for text.
const MAX_JSON_BODY: usize = 64 * 1024;

pub fn router(state: AppState) -> Router {
    // JSON API (small bodies).
    let json_api = Router::new()
        // Health
        .route("/api/health", get(handlers::health::health))
        // Weather intelligence (Open-Meteo, live; no API key)
        .route("/api/weather/forecast", get(handlers::weather::forecast))
        .route("/api/weather/geocode", get(handlers::weather::geocode))
        .route("/api/weather/reverse", get(handlers::weather::reverse))
        // Mandi prices (data.gov.in / AGMARKNET; key-gated, honest states)
        .route("/api/mandi", get(handlers::mandi::list))
        // Government schemes (curated official catalogue)
        .route("/api/schemes", get(handlers::schemes::list))
        // Honest registry of data sources
        .route("/api/sources", get(handlers::sources::list))
        // Crop calendar
        .route("/api/crop-templates", get(handlers::calendar::crop_templates))
        .route("/api/calendar/apply-template", post(handlers::calendar::apply_template))
        .route("/api/calendar/tasks", get(handlers::calendar::tasks_list).post(handlers::calendar::tasks_create))
        .route(
            "/api/calendar/tasks/{id}/complete",
            put(handlers::calendar::tasks_complete),
        )
        .route("/api/calendar/tasks/{id}", delete(handlers::calendar::tasks_delete))
        // Farm diary
        .route("/api/diary", get(handlers::farm::diary_list).post(handlers::farm::diary_create))
        .route(
            "/api/diary/{id}",
            put(handlers::farm::diary_update).delete(handlers::farm::diary_delete),
        )
        // Expenses
        .route("/api/expenses", get(handlers::farm::expenses_list).post(handlers::farm::expenses_create))
        .route("/api/expenses/{id}", delete(handlers::farm::expenses_delete))
        // Reminders (in-app only)
        .route("/api/reminders", get(handlers::farm::reminders_list).post(handlers::farm::reminders_create))
        .route("/api/reminders/{id}/complete", put(handlers::farm::reminders_complete))
        .route("/api/reminders/{id}", delete(handlers::farm::reminders_delete))
        // Voice assistant (P1; text-only to provider; OpenAI-compatible provider)
        .route("/api/assistant/status", get(handlers::assistant::status))
        .route("/api/assistant/message", post(handlers::assistant::message))
        .route("/api/assistant/session/{id}", get(handlers::assistant::session))
        // Unknown API paths still answer with the shared error envelope (not SPA HTML).
        .route("/api/{*path}", get(api_404).post(api_404).put(api_404).delete(api_404))
        .layer(RequestBodyLimitLayer::new(MAX_JSON_BODY));

    // Voice-to-text (multipart audio): larger body cap; key-gated; honest states.
    let audio_api = Router::new()
        .route("/api/transcribe", post(handlers::transcribe::transcribe))
        .layer(RequestBodyLimitLayer::new(handlers::transcribe::MAX_AUDIO_BYTES));

    let api = json_api.merge(audio_api);

    // SPA: serve built frontend; unknown non-API paths fall back to index.html.
    let dist = std::env::var("WEB_DIST").unwrap_or_else(|_| "frontend/dist".to_string());
    let index = format!("{dist}/index.html");
    let spa = ServeDir::new(&dist).fallback(ServeFile::new(index));

    api.fallback_service(spa)
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn api_404() -> (StatusCode, axum::Json<serde_json::Value>) {
    (
        StatusCode::NOT_FOUND,
        axum::Json(json!({
            "error": { "code": "NOT_FOUND", "message": "resource not found" }
        })),
    )
}

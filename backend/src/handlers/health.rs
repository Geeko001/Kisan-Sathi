//! `GET /api/health` — liveness plus a real database ping.

use axum::extract::State;
use axum::Json;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::AppState;

pub async fn health(State(state): State<AppState>) -> Result<Json<Value>, AppError> {
    // Prove the DB actually answers, not just the process.
    sqlx::query_scalar::<_, i64>("SELECT 1")
        .fetch_one(&state.pool)
        .await?;

    Ok(Json(json!({ "status": "ok" })))
}

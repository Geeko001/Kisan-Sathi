//! Consistent API error envelope: `{"error": {"code": "...", "message": "..."}}`.
//! Internal details are logged, never leaked to clients.

use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::json;

/// Application error that maps onto the shared error envelope.
#[derive(Debug, thiserror::Error)]
pub enum AppError {
    /// Client sent something invalid.
    #[error("{0}")]
    BadRequest(String),
    /// Requested resource does not exist.
    #[error("{0}")]
    NotFound(String),
    /// A required server-side dependency (e.g. AI provider) is not configured.
    #[error("{0}")]
    NotConfigured(String),
    /// An external provider failed or returned unusable data.
    #[error("{0}")]
    BadGateway(String),
    /// Unexpected internal failure; details are logged, not returned.
    #[error("internal server error")]
    Internal(#[from] std::io::Error),
    /// Database failure; details are logged, not returned.
    #[error("database error")]
    Database(#[from] sqlx::Error),
    /// Migration failure; details are logged, not returned.
    #[error("migration error")]
    Migration(#[from] sqlx::migrate::MigrateError),
}

impl AppError {
    fn status_and_code(&self) -> (StatusCode, &'static str) {
        match self {
            AppError::BadRequest(_) => (StatusCode::BAD_REQUEST, "VALIDATION_ERROR"),
            AppError::NotFound(_) => (StatusCode::NOT_FOUND, "NOT_FOUND"),
            AppError::NotConfigured(_) => (StatusCode::SERVICE_UNAVAILABLE, "NOT_CONFIGURED"),
            AppError::BadGateway(_) => (StatusCode::BAD_GATEWAY, "PROVIDER_ERROR"),
            AppError::Internal(_) | AppError::Database(_) | AppError::Migration(_) => {
                (StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL_ERROR")
            }
        }
    }

    /// Message safe to return to the client.
    fn public_message(&self) -> String {
        match self {
            AppError::Internal(_) | AppError::Migration(_) => "internal server error".to_string(),
            AppError::Database(_) => "database unavailable".to_string(),
            other => other.to_string(),
        }
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, code) = self.status_and_code();
        if status == StatusCode::INTERNAL_SERVER_ERROR {
            tracing::error!(error = %self, "request failed");
        } else {
            tracing::warn!(error = %self, code, "request rejected");
        }
        let body = Json(json!({
            "error": { "code": code, "message": self.public_message() }
        }));
        (status, body).into_response()
    }
}

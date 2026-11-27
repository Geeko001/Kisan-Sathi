//! Voice assistant backend (P1).
//!
//! Browser does speech→text (SpeechRecognition); only TEXT reaches this API.
//! No audio is ever uploaded, streamed, stored, or processed server-side.
//!
//! AI provider: any OpenAI-compatible endpoint, server-side key only
//! (`AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`). Without full configuration we
//! return `NOT_CONFIGURED` — never fabricated assistant answers.
//!
//! Conversation history (text only) is stored in SQLite per session so callers
//! can keep context; incoming content is validated before use; provider output
//! is validated before being returned and is never used to trigger writes here.

use axum::extract::{Path, State};
use axum::Json;
use chrono::Utc;
use serde::Deserialize;
use serde_json::{json, Value};
use uuid::Uuid;

use crate::error::AppError;
use crate::AppState;

const MAX_TEXT_LEN: usize = 4000;
const HISTORY_LIMIT: i64 = 20;

const SYSTEM_PROMPT_HI: &str = "तुम किसान साथी हो — भारतीय किसानों की मदद करने वाला सहायक। हिंदी या हिंग्लिश में सरल भाषा में जवाब दो। \
तुम्हारे पास लाइव मौसम/मंडी डेटा नहीं है जब तक उपयोगकर्ता ने न दिया हो; मौसम/कीमत के आँकड़े खुद न गढ़ो। \
कृषि सलाह आम जानकारी है, किसी विशेषज्ञ का विकल्प नहीं; अनिश्चित हों तो साफ़ कहो।";

#[derive(Debug, Deserialize)]
pub struct AssistantMessageInput {
    /// Final transcript text (from browser speech or typed input).
    pub text: String,
    /// Optional existing session id; a new session is created when absent.
    #[serde(default)]
    pub session_id: Option<String>,
    /// BCP-47 language hint, e.g. hi-IN / en-IN. Advisory only.
    #[serde(default)]
    pub language: Option<String>,
}

/// `POST /api/assistant/message`
pub async fn message(
    State(state): State<AppState>,
    Json(input): Json<AssistantMessageInput>,
) -> Result<Json<Value>, AppError> {
    let text = input.text.trim().to_string();
    if text.is_empty() {
        return Err(AppError::BadRequest("text must not be empty".into()));
    }
    if text.chars().count() > MAX_TEXT_LEN {
        return Err(AppError::BadRequest(format!(
            "text too long (max {MAX_TEXT_LEN} chars)"
        )));
    }

    if !state.config.ai_configured() {
        return Err(AppError::NotConfigured(
            "AI provider not configured: set AI_BASE_URL, AI_API_KEY and AI_MODEL (any OpenAI-compatible provider). Voice input still works; answers need a provider."
                .into(),
        ));
    }

    // Session handling (text-only storage).
    let session_id = match input.session_id.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        Some(id) => {
            // Validate session id shape defensively.
            if id.len() > 64 || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
                return Err(AppError::BadRequest("invalid session_id".into()));
            }
            let exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM conversation_sessions WHERE id = ?1")
                .bind(id)
                .fetch_one(&state.pool)
                .await?;
            if exists == 0 {
                return Err(AppError::NotFound(format!("session '{id}' not found")));
            }
            id.to_string()
        }
        None => {
            let id = Uuid::new_v4().to_string();
            let ts = Utc::now().to_rfc3339();
            sqlx::query("INSERT INTO conversation_sessions (id, created_at, updated_at) VALUES (?1, ?2, ?3)")
                .bind(&id)
                .bind(&ts)
                .bind(&ts)
                .execute(&state.pool)
                .await?;
            id
        }
    };

    // Store the user turn.
    sqlx::query("INSERT INTO conversation_messages (session_id, role, content, created_at) VALUES (?1, 'user', ?2, ?3)")
        .bind(&session_id)
        .bind(&text)
        .bind(Utc::now().to_rfc3339())
        .execute(&state.pool)
        .await?;

    // Load bounded history for context.
    let history_rows = sqlx::query_as::<_, (String, String)>(
        "SELECT role, content FROM conversation_messages WHERE session_id = ?1 ORDER BY id DESC LIMIT ?2",
    )
    .bind(&session_id)
    .bind(HISTORY_LIMIT)
    .fetch_all(&state.pool)
    .await?;

    let mut messages = vec![json!({"role": "system", "content": SYSTEM_PROMPT_HI})];
    for (role, content) in history_rows.into_iter().rev() {
        messages.push(json!({"role": role, "content": content}));
    }

    // Call the OpenAI-compatible provider.
    let base = state.config.ai_base_url.trim_end_matches('/');
    let url = format!("{base}/chat/completions");
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(60))
        .user_agent("kisan-sathi/0.1")
        .build()
        .map_err(|e| AppError::BadGateway(format!("provider client error: {e}")))?;

    let body = json!({
        "model": state.config.ai_model,
        "messages": messages,
        "temperature": 0.3,
    });

    let response = client
        .post(&url)
        .bearer_auth(&state.config.ai_api_key)
        .json(&body)
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider request failed: {e}")))?;

    let status = response.status();
    let raw = response
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider read failed: {e}")))?;

    if !status.is_success() {
        tracing::warn!(%status, body = %raw, "AI provider upstream error");
        // Never leak provider internals; user message not persisted further.
        return Err(AppError::BadGateway(format!("AI provider returned {status}")));
    }

    let parsed: Value = serde_json::from_str(&raw)
        .map_err(|e| AppError::BadGateway(format!("provider returned unusable data: {e}")))?;

    // Validate provider output before using it; no actions are taken on it.
    let reply = parsed
        .pointer("/choices/0/message/content")
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| AppError::BadGateway("provider returned empty reply".into()))?
        .to_string();

    // Store assistant turn.
    sqlx::query("INSERT INTO conversation_messages (session_id, role, content, created_at) VALUES (?1, 'assistant', ?2, ?3)")
        .bind(&session_id)
        .bind(&reply)
        .bind(Utc::now().to_rfc3339())
        .execute(&state.pool)
        .await?;

    let ts = Utc::now().to_rfc3339();
    sqlx::query("UPDATE conversation_sessions SET updated_at = ?1 WHERE id = ?2")
        .bind(ts)
        .bind(&session_id)
        .execute(&state.pool)
        .await?;

    Ok(Json(json!({
        "session_id": session_id,
        "reply": reply,
        "provider": {"model": state.config.ai_model, "base_url_set": true},
        "language": input.language.unwrap_or_else(|| "hi-IN".into()),
        "note_hi": "AI उत्तर; किसी कार्य को इसके आधार पर स्वतः नहीं किया जाता।",
    })))
}

/// `GET /api/assistant/session/{id}` — bounded transcript (text only).
pub async fn session(
    State(state): State<AppState>,
    Path(id): Path<String>,
) -> Result<Json<Value>, AppError> {
    if id.len() > 64 || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err(AppError::BadRequest("invalid session_id".into()));
    }
    let exists: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM conversation_sessions WHERE id = ?1")
        .bind(&id)
        .fetch_one(&state.pool)
        .await?;
    if exists == 0 {
        return Err(AppError::NotFound(format!("session '{id}' not found")));
    }
    let rows = sqlx::query_as::<_, (String, String, String)>(
        "SELECT role, content, created_at FROM conversation_messages WHERE session_id = ?1 ORDER BY id ASC LIMIT 200",
    )
    .bind(&id)
    .fetch_all(&state.pool)
    .await?;

    let messages: Vec<Value> = rows
        .into_iter()
        .map(|(role, content, created_at)| json!({"role": role, "content": content, "created_at": created_at}))
        .collect();

    Ok(Json(json!({ "session_id": id, "messages": messages })))
}

/// `GET /api/assistant/status` — honest readiness, no secrets leaked.
pub async fn status(State(state): State<AppState>) -> Json<Value> {
    Json(json!({
        "ai_configured": state.config.ai_configured(),
        "model_set": !state.config.ai_model.is_empty(),
        "base_url_set": !state.config.ai_base_url.is_empty(),
        "note": "Voice transcription happens in the browser; only text is sent. Without AI provider config, answers are NOT_CONFIGURED.",
    }))
}

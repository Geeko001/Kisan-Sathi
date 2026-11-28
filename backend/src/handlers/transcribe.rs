//! Voice-to-text via Groq Whisper transcription (server-side).
//!
//! Honest by construction: a server-side `GROQ_API_KEY` is required. Without it
//! we return `NOT_CONFIGURED` — never a fabricated transcript. Only the audio
//! bytes + optional language hint are forwarded; the key stays server-side and
//! is never logged, echoed, or returned. Provider failures -> `PROVIDER_ERROR`.
//!
//! `POST /api/transcribe` (multipart/form-data):
//!   field `file`     — audio (flac/mp3/mp4/mpeg/mpga/m4a/ogg/wav/webm), required
//!   field `language` — optional ISO-639-1 hint (e.g. `hi`, `en`)
//!   field `prompt`   — optional guiding text matching audio language
//! Response: `{ "text", "model", "provider", "source": {...} }`
//!
//! The transcript is returned to the caller; the FRONTEND then feeds it into
//! the existing AI pipeline (`POST /api/assistant/message`). This endpoint does
//! NOT call the assistant itself and does NOT rewrite core backend.

use axum::extract::Multipart;
use axum::Json;
use serde_json::Value;

use crate::error::AppError;

/// Groq OpenAI-compatible base; overridable for tests/proxies.
const GROQ_BASE_DEFAULT: &str = "https://api.groq.com/openai/v1";
/// Groq Whisper model. `whisper-large-v3` (accuracy) default; `...-turbo` faster.
const GROQ_MODEL_DEFAULT: &str = "whisper-large-v3";
const GROQ_PROVIDER: &str = "groq";
const ATTRIBUTION: &str = "Transcription by Groq (Whisper)";

/// Max audio bytes accepted (Groq's own limit is 25 MB; reject earlier, honestly).
pub const MAX_AUDIO_BYTES: usize = 25 * 1024 * 1024;

/// Allowed audio extensions per Groq docs.
const ALLOWED_EXTS: &[&str] = &["flac", "mp3", "mp4", "mpeg", "mpga", "m4a", "ogg", "wav", "webm"];

fn groq_base() -> String {
    std::env::var("GROQ_BASE_URL").unwrap_or_else(|_| GROQ_BASE_DEFAULT.into())
}

fn groq_model() -> String {
    std::env::var("GROQ_WHISPER_MODEL").unwrap_or_else(|_| GROQ_MODEL_DEFAULT.into())
}

/// Server-side secret. NEVER log or return. `None` -> honest NOT_CONFIGURED.
fn groq_api_key() -> Option<String> {
    let v = std::env::var("GROQ_API_KEY").ok()?;
    let v = v.trim().to_string();
    if v.is_empty() {
        None
    } else {
        Some(v)
    }
}

struct AudioInput {
    bytes: Vec<u8>,
    filename: String,
    mime: String,
    language: Option<String>,
    prompt: Option<String>,
}

/// `POST /api/transcribe`
pub async fn transcribe(mut multipart: Multipart) -> Result<Json<Value>, AppError> {
    // Auth check FIRST: no key -> honest NOT_CONFIGURED (we still don't read audio).
    let api_key = groq_api_key().ok_or_else(|| {
        AppError::NotConfigured(
            "voice-to-text not configured: set GROQ_API_KEY (server-side secret) to enable Groq Whisper transcription".into(),
        )
    })?;

    let mut file_opt: Option<AudioInput> = None;
    let mut language: Option<String> = None;
    let mut prompt: Option<String> = None;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(format!("malformed multipart: {e}")))?
    {
        let name = field.name().unwrap_or("").to_string();
        match name.as_str() {
            "file" | "audio" => {
                let filename = field.file_name().unwrap_or("audio.webm").to_string();
                let mime = field
                    .content_type()
                    .unwrap_or("application/octet-stream")
                    .to_string();
                let bytes = field
                    .bytes()
                    .await
                    .map_err(|e| AppError::BadRequest(format!("could not read audio field: {e}")))?;
                if bytes.is_empty() {
                    return Err(AppError::BadRequest("audio file is empty".into()));
                }
                if bytes.len() > MAX_AUDIO_BYTES {
                    return Err(AppError::BadRequest(format!(
                        "audio too large ({} bytes; max {})",
                        bytes.len(),
                        MAX_AUDIO_BYTES
                    )));
                }
                check_extension(&filename)?;
                file_opt = Some(AudioInput {
                    bytes: bytes.to_vec(),
                    filename,
                    mime,
                    language: None,
                    prompt: None,
                });
            }
            "language" => {
                let v = field.text().await.unwrap_or_default();
                let v = v.trim().to_string();
                language = if v.is_empty() { None } else { Some(v) };
            }
            "prompt" => {
                let v = field.text().await.unwrap_or_default();
                let v = v.trim().to_string();
                prompt = if v.is_empty() { None } else { Some(v) };
            }
            _ => {
                // ignore unknown fields
            }
        }
    }

    let mut input = file_opt.ok_or_else(|| AppError::BadRequest("missing audio `file` field".into()))?;
    input.language = language;
    input.prompt = prompt;
    let model = groq_model();

    // Build Groq multipart (OpenAI-compatible). Key is `Bearer`, never echoed.
    let mut form = reqwest::multipart::Form::new()
        .text("model", model.clone())
        .text("response_format", "json")
        .text("temperature", "0");
    if let Some(lang) = &input.language {
        form = form.text("language", lang.clone());
    }
    if let Some(prompt) = &input.prompt {
        form = form.text("prompt", prompt.clone());
    }
    let part = reqwest::multipart::Part::bytes(input.bytes)
        .file_name(input.filename.clone())
        .mime_str(&input.mime)
        .map_err(|e| AppError::BadRequest(format!("bad audio mime: {e}")))?;
    form = form.part("file", part);

    let url = format!("{}/audio/transcriptions", groq_base().trim_end_matches('/'));
    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(120))
        .user_agent("kisan-sathi/0.1")
        .build()
        .map_err(|e| AppError::BadGateway(format!("provider client error: {e}")))?;

    let response = client
        .post(&url)
        .bearer_auth(api_key) // server-side secret; never logged
        .multipart(form)
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("transcription provider request failed: {e}")))?;

    let status = response.status();
    let body = response
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("provider read failed: {e}")))?;

    if !status.is_success() {
        // Never echo provider body (could contain hints); log status only.
        tracing::warn!(%status, "groq transcription upstream error");
        return Err(AppError::BadGateway(format!("transcription provider returned {status}")));
    }

    let raw: Value = serde_json::from_str(&body)
        .map_err(|e| AppError::BadGateway(format!("provider returned unusable data: {e}")))?;

    Ok(Json(parse_transcription(raw, &model, chrono::Utc::now().to_rfc3339())))
}

/// Normalize Groq transcription; honest empty text; nothing invented.
pub fn parse_transcription(raw: Value, model: &str, retrieved_at: String) -> Value {
    let text = raw
        .get("text")
        .and_then(|t| t.as_str())
        .unwrap_or("")
        .to_string();
    serde_json::json!({
        "text": text,
        "model": model,
        "provider": GROQ_PROVIDER,
        "source": {
            "provider": GROQ_PROVIDER,
            "attribution": ATTRIBUTION,
            "retrieved_at": retrieved_at,
        },
    })
}

fn check_extension(filename: &str) -> Result<(), AppError> {
    let name = filename.trim();
    // No extension (or trailing dot): allow; MIME type is used. Some browsers
    // (MediaRecorder webm) may omit a useful extension.
    let Some(pos) = name.rfind('.') else { return Ok(()) };
    let ext = name[pos + 1..].to_ascii_lowercase();
    if ext.is_empty() || ALLOWED_EXTS.contains(&ext.as_str()) {
        Ok(())
    } else {
        Err(AppError::BadRequest(format!(
            "unsupported audio type `.{ext}`; allowed: {}",
            ALLOWED_EXTS.join(", ")
        )))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn parse_transcription_extracts_text_and_is_honest_on_empty() {
        let out = parse_transcription(json!({"text": "मेरी फसल में पीलापन है"}), "whisper-large-v3", "now".into());
        assert_eq!(out["text"], "मेरी फसल में पीलापन है");
        assert_eq!(out["model"], "whisper-large-v3");
        assert_eq!(out["provider"], "groq");
        let empty = parse_transcription(json!({}), "m", "now".into());
        assert_eq!(empty["text"], ""); // honest empty, not invented
        let blank = parse_transcription(json!({"text": "   "}), "m", "now".into());
        assert_eq!(blank["text"], "   "); // we don't fabricate; caller trims
    }

    #[test]
    fn extension_check() {
        assert!(check_extension("a.webm").is_ok());
        assert!(check_extension("a.WAV").is_ok());
        assert!(check_extension("a").is_ok());
        assert!(check_extension("a.exe").is_err());
    }

    #[test]
    fn key_absent_is_none() {
        // does not assert env mutation; just ensures we never invent a key
        assert!(groq_api_key().map(|k| !k.is_empty()).unwrap_or(true));
    }
}

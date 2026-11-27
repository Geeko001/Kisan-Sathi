//! Crop calendar (P4): tasks + curated regional crop-stage templates.
//! Templates are clearly-labelled estimates, not personalized agronomic certainty.

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::{NaiveDate, Utc};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::AppState;

const CROP_CALENDAR_JSON: &str = include_str!("../data/crop_calendar.json");

fn now() -> String {
    Utc::now().to_rfc3339()
}

fn is_date(s: &str) -> bool {
    NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}

// ---------------------------------------------------------------------------
// Curated crop templates
// ---------------------------------------------------------------------------

/// `GET /api/crop-templates` — curated regional crop-stage templates.
pub async fn crop_templates() -> Json<Value> {
    let templates: Vec<Value> = serde_json::from_str(CROP_CALENDAR_JSON).unwrap_or_default();
    Json(json!({
        "source": { "provider": "curated-template", "retrieved_at": now() },
        "regional_template_note": "Dates are generic template estimates; not regional or personalized agronomic certainty.",
        "count": templates.len(),
        "templates": templates,
    }))
}

#[derive(Debug, Deserialize)]
pub struct ApplyTemplateInput {
    pub crop_id: String,
    pub planting_date: String,
    #[serde(default)]
    pub crop_name: Option<String>,
}

/// `POST /api/calendar/apply-template` — create tasks from a crop template.
pub async fn apply_template(
    State(state): State<AppState>,
    Json(input): Json<ApplyTemplateInput>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    let planting = NaiveDate::parse_from_str(input.planting_date.trim(), "%Y-%m-%d")
        .map_err(|_| AppError::BadRequest("planting_date must be YYYY-MM-DD".into()))?;

    let templates: Vec<Value> = serde_json::from_str(CROP_CALENDAR_JSON).unwrap_or_default();
    let template = templates
        .iter()
        .find(|t| t.get("crop_id").and_then(|v| v.as_str()) == Some(input.crop_id.trim()))
        .ok_or_else(|| AppError::NotFound(format!("crop template '{}' not found", input.crop_id)))?;

    let stages = template
        .get("stages")
        .and_then(|s| s.as_array())
        .cloned()
        .unwrap_or_default();

    let crop_label = input
        .crop_name
        .clone()
        .filter(|s| !s.trim().is_empty())
        .or_else(|| template.get("name").and_then(|v| v.as_str()).map(str::to_string))
        .unwrap_or_else(|| input.crop_id.clone());

    let ts = now();
    let mut created = 0usize;
    for stage in &stages {
        let offset = stage.get("day_offset").and_then(|v| v.as_i64()).unwrap_or(0);
        let due = planting
            .checked_add_signed(chrono::Duration::days(offset))
            .ok_or_else(|| AppError::BadRequest("planting_date out of range".into()))?;
        let title = stage.get("title").and_then(|v| v.as_str()).unwrap_or("कार्य");
        let stage_name = stage.get("stage").and_then(|v| v.as_str()).unwrap_or("");
        let note = stage.get("name_hi").and_then(|v| v.as_str()).unwrap_or("");

        sqlx::query(
            "INSERT INTO calendar_tasks (crop_id, title, due_date, notes, completed, source_template, created_at, updated_at) \
             VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7)",
        )
        .bind(&crop_label)
        .bind(title)
        .bind(due.format("%Y-%m-%d").to_string())
        .bind(format!("{note} · {stage_name}").trim().trim_end_matches('·').trim())
        .bind(format!("template:{}", input.crop_id.trim()))
        .bind(&ts)
        .bind(&ts)
        .execute(&state.pool)
        .await?;
        created += 1;
    }

    Ok((StatusCode::CREATED, Json(json!({
        "created_tasks": created,
        "crop_id": input.crop_id,
        "planting_date": input.planting_date,
        "note": "Tasks created from a curated regional template; adjust dates as needed. Not personalized agronomic certainty.",
    }))))
}

// ---------------------------------------------------------------------------
// Calendar tasks CRUD
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct TaskInput {
    pub title: String,
    pub due_date: String,
    #[serde(default)]
    pub crop_id: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct TaskQuery {
    #[serde(default)]
    pub from: Option<String>,
    #[serde(default)]
    pub to: Option<String>,
    #[serde(default)]
    pub completed: Option<bool>,
    #[serde(default)]
    pub crop_id: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn default_limit() -> i64 {
    100
}

/// `GET /api/calendar/tasks`
pub async fn tasks_list(
    State(state): State<AppState>,
    Query(q): Query<TaskQuery>,
) -> Result<Json<Value>, AppError> {
    let mut sql = String::from("SELECT * FROM calendar_tasks WHERE 1=1");
    if let Some(f) = q.from.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        sql.push_str(&format!(" AND due_date >= '{}'", f.replace('\'', "")));
    }
    if let Some(t) = q.to.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        sql.push_str(&format!(" AND due_date <= '{}'", t.replace('\'', "")));
    }
    if let Some(c) = q.completed {
        sql.push_str(if c { " AND completed = 1" } else { " AND completed = 0" });
    }
    let limit = q.limit.clamp(1, 500);
    sql.push_str(&format!(" ORDER BY due_date ASC, id ASC LIMIT {limit}"));
    let rows = sqlx::query(&sql).fetch_all(&state.pool).await?;
    Ok(Json(json!({ "count": rows.len(), "tasks": rows_to_json(&rows) })))
}

/// `POST /api/calendar/tasks`
pub async fn tasks_create(
    State(state): State<AppState>,
    Json(input): Json<TaskInput>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    if input.title.trim().is_empty() {
        return Err(AppError::BadRequest("title must not be empty".into()));
    }
    if !is_date(input.due_date.trim()) {
        return Err(AppError::BadRequest("due_date must be YYYY-MM-DD".into()));
    }
    let ts = now();
    let result = sqlx::query(
        "INSERT INTO calendar_tasks (crop_id, title, due_date, notes, completed, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)",
    )
    .bind(input.crop_id.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.title.trim())
    .bind(input.due_date.trim())
    .bind(input.notes.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(&ts)
    .bind(&ts)
    .execute(&state.pool)
    .await?;
    let id = result.last_insert_rowid();
    let row = sqlx::query("SELECT * FROM calendar_tasks WHERE id = ?1").bind(id).fetch_one(&state.pool).await?;
    Ok((StatusCode::CREATED, Json(row_to_json(&row))))
}

/// `PUT /api/calendar/tasks/{id}/complete`
pub async fn tasks_complete(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(body): Json<Value>,
) -> Result<Json<Value>, AppError> {
    let completed = body.get("completed").and_then(|v| v.as_bool()).unwrap_or(true);
    let result = sqlx::query("UPDATE calendar_tasks SET completed = ?1, updated_at = ?2 WHERE id = ?3")
        .bind(completed as i64)
        .bind(now())
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("task {id} not found")));
    }
    let row = sqlx::query("SELECT * FROM calendar_tasks WHERE id = ?1").bind(id).fetch_one(&state.pool).await?;
    Ok(Json(row_to_json(&row)))
}

/// `DELETE /api/calendar/tasks/{id}`
pub async fn tasks_delete(State(state): State<AppState>, Path(id): Path<i64>) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM calendar_tasks WHERE id = ?1").bind(id).execute(&state.pool).await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("task {id} not found")));
    }
    Ok(StatusCode::NO_CONTENT)
}

// ---------------------------------------------------------------------------
// JSON helpers
// ---------------------------------------------------------------------------

fn row_to_json(row: &sqlx::sqlite::SqliteRow) -> Value {
    use sqlx::{Column, Row};
    let mut obj = serde_json::Map::new();
    for (i, col) in row.columns().iter().enumerate() {
        let value = if let Ok(v) = row.try_get::<Option<i64>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else if let Ok(v) = row.try_get::<Option<f64>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else if let Ok(v) = row.try_get::<Option<String>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else {
            Value::Null
        };
        obj.insert(col.name().to_string(), value);
    }
    Value::Object(obj)
}

fn rows_to_json(rows: &[sqlx::sqlite::SqliteRow]) -> Vec<Value> {
    rows.iter().map(row_to_json).collect()
}

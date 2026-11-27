//! Farm management (P4): farm diary + expenses + reminders, persisted in SQLite.
//! No external data; user-owned records. Nothing fabricated.

use axum::extract::{Path, Query, State};
use axum::http::StatusCode;
use axum::Json;
use chrono::Utc;
use serde::Deserialize;
use serde_json::{json, Value};

use crate::error::AppError;
use crate::AppState;

fn now() -> String {
    Utc::now().to_rfc3339()
}

fn is_date(s: &str) -> bool {
    chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").is_ok()
}

// ---------------------------------------------------------------------------
// Farm diary
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct DiaryInput {
    pub category: String,
    #[serde(default)]
    pub crop: Option<String>,
    pub description: String,
    pub date: String,
    #[serde(default)]
    pub quantity: Option<f64>,
    #[serde(default)]
    pub unit: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct DiaryQuery {
    #[serde(default)]
    pub category: Option<String>,
    #[serde(default)]
    pub crop: Option<String>,
    #[serde(default)]
    pub from: Option<String>,
    #[serde(default)]
    pub to: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

fn default_limit() -> i64 {
    50
}

/// `GET /api/diary`
pub async fn diary_list(
    State(state): State<AppState>,
    Query(q): Query<DiaryQuery>,
) -> Result<Json<Value>, AppError> {
    let cat = q.category.clone().unwrap_or_default();
    let crop = q.crop.clone().unwrap_or_default();
    let from = q.from.clone().unwrap_or_default();
    let to = q.to.clone().unwrap_or_default();

    // Build a filtered query with numbered binds in order.
    let mut binds: Vec<String> = Vec::new();
    let mut cond = String::new();
    if !cat.trim().is_empty() {
        binds.push(cat.trim().to_string());
        cond.push_str(&format!(" AND category = ?{}", binds.len()));
    }
    if !crop.trim().is_empty() {
        binds.push(crop.trim().to_string());
        cond.push_str(&format!(" AND crop = ?{}", binds.len()));
    }
    if !from.trim().is_empty() {
        binds.push(from.trim().to_string());
        cond.push_str(&format!(" AND date >= ?{}", binds.len()));
    }
    if !to.trim().is_empty() {
        binds.push(to.trim().to_string());
        cond.push_str(&format!(" AND date <= ?{}", binds.len()));
    }
    let limit = q.limit.clamp(1, 500);
    let sql = format!(
        "SELECT id, category, crop, description, date, quantity, unit, notes, created_at, updated_at \
         FROM diary_entries WHERE 1=1{cond} ORDER BY date DESC, id DESC LIMIT {limit}"
    );

    let mut query = sqlx::query(&sql);
    for b in &binds {
        query = query.bind(b);
    }
    let rows = query.fetch_all(&state.pool).await?;
    Ok(Json(json!({ "count": rows.len(), "entries": rows_to_json(&rows) })))
}

/// `POST /api/diary`
pub async fn diary_create(
    State(state): State<AppState>,
    Json(input): Json<DiaryInput>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    validate_diary(&input)?;
    let ts = now();
    let result = sqlx::query(
        "INSERT INTO diary_entries (category, crop, description, date, quantity, unit, notes, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
    )
    .bind(input.category.trim())
    .bind(input.crop.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.description.trim())
    .bind(input.date.trim())
    .bind(input.quantity)
    .bind(input.unit.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.notes.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(&ts)
    .bind(&ts)
    .execute(&state.pool)
    .await?;

    let id = result.last_insert_rowid();
    let row = sqlx::query("SELECT * FROM diary_entries WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(row_to_json(&row))))
}

/// `PUT /api/diary/{id}`
pub async fn diary_update(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(input): Json<DiaryInput>,
) -> Result<Json<Value>, AppError> {
    validate_diary(&input)?;
    let existing: i64 = sqlx::query_scalar("SELECT COUNT(*) FROM diary_entries WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    if existing == 0 {
        return Err(AppError::NotFound(format!("diary entry {id} not found")));
    }

    sqlx::query(
        "UPDATE diary_entries SET category=?1, crop=?2, description=?3, date=?4, quantity=?5, unit=?6, notes=?7, updated_at=?8 WHERE id=?9",
    )
    .bind(input.category.trim())
    .bind(input.crop.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.description.trim())
    .bind(input.date.trim())
    .bind(input.quantity)
    .bind(input.unit.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.notes.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(now())
    .bind(id)
    .execute(&state.pool)
    .await?;

    let row = sqlx::query("SELECT * FROM diary_entries WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok(Json(row_to_json(&row)))
}

/// `DELETE /api/diary/{id}`
pub async fn diary_delete(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM diary_entries WHERE id = ?1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("diary entry {id} not found")));
    }
    Ok(StatusCode::NO_CONTENT)
}

fn validate_diary(input: &DiaryInput) -> Result<(), AppError> {
    if input.category.trim().is_empty() {
        return Err(AppError::BadRequest("category must not be empty".into()));
    }
    if input.description.trim().is_empty() {
        return Err(AppError::BadRequest("description must not be empty".into()));
    }
    if input.date.trim().is_empty() || !is_date(input.date.trim()) {
        return Err(AppError::BadRequest("date must be YYYY-MM-DD".into()));
    }
    if let Some(q) = input.quantity {
        if q < 0.0 || !q.is_finite() {
            return Err(AppError::BadRequest("quantity must be a non-negative number".into()));
        }
    }
    Ok(())
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct ExpenseInput {
    pub amount: f64,
    #[serde(default = "default_currency")]
    pub currency: String,
    pub category: String,
    pub description: String,
    pub date: String,
    #[serde(default)]
    pub crop: Option<String>,
}

fn default_currency() -> String {
    "INR".into()
}

#[derive(Debug, Deserialize)]
pub struct ExpenseQuery {
    #[serde(default)]
    pub from: Option<String>,
    #[serde(default)]
    pub to: Option<String>,
    #[serde(default)]
    pub category: Option<String>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

/// `GET /api/expenses` — list + totals aggregate.
pub async fn expenses_list(
    State(state): State<AppState>,
    Query(q): Query<ExpenseQuery>,
) -> Result<Json<Value>, AppError> {
    let mut binds: Vec<String> = Vec::new();
    let mut cond = String::new();
    if let Some(f) = q.from.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        binds.push(f.to_string());
        cond.push_str(&format!(" AND date >= ?{}", binds.len()));
    }
    if let Some(t) = q.to.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        binds.push(t.to_string());
        cond.push_str(&format!(" AND date <= ?{}", binds.len()));
    }
    if let Some(c) = q.category.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        binds.push(c.to_string());
        cond.push_str(&format!(" AND category = ?{}", binds.len()));
    }
    let limit = q.limit.clamp(1, 500);

    let list_sql = format!(
        "SELECT id, amount, currency, category, description, date, crop, created_at \
         FROM expenses WHERE 1=1{cond} ORDER BY date DESC, id DESC LIMIT {limit}"
    );
    let mut query = sqlx::query(&list_sql);
    for b in &binds {
        query = query.bind(b);
    }
    let rows = query.fetch_all(&state.pool).await?;

    let total_sql = format!("SELECT COALESCE(SUM(amount),0) FROM expenses WHERE 1=1{cond}");
    let mut total_q = sqlx::query_scalar::<_, f64>(&total_sql);
    for b in &binds {
        total_q = total_q.bind(b);
    }
    let total: f64 = total_q.fetch_one(&state.pool).await.unwrap_or(0.0);

    Ok(Json(json!({
        "count": rows.len(),
        "total_amount": total,
        "currency": "INR",
        "entries": rows_to_json(&rows),
    })))
}

/// `POST /api/expenses`
pub async fn expenses_create(
    State(state): State<AppState>,
    Json(input): Json<ExpenseInput>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    if !input.amount.is_finite() || input.amount < 0.0 {
        return Err(AppError::BadRequest("amount must be a non-negative number".into()));
    }
    if input.category.trim().is_empty() {
        return Err(AppError::BadRequest("category must not be empty".into()));
    }
    if input.description.trim().is_empty() {
        return Err(AppError::BadRequest("description must not be empty".into()));
    }
    if input.date.trim().is_empty() || !is_date(input.date.trim()) {
        return Err(AppError::BadRequest("date must be YYYY-MM-DD".into()));
    }
    let currency = if input.currency.trim().is_empty() {
        "INR".to_string()
    } else {
        input.currency.trim().to_uppercase()
    };

    let result = sqlx::query(
        "INSERT INTO expenses (amount, currency, category, description, date, crop, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
    )
    .bind(input.amount)
    .bind(&currency)
    .bind(input.category.trim())
    .bind(input.description.trim())
    .bind(input.date.trim())
    .bind(input.crop.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(now())
    .execute(&state.pool)
    .await?;

    let id = result.last_insert_rowid();
    let row = sqlx::query("SELECT * FROM expenses WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(row_to_json(&row))))
}

/// `DELETE /api/expenses/{id}`
pub async fn expenses_delete(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM expenses WHERE id = ?1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("expense {id} not found")));
    }
    Ok(StatusCode::NO_CONTENT)
}

// ---------------------------------------------------------------------------
// Reminders (in-app only; no push notifications claimed)
// ---------------------------------------------------------------------------

#[derive(Debug, Deserialize)]
pub struct ReminderInput {
    pub title: String,
    pub due_at: String,
    #[serde(default)]
    pub crop: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct ReminderQuery {
    #[serde(default)]
    pub completed: Option<bool>,
    #[serde(default = "default_limit")]
    pub limit: i64,
}

/// `GET /api/reminders`
pub async fn reminders_list(
    State(state): State<AppState>,
    Query(q): Query<ReminderQuery>,
) -> Result<Json<Value>, AppError> {
    let mut sql = String::from("SELECT * FROM reminders WHERE 1=1");
    if let Some(c) = q.completed {
        sql.push_str(if c { " AND completed = 1" } else { " AND completed = 0" });
    }
    let limit = q.limit.clamp(1, 500);
    sql.push_str(&format!(" ORDER BY due_at ASC LIMIT {limit}"));
    let rows = sqlx::query(&sql).fetch_all(&state.pool).await?;
    Ok(Json(json!({ "count": rows.len(), "reminders": rows_to_json(&rows) })))
}

/// `POST /api/reminders`
pub async fn reminders_create(
    State(state): State<AppState>,
    Json(input): Json<ReminderInput>,
) -> Result<(StatusCode, Json<Value>), AppError> {
    if input.title.trim().is_empty() {
        return Err(AppError::BadRequest("title must not be empty".into()));
    }
    if input.due_at.trim().is_empty() {
        return Err(AppError::BadRequest("due_at must not be empty".into()));
    }
    let ts = now();
    let result = sqlx::query(
        "INSERT INTO reminders (title, due_at, crop, notes, completed, created_at, updated_at) \
         VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6)",
    )
    .bind(input.title.trim())
    .bind(input.due_at.trim())
    .bind(input.crop.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(input.notes.as_deref().map(str::trim).filter(|s| !s.is_empty()))
    .bind(&ts)
    .bind(&ts)
    .execute(&state.pool)
    .await?;

    let id = result.last_insert_rowid();
    let row = sqlx::query("SELECT * FROM reminders WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok((StatusCode::CREATED, Json(row_to_json(&row))))
}

/// `PUT /api/reminders/{id}/complete` — toggle completion.
pub async fn reminders_complete(
    State(state): State<AppState>,
    Path(id): Path<i64>,
    Json(body): Json<Value>,
) -> Result<Json<Value>, AppError> {
    let completed = body.get("completed").and_then(|v| v.as_bool()).unwrap_or(true);
    let result = sqlx::query("UPDATE reminders SET completed = ?1, updated_at = ?2 WHERE id = ?3")
        .bind(completed as i64)
        .bind(now())
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("reminder {id} not found")));
    }
    let row = sqlx::query("SELECT * FROM reminders WHERE id = ?1")
        .bind(id)
        .fetch_one(&state.pool)
        .await?;
    Ok(Json(row_to_json(&row)))
}

/// `DELETE /api/reminders/{id}`
pub async fn reminders_delete(
    State(state): State<AppState>,
    Path(id): Path<i64>,
) -> Result<StatusCode, AppError> {
    let result = sqlx::query("DELETE FROM reminders WHERE id = ?1")
        .bind(id)
        .execute(&state.pool)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound(format!("reminder {id} not found")));
    }
    Ok(StatusCode::NO_CONTENT)
}

// ---------------------------------------------------------------------------
// JSON helpers
// ---------------------------------------------------------------------------

fn row_to_json(row: &sqlx::sqlite::SqliteRow) -> Value {
    use sqlx::Row;
    let mut obj = serde_json::Map::new();
    for (i, col) in row.columns().iter().enumerate() {
        use sqlx::Column;
        let name = col.name();
        let value = if let Ok(v) = row.try_get::<Option<i64>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else if let Ok(v) = row.try_get::<Option<f64>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else if let Ok(v) = row.try_get::<Option<String>, _>(i) {
            v.map(Value::from).unwrap_or(Value::Null)
        } else {
            Value::Null
        };
        obj.insert(name.to_string(), value);
    }
    Value::Object(obj)
}

fn rows_to_json(rows: &[sqlx::sqlite::SqliteRow]) -> Vec<Value> {
    rows.iter().map(row_to_json).collect()
}


//! Database connection and migrations.
//!
//! SQLx runtime-checked queries (no compile-time DATABASE_URL requirement),
//! which keeps Docker builds simple and offline-friendly.

use std::path::Path;
use std::str::FromStr;

use crate::error::AppError;

/// Opens a SQLite pool and ensures the parent directory exists.
pub async fn connect(database_url: &str) -> Result<sqlx::SqlitePool, AppError> {
    // `sqlite:<path>` — create the file if missing.
    let options = sqlx::sqlite::SqliteConnectOptions::from_str(database_url)?
        .create_if_missing(true)
        .journal_mode(sqlx::sqlite::SqliteJournalMode::Wal);

    // `create_if_missing` only creates the file, not its directory.
    // Strip the `sqlite:` scheme to get the on-disk path (skip `:memory:`).
    let path = database_url
        .strip_prefix("sqlite:")
        .unwrap_or(database_url);
    if path != ":memory:" && !path.is_empty() {
        if let Some(parent) = Path::new(path).parent() {
            if !parent.as_os_str().is_empty() {
                std::fs::create_dir_all(parent)?;
            }
        }
    }

    let pool = sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(5)
        .connect_with(options)
        .await?;

    tracing::info!("database connected");
    Ok(pool)
}

/// Runs embedded migrations (idempotent).
pub async fn run_migrations(pool: &sqlx::SqlitePool) -> Result<(), AppError> {
    sqlx::migrate!("./migrations").run(pool).await?;
    tracing::info!("migrations up to date");
    Ok(())
}

/// In-memory database pool for tests (one connection so the DB outlives requests).
pub async fn memory_pool() -> sqlx::SqlitePool {
    let options = sqlx::sqlite::SqliteConnectOptions::from_str("sqlite::memory:")
        .expect("in-memory url parses")
        .create_if_missing(true);
    sqlx::sqlite::SqlitePoolOptions::new()
        .max_connections(1)
        .connect_with(options)
        .await
        .expect("in-memory pool")
}

//! Kisan Sathi API library — shared by the binary and the integration tests.
//!
//! Routes live in `routes.rs`; handlers validate and delegate; services call
//! repositories or provider adapters. See ARCHITECTURE.md.

pub mod config;
pub mod db;
pub mod error;
pub mod handlers;
pub mod routes;

use std::sync::Arc;

use config::Config;

/// Shared application state handed to handlers.
#[derive(Clone)]
pub struct AppState {
    pub config: Arc<Config>,
    pub pool: sqlx::SqlitePool,
}

/// Builds the full application state from the environment (used by main and tests).
pub async fn build_state() -> AppState {
    let config = Arc::new(Config::from_env());
    let pool = db::connect(&config.database_url)
        .await
        .expect("database connects");
    db::run_migrations(&pool).await.expect("migrations run");
    AppState { config, pool }
}

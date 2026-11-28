//! Kisan Sathi API — process entry point.

use std::net::SocketAddr;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    // Load optional `.env` (server-side secrets like GROQ_API_KEY). Never committed.
    let _ = dotenvy::dotenv();

    tracing_subscriber::fmt()
        .with_env_filter(
            tracing_subscriber::EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| "kisan_sathi_api=info,tower_http=info".into()),
        )
        .init();

    let state = kisan_sathi_api::build_state().await;
    let port = state.config.port;
    let app = kisan_sathi_api::routes::router(state);

    let addr = SocketAddr::from(([0, 0, 0, 0], port));
    tracing::info!(%addr, "Kisan Sathi API listening");

    let listener = tokio::net::TcpListener::bind(addr).await?;
    axum::serve(listener, app).await?;
    Ok(())
}

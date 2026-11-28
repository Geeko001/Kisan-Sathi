# syntax=docker/dockerfile:1
# =============================================================================
# Kisan Sathi — multi-stage image: one container runs the whole app.
#   web  : type-check (tsc) + production SPA bundle (Vite)
#   api  : Rust/Axum release build (dependency-cache layer first)
#   run  : slim Debian runtime serving SPA + /api/* on one port
# Docs/ARCHITECTURE.md §7: compose runs it, SQLite lives on a volume,
# env comes from .env (never committed), healthcheck on /api/health.
# =============================================================================

# ---------- Stage 1: frontend ------------------------------------------------
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
# `npm run build` = tsc --noEmit (type-check) && vite build
RUN npm run build

# ---------- Stage 2: backend -------------------------------------------------
FROM rust:1.100-slim AS api
WORKDIR /src

# Dependency cache: compile a stub first so crates.io deps stay cached while
# only our source changes invalidate this layer.
COPY backend/Cargo.toml backend/Cargo.lock ./backend/
RUN mkdir -p backend/src backend/migrations \
    && printf 'pub fn placeholder() {}\n' > backend/src/lib.rs \
    && printf 'fn main() {}\n' > backend/src/main.rs \
    && cargo build --release --manifest-path backend/Cargo.toml \
    && rm -rf backend/src backend/target/release/deps/kisan_sathi_api* \
              backend/target/release/kisan-sathi-api*

# Real source (includes migrations/ for sqlx::migrate!).
# COPY preserves the source mtimes from the build context, which can be older
# than the stub artifacts above — touch every source so cargo definitely
# recompiles our crates (and drop the stub binary first).
COPY backend/ ./backend/
RUN find backend/src backend/migrations -type f -exec touch {} + \
    && rm -f backend/target/release/kisan-sathi-api \
    && cargo build --release --manifest-path backend/Cargo.toml

# ---------- Stage 3: runtime -------------------------------------------------
FROM debian:bookworm-slim AS runtime
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --create-home --shell /usr/sbin/nologin app

WORKDIR /app
COPY --from=api  /src/backend/target/release/kisan-sathi-api /usr/local/bin/kisan-sathi-api
COPY --from=web  /web/dist                                     /app/frontend/dist

RUN mkdir -p /data && chown -R app:app /data /app
USER app

# Secrets (AI_*, MANDI_API_KEY) are injected at `compose up`, never baked in.
ENV PORT=8000 \
    WEB_DIST=/app/frontend/dist \
    DATABASE_URL=sqlite:/data/kisan_sathi.db \
    RUST_LOG=info

VOLUME ["/data"]
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=4s --start-period=10s --retries=3 \
    CMD curl -fsS http://127.0.0.1:8000/api/health || exit 1

ENTRYPOINT ["/usr/local/bin/kisan-sathi-api"]

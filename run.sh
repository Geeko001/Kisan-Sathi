#!/usr/bin/env bash
# Kisan Sathi — one-command demo (no Docker). Linux/macOS.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

PORT="${PORT:-8000}"
export PORT
export WEB_DIST="$ROOT/frontend/dist"
export DATABASE_URL="${DATABASE_URL:-sqlite:$ROOT/data/kisan_sathi.db}"

echo "== Kisan Sathi =="
echo "[1/3] Building frontend…"
( cd frontend && npm install && npm run build )

echo "[2/3] Building backend…"
cargo build --release --manifest-path backend/Cargo.toml

echo "[3/3] Starting app at http://localhost:$PORT"
echo "Ctrl+C to stop."
exec cargo run --release --manifest-path backend/Cargo.toml

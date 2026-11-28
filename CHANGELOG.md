# Changelog

## Unreleased — Docker Compose + repo audit (2026-11-28)

### Added
- **Docker**: root `Dockerfile` (multi-stage: node:22 → rust:1.100 → debian:bookworm-slim, non-root user, healthcheck on `/api/health`), `docker-compose.yml` (one service, named volume `kisan-data` for SQLite, `.env`-driven optional keys, port `${PORT:-8000}:8000`), `.dockerignore`. Run: `docker compose up --build`.
- `docs/AUDIT.md`: full repository audit (build/tests/security/docs/Docker findings).

### Fixed
- `docs/API.md` rewritten to the **implemented** contract (it still described the scaffold proposal: `/api/chat`, `/api/weather/current`, `/api/mandi/prices`, `PATCH` verbs, `/api/expenses/summary` — none of which exist).
- Stale "No Docker" claims removed from README, `.env.example`, `docs/README.md`, `docs/CLAUDE.md`; run scripts remain as the no-Docker path.

## Unreleased — MVP (no-Docker era)

### Removed
- **All Docker**: `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `.dockerignore`s, `frontend/nginx.conf`, `backend/.dockerignore`. No Docker requirement.

### Backend (Rust + Axum)
- Single binary serves built SPA + `/api/*` on one port (tower-http ServeDir + ServeFile); unknown `/api/*` keeps JSON error envelope.
- **P2 Weather** live via **Open-Meteo** (no key): `GET /api/weather/forecast`, `GET /api/weather/geocode`; normalized output; WMO code → bilingual labels; source + retrieved_at; conservative forecast-only advisory; provider errors → `PROVIDER_ERROR`; nothing fabricated.
- **P3 Mandi** `GET /api/mandi`: data.gov.in / AGMARKNET adapter; key `MANDI_API_KEY` / `DATA_GOV_IN_API_KEY`; honest `NOT_CONFIGURED`; normalized fields only when present; `PROVIDER_ERROR`.
- **P3 Schemes** `GET /api/schemes`: curated official catalogue (7 schemes), official URLs + verified_at; no eligibility guarantee.
- **P4 Crop calendar**: `GET /api/crop-templates`, `POST /api/calendar/apply-template`, calendar task CRUD; curated regional templates, clearly-labelled estimates.
- **P4 Farm diary**: CRUD `/api/diary`.
- **P4 Expenses**: `/api/expenses` create/list/delete + total; validation.
- **P4 Reminders**: `/api/reminders` CRUD + complete; in-app only (no push claimed).
- **P1 Voice assistant**: `GET /api/assistant/status`, `POST /api/assistant/message`, `GET /api/assistant/session/{id}`; browser STT→text only; no audio server-side; optional OpenAI-compatible provider; honest `NOT_CONFIGURED`; output validated; no actions taken on model output; text-only session history in SQLite.
- Unit tests for weather normalization, WMO mapping, advisory, geocode, coords, mandi normalization; existing health + envelope tests remain.

### Frontend (React 19 + TS + Vite)
- **P1** Ask page: mic start/stop, hi-IN, interim transcript, text fallback, feature-detect, honest errors, optional TTS, session continuity, no-audio notice, honest `NOT_CONFIGURED`.
- **P2** Weather page: geolocation (honest labelled default fallback), location search, live current + 7-day, advisory, source/attribution + retrieved time.
- **P3** Mandi page: filters, real table, honest `not-configured`, source + record date + unit.
- **P3** Schemes page: search, cards, official links, verified_at, no-eligibility-guarantee.
- **P4** Calendar page: apply crop template, task CRUD, complete, delete.
- **P4** Diary page: add/list/delete real entries.
- **P4** Farm page: expenses (total, CRUD) + reminders (CRUD, complete; in-app only).
- Home links to all features.

### Docs
- README rewritten for no-Docker one-command run; honest key matrix.
- `.env.example` updated (Open-Meteo, `MANDI_API_KEY`, `AI_*`, `PORT`, `WEB_DIST`, `DATABASE_URL`); no Docker notes.
- Decision log `Choices.pdf`.

## P0 foundation
- Axum + SQLx + SQLite scaffold, health endpoint, error envelope, mobile-first React shell (Docker at P0; removed now).

### Real-data source verification (2026-11-27, task expansion)
- Verified all 11 requested sources honestly (reachability + API reality; no invented APIs; no scraping violations; no fake data; no Docker).
- Integrated-live keyless: Open-Meteo. Integrated key-gated official: AGMARKNET/data.gov.in. Curated-official: PM-KISAN/PMFBY/Soil Health Card. Official-link-only: e-NAM, IMD, ICAR, KVK, Bhashini. Not integrated: Bhashini (key). Inaccessible ones documented + official link.
- New `GET /api/sources` honest registry + `docs/SOURCES.md` + updated `docs/INTEGRATIONS.md`.
- **Voice-first (P1) check**: real-browser verified mic button + honest NOT_CONFIGURED + no audio; backend tests `assistant_status_is_honest_keyless`, `assistant_message_without_provider_is_not_configured`, `assistant_message_rejects_empty_text`, `sources_registry_lists_honest_findings`.

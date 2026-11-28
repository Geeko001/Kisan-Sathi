# किसान साथी · Kisan Sathi

**Voice-first agricultural assistant · Build for Bharat · Round 2**

Kisan Sathi helps Indian farmers with live weather, mandi prices, government schemes, a crop calendar, farm diary, expenses, reminders and a voice assistant. Speech is transcribed **in the browser**; only the resulting text is sent. **No audio ever leaves the device. No fabricated data.**

## Run it — one command (Docker Compose)

```bash
docker compose up --build
```

Open **http://localhost:8000**. One container builds the frontend (tsc + Vite), builds the Rust backend and serves the SPA + `/api/*` from a single port. SQLite lives in the named volume `kisan-sathi_kisan-data` (survives `docker compose down`; wipe it with `-v`). The container has a healthcheck on `GET /api/health`.

Optional keys: `cp .env.example .env` and fill values — Compose passes `MANDI_API_KEY`, `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `RUST_LOG` from `.env`. **Nothing is required to run keyless.**

Stop: `docker compose down`.

## Run it without Docker (local build)

**Windows:**
```
.\run.cmd
```

**Linux / macOS:**
```bash
chmod +x run.sh && ./run.sh
```

Open **http://localhost:8000**. The script installs + builds the frontend, builds the backend, and serves everything from one process.

Requirements: Rust (cargo) + Node.js.

### What works keyless vs needs a key

| Feature | Works keyless? | Notes |
|---|---|---|
| Live weather | ✅ | Open-Meteo, no key; source + retrieved time shown |
| Location search | ✅ | Open-Meteo geocoding |
| Schemes | ✅ | Curated catalogue with official URLs + verified dates; **no eligibility guarantee** |
| Crop calendar / diary / expenses / reminders | ✅ | Your real data in local SQLite; nothing fabricated |
| Voice assistant | Browser speech ✅ / AI replies need key | Set `AI_BASE_URL` + `AI_API_KEY` + `AI_MODEL` (any OpenAI-compatible provider). Without it: honest `NOT_CONFIGURED`, never fake replies |
| Mandi prices | Needs key | Free key at data.gov.in → `MANDI_API_KEY`. Without it: honest `NOT_CONFIGURED`, never fabricated prices |

### Useful

```bash
cargo test --manifest-path backend/Cargo.toml   # backend tests
cd frontend && npm run build                    # type-check + build
```

Local dev with hot reload:
```bash
cd backend && cargo run                          # API on :8000
cd frontend && npm install && npm run dev        # web on :5173, /api proxied to :8000
```

## Architecture

| Layer | Tech |
|---|---|
| Frontend | React 19 + TypeScript + Vite, mobile-first, Hindi-first UI |
| Voice | Browser SpeechRecognition (hi-IN) → transcript text → backend; optional browser TTS; text fallback |
| Backend | Rust + Axum + Tokio, JSON-only, 64 KB body limit, single binary |
| Serving | Backend serves built SPA + `/api/*` on one port (no nginx) |
| Runtime | Single Rust binary, also packaged as one container image |
| Database | SQLite via SQLx, embedded migrations, WAL mode, local file |
| Weather | Open-Meteo (live, no key) |
| Mandi | data.gov.in / AGMARKNET adapter (key-gated, honest states) |
| Schemes | Curated official catalogue |
| AI | Optional OpenAI-compatible provider, server-side key only |

**Design rules** (`docs/CLAUDE.md`): no fabricated data — every external value carries source + timestamp; honest `NOT_CONFIGURED` / `PROVIDER_ERROR` states; AI output validated before any use; **the backend never processes audio**; secrets server-side only.

## Project status

| Milestone | Status |
|---|---|
| P0 Foundation (scaffold, DB, health, nav, **single-binary serving**) | ✅ verified |
| P1 Voice assistant (browser speech, AI, session) | ✅ built; AI needs provider key |
| P2 Weather intelligence (Open-Meteo live) | ✅ verified live |
| P3 Mandi + Schemes | ✅ built; mandi key-gated, schemes curated |
| P4 Calendar, diary, expenses, reminders | ✅ verified against real SQLite |
| P5 Quality + docs + Choices PDF | ✅ |

## API

Base `/api`. Error envelope `{"error":{"code","message"}}`. Full contract: [`docs/API.md`](docs/API.md).

- `GET /api/health`
- `GET /api/weather/forecast?lat&lon&days`
- `GET /api/weather/geocode?q&language&count&country_code`
- `GET /api/mandi?state&district&commodity&market&limit`
- `GET /api/schemes?q&level`
- `GET /api/sources` (honest registry of data sources + limits)
- `GET /api/crop-templates` · `POST /api/calendar/apply-template`
- `GET|POST /api/calendar/tasks` · `PUT /api/calendar/tasks/{id}/complete` · `DELETE /api/calendar/tasks/{id}`
- `GET|POST /api/diary` · `PUT|DELETE /api/diary/{id}`
- `GET|POST /api/expenses` · `DELETE /api/expenses/{id}`
- `GET|POST /api/reminders` · `PUT /api/reminders/{id}/complete` · `DELETE /api/reminders/{id}`
- `GET /api/assistant/status` · `POST /api/assistant/message` · `GET /api/assistant/session/{id}`

## Docs & decisions

Specs in [`docs/`](docs/). **Decision log: [`Choices.pdf`](Choices.pdf)**.



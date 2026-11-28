# Kisan Sathi — Repository Audit

**Repository:** `C:\Users\somet\OneDrive\Documents\GitHub\Kisan-Sathi` (commit `dd8721a`)
**Audited:** 2026-11-28 · **Scope:** full — build, tests, runtime, security, data honesty, docs, git hygiene, Docker
**Verdict:** ✅ **Runs and is demo-ready.** One blocker found and fixed (Docker was missing), plus 4 smaller defects fixed. Remaining items are non-blocking and listed below.

---

## 1. How it was checked

| Area | Method | Result |
|---|---|---|
| Backend tests | `cargo test` (8 unit + 6 integration) | ✅ 14/14 pass, exit 0 |
| Frontend | `npm run build` (`tsc --noEmit && vite build`) | ✅ clean |
| Secrets | `git grep` for key patterns (`sk-…`, `api_key=…`); `.env` ignore rule | ✅ none committed |
| Old paths | `git grep` for `task-workspaces` / `openmausbot` / absolute paths | ✅ none in tracked files |
| Git hygiene | `git ls-files` (63 files) vs ignore rules | ✅ no `target/`, `node_modules/`, `dist/`, `*.db` tracked |
| Live data | HTTP against the running server (inside Docker) | ✅ real Open-Meteo payload + `retrieved_at`, 11-source registry, honest `NOT_CONFIGURED` |
| Docker | `docker compose build` → `up` → health → restart persistence | ✅ see §4 |
| Docs ↔ code | every route/field in `docs/API.md` cross-checked against `routes.rs` + handlers | ❌ was stale → fixed (§3.2) |

---

## 2. What is healthy

- **Builds are green.** Backend 14 tests, frontend type-check + production build, both clean on the audited tree.
- **Real data only.** Every external value carries `source` + `retrieved_at`; mandi without a key answers `NOT_CONFIGURED` (503), never a fabricated price; `/api/sources` reports the 11 researched providers honestly.
- **Voice-first is honest.** Speech-to-text runs in the browser (`hi-IN`); the backend only ever receives text (`AssistantMessageInput`), no audio field exists anywhere; 64 KB JSON body cap.
- **Secrets hygiene.** `.env` ignored, `.env.example` tracked, no keys in history; AI key is server-side only.
- **Git tree clean.** 63 tracked files, exactly the source/docs/must-haves; build artifacts and the local SQLite file are ignored.
- **Error contract consistent.** `{"error":{code,message}}` with real status mapping (`VALIDATION_ERROR` 400, `NOT_CONFIGURED` 503, `PROVIDER_ERROR` 502, `NOT_FOUND` 404), and unknown `/api/*` never falls through to HTML.

## 3. Defects found (and fixed in this pass)

### 3.1 🔴 Blocker — Docker was missing
`docs/ARCHITECTURE.md` §7 requires Compose (frontend + backend, SQLite volume, `.env`, healthchecks) but all Docker files had been removed in the earlier "no Docker" phase, and the hackathon requires `docker compose` to start the app.
**Fix:** added `Dockerfile` (multi-stage `node:22-alpine` → `rust:1.100-slim` → `debian:bookworm-slim`, non-root `app` user, `/data` volume, healthcheck on `/api/health`), `docker-compose.yml` (one service, named volume `kisan-sathi_kisan-data`, `.env`-driven optional keys, `${PORT:-8000}:8000`), `.dockerignore`. Verified end-to-end (§4).

### 3.2 🟠 `docs/API.md` described a contract that never shipped
It still listed the scaffold-era proposal: `/api/chat`, `/api/weather/current`, `/api/weather/advisory`, `/api/mandi/prices`, `/api/crops`, `PATCH` verbs, `/api/expenses/summary` — none of which exist in `routes.rs`; and it omitted `/api/sources`, `/api/assistant/*`, `/api/crop-templates`, `…/complete` endpoints.
**Fix:** rewritten as the **implemented** contract, every route and example field cross-checked against the handler structs and re-verified against the running server.

### 3.3 🟠 Docker build shipped a stub binary (found during verification)
Because `COPY` preserves source mtimes from the build context, cargo treated the dependency-cache stub crate as current and linked the placeholder `fn main() {}` — the container exited immediately with code 0 and no logs.
**Fix:** `find … -exec touch` + delete the stub binary before the real `cargo build`. Verified by booting the container: `/api/health` → `{"status":"ok"}`.

### 3.4 🟡 Stale "No Docker" claims in docs/strings
README, `.env.example`, `docs/README.md`, `docs/CLAUDE.md`, the `routes.rs` header comment and the user-visible `/api/sources` `rule` string all asserted "no Docker". **Fix:** updated; the no-Docker run scripts (`run.cmd` / `run.ps1` / `run.sh`) remain as the local path. (Historical phase notes remain in `CHANGELOG.md` and `docs/TASKS.md`/`SOURCES.md` — they describe what was true at the time and are labelled as such.)

## 4. Docker verification (evidence)

| Step | Result |
|---|---|
| `docker compose build` | ✅ image `kisan-sathi:latest`, exit 0 |
| `docker compose up -d` | ✅ container `Up`, health **`healthy`** |
| `GET /` and `GET /mandi` | ✅ SPA served, deep routes return 200 (index fallback) |
| `GET /api/health` | ✅ `{"status":"ok"}` |
| `GET /api/weather/forecast?lat=28.61&lon=77.21&days=2` | ✅ live Open-Meteo data, `retrieved_at: 2026-11-28` |
| `GET /api/mandi?state=Delhi` | ✅ `NOT_CONFIGURED` (honest, keyless) |
| `GET /api/sources` | ✅ 11 sources |
| `GET /api/nope` | ✅ `{"error":{"code":"NOT_FOUND",…}}` |
| `POST /api/diary` → `docker compose down` → `up` → `GET /api/diary` | ✅ entry survives (named volume persistence) |

**Judge command:** `docker compose up --build` → **http://localhost:8000** (stop: `docker compose down`; wipe data: `down -v`).

## 5. Remaining gaps (non-blocking, for honesty)

| # | Gap | Why it's acceptable / next step |
|---|---|---|
| 1 | No auth, no multi-user | Single-user local MVP by design (`ARCHITECTURE.md`); do not publish the port to the internet |
| 2 | No frontend unit tests | Covered by `tsc` + integration tests; add Vitest if the project continues |
| 3 | No rate limit on the AI endpoint (`POST /api/assistant/message`) cost | Provider key optional; add a limiter before any public deployment |
| 4 | Base images not digest-pinned | Pin digests for reproducible rebuilds later |
| 5 | Host DB ≠ container DB | `data/kisan_sathi.db` (run scripts) and the Compose volume are separate stores |
| 6 | Mandi/AI need keys | Honest `NOT_CONFIGURED` until `MANDI_API_KEY` / `AI_*` are set in `.env` |
| 7 | e-NAM, IMD, ICAR, KVK, Bhashini | Official-link-only / not-integrated, documented in `/api/sources` + `docs/SOURCES.md` — never faked |

---
*Generated during the 2026-11-28 audit; decisions recorded in `Choices.pdf` (page 5).*

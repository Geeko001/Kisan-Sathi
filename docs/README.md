# Kisan Sathi
**Build for Bharat · Round 2 · Voice-first agricultural assistant**

Kisan Sathi is a mobile-first, voice-first assistant intended to help Indian farmers access farming guidance, weather advisories, market prices, government schemes, crop schedules, and farm-management tools through conversational Hindi/Hinglish.

## Product goal
Reduce friction in everyday agricultural information and record-keeping by making voice the primary interaction method, with simple visual controls and a text fallback.

## Proposed feature set
- Voice AI: browser-side speech transcription (SpeechRecognition / webkitSpeechRecognition) with Hindi (hi-IN) primary and text fallback, intent routing, conversational answers, optional browser speech synthesis. Only the resulting transcript text is sent to the backend; no audio is uploaded, streamed or stored server-side.
- Weather intelligence: current/forecast data and weather-aware advisories.
- Mandi intelligence: real market data when a provider is available; source and date displayed.
- Government scheme finder: searchable curated/official-source catalogue; API integration only where confirmed.
- Crop calendar: crop stages and structured task schedules.
- Farm diary: activity records.
- Expenses: category-based records and summaries.
- Reminders: in-app task reminders.
- Irrigation advisory: weather-informed suggestions, not soil-moisture measurements.

## Stack
- Frontend: React, TypeScript, Vite
- Backend: Rust, Axum, Tokio, Serde, Reqwest
- Persistence: SQLite, SQLx, migrations
- Weather: Open-Meteo (backend integration)
- Voice: browser speech recognition transcribes to text in the browser; only text reaches the backend; graceful fallback; browser speech synthesis optional
- AI: configurable OpenAI-compatible provider
- Runtime: single Rust binary (one container image via `docker compose up --build`, or `./run.cmd` / `./run.sh` locally)

## Run
One command with Docker (hackathon path):

```bash
docker compose up --build     # http://localhost:8000
```

Or without Docker:

```powershell
.\run.ps1        # Windows
```

```bash
./run.sh          # Linux / macOS
```

This repository specification expects environment configuration from `.env.example`. External AI providers may require a user-supplied API key. Do not commit secrets.

## Project status
This document describes the intended prototype architecture and scope. Feature status must be updated as implementation progresses; planned features must not be represented as completed or as live integrations.

## Documentation
- `PRODUCT_SPEC.md`: product scope and interaction principles
- `ARCHITECTURE.md`: system design
- `API.md`: implemented HTTP contract (verified against the running server)
- `DATABASE.md`: schema
- `INTEGRATIONS.md`: external provider research and integration rules
- `SOURCES.md`: verified data-source findings (2026-11-27) + honest fallbacks; `GET /api/sources`
- `TASKS.md`: implementation roadmap and acceptance criteria
- `CLAUDE.md`: coding-agent instructions
- `DEMO.md`: demo script

## Data and safety principles
- Do not invent live weather, market prices, or scheme information.
- Show timestamps and sources for external data.
- Never accept, upload, stream, store or process raw microphone audio on the backend; speech-to-text happens in the browser only.
- Do not claim soil moisture or field-level measurements without a sensor/data source.
- Keep secrets server-side.
- Minimize collected personal information.


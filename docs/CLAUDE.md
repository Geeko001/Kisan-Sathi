# Coding Agent Instructions — Kisan Sathi

## Project goal
Build Kisan Sathi as a modular, mobile-first, voice-driven agricultural assistant. Follow `PRODUCT_SPEC.md`, `ARCHITECTURE.md`, `API.md`, `DATABASE.md`, `INTEGRATIONS.md` and `TASKS.md`.

## Rules
1. Do not put the whole app in one file.
2. Do not claim a feature is implemented unless it works.
3. Do not invent external API results, live market prices, weather or scheme facts.
4. Keep API keys on the server. Never commit secrets.
5. Maintain API contracts and update documentation with changes.
6. Use modular feature/service boundaries.
7. Validate data before database writes.
8. Ask for clarification when a write action is ambiguous.
9. Treat AI output as untrusted; never execute arbitrary model-generated actions, SQL or shell commands.
10. Keep the prototype light and straightforward; avoid unnecessary frameworks, microservices or infrastructure.
11. Use Rust/Axum/Tokio for backend, React/TypeScript/Vite for frontend, SQLite/SQLx for persistence and a single Rust binary for runtime; ship it as one Docker Compose service (`docker compose up --build`) while keeping the no-Docker run scripts working.
12. Handle errors, timeouts and unsupported browser capabilities explicitly.
13. Include source and timestamp for external data.
14. Speech transcription happens in the browser; the backend must never receive, upload, stream, store or process raw microphone audio, and must stay free of transcription models and audio-processing dependencies.
15. Do not claim soil sensors, push notifications or offline speech capabilities unless actually implemented.

## Workflow
- Read the docs before coding.
- Start with P0.
- Work in small, testable increments.
- Check `TASKS.md` and update status only after testing.
- Keep migrations and API docs synchronized.
- Run tests (cargo test + frontend build) before declaring completion.
- Prefer focused commits/changes.
- If a provider's API access is uncertain, research/document the uncertainty and build an honest adapter/fallback.

## Architecture boundaries
Frontend feature modules call a typed API client. Backend routes call services; services call repositories or provider adapters. UI components must not call external data APIs directly where backend integration is intended. Provider-specific logic must not leak into unrelated features.

## Definition of done
- Feature is implemented and tested to an appropriate level.
- Error and empty states exist.
- Documentation is updated.
- No fake live data.
- One-command run scripts (`run.cmd` / `run.ps1` / `run.sh`) and `docker compose up --build` both verified working.

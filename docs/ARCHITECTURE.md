# Architecture

## 1. Overview

```mermaid
flowchart TD
  U[Farmer] --> UI[React PWA]
  UI --> V[Browser speech recognition / text fallback]
  UI --> API[HTTP API client]
  API --> B[Rust Axum backend]
  B --> R[Intent router and orchestration]
  R --> AI[AI provider adapter]
  R --> W[Weather service]
  R --> M[Mandi provider adapter]
  R --> S[Scheme catalogue/provider]
  R --> C[Crop data/calendar]
  R --> D[Diary, expenses, reminders]
  W --> O[Open-Meteo]
  M --> X[Market data source, if verified]
  S --> Y[Official source/API, if verified]
  D --> DB[(SQLite)]
  C --> DB
```

## 2. Frontend
React + TypeScript + Vite. Organize by feature rather than placing the app in one monolithic component.

Suggested modules:
- `src/app`: routing, app shell, global providers
- `src/components`: reusable UI
- `src/features/assistant`
- `src/features/weather`
- `src/features/mandi`
- `src/features/schemes`
- `src/features/calendar`
- `src/features/diary`
- `src/features/expenses`
- `src/features/reminders`
- `src/services`: API client and shared service wrappers
- `src/hooks`
- `src/types`
- `src/voice`: browser speech recognition/synthesis helpers (feature detection, hi-IN locale, permission and error states)

Voice capture is client-side: the browser transcribes speech to text and only the transcript is sent to the backend. The backend never receives, stores or processes raw audio. Voice capture must handle unsupported browsers, denied permission and recognition errors.

## 3. Backend
Rust with Axum and Tokio.

Suggested modules:
- `main.rs`: startup and wiring
- `config`: environment parsing
- `routes`: route registration
- `handlers`: request/response handlers
- `services`: business logic
- `integrations`: external providers
- `models`: domain and API models
- `repositories`: database access
- `intent`: structured routing
- `errors`: consistent errors
- `middleware`: tracing and request limits

## 4. Intent orchestration
Intent selection should use structured model output where practical and be validated server-side. The router maps a request to an allowed action:
- general farm question
- weather query/advisory
- mandi query
- scheme query
- crop-calendar query
- diary record
- expense record
- reminder creation

For actions that write data, validate the extracted fields. If ambiguity is material, ask the user to confirm or provide details. Avoid executing arbitrary model-supplied actions.

## 5. External integrations
Each provider implements a small interface. Provider-specific response shapes are normalized to internal models. External requests:
- use timeouts
- validate responses
- handle rate limits and failures
- avoid logging secrets
- optionally cache public data
- carry source metadata

## 6. Database
SQLite via SQLx. Use migrations and parameterized queries. The initial demo can use a single local database and no user accounts; avoid implying multi-user isolation.

## 7. Docker
Compose should run frontend and backend and mount a persistent volume for SQLite. Environment variables are supplied by `.env` (not committed). Add health checks where practical.

## 8. Reliability
- API error envelopes are consistent.
- Frontend states include loading, success, empty, unsupported and error.
- Provider failures should not produce fabricated answers.
- Browser voice support is feature-detected.
- AI output is treated as untrusted and validated before record mutations.

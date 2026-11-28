# Kisan Sathi — implemented HTTP contract

Base path: `/api`
Content type: JSON (requests capped at 64 KB).
Verified against the running server on **2026-11-28** — every route below exists in `backend/src/routes.rs`.

## Error envelope

Errors are always this shape (unknown `/api/*` paths included; SPA deep links return `index.html` instead):

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A required field is missing"
  }
}
```

Observed codes: `VALIDATION_ERROR` (400), `NOT_CONFIGURED` (503, key-gated providers), `PROVIDER_ERROR` (502 upstream), `NOT_FOUND` (404).

## Health
`GET /api/health` → `{"status":"ok"}` (also the Docker healthcheck target)

## Sources (honest registry)
`GET /api/sources`
Returns every researched provider with `status` (`integrated-live` / `key-gated` / `curated` / `official-link-only` / `not-integrated`), key requirement and official link. Never fabricates a source.

## Weather (Open-Meteo, live, keyless)
- `GET /api/weather/forecast?lat=&lon=&days=` — normalized forecast; every payload carries `source.provider`, `source.attribution`, `source.retrieved_at`
- `GET /api/weather/geocode?q=&language=&count=&country_code=` — location search
- `GET /api/weather/reverse?lat=&lon=&language=` — reverse geocode coordinates to a real place + admin `state`/`district` (keyless OSM Nominatim); missing fields `null`, upstream `PROVIDER_ERROR`

## Voice-to-text (Groq Whisper, key-gated, multipart)
- `POST /api/transcribe` (`multipart/form-data`): field `file` (audio flac/mp3/mp4/mpeg/mpga/m4a/ogg/wav/webm, required, ≤25 MB), optional `language`, `prompt`. Returns `{text, model, provider, source}`.
- Without server-side `GROQ_API_KEY`: `503 NOT_CONFIGURED`. Upstream `PROVIDER_ERROR`. No fabricated transcript; audio not stored. Transcript is then fed by the client into `/api/assistant/message`.
- `GROQ_BASE_URL` default `https://api.groq.com/openai/v1`; `GROQ_WHISPER_MODEL` default `whisper-large-v3`. Key is server-side only, never logged/returned.

## Mandi (data.gov.in / AGMARKNET, key-gated)
- `GET /api/mandi?state=&district=&commodity=&market=&limit=`
- Without `MANDI_API_KEY` (free at data.gov.in): `503 {"error":{"code":"NOT_CONFIGURED",...}}` — never fabricated prices.

## Schemes (curated official catalogue)
- `GET /api/schemes?q=&level=` — official URLs + `verified_at`, `no_eligibility_guarantee: true`

## Crop calendar
- `GET /api/crop-templates`
- `POST /api/calendar/apply-template`
- `GET /api/calendar/tasks?from=&to=&completed=&crop_id=&limit=` · `POST /api/calendar/tasks`
- `PUT /api/calendar/tasks/{id}/complete` · `DELETE /api/calendar/tasks/{id}`

Task example:
```json
{"title":"Inspect crop","due_date":"YYYY-MM-DD","crop_id":"wheat","notes":null}
```

## Farm diary
- `GET /api/diary?category=&crop=&from=&to=&limit=` · `POST /api/diary`
- `PUT /api/diary/{id}` · `DELETE /api/diary/{id}`

Example:
```json
{"category":"irrigation","crop":"wheat","description":"Watered field","date":"YYYY-MM-DD","quantity":null,"unit":null}
```

## Expenses
- `GET /api/expenses?from=&to=&category=&limit=` (returns entries + totals) · `POST /api/expenses` · `DELETE /api/expenses/{id}`

Example:
```json
{"amount":500,"currency":"INR","category":"labour","description":"Labour","date":"YYYY-MM-DD","crop":null}
```

## Reminders (in-app only — no push)
- `GET /api/reminders?completed=&limit=` · `POST /api/reminders`
- `PUT /api/reminders/{id}/complete` · `DELETE /api/reminders/{id}`

Example:
```json
{"title":"Water wheat field","due_at":"ISO-8601","crop":"wheat","notes":null}
```

## Voice assistant (P1)
- `GET /api/assistant/status` — honest `{configured, provider, model, note}`; no audio handling anywhere
- `POST /api/assistant/message` — **text only** (speech recognition runs in the browser, `hi-IN`); without an OpenAI-compatible provider: `503 NOT_CONFIGURED`
- `GET /api/assistant/session/{id}` — text-only session history

Request (fields verified against `AssistantMessageInput`):
```json
{"text":"आज मौसम कैसा रहेगा?","language":"hi-IN","session_id":null}
```

## Validation
- Dates, coordinates, amounts, strings and enums are validated; invalid input → `VALIDATION_ERROR`.
- No model-generated SQL or commands are ever executed.
- Write operations are explicit and authenticated only by the local single-user design (no accounts in this MVP).

## What does **not** exist (removed from the old proposal)
`/api/chat`, `/api/weather/current`, `/api/weather/advisory`, `/api/mandi/prices`, `/api/schemes/:id`,
`/api/crops`, PATCH verbs, `/api/expenses/summary` — the earlier draft contract listed these; the
implementation never shipped them. Use the routes above.

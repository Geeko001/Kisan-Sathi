# API Contract (Proposed)

Base path: `/api`  
Content type: JSON.  
All endpoints are proposals for the scaffold; update this document alongside implementation.

## Error envelope

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A required field is missing"
  }
}
```

## Health
`GET /api/health`

Response:
```json
{"status":"ok"}
```

## Assistant
`POST /api/chat`

The backend receives text only. Speech recognition and transcription happen in the browser; raw audio is never uploaded to the backend.

Request:
```json
{
  "message": "Aaj kal mausam kaisa rahega?",
  "locale": "hi-IN",
  "location": {"name":"...","latitude":0,"longitude":0},
  "session_id": "optional"
}
```

Response (illustrative):
```json
{
  "response": "Forecast ke mutabik ...",
  "intent": "WEATHER_QUERY",
  "structured_data": null,
  "sources": [],
  "session_id": "optional"
}
```

## Weather
- `GET /api/weather/current?latitude=&longitude=`
- `GET /api/weather/forecast?latitude=&longitude=&days=7`
- `POST /api/weather/advisory`

Advisory request:
```json
{"crop":"wheat","latitude":0,"longitude":0,"growth_stage":"optional"}
```

## Mandi
`GET /api/mandi/prices?commodity=&state=&district=&market=&limit=`

Response must include provider source and date for every returned record.

## Schemes
- `GET /api/schemes?query=&state=&category=`
- `GET /api/schemes/:id`

Scheme records include official URL, source and verification date if curated.

## Crop catalogue/calendar
- `GET /api/crops`
- `GET /api/crops/:id/calendar?planting_date=&region=`
- `GET /api/calendar/tasks`
- `POST /api/calendar/tasks`
- `PATCH /api/calendar/tasks/:id`
- `DELETE /api/calendar/tasks/:id`

Task example:
```json
{"crop_id":"wheat","title":"Inspect crop","due_date":"YYYY-MM-DD","notes":null}
```

## Diary
- `GET /api/diary?crop=&category=&from=&to=`
- `POST /api/diary`
- `PATCH /api/diary/:id`
- `DELETE /api/diary/:id`

Example:
```json
{"category":"irrigation","crop":"wheat","description":"Watered field","date":"YYYY-MM-DD","quantity":null,"unit":null}
```

## Expenses
- `GET /api/expenses?from=&to=&category=&crop=`
- `POST /api/expenses`
- `GET /api/expenses/summary?month=YYYY-MM`

Example:
```json
{"amount":500,"currency":"INR","category":"labour","description":"Labour","date":"YYYY-MM-DD","crop":null}
```

## Reminders
- `GET /api/reminders?status=&from=&to=`
- `POST /api/reminders`
- `PATCH /api/reminders/:id`
- `DELETE /api/reminders/:id`

Example:
```json
{"title":"Water wheat field","due_at":"ISO-8601","crop":"wheat","notes":null}
```

## Validation
- Validate dates, coordinates, amounts, strings and enums.
- Reject invalid requests.
- Do not accept arbitrary model-generated SQL or commands.
- Write operations must be explicit and validated.

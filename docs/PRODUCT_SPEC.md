# Product Specification

## 1. Product
**Name:** Kisan Sathi  
**Audience:** Indian farmers and rural users who may prefer speech over text-heavy interfaces.  
**Primary interaction:** voice, with text fallback.  
**Prototype target:** demonstrate a few reliable end-to-end flows, not a production-scale agricultural platform.

## 2. Design principles
1. Voice-first, not voice-only.
2. Hindi/Hinglish first; language support depends on the speech engine and model.
3. Simple navigation, large touch targets and readable typography.
4. Low-bandwidth-conscious UI.
5. Data transparency: source, date, and uncertainty.
6. No fabricated API data or fake live indicators.
7. Ask before making ambiguous records or destructive changes.
8. Modular architecture to support additional crops, languages and data providers.

## 3. Core modules

### Assistant
- Start/stop voice capture (browser-side transcription; only text is sent to the backend).
- Display transcript.
- Submit transcript text to backend.
- Route request to appropriate capability.
- Show structured result and text response.
- Optional text-to-speech (browser speech synthesis).
- Session conversation context.
- Text fallback and unsupported-browser fallback.

### Weather
- User-selected location.
- Forecast summary and key metrics.
- Weather advisory based on retrieved forecast.
- Irrigation/spraying cautions phrased conservatively.
- Timestamp and provider source.

### Mandi
- Commodity/state/district/market filters.
- Price fields only as returned by verified provider.
- Source, market and record date.
- Clear empty/unavailable/stale states.

### Schemes
- Search and filters.
- Central/state distinction and location relevance.
- Short description, eligibility summary, benefits, application steps, official URL.
- Last-verified date for curated entries.
- No eligibility guarantee.

### Crop calendar
- Crop selection and planting date.
- Structured crop-stage templates.
- Tasks with estimated dates.
- Tasks can be completed, edited and linked to reminders.
- Clearly distinguish regional templates from personalized agronomic certainty.

### Farm diary
- Voice or text activity logging.
- Activity category, crop, date, quantity/unit and note.
- Edit/delete/history.

### Expenses
- Amount, category, date, description, optional crop.
- List and aggregate totals.

### Reminders
- In-app reminders with date/time and completion status.
- No claim of push notifications unless separately implemented and tested.

### Irrigation advisory
- Crop/location/context plus forecast.
- Advisory only; no soil moisture claims.

## 4. Navigation
Suggested primary navigation:
- Home
- Ask
- Weather
- Mandi
- Schemes
- Calendar
- Diary

Expense and reminder views may be nested in Farm management to avoid clutter.

## 5. Dashboard
- Selected location.
- Weather overview.
- Quick voice prompt.
- Upcoming tasks/reminders.
- Recent diary entries.
- Shortcuts to Mandi, Schemes and Calendar.

## 6. Prototype prioritization
P0: single-binary foundation (no Docker), UI/backend connectivity, database and health check.  
P1: voice assistant (browser-side transcription, text-only backend) and AI integration.  
P2: weather intelligence.  
P3: mandi and schemes with real-source/fallback handling.  
P4: calendar, diary, expenses and reminders.  
P5: polish, testing and demo.

## 7. Non-goals
- Full agricultural ERP.
- Sensor-based field monitoring.
- Guaranteed government scheme eligibility.
- Guaranteed market-price freshness where provider data is delayed.
- Push notification infrastructure unless separately implemented.
- Authentication and multi-tenant cloud deployment for the initial demo.

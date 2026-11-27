# Kisan Sathi Implementation Roadmap

Use checkboxes and update status honestly. Do not mark tasks complete until acceptance criteria are met.

## P0 — Foundation
- [ ] Create repository structure.
- [ ] React + TypeScript + Vite scaffold.
- [ ] Rust + Axum scaffold.
- [x] No Docker (single-binary serving; removed Dockerfiles/compose).
- [ ] SQLite volume.
- [ ] SQLx setup and migrations.
- [ ] Environment configuration and `.env.example`.
- [ ] Health endpoint.
- [ ] Frontend API client.
- [ ] App shell and navigation.
- [ ] Consistent error envelope.
**Acceptance:** `./run.ps1` / `./run.sh` starts the app; `/api/health` succeeds.

## P1 — Voice assistant
- [ ] Browser speech recognition helper (hi-IN primary, feature-detected).
- [ ] Supported-browser detection.
- [ ] Permission/error states.
- [ ] Hindi locale configuration.
- [ ] Text fallback.
- [ ] Assistant UI.
- [ ] AI provider abstraction.
- [ ] Backend chat route (text only; no audio processing).
- [ ] Intent schema and routing.
- [ ] Optional browser speech synthesis.
- [ ] Request timeout and error handling.
**Acceptance:** voice/text request reaches backend and returns an AI response; unsupported voice still works via text; no audio ever leaves the browser.

## P2 — Weather
- [ ] Location selection.
- [ ] Open-Meteo backend service.
- [ ] Current/forecast endpoint(s).
- [ ] Weather cards.
- [ ] Weather advisory.
- [ ] Irrigation advisory integration.
- [ ] Source and timestamp.
- [ ] API error states.
**Acceptance:** forecast values are retrieved from the provider and displayed with source/time.

## P3 — Mandi
- [ ] Investigate data source and access.
- [ ] Document provider limits.
- [ ] Provider adapter.
- [ ] Commodity/region filters.
- [ ] Price display.
- [ ] Timestamp/source.
- [ ] Empty/error/stale states.
**Acceptance:** live data is displayed only when successfully retrieved; otherwise honest unavailable state.

## P3 — Schemes
- [ ] Investigate official source/API access.
- [ ] Scheme data model.
- [ ] Curated seed entries with verification date and official URL if API unavailable.
- [ ] Search.
- [ ] State/category filters.
- [ ] Scheme detail page.
**Acceptance:** user can search available records and open official source links.

## P4 — Farm management
### Calendar
- [ ] Crop catalogue.
- [ ] Crop templates.
- [ ] Planting-date input.
- [ ] Generate tasks.
- [ ] Task completion.
### Diary
- [ ] Activity logging.
- [ ] History and filtering.
- [ ] Editing/deleting.
### Expenses
- [ ] Voice/text expense extraction.
- [ ] Validation and confirmation.
- [ ] History and summaries.
### Reminders
- [ ] Creation/listing.
- [ ] Completion.
- [ ] In-app upcoming list.
**Acceptance:** records persist across restarts and can be reviewed.

## P5 — Quality
- [ ] Mobile layout review.
- [ ] Empty/loading/error states.
- [ ] Accessibility/touch targets.
- [ ] Backend tests.
- [ ] Frontend tests.
- [x] No-Docker verification.
- [ ] README update.
- [ ] Demo script.
- [ ] Final limitations review.

## Suggested agent boundaries
- Frontend agent: UI and client services.
- Backend agent: Rust routes/services/repositories.
- Integration agent: provider research/adapters.
- QA/docs agent: tests and documentation.
Coordinate via API contracts and avoid shared-file conflicts.

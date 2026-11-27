# Integration Plan and Verification Checklist

**Important:** This is an integration research plan, not a claim that every source/API has been verified or successfully connected.

## 1. Weather — Open-Meteo
- Candidate: Open-Meteo forecast API.
- Backend integration using latitude/longitude.
- Confirm API terms, limits and attribution requirements for intended use.
- Normalize forecast fields to internal weather models.
- Show retrieval time and provider.
- Handle unavailable location, network errors and missing forecast data.
- Never use AI to fabricate weather values.

## 2. Mandi prices — AGMARKNET / data.gov.in
Investigate:
- AGMARKNET official market data resources.
- Relevant data.gov.in datasets and API access.
- Dataset freshness, geographic/commodity coverage, API key requirements, rate limits and licensing.

Implementation rules:
- Do not assume the API is accessible or unrestricted.
- Normalize commodity, market, district, state, min/max/modal price, unit and date only where fields exist.
- Display source and record date.
- Mark delayed or stale data.
- If integration cannot be completed, provide a clear unavailable state; do not fabricate prices.

## 3. Government schemes
Investigate official resources:
- MyScheme.
- Ministry of Agriculture and Farmers Welfare.
- PM-KISAN.
- State agriculture department portals and other official resources.

Determine whether documented APIs exist and are suitable. If not, use a small curated catalogue whose entries have official URLs and verification dates. Do not scrape restricted sites or imply live access without evidence.

Scheme fields:
- id
- name
- category
- central/state
- applicable region
- summary
- eligibility summary
- benefits
- application process
- documents (only when verified)
- official URL
- source URL
- verified_at

## 4. AI provider
- Configurable OpenAI-compatible API.
- Provider adapter, server-side key only.
- Timeouts and errors.
- Structured intent output if supported.
- Validate model output before actions.
- Avoid sending unnecessary farm/user data.
- Clearly disclose provider dependency in documentation.

## 5. Browser speech recognition
- Feature-detect `SpeechRecognition` / `webkitSpeechRecognition`.
- Configure language where supported (hi-IN primary).
- Handle permission denial, unsupported browser, silence and network errors.
- Provide text entry fallback.
- The browser converts speech to text locally in the page; only the transcript text is sent to the backend. Never upload, stream, store or process raw microphone audio server-side; keep the backend free of transcription models and audio-processing dependencies.
- Browser recognition availability and behavior vary; do not claim universal offline support.

## 6. Speech synthesis
- Browser `speechSynthesis` as optional enhancement.
- Feature-detect.
- Allow text-only response if unavailable.

## 7. Integration checklist
- [ ] Source documentation reviewed.
- [ ] API access confirmed.
- [ ] Terms and attribution reviewed.
- [ ] Environment variables documented.
- [ ] Timeout/error handling tested.
- [ ] Data mapping documented.
- [ ] Timestamp/source shown in UI.
- [ ] No fake live data.


## Verified findings (2026-11-27)
See SOURCES.md. Verified keyless-live: Open-Meteo. Key-gated official: AGMARKNET/data.gov.in. Official-link-only: e-NAM, IMD, ICAR, KVK, Bhashini. Curated-official: PM-KISAN, PMFBY, Soil Health Card. Nothing fabricated; inaccessible sources link officially.
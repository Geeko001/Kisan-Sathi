# Data sources — verified findings (no fabrication)

Checked 2026-11-27 (network reachability + API reality). Rule applied: **integrate only accessible, verified sources; if inaccessible, document + official link; never invent API URLs; never pretend a website has an API; no scraping against access restrictions; no fake data; no Docker.**

Machine-readable registry: `GET /api/sources`. Live checks used curl `HEAD` + `GET` from this machine. (Web search tool was unavailable; no docs were assumed.)

| # | Source | Reachable | API reality (verified) | Decision |
|---|---|---|---|---|
| 1 | **AGMARKNET** `agmarknet.gov.in` | 200 | Official data served **via data.gov.in** API; keyless test → `Authorization field missing`; free key required; field names per dataset | **Integrated key-gated**: `GET /api/mandi`, key `MANDI_API_KEY`, honest `NOT_CONFIGURED`, source+date, no fabrication |
| 2 | **e-NAM** `enam.gov.in` | 403 (bot-blocked) | No verified keyless API; registration-based trading; API portal requires approval | **Official link only** (`https://enam.gov.in/`); already listed as a scheme; no fake data |
| 3 | **IMD** `mausam.imd.gov.in` | 200 | Official forecasts + agri advisories; **no verified keyless official API contract** (not invented) | **Official link only**; live keyless location weather served by **Open-Meteo** |
| 4 | **Open-Meteo** `api.open-meteo.com` | 200 | **Verified live keyless API** (forecast + geocoding; real current data; `error`+`reason` shape handled) | **Integrated live**, no key; proxied; normalized; source + `retrieved_at` |
| 5 | **PM-KISAN** `pmkisan.gov.in` | 200 | Scheme info; no verified keyless API | **Curated + official URL**; no eligibility guarantee; nothing fabricated |
| 6 | **PMFBY** `pmfby.gov.in` | 200 | Crop insurance; enrolment + claims; no verified keyless API | **Curated + official URL**; enrolment/claims on portal; no guarantee |
| 7 | **ICAR** `icar.org.in` | 200 | Research-backed guidance; no verified keyless API | **Official link only**; no fabricated advisories |
| 8 | **KVK** (ICAR network) `kvk.icar.gov.in` | ERR | Local extension centres; no verified keyless API; `kvk.icar.gov.in` unreachable | **Official link only** (`icar.org.in` KVK directory); no fabricated contacts |
| 9 | **Soil Health Card** `soilhealth.dac.gov.in` | 200 | Soil testing + nutrient guidance; no verified keyless API | **Curated + official URL**; testing via official network |
| 10 | **data.gov.in** `api.data.gov.in` | 405 (GET ok; key req.) | Open agriculture datasets; **free key required**; keyless → `Authorization field missing` | **Integrated key-gated** (powers AGMARKNET); `DATA_GOV_IN_API_KEY`; honest `NOT_CONFIGURED` |
| 11 | **Bhashini** `bhashini.gov.in` | 200 (`dibd.bhashini.gov.in` ERR) | Language STT/TTS/translation; **API key / ULCA registration required**; not verified keyless | **Not integrated**; current voice uses **browser speech**, **no audio sent to server**; official link |

## What I did NOT do
- No invented API URLs; no claiming a website has an API; no scraping against restrictions; no mock/fake responses; no hardcoded live market prices; no Docker.

## Honest fallbacks
- Weather provider down → `PROVIDER_ERROR` + retry; honest labelled location.
- Mandi key absent → `NOT_CONFIGURED`; no prices shown.
- Scheme/source entries → curated + official link + `verified_at`; **no eligibility guarantee**; user verifies official portal.
- Voice AI provider key absent → `NOT_CONFIGURED`; browser STT/TTS still; no fake replies.

## Optional keys (server-side `.env`, never committed, never pasted in chat)
- `MANDI_API_KEY` / `DATA_GOV_IN_API_KEY` — free data.gov.in key for real mandi.
- `AI_BASE_URL` + `AI_API_KEY` + `AI_MODEL` — OpenAI-compatible voice-AI provider.
- Bhashini key would be required for server-side Bhashini; not used.

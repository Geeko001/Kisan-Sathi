# Design System: Kisan Sathi (किसान साथी)

**Source of truth:** `frontend/src/styles.css` tokens + this document. Synthesized per the `design-md` skill. Premium, distinctive, *honest* real-data UI; no fabricated content; real-data provenance always visible.

## 1. Visual Theme & Atmosphere

Calm, trustworthy, premium "real app." Warm off-white canvas, deep-forest primary, warm gold + terracotta accents, restrained whisper-soft elevation, generous 4px rhythm, 14–28px corner roundness, hierarchical clear type. Not a templated SaaS card kit, not cream+serif, not neon dark. Voice-first hero is the one memorable moment; everything around it is quiet and disciplined. Light mode is primary; reduced-motion honored; keyboard-visible focus. Hindi-first (Noto Sans Devanagari) + Manrope display, Noto Sans body. Bilingual labels, English secondary. WCAG AA contrast (≥4.5:1). 48px+ touch targets, safe-area aware, no horizontal scroll. Lucide vector icons; **no emoji-as-icons**, no icon font. Mobile-first; widens to a real multi-column app on ≥560/1024px.

## 2. Color Palette & Roles

| Descriptive name | Hex | Role |
|---|---|---|
| **Deep Forest** | `#245C40` | Primary actions, brand, active nav, links |
| **Forest Shadow** | `#17452F` | Primary-strong hover, on-soft text, emphasis |
| **Soft Leaf** | `#E4F0E7` | Primary-soft tints, chips, hover wash, focus ring base |
| **Warm Gold** | `#D8A64A` | Secondary accent, subtle highlight |
| **Terracotta** | `#C87543` | Accent for warmth/secondary CTA |
| **Warm Off-White** | `#F7F6F0` | Page background, header tint |
| **Card White** | `#FFFFFF` | Card/surface background |
| **Field Mist** | `#EFF3EC` | Surface-alt, inputs-alt, skeletons |
| **Ink** | `#1D2A22` | Primary text |
| **Muted Ink** | `#5F6F63` | Secondary/meta text (≥4.5:1) |
| **Hairline** | `#DDE4DA` | Borders/dividers |
| **Hairline Strong** | `#C3CFC0` | Hovered border |
| **Success Green** | `#367A52` | Success state |
| **Warning Amber** | `#B87925` | Warning / NOT_CONFIGURED honesty |
| **Danger Red** | `#B64D42` | Errors, destructive, recording |
| **Danger Soft** | `#FBEAE8` | Error background |

Semantic tokens (`--primary`, `--surface`, `--text`, `--border`, `--success`, `--warning`, `--danger`, `--ring`, `--overlay`); never raw hex in components. `color-scheme: light`. Focus ring `--ring`. Honest states reuse success/warning/danger + `state-*`. Prices, dates, tabular data `font-variant-numeric: tabular-nums`.

## 3. Typography Rules

- **Display/heading:** **Manrope**, weights 400–800, tight `letter-spacing -0.01em`, `line-height 1.25`, `text-wrap: balance`. h1=32px, h2=24px, h3=17px. App title 18px/800.
- **Body:** **Noto Sans** + **Noto Sans Devanagari**, 400–700, base 16px, `line-height 1.5`, `text-wrap: pretty`, `font-variant-numeric: tabular-nums`. Hindi-first `lang="hi"`.
- **Scale (4px-ish):** 12 / 13 / 16 / 17 / 19 / 24 / 32. Labels 13px/600. Caption 12px. No body <12px. `font-display: swap`, preconnect fonts. **Ellipsis `…`**, curly quotes `“ ”`, `&` where space-constrained. Long content `overflow-wrap: anywhere`, `min-width:0`. Numbers formatted `Intl.*` / `toLocaleString('hi-IN')`, currency `₹`, units labelled. Loading ends with `…`. No tracked-out ALL-CAPS eyebrows, no "WORD — fragment" labels.

## 4. Component Stylings

- **Buttons:** 48px min-height, 14px radius, 600, `--primary`/`#fff`, `--shadow-sm`→`--shadow-md` hover, `:active scale(0.97)`, `:disabled` reduced + no action, `:focus-visible` ring, `cursor:pointer`, `touch-action: manipulation`, explicit labels, `aria-pressed` where toggle, retry includes `RotateCcw`. `.btn-small` 44px ghost. `.btn-recording` danger + pressed/text state; no decorative pulse.
- **Cards/Containers:** `--surface`, 1px `--border`, **20px radius**, 20–24px padding, `--shadow-sm` whisper-soft, `--shadow-lg` hero; no random radii, no shadow-on-shadow. `.card-title` 17px/700.
- **Inputs/Forms:** 48px, `--surface`, 1px `--border`, 14px radius, `16px` (no iOS zoom), visible `<label>`, `autocomplete`, correct `type`/`inputmode`, `name`, no paste-blocking, `spellCheck=false` on codes, `enterkeyhint`, `:focus` `--primary-soft` ring + border, error inline + `aria`, empty handled. `select` explicit bg/color.
- **Hero:** `.voice-hero` 28px radius, central 92px mic, restrained rings + reduced-motion, badge, title, hint, chips, honest copy. 
- **States:** `Loading` (`Loader2` spin + `role=status` + `aria-live`), `Skeleton`/`SkeletonList` (CLS-safe, shimmer, reduced-motion), `ErrorState` (`role=alert`, `aria-live=assertive`, message + retry), `OkState`, `EmptyState` (`role=status`, invitation), `ComingSoon`. **`aria-live="polite"`** async; errors `assertive`. Conditional render ternary not `&&`.
- **Nav:** 4-item bottom nav (**Home · Markets · Schemes · My Farm**), 48px+, labels, active state + `aria-current`, safe-area, reserved space; semantic `<NavLink>`. Skip link; `<main id="main">`. Desktop `max-width 1120px`.
- **Icons:** Lucide `<Icon aria-hidden>`; decorative hidden; meaningful named; consistent 16/20/22/24; stroke 2; no emoji.
- **Tables:** semantic `<table>`, `<caption>`, `<th scope>`, sticky head, `overflow-x:auto`, tabular-nums, honest `—`.
- **Chat:** user/assistant bubbles, `role="log"`, `aria-live`, stable keys.

## 5. Layout Principles

Mobile-first; `max-width:1120px` app; fixed sticky translucent header + fixed bottom-nav; `env(safe-area-inset-*)`; content `max-width` readable measure; `overflow-x:hidden`; 4px spacing scale (4/8/12/16/20/24/32/40/48); vertical rhythm tiers; `grid`/`flex` over JS measurement; `content-visibility:auto` for long lists; `scroll-padding-top`; `100dvh`. Breakpoints 560 / 1024. Real-app widening on large screens. No layout-shifting animation; reserve space. Animate `transform`/`opacity` only; `prefers-reduced-motion: reduce` disables; no `transition:all`; `touch-action: manipulation`; `overscroll-behavior`. Deep-linkable routes (`react-router`); `<button>` for actions, `<a>` for navigation; never `<div onClick>`. **Honest data:** real Open-Meteo / mandi / curated schemes / local store; explicit `NOT_CONFIGURED`, `PROVIDER_ERROR`, empty, retry; no fake/seed; provenance + `retrieved_at` shown.

## 6. Language & Location

- **Bilingual (Hindi/English):** `LanguageProvider` + `useT`, persisted `kisan.lang`, `<html lang>`, honest fallback (don''t invent translations of source data; backend `label_hi/label_en`, `name_hi/name`, `summary_hi/summary` used where present; Hindi-only source text shown as-is). **Animated `LangToggle`** (`role=switch`, sliding thumb `transform`, keyboard + labelled, reduced-motion). STT/assistant/TTS + `Intl` locale follow language. **Mandi location:** device-geolocation **toggle** (`role=switch`, animated), keyless reverse-geocode -> real `state`/`district`, auto-fetch nearby mandi, honest permission/denied/unavailable/no-district states; no fabricated area; mandi still requires provider key.

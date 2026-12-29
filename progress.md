# Streetscript Progress Log

Tracking completed work across the 5-phase build.

## Phase 1 — Core Rules Engine + Fresh Street UI (Offline-First)
**Status:** Complete

### Completed
- **Deterministic Script Engine (`src/engine/scriptRules.ts`)**
  - Implemented `split()` to break Telugu signs into teachable symbols in reading order (e.g., `గేట్` → `గ` + `ే` + `ట` + `్`).
  - Implemented `bridge()` using the parallel Unicode offset between Telugu (`U+0C00`) and Devanagari (`U+0900`), with explicit `"closest"` exceptions (`ఎ`, `ఒ`, `ె`, `ొ`, `ళ`) and Hindi final `"a"` drop rule for `్`.
  - Implemented English phonetic twin mapping and contextual cluster examples for vowel marks, halants, conjuncts, and anusvara.
- **Curriculum & Persistence (`src/engine/lessons.ts`, `src/engine/storage.ts`, `src/data/words.ts`, `src/data/unseen.ts`)**
  - Implemented `orderLessons()` starting with `టీ` (Tea), `ఆటో` (Auto), `బస్` (Bus), then ordering remaining signs by fewest unseen Telugu symbols.
  - Added all 12 built-in Telugu signs with English meanings, Hindi twins, and 3 similar-sounding distractors each.
  - Stored the 6 untaught challenge signs (`సేల్`, `గ్యాస్`, `బ్యాగ్`, `టోల్`, `గేమ్`, `బోట్`) in `src/data/unseen.ts` without exposing them in Phase 1 lessons.
  - Saved learner progress, known language, and mute state offline in `localStorage` under `"streetscript-v5"`.
- **Visual System & Custom Artwork (`src/index.css`, `index.html`, `src/components/ShopArt.tsx`)**
  - Applied the "Sunlit Hyderabad Painted Signage" palette (`#F7F3EB`, `#FFFFFF`, `#1A1918`, `#C84B31`, `#1B6B63`) with `Plus Jakarta Sans`, `Noto Sans Telugu`, and `Noto Sans Devanagari`.
  - Built 12 bespoke flat SVG shopfront and vehicle illustrations plus a friendly shopkeeper portrait.
- **Core Screens & Navigation (`src/components/TopBar.tsx`, `LanguagePicker.tsx`, `StreetView.tsx`, `LessonView.tsx`, `src/App.tsx`)**
  - Screen 1: Language Picker (`Hindi` / `English` → `Telugu`) with live signboard preview.
  - Screen 2: The Street with 12 shuttered/opened signs, quiet progress counts, and non-blocking shopkeeper reactions.
  - Screen 3: Lesson Flow with Step A (new symbols only + `"closest"` labels), Step B (poster-scale reading check, 4 options, Hint toggle, Skip), and Step C (CSS shutter-open reveal + Web Audio API chime with Mute toggle).
  - Synchronized in-app Back and browser Back navigation via `history.pushState`.

## Phase 2 — Untaught Challenge (`? ? ?`), Slip Tracking & Shareable Result
**Status:** Complete

### Completed
- **Coverage Guarantee & Lesson Ordering (`src/engine/lessons.ts`)**
  - Verified all 11 symbols required by the 6 untaught signs (`సేల్`, `గ్యాస్`, `బ్యాగ్`, `టోల్`, `గేమ్`, `బోట్`) are 100% covered by the 12 built-in signs.
  - Added deterministic `unseenAfter()`, `getMissingUnseenSymbols()`, and `getSignsRemainingForUnseen()`.
  - Updated `orderLessons()` tie-breaking to prioritize unseen-challenge symbol overlap on equal new-symbol counts, resolving `unseenAfter()` cleanly at sign 8 (`బ్యాంక్`).
- **Storage & Slip Rules (`src/engine/storage.ts`, `src/engine/lessons.ts`)**
  - Extended `streetscript-v5` with `checks: { before?, after? }`, structured `weak: Record<string, { n, on, at }>`, `reads`, and `lastPracticeAt` with safe migration from Phase 1 arrays.
  - Implemented `recordWeakForSign()`, `clearWeakOnSignRead()` (only clears on a *different* sign), and `getDuePractice()` (offered at most once after each new sign, never blocking).
- **Pre-Test, `? ? ?` Shop & Result Card (`src/components/ChallengeView.tsx`, `ResultCard.tsx`, `ShopArt.tsx`, `StreetView.tsx`, `App.tsx`)**
  - Added optional low-pressure Pre-Test screen (`"Six signs you have never been taught"`) after language choice when `!checks.before && reads === 0`. Answers remain hidden until completion.
  - Added bespoke `MysteryShopArt` SVG and the `? ? ?` Challenge Shop card directly on the Street at the `unseenAfter()` position with locked countdown and unlocked launch state.
  - Added optional non-blocking `"Quick practice"` banner on the Street when a weak symbol is due.
  - Built `ResultCard` showing Before vs. After score, change delta, per-sign `Read` / `Missed` status, `"Random guessing averages 1.5 of 6."`, and `"Share my result"` with Web Share API + clipboard `"Copied"` fallback.
  - Synced `pretest`, `challenge`, and `result` routes with `history.pushState` / `popstate`.

## Phase 3 — Read Aloud (Mic + Sarvam Saaras v4 + Bulbul TTS)
**Status:** Complete

### Completed
- **Phonetic Matching & Slip-Circling (`src/engine/scriptRules.ts`)**
  - Implemented `romanise()`, `fold()`, `heard()` (exact match for `< 5` phonetic chars; max 1 vowel difference for `5+` chars), and LCS-based `slips()` (returns indices only for 1–2 clear diffs with at least 1 matched symbol).
  - Added `formatHeardDisplay()` to fix the `"gaym"` bug by showing clean Telugu transcripts or matching English distractor words instead of raw romanization.
- **Audio Recorder & TTS Client (`src/engine/recorder.ts`, `src/engine/tts.ts`)**
  - Built 16 kHz mono WAV recorder with auto-stop on pause, 6-second hard cap, manual Stop button, and mandatory client-side RMS silence gate before upload.
  - Built TTS client with in-memory clip caching and graceful fallback to Web Speech API (`te-IN`).
- **Server Proxy Routes (`server.ts`, `.env.example`, `package.json`)**
  - Added `POST /api/check` (sends **only audio** to Sarvam `saaras:v4` verbatim mode — never sends expected word) and `GET /api/sound` (Sarvam `bulbul:v4-flash`, server-memory cached, max 12 Telugu symbols).
  - Added per-IP daily rate limits (80 ASR / 80 TTS), strict input and size validation (400 KB WAV cap), and `SARVAM_API_KEY` server-only handling with graceful offline fallbacks.
- **Voice-First Lesson UI & Storage (`src/components/LessonView.tsx`, `StreetView.tsx`, `storage.ts`, `lessons.ts`, `App.tsx`)**
  - Added **Listen** buttons on each new symbol card and the main signboard (respecting Mute toggle).
  - Made **Read aloud** the primary action in Step B with live listening bars, manual Stop, `"No mic? Choose the meaning"` switch, and automatic fallback to 4-choice tap mode if voice is unavailable.
  - Circled exact slipped Telugu symbol(s) on the signboard in terracotta, recorded them in `weak` with `n: 2`, and showed supportive shopkeeper feedback.
  - Migrated `done` storage in `streetscript-v5` to `Record<string, { aloud?: boolean; at: number }>` to record `aloud: true` when completed by voice.

## Phase 4 — Bring Your Own Street (Gemini 4 Multimodal)
**Status:** Complete

### Completed
- **Server-Side Gemini 4 Proxy (`server.ts`)**
  - Initialized `@google/genai` server client with `process.env.GEMINI_API_KEY`, `User-Agent: 'aistudio-build'`, and `store: false` on all calls.
  - Added `POST /api/photo` (JPEG/PNG under 4 MB, 10 scans/day per visitor) calling `gemini-4-hydrogen` with structured JSON schema to extract up to 3 standalone Telugu words or classify failures into the 7 reasons (`too_blurry`, `too_dark`, `no_telugu`, `too_far`, `glare`, `angled`, `cropped`) with crisp 1-line tips.
  - Added `POST /api/say` (16 kHz WAV under 400 KB or typed text fallback, 15 names/day per visitor) calling `gemini-4-hydrogen` to transliterate into clean Telugu script with 3 similar-sounding distractors.
  - Enforced the deterministic rule gate (`validateTeluguForRules()` via `split()` + `bridge()`) on every returned Telugu word before sending it to the client.
- **Client Image Compression & Storage (`src/engine/imagePrep.ts`, `src/engine/storage.ts`)**
  - Resizes mobile camera photos client-side via HTML5 Canvas (max 1280px edge, JPEG quality 0.82) before upload.
  - Extended `streetscript-v5` with `custom: Record<string, CustomSign>` so scanned signs and spoken names persist across refreshes.
- **Unified Lesson Flow (`src/components/BringYourOwn.tsx`, `StreetView.tsx`, `LessonView.tsx`, `ShopArt.tsx`, `src/data/words.ts`, `src/App.tsx`)**
  - Added **"Your own street"** section on the Street with **Scan a street sign** (with honest Gemini privacy note) and **Read your own name** (mic recorder + typed fallback), plus a list of previously added custom signs.
  - Added multi-word selection preview when a photo contains 2–3 words, and clear 1-line retry tips on failure.
  - Reused the exact same `LessonView` via the unified `LessonWord` type and bespoke `CustomSignArt` SVG reveal.
  - Synced `#photo`, `#say`, and `#custom/:id` with `history.pushState` / `popstate`.

## Phase 5 — Production Hardening, Mobile/Accessibility QA & Demo Polish
**Status:** Complete

### Completed
- **Cloud Run Production Hardening (`server.ts`, `package.json`)**
  - Configured `PORT` (`Number(process.env.PORT) || (IS_PROD ? 8080 : 3000)`) bound to `0.0.0.0` with `app.set('trust proxy', 1)` for accurate visitor IP rate limiting behind Cloud Run.
  - Added production static serving from `dist/` with gzip compression, `Vary: Accept-Encoding`, immutable caching for hashed `/assets/*`, `no-cache` for `index.html`, and safe `decodeURIComponent` handling.
  - Added `GET /api/health` returning `{ ok: true, services: { gemini: boolean, sarvam: boolean } }` without exposing secret values, plus JSON `404` for unmatched `/api/*` routes.
  - Added timeouts across all upstream calls (`15s` for photo/say/ASR, `10s` for TTS) returning structured JSON errors that trigger UI fallbacks cleanly.
- **UI Resilience & Judge-Friendly Demo Controls (`src/components/ErrorBoundary.tsx`, `src/main.tsx`, `LanguagePicker.tsx`, `StreetView.tsx`, `App.tsx`)**
  - Wrapped `<App />` in `ErrorBoundary` with a calm `"Return to Street"` recovery screen.
  - Added a quiet `"Start over"` link with inline `"Reset all progress? Yes / Cancel"` confirmation on both the Street footer and Language Picker (when progress exists).
  - Kept all 12 built-in signs and the `? ? ?` challenge 100% playable offline when API keys are absent.
- **Mobile & Accessibility Audit (320px to Desktop)**
  - Enforced `min-h-[44px]` touch targets, `aria-label`s, and `focus-visible` outlines across `TopBar`, `LanguagePicker`, `StreetView`, `LessonView`, `ChallengeView`, `BringYourOwn`, and `ResultCard`.
  - Added `overflow-x-clip` root safety and responsive Telugu `clamp(...)` sizing with `break-words max-w-full` so longer words like `హైదరాబాద్` never overflow at 320px or 375px.
  - Preserved `prefers-reduced-motion` rules in `src/index.css`.
- **Submission Documentation (`README.md`)**
  - Added concise overview for Gemini 4 Sprints judges covering problem statement, `"Rules teach, models help"` architecture, `gemini-4-hydrogen` Interactions API + Sarvam `saaras:v4` / `bulbul:v4-flash`, local run steps, and Cloud Run env vars.

## Phase 6 — Optional 3D Hyderabad Street View (Three.js)
**Status:** Complete

### Completed
- **Procedural 3D Street Scene (`src/components/Street3D.tsx`)**
  - Procedurally built all 12 street shops plus the `? ? ?` mystery shop with weathered lime-washed walls, parapet cornices, recessed bays, counters, corrugated metal shutters (rolling up smoothly when completed), striped awnings, and high-DPI glossy tin signboards rendered via `CanvasTexture` with `Noto Sans Telugu` (`SRGBColorSpace` + max anisotropy, redrawn once webfont loads).
  - Added parked composite silhouettes for the **auto-rickshaw** (`ఆటో`), **city bus** (`బస్`), and a far-end Charminar-inspired gateway arch.
  - Added `PMREMGenerator` + `RoomEnvironment` PBR reflections, warm golden-hour directional sun with soft shadows, `HemisphereLight` sky-to-sandstone bounce, physical `Sky` shader, `FogExp2` haze, and soft golden light shafts.
  - Built a custom GLSL `ShaderMaterial` water shader for 3 roadside post-monsoon puddles with animated ripples, Fresnel sky reflection, and warm sun specular highlights.
  - Used `THREE.InstancedMesh` for centerline dashes, sidewalk curb blocks, painted bollards, overhead utility poles, and festive marigold/bulb string lights.
  - Added `THREE.Points` particle systems for sunlit dust motes, rising Tea stall steam when `టీ` is open, and a celebratory warm-sparkle burst on shutter opening.
  - Wired smooth `THREE.CatmullRomCurve3` camera navigation via drag, scroll, keyboard arrows, and Previous/Next HUD buttons, plus layer-1 proxy raycasting to tap/click shops directly.
  - Added software WebGL detection (`isSoftwareGl` renderer string check) for safe pixel ratio, shadow, and `afterDraw(tick)` frame pacing.
- **View Toggle & Safe Fallback (`src/components/StreetView.tsx`)**
  - Added a clean **"2D View / 3D Street"** toggle persisted separately under `streetscript-view-mode`, with automatic fallback to the 2D `StreetView` when WebGL is unavailable or `prefers-reduced-motion: reduce` is enabled.
  - Zero modifications to `server.ts`, `src/engine/*`, `src/data/*`, `LessonView.tsx`, `ChallengeView.tsx`, `BringYourOwn.tsx`, or `ResultCard.tsx`.



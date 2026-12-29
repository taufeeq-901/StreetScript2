# Streetscript v5.0: Architecture & 5-Phase Build Plan

How the rebuilt **Streetscript** works on **Google AI Studio** and **Cloud Run**, why it is structured this way, and the exact 5-phase plan to ship it.

| | |
|---|---|
| **Version** | 5.0 — Gemini 4 Sprints (Hyderabad Edition) Rebuild |
| **Build Environment** | Google AI Studio (`ai.studio/build`) |
| **Deployment** | Google Cloud Run (1-click deploy → `<your-handle>.ai.studio`) |
| **Submission Deadline** | December 29, 2026, 11:59 PM IST |
| **Companion file** | `Research.md` — Problem, evidence, and user research |

---

## 1. System Architecture

**One rule shapes everything: rules teach, models help.**
The entire learning engine runs deterministically in TypeScript inside the browser. External AI calls (Gemini 4 and Sarvam AI) are proxied through a lightweight backend on Cloud Run so API keys never leak to the client. If every AI service fails, all 12 built-in signs and the 6-sign challenge still work completely.

```mermaid
flowchart LR
  subgraph Browser["Browser (React + TypeScript + Tailwind)"]
    UI["Street & Lesson UI<br/>Camera, Mic, SVG Shops"]
    ENG["Deterministic Engine<br/>scriptRules.ts, lessons.ts"]
    LS[("localStorage<br/>streetscript-v5")]
  end

  subgraph CloudRun["Google Cloud Run (API Proxy)"]
    API["Express / Node Server<br/>Rate limits, Silence/Size checks"]
  end

  subgraph Gemini["Gemini 4 API"]
    G4V["Gemini 4 Hydrogen / Helium<br/>Photo OCR, Meanings, Failure Tips"]
    G4T["Gemini 4 Hydrogen<br/>Spoken Name Transliteration"]
  end

  subgraph Sarvam["Sarvam AI (Optional Key)"]
    SA["Saaras v4<br/>Verbatim Indic ASR"]
    BU["Bulbul v4 Flash<br/>Indic Letter/Word TTS"]
  end

  UI <--> ENG
  UI <--> LS
  UI <--> API
  API --> G4V
  API --> G4T
  API --> SA
  API --> BU
```

---

## 2. One Path for Every Word

Built-in street signs, photographed signs, and spoken names all feed into the exact same deterministic lesson pipeline:

```mermaid
flowchart TD
  A["Built-in Sign (12 MVP words)"] --> S
  B["Photo of a Sign"] --> G1["Gemini 4 Vision (Extract Telugu + Meaning)"] --> S
  C["Spoken Name / Word"] --> G2["Saaras v4 + Gemini 4 Transliterate"] --> S
  S["split() into Telugu symbols"] --> K["bridge() to Hindi / English twin"] --> L["Lesson: New symbols only"] --> R["Read aloud or choose meaning"]
  R --> M["slips() circles missed symbol"] --> P["Non-blocking practice on another sign"]
```

---

## 3. The Learner's Journey

```mermaid
flowchart TD
  A["Pick known language (Hindi / English)"] --> B["Optional: Try 6 untaught signs (Before score)"]
  B --> C["The Hyderabad Street (12 shuttered shops)"]
  C --> D["Learn ONLY new symbols for next sign"]
  D --> E["Read sign aloud (Mic) or tap meaning"]
  E -->|"Symbol slipped"| F["Circle exact letter & remember in weak list"]
  F --> E
  E -->|"Right"| G["Shop shutter opens + SVG & subtle chime"]
  G --> H{"All symbols for 6 unseen signs met? (After 7 signs)"}
  H -->|"No"| C
  H -->|"Yes"| I["? ? ? Shop unlocks: 6 untaught signs again"]
  I --> J["Before & After Result Card + Share"]
```

---

## 4. Target Code Structure

| Path | Responsibility |
|---|---|
| `src/engine/scriptRules.ts` | `split()`, `bridge()`, `sameSound()`, `romanise()`, `fold()`, `heard()`, `slips()` — zero AI, 100% pure TypeScript |
| `src/engine/lessons.ts` | `orderLessons()` (starts with tea, auto, bus; then fewest new symbols), `unseenUnlockCount()`, choice generator |
| `src/engine/storage.ts` | `localStorage` persistence (`streetscript-v5`: `done`, `weak`, `reads`, `checks`, `quiet`) |
| `src/data/words.ts` | 12 built-in Telugu signs with English meaning, Hindi twin, 3 similar-sounding distractors, and SVG metadata |
| `src/data/unseen.ts` | 6 untaught challenge signs (`సేల్`, `గ్యాస్`, `బ్యాగ్`, `టోల్`, `గేమ్`, `బోట్`) |
| `src/components/ShopArt.tsx` | Bespoke flat SVG illustrations for all 12 shops/vehicles + reactive shopkeeper |
| `src/components/StreetView.tsx` | Scrollable Hyderabad street with shuttered/opened shops and `? ? ?` challenge shop |
| `src/components/LessonView.tsx` | New-symbol cards (with `"closest"` badges), reading prompt, mic recorder, hint/skip, and shutter-open animation |
| `src/components/ChallengeView.tsx` | Before/after 6-sign test and shareable result card |
| `src/components/CameraModal.tsx` | "Bring Your Own Street" photo upload/capture + "Say Your Name" flow |
| `server/index.ts` | Lightweight Cloud Run proxy for Gemini 4 & Sarvam AI calls with per-IP rate limits |

---

## 5. Design System ("Sunlit Hyderabad Painted Signage")

To avoid generic AI-generated UI ("AI slop"), every screen adheres to these rules:
- **Palette:** Warm lime-washed sandstone (`#F7F3EB`), painted-board white (`#FFFFFF`), charcoal ink (`#1A1918`), terracotta/vermilion primary (`#C84B31`), Hyderabadi signboard teal (`#1B6B63`). No dark mode, no purple/blue gradients, no glassmorphism.
- **Typography:** `Noto Sans Telugu` + `Noto Sans Devanagari` + `Plus Jakarta Sans` (Google Fonts). Poster-scale Telugu signs.
- **Restraint:** One focal element and one primary filled button per screen. No emojis in UI chrome, no coins/streaks, no botsplaining, no bounce/spring hover effects. CSS-only animations respecting `prefers-reduced-motion`.

---

## 6. The 5-Phase Sprint Build Plan

We build and verify one phase at a time in Google AI Studio:

### Phase 1 — Core Rules Engine + Fresh Street UI (Offline-First)
- Build `scriptRules.ts`, `lessons.ts`, `words.ts` (12 Telugu signs), and `unseen.ts` (6 untaught signs).
- Build Language Picker (Hindi / English → Telugu), The Street (12 shuttered shops + bespoke SVGs + shopkeeper), and Lesson View (new symbols with `"closest"` badges, 4-choice reading, Hint, Skip, CSS shutter-open, Web Audio chime with mute toggle).
- Sync browser Back button and save state to `localStorage`.

### Phase 2 — Unseen Challenge (`? ? ?`) + Slip Tracking + Shareable Result
- Add optional "Try 6 unseen signs first" onboarding step (records `before` score).
- Add `? ? ?` Challenge Shop on the street, unlocking automatically after 7 signs (once all required symbols are met).
- Track missed symbols (`weak`) and offer non-blocking practice on a *different* sign after a new sign.
- Build the Before/After Result screen with a **Share my result** button.

### Phase 3 — Read Aloud (Mic + Sarvam Saaras v4 + Bulbul TTS)
- Add browser audio recorder with local silence detection (auto-stops after pause, max 6s, 16 kHz mono WAV).
- Connect backend `/api/check` to **Sarvam Saaras v4** (verbatim mode, expected word never sent) → pass transcript to deterministic `slips()` to circle the exact missed letter (fixing the v4.4 `"gaym"` display bug).
- Connect `/api/sound` to **Sarvam Bulbul v4 Flash** (with in-memory clip caching and graceful fallback to Web Speech API / silence).

### Phase 4 — Bring Your Own Street (Gemini 4 Multimodal)
- Add **"Scan a Sign"** camera/upload button → `/api/photo` uses **Gemini 4 (Hydrogen/Helium)** to extract Telugu text, suggest meaning & distractors, and explain why a photo failed if unreadable. Feed extracted words directly into the Phase 1 lesson engine.
- Add **"Say Your Name"** → transcribes and transliterates via **Gemini 4** into Telugu, then teaches the user to read their own name.

### Phase 5 — Polish, Resilience & Cloud Run Deploy
- Audit mobile responsiveness (320px to desktop), rate limits, and graceful fallbacks (every AI error falls back cleanly without breaking a lesson).
- Configure environment secrets (`GEMINI_API_KEY`, `SARVAM_API_KEY`) and deploy via AI Studio 1-click **Cloud Run** to `<your-handle>.ai.studio`.

---

## 7. Security, Privacy & Fallbacks

- **API Keys:** Stored strictly as Cloud Run environment variables, never exposed to the browser.
- **No Tracking / No Accounts:** Progress stays in `localStorage`. Audio/photos are processed in memory and never written to disk.
- **Safety Nets:**
  - Saaras v4 fails → seamless switch to 4-option multiple choice.
  - Bulbul TTS fails → Web Speech API or silent visual mode.
  - Gemini 4 Vision fails → friendly tip to retake the photo in better light.
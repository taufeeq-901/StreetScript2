# Streetscript

Read real Hyderabad street signs in Telugu using letters you already know (Hindi or English).

## Problem
Millions of newcomers and visitors in Hyderabad speak Hindi or English fluently yet cannot read Telugu shopboards, bus stops, or street signs. Flashcard apps start with arbitrary alphabet charts instead of the signs people actually walk past every day.

## Philosophy: "Rules teach, models help"
Every core learning rule runs deterministically in TypeScript (`src/engine/`):
- **Known → Unknown Bridge (`scriptRules.ts`):** Splits Telugu words into teachable symbols in reading order and maps them to Devanagari via the parallel Unicode offset (`U+0C00 ↔ U+0900`), with explicit `"closest"` notes for script-specific sounds (`ఎ`, `ఒ`, `ె`, `ొ`, `ళ`) and the dropped final `"a"` rule for `్`.
- **Smart Lesson Order (`lessons.ts`):** Opens with `టీ` (Tea), `ఆటో` (Auto), and `బస్` (Bus), then sorts remaining signs by fewest unseen symbols (breaking ties by overlap with the 6 untaught challenge signs).
- **Untaught `? ? ?` Challenge:** Unlocks right after sign 8 (`బ్యాంక్`), when 100% of symbols across `సేల్`, `గ్యాస్`, `బ్యాగ్`, `టోల్`, `గేమ్`, and `బోట్` have been introduced.
- **Deterministic Speech Grading:** Compares expected signs and spoken transcripts phonetically (`romanise`, `fold`, `heard`, `slips`). Circled letter feedback only appears on clear 1–2 symbol slips, never on ambiguous audio.

All 12 built-in signs and the `? ? ?` challenge work **100% offline** in `localStorage` (`streetscript-v5`) with no account or database required.

## AI Integrations (Server-Side Only)
Models assist only where perception is needed, strictly behind server proxy routes with rate limits, payload caps, and timeouts:
- **Gemini 4 (`gemini-4-hydrogen` via `@google/genai` Interactions API, `store: false`):**
  - `POST /api/photo`: Extracts up to 3 standalone Telugu words from a street sign photo (or classifies failure into 7 reasons with a practical retry tip). Every word passes through the deterministic `split()` + `bridge()` rule gate before reaching the learner.
  - `POST /api/say`: Turns a spoken or typed name/word into clean Telugu script for the exact same letter-by-letter lesson.
- **Sarvam AI:**
  - `POST /api/check`: Verbatim Telugu transcription (`saaras:v4`). Only the audio clip is sent upstream; the expected word never leaves the server.
  - `GET /api/sound`: Telugu pronunciation audio (`bulbul:v4-flash`), cached in memory with Web Speech API (`te-IN`) fallback.

## Running Locally
```bash
npm install
cp .env.example .env
# Optional: add GEMINI_API_KEY and SARVAM_API_KEY in .env
npm run dev
```
Open `http://localhost:3000`. Without API keys, the 12 built-in signs, `? ? ?` challenge, slip tracking, and shareable result card remain fully playable.

## Production & Cloud Run Deployment
- Build frontend: `npm run build`
- Start server: `npm start` (`node server.ts`, listens on `PORT` defaulting to `8080` on `0.0.0.0`)
- Health check: `GET /api/health` returns `{ ok: true, services: { gemini: boolean, sarvam: boolean } }` (booleans only, never key values)
- Environment variables:
  - `GEMINI_API_KEY`: Enables street sign scanning and spoken/typed name lessons
  - `SARVAM_API_KEY`: Enables read-aloud checking and Telugu voice playback
  - `NODE_ENV=production`: Enables gzipped static serving from `dist/` with cache headers and `index.html` fallback for non-API routes
- Proxy safety: `app.set('trust proxy', 1)` ensures per-IP daily rate limits read the visitor's real IP behind Cloud Run's load balancer.

## Key Commands
- `npm run lint`: TypeScript typecheck (`tsc --noEmit`)
- `npm run build`: Production Vite bundle into `dist/`

# Streetscript: Research & Problem Validation

What we set out to solve, what we found, and how each finding shaped the **Streetscript v5.0** rebuild for the **Gemini 4 Sprints (Hyderabad Edition)**.

| | |
|---|---|
| **Project** | Streetscript (v5.0 Rebuild) |
| **Event** | Gemini 4 Sprints — Hyderabad Edition (Google DeepMind & Google Cloud) |
| **Date** | December 28–29, 2026 |
| **Platform** | Google AI Studio (`ai.studio/build`) → Google Cloud Run |
| **Companion file** | `Plan.md` — System architecture & 5-phase sprint plan |

---

## 1. Summary

- **Problem:** A person who moves to or visits Hyderabad can already read Hindi or English, yet Telugu street signs look like unreadable shapes.
- **Insight:** Many street signs spell words they already know—such as టీ (*tea*), ఆటో (*auto*), బస్ (*bus*), and హోటల్ (*hotel*). Only the letters are new.
- **Solution:** Teach the unknown script through a script the learner already reads (**known → unknown**).
- **Strongest evidence:** In a controlled test, verbatim speech recognition (Saaras v4) distinguished right readings from similar-sounding wrong ones **30/30 times in Telugu** and **30/30 times in Kannada**.
- **Biggest gap:** We have usability feedback from 15 testers, but no measured before-and-after learning scores yet. Collecting real learning data on the 6 untaught signs remains our top validation goal.

---

## 2. Problem Statement

> Someone who moves to or visits Hyderabad may read Hindi or English well and still see Telugu signs as shapes. Many of those signs spell words they already know, but nothing shows them the link.

### Target Audience (MVP Focus)

| Person | Situation | What they need |
|---|---|---|
| **New in Hyderabad (Primary)** | Reads Hindi, starting a job or course in the city | Recognise shops, buses, and stops in their first week |
| **Visitor** | Reads English, in Hyderabad for a few days | Read a handful of useful street signs in one sitting |

### Why Usual Options Fall Short

| Option | What it does well | Where it stops |
|---|---|---|
| Camera / translation apps | Gives the meaning immediately | You still can't read the next sign yourself |
| Alphabet charts | Covers every letter | Long, abstract, and disconnected from real words |
| Language courses | Teaches speaking and grammar | Reading the street is treated as a side topic |

---

## 3. The Solution

**You don't speak the language. You can still read the street.**

Streetscript v5.0 is a mobile-first web app for our Hyderabad MVP: **learn to read Telugu signs** starting from **Hindi** or **English**.

1. **Choose what you already read** (Hindi or English), then start on the Hyderabad street.
2. **Preview 6 untaught signs** (*sale, gas, bag, toll, game, boat*) for an optional "before" score.
3. **Learn only the new letters** the next sign needs, shown directly beside their twin from your known script (e.g., for a Hindi reader, `ట` is `ट`, so `టీ` is `टी`).
4. **Read the sign aloud** (or tap the meaning if you don't have a mic). If one letter slips, the app circles that exact letter and schedules practice on a *different* sign.
5. **The shop opens** and reveals an illustrated shopfront or vehicle.
6. **Return to the `? ? ?` challenge shop** after 7 signs to test yourself on the 6 untaught signs and get a shareable **before-and-after result**.
7. **Bring your own street:** Snap a photo of a real Telugu sign or say your own name—both flow into the exact same lesson engine.

### Non-Negotiable Principles

- **Known → Unknown:** A letter is never taught without a twin or sound the learner already knows.
- **Honest Approximations:** Sounds that are only close are labelled `"closest"`, never `"same"`.
- **Rules Teach, Models Help:** Deterministic TypeScript rules decide spellings, script bridges, right answers, and letter slips. AI models only listen, speak, read photos, and suggest meanings.
- **Untaught Proof:** The 6 challenge signs are never taught or used as examples before the final test.
- **Zero-AI Survival:** If every external API fails, all built-in lessons still work end-to-end.

---

## 4. Core Research Findings

### Finding 1: Verbatim Speech Recognition Catches Slips
The app depends on catching mistakes rather than auto-correcting them (e.g., if a learner reads కాఫీ *coffee* as "copy", the app must not praise it).
- **Test:** 15 right readings, 15 similar-sounding wrong readings, and 2 silent clips in Telugu and Kannada using Saaras v4 in verbatim mode (expected word **never** sent).
- **Result:** 15/15 right accepted and 15/15 wrong caught in both Telugu and Kannada (~0.33s average latency).
- **Critical Edge Case:** Silent clips returned the letter "ఆ". Therefore, the browser **must** detect silence locally before sending audio.
- **Known Bug to Fix in v5.0:** English phonetic feedback for heard words previously printed awkward spellings (e.g., `"gaym"` when గేట్ was read as "game"). v5.0 fixes this by mapping slips cleanly to the mismatched symbol rather than raw phonetic strings.

### Finding 2: Unicode Bridges Indian Scripts Deterministically
Unicode Chapter 12 gives Indian scripts a parallel block layout (`Telugu U+0C00` ↔ `Devanagari U+0900`), allowing deterministic one-to-one mapping with explicit exception rules:
- Telugu short vowels (`ఎ, ఒ, ె, ొ`) have no exact Hindi equivalent → labelled **`"closest"`**.
- Hindi drops the final inherent "a" (`बस` = *bas*) → rules map Telugu's silencing mark (`్`) to this rule.
- **Why not use an LLM for script mapping?** A model can hallucinate a spelling, and a beginner cannot spot it. A wrong letter is worse than a missing one.

### Finding 3: Measuring Real Learning (6 Untaught Signs)
To prove a learner can *read* rather than memorize shop pictures, 6 signs are reserved exclusively for testing: **సేల్ (sale), గ్యాస్ (gas), బ్యాగ్ (bag), టోల్ (toll), గేమ్ (game), బోట్ (boat)**.
- All symbols needed for these 6 signs are introduced across the first 7 street lessons.
- Guessing 4-choice questions scores ~1.5/6; our target is a **median gain of +3 signs** and a **final score of ≥ 5/6** in under 20 minutes.

### Finding 4: Usability Testing (15 Testers, Dec 27)
- **Fixed Practice Trap:** Leaving a practice session previously trapped the main CTA on "1 sign remaining." Rule: *Practice never blocks the next new sign.*
- **Clearer Challenge Discovery:** Renamed and surfaced the unseen test as a dedicated **`? ? ?` shop** on the street with a **Share my result** card.
- **Visual Rewards over Gamification:** Testers wanted to see the actual bus/auto/shop open and a friendly shopkeeper reacting—no coins, streaks, or dark mode.

---

## 5. AI Stack Evaluation (Gemini 4 + Sarvam AI Hybrid)

For the Gemini 4 Sprints rebuild, we pair **Gemini 4** (multimodal vision & reasoning) with **Sarvam AI** (specialized Indian speech), keeping every model behind a deterministic safety net:

| Capability | Chosen Model | Why | Fallback if Unavailable |
|---|---|---|---|
| **Photo Sign Scanner** | **Gemini 4 (Hydrogen / Helium)** | Native multimodal vision extracts Telugu text from messy street photos, suggests meanings/twins, and explains *why* a photo failed (blurry, glare, wrong script) in one fast call | Clear tip to retake the photo |
| **Say Your Name** | **Gemini 4 (Hydrogen)** | Cleanly transliterates spoken names/words into Telugu script for the rules engine to split and teach | Retry or pick a built-in sign |
| **Read Aloud (ASR)** | **Sarvam Saaras v4** | Proven 30/30 verbatim Indian-script accuracy without nudging toward the expected word | 4-option multiple choice always works |
| **Letter & Word Audio (TTS)** | **Sarvam Bulbul v4 Flash** | Crisp Indian-language pronunciation (Gemini 4 has no standard TTS; Gemini 4 Live is for full-duplex conversation) | Web Speech API / silent visual mode |
| **Teaching, Mapping & Slip Detection** | **Deterministic TypeScript Rules** | 100% predictable, testable, zero hallucination | Always runs locally in browser |

---

## 6. Design & Technology Decisions (v5.0 Rebuild)

| Decision | Choice for v5.0 | Reason |
|---|---|---|
| **Platform & Stack** | React + TypeScript + Tailwind in Google AI Studio | Fast iteration, strict typing for the rules engine, 1-click Cloud Run deploy |
| **Visual Identity** | "Sunlit Hyderabad Painted Signage" (Anti-AI-Slop) | Warm lime-washed sandstone (`#F7F3EB`), painted tin-board whites, terracotta (`#C84B31`), signboard teal (`#1B6B63`); crisp bespoke SVGs instead of generic stock/AI gradients |
| **State & Privacy** | Browser `localStorage` (`streetscript-v5`) | Zero sign-up friction, instant load, full privacy |
| **MVP Scope** | Telugu from Hindi & English (12 signs + 6 unseen) | Rock-solid end-to-end quality for the sprint, structured for Kannada & Hindi expansion post-sprint |
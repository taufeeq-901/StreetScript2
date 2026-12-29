import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { createServer as createViteServer } from 'vite';
import {
  bridge,
  heard,
  isTeluguCodePoint,
  slips,
  split,
  validateTeluguForRules,
} from './src/engine/scriptRules.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || (IS_PROD ? 8080 : 3000);
const MAX_AUDIO_BYTES = 400 * 1024; // 400 KB limit for 16 kHz mono WAV clip
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB limit for street sign photo
const MAX_TTS_SYMBOLS = 12;
const MAX_TTS_CACHE_SIZE = 250;

const ASR_TIMEOUT_MS = 15000;
const PHOTO_TIMEOUT_MS = 15000;
const SAY_TIMEOUT_MS = 15000;
const TTS_TIMEOUT_MS = 10000;

const DAILY_ASR_LIMIT = 80;
const DAILY_TTS_LIMIT = 80;
const DAILY_PHOTO_LIMIT = 10;
const DAILY_SAY_LIMIT = 15;

const SARVAM_STT_URL = 'https://api.sarvam.ai/speech-to-text';
const SARVAM_TTS_URL = 'https://api.sarvam.ai/text-to-speech';
const GEMINI_MODEL = 'gemini-4-hydrogen';

interface RateBucket {
  day: string;
  count: number;
}

const asrLimits = new Map<string, RateBucket>();
const ttsLimits = new Map<string, RateBucket>();
const photoLimits = new Map<string, RateBucket>();
const sayLimits = new Map<string, RateBucket>();
const ttsCache = new Map<string, Buffer>();

type PhotoFailureReason =
  | 'too_blurry'
  | 'too_dark'
  | 'no_telugu'
  | 'too_far'
  | 'glare'
  | 'angled'
  | 'cropped';

const PHOTO_FAILURE_TIPS: Record<PhotoFailureReason, string> = {
  too_blurry: 'Hold the phone steady and tap to focus on the lettering.',
  too_dark: 'Move into brighter light or wait for daylight on the board.',
  no_telugu: 'No Telugu lettering spotted here. Aim directly at a Telugu sign.',
  too_far: 'Step closer so one or two Telugu words fill the frame.',
  glare: 'Shift slightly to the side to cut reflection off the sign.',
  angled: 'Stand closer to straight-on with the signboard.',
  cropped: 'Back up slightly so the whole word fits inside the photo.',
};

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return geminiClient;
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getVisitorKey(req: Request): string {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return ip.slice(0, 80);
}

function consumeLimit(map: Map<string, RateBucket>, key: string, maxPerDay: number): boolean {
  const day = todayKey();
  const current = map.get(key);
  if (!current || current.day !== day) {
    map.set(key, { day, count: 1 });
    return true;
  }
  if (current.count >= maxPerDay) {
    return false;
  }
  current.count += 1;
  return true;
}

function cacheTtsClip(text: string, audio: Buffer): void {
  if (ttsCache.size >= MAX_TTS_CACHE_SIZE) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey !== undefined) {
      ttsCache.delete(oldestKey);
    }
  }
  ttsCache.set(text, audio);
}

function isCleanTeluguText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  for (const ch of Array.from(trimmed)) {
    if (ch === ' ') continue;
    const cp = ch.codePointAt(0);
    if (cp === undefined || !isTeluguCodePoint(cp)) {
      return false;
    }
  }
  return true;
}

function deriveHindiTwin(telugu: string): string {
  return split(telugu)
    .map((sym) => bridge(sym, 'hi').twin)
    .join('');
}

function makeCustomId(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(4).toString('hex')}`;
}

function sanitizeDistractors(raw: unknown, meaning: string): [string, string, string] | null {
  if (!Array.isArray(raw)) return null;
  const cleaned: string[] = [];
  const lowerMeaning = meaning.trim().toLowerCase();
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, 32);
    if (!trimmed) continue;
    if (trimmed.toLowerCase() === lowerMeaning) continue;
    if (cleaned.some((c) => c.toLowerCase() === trimmed.toLowerCase())) continue;
    cleaned.push(trimmed);
    if (cleaned.length === 3) break;
  }
  if (cleaned.length < 3) return null;
  return [cleaned[0], cleaned[1], cleaned[2]];
}

function parseJsonObject<T>(text: string | undefined): T | null {
  if (!text) return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    const match = trimmed.match(/```json\s*([\s\S]*?)\s*```/) || trimmed.match(/(\{[\s\S]*\})/);
    if (!match) return null;
    try {
      return JSON.parse(match[1]) as T;
    } catch {
      return null;
    }
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Upstream timeout')), ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg', '.txt']);

function sendStaticFile(req: Request, res: Response, filePath: string, cacheControl: string): void {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const canGzip = COMPRESSIBLE_EXTS.has(ext) && /\bgzip\b/.test(acceptEncoding);

  try {
    const raw = fs.readFileSync(filePath);
    if (canGzip && raw.length >= 1024) {
      const gz = zlib.gzipSync(raw);
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.status(200).send(gz);
      return;
    }
    res.status(200).send(raw);
  } catch {
    res.status(404).send('Not found');
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  /**
   * GET /api/health
   * Lightweight Cloud Run health check reporting service availability booleans only.
   */
  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({
      ok: true,
      services: {
        gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
        sarvam: Boolean(process.env.SARVAM_API_KEY?.trim()),
      },
    });
  });

  /**
   * POST /api/check
   * Accepts { audioBase64, sign }.
   * Sends ONLY the audio to Sarvam Saaras v4 verbatim mode (NEVER sends the expected word).
   */
  app.post('/api/check', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    const apiKey = process.env.SARVAM_API_KEY?.trim();
    if (!apiKey) {
      res.status(200).json({ status: 'unavailable', transcript: '', slips: [] });
      return;
    }

    const body = req.body as { audioBase64?: unknown; sign?: unknown };
    if (typeof body?.audioBase64 !== 'string' || typeof body?.sign !== 'string') {
      res.status(400).json({ status: 'unavailable', transcript: '', slips: [] });
      return;
    }

    const sign = body.sign.normalize('NFC').trim();
    if (!sign || sign.length > 64 || !isCleanTeluguText(sign)) {
      res.status(400).json({ status: 'unavailable', transcript: '', slips: [] });
      return;
    }

    let audioBuffer: Buffer;
    try {
      audioBuffer = Buffer.from(body.audioBase64, 'base64');
    } catch {
      res.status(400).json({ status: 'unavailable', transcript: '', slips: [] });
      return;
    }

    if (audioBuffer.length < 44 || audioBuffer.length > MAX_AUDIO_BYTES) {
      res.status(200).json({ status: 'quiet', transcript: '', slips: [] });
      return;
    }

    const visitor = getVisitorKey(req);
    if (!consumeLimit(asrLimits, visitor, DAILY_ASR_LIMIT)) {
      res.status(429).json({ status: 'limit', transcript: '', slips: [] });
      return;
    }

    try {
      const formData = new FormData();
      const wavBlob = new Blob([new Uint8Array(audioBuffer)], { type: 'audio/wav' });
      formData.append('file', wavBlob, 'speech.wav');
      formData.append('model', 'saaras:v4');
      formData.append('mode', 'verbatim');
      formData.append('language_code', 'te-IN');

      const upstream = await fetch(SARVAM_STT_URL, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
        },
        body: formData,
        signal: AbortSignal.timeout(ASR_TIMEOUT_MS),
      });

      if (!upstream.ok) {
        res.status(200).json({ status: 'unavailable', transcript: '', slips: [] });
        return;
      }

      const data = (await upstream.json()) as { transcript?: unknown };
      const rawTranscript = typeof data?.transcript === 'string' ? data.transcript.trim() : '';
      const cleanSymbols = split(rawTranscript);

      if (cleanSymbols.length === 0) {
        res.status(200).json({ status: 'quiet', transcript: '', slips: [] });
        return;
      }

      const transcript = cleanSymbols.join('');
      const isMatch = heard(sign, transcript);
      const slipIndices = isMatch ? [] : slips(sign, transcript);

      res.status(200).json({
        status: isMatch ? 'right' : 'wrong',
        transcript,
        slips: slipIndices,
      });
    } catch {
      res.status(200).json({ status: 'unavailable', transcript: '', slips: [] });
    }
  });

  /**
   * GET /api/sound?text=...
   * Synthesizes Telugu pronunciation via Sarvam Bulbul v4 Flash and caches WAV in memory.
   */
  app.get('/api/sound', async (req: Request, res: Response) => {
    const rawText = typeof req.query.text === 'string' ? req.query.text.normalize('NFC').trim() : '';
    if (!rawText || !isCleanTeluguText(rawText)) {
      res.status(400).json({ error: 'Invalid Telugu text' });
      return;
    }

    const symbols = split(rawText);
    if (symbols.length === 0 || symbols.length > MAX_TTS_SYMBOLS) {
      res.status(400).json({ error: 'Text exceeds symbol limit' });
      return;
    }

    const normalizedText = symbols.join('');
    const cached = ttsCache.get(normalizedText);
    if (cached) {
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(cached);
      return;
    }

    const apiKey = process.env.SARVAM_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({ error: 'Speech service unavailable' });
      return;
    }

    const visitor = getVisitorKey(req);
    if (!consumeLimit(ttsLimits, visitor, DAILY_TTS_LIMIT)) {
      res.status(429).json({ error: 'Daily audio limit reached' });
      return;
    }

    try {
      const upstream = await fetch(SARVAM_TTS_URL, {
        method: 'POST',
        headers: {
          'api-subscription-key': apiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: normalizedText,
          target_language_code: 'te-IN',
          model: 'bulbul:v4-flash',
        }),
        signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
      });

      if (!upstream.ok) {
        res.status(502).json({ error: 'Speech service unavailable' });
        return;
      }

      const data = (await upstream.json()) as { audios?: unknown };
      const firstAudio =
        Array.isArray(data?.audios) && typeof data.audios[0] === 'string'
          ? data.audios[0]
          : null;

      if (!firstAudio) {
        res.status(502).json({ error: 'Empty audio response' });
        return;
      }

      const wavBuffer = Buffer.from(firstAudio, 'base64');
      cacheTtsClip(normalizedText, wavBuffer);

      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(wavBuffer);
    } catch {
      res.status(502).json({ error: 'Speech service unavailable' });
    }
  });

  /**
   * POST /api/photo
   * Accepts { imageBase64, mimeType, fromLang } (JPEG/PNG under 4 MB).
   * Calls Gemini 4 Hydrogen (store: false) to extract up to 3 standalone Telugu words
   * or classify failure reason. Validates every extracted word through split() + bridge().
   */
  app.post('/api/photo', express.json({ limit: '6mb' }), async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        status: 'unavailable',
        lessons: [],
        tip: 'Sign scanning is unavailable right now. Please try again later.',
      });
      return;
    }

    const body = req.body as { imageBase64?: unknown; mimeType?: unknown; fromLang?: unknown };
    if (typeof body?.imageBase64 !== 'string' || typeof body?.mimeType !== 'string') {
      res.status(400).json({ status: 'no_words', lessons: [], tip: PHOTO_FAILURE_TIPS.no_telugu });
      return;
    }

    const mimeType = body.mimeType.toLowerCase();
    if (mimeType !== 'image/jpeg' && mimeType !== 'image/png') {
      res.status(400).json({ status: 'no_words', lessons: [], tip: 'Please use a JPEG or PNG photo.' });
      return;
    }

    let imgBuffer: Buffer;
    try {
      imgBuffer = Buffer.from(body.imageBase64, 'base64');
    } catch {
      res.status(400).json({ status: 'no_words', lessons: [], tip: PHOTO_FAILURE_TIPS.no_telugu });
      return;
    }

    if (imgBuffer.length < 100 || imgBuffer.length > MAX_IMAGE_BYTES) {
      res.status(400).json({
        status: 'no_words',
        lessons: [],
        tip: 'Photo must be under 4 MB. Try cropping closer to the sign.',
      });
      return;
    }

    const visitor = getVisitorKey(req);
    if (!consumeLimit(photoLimits, visitor, DAILY_PHOTO_LIMIT)) {
      res.status(429).json({
        status: 'limit',
        lessons: [],
        tip: 'Daily photo scan limit reached (10 per day). Come back tomorrow.',
      });
      return;
    }

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: GEMINI_MODEL,
          store: false,
          system_instruction:
            'You read real Hyderabad street signs in Telugu script. Extract only clearly legible, standalone Telugu words (1 to 3 words max, no punctuation, no guessed characters). Never include English words in the telugu field. If no Telugu word is clearly readable, return an empty words array and classify the exact reason.',
          input: [
            {
              type: 'image',
              mime_type: mimeType,
              data: body.imageBase64,
            },
            {
              type: 'text',
              text:
                'Read up to 3 clear standalone Telugu words on this sign. For each word give: telugu (exact Telugu script), english (concise 1-2 word meaning or transliterated name), distractors (3 different plausible similar-sounding English words). If none are clearly readable, set failureReason to one of: too_blurry, too_dark, no_telugu, too_far, glare, angled, cropped.',
            },
          ],
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                words: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      telugu: { type: 'string' },
                      english: { type: 'string' },
                      distractors: {
                        type: 'array',
                        items: { type: 'string' },
                      },
                    },
                    required: ['telugu', 'english', 'distractors'],
                  },
                },
                failureReason: {
                  type: 'string',
                  enum: [
                    'too_blurry',
                    'too_dark',
                    'no_telugu',
                    'too_far',
                    'glare',
                    'angled',
                    'cropped',
                  ],
                },
              },
              required: ['words'],
            },
          },
        }),
        PHOTO_TIMEOUT_MS
      );

      const parsed = parseJsonObject<{
        words?: Array<{ telugu?: unknown; english?: unknown; distractors?: unknown }>;
        failureReason?: unknown;
      }>(interaction.output_text);

      if (!parsed || !Array.isArray(parsed.words) || parsed.words.length === 0) {
        const reason =
          typeof parsed?.failureReason === 'string' && parsed.failureReason in PHOTO_FAILURE_TIPS
            ? (parsed.failureReason as PhotoFailureReason)
            : 'no_telugu';
        res.status(200).json({
          status: 'no_words',
          lessons: [],
          reason,
          tip: PHOTO_FAILURE_TIPS[reason],
        });
        return;
      }

      // Deterministic Rule Gate: drop any word containing unmappable symbols
      const validLessons: Array<{
        id: string;
        telugu: string;
        english: string;
        hindi: string;
        distractors: [string, string, string];
        source: 'photo';
        createdAt: number;
      }> = [];
      const seenTelugu = new Set<string>();

      for (const item of parsed.words.slice(0, 5)) {
        if (typeof item?.telugu !== 'string' || typeof item?.english !== 'string') continue;
        const cleanTelugu = validateTeluguForRules(item.telugu, 16);
        if (!cleanTelugu || seenTelugu.has(cleanTelugu)) continue;
        const english = item.english.trim().slice(0, 32);
        const distractors = sanitizeDistractors(item.distractors, english);
        if (!english || !distractors) continue;

        seenTelugu.add(cleanTelugu);
        validLessons.push({
          id: makeCustomId('photo'),
          telugu: cleanTelugu,
          english,
          hindi: deriveHindiTwin(cleanTelugu),
          distractors,
          source: 'photo',
          createdAt: Date.now(),
        });
        if (validLessons.length === 3) break;
      }

      if (validLessons.length === 0) {
        const reason: PhotoFailureReason =
          typeof parsed.failureReason === 'string' && parsed.failureReason in PHOTO_FAILURE_TIPS
            ? (parsed.failureReason as PhotoFailureReason)
            : 'too_blurry';
        res.status(200).json({
          status: 'no_words',
          lessons: [],
          reason,
          tip: PHOTO_FAILURE_TIPS[reason],
        });
        return;
      }

      res.status(200).json({
        status: 'ok',
        lessons: validLessons,
      });
    } catch {
      res.status(200).json({
        status: 'unavailable',
        lessons: [],
        tip: 'Could not read that photo right now. Please try again in a moment.',
      });
    }
  });

  /**
   * POST /api/say
   * Accepts either { audioBase64 } (16 kHz mono WAV under 400 KB) OR { typedText }.
   * Transliterates the spoken or typed name/word into natural Telugu script via Gemini 4 Hydrogen,
   * validates through split() + bridge(), and returns a custom lesson object.
   */
  app.post('/api/say', express.json({ limit: '1mb' }), async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(200).json({
        status: 'unavailable',
        tip: 'Name reading is unavailable right now. Please try again later.',
      });
      return;
    }

    const body = req.body as { audioBase64?: unknown; typedText?: unknown };
    const hasAudio = typeof body?.audioBase64 === 'string' && body.audioBase64.length > 0;
    const hasText = typeof body?.typedText === 'string' && body.typedText.trim().length > 0;

    if (!hasAudio && !hasText) {
      res.status(400).json({
        status: 'no_words',
        tip: 'Say or type a short name or word first.',
      });
      return;
    }

    const visitor = getVisitorKey(req);
    if (!consumeLimit(sayLimits, visitor, DAILY_SAY_LIMIT)) {
      res.status(429).json({
        status: 'limit',
        tip: 'Daily name limit reached (15 per day). Come back tomorrow.',
      });
      return;
    }

    let inputBlocks: Array<
      | { type: 'text'; text: string }
      | { type: 'audio'; mime_type: string; data: string }
    >;

    if (hasAudio) {
      let audioBuffer: Buffer;
      try {
        audioBuffer = Buffer.from(body.audioBase64 as string, 'base64');
      } catch {
        res.status(400).json({ status: 'no_words', tip: 'Could not read that recording. Try again.' });
        return;
      }
      if (audioBuffer.length < 44 || audioBuffer.length > MAX_AUDIO_BYTES) {
        res.status(400).json({ status: 'no_words', tip: 'Recording was empty or too long. Keep it under 6 seconds.' });
        return;
      }
      inputBlocks = [
        { type: 'audio', mime_type: 'audio/wav', data: body.audioBase64 as string },
        {
          type: 'text',
          text:
            'Transcribe the spoken single name or common word and transliterate it accurately into natural Telugu script (e.g. "Ananya" -> "అనన్య", "Hyderabad" -> "హైదరాబాద్"). Return english (clean capitalized Latin spelling), telugu (exact Telugu script, one word, no punctuation), and distractors (3 different similar-sounding English names/words). If no speech is audible, return an empty telugu string.',
        },
      ];
    } else {
      const typed = (body.typedText as string).trim().slice(0, 40);
      inputBlocks = [
        {
          type: 'text',
          text:
            `Transliterate this single name or word into natural Telugu script: "${typed}". Return english (clean capitalized Latin spelling), telugu (exact Telugu script, one word, no punctuation), and distractors (3 different similar-sounding English names/words).`,
        },
      ];
    }

    try {
      const interaction = await withTimeout(
        ai.interactions.create({
          model: GEMINI_MODEL,
          store: false,
          system_instruction:
            'You accurately transliterate a single person name, city, or everyday word into clean Telugu script for beginner reading practice. Return only one standalone Telugu word using standard Telugu letters and vowel marks.',
          input: inputBlocks,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                telugu: { type: 'string' },
                english: { type: 'string' },
                distractors: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['telugu', 'english', 'distractors'],
            },
          },
        }),
        SAY_TIMEOUT_MS
      );

      const parsed = parseJsonObject<{
        telugu?: unknown;
        english?: unknown;
        distractors?: unknown;
      }>(interaction.output_text);

      if (!parsed || typeof parsed.telugu !== 'string' || typeof parsed.english !== 'string') {
        res.status(200).json({
          status: 'no_words',
          tip: 'Could not catch that clearly. Try saying or typing one short word.',
        });
        return;
      }

      // Deterministic Rule Gate: ensure every Telugu symbol maps cleanly
      const cleanTelugu = validateTeluguForRules(parsed.telugu, 16);
      const english = parsed.english.trim().slice(0, 32);
      const distractors = sanitizeDistractors(parsed.distractors, english);

      if (!cleanTelugu || !english || !distractors) {
        res.status(200).json({
          status: 'no_words',
          tip: 'That word did not match clean Telugu letters. Try another short name or word.',
        });
        return;
      }

      res.status(200).json({
        status: 'ok',
        lesson: {
          id: makeCustomId('say'),
          telugu: cleanTelugu,
          english,
          hindi: deriveHindiTwin(cleanTelugu),
          distractors,
          source: 'say',
          createdAt: Date.now(),
        },
      });
    } catch {
      res.status(200).json({
        status: 'unavailable',
        tip: 'Name reading is unavailable right now. Please try again in a moment.',
      });
    }
  });

  // Unmatched API routes return clean JSON 404 (never fall back to index.html)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found' });
  });

  // Dev: mount Vite middlewares; Production: serve built static assets with gzip + cache headers
  if (IS_PROD) {
    const distPath = path.resolve(__dirname, 'dist');
    app.get('*', (req: Request, res: Response) => {
      let cleanReqPath = '/';
      try {
        cleanReqPath = decodeURIComponent(req.path || '/');
      } catch {
        res.status(400).send('Bad request');
        return;
      }
      if (cleanReqPath !== '/') {
        const candidate = path.resolve(distPath, '.' + cleanReqPath);
        if (
          candidate.startsWith(distPath + path.sep) &&
          fs.existsSync(candidate) &&
          fs.statSync(candidate).isFile()
        ) {
          const isHashedAsset = cleanReqPath.startsWith('/assets/');
          const cacheHeader = isHashedAsset
            ? 'public, max-age=31536000, immutable'
            : 'public, max-age=3600';
          sendStaticFile(req, res, candidate, cacheHeader);
          return;
        }
      }

      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        sendStaticFile(req, res, indexFile, 'no-cache');
      } else {
        res.status(404).send('Build not found');
      }
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Streetscript listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});

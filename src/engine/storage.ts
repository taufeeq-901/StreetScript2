/**
 * Local offline persistence for Streetscript.
 * Saved under localStorage key "streetscript-v5".
 */

import type { KnownLang } from './scriptRules';

export const STORAGE_KEY = 'streetscript-v5';

export interface DoneEntry {
  aloud?: boolean;
  at: number;
}

export type DoneMap = Record<string, DoneEntry>;

export interface CheckRecord {
  right: string[];
  at: number;
}

export interface ChecksState {
  before?: CheckRecord;
  after?: CheckRecord;
}

export interface WeakSymbolEntry {
  /** Number of correct readings still needed on a DIFFERENT sign to clear. */
  n: number;
  /** Sign id where this symbol slipped (practice must use a different sign). */
  on: string;
  /** Total completed reads count when the slip occurred. */
  at: number;
}

export type WeakMap = Record<string, WeakSymbolEntry>;

export interface CustomSign {
  id: string;
  telugu: string;
  english: string;
  hindi: string;
  distractors: [string, string, string];
  source: 'photo' | 'say';
  createdAt: number;
}

export type CustomMap = Record<string, CustomSign>;

export interface StreetProgress {
  lang: KnownLang | null;
  /** Map of completed sign ids -> { aloud?, at } */
  done: DoneMap;
  weak: WeakMap;
  reads: number;
  checks: ChecksState;
  custom: CustomMap;
  quiet: boolean;
  /** Read count at which optional practice was last offered/dismissed. */
  lastPracticeAt?: number;
}

export const DEFAULT_PROGRESS: StreetProgress = {
  lang: null,
  done: {},
  weak: {},
  reads: 0,
  checks: {},
  custom: {},
  quiet: false,
};

export function getDoneIds(done: DoneMap): string[] {
  return Object.keys(done);
}

export function isSignDone(done: DoneMap, signId: string): boolean {
  return Object.prototype.hasOwnProperty.call(done, signId);
}

function sanitizeDone(raw: unknown): DoneMap {
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const out: DoneMap = {};
    for (const id of raw) {
      if (typeof id === 'string') {
        out[id] = { aloud: false, at: 0 };
      }
    }
    return out;
  }
  if (typeof raw === 'object') {
    const out: DoneMap = {};
    for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
      if (entry && typeof entry === 'object') {
        const e = entry as Partial<DoneEntry>;
        out[id] = {
          aloud: Boolean(e.aloud),
          at: typeof e.at === 'number' && Number.isFinite(e.at) ? e.at : 0,
        };
      }
    }
    return out;
  }
  return {};
}

function sanitizeWeak(raw: unknown): WeakMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const result: WeakMap = {};
  for (const [sym, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (entry && typeof entry === 'object') {
      const e = entry as Partial<WeakSymbolEntry>;
      if (
        typeof e.n === 'number' &&
        Number.isFinite(e.n) &&
        e.n > 0 &&
        typeof e.on === 'string' &&
        typeof e.at === 'number'
      ) {
        result[sym] = { n: e.n, on: e.on, at: e.at };
      }
    }
  }
  return result;
}

function sanitizeCheckRecord(raw: unknown): CheckRecord | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Partial<CheckRecord>;
  if (!Array.isArray(r.right) || typeof r.at !== 'number') return undefined;
  return {
    right: r.right.filter((id): id is string => typeof id === 'string'),
    at: r.at,
  };
}

function sanitizeChecks(raw: unknown): ChecksState {
  if (!raw || typeof raw !== 'object') return {};
  const c = raw as { before?: unknown; after?: unknown };
  const checks: ChecksState = {};
  const before = sanitizeCheckRecord(c.before);
  const after = sanitizeCheckRecord(c.after);
  if (before) checks.before = before;
  if (after) checks.after = after;
  return checks;
}

function sanitizeCustom(raw: unknown): CustomMap {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: CustomMap = {};
  for (const [id, entry] of Object.entries(raw as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Partial<CustomSign>;
    if (
      typeof e.telugu === 'string' &&
      typeof e.english === 'string' &&
      Array.isArray(e.distractors) &&
      e.distractors.length === 3 &&
      e.distractors.every((d) => typeof d === 'string')
    ) {
      out[id] = {
        id,
        telugu: e.telugu,
        english: e.english,
        hindi: typeof e.hindi === 'string' ? e.hindi : '',
        distractors: e.distractors as [string, string, string],
        source: e.source === 'say' ? 'say' : 'photo',
        createdAt: typeof e.createdAt === 'number' ? e.createdAt : Date.now(),
      };
    }
  }
  return out;
}

export function loadProgress(): StreetProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS, done: {}, weak: {}, checks: {}, custom: {} };
    const parsed = JSON.parse(raw) as Partial<StreetProgress> & {
      done?: unknown;
      weak?: unknown;
      checks?: unknown;
      custom?: unknown;
    };
    const lang = parsed.lang === 'hi' || parsed.lang === 'en' ? parsed.lang : null;
    const done = sanitizeDone(parsed.done);
    const weak = sanitizeWeak(parsed.weak);
    const checks = sanitizeChecks(parsed.checks);
    const custom = sanitizeCustom(parsed.custom);
    const reads =
      typeof parsed.reads === 'number' && Number.isFinite(parsed.reads) ? parsed.reads : 0;
    const quiet = Boolean(parsed.quiet);
    const lastPracticeAt =
      typeof parsed.lastPracticeAt === 'number' && Number.isFinite(parsed.lastPracticeAt)
        ? parsed.lastPracticeAt
        : undefined;

    return { lang, done, weak, reads, checks, custom, quiet, lastPracticeAt };
  } catch {
    return { ...DEFAULT_PROGRESS, done: {}, weak: {}, checks: {}, custom: {} };
  }
}

export function saveProgress(progress: StreetProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or private-mode errors silently
  }
}

export function clearProgress(): StreetProgress {
  const next: StreetProgress = {
    lang: null,
    done: {},
    weak: {},
    reads: 0,
    checks: {},
    custom: {},
    quiet: false,
  };
  saveProgress(next);
  return next;
}

/**
 * Deterministic lesson ordering, unseen-symbol coverage, slip tracking,
 * non-blocking practice scheduling, and choice generation.
 * Decoupled completely from React components.
 */

import { UNSEEN_SIGNS, type UnseenSign } from '../data/unseen';
import { STREET_WORDS, type StreetWord } from '../data/words';
import { split, uniqueSymbols } from './scriptRules';
import type { StreetProgress, WeakMap } from './storage';

const ANCHOR_IDS = ['tea', 'auto', 'bus'] as const;

export interface OrderedLesson {
  word: StreetWord;
  index: number;
  /** Symbols introduced for the first time in the canonical curriculum order. */
  introducesSymbols: string[];
  /** All symbols in this word. */
  allSymbols: string[];
}

/**
 * Returns the set of unique Telugu symbols needed across all unseen signs.
 */
export function getUnseenRequiredSymbols(unseenWords: UnseenSign[] = UNSEEN_SIGNS): Set<string> {
  const required = new Set<string>();
  for (const item of unseenWords) {
    for (const sym of split(item.telugu)) {
      required.add(sym);
    }
  }
  return required;
}

/**
 * Always starts with టీ (Tea), ఆటో (Auto), బస్ (Bus), then greedily picks
 * whichever remaining sign introduces the fewest unseen Telugu symbols.
 * Ties among equal new-symbol counts favor signs that unlock the 6 untaught
 * challenge signs earliest, then shorter word length, then definition order.
 */
export function orderLessons(
  words: StreetWord[] = STREET_WORDS,
  unseenWords: UnseenSign[] = UNSEEN_SIGNS
): OrderedLesson[] {
  const ordered: OrderedLesson[] = [];
  const seen = new Set<string>();
  const unseenRequired = getUnseenRequiredSymbols(unseenWords);
  const remaining = new Map<string, { word: StreetWord; pos: number }>();

  words.forEach((word, pos) => {
    remaining.set(word.id, { word, pos });
  });

  const pushWord = (word: StreetWord) => {
    const allSymbols = split(word.telugu);
    const unique = uniqueSymbols(word.telugu);
    const introducesSymbols = unique.filter((sym) => !seen.has(sym));
    unique.forEach((sym) => seen.add(sym));

    ordered.push({
      word,
      index: ordered.length,
      introducesSymbols,
      allSymbols,
    });
    remaining.delete(word.id);
  };

  for (const id of ANCHOR_IDS) {
    const entry = remaining.get(id);
    if (entry) {
      pushWord(entry.word);
    }
  }

  while (remaining.size > 0) {
    let best: {
      word: StreetWord;
      pos: number;
      newCount: number;
      unseenGain: number;
      len: number;
    } | null = null;

    for (const entry of remaining.values()) {
      const unique = uniqueSymbols(entry.word.telugu);
      const newSyms = unique.filter((sym) => !seen.has(sym));
      const newCount = newSyms.length;
      const unseenGain = newSyms.filter((sym) => unseenRequired.has(sym)).length;
      const len = split(entry.word.telugu).length;

      if (
        !best ||
        newCount < best.newCount ||
        (newCount === best.newCount && unseenGain > best.unseenGain) ||
        (newCount === best.newCount && unseenGain === best.unseenGain && len < best.len) ||
        (newCount === best.newCount &&
          unseenGain === best.unseenGain &&
          len === best.len &&
          entry.pos < best.pos)
      ) {
        best = { word: entry.word, pos: entry.pos, newCount, unseenGain, len };
      }
    }

    if (!best) break;
    pushWord(best.word);
  }

  return ordered;
}

/**
 * Computes the exact number of taught signs needed (in canonical order)
 * before every Telugu symbol in `unseenWords` has been introduced.
 * Returns `null` if the built-in words do not fully cover all unseen symbols.
 */
export function unseenAfter(
  orderedWords: OrderedLesson[],
  unseenWords: UnseenSign[] = UNSEEN_SIGNS
): number | null {
  const required = getUnseenRequiredSymbols(unseenWords);
  if (required.size === 0) return 0;

  const seen = new Set<string>();
  for (let i = 0; i < orderedWords.length; i += 1) {
    for (const sym of orderedWords[i].allSymbols) {
      seen.add(sym);
    }
    let allCovered = true;
    for (const req of required) {
      if (!seen.has(req)) {
        allCovered = false;
        break;
      }
    }
    if (allCovered) {
      return i + 1;
    }
  }

  return null;
}

/**
 * Returns the list of unseen-challenge Telugu symbols that the learner
 * has not yet met from completed street signs.
 */
export function getMissingUnseenSymbols(
  doneIds: string[],
  unseenWords: UnseenSign[] = UNSEEN_SIGNS,
  words: StreetWord[] = STREET_WORDS
): string[] {
  const known = getKnownSymbols(doneIds, words);
  const required = getUnseenRequiredSymbols(unseenWords);
  return Array.from(required).filter((sym) => !known.has(sym));
}

/**
 * Returns how many more street signs (in lesson order) still contain at least
 * one unseen-challenge symbol not yet covered by `doneIds`.
 */
export function getSignsRemainingForUnseen(
  doneIds: string[],
  orderedWords: OrderedLesson[],
  unseenWords: UnseenSign[] = UNSEEN_SIGNS
): number {
  const missing = new Set(getMissingUnseenSymbols(doneIds, unseenWords));
  if (missing.size === 0) return 0;

  const doneSet = new Set(doneIds);
  let count = 0;
  for (const lesson of orderedWords) {
    if (doneSet.has(lesson.word.id)) continue;
    const contributes = lesson.allSymbols.some((sym) => missing.has(sym));
    if (contributes) {
      count += 1;
      for (const sym of lesson.allSymbols) {
        missing.delete(sym);
      }
      if (missing.size === 0) break;
    }
  }
  return count;
}

/**
 * Returns the set of Telugu symbols the learner has already met
 * from completed signs.
 */
export function getKnownSymbols(doneIds: string[], words: StreetWord[] = STREET_WORDS): Set<string> {
  const doneSet = new Set(doneIds);
  const known = new Set<string>();
  for (const word of words) {
    if (doneSet.has(word.id)) {
      for (const sym of split(word.telugu)) {
        known.add(sym);
      }
    }
  }
  return known;
}

/**
 * Returns ONLY the unique symbols in `word` that the learner has NOT yet met
 * from completed signs (respecting reading order).
 */
export function getNewSymbolsForLesson(
  word: { telugu: string },
  doneIds: string[],
  words: StreetWord[] = STREET_WORDS
): string[] {
  const known = getKnownSymbols(doneIds, words);
  return uniqueSymbols(word.telugu).filter((sym) => !known.has(sym));
}

/**
 * Records all unique symbols of a missed sign into `weak` with `requiredReads`
 * (default 1 for tap misses; 2 for spoken slip-circled letters) so each symbol
 * must be read correctly on a DIFFERENT sign to clear.
 */
export function recordWeakForSign(
  weak: WeakMap,
  signId: string,
  telugu: string,
  reads: number,
  requiredReads = 1
): WeakMap {
  const next: WeakMap = { ...weak };
  for (const sym of uniqueSymbols(telugu)) {
    const existing = next[sym]?.n ?? 0;
    next[sym] = {
      n: Math.max(existing, requiredReads),
      on: signId,
      at: reads,
    };
  }
  return next;
}

/**
 * Records specific slipped symbols (e.g., from deterministic slips() on voice reads)
 * with requiredReads = 2 so the learner reads each slipped letter correctly twice
 * on other street signs.
 */
export function recordWeakSymbols(
  weak: WeakMap,
  signId: string,
  symbols: string[],
  reads: number,
  requiredReads = 2
): WeakMap {
  const next: WeakMap = { ...weak };
  for (const sym of symbols) {
    if (!sym) continue;
    const existing = next[sym]?.n ?? 0;
    next[sym] = {
      n: Math.max(existing, requiredReads),
      on: signId,
      at: reads,
    };
  }
  return next;
}

/**
 * Clears any weak symbol present in `word` provided it originally slipped
 * on a DIFFERENT sign (prevents re-drilling the same sign to clear a slip).
 */
export function clearWeakOnSignRead(weak: WeakMap, signId: string, telugu: string): WeakMap {
  const next: WeakMap = { ...weak };
  let changed = false;

  for (const sym of uniqueSymbols(telugu)) {
    const entry = next[sym];
    if (entry && entry.on !== signId) {
      const remaining = entry.n - 1;
      if (remaining <= 0) {
        delete next[sym];
      } else {
        next[sym] = { ...entry, n: remaining };
      }
      changed = true;
    }
  }

  return changed ? next : weak;
}

export interface PracticeRecommendation {
  word: StreetWord;
  symbols: string[];
}

/**
 * Picks a different street sign containing at least one weak symbol.
 * Offered at most once after each new sign so practice never traps or blocks.
 */
export function getDuePractice(
  state: StreetProgress,
  orderedWords: OrderedLesson[]
): PracticeRecommendation | null {
  const weakSymbols = Object.entries(state.weak).filter(([, entry]) => entry.n > 0);
  if (weakSymbols.length === 0) return null;

  // At most once after each new sign read
  if (state.lastPracticeAt !== undefined && state.lastPracticeAt >= state.reads) {
    return null;
  }

  const doneSet = new Set(Object.keys(state.done));
  let best: { word: StreetWord; symbols: string[]; isDone: boolean; score: number } | null = null;

  for (const lesson of orderedWords) {
    const unique = uniqueSymbols(lesson.word.telugu);
    const matched = unique.filter((sym) => {
      const entry = state.weak[sym];
      return entry && entry.n > 0 && entry.on !== lesson.word.id;
    });
    if (matched.length === 0) continue;

    const isDone = doneSet.has(lesson.word.id);
    const score = matched.length * 10 + (isDone ? 2 : 0);

    if (!best || score > best.score) {
      best = { word: lesson.word, symbols: matched, isDone, score };
    }
  }

  if (!best) return null;
  return { word: best.word, symbols: best.symbols };
}

/**
 * Deterministically shuffles 4 reading options (1 right + 3 distractors)
 * keyed by sign id so options stay stable across re-renders.
 */
export interface ChoiceOption {
  value: string;
  isCorrect: boolean;
}

export function getChoicesForSign(sign: {
  id: string;
  english: string;
  distractors: [string, string, string];
}): ChoiceOption[] {
  const options: ChoiceOption[] = [
    { value: sign.english, isCorrect: true },
    ...sign.distractors.map((value) => ({ value, isCorrect: false })),
  ];

  let seed = 0;
  for (let i = 0; i < sign.id.length; i += 1) {
    seed = (seed * 31 + sign.id.charCodeAt(i)) >>> 0;
  }

  for (let i = options.length - 1; i > 0; i -= 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = options[i];
    options[i] = options[j];
    options[j] = tmp;
  }

  return options;
}

export function getChoicesForWord(word: {
  id: string;
  english: string;
  distractors: [string, string, string];
}): ChoiceOption[] {
  return getChoicesForSign(word);
}

/**
 * Returns a calm, plain-language shopkeeper reaction line.
 */
export function getShopkeeperLine(
  doneCount: number,
  totalCount: number,
  nextWord: StreetWord | null,
  challengeUnlocked: boolean,
  hasAfterCheck: boolean
): string {
  if (challengeUnlocked && !hasAfterCheck) {
    return 'The ? ? ? shop is open. Try the six untaught signs whenever you are ready.';
  }
  if (doneCount === 0 && nextWord) {
    return `Start with ${nextWord.english.toLowerCase()}. Only two letters to open the shutter.`;
  }
  if (doneCount === totalCount) {
    return 'All twelve shutters are open. Every board on this street is readable now.';
  }
  if (doneCount === 1) {
    return 'First shutter up. The next board reuses letters you already met.';
  }
  if (doneCount >= 2 && doneCount < 6) {
    return `${doneCount} down. Notice how the same Telugu shapes repeat across shops.`;
  }
  if (doneCount >= 6 && doneCount < totalCount - 1) {
    return `More than halfway down the lane. ${totalCount - doneCount} shutters left.`;
  }
  return 'Last shutter on the street.';
}

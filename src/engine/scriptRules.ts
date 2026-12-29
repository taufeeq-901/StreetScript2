/**
 * Deterministic Telugu <-> Devanagari / English script rules engine.
 * Zero AI calls, zero side effects, pure TypeScript.
 *
 * Telugu block:     U+0C00 – U+0C7F
 * Devanagari block: U+0900 – U+097F
 * Parallel offset:  0x0300 (768)
 */

export type KnownLang = 'hi' | 'en';

export type SymbolKind =
  | 'vowel'
  | 'consonant'
  | 'matra'
  | 'halant'
  | 'anusvara'
  | 'visarga'
  | 'other';

export interface BridgeResult {
  symbol: string;
  twin: string;
  exact: boolean;
  kind: SymbolKind;
  note?: string;
}

const TELUGU_BASE = 0x0c00;
const DEVANAGARI_BASE = 0x0900;
const OFFSET = TELUGU_BASE - DEVANAGARI_BASE; // 0x0300

const INDEPENDENT_VOWEL_START = 0x0c05;
const INDEPENDENT_VOWEL_END = 0x0c14;
const CONSONANT_START = 0x0c15;
const CONSONANT_END = 0x0c39;
const MATRA_START = 0x0c3e;
const MATRA_END = 0x0c4c;
const HALANT = 0x0c4d;
const ANUSVARA = 0x0c02;
const VISARGA = 0x0c03;

/**
 * Explicit Devanagari exceptions where the parallel Unicode offset either
 * has no exact Hindi equivalent (Telugu short e/o vowels and matras) or
 * where learners benefit from a clear rule explanation.
 */
const HI_EXCEPTIONS: Record<string, { twin: string; exact: boolean; note: string }> = {
  '\u0c0e': {
    twin: '\u090f', // ए
    exact: false,
    note: 'Short "e", Hindi uses the longer ए sound.',
  },
  '\u0c12': {
    twin: '\u0913', // ओ
    exact: false,
    note: 'Short "o", Hindi uses the longer ओ sound.',
  },
  '\u0c46': {
    twin: '\u0947', // े
    exact: false,
    note: 'Short "e" mark, Hindi only has the long े mark.',
  },
  '\u0c4a': {
    twin: '\u094b', // ो
    exact: false,
    note: 'Short "o" mark, Hindi only has the long ो mark.',
  },
  '\u0c4d': {
    twin: '\u094d', // ्
    exact: true,
    note: 'Drops the inherent "a" sound, like the end of बस (bas).',
  },
  '\u0c02': {
    twin: '\u0902', // ं
    exact: true,
    note: 'Nasal "n" or "m" sound before the next letter.',
  },
  '\u0c33': {
    twin: '\u0933', // ळ
    exact: false,
    note: 'Retroflex "l". Curl the tongue back slightly.',
  },
};

/**
 * Deterministic English phonetic twins for Telugu symbols.
 */
const EN_MAP: Record<string, { twin: string; exact: boolean; note?: string }> = {
  // Independent vowels
  'అ': { twin: 'a', exact: true, note: 'Like "a" in "about"' },
  'ఆ': { twin: 'aa', exact: true, note: 'Like "a" in "car"' },
  'ఇ': { twin: 'i', exact: true, note: 'Like "i" in "sit"' },
  'ఈ': { twin: 'ee', exact: true, note: 'Like "ee" in "see"' },
  'ఉ': { twin: 'u', exact: true, note: 'Like "u" in "put"' },
  'ఊ': { twin: 'oo', exact: true, note: 'Like "oo" in "food"' },
  'ఎ': { twin: 'e', exact: true, note: 'Short "e", like in "bet"' },
  'ఏ': { twin: 'ae', exact: false, note: 'Long "e", like "ay" in "gate"' },
  'ఐ': { twin: 'ai', exact: true, note: 'Like "ai" in "aisle"' },
  'ఒ': { twin: 'o', exact: true, note: 'Short "o", like in "got"' },
  'ఓ': { twin: 'oh', exact: true, note: 'Long "o", like in "go"' },
  'ఔ': { twin: 'au', exact: true, note: 'Like "ow" in "cow"' },

  // Consonants (base letters carry inherent "a" unless silenced or given a matra)
  'క': { twin: 'k', exact: true },
  'ఖ': { twin: 'kh', exact: false, note: 'Hard "k" with a puff of breath' },
  'గ': { twin: 'g', exact: true, note: 'Hard "g", like in "gate"' },
  'ఘ': { twin: 'gh', exact: false, note: 'Hard "g" with a puff of breath' },
  'చ': { twin: 'ch', exact: true },
  'ఛ': { twin: 'chh', exact: false },
  'జ': { twin: 'j', exact: true },
  'ఝ': { twin: 'jh', exact: false },
  'ట': { twin: 't', exact: true, note: 'Crisp "t" with tongue rolled slightly up' },
  'ఠ': { twin: 'th', exact: false, note: 'Hard "t" with a puff of breath' },
  'డ': { twin: 'd', exact: true, note: 'Crisp "d" with tongue rolled slightly up' },
  'ఢ': { twin: 'dh', exact: false, note: 'Hard "d" with a puff of breath' },
  'ణ': { twin: 'n', exact: false, note: 'Retroflex "n"' },
  'త': { twin: 't', exact: false, note: 'Soft "t", tongue against the teeth' },
  'థ': { twin: 'th', exact: false, note: 'Soft "t" with a puff of breath' },
  'ద': { twin: 'd', exact: false, note: 'Soft "d", like "th" in "this"' },
  'ధ': { twin: 'dh', exact: false, note: 'Soft "d" with a puff of breath' },
  'న': { twin: 'n', exact: true },
  'ప': { twin: 'p', exact: true },
  'ఫ': { twin: 'f / ph', exact: false, note: 'Used for "f" in coffee and "ph" sounds' },
  'బ': { twin: 'b', exact: true },
  'భ': { twin: 'bh', exact: false, note: '"b" with a puff of breath' },
  'మ': { twin: 'm', exact: true },
  'య': { twin: 'y', exact: true },
  'ర': { twin: 'r', exact: true },
  'ల': { twin: 'l', exact: true },
  'వ': { twin: 'v / w', exact: false, note: 'Between English "v" and "w"' },
  'శ': { twin: 'sh', exact: true },
  'ష': { twin: 'sh', exact: true, note: 'Like "sh" in "shop"' },
  'స': { twin: 's', exact: true },
  'హ': { twin: 'h', exact: true },
  'ళ': { twin: 'l', exact: false, note: 'Deep "l", tongue curled back' },

  // Vowel marks (matras)
  'ా': { twin: 'aa', exact: true, note: 'Stretches the vowel to "aa", like in "mall"' },
  'ి': { twin: 'i', exact: true, note: 'Short "i", like in "ticket"' },
  'ీ': { twin: 'ee', exact: true, note: 'Long "ee", like in "tea"' },
  'ు': { twin: 'u', exact: true, note: 'Short "u", like in "put"' },
  'ూ': { twin: 'oo', exact: true, note: 'Long "oo", like in "food"' },
  'ె': { twin: 'e', exact: true, note: 'Short "e", like in "bet"' },
  'ే': { twin: 'ay', exact: false, note: 'Long "e", like "a" in "gate"' },
  'ై': { twin: 'ai', exact: true, note: 'Like "y" in "my"' },
  'ొ': { twin: 'o', exact: true, note: 'Short "o", like in "got"' },
  'ో': { twin: 'o', exact: true, note: 'Long "o", like in "auto"' },
  'ౌ': { twin: 'au', exact: true, note: 'Like "ow" in "cow"' },

  // Modifiers
  '్': { twin: 'stops "a"', exact: true, note: 'Silences the vowel after a letter, or joins two consonants' },
  'ం': { twin: 'n', exact: true, note: 'Adds a nasal "n" or "m" sound' },
  'ః': { twin: 'h', exact: false, note: 'Soft breathy "h" sound' },
};

/**
 * Pure phonetic conversion map for romanise() (never displayed raw to learners).
 */
const ROMAN_MAP: Record<string, string> = {
  'అ': 'a',
  'ఆ': 'aa',
  'ఇ': 'i',
  'ఈ': 'ee',
  'ఉ': 'u',
  'ఊ': 'oo',
  'ఋ': 'ri',
  'ఎ': 'e',
  'ఏ': 'ae',
  'ఐ': 'ai',
  'ఒ': 'o',
  'ఓ': 'oh',
  'ఔ': 'au',
  'క': 'k',
  'ఖ': 'kh',
  'గ': 'g',
  'ఘ': 'gh',
  'ఙ': 'n',
  'చ': 'ch',
  'ఛ': 'chh',
  'జ': 'j',
  'ఝ': 'jh',
  'ఞ': 'n',
  'ట': 't',
  'ఠ': 'th',
  'డ': 'd',
  'ఢ': 'dh',
  'ణ': 'n',
  'త': 't',
  'థ': 'th',
  'ద': 'd',
  'ధ': 'dh',
  'న': 'n',
  'ప': 'p',
  'ఫ': 'f',
  'బ': 'b',
  'భ': 'bh',
  'మ': 'm',
  'య': 'y',
  'ర': 'r',
  'ల': 'l',
  'వ': 'v',
  'శ': 'sh',
  'ష': 'sh',
  'స': 's',
  'హ': 'h',
  'ళ': 'l',
  'ా': 'aa',
  'ి': 'i',
  'ీ': 'ee',
  'ు': 'u',
  'ూ': 'oo',
  'ృ': 'ri',
  'ె': 'e',
  'ే': 'ae',
  'ై': 'ai',
  'ొ': 'o',
  'ో': 'oh',
  'ౌ': 'au',
  'ం': 'n',
  'ః': 'h',
  '్': '',
};

const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);

export function getSymbolKind(symbol: string): SymbolKind {
  if (!symbol) return 'other';
  const cp = symbol.codePointAt(0);
  if (cp === undefined) return 'other';
  if (cp === HALANT) return 'halant';
  if (cp === ANUSVARA) return 'anusvara';
  if (cp === VISARGA) return 'visarga';
  if (cp >= INDEPENDENT_VOWEL_START && cp <= INDEPENDENT_VOWEL_END) return 'vowel';
  if (cp >= CONSONANT_START && cp <= CONSONANT_END) return 'consonant';
  if (cp >= MATRA_START && cp <= MATRA_END) return 'matra';
  return 'other';
}

export function isTeluguCodePoint(cp: number): boolean {
  return cp >= TELUGU_BASE && cp <= 0x0c7f;
}

/**
 * Splits a Telugu word into teachable symbols in reading order.
 * Example: 'గేట్' -> ['గ', 'ే', 'ట', '్']
 */
export function split(word: string): string[] {
  const normalized = word.normalize('NFC').trim();
  const symbols: string[] = [];

  for (const ch of Array.from(normalized)) {
    const cp = ch.codePointAt(0);
    if (cp === undefined) continue;
    if (isTeluguCodePoint(cp)) {
      symbols.push(ch);
    }
  }

  return symbols;
}

export function uniqueSymbols(word: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const sym of split(word)) {
    if (!seen.has(sym)) {
      seen.add(sym);
      out.push(sym);
    }
  }
  return out;
}

/**
 * Bridges a single Telugu symbol to the learner's known script ('hi' or 'en').
 */
export function bridge(symbol: string, fromLang: KnownLang): BridgeResult {
  const kind = getSymbolKind(symbol);

  if (fromLang === 'hi') {
    const exception = HI_EXCEPTIONS[symbol];
    if (exception) {
      return {
        symbol,
        twin: exception.twin,
        exact: exception.exact,
        kind,
        note: exception.note,
      };
    }

    const cp = symbol.codePointAt(0);
    if (cp !== undefined && isTeluguCodePoint(cp)) {
      const mappedCp = cp - OFFSET;
      const twin = String.fromCodePoint(mappedCp);
      const note =
        kind === 'matra'
          ? 'Vowel mark attached to the letter before it.'
          : undefined;
      return {
        symbol,
        twin,
        exact: true,
        kind,
        note,
      };
    }

    return { symbol, twin: symbol, exact: true, kind: 'other' };
  }

  const mapped = EN_MAP[symbol];
  if (mapped) {
    return {
      symbol,
      twin: mapped.twin,
      exact: mapped.exact,
      kind,
      note: mapped.note,
    };
  }

  return { symbol, twin: symbol, exact: false, kind };
}

/**
 * Builds an illustrative cluster showing how a matra or halant attaches
 * to its preceding consonant inside the current word (e.g., గ + ే = గే).
 */
export function getContextualExample(
  word: string,
  symbol: string,
  fromLang: KnownLang
): { joined: string; equation: string; isConjunct?: boolean } | null {
  const tokens = split(word);
  const idx = tokens.indexOf(symbol);
  if (idx === -1) return null;

  const kind = getSymbolKind(symbol);

  if (kind === 'matra' && idx > 0) {
    const prev = tokens[idx - 1];
    if (getSymbolKind(prev) === 'consonant') {
      const joined = prev + symbol;
      const twinPrev = bridge(prev, fromLang).twin;
      const twinMark = bridge(symbol, fromLang).twin;
      return {
        joined,
        equation:
          fromLang === 'hi'
            ? `${prev} + ${symbol} = ${joined} (${twinPrev}${twinMark})`
            : `${prev} + ${symbol} = ${joined} (${twinPrev}-${twinMark})`,
      };
    }
  }

  if (kind === 'halant' && idx > 0) {
    const prev = tokens[idx - 1];
    const next = tokens[idx + 1];
    if (getSymbolKind(prev) === 'consonant') {
      const joined = prev + symbol;
      if (next && getSymbolKind(next) === 'consonant') {
        const twinPrev = bridge(prev, fromLang).twin;
        const twinNext = bridge(next, fromLang).twin;
        return {
          joined: prev + symbol + next,
          equation:
            fromLang === 'hi'
              ? `${prev} + ${symbol} + ${next} = ${prev}${symbol}${next} (${twinPrev}्${twinNext})`
              : `${prev} + ${symbol} + ${next} = ${prev}${symbol}${next} (${twinPrev}${twinNext})`,
          isConjunct: true,
        };
      }
      const twinPrev = bridge(prev, fromLang).twin;
      return {
        joined,
        equation:
          fromLang === 'hi'
            ? `${prev} + ${symbol} = ${joined} (${twinPrev}्)`
            : `${prev} + ${symbol} = ${joined} (${twinPrev})`,
      };
    }
  }

  if (kind === 'consonant' && idx >= 2 && getSymbolKind(tokens[idx - 1]) === 'halant') {
    const base = tokens[idx - 2];
    const matra = tokens[idx + 1];
    const hasMatra = matra && getSymbolKind(matra) === 'matra';
    const joined = hasMatra ? `${base}్${symbol}${matra}` : `${base}్${symbol}`;
    return {
      joined,
      equation:
        fromLang === 'hi'
          ? `Joins after ${base}् to make ${joined}`
          : `Joins right after ${base} to make ${joined}`,
      isConjunct: true,
    };
  }

  if (kind === 'anusvara' && idx > 0) {
    const prev = tokens[idx - 1];
    const joined = prev + symbol;
    return {
      joined,
      equation:
        fromLang === 'hi'
          ? `${prev} + ${symbol} = ${joined} (${bridge(prev, 'hi').twin}ं)`
          : `${prev} + ${symbol} = ${joined} (adds an "n" sound)`,
    };
  }

  return null;
}

export interface TokenPair {
  symbol: string;
  twin: string;
  exact: boolean;
  kind: SymbolKind;
  note?: string;
}

export function bridgeWord(word: string, fromLang: KnownLang): TokenPair[] {
  return split(word).map((symbol) => {
    const b = bridge(symbol, fromLang);
    return {
      symbol: b.symbol,
      twin: b.twin,
      exact: b.exact,
      kind: b.kind,
      note: b.note,
    };
  });
}

/**
 * Converts Telugu script into plain phonetic Latin sounds for deterministic comparison.
 * Internal use only. Never display raw output directly to learners.
 */
export function romanise(teluguText: string): string {
  const tokens = split(teluguText);
  if (tokens.length === 0) {
    return teluguText.trim().toLowerCase();
  }

  let out = '';
  for (let i = 0; i < tokens.length; i += 1) {
    const sym = tokens[i];
    const kind = getSymbolKind(sym);
    const sound = ROMAN_MAP[sym] ?? '';

    if (kind === 'consonant') {
      out += sound;
      const next = tokens[i + 1];
      const nextKind = next ? getSymbolKind(next) : 'other';
      if (nextKind === 'halant') {
        i += 1; // Silences inherent 'a'
      } else if (nextKind === 'matra') {
        out += ROMAN_MAP[next] ?? '';
        i += 1;
      } else if (next !== undefined) {
        out += 'a';
      }
      // Note: trailing bare consonant keeps inherent 'a' dropped lightly for loanwords
    } else if (kind !== 'halant') {
      out += sound;
    }
  }

  return out;
}

/**
 * Normalizes spelling-only differences (vowel length, ph/f, w/v, repeated chars)
 * while keeping distinct consonants (e.g., t vs m, f vs p, sh vs s) separate.
 */
export function fold(phonetic: string): string {
  let s = phonetic.toLowerCase().replace(/[^a-z]/g, '');
  if (!s) return '';

  s = s
    .replace(/ph/g, 'f')
    .replace(/w/g, 'v')
    .replace(/ae/g, 'e')
    .replace(/ay/g, 'e')
    .replace(/oh/g, 'o')
    .replace(/aa/g, 'a')
    .replace(/ee/g, 'i')
    .replace(/ii/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/uu/g, 'u')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/([a-z])\1+/g, '$1');

  return s;
}

/**
 * Checks whether two folded phonetic strings of length >= 5 differ by at most 1 vowel.
 */
function differsByAtMostOneVowel(a: string, b: string): boolean {
  if (a.length === b.length) {
    let diffs = 0;
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) {
        if (!VOWELS.has(a[i]) || !VOWELS.has(b[i])) return false;
        diffs += 1;
        if (diffs > 1) return false;
      }
    }
    return diffs <= 1;
  }

  if (Math.abs(a.length - b.length) === 1) {
    const longer = a.length > b.length ? a : b;
    const shorter = a.length > b.length ? b : a;
    let i = 0;
    let j = 0;
    let skips = 0;
    while (i < longer.length && j < shorter.length) {
      if (longer[i] === shorter[j]) {
        i += 1;
        j += 1;
      } else if (VOWELS.has(longer[i]) && skips === 0) {
        skips = 1;
        i += 1;
      } else {
        return false;
      }
    }
    if (i < longer.length) {
      return skips === 0 && VOWELS.has(longer[i]);
    }
    return skips <= 1;
  }

  return false;
}

/**
 * Deterministic check of whether a spoken transcript matches the expected Telugu sign.
 * - Short words (< 5 folded phonetic chars): must match exactly after fold().
 * - Words of 5+ folded phonetic chars: may differ by at most 1 vowel.
 */
export function heard(expectedSign: string, transcript: string): boolean {
  const expected = fold(romanise(expectedSign));
  const actual = fold(romanise(transcript));
  if (!expected || !actual) return false;
  if (expected === actual) return true;
  if (expected.length < 5) return false;
  return differsByAtMostOneVowel(expected, actual);
}

/**
 * Compares expected sign and transcript symbol-by-symbol using LCS alignment.
 * Returns indices of slipped symbols in `expectedSign` ONLY when the reading is
 * clear: 1 or 2 differences with at least 1 other symbol read correctly.
 * Otherwise returns [].
 */
export function slips(expectedSign: string, transcript: string): number[] {
  if (heard(expectedSign, transcript)) return [];

  const exp = split(expectedSign);
  const act = split(transcript);
  if (exp.length === 0 || act.length === 0) return [];

  // Longest Common Subsequence DP table
  const m = exp.length;
  const n = act.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));

  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (exp[i] === act[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const matchedExp = new Set<number>();
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (exp[i] === act[j]) {
      matchedExp.add(i);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  const diffIndices: number[] = [];
  for (let k = 0; k < m; k += 1) {
    if (!matchedExp.has(k)) {
      diffIndices.push(k);
    }
  }

  const correctCount = matchedExp.size;
  if (diffIndices.length >= 1 && diffIndices.length <= 2 && correctCount >= 1) {
    return diffIndices;
  }

  return [];
}

/**
 * Formats a heard transcript cleanly for UI feedback without ever displaying
 * awkward raw romanization like "gaym". Returns matching English distractor
 * if it matches closely; otherwise returns the clean Telugu transcript.
 */
function foldEnglishHint(word: string): string {
  const s = fold(word);
  // Handle common English silent trailing 'e' (e.g., "Game" -> "gam" vs Telugu "gem")
  return s.replace(/([a-z])e$/, '$1').replace(/([aeiou])\1+/g, '$1');
}

function sameDistractorSound(foldedTelugu: string, englishWord: string): boolean {
  const eng = fold(englishWord);
  if (eng === foldedTelugu) return true;

  // Match English "a_e" / "o_e" / "i_e" / "e_e" silent-e words against Telugu long vowels
  const engLower = englishWord.toLowerCase().replace(/[^a-z]/g, '');
  const magicE = engLower
    .replace(/a([bcdfghjklmnpqrstvwxyz])e$/, 'e$1')
    .replace(/o([bcdfghjklmnpqrstvwxyz])e$/, 'o$1')
    .replace(/i([bcdfghjklmnpqrstvwxyz])e$/, 'ai$1');
  if (fold(magicE) === foldedTelugu) return true;

  return foldEnglishHint(englishWord) === foldedTelugu;
}

export function formatHeardDisplay(
  transcript: string,
  distractors: readonly string[] = []
): string {
  const cleanTelugu = split(transcript).join('');
  const foldedActual = fold(romanise(transcript));

  if (foldedActual) {
    for (const d of distractors) {
      if (sameDistractorSound(foldedActual, d)) {
        return cleanTelugu ? `${cleanTelugu} (${d})` : d;
      }
    }
  }

  return cleanTelugu || transcript.trim();
}

export function compactTwin(symbol: string, fromLang: KnownLang): string {
  if (symbol === '\u0c4d') {
    return fromLang === 'hi' ? '्' : '–';
  }
  return bridge(symbol, fromLang).twin;
}

/**
 * Checks whether a single Telugu code point is a clean teachable letter/mark
 * supported deterministically by bridge() in both Hindi and English.
 */
export function isMappableTeluguSymbol(symbol: string): boolean {
  const cp = symbol.codePointAt(0);
  if (cp === undefined) return false;
  if (cp === HALANT || cp === ANUSVARA || cp === VISARGA) return true;
  if (cp >= INDEPENDENT_VOWEL_START && cp <= INDEPENDENT_VOWEL_END) return true;
  if (cp >= CONSONANT_START && cp <= CONSONANT_END) return true;
  if (cp >= MATRA_START && cp <= MATRA_END) return true;
  return false;
}

/**
 * Deterministic rule gate for AI-extracted or transliterated Telugu words.
 * Drops any word containing non-Telugu or unmappable characters rather than guessing.
 */
export function validateTeluguForRules(raw: string, maxSymbols = 16): string | null {
  const normalized = raw.normalize('NFC').trim();
  if (!normalized) return null;

  // Reject words containing Latin/digits or unexpected punctuation inside the word
  const chars = Array.from(normalized).filter((ch) => ch !== ' ' && ch !== '\u200c' && ch !== '\u200d');
  if (chars.length === 0 || chars.length > maxSymbols) return null;

  // Reject leading matra/halant/anusvara (broken fragment)
  const firstKind = getSymbolKind(chars[0]);
  if (firstKind === 'matra' || firstKind === 'halant' || firstKind === 'anusvara' || firstKind === 'visarga') {
    return null;
  }

  for (const ch of chars) {
    if (!isMappableTeluguSymbol(ch)) {
      return null;
    }
    const hi = bridge(ch, 'hi');
    const en = bridge(ch, 'en');
    if (!hi.twin || !en.twin) {
      return null;
    }
  }

  return chars.join('');
}

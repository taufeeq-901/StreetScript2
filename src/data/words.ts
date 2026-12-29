/**
 * Built-in Telugu street signs for Streetscript Phase 1.
 * Every sign uses a word learners already know in English and Hindi,
 * paired with three similar-sounding distractors and bespoke shop metadata.
 */

export type SignArtId =
  | 'tea'
  | 'auto'
  | 'bus'
  | 'coffee'
  | 'mall'
  | 'gate'
  | 'hotel'
  | 'bank'
  | 'shop'
  | 'road'
  | 'park'
  | 'ticket';

export interface StreetWord {
  id: SignArtId;
  telugu: string;
  english: string;
  hindi: string;
  actionLabel: string;
  distractors: [string, string, string];
  boardTone: 'teal' | 'vermilion' | 'ochre' | 'slate';
  streetNote: string;
}

/** Unified word shape passed into LessonView for built-in, photo, and spoken-name lessons. */
export interface LessonWord {
  id: string;
  telugu: string;
  english: string;
  hindi: string;
  distractors: [string, string, string];
  boardTone: 'teal' | 'vermilion' | 'ochre' | 'slate';
  streetNote: string;
  artId?: SignArtId;
  customSource?: 'photo' | 'say';
}

export const STREET_WORDS: StreetWord[] = [
  {
    id: 'tea',
    telugu: 'టీ',
    english: 'Tea',
    hindi: 'टी',
    actionLabel: 'Open Tea Stall',
    distractors: ['Tree', 'Tin', 'Two'],
    boardTone: 'teal',
    streetNote: 'Irani chai counter',
  },
  {
    id: 'auto',
    telugu: 'ఆటో',
    english: 'Auto',
    hindi: 'ऑटो',
    actionLabel: 'Open Auto Stand',
    distractors: ['Audio', 'Out', 'Oats'],
    boardTone: 'ochre',
    streetNote: 'Yellow-and-green stand',
  },
  {
    id: 'bus',
    telugu: 'బస్',
    english: 'Bus',
    hindi: 'बस',
    actionLabel: 'Open Bus Stop',
    distractors: ['Boss', 'Box', 'Base'],
    boardTone: 'vermilion',
    streetNote: 'City bus bay',
  },
  {
    id: 'coffee',
    telugu: 'కాఫీ',
    english: 'Coffee',
    hindi: 'कॉफ़ी',
    actionLabel: 'Open Coffee Shop',
    distractors: ['Copy', 'Toffee', 'Couch'],
    boardTone: 'slate',
    streetNote: 'Filter coffee bar',
  },
  {
    id: 'mall',
    telugu: 'మాల్',
    english: 'Mall',
    hindi: 'मॉल',
    actionLabel: 'Open Mall Entry',
    distractors: ['Mail', 'Mill', 'Wall'],
    boardTone: 'teal',
    streetNote: 'Shopping arcade',
  },
  {
    id: 'gate',
    telugu: 'గేట్',
    english: 'Gate',
    hindi: 'गेट',
    actionLabel: 'Open Gate Sign',
    distractors: ['Game', 'Date', 'Get'],
    boardTone: 'ochre',
    streetNote: 'Old city archway',
  },
  {
    id: 'hotel',
    telugu: 'హోటల్',
    english: 'Hotel',
    hindi: 'होटल',
    actionLabel: 'Open Hotel Board',
    distractors: ['Hostel', 'Bottle', 'Total'],
    boardTone: 'vermilion',
    streetNote: 'Tiffin & meals house',
  },
  {
    id: 'bank',
    telugu: 'బ్యాంక్',
    english: 'Bank',
    hindi: 'बैंक',
    actionLabel: 'Open Bank Branch',
    distractors: ['Bag', 'Back', 'Tank'],
    boardTone: 'slate',
    streetNote: 'Corner branch',
  },
  {
    id: 'shop',
    telugu: 'షాప్',
    english: 'Shop',
    hindi: 'शॉप',
    actionLabel: 'Open Corner Shop',
    distractors: ['Soap', 'Stop', 'Ship'],
    boardTone: 'vermilion',
    streetNote: 'General store',
  },
  {
    id: 'road',
    telugu: 'రోడ్',
    english: 'Road',
    hindi: 'रोड',
    actionLabel: 'Open Road Sign',
    distractors: ['Red', 'Code', 'Load'],
    boardTone: 'teal',
    streetNote: 'Main junction marker',
  },
  {
    id: 'park',
    telugu: 'పార్క్',
    english: 'Park',
    hindi: 'पार्क',
    actionLabel: 'Open Park Gate',
    distractors: ['Part', 'Bark', 'Pack'],
    boardTone: 'teal',
    streetNote: 'Shaded garden gate',
  },
  {
    id: 'ticket',
    telugu: 'టికెట్',
    english: 'Ticket',
    hindi: 'टिकट',
    actionLabel: 'Open Ticket Window',
    distractors: ['Packet', 'Jacket', 'Cricket'],
    boardTone: 'ochre',
    streetNote: 'Counter window',
  },
];

export const WORDS_BY_ID: Record<string, StreetWord> = Object.fromEntries(
  STREET_WORDS.map((word) => [word.id, word])
);

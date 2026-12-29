/**
 * Six untaught challenge signs reserved exclusively for Phase 2 before/after proof.
 * These are intentionally NOT imported or exposed in Phase 1 lessons.
 */

export interface UnseenSign {
  id: string;
  telugu: string;
  english: string;
  hindi: string;
  distractors: [string, string, string];
}

export const UNSEEN_SIGNS: UnseenSign[] = [
  {
    id: 'sale',
    telugu: 'సేల్',
    english: 'Sale',
    hindi: 'सेल',
    distractors: ['Seal', 'Mail', 'Safe'],
  },
  {
    id: 'gas',
    telugu: 'గ్యాస్',
    english: 'Gas',
    hindi: 'गैस',
    distractors: ['Glass', 'Pass', 'Bag'],
  },
  {
    id: 'bag',
    telugu: 'బ్యాగ్',
    english: 'Bag',
    hindi: 'बैग',
    distractors: ['Bank', 'Back', 'Tag'],
  },
  {
    id: 'toll',
    telugu: 'టోల్',
    english: 'Toll',
    hindi: 'टोल',
    distractors: ['Tall', 'Goal', 'Bowl'],
  },
  {
    id: 'game',
    telugu: 'గేమ్',
    english: 'Game',
    hindi: 'गेम',
    distractors: ['Gate', 'Name', 'Came'],
  },
  {
    id: 'boat',
    telugu: 'బోట్',
    english: 'Boat',
    hindi: 'बोट',
    distractors: ['Coat', 'Boot', 'Road'],
  },
];

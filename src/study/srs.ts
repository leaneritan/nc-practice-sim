import { daysBetween } from './plan';
import type { VocabGroup, VocabWord } from './vocab';

/**
 * A small Leitner-style review schedule. Each card sits in a box; "Got it" moves it up one box and
 * waits longer before the next review (1, 3, 7, 14, then 30 days), "Again" sends it back to box 0
 * for another try today. Spaced review is one of the most useful study techniques (Dunlosky et al. 2013).
 */
export const intervals = [1, 3, 7, 14, 30] as const;
export const maxBox = intervals.length;
/** Japanese → meaning first. English → Japanese (say it aloud) starts once the word reaches box 2. */
export type Direction = 'ja' | 'en';
export type CardKey = `${string}:${Direction}`;
export interface CardState { box: number; due: string; reviews: number; lapses: number }
export type Grade = 'again' | 'good';

export function addDays(date: string, days: number): string {
  const d = new Date(Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)) + days, 12));
  return d.toISOString().slice(0, 10);
}
export const cardKey = (id: string, direction: Direction): CardKey => `${id}:${direction}`;
export const wordOf = (key: CardKey) => key.slice(0, key.lastIndexOf(':'));
export const directionOf = (key: CardKey) => key.slice(key.lastIndexOf(':') + 1) as Direction;

/** The next state of one card after an answer. A missing card is a new card. */
export function grade(card: CardState | undefined, answer: Grade, today: string): CardState {
  const reviews = (card?.reviews ?? 0) + 1, lapses = card?.lapses ?? 0;
  if (answer === 'again') return { box: 0, due: today, reviews, lapses: card ? lapses + 1 : 0 };
  const box = Math.min(maxBox, (card?.box ?? 0) + 1);
  return { box, due: addDays(today, intervals[box - 1]!), reviews, lapses };
}

/** Apply an answer and unlock the English → Japanese card when the Japanese card reaches box 2. */
export function answerCard(cards: Partial<Record<CardKey, CardState>>, key: CardKey, answer: Grade, today: string): Partial<Record<CardKey, CardState>> {
  const next: Partial<Record<CardKey, CardState>> = { ...cards, [key]: grade(cards[key], answer, today) };
  const reverse = cardKey(wordOf(key), 'en');
  if (directionOf(key) === 'ja' && next[key]!.box >= 2 && !next[reverse]) next[reverse] = { box: 0, due: addDays(today, 1), reviews: 0, lapses: 0 };
  return next;
}

export interface QueueOptions { newLimit: number; newToday: number; group?: VocabGroup | null }
/**
 * Today's cards: every card that is due (oldest first, then lowest box), then new words in table
 * order until the daily limit of new words is reached.
 */
export function buildQueue(cards: Partial<Record<CardKey, CardState>>, words: readonly VocabWord[], today: string, options: QueueOptions): CardKey[] {
  const inGroup = new Set(words.filter(w => !options.group || w.group === options.group).map(w => w.id));
  const due = (Object.entries(cards) as [CardKey, CardState][])
    .filter(([key, card]) => inGroup.has(wordOf(key)) && daysBetween(card.due, today) >= 0)
    .sort(([a, x], [b, y]) => x.due.localeCompare(y.due) || x.box - y.box || a.localeCompare(b))
    .map(([key]) => key);
  const room = Math.max(0, options.newLimit - options.newToday);
  const fresh = words.filter(w => inGroup.has(w.id) && !cards[cardKey(w.id, 'ja')]).slice(0, room).map(w => cardKey(w.id, 'ja'));
  return [...due, ...fresh];
}
export function countDue(cards: Partial<Record<CardKey, CardState>>, today: string): number {
  return Object.values(cards).filter(card => card && daysBetween(card.due, today) >= 0).length;
}
/** A word counts as learned when its Japanese card has reached the 7-day box. */
export function countLearned(cards: Partial<Record<CardKey, CardState>>): number {
  return (Object.entries(cards) as [CardKey, CardState][]).filter(([key, card]) => directionOf(key) === 'ja' && card.box >= 3).length;
}

/** Search text without accents or case: "kogu" finds "kōgu", "MAZATROL" finds "mazatrol". */
export function fold(text: string): string {
  return text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

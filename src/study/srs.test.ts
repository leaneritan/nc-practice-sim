import { describe, expect, it } from 'vitest';
import { addDays, answerCard, buildQueue, countDue, countLearned, fold, grade } from './srs';
import type { CardKey, CardState } from './srs';
import { vocab, vocabGroups } from './vocab';
import { restoreStudy } from './store';

const today = '2026-12-25';
describe('word list', () => {
  it('has 155 words with unique ids, all groups used, and no company names', () => {
    expect(vocab).toHaveLength(155);
    expect(new Set(vocab.map(w => w.id)).size).toBe(155);
    expect(new Set(vocab.map(w => w.group))).toEqual(new Set(vocabGroups));
    for (const w of vocab) { expect(w.ja && w.romaji && w.en && w.note).toBeTruthy(); expect(`${w.ja}${w.romaji}`).not.toContain('[?]'); }
    expect(JSON.stringify(vocab)).not.toMatch(/佐藤|Sat[oō] Seik/);
  });
});
describe('review schedule', () => {
  it('moves a card up one box per "Got it" and waits 1, 3, 7, 14, 30 days', () => {
    let card: CardState | undefined;
    const dues: string[] = [];
    for (let i = 0; i < 6; i++) { card = grade(card, 'good', today); dues.push(card.due); }
    expect(dues).toEqual([addDays(today, 1), addDays(today, 3), addDays(today, 7), addDays(today, 14), addDays(today, 30), addDays(today, 30)]);
    expect(card!.box).toBe(5);
  });
  it('sends a card back to box 0 for today on "Again" and counts the lapse', () => {
    const card = grade({ box: 3, due: today, reviews: 4, lapses: 0 }, 'again', today);
    expect(card).toEqual({ box: 0, due: today, reviews: 5, lapses: 1 });
  });
  it('unlocks English → Japanese when the Japanese card reaches box 2', () => {
    let cards: Partial<Record<CardKey, CardState>> = {};
    cards = answerCard(cards, 'tools-01:ja', 'good', today);
    expect(cards['tools-01:en']).toBeUndefined();
    cards = answerCard(cards, 'tools-01:ja', 'good', addDays(today, 1));
    expect(cards['tools-01:en']).toEqual({ box: 0, due: addDays(today, 2), reviews: 0, lapses: 0 });
  });
  it('queues due cards first, then new words up to the daily limit, inside a group', () => {
    const cards: Partial<Record<CardKey, CardState>> = { 'shop-03:ja': { box: 1, due: today, reviews: 1, lapses: 0 }, 'shop-02:ja': { box: 2, due: addDays(today, 2), reviews: 2, lapses: 0 } };
    const queue = buildQueue(cards, vocab, today, { newLimit: 3, newToday: 1 });
    expect(queue).toEqual(['shop-03:ja', 'shop-01:ja', 'shop-04:ja']);
    expect(buildQueue({}, vocab, today, { newLimit: 2, newToday: 0, group: 'safety' })).toEqual(['safety-01:ja', 'safety-02:ja']);
    expect(buildQueue({}, vocab, today, { newLimit: 10, newToday: 10 })).toEqual([]);
    expect(countDue(cards, today)).toBe(1);
  });
  it('counts a word as learned from the 7-day box', () => {
    expect(countLearned({ 'shop-01:ja': { box: 3, due: today, reviews: 3, lapses: 0 }, 'shop-01:en': { box: 4, due: today, reviews: 3, lapses: 0 } })).toBe(1);
  });
  it('searches without accents or case', () => {
    expect(fold('Kōgu')).toBe('kogu');
    expect(vocab.filter(w => fold(`${w.ja} ${w.romaji}`).includes(fold('kogucho')))).toHaveLength(1);
  });
  it('restores only valid saved cards', () => {
    const restored = restoreStudy({ cards: { 'shop-01:ja': { box: 2, due: today, reviews: 2, lapses: 0 }, 'nope-01:ja': { box: 1, due: today, reviews: 1, lapses: 0 }, 'shop-02:ja': { box: 9, due: today, reviews: 1, lapses: 0 } }, newLimit: 15, newToday: { date: today, count: 4 } });
    expect(Object.keys(restored.cards)).toEqual(['shop-01:ja']);
    expect(restored.newLimit).toBe(15); expect(restored.newToday).toEqual({ date: today, count: 4 });
    expect(restoreStudy({ newLimit: 999 }).newLimit).toBe(10);
  });
});

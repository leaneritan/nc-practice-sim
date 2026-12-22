import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../store';
import { stageOneIds } from './plan';
import type { StageOneId } from './plan';
import { answerCard, maxBox } from './srs';
import type { CardKey, CardState, Grade } from './srs';
import { vocab } from './vocab';

/** Study data is separate from the machine setup, programs and lesson results. */
export interface StudyState {
  /** Stage 1 lessons the learner has ticked, with the local date (YYYY-MM-DD) of the tick. */
  done: Partial<Record<StageOneId, string>>;
  setDone: (id: StageOneId, date: string | null) => void;
  /** Word-card review state, keyed by word id and direction ("tools-03:ja"). */
  cards: Partial<Record<CardKey, CardState>>;
  /** How many new words were started on `date`, to respect the daily limit. */
  newToday: { date: string; count: number };
  newLimit: number;
  answer: (key: CardKey, grade: Grade, today: string) => void;
  setNewLimit: (limit: number) => void;
}
export const newLimits = [5, 10, 15, 20, 30] as const;
const wordIds = new Set(vocab.map(word => word.id));
const count = (v: unknown, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max;
function validCard(key: string, value: unknown): value is CardState {
  const match = /^(.+):(ja|en)$/.exec(key);
  if (!match || !wordIds.has(match[1]!) || !value || typeof value !== 'object') return false;
  const c = value as Record<string, unknown>;
  return count(c.box, maxBox) && isDate(c.due) && count(c.reviews, 1e6) && count(c.lapses, 1e6);
}
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
/** Validate saved data before it reaches the screen. Unknown keys and bad values are dropped. */
export function restoreStudy(saved: unknown): Pick<StudyState, 'done' | 'cards' | 'newToday' | 'newLimit'> {
  const input = saved && typeof saved === 'object' ? saved as Record<string, unknown> : {};
  const done: Partial<Record<StageOneId, string>> = {};
  const raw = input.done && typeof input.done === 'object' ? input.done as Record<string, unknown> : {};
  for (const id of stageOneIds) if (isDate(raw[id])) done[id] = raw[id];
  const cards: Partial<Record<CardKey, CardState>> = {};
  const rawCards = input.cards && typeof input.cards === 'object' ? input.cards as Record<string, unknown> : {};
  for (const [key, value] of Object.entries(rawCards)) if (validCard(key, value)) cards[key as CardKey] = { box: value.box, due: value.due, reviews: value.reviews, lapses: value.lapses };
  const n = input.newToday as Record<string, unknown> | undefined;
  const newToday = n && isDate(n.date) && count(n.count, 1000) ? { date: n.date, count: n.count } : { date: '', count: 0 };
  const newLimit = (newLimits as readonly unknown[]).includes(input.newLimit) ? input.newLimit as number : 10;
  return { done, cards, newToday, newLimit };
}
export const useStudy = create<StudyState>()(persist(set => ({
  done: {},
  setDone: (id, date) => set(s => {
    const done = { ...s.done };
    if (date) done[id] = date; else delete done[id];
    return { done };
  }),
  cards: {}, newToday: { date: '', count: 0 }, newLimit: 10,
  answer: (key, grade, today) => set(s => {
    const started = !s.cards[key];
    const base = s.newToday.date === today ? s.newToday.count : 0;
    return { cards: answerCard(s.cards, key, grade, today), newToday: { date: today, count: base + (started && key.endsWith(':ja') ? 1 : 0) } };
  }),
  setNewLimit: newLimit => set({ newLimit }),
}), {
  name: 'nc-practice-study-v1', version: 1, storage: createJSONStorage(() => safeStorage),
  partialize: s => ({ done: s.done, cards: s.cards, newToday: s.newToday, newLimit: s.newLimit }),
  merge: (saved, current) => ({ ...current, ...restoreStudy(saved) }),
}));

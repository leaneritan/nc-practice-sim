import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../store';
import { stageOneIds } from './plan';
import type { StageOneId } from './plan';
import { answerCard, maxBox } from './srs';
import type { CardKey, CardState, Grade } from './srs';
import { vocab } from './vocab';
import { drillIds } from './drills';
import type { DrillId } from './drills';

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
  /** Drill results: number of rounds, the last round and the best score. */
  drills: Partial<Record<DrillId, DrillStats>>;
  recordDrill: (drill: DrillId, score: number, total: number, date: string) => void;
  /** Local date of the last backup file, to remind the learner to save one. */
  lastBackup: string | null;
  setLastBackup: (date: string) => void;
}
export interface DrillStats { rounds: number; best: number; last: { score: number; total: number; date: string } }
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
export function restoreStudy(saved: unknown): Pick<StudyState, 'done' | 'cards' | 'newToday' | 'newLimit' | 'drills' | 'lastBackup'> {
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
  const drills: Partial<Record<DrillId, DrillStats>> = {};
  const rawDrills = input.drills && typeof input.drills === 'object' ? input.drills as Record<string, unknown> : {};
  for (const id of drillIds) {
    const v = rawDrills[id] as Record<string, unknown> | undefined, last = v?.last as Record<string, unknown> | undefined;
    if (v && last && count(v.rounds, 1e6) && v.rounds > 0 && count(last.total, 100) && last.total > 0 && count(last.score, last.total) && isDate(last.date) && count(v.best, 100))
      drills[id] = { rounds: v.rounds, best: v.best, last: { score: last.score, total: last.total, date: last.date } };
  }
  return { done, cards, newToday, newLimit, drills, lastBackup: isDate(input.lastBackup) ? input.lastBackup : null };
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
  lastBackup: null, setLastBackup: lastBackup => set({ lastBackup }),
  drills: {},
  recordDrill: (drill, score, total, date) => set(s => {
    const old = s.drills[drill];
    return { drills: { ...s.drills, [drill]: { rounds: (old?.rounds ?? 0) + 1, best: Math.max(old?.best ?? 0, score), last: { score, total, date } } } };
  }),
}), {
  name: 'nc-practice-study-v1', version: 1, storage: createJSONStorage(() => safeStorage),
  partialize: s => ({ done: s.done, cards: s.cards, newToday: s.newToday, newLimit: s.newLimit, drills: s.drills, lastBackup: s.lastBackup }),
  merge: (saved, current) => ({ ...current, ...restoreStudy(saved) }),
}));

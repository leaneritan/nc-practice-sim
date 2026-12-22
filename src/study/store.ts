import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { safeStorage } from '../store';
import { stageOneIds } from './plan';
import type { StageOneId } from './plan';

/** Study data is separate from the machine setup, programs and lesson results. */
export interface StudyState {
  /** Stage 1 lessons the learner has ticked, with the local date (YYYY-MM-DD) of the tick. */
  done: Partial<Record<StageOneId, string>>;
  setDone: (id: StageOneId, date: string | null) => void;
}
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
/** Validate saved data before it reaches the screen. Unknown keys and bad values are dropped. */
export function restoreStudy(saved: unknown): Pick<StudyState, 'done'> {
  const input = saved && typeof saved === 'object' ? saved as Record<string, unknown> : {};
  const done: Partial<Record<StageOneId, string>> = {};
  const raw = input.done && typeof input.done === 'object' ? input.done as Record<string, unknown> : {};
  for (const id of stageOneIds) if (isDate(raw[id])) done[id] = raw[id];
  return { done };
}
export const useStudy = create<StudyState>()(persist(set => ({
  done: {},
  setDone: (id, date) => set(s => {
    const done = { ...s.done };
    if (date) done[id] = date; else delete done[id];
    return { done };
  }),
}), {
  name: 'nc-practice-study-v1', version: 1, storage: createJSONStorage(() => safeStorage),
  partialize: s => ({ done: s.done }),
  merge: (saved, current) => ({ ...current, ...restoreStudy(saved) }),
}));

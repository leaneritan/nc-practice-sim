import type { GuideChapter, MachineScreen } from '../guide/chapters';
import type { LessonId } from '../lessons/types';
import type { VocabGroup } from './vocab';
import type { DrillId } from './drills';

/**
 * The study plan follows the "CNC learning roadmap" (Stage 1, lessons 1.1–1.14, and an
 * 11-week calendar that starts on Monday 14 December 2026). The roadmap itself lives outside
 * this repository; only lesson numbers, short titles and practice links are copied here.
 * Lessons are taught in the chat with Claude; this site is where they are practised.
 */
export const planStart = '2026-12-14';
export const jobStart = '2027-03-01';

export const stageOneIds = ['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7', '1.8', '1.9', '1.10', '1.11', '1.12', '1.13', '1.14'] as const;
export type StageOneId = typeof stageOneIds[number];

/** Something to open on this site that practises a lesson. */
export type Practice =
  | { kind: 'lesson'; lesson: LessonId }
  | { kind: 'screen'; screen: MachineScreen; mode?: 'JOG' | 'HANDLE' | 'MEMORY' | 'EDIT' }
  | { kind: 'guide'; chapter: GuideChapter }
  /** Word cards inside the study hub, optionally one group of words. */
  | { kind: 'cards'; group: VocabGroup }
  /** A drill inside the study hub. */
  | { kind: 'drill'; drill: DrillId };

export const practice: Record<StageOneId, Practice[]> = {
  '1.1': [{ kind: 'cards', group: 'shop' }],
  '1.2': [{ kind: 'guide', chapter: 'safety' }, { kind: 'cards', group: 'safety' }],
  '1.3': [{ kind: 'screen', screen: 'TOOL DATA' }, { kind: 'guide', chapter: 'basics' }, { kind: 'cards', group: 'machines' }, { kind: 'cards', group: 'tools' }],
  '1.4': [{ kind: 'drill', drill: 'axes' }, { kind: 'screen', screen: 'POSITION', mode: 'JOG' }, { kind: 'guide', chapter: 'basics' }],
  '1.5': [{ kind: 'drill', drill: 'zeros' }, { kind: 'screen', screen: 'WORK OFFSET' }, { kind: 'guide', chapter: 'setup' }, { kind: 'cards', group: 'control' }],
  '1.6': [{ kind: 'drill', drill: 'offsets' }, { kind: 'screen', screen: 'TOOL DATA' }, { kind: 'guide', chapter: 'setup' }, { kind: 'cards', group: 'setup' }],
  '1.7': [{ kind: 'drill', drill: 'absinc' }, { kind: 'screen', screen: 'PROGRAM', mode: 'EDIT' }, { kind: 'guide', chapter: 'gcode' }],
  '1.8': [{ kind: 'drill', drill: 'measure' }, { kind: 'cards', group: 'measuring' }],
  '1.9': [{ kind: 'drill', drill: 'measure' }, { kind: 'cards', group: 'measuring' }],
  '1.10': [{ kind: 'drill', drill: 'thermal' }],
  '1.11': [{ kind: 'drill', drill: 'speeds' }, { kind: 'lesson', lesson: 'drill' }, { kind: 'cards', group: 'cutting' }],
  '1.12': [{ kind: 'drill', drill: 'codes' }, { kind: 'lesson', lesson: 'drill' }, { kind: 'guide', chapter: 'gcode' }],
  '1.13': [{ kind: 'drill', drill: 'tolerance' }, { kind: 'drill', drill: 'drawing' }, { kind: 'lesson', lesson: 'counterbore' }, { kind: 'cards', group: 'drawings' }],
  '1.14': [{ kind: 'cards', group: 'safety' }],
};

/** Calendar weeks from the roadmap. `lessons` are Stage 1 ids; later weeks are described in messages. */
export const weekIds = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8', 'w9', 'w10', 'w11'] as const;
export type WeekId = typeof weekIds[number];
export const weeks: { id: WeekId; start: string; lessons: StageOneId[]; practice: Practice[] }[] = [
  { id: 'w1', start: '2026-12-14', lessons: ['1.1', '1.2', '1.3'], practice: [] },
  { id: 'w2', start: '2026-12-21', lessons: ['1.4', '1.5', '1.6'], practice: [{ kind: 'drill', drill: 'axes' }, { kind: 'drill', drill: 'zeros' }, { kind: 'drill', drill: 'offsets' }] },
  { id: 'w3', start: '2026-12-28', lessons: ['1.7', '1.8'], practice: [{ kind: 'drill', drill: 'absinc' }, { kind: 'drill', drill: 'measure' }] },
  { id: 'w4', start: '2027-01-04', lessons: ['1.9', '1.10'], practice: [{ kind: 'drill', drill: 'measure' }, { kind: 'drill', drill: 'thermal' }] },
  { id: 'w5', start: '2027-01-11', lessons: ['1.11', '1.12'], practice: [{ kind: 'drill', drill: 'speeds' }, { kind: 'drill', drill: 'codes' }, { kind: 'lesson', lesson: 'drill' }] },
  { id: 'w6', start: '2027-01-18', lessons: ['1.13', '1.14'], practice: [{ kind: 'drill', drill: 'tolerance' }, { kind: 'drill', drill: 'drawing' }] },
  { id: 'w7', start: '2027-01-25', lessons: [], practice: [{ kind: 'screen', screen: 'PROGRAM', mode: 'MEMORY' }, { kind: 'guide', chapter: 'checking' }] },
  { id: 'w8', start: '2027-02-01', lessons: [], practice: [{ kind: 'lesson', lesson: 'drill' }, { kind: 'guide', chapter: 'mazatrol' }, { kind: 'cards', group: 'mazatrol' }] },
  { id: 'w9', start: '2027-02-08', lessons: [], practice: [{ kind: 'lesson', lesson: 'contour' }, { kind: 'lesson', lesson: 'pocket' }, { kind: 'lesson', lesson: 'combined' }] },
  { id: 'w10', start: '2027-02-15', lessons: [], practice: [{ kind: 'cards', group: 'materials' }, { kind: 'cards', group: 'quality' }] },
  { id: 'w11', start: '2027-02-22', lessons: [], practice: [] },
];

/** Local calendar date as YYYY-MM-DD (the learner's own time zone, not UTC). */
export function localDate(now = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
/** Whole days from date a to date b (both YYYY-MM-DD). Uses UTC noon so daylight saving never shifts a day. */
export function daysBetween(a: string, b: string): number {
  const at = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)), 12);
  return Math.round((at(b) - at(a)) / 86_400_000);
}
/** The calendar week that contains `today`, or null before the plan starts or after it ends. */
export function weekFor(today: string): typeof weeks[number] | null {
  if (daysBetween(planStart, today) < 0) return null;
  const index = weeks.findIndex((w, i) => daysBetween(w.start, today) >= 0 && (i === weeks.length - 1 ? daysBetween(w.start, today) < 7 : daysBetween(weeks[i + 1]!.start, today) < 0));
  return index < 0 ? null : weeks[index]!;
}
/** The first Stage 1 lesson that is not ticked yet; learners may tick lessons in any order. */
export function nextLesson(done: Partial<Record<StageOneId, string>>): StageOneId | null {
  return stageOneIds.find(id => !done[id]) ?? null;
}

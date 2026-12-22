import { describe, expect, it } from 'vitest';
import { daysBetween, localDate, nextLesson, practice, stageOneIds, weekFor, weeks } from './plan';
import { restoreStudy } from './store';
import { studyEn, studyJa } from './messages';

describe('study plan dates', () => {
  it('counts whole local days and ignores the time of day', () => {
    expect(daysBetween('2026-12-25', '2027-03-01')).toBe(66);
    expect(daysBetween('2027-03-01', '2027-03-01')).toBe(0);
    expect(localDate(new Date(2026, 11, 25, 23, 59))).toBe('2026-12-25');
  });
  it('finds the roadmap week for a date', () => {
    expect(weekFor('2026-12-13')).toBeNull();
    expect(weekFor('2026-12-14')?.id).toBe('w1');
    expect(weekFor('2026-12-25')?.id).toBe('w2');
    expect(weekFor('2027-01-03')?.id).toBe('w3');
    expect(weekFor('2027-02-28')?.id).toBe('w11');
    expect(weekFor('2027-03-01')).toBeNull();
  });
  it('lists every Stage 1 lesson exactly once in the calendar', () => {
    expect(weeks.flatMap(w => w.lessons)).toEqual([...stageOneIds]);
    for (let i = 1; i < weeks.length; i++) expect(daysBetween(weeks[i - 1]!.start, weeks[i]!.start)).toBe(7);
  });
  it('suggests the first lesson that is not ticked', () => {
    expect(nextLesson({})).toBe('1.1');
    expect(nextLesson({ '1.1': '2026-12-20', '1.2': '2026-12-21' })).toBe('1.3');
    expect(nextLesson(Object.fromEntries(stageOneIds.map(id => [id, '2027-01-01'])))).toBeNull();
  });
  it('has text for every lesson and week in both languages', () => {
    for (const id of stageOneIds) {
      expect(studyEn.lessons[id].title).toMatch(new RegExp(`^${id.replace('.', '\\.')} `));
      expect(studyJa.lessons[id].title).toMatch(new RegExp(`^${id.replace('.', '\\.')} `));
      expect(practice[id]).toBeDefined();
    }
    for (const week of weeks) { expect(studyEn.weeks[week.id]).toBeTruthy(); expect(studyJa.weeks[week.id]).toBeTruthy(); }
  });
});

describe('saved study data', () => {
  it('keeps valid ticks and drops anything else', () => {
    // Only the ticks are checked here; later study data (cards, drills) has its own tests.
    expect(restoreStudy({ done: { '1.1': '2026-12-20', '1.2': 'yesterday', '9.9': '2026-12-20' } }).done).toEqual({ '1.1': '2026-12-20' });
    expect(restoreStudy(null).done).toEqual({});
    expect(restoreStudy({ done: 'x' }).done).toEqual({});
  });
});

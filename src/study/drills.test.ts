import { describe, expect, it } from 'vitest';
import { check, drillIds, generalTolerance, makeQuestion, makeRound, readNumber } from './drills';
import { drillsEn, drillsJa } from './drillMessages';
import { machineToWork } from '../nc/coordinates';

describe('drills', () => {
  it('makes the same question from the same seed, with text in both languages', () => {
    for (const id of drillIds) for (let seed = 1; seed < 400; seed += 13) {
      const q = makeQuestion(id, seed);
      expect(makeQuestion(id, seed)).toEqual(q);
      for (const m of [drillsEn, drillsJa]) {
        expect(m.items[id].prompt(q)).not.toMatch(/undefined|NaN/);
        expect(m.items[id].explain(q)).not.toMatch(/undefined|NaN/);
        for (const f of q.fields) expect(m.items[id].field(q, f.id)).toBeTruthy();
        if (q.correct) { expect(q.choices).toContain(q.correct); expect(m.items[id].choice?.(q, q.correct) ?? m.choices[q.correct as keyof typeof m.choices]).toBeTruthy(); }
      }
      expect(q.fields.length + (q.correct ? 1 : 0)).toBeGreaterThan(0);
    }
  });
  it('mixes question kinds in a round', () => {
    for (const id of drillIds) {
      const round = makeRound(id, 42);
      expect(round).toHaveLength(5);
      if (!['thermal', 'codes'].includes(id)) expect(new Set(round.map(q => q.variant)).size).toBeGreaterThan(1);
    }
  });
  it('uses the simulator coordinate rule for machine positions', () => {
    for (let seed = 1; seed < 300; seed++) {
      const q = makeQuestion('zeros', seed);
      if (q.variant !== 'toMachine') continue;
      const [mx, my] = q.fields.map(f => f.answer);
      const work = machineToWork({ x: mx!, y: my!, z: 0 }, { x: q.p.gx!, y: q.p.gy!, z: 0 });
      expect(work.x).toBeCloseTo(q.p.x!, 6); expect(work.y).toBeCloseTo(q.p.y!, 6);
    }
  });
  it('knows which way length errors go', () => {
    for (let seed = 1; seed < 300; seed++) {
      const q = makeQuestion('offsets', seed);
      if (q.variant === 'longer') expect(q.correct).toBe('deep');
      if (q.variant === 'shorter') expect(q.correct).toBe('shallow');
      if (q.variant === 'wrongH') expect(q.correct).toBe(q.p.real! > q.p.stored! ? 'deep' : 'shallow');
      if (q.variant === 'wear') expect(q.correct).toBe(q.p.deep ? 'larger' : 'smaller');
    }
  });
  it('reads typed numbers the way people type them', () => {
    expect(readNumber('−490')).toBe(-490);
    expect(readNumber('０.０２５')).toBe(0.025);
    expect(readNumber(' 1,5 ')).toBe(1.5);
    expect(readNumber('25.')).toBe(25);
    expect(readNumber('X25')).toBeNull();
    expect(readNumber('')).toBeNull();
  });
  it('checks numbers within tolerance and the chosen answer', () => {
    const q = makeQuestion('offsets', 7);
    const right = Object.fromEntries(q.fields.map(f => [f.id, String(f.answer)]));
    expect(check(q, right, q.correct).correct).toBe(true);
    const wrongChoice = q.choices.find(c => c !== q.correct)!;
    expect(check(q, right, wrongChoice)).toMatchObject({ correct: false, choice: false });
    expect(check(q, Object.fromEntries(q.fields.map(f => [f.id, String(f.answer + 1)])), q.correct).correct).toBe(false);
  });
  it('uses the JIS B 0405 general tolerance table, upper limits included', () => {
    expect(generalTolerance(25, 'm')).toBe(0.2);
    expect(generalTolerance(30, 'm')).toBe(0.2);
    expect(generalTolerance(30.5, 'm')).toBe(0.3);
    expect(generalTolerance(150, 'f')).toBe(0.2);
    expect(generalTolerance(2, 'v')).toBeNull();
    expect(generalTolerance(3000, 'f')).toBeNull();
    for (let seed = 1; seed < 300; seed++) {
      const q = makeQuestion('tolerance', seed);
      if (q.variant === 'judge') expect(q.correct).toBe(Math.abs(q.p.measured! - q.p.size!) <= generalTolerance(q.p.size!, (['f', 'm', 'c', 'v'] as const)[q.p.c!]!)! + 1e-9 ? 'pass' : 'fail');
    }
  });
  it('computes speeds and feeds with the standard formulas', () => {
    for (let seed = 1; seed < 300; seed++) {
      const q = makeQuestion('speeds', seed), f = q.fields[0]!;
      if (q.variant === 'rpm') expect(Math.abs(f.answer - q.p.vc! * 1000 / (Math.PI * q.p.d!))).toBeLessThan(1);
      if (q.variant === 'tap') expect(f.answer).toBeCloseTo(q.p.s! * q.p.pitch!, 6);
      if (q.variant === 'mazatrol') expect(f.answer).toBeCloseTo(q.p.n! * q.p.fr!, 6);
    }
  });
  it('reads calipers and micrometers', () => {
    for (let seed = 1; seed < 200; seed++) {
      const q = makeQuestion('measure', seed);
      if (q.variant === 'caliper') expect(q.fields[0]!.answer).toBeCloseTo(q.p.main! + q.p.line! * 0.05, 6);
      if (q.variant === 'micrometer') expect(q.fields[0]!.answer).toBeCloseTo(q.p.sleeve! + q.p.half! * 0.5 + q.p.thimble! * 0.01, 6);
    }
  });
});

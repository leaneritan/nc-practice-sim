import { describe, expect, it } from 'vitest';
import { generalTolerance, makeQuestion, plateHoles, practicePlate } from './drills';

describe('drawing drill', () => {
  it('keeps every hole inside the plate and clear of the others', () => {
    for (let seed = 1; seed < 600; seed++) {
      const plate = practicePlate(makeQuestion('drawing', seed)), h = plateHoles(plate);
      const all = [...h.counterbores.map(c => [...c, 5.5]), ...h.reamed.map(c => [...c, 4]), ...h.taps.map(c => [...c, 2.5])] as [number, number, number][];
      for (const [x, y, r] of all) { expect(x - r).toBeGreaterThan(0); expect(x + r).toBeLessThan(plate.L); expect(y - r).toBeGreaterThan(0); expect(y + r).toBeLessThan(plate.W); }
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const [x1, y1, r1] = all[i]!, [x2, y2, r2] = all[j]!;
        expect(Math.hypot(x1 - x2, y1 - y2)).toBeGreaterThan(r1 + r2 + 2);
      }
      expect(plate.T).toBeGreaterThan(6.5 + 2); // the M6 counterbore leaves material under the head
    }
  });
  it('answers from the title block and the hole notes', () => {
    for (let seed = 1; seed < 600; seed++) {
      const q = makeQuestion('drawing', seed), plate = practicePlate(q);
      const value = (id: string) => q.fields.find(f => f.id === id)!.answer;
      if (q.variant === 'length') { const t = generalTolerance(plate.L, plate.cls)!; expect(value('min')).toBeCloseTo(plate.L - t, 6); expect(value('max')).toBeCloseTo(plate.L + t, 6); }
      if (q.variant === 'fit') { expect(value('min')).toBe(8); expect(value('max')).toBe(8.015); }
      if (q.variant === 'counterbore') expect([value('drill'), value('dia'), value('depth')]).toEqual([6.6, 11, 6.5]);
      if (q.variant === 'count') expect(value('holes')).toBe(6 + plate.k);
      if (q.variant === 'projection') expect(q.correct).toBe('third');
    }
  });
});

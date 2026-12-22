import { describe, expect, it } from 'vitest';
import { makeQuestion } from './drills';
import { alignedVernierLine, caliperMain, caliperVernier, micrometerSleeve, micrometerThimble } from './scales';

describe('caliper and micrometer pictures', () => {
  it('lines up exactly the vernier line the drill expects', () => {
    for (let seed = 1; seed < 400; seed++) {
      const q = makeQuestion('measure', seed);
      if (q.variant !== 'caliper') continue;
      const reading = q.p.main! + q.p.line! * 0.05;
      expect(alignedVernierLine(reading)).toBe(q.p.line);
      const line = caliperVernier(reading)[q.p.line!]!;
      expect(Math.abs(line.at - Math.round(line.at))).toBeLessThan(1e-9);
    }
  });
  it('labels the main scale in centimetres and the vernier in tenths', () => {
    expect(caliperMain(18, 31).filter(t => t.label).map(t => t.label)).toEqual(['2', '3']);
    expect(caliperVernier(10).filter(t => t.label).map(t => t.label)).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']);
  });
  it('shows the half-millimetre line only when it is uncovered', () => {
    expect(micrometerSleeve(7.38).at(-1)).toEqual({ at: 7, size: 'medium' });
    expect(micrometerSleeve(7.88).at(-1)).toEqual({ at: 7.5, size: 'small' });
    expect(micrometerSleeve(5.2).at(-1)).toEqual({ at: 5, size: 'large', label: '5' });
  });
  it('puts the thimble reading on the sleeve line and wraps 49 to 0', () => {
    expect(micrometerThimble(38).find(t => t.offset === 0)!.value).toBe(38);
    expect(micrometerThimble(48).find(t => t.offset === 2)).toEqual({ offset: 2, value: 0, size: 'large', label: '0' });
  });
});

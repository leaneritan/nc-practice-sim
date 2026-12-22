import { describe, expect, it } from 'vitest';
import { physicalTip, realLength } from './stock';
import { defaultTools, restoreSetup } from '../setup';

describe('practice tool length error', () => {
  const tool = { pocket: 1, kind: 'endMill' as const, actual: 10, length: 120 };
  it('cuts with the real length: a longer real tool sits lower than the control expects', () => {
    const machine = { x: 0, y: 0, z: -300 }, origin = { x: 0, y: 0, z: -420 };
    const expected = physicalTip(machine, origin, tool);
    const longer = physicalTip(machine, origin, { ...tool, lengthError: 0.5 });
    expect(realLength({ ...tool, lengthError: 0.5 })).toBe(120.5);
    expect(longer.z).toBeCloseTo(expected.z - 0.5, 9);
    expect(physicalTip(machine, origin, { ...tool, lengthError: -0.2 }).z).toBeCloseTo(expected.z + 0.2, 9);
  });
  it('keeps a valid saved error and drops zero or damaged values', () => {
    const tools = defaultTools();
    const saved = [{ ...tools[0]!, lengthError: 0.5 }, { ...tools[1]!, lengthError: 0 }, { ...tools[2]!, lengthError: 'x' }, ...tools.slice(3)];
    const restored = restoreSetup({ tools: saved }).tools;
    expect(restored[0]!.lengthError).toBe(0.5);
    expect('lengthError' in restored[1]!).toBe(false);
    expect('lengthError' in restored[2]!).toBe(false);
    expect(restoreSetup({ tools: [{ ...tools[0]!, lengthError: 80 }] }).tools[0]!.lengthError).toBeUndefined();
  });
});

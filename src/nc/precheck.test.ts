import { describe, expect, it } from 'vitest';
import { preStartCheck } from './precheck';

const pockets = Array.from({ length: 20 }, (_, i) => i + 1);
describe('pre-start check', () => {
  it('finds tools, a wrong H number and tools that are not in TOOL DATA', () => {
    const report = preStartCheck('T1 M06\nG54 S8000 M03\nG00 G43 H1 Z15.\nG01 Z-1. F200\nG91 G28 Z0.\nG90\nT2 M06\nG00 G43 H1 Z15.\nT25 M06\nM30', pockets);
    expect(report.tools).toEqual([1, 2, 25]);
    expect(report.unknownTools).toEqual([25]);
    expect(report.hMismatch).toEqual([{ line: 8, tool: 2, h: 1 }]);
    expect(report.noLengthOffset).toBe(false);
  });
  it('flags cutting without G43 and counts missing decimal points', () => {
    const report = preStartCheck('T1 M06\nM03 S5000\nG01 X10 Y10. Z-1. F300\nM30', pockets);
    expect(report.noLengthOffset).toBe(true);
    expect(report.decimalWarnings).toBe(1);
    expect(report.hMismatch).toEqual([]);
  });
  it('treats T on one line and M06 on the next as one change, and reports parse errors', () => {
    expect(preStartCheck('T3\nM06\nG43 H3 Z10.\nM30', pockets).hMismatch).toEqual([]);
    expect(preStartCheck('G01 X10. (open comment', pockets).parseError).toBe(true);
  });
});

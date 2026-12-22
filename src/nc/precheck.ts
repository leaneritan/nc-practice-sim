import { parseProgram } from './parser';

/**
 * Static checks a careful operator makes before pressing CYCLE START on a new program
 * (段取り確認 dandori kakunin). They read the program text only; nothing is simulated.
 * The interpreter still raises its own alarms during the run.
 */
export interface PreStartReport {
  /** Tool numbers called with T, in first-use order. */
  tools: number[];
  /** Tool numbers that are not in TOOL DATA. */
  unknownTools: number[];
  /** G43 H numbers that do not match the tool in the spindle (a classic crash cause). */
  hMismatch: { line: number; tool: number; h: number }[];
  /** The program cuts (G01–G03 or a canned cycle) but never applies G43. */
  noLengthOffset: boolean;
  /** Distance words without a decimal point. */
  decimalWarnings: number;
  /** The program does not parse; the run will alarm at once. */
  parseError: boolean;
}

export function preStartCheck(source: string, pockets: readonly number[], strictDecimals = true): PreStartReport {
  const parsed = parseProgram(source, { strictDecimals });
  const report: PreStartReport = { tools: [], unknownTools: [], hMismatch: [], noLengthOffset: false, decimalWarnings: parsed.warnings.length, parseError: parsed.alarms.length > 0 };
  let selected: number | null = null, mounted: number | null = null, cuts = false, g43 = false;
  for (const block of parsed.blocks) {
    const g = block.words.filter(w => w.letter === 'G').map(w => w.value);
    const m = block.words.filter(w => w.letter === 'M').map(w => w.value);
    const t = block.words.find(w => w.letter === 'T')?.value;
    const h = block.words.find(w => w.letter === 'H')?.value;
    // Same order as the control: select T, change with M06, then apply G43 H.
    if (t !== undefined) {
      selected = t;
      if (!report.tools.includes(t)) report.tools.push(t);
    }
    if (m.includes(6) && selected !== null) mounted = selected;
    if (g.some(code => [1, 2, 3, 81, 82, 83, 84].includes(code))) cuts = true;
    if (g.includes(43)) {
      g43 = true;
      if (h !== undefined && mounted !== null && h !== mounted) report.hMismatch.push({ line: block.line, tool: mounted, h });
    }
  }
  report.unknownTools = report.tools.filter(tool => !pockets.includes(tool));
  report.noLengthOffset = cuts && !g43;
  return report;
}

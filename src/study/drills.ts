/**
 * Practice drills for the roadmap's Stage 1 lessons. Each drill makes small numbered questions
 * from a seed, so a question can be repeated exactly and tested. All numbers follow this
 * simulator's own conventions (see docs/nc-semantics.md):
 *   machine X/Y = G54 X/Y + work X/Y
 *   machine Z   = G54 Z + work Z + tool length (G43 H)
 * Real controls agree on the ideas; the sign of offset entries can differ between controls,
 * so the shop's own sheet always wins.
 */
export const drillIds = ['axes', 'zeros', 'offsets', 'absinc'] as const;
export type DrillId = typeof drillIds[number];

/** A number to type, checked within a tolerance. */
export interface NumberField { id: string; answer: number; tolerance: number; unit: 'mm' | 'um' | 'none' }
export interface Question {
  drill: DrillId;
  /** Which kind of question inside the drill; the text for it lives in messages. */
  variant: string;
  seed: number;
  /** Values used in the question text. */
  p: Record<string, number>;
  fields: NumberField[];
  /** Choice ids; the text for each lives in messages. */
  choices: string[];
  correct: string | null;
}

/** Small, fast, repeatable random numbers (mulberry32). */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = ReturnType<typeof random>;
const int = (r: Rand, min: number, max: number) => min + Math.floor(r() * (max - min + 1));
const pick = <T,>(r: Rand, items: readonly T[]): T => items[Math.floor(r() * items.length)]!;
const step = (r: Rand, min: number, max: number, by: number) => int(r, Math.ceil(min / by), Math.floor(max / by)) * by;
const round = (v: number, digits = 3) => Number(v.toFixed(digits));
const signed = ['+X', '-X', '+Y', '-Y', '+Z', '-Z'];
const q = (drill: DrillId, variant: string, seed: number, p: Record<string, number>, fields: NumberField[] = [], choices: string[] = [], correct: string | null = null): Question =>
  ({ drill, variant, seed, p, fields, choices, correct });
const mm = (id: string, answer: number, tolerance = 0.001): NumberField => ({ id, answer: round(answer), tolerance, unit: 'mm' });

/**
 * 1.4 Axes. Program coordinates always describe the TOOL moving relative to the PART.
 * When the table moves, the tool moves the opposite way relative to the part (ISO 841 convention).
 */
function axes(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['table', 'head', 'key'] as const);
  if (variant === 'table') {
    // dir: 0 left, 1 right, 2 toward you, 3 away from you
    const dir = int(r, 0, 3);
    return q('axes', 'table', seed, { dir }, [], signed, ['+X', '-X', '+Y', '-Y'][dir]!);
  }
  if (variant === 'head') {
    // The spindle head moves: 0 up, 1 down, 2 toward the back (away from you), 3 toward you
    const dir = int(r, 0, 3);
    return q('axes', 'head', seed, { dir }, [], signed, ['+Z', '-Z', '+Y', '-Y'][dir]!);
  }
  // key: 0 = take the tool away from the top of the part, 1 = toward the part top, 2 = tool to the right of the part, 3 = tool toward the back
  const goal = int(r, 0, 3);
  return q('axes', 'key', seed, { goal }, [], signed, ['+Z', '-Z', '+X', '+Y'][goal]!);
}

/** 1.5 Machine zero and work zero, in this simulator's convention. */
function zeros(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['toMachine', 'toWork', 'zWithLength', 'moveZero'] as const);
  const gx = -step(r, 300, 700, 10), gy = -step(r, 150, 350, 10), gz = -step(r, 300, 420, 5);
  if (variant === 'toMachine') {
    const x = step(r, 5, 95, 5), y = step(r, 5, 55, 5);
    return q('zeros', variant, seed, { gx, gy, x, y }, [mm('x', gx + x), mm('y', gy + y)]);
  }
  if (variant === 'toWork') {
    const x = step(r, 5, 95, 5), y = step(r, 5, 55, 5);
    return q('zeros', variant, seed, { gx, gy, mx: gx + x, my: gy + y }, [mm('x', x), mm('y', y)]);
  }
  if (variant === 'zWithLength') {
    const h = pick(r, [100, 110, 120, 130, 150, 160, 180]), z = pick(r, [2, 3, 5, 10, 15]);
    return q('zeros', variant, seed, { gz, h, z }, [mm('z', gz + z + h)]);
  }
  // The work zero moves from the stock's front-left corner to its centre (stock W × D).
  const w = pick(r, [60, 80, 100, 120, 150]), d = pick(r, [40, 50, 60, 80]);
  return q('zeros', variant, seed, { gx, gy, w, d }, [mm('x', gx + w / 2), mm('y', gy + d / 2)]);
}

/** 1.6 Tool length and wear offsets: which way and how far the tip goes wrong. */
function offsets(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['longer', 'shorter', 'wrongH', 'wear'] as const);
  const tool = int(r, 1, 12);
  if (variant === 'longer' || variant === 'shorter') {
    const d = pick(r, [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2]);
    return q('offsets', variant, seed, { tool, d }, [mm('error', d)], ['deep', 'shallow'], variant === 'longer' ? 'deep' : 'shallow');
  }
  if (variant === 'wrongH') {
    const lengths = [100, 110, 120, 130, 150, 160, 180];
    const real = pick(r, lengths), stored = pick(r, lengths.filter(l => l !== real));
    const other = tool === 12 ? 1 : tool + 1;
    return q('offsets', variant, seed, { tool, other, real, stored }, [mm('error', Math.abs(real - stored))], ['deep', 'shallow'], real > stored ? 'deep' : 'shallow');
  }
  // wear: the measured depth is wrong by d; should the stored length get larger or smaller?
  const d = pick(r, [0.01, 0.02, 0.03, 0.05, 0.1]), deep = r() < 0.5;
  // Too deep → the tip must go up → store a LONGER length (the control then lifts the gauge line).
  return q('offsets', variant, seed, { tool, d, deep: deep ? 1 : 0 }, [mm('change', d)], ['larger', 'smaller'], deep ? 'larger' : 'smaller');
}

/** 1.7 Absolute (G90) and incremental (G91), decimal points and small units. */
function absinc(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['write', 'where', 'decimal', 'micron'] as const);
  if (variant === 'write') {
    const x0 = step(r, 0, 90, 5), y0 = step(r, 0, 50, 5);
    let x1 = step(r, 0, 90, 5), y1 = step(r, 0, 50, 5);
    if (x1 === x0) x1 = x0 + 15; if (y1 === y0) y1 = y0 + 10;
    return q('absinc', variant, seed, { x0, y0, x1, y1 }, [mm('ax', x1), mm('ay', y1), mm('ix', x1 - x0), mm('iy', y1 - y0)]);
  }
  if (variant === 'where') {
    const x0 = step(r, 10, 80, 5), y0 = step(r, 10, 40, 5), dx = step(r, -30, 30, 5) || 10, dy = step(r, -20, 20, 5) || -5;
    return q('absinc', variant, seed, { x0, y0, dx, dy }, [mm('x', x0 + dx), mm('y', y0 + dy)]);
  }
  if (variant === 'decimal') {
    // Strict decimal input (the default here and on most real controls): X25 = 0.025 mm, X25. = 25 mm.
    const n = pick(r, [5, 10, 25, 50, 100, 250]), point = r() < 0.5;
    return q('absinc', variant, seed, { n, point: point ? 1 : 0 }, [{ id: 'mm', answer: point ? n : round(n / 1000), tolerance: 1e-6, unit: 'mm' }]);
  }
  const value = pick(r, [0.001, 0.002, 0.005, 0.01, 0.02, 0.05]);
  return q('absinc', 'micron', seed, { value }, [{ id: 'um', answer: round(value * 1000), tolerance: 1e-6, unit: 'um' }]);
}

const generators: Record<DrillId, (seed: number) => Question> = { axes, zeros, offsets, absinc };
export function makeQuestion(drill: DrillId, seed: number): Question { return generators[drill](seed); }
/** A round of questions with different variants where possible. */
export function makeRound(drill: DrillId, seed: number, size = 5): Question[] {
  const out: Question[] = [];
  for (let i = 0; out.length < size && i < size * 20; i++) {
    const question = makeQuestion(drill, (seed + i * 7919) >>> 0);
    const repeats = out.filter(o => o.variant === question.variant).length;
    if (repeats < Math.ceil(size / 4)) out.push(question);
  }
  return out;
}

/** Read a typed number. Accepts the Japanese minus (−), full-width digits and a comma as a decimal point. */
export function readNumber(text: string): number | null {
  const clean = text.normalize('NFKC').replace(/[−–—]/g, '-').replace(/,/g, '.').replace(/\s/g, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(clean)) return null;
  return Number(clean);
}
export interface Result { correct: boolean; fields: Record<string, boolean>; choice: boolean | null }
export function check(question: Question, typed: Record<string, string>, chosen: string | null): Result {
  const fields: Record<string, boolean> = {};
  for (const f of question.fields) {
    const value = readNumber(typed[f.id] ?? '');
    fields[f.id] = value !== null && Math.abs(value - f.answer) <= f.tolerance + 1e-9;
  }
  const choice = question.correct === null ? null : chosen === question.correct;
  return { correct: Object.values(fields).every(Boolean) && choice !== false, fields, choice };
}

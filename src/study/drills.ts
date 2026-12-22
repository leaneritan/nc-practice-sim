/**
 * Practice drills for the roadmap's Stage 1 lessons. Each drill makes small numbered questions
 * from a seed, so a question can be repeated exactly and tested. All numbers follow this
 * simulator's own conventions (see docs/nc-semantics.md):
 *   machine X/Y = G54 X/Y + work X/Y
 *   machine Z   = G54 Z + work Z + tool length (G43 H)
 * Real controls agree on the ideas; the sign of offset entries can differ between controls,
 * so the shop's own sheet always wins.
 */
export const drillIds = ['axes', 'zeros', 'offsets', 'absinc', 'measure', 'thermal', 'speeds', 'codes', 'tolerance', 'drawing'] as const;
export type DrillId = typeof drillIds[number];

/** A number to type, checked within a tolerance. */
export interface NumberField { id: string; answer: number; tolerance: number; unit: 'mm' | 'um' | 'none' | 'rpm' | 'mmmin' | 'mmin' }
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

/** 1.8 and 1.9: reading a 0.05 mm vernier caliper and a 0.01 mm micrometer, and which reading to keep. */
function measure(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['caliper', 'micrometer', 'which'] as const);
  if (variant === 'caliper') {
    const main = int(r, 3, 120), line = int(r, 1, 19);
    return q('measure', variant, seed, { main, line }, [mm('reading', main + line * 0.05, 0.0001)]);
  }
  if (variant === 'micrometer') {
    const sleeve = int(r, 0, 24), half = r() < 0.5 ? 1 : 0, thimble = int(r, 0, 49);
    return q('measure', variant, seed, { sleeve, half, thimble }, [mm('reading', sleeve + half * 0.5 + thimble * 0.01, 0.0001)]);
  }
  // 0 inside diameter (bore) → maximum; 1 groove width → minimum; 2 depth → minimum (Mitutoyo quick guide, via the roadmap)
  const what = int(r, 0, 2);
  return q('measure', variant, seed, { what }, [], ['max', 'min'], what === 0 ? 'max' : 'min');
}

/** 1.10 Thermal growth: ΔL = L × α × ΔT. α is approximate: aluminium 23, steel 11.5 (× 10⁻⁶ per °C). */
export const expansion = { aluminium: 23e-6, steel: 11.5e-6 } as const;
function thermal(seed: number): Question {
  const r = random(seed);
  const steel = r() < 0.3, length = pick(r, [100, 200, 300, 500, 1000, 2000, 3000]), delta = int(r, 2, 8);
  const growth = length * (steel ? expansion.steel : expansion.aluminium) * delta;
  return q('thermal', steel ? 'steel' : 'aluminium', seed, { length, delta }, [mm('growth', round(growth, 4), Math.max(0.002, growth * 0.03))]);
}

/** 1.11 Speeds and feeds by hand (Sandvik formulas) and the feeds this simulator writes in G-code. */
function speeds(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['rpm', 'vc', 'feed', 'mazatrol', 'tap'] as const);
  const within = (v: number, share = 0.02) => Math.max(1, Math.abs(v) * share);
  if (variant === 'rpm') {
    // Keep the answer at or below 20 000 min⁻¹, a real spindle's range (a Ø3 tool never gets 300 m/min here).
    const d = pick(r, [3, 4, 5, 6, 8, 10, 12, 16, 20]), vc = pick(r, [80, 100, 150, 200, 250, 300].filter(v => v * 1000 / (Math.PI * d) <= 20000));
    const n = vc * 1000 / (Math.PI * d);
    return q('speeds', variant, seed, { d, vc }, [{ id: 'n', answer: Math.round(n), tolerance: within(n), unit: 'rpm' }]);
  }
  if (variant === 'vc') {
    const d = pick(r, [6, 8, 10, 12, 16, 20, 50]), n = pick(r, [1000, 2000, 3000, 4000, 5000, 6000, 8000]);
    const vc = Math.PI * d * n / 1000;
    return q('speeds', variant, seed, { d, n }, [{ id: 'vc', answer: Math.round(vc), tolerance: within(vc), unit: 'mmin' }]);
  }
  if (variant === 'feed') {
    const fz = pick(r, [0.02, 0.03, 0.04, 0.05, 0.08, 0.1]), z = pick(r, [2, 3, 4]), n = pick(r, [3000, 4000, 5000, 6000, 8000, 10000]);
    const vf = fz * z * n;
    return q('speeds', variant, seed, { fz, z, n }, [{ id: 'vf', answer: Math.round(vf), tolerance: within(vf, 0.01), unit: 'mmmin' }]);
  }
  if (variant === 'mazatrol') {
    // Mazatrol FR is mm per revolution; the generated G-code uses G94, so F = rpm × FR.
    const fr = pick(r, [0.05, 0.08, 0.1, 0.12, 0.15, 0.2]), n = pick(r, [2000, 3000, 4000, 5000, 6000, 8000]);
    return q('speeds', variant, seed, { fr, n }, [{ id: 'f', answer: round(fr * n), tolerance: 0.5, unit: 'mmmin' }]);
  }
  // Tapping with G84: F = S × pitch (coarse pitches M3 0.5 … M12 1.75).
  const [size, pitch] = pick(r, [[3, 0.5], [4, 0.7], [5, 0.8], [6, 1], [8, 1.25], [10, 1.5], [12, 1.75]] as const), s = pick(r, [200, 300, 400, 500, 600]);
  return q('speeds', 'tap', seed, { size, pitch, s }, [{ id: 'f', answer: round(s * pitch), tolerance: 0.5, unit: 'mmmin' }]);
}

/** 1.12 Core G and M codes (meanings as used on Fanuc-style EIA/ISO controls and in this simulator). */
export const codeIds = ['G00', 'G01', 'G02', 'G03', 'G17', 'G28', 'G40', 'G41', 'G42', 'G43', 'G49', 'G54', 'G80', 'G81', 'G82', 'G83', 'G84', 'G90', 'G91', 'G94', 'M00', 'M01', 'M03', 'M04', 'M05', 'M06', 'M08', 'M09', 'M30'] as const;
export type CodeId = typeof codeIds[number];
function codes(seed: number): Question {
  const r = random(seed);
  const answer = pick(r, codeIds);
  const options = new Set<string>([answer]);
  // Distractors from the same letter first, so M codes compete with M codes.
  while (options.size < 4) options.add(pick(r, codeIds.filter(c => c[0] === answer[0] || r() < 0.2)));
  const choices = [...options].sort(() => r() - 0.5);
  return q('codes', r() < 0.5 ? 'meaning' : 'code', seed, {}, [], choices, answer);
}

/**
 * 1.13 General tolerances, JIS B 0405 (same values as ISO 2768-1), linear sizes.
 * Ranges: 0.5–3, over 3–6, over 6–30, over 30–120, over 120–400, over 400–1000, over 1000–2000, over 2000–4000 mm.
 */
export const toleranceRanges = [3, 6, 30, 120, 400, 1000, 2000, 4000] as const;
export const toleranceTable = {
  f: [0.05, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5, null],
  m: [0.1, 0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2],
  c: [0.2, 0.3, 0.5, 0.8, 1.2, 2, 3, 4],
  v: [null, 0.5, 1, 1.5, 2.5, 4, 6, 8],
} as const;
export type ToleranceClass = keyof typeof toleranceTable;
/** The ± value for a size and class, or null where the standard gives none. */
export function generalTolerance(size: number, cls: ToleranceClass): number | null {
  if (size < 0.5 || size > 4000) return null;
  const index = toleranceRanges.findIndex(limit => size <= limit);
  return toleranceTable[cls][index] ?? null;
}
const classes = ['f', 'm', 'c', 'v'] as const;
function tolerance(seed: number): Question {
  const r = random(seed);
  const variant = pick(r, ['range', 'plusminus', 'judge', 'notation'] as const);
  if (variant === 'notation') {
    // 0 φ20, 1 R5, 2 C0.5, 3 M6, 4 6キリ, 5 11ザグリ深さ6.5
    const mark = int(r, 0, 5);
    return q('tolerance', variant, seed, { mark }, [], ['diameter', 'radius', 'chamfer', 'thread', 'drill', 'counterbore'], ['diameter', 'radius', 'chamfer', 'thread', 'drill', 'counterbore'][mark]!);
  }
  const cls = pick(r, ['f', 'm', 'm', 'c'] as const);
  const size = pick(r, [4, 8, 12, 15, 20, 25, 30, 40, 45, 60, 80, 100, 120, 150, 200, 250, 350, 500]);
  const plus = generalTolerance(size, cls)!;
  const c = classes.indexOf(cls);
  if (variant === 'range') return q('tolerance', variant, seed, { size, c }, [mm('min', size - plus), mm('max', size + plus)]);
  if (variant === 'plusminus') return q('tolerance', variant, seed, { size, c }, [mm('plus', plus)]);
  // judge: a measured size just inside or just outside the limit
  const inside = r() < 0.5, off = inside ? plus - pick(r, [0.01, 0.02, 0.05]) * (plus > 0.1 ? 1 : 0.2) : plus + pick(r, [0.01, 0.02, 0.05]);
  const measured = round(size + (r() < 0.5 ? off : -off));
  return q('tolerance', variant, seed, { size, c, measured }, [], ['pass', 'fail'], Math.abs(measured - size) <= plus + 1e-9 ? 'pass' : 'fail');
}

/**
 * 1.13 Reading a whole drawing: a made-up practice plate (never a company drawing), drawn from the seed.
 * The plate is L × W × T with four counterbored holes for M6 socket head screws at the corners (6.6 drill,
 * Ø11 counterbore 6.5 deep, as in the JIS B 1176 reference table), two Ø8 H7 reamed holes at pitch P ± 0.02 on
 * the centre line, and k M5 tapped holes. Sizes with no tolerance use the general tolerance in the title block.
 */
export interface PracticePlate { L: number; W: number; T: number; P: number; k: 2 | 4; material: 0 | 1; finish: 0 | 1; cls: 'f' | 'm' }
export const plateMaterials = ['A5052', 'A6061'] as const;
/** Clear (白, shiro) and black (黒, kuro) anodizing: both are アルマイト (arumaito), done outside (外注 gaichū). */
export const plateFinishes = ['白アルマイト', '黒アルマイト'] as const;
/** H7 for Ø8 (over 6 up to 10 mm): +0.015 / 0 (ISO 286 / JIS B 0401). */
export const H7_8 = { upper: 0.015, lower: 0 } as const;
export function practicePlate(question: Question): PracticePlate {
  const p = question.p;
  return { L: p.L!, W: p.W!, T: p.T!, P: p.P!, k: p.k === 4 ? 4 : 2, material: p.material ? 1 : 0, finish: p.finish ? 1 : 0, cls: p.cls ? 'm' : 'f' };
}
/** Hole centres in work coordinates (origin at the lower-left corner of the top view). */
export function plateHoles(plate: PracticePlate) {
  const { L, W, P, k } = plate, e = 10;
  return {
    counterbores: [[e, e], [L - e, e], [L - e, W - e], [e, W - e]] as [number, number][],
    reamed: [[L / 2 - P / 2, W / 2], [L / 2 + P / 2, W / 2]] as [number, number][],
    taps: (k === 4 ? [[L / 2 - 10, W / 2 - 15], [L / 2 + 10, W / 2 - 15], [L / 2 - 10, W / 2 + 15], [L / 2 + 10, W / 2 + 15]] : [[L / 2, W / 2 - 15], [L / 2, W / 2 + 15]]) as [number, number][],
    edge: e,
  };
}
function drawing(seed: number): Question {
  const r = random(seed);
  const L = pick(r, [80, 100, 120]), W = pick(r, [50, 60]), T = pick(r, [10, 12, 15]), P = pick(r, [40, 50].filter(v => v <= L - 30));
  const k = pick(r, [2, 4] as const), material = int(r, 0, 1), finish = int(r, 0, 1), cls = r() < 0.75 ? 1 : 0;
  const p = { L, W, T, P, k, material, finish, cls };
  const general = (size: number) => generalTolerance(size, cls ? 'm' : 'f')!;
  const variant = pick(r, ['material', 'finish', 'length', 'thickness', 'pitch', 'fit', 'counterbore', 'count', 'spacing', 'projection'] as const);
  switch (variant) {
    case 'material': return q('drawing', variant, seed, p, [], ['A5052', 'A6061', 'S45C', 'SUS304'], plateMaterials[material]!);
    case 'finish': return q('drawing', variant, seed, p, [], ['clear', 'black', 'paint', 'none'], finish ? 'black' : 'clear');
    case 'length': return q('drawing', variant, seed, p, [mm('min', L - general(L)), mm('max', L + general(L))]);
    case 'thickness': return q('drawing', variant, seed, p, [mm('min', T - general(T)), mm('max', T + general(T))]);
    case 'pitch': return q('drawing', variant, seed, p, [mm('min', P - 0.02), mm('max', P + 0.02)]);
    case 'fit': return q('drawing', variant, seed, p, [mm('min', 8 + H7_8.lower), mm('max', 8 + H7_8.upper)]);
    case 'counterbore': return q('drawing', variant, seed, p, [mm('drill', 6.6), mm('dia', 11), mm('depth', 6.5)]);
    case 'count': return q('drawing', variant, seed, p, [{ id: 'holes', answer: 6 + k, tolerance: 0, unit: 'none' }]);
    case 'spacing': return q('drawing', variant, seed, p, [mm('x', L - 20), mm('y', W - 20)]);
    default: return q('drawing', 'projection', seed, p, [], ['third', 'first'], 'third');
  }
}

const generators: Record<DrillId, (seed: number) => Question> = { axes, zeros, offsets, absinc, measure, thermal, speeds, codes, tolerance, drawing };
export function makeQuestion(drill: DrillId, seed: number): Question { return generators[drill](seed); }
/** A round of questions with different variants where possible. */
export function makeRound(drill: DrillId, seed: number, size = 5): Question[] {
  const out: Question[] = [];
  for (let i = 0; out.length < size && i < size * 20; i++) {
    const question = makeQuestion(drill, (seed + i * 7919) >>> 0);
    const repeats = out.filter(o => o.variant === question.variant).length;
    if (repeats < Math.ceil(size / 4)) out.push(question);
  }
  // Drills with only one or two kinds of question fill the rest without the variety rule.
  for (let i = 0; out.length < size; i++) out.push(makeQuestion(drill, (seed + 104729 + i * 7919) >>> 0));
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

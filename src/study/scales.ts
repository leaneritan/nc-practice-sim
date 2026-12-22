/**
 * Geometry for the caliper and micrometer pictures in the measuring drill. Pure functions, so the
 * pictures can be tested without a browser. Distances are in mm along the scale.
 *
 * Caliper: a 0.05 mm vernier has 20 divisions over 39 mm (each 1.95 mm), so vernier line k sits at
 * reading + 1.95 k and lines up with a main-scale line exactly when k = the 0.05 mm count.
 * Micrometer: 0.5 mm spindle pitch, 50 thimble divisions of 0.01 mm. The thimble edge sits at the reading.
 */
export const VERNIER_STEP = 1.95;
export const VERNIER_LINES = 20;

export interface Tick { at: number; size: 'small' | 'medium' | 'large'; label?: string }

/** Main-scale ticks (every mm) between from and to; numbers every 10 mm are written in cm, as on a real caliper. */
export function caliperMain(from: number, to: number): Tick[] {
  const out: Tick[] = [];
  for (let mm = Math.max(0, Math.ceil(from)); mm <= Math.floor(to); mm++) {
    const size = mm % 10 === 0 ? 'large' : mm % 5 === 0 ? 'medium' : 'small';
    out.push(mm % 10 === 0 ? { at: mm, size, label: String(mm / 10) } : { at: mm, size });
  }
  return out;
}

/** Vernier ticks for a reading; numbers 0–10 every second line count tenths of a millimetre. */
export function caliperVernier(reading: number): Tick[] {
  const out: Tick[] = [];
  for (let k = 0; k <= VERNIER_LINES; k++) {
    const at = reading + k * VERNIER_STEP;
    out.push(k % 2 === 0 ? { at, size: k % 10 === 0 ? 'large' : 'medium', label: String(k / 2) } : { at, size: 'small' });
  }
  return out;
}

/** The vernier line that lines up best with a main-scale line (the line a reader should find). */
export function alignedVernierLine(reading: number): number {
  let best = 0, bestGap = Infinity;
  for (let k = 0; k <= VERNIER_LINES; k++) {
    const at = reading + k * VERNIER_STEP, gap = Math.abs(at - Math.round(at));
    if (gap < bestGap - 1e-9) { best = k; bestGap = gap; }
  }
  return best;
}

/** Sleeve ticks left of the thimble edge: whole mm above the line, half mm below. */
export function micrometerSleeve(reading: number, length = 25): Tick[] {
  const out: Tick[] = [];
  for (let half = 0; half <= length * 2; half++) {
    const at = half / 2;
    if (at > reading + 1e-9) break;
    if (half % 2 === 0) out.push(half % 10 === 0 ? { at, size: 'large', label: String(at) } : { at, size: 'medium' });
    else out.push({ at, size: 'small' });
  }
  return out;
}

/** Thimble lines near the index line: offset counts divisions above (+) or below (−) the sleeve line. */
export function micrometerThimble(thimble: number, reach = 9): { offset: number; value: number; size: Tick['size']; label?: string }[] {
  const out: { offset: number; value: number; size: Tick['size']; label?: string }[] = [];
  for (let offset = -reach; offset <= reach; offset++) {
    const value = ((thimble + offset) % 50 + 50) % 50;
    const size = value % 5 === 0 ? (value % 10 === 0 ? 'large' : 'medium') : 'small';
    out.push(value % 5 === 0 ? { offset, value, size, label: String(value) } : { offset, value, size });
  }
  return out;
}

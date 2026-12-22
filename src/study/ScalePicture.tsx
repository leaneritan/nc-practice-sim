import { caliperMain, caliperVernier, micrometerSleeve, micrometerThimble, VERNIER_LINES, VERNIER_STEP } from './scales';

const tick = { small: 10, medium: 16, large: 24 } as const;

/** A 0.05 mm vernier caliper scale, drawn from the reading. Wide on purpose: it scrolls sideways on a phone. */
export function CaliperPicture({ reading, label }: { reading: number; label: string }) {
  const px = 22, from = Math.floor(reading) - 6, to = from + 52, x = (mm: number) => (mm - from) * px + 10;
  const vernierEnd = reading + VERNIER_LINES * VERNIER_STEP;
  return <div className="scale-picture"><svg viewBox={`0 0 ${(to - from) * px + 20} 190`} role="img" aria-label={label}>
    <rect x="0" y="20" width={(to - from) * px + 20} height="66" className="scale-beam" />
    {caliperMain(from, to).map(t => <g key={t.at}>
      <line x1={x(t.at)} x2={x(t.at)} y1={86 - tick[t.size]} y2={86} className="scale-line" />
      {t.label && <text x={x(t.at)} y={50} textAnchor="middle" className="scale-number">{t.label}</text>}
    </g>)}
    <rect x={x(reading) - 30} y="86" width={(vernierEnd - reading) * px + 60} height="80" className="scale-slider" />
    {caliperVernier(reading).map((t, k) => <g key={k}>
      <line x1={x(t.at)} x2={x(t.at)} y1={86} y2={86 + tick[t.size]} className="scale-line" />
      {t.label && <text x={x(t.at)} y={132} textAnchor="middle" className="scale-number small">{t.label}</text>}
    </g>)}
    <text x={x(vernierEnd) + 4} y={158} textAnchor="end" className="scale-number small">0.05 mm</text>
  </svg></div>;
}

/** An outside micrometer seen from the front: sleeve on the left, thimble on the right. */
export function MicrometerPicture({ reading, thimble, label }: { reading: number; thimble: number; label: string }) {
  const px = 22, line = 100, edge = 20 + reading * px, step = 9, width = 25 * px + 260;
  return <div className="scale-picture"><svg viewBox={`0 0 ${width} 200`} role="img" aria-label={label}>
    <rect x="0" y="62" width={edge} height="76" className="scale-beam" />
    <line x1="0" x2={edge} y1={line} y2={line} className="scale-line" />
    {micrometerSleeve(reading).map(t => {
      const tx = 20 + t.at * px, up = t.size !== 'small';
      return <g key={t.at}>
        <line x1={tx} x2={tx} y1={up ? line - tick[t.size] : line} y2={up ? line : line + tick.medium} className="scale-line" />
        {t.label && <text x={tx} y={line - 30} textAnchor="middle" className="scale-number">{t.label}</text>}
      </g>;
    })}
    <rect x={edge} y="20" width="220" height="160" rx="10" className="scale-slider" />
    <clipPath id="thimble-window"><rect x={edge} y="22" width="220" height="156" /></clipPath>
    <g clipPath="url(#thimble-window)">
      {micrometerThimble(thimble).map(t => {
        const y = line - t.offset * step;
        return <g key={t.offset}>
          <line x1={edge} x2={edge + tick[t.size] + 6} y1={y} y2={y} className="scale-line" />
          {t.label && <text x={edge + 40} y={y + 5} className="scale-number small">{t.label}</text>}
        </g>;
      })}
    </g>
  </svg></div>;
}

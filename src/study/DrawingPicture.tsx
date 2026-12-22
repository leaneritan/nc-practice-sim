import type { PracticePlate } from './drills';
import { plateFinishes, plateHoles, plateMaterials } from './drills';

/**
 * A made-up practice plate drawn like a simple Japanese part drawing: top view with hole notes and sizes,
 * front view below it (third-angle projection), and a title block. The drawing text stays Japanese in both
 * languages, because real drawings in the shop are Japanese.
 */
export function DrawingPicture({ plate, label }: { plate: PracticePlate; label: string }) {
  const { L, W, T, P, k } = plate, holes = plateHoles(plate);
  const s = Math.min(460 / L, 250 / W), ox = 110, oy = 90;
  const X = (x: number) => ox + x * s, Y = (y: number) => oy + (W - y) * s; // y up, like a drawing
  const frontTop = oy + W * s + 70, Tf = Math.max(T * s, 30);
  const dim = (x1: number, y1: number, x2: number, y2: number, text: string, side: 'above' | 'right' = 'above') => {
    const horizontal = y1 === y2;
    return <g className="dwg-dim">
      <line x1={x1} y1={y1} x2={x2} y2={y2} markerStart="url(#dwg-arrow)" markerEnd="url(#dwg-arrow)" />
      {horizontal ? <text x={(x1 + x2) / 2} y={y1 - 5} textAnchor="middle">{text}</text>
        : <text x={x1 + (side === 'right' ? 6 : -6)} y={(y1 + y2) / 2} textAnchor={side === 'right' ? 'start' : 'end'} dominantBaseline="middle">{text}</text>}
    </g>;
  };
  const ext = (x1: number, y1: number, x2: number, y2: number) => <line className="dwg-thin" x1={x1} y1={y1} x2={x2} y2={y2} />;
  const titleX = 620, titleY = 400;
  return <div className="scale-picture drawing-picture"><svg viewBox="0 0 900 560" role="img" aria-label={label}>
    <defs><marker id="dwg-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9 z" className="dwg-arrowhead" /></marker></defs>
    {/* Top view */}
    <rect className="dwg-outline" x={X(0)} y={Y(W)} width={L * s} height={W * s} />
    {holes.counterbores.map(([x, y], i) => <g key={`c${i}`}><circle className="dwg-outline" cx={X(x)} cy={Y(y)} r={5.5 * s} /><circle className="dwg-outline" cx={X(x)} cy={Y(y)} r={3.3 * s} /></g>)}
    {holes.reamed.map(([x, y], i) => <g key={`r${i}`}><circle className="dwg-outline" cx={X(x)} cy={Y(y)} r={4 * s} />
      <line className="dwg-centre" x1={X(x) - 7 * s} x2={X(x) + 7 * s} y1={Y(y)} y2={Y(y)} /><line className="dwg-centre" x1={X(x)} x2={X(x)} y1={Y(y) - 7 * s} y2={Y(y) + 7 * s} /></g>)}
    {holes.taps.map(([x, y], i) => <g key={`t${i}`}><circle className="dwg-outline" cx={X(x)} cy={Y(y)} r={2.1 * s} /><circle className="dwg-thin" cx={X(x)} cy={Y(y)} r={2.5 * s} strokeDasharray="12 4" /></g>)}
    {/* Overall sizes and pitches */}
    {ext(X(0), Y(0) + 4, X(0), Y(0) + 42)}{ext(X(L), Y(0) + 4, X(L), Y(0) + 42)}
    {dim(X(0), Y(0) + 36, X(L), Y(0) + 36, String(L))}
    {ext(X(L) + 4, Y(0), X(L) + 60, Y(0))}{ext(X(L) + 4, Y(W), X(L) + 60, Y(W))}
    {dim(X(L) + 54, Y(W), X(L) + 54, Y(0), String(W), 'right')}
    {ext(X(holes.edge), Y(W) - 4, X(holes.edge), Y(W) - 44)}{ext(X(L - holes.edge), Y(W) - 4, X(L - holes.edge), Y(W) - 44)}
    {dim(X(holes.edge), Y(W) - 38, X(L - holes.edge), Y(W) - 38, String(L - 20))}
    {ext(X(0) - 4, Y(holes.edge), X(0) - 48, Y(holes.edge))}{ext(X(0) - 4, Y(W - holes.edge), X(0) - 48, Y(W - holes.edge))}
    {dim(X(0) - 42, Y(W - holes.edge), X(0) - 42, Y(holes.edge), String(W - 20))}
    {dim(X(L / 2 - P / 2), Y(W / 2) + 6 * s + 14, X(L / 2 + P / 2), Y(W / 2) + 6 * s + 14, `${P}±0.02`)}
    {/* Hole notes with leaders */}
    <g className="dwg-note">
      <line className="dwg-thin" x1={X(holes.counterbores[2]![0]) + 4 * s} y1={Y(holes.counterbores[2]![1]) - 4 * s} x2={X(L) + 20} y2={Y(W) - 60} />
      <text x={X(L) + 22} y={Y(W) - 64}>4-6.6キリ 11ザグリ深さ6.5</text>
      <line className="dwg-thin" x1={X(holes.reamed[1]![0]) + 3 * s} y1={Y(holes.reamed[1]![1]) - 3 * s} x2={X(L) + 20} y2={Y(W / 2) - 30} />
      <text x={X(L) + 22} y={Y(W / 2) - 34}>2-φ8H7 リーマ 貫通</text>
      <line className="dwg-thin" x1={X(holes.taps[0]![0]) + 2 * s} y1={Y(holes.taps[0]![1]) + 2 * s} x2={X(L) + 20} y2={Y(0) - 8} />
      <text x={X(L) + 22} y={Y(0) - 12}>{k}-M5 貫通</text>
    </g>
    {/* Front view, below the top view (third-angle projection) */}
    <rect className="dwg-outline" x={X(0)} y={frontTop} width={L * s} height={Tf} />
    {holes.counterbores.slice(0, 2).map(([x], i) => <g key={`h${i}`} className="dwg-hidden">
      <line x1={X(x) - 5.5 * s} x2={X(x) - 5.5 * s} y1={frontTop} y2={frontTop + Tf * 6.5 / T} />
      <line x1={X(x) + 5.5 * s} x2={X(x) + 5.5 * s} y1={frontTop} y2={frontTop + Tf * 6.5 / T} />
      <line x1={X(x) - 3.3 * s} x2={X(x) - 3.3 * s} y1={frontTop + Tf * 6.5 / T} y2={frontTop + Tf} />
      <line x1={X(x) + 3.3 * s} x2={X(x) + 3.3 * s} y1={frontTop + Tf * 6.5 / T} y2={frontTop + Tf} />
      <line x1={X(x) - 5.5 * s} x2={X(x) + 5.5 * s} y1={frontTop + Tf * 6.5 / T} y2={frontTop + Tf * 6.5 / T} />
    </g>)}
    {holes.reamed.map(([x], i) => <g key={`rh${i}`} className="dwg-hidden">
      <line x1={X(x) - 4 * s} x2={X(x) - 4 * s} y1={frontTop} y2={frontTop + Tf} />
      <line x1={X(x) + 4 * s} x2={X(x) + 4 * s} y1={frontTop} y2={frontTop + Tf} />
    </g>)}
    {ext(X(0) - 4, frontTop, X(0) - 48, frontTop)}{ext(X(0) - 4, frontTop + Tf, X(0) - 48, frontTop + Tf)}
    {dim(X(0) - 42, frontTop, X(0) - 42, frontTop + Tf, String(T))}
    <text className="dwg-small" x={X(0)} y={frontTop + Tf + 30}>指示なき角部はC0.5</text>
    {/* Title block */}
    <g className="dwg-title">
      <rect x={titleX} y={titleY} width="270" height="150" />
      {[30, 60, 90, 120].map(dy => <line key={dy} x1={titleX} x2={titleX + 270} y1={titleY + dy} y2={titleY + dy} />)}
      <line x1={titleX + 90} x2={titleX + 90} y1={titleY} y2={titleY + 120} />
      {[['品名', '練習プレート'], ['材質', plateMaterials[plate.material]], ['表面処理', plateFinishes[plate.finish]], ['普通公差', `JIS B 0405-${plate.cls}`]].map(([k1, v], i) =>
        <g key={k1}><text x={titleX + 8} y={titleY + 21 + i * 30}>{k1}</text><text x={titleX + 98} y={titleY + 21 + i * 30}>{v}</text></g>)}
      <text x={titleX + 8} y={titleY + 141}>単位 mm</text>
      {/* Third-angle symbol: the truncated cone narrows toward the circles on its right */}
      <g transform={`translate(${titleX + 150}, ${titleY + 125})`} className="dwg-symbol">
        <path d="M0,-10 L30,-5 L30,5 L0,10 Z" />
        <circle cx="52" cy="0" r="10" /><circle cx="52" cy="0" r="5" />
      </g>
    </g>
  </svg></div>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { useAppStore } from '../store';
import { preStartCheck } from '../nc/precheck';
import type { Controls } from '../nc/machine';
import type { Vec3 } from '../nc';
import type { ToolData } from '../setup';

const show = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n).toFixed(3).replace('-', '−');

/** The checklist shown before a new MEMORY run. Start stays disabled until both hand checks are ticked. */
export function PreStartCheck({ source, tools, workName, workZero, controls, onControls, onStart, onCancel }: {
  source: string; tools: ToolData[]; workName: string; workZero: Vec3;
  controls: Controls; onControls: (changes: Partial<Controls>) => void; onStart: () => void; onCancel: () => void;
}) {
  const { t } = useI18n(), c = t.precheck;
  const always = useAppStore(s => s.preStartCheck), setAlways = useAppStore(s => s.setPreStartCheck), strict = useAppStore(s => s.strictDecimals);
  const report = useMemo(() => preStartCheck(source, tools.map(tool => tool.pocket), strict), [source, tools, strict]);
  const [zero, setZero] = useState(false), [area, setArea] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', escape); return () => window.removeEventListener('keydown', escape);
  }, [onCancel]);
  const problems = [
    ...(report.parseError ? [c.parseError] : []),
    ...report.unknownTools.map(c.unknownTool),
    ...report.hMismatch.map(m => c.hMismatch(m.line, m.tool, m.h)),
    ...(report.noLengthOffset ? [c.noLength] : []),
    ...(report.decimalWarnings ? [c.decimals(report.decimalWarnings)] : []),
  ];
  return <div className="precheck-backdrop">
    <section className="precheck panel" role="dialog" aria-modal="true" aria-labelledby="precheck-title">
      <h2 id="precheck-title" ref={heading} tabIndex={-1}>{c.title}</h2>
      <p className="hint">{c.intro}</p>
      <h3>{c.workZero}</h3>
      <p>{c.workZeroValue(workName, show(workZero.x), show(workZero.y), show(workZero.z))}</p>
      <label className="precheck-tick"><input type="checkbox" checked={zero} onChange={e => setZero(e.target.checked)} />{c.workZeroTick}</label>
      <h3>{c.tools}</h3>
      {report.tools.length ? <div className="lesson-table"><table><thead><tr><th>{c.tool}</th><th>{c.type}</th><th>{c.diameter}</th><th>{c.length}</th></tr></thead>
        <tbody>{report.tools.map(n => { const tool = tools.find(item => item.pocket === n);
          return <tr key={n}><th>T{n}</th><td>{tool ? t.panel.kinds[tool.kind] : '—'}</td><td>{tool?.actual ?? '—'}</td><td>{tool?.length ?? '—'}</td></tr>; })}</tbody></table></div>
        : <p>{c.noTools}</p>}
      {problems.length ? <ul className="precheck-problems" aria-label={t.panel.screens.ALARM}>{problems.map((text, i) => <li key={i}>{text}</li>)}</ul> : <p className="precheck-ok">{c.allClear}</p>}
      <h3>{c.firstRun}</h3>
      <p>{c.singleBlock}: {controls.singleBlock ? c.on : c.off} · {c.rapid}: {controls.rapid}%</p>
      <div className="lesson-actions">
        <button className="secondary" disabled={controls.singleBlock} onClick={() => onControls({ singleBlock: true })}>{c.singleBlockOn}</button>
        <button className="secondary" disabled={controls.rapid === 25} onClick={() => onControls({ rapid: 25 })}>{c.rapidLow}</button>
      </div>
      <p className="hint">{c.firstRunHint}</p>
      <label className="precheck-tick"><input type="checkbox" checked={area} onChange={e => setArea(e.target.checked)} />{c.areaTick}</label>
      <div className="lesson-actions precheck-actions">
        <button className="start-key" disabled={!zero || !area} onClick={onStart}>{c.start}</button>
        <button onClick={onCancel}>{c.cancel}</button>
      </div>
      <label className="precheck-always"><input type="checkbox" checked={always} onChange={e => setAlways(e.target.checked)} />{c.always}</label>
    </section>
  </div>;
}

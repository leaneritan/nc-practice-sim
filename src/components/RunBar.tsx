import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import type { Machine } from '../nc/machine';
import type { Vec3 } from '../nc';
import { cycleKeys } from './ControlPanel';

/** The narrow-screen width at which the run bar appears (the same width where the panel drops below the screen). */
export const RUN_BAR_QUERY = '(max-width: 650px)';

/** True on a phone-width screen. Without matchMedia (tests, old browsers) the bar stays off. */
export function useNarrowScreen(query = RUN_BAR_QUERY) {
  const supported = typeof window !== 'undefined' && typeof window.matchMedia === 'function';
  const [narrow, setNarrow] = useState(() => supported && window.matchMedia(query).matches);
  useEffect(() => {
    if (!supported) return;
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, [query, supported]);
  return narrow;
}

const show = (value: number) => (Object.is(value, -0) ? 0 : value).toFixed(3);

/**
 * On a phone the control panel sits far below the machine screen. This bar stays at the bottom of the screen with the
 * work position and the three cycle keys, so you can press CYCLE START and watch POSITION without scrolling.
 * It calls the same handlers as the panel (including the pre-start checklist) and uses the same enabled rules.
 */
export function RunBar({ machine, work, start, hold, reset, emergency }: {
  machine: Machine; work: Vec3; start: () => void; hold: () => void; reset: () => void; emergency: () => void;
}) {
  const { t } = useI18n();
  const keys = cycleKeys(machine);
  return <section className="run-bar" aria-label={t.panel.runBar}>
    <p className="run-bar-status">
      <strong>{t.panel.modes[machine.mode]} · {t.panel.status[machine.status]}</strong>
      <span>X {show(work.x)} · Y {show(work.y)} · Z {show(work.z)}</span>
    </p>
    <div className="run-bar-keys">
      <button className="start-key" disabled={!keys.start} onClick={start}>{t.panel.cycleStart}</button>
      <button className="hold-key" disabled={!keys.hold} onClick={hold}>{t.panel.feedHold}</button>
      <button className="reset-key" disabled={!keys.reset} onClick={reset}>{t.panel.reset}</button>
      <button className="estop-key" aria-pressed={!!machine.emergency} onClick={emergency}>{t.panel.emergencyStop}</button>
      <a href="#operator-panel" className="run-bar-link">{t.panel.runBarPanel}</a>
    </div>
  </section>;
}

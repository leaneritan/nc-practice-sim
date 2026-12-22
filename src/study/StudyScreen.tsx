import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { daysBetween, jobStart, localDate, nextLesson, planStart, practice, stageOneIds, weekFor } from './plan';
import type { Practice, StageOneId } from './plan';
import { useStudy } from './store';
import { countDue } from './srs';
import { Cards } from './Cards';
import { Words } from './Words';
import { Drills } from './Drills';
import { Backup } from './Backup';
import type { DrillId } from './drills';
import type { VocabGroup } from './vocab';

export type StudyTab = 'today' | 'drills' | 'cards' | 'words' | 'backup';

/** One button that opens the place on this site where a lesson is practised. */
export function PracticeButton({ item, onPractice }: { item: Practice; onPractice: (item: Practice) => void }) {
  const { t } = useI18n(), s = t.study;
  const label = item.kind === 'drill' ? s.openDrill(s.drills.items[item.drill].title)
    : item.kind === 'cards' ? s.openCards(s.groups[item.group])
    : item.kind === 'lesson' ? s.openLesson(t.lessons.items[item.lesson].title)
    : item.kind === 'guide' ? s.openGuide(t.guide.chapters[item.chapter])
    : item.mode ? s.withMode(t.panel.screens[item.screen], s.modes[item.mode]) : s.openScreen(t.panel.screens[item.screen]);
  return <button type="button" className="secondary" onClick={() => onPractice(item)}>{label}</button>;
}

function LessonRow({ id, today, onPractice }: { id: StageOneId; today: string; onPractice: (item: Practice) => void }) {
  const { t } = useI18n(), s = t.study;
  const done = useStudy(state => state.done[id]), setDone = useStudy(state => state.setDone);
  const text = s.lessons[id];
  return <li className={done ? 'study-lesson done' : 'study-lesson'}>
    <label className="study-tick"><input type="checkbox" checked={!!done} onChange={event => setDone(id, event.target.checked ? today : null)} />
      <span className="sr-only">{s.tick}: </span><strong>{text.title}</strong></label>
    {done && <small className="hint">{s.doneOn(done)}</small>}
    <p>{text.practise}</p>
    {practice[id].length > 0 && <div className="lesson-actions" role="group" aria-label={`${s.practiseHere}: ${text.title}`}>
      {practice[id].map((item, i) => <PracticeButton key={i} item={item} onPractice={onPractice} />)}
    </div>}
  </li>;
}

export default function StudyScreen({ onClose, onPractice, now }: { onClose: () => void; onPractice: (item: Practice) => void; now?: Date }) {
  const { t } = useI18n(), s = t.study;
  const done = useStudy(state => state.done), cards = useStudy(state => state.cards), lastBackup = useStudy(state => state.lastBackup);
  const heading = useRef<HTMLHeadingElement>(null);
  const [tab, setTab] = useState<StudyTab>('today'), [group, setGroup] = useState<VocabGroup | null>(null);
  const [drill, setDrill] = useState<DrillId | null>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  // Word cards open inside the hub; everything else leaves it for the simulator, a lesson or the guide.
  const practise = (item: Practice) => {
    if (item.kind === 'cards') { setGroup(item.group); setTab('cards'); }
    else if (item.kind === 'drill') { setDrill(item.drill); setTab('drills'); }
    else onPractice(item);
  };
  const today = localDate(now), week = weekFor(today), next = nextLesson(done);
  const count = stageOneIds.filter(id => done[id]).length;
  return <section className="study panel" aria-label={s.title}>
    <div className="result-heading"><h2 ref={heading} tabIndex={-1}>{s.title}</h2>
      <div className="lesson-actions"><button onClick={onClose}>{s.back}</button></div></div>
    <p>{s.intro}</p>
    <div className="lesson-actions study-tabs" role="group" aria-label={s.title}>
      {(['today', 'drills', 'cards', 'words', 'backup'] as const).map(id => <button key={id} aria-pressed={tab === id} onClick={() => { setTab(id); if (id === 'drills') setDrill(null); }}>{s.tabs[id]}</button>)}
    </div>
    {tab === 'drills' && <Drills drill={drill} onDrill={setDrill} />}
    {tab === 'cards' && <Cards group={group} onGroup={setGroup} now={now} />}
    {tab === 'words' && <Words />}
    {tab === 'backup' && <Backup now={now} />}
    {tab === 'today' && <>
    <div className="study-grid">
      <section className="study-card" aria-labelledby="study-today">
        <h3 id="study-today">{s.today} · <time dateTime={today}>{today}</time></h3>
        <p className="study-big">{s.daysLeft(daysBetween(today, jobStart))}</p>
        <p>{s.countDone(count, stageOneIds.length)}</p>
        <progress max={stageOneIds.length} value={count} aria-label={s.countDone(count, stageOneIds.length)} />
        <p>{s.cards.due(countDue(cards, today))}</p>
        <button className="secondary" onClick={() => { setGroup(null); setTab('cards'); }}>{s.cards.review}</button>
        <p className="hint">{lastBackup ? s.backup.reminder(daysBetween(lastBackup, today)) || s.backup.last(lastBackup) : s.backup.never}</p>
      </section>
      <section className="study-card" aria-labelledby="study-week">
        <h3 id="study-week">{s.thisWeek}</h3>
        {week ? <><p><strong>{s.weekOf(week.start)}</strong> · {s.weeks[week.id]}</p>
          {week.lessons.length > 0 && <ul>{week.lessons.map(id => <li key={id}>{done[id] ? '✓ ' : ''}{s.lessons[id].title}</li>)}</ul>}
          {week.practice.length > 0 && <div className="lesson-actions">{week.practice.map((item, i) => <PracticeButton key={i} item={item} onPractice={practise} />)}</div>}
        </> : <p>{daysBetween(today, planStart) > 0 ? s.beforePlan : s.afterPlan}</p>}
        <p className="hint">{s.behind}</p>
      </section>
      <section className="study-card" aria-labelledby="study-next">
        <h3 id="study-next">{s.next}</h3>
        {next ? <><p><strong>{s.lessons[next].title}</strong></p><p>{s.lessons[next].practise}</p>
          {practice[next].length ? <div className="lesson-actions">{practice[next].map((item, i) => <PracticeButton key={i} item={item} onPractice={practise} />)}</div> : <p className="hint">{s.chatOnly}</p>}
        </> : <p>{s.allDone}</p>}
      </section>
    </div>
    <h3>{s.stageOne}</h3>
    <ol className="study-lessons" aria-label={s.stageOne}>{stageOneIds.map(id => <LessonRow key={id} id={id} today={today} onPractice={practise} />)}</ol>
    </>}
  </section>;
}

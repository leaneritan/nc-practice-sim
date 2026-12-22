import { useEffect, useRef, useState } from 'react';
import { useI18n } from '../i18n';
import { check, drillIds, makeRound, practicePlate } from './drills';
import type { DrillId, Question, Result } from './drills';
import { fmt, hasPicture } from './drillMessages';
import { CaliperPicture, MicrometerPicture } from './ScalePicture';
import { DrawingPicture } from './DrawingPicture';
import { localDate } from './plan';
import { useStudy } from './store';

type Confidence = 'sure' | 'unsure' | null;
interface Answered { result: Result; confidence: Confidence }

function Session({ drill, onDone }: { drill: DrillId; onDone: () => void }) {
  const { t } = useI18n(), d = t.study.drills, text = d.items[drill];
  const record = useStudy(s => s.recordDrill);
  const [round, setRound] = useState<Question[]>(() => makeRound(drill, Math.floor(Math.random() * 2 ** 31)));
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [chosen, setChosen] = useState<string | null>(null);
  const [confidence, setConfidence] = useState<Confidence>(null);
  const [answers, setAnswers] = useState<Answered[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const question = round[index];
  const answered = answers[index];
  const finished = index >= round.length;
  useEffect(() => { heading.current?.focus(); }, [index, finished]);
  const reset = () => { setTyped({}); setChosen(null); setConfidence(null); };
  if (finished) {
    const correct = answers.filter(a => a.result.correct).length;
    const confidentWrong = answers.filter(a => !a.result.correct && a.confidence === 'sure').length;
    return <section className="drill" aria-label={text.title}>
      <h4 ref={heading} tabIndex={-1}>{text.title} · {d.score(correct, round.length)}</h4>
      {confidentWrong > 0 && <p className="decimal-warning">{d.confidentWrong(confidentWrong)}</p>}
      <div className="lesson-actions">
        <button className="primary" onClick={() => { setRound(makeRound(drill, Math.floor(Math.random() * 2 ** 31))); setAnswers([]); setIndex(0); reset(); }}>{d.again}</button>
        <button onClick={onDone}>{d.back}</button>
      </div>
    </section>;
  }
  if (!question) return null;
  const label = (id: string) => text.choice?.(question, id) ?? d.choices[id as keyof typeof d.choices] ?? id;
  const ready = question.fields.every(f => (typed[f.id] ?? '').trim()) && (question.correct === null || chosen !== null);
  function submit() {
    if (!question || !ready) return;
    const result = check(question, typed, chosen);
    const next = [...answers]; next[index] = { result, confidence };
    setAnswers(next);
    if (next.length === round.length && next.every(Boolean)) record(drill, next.filter(a => a.result.correct).length, round.length, localDate());
  }
  return <section className="drill" aria-label={text.title}>
    <h4 ref={heading} tabIndex={-1}>{text.title} · {d.question(index + 1, round.length)}</h4>
    <p className="drill-prompt">{text.prompt(question)}</p>
    {question.drill === 'drawing' && <DrawingPicture plate={practicePlate(question)} label={text.picture?.(question) ?? ''} />}
    {hasPicture(question) && question.drill === 'measure' && (question.variant === 'caliper'
      ? <CaliperPicture reading={question.p.main! + question.p.line! * 0.05} label={text.picture?.(question) ?? ''} />
      : <MicrometerPicture reading={question.p.sleeve! + question.p.half! * 0.5 + question.p.thimble! * 0.01} thimble={question.p.thimble!} label={text.picture?.(question) ?? ''} />)}
    <form onSubmit={event => { event.preventDefault(); if (!answered) submit(); }}>
      {question.correct !== null && <fieldset className="drill-choices" disabled={!!answered}>
        <legend>{d.chooseOne}</legend>
        {question.choices.map(id => <label key={id} className={answered && id === question.correct ? 'right' : answered && id === chosen ? 'wrong' : undefined}>
          <input type="radio" name="choice" value={id} checked={chosen === id} onChange={() => setChosen(id)} />{label(id)}</label>)}
      </fieldset>}
      {question.fields.length > 0 && <div className="drill-fields">{question.fields.map(f => <label key={f.id}>
        <span>{text.field(question, f.id)}</span>
        <input inputMode="decimal" autoComplete="off" value={typed[f.id] ?? ''} disabled={!!answered} aria-invalid={answered ? !answered.result.fields[f.id] : undefined}
          onChange={e => setTyped({ ...typed, [f.id]: e.target.value })} />
        {answered && !answered.result.fields[f.id] && <small>{d.answer}: {fmt(f.answer)}</small>}
      </label>)}</div>}
      <fieldset className="drill-confidence" disabled={!!answered}>
        <legend>{d.confidence}</legend>
        {(['sure', 'unsure'] as const).map(c => <label key={c}><input type="radio" name="confidence" checked={confidence === c} onChange={() => setConfidence(c)} />{d[c]}</label>)}
      </fieldset>
      {!answered && <button className="primary" type="submit" disabled={!ready}>{d.check}</button>}
    </form>
    {answered && <div className={answered.result.correct ? 'drill-result right' : 'drill-result wrong'} role="status">
      <strong>{answered.result.correct ? d.correct : d.wrong}</strong>
      {question.correct !== null && !answered.result.choice && <p>{d.answer}: {label(question.correct)}</p>}
      <p>{text.explain(question)}</p>
      <button className="primary" onClick={() => { setIndex(index + 1); reset(); }}>{index + 1 < round.length ? d.next : d.finish}</button>
    </div>}
  </section>;
}

/** The list of drills, or one running drill. */
export function Drills({ drill, onDrill }: { drill: DrillId | null; onDrill: (drill: DrillId | null) => void }) {
  const { t } = useI18n(), d = t.study.drills;
  const stats = useStudy(s => s.drills);
  if (drill) return <Session key={drill} drill={drill} onDone={() => onDrill(null)} />;
  return <section aria-label={d.title}>
    <p>{d.intro}</p>
    <ul className="drill-list">{drillIds.map(id => {
      const s = stats[id];
      return <li key={id}><div><strong>{d.items[id].title}</strong><small>{d.lessonRef(d.items[id].lesson)} · {s ? d.last(d.score(s.last.score, s.last.total), s.last.date) : d.never}</small></div>
        <p>{d.items[id].intro}</p>
        <button className="secondary" onClick={() => onDrill(id)} aria-label={`${d.start}: ${d.items[id].title}`}>{d.start}</button></li>;
    })}</ul>
  </section>;
}

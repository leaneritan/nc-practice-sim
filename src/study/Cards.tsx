import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { localDate } from './plan';
import { buildQueue, countDue, countLearned, directionOf, wordOf } from './srs';
import type { CardKey } from './srs';
import { newLimits, useStudy } from './store';
import { vocab, vocabGroups } from './vocab';
import type { VocabGroup } from './vocab';

const byId = new Map(vocab.map(word => [word.id, word]));

/** Word cards with spaced review. The queue is fixed when a session starts; "Again" moves a card to the end. */
export function Cards({ group, onGroup, now }: { group: VocabGroup | null; onGroup: (group: VocabGroup | null) => void; now?: Date }) {
  const { t } = useI18n(), c = t.study.cards;
  const { cards, newToday, newLimit, answer, setNewLimit } = useStudy();
  const today = localDate(now);
  const usedToday = newToday.date === today ? newToday.count : 0;
  const preview = useMemo(() => buildQueue(cards, vocab, today, { newLimit, newToday: usedToday, group }), [cards, today, newLimit, usedToday, group]);
  const [queue, setQueue] = useState<CardKey[] | null>(null);
  const [shown, setShown] = useState(false);
  const current = queue?.[0];
  const word = current ? byId.get(wordOf(current)) : undefined;
  function respond(grade: 'again' | 'good') {
    if (!current || !queue) return;
    answer(current, grade, today);
    setShown(false);
    setQueue(grade === 'again' ? [...queue.slice(1), current] : queue.slice(1));
  }
  if (queue && current && word) {
    const english = directionOf(current) === 'en';
    const box = cards[current]?.box ?? 0;
    return <section className="study-cards" aria-label={t.study.tabs.cards}>
      <p className="hint">{c.left(queue.length)} · {t.study.groups[word.group]} · {c.box(box)}</p>
      <div className="flashcard" role="group" aria-label={english ? c.sayJapanese : c.meaning}>
        {english ? <p className="flashcard-front" lang="en">{word.en}</p> : <p className="flashcard-front" lang="ja">{word.ja}</p>}
        <p className="hint">{english ? c.sayJapanese : c.meaning}</p>
        {shown && <div className="flashcard-back" aria-live="polite">
          {english && <p className="flashcard-answer" lang="ja">{word.ja}</p>}
          <p lang="ja-Latn"><strong>{word.romaji}</strong></p>
          {!english && <p lang="en"><strong>{word.en}</strong></p>}
          <p lang="en">{word.note}</p>
          {word.unsure && <p className="hint">{c.unsure}</p>}
        </div>}
      </div>
      <div className="lesson-actions">
        {!shown ? <button className="primary" onClick={() => setShown(true)}>{c.show}</button> : <>
          <button className="secondary" onClick={() => respond('again')}>{c.again}</button>
          <button className="primary" onClick={() => respond('good')}>{c.good}</button></>}
        <button onClick={() => { setQueue(null); setShown(false); }}>{c.stop}</button>
      </div>
    </section>;
  }
  return <section className="study-cards" aria-label={t.study.tabs.cards}>
    <p>{c.intro}</p>
    <div className="lesson-actions">
      <label>{c.group}<select value={group ?? ''} onChange={e => onGroup((e.target.value || null) as VocabGroup | null)}>
        <option value="">{c.allGroups}</option>
        {vocabGroups.map(id => <option key={id} value={id}>{t.study.groups[id]}</option>)}
      </select></label>
      <label>{c.newPerDay}<select value={newLimit} onChange={e => setNewLimit(Number(e.target.value))}>
        {newLimits.map(n => <option key={n} value={n}>{n}</option>)}
      </select></label>
    </div>
    <p>{c.due(countDue(cards, today))} · {c.learned(countLearned(cards), vocab.length)}</p>
    {queue && <p role="status">{c.finished}</p>}
    {preview.length ? <button className="primary" onClick={() => { setQueue(preview); setShown(false); }}>{c.start} · {c.left(preview.length)}</button> : <p>{c.none}</p>}
  </section>;
}

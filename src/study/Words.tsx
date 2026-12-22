import { useMemo, useState } from 'react';
import { useI18n } from '../i18n';
import { glossary } from '../i18n/glossary';
import { Term } from '../components/Term';
import { fold } from './srs';
import { vocab, vocabGroups } from './vocab';
import type { VocabGroup } from './vocab';

/** One searchable list of the roadmap's 155 words and the simulator's own glossary terms. */
export function Words() {
  const { t } = useI18n(), w = t.study.words;
  const [query, setQuery] = useState(''), [group, setGroup] = useState<VocabGroup | ''>('');
  const needle = fold(query.trim());
  const words = useMemo(() => vocab.filter(word => (!group || word.group === group) &&
    (!needle || fold(`${word.ja} ${word.romaji} ${word.en} ${word.note}`).includes(needle))), [needle, group]);
  const terms = useMemo(() => group ? [] : glossary.filter(term => !needle ||
    fold(`${term.ja} ${term.kana} ${term.romaji} ${term.en} ${term.meaningEn} ${term.meaningJa}`).includes(needle)), [needle, group]);
  return <section aria-label={t.study.tabs.words}>
    <div className="lesson-actions">
      <label className="study-search">{w.search}<input type="search" value={query} onChange={e => setQuery(e.target.value)} /></label>
      <label>{w.group}<select value={group} onChange={e => setGroup(e.target.value as VocabGroup | '')}>
        <option value="">{t.study.cards.allGroups}</option>
        {vocabGroups.map(id => <option key={id} value={id}>{t.study.groups[id]}</option>)}
      </select></label>
    </div>
    <p role="status">{w.results(words.length + terms.length)}</p>
    {words.length + terms.length === 0 && <p>{w.noMatch}</p>}
    {words.length > 0 && <div className="lesson-table"><table aria-label={w.roadmap}>
      <caption>{w.roadmap}</caption>
      <thead><tr><th>{w.japanese}</th><th>{w.romaji}</th><th>{w.english}</th><th>{w.meaning}</th></tr></thead>
      <tbody>{words.map(word => <tr key={word.id}><td lang="ja">{word.ja}</td><td lang="ja-Latn">{word.romaji}{word.unsure ? ' [?]' : ''}</td>
        <td>{word.en}</td><td>{word.note}</td></tr>)}</tbody>
    </table></div>}
    {terms.length > 0 && <><h4>{w.sim}</h4><p className="glossary-list">{terms.map(term => <Term key={term.id} id={term.id} />)}</p></>}
  </section>;
}

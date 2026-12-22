import { useEffect, useState } from 'react';
import { useI18n } from '../i18n';
import { applyBackup, backupFileName, download, makeBackup, MAX_BACKUP_BYTES, readBackup, summarize } from '../backup';
import type { Backup as BackupFile } from '../backup';
import { localDate } from './plan';
import { useStudy } from './store';

type Keep = 'unknown' | 'kept' | 'notKept' | 'unsupported';
/** Save everything to one file, restore it, and ask the browser not to clear this site's data. */
export function Backup({ now }: { now?: Date }) {
  const { t, language } = useI18n(), b = t.study.backup;
  const lastBackup = useStudy(s => s.lastBackup), setLastBackup = useStudy(s => s.setLastBackup);
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState<'saved' | 'restored' | 'invalid' | null>(null);
  const [keep, setKeep] = useState<Keep>('unknown');
  useEffect(() => {
    if (!navigator.storage?.persisted) { setKeep('unsupported'); return; }
    navigator.storage.persisted().then(kept => setKeep(kept ? 'kept' : 'notKept'), () => setKeep('unsupported'));
  }, []);
  const summary = pending ? summarize(pending) : null;
  return <section aria-label={t.study.tabs.backup}>
    <p>{b.intro}</p>
    <p><strong>{lastBackup ? b.last(lastBackup) : b.never}</strong></p>
    <div className="lesson-actions">
      <button className="primary" onClick={() => {
        const today = localDate(now);
        download(backupFileName(today), JSON.stringify(makeBackup(), null, 2), 'application/json');
        setLastBackup(today); setMessage('saved');
      }}>{b.save}</button>
      <label className="secondary file-button">{b.open}<input type="file" accept=".json,application/json" onChange={async event => {
        const file = event.currentTarget.files?.[0]; event.currentTarget.value = ''; setMessage(null); setPending(null);
        if (!file) return;
        try { if (file.size > MAX_BACKUP_BYTES) throw new Error(); setPending(readBackup(await file.text())); }
        catch { setMessage('invalid'); }
      }} /></label>
    </div>
    {summary && <div className="decimal-warning" role="group" aria-label={b.confirmTitle}>
      <strong>{b.confirmTitle}</strong>
      <p>{b.contains(new Date(summary.savedAt).toLocaleString(language), summary.programs, summary.lessons, summary.ticks, summary.cards)}</p>
      <p>{b.replaceWarning}</p>
      <div className="lesson-actions">
        <button className="primary" onClick={() => { applyBackup(pending!); setPending(null); setMessage('restored'); }}>{b.replace}</button>
        <button onClick={() => setPending(null)}>{b.cancel}</button>
      </div>
    </div>}
    {message && <p role={message === 'invalid' ? 'alert' : 'status'}>{b[message]}</p>}
    <h4>{b.keepTitle}</h4>
    <p>{b.keepIntro}</p>
    <p>{b.keepState[keep]}</p>
    {keep === 'notKept' && <button className="secondary" onClick={() => {
      navigator.storage.persist().then(kept => setKeep(kept ? 'kept' : 'notKept'), () => setKeep('notKept'));
    }}>{b.keepAsk}</button>}
  </section>;
}

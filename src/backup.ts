import { useAppStore } from './store';
import { migrateMazatrol, usePrograms, validMazatrol } from './programs';
import type { ProgramDocument } from './programs';
import { useLessons } from './lessons/store';
import { useStudy } from './study/store';
import type { MazatrolProgram } from './nc/mazatrol/model';

/**
 * One file that holds everything this site saves in the browser: settings and setup, programs, lesson
 * results and drafts, and study data. Browser storage can be cleared by the browser itself, so the
 * learner keeps this file somewhere safe. Restore goes through each store's own migrate and merge
 * functions, so old or damaged data is checked exactly as on a normal page load.
 */
export const BACKUP_FORMAT = 'nc-practice-backup';
export const MAX_BACKUP_BYTES = 5_000_000;
interface PersistOptions { version?: number; partialize?(state: unknown): unknown; migrate?(state: unknown, version: number): unknown; merge?(persisted: unknown, current: unknown): unknown }
interface PersistedStore { getState(): unknown; setState(state: unknown): void; persist: { getOptions(): PersistOptions } }
/** Restore order matters: settings first, because old Mazatrol programs are migrated with the restored G54. */
const stores = {
  settings: useAppStore as unknown as PersistedStore,
  programs: usePrograms as unknown as PersistedStore,
  lessons: useLessons as unknown as PersistedStore,
  study: useStudy as unknown as PersistedStore,
};
export type BackupPart = keyof typeof stores;
export const backupParts = Object.keys(stores) as BackupPart[];
export interface Backup { format: typeof BACKUP_FORMAT; version: 1; savedAt: string; parts: Partial<Record<BackupPart, { version: number; state: unknown }>> }

export function makeBackup(now = new Date()): Backup {
  const parts: Backup['parts'] = {};
  for (const part of backupParts) {
    const store = stores[part], options = store.persist.getOptions();
    parts[part] = { version: options.version ?? 0, state: options.partialize ? options.partialize(store.getState()) : store.getState() };
  }
  return { format: BACKUP_FORMAT, version: 1, savedAt: now.toISOString(), parts };
}
export const backupFileName = (date: string) => `nc-practice-backup-${date}.json`;

/** Parse and check a backup file. Throws Error('invalidBackup') and changes nothing when it is not one. */
export function readBackup(json: string): Backup {
  if (json.length > MAX_BACKUP_BYTES) throw new Error('invalidBackup');
  let data: unknown;
  try { data = JSON.parse(json); } catch { throw new Error('invalidBackup'); }
  const b = data as Partial<Backup> | null;
  if (!b || b.format !== BACKUP_FORMAT || b.version !== 1 || typeof b.savedAt !== 'string' || !Number.isFinite(Date.parse(b.savedAt)) || !b.parts || typeof b.parts !== 'object') throw new Error('invalidBackup');
  const parts: Backup['parts'] = {};
  for (const part of backupParts) {
    const entry = (b.parts as Record<string, unknown>)[part] as { version?: unknown; state?: unknown } | undefined;
    if (!entry) continue;
    if (!Number.isInteger(entry.version) || !entry.state || typeof entry.state !== 'object') throw new Error('invalidBackup');
    parts[part] = { version: entry.version as number, state: entry.state };
  }
  if (!Object.keys(parts).length) throw new Error('invalidBackup');
  return { format: BACKUP_FORMAT, version: 1, savedAt: b.savedAt, parts };
}
/** Replace the saved data of every part in the backup. Parts missing from the file are left as they are. */
export function applyBackup(backup: Backup): void {
  for (const part of backupParts) {
    const entry = backup.parts[part];
    if (!entry) continue;
    const store = stores[part], options = store.persist.getOptions();
    const migrated = options.migrate && entry.version !== (options.version ?? 0) ? options.migrate(entry.state, entry.version) : entry.state;
    store.setState(options.merge ? options.merge(migrated, store.getState()) : { ...(store.getState() as object), ...(migrated as object) });
  }
}
/** What a backup contains, for the confirmation before restoring. */
export function summarize(backup: Backup) {
  const programs = (backup.parts.programs?.state as { documents?: unknown[] } | undefined)?.documents?.length ?? 0;
  const lessons = Object.keys((backup.parts.lessons?.state as { progress?: object } | undefined)?.progress ?? {}).length;
  const study = backup.parts.study?.state as { done?: object; cards?: object } | undefined;
  return { savedAt: backup.savedAt, programs, lessons, ticks: Object.keys(study?.done ?? {}).length, cards: Object.keys(study?.cards ?? {}).length };
}

/** A single program as a file: EIA/ISO as plain text (.nc), Mazatrol as JSON. */
export const PROGRAM_FORMAT = 'nc-practice-mazatrol';
export function programFile(document: ProgramDocument): { name: string; text: string; type: string } {
  const safe = document.name.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'program';
  return document.kind === 'eia'
    ? { name: `${safe}.nc`, text: document.source, type: 'text/plain' }
    : { name: `${safe}.mazatrol.json`, text: JSON.stringify({ format: PROGRAM_FORMAT, version: 3, name: document.name, data: document.data }, null, 2), type: 'application/json' };
}
/** Read a program file. EIA text of any extension, or a Mazatrol JSON saved by this site (older versions are migrated). */
export function readProgramFile(fileName: string, text: string): { name: string; kind: 'eia'; source: string } | { name: string; kind: 'mazatrol'; data: MazatrolProgram } {
  if (text.length > 200_000) throw new Error('invalidProgram');
  const base = fileName.replace(/\.(mazatrol\.json|json|nc|txt|eia|tap|gcode)$/i, '').slice(0, 80) || 'program';
  if (/\.json$/i.test(fileName)) {
    let data: unknown;
    try { data = JSON.parse(text); } catch { throw new Error('invalidProgram'); }
    const p = data as { format?: unknown; name?: unknown; data?: unknown } | null;
    if (!p || p.format !== PROGRAM_FORMAT) throw new Error('invalidProgram');
    const migrated = migrateMazatrol(p.data, useAppStore.getState().workOffsets[54]);
    if (!validMazatrol(migrated)) throw new Error('invalidProgram');
    return { name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 80) : base, kind: 'mazatrol', data: migrated };
  }
  return { name: base, kind: 'eia', source: text };
}
export function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

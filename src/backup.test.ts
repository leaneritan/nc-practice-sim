import { beforeEach, describe, expect, it } from 'vitest';
import { applyBackup, makeBackup, programFile, readBackup, readProgramFile, summarize } from './backup';
import { useAppStore } from './store';
import { usePrograms } from './programs';
import { useLessons } from './lessons/store';
import { useStudy } from './study/store';
import { defaultOffsets, defaultTools } from './setup';
import { sampleMazatrol } from './nc/mazatrol/model';

beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ language: 'ja', program: 'G0 X1.', workOffsets: defaultOffsets(), tools: defaultTools(), strictDecimals: true, optionalStop: false });
  usePrograms.setState({ documents: [], activeId: null }); useLessons.setState({ progress: {}, drafts: {} });
  useStudy.setState({ done: {}, cards: {}, newToday: { date: '', count: 0 }, newLimit: 10, drills: {}, lastBackup: null });
});

describe('backup file', () => {
  it('saves everything and restores it exactly, through each store’s own checks', () => {
    useAppStore.setState({ language: 'en', program: 'G0 X5.' });
    usePrograms.getState().add('Plate', 'eia', undefined, 'G0 X10.\nM30');
    useStudy.setState({ done: { '1.4': '2026-12-25' }, cards: { 'shop-01:ja': { box: 2, due: '2026-12-28', reviews: 2, lapses: 0 } }, newLimit: 15 });
    const json = JSON.stringify(makeBackup(new Date('2026-12-25T10:00:00Z')));
    useAppStore.setState({ language: 'ja', program: 'X' }); usePrograms.setState({ documents: [], activeId: null }); useStudy.setState({ done: {}, cards: {}, newLimit: 10 });
    const backup = readBackup(json);
    expect(summarize(backup)).toMatchObject({ programs: 1, ticks: 1, cards: 1 });
    applyBackup(backup);
    expect(useAppStore.getState()).toMatchObject({ language: 'en', program: 'G0 X5.' });
    expect(usePrograms.getState().documents).toMatchObject([{ name: 'Plate', kind: 'eia', source: 'G0 X10.\nM30' }]);
    expect(useStudy.getState()).toMatchObject({ done: { '1.4': '2026-12-25' }, newLimit: 15 });
    expect(useStudy.getState().cards['shop-01:ja']?.box).toBe(2);
  });
  it('rejects files that are not backups and changes nothing', () => {
    for (const text of ['{broken', '{}', JSON.stringify({ format: 'nc-practice-backup', version: 2, savedAt: '2026-12-25T00:00:00Z', parts: {} }),
      JSON.stringify({ format: 'nc-practice-backup', version: 1, savedAt: 'x', parts: { study: { version: 1, state: {} } } }),
      JSON.stringify({ format: 'nc-practice-backup', version: 1, savedAt: '2026-12-25T00:00:00Z', parts: { study: { version: 1, state: 5 } } })]) {
      expect(() => readBackup(text)).toThrow('invalidBackup');
    }
  });
  it('drops bad values inside a backup the same way a page load does', () => {
    applyBackup(readBackup(JSON.stringify({ format: 'nc-practice-backup', version: 1, savedAt: '2026-12-25T00:00:00Z',
      parts: { study: { version: 1, state: { done: { '1.1': '2026-12-20', '1.2': 'later' }, newLimit: 999 } } } })));
    expect(useStudy.getState().done).toEqual({ '1.1': '2026-12-20' });
    expect(useStudy.getState().newLimit).toBe(10);
  });
});

describe('program files', () => {
  it('saves G-code as text and reads it back as a new EIA program', () => {
    const file = programFile({ id: 'a', name: 'Rack: top/side', kind: 'eia', source: 'G0 X1.\nM30' });
    expect(file).toMatchObject({ name: 'Rack_ top_side.nc', text: 'G0 X1.\nM30' });
    expect(readProgramFile('rack.nc', file.text)).toEqual({ name: 'rack', kind: 'eia', source: 'G0 X1.\nM30' });
  });
  it('round-trips a Mazatrol program and refuses other JSON', () => {
    const data = sampleMazatrol(defaultTools());
    const file = programFile({ id: 'b', name: 'Sample', kind: 'mazatrol', data });
    expect(file.name).toBe('Sample.mazatrol.json');
    const read = readProgramFile(file.name, file.text);
    expect(read).toMatchObject({ name: 'Sample', kind: 'mazatrol' });
    expect(read.kind === 'mazatrol' && read.data.units).toHaveLength(data.units.length);
    expect(() => readProgramFile('x.json', '{"hello":1}')).toThrow('invalidProgram');
  });
});

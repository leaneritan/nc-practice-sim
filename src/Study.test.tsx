import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { useAppStore } from './store';
import { usePrograms } from './programs';
import { useLessons } from './lessons/store';
import { useStudy } from './study/store';
import { en } from './i18n/en';
import { defaultOffsets, defaultTools } from './setup';

const button = (name: string) => screen.getByRole('button', { name });
const lessonRow = (title: string) => within(screen.getByRole('list', { name: en.study.stageOne })).getByText(title).closest('li')!;
beforeEach(() => {
  localStorage.clear();
  usePrograms.setState({ documents: [], activeId: null }); useLessons.setState({ progress: {}, drafts: {} }); useStudy.setState({ done: {}, cards: {}, newToday: { date: '', count: 0 }, newLimit: 10, drills: {}, lastBackup: null });
  useAppStore.setState({ language: 'en', program: 'G91 G1 X-10. F60\nM30', workOffsets: defaultOffsets(), tools: defaultTools(), pocketWidth: 0, strictDecimals: true, optionalStop: false });
});

describe('study hub', () => {
  it('opens from the header, ticks a roadmap lesson and remembers it', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open));
    await screen.findByRole('heading', { name: en.study.title });
    const row = lessonRow(en.study.lessons['1.1'].title);
    await user.click(within(row).getByRole('checkbox'));
    expect(useStudy.getState().done['1.1']).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(screen.getByText(en.study.countDone(1, 14))).toBeInTheDocument();
    await user.click(button(en.study.back));
    expect(screen.queryByRole('heading', { name: en.study.title })).not.toBeInTheDocument();
  });
  it('opens the practice place for a lesson: a screen with its mode, or a lesson', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    const axes = lessonRow(en.study.lessons['1.4'].title);
    await user.click(within(axes).getByRole('button', { name: en.study.withMode('POSITION', 'JOG') }));
    expect(screen.getByRole('tab', { name: 'POSITION' })).toHaveAttribute('aria-selected', 'true');
    expect(button('JOG')).toHaveAttribute('aria-pressed', 'true');
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    const feeds = lessonRow(en.study.lessons['1.11'].title);
    await user.click(within(feeds).getByRole('button', { name: en.study.openLesson(en.lessons.items.drill.title) }));
    await screen.findByRole('heading', { name: en.lessons.items.drill.title });
  });
  it('reviews word cards: show, answer, and the next card follows', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    await user.click(button(en.study.cards.review));
    await user.click(screen.getByRole('button', { name: new RegExp(`^${en.study.cards.start}`) }));
    expect(screen.getByText('町工場')).toBeInTheDocument();
    await user.click(button(en.study.cards.show));
    expect(screen.getByText('machi-kōba')).toBeInTheDocument();
    await user.click(button(en.study.cards.good));
    expect(useStudy.getState().cards['shop-01:ja']?.box).toBe(1);
    expect(useStudy.getState().newToday.count).toBe(1);
    expect(screen.getByText('多品種少量')).toBeInTheDocument();
    await user.click(button(en.study.cards.show)); await user.click(button(en.study.cards.again));
    expect(screen.getByText(en.study.cards.left(9))).toBeInTheDocument();
  });
  it('searches the word list in romaji without accents', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    await user.click(button(en.study.tabs.words));
    await user.type(screen.getByRole('searchbox'), 'kikai genten');
    const table = screen.getByRole('table', { name: en.study.words.roadmap });
    expect(within(table).getByText('原点 / 機械原点 / ワーク原点')).toBeInTheDocument();
  });
  it('runs a drill from a roadmap lesson: answer, check, explanation, and the result is saved', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    const zeros = lessonRow(en.study.lessons['1.5'].title);
    await user.click(within(zeros).getByRole('button', { name: en.study.openDrill(en.study.drills.items.zeros.title) }));
    await user.click(screen.getByRole('button', { name: `${en.study.drills.start}: ${en.study.drills.items.zeros.title}` }));
    for (let i = 0; i < 5; i++) {
      for (const box of screen.queryAllByRole('textbox')) await user.type(box, '0');
      await user.click(screen.getByRole('radio', { name: en.study.drills.sure }));
      await user.click(button(en.study.drills.check));
      expect(screen.getByRole('status')).toBeInTheDocument();
      await user.click(button(i < 4 ? en.study.drills.next : en.study.drills.finish));
    }
    expect(useStudy.getState().drills.zeros).toMatchObject({ rounds: 1, last: { total: 5 } });
    await user.click(button(en.study.drills.back));
    expect(screen.getByText(new RegExp(en.study.drills.lessonRef('1.5')))).toBeInTheDocument();
  });
  it('saves a backup file from the Backup tab and records the date', async () => {
    const created = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup');
    const revoked = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const user = userEvent.setup(); render(<App />);
    await user.click(button(en.study.open)); await screen.findByRole('heading', { name: en.study.title });
    await user.click(button(en.study.tabs.backup));
    await user.click(button(en.study.backup.save));
    expect(click).toHaveBeenCalledOnce();
    expect(useStudy.getState().lastBackup).toMatch(/^\d{4}-\d\d-\d\d$/);
    expect(screen.getByRole('status')).toHaveTextContent(en.study.backup.saved);
    created.mockRestore(); revoked.mockRestore(); click.mockRestore();
  });
});

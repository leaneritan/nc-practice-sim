import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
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
  usePrograms.setState({ documents: [], activeId: null }); useLessons.setState({ progress: {}, drafts: {} }); useStudy.setState({ done: {} });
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
});

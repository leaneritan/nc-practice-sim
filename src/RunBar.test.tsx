import './test/legacySetup';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { en } from './i18n/en';
import { useAppStore } from './store';
import { defaultOffsets, defaultTools } from './setup';

function phone(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }));
}
beforeEach(() => {
  localStorage.clear();
  useAppStore.setState({ language: 'en', program: 'G1 X10. F60\nM30', workOffsets: defaultOffsets(), tools: defaultTools(), strictDecimals: false, optionalStop: false });
});
afterEach(() => vi.unstubAllGlobals());

describe('phone run bar', () => {
  it('stays off on a wide screen, so the panel keys are the only cycle keys', () => {
    phone(false); render(<App />);
    expect(screen.queryByRole('region', { name: en.panel.runBar })).toBeNull();
    expect(screen.getAllByRole('button', { name: en.panel.cycleStart })).toHaveLength(1);
  });
  it('shows the cycle keys and work position on a phone and follows the panel', async () => {
    phone(true); const u = userEvent.setup(); render(<App />);
    const bar = within(screen.getByRole('region', { name: en.panel.runBar }));
    expect(bar.getByRole('button', { name: en.panel.cycleStart })).toBeDisabled();
    expect(bar.getByText(/^X -?\d+\.\d{3} · Y -?\d+\.\d{3} · Z -?\d+\.\d{3}$/)).toBeVisible();
    await u.click(screen.getByRole('button', { name: en.panel.modes.MEMORY }));
    expect(bar.getByRole('button', { name: en.panel.cycleStart })).toBeEnabled();
    expect(bar.getByRole('button', { name: en.panel.feedHold })).toBeDisabled();
    expect(bar.getByRole('link', { name: en.panel.runBarPanel })).toHaveAttribute('href', '#operator-panel');
  });
});

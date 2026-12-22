import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import { en } from './i18n/en';
import { useAppStore } from './store';
import { usePrograms } from './programs';
import { defaultOffsets, defaultTools } from './setup';

const program = 'T1 M06\nG54 S8000 M03\nG00 G43 H1 Z15.\nG91 G28 Z0.\nG90\nT2 M06\nG54 S3000 M03\nG00 G43 H1 Z15.\nM30';
beforeEach(() => {
  localStorage.clear(); usePrograms.setState({ documents: [], activeId: null });
  useAppStore.setState({ language: 'en', program, workOffsets: defaultOffsets(), tools: defaultTools(), strictDecimals: true, optionalStop: false, preStartCheck: true });
});
const button = (name: string) => screen.getByRole('button', { name });

describe('pre-CYCLE START checklist', () => {
  it('stops a new MEMORY run until the checks are ticked, and finds a wrong H number', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button('MEMORY')); await user.click(button('CYCLE START'));
    const dialog = screen.getByRole('dialog', { name: en.precheck.title });
    expect(within(dialog).getByText(en.precheck.hMismatch(8, 2, 1))).toBeInTheDocument();
    expect(within(dialog).getByText(en.precheck.workZeroValue('G54', '−500.000', '−250.000', '−400.000'))).toBeInTheDocument();
    const start = within(dialog).getByRole('button', { name: en.precheck.start });
    expect(start).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: en.precheck.singleBlockOn }));
    expect(screen.getByRole('checkbox', { name: 'SINGLE BLOCK' })).toBeChecked();
    await user.click(within(dialog).getByRole('checkbox', { name: en.precheck.workZeroTick }));
    await user.click(within(dialog).getByRole('checkbox', { name: en.precheck.areaTick }));
    await user.click(start);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('status', { name: en.panel.statusLabel })).not.toHaveTextContent(en.panel.status.idle);
  });
  it('can be cancelled and switched off', async () => {
    const user = userEvent.setup(); render(<App />);
    await user.click(button('MEMORY')); await user.click(button('CYCLE START'));
    const dialog = screen.getByRole('dialog', { name: en.precheck.title });
    await user.click(within(dialog).getByRole('checkbox', { name: en.precheck.always }));
    await user.click(within(dialog).getByRole('button', { name: en.precheck.cancel }));
    expect(useAppStore.getState().preStartCheck).toBe(false);
    await user.click(button('CYCLE START'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

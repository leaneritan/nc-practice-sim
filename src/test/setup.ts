import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

afterEach(cleanup);
// Older UI tests press CYCLE START directly, so every test file starts with the pre-start checklist off.
// This seeds saved settings before the store is created (the store is not imported here, so module mocks
// in test files still apply). PreStart.test.tsx switches the checklist back on.
// Files that run in the node environment have no localStorage and no store to seed.
if (typeof localStorage !== 'undefined') localStorage.setItem('nc-practice-phase1', JSON.stringify({ state: { preStartCheck: false }, version: 1 }));

// jsdom has no canvas implementation; geometry is tested separately and Chromium verifies rendering.
if (typeof HTMLCanvasElement !== 'undefined') vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

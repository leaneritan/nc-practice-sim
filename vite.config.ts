import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // The long Mazatrol UI test takes about 4 s alone and can pass 5 s when coverage runs every file in parallel.
    testTimeout: 15000,
    coverage: {
      provider: 'v8',
      include: ['src/nc/**/*.ts'],
      exclude: ['src/nc/**/*.test.ts'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});

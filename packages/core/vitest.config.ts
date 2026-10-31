import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // DOM tests opt in with a `// @vitest-environment happy-dom` pragma so that the
    // default environment proves the core imports and runs without browser globals.
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
  },
});

import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globalSetup: ['./tests/coverage-toyota.mjs'],
    coverage: {
      reporter: ['text', 'lcov'],
    },
  },
});

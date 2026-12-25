import { defineConfig } from 'vitest/config';

/** These tests cost money and need a key, so "npm test" does not run them. */
export default defineConfig({
  test: { include: ['ai-tests/*.test.ts'], testTimeout: 180_000, maxConcurrency: 4 },
});

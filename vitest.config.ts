import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest(async () => ({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        // Vitest needs this. The app itself uses no Node.js modules.
        compatibilityFlags: ['nodejs_compat'],
        bindings: {
          TEST_MIGRATIONS: await readD1Migrations('./migrations'),
          FREELANCER_NAME: 'Northlight Studio',
          TIME_ZONE: 'UTC',
          ACCESS_KEY: 'test-access-key-that-is-long-enough-00',
          AUTH_SECRET: 'test-secret-that-is-long-enough-000000',
        },
      },
    })),
  ],
  test: { include: ['test/**/*.test.ts'], setupFiles: ['./test/setup.ts'] },
});

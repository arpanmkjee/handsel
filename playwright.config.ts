import { defineConfig, devices } from '@playwright/test';
import { AI_PORT, FREELANCER_STATE, ORIGIN, PORT } from './e2e/settings';

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  // No retries: a test that passes only sometimes shows a real problem.
  retries: 0,
  fullyParallel: true,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: ORIGIN,
    // Lets a computer with its own copy of Chromium use that one.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: [
    {
      command: 'sh e2e/server.sh',
      env: { PORT: String(PORT), AI_PORT: String(AI_PORT) },
      url: `${ORIGIN}/sign-in`,
      timeout: 60_000,
    },
    {
      command: 'node e2e/ai-server.mjs',
      env: { PORT: String(AI_PORT) },
      url: `http://localhost:${AI_PORT}`,
    },
  ],
  projects: [
    { name: 'setup', testMatch: 'freelancer.setup.ts' },
    ...[
      {
        name: 'desktop',
        use: devices['Desktop Chrome'],
        testIgnore: ['phone.spec.ts', 'speed.spec.ts'],
      },
      { name: 'phone', use: devices['Pixel 7'], testMatch: ['phone.spec.ts', 'pages.spec.ts'] },
    ].map(({ use, ...project }) => ({
      ...project,
      dependencies: ['setup'],
      use: { ...use, storageState: FREELANCER_STATE },
    })),
    {
      // After all others and one at a time, because other tests take time from the processor.
      name: 'speed',
      testMatch: 'speed.spec.ts',
      fullyParallel: false,
      dependencies: ['desktop', 'phone'],
      use: { ...devices['Desktop Chrome'], storageState: FREELANCER_STATE },
    },
  ],
});

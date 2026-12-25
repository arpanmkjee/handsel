import { applyD1Migrations, env } from 'cloudflare:test';
import { afterEach, beforeEach, vi } from 'vitest';

await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);

beforeEach(async () => {
  // Documents and people go with their projects.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM projects'),
    env.DB.prepare('DELETE FROM library'),
    env.DB.prepare('DELETE FROM images'),
    env.DB.prepare('DELETE FROM settings'),
    env.DB.prepare('DELETE FROM sessions'),
    env.DB.prepare('DELETE FROM sign_in_attempts'),
  ]);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

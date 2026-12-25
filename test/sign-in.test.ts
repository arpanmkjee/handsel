import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { deleteOldAttempts } from '../src/auth/attempts';
import { deleteExpiredSessions } from '../src/auth/sessions';
import { Browser, signIn } from './helpers';

const wrongKeys = async (browser: Browser, times: number) => {
  for (let i = 0; i < times; i++) await browser.post('/sign-in', { key: 'wrong' });
};

describe('signing in', () => {
  it('sends a visitor to the sign-in page', async () => {
    const response = await new Browser().get('/projects');
    expect(response.status).toBe(303);
    expect(response.headers.get('Location')).toBe('/sign-in');
  });

  it('refuses a wrong key and accepts the right one', async () => {
    const browser = new Browser();
    expect((await browser.post('/sign-in', { key: 'wrong' })).status).toBe(422);
    const response = await browser.post('/sign-in', { key: env.ACCESS_KEY });
    expect(response.headers.get('Location')).toBe('/projects');
    expect((await browser.get('/projects')).status).toBe(200);
  });

  it('stores only the hash of the session token', async () => {
    const browser = await signIn();
    const row = await env.DB.prepare('SELECT token_hash FROM sessions').first();
    expect(row?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect([...browser.cookies.values()]).not.toContain(row?.token_hash);
  });

  it('stops a network after 10 wrong keys in one hour, and no other network', async () => {
    const browser = new Browser();
    await wrongKeys(browser, 10);
    expect((await browser.post('/sign-in', { key: env.ACCESS_KEY })).status).toBe(429);
    const elsewhere = new Browser({}, '198.51.100.9');
    expect((await elsewhere.post('/sign-in', { key: env.ACCESS_KEY })).status).toBe(303);
    await env.DB.prepare('UPDATE sign_in_attempts SET created_at = created_at - 3601').run();
    expect((await browser.post('/sign-in', { key: env.ACCESS_KEY })).status).toBe(303);
  });

  it('counts wrong keys that arrive at the same time', async () => {
    const answers = await Promise.all(
      Array.from({ length: 15 }, () => new Browser().post('/sign-in', { key: 'wrong' })),
    );
    expect(answers.filter((answer) => answer.status === 422)).toHaveLength(10);
  });

  it('forgets wrong keys after the right one', async () => {
    const browser = new Browser();
    await wrongKeys(browser, 9);
    await browser.post('/sign-in', { key: env.ACCESS_KEY });
    await wrongKeys(browser, 1);
    expect((await browser.post('/sign-in', { key: env.ACCESS_KEY })).status).toBe(303);
  });

  it('ends the session when the freelancer signs out', async () => {
    const browser = await signIn();
    const cookies = new Map(browser.cookies);
    await browser.post('/sign-out');
    for (const [name, value] of cookies) browser.cookies.set(name, value);
    expect((await browser.get('/projects')).headers.get('Location')).toBe('/sign-in');
  });

  it('refuses a form from another site', async () => {
    const response = await new Browser().request('/sign-in', {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
      body: new URLSearchParams({ key: env.ACCESS_KEY }),
    });
    expect(response.status).toBe(403);
  });

  it.each(['ACCESS_KEY', 'AUTH_SECRET'] as const)(
    'stays closed when %s is short or an example',
    async (name) => {
      for (const value of ['short', 'local-development-only-replace-me-0000', undefined]) {
        expect((await new Browser({ [name]: value }).get('/sign-in')).status).toBe(503);
      }
    },
  );

  it('deletes old sessions and attempts', async () => {
    await signIn();
    await wrongKeys(new Browser(), 1);
    await env.DB.batch([
      env.DB.prepare('UPDATE sessions SET expires_at = 1'),
      env.DB.prepare('UPDATE sign_in_attempts SET created_at = 1'),
    ]);
    await deleteExpiredSessions(env.DB);
    await deleteOldAttempts(env.DB);
    for (const table of ['sessions', 'sign_in_attempts']) {
      expect(await env.DB.prepare(`SELECT 1 FROM ${table}`).first()).toBeNull();
    }
  });
});

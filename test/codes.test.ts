import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/index';
import { readThread } from '../src/sending/repository';
import { Browser, signIn } from './helpers';
import { make, send } from './projects';

const KEYS = { RESEND_API_KEY: 'k', EMAIL_FROM: 'a@x.example' };

const agreementOf = async (id: string) => (await readThread(env.DB, id))?.thread.agreement;

describe('a code from an email', () => {
  let id: string;
  let link: string;
  let version: string;
  let sent: { to: string; subject: string; text: string }[];
  const customer = new Browser(KEYS);
  const agree = (fields: Record<string, string> = {}) =>
    customer.post(`${link}/agree`, { version, name: 'Lina Berg', ...fields });
  const newest = () => sent.at(-1)?.subject.match(/\d{6}/)?.[0] ?? '';

  beforeEach(async () => {
    const made = await make();
    ({ id, link } = made);
    version = await send(id);
    await env.DB.prepare('UPDATE projects SET asks_code = 1').run();
    sent = [];
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => {
      sent.push(JSON.parse(String(init?.body)));
      return new Response('{}');
    });
  });

  it('is necessary before the agreement, and the record says so', async () => {
    const asked = await agree();
    expect(asked.status).toBe(200);
    const page = await asked.text();
    expect(page).toContain('name="code"');
    expect(page).toContain('value="Lina Berg"');
    expect(page).toContain('l•••@fern.example');
    expect(page).not.toContain(newest());
    expect(sent).toHaveLength(1);
    expect(sent[0]?.to).toBe('lina@fern.example');
    expect(await agreementOf(id)).toBeNull();

    const code = newest();
    const wrong = await agree({ code: code === '000000' ? '000001' : '000000' });
    expect(wrong.status).toBe(422);
    expect(await agreementOf(id)).toBeNull();
    // With a space, as people copy it.
    const right = await agree({ code: `${code.slice(0, 3)} ${code.slice(3)}` });
    expect(right.status).toBe(303);
    expect(await agreementOf(id)).toMatchObject({ proof: 'code', name: 'Lina Berg' });
    const record = await (await signIn()).get(`/documents/${id}/preview`);
    expect(await record.text()).toContain('used a code from an email');
  });

  it('stops after five tries, after 15 minutes, and when a newer one exists', async () => {
    await agree();
    const first = newest();
    const wrong = first === '000000' ? '000001' : '000000';
    for (let count = 0; count < 5; count++) await agree({ code: wrong });
    expect((await agree({ code: first })).status).toBe(422);

    await agree({ again: 'yes' });
    const second = newest();
    await env.DB.prepare('UPDATE codes SET created_at = created_at - 901').run();
    expect((await agree({ code: second })).status).toBe(422);

    await agree({ again: 'yes' });
    const third = newest();
    await agree({ again: 'yes' });
    if (newest() !== third) expect((await agree({ code: third })).status).toBe(422);
    expect((await agree({ code: newest() })).status).toBe(303);
  });

  it('is sent at most five times in one hour, also with requests at once', async () => {
    await Promise.all(Array.from({ length: 9 }, () => agree()));
    expect(sent).toHaveLength(5);
    expect((await agree()).status).toBe(422);
    // An hour later, the hourly job cleans up.
    await env.DB.prepare('UPDATE codes SET created_at = created_at - 3601').run();
    await worker.scheduled({} as ScheduledController, env);
    expect(await env.DB.prepare('SELECT count(*) AS n FROM codes').first('n')).toBe(0);
    expect((await agree()).status).toBe(200);
  });

  it('works only for its own person and version', async () => {
    await agree();
    const code = newest();
    const other = await make();
    const otherVersion = await send(other.id);
    await env.DB.prepare('UPDATE projects SET asks_code = 1').run();
    const response = await customer.post(`${other.link}/agree`, {
      version: otherVersion,
      name: 'Lina Berg',
      code,
    });
    expect(response.status).toBe(422);
    expect(await agreementOf(other.id)).toBeNull();
  });

  it('says when the email did not leave, and never writes the code into the log', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('no', { status: 403 }));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await agree();
    expect(response.status).toBe(422);
    expect(await response.text()).toContain('role="alert"');
    expect(JSON.stringify(log.mock.calls.map((call) => call.map(String)))).not.toMatch(/\d{6}/);
    expect(await agreementOf(id)).toBeNull();
  });

  it('can be turned on only when Handsel can send emails', async () => {
    const { projectId } = await make();
    const signedIn = await signIn();
    const asks = () =>
      env.DB.prepare('SELECT asks_code FROM projects WHERE id = ?')
        .bind(projectId)
        .first('asks_code');
    await signedIn.post(`/projects/${projectId}/page`, { language: 'en', asksCode: 'yes' });
    expect(await asks()).toBe(0);
    const withKeys = new Browser(KEYS);
    for (const [name, value] of signedIn.cookies) withKeys.cookies.set(name, value);
    await withKeys.post(`/projects/${projectId}/page`, { language: 'en', asksCode: 'yes' });
    expect(await asks()).toBe(1);
  });
});

import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { deleteUnusedPictures } from '../src/images/repository';
import { doc, paragraph } from './documents';
import { Browser, ORIGIN, signIn } from './helpers';
import { make, send } from './projects';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

describe('a picture', () => {
  const upload = (browser: Browser, body: Uint8Array) =>
    browser.request('/images', { method: 'POST', headers: { Origin: ORIGIN }, body });
  const image = (file: string, alt = 'A shop') => ({
    type: 'image',
    attrs: { id: 'pic', file, alt, width: 800, height: 600 },
  });
  const add = async () =>
    ((await (await upload(await signIn(), PNG)).json()) as { file: string }).file;

  it('is saved once, and only when its bytes are PNG or JPEG', async () => {
    const browser = await signIn();
    const file = await add();
    expect(file).toMatch(/^[0-9a-f]{64}$/);
    expect(await add()).toBe(file);
    const shown = await browser.get(`/images/${file}`);
    expect(shown.headers.get('Content-Type')).toBe('image/png');
    expect(shown.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await shown.arrayBuffer())).toEqual(PNG);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    expect((await upload(browser, svg)).status).toBe(422);
    expect((await upload(browser, new Uint8Array(600 * 1024))).status).toBe(413);
    expect((await upload(new Browser(), PNG)).status).toBe(303);
  });

  it('reaches the customer only after it is sent, and only in this project', async () => {
    const file = await add();
    const { id, link } = await make();
    const other = await make();
    await send(other.id);
    const visitor = new Browser();
    expect((await visitor.get(`${link}/images/${file}`)).status).toBe(404);
    await send(id, doc(paragraph('p'), image(file)));
    expect(await (await visitor.get(link)).text()).toContain(
      `<img src="${link}/images/${file}" alt="A shop" width="800" height="600"/>`,
    );
    expect((await visitor.get(`${link}/images/${file}`)).status).toBe(200);
    expect((await visitor.get(`${other.link}/images/${file}`)).status).toBe(404);
    expect((await visitor.get(`/p/${'0'.repeat(72)}/images/${file}`)).status).toBe(404);
    expect((await visitor.get(`/images/${file}`)).status).toBe(303);
  });

  it('is in the Word file', async () => {
    const { id } = await make('ar');
    const browser = await signIn();
    const size = async () =>
      (await (await browser.get(`/documents/${id}/word`)).arrayBuffer()).byteLength;
    await send(id, doc(paragraph('p'), image('0'.repeat(64))));
    const without = await size();
    await send(id, doc(paragraph('p'), image(await add())));
    expect(await size()).toBeGreaterThan(without);
  });

  it('is deleted when nothing has used it for a week', async () => {
    const file = await add();
    const count = () => env.DB.prepare('SELECT count(*) AS n FROM images').first('n');
    const later = () => env.DB.prepare('UPDATE images SET unused_since = unused_since - 700000');
    const { id } = await make();
    await send(id, doc(paragraph('p'), image(file)));
    await deleteUnusedPictures(env.DB);
    await later().run();
    await deleteUnusedPictures(env.DB);
    expect(await count()).toBe(1);
    await env.DB.prepare('DELETE FROM projects').run();
    await deleteUnusedPictures(env.DB);
    expect(await count()).toBe(1);
    await later().run();
    await deleteUnusedPictures(env.DB);
    expect(await count()).toBe(0);
  });
});

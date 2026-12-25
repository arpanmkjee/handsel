import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { DraftEvent } from '../src/ai/events';
import { copyOf } from '../src/documents/copy';
import { openDocument } from '../src/documents/repository';
import type { DocJson } from '../src/editor/schema';
import { isDarkEnough } from '../src/lib/color';
import { listParts, listTemplates, openTemplate } from '../src/library/repository';
import { readSettings } from '../src/library/settings';
import { sampleContent, sampleData } from '../src/sample/project';
import { doc, item, paragraph, scope } from './documents';
import { Browser, ORIGIN, signIn } from './helpers';

const project = {
  customer: 'Fern & Fold',
  title: 'Online shop',
  currency: 'EUR',
  name: 'Lina Berg',
  email: 'lina@fern.example',
};
const idIn = (response: Response) => response.headers.get('Location')?.split('/').at(-1) ?? '';
const documentsOf = async () =>
  (
    await env.DB.prepare(
      'SELECT id, project_id AS projectId, template, action, title FROM documents ORDER BY rowid',
    ).all<{ id: string; projectId: string; template: string; action: string; title: string }>()
  ).results;
const newProject = async (browser: Browser, change = {}) => {
  const id = idIn(await browser.post('/projects', { ...project, ...change }));
  return (await openDocument(env.DB, id)) as NonNullable<Awaited<ReturnType<typeof openDocument>>>;
};
const save = (browser: Browser, address: string, content: unknown, title = 'Mine', revision = 1) =>
  browser.postJson(`${address}/save`, { revision, scopeRevision: 1, title, content });
const settings = { name: 'Arno Weber', color: '#12382f', terms: '' };
const postFile = (browser: Browser, bytes: Uint8Array<ArrayBuffer>, fields = settings) => {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  body.set('logo', new File([bytes], 'logo.png', { type: 'image/png' }));
  return browser.request('/settings', { method: 'POST', headers: { Origin: ORIGIN }, body });
};
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

describe('templates', () => {
  it('adds each of the five to a project, with its own action', async () => {
    const browser = await signIn();
    const { projectId } = await newProject(browser);
    for (const template of ['questionnaire', 'scope', 'technical', 'start']) {
      const response = await browser.post(`/projects/${projectId}/documents`, { template });
      expect((await browser.get(response.headers.get('Location') ?? '')).status).toBe(200);
    }
    expect((await documentsOf()).map(({ action, title }) => [title, action])).toEqual([
      ['Online shop', 'sign'],
      ['Questionnaire', 'answers'],
      ['Scope and estimation', 'agree'],
      ['Technical document', 'agree'],
      ['Before we start', 'complete'],
    ]);
  });

  it('makes a template from another one, saves it, and never overwrites newer text', async () => {
    const browser = await signIn();
    const id = idIn(await browser.post('/templates', { from: 'questionnaire' }));
    const made = await openTemplate(env.DB, id);
    expect(made).toMatchObject({ name: 'Questionnaire, my version', action: 'answers' });
    expect((await browser.get(`/templates/${id}`)).status).toBe(200);
    expect((await save(browser, `/templates/${id}`, doc(paragraph('a')), 'First')).status).toBe(
      200,
    );
    const late = await save(browser, `/templates/${id}`, doc(paragraph('b')), 'Second');
    expect(late.status).toBe(409);
    expect(await late.json()).toMatchObject({ title: 'First', revision: 2 });
    expect((await browser.postJson(`/templates/${id}/action`, { action: 'agree' })).status).toBe(
      200,
    );
    expect((await browser.postJson(`/templates/${id}/action`, { action: 'pay' })).status).toBe(422);
    expect(await openTemplate(env.DB, id)).toMatchObject({ name: 'First', action: 'agree' });
  });

  it('starts new projects with the chosen templates, and later changes leave them alone', async () => {
    const browser = await signIn();
    const id = idIn(await browser.post('/templates', {}));
    await save(browser, `/templates/${id}`, doc(paragraph('fixed', 'Fixed words')), 'Audit');
    await browser.post('/settings', { ...settings, template: id });
    expect((await readSettings(env)).templates).toEqual([id]);
    expect(await (await browser.get('/projects/new')).text()).toMatch(
      new RegExp(`value="${id}" checked`),
    );
    const document = await newProject(browser, { template: id });
    expect(document).toMatchObject({ template: 'Audit', title: 'Online shop', action: 'agree' });
    await save(browser, `/templates/${id}`, doc(paragraph('other', 'New words')), 'Audit', 2);
    await browser.post(`/library/${id}/delete`);
    const text = JSON.stringify((await openDocument(env.DB, document.id))?.content);
    expect(text).toContain('Fixed words');
    // Each document has its own line ids.
    expect(text).not.toContain('"id":"fixed"');
    expect(await listTemplates(env.DB)).toHaveLength(5);
  });

  it('starts with a proposal when a chosen template is gone', async () => {
    const browser = await signIn();
    expect((await newProject(browser, { template: crypto.randomUUID() })).template).toBe(
      'proposal',
    );
  });

  it('puts the usual terms into the section for them, and only there', async () => {
    const browser = await signIn();
    await browser.post('/settings', { ...settings, terms: 'Pay in 14 days.\n\nThank you.' });
    const { content } = await newProject(browser);
    const texts = content.content?.map(({ content: inside }) => inside?.[0]?.text);
    expect(texts?.slice(-3)).toEqual(['Terms', 'Pay in 14 days.', 'Thank you.']);
    expect(JSON.stringify(content).match(/Pay in/g)).toHaveLength(1);
  });
});

describe('copies', () => {
  const full = doc(
    paragraph('p', 'Words'),
    scope(item('i', { price: 500, dueOn: '2027-01-01', needsCheck: true })),
  );

  it('have new ids, no dates and no marks, and keep prices only in the same currency', () => {
    const copy = copyOf(full as DocJson, true);
    const line = copy.content?.[1]?.content?.[0];
    expect(line?.attrs).toMatchObject({ price: 500, dueOn: null, needsCheck: false });
    expect(line?.attrs?.id).not.toBe('i');
    expect(copyOf(full as DocJson, false).content?.[1]?.content?.[0]?.attrs?.price).toBeNull();
  });

  it('go to another project, and never replace the items that are there', async () => {
    const browser = await signIn();
    const from = await newProject(browser);
    await save(browser, `/documents/${from.id}`, full);
    const empty = await newProject(browser, { currency: 'USD' });
    const path = `/documents/${from.id}/copy`;
    const first = idIn(await browser.post(path, { project: empty.projectId }));
    const copy = await openDocument(env.DB, first);
    expect(copy?.scope.content?.[0]?.attrs).toMatchObject({ price: null, dueOn: null });

    const busy = await newProject(browser);
    const own = doc(scope(item('own', {}, 'Own item')));
    await save(browser, `/documents/${busy.id}`, own);
    const second = idIn(await browser.post(path, { project: busy.projectId }));
    expect(JSON.stringify(await openDocument(env.DB, second))).toContain('Own item');
    expect((await browser.post(path, { project: 'nowhere' })).status).toBe(404);
  });

  it('become a template', async () => {
    const browser = await signIn();
    const { id } = await newProject(browser);
    await save(browser, `/documents/${id}`, full, 'Good offer');
    const made = idIn(await browser.post(`/documents/${id}/template`));
    expect(await openTemplate(env.DB, made)).toMatchObject({ name: 'Good offer', action: 'sign' });
  });
});

describe('a draft that nobody has seen', () => {
  it('can go, and a sent document stays', async () => {
    const browser = await signIn();
    const { id, projectId } = await newProject(browser);
    await browser.post(`/projects/${projectId}/documents`, { template: 'scope' });
    const second = (await documentsOf())[1]?.id ?? '';
    await browser.post(`/documents/${second}/delete`);
    expect(await documentsOf()).toHaveLength(1);

    await save(browser, `/documents/${id}`, doc(scope(item('i'))));
    const { revision, scopeRevision } = (await openDocument(env.DB, id)) ?? {};
    await browser.post(`/documents/${id}/send`, {
      revision: String(revision),
      scopeRevision: String(scopeRevision),
      expiresOn: '2099-01-01',
    });
    expect((await browser.post(`/documents/${id}/delete`)).status).toBe(404);
    expect(await documentsOf()).toHaveLength(1);
  });
});

describe('saved parts', () => {
  const part = { kind: 'item', name: 'Checkout', currency: 'EUR', content: doc(scope(item('i'))) };

  it('come back in each editor', async () => {
    const browser = await signIn();
    expect((await browser.postJson('/library', part)).status).toBe(200);
    expect(await listParts(env.DB)).toMatchObject([{ kind: 'item', name: 'Checkout' }]);
    const { id } = await newProject(browser);
    expect(await (await browser.get(`/documents/${id}`)).text()).toContain('"name":"Checkout"');
  });

  it.each([
    { name: ' ' },
    { kind: 'template' },
    { content: doc() },
    { content: doc({ type: 'script' }) },
  ])('refuses %o', async (change) => {
    const browser = await signIn();
    expect((await browser.postJson('/library', { ...part, ...change })).status).toBe(422);
  });
});

describe('settings', () => {
  it('show the name, color and logo to customers', async () => {
    const browser = await signIn();
    expect((await postFile(browser, PNG, { ...settings, color: '#5b1a3a' })).status).toBe(303);
    const { id } = await newProject(browser);
    const page = await (await browser.get(`/documents/${id}/preview`)).text();
    expect(page).toContain('Arno Weber');
    expect(page).toContain('src="/logo"');
    const visitor = new Browser();
    expect(await (await visitor.get('/brand.css')).text()).toContain('--green: #5b1a3a');
    const logo = await visitor.get('/logo');
    expect(logo.headers.get('Content-Type')).toBe('image/png');
    expect(new Uint8Array(await logo.arrayBuffer())).toEqual(PNG);

    await browser.post('/settings', { ...settings, removeLogo: 'yes' });
    expect((await visitor.get('/logo')).status).toBe(404);
  });

  it.each([
    [{ color: '#ffe680' }, 'Choose a darker one'],
    [{ color: 'red;} body{display:none' }, 'Choose a color.'],
    [{ name: '' }, 'Enter your name.'],
  ])('refuses %o', async (change, message) => {
    const browser = await signIn();
    const response = await browser.post('/settings', { ...settings, ...change });
    expect(response.status).toBe(422);
    expect(await response.text()).toContain(message);
    expect((await readSettings(env)).name).toBe(env.FREELANCER_NAME);
  });

  it('refuses a file that only says that it is a picture', async () => {
    const browser = await signIn();
    const script = new TextEncoder().encode('<svg><script>alert(1)</script></svg>');
    expect((await postFile(browser, script)).status).toBe(422);
    expect((await postFile(browser, new Uint8Array(201 * 1024).fill(1))).status).toBe(422);
  });

  it('accepts only colors on which everybody can read', () => {
    expect(['#12382f', '#000000', '#1d3f8f'].every(isDarkEnough)).toBe(true);
    expect(['#ffffff', '#7a9f2f', '#ff0000'].some(isDarkEnough)).toBe(false);
  });
});

describe('the sample', () => {
  it('works for a visitor and saves nothing', async () => {
    const visitor = new Browser();
    expect((await visitor.get('/sample')).status).toBe(200);
    const { SAMPLE_CALL } = await import('../src/sample/call');
    const draft = await visitor.postJson('/sample/draft', { text: SAMPLE_CALL });
    const events = (await draft.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as DraftEvent);
    const lines = events.filter((event) => event.type === 'line');
    expect(lines).toHaveLength(5);
    expect(lines.every(({ quote }) => quote)).toBe(true);
    // The prepared mistake shows what "Check this" is for.
    expect(lines.filter(({ line }) => line.attrs?.needsCheck)).toHaveLength(1);
    const ids = JSON.stringify(sampleContent());
    expect(lines.every(({ headingId }) => ids.includes(headingId))).toBe(true);

    const content = JSON.stringify(sampleData().content);
    const page = await visitor.post('/sample/preview', { title: 'My shop', content });
    expect(await page.text()).toContain('My shop');
    expect((await visitor.post('/sample/preview', { content: '{"type":"x"}' })).status).toBe(404);
    for (const table of ['projects', 'documents', 'sources', 'library']) {
      expect(await env.DB.prepare(`SELECT 1 FROM ${table}`).first()).toBeNull();
    }
  });
});

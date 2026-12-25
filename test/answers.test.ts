import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import { readProofs } from '../src/ai/sources';
import { openDocument, saveDocument } from '../src/documents/repository';
import { checkDocument, type DocJson } from '../src/editor/schema';
import { linkToken } from '../src/lib/personal-link';
import { createProject } from '../src/projects/repository';
import { fieldOf } from '../src/sending/answers';
import { bodyOf } from '../src/sending/body';
import { readThread, sendVersion } from '../src/sending/repository';
import { doc } from './documents';
import { Browser } from './helpers';

const entry = (type: string, id: string, title: string, attrs = {}) => ({
  type,
  attrs: { id, ...attrs },
  content: [
    { type: 'itemTitle', content: [{ type: 'text', text: title }] },
    { type: 'itemDetails', content: [{ type: 'paragraph', attrs: { id: `${id}-d` } }] },
  ],
});
const QUESTIONS = {
  type: 'questions',
  content: [
    entry('question', 'q-long', 'What do you sell?', { kind: 'long' }),
    entry('question', 'q-many', 'Which languages?', {
      kind: 'many',
      choices: 'German\nArabic\nHindi',
    }),
  ],
};
const OPTIONS = {
  type: 'options',
  attrs: { id: 'hosting' },
  content: [
    entry('option', 'o-small', 'Small', { price: 500 }),
    entry('option', 'o-large', 'Large', { price: 5000 }),
  ],
};
const CHECKLIST = {
  type: 'checklist',
  content: [
    entry('task', 't-theirs', 'Invite me', { owner: 'customer' }),
    entry('task', 't-mine', 'Make a plan', { owner: 'freelancer' }),
  ],
};

let id: string;
let projectId: string;
let address: string;
const customer = new Browser();

async function read() {
  const found = await readThread(env.DB, id);
  const document = await openDocument(env.DB, id);
  if (!found || !document) throw new Error('missing');
  return { ...found, document, version: found.thread.versions[0]?.id ?? '' };
}
async function send(action: string, part: object) {
  await env.DB.prepare('UPDATE documents SET action = ? WHERE id = ?').bind(action, id).run();
  const { document } = await read();
  const saved = await saveDocument(env.DB, id, {
    ...document,
    content: checkDocument(doc(part as never)) as DocJson,
  });
  expect(saved).not.toBe('conflict');
  const newest = (await read()).document;
  expect(await sendVersion(env.DB, newest, bodyOf(newest, 'Me', '2099-01-01'))).toBe(true);
}
async function act(path: string, fields: Record<string, string>) {
  const { version } = await read();
  return customer.post(`${address}/${path}`, { version, ...fields });
}

beforeEach(async () => {
  const made = await createProject(env.DB, {
    customer: 'Fern & Fold',
    title: 'Online shop',
    currency: 'EUR',
    person: { name: 'Lina', email: 'lina@fern.example' },
  });
  ({ documentId: id, projectId } = made);
  const [person] = (await read()).project.people;
  if (!person) throw new Error('missing');
  address = `/p/${await linkToken(env.AUTH_SECRET, person)}`;
});

describe('answers', () => {
  it('are saved while the customer writes, one line at a time', async () => {
    await send('answers', QUESTIONS);
    const saved = await act('answers', {
      line: 'q-long',
      [fieldOf('q-long')]: 'Plants\r\nand pots',
    });
    expect(saved.status).toBe(200);
    await act('answers', { line: 'q-many', [fieldOf('q-many')]: 'Arabic' });
    expect((await read()).thread.answers).toEqual({
      'q-long': 'Plants\nand pots',
      'q-many': 'Arabic',
    });
    expect(await (await customer.get(address)).text()).toContain('Plants\nand pots');
  });

  it('are refused when they are not one of the choices, or not a question', async () => {
    await send('answers', QUESTIONS);
    const wrong = await act('answers', { line: 'q-many', [fieldOf('q-many')]: 'Latin' });
    expect(wrong.status).toBe(422);
    await act('answers', { line: 'other', [fieldOf('other')]: 'x' });
    expect((await read()).thread.answers).toEqual({});
  });

  it('are complete with one button, also without scripts', async () => {
    await send('answers', QUESTIONS);
    await act('agree', { [fieldOf('q-long')]: 'Plants', [fieldOf('q-many')]: 'German' });
    const { thread } = await read();
    expect(thread.agreement).toMatchObject({
      name: 'Lina',
      answers: { 'q-long': 'Plants', 'q-many': 'German' },
    });
    const late = await act('answers', { line: 'q-long', [fieldOf('q-long')]: 'Shoes' });
    expect(late.status).toBe(409);
    expect((await read()).thread.agreement?.answers['q-long']).toBe('Plants');
    // The next draft can use them.
    const [source] = (await readProofs(env.DB, projectId)).sources;
    expect(source?.kind).toBe('answers');
  });
});

describe('options', () => {
  it('need a choice before the agreement, and the record keeps it', async () => {
    await send('agree', OPTIONS);
    const without = await act('agree', { name: 'Lina Berg' });
    expect(without.status).toBe(422);
    const page = await without.text();
    expect(page).toContain('Choose one of the options first.');
    expect(page).toContain('value="Lina Berg"');
    expect((await act('agree', { name: 'Lina Berg', [fieldOf('hosting')]: 'q' })).status).toBe(409);
    await act('agree', { name: 'Lina Berg', [fieldOf('hosting')]: 'o-large' });
    expect((await read()).thread.agreement?.answers).toEqual({ hosting: 'o-large' });
  });
});

describe('the checklist', () => {
  it('is complete when the customer ticked each of their points', async () => {
    await send('complete', CHECKLIST);
    const open = await act('agree', {});
    expect(await open.text()).toContain('Some points of the list are not ticked yet.');
    expect((await act('answers', { line: 't-mine', [fieldOf('t-mine')]: 'yes' })).status).toBe(200);
    expect((await read()).thread.answers['t-mine']).toBeUndefined();
    await act('agree', { [fieldOf('t-theirs')]: 'yes' });
    expect((await read()).thread.agreement?.answers).toEqual({ 't-theirs': 'yes' });
  });
});

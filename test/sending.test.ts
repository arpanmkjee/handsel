import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDocument, saveDocument } from '../src/documents/repository';
import type { DocJson } from '../src/editor/schema';
import { dateIn } from '../src/lib/days';
import { linkToken } from '../src/lib/personal-link';
import { createProject } from '../src/projects/repository';
import { bodyOf } from '../src/sending/body';
import {
  addComment,
  agree,
  closeVersion,
  readThread,
  reopenVersion,
  replyTo,
  sendVersion,
} from '../src/sending/repository';
import { type State, stateOf } from '../src/sending/state';
import { doc, paragraph, withItem } from './documents';
import { Browser, signIn } from './helpers';

const FUTURE = '2099-01-01';
const today = dateIn('UTC');
let id: string;

async function read() {
  const found = await readThread(env.DB, id);
  const document = await openDocument(env.DB, id);
  if (!found || !document) throw new Error('missing');
  return { ...found, document, newest: found.thread.versions[0], person: found.project.people[0] };
}
async function write(content: DocJson) {
  const { document } = await read();
  return saveDocument(env.DB, id, { ...document, content });
}
async function send(expiresOn: string | null = FUTURE) {
  const { document } = await read();
  return sendVersion(env.DB, document, bodyOf(document, 'Northlight', expiresOn));
}
async function state(): Promise<State> {
  return stateOf((await read()).thread, today);
}
async function sign(versionId?: string, day = today) {
  const { newest, person } = await read();
  if (!person) throw new Error('missing');
  return agree(env.DB, versionId ?? newest?.id ?? '', person, 'Lina Berg', day);
}
async function comment(wantsChange: boolean, versionId?: string) {
  const { newest, person } = await read();
  if (!person) throw new Error('missing');
  const words = { lineId: 'i1', lineText: 'Checkout', body: 'Add invoices.', wantsChange };
  return addComment(env.DB, { versionId: versionId ?? newest?.id ?? '', person, ...words });
}
async function address() {
  const { person } = await read();
  if (!person) throw new Error('missing');
  return `/p/${await linkToken(env.AUTH_SECRET, person)}`;
}

beforeEach(async () => {
  const made = await createProject(env.DB, {
    customer: 'Fern & Fold',
    title: 'Online shop',
    currency: 'EUR',
    person: { name: 'Lina', email: 'lina@fern.example' },
  });
  id = made.documentId;
  await write(withItem({ effort: '8 days', assumptions: 'Texts are ready.' }));
});

describe('a sent version', () => {
  it('never changes, not even with direct access to the database', async () => {
    expect(await send()).toBe(true);
    await expect(env.DB.prepare(`UPDATE versions SET body = '{}'`).run()).rejects.toThrow(
      'never changes',
    );
    await write(withItem({ price: 900 }));
    expect(JSON.stringify((await read()).newest?.body)).toContain('"price":5');
  });

  it('is not made from a draft that changed in the meantime', async () => {
    const { document } = await read();
    await write(withItem({ price: 900 }));
    expect(await sendVersion(env.DB, document, bodyOf(document, 'Northlight', FUTURE))).toBe(false);
  });

  it('does not hold effort and assumptions', async () => {
    await send();
    const body = JSON.stringify((await read()).newest?.body);
    expect(body).not.toContain('8 days');
    expect(body).not.toContain('Texts are ready');
  });
});

describe('effort and assumptions', () => {
  it('go to the customer only when the freelancer turns them on', async () => {
    const content = withItem({ effort: '8 days', assumptions: 'Texts are ready.' });
    const open = content.content.map((part) =>
      part.type === 'scope' ? { ...part, attrs: { showsEffort: true } } : part,
    );
    await write({ ...content, content: open });
    await send();
    const page = await (await new Browser().get(await address())).text();
    expect(page).toContain('8 days');
    expect(page).toContain('Texts are ready.');
  });
});

describe('the states', () => {
  it('say who acts next', async () => {
    expect(await state()).toBe('draft');
    await send();
    expect(await state()).toBe('customer');
    await comment(true);
    expect(await state()).toBe('freelancer');
    const [asked] = (await read()).thread.comments;
    await replyTo(env.DB, asked?.id ?? '', 'Yes', 'accepted');
    // The promise is not sent yet.
    expect(await state()).toBe('freelancer');
    await write(withItem({ price: 900 }));
    await send();
    expect(await state()).toBe('customer');
    expect(await sign()).toBe(true);
    expect(await state()).toBe('agreed');
  });

  it('close after the last day, and after a refusal that can be taken back', async () => {
    await send('2020-01-01');
    expect(await state()).toBe('closed');
    await send();
    const versionId = (await read()).newest?.id ?? '';
    await closeVersion(env.DB, versionId, 'declined', 'Too late');
    expect(await state()).toBe('closed');
    await reopenVersion(env.DB, versionId);
    expect(await state()).toBe('customer');
    await closeVersion(env.DB, versionId, 'withdrawn');
    await reopenVersion(env.DB, versionId);
    expect(await state()).toBe('closed');
  });
});

describe('an agreement', () => {
  it('keeps the name, the email and exactly the text that was sent', async () => {
    await send();
    const { newest } = await read();
    await sign();
    const record = await env.DB.prepare('SELECT * FROM agreements WHERE document_id = ?')
      .bind(id)
      .first<Record<string, string>>();
    expect(record).toMatchObject({
      name: 'Lina Berg',
      email: 'lina@fern.example',
      company: 'Fern & Fold',
      hash: newest?.hash,
    });
    expect(JSON.parse(record?.body ?? '')).toEqual(newest?.body);
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(record?.body));
    const hex = [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0'));
    expect(hex.join('')).toBe(record?.hash);
  });

  it('happens only one time, also with two clicks at once', async () => {
    await send();
    expect((await Promise.all([sign(), sign()])).filter(Boolean)).toHaveLength(1);
    expect(await sign()).toBe(false);
  });

  it('is not possible for an old version', async () => {
    await send();
    const old = (await read()).newest?.id;
    await write(withItem({ price: 900 }));
    await send();
    expect(await sign(old)).toBe(false);
    expect(await sign()).toBe(true);
  });

  it('is not possible while a change is open or promised', async () => {
    await send();
    await comment(true);
    expect(await sign()).toBe(false);
    expect(await send()).toBe(false);
    const [asked] = (await read()).thread.comments;
    await replyTo(env.DB, asked?.id ?? '', 'Yes', 'accepted');
    expect(await sign()).toBe(false);
    expect(await send()).toBe(true);
    expect(await sign()).toBe(true);
  });

  it('says that a promised line changed only when it did', async () => {
    await send();
    await comment(true);
    const [asked] = (await read()).thread.comments;
    const page = async () => (await new Browser().get(await address())).text();
    await replyTo(env.DB, asked?.id ?? '', 'Yes', 'accepted');
    expect(await page()).toContain('Northlight Studio will change this');
    await send();
    expect(await page()).toContain('Northlight Studio replied');
    await write(withItem({ price: 700 }));
    await send();
    expect(await page()).toContain('Northlight Studio changed this');
    expect(await page()).not.toContain('will change this');
    // It stays true when a later version changes something else.
    await send();
    expect(await page()).toContain('Northlight Studio changed this');
    await write(doc(paragraph('p1')));
    await send();
    expect(await page()).toContain('Northlight Studio changed this');
  });

  it('is possible after a "no" to the change, and with a normal comment', async () => {
    await send();
    await comment(true);
    const [asked] = (await read()).thread.comments;
    expect(await replyTo(env.DB, asked?.id ?? '', 'Text', 'answered')).toBe(false);
    await replyTo(env.DB, asked?.id ?? '', 'It is not part of this.', 'kept');
    await comment(false);
    expect(await sign()).toBe(true);
  });

  it('is not possible after the last day or a refusal', async () => {
    await send('2026-01-31');
    expect(await sign(undefined, '2026-02-01')).toBe(false);
    const versionId = (await read()).newest?.id ?? '';
    await closeVersion(env.DB, versionId, 'declined');
    expect(await sign(undefined, '2026-01-31')).toBe(false);
    await reopenVersion(env.DB, versionId);
    expect(await sign(undefined, '2026-01-31')).toBe(true);
  });

  it('is only for a person of the same project', async () => {
    await send();
    const other = await createProject(env.DB, {
      customer: 'Other',
      title: 'Other',
      currency: 'EUR',
      person: { name: 'Max', email: 'max@other.example' },
    });
    const person = (await readThread(env.DB, other.documentId))?.project.people[0];
    const { newest } = await read();
    if (!person) throw new Error('missing');
    expect(await agree(env.DB, newest?.id ?? '', person, 'Max', today)).toBe(false);
  });

  it('stops every later change', async () => {
    await send();
    await sign();
    expect(await write(withItem({ price: 1 }))).toBe('conflict');
    expect(await send()).toBe(false);
    expect(await comment(true)).toBe(false);
    expect(await closeVersion(env.DB, (await read()).newest?.id ?? '', 'declined')).toBe(false);
    for (const sql of [`UPDATE agreements SET name = 'X'`, 'DELETE FROM agreements']) {
      await expect(env.DB.prepare(sql).run()).rejects.toThrow('never');
    }
  });

  it('stays when the project is deleted', async () => {
    await send();
    await sign();
    const { project } = await read();
    const browser = await signIn();
    await browser.post(`/projects/${project.id}/delete`);
    expect(await readThread(env.DB, id)).toBeNull();
    const record = await env.DB.prepare('SELECT name FROM agreements WHERE document_id = ?')
      .bind(id)
      .first();
    expect(record).toEqual({ name: 'Lina Berg' });
  });
});

describe('the personal link', () => {
  it('opens the page without a sign-in, and changes nothing', async () => {
    await send();
    const path = await address();
    const response = await new Browser().get(path);
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('Card payment.');
    expect(html).not.toContain('8 days');
    expect(await state()).toBe('customer');
    for (const act of ['agree', 'comments', 'decline', 'reopen']) {
      expect((await new Browser().get(`${path}/${act}`)).status).not.toBe(200);
    }
  });

  it('stops when the freelancer makes a new one', async () => {
    await send();
    const path = await address();
    const { person } = await read();
    await (await signIn()).post(`/people/${person?.id}/link`);
    expect((await new Browser().get(path)).status).toBe(404);
    expect((await new Browser().get(await address())).status).toBe(200);
  });

  it('does not work with a wrong signature, and shows no draft', async () => {
    const path = await address();
    const wrong = path.slice(0, -1) + (path.endsWith('0') ? '1' : '0');
    expect((await new Browser().get(wrong)).status).toBe(404);
    expect(await (await new Browser().get(path)).text()).not.toContain('Card payment.');
  });

  it('takes a comment, a refusal and an agreement', async () => {
    await send();
    const path = await address();
    const customer = new Browser();
    const version = (await read()).newest?.id ?? '';
    const said = await customer.post(`${path}/comments`, {
      version,
      line: 'i1',
      text: '<b>Invoices?</b>',
      change: '',
    });
    expect(said.status).toBe(303);
    expect(await (await customer.get(path)).text()).toContain('&lt;b&gt;Invoices?&lt;/b&gt;');
    await customer.post(`${path}/decline`, { version, note: 'No' });
    expect(await state()).toBe('closed');
    await customer.post(`${path}/reopen`, { version });
    expect((await customer.post(`${path}/agree`, { version, name: '' })).status).toBe(422);
    expect((await customer.post(`${path}/agree`, { version, name: 'Lina Berg' })).status).toBe(303);
    expect((await customer.post(`${path}/agree`, { version, name: 'Lina Berg' })).status).toBe(409);
    expect(await state()).toBe('agreed');
  });

  it('refuses a line that is not in the version', async () => {
    await send();
    const version = (await read()).newest?.id ?? '';
    const path = await address();
    const response = await new Browser().post(`${path}/comments`, {
      version,
      line: 'x',
      text: 'a',
    });
    expect(response.status).toBe(409);
  });
});

describe('sending from the page', () => {
  it('asks for complete items and a day that is not over', async () => {
    const browser = await signIn();
    const { document } = await read();
    const fields = (expiresOn: string) => ({
      revision: String(document.revision),
      scopeRevision: String(document.scopeRevision),
      expiresOn,
    });
    for (const day of ['', '2020-01-01', '2027-02-30']) {
      expect((await browser.post(`/documents/${id}/send`, fields(day))).status).toBe(422);
    }
    const sent = await browser.post(`/documents/${id}/send`, fields(FUTURE));
    expect(sent.headers.get('Location')).toBe(`/documents/${id}/share`);
    const share = await (await browser.get(`/documents/${id}/share`)).text();
    expect(share).toContain(`https://handsel.example${await address()}`);
    await write(withItem({ price: null }));
    const { document: later } = await read();
    const refused = await browser.post(`/documents/${id}/send`, {
      ...fields(FUTURE),
      revision: String(later.revision),
      scopeRevision: String(later.scopeRevision),
    });
    expect(refused.status).toBe(422);
  });

  it('gives a Word file with the text and the total', async () => {
    const response = await (await signIn()).get(`/documents/${id}/word`);
    expect(response.headers.get('Content-Disposition')).toContain('Online%20shop.docx');
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 2))).toBe('PK');
  });
});

describe('news for the freelancer', () => {
  it('goes out by email only with a key, and an error does not lose the comment', async () => {
    await send();
    const version = (await read()).newest?.id ?? '';
    const path = await address();
    const request = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('down'));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const words = { version, line: 'i1', text: 'Hello' };
    await new Browser().post(`${path}/comments`, words);
    expect(request).not.toHaveBeenCalled();
    const keys = {
      RESEND_API_KEY: 'k',
      EMAIL_FROM: 'a@x.example',
      FREELANCER_EMAIL: 'b@x.example',
    };
    expect((await new Browser(keys).post(`${path}/comments`, words)).status).toBe(303);
    expect(request).toHaveBeenCalledOnce();
    expect((await read()).thread.comments).toHaveLength(2);
  });
});

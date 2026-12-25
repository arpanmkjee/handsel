import { env } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';
import type { OpenDocument } from '../src/documents/document';
import { openDocument, saveDocument } from '../src/documents/repository';
import { joinScope, splitScope } from '../src/documents/scope';
import { createProject } from '../src/projects/repository';
import { doc, item, paragraph, scope, withItem } from './documents';
import { Browser, signIn } from './helpers';

let id: string;
let projectId: string;

const read = async (documentId = id) => (await openDocument(env.DB, documentId)) as OpenDocument;
const save = async (content: ReturnType<typeof doc>, from?: OpenDocument, documentId = id) => {
  const { revision, scopeRevision } = from ?? (await read(documentId));
  return saveDocument(env.DB, documentId, { revision, scopeRevision, title: 'Shop', content });
};
async function secondDocument() {
  const second = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO documents (id, project_id, template, title, draft, updated_at)
     VALUES (?, ?, 'technical', 'How it works', ?, 0)`,
  )
    .bind(second, projectId, JSON.stringify(doc(paragraph('t1'), { type: 'scope' })))
    .run();
  return second;
}

beforeEach(async () => {
  ({ documentId: id, projectId } = await createProject(env.DB, {
    customer: 'Fern & Fold',
    title: 'Shop',
    currency: 'EUR',
    person: { name: 'Lina Berg', email: 'lina@fern.test' },
  }));
});

describe('the scope of a project', () => {
  it('goes out of a document and into it again', () => {
    const { draft, scope: items } = splitScope(withItem());
    expect(JSON.stringify(draft)).not.toContain('Checkout');
    expect(joinScope(draft, items as never)).toEqual(withItem());
    expect(splitScope(doc(paragraph('p1'))).scope).toBeNull();
  });
});

describe('saving a document', () => {
  it('opens a new proposal that follows its own rules', async () => {
    const { content } = await read();
    expect(await save(content as never)).toEqual({ revision: 2, scopeRevision: 1 });
    expect((await read()).content).toEqual(content);
  });

  it('saves the text, and raises the scope number only when the scope changed', async () => {
    expect(await save(withItem())).toEqual({ revision: 2, scopeRevision: 2 });
    expect(await save(withItem())).toEqual({ revision: 3, scopeRevision: 2 });
    expect(await read()).toMatchObject({ revision: 3, scopeRevision: 2, content: withItem() });
  });

  it('lets only one of two saves from the same revision win', async () => {
    const from = await read();
    const results = await Promise.all([
      save(withItem({ price: 100 }), from),
      save(withItem({ price: 200 }), from),
    ]);
    const winner = results.findIndex((result) => result !== 'conflict');
    expect(results.filter((result) => result === 'conflict')).toHaveLength(1);
    expect((await read()).content).toEqual(withItem({ price: winner === 0 ? 100 : 200 }));
  });

  it('refuses an old scope from another document, and changes nothing', async () => {
    const second = await secondDocument();
    const old = await read(second);
    await save(withItem({ price: 100 }));
    expect(await save(doc(paragraph('new'), scope(item('i9'))), old, second)).toBe('conflict');
    const now = await read(second);
    expect(now.revision).toBe(1);
    expect(now.content).toEqual(doc(paragraph('t1'), scope(item('i1', { price: 100 }))));
  });

  it('keeps the scope of the project when a document has no scope part', async () => {
    await save(withItem());
    await save(doc(paragraph('p1')));
    expect((await read()).content).toEqual(doc(paragraph('p1')));
    expect((await read(await secondDocument())).content).toEqual(
      doc(paragraph('t1'), scope(item('i1'))),
    );
  });
});

describe('the save address', () => {
  const body = { revision: 1, scopeRevision: 1, title: 'Shop', content: withItem() };

  it('saves, and answers with the new numbers', async () => {
    const response = await (await signIn()).postJson(`/documents/${id}/save`, body);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revision: 2, scopeRevision: 2 });
  });

  it('answers 409 for an old revision', async () => {
    const browser = await signIn();
    await browser.postJson(`/documents/${id}/save`, body);
    expect((await browser.postJson(`/documents/${id}/save`, body)).status).toBe(409);
  });

  it.each([
    [{ ...body, content: doc({ type: 'script' }) }],
    [{ ...body, revision: '1' }],
    [{ ...body, title: 'x'.repeat(121) }],
    [{ ...body, title: undefined }],
    [null],
  ])('refuses the wrong request %#', async (wrong) => {
    expect((await (await signIn()).postJson(`/documents/${id}/save`, wrong)).status).toBe(422);
    expect((await read()).revision).toBe(1);
  });

  it('answers 404 for a document that does not exist', async () => {
    const response = await (await signIn()).postJson(
      `/documents/${crypto.randomUUID()}/save`,
      body,
    );
    expect(response.status).toBe(404);
  });

  it('is closed for visitors and for other sites', async () => {
    expect((await new Browser().postJson(`/documents/${id}/save`, body)).status).toBe(401);
    const browser = await signIn();
    for (const headers of [{}, { Origin: 'https://evil.example' }]) {
      const response = await browser.postJson(`/documents/${id}/save`, body, headers as never);
      expect(response.status).toBe(403);
    }
    expect((await read()).revision).toBe(1);
  });
});

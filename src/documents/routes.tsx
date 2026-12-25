import type { Context } from 'hono';
import { Hono } from 'hono';
import { checkDocument } from '../editor/schema';
import type { AppEnv } from '../env';
import { ID } from '../lib/id';
import { MAX_NAME } from '../projects/form';
import { render } from '../ui/render';
import type { SaveInput } from './document';
import { openDocument, saveDocument } from './repository';
import { EditorPage } from './views';

export const documentRoutes = new Hono<AppEnv>();

async function readSave(c: Context): Promise<SaveInput | null> {
  const body = await c.req.json<Partial<SaveInput> | null>().catch(() => null);
  const { revision, scopeRevision, title } = body ?? {};
  const content = checkDocument(body?.content);
  if (!Number.isInteger(revision) || !Number.isInteger(scopeRevision) || !content) return null;
  if (typeof title !== 'string' || title.length > MAX_NAME) return null;
  return { revision, scopeRevision, title, content } as SaveInput;
}

documentRoutes.get(`/documents/${ID}`, async (c) => {
  const document = await openDocument(c.env.DB, c.req.param('id'));
  return document ? render(c, <EditorPage document={document} />) : c.notFound();
});

documentRoutes.post(`/documents/${ID}/save`, async (c) => {
  const id = c.req.param('id');
  const input = await readSave(c);
  if (!input) return c.json({ error: 'wrong' }, 422);
  const saved = await saveDocument(c.env.DB, id, input);
  if (saved !== 'conflict') return c.json(saved);
  // With the newer text, the editor can see if only the answer to its own save was lost.
  const newer = await openDocument(c.env.DB, id);
  return newer ? c.json(newer, 409) : c.json({ error: 'missing' }, 404);
});

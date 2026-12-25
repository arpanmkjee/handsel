import type { Context } from 'hono';
import { Hono } from 'hono';
import { checkDocument } from '../editor/schema';
import type { AppEnv } from '../env';
import { ID } from '../lib/id';
import { MAX_NAME } from '../projects/form';
import { documentExists, type SaveInput, saveDocument } from './repository';

export const documentRoutes = new Hono<AppEnv>();

async function readSave(c: Context): Promise<SaveInput | null> {
  const body = await c.req.json<Partial<SaveInput> | null>().catch(() => null);
  const { revision, scopeRevision, title } = body ?? {};
  const content = checkDocument(body?.content);
  if (!Number.isInteger(revision) || !Number.isInteger(scopeRevision) || !content) return null;
  if (typeof title !== 'string' || title.length > MAX_NAME) return null;
  return { revision, scopeRevision, title, content } as SaveInput;
}

documentRoutes.post(`/documents/${ID}/save`, async (c) => {
  const id = c.req.param('id');
  const input = await readSave(c);
  if (!input) return c.json({ error: 'wrong' }, 422);
  const saved = await saveDocument(c.env.DB, id, input);
  if (saved !== 'conflict') return c.json(saved);
  return (await documentExists(c.env.DB, id))
    ? c.json({ error: 'conflict' }, 409)
    : c.json({ error: 'missing' }, 404);
});

import type { Context } from 'hono';
import { checkDocument } from '../editor/schema';
import { MAX_NAME } from '../projects/form';
import type { SaveInput } from './document';

/** What the editor sends when it saves, or null when something is wrong with it. */
export async function readSave(c: Context): Promise<SaveInput | null> {
  const body = await c.req.json<Partial<SaveInput> | null>().catch(() => null);
  const { revision, scopeRevision, title } = body ?? {};
  const content = checkDocument(body?.content);
  if (!Number.isInteger(revision) || !Number.isInteger(scopeRevision) || !content) return null;
  if (typeof title !== 'string' || title.length > MAX_NAME) return null;
  return { revision, scopeRevision, title, content } as SaveInput;
}

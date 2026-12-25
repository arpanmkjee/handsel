import type { Context } from 'hono';
import { Hono } from 'hono';
import { aiOf } from '../ai/service';
import { readProofs } from '../ai/sources';
import { checkDocument } from '../editor/schema';
import type { AppEnv } from '../env';
import { dateIn } from '../lib/days';
import { ID } from '../lib/id';
import { MAX_NAME } from '../projects/form';
import { readThread } from '../sending/repository';
import { isSent, stateOf } from '../sending/state';
import { render } from '../ui/render';
import type { EditorData, SaveInput } from './document';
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
  const id = c.req.param('id');
  const [document, found] = await Promise.all([
    openDocument(c.env.DB, id),
    readThread(c.env.DB, id),
  ]);
  if (!document || !found) return c.notFound();
  const { thread, project } = found;
  // An agreed text cannot change, so there is nothing to edit.
  if (thread.agreement) return c.redirect(`/documents/${id}/preview`, 303);
  const data: EditorData = {
    ...document,
    ...(await readProofs(c.env.DB, project.id)),
    ai: aiOf(c.env)?.name ?? null,
    state: stateOf(thread, dateIn(c.env.TIME_ZONE)),
    sentNumber: thread.versions[0]?.number ?? 0,
    isSent: isSent(thread),
    comments: thread.comments,
  };
  return render(c, <EditorPage document={data} />);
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

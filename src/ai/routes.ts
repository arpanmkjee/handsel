import { Hono } from 'hono';
import { openDocument } from '../documents/repository';
import type { AppEnv } from '../env';
import { ID } from '../lib/id';
import { readSettings } from '../library/settings';
import { WAYS, type Way } from './events';
import { improve } from './improve';
import { targetsIn } from './sections';
import { aiOf } from './service';
import { addSource, deleteSource, readProofs, readSources, saveProofs } from './sources';
import { readCall, streamDraft } from './stream';

export const aiRoutes = new Hono<AppEnv>();

const readJson = async <Body>(request: { json(): Promise<unknown> }): Promise<Partial<Body>> => {
  const body = await request.json().catch(() => null);
  return body && typeof body === 'object' ? body : {};
};

/** Saves the pasted text, and then writes the empty sections of the document from it. */
aiRoutes.post(`/documents/${ID}/draft`, async (c) => {
  const document = await openDocument(c.env.DB, c.req.param('id'));
  if (!document) return c.json({ error: 'missing' }, 404);
  const call = await readCall(c);
  if ('error' in call) return c.json(call, 422);
  // First, so that the text is safe when the AI fails.
  if (call.text) await addSource(c.env.DB, document.projectId, 'call', call.text).run();

  const ai = aiOf(c.env);
  if (!ai) return c.json({ error: 'no-ai' }, 503);
  const sources = await readSources(c.env.DB, document.projectId);
  if (sources.length === 0) return c.json({ error: 'no-source' }, 422);
  const targets = targetsIn(document.content);
  if (targets.length === 0) return c.json({ error: 'full' }, 422);

  const { name: seller } = await readSettings(c.env);
  const { customer } = document;
  return streamDraft(c, ai, { targets, sources, customer, seller }, (proofs) =>
    saveProofs(c.env.DB, proofs),
  );
});

aiRoutes.post(`/documents/${ID}/improve`, async (c) => {
  const { text, way } = await readJson<{ text: unknown; way: Way }>(c.req);
  if (
    typeof text !== 'string' ||
    !text.trim() ||
    text.length > 4000 ||
    !way ||
    !WAYS.includes(way)
  ) {
    return c.json({ error: 'wrong' }, 422);
  }
  const ai = aiOf(c.env);
  const improved = ai && (await improve(ai, text, way));
  return improved ? c.json(improved) : c.json({ error: 'failed' }, 502);
});

aiRoutes.get(`/projects/${ID}/sources`, async (c) =>
  c.json((await readProofs(c.env.DB, c.req.param('id'))).sources),
);

aiRoutes.post(`/sources/${ID}/delete`, async (c) => {
  await deleteSource(c.env.DB, c.req.param('id'));
  return c.json({ ok: true });
});

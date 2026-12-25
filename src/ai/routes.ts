import { Hono } from 'hono';
import { stream } from 'hono/streaming';
import { openDocument } from '../documents/repository';
import type { AppEnv } from '../env';
import { ID } from '../lib/id';
import { writeDraft } from './draft';
import { WAYS, type Way } from './events';
import { improve } from './improve';
import type { Proof } from './lines';
import { targetsIn } from './sections';
import { aiOf } from './service';
import { addSource, deleteSource, readProofs, readSources, saveProofs } from './sources';

export const aiRoutes = new Hono<AppEnv>();

/** About five hours of talking. */
const MAX_SOURCE = 300_000;

const readJson = async <Body>(request: { json(): Promise<unknown> }): Promise<Partial<Body>> => {
  const body = await request.json().catch(() => null);
  return body && typeof body === 'object' ? body : {};
};

/** Saves the pasted text, and then writes the empty sections of the document from it. */
aiRoutes.post(`/documents/${ID}/draft`, async (c) => {
  const document = await openDocument(c.env.DB, c.req.param('id'));
  if (!document) return c.json({ error: 'missing' }, 404);
  const { text } = await readJson<{ text: unknown }>(c.req);
  const body = typeof text === 'string' ? text.trim() : '';
  if (body.length > MAX_SOURCE) return c.json({ error: 'long' }, 422);
  // First, so that the text is safe when the AI fails.
  if (body) await addSource(c.env.DB, document.projectId, 'call', body).run();

  const ai = aiOf(c.env);
  if (!ai) return c.json({ error: 'no-ai' }, 503);
  const sources = await readSources(c.env.DB, document.projectId);
  if (sources.length === 0) return c.json({ error: 'no-source' }, 422);
  const targets = targetsIn(document.content);
  if (targets.length === 0) return c.json({ error: 'full' }, 422);

  c.header('Content-Type', 'application/x-ndjson; charset=utf-8');
  return stream(c, async (out) => {
    const proofs: Proof[] = [];
    try {
      const { customer } = document;
      const input = { targets, sources, customer, seller: c.env.FREELANCER_NAME };
      for await (const { event, proof } of writeDraft(ai, input)) {
        // The last line says that the proofs are saved too.
        if (event.type === 'end' || event.type === 'failed') await saveProofs(c.env.DB, proofs);
        if (proof) proofs.push(proof);
        await out.write(`${JSON.stringify(event)}\n`);
        if (out.aborted) return;
      }
    } finally {
      if (out.aborted && proofs.length) await saveProofs(c.env.DB, proofs);
    }
  });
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

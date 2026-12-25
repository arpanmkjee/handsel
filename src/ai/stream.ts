import type { Context } from 'hono';
import { stream } from 'hono/streaming';
import { type DraftInput, writeDraft } from './draft';
import type { Proof } from './lines';
import type { AiService } from './service';

/** About five hours of talking. */
export const MAX_SOURCE = 300_000;

/** Sends each line as soon as it is written. The proofs are saved before the last line. */
export function streamDraft(
  c: Context,
  ai: AiService,
  input: DraftInput,
  save: (proofs: Proof[]) => Promise<unknown> = async () => {},
) {
  c.header('Content-Type', 'application/x-ndjson; charset=utf-8');
  return stream(c, async (out) => {
    const proofs: Proof[] = [];
    try {
      for await (const { event, proof } of writeDraft(ai, input)) {
        // The last line says that the proofs are saved too.
        if (event.type === 'end' || event.type === 'failed') await save(proofs);
        if (proof) proofs.push(proof);
        await out.write(`${JSON.stringify(event)}\n`);
        if (out.aborted) return;
      }
    } finally {
      if (out.aborted && proofs.length) await save(proofs);
    }
  });
}

/** The text that somebody pasted, or why it cannot be used. */
export async function readCall(c: Context): Promise<{ text: string } | { error: 'long' }> {
  const body = await c.req.json<{ text?: unknown } | null>().catch(() => null);
  const text = typeof body?.text === 'string' ? body.text.trim() : '';
  return text.length > MAX_SOURCE ? { error: 'long' } : { text };
}

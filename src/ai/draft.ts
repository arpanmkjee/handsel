import type { DraftEvent } from './events';
import { type Proof, readLine } from './lines';
import { draftPrompt } from './prompt';
import { quoteFinder } from './quotes';
import type { Target } from './sections';
import { type AiService, linesOf } from './service';
import type { Source } from './sources';

const MAX_LINES = 200;

export interface DraftInput {
  targets: Target[];
  sources: Source[];
  customer: string;
  seller: string;
}

/** Writes the empty sections. Each line is checked before anybody sees it. */
export async function* writeDraft(
  ai: AiService,
  { targets, sources, customer, seller }: DraftInput,
): AsyncGenerator<{ event: DraftEvent; proof: Proof | null }> {
  const findQuote = quoteFinder(sources);
  const prompt = draftPrompt(
    targets,
    sources.map(({ body }) => body),
    customer,
    seller,
  );
  const filled = new Set<string>();
  let count = 0;
  let isComplete = false;
  try {
    for await (const line of linesOf(ai.write(prompt))) {
      const written = readLine(line, targets, findQuote);
      if (written?.event.type !== 'line') continue;
      if (++count > MAX_LINES) break;
      filled.add(written.event.headingId);
      yield written;
    }
    isComplete = true;
  } catch (cause) {
    console.error('The AI did not finish the draft.', cause);
  }
  if (isComplete) {
    // The server counts, so a section never stays empty without a word.
    for (const { headingId } of targets) {
      if (!filled.has(headingId)) yield { event: { type: 'nothing', headingId }, proof: null };
    }
  }
  yield { event: { type: isComplete ? 'end' : 'failed' }, proof: null };
}

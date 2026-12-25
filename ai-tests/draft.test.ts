import { describe, expect, it } from 'vitest';
import { writeDraft } from '../src/ai/draft';
import { hasFact } from '../src/ai/facts';
import { quoteFinder } from '../src/ai/quotes';
import { targetsIn } from '../src/ai/sections';
import { aiOf } from '../src/ai/service';
import { contentOf, TEMPLATES } from '../src/documents/templates';
import type { DocJson } from '../src/editor/schema';
import type { Bindings } from '../src/env';
import { CALLS } from './calls';

const { AI_KEY, AI_ADDRESS, AI_MODEL } = process.env;
const ai = aiOf({ AI_KEY, AI_ADDRESS, AI_MODEL } as Bindings);
if (!ai) throw new Error('Set AI_KEY first. These tests send made-up calls to a real AI service.');

const textIn = (part: DocJson): string =>
  part.text ?? (part.content ?? []).map((child) => textIn(child as DocJson)).join('\n');

/** The proposal, with the instruction of the call for "What you get". */
function targetsFor(instruction?: string) {
  const content = contentOf(TEMPLATES.proposal ?? { action: 'sign', sections: [] });
  return targetsIn(content).map((target) =>
    instruction && target.kind === 'scope' ? { ...target, instruction } : target,
  );
}

describe(`drafts from made-up calls, written by ${ai.name}`, () => {
  it.concurrent.each(CALLS)('$name: $trap', async (call) => {
    const { text, has, hasNot, staysEmpty = [], instruction } = call;
    const targets = targetsFor(instruction);
    const lines: { text: string; needsCheck: boolean; quote: string | null }[] = [];
    const empty: string[] = [];
    let isComplete = false;
    const input = {
      targets,
      sources: [{ id: 's', body: text }],
      customer: 'Customer',
      seller: 'Me',
    };
    for await (const { event } of writeDraft(ai, input)) {
      if (event.type === 'end') isComplete = true;
      if (event.type === 'nothing') {
        empty.push(targets.find(({ headingId }) => headingId === event.headingId)?.title ?? '');
      }
      if (event.type !== 'line') continue;
      lines.push({
        text: textIn(event.line),
        needsCheck: JSON.stringify(event.line).includes('"needsCheck":true'),
        quote: event.quote,
      });
    }
    expect(isComplete, 'the AI finished').toBe(true);
    const all = lines.map((line) => line.text).join('\n');

    // The rules of Handsel, for each call.
    const findQuote = quoteFinder(input.sources);
    for (const line of lines) {
      if (line.needsCheck) continue;
      expect(findQuote(line.quote), `has a true source: ${line.text}`).not.toBeNull();
      expect(hasFact(line.text), `has no amount and no date: ${line.text}`).toBe(false);
    }
    // The marks help, but a good draft does not need them.
    const checks = lines.filter(({ needsCheck }) => needsCheck).length;
    expect(checks, `few lines need a check:\n${all}`).toBeLessThanOrEqual(1);

    for (const wanted of has) expect(all).toMatch(wanted);
    for (const trap of hasNot) expect(all).not.toMatch(trap);
    for (const title of staysEmpty) expect(empty).toContain(title);
  });
});

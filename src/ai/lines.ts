import { type DocJson, OWNERS, QUESTION_KINDS } from '../editor/schema';
import type { DraftEvent } from './events';
import { hasFact } from './facts';
import type { quoteFinder } from './quotes';
import type { SectionKind, Target } from './sections';

export interface Proof {
  lineId: string;
  sourceId: string;
  words: string;
}

export interface Written {
  event: DraftEvent;
  proof: Proof | null;
}

const MAX_TITLE = 200;
const MAX_TEXT = 1500;

const read = (value: unknown, max: number) =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
const text = (value: string) => (value ? { content: [{ type: 'text', text: value }] } : {});
const paragraph = (value: string, needsCheck = false): DocJson => ({
  type: 'paragraph',
  attrs: { id: crypto.randomUUID(), needsCheck },
  ...text(value),
});

/** Which kinds of lines the AI can write in each kind of section. */
const ALLOWED: Record<SectionKind, readonly string[]> = {
  text: ['text', 'point'],
  scope: ['item'],
  questions: ['question'],
  options: ['option'],
  checklist: ['task'],
};
const NODE: Record<string, string> = {
  item: 'scopeItem',
  question: 'question',
  option: 'option',
  task: 'task',
};
/** Nobody has to say a question or a task in the call. Everything else is a promise. */
const NEEDS_PROOF: readonly string[] = ['text', 'point', 'item', 'option'];

function attrsOf(type: string, raw: Record<string, unknown>) {
  if (type === 'question') {
    const kind = QUESTION_KINDS.find((one) => one === raw.kind) ?? 'long';
    const choices = (Array.isArray(raw.choices) ? raw.choices : [])
      .map((choice) => read(choice, 120))
      .filter(Boolean);
    const isChoice = kind === 'one' || kind === 'many';
    if (isChoice && choices.length < 2) return { kind: 'long' };
    return isChoice ? { kind, choices: [...new Set(choices)].slice(0, 12).join('\n') } : { kind };
  }
  if (type === 'task') return { owner: OWNERS.find((one) => one === raw.owner) ?? 'customer' };
  if (type === 'option') return { limits: read(raw.limits, 600) };
  return {};
}

/**
 * Turns one line of the AI into a line of the document, or into nothing.
 * It takes only known fields. So a price, a date or an effort that the AI
 * invents as a field cannot get in.
 */
export function readLine(
  source: string,
  targets: Target[],
  findQuote: ReturnType<typeof quoteFinder>,
): Written | null {
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(source.trim().replace(/,$/, ''));
  } catch {
    // Some models add words or a code fence around the lines.
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const target = targets[Number(raw.section) - 1];
  const type = String(raw.type);
  if (!target) return null;
  const { headingId } = target;
  if (type === 'nothing') return { event: { type: 'nothing', headingId }, proof: null };
  if (!ALLOWED[target.kind].includes(type)) return null;

  const title = read(raw.title, MAX_TITLE);
  const details = read(type === 'text' || type === 'point' ? raw.text : raw.details, MAX_TEXT);
  const isEntry = type in NODE;
  if (isEntry ? !title : !details) return null;
  const quote = findQuote(raw.quote);
  const attrs = attrsOf(type, raw);
  const everything = [title, details, ...Object.values(attrs)].join(' ');
  const needsCheck = (NEEDS_PROOF.includes(type) && !quote) || hasFact(everything);

  const id = crypto.randomUUID();
  let line: DocJson;
  if (isEntry) {
    line = {
      type: NODE[type] as string,
      attrs: { id, needsCheck, ...attrs },
      content: [
        { type: 'itemTitle', ...text(title) },
        { type: 'itemDetails', content: [paragraph(details)] },
      ],
    };
  } else {
    const written = paragraph(details, needsCheck);
    line = type === 'point' ? { type: 'listItem', attrs: { id }, content: [written] } : written;
    if (type === 'text') written.attrs = { id, needsCheck };
  }
  return {
    event: { type: 'line', headingId, line, quote: quote?.words ?? null },
    proof: quote && { lineId: id, ...quote },
  };
}

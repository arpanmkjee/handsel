import {
  type DocJson,
  ENTRIES,
  ENTRY_OF,
  type ItemAttrs,
  type OptionAttrs,
  type QuestionAttrs,
} from '../editor/schema';
import type { Action } from './actions';

export interface Missing {
  kind: 'title' | 'price' | 'date' | 'choices' | 'no-items' | 'check' | 'comment';
  /** The line, or null for something that is not on a line. */
  lineId: string | null;
}

/** The choices of a question, one on each line. */
export const choicesIn = (text: string): string[] => [
  ...new Set(
    text
      .split('\n')
      .map((choice) => choice.trim())
      .filter(Boolean),
  ),
];

const hasText = (part: DocJson | undefined): boolean =>
  !!part?.text?.trim() || !!part?.content?.some((child) => hasText(child as DocJson));

/** The part that a document needs for its action. */
const NEEDED: Partial<Record<Action, string>> = {
  sign: 'scope',
  answers: 'questions',
  complete: 'checklist',
};

/** What the freelancer must still write before this document can go to the customer. */
export function missingIn(content: DocJson, action: Action): Missing[] {
  const parts = (content.content ?? []) as DocJson[];
  const missing: Missing[] = [];
  const needed = NEEDED[action];
  const isEmpty = (part: DocJson) => part.type in ENTRY_OF && !part.content?.length;
  if ((needed && !parts.some(({ type }) => type === needed)) || parts.some(isEmpty)) {
    missing.push({ kind: 'no-items', lineId: null });
  }
  // Only a signature needs prices. A scope that is sent alone can leave them empty.
  const needsPrices = action === 'sign';

  const visit = (part: DocJson) => {
    const { id: lineId, needsCheck } = part.attrs ?? {};
    const add = (kind: Missing['kind']) => missing.push({ kind, lineId });
    if (needsCheck) add('check');
    if (ENTRIES.includes(part.type) && !hasText(part.content?.[0] as DocJson)) add('title');
    if (part.type === 'scopeItem') {
      const { price, isIncluded, dueOn, isUndated } = part.attrs as ItemAttrs;
      if (!dueOn && !isUndated) add('date');
      if (needsPrices && price === null && !isIncluded) add('price');
    }
    if (part.type === 'option' && (part.attrs as OptionAttrs).price === null) add('price');
    if (part.type === 'question') {
      const { kind, choices } = part.attrs as QuestionAttrs;
      if ((kind === 'one' || kind === 'many') && choicesIn(choices).length < 2) add('choices');
    }
    for (const child of part.content ?? []) visit(child as DocJson);
  };
  visit(content);
  return missing;
}

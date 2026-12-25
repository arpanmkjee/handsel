import type { DocJson, ItemAttrs } from '../editor/schema';
import type { Action } from './actions';

export interface Missing {
  kind: 'title' | 'price' | 'date' | 'no-items' | 'comment';
  /** The line, or null for something that is not on a line. */
  lineId: string | null;
}

const hasText = (part: DocJson | undefined): boolean =>
  !!part?.text?.trim() || !!part?.content?.some((child) => hasText(child as DocJson));

/** What the freelancer must still write before this document can go to the customer. */
export function missingIn(content: DocJson, action: Action): Missing[] {
  const scope = content.content?.find((part) => part.type === 'scope');
  const items = (scope?.content ?? []) as DocJson[];
  // Only a signature needs prices. A scope that is sent alone can leave them empty.
  const needsPrices = action === 'sign';
  const missing: Missing[] = [];
  if ((scope || needsPrices) && items.length === 0)
    missing.push({ kind: 'no-items', lineId: null });
  for (const item of items) {
    const { id, price, isIncluded, dueOn, isUndated } = item.attrs as ItemAttrs;
    if (!hasText(item.content?.[0] as DocJson)) missing.push({ kind: 'title', lineId: id });
    if (!dueOn && !isUndated) missing.push({ kind: 'date', lineId: id });
    if (needsPrices && price === null && !isIncluded) missing.push({ kind: 'price', lineId: id });
  }
  return missing;
}

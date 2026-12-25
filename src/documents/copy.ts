import type { DocJson } from '../editor/schema';

/**
 * A copy for another place. Each line gets a new id, because comments, answers
 * and source words belong to the old one. Dates never come along, and prices
 * only when the currency is the same.
 */
export function copyOf(part: DocJson, keepsPrices: boolean): DocJson {
  const attrs = { ...part.attrs };
  if ('id' in attrs) attrs.id = crypto.randomUUID();
  if ('needsCheck' in attrs) attrs.needsCheck = false;
  if ('dueOn' in attrs) attrs.dueOn = null;
  if ('price' in attrs && !keepsPrices) attrs.price = null;
  return {
    ...part,
    ...(part.attrs ? { attrs } : {}),
    ...(part.content
      ? { content: part.content.map((child) => copyOf(child as DocJson, keepsPrices)) }
      : {}),
  };
}

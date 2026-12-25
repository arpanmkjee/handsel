import type { OpenDocument } from '../documents/document';
import { type DocJson, ENTRY_OF } from '../editor/schema';
import { hashToken } from '../lib/crypto';
import type { SentBody } from './state';

/** Takes out the notes the customer must not find, not even in the HTML. */
function withoutNotes(part: DocJson, showsEffort: boolean): DocJson {
  const isOpen = part.type === 'scope' ? part.attrs?.showsEffort === true : showsEffort;
  const attrs = { ...part.attrs };
  delete attrs.instruction;
  delete attrs.needsCheck;
  if (part.type === 'scopeItem' && !isOpen) {
    delete attrs.effort;
    delete attrs.assumptions;
  }
  return {
    ...part,
    ...(part.attrs ? { attrs } : {}),
    ...(part.content
      ? { content: part.content.map((child) => withoutNotes(child as DocJson, isOpen)) }
      : {}),
  };
}

const isEmpty = (part: DocJson) =>
  (part.type === 'paragraph' || part.type in ENTRY_OF) && !part.content?.length;

/** A heading with nothing below it says nothing to the customer, so it stays in the draft. */
function withoutEmptySections(content: DocJson): DocJson {
  const parts = (content.content ?? []) as DocJson[];
  const levelOf = (part: DocJson) => (part.type === 'heading' ? Number(part.attrs?.level) : 9);
  const kept = parts.filter((part, index) => {
    if (part.type !== 'heading') return true;
    const rest = parts.slice(index + 1);
    const end = rest.findIndex((other) => levelOf(other) <= levelOf(part));
    return rest
      .slice(0, end < 0 ? undefined : end)
      .some((inside) => inside.type !== 'heading' && !isEmpty(inside));
  });
  return { ...content, content: kept };
}

export const bodyOf = (
  document: OpenDocument,
  seller: string,
  expiresOn: string | null,
): SentBody => ({
  title: document.title,
  action: document.action,
  seller,
  customer: document.customer,
  currency: document.currency,
  expiresOn,
  content: withoutEmptySections(withoutNotes(document.content, false)),
});

/** The hash is made from exactly the text that the database keeps. */
export async function freeze(body: SentBody): Promise<{ text: string; hash: string }> {
  const text = JSON.stringify(body);
  return { text, hash: await hashToken(text) };
}

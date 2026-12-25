import type { OpenDocument } from '../documents/document';
import type { DocJson } from '../editor/schema';
import { hashToken } from '../lib/crypto';
import type { SentBody } from './state';

/** Notes of the freelancer that the customer must not find, not even in the HTML. */
function withoutNotes(part: DocJson, showsEffort: boolean): DocJson {
  const isOpen = part.type === 'scope' ? part.attrs?.showsEffort === true : showsEffort;
  const attrs = { ...part.attrs };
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
  content: withoutNotes(document.content, false),
});

/** The hash is made from exactly the text that the database keeps. */
export async function freeze(body: SentBody): Promise<{ text: string; hash: string }> {
  const text = JSON.stringify(body);
  return { text, hash: await hashToken(text) };
}

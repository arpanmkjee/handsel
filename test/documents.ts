import type { ItemAttrs } from '../src/editor/schema';

type Json = Record<string, unknown>;

export const paragraph = (id: string, text = 'Text', marks?: Json[]) => ({
  type: 'paragraph',
  attrs: { id, needsCheck: false },
  content: [{ type: 'text', text, ...(marks ? { marks } : {}) }],
});

export const item = (id: string, attrs: Partial<ItemAttrs> & Json = {}, title = 'Checkout') => ({
  type: 'scopeItem',
  attrs: {
    id,
    price: 5,
    isIncluded: false,
    dueOn: '2027-01-29',
    isUndated: false,
    effort: '',
    assumptions: '',
    needsCheck: false,
    ...attrs,
  },
  content: [
    { type: 'itemTitle', content: [{ type: 'text', text: title }] },
    { type: 'itemDetails', content: [paragraph(`${id}-details`, 'Card payment.')] },
  ],
});

export const scope = (...items: Json[]) => ({
  type: 'scope',
  attrs: { showsEffort: false },
  content: items,
});

export const doc = (...content: Json[]) => ({ type: 'doc', content });

export const withItem = (attrs: Partial<ItemAttrs> & Json = {}) =>
  doc(paragraph('p1'), scope(item('i1', attrs)), paragraph('p2'));

export const withLink = (href: string) =>
  doc(paragraph('p1', 'Link', [{ type: 'link', attrs: { href } }]));

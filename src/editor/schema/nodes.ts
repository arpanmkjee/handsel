import { type Attribute, mergeAttributes, Node } from '@tiptap/core';
import { isDate } from '../../lib/dates';
import { MAX_PRICE } from '../../lib/money';
import { videoIn } from '../../lib/video';

export interface ItemAttrs {
  id: string;
  /** In the smallest unit of the project's currency. Null means "not written yet". */
  price: number | null;
  isIncluded: boolean;
  dueOn: string | null;
  isUndated: boolean;
  effort: string;
  assumptions: string;
}

export const isPrice = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PRICE;

const isText = (max: number) => (value: unknown) =>
  typeof value === 'string' && value.length <= max;

/**
 * An attribute that is checked on the server and that survives copy and paste.
 * Pasted HTML can come from anywhere, so a wrong value becomes the default.
 */
function attribute<Value extends string | number | boolean | null>(
  name: string,
  initial: Value,
  isValid: (value: unknown) => boolean,
  read: (text: string) => unknown = (text) => text,
): Partial<Attribute> {
  const accepts = (value: unknown) => value === initial || isValid(value);
  return {
    default: initial,
    validate: (value: unknown) => {
      if (!accepts(value)) throw new RangeError(`Wrong value for ${name}.`);
    },
    parseHTML: (element) => {
      const text = element.getAttribute(name);
      const value = text === null ? initial : read(text);
      return accepts(value) ? value : initial;
    },
    renderHTML: (attrs) => {
      const value = attrs[KEYS[name] as string];
      return value === initial ? {} : { [name]: String(value) };
    },
  };
}

const KEYS: Record<string, string> = {
  'data-price': 'price',
  'data-included': 'isIncluded',
  'data-due': 'dueOn',
  'data-undated': 'isUndated',
  'data-effort': 'effort',
  'data-assumptions': 'assumptions',
  'data-video': 'url',
  'data-open': 'showsEffort',
};
const isBoolean = (value: unknown) => typeof value === 'boolean';
const isTrue = (text: string) => text === 'true';

const ItemTitle = Node.create({
  name: 'itemTitle',
  content: 'text*',
  marks: '',
  defining: true,
  // Before the rule that makes a heading from each "h3".
  parseHTML: () => [{ tag: '[data-item-title]', priority: 60 }],
  renderHTML: () => ['h3', { 'data-item-title': '' }, 0],
});

const ItemDetails = Node.create({
  name: 'itemDetails',
  content: 'paragraph+',
  defining: true,
  parseHTML: () => [{ tag: '[data-item-details]' }],
  renderHTML: () => ['div', { 'data-item-details': '' }, 0],
});

export const ScopeItem = Node.create({
  name: 'scopeItem',
  content: 'itemTitle itemDetails',
  defining: true,
  isolating: true,
  draggable: true,
  addAttributes: () => ({
    price: attribute('data-price', null, isPrice, Number),
    isIncluded: attribute('data-included', false, isBoolean, isTrue),
    dueOn: attribute('data-due', null, (value) => typeof value === 'string' && isDate(value)),
    isUndated: attribute('data-undated', false, isBoolean, isTrue),
    effort: attribute('data-effort', '', isText(200)),
    assumptions: attribute('data-assumptions', '', isText(2000)),
  }),
  parseHTML: () => [{ tag: '[data-item]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'section',
    mergeAttributes(HTMLAttributes, { 'data-item': '' }),
    0,
  ],
});

/** The scope of the project. A document shows it, but the project owns it. */
const Scope = Node.create({
  name: 'scope',
  group: 'part',
  content: 'scopeItem*',
  defining: true,
  isolating: true,
  // The customer sees effort and assumptions only when the freelancer wants it.
  addAttributes: () => ({ showsEffort: attribute('data-open', false, isBoolean, isTrue) }),
  parseHTML: () => [{ tag: '[data-scope]' }],
  renderHTML: ({ HTMLAttributes }) => [
    'div',
    mergeAttributes(HTMLAttributes, { 'data-scope': '' }),
    0,
  ],
});

const isVideoLink = (value: unknown) => typeof value === 'string' && videoIn(value) !== null;

export const Video = Node.create({
  name: 'video',
  group: 'part',
  atom: true,
  draggable: true,
  addAttributes: () => ({ url: attribute('data-video', '', isVideoLink) }),
  parseHTML: () => [{ tag: '[data-video]' }],
  renderHTML: ({ HTMLAttributes, node }) => ['div', HTMLAttributes, node.attrs.url],
});

export const PARTS = [ItemTitle, ItemDetails, ScopeItem, Scope, Video];

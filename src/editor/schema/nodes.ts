import { type Attribute, mergeAttributes, Node } from '@tiptap/core';
import { isDate } from '../../lib/dates';
import { MAX_PRICE } from '../../lib/money';
import { videoIn } from '../../lib/video';
import { isSafeLink } from './links';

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

export const QUESTION_KINDS = ['short', 'long', 'one', 'many'] as const;

export interface QuestionAttrs {
  id: string;
  kind: (typeof QUESTION_KINDS)[number];
  /** One choice on each line, for the kinds "one" and "many". */
  choices: string;
}

export interface OptionAttrs {
  id: string;
  /** The cost for each month, in the smallest unit of the currency. */
  price: number | null;
  /** The day on which somebody looked at the price page. */
  checkedOn: string | null;
  link: string;
  effort: string;
  account: string;
  limits: string;
}

export const OWNERS = ['customer', 'freelancer'] as const;

export interface TaskAttrs {
  id: string;
  owner: (typeof OWNERS)[number];
  dueOn: string | null;
}

export const isPrice = (value: unknown): value is number =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_PRICE;

export const isText = (max: number) => (value: unknown) =>
  typeof value === 'string' && value.length <= max;

/**
 * An attribute that is checked on the server and that survives copy and paste.
 * Pasted HTML can come from anywhere, so a wrong value becomes the default.
 */
export function attribute<Value extends string | number | boolean | null>(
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
  'data-image': 'file',
  'data-alt': 'alt',
  'data-width': 'width',
  'data-height': 'height',
  'data-open': 'showsEffort',
  'data-check': 'needsCheck',
  'data-instruction': 'instruction',
  'data-kind': 'kind',
  'data-choices': 'choices',
  'data-owner': 'owner',
  'data-account': 'account',
  'data-limits': 'limits',
  'data-price-link': 'link',
  'data-checked': 'checkedOn',
};
export const isBoolean = (value: unknown) => typeof value === 'boolean';
export const isTrue = (text: string) => text === 'true';

const isDay = (value: unknown) => typeof value === 'string' && isDate(value);
const isOneOf = (values: readonly string[]) => (value: unknown) => values.includes(value as string);
const isPriceLink = (value: unknown) => isSafeLink(value) && /^https?:/i.test(value);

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
    dueOn: attribute('data-due', null, isDay),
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

/** A line with a title and details, such as a question. It lives only in its own part. */
const entry = (name: string, attributes: Record<string, Partial<Attribute>>) =>
  Node.create({
    name,
    content: 'itemTitle itemDetails',
    defining: true,
    isolating: true,
    draggable: true,
    addAttributes: () => attributes,
    parseHTML: () => [{ tag: `[data-${name}]` }],
    renderHTML: ({ HTMLAttributes }) => [
      'section',
      mergeAttributes(HTMLAttributes, { [`data-${name}`]: '' }),
      0,
    ],
  });

const partOf = (name: string, line: string) =>
  Node.create({
    name,
    group: 'part',
    content: `${line}*`,
    defining: true,
    isolating: true,
    parseHTML: () => [{ tag: `[data-${name}]` }],
    renderHTML: ({ HTMLAttributes }) => [
      'div',
      mergeAttributes(HTMLAttributes, { [`data-${name}`]: '' }),
      0,
    ],
  });

const Question = entry('question', {
  kind: attribute('data-kind', 'short', isOneOf(QUESTION_KINDS)),
  choices: attribute('data-choices', '', isText(2000)),
});
const Option = entry('option', {
  price: attribute('data-price', null, isPrice, Number),
  checkedOn: attribute('data-checked', null, isDay),
  link: attribute('data-price-link', '', isPriceLink),
  effort: attribute('data-effort', '', isText(200)),
  account: attribute('data-account', '', isText(200)),
  limits: attribute('data-limits', '', isText(2000)),
});
const Task = entry('task', {
  owner: attribute('data-owner', 'customer', isOneOf(OWNERS)),
  dueOn: attribute('data-due', null, isDay),
});

/** The line of each part that has lines with a title and details. */
export const ENTRY_OF: Record<string, string> = {
  scope: 'scopeItem',
  questions: 'question',
  options: 'option',
  checklist: 'task',
};
export const ENTRIES = Object.values(ENTRY_OF);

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

export interface ImageAttrs {
  /** The SHA-256 of the picture. It is also the name of the file. */
  file: string;
  /** The words for people who cannot see the picture. */
  alt: string;
  width: number;
  height: number;
}

const isHash = (value: unknown) => typeof value === 'string' && /^[0-9a-f]{64}$/.test(value);
const isSize = (value: unknown) =>
  Number.isInteger(value) && Number(value) > 0 && Number(value) <= 4000;
const isAlt = (value: unknown) => typeof value === 'string' && value.length <= MAX_ALT;
export const MAX_ALT = 300;

export const Image = Node.create({
  name: 'image',
  group: 'part',
  atom: true,
  draggable: true,
  addAttributes: () => ({
    file: attribute('data-image', '', isHash),
    alt: attribute('data-alt', '', isAlt),
    width: attribute('data-width', 0, isSize, Number),
    height: attribute('data-height', 0, isSize, Number),
  }),
  parseHTML: () => [{ tag: 'img[data-image]' }],
  renderHTML({ HTMLAttributes, node }) {
    const { file, alt, width, height } = node.attrs as ImageAttrs;
    return ['img', { ...HTMLAttributes, src: `/images/${file}`, alt, width, height }];
  },
});

export const PARTS = [
  ItemTitle,
  ItemDetails,
  ScopeItem,
  Scope,
  Question,
  partOf('questions', 'question'),
  Option,
  partOf('options', 'option'),
  Task,
  partOf('checklist', 'task'),
  Video,
  Image,
];

import type { AiService } from '../ai/service';
import type { EditorData } from '../documents/document';
import { contentOf, TEMPLATES, type Template } from '../documents/templates';
import type { DocJson } from '../editor/schema';

/** The same ids each time, so that the prepared draft finds its sections. */
function withFixedIds(content: DocJson): DocJson {
  let count = 0;
  const visit = (part: DocJson): DocJson => ({
    ...part,
    ...(part.attrs?.id ? { attrs: { ...part.attrs, id: `sample-${++count}` } } : {}),
    ...(part.content ? { content: part.content.map((child) => visit(child as DocJson)) } : {}),
  });
  return visit(content);
}

export const SAMPLE_SELLER = 'Arno Weber';
export const SAMPLE_CUSTOMER = 'Fern & Fold';
const TERMS =
  'I start when you agree. You pay one half at the start, and the other half when everything works.';

export const sampleContent = () => withFixedIds(contentOf(TEMPLATES.proposal as Template, TERMS));

export const sampleData = (): EditorData => ({
  mode: 'sample',
  address: '/sample',
  id: 'sample',
  projectId: '',
  template: 'proposal',
  action: 'sign',
  title: 'A shop for plants',
  customer: SAMPLE_CUSTOMER,
  currency: 'EUR',
  language: 'en',
  content: sampleContent(),
  scope: { type: 'scope', attrs: { showsEffort: false } },
  revision: 1,
  scopeRevision: 1,
  state: 'draft',
  sentNumber: 0,
  isSent: false,
  comments: [],
  sources: [],
  quotes: {},
  ai: '',
  parts: [],
});

/** What an AI would write for the sample call. The last item has a mistake on purpose. */
const LINES = [
  {
    section: 1,
    type: 'text',
    text: 'People find you on Instagram, but nobody can buy anything on the phone. You answer the same questions by email all day.',
    quote: 'nobody can buy anything on the phone',
  },
  {
    section: 2,
    type: 'item',
    title: 'Shop for phones',
    details: 'Your customers choose a plant and pay with a card on their phone.',
    quote: 'a shop where people can pay with a card on a phone',
  },
  {
    section: 2,
    type: 'item',
    title: 'Plants in stock',
    details: 'Your customers see next to each plant if they can have it now.',
    quote: 'they must see if a plant is in stock',
  },
  {
    section: 2,
    type: 'item',
    title: 'Newsletter',
    details: 'You write to all customers when new plants arrive. New customers sign up on a form.',
    quote: 'We also want to write to our customers when new plants arrive',
  },
  {
    section: 2,
    type: 'item',
    title: 'Online before the market',
    details: 'Everything works before March 14.',
    quote: 'it must be online before the spring market on March 14',
  },
];

const PAUSE = 350;

/** Not an AI: it gives the prepared lines, and the normal checks then work on them. */
export const preparedAnswer: AiService = {
  name: '',
  async *write() {
    for (const line of LINES) {
      await new Promise((resolve) => setTimeout(resolve, PAUSE));
      yield `${JSON.stringify(line)}\n`;
    }
  },
};

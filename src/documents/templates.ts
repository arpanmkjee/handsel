import type { DocJson } from '../editor/schema';
import type { Language } from '../i18n/customer';
import { en } from '../i18n/en';
import { TITLES } from '../i18n/titles';
import type { Action } from './actions';

const t = en.templates;

const line = (type: string, text = '', attrs = {}): DocJson => ({
  type,
  attrs: { id: crypto.randomUUID(), ...attrs },
  ...(text ? { content: [{ type: 'text', text }] } : {}),
});

interface Section {
  name: keyof typeof t;
  part?: 'scope' | 'questions' | 'options' | 'checklist';
}

function section({ name, part }: Section, terms: string, language: Language): DocJson[] {
  const words: { title: string; instruction?: string } = t[name];
  const title = language === 'en' ? words.title : TITLES[language].sections[name];
  // Without an instruction, the AI leaves the section alone.
  const heading = line('heading', title, { level: 2, instruction: words.instruction ?? '' });
  if (part) return [heading, part === 'options' ? line(part) : { type: part }];
  const texts = (name === 'terms' ? terms : '').split(/\n+/);
  return [heading, ...texts.map((text) => line('paragraph', text))];
}

export interface Template {
  action: Action;
  sections: Section[];
}

/** The templates that come with Handsel. The key is also the name in the database. */
export const TEMPLATES: Record<string, Template> = {
  proposal: {
    action: 'sign',
    sections: [{ name: 'needs' }, { name: 'scope', part: 'scope' }, { name: 'terms' }],
  },
  questionnaire: {
    action: 'answers',
    sections: [{ name: 'questions', part: 'questions' }],
  },
  scope: {
    action: 'agree',
    sections: [{ name: 'scope', part: 'scope' }, { name: 'notIncluded' }],
  },
  technical: {
    action: 'agree',
    sections: [
      { name: 'system' },
      { name: 'data' },
      { name: 'security' },
      { name: 'hosting', part: 'options' },
    ],
  },
  start: {
    action: 'complete',
    sections: [{ name: 'start', part: 'checklist' }],
  },
};

/** The usual terms of the freelancer go into the section for them. */
export const contentOf = (
  { sections }: Template,
  terms = '',
  language: Language = 'en',
): DocJson => ({
  type: 'doc',
  content: sections.flatMap((one) => section(one, terms, language)),
});

export const isOurs = (key: string) => Object.hasOwn(TEMPLATES, key);

/** Documents keep the name of a template that the freelancer made, and not its id. */
export const nameOf = (template: string): string =>
  (isOurs(template) && en.projects.templates[template]) || template;

/** The first title of a document. The customer reads it, so it is in their language. */
export const titleOf = (template: string, language: Language): string =>
  language !== 'en' && isOurs(template)
    ? TITLES[language].documents[template as keyof (typeof TITLES)['de']['documents']]
    : nameOf(template);

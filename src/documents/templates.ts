import type { DocJson } from '../editor/schema';
import { en } from '../i18n/en';
import type { Action } from './actions';

const t = en.templates;

const line = (type: string, text = '', attrs = {}): DocJson => ({
  type,
  attrs: { id: crypto.randomUUID(), ...attrs },
  ...(text ? { content: [{ type: 'text', text }] } : {}),
});

interface Section {
  title: string;
  /** What the AI writes here. Without it, the AI leaves the section alone. */
  instruction?: string;
  part?: 'scope' | 'questions' | 'options' | 'checklist';
}

const section = ({ title, instruction = '', part }: Section, terms: string): DocJson[] => [
  line('heading', title, { level: 2, instruction }),
  ...(part
    ? [part === 'options' ? line(part) : { type: part }]
    : (title === t.terms.title ? terms : '').split(/\n+/).map((text) => line('paragraph', text))),
];

export interface Template {
  action: Action;
  sections: Section[];
}

/** The templates that come with Handsel. The key is also the name in the database. */
export const TEMPLATES: Record<string, Template> = {
  proposal: {
    action: 'sign',
    sections: [t.needs, { ...t.scope, part: 'scope' }, t.terms],
  },
  questionnaire: {
    action: 'answers',
    sections: [{ ...t.questions, part: 'questions' }],
  },
  scope: {
    action: 'agree',
    sections: [{ ...t.scope, part: 'scope' }, t.notIncluded],
  },
  technical: {
    action: 'agree',
    sections: [t.system, t.data, t.security, { ...t.hosting, part: 'options' }],
  },
  start: {
    action: 'complete',
    sections: [{ ...t.start, part: 'checklist' }],
  },
};

/** The usual terms of the freelancer go into the section for them. */
export const contentOf = ({ sections }: Template, terms = ''): DocJson => ({
  type: 'doc',
  content: sections.flatMap((one) => section(one, terms)),
});

export const isOurs = (key: string) => Object.hasOwn(TEMPLATES, key);

/** Documents keep the name of a template that the freelancer made, and not its id. */
export const nameOf = (template: string): string =>
  (isOurs(template) && en.projects.templates[template]) || template;

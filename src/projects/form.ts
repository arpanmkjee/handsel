import type { Context } from 'hono';
import { isLanguage } from '../i18n/customer';
import { en } from '../i18n/en';
import { checkEmail, checkText, fieldsFrom, type Parsed, readForm, result } from '../lib/form';
import { CURRENCIES } from '../lib/money';
import type { NewProject } from './repository';

const FIELDS = ['customer', 'title', 'currency', 'language', 'name', 'email'] as const;
export type ProjectFields = Record<(typeof FIELDS)[number], string>;

export const EMPTY: ProjectFields = {
  customer: '',
  title: '',
  currency: 'EUR',
  language: 'en',
  name: '',
  email: '',
};
export const MAX_NAME = 120;

const MAX_TEMPLATES = 20;

/** The names of our templates and ids of others. */
export const readTemplates = (form: FormData): string[] => [
  ...new Set(form.getAll('template').map(String).slice(0, MAX_TEMPLATES)),
];

export async function readProject(c: Context): Promise<{
  fields: ProjectFields;
  parsed: Parsed<NewProject, keyof ProjectFields>;
  templates: string[];
}> {
  const form = await readForm(c);
  const fields = fieldsFrom(form, FIELDS);
  const { customer, title, currency, name, email } = fields;
  const language = isLanguage(fields.language) ? fields.language : 'en';
  const parsed = result<NewProject, keyof ProjectFields>(
    { customer, title, currency, language, person: { name, email } },
    {
      customer: checkText(customer, en.projects.customerField, MAX_NAME),
      title: checkText(title, en.projects.titleField, MAX_NAME),
      currency: (CURRENCIES as readonly string[]).includes(currency)
        ? undefined
        : en.projects.chooseCurrency,
      name: checkText(name, en.projects.personField, MAX_NAME),
      email: checkEmail(email),
    },
  );
  return { fields, parsed, templates: readTemplates(form) };
}

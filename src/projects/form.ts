import type { Context } from 'hono';
import { en } from '../i18n/en';
import { checkEmail, checkText, type Parsed, readFields, result } from '../lib/form';
import { CURRENCIES } from '../lib/money';
import type { NewProject } from './repository';

const FIELDS = ['customer', 'title', 'currency', 'name', 'email'] as const;
export type ProjectFields = Record<(typeof FIELDS)[number], string>;

export const EMPTY: ProjectFields = {
  customer: '',
  title: '',
  currency: 'EUR',
  name: '',
  email: '',
};
export const MAX_NAME = 120;

export async function readProject(
  c: Context,
): Promise<{ fields: ProjectFields; parsed: Parsed<NewProject, keyof ProjectFields> }> {
  const fields = await readFields(c, FIELDS);
  const { customer, title, currency, name, email } = fields;
  const parsed = result<NewProject, keyof ProjectFields>(
    { customer, title, currency, person: { name, email } },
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
  return { fields, parsed };
}

import type { Context } from 'hono';
import { en } from '../i18n/en';
import { isColor, isDarkEnough } from '../lib/color';
import { checkText, type Errors, fieldsFrom, readForm } from '../lib/form';
import { pictureType } from '../lib/pictures';
import { MAX_NAME, readTemplates } from '../projects/form';
import type { Logo } from './settings';

export const MAX_TERMS = 10_000;
/** A page with a larger picture opens slowly on a phone. */
const MAX_LOGO = 200 * 1024;
/** The green of Handsel. It is not saved, so that a later theme can change it. */
export const OWN_COLOR = '#12382f';

const FIELDS = ['name', 'color', 'terms', 'removeLogo'] as const;

/** Null is a file that cannot be the logo. Undefined means that nobody chose a file. */
async function readLogoFile(form: FormData): Promise<Logo | null | undefined> {
  const file = form.get('logo');
  if (!file || typeof file === 'string' || file.size === 0) return undefined;
  if (file.size > MAX_LOGO) return null;
  const bytes = await file.arrayBuffer();
  const type = pictureType(new Uint8Array(bytes));
  return type ? { bytes, type } : null;
}

export async function readSettingsForm(c: Context) {
  const form = await readForm(c);
  const { name, color, terms, removeLogo } = fieldsFrom(form, FIELDS);
  const file = await readLogoFile(form);
  const t = en.settings;
  const errors: Errors<'name' | 'color' | 'terms' | 'logo'> = {
    name: checkText(name, t.nameField, MAX_NAME),
    color: !isColor(color) ? t.wrongColor : isDarkEnough(color) ? undefined : t.lightColor,
    terms: terms.length > MAX_TERMS ? checkText(terms, t.terms, MAX_TERMS) : undefined,
    logo: file === null ? t.wrongLogo : undefined,
  };
  return {
    errors: Object.values(errors).some(Boolean) ? errors : null,
    value: {
      name,
      color: color.toLowerCase() === OWN_COLOR ? '' : color,
      terms,
      templates: readTemplates(form),
      logo: file ?? (removeLogo ? null : undefined),
    },
  };
}

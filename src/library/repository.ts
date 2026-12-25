import type { Action } from '../documents/actions';
import type { SaveInput } from '../documents/document';
import {
  contentOf,
  isOurs,
  nameOf,
  TEMPLATES,
  type Template,
  titleOf,
} from '../documents/templates';
import type { DocJson } from '../editor/schema';
import type { Language } from '../i18n/customer';
import { nowInSeconds } from '../lib/time';
import type { SavedPart } from './parts';

export interface TemplateNote {
  /** The name of one of ours, or an id. */
  key: string;
  name: string;
  action: Action;
}

export interface OwnTemplate {
  id: string;
  name: string;
  action: Action;
  currency: string;
  content: DocJson;
  revision: number;
}

/** Everything that a new document takes from its template. */
export type Start = Pick<OwnTemplate, 'name' | 'action' | 'currency' | 'content'> & {
  key: string;
  title: string;
};

interface About {
  terms: string;
  currency: string;
  language: Language;
}

const ours: TemplateNote[] = Object.entries(TEMPLATES).map(([key, { action }]) => ({
  key,
  name: nameOf(key),
  action,
}));

/** Ours are first, and then those of the freelancer. */
export async function listTemplates(db: D1Database): Promise<TemplateNote[]> {
  const { results } = await db
    .prepare(`SELECT id AS key, name, action FROM library WHERE kind = 'template' ORDER BY rowid`)
    .all<TemplateNote>();
  return [...ours, ...results];
}

export async function openTemplate(db: D1Database, id: string): Promise<OwnTemplate | null> {
  const row = await db
    .prepare(
      `SELECT id, name, action, currency, content, revision FROM library
       WHERE id = ? AND kind = 'template'`,
    )
    .bind(id)
    .first<Omit<OwnTemplate, 'content'> & { content: string }>();
  return row && { ...row, content: JSON.parse(row.content) };
}

/** The start of a document from one of our templates. */
export function startOf(key: string, { terms, currency, language }: About): Start {
  const template = TEMPLATES[key] as Template;
  const content = contentOf(template, terms, language);
  const title = titleOf(key, language);
  return { key, name: nameOf(key), title, action: template.action, currency, content };
}

/** Finds one of ours or one of the freelancer. */
export async function findTemplate(
  db: D1Database,
  key: string,
  about: About,
): Promise<Start | null> {
  if (isOurs(key)) return startOf(key, about);
  const own = await openTemplate(db, key);
  return own && { ...own, key: own.name, title: own.name };
}

export async function addToLibrary(
  db: D1Database,
  entry: {
    kind: 'template' | SavedPart['kind'];
    name: string;
    action?: Action;
    currency: string;
    content: DocJson;
  },
): Promise<string> {
  const id = crypto.randomUUID();
  await db
    .prepare(
      `INSERT INTO library (id, kind, name, action, currency, content, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      entry.kind,
      entry.name,
      entry.action ?? null,
      entry.currency,
      JSON.stringify(entry.content),
      nowInSeconds(),
    )
    .run();
  return id;
}

/** The new number of the text, or null when somebody saved a newer one. */
export const saveTemplate = (
  db: D1Database,
  id: string,
  { revision, title, content }: SaveInput,
): Promise<number | null> =>
  db
    .prepare(
      `UPDATE library SET name = ?, content = ?, revision = revision + 1
       WHERE id = ? AND kind = 'template' AND revision = ? RETURNING revision`,
    )
    .bind(title, JSON.stringify(content), id, revision)
    .first<number>('revision');

export const setAction = (db: D1Database, id: string, action: Action) =>
  db
    .prepare(`UPDATE library SET action = ? WHERE id = ? AND kind = 'template' RETURNING id`)
    .bind(action, id)
    .first();

export const removeFromLibrary = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM library WHERE id = ?').bind(id).run();

export async function listParts(db: D1Database): Promise<SavedPart[]> {
  const { results } = await db
    .prepare(
      `SELECT id, kind, name, currency, content FROM library
       WHERE kind <> 'template' ORDER BY name COLLATE NOCASE LIMIT 200`,
    )
    .all<Omit<SavedPart, 'content'> & { content: string }>();
  return results.map((row) => ({ ...row, content: JSON.parse(row.content) }));
}

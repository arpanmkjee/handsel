import { Hono } from 'hono';
import { targetsIn } from '../ai/sections';
import { aiOf } from '../ai/service';
import { readCall, streamDraft } from '../ai/stream';
import { ACTIONS, type Action } from '../documents/actions';
import { copyOf } from '../documents/copy';
import { documentStatements } from '../documents/create';
import type { EditorData } from '../documents/document';
import { readSave } from '../documents/read-save';
import { openDocument } from '../documents/repository';
import { nameOf } from '../documents/templates';
import { EditorPage } from '../documents/views';
import { checkDocument } from '../editor/schema';
import type { AppEnv } from '../env';
import type { Language } from '../i18n/customer';
import { en } from '../i18n/en';
import { readFields } from '../lib/form';
import { ID } from '../lib/id';
import { MAX_NAME } from '../projects/form';
import { render } from '../ui/render';
import { readSettingsForm } from './form';
import type { SavedPart } from './parts';
import {
  addToLibrary,
  findTemplate,
  listParts,
  listTemplates,
  openTemplate,
  removeFromLibrary,
  saveTemplate,
  setAction,
} from './repository';
import { readSettings, saveSettings } from './settings';
import { SettingsPage } from './views';

export const libraryRoutes = new Hono<AppEnv>();

libraryRoutes.get('/settings', async (c) => {
  const [settings, templates, parts] = await Promise.all([
    readSettings(c.env),
    listTemplates(c.env.DB),
    listParts(c.env.DB),
  ]);
  const isSaved = c.req.query('saved') !== undefined;
  return render(c, <SettingsPage {...{ settings, templates, parts, isSaved }} />);
});

libraryRoutes.post('/settings', async (c) => {
  const { errors, value } = await readSettingsForm(c);
  if (errors) {
    const [settings, templates, parts] = await Promise.all([
      readSettings(c.env),
      listTemplates(c.env.DB),
      listParts(c.env.DB),
    ]);
    const typed = { ...settings, ...value };
    return render(c, <SettingsPage {...{ settings: typed, templates, parts, errors }} />, 422);
  }
  await saveSettings(c.env.DB, value);
  return c.redirect('/settings?saved', 303);
});

/** The newest project says which money the freelancer uses. */
const usualCurrency = async (db: D1Database) =>
  (await db
    .prepare('SELECT currency FROM projects ORDER BY created_at DESC, rowid DESC')
    .first<string>('currency')) ?? 'EUR';

/** A new template is a copy of another one, or it is empty. */
libraryRoutes.post('/templates', async (c) => {
  const { from } = await readFields(c, ['from']);
  const currency = await usualCurrency(c.env.DB);
  const { terms } = await readSettings(c.env);
  const start = from
    ? await findTemplate(c.env.DB, from, { terms, currency, language: 'en' })
    : null;
  const section = [
    {
      type: 'heading',
      attrs: { id: crypto.randomUUID(), level: 2 },
      content: [{ type: 'text', text: en.library.firstSection }],
    },
    { type: 'paragraph', attrs: { id: crypto.randomUUID() } },
  ];
  const empty = checkDocument({ type: 'doc', content: section });
  const content = start ? copyOf(start.content, true) : empty;
  if (!content) throw new Error('The empty template does not follow the rules of the editor.');
  const id = await addToLibrary(c.env.DB, {
    kind: 'template',
    name: start ? en.library.copyName(start.name).slice(0, MAX_NAME) : '',
    action: start?.action ?? 'agree',
    currency: start?.currency ?? currency,
    content,
  });
  return c.redirect(`/templates/${id}`, 303);
});

libraryRoutes.get(`/templates/${ID}`, async (c) => {
  const template = await openTemplate(c.env.DB, c.req.param('id'));
  if (!template) return c.notFound();
  const { id, name, action, currency, content, revision } = template;
  const data: EditorData = {
    mode: 'template',
    language: 'en',
    address: `/templates/${id}`,
    id,
    projectId: '',
    template: '',
    action,
    title: name,
    customer: '',
    currency,
    content,
    scope: { type: 'scope', attrs: { showsEffort: false } },
    revision,
    scopeRevision: 1,
    state: 'draft',
    sentNumber: 0,
    isSent: false,
    comments: [],
    sources: [],
    quotes: {},
    ai: aiOf(c.env)?.name ?? null,
    parts: await listParts(c.env.DB),
  };
  return render(c, <EditorPage document={data} />);
});

libraryRoutes.post(`/templates/${ID}/save`, async (c) => {
  const id = c.req.param('id');
  const input = await readSave(c);
  if (!input) return c.json({ error: 'wrong' }, 422);
  const revision = await saveTemplate(c.env.DB, id, input);
  if (revision !== null) return c.json({ revision, scopeRevision: input.scopeRevision });
  const newer = await openTemplate(c.env.DB, id);
  return newer
    ? c.json({ ...newer, title: newer.name, scopeRevision: input.scopeRevision }, 409)
    : c.json({ error: 'missing' }, 404);
});

/** Shows what the AI makes of a template. Neither the call nor the result is saved. */
libraryRoutes.post(`/templates/${ID}/try`, async (c) => {
  const template = await openTemplate(c.env.DB, c.req.param('id'));
  if (!template) return c.json({ error: 'missing' }, 404);
  const call = await readCall(c);
  if ('error' in call) return c.json(call, 422);
  if (!call.text) return c.json({ error: 'no-source' }, 422);
  const ai = aiOf(c.env);
  if (!ai) return c.json({ error: 'no-ai' }, 503);
  const targets = targetsIn(template.content);
  if (targets.length === 0) return c.json({ error: 'full' }, 422);
  const { name: seller } = await readSettings(c.env);
  const sources = [{ id: 'try', body: call.text }];
  return streamDraft(c, ai, { targets, sources, customer: en.template.customer, seller });
});

libraryRoutes.post(`/templates/${ID}/action`, async (c) => {
  const { action } = await c.req.json<{ action?: Action }>().catch(() => ({ action: undefined }));
  if (!action || !ACTIONS.includes(action)) return c.json({ error: 'wrong' }, 422);
  const isSet = await setAction(c.env.DB, c.req.param('id'), action);
  return isSet ? c.json({ ok: true }) : c.json({ error: 'missing' }, 404);
});

libraryRoutes.post(`/library/${ID}/delete`, async (c) => {
  await removeFromLibrary(c.env.DB, c.req.param('id'));
  return c.redirect('/settings#library', 303);
});

/** Keeps a piece of a document for other projects. */
libraryRoutes.post('/library', async (c) => {
  const body = await c.req.json<Partial<SavedPart> | null>().catch(() => null);
  const name = typeof body?.name === 'string' ? body.name.trim() : '';
  const content = checkDocument(body?.content);
  const kind = body?.kind;
  const isRight = kind === 'part' || kind === 'item';
  if (!name || name.length > MAX_NAME || !content?.content?.length || !isRight) {
    return c.json({ error: 'wrong' }, 422);
  }
  const currency = typeof body?.currency === 'string' ? body.currency.slice(0, 3) : '';
  const part = { kind, name, currency, content: copyOf(content, true) };
  return c.json({ id: await addToLibrary(c.env.DB, part), ...part });
});

/** Adds a document to a project. */
libraryRoutes.post(`/projects/${ID}/documents`, async (c) => {
  const projectId = c.req.param('id');
  const { template } = await readFields(c, ['template']);
  const project = await c.env.DB.prepare('SELECT currency, language FROM projects WHERE id = ?')
    .bind(projectId)
    .first<{ currency: string; language: Language }>();
  if (!project) return c.notFound();
  const { terms } = await readSettings(c.env);
  const { currency, language } = project;
  const start = await findTemplate(c.env.DB, template, { terms, currency, language });
  if (!start) return c.redirect(`/projects/${projectId}`, 303);
  const { id, statements } = documentStatements(c.env.DB, {
    projectId,
    template: start.key,
    action: start.action,
    title: start.title,
    content: copyOf(start.content, start.currency === currency),
  });
  await c.env.DB.batch(statements);
  return c.redirect(`/documents/${id}`, 303);
});

libraryRoutes.post(`/documents/${ID}/copy`, async (c) => {
  const { project: projectId } = await readFields(c, ['project']);
  const document = await openDocument(c.env.DB, c.req.param('id'));
  const target = await c.env.DB.prepare('SELECT currency FROM projects WHERE id = ?')
    .bind(projectId)
    .first<{ currency: string }>();
  if (!document || !target) return c.notFound();
  const { template, action, title, content, currency } = document;
  const { id, statements } = documentStatements(c.env.DB, {
    projectId,
    template,
    action,
    title,
    content: copyOf(content, currency === target.currency),
  });
  await c.env.DB.batch(statements);
  return c.redirect(`/documents/${id}`, 303);
});

libraryRoutes.post(`/documents/${ID}/template`, async (c) => {
  const document = await openDocument(c.env.DB, c.req.param('id'));
  if (!document) return c.notFound();
  const { title, template, action, currency, content } = document;
  const id = await addToLibrary(c.env.DB, {
    kind: 'template',
    name: title || nameOf(template),
    action,
    currency,
    content: copyOf(content, true),
  });
  return c.redirect(`/templates/${id}`, 303);
});

/** Only a document that no customer has seen can go. */
libraryRoutes.post(`/documents/${ID}/delete`, async (c) => {
  const gone = await c.env.DB.prepare(
    `DELETE FROM documents
     WHERE id = ?1 AND NOT EXISTS (SELECT 1 FROM versions WHERE document_id = ?1)
     RETURNING project_id`,
  )
    .bind(c.req.param('id'))
    .first<string>('project_id');
  return gone ? c.redirect(`/projects/${gone}`, 303) : c.notFound();
});

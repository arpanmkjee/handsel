import type { Context } from 'hono';
import { Hono } from 'hono';
import { CustomerPage } from '../customer/page';
import { missingIn } from '../documents/missing';
import { openDocument } from '../documents/repository';
import { nameOf } from '../documents/templates';
import { toDocx } from '../downloads/docx';
import type { AppEnv } from '../env';
import { customerWords, isLanguage } from '../i18n/customer';
import { en } from '../i18n/en';
import { readPictures } from '../images/repository';
import { isDate } from '../lib/dates';
import { addDays, dateIn, formatDate } from '../lib/days';
import { canSendEmail } from '../lib/email';
import { checkEmail, checkText, readFields } from '../lib/form';
import { ID } from '../lib/id';
import { linkToken } from '../lib/personal-link';
import { nowInSeconds } from '../lib/time';
import { listTemplates } from '../library/repository';
import { readSettings } from '../library/settings';
import { MAX_NAME } from '../projects/form';
import { listOtherProjects } from '../projects/repository';
import { render } from '../ui/render';
import { bodyOf } from './body';
import {
  closeVersion,
  type Person,
  type ProjectThreads,
  readThread,
  readThreads,
  replyTo,
  sendVersion,
} from './repository';
import type { Result, Version } from './state';
import { ProjectPage, SendPage, SharePage } from './views';

export const sendingRoutes = new Hono<AppEnv>();

const DOCUMENT = `/documents/${ID}` as const;
const PROJECT = `/projects/${ID}` as const;
const DEFAULT_DAYS = 14;

const linkOf = async (c: Context<AppEnv>, person: Person) =>
  new URL(`/p/${await linkToken(c.env.AUTH_SECRET, person)}`, c.req.url).href;

async function readBoth(c: Context<AppEnv>, id: string) {
  const [document, found] = await Promise.all([
    openDocument(c.env.DB, id),
    readThread(c.env.DB, id),
  ]);
  return document && found ? { document, ...found } : null;
}

async function sendPage(c: Context<AppEnv>, id: string, error?: string, wanted?: string) {
  const both = await readBoth(c, id);
  if (!both) return c.notFound();
  const { document, thread } = both;
  if (thread.agreement) return c.redirect(`/documents/${id}`, 303);
  const today = dateIn(c.env.TIME_ZONE);
  const last = thread.versions[0]?.body.expiresOn;
  const missing = missingIn(document.content, document.action);
  if (thread.comments.some(({ wantsChange, result }) => wantsChange && result === null)) {
    missing.push({ kind: 'comment', lineId: null });
  }
  return render(
    c,
    <SendPage
      thread={thread}
      revision={document.revision}
      scopeRevision={document.scopeRevision}
      expiresOn={wanted ?? (last && last >= today ? last : addDays(today, DEFAULT_DAYS))}
      today={today}
      missing={missing}
      error={error}
    />,
    error ? 422 : 200,
  );
}

sendingRoutes.get(`${DOCUMENT}/send`, (c) => sendPage(c, c.req.param('id')));

sendingRoutes.post(`${DOCUMENT}/send`, async (c) => {
  const id = c.req.param('id');
  const fields = await readFields(c, ['revision', 'scopeRevision', 'expiresOn']);
  const document = await openDocument(c.env.DB, id);
  if (!document) return c.notFound();
  const { expiresOn } = fields;
  const needsDate = document.action === 'sign';
  const isRight = expiresOn
    ? isDate(expiresOn) && expiresOn >= dateIn(c.env.TIME_ZONE)
    : !needsDate;
  if (!isRight) return sendPage(c, id, en.send.wrongDate, expiresOn);
  const isSame =
    document.revision === Number(fields.revision) &&
    document.scopeRevision === Number(fields.scopeRevision);
  const isComplete = missingIn(document.content, document.action).length === 0;
  if (!isSame || !isComplete) return sendPage(c, id, en.send.changed, expiresOn);
  const title = document.title || nameOf(document.template);
  const { name } = await readSettings(c.env);
  const body = bodyOf({ ...document, title }, name, expiresOn || null);
  if (!(await sendVersion(c.env.DB, document, body))) {
    return sendPage(c, id, en.send.changed, expiresOn);
  }
  return c.redirect(`/documents/${id}/share`, 303);
});

sendingRoutes.get(`${DOCUMENT}/share`, async (c) => {
  const found = await readThread(c.env.DB, c.req.param('id'));
  const newest = found?.thread.versions[0];
  if (!found || !newest) return c.notFound();
  const { title, action, expiresOn, seller } = newest.body;
  const { language } = found.project;
  const { letter: t, locale } = customerWords(language);
  const letters = await Promise.all(
    found.project.people.map(async (person) => ({
      person,
      text: [
        t.greeting(person.name),
        '',
        `${t.here(title, newest.number)} ${t.message[action]}`,
        ...(expiresOn ? [t.until(formatDate(expiresOn, locale))] : []),
        '',
        await linkOf(c, person),
        '',
        seller,
      ].join('\n'),
    })),
  );
  return render(c, <SharePage thread={found.thread} letters={letters} language={language} />);
});

sendingRoutes.post(`${DOCUMENT}/withdraw`, async (c) => {
  const id = c.req.param('id');
  const found = await readThread(c.env.DB, id);
  const newest = found?.thread.versions[0];
  if (!found || !newest) return c.notFound();
  await closeVersion(c.env.DB, newest.id, 'withdrawn');
  return c.redirect(`/projects/${found.project.id}`, 303);
});

/** The agreed version, or else the draft as if it were sent now. */
async function readPreview(c: Context<AppEnv>, id: string) {
  const [both, settings] = await Promise.all([readBoth(c, id), readSettings(c.env)]);
  if (!both) return null;
  const { document, thread, project } = both;
  const agreed = thread.versions.find(({ number }) => number === thread.agreement?.versionNumber);
  if (agreed) return { project, thread, version: agreed, settings };
  const title = document.title || nameOf(document.template);
  const version: Version = {
    id: '',
    number: (thread.versions[0]?.number ?? 0) + 1,
    body: bodyOf({ ...document, title }, settings.name, null),
    hash: '',
    revision: document.revision,
    scopeRevision: document.scopeRevision,
    sentAt: nowInSeconds(),
    closed: null,
  };
  return { project, thread, version, settings };
}

sendingRoutes.get(`${DOCUMENT}/preview`, async (c) => {
  const id = c.req.param('id');
  const preview = await readPreview(c, id);
  if (!preview) return c.notFound();
  const { project, thread, version, settings } = preview;
  const t = en.preview;
  const shown: ProjectThreads = {
    ...project,
    threads: [{ ...thread, versions: [version, ...thread.versions.filter((v) => v !== version)] }],
  };
  const back = thread.agreement ? `/projects/${project.id}` : `/documents/${id}`;
  return render(
    c,
    <CustomerPage
      project={shown}
      seller={settings.name}
      hasLogo={settings.hasLogo}
      timeZone={c.env.TIME_ZONE}
      address={null}
      banner={
        <nav class="banner" lang="en" dir="ltr" aria-label={en.editor.view}>
          <span>
            {thread.agreement ? t.record : t.title}
            {thread.agreement?.proof === 'code' && ` ${t.withCode}`}
          </span>
          <span class="choices">
            <a class="button button-top" href={back}>
              {thread.agreement ? en.projects.back : en.send.back}
            </a>
            <button type="button" class="button button-top" data-print>
              {t.pdf}
            </button>
            <a class="button button-top" href={`/documents/${id}/word`}>
              {t.docx}
            </a>
          </span>
          <script type="module" src="/page.js" />
        </nav>
      }
    />,
  );
});

sendingRoutes.get(`${DOCUMENT}/word`, async (c) => {
  const preview = await readPreview(c, c.req.param('id'));
  if (!preview) return c.notFound();
  const { version, thread, project } = preview;
  const { body } = version;
  const answers = thread.agreement?.answers ?? thread.answers;
  const file = await toDocx(body, customerWords(project.language), {
    answers,
    pictures: await readPictures(c.env.DB, body.content),
  });
  const name = encodeURIComponent(`${body.title}.docx`).replaceAll("'", '%27');
  return c.body(file, 200, {
    'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'Content-Disposition': `attachment; filename="document.docx"; filename*=UTF-8''${name}`,
  });
});

const RESULTS: readonly Result[] = ['accepted', 'kept', 'answered'];

sendingRoutes.post(`/comments/${ID}/reply`, async (c) => {
  const body = await c.req.json<{ reply?: unknown; result?: Result }>().catch(() => null);
  const reply = typeof body?.reply === 'string' ? body.reply.trim() : '';
  const result = body?.result;
  if (!reply || reply.length > 2000 || !result || !RESULTS.includes(result)) {
    return c.json({ error: 'wrong' }, 422);
  }
  return (await replyTo(c.env.DB, c.req.param('id'), reply, result))
    ? c.json({ ok: true })
    : c.json({ error: 'answered' }, 409);
});

async function projectPage(
  c: Context<AppEnv>,
  id: string,
  form?: Pick<Parameters<typeof ProjectPage>[0], 'fields' | 'errors'>,
) {
  const [project, templates, others] = await Promise.all([
    readThreads(c.env.DB, id),
    listTemplates(c.env.DB),
    listOtherProjects(c.env.DB, id),
  ]);
  if (!project) return c.notFound();
  const links = await Promise.all(
    project.people.map(async (person) => [person.id, await linkOf(c, person)] as const),
  );
  return render(
    c,
    <ProjectPage
      project={project}
      links={Object.fromEntries(links)}
      today={dateIn(c.env.TIME_ZONE)}
      templates={templates}
      others={others}
      canSendEmail={canSendEmail(c.env)}
      {...form}
    />,
    form ? 422 : 200,
  );
}

sendingRoutes.get(PROJECT, (c) => projectPage(c, c.req.param('id')));

/** The language and the code. Both work at once, also for versions that were sent. */
sendingRoutes.post(`${PROJECT}/page`, async (c) => {
  const id = c.req.param('id');
  const { language, asksCode } = await readFields(c, ['language', 'asksCode']);
  const needsCode = asksCode === 'yes' && canSendEmail(c.env);
  await c.env.DB.prepare('UPDATE projects SET language = ?, asks_code = ? WHERE id = ?')
    .bind(isLanguage(language) ? language : 'en', needsCode ? 1 : 0, id)
    .run();
  return c.redirect(`/projects/${id}`, 303);
});

sendingRoutes.post(`${PROJECT}/people`, async (c) => {
  const id = c.req.param('id');
  const fields = await readFields(c, ['name', 'email']);
  const errors = {
    name: checkText(fields.name, en.projects.personField, MAX_NAME),
    email: checkEmail(fields.email),
  };
  if (errors.name || errors.email) return projectPage(c, id, { fields, errors });
  const added = await c.env.DB.prepare(
    `INSERT INTO people (id, project_id, name, email)
     SELECT ?1, id, ?2, ?3 FROM projects WHERE id = ?4
     ON CONFLICT DO NOTHING RETURNING id`,
  )
    .bind(crypto.randomUUID(), fields.name, fields.email, id)
    .first();
  if (!added) return projectPage(c, id, { fields, errors: { email: en.project.twice } });
  return c.redirect(`/projects/${id}`, 303);
});

sendingRoutes.post(`/people/${ID}/link`, async (c) => {
  const person = await c.env.DB.prepare(
    `UPDATE people SET link_number = link_number + 1 WHERE id = ?
     RETURNING project_id AS projectId`,
  )
    .bind(c.req.param('id'))
    .first<{ projectId: string }>();
  return person ? c.redirect(`/projects/${person.projectId}`, 303) : c.notFound();
});

sendingRoutes.post(`${PROJECT}/delete`, async (c) => {
  await c.env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(c.req.param('id')).run();
  return c.redirect('/projects', 303);
});

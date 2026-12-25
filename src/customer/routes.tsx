import type { Context } from 'hono';
import { Hono } from 'hono';
import { addSource } from '../ai/sources';
import { needsName } from '../documents/actions';
import type { AppEnv } from '../env';
import { customerWords, isLanguage } from '../i18n/customer';
import { en } from '../i18n/en';
import { readSentPicture } from '../images/repository';
import { showPicture } from '../images/routes';
import { dateIn } from '../lib/days';
import { sendEmail, tellFreelancer } from '../lib/email';
import { fieldsFrom, readForm } from '../lib/form';
import { isRightToken, personIdIn } from '../lib/personal-link';
import { readSettings } from '../library/settings';
import { MAX_NAME } from '../projects/form';
import { answersAsText, openChoice, readAnswers } from '../sending/answers';
import { createCode, hiddenEmail, isRightCode } from '../sending/codes';
import { linesIn, textOf } from '../sending/compare';
import {
  addComment,
  agree,
  closeVersion,
  type Person,
  type ProjectThreads,
  readThreads,
  reopenVersion,
  saveAnswers,
} from '../sending/repository';
import type { Thread, Version } from '../sending/state';
import { MessagePage } from '../ui/layout';
import { render } from '../ui/render';
import { CustomerPage, type Notice } from './page';

/** Pages for customers. A personal link opens them, and nothing here needs a sign-in. */
export const customerRoutes = new Hono<AppEnv>();

const PATH = '/p/:token{[0-9a-f]{72}}';

interface Visit {
  person: Person;
  project: ProjectThreads;
  address: string;
}

/** The person of this link and the id of their project. */
async function readPerson(c: Context<AppEnv>) {
  const token = c.req.param('token') ?? '';
  const row = await c.env.DB.prepare(
    `SELECT id, name, email, link_number AS linkNumber, project_id AS projectId
     FROM people WHERE id = ?`,
  )
    .bind(personIdIn(token))
    .first<Person & { projectId: string }>();
  return row && (await isRightToken(c.env.AUTH_SECRET, row, token)) ? { ...row, token } : null;
}

async function readVisit(c: Context<AppEnv>): Promise<Visit | null> {
  const found = await readPerson(c);
  if (!found) return null;
  const { projectId, token, ...person } = found;
  const project = await readThreads(c.env.DB, projectId);
  return project && { person, project, address: `/p/${token}` };
}

/** Nobody knows the language of a wrong link, so the browser says it. */
function wrongLink(c: Context) {
  const wanted = c.req.header('Accept-Language')?.slice(0, 2) ?? '';
  const language = isLanguage(wanted) ? wanted : 'en';
  const { wrongLink: title, wrongLinkText: text } = customerWords(language);
  return render(c, <MessagePage {...{ title, text, language }} link={false} />, 404);
}

async function page(c: Context<AppEnv>, visit: Visit, notice?: Notice) {
  const { name, hasLogo } = await readSettings(c.env);
  return render(
    c,
    <CustomerPage
      project={visit.project}
      address={visit.address}
      seller={name}
      hasLogo={hasLogo}
      timeZone={c.env.TIME_ZONE}
      showsChangesOf={c.req.query('changes')}
      notice={notice}
    />,
    notice?.error ? 422 : 200,
  );
}

/** The newest version of a document of this project, or null. */
function findNewest(project: ProjectThreads, versionId: string) {
  for (const thread of project.threads) {
    const [newest] = thread.versions;
    if (newest?.id === versionId) return { thread, newest };
  }
  return null;
}

const FIELDS = ['version', 'line', 'text', 'change', 'name', 'note', 'code', 'again'] as const;
type Fields = Record<(typeof FIELDS)[number], string>;

interface Act extends Visit {
  thread: Thread;
  newest: Version;
  fields: Fields;
  form: FormData;
}

/** Each act returns true, a notice for the page, or false when the page is old. */
function onPost(
  path: string,
  act: (c: Context<AppEnv>, visit: Act) => Promise<boolean | Omit<Notice, 'versionId'>>,
) {
  customerRoutes.post(`${PATH}/${path}`, async (c) => {
    const visit = await readVisit(c);
    if (!visit) return wrongLink(c);
    const form = await readForm(c);
    const fields = fieldsFrom(form, FIELDS);
    const found = findNewest(visit.project, fields.version);
    const result = found ? await act(c, { ...visit, ...found, fields, form }) : false;
    if (typeof result === 'object') {
      // The answers of this form are saved, so the page must show the newest ones.
      const now = (await readVisit(c)) ?? visit;
      return page(c, now, { name: fields.name, ...result, versionId: fields.version });
    }
    if (!result) {
      const { language } = visit.project;
      const { title, old, back } = customerWords(language).errors;
      return render(
        c,
        <MessagePage
          title={title}
          text={old}
          link={{ href: visit.address, text: back }}
          language={language}
        />,
        409,
      );
    }
    return c.redirect(`${visit.address}#document-${found?.thread.id}`, 303);
  });
}

const tell = (c: Context<AppEnv>, { project, thread }: Act, subject: string, text: string) => {
  const link = new URL(`/documents/${thread.id}`, c.req.url);
  c.executionCtx.waitUntil(
    tellFreelancer(c.env, {
      subject: `${project.customer}: ${subject}`,
      text: `${text}\n\n${link}`,
    }),
  );
};

customerRoutes.get(PATH, async (c) => {
  const visit = await readVisit(c);
  return visit ? page(c, visit) : wrongLink(c);
});

customerRoutes.get(`${PATH}/images/:file{[0-9a-f]{64}}`, async (c) => {
  const person = await readPerson(c);
  if (!person) return c.notFound();
  return showPicture(c, await readSentPicture(c.env.DB, person.projectId, c.req.param('file')));
});

onPost('comments', async (c, visit) => {
  const { person, newest, fields } = visit;
  const line = linesIn(newest.body.content).get(fields.line);
  if (!line) return false;
  const body = fields.text.slice(0, 2000);
  if (!body) return { error: customerWords(visit.project.language).errors.comment };
  const wantsChange = fields.change === 'yes';
  const comment = { versionId: newest.id, person, lineId: fields.line, body, wantsChange };
  const lineText = textOf(line).slice(0, 500);
  if (!(await addComment(c.env.DB, { ...comment, lineText }))) return false;
  tell(c, visit, wantsChange ? en.notices.change : en.notices.comment, `${person.name}: ${body}`);
  return true;
});

/** Sends a code to the person of this link. The page then asks for it. */
async function sendCode(c: Context<AppEnv>, { person, newest, project }: Act) {
  const words = customerWords(project.language).code;
  const about = { personId: person.id, versionId: newest.id };
  const code = await createCode(c.env.DB, c.env.AUTH_SECRET, about);
  const { title, seller } = newest.body;
  const isSent =
    code !== null &&
    (await sendEmail(c.env, {
      to: person.email,
      subject: words.subject(code),
      text: words.text(code, title, seller),
    }));
  return isSent ? { codeFor: hiddenEmail(person.email) } : { error: words.failed };
}

onPost('agree', async (c, visit) => {
  const { person, newest, fields, form, project, thread } = visit;
  const { action, content, title } = newest.body;
  const { errors } = customerWords(project.language);
  const answers = readAnswers(content, form);
  if (!answers || !(await saveAnswers(c.env.DB, newest.id, person, answers))) return false;
  const open = openChoice(newest.body, answers);
  if (open) return { error: errors[open] };
  // A full name is for an agreement. For answers, the link already says who it is.
  const name = needsName(action) ? fields.name : person.name;
  if (name.length < 2 || name.length > MAX_NAME) return { error: errors.name };
  const needsCode = project.asksCode && needsName(action);
  if (needsCode) {
    const about = { personId: person.id, versionId: newest.id };
    if (!fields.code || fields.again) return sendCode(c, visit);
    if (!(await isRightCode(c.env.DB, c.env.AUTH_SECRET, about, fields.code))) {
      const { wrong } = customerWords(project.language).code;
      return { error: wrong, codeFor: hiddenEmail(person.email) };
    }
  }
  const today = dateIn(c.env.TIME_ZONE);
  const proof = needsCode ? 'code' : 'link';
  if (!(await agree(c.env.DB, newest.id, person, name, today, proof))) return false;
  if (action === 'answers') {
    // The next draft can use the answers, and they are deleted like a call.
    const text = answersAsText(content, answers);
    if (text) await addSource(c.env.DB, project.id, 'answers', `${thread.title}\n${text}`).run();
  }
  tell(c, visit, en.notices.done[action], `${name} · ${title}`);
  return true;
});

/** Saves while the customer writes. The page does this with a small script. */
customerRoutes.post(`${PATH}/answers`, async (c) => {
  const visit = await readVisit(c);
  if (!visit) return c.json({ error: 'link' }, 404);
  const form = await readForm(c);
  const found = findNewest(visit.project, String(form.get('version')));
  const only = form.getAll('line').map(String);
  const answers = found && only.length > 0 && readAnswers(found.newest.body.content, form, only);
  if (!answers) return c.json({ error: 'wrong' }, 422);
  return (await saveAnswers(c.env.DB, found.newest.id, visit.person, answers))
    ? c.json({ ok: true })
    : c.json({ error: 'old' }, 409);
});

onPost('decline', async (c, visit) => {
  const { newest, person, fields } = visit;
  const note = fields.note.slice(0, 2000);
  if (!(await closeVersion(c.env.DB, newest.id, 'declined', note))) return false;
  tell(c, visit, en.notices.declined, `${person.name}: ${note}`);
  return true;
});

onPost('reopen', async (c, { newest }) => {
  await reopenVersion(c.env.DB, newest.id);
  return true;
});

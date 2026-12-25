import type { Context } from 'hono';
import { Hono } from 'hono';
import type { AppEnv } from '../env';
import { customerWords } from '../i18n/customer';
import { en } from '../i18n/en';
import { dateIn } from '../lib/days';
import { tellFreelancer } from '../lib/email';
import { readFields } from '../lib/form';
import { isRightToken, personIdIn } from '../lib/personal-link';
import { MAX_NAME } from '../projects/form';
import { linesIn, textOf } from '../sending/compare';
import {
  addComment,
  agree,
  closeVersion,
  type Person,
  type ProjectThreads,
  readThreads,
  reopenVersion,
} from '../sending/repository';
import type { Thread, Version } from '../sending/state';
import { MessagePage } from '../ui/layout';
import { render } from '../ui/render';
import { CustomerPage, type CustomerPageProps } from './page';

/** Pages for customers. A personal link opens them, and nothing here needs a sign-in. */
export const customerRoutes = new Hono<AppEnv>();

const PATH = '/p/:token{[0-9a-f]{72}}';
const words = customerWords('en');

interface Visit {
  person: Person;
  project: ProjectThreads;
  address: string;
}

async function readVisit(c: Context<AppEnv>): Promise<Visit | null> {
  const token = c.req.param('token') ?? '';
  const row = await c.env.DB.prepare(
    `SELECT id, name, email, link_number AS linkNumber, project_id AS projectId
     FROM people WHERE id = ?`,
  )
    .bind(personIdIn(token))
    .first<Person & { projectId: string }>();
  if (!row || !(await isRightToken(c.env.AUTH_SECRET, row, token))) return null;
  const { projectId, ...person } = row;
  const project = await readThreads(c.env.DB, projectId);
  return project && { person, project, address: `/p/${token}` };
}

const wrongLink = (c: Context) =>
  render(c, <MessagePage title={words.wrongLink} text={words.wrongLinkText} link={false} />, 404);

const page = (c: Context<AppEnv>, visit: Visit, error?: CustomerPageProps['error']) =>
  render(
    c,
    <CustomerPage
      project={visit.project}
      address={visit.address}
      seller={c.env.FREELANCER_NAME}
      timeZone={c.env.TIME_ZONE}
      words={words}
      showsChangesOf={c.req.query('changes')}
      error={error}
    />,
    error ? 422 : 200,
  );

/** The newest version of a document of this project, or null. */
function findNewest(project: ProjectThreads, versionId: string) {
  for (const thread of project.threads) {
    const [newest] = thread.versions;
    if (newest?.id === versionId) return { thread, newest };
  }
  return null;
}

const FIELDS = ['version', 'line', 'text', 'change', 'name', 'note'] as const;
type Fields = Record<(typeof FIELDS)[number], string>;

interface Act extends Visit {
  thread: Thread;
  newest: Version;
  fields: Fields;
}

/** Each act returns true, a message about a wrong field, or false when the page is old. */
function onPost(path: string, act: (c: Context<AppEnv>, visit: Act) => Promise<boolean | string>) {
  customerRoutes.post(`${PATH}/${path}`, async (c) => {
    const visit = await readVisit(c);
    if (!visit) return wrongLink(c);
    const fields = await readFields(c, FIELDS);
    const found = findNewest(visit.project, fields.version);
    const result = found ? await act(c, { ...visit, ...found, fields }) : false;
    if (typeof result === 'string')
      return page(c, visit, { text: result, versionId: fields.version });
    if (!result) {
      const { title, old, back } = words.errors;
      return render(
        c,
        <MessagePage title={title} text={old} link={{ href: visit.address, text: back }} />,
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

onPost('comments', async (c, visit) => {
  const { person, newest, fields } = visit;
  const line = linesIn(newest.body.content).get(fields.line);
  if (!line) return false;
  const body = fields.text.slice(0, 2000);
  if (!body) return words.errors.comment;
  const wantsChange = fields.change === 'yes';
  const comment = { versionId: newest.id, person, lineId: fields.line, body, wantsChange };
  const lineText = textOf(line).slice(0, 500);
  if (!(await addComment(c.env.DB, { ...comment, lineText }))) return false;
  tell(c, visit, wantsChange ? en.notices.change : en.notices.comment, `${person.name}: ${body}`);
  return true;
});

onPost('agree', async (c, visit) => {
  const { person, newest, fields } = visit;
  const { name } = fields;
  if (name.length < 2 || name.length > MAX_NAME) return words.errors.name;
  const today = dateIn(c.env.TIME_ZONE);
  if (!(await agree(c.env.DB, newest.id, person, name, today))) return false;
  tell(c, visit, en.notices.done[newest.body.action], `${name} · ${newest.body.title}`);
  return true;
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

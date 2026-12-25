import type { OpenDocument } from '../documents/document';
import type { Language } from '../i18n/customer';
import { hashToken } from '../lib/crypto';
import { nowInSeconds } from '../lib/time';
import type { Answers } from './answers';
import { freeze } from './body';
import type { Agreement, Comment, Result, SentBody, Thread, Version } from './state';

export interface Person {
  id: string;
  name: string;
  email: string;
  linkNumber: number;
}

export interface ProjectThreads {
  id: string;
  customer: string;
  title: string;
  currency: string;
  language: Language;
  /** An agreement also needs a code from an email. */
  asksCode: boolean;
  people: Person[];
  threads: Thread[];
}

type VersionRow = Omit<Version, 'body' | 'closed'> & {
  documentId: string;
  body: string;
  reason: 'declined' | 'withdrawn' | null;
  note: string | null;
  closedAt: number | null;
};
type CommentRow = Omit<Comment, 'wantsChange'> & { documentId: string; wantsChange: number };
type AgreementRow = Omit<Agreement, 'answers'> & { documentId: string; answers: string };
type AnswerRow = { documentId: string; lineId: string; value: string };
type DocumentRow = Omit<Thread, 'versions' | 'comments' | 'agreement' | 'answers' | 'hasScope'> & {
  hasScope: number;
};

/** Changes that a customer waits for. The parameter is the newest version number. */
const BLOCKING = `wants_change = 1 AND (result IS NULL OR (result = 'accepted' AND replied_version >= versions.number))`;
const NEWEST = `versions.number = (SELECT MAX(number) FROM versions AS other
                                   WHERE other.document_id = versions.document_id)`;
const NOT_AGREED = `NOT EXISTS (SELECT 1 FROM agreements
                                WHERE agreements.document_id = versions.document_id)`;

/** Everything about one project. One batch, so all parts are from the same moment. */
export async function readThreads(
  db: D1Database,
  projectId: string,
): Promise<ProjectThreads | null> {
  const inProject = '(SELECT id FROM documents WHERE project_id = ?1)';
  const [projects, people, documents, versions, comments, agreements, answers] = await db.batch(
    [
      `SELECT id, customer, title, currency, language, asks_code AS asksCode
       FROM projects WHERE id = ?1`,
      `SELECT id, name, email, link_number AS linkNumber FROM people
       WHERE project_id = ?1 ORDER BY rowid`,
      `SELECT documents.id, template, documents.title, action, revision,
              scope_revision AS scopeRevision,
              EXISTS (SELECT 1 FROM json_each(draft, '$.content')
                      WHERE json_extract(value, '$.type') = 'scope') AS hasScope
       FROM documents JOIN projects ON projects.id = project_id
       WHERE project_id = ?1 ORDER BY documents.rowid`,
      `SELECT versions.id, document_id AS documentId, number, body, hash, revision,
              scope_revision AS scopeRevision, sent_at AS sentAt, reason, note,
              closures.created_at AS closedAt
       FROM versions LEFT JOIN closures ON version_id = versions.id
       WHERE document_id IN ${inProject} ORDER BY number DESC`,
      `SELECT id, document_id AS documentId, version_number AS versionNumber,
              person_name AS personName, line_id AS lineId, line_text AS lineText, body,
              wants_change AS wantsChange, created_at AS createdAt, reply, result,
              replied_version AS repliedVersion
       FROM comments WHERE document_id IN ${inProject} ORDER BY created_at, rowid`,
      `SELECT document_id AS documentId, version_number AS versionNumber, name, email, proof,
              agreed_at AS agreedAt, hash, answers
       FROM agreements WHERE document_id IN ${inProject}`,
      `SELECT document_id AS documentId, line_id AS lineId, value
       FROM answers WHERE document_id IN ${inProject}`,
    ].map((sql) => db.prepare(sql).bind(projectId)),
  );
  const project = projects?.results[0] as Omit<ProjectThreads, 'people' | 'threads'> | undefined;
  if (!project) return null;
  const of = <Row extends { documentId: string }>(result: D1Result | undefined, id: string) =>
    ((result?.results ?? []) as Row[]).filter((row) => row.documentId === id);

  return {
    ...project,
    asksCode: !!project.asksCode,
    people: (people?.results ?? []) as Person[],
    threads: ((documents?.results ?? []) as DocumentRow[]).map((document) => {
      const agreement = of<AgreementRow>(agreements, document.id)[0];
      return {
        ...document,
        hasScope: document.hasScope === 1,
        versions: of<VersionRow>(versions, document.id).map(
          ({ body, reason, note, closedAt, ...version }) => ({
            ...version,
            body: JSON.parse(body) as SentBody,
            closed: reason ? { reason, note: note ?? '', at: closedAt ?? 0 } : null,
          }),
        ),
        comments: of<CommentRow>(comments, document.id).map((comment) => ({
          ...comment,
          wantsChange: comment.wantsChange === 1,
        })),
        agreement: agreement ? { ...agreement, answers: JSON.parse(agreement.answers) } : null,
        answers: Object.fromEntries(
          of<AnswerRow>(answers, document.id).map(({ lineId, value }) => [lineId, value]),
        ),
      };
    }),
  };
}

export async function readThread(
  db: D1Database,
  documentId: string,
): Promise<{ project: ProjectThreads; thread: Thread } | null> {
  const row = await db
    .prepare('SELECT project_id AS projectId FROM documents WHERE id = ?')
    .bind(documentId)
    .first<{ projectId: string }>();
  const project = row && (await readThreads(db, row.projectId));
  const thread = project?.threads.find(({ id }) => id === documentId);
  return project && thread ? { project, thread } : null;
}

/** Freezes a version. It fails when the draft changed after the freelancer looked at it. */
export async function sendVersion(
  db: D1Database,
  { id, revision, scopeRevision }: OpenDocument,
  body: SentBody,
): Promise<boolean> {
  const { text, hash } = await freeze(body);
  const sent = await db
    .prepare(
      `INSERT INTO versions (id, document_id, number, body, hash, expires_on, revision,
                             scope_revision, sent_at)
       SELECT ?1, documents.id,
              1 + COALESCE((SELECT MAX(number) FROM versions WHERE document_id = documents.id), 0),
              ?2, ?3, ?4, revision, scope_revision, ?5
       FROM documents JOIN projects ON projects.id = project_id
       WHERE documents.id = ?6 AND revision = ?7 AND scope_revision = ?8
         AND NOT EXISTS (SELECT 1 FROM agreements WHERE document_id = documents.id)
         AND NOT EXISTS (SELECT 1 FROM comments
                         WHERE document_id = documents.id AND wants_change = 1 AND result IS NULL)
       RETURNING number`,
    )
    .bind(
      crypto.randomUUID(),
      text,
      hash,
      body.expiresOn,
      nowInSeconds(),
      id,
      revision,
      scopeRevision,
    )
    .first();
  return sent !== null;
}

interface NewComment {
  versionId: string;
  person: Person;
  lineId: string;
  lineText: string;
  body: string;
  wantsChange: boolean;
}

/** False when the version is not the newest one any more, or when it is agreed or closed. */
export async function addComment(
  db: D1Database,
  { versionId, person, lineId, lineText, body, wantsChange }: NewComment,
): Promise<boolean> {
  const added = await db
    .prepare(
      `INSERT INTO comments (id, document_id, version_number, person_id, person_name, line_id,
                             line_text, body, wants_change, created_at)
       SELECT ?1, document_id, number, ?2, ?3, ?4, ?5, ?6, ?7, ?8 FROM versions
       WHERE versions.id = ?9 AND ${NEWEST} AND ${NOT_AGREED}
         AND NOT EXISTS (SELECT 1 FROM closures WHERE version_id = versions.id)
         AND (SELECT COUNT(*) FROM comments
              WHERE comments.document_id = versions.document_id) < 500
       RETURNING id`,
    )
    .bind(
      crypto.randomUUID(),
      person.id,
      person.name,
      lineId,
      lineText,
      body,
      wantsChange ? 1 : 0,
      nowInSeconds(),
      versionId,
    )
    .first();
  return added !== null;
}

/** A comment gets one reply. A change needs a yes or a no, and other comments only an answer. */
export async function replyTo(
  db: D1Database,
  commentId: string,
  reply: string,
  result: Result,
): Promise<boolean> {
  const replied = await db
    .prepare(
      `UPDATE comments
       SET reply = ?1, result = ?2, replied_at = ?3,
           replied_version = (SELECT MAX(number) FROM versions
                              WHERE versions.document_id = comments.document_id)
       WHERE id = ?4 AND result IS NULL AND wants_change = (?2 <> 'answered')
       RETURNING id`,
    )
    .bind(reply, result, nowInSeconds(), commentId)
    .first();
  return replied !== null;
}

/** The customer declines, or the freelancer takes the version back. */
export async function closeVersion(
  db: D1Database,
  versionId: string,
  reason: 'declined' | 'withdrawn',
  note = '',
): Promise<boolean> {
  const closed = await db
    .prepare(
      `INSERT INTO closures (version_id, reason, note, created_at)
       SELECT versions.id, ?1, ?2, ?3 FROM versions
       WHERE versions.id = ?4 AND ${NEWEST} AND ${NOT_AGREED}
       ON CONFLICT DO NOTHING RETURNING version_id`,
    )
    .bind(reason, note, nowInSeconds(), versionId)
    .first();
  return closed !== null;
}

/** The customer changes their mind. A version that was withdrawn stays closed. */
export const reopenVersion = (db: D1Database, versionId: string) =>
  db
    .prepare(`DELETE FROM closures WHERE version_id = ? AND reason = 'declined'`)
    .bind(versionId)
    .run();

/** False when the version is not the newest one any more, or when it is agreed or closed. */
export async function saveAnswers(
  db: D1Database,
  versionId: string,
  person: Person,
  answers: Answers,
): Promise<boolean> {
  const open = await db
    .prepare(
      `SELECT id FROM versions WHERE id = ? AND ${NEWEST} AND ${NOT_AGREED}
         AND NOT EXISTS (SELECT 1 FROM closures WHERE version_id = versions.id)`,
    )
    .bind(versionId)
    .first();
  if (!open) return false;
  await db
    .prepare(
      `INSERT INTO answers (document_id, line_id, value, person_name, updated_at)
       SELECT document_id, key, value, ?1, ?2 FROM versions, json_each(?3)
       WHERE versions.id = ?4 AND ${NOT_AGREED}
       ON CONFLICT (document_id, line_id) DO UPDATE
       SET value = excluded.value, person_name = excluded.person_name,
           updated_at = excluded.updated_at
       WHERE value <> excluded.value`,
    )
    .bind(person.name, nowInSeconds(), JSON.stringify(answers), versionId)
    .run();
  return true;
}

/** All answers of a document as one text, always in the same order. */
const ANSWERS_OF_VERSION = `(SELECT json_group_object(line_id, value) FROM
  (SELECT line_id, value FROM answers
   WHERE document_id = versions.document_id AND value <> '' ORDER BY line_id))`;

/**
 * Makes the permanent record. All rules are in this one statement, so nothing
 * can change between the check and the record.
 */
export async function agree(
  db: D1Database,
  versionId: string,
  person: Person,
  name: string,
  today: string,
  proof: 'link' | 'code' = 'link',
): Promise<boolean> {
  const answers =
    (await db
      .prepare(`SELECT ${ANSWERS_OF_VERSION} AS text FROM versions WHERE id = ?`)
      .bind(versionId)
      .first<string>('text')) ?? '{}';
  const agreed = await db
    .prepare(
      `INSERT INTO agreements (id, document_id, version_number, action, name, email, company,
                               proof, body, hash, agreed_at, answers, answers_hash)
       SELECT ?1, document_id, number, json_extract(body, '$.action'), ?2, people.email,
              json_extract(body, '$.customer'), ?3, body, hash, ?4, ?8, ?9
       FROM versions
       JOIN documents ON documents.id = versions.document_id
       JOIN people ON people.id = ?5 AND people.project_id = documents.project_id
       WHERE versions.id = ?6 AND ${NEWEST}
         AND (expires_on IS NULL OR expires_on >= ?7)
         -- An answer that came in this moment would not be in the hash.
         AND ${ANSWERS_OF_VERSION} = ?8
         AND NOT EXISTS (SELECT 1 FROM closures WHERE version_id = versions.id)
         AND NOT EXISTS (SELECT 1 FROM comments
                         WHERE comments.document_id = versions.document_id AND ${BLOCKING})
       ON CONFLICT (document_id) DO NOTHING RETURNING id`,
    )
    .bind(
      crypto.randomUUID(),
      name,
      proof,
      nowInSeconds(),
      person.id,
      versionId,
      today,
      answers,
      await hashToken(answers),
    )
    .first();
  return agreed !== null;
}

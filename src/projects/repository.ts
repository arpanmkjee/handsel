import { copyOf } from '../documents/copy';
import { documentStatements } from '../documents/create';
import { EMPTY_SCOPE } from '../documents/scope';
import type { Language } from '../i18n/customer';
import { nowInSeconds } from '../lib/time';
import { type Start, startOf } from '../library/repository';
import { type State, stateFrom } from '../sending/state';

export interface NewProject {
  customer: string;
  title: string;
  currency: string;
  /** The language of the customer. */
  language?: Language;
  person: { name: string; email: string };
}

export interface Project {
  id: string;
  customer: string;
  title: string;
  documents: { id: string; title: string; template: string; state: State }[];
}

/** The first document has the title of the project. The others keep the names of their templates. */
export async function createProject(
  db: D1Database,
  { customer, title, currency, language = 'en', person }: NewProject,
  starts: Start[] = [startOf('proposal', { terms: '', currency, language })],
): Promise<{ projectId: string; documentId: string }> {
  const projectId = crypto.randomUUID();
  const documents = starts.map((start, index) =>
    documentStatements(db, {
      projectId,
      template: start.key,
      action: start.action,
      title: index === 0 ? title : start.title,
      content: copyOf(start.content, start.currency === currency),
    }),
  );
  await db.batch([
    db
      .prepare(
        `INSERT INTO projects (id, customer, title, currency, language, scope, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        projectId,
        customer,
        title,
        currency,
        language,
        JSON.stringify(EMPTY_SCOPE),
        nowInSeconds(),
      ),
    db
      .prepare('INSERT INTO people (id, project_id, name, email) VALUES (?, ?, ?, ?)')
      .bind(crypto.randomUUID(), projectId, person.name, person.email),
    ...documents.flatMap(({ statements }) => statements),
  ]);
  return { projectId, documentId: documents[0]?.id ?? '' };
}

/** Where a document can be copied to. */
export async function listOtherProjects(db: D1Database, id: string) {
  const { results } = await db
    .prepare(
      `SELECT id, title, customer FROM projects WHERE id <> ?
       ORDER BY created_at DESC, rowid DESC LIMIT 200`,
    )
    .bind(id)
    .all<Pick<Project, 'id' | 'title' | 'customer'>>();
  return results;
}

interface DocumentRow {
  id: string;
  projectId: string;
  title: string;
  template: string;
  number: number | null;
  expiresOn: string | null;
  isClosed: number;
  isAgreed: number;
  isWaiting: number;
}

/** The newest project is first. */
export async function listProjects(db: D1Database, today: string): Promise<Project[]> {
  const [projects, documents] = await db.batch([
    db.prepare(
      'SELECT id, customer, title FROM projects ORDER BY created_at DESC, projects.rowid DESC',
    ),
    db.prepare(
      `SELECT documents.id, project_id AS projectId, title, template, versions.number,
              versions.expires_on AS expiresOn,
              EXISTS (SELECT 1 FROM closures WHERE version_id = versions.id) AS isClosed,
              EXISTS (SELECT 1 FROM agreements WHERE document_id = documents.id) AS isAgreed,
              EXISTS (SELECT 1 FROM comments
                      WHERE comments.document_id = documents.id
                        AND (result IS NULL
                             OR (result = 'accepted' AND replied_version >= versions.number))
                     ) AS isWaiting
       FROM documents
       LEFT JOIN versions ON versions.document_id = documents.id
         AND versions.number = (SELECT MAX(number) FROM versions AS other
                                WHERE other.document_id = documents.id)
       ORDER BY documents.rowid`,
    ),
  ]);
  const rows = (documents?.results ?? []) as unknown as DocumentRow[];
  return ((projects?.results ?? []) as unknown as Omit<Project, 'documents'>[]).map((project) => ({
    ...project,
    documents: rows
      .filter(({ projectId }) => projectId === project.id)
      .map(({ id, title, template, number, expiresOn, isClosed, isAgreed, isWaiting }) => ({
        id,
        title,
        template,
        state: stateFrom(
          {
            isAgreed: isAgreed === 1,
            isWaiting: isWaiting === 1,
            newest: number === null ? null : { expiresOn, isClosed: isClosed === 1 },
          },
          today,
        ),
      })),
  }));
}

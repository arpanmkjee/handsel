import { newProposal } from '../documents/templates';
import { nowInSeconds } from '../lib/time';

export interface NewProject {
  customer: string;
  title: string;
  currency: string;
  person: { name: string; email: string };
}

export interface Project {
  id: string;
  customer: string;
  title: string;
  documents: { id: string; title: string; template: string }[];
}

/** A project starts with one document, the proposal. */
export async function createProject(
  db: D1Database,
  { customer, title, currency, person }: NewProject,
): Promise<{ projectId: string; documentId: string }> {
  const projectId = crypto.randomUUID();
  const documentId = crypto.randomUUID();
  const now = nowInSeconds();
  await db.batch([
    db
      .prepare(
        `INSERT INTO projects (id, customer, title, currency, scope, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(projectId, customer, title, currency, JSON.stringify({ type: 'scope' }), now),
    db
      .prepare('INSERT INTO people (id, project_id, name, email) VALUES (?, ?, ?, ?)')
      .bind(crypto.randomUUID(), projectId, person.name, person.email),
    db
      .prepare(
        `INSERT INTO documents (id, project_id, template, title, draft, updated_at)
         VALUES (?, ?, 'proposal', ?, ?, ?)`,
      )
      .bind(documentId, projectId, title, JSON.stringify(newProposal()), now),
  ]);
  return { projectId, documentId };
}

/** The newest project is first. */
export async function listProjects(db: D1Database): Promise<Project[]> {
  const { results } = await db
    .prepare(
      `SELECT id, customer, title,
              (SELECT json_group_array(json_object('id', id, 'title', title, 'template', template))
               FROM documents WHERE project_id = projects.id) AS documents
       FROM projects ORDER BY created_at DESC, rowid DESC`,
    )
    .all<Omit<Project, 'documents'> & { documents: string }>();
  return results.map((row) => ({ ...row, documents: JSON.parse(row.documents) }));
}

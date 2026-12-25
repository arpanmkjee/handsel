import type { DocJson } from '../editor/schema';
import { nowInSeconds } from '../lib/time';
import type { OpenDocument, Revisions, SaveInput } from './document';
import { joinScope, splitScope } from './scope';

export async function openDocument(db: D1Database, id: string): Promise<OpenDocument | null> {
  const row = await db
    .prepare(
      `SELECT documents.id, project_id AS projectId, template, action, documents.title, customer, currency,
              language, revision,
              scope_revision AS scopeRevision, draft, scope
       FROM documents JOIN projects ON projects.id = project_id
       WHERE documents.id = ?`,
    )
    .bind(id)
    .first<Omit<OpenDocument, 'content' | 'scope'> & { draft: string; scope: string }>();
  if (!row) return null;
  const { draft, ...document } = row;
  const scope = JSON.parse(row.scope) as DocJson;
  return { ...document, scope, content: joinScope(JSON.parse(draft), scope) };
}

/** Saves the text and the scope together, or nothing when one of them is newer. */
export async function saveDocument(
  db: D1Database,
  id: string,
  { revision, scopeRevision, title, content }: SaveInput,
): Promise<Revisions | 'conflict'> {
  const { draft, scope } = splitScope(content);
  const statements = [
    db
      .prepare(
        `UPDATE documents
         SET draft = ?1, title = ?2, revision = revision + 1, updated_at = ?3
         WHERE id = ?4 AND revision = ?5
           AND (SELECT scope_revision FROM projects WHERE id = project_id) = ?6
           AND NOT EXISTS (SELECT 1 FROM agreements WHERE document_id = documents.id)
         RETURNING revision AS number`,
      )
      .bind(JSON.stringify(draft), title, nowInSeconds(), id, revision, scopeRevision),
  ];
  if (scope) {
    // "changes()" is 1 only when the statement above saved the text.
    statements.push(
      db
        .prepare(
          `UPDATE projects SET scope = ?1, scope_revision = scope_revision + 1
           WHERE changes() = 1 AND id = (SELECT project_id FROM documents WHERE id = ?2)
             AND scope <> ?1
           RETURNING scope_revision AS number`,
        )
        .bind(JSON.stringify(scope), id),
    );
  }
  const [text, items] = await db.batch<{ number: number }>(statements);
  const saved = text?.results[0];
  if (!saved) return 'conflict';
  return { revision: saved.number, scopeRevision: items?.results[0]?.number ?? scopeRevision };
}

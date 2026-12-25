import type { DocJson } from '../editor/schema';
import { nowInSeconds } from '../lib/time';
import type { Action } from './actions';
import { splitScope } from './scope';

export interface NewDocument {
  projectId: string;
  /** The name of one of our templates, or the name of a template of the freelancer. */
  template: string;
  action: Action;
  title: string;
  /** It must be a copy with its own line ids. */
  content: DocJson;
}

/** The items of the document go to the project only if the project has none yet. */
export function documentStatements(
  db: D1Database,
  { projectId, template, action, title, content }: NewDocument,
) {
  const id = crypto.randomUUID();
  const { draft, scope } = splitScope(content);
  const statements = [
    db
      .prepare(
        `INSERT INTO documents (id, project_id, template, action, title, draft, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(id, projectId, template, action, title, JSON.stringify(draft), nowInSeconds()),
  ];
  if (scope?.content?.length) {
    statements.push(
      db
        .prepare(
          `UPDATE projects SET scope = ?, scope_revision = scope_revision + 1
           WHERE id = ? AND COALESCE(json_array_length(scope, '$.content'), 0) = 0`,
        )
        .bind(JSON.stringify(scope), projectId),
    );
  }
  return { id, statements };
}

import { nowInSeconds } from '../lib/time';
import type { SourceNote } from './events';
import type { Proof } from './lines';

const DAY = 24 * 60 * 60;
const KEEP_DAYS = 30;

export interface Source {
  id: string;
  body: string;
}

export const addSource = (
  db: D1Database,
  projectId: string,
  kind: SourceNote['kind'],
  body: string,
) =>
  db
    .prepare('INSERT INTO sources (id, project_id, kind, body, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(crypto.randomUUID(), projectId, kind, body, nowInSeconds());

/** The newest text is last, because people change their mind. */
export async function readSources(db: D1Database, projectId: string): Promise<Source[]> {
  const { results } = await db
    .prepare('SELECT id, body FROM sources WHERE project_id = ? ORDER BY created_at, rowid')
    .bind(projectId)
    .all<Source>();
  return results;
}

/** What the editor shows about the sources. The complete texts stay on the server. */
export async function readProofs(
  db: D1Database,
  projectId: string,
): Promise<{ sources: SourceNote[]; quotes: Record<string, string[]> }> {
  const [notes, quotes] = await db.batch([
    db
      .prepare(
        `SELECT id, kind, created_at AS createdAt,
                length(body) - length(replace(body, ' ', '')) + 1 AS words
         FROM sources WHERE project_id = ? ORDER BY created_at, rowid`,
      )
      .bind(projectId),
    db
      .prepare(
        `SELECT line_id AS lineId, words FROM quotes
         JOIN sources ON sources.id = source_id WHERE project_id = ?`,
      )
      .bind(projectId),
  ]);
  const found: Record<string, string[]> = {};
  for (const { lineId, words } of (quotes?.results ?? []) as { lineId: string; words: string }[]) {
    found[lineId] = [...(found[lineId] ?? []), words];
  }
  return { sources: (notes?.results ?? []) as unknown as SourceNote[], quotes: found };
}

/** One statement for all lines. A source that was deleted in the meantime gets none. */
export const saveProofs = (db: D1Database, proofs: Proof[]) =>
  db
    .prepare(
      `INSERT INTO quotes (source_id, line_id, words)
       SELECT sources.id, json_extract(value, '$.lineId'), json_extract(value, '$.words')
       FROM json_each(?1) JOIN sources ON sources.id = json_extract(value, '$.sourceId')
       WHERE true ON CONFLICT DO NOTHING`,
    )
    .bind(JSON.stringify(proofs))
    .run();

export const deleteSource = (db: D1Database, id: string) =>
  db.prepare('DELETE FROM sources WHERE id = ?').bind(id).run();

/**
 * Deletes private texts 30 days after a project ended. It ended when each
 * document that was sent is agreed or closed. A text that came later gets its
 * own 30 days.
 */
export const deleteOldSources = (db: D1Database, now = nowInSeconds()) =>
  db
    .prepare(
      `WITH newest AS (
         SELECT project_id,
                COALESCE(
                  (SELECT agreed_at FROM agreements WHERE document_id = documents.id),
                  (SELECT created_at FROM closures WHERE version_id = versions.id),
                  -- The end of the last day, in each time zone.
                  CASE WHEN unixepoch(expires_on, '+2 days') < ?1
                       THEN unixepoch(expires_on, '+2 days') END
                ) AS ended_at
         FROM documents JOIN versions ON versions.document_id = documents.id
         WHERE number = (SELECT MAX(number) FROM versions AS other
                         WHERE other.document_id = documents.id)
       )
       DELETE FROM sources
       WHERE created_at < ?2
         AND project_id IN (
           SELECT project_id FROM newest GROUP BY project_id
           HAVING COUNT(*) = COUNT(ended_at) AND MAX(ended_at) < ?2)`,
    )
    .bind(now, now - KEEP_DAYS * DAY)
    .run();

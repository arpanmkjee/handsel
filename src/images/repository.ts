import type { DocJson } from '../editor/schema';
import { nowInSeconds } from '../lib/time';

/** Undo can bring a picture back, so an unused one stays for a week. */
const KEEP_UNUSED = 7 * 24 * 60 * 60;

export interface Picture {
  type: string;
  bytes: ArrayBuffer;
}

const picture = (row: { type: string; bytes: number[] } | null): Picture | null =>
  row && { type: row.type, bytes: new Uint8Array(row.bytes).buffer };

/** The same picture is saved only once. Returns its name. */
export async function savePicture(db: D1Database, { type, bytes }: Picture): Promise<string> {
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  await db
    .prepare(
      `INSERT INTO images (hash, type, bytes) VALUES (?, ?, ?)
       ON CONFLICT (hash) DO UPDATE SET unused_since = NULL`,
    )
    .bind(hash, type, bytes)
    .run();
  return hash;
}

export const readPicture = async (db: D1Database, hash: string) =>
  picture(await db.prepare('SELECT type, bytes FROM images WHERE hash = ?').bind(hash).first());

/** Only a picture that is in a sent version of this project. */
export const readSentPicture = async (db: D1Database, projectId: string, hash: string) =>
  picture(
    await db
      .prepare(
        `SELECT type, bytes FROM images WHERE hash = ?1 AND EXISTS (
           SELECT 1 FROM versions JOIN documents ON documents.id = document_id
           WHERE project_id = ?2 AND instr(body, ?1))`,
      )
      .bind(hash, projectId)
      .first(),
  );

/** The names of all pictures in a document. */
export function picturesIn(part: DocJson): string[] {
  if (part.type === 'image') return [String(part.attrs?.file)];
  return [...new Set((part.content ?? []).flatMap((child) => picturesIn(child as DocJson)))];
}

export async function readPictures(db: D1Database, content: DocJson) {
  const pictures = new Map<string, Picture>();
  // One after the other, because the bytes of all pictures together can be large.
  for (const hash of picturesIn(content)) {
    const found = await readPicture(db, hash);
    if (found) pictures.set(hash, found);
  }
  return pictures;
}

export async function deleteUnusedPictures(db: D1Database): Promise<void> {
  const now = nowInSeconds();
  await db.batch([
    db
      .prepare(
        `UPDATE images SET unused_since = CASE
           WHEN EXISTS (SELECT 1 FROM documents WHERE instr(draft, hash))
             OR EXISTS (SELECT 1 FROM versions WHERE instr(body, images.hash))
             OR EXISTS (SELECT 1 FROM library WHERE instr(content, hash))
           THEN NULL ELSE coalesce(unused_since, ?) END`,
      )
      .bind(now),
    db.prepare('DELETE FROM images WHERE unused_since < ?').bind(now - KEEP_UNUSED),
  ]);
}

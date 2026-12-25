import { nowInSeconds } from '../lib/time';

const HOUR = 60 * 60;
const MAX_ATTEMPTS = 10;

/**
 * Counts an attempt before the key is checked. The limit is part of the
 * insert, so attempts at the same time cannot pass it. False means "too many".
 */
export async function countAttempt(db: D1Database, networkHash: string): Promise<boolean> {
  const now = nowInSeconds();
  const counted = await db
    .prepare(
      `INSERT INTO sign_in_attempts (network_hash, created_at)
       SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM sign_in_attempts
              WHERE network_hash = ?1 AND created_at > ?3) < ?4
       RETURNING created_at`,
    )
    .bind(networkHash, now, now - HOUR, MAX_ATTEMPTS)
    .first();
  return counted !== null;
}

export const forgetAttempts = (db: D1Database, networkHash: string) =>
  db.prepare('DELETE FROM sign_in_attempts WHERE network_hash = ?').bind(networkHash).run();

export const deleteOldAttempts = (db: D1Database) =>
  db
    .prepare('DELETE FROM sign_in_attempts WHERE created_at <= ?')
    .bind(nowInSeconds() - HOUR)
    .run();

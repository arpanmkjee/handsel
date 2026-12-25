import { hashToken, randomToken } from '../lib/crypto';
import { nowInSeconds } from '../lib/time';

export const SESSION_LIFETIME = 30 * 24 * 60 * 60;

/** Returns the token for the cookie. The database keeps only its hash. */
export async function createSession(db: D1Database): Promise<string> {
  const token = randomToken();
  await db
    .prepare('INSERT INTO sessions (token_hash, expires_at) VALUES (?, ?)')
    .bind(await hashToken(token), nowInSeconds() + SESSION_LIFETIME)
    .run();
  return token;
}

export const isSession = async (db: D1Database, token: string): Promise<boolean> =>
  (await db
    .prepare('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .bind(await hashToken(token), nowInSeconds())
    .first()) !== null;

export const deleteSession = async (db: D1Database, token: string) =>
  db
    .prepare('DELETE FROM sessions WHERE token_hash = ?')
    .bind(await hashToken(token))
    .run();

export const deleteExpiredSessions = (db: D1Database) =>
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(nowInSeconds()).run();

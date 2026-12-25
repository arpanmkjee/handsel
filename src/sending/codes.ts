import { keyedHash, sameHash } from '../lib/crypto';
import { nowInSeconds } from '../lib/time';

const LIFETIME = 15 * 60;
const HOUR = 60 * 60;
/** With both limits, somebody can try 25 of 1,000,000 codes in one hour. */
const MAX_TRIES = 5;
const MAX_CODES = 5;

interface For {
  personId: string;
  versionId: string;
}

const hashOf = (secret: string, { personId, versionId }: For, code: string) =>
  keyedHash(secret, `code:${personId}:${versionId}:${code}`);

function randomCode(): string {
  // Numbers above the last complete million would make some codes more likely.
  const limit = Math.floor(2 ** 32 / 1_000_000) * 1_000_000;
  for (;;) {
    const [number = limit] = crypto.getRandomValues(new Uint32Array(1));
    if (number < limit) return String(number % 1_000_000).padStart(6, '0');
  }
}

/** A new code for one person and one version. Null means that there were too many. */
export async function createCode(
  db: D1Database,
  secret: string,
  about: For,
): Promise<string | null> {
  const code = randomCode();
  const now = nowInSeconds();
  // The limit is part of the insert, so requests at the same time cannot pass it.
  const made = await db
    .prepare(
      `INSERT INTO codes (person_id, version_id, hash, created_at)
       SELECT ?1, ?2, ?3, ?4
       WHERE (SELECT COUNT(*) FROM codes WHERE person_id = ?1 AND created_at > ?5) < ?6
       RETURNING created_at`,
    )
    .bind(
      about.personId,
      about.versionId,
      await hashOf(secret, about, code),
      now,
      now - HOUR,
      MAX_CODES,
    )
    .first();
  return made && code;
}

/** Only the newest code works. Each check counts, and a right code works once. */
export async function isRightCode(
  db: D1Database,
  secret: string,
  about: For,
  code: string,
): Promise<boolean> {
  const found = await db
    .prepare(
      `UPDATE codes SET tries = tries + 1
       WHERE rowid = (SELECT rowid FROM codes WHERE person_id = ?1 AND version_id = ?2
                      ORDER BY rowid DESC LIMIT 1)
         AND created_at > ?3 AND tries < ?4
       RETURNING rowid AS id, hash`,
    )
    .bind(about.personId, about.versionId, nowInSeconds() - LIFETIME, MAX_TRIES)
    .first<{ id: number; hash: string }>();
  // People copy a code with a space in the middle.
  const typed = await hashOf(secret, about, code.replace(/\s/g, ''));
  if (!found || !sameHash(found.hash, typed)) return false;
  const used = await db
    .prepare('UPDATE codes SET tries = ? WHERE rowid = ? AND tries < ? RETURNING rowid')
    .bind(MAX_TRIES + 1, found.id, MAX_TRIES + 1)
    .first();
  return used !== null;
}

export const deleteOldCodes = (db: D1Database) =>
  db
    .prepare('DELETE FROM codes WHERE created_at <= ?')
    .bind(nowInSeconds() - HOUR)
    .run();

/** Enough to know the mailbox, and too little for somebody else: "l•••@fern.example". */
export const hiddenEmail = (email: string) => email.replace(/^(.)[^@]*/, '$1•••');

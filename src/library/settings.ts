import type { Bindings } from '../env';

export interface Settings {
  /** The name that customers see. */
  name: string;
  /** Empty means the green of Handsel. */
  color: string;
  /** Goes into the section "Terms" of new documents. */
  terms: string;
  /** The templates that are on in a new project. */
  templates: string[];
  hasLogo: boolean;
}

type Row = Omit<Settings, 'templates' | 'hasLogo'> & { templates: string; hasLogo: number };

export async function readSettings({ DB, FREELANCER_NAME }: Bindings): Promise<Settings> {
  const row = await DB.prepare(
    'SELECT name, color, terms, templates, logo IS NOT NULL AS hasLogo FROM settings',
  ).first<Row>();
  return {
    name: row?.name || FREELANCER_NAME,
    color: row?.color ?? '',
    terms: row?.terms ?? '',
    templates: row ? JSON.parse(row.templates) : ['proposal'],
    hasLogo: row?.hasLogo === 1,
  };
}

export interface Logo {
  bytes: ArrayBuffer;
  type: string;
}

type NewSettings = Omit<Settings, 'hasLogo'> & {
  /** Null removes the logo. Without it, the logo stays. */
  logo?: Logo | null;
};

export async function saveSettings(
  db: D1Database,
  { name, color, terms, templates, logo }: NewSettings,
) {
  const statements = [
    db
      .prepare(
        `INSERT INTO settings (id, name, color, terms, templates) VALUES (1, ?1, ?2, ?3, ?4)
         ON CONFLICT DO UPDATE SET name = ?1, color = ?2, terms = ?3, templates = ?4`,
      )
      .bind(name, color, terms, JSON.stringify(templates)),
  ];
  if (logo !== undefined) {
    statements.push(
      db
        .prepare('UPDATE settings SET logo = ?, logo_type = ?')
        .bind(logo?.bytes ?? null, logo?.type ?? null),
    );
  }
  await db.batch(statements);
}

export async function readLogo(db: D1Database): Promise<Logo | null> {
  const row = await db
    .prepare('SELECT logo, logo_type AS type FROM settings WHERE logo IS NOT NULL')
    .first<{ logo: number[]; type: string }>();
  return row && { bytes: new Uint8Array(row.logo).buffer, type: row.type };
}

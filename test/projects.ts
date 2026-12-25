import { env } from 'cloudflare:test';
import { openDocument, saveDocument } from '../src/documents/repository';
import type { DocJson } from '../src/editor/schema';
import type { Language } from '../src/i18n/customer';
import { linkToken } from '../src/lib/personal-link';
import { createProject } from '../src/projects/repository';
import { bodyOf } from '../src/sending/body';
import { readThread, sendVersion } from '../src/sending/repository';
import { withItem } from './documents';

/** A project with one proposal, and the personal link of its customer. */
export async function make(language: Language = 'en') {
  const { documentId: id, projectId } = await createProject(env.DB, {
    customer: 'Fern & Fold',
    title: 'Online shop',
    currency: 'EUR',
    language,
    person: { name: 'Lina', email: 'lina@fern.example' },
  });
  const [person] = (await readThread(env.DB, id))?.project.people ?? [];
  if (!person) throw new Error('missing');
  return { id, projectId, link: `/p/${await linkToken(env.AUTH_SECRET, person)}` };
}

/** Saves this content and sends it. Returns the id of the version. */
export async function send(id: string, content: DocJson = withItem()) {
  const before = await openDocument(env.DB, id);
  if (!before) throw new Error('missing');
  await saveDocument(env.DB, id, { ...before, content });
  const document = await openDocument(env.DB, id);
  if (!document) throw new Error('missing');
  await sendVersion(env.DB, document, bodyOf(document, 'Northlight', '2099-01-01'));
  return (await readThread(env.DB, id))?.thread.versions[0]?.id ?? '';
}

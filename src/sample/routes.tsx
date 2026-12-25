import { Hono } from 'hono';
import { targetsIn } from '../ai/sections';
import { readCall, streamDraft } from '../ai/stream';
import { CustomerPage } from '../customer/page';
import { EditorPage } from '../documents/views';
import { checkDocument } from '../editor/schema';
import type { AppEnv } from '../env';
import { customerWords } from '../i18n/customer';
import { en } from '../i18n/en';
import { readFields } from '../lib/form';
import { nowInSeconds } from '../lib/time';
import { MAX_NAME } from '../projects/form';
import { bodyOf } from '../sending/body';
import { render } from '../ui/render';
import {
  preparedAnswer,
  SAMPLE_CUSTOMER,
  SAMPLE_SELLER,
  sampleContent,
  sampleData,
} from './project';

/** A project to try without a sign-in. Nothing here reads or writes the database. */
export const sampleRoutes = new Hono<AppEnv>();

sampleRoutes.get('/sample', (c) => render(c, <EditorPage document={sampleData()} />));

sampleRoutes.post('/sample/draft', async (c) => {
  const call = await readCall(c);
  if ('error' in call) return c.json(call, 422);
  return streamDraft(c, preparedAnswer, {
    targets: targetsIn(sampleContent()),
    sources: [{ id: 'sample', body: call.text }],
    customer: SAMPLE_CUSTOMER,
    seller: SAMPLE_SELLER,
  });
});

/** The editor opens this in a new tab, with the text that the visitor wrote. */
sampleRoutes.post('/sample/preview', async (c) => {
  const fields = await readFields(c, ['title', 'content']);
  let json: unknown = null;
  try {
    json = JSON.parse(fields.content);
  } catch {
    // The check below refuses it.
  }
  const content = checkDocument(json);
  if (!content) return c.notFound();
  const data = sampleData();
  const title = fields.title.slice(0, MAX_NAME) || data.title;
  const now = nowInSeconds();
  return render(
    c,
    <CustomerPage
      project={{
        id: '',
        customer: data.customer,
        title,
        currency: data.currency,
        people: [],
        threads: [
          {
            id: data.id,
            template: data.template,
            title,
            action: data.action,
            revision: 1,
            scopeRevision: 1,
            hasScope: true,
            versions: [
              {
                id: '',
                number: 1,
                body: bodyOf({ ...data, title, content }, SAMPLE_SELLER, null),
                hash: '',
                revision: 1,
                scopeRevision: 1,
                sentAt: now,
                closed: null,
              },
            ],
            comments: [],
            agreement: null,
            answers: {},
          },
        ],
      }}
      seller={SAMPLE_SELLER}
      words={customerWords('en')}
      timeZone={c.env.TIME_ZONE}
      address={null}
      banner={
        <section class="banner" aria-label={en.sample.name}>
          <p>{en.sample.banner}</p>
        </section>
      }
    />,
  );
});

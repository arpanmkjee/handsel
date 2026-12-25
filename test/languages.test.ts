import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../src/documents/templates';
import type { DocJson } from '../src/editor/schema';
import { customerWords, LANGUAGES, type Language } from '../src/i18n/customer';
import { Browser, signIn } from './helpers';
import { make, send } from './projects';

/** All texts of a language, with the names of their places. */
function texts(words: object, path = ''): [string, string][] {
  return Object.entries(words).flatMap(([key, value]) =>
    typeof value === 'object'
      ? texts(value, `${path}${key}.`)
      : ([[path + key, typeof value === 'function' ? value('A', 'B', 'C') : value]] as [
          string,
          string,
        ][]),
  );
}

describe('the language of the customer', () => {
  it.each(['de', 'ar'] as const)('has each text in "%s"', (language) => {
    const own = texts(customerWords(language));
    const english = new Map(texts(customerWords('en')));
    expect(own.map(([key]) => key).sort()).toEqual([...english.keys()].sort());
    expect(own.filter(([, text]) => !text.trim())).toEqual([]);
    const same = own.filter(([key, text]) => text === english.get(key));
    // "Version" is also a German word.
    expect(same.map(([key]) => key)).toEqual(language === 'de' ? ['version'] : []);
  });

  it.each([
    ['de', 'ltr'],
    ['ar', 'rtl'],
  ] as const)('changes the page and the letter to "%s"', async (language, direction) => {
    const { id, link } = await make(language);
    await send(id);
    const page = await (await new Browser().get(link)).text();
    expect(page).toContain(`<html lang="${language}" dir="${direction}">`);
    const words = customerWords(language);
    expect(page).toContain(words.actions.sign.button);
    expect(page).toContain(words.total);
    const letter = await (await signIn()).get(`/documents/${id}/share`);
    expect(await letter.text()).toContain(words.letter.greeting('Lina'));
  });

  it('is in the headings of each new document', async () => {
    const headings = async (language: Language) => {
      const { projectId } = await make(language);
      const browser = await signIn();
      const found: string[] = [];
      for (const key of Object.keys(TEMPLATES)) {
        await browser.post(`/projects/${projectId}/documents`, { template: key });
      }
      const { results } = await env.DB.prepare('SELECT draft FROM documents WHERE project_id = ?')
        .bind(projectId)
        .all<{ draft: string }>();
      for (const { draft } of results) {
        const { content = [] } = JSON.parse(draft) as DocJson;
        for (const part of content) {
          if (part.type === 'heading') found.push(part.content?.[0]?.text ?? '');
        }
      }
      return found;
    };
    const [en, de, ar] = [await headings('en'), await headings('de'), await headings('ar')];
    expect(en.length).toBeGreaterThan(10);
    for (const other of [de, ar]) {
      expect(other).toHaveLength(en.length);
      expect(other.filter((title, index) => !title || title === en[index])).toEqual([]);
    }
  });

  it('can change later, and only to one that exists', async () => {
    const { projectId, id, link } = await make();
    await send(id);
    const browser = await signIn();
    await browser.post(`/projects/${projectId}/page`, { language: 'de' });
    expect(await (await new Browser().get(link)).text()).toContain('<html lang="de"');
    await browser.post(`/projects/${projectId}/page`, { language: 'xx' });
    expect(await (await new Browser().get(link)).text()).toContain('<html lang="en"');
    expect(Object.keys(LANGUAGES)).toEqual(['en', 'de', 'ar']);
  });

  it('of a wrong link comes from the browser', async () => {
    const wrong = `/p/${'0'.repeat(72)}`;
    const page = await new Browser().request(wrong, { headers: { 'Accept-Language': 'de-AT' } });
    expect(page.status).toBe(404);
    expect(await page.text()).toContain(customerWords('de').wrongLink);
  });
});

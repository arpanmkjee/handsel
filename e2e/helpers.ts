import { expect, type Page } from '@playwright/test';
import type { DocJson, ItemAttrs } from '../src/editor/schema';
import { ORIGIN } from './settings';

const text = (value: string) => (value ? { content: [{ type: 'text', text: value }] } : {});
export const paragraph = (value = '') => ({ type: 'paragraph', ...text(value) });

export const heading = (value: string) => ({
  type: 'heading',
  attrs: { level: 2 },
  ...text(value),
});

interface Item extends Partial<ItemAttrs> {
  title?: string;
  details?: string;
}
export const item = ({ title = '', details = '', ...attrs }: Item = {}) => ({
  type: 'scopeItem',
  attrs,
  content: [
    { type: 'itemTitle', ...text(title) },
    { type: 'itemDetails', content: [paragraph(details)] },
  ],
});
export const scope = (...items: ReturnType<typeof item>[]) => ({ type: 'scope', content: items });

export const SHOP = {
  title: 'Shop pages',
  details: 'Ten pages for products',
  price: 120_000,
  dueOn: '2027-02-01',
};
export const PHOTOS = { title: 'Photos', details: 'Of each product' };

/** Every line needs an id, as in the editor. */
function withIds(node: DocJson): DocJson {
  const hasId = ['paragraph', 'heading', 'scopeItem', 'video'].includes(node.type as string);
  return {
    ...node,
    ...(hasId ? { attrs: { id: crypto.randomUUID(), ...node.attrs } } : {}),
    ...(node.content ? { content: node.content.map((child) => withIds(child as DocJson)) } : {}),
  };
}

/** Makes a new project with this content, and opens its proposal. */
export async function open(page: Page, ...content: DocJson[]) {
  const headers = { Origin: ORIGIN };
  const made = await page.request.post('/projects', {
    headers,
    form: {
      customer: 'Fern & Fold',
      title: 'Online shop',
      name: 'Lina',
      email: 'lina@fern.example',
      currency: 'EUR',
    },
  });
  const path = new URL(made.url()).pathname;
  if (content.length > 0) {
    const saved = await page.request.post(`${path}/save`, {
      headers,
      data: {
        revision: 1,
        scopeRevision: 1,
        title: 'Online shop',
        content: withIds({ type: 'doc', content }),
      },
    });
    expect(saved.status(), await saved.text()).toBe(200);
  }
  await page.goto(path);
  await isReady(page);
  return path;
}

export const isReady = (page: Page) =>
  expect(page.locator('html')).toHaveAttribute('data-ready', 'true');

export const editorOf = (page: Page) => page.getByRole('textbox', { name: 'Text of the document' });
export const stateOf = (page: Page) => page.locator('#state');
export const itemsOf = (page: Page) => page.locator('.item');
export const titlesOf = (page: Page) => page.locator('.item h3');
export const priceOf = (page: Page, index = 0) =>
  itemsOf(page).nth(index).getByLabel('Price (EUR)');

export const isSaved = (page: Page) => expect(stateOf(page)).toHaveText('Saved', { timeout: 8000 });

/** Loads the page again after saving, to see what the server has. */
export async function reload(page: Page) {
  await isSaved(page);
  await page.reload();
  await isReady(page);
}

import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import {
  editorOf,
  isSaved,
  item,
  itemsOf,
  open,
  PHOTOS,
  paragraph,
  priceOf,
  reload,
  SHOP,
  scope,
  titlesOf,
} from './helpers';

/** Sends the paste event that a browser sends, with this content. */
const paste = (page: Page, html: string, text = '') =>
  page.evaluate(
    ([markup, plain]) => {
      const data = new DataTransfer();
      if (markup) data.setData('text/html', markup);
      data.setData('text/plain', plain as string);
      document.activeElement?.dispatchEvent(
        new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
      );
    },
    [html, text],
  );
const example = (name: string) => readFileSync(`e2e/paste/${name}.html`, 'utf8');

for (const name of ['word', 'google-docs', 'web-page']) {
  test(`keeps the structure of ${name}, and nothing else`, async ({ page }) => {
    await open(page, paragraph());
    await editorOf(page).locator('p').click();
    await paste(page, example(name));
    const editor = editorOf(page);
    await expect(editor.getByRole('heading', { name: 'Project plan' })).toBeVisible();
    await expect(editor.locator('strong')).toHaveText(['bold']);
    await expect(editor.getByRole('link')).toHaveText(['link']);
    await expect(editor.locator('li').filter({ hasText: 'First point' })).toBeVisible();
    await expect(editor.locator('li').filter({ hasText: 'Second point' })).toBeVisible();
    await expect(editor.locator('[style], [class*="Mso"], script, img[src="x"]')).toHaveCount(0);
    expect(await page.evaluate(() => 'hacked' in window)).toBe(false);
    await reload(page);
    await expect(editor.locator('strong')).toHaveText(['bold']);
    await expect(editor).not.toContainText('·');
  });
}

test('rebuilds the lists of Word with their levels', async ({ page }) => {
  await open(page, paragraph());
  await editorOf(page).locator('p').click();
  await paste(page, example('word'));
  await expect(editorOf(page).locator('ul ul > li')).toHaveText('Inner point');
  await expect(editorOf(page).locator('ol > li')).toHaveText('Step one');
  await page.keyboard.press('ControlOrMeta+z');
  await expect(editorOf(page)).toHaveText('');
});

test('makes one line from several lines in an item title', async ({ page }) => {
  await open(page, scope(item()));
  await titlesOf(page).click();
  await paste(page, '<p>Shop</p><p>pages</p>');
  await expect(titlesOf(page)).toHaveText('Shop pages');
  await expect(itemsOf(page)).toHaveCount(1);
  await titlesOf(page).click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await isSaved(page);
});

test('takes plain text in an item title', async ({ page }) => {
  await open(page, scope(item()));
  await titlesOf(page).click();
  await paste(page, '', 'Shop\npages');
  await expect(titlesOf(page)).toHaveText('Shop pages');
});

test('makes paragraphs from headings and lists in item details', async ({ page }) => {
  await open(page, scope(item({ title: 'Shop', details: 'Start: ' })));
  await itemsOf(page).getByText('Start:').click();
  await page.keyboard.press('End');
  await paste(page, example('web-page'));
  await expect(itemsOf(page)).toHaveCount(1);
  await expect(itemsOf(page).locator('[data-item-details] > p')).toHaveText([
    'Start: Project plan',
    'A bold word and a link.',
    'Bad link',
    'First point',
    'Second point',
    'Cell',
  ]);
  await isSaved(page);
});

test('copies an item with its price, and gives the copy an id of its own', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  const copied = await itemsOf(page)
    .first()
    .evaluate((element) => element.getAttribute('data-line'));
  await titlesOf(page).nth(1).click();
  await paste(
    page,
    `<div data-scope><section data-item data-line="${copied}" data-price="120000"><h3 data-item-title>Shop pages</h3><div data-item-details><p>Ten</p></div></section></div>`,
  );
  await expect(titlesOf(page)).toHaveText(['Shop pages', 'Photos', 'Shop pages']);
  await expect(priceOf(page, 2)).toHaveValue('€1,200');
  await expect(itemsOf(page).nth(2)).not.toHaveAttribute('data-line', copied ?? '');
  await isSaved(page);
});

test('pastes items beside the scope as text', async ({ page }) => {
  await open(page, paragraph('Intro '), scope(item(SHOP)));
  await editorOf(page).getByText('Intro').click();
  await page.keyboard.press('End');
  await paste(
    page,
    '<div data-scope><section data-item><h3 data-item-title>Photos</h3><div data-item-details><p>Ten</p></div></section></div>',
  );
  await expect(itemsOf(page)).toHaveCount(1);
  await expect(editorOf(page)).toContainText('Intro Photos');
  await isSaved(page);
});

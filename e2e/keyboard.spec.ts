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

const options = (page: Page) => page.getByRole('option');

test('opens a list with "/", which gets shorter while typing', async ({ page }) => {
  await open(page, paragraph());
  await editorOf(page).locator('p').click();
  await page.keyboard.type('/');
  await expect(options(page)).toHaveText([
    'Heading',
    'List',
    'Scope and estimation',
    'Questions',
    'Options to choose from',
    'Checklist',
    'Video link',
    'Picture',
  ]);
  await expect(editorOf(page)).toHaveAttribute('aria-activedescendant', 'insert-heading');
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('option', { selected: true })).toHaveText('List');
  await page.keyboard.type('head');
  await expect(options(page)).toHaveText(['Heading']);
  await page.keyboard.press('Enter');
  await page.keyboard.type('Plan');
  await expect(editorOf(page).getByRole('heading', { name: 'Plan' })).toBeVisible();
  await expect(editorOf(page)).not.toContainText('/');
});

test('closes the list with Escape and keeps the "/"', async ({ page }) => {
  await open(page, paragraph());
  await editorOf(page).locator('p').click();
  await page.keyboard.type('/');
  await expect(options(page)).toHaveCount(8);
  await page.keyboard.press('Escape');
  await expect(options(page)).toHaveCount(0);
  await expect(editorOf(page)).toContainText('/');
});

test('offers only an item inside the scope', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  await titlesOf(page).first().click();
  await page.keyboard.press('End');
  await page.keyboard.type(' /');
  await expect(options(page)).toHaveText(['Item']);
  await page.keyboard.press('Enter');
  await page.keyboard.type('New');
  await expect(titlesOf(page)).toHaveText(['Shop pages ', 'New', 'Photos']);
});

test('brings the items of the project back with the scope', async ({ page }) => {
  await open(page, paragraph('Intro'), scope(item(SHOP)));
  await editorOf(page).getByText('Intro').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await reload(page);
  await expect(itemsOf(page)).toHaveCount(0);
  await editorOf(page).locator('p').first().click();
  await page.keyboard.type('/scope');
  await page.keyboard.press('Enter');
  await expect(priceOf(page)).toHaveValue('€1,200');
  await reload(page);
  await expect(titlesOf(page)).toHaveText(['Shop pages']);
});

test('moves an item with the keyboard, and it keeps its id', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS), item({ title: 'Launch' })));
  const id = await itemsOf(page).first().getAttribute('data-line');
  await titlesOf(page).first().click();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(titlesOf(page)).toHaveText(['Photos', 'Shop pages', 'Launch']);
  await expect(page.locator('#announce')).toHaveText('Moved to position 2 of 3');
  await page.keyboard.press('Alt+ArrowDown');
  await page.keyboard.press('Alt+ArrowDown');
  await expect(titlesOf(page)).toHaveText(['Photos', 'Launch', 'Shop pages']);
  await expect(itemsOf(page).nth(2)).toHaveAttribute('data-line', id ?? '');
  await page.keyboard.type('X');
  await expect(titlesOf(page).nth(2)).toContainText('X');
  await page.keyboard.press('Alt+ArrowUp');
  await reload(page);
  await expect(itemsOf(page).nth(1)).toHaveAttribute('data-line', id ?? '');
});

test('moves a paragraph over the scope', async ({ page }) => {
  await open(page, paragraph('Intro'), scope(item(SHOP)));
  await editorOf(page).getByText('Intro').click();
  await page.keyboard.press('Alt+ArrowDown');
  await expect(editorOf(page)).toHaveText(/Shop pages.*Intro/s);
  await isSaved(page);
});

test('moves an item by dragging its handle', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  const id = await itemsOf(page).first().getAttribute('data-line');
  await itemsOf(page).first().hover();
  await itemsOf(page)
    .first()
    .locator('.item-handle')
    .dragTo(itemsOf(page).nth(1), { targetPosition: { x: 100, y: 85 } });
  await expect(titlesOf(page)).toHaveText(['Photos', 'Shop pages']);
  await expect(itemsOf(page).nth(1)).toHaveAttribute('data-line', id ?? '');
  await expect(priceOf(page, 1)).toHaveValue('€1,200');
});

test('formats selected text', async ({ page }) => {
  await open(page, paragraph('Handsel'));
  await editorOf(page).getByText('Handsel').dblclick();
  const bar = page.getByRole('toolbar', { name: 'Format' });
  await bar.getByRole('button', { name: 'Bold' }).click();
  await expect(editorOf(page).locator('strong')).toHaveText('Handsel');
  await expect(bar.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(bar).toBeHidden();
});

test('refuses a dangerous link and accepts a web address', async ({ page }) => {
  await open(page, paragraph('Handsel'));
  await editorOf(page).getByText('Handsel').dblclick();
  await page.keyboard.press('ControlOrMeta+k');
  const dialog = page.getByRole('dialog', { name: 'Link' });
  await dialog.getByLabel('Address').fill('javascript:alert(1)');
  await page.keyboard.press('Enter');
  await expect(dialog.getByText('Write a web address, an email address')).toBeVisible();
  await dialog.getByLabel('Address').fill('fern.example/shop');
  await page.keyboard.press('Enter');
  await expect(dialog).toBeHidden();
  await expect(editorOf(page).getByRole('link')).toHaveAttribute(
    'href',
    'https://fern.example/shop',
  );
  await isSaved(page);
});

test('adds a video by its address', async ({ page }) => {
  await open(page, paragraph());
  await editorOf(page).locator('p').click();
  await page.keyboard.type('/video');
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Video link' });
  await dialog.getByRole('textbox').fill('https://example.com/film');
  await page.keyboard.press('Enter');
  await expect(dialog.getByRole('alert')).toContainText('YouTube or Loom');
  await dialog.getByRole('textbox').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await page.keyboard.press('Enter');
  await expect(editorOf(page).locator('[data-video]')).toContainText('youtube');
  await reload(page);
  await expect(editorOf(page).locator('[data-video]')).toContainText('youtube');
});

test('writes a complete proposal with the keyboard only', async ({ page }) => {
  await open(page);
  await page.getByLabel('Title of the document').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('They sell plants.');
  await page.keyboard.press('F8');
  await expect(page.getByRole('button', { name: 'Add an item' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.type('Shop pages');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Ten pages');
  await page.keyboard.press('F8');
  await expect(itemsOf(page).getByLabel('Date')).toBeFocused();
  await page.keyboard.type('02012027');
  await page.keyboard.press('F8');
  await expect(priceOf(page)).toBeFocused();
  await page.keyboard.type('1200');
  await expect(page.getByRole('button', { name: 'Send version 1' })).toBeVisible();
  await reload(page);
  await expect(itemsOf(page).getByLabel('Date')).toHaveValue('2027-02-01');
  await expect(priceOf(page)).toHaveValue('€1,200');
});

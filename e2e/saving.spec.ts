import { expect, test } from '@playwright/test';
import {
  editorOf,
  isReady,
  isSaved,
  item,
  open,
  paragraph,
  reload,
  SHOP,
  scope,
  stateOf,
} from './helpers';

test('saves the text and the title without a button', async ({ page }) => {
  await open(page);
  await page.getByLabel('Title of the document').fill('New shop');
  await editorOf(page).locator('p').first().click();
  await page.keyboard.type('They sell plants.');
  await reload(page);
  await expect(editorOf(page)).toContainText('They sell plants.');
  await expect(page.getByLabel('Title of the document')).toHaveValue('New shop');
});

test('keeps text from a page that closes without a connection', async ({ page, context }) => {
  const path = await open(page, paragraph('First'), scope(item(SHOP)));
  await context.route('**/save', (route) => route.abort());
  await editorOf(page).getByText('First').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' and second');
  await expect(stateOf(page)).toContainText('No connection');
  await page.close();
  await context.unroute('**/save');

  const later = await context.newPage();
  await later.goto(path);
  await isReady(later);
  await expect(editorOf(later)).toContainText('First and second');
  await reload(later);
  await expect(editorOf(later)).toContainText('First and second');
});

test('continues when only the answer to a save was lost', async ({ page }) => {
  await open(page, paragraph('First'));
  let isLost = false;
  await page.route('**/save', async (route) => {
    if (isLost) return route.continue();
    isLost = true;
    await route.fetch();
    await route.abort();
  });
  await editorOf(page).getByText('First').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' text');
  await expect(stateOf(page)).toContainText('No connection');
  await reload(page);
  await expect(editorOf(page)).toContainText('First text');
});

test('never overwrites the newer text of another tab', async ({ page, context }) => {
  const path = await open(page, paragraph('Start'), scope(item(SHOP)));
  const other = await context.newPage();
  await other.goto(path);
  await isReady(other);

  await editorOf(other).getByText('Start').click();
  await other.keyboard.press('End');
  await other.keyboard.type(' newer');
  await isSaved(other);

  await editorOf(page).getByText('Start').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' mine');
  const choice = page.getByRole('alert').filter({ hasText: 'changed in another tab' });
  await expect(choice).toBeVisible();
  const copy = choice.getByRole('textbox', { name: 'Copy my text' });
  await expect(copy).toHaveValue(/Start mine\nShop pages · 2027-02-01 · €1,200\nTen pages/);

  await choice.getByRole('button', { name: 'Show the newer text' }).click();
  await expect(editorOf(page)).toContainText('Start newer');
  await expect(page.getByRole('alert').filter({ hasText: 'changed in another tab' })).toBeHidden();
  await isReady(page);
  await expect(editorOf(page)).not.toContainText('mine');
});

test('offers unsaved text when the document is newer', async ({ page, context }) => {
  const path = await open(page, paragraph('Start'));
  await context.route('**/save', (route) => route.abort());
  await editorOf(page).getByText('Start').click();
  await page.keyboard.press('End');
  await page.keyboard.type(' offline');
  await expect(stateOf(page)).toContainText('No connection');
  await page.close();
  await context.unroute('**/save');

  // Another computer has no copy of the text.
  const elsewhere = await context.browser()?.newContext({ storageState: await cookies(context) });
  const second = await elsewhere?.newPage();
  if (!second) throw new Error('no page');
  await second.goto(path);
  await isReady(second);
  await editorOf(second).getByText('Start').click();
  await second.keyboard.type('X');
  await isSaved(second);
  await elsewhere?.close();

  const later = await context.newPage();
  await later.goto(path);
  await isReady(later);
  const choice = later.getByRole('alert').filter({ hasText: 'was not saved' });
  await expect(choice.getByRole('textbox')).toHaveValue(/Start offline/);
  await choice.getByRole('button', { name: 'Use the saved text' }).click();
  await expect(choice).toBeHidden();
});

const cookies = async (context: import('@playwright/test').BrowserContext) => ({
  cookies: (await context.storageState()).cookies,
  origins: [],
});

test('keeps the text when the freelancer is signed out', async ({ page }) => {
  await open(page, paragraph('Start'));
  await page.route('**/save', (route) =>
    route.fulfill({ status: 401, json: { error: 'session' } }),
  );
  await editorOf(page).getByText('Start').click();
  await page.keyboard.type('X');
  await expect(stateOf(page)).toContainText('You are signed out. Your text is safe');
  await expect(stateOf(page).getByRole('link', { name: 'Sign in again' })).toBeVisible();
  await page.unroute('**/save');
  await isSaved(page);
});

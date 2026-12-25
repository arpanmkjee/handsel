import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { editorOf, isReady, isSaved, item, itemsOf, open, paragraph, SHOP, scope } from './helpers';

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`)).toEqual([]);
}

test('writes a template, tries it, and uses it in a project', async ({ page }) => {
  await page.goto('/settings');
  await check(page);
  await page.getByRole('button', { name: 'Make a template' }).click();
  await isReady(page);
  await check(page);
  const name = `Audit ${Date.now()}`;
  await page.getByRole('textbox', { name: 'Name of the template' }).fill(name);
  await page.getByLabel('What your customer does with it').selectOption('Send answers');
  await editorOf(page).getByRole('heading', { level: 2 }).click({ clickCount: 3 });
  await page.keyboard.type('What you told us');
  await page.getByLabel('Instruction for the AI').fill('Say what the problem is.');
  await isSaved(page);

  await page.getByRole('button', { name: 'Try it' }).first().click();
  await page.getByRole('button', { name: 'Use a made-up call' }).click();
  await page.getByRole('button', { name: 'Try it' }).last().click();
  await expect(page.locator('.tried')).toHaveText(['Nobody can buy your plants on a phone.']);
  await expect(editorOf(page)).not.toContainText('Nobody can buy');
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();

  await open(page);
  await page.getByRole('link', { name: 'Fern & Fold' }).click();
  await page.getByText('Add a document').first().click();
  await check(page);
  await page.getByLabel('Template').selectOption(name);
  await page.getByRole('button', { name: 'Add a document' }).click();
  await isReady(page);
  await expect(page.getByRole('textbox', { name: 'Title of the document' })).toHaveValue(name);
  await expect(editorOf(page)).toContainText('What you told us');
});

test('keeps an item and a section, and uses them in another project', async ({ page }) => {
  const mark = `Shop ${Date.now()}`;
  await open(page, paragraph('Start'), scope(item({ ...SHOP, title: mark })));
  await itemsOf(page).getByText(mark).click();
  await page.getByRole('button', { name: 'Keep for later' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Keep it' }).click();
  await expect(page.getByText('Kept. Type / in any document')).toBeVisible();

  await open(page);
  await page.getByRole('button', { name: 'Add to the page' }).click();
  await page.keyboard.type(mark.split(' ')[1] ?? '');
  await page.keyboard.press('Enter');
  // The item joins the scope that is on the page, with its price and without its date.
  await expect(itemsOf(page)).toHaveCount(1);
  await expect(itemsOf(page).getByLabel('Price (EUR)')).toHaveValue('€1,200');
  await expect(itemsOf(page).getByLabel('Date')).toHaveValue('');
  await isSaved(page);
});

test('shows a sample to a visitor, from the call to the page of the customer', async ({
  browser,
}) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Try a sample project' }).click();
  await isReady(page);
  await check(page);
  await page.getByRole('button', { name: 'Write the draft' }).click();
  await expect(itemsOf(page)).toHaveCount(4);
  await expect(page.getByText('5 lines are new')).toBeVisible();
  await expect(page.locator('[data-mark="Check this"]')).toHaveCount(1);
  await editorOf(page).getByText('Shop for phones').click();
  await expect(page.locator('#side blockquote')).toHaveText(
    'a shop where people can pay with a card on a phone',
  );
  await expect(page.locator('#state')).toHaveText('Saved');
  const opened = context.waitForEvent('page');
  await page.getByRole('link', { name: 'View as customer' }).click();
  const customer = await opened;
  await expect(customer.getByText('Shop for phones')).toBeVisible();
  await expect(customer.getByText('nothing is saved')).toBeVisible();
  await check(customer);
  // Nothing stays in this browser either.
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
  await context.close();
});

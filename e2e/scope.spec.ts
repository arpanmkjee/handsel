import { expect, test } from '@playwright/test';
import {
  editorOf,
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

test('writes a price on the page and shows the new total', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  await priceOf(page, 1).click();
  await page.keyboard.type('300.50');
  await expect(page.locator('.scope-total')).toContainText('€1,500.50');
  await page.keyboard.press('Tab');
  await expect(priceOf(page, 1)).toHaveValue('€300.50');
  await reload(page);
  await expect(priceOf(page, 1)).toHaveValue('€300.50');
});

test('keeps an unclear price in the field and does not save it', async ({ page }) => {
  await open(page, scope(item(SHOP)));
  await priceOf(page).click();
  await page.keyboard.type('1,500');
  await page.keyboard.press('Tab');
  await expect(page.getByText('Write the price like 1200 or 1200.50.')).toBeVisible();
  await expect(priceOf(page)).toHaveValue('1,500');
  await expect(page.locator('.scope-total')).toContainText('€1,200');
  await reload(page);
  await expect(priceOf(page)).toHaveValue('€1,200');
});

test('shows the effort to the customer only after the switch', async ({ page }) => {
  await open(page, scope(item({ ...SHOP, effort: '8 days' })));
  await titlesOf(page).first().click();
  await expect(page.getByText('Only you see this.')).toBeVisible();
  await page.getByLabel('Show effort and assumptions to the customer').check();
  await expect(page.getByText('Your customer sees this too.')).toBeVisible();
  await reload(page);
  await expect(page.getByLabel('Show effort and assumptions to the customer')).toBeChecked();
  await page.getByRole('link', { name: 'View as customer' }).click();
  await expect(page.getByText('Effort: 8 days')).toBeVisible();
});

test('changes a price as one step that undo brings back', async ({ page }) => {
  await open(page, scope(item(SHOP)));
  await priceOf(page).click();
  await page.keyboard.type('950');
  await page.keyboard.press('Tab');
  await expect(priceOf(page)).toHaveValue('€950');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(priceOf(page)).toHaveValue('€1,200');
  await expect(page.getByRole('button', { name: 'Undo' })).toBeDisabled();
});

test('writes a date, and saves it', async ({ page }) => {
  await open(page, scope(item(PHOTOS)));
  await itemsOf(page).getByLabel('Date').fill('2027-03-05');
  await reload(page);
  await expect(itemsOf(page).getByLabel('Date')).toHaveValue('2027-03-05');
});

test('marks an item as included and without a date', async ({ page }) => {
  await open(page, scope(item(SHOP)));
  await titlesOf(page).click();
  await page.getByLabel('Included, no extra price').check();
  await page.getByLabel('No date').check();
  await expect(priceOf(page)).toBeHidden();
  await expect(itemsOf(page)).toContainText('Included');
  await expect(itemsOf(page)).toContainText('No date');
  await expect(page.locator('.scope-total')).toContainText('€0');
  await page.getByLabel('Included, no extra price').uncheck();
  await expect(priceOf(page)).toHaveValue('');
  await reload(page);
  await expect(itemsOf(page)).toContainText('No date');
});

test('keeps effort and assumptions beside the page', async ({ page }) => {
  await open(page, scope(item(SHOP)));
  await titlesOf(page).click();
  const side = page.getByRole('complementary', { name: 'Beside the page' });
  await expect(side).toContainText('Only you see this.');
  await side.getByLabel('Effort', { exact: true }).fill('5 days');
  await side.getByLabel('Assumptions').fill('Texts are ready.');
  await reload(page);
  await expect(editorOf(page)).not.toContainText('5 days');
  await titlesOf(page).click();
  await expect(side.getByLabel('Effort', { exact: true })).toHaveValue('5 days');
  await expect(side.getByLabel('Assumptions')).toHaveValue('Texts are ready.');
});

test('goes from item to item with Enter', async ({ page }) => {
  await open(page, scope(item({ title: 'First' }), item({ title: 'Last' })), paragraph());
  await titlesOf(page).first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Details');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second');
  await expect(titlesOf(page)).toHaveText(['First', 'Second', 'Last']);
  await expect(itemsOf(page).first()).toContainText('Details');
  // The title of an item with details goes directly to a new item.
  await titlesOf(page).first().click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Between');
  await expect(titlesOf(page)).toHaveText(['First', 'Between', 'Second', 'Last']);
});

test('leaves the scope with Enter in an empty last item', async ({ page }) => {
  await open(page, scope(item(SHOP), item()), paragraph('After'));
  await titlesOf(page).nth(1).click();
  await page.keyboard.press('Enter');
  await page.keyboard.type('X');
  await expect(itemsOf(page)).toHaveCount(1);
  await expect(editorOf(page).locator(':scope > p')).toHaveText('XAfter');
});

test('removes an empty item with Backspace', async ({ page }) => {
  await open(page, scope(item(SHOP), item()));
  await titlesOf(page).nth(1).click();
  await page.keyboard.press('Backspace');
  await expect(itemsOf(page)).toHaveCount(1);
  await page.keyboard.type('!');
  await expect(itemsOf(page)).toContainText('Ten pages for products!');
});

test('brings everything back after "select all" and delete', async ({ page }) => {
  await open(page, paragraph('Intro'), scope(item(SHOP), item(PHOTOS)), paragraph('Terms'));
  await editorOf(page).getByText('Intro').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.press('Backspace');
  await expect(editorOf(page)).not.toContainText('Intro');
  await expect(itemsOf(page)).toHaveCount(0);
  await page.keyboard.press('ControlOrMeta+z');
  await expect(titlesOf(page)).toHaveText(['Shop pages', 'Photos']);
  await expect(priceOf(page)).toHaveValue('€1,200');
});

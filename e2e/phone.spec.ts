import { expect, test } from '@playwright/test';
import { item, itemsOf, open, PHOTOS, priceOf, reload, SHOP, scope, titlesOf } from './helpers';

test('corrects a proposal on a phone', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  await titlesOf(page).nth(1).tap();
  await page.keyboard.press('End');
  await page.keyboard.type(' of plants');
  await priceOf(page, 1).tap();
  await page.keyboard.type('300');
  await itemsOf(page).nth(1).getByLabel('Date').fill('2027-03-01');
  await page.getByRole('button', { name: 'Move up' }).tap();
  await expect(titlesOf(page)).toHaveText(['Photos of plants', 'Shop pages']);
  await reload(page);
  await expect(titlesOf(page)).toHaveText(['Photos of plants', 'Shop pages']);
  await expect(priceOf(page)).toHaveValue('€300');
});

test('has controls that are large enough for a finger', async ({ page }) => {
  await open(page, scope(item(SHOP), item(PHOTOS)));
  await titlesOf(page).first().tap();
  const small = await page
    .locator('button, input:not([type="checkbox"]), textarea, label.check')
    .evaluateAll((controls) =>
      controls
        .filter((control) => control.checkVisibility() && control.clientHeight < 42)
        .map((control) => control.outerHTML),
    );
  expect(small).toEqual([]);
});

test('does not cover the selected item with the side area', async ({ page }) => {
  await open(page, scope(...Array.from({ length: 8 }, () => item(SHOP))));
  await page.getByRole('button', { name: 'Add an item' }).scrollIntoViewIfNeeded();
  const last = itemsOf(page).nth(7);
  await titlesOf(page).nth(7).tap();
  const side = page.getByRole('complementary', { name: 'Beside the page' });
  await expect(async () => {
    const lineBox = await last.boundingBox();
    const sideBox = await side.boundingBox();
    if (!lineBox || !sideBox) throw new Error('not shown');
    expect(lineBox.y + lineBox.height).toBeLessThanOrEqual(sideBox.y);
  }).toPass({ timeout: 5000 });
});

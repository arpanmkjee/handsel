import { expect, test } from '@playwright/test';
import { item, itemsOf, open, PHOTOS, priceOf, SHOP, scope } from './helpers';

test('counts what is missing and goes to each one', async ({ page }) => {
  await open(page, scope(item({ ...SHOP, price: null }), item(PHOTOS)));
  const button = page.getByRole('button', { name: /before you can send|Ready to send/ });
  await expect(button).toHaveText('3 things before you can send');
  await button.click();
  await expect(priceOf(page)).toBeFocused();
  await page.keyboard.press('F8');
  await expect(itemsOf(page).nth(1).getByLabel('Date')).toBeFocused();
  await page.keyboard.press('F8');
  await expect(priceOf(page, 1)).toBeFocused();
  await page.keyboard.press('F8');
  await expect(priceOf(page)).toBeFocused();
  await page.keyboard.press('Shift+F8');
  await expect(priceOf(page, 1)).toBeFocused();

  await page.keyboard.type('300');
  await expect(button).toHaveText('2 things before you can send');
  await itemsOf(page).nth(1).getByLabel('Date').fill('2027-03-01');
  await expect(button).toHaveText('1 thing before you can send');
  await priceOf(page).fill('100');
  await expect(button).toHaveText('Ready to send');
  await expect(button).toBeDisabled();
});

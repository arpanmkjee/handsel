import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { isReady, isSaved, open, reload } from './helpers';

/** Adds a part with the keyboard. The cursor is then in the title of its first line. */
async function add(page: Page, part: string) {
  await page.getByRole('button', { name: 'Add to the page' }).click();
  await page.keyboard.type(part);
  await page.keyboard.press('Enter');
}

async function shareWith(browser: Browser, page: Page, hasScripts: boolean) {
  await page.getByRole('button', { name: 'Send version 1' }).click();
  await page.getByRole('button', { name: 'Send it now' }).click();
  const letter = await page.getByRole('textbox', { name: 'Lina' }).inputValue();
  const context = await browser.newContext({
    javaScriptEnabled: hasScripts,
    storageState: { cookies: [], origins: [] },
    viewport: { width: 390, height: 844 },
  });
  const customer = await context.newPage();
  await customer.goto(letter.match(/http\S+/)?.[0] ?? '');
  return customer;
}

test('writes questions with choices, and stops an incomplete one', async ({ page }) => {
  await open(page);
  await add(page, 'quest');
  await page.keyboard.type('Which languages?');
  const missing = () => page.locator('#missing').textContent();
  const before = await missing();
  await page.getByLabel('Kind of answer').selectOption('many');
  expect(await missing()).not.toBe(before);
  await page.getByLabel('One choice on each line').fill('German\nArabic');
  await expect(page.locator('#missing')).toHaveText(before ?? '');
  await reload(page);
  await expect(page.getByLabel('One choice on each line')).toHaveValue('German\nArabic');
});

for (const hasScripts of [true, false]) {
  test(`takes a choice and an agreement, ${hasScripts ? 'with' : 'without'} scripts`, async ({
    page,
    browser,
  }) => {
    await open(page);
    await page.getByRole('button', { name: 'Add an item' }).click();
    await page.keyboard.type('Shop');
    await page.getByLabel('Price (EUR)').fill('900');
    await page.locator('.scope .item input[type="date"]').first().fill('2027-02-01');
    await add(page, 'quest');
    await page.keyboard.type('What do you sell?');
    await add(page, 'options');
    await page.keyboard.type('Small server');
    await page.getByLabel('Price for each month (EUR)').fill('5');
    await page.getByRole('button', { name: 'Add an option' }).click();
    await page.keyboard.type('Large server');
    await page.getByLabel('Price for each month (EUR)').last().fill('50');
    await isSaved(page);

    const customer = await shareWith(browser, page, hasScripts);
    const { violations } = hasScripts
      ? await new AxeBuilder({ page: customer }).analyze()
      : { violations: [] };
    expect(violations).toEqual([]);
    await customer.getByRole('textbox', { name: 'What do you sell?' }).fill('Plants');
    if (hasScripts) {
      await expect(customer.getByText('Your answers are saved.')).toBeVisible();
      await customer.reload();
      await expect(customer.getByRole('textbox', { name: 'What do you sell?' })).toHaveValue(
        'Plants',
      );
    }
    await customer.getByLabel('Your full name').fill('Lina Berg');
    await customer.getByRole('button', { name: 'Agree and sign' }).click();
    await expect(customer.getByText('Choose one of the options first.')).toBeVisible();
    await customer.getByLabel('I choose this one').last().check();
    await customer.getByRole('button', { name: 'Agree and sign' }).click();
    await expect(customer.getByText('Lina Berg agreed to version 1')).toBeVisible();
    await expect(customer.locator('.option.is-chosen')).toContainText('Large server');
    await expect(customer.locator('.given')).toHaveText('Plants');
    await customer.context().close();
  });
}

test('goes on in the editor with Enter from question to question', async ({ page }) => {
  await open(page);
  await add(page, 'quest');
  await page.keyboard.type('First?');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Second?');
  await expect(page.locator('.part-questions h3')).toHaveText(['First?', 'Second?']);
  await page.keyboard.press('Alt+ArrowUp');
  await expect(page.locator('.part-questions h3')).toHaveText(['Second?', 'First?']);
  await reload(page);
  await isReady(page);
  await expect(page.locator('.part-questions h3')).toHaveText(['Second?', 'First?']);
});

import AxeBuilder from '@axe-core/playwright';
import { type Browser, expect, type Page, test } from '@playwright/test';
import {
  heading,
  isReady,
  isSaved,
  item,
  open,
  PHOTOS,
  paragraph,
  priceOf,
  SHOP,
  scope,
} from './helpers';

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`)).toEqual([]);
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra, 'the page scrolls sideways').toBe(0);
}

async function send(page: Page, number: number) {
  await page.getByRole('button', { name: `Send version ${number}` }).click();
  await expect(page.getByRole('heading', { name: `Send version ${number}` })).toBeVisible();
  await page.getByRole('button', { name: 'Send it now' }).click();
  const letter = page.getByRole('textbox', { name: 'Lina' });
  return (await letter.inputValue()).match(/http\S+/)?.[0] ?? '';
}

/** The customer has another browser, without scripts and without a sign-in. */
async function customerPage(browser: Browser, link: string, isPhone: boolean) {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: isPhone ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    storageState: { cookies: [], origins: [] },
  });
  const page = await context.newPage();
  await page.goto(link);
  return page;
}

const photos = { ...PHOTOS, price: 30_000, dueOn: '2027-03-01' };

for (const isPhone of [false, true]) {
  test(`goes from a proposal to an agreement, ${isPhone ? 'phone' : 'desktop'}`, async ({
    page,
    browser,
  }) => {
    const path = await open(
      page,
      paragraph('Plants online'),
      heading('What you get'),
      scope(item(SHOP), item(photos)),
    );
    const link = await send(page, 1);
    await check(page);

    const customer = await customerPage(browser, link, isPhone);
    await expect(customer.getByRole('status')).toContainText('agree and sign by');
    await expect(customer.getByText('€1,500')).toBeVisible();
    await customer.getByLabel('Comment on “Photos').click();
    await customer.getByLabel('Your comment').last().fill('Can we have more photos?');
    await customer.getByLabel('I want this changed').last().check();
    await customer.getByRole('button', { name: 'Send the comment' }).last().click();
    await expect(customer.getByRole('status')).toContainText('Northlight Studio answers next');
    await expect(customer.getByRole('button', { name: 'Agree and sign' })).toBeHidden();

    await page.goto(path);
    await isReady(page);
    await page.getByRole('button', { name: '1 thing before you can send' }).click();
    const side = page.getByRole('complementary', { name: 'Beside the page' });
    await expect(side).toContainText('Can we have more photos?');
    await side.getByLabel('Your reply').fill('Yes, twenty more.');
    await side.getByRole('button', { name: 'Yes, I will change the line' }).click();
    await expect(side).toContainText('You will change this line');
    await expect(page.getByRole('button', { name: '1 thing before you can send' })).toBeVisible();
    await priceOf(page, 1).fill('450');
    await isSaved(page);
    expect(await send(page, 2)).toBe(link);

    await customer.goto(link);
    await expect(customer.getByRole('status')).toContainText(
      'Version 2 is ready. One line changed.',
    );
    await customer.getByRole('link', { name: 'Show what changed' }).click();
    await expect(customer.locator('del')).toContainText('€300');
    await expect(customer.getByText('Northlight Studio changed this')).toBeVisible();
    await customer.getByLabel('Your full name').fill('Lina Berg');
    await customer.getByRole('button', { name: 'Agree and sign' }).click();
    await expect(customer.getByText('Lina Berg agreed to version 2')).toBeVisible();
    await expect(customer.getByText('Comment', { exact: true })).toHaveCount(0);

    await page.goto(path);
    await expect(page.getByText('This text is agreed and can no longer change.')).toBeVisible();
    const file = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download for Word' }).click();
    expect((await file).suggestedFilename()).toBe('Online shop.docx');
    await customer.context().close();
  });
}

test('the pages around sending are usable for everyone', async ({ page, browser }) => {
  const path = await open(
    page,
    paragraph('Plants online'),
    heading('What you get'),
    scope(item(SHOP)),
  );
  await page.getByRole('link', { name: 'View as customer' }).click();
  await expect(page.getByText('This is what your customer sees.')).toBeVisible();
  await check(page);
  await page.getByRole('link', { name: 'Back to the editor' }).click();
  await isReady(page);
  await page.getByRole('button', { name: 'Send version 1' }).click();
  await check(page);
  await page.goBack();
  const link = await send(page, 1);
  await page.goto(path);
  await page.getByRole('link', { name: 'Fern & Fold' }).click();
  await check(page);
  for (const isPhone of [false, true]) {
    const context = await browser.newContext({
      viewport: { width: isPhone ? 390 : 1280, height: 844 },
      storageState: { cookies: [], origins: [] },
    });
    const customer = await context.newPage();
    await customer.goto(link);
    await customer.getByLabel('Comment on “Shop pages').click();
    await customer.getByText('No, thank you').click();
    await check(customer);
    await context.close();
  }
});

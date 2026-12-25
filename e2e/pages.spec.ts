import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { editorOf, item, open, PHOTOS, paragraph, SHOP, scope, titlesOf } from './helpers';

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`)).toEqual([]);
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra, 'the page scrolls sideways').toBe(0);
}

test('sign-in is usable for everyone', async ({ page }) => {
  await page.context().clearCookies();
  await page.goto('/sign-in');
  await check(page);
});

for (const path of ['/projects', '/projects/new']) {
  test(`${path} is usable for everyone`, async ({ page }) => {
    await page.goto(path);
    await check(page);
  });
}

test('the editor is usable for everyone', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(error.message));
  const long = 'Donaudampfschifffahrtsgesellschaft'.repeat(4);
  await open(
    page,
    paragraph(long),
    { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'What you get' }] },
    scope(item(SHOP), item({ ...PHOTOS, title: long })),
    paragraph(),
  );
  await check(page);
  await titlesOf(page).first().click();
  await check(page);
  await editorOf(page).locator(':scope > p').last().click();
  await page.keyboard.type('/');
  await expect(page.getByRole('option', { name: 'Video link' })).toBeVisible();
  await check(page);
  await page.keyboard.press('Escape');
  await titlesOf(page).first().click();
  await expect(page.locator('.item.is-selected')).toBeInViewport({ ratio: 0.95 });
  await editorOf(page).getByText('Ten pages for products').dblclick();
  await expect(page.getByRole('toolbar')).toBeVisible();
  await check(page);
  expect(errors).toEqual([]);
});

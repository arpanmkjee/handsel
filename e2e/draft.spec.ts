import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { editorOf, isSaved, itemsOf, open, reload, titlesOf } from './helpers';

const CALL = `Lina: People find us on Instagram, but nobody can buy anything on the phone.
Arno: So the first thing is a shop where people can pay with a card.`;

test('a call becomes a draft with its proof beside each line', async ({ page }) => {
  await open(page);
  await expect(page.getByText('this text goes to localhost')).toBeVisible();
  await page.getByLabel('Transcript or notes').fill(CALL);
  await page.getByRole('button', { name: 'Write the draft' }).click();
  await expect(titlesOf(page)).toHaveText(['Shop for phones', 'Newsletter']);
  await expect(page.getByText('3 lines are new. Check 1 of them.')).toBeVisible();
  await expect(editorOf(page)).toContainText('Nobody can buy your plants on a phone.');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  const side = page.getByRole('complementary', { name: 'Beside the page' });
  await titlesOf(page).first().click();
  await expect(side).toContainText('a shop where people can pay with a card');
  await titlesOf(page).last().click();
  await expect(side).toContainText('No words from a call');
  await expect(itemsOf(page).last()).toHaveAttribute('data-mark', 'Check this');

  // Two prices, two dates and the line that the AI is not sure about.
  await expect(page.getByRole('button', { name: '5 things before you can send' })).toBeVisible();
  await side.getByRole('button', { name: 'It is right' }).click();
  await expect(page.getByRole('button', { name: '4 things before you can send' })).toBeVisible();
  await expect(itemsOf(page).last()).toHaveAttribute('data-mark', 'No source');

  await reload(page);
  await titlesOf(page).first().click();
  await expect(side).toContainText('a shop where people can pay with a card');
  await page.getByRole('link', { name: 'View as customer' }).click();
  await expect(page.getByText('Shop for phones')).toBeVisible();
  expect(await page.content()).not.toContain('a shop where people can pay with a card');
});

test('the freelancer writes while the draft arrives, and undo takes it back', async ({ page }) => {
  await open(page);
  await page.getByLabel('Transcript or notes').fill(CALL);
  await page.getByRole('button', { name: 'Write the draft' }).click();
  await editorOf(page).locator('p').last().click();
  await page.keyboard.type('Half at the start, and half after the launch.', { delay: 15 });
  await expect(titlesOf(page)).toHaveCount(2);
  await expect(editorOf(page)).toContainText('Half at the start, and half after the launch.');
  for (let step = 0; step < 12 && (await titlesOf(page).count()) > 0; step++) {
    await page.getByRole('button', { name: 'Undo' }).click();
  }
  await expect(titlesOf(page)).toHaveCount(0);
});

test('keeps the text when the AI fails, and never fills a section twice', async ({ page }) => {
  await open(page);
  await page.getByLabel('Transcript or notes').fill('AI IS BROKEN');
  await page.getByRole('button', { name: 'Write the draft' }).click();
  await expect(page.getByText('The AI did not finish.')).toBeVisible();
  await expect(page.getByText('3 words')).toBeVisible();
  await page.getByRole('button', { name: 'Delete: Call or notes' }).click();
  await expect(page.getByText('3 words')).toBeHidden();

  await page.getByLabel('Transcript or notes').fill(CALL);
  await page.getByRole('button', { name: 'Write the draft' }).click();
  await expect(page.getByText('3 lines are new.')).toBeVisible();
  await isSaved(page);
  await page.getByRole('button', { name: 'Fill the empty sections' }).click();
  await expect(page.getByText('No section is empty.')).toBeVisible();
  await expect(titlesOf(page)).toHaveCount(2);
});

test('offers other words and changes nothing without a yes', async ({ page }) => {
  await open(page);
  await editorOf(page).locator('p').first().click();
  await page.keyboard.type('Your customers can buy each plant on their own phone.');
  await page.keyboard.press('Shift+Home');
  const dialog = page.getByRole('dialog');
  await page.getByRole('button', { name: 'Shorter' }).click();
  await expect(dialog).toContainText('Buy on a phone.');
  await dialog.getByRole('button', { name: 'Keep mine' }).click();
  await expect(editorOf(page)).toContainText('on their own phone.');
  await page.getByRole('button', { name: 'Shorter' }).click();
  await dialog.getByRole('button', { name: 'Use the new words' }).click();
  await expect(editorOf(page)).toContainText('Buy on a phone.');
  await expect(editorOf(page)).not.toContainText('on their own phone.');
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(editorOf(page)).toContainText('on their own phone.');
});

test('makes two items from one', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Add an item' }).click();
  await page.keyboard.type('Shop');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Your customers choose a plant and pay with a card.');
  await page.keyboard.press('Shift+Home');
  await page.getByRole('button', { name: 'Make two items' }).click();
  await page.getByRole('button', { name: 'Use the new words' }).click();
  await expect(titlesOf(page)).toHaveText(['Plant pages', 'Payment']);
});

test('keeps an instruction for the AI beside its section', async ({ page }) => {
  await open(page);
  const side = page.getByRole('complementary', { name: 'Beside the page' });
  await page.getByRole('heading', { name: 'Terms' }).click();
  await side.getByLabel('Instruction for the AI').fill('Name what was agreed.');
  await reload(page);
  await page.getByRole('heading', { name: 'Terms' }).click();
  await expect(side.getByLabel('Instruction for the AI')).toHaveValue('Name what was agreed.');
  await page.getByRole('link', { name: 'View as customer' }).click();
  expect(await page.content()).not.toContain('Name what was agreed.');
});

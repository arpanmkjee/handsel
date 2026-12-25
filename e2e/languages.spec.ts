import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  editorOf,
  heading,
  isSaved,
  item,
  open,
  PHOTOS,
  paragraph,
  reload,
  scope,
} from './helpers';

const PHOTO = { ...PHOTOS, price: 30_000, dueOn: '2027-03-01' };

async function check(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes.map((node) => node.html)}`)).toEqual([]);
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(extra, 'the page scrolls sideways').toBe(0);
}

/** A picture with this size, as a file that somebody chooses. */
async function drawn(page: Page, width: number, height: number, type = 'image/png') {
  const bytes = await page.evaluate(
    async ([w, h, kind]) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const context = canvas.getContext('2d') as CanvasRenderingContext2D;
      context.fillStyle = '#e3b855';
      context.fillRect(0, 0, w, h);
      context.fillStyle = '#12382f';
      context.fillRect(w / 4, h / 4, w / 2, h / 2);
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, kind));
      return [...new Uint8Array((await blob?.arrayBuffer()) ?? new ArrayBuffer(0))];
    },
    [width, height, type] as const,
  );
  return { name: 'plan.png', mimeType: type, buffer: Buffer.from(bytes) };
}

async function add(page: Page, word: string) {
  await editorOf(page).getByText('Plants online').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type(`/${word}`);
}

/** Adds a picture with "/". */
async function choose(page: Page, file: Awaited<ReturnType<typeof drawn>>) {
  const chosen = new Promise<void>((done) => {
    // Before the typing starts, because the browser needs a moment to listen.
    page.on('filechooser', async (chooser) => {
      await chooser.setFiles(file);
      done();
    });
  });
  await add(page, 'picture');
  await page.keyboard.press('Enter');
  await chosen;
}

for (const [language, name, direction, words] of [
  ['de', 'Deutsch', 'ltr', { sign: 'Zustimmen und unterschreiben', total: 'Gesamt' }],
  ['ar', 'العربية', 'rtl', { sign: 'أوافق وأوقّع', total: 'المجموع' }],
] as const) {
  test(`shows the customer a page in ${language}`, async ({ page }) => {
    const path = await open(
      page,
      paragraph('Plants online'),
      heading('What you get'),
      scope(item(PHOTO)),
    );
    await page.locator('.top-state a').click();
    await page.getByLabel('Language of the customer’s page').selectOption({ label: name });
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByLabel('Language of the customer’s page')).toHaveValue(language);
    await check(page);

    await page.goto(path);
    await expect(page.locator('#text')).toHaveAttribute('dir', direction);
    await page.getByRole('button', { name: 'Send version 1' }).click();
    await page.getByRole('button', { name: 'Send it now' }).click();
    const letter = await page.getByRole('textbox', { name: 'Lina' }).inputValue();
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(letter.match(/http\S+/)?.[0] ?? '');
      await expect(page.locator('html')).toHaveAttribute('dir', direction);
      await expect(page.getByRole('button', { name: words.sign })).toBeVisible();
      await expect(page.locator('.offers-total')).toContainText(words.total);
      await check(page);
    }
  });
}

test('adds a picture, makes it smaller, and shows it to the customer', async ({ page }) => {
  await open(page, paragraph('Plants online'), heading('What you get'), scope(item(PHOTO)));
  await choose(page, await drawn(page, 3200, 1600));
  const picture = editorOf(page).locator('img[data-image]');
  await expect(picture).toHaveAttribute('width', '1600');
  await expect(picture).toHaveJSProperty('naturalWidth', 1600);
  await expect(picture).toHaveJSProperty('naturalHeight', 800);

  await picture.click();
  await page.getByLabel('What the picture shows').fill('The plan of the shop');
  await reload(page);
  await expect(picture).toHaveAttribute('alt', 'The plan of the shop');
  await check(page);
  await page.getByRole('button', { name: 'Send version 1' }).click();
  await page.getByRole('button', { name: 'Send it now' }).click();
  const letter = await page.getByRole('textbox', { name: 'Lina' }).inputValue();
  await page.goto(letter.match(/http\S+/)?.[0] ?? '');
  const shown = page.getByRole('img', { name: 'The plan of the shop' });
  await expect(shown).toHaveJSProperty('naturalWidth', 1600);
  await check(page);
});

test('takes a picture from the clipboard, and keeps it when it moves or is copied', async ({
  page,
}) => {
  await open(page, paragraph('Plants online'), paragraph('Last line'));
  await add(page, '');
  await page.keyboard.press('Backspace');
  const { buffer } = await drawn(page, 300, 200);
  await page.evaluate(
    (bytes) => {
      const data = new DataTransfer();
      data.items.add(new File([new Uint8Array(bytes)], 'x.png', { type: 'image/png' }));
      document
        .querySelector('.ProseMirror')
        ?.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }),
        );
    },
    [...buffer],
  );
  const pictures = editorOf(page).locator('img[data-image]');
  await expect(pictures).toHaveCount(1);
  await pictures.click();
  await page.getByRole('button', { name: 'Move down' }).click();
  await expect(editorOf(page).locator('> :last-child')).toHaveAttribute('data-image', /./);
  await pictures.click();
  await page.keyboard.press('Control+c');
  await editorOf(page).getByText('Plants online').click();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Control+v');
  await expect(pictures).toHaveCount(2);
  await pictures.first().click();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(pictures).toHaveCount(1);
  await isSaved(page);
  await reload(page);
  await expect(pictures).toHaveCount(1);
});

test('says so when a file is not a picture', async ({ page }) => {
  await open(page, paragraph('Plants online'));
  await choose(page, {
    name: 'x.png',
    mimeType: 'image/png',
    buffer: Buffer.from('no picture'),
  });
  await expect(page.getByRole('alert').filter({ hasText: 'was not added' })).toBeVisible();
});

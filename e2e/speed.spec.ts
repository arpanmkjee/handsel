import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { item, open, paragraph, scope, titlesOf } from './helpers';

const LETTERS = 150;

for (const slowdown of [1, 4]) {
  test(`shows letters at once in a long document, processor ÷ ${slowdown}`, async ({ page }) => {
    const items = Array.from({ length: 100 }, (_, index) =>
      item({
        title: `Item ${index}`,
        details: 'What the customer gets. '.repeat(8),
        price: 10_000 + index,
        dueOn: '2027-02-01',
      }),
    );
    await open(page, paragraph('Intro'), scope(...items), paragraph('Terms'));
    await titlesOf(page).nth(50).click();
    await page.keyboard.press('End');
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setCPUThrottlingRate', { rate: slowdown });
    await page.evaluate(() => {
      const times: number[] = [];
      Object.assign(window, { times });
      document.addEventListener(
        'keydown',
        () => {
          const start = performance.now();
          requestAnimationFrame(() => setTimeout(() => times.push(performance.now() - start)));
        },
        true,
      );
    });
    await page.keyboard.type('abcdefghi '.repeat(LETTERS / 10), { delay: 40 });
    await page.waitForFunction(
      (count) => (window as unknown as { times: number[] }).times.length === count,
      LETTERS,
    );
    const times = await page.evaluate(() => (window as unknown as { times: number[] }).times);
    const slowest = times.sort((a, b) => a - b)[Math.floor(LETTERS * 0.95) - 1] ?? 0;
    test.info().annotations.push({ type: '95% of letters', description: `${slowest} ms` });
    console.log(`Processor ÷ ${slowdown}: 95% of letters within ${slowest.toFixed(1)} ms`);
    expect(slowest).toBeLessThanOrEqual(50);
  });
}

test('keeps the editor script small', () => {
  expect(gzipSync(readFileSync('public/editor.js')).length).toBeLessThanOrEqual(200 * 1024);
});

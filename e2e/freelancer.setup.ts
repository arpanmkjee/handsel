import { expect, test } from '@playwright/test';
import { FREELANCER_STATE } from './settings';

// The freelancer signs in once for all tests, because attempts have a limit.
test('the freelancer signs in', async ({ page }) => {
  await page.goto('/sign-in');
  await page.getByLabel('Access key').fill('local-development-only-replace-me-key0');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
  await page.context().storageState({ path: FREELANCER_STATE });
});

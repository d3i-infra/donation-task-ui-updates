import { Page } from '@playwright/test';
import * as path from 'path';
import { test, expect, type App } from './support/app';
import { expectA11yBaseline } from './support/axe';

/**
 * Accessibility checks for the example donation flow (VITE_PLATFORM=example).
 * Covers axe scans of each step against tests/a11y-baseline/ and a
 * keyboard-only donation.
 */

const BOOT_TIMEOUT = 90000;
const EXTRACTION_TIMEOUT = 60000;

async function uploadTestZip(page: Page, app: App): Promise<void> {
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await app.ui.getByText('Continue').click();
}

test('axe: each step stays within its baseline', async ({ page, app, embedded }, testInfo) => {
  test.skip(!embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)');

  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: BOOT_TIMEOUT });
  await expectA11yBaseline(page, 'file-select', testInfo);

  await uploadTestZip(page, app);
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: EXTRACTION_TIMEOUT });
  await expectA11yBaseline(page, 'consent', testInfo);
});

/**
 * Press Tab until the control named `name` has focus. Fails fast instead of
 * waiting for a timeout when the control is not in the tab order at all.
 */
async function tabTo(page: Page, app: App, name: string, maxTabs = 30): Promise<void> {
  const target = app.ui.getByRole('button', { name, exact: true });
  for (let i = 0; i < maxTabs; i++) {
    await page.keyboard.press('Tab');
    const focused = await target.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))
      .catch(() => false);
    if (focused) return;
  }
  throw new Error(`"${name}" is not reachable with Tab (${maxTabs} presses)`);
}

test('keyboard only: a donation can be completed with Tab and Enter', async ({ page, app }) => {
  // Expected to fail until the task is keyboard-operable: buttons are
  // <div role="button"> without tabindex, so nothing is in the tab order.
  // Playwright reports this test as failing once it starts passing — then
  // drop this line.
  test.fail(true, 'known gap: buttons and file picker are not keyboard-operable yet');

  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: BOOT_TIMEOUT });

  await tabTo(page, app, 'Choose file');
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));

  await tabTo(page, app, 'Continue');
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: EXTRACTION_TIMEOUT });

  const submission = new Promise<string | null>((resolve) => {
    page.route('/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } });
      resolve(route.request().postData());
    });
  });
  await tabTo(page, app, 'Yes, share for research');
  await page.keyboard.press('Enter');
  expect(await submission).toEqual(expect.stringContaining('hello_world.txt'));
});

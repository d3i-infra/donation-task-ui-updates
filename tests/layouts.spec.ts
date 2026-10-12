import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

/**
 * Consent-page layouts (ADR-0047), on VITE_PLATFORM=e2etest_multifile, the
 * one test platform with more than one table. The dev-only ?consent_layout=
 * parameter picks the layout, so the platform config itself stays on the
 * default (multifile.spec.ts relies on that).
 */

async function openConsentPage(page: Page, layout: string): Promise<void> {
  await page.goto(`http://localhost:3000/?consent_layout=${layout}`);
  await expect(page.getByRole('heading', { name: 'Select your e2etest_multifile file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByText('Choose file(s)').click();
  await (await fileChooserPromise).setFiles([
    path.join(__dirname, 'test-split-1.zip'),
    path.join(__dirname, 'test-split-2.zip'),
  ]);
  await page.getByText('Continue').click();
  await expect(page.getByRole('heading', { name: 'Your e2etest_multifile data' })).toBeVisible({ timeout: 90000 });
}

const FILES = 'Files across uploaded parts';
const CONTENT = 'Content read from each part';

test('compact shows one table at a time, sorted alphabetically, and still donates every table', async ({ page }) => {
  await openConsentPage(page, 'compact');
  const select = page.getByRole('combobox', { name: 'Select a table' });

  // Alphabetical, not config order: "Content…" comes before "Files…".
  const options = await select.locator('option').allTextContents();
  expect(options).toHaveLength(2);
  expect(options[0]).toMatch(new RegExp(`^${CONTENT} \\(\\d+ rows?\\)$`));
  expect(options[1]).toMatch(new RegExp(`^${FILES} \\(\\d+ rows?\\)$`));

  await expect(page.getByText(CONTENT, { exact: true })).toBeVisible();
  await expect(page.getByText(FILES, { exact: true })).toHaveCount(0);
  await expect(page.getByText('1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Previous table' })).toBeDisabled();

  await page.getByRole('button', { name: 'Next table' }).click();
  await expect(page.getByText(FILES, { exact: true })).toBeVisible();
  await expect(page.getByText(CONTENT, { exact: true })).toHaveCount(0);
  await expect(page.getByText('2 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next table' })).toBeDisabled();

  await select.selectOption({ index: 0 });
  await expect(page.getByText(CONTENT, { exact: true })).toBeVisible();

  await expect(page.getByText('Sharing covers all 2 tables, also the ones you have not opened.')).toBeVisible();

  const submission = new Promise<string | null>((resolve) => {
    page.route('**/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } });
      resolve(route.request().postData());
    });
  });
  await page.getByText('Yes, share for research', { exact: true }).click();
  const donated = await submission;
  expect(donated).toEqual(expect.stringContaining('e2etest_multifile_membership'));
  expect(donated).toEqual(expect.stringContaining('e2etest_multifile_content_preview'));
});

test('single_page shows every table without a selector', async ({ page }) => {
  await openConsentPage(page, 'single_page');
  await expect(page.getByText(FILES, { exact: true })).toBeVisible();
  await expect(page.getByText(CONTENT, { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: 'Select a table' })).toHaveCount(0);
});

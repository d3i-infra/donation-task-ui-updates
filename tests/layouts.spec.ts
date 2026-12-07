import type { Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import * as path from 'path';

/**
 * Consent-page layouts (ADR-0047), on VITE_PLATFORM=e2etest_multifile, the
 * one test platform with more than one table. The dev-only ?consent_layout=
 * parameter picks the layout, so the platform config itself stays on the
 * default (multifile.spec.ts relies on that).
 */

async function openConsentPage(page: Page, app: App, layout: string): Promise<void> {
  await app.goto(`/?consent_layout=${layout}`);
  await expect(app.ui.getByRole('heading', { name: 'Select your e2etest_multifile file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file(s)').click();
  await (await fileChooserPromise).setFiles([
    path.join(__dirname, 'test-split-1.zip'),
    path.join(__dirname, 'test-split-2.zip'),
  ]);
  await app.ui.getByText('Continue').click();
  await expect(app.ui.getByRole('heading', { name: 'Your e2etest_multifile data' })).toBeVisible({ timeout: 90000 });
}

const FILES = 'Files across uploaded parts';
const CONTENT = 'Content read from each part';

/** The paged layout's step heading; the browser may put a space before the colon. */
function stepHeading(page: Page, app: App, position: string, title: string) {
  return app.ui.getByRole('heading', { name: new RegExp(`^${position}\\s*:\\s*${title}$`) });
}

test('compact shows one table at a time, sorted alphabetically, and still donates every table', async ({ page, app }) => {
  await openConsentPage(page, app, 'compact');
  const select = app.ui.getByRole('combobox', { name: 'Select a table' });

  // Alphabetical, not config order: "Content…" comes before "Files…".
  const options = await select.locator('option').allTextContents();
  expect(options).toHaveLength(2);
  expect(options[0]).toMatch(new RegExp(`^${CONTENT} \\(\\d+ rows?\\)$`));
  expect(options[1]).toMatch(new RegExp(`^${FILES} \\(\\d+ rows?\\)$`));

  await expect(app.ui.getByText(CONTENT, { exact: true })).toBeVisible();
  await expect(app.ui.getByText(FILES, { exact: true })).toHaveCount(0);
  await expect(app.ui.getByText('1 of 2')).toBeVisible();
  await expect(app.ui.getByRole('button', { name: 'Previous table' })).toBeDisabled();

  await app.ui.getByRole('button', { name: 'Next table' }).click();
  await expect(app.ui.getByText(FILES, { exact: true })).toBeVisible();
  await expect(app.ui.getByText(CONTENT, { exact: true })).toHaveCount(0);
  await expect(app.ui.getByText('2 of 2')).toBeVisible();
  await expect(app.ui.getByRole('button', { name: 'Next table' })).toBeDisabled();

  await select.selectOption({ index: 0 });
  await expect(app.ui.getByText(CONTENT, { exact: true })).toBeVisible();

  await expect(app.ui.getByText('Sharing covers all 2 tables, also the ones you have not opened.')).toBeVisible();

  const submission = new Promise<string | null>((resolve) => {
    page.route('**/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } });
      resolve(route.request().postData());
    });
  });
  await app.ui.getByText('Yes, share for research', { exact: true }).click();
  const donated = await submission;
  expect(donated).toEqual(expect.stringContaining('e2etest_multifile_membership'));
  expect(donated).toEqual(expect.stringContaining('e2etest_multifile_content_preview'));
});

test('single_page shows every table without a selector', async ({ page, app }) => {
  await openConsentPage(page, app, 'single_page');
  await expect(app.ui.getByText(FILES, { exact: true })).toBeVisible();
  await expect(app.ui.getByText(CONTENT, { exact: true })).toBeVisible();
  await expect(app.ui.getByRole('combobox', { name: 'Select a table' })).toHaveCount(0);
});

test('paged goes through every table in order before the review, and donates every table', async ({ page, app }) => {
  await openConsentPage(page, app, 'paged');
  const share = app.ui.getByText('Yes, share for research', { exact: true });
  const next = app.ui.getByRole('button', { name: 'Next table' });

  // Step 1 is the first table in config order; two tables plus the review make three steps.
  await expect(stepHeading(page, app, 'Step 1 of 3', FILES)).toBeVisible();
  await expect(app.ui.getByText(CONTENT, { exact: true })).toHaveCount(0);
  await expect(share).toHaveCount(0);
  // Previous and next are shown above and below the table.
  await expect(next).toHaveCount(2);

  // Delete every row of the first table on its own page, one by one.
  for (let left = 4; left > 0; left--) {
    await expect(app.ui.getByRole('button', { name: /^Delete row/ })).toHaveCount(left);
    await app.ui.getByRole('button', { name: /^Delete row/ }).first().click();
  }

  // The top Next button moves on without scrolling down.
  await next.first().click();
  await expect(stepHeading(page, app, 'Step 2 of 3', CONTENT)).toBeFocused();
  await expect(share).toHaveCount(0);

  // From the last table, next leads to the review.
  await app.ui.getByRole('button', { name: 'Review and share' }).first().click();
  await expect(stepHeading(page, app, 'Step 3 of 3', 'Review and share')).toBeFocused();
  await expect(app.ui.getByText('Rows shared: 0 · Rows deleted: 4')).toBeVisible();
  await expect(app.ui.getByText('If you choose to share, all 2 tables above are shared, without the rows you deleted.')).toBeVisible();

  // Changes happen on the table's own page: the review links back to it.
  await app.ui.getByRole('button', { name: `Go to table: ${FILES}` }).click();
  await expect(stepHeading(page, app, 'Step 1 of 3', FILES)).toBeFocused();
  await expect(share).toHaveCount(0);
  await next.first().click();
  await app.ui.getByRole('button', { name: 'Review and share' }).first().click();

  const submission = new Promise<string | null>((resolve) => {
    page.route('**/data-submission', async (route) => {
      await route.fulfill({ json: { ok: true } });
      resolve(route.request().postData());
    });
  });
  await share.click();
  const donated = JSON.parse(JSON.parse((await submission)!).data);
  const membership = donated.find((t: any) => 'e2etest_multifile_membership' in t);
  const preview = donated.find((t: any) => 'e2etest_multifile_content_preview' in t);
  expect(membership['deleted row count']).toEqual('4');
  expect(preview['e2etest_multifile_content_preview'].length).toBeGreaterThan(0);
});

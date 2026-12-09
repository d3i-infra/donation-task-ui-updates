import type { Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import * as path from 'path';

/**
 * Consent-table cells (VITE_PLATFORM=example): columns sized to their content,
 * cut-off rows that expand on click or from their expand button, and a
 * tooltip saying what a click does. Below 640 px the rows are cards instead,
 * as the example table asks with `phone_view: "cards"` (table_cards.tsx).
 */

async function openConsentPage(page: Page, app: App, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await app.ui.getByText('Continue').click();
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

function isCutOff(page: Page, app: App, text: string): Promise<boolean> {
  return app.ui.locator('[data-cell-text]', { hasText: text }).first()
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
}

test('on a wide screen the columns fit their values and rows need no expanding', async ({ page, app }) => {
  await openConsentPage(page, app, 1280);
  expect(await isCutOff(page, app, 'hello_world.txt')).toBe(false);
  await expect(app.ui.getByRole('button', { name: 'Show full row' })).toHaveCount(0);
});

test('on a narrow screen a cut-off row expands from a click, and from its button with the keyboard', async ({ page, app }) => {
  await openConsentPage(page, app, 640);
  expect(await isCutOff(page, app, 'hello_world.txt')).toBe(true);
  const toggle = app.ui.getByRole('button', { name: 'Show full row' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // The table scrolls sideways inside its box, which keyboard users can reach.
  await expect(app.ui.getByRole('region', { name: 'Files in the zip, scrolls sideways' })).toHaveAttribute('tabindex', '0');

  // The row's tooltip says what a click does.
  const cell = app.ui.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first();
  await expect(cell.locator('xpath=ancestor::td[1]')).toHaveAttribute('title', 'Click to show the full row');

  await cell.click();
  const collapse = app.ui.getByRole('button', { name: 'Show less' });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  expect(await isCutOff(page, app, 'hello_world.txt')).toBe(false);
  await expect(cell.locator('xpath=ancestor::td[1]')).toHaveAttribute('title', 'Click to show less');

  await collapse.focus();
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
  expect(await isCutOff(page, app, 'hello_world.txt')).toBe(true);
});

test("a row's delete button removes it without expanding it, and Undo brings it back", async ({ page, app }) => {
  await openConsentPage(page, app, 640);
  await app.ui.getByRole('button', { name: /^Delete row/ }).first().click();
  await expect(app.ui.locator('[data-cell-text]', { hasText: 'hello_world.txt' })).toHaveCount(0);
  await expect(app.ui.getByText('1 deleted')).toBeVisible();
  await app.ui.getByRole('button', { name: 'Undo' }).click();
  await expect(app.ui.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
});

test('on a phone the rows are an accordion of cards: folded to a summary, unfolded to every field', async ({ page, app }) => {
  await openConsentPage(page, app, 320);
  await expect(app.ui.locator('table')).toHaveCount(0);
  const card = app.ui.getByRole('listitem').filter({ hasText: 'hello_world.txt' });
  // Folded: the title and a second line (no declared date here, so the next column).
  const toggle = card.getByRole('button', { name: /hello_world\.txt/ }).first();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(card.getByRole('term')).toHaveCount(0);

  // Unfolded: the other fields as label and value.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  for (const label of ['Size (bytes)', 'Compressed size (bytes)', 'Date modified']) {
    await expect(card.getByRole('term').getByText(label, { exact: true })).toBeVisible();
  }
  expect(await app.ui.locator('html').evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // The bin in the card's corner removes the row, folded or not; Undo brings it back.
  await card.getByRole('button', { name: /^Delete row/ }).click();
  await expect(app.ui.locator('[data-cell-text]', { hasText: 'hello_world.txt' })).toHaveCount(0);
  await app.ui.getByRole('button', { name: 'Undo' }).click();
  await expect(app.ui.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first()).toBeVisible();
});

test('after a search, every row shown can be deleted at once', async ({ page, app }) => {
  await openConsentPage(page, app, 1280);
  await expect(app.ui.getByRole('button', { name: /^Delete all/ })).toHaveCount(0);
  await app.ui.getByRole('searchbox', { name: 'Search' }).fill('hello');
  await app.ui.getByRole('button', { name: 'Delete all 1 shown' }).click();
  await expect(app.ui.getByText('1 deleted')).toBeVisible();
});

test('pages show their total, e.g. "1 / 1"', async ({ page, app }) => {
  await openConsentPage(page, app, 1280);
  await expect(app.ui.getByText('1 / 1')).toBeAttached();
});

test('a row can be opened and closed again and again', async ({ page, app }) => {
  await openConsentPage(page, app, 640);
  const cell = app.ui.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first();
  for (let round = 0; round < 3; round++) {
    await cell.click();
    await expect(app.ui.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
    await cell.click();
    await expect(app.ui.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
  }
});

test('a header cut off by its column shows its full text as a tooltip', async ({ page, app }) => {
  await openConsentPage(page, app, 640);
  await expect(app.ui.locator('thead th[title="Compressed size (bytes)"]')).toBeAttached();
  // A header that fits gets no tooltip.
  await openConsentPage(page, app, 1280);
  await expect(app.ui.locator('thead th[title]')).toHaveCount(0);
});

test('deleting by keyboard says so and keeps focus: on Undo when no row is left, then on the row again', async ({ page, app }) => {
  await openConsentPage(page, app, 1280);
  // The table is named after its title, for screen readers (aria-label).
  await expect(app.ui.getByRole('table', { name: 'Files in the zip' })).toBeVisible();
  const bin = app.ui.getByRole('button', { name: /^Delete row/ }).first();
  await bin.focus();
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('status').filter({ hasText: 'Row deleted.' })).toHaveCount(1);
  // The only row is gone, so focus goes to Undo rather than to the start of the page.
  await expect(app.ui.getByRole('button', { name: 'Undo' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('status').filter({ hasText: 'Restored.' })).toHaveCount(1);
  // Undo is gone with nothing left to undo; focus is back on the row's delete button.
  await expect(app.ui.getByRole('button', { name: /^Delete row/ }).first()).toBeFocused();
});

import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

/**
 * Consent-table cells (VITE_PLATFORM=example): columns sized to their content,
 * cut-off rows that expand on click or from their expand button, and a
 * tooltip saying what a click does. Below 640 px the rows are cards instead,
 * as the example table asks with `phone_view: "cards"` (table_cards.tsx).
 */

async function openConsentPage(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('http://localhost:3000/');
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await page.getByText('Continue').click();
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

function isCutOff(page: Page, text: string): Promise<boolean> {
  return page.locator('[data-cell-text]', { hasText: text }).first()
    .evaluate((el) => el.scrollWidth > el.clientWidth + 1);
}

test('on a wide screen the columns fit their values and rows need no expanding', async ({ page }) => {
  await openConsentPage(page, 1280);
  expect(await isCutOff(page, 'hello_world.txt')).toBe(false);
  await expect(page.getByRole('button', { name: 'Show full row' })).toHaveCount(0);
});

test('on a narrow screen a cut-off row expands from a click, and from its button with the keyboard', async ({ page }) => {
  await openConsentPage(page, 640);
  expect(await isCutOff(page, 'hello_world.txt')).toBe(true);
  const toggle = page.getByRole('button', { name: 'Show full row' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // The table scrolls sideways inside its box, which keyboard users can reach.
  await expect(page.getByRole('region', { name: 'Files in the zip' })).toHaveAttribute('tabindex', '0');

  // The row's tooltip says what a click does.
  const cell = page.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first();
  await expect(cell.locator('xpath=ancestor::td[1]')).toHaveAttribute('title', 'Click to show the full row');

  await cell.click();
  const collapse = page.getByRole('button', { name: 'Show less' });
  await expect(collapse).toHaveAttribute('aria-expanded', 'true');
  expect(await isCutOff(page, 'hello_world.txt')).toBe(false);
  await expect(cell.locator('xpath=ancestor::td[1]')).toHaveAttribute('title', 'Click to show less');

  await collapse.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
  expect(await isCutOff(page, 'hello_world.txt')).toBe(true);
});

test("a row's delete button removes it without expanding it, and Undo brings it back", async ({ page }) => {
  await openConsentPage(page, 640);
  await page.getByRole('button', { name: /^Delete row/ }).first().click();
  await expect(page.locator('[data-cell-text]', { hasText: 'hello_world.txt' })).toHaveCount(0);
  await expect(page.getByText('1 deleted')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
});

test('on a phone the rows are an accordion of cards: folded to a summary, unfolded to every field', async ({ page }) => {
  await openConsentPage(page, 320);
  await expect(page.locator('table')).toHaveCount(0);
  const card = page.getByRole('listitem').filter({ hasText: 'hello_world.txt' });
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  // The bin in the card's corner removes the row, folded or not; Undo brings it back.
  await card.getByRole('button', { name: /^Delete row/ }).click();
  await expect(page.locator('[data-cell-text]', { hasText: 'hello_world.txt' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first()).toBeVisible();
});

test('after a search, every row shown can be deleted at once', async ({ page }) => {
  await openConsentPage(page, 1280);
  await expect(page.getByRole('button', { name: /^Delete all/ })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search' }).fill('hello');
  await page.getByRole('button', { name: 'Delete all 1 shown' }).click();
  await expect(page.getByText('1 deleted')).toBeVisible();
});

test('pages show their total, e.g. "1 / 1"', async ({ page }) => {
  await openConsentPage(page, 1280);
  await expect(page.getByText('1 / 1')).toBeAttached();
});

test('a row can be opened and closed again and again', async ({ page }) => {
  await openConsentPage(page, 640);
  const cell = page.locator('[data-cell-text]', { hasText: 'hello_world.txt' }).first();
  for (let round = 0; round < 3; round++) {
    await cell.click();
    await expect(page.getByRole('button', { name: 'Show less' })).toHaveAttribute('aria-expanded', 'true');
    await cell.click();
    await expect(page.getByRole('button', { name: 'Show full row' })).toHaveAttribute('aria-expanded', 'false');
  }
});

test('a header cut off by its column shows its full text as a tooltip', async ({ page }) => {
  await openConsentPage(page, 640);
  await expect(page.locator('thead th[title="Compressed size (bytes)"]')).toBeAttached();
  // A header that fits gets no tooltip.
  await openConsentPage(page, 1280);
  await expect(page.locator('thead th[title]')).toHaveCount(0);
});

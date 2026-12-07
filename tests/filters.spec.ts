import type { Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import * as path from 'path';

/**
 * Filtering the table through its figures (VITE_PLATFORM=example, ADR-0048): a click on a word
 * of the "File names" cloud adds a removable chip, chips from one figure widen the selection,
 * the typed search narrows it, and the table always shows only what passes.
 */

async function openConsentPage(page: Page, app: App): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'filters.zip'));
  await app.ui.getByText('Continue').click();
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

const files = ['alpha.txt', 'beta.txt', 'gamma.json', 'delta.json'];

/** The file names the table shows on its current page. */
async function shownFiles(page: Page, app: App): Promise<string[]> {
  const shown: string[] = [];
  for (const name of files) {
    if (await app.ui.locator('[data-cell-text]', { hasText: name }).count() > 0) shown.push(name);
  }
  return shown;
}

function word(page: Page, app: App, text: string) {
  return app.ui.locator('svg text[data-word]', { hasText: text });
}

function chip(page: Page, app: App, label: string) {
  return app.ui.getByRole('button', { name: `Remove filter File names: ${label}` });
}

test('a click on a word filters the table to its rows and adds a chip that removes it', async ({ page, app }) => {
  await openConsentPage(page, app);
  await word(page, app, 'alpha.txt').click();

  await expect(chip(page, app, 'alpha.txt')).toBeVisible();
  await expect.poll(() => shownFiles(page, app)).toEqual(['alpha.txt']);
  // display "highlight": the cloud keeps every word; the pick is yellow and underlined, a
  // word no shown row contains is grey.
  await expect(word(page, app, 'alpha.txt')).toHaveCSS('fill', 'rgb(255, 207, 96)');
  await expect(word(page, app, 'alpha.txt')).toHaveCSS('text-decoration-line', 'underline');
  await expect(word(page, app, 'beta.txt')).toHaveCSS('fill', 'rgb(204, 204, 204)');

  await chip(page, app, 'alpha.txt').click();
  await expect(chip(page, app, 'alpha.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page, app)).toEqual(files);
  // Focus returns to the search field once the last chip is gone.
  await expect(app.ui.getByRole('searchbox', { name: 'Search' })).toBeFocused();
});

test('picks in one figure widen the selection, the typed search narrows it', async ({ page, app }) => {
  await openConsentPage(page, app);
  const search = app.ui.getByRole('searchbox', { name: 'Search' });

  // A search alone colours the cloud too: words in the shown rows blue, the rest grey.
  await search.fill('json');
  await expect.poll(() => shownFiles(page, app)).toEqual(['gamma.json', 'delta.json']);
  await expect(word(page, app, 'gamma.json')).toHaveCSS('fill', 'rgb(66, 114, 239)');
  await expect(word(page, app, 'alpha.txt')).toHaveCSS('fill', 'rgb(204, 204, 204)');
  await search.fill('');

  await word(page, app, 'alpha.txt').click();
  await expect(chip(page, app, 'alpha.txt')).toBeVisible();
  await word(page, app, 'gamma.json').click();
  await expect(chip(page, app, 'gamma.json')).toBeVisible();
  await expect.poll(() => shownFiles(page, app)).toEqual(['alpha.txt', 'gamma.json']);
  // Both picks sit in the one pill of their figure.
  await expect(app.ui.getByRole('list', { name: 'Filters from the figures' }).getByRole('listitem')).toHaveCount(1);

  await search.fill('json');
  await expect.poll(() => shownFiles(page, app)).toEqual(['gamma.json']);

  // Clicking a picked word again removes its chip.
  await word(page, app, 'gamma.json').click();
  await expect(chip(page, app, 'gamma.json')).toHaveCount(0);
  await expect.poll(() => shownFiles(page, app)).toEqual([]);
});

test('the value list picks with the keyboard what a click picks', async ({ page, app }) => {
  await openConsentPage(page, app);
  const open = app.ui.getByRole('button', { name: 'Choose from a list' });
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  // Visually hidden (sr-only) for mouse and touch users; it shows once it has keyboard focus.
  await expect(open).toHaveCSS('position', 'absolute');
  await open.focus();
  await expect(open).toHaveCSS('position', 'static');
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('button', { name: 'Hide the list' })).toHaveAttribute('aria-expanded', 'true');

  const beta = app.ui.getByRole('button', { name: /^beta\.txt/ });
  await expect(beta).toHaveAttribute('aria-pressed', 'false');
  await beta.focus();
  await page.keyboard.press('Enter');
  await expect(chip(page, app, 'beta.txt')).toBeVisible();
  await expect(beta).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => shownFiles(page, app)).toEqual(['beta.txt']);
  await expect(app.ui.getByRole('status').filter({ hasText: '1 of 4 rows shown' })).toHaveCount(1);
});

test('"Delete all shown" deletes the filtered rows and clears the filters', async ({ page, app }) => {
  await openConsentPage(page, app);
  await word(page, app, 'alpha.txt').click();
  await word(page, app, 'beta.txt').click();
  await expect(chip(page, app, 'beta.txt')).toBeVisible();

  await app.ui.getByRole('button', { name: 'Delete all 2 shown' }).click();
  await expect(chip(page, app, 'alpha.txt')).toHaveCount(0);
  await expect(chip(page, app, 'beta.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page, app)).toEqual(['gamma.json', 'delta.json']);
});

test("a figure's pill closes with all its picks at once, and focus returns to the search", async ({ page, app }) => {
  await openConsentPage(page, app);
  await word(page, app, 'alpha.txt').click();
  await expect(chip(page, app, 'alpha.txt')).toBeVisible();
  // The pill's own close button is there with a single pick too, and closes it.
  await app.ui.getByRole('button', { name: 'Remove all filters from File names' }).click();
  await expect(chip(page, app, 'alpha.txt')).toHaveCount(0);
  await expect(app.ui.getByRole('searchbox', { name: 'Search' })).toBeFocused();

  await word(page, app, 'alpha.txt').click();
  await expect(chip(page, app, 'alpha.txt')).toBeVisible();
  await word(page, app, 'beta.txt').click();
  await expect(chip(page, app, 'beta.txt')).toBeVisible();

  await app.ui.getByRole('button', { name: 'Remove all filters from File names' }).click();
  await expect(chip(page, app, 'alpha.txt')).toHaveCount(0);
  await expect(chip(page, app, 'beta.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page, app)).toEqual(files);
  await expect(app.ui.getByRole('searchbox', { name: 'Search' })).toBeFocused();
});

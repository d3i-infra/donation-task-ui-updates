import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

/**
 * Filtering the table through its figures (VITE_PLATFORM=example, ADR-0048): a click on a word
 * of the "File names" cloud adds a removable chip, chips from one figure widen the selection,
 * the typed search narrows it, and the table always shows only what passes.
 */

async function openConsentPage(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('http://localhost:3000/');
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'filters.zip'));
  await page.getByText('Continue').click();
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

const files = ['alpha.txt', 'beta.txt', 'gamma.json', 'delta.json'];

/** The file names the table shows on its current page. */
async function shownFiles(page: Page): Promise<string[]> {
  const shown: string[] = [];
  for (const name of files) {
    if (await page.locator('[data-cell-text]', { hasText: name }).count() > 0) shown.push(name);
  }
  return shown;
}

function word(page: Page, text: string) {
  return page.locator('svg text[data-word]', { hasText: text });
}

function chip(page: Page, label: string) {
  return page.getByRole('button', { name: `Remove filter File names: ${label}` });
}

test('a click on a word filters the table to its rows and adds a chip that removes it', async ({ page }) => {
  await openConsentPage(page);
  await word(page, 'alpha.txt').click();

  await expect(chip(page, 'alpha.txt')).toBeVisible();
  await expect.poll(() => shownFiles(page)).toEqual(['alpha.txt']);
  // display "highlight": the cloud keeps every word; the pick is yellow and underlined, a
  // word no shown row contains is grey.
  await expect(word(page, 'alpha.txt')).toHaveCSS('fill', 'rgb(255, 207, 96)');
  await expect(word(page, 'alpha.txt')).toHaveCSS('text-decoration-line', 'underline');
  await expect(word(page, 'beta.txt')).toHaveCSS('fill', 'rgb(204, 204, 204)');

  await chip(page, 'alpha.txt').click();
  await expect(chip(page, 'alpha.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page)).toEqual(files);
  // Focus returns to the search field once the last chip is gone.
  await expect(page.getByRole('searchbox', { name: 'Search' })).toBeFocused();
});

test('picks in one figure widen the selection, the typed search narrows it', async ({ page }) => {
  await openConsentPage(page);
  const search = page.getByRole('searchbox', { name: 'Search' });

  // A search alone colours the cloud too: words in the shown rows blue, the rest grey.
  await search.fill('json');
  await expect.poll(() => shownFiles(page)).toEqual(['gamma.json', 'delta.json']);
  await expect(word(page, 'gamma.json')).toHaveCSS('fill', 'rgb(66, 114, 239)');
  await expect(word(page, 'alpha.txt')).toHaveCSS('fill', 'rgb(204, 204, 204)');
  await search.fill('');

  await word(page, 'alpha.txt').click();
  await expect(chip(page, 'alpha.txt')).toBeVisible();
  await word(page, 'gamma.json').click();
  await expect(chip(page, 'gamma.json')).toBeVisible();
  await expect.poll(() => shownFiles(page)).toEqual(['alpha.txt', 'gamma.json']);
  // Both picks sit in the one pill of their figure.
  await expect(page.getByRole('list', { name: 'Filters from the figures' }).getByRole('listitem')).toHaveCount(1);

  await search.fill('json');
  await expect.poll(() => shownFiles(page)).toEqual(['gamma.json']);

  // Clicking a picked word again removes its chip.
  await word(page, 'gamma.json').click();
  await expect(chip(page, 'gamma.json')).toHaveCount(0);
  await expect.poll(() => shownFiles(page)).toEqual([]);
});

test('the value list picks with the keyboard what a click picks', async ({ page }) => {
  await openConsentPage(page);
  const open = page.getByRole('button', { name: 'Choose from a list' });
  await expect(open).toHaveAttribute('aria-expanded', 'false');
  // Visually hidden (sr-only) for mouse and touch users; it shows once it has keyboard focus.
  await expect(open).toHaveCSS('position', 'absolute');
  await open.focus();
  await expect(open).toHaveCSS('position', 'static');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Hide the list' })).toHaveAttribute('aria-expanded', 'true');

  const beta = page.getByRole('button', { name: /^beta\.txt/ });
  await expect(beta).toHaveAttribute('aria-pressed', 'false');
  await beta.focus();
  await page.keyboard.press('Enter');
  await expect(chip(page, 'beta.txt')).toBeVisible();
  await expect(beta).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => shownFiles(page)).toEqual(['beta.txt']);
  await expect(page.getByRole('status').filter({ hasText: '1 of 4 rows shown' })).toHaveCount(1);
});

test('"Delete all shown" deletes the filtered rows and clears the filters', async ({ page }) => {
  await openConsentPage(page);
  await word(page, 'alpha.txt').click();
  await word(page, 'beta.txt').click();
  await expect(chip(page, 'beta.txt')).toBeVisible();

  await page.getByRole('button', { name: 'Delete all 2 shown' }).click();
  await expect(chip(page, 'alpha.txt')).toHaveCount(0);
  await expect(chip(page, 'beta.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page)).toEqual(['gamma.json', 'delta.json']);
});

test("a figure's pill closes with all its picks at once, and focus returns to the search", async ({ page }) => {
  await openConsentPage(page);
  await word(page, 'alpha.txt').click();
  await expect(chip(page, 'alpha.txt')).toBeVisible();
  // The pill's own close button is there with a single pick too, and closes it.
  await page.getByRole('button', { name: 'Remove all filters from File names' }).click();
  await expect(chip(page, 'alpha.txt')).toHaveCount(0);
  await expect(page.getByRole('searchbox', { name: 'Search' })).toBeFocused();

  await word(page, 'alpha.txt').click();
  await expect(chip(page, 'alpha.txt')).toBeVisible();
  await word(page, 'beta.txt').click();
  await expect(chip(page, 'beta.txt')).toBeVisible();

  await page.getByRole('button', { name: 'Remove all filters from File names' }).click();
  await expect(chip(page, 'alpha.txt')).toHaveCount(0);
  await expect(chip(page, 'beta.txt')).toHaveCount(0);
  await expect.poll(() => shownFiles(page)).toEqual(files);
  await expect(page.getByRole('searchbox', { name: 'Search' })).toBeFocused();
});

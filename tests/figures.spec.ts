import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

/**
 * Charts and the calendar (VITE_PLATFORM=e2etest, ADR-0048): they render without errors, a pick
 * filters the table and is drawn yellow, and a "filtered" calendar drills down from months to
 * days to hours, each deeper pick replacing the one it refines. figures.zip holds eleven
 * synthetic files from 2023 to 2025, four of them on 12 March 2024.
 */

const YELLOW = '#FFCF60';

async function openConsentPage(page: Page): Promise<string[]> {
  // Every uncaught error on the page, so a figure that fails to render fails the test.
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto('http://localhost:3000/');
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'figures.zip'));
  await page.getByText('Continue').click();
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
  return errors;
}

function figure(page: Page, title: string) {
  return page.locator('div[class*="grid-template-areas"]').filter({ hasText: title }).last();
}

/** The table's visible row count ("6 / 11 rows"), not the screen-reader status. */
function shownRows(page: Page) {
  return page.getByText(/^\d+ \/ 11 rows/);
}

test('the charts and the calendar render, with one legend entry per series', async ({ page }) => {
  const errors = await openConsentPage(page);
  const bars = figure(page, 'Files per year');
  await expect(bars.locator('.recharts-bar-rectangle')).toHaveCount(3);
  await expect(bars.locator('.recharts-legend-item')).toHaveCount(1);
  await expect(figure(page, 'Size over time').locator('.recharts-line')).toHaveCount(1);
  await expect(page.getByText('Rows per month')).toBeVisible();
  expect(errors).toEqual([]);
});

test('each figure has a text alternative generated from its data', async ({ page }) => {
  await openConsentPage(page);
  // A chart is an image named by its summary.
  await expect(page.getByRole('img', { name: /^Bar chart, Files per year\. 3 values, from 2023 to 2025\. Highest 2024 \(6\), lowest 2025 \(2\)\.$/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Word cloud, File names\. The most used words: / })).toBeVisible();
  // The calendar keeps its buttons and gets its summary as text.
  await expect(page.getByText(/^Calendar, When files were changed\. 11 rows from /)).toBeAttached();

  // While a filter is active, the summary says how many rows match.
  await figure(page, 'Files per year').locator('.recharts-bar-rectangle').nth(1).click();
  await expect(page.getByRole('img', { name: /^Line chart, Size over time\..* 6 of 11 rows match the filters\.$/ })).toBeVisible({ timeout: 15000 });

  // The word cloud's size toggle keeps its name and reports its state.
  const larger = page.getByRole('button', { name: 'Show larger' });
  await expect(larger).toHaveAttribute('aria-pressed', 'false');
  await larger.click();
  await expect(larger).toHaveAttribute('aria-pressed', 'true');
});

test('a picked bar filters the table and turns yellow; a highlight chart draws the filtered part yellow', async ({ page }) => {
  const errors = await openConsentPage(page);
  await figure(page, 'Files per year').locator('.recharts-bar-rectangle').nth(1).click();
  await expect(page.getByRole('button', { name: 'Remove filter Files per year: 2024' })).toBeVisible({ timeout: 15000 });
  await expect(shownRows(page)).toHaveText(/6 \/ 11 rows/);
  await expect(figure(page, 'Files per year').locator(`.recharts-bar-rectangle path[fill="${YELLOW}"]`)).toHaveCount(1);
  // The line chart shows all years, with the filtered part as a yellow line over the faint whole.
  await expect(figure(page, 'Size over time').locator(`.recharts-line path[stroke="${YELLOW}"]`)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a filtered calendar drills down by itself, each deeper pick replacing the one it refines', async ({ page }) => {
  const errors = await openConsentPage(page);
  const chips = page.getByRole('button', { name: /^Remove filter When files were changed:/ });

  await page.getByRole('button', { name: /^March 2024:/ }).click();
  await expect(page.getByText('Rows per day')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveAccessibleName('Remove filter When files were changed: March 2024');
  await expect(shownRows(page)).toHaveText(/5 \/ 11 rows/);

  await page.getByRole('button', { name: /^March 12, 2024:/ }).click();
  await expect(page.getByText('Rows per hour')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveCount(1);
  await expect(chips).toHaveAccessibleName('Remove filter When files were changed: March 12, 2024');
  await expect(shownRows(page)).toHaveText(/4 \/ 11 rows/);
  // An hour reads as the clock times it covers.
  await expect(page.getByRole('button', { name: /^March 12, 2024, 14:00–15:00: 2 rows$/ })).toBeVisible();

  // Removing the pick zooms back out to all the data.
  await chips.click();
  await expect(page.getByText('Rows per month')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a figure that cannot be clicked still lists its data, read-only', async ({ page }) => {
  await openConsentPage(page);
  const line = figure(page, 'Size over time');
  await expect(line.getByRole('button', { name: 'Choose from a list' })).toHaveCount(0);
  const show = line.getByRole('button', { name: 'Show the data' });
  // Visually hidden until it has keyboard focus, like the pick list.
  await expect(show).toHaveCSS('position', 'absolute');
  await show.focus();
  await page.keyboard.press('Enter');
  // The data list (the chart's legend is a list too).
  const items = line.locator('ul[id] > li');
  await expect(items).toHaveCount(3);
  await expect(items.first()).toHaveText(/^2023 \(\d+\)$/);
  // Values only: nothing to pick.
  await expect(line.locator('ul[id] button')).toHaveCount(0);
});

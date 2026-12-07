import type { Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import * as path from 'path';

/**
 * Charts and the calendar (VITE_PLATFORM=e2etest, ADR-0048): they render without errors, a pick
 * filters the table and is drawn yellow, and a "filtered" calendar drills down from months to
 * days to hours, each deeper pick replacing the one it refines. figures.zip holds eleven
 * synthetic files from 2023 to 2025, four of them on 12 March 2024.
 */

const YELLOW = '#FFCF60';

async function openConsentPage(page: Page, app: App): Promise<string[]> {
  // Every uncaught error on the page, so a figure that fails to render fails the test.
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'figures.zip'));
  await app.ui.getByText('Continue').click();
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
  return errors;
}

function figure(page: Page, app: App, title: string) {
  return app.ui.locator('div[class*="grid-template-areas"]').filter({ hasText: title }).last();
}

/** The table's visible row count ("6 / 11 rows"), not the screen-reader status. */
function shownRows(page: Page, app: App) {
  return app.ui.getByText(/^\d+ \/ 11 rows/);
}

test('the charts and the calendar render, with one legend entry per series', async ({ page, app }) => {
  const errors = await openConsentPage(page, app);
  const bars = figure(page, app, 'Files per year');
  await expect(bars.locator('.recharts-bar-rectangle')).toHaveCount(3);
  await expect(bars.locator('.recharts-legend-item')).toHaveCount(1);
  await expect(figure(page, app, 'Size over time').locator('.recharts-line')).toHaveCount(1);
  await expect(app.ui.getByText('Rows per month')).toBeVisible();
  expect(errors).toEqual([]);
});

test('each figure has a text alternative generated from its data', async ({ page, app }) => {
  await openConsentPage(page, app);
  // A chart is an image named by its summary.
  await expect(app.ui.getByRole('img', { name: /^Bar chart, Files per year\. 3 values, from 2023 to 2025\. Highest 2024 \(6\), lowest 2025 \(2\)\.$/ })).toBeVisible();
  await expect(app.ui.getByRole('img', { name: /^Word cloud, File names\. The most used words: / })).toBeVisible();
  // The calendar keeps its buttons and gets its summary as text.
  await expect(app.ui.getByText(/^Calendar, When files were changed\. 11 rows from /)).toBeAttached();

  // While a filter is active, the summary says how many rows match.
  await figure(page, app, 'Files per year').locator('.recharts-bar-rectangle').nth(1).click();
  await expect(app.ui.getByRole('img', { name: /^Line chart, Size over time\..* 6 of 11 rows match the filters\.$/ })).toBeVisible({ timeout: 15000 });

  // The word cloud's size toggle keeps its name and reports its state.
  const larger = app.ui.getByRole('button', { name: 'Show larger' });
  await expect(larger).toHaveAttribute('aria-pressed', 'false');
  await larger.click();
  await expect(larger).toHaveAttribute('aria-pressed', 'true');
});

test('a picked bar filters the table and turns yellow; a highlight chart draws the filtered part yellow', async ({ page, app }) => {
  const errors = await openConsentPage(page, app);
  await figure(page, app, 'Files per year').locator('.recharts-bar-rectangle').nth(1).click();
  await expect(app.ui.getByRole('button', { name: 'Remove filter Files per year: 2024' })).toBeVisible({ timeout: 15000 });
  await expect(shownRows(page, app)).toHaveText(/6 \/ 11 rows/);
  await expect(figure(page, app, 'Files per year').locator(`.recharts-bar-rectangle path[fill="${YELLOW}"]`)).toHaveCount(1);
  // The line chart shows all years, with the filtered part as a yellow line over the faint whole.
  await expect(figure(page, app, 'Size over time').locator(`.recharts-line path[stroke="${YELLOW}"]`)).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('a filtered calendar drills down by itself, each deeper pick replacing the one it refines', async ({ page, app }) => {
  const errors = await openConsentPage(page, app);
  const chips = app.ui.getByRole('button', { name: /^Remove filter When files were changed:/ });

  await app.ui.getByRole('button', { name: /^March 2024:/ }).click();
  await expect(app.ui.getByText('Rows per day')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveAccessibleName('Remove filter When files were changed: March 2024');
  await expect(shownRows(page, app)).toHaveText(/5 \/ 11 rows/);

  await app.ui.getByRole('button', { name: /^March 12, 2024:/ }).click();
  await expect(app.ui.getByText('Rows per hour')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveCount(1);
  await expect(chips).toHaveAccessibleName('Remove filter When files were changed: March 12, 2024');
  await expect(shownRows(page, app)).toHaveText(/4 \/ 11 rows/);
  // An hour reads as the clock times it covers.
  await expect(app.ui.getByRole('button', { name: /^March 12, 2024, 14:00–15:00: 2 rows$/ })).toBeVisible();

  // Removing the pick zooms back out to all the data.
  await chips.click();
  await expect(app.ui.getByText('Rows per month')).toBeVisible({ timeout: 15000 });
  await expect(chips).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('a figure that cannot be clicked still lists its data, read-only', async ({ page, app }) => {
  await openConsentPage(page, app);
  const line = figure(page, app, 'Size over time');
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

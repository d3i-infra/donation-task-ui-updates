import * as path from 'path';
import type { Locator, Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import { expectA11yBaseline } from './support/axe';

/**
 * axe scans of the consent page's views and figures (VITE_PLATFORM=e2etest): the charts, the
 * calendar and the timeline on figures.zip, the cards view on cards.zip, each on a wide screen
 * and on a phone. The example flow's own steps are in a11y.spec.ts.
 *
 * Also, in each consent layout (single_page, compact, paged): a donation with the keyboard
 * only, the heading outline, and axe scans of compact and of paged's steps and review.
 */


const SCANS = [
  { zip: 'figures.zip', step: 'views-figures' },
  { zip: 'cards.zip', step: 'views-cards' },
];
const WIDTHS = [
  { width: 1280, suffix: '' },
  { width: 375, suffix: '-phone' },
];

for (const { zip, step } of SCANS) {
  for (const { width, suffix } of WIDTHS) {
    test(`axe: ${step}${suffix}`, async ({ page, app, embedded }, testInfo) => {
      test.skip(!embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)');
      await page.setViewportSize({ width, height: 1000 });
      await app.goto('/');
      await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
      const fileChooserPromise = page.waitForEvent('filechooser');
      await app.ui.getByText('Choose file').click();
      await (await fileChooserPromise).setFiles(path.join(__dirname, zip));
      await app.ui.getByText('Continue').click();
      await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
      // The figures draw from workers and signal nothing when done; give them a moment.
      await page.waitForTimeout(2000);
      await expectA11yBaseline(page, `${step}${suffix}`, testInfo);
    });
  }
}

// --- The three consent layouts (ADR-0047): headings, axe and a keyboard-only donation in each.

const LAYOUTS = ['single_page', 'compact', 'paged'] as const

/** Press Tab until `target` has focus; fails fast when it is not in the Tab order. */
async function tabTo (page: Page, target: Locator, max = 250): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((el) => el === document.activeElement || el.contains(document.activeElement)).catch(() => false)) return;
  }
  throw new Error(`not reachable with Tab in ${max} presses`);
}

/** Opens the layout and uploads figures.zip with the keyboard only. */
async function openByKeyboard (page: Page, app: App, layout: string): Promise<void> {
  await app.goto(`/?consent_layout=${layout}`);
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await tabTo(page, app.ui.getByRole('button', { name: 'Choose file', exact: true }));
  await page.keyboard.press('Enter');
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'figures.zip'));
  await tabTo(page, app.ui.getByRole('button', { name: 'Continue' }));
  await page.keyboard.press('Enter');
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

for (const layout of LAYOUTS) {
  test(`${layout}: a donation can be completed with Tab and Enter`, async ({ page, app }) => {
    await openByKeyboard(page, app, layout);
    if (layout === 'compact') {
      // The menu picks another table with the arrow keys.
      const menu = app.ui.getByRole('combobox', { name: 'Select a table' });
      await tabTo(page, menu);
      const before = await menu.inputValue();
      await page.keyboard.press('ArrowDown');
      await expect(menu).not.toHaveValue(before);
    }
    if (layout === 'paged') {
      // Through every step to the review, with the first Next of each step.
      for (const name of ['Next table', 'Next table', 'Review and share']) {
        await tabTo(page, app.ui.getByRole('button', { name }).first());
        await page.keyboard.press('Enter');
        // Focus moves to the new step's heading.
        await expect(app.ui.locator('h2[tabindex="-1"]')).toBeFocused();
      }
    }
    const submission = new Promise<string | null>((resolve) => {
      void page.route('**/data-submission', async (route) => {
        await route.fulfill({ json: { ok: true } });
        resolve(route.request().postData());
      });
    });
    await tabTo(page, app.ui.getByRole('button', { name: 'Yes, share for research' }));
    await page.keyboard.press('Enter');
    expect(await submission).toContain('deleted row count');
  });
}

test('the headings outline the data: each data title a heading, its figures one level below', async ({ page, app }) => {
  await openByKeyboard(page, app, 'single_page');
  await expect(app.ui.getByRole('heading', { level: 2, name: 'Files in the zip' })).toBeVisible();
  await expect(app.ui.getByRole('heading', { level: 3, name: 'File names' })).toBeVisible();
  await expect(app.ui.getByRole('heading', { level: 2, name: 'Notes' })).toBeVisible();
  // Each data card is a region named after its title.
  await expect(app.ui.getByRole('region', { name: 'Files by date' })).toBeVisible();
});

test('paged: the step heading names the data, which is one level below it', async ({ page, app }) => {
  await openByKeyboard(page, app, 'paged');
  await expect(app.ui.getByRole('heading', { level: 2, name: /Files in the zip$/ })).toBeVisible();
  await expect(app.ui.getByRole('heading', { level: 3, name: 'Files in the zip' })).toBeVisible();
  await expect(app.ui.getByRole('heading', { level: 4, name: 'File names' })).toBeVisible();
  await app.ui.getByRole('button', { name: 'Next table' }).first().click();
  await app.ui.getByRole('button', { name: 'Next table' }).first().click();
  await app.ui.getByRole('button', { name: 'Review and share' }).first().click();
  // The review lists every table under its own heading.
  await expect(app.ui.getByRole('heading', { level: 3 })).toHaveCount(3);
});

test('the page language follows the participant\'s locale', async ({ app }) => {
  await app.goto('/?locale=nl');
  await expect(app.ui.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 90000 });
  await expect(app.ui.locator('html')).toHaveAttribute('lang', 'nl');
});

for (const layout of ['compact', 'paged'] as const) {
  for (const { width, suffix } of WIDTHS) {
    test(`axe: layout-${layout}${suffix}`, async ({ page, app, embedded }, testInfo) => {
      test.skip(!embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)');
      await page.setViewportSize({ width, height: 1000 });
      await openByKeyboard(page, app, layout);
      await page.waitForTimeout(2000);
      await expectA11yBaseline(page, `layout-${layout}${suffix}`, testInfo);
      if (layout === 'paged') {
        for (const name of ['Next table', 'Next table', 'Review and share']) {
          await app.ui.getByRole('button', { name }).first().click();
        }
        await expect(app.ui.getByRole('heading', { level: 3 })).toHaveCount(3);
        await expectA11yBaseline(page, `layout-paged-review${suffix}`, testInfo);
      }
    });
  }
}

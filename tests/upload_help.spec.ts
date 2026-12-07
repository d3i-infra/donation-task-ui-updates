import { test, expect, type App } from './support/app';

/**
 * The file-selection page's help (VITE_PLATFORM=example): folded by default under the file
 * prompt, it unfolds to where a downloaded file ends up on a phone and to keep the page open.
 */
test('the file-selection page explains where to find the file on a phone', async ({ page, app }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const toggle = app.ui.getByRole('button', { name: "Can't find your file?" });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(app.ui.getByText(/Keep this page open/)).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(app.ui.getByText(/iPhone or iPad/)).toBeVisible();
  await expect(app.ui.getByText(/Keep this page open/)).toBeVisible();
});

test('the help follows the UI locale', async ({ page, app }) => {
  await app.goto('/?locale=nl');
  await expect(app.ui.getByRole('button', { name: 'Kunt u uw bestand niet vinden?' })).toBeVisible({ timeout: 90000 });
});

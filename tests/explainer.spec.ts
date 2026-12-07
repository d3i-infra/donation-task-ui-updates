import type { Page } from '@playwright/test';
import { test, expect, type App } from './support/app';
import * as path from 'path';

/**
 * The foldable explanation of the donation process on the consent page
 * (VITE_PLATFORM=example, which has no platform override, so the defaults show).
 */

async function openConsentPage(page: Page, app: App): Promise<void> {
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await app.ui.getByText('Continue').click();
  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

test('the explainer is closed by default and unfolds from its button', async ({ page, app }) => {
  await openConsentPage(page, app);
  const button = app.ui.getByRole('button', { name: 'How does it work?' });
  const text = app.ui.getByText('Not all the data from the archive you just uploaded');

  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(text).toBeVisible();
  // Without a configured video, no player is created.
  await expect(app.ui.locator('iframe[src*="youtube"]')).toHaveCount(0);

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeHidden();
});

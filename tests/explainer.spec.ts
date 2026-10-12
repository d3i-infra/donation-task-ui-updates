import { test, expect, Page } from '@playwright/test';
import * as path from 'path';

/**
 * The foldable explanation of the donation process on the consent page
 * (VITE_PLATFORM=example, which has no platform override, so the defaults show).
 */

async function openConsentPage(page: Page): Promise<void> {
  await page.goto('http://localhost:3000/');
  await expect(page.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await page.getByText('Continue').click();
  await expect(page.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
}

test('the explainer is closed by default and unfolds from its button', async ({ page }) => {
  await openConsentPage(page);
  const button = page.getByRole('button', { name: 'How does it work?' });
  const text = page.getByText('Not all the data from the archive you just uploaded');

  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeHidden();

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(text).toBeVisible();
  // Without a configured video, no player is created.
  await expect(page.locator('iframe[src*="youtube"]')).toHaveCount(0);

  await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await expect(text).toBeHidden();
});

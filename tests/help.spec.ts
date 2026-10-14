import { test, expect, Page, Locator } from '@playwright/test';
import * as path from 'path';

/**
 * Help overlays on the consent page (VITE_PLATFORM=example): the button next
 * to a table or figure title opens a panel laid over that component, focus
 * moves into it, the component underneath is inert, and closing returns focus
 * to the button.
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

function isInert(locator: Locator): Promise<boolean> {
  return locator.evaluate((el) => el.closest('[inert]') !== null);
}

test('table help opens over the table only, makes it inert, and Escape returns focus', async ({ page }) => {
  await openConsentPage(page);
  const button = page.getByRole('button', { name: 'What am I looking at? Files in the zip' });
  await expect(button).toHaveAttribute('aria-expanded', 'false');

  await button.click();
  const panel = page.getByRole('dialog', { name: 'Files in the zip' });
  await expect(panel).toBeVisible();
  await expect(panel).toBeFocused();
  await expect(panel).toContainText('only this data is shared');
  await expect(panel).toContainText('brings back the rows you deleted last');
  await expect(button).toHaveAttribute('aria-expanded', 'true');

  // The table under the backdrop cannot take focus while the panel is open;
  // the figures below the table are not covered and stay usable.
  expect(await isInert(page.getByPlaceholder('Search'))).toBe(true);
  expect(await isInert(page.getByRole('button', { name: 'What am I looking at? File names' }))).toBe(false);
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button', { name: 'Close' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  expect(await isInert(page.getByPlaceholder('Search'))).toBe(false);
});

test('figure help shows the default text for its type and closes from the backdrop or Close', async ({ page }) => {
  await openConsentPage(page);
  const button = page.getByRole('button', { name: 'What am I looking at? File names' });

  await button.click();
  const panel = page.getByRole('dialog', { name: 'File names' });
  await expect(panel).toContainText('the bigger the word, the more often it was used');

  // A click on the backdrop (outside the panel) closes it.
  await panel.locator('..').click({ position: { x: 4, y: 4 } });
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();

  await button.click();
  await panel.getByRole('button', { name: 'Close' }).click();
  await expect(panel).toBeHidden();
  await expect(button).toBeFocused();
});

test('figure help keeps the figure size on a phone and scrolls instead', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openConsentPage(page);
  const button = page.getByRole('button', { name: 'What am I looking at? File names' });
  const figure = page.locator('div[class*="grid-template-areas"]').filter({ has: button });
  const before = await figure.boundingBox();

  await button.click();
  const panel = page.getByRole('dialog', { name: 'File names' });
  await expect(panel).toBeVisible();
  const after = await figure.boundingBox();
  const panelBox = await panel.boundingBox();

  expect(after!.height).toBe(before!.height);
  expect(panelBox!.y + panelBox!.height).toBeLessThanOrEqual(after!.y + after!.height);
});

test('only one help panel is open at a time, and a click elsewhere closes it', async ({ page }) => {
  await openConsentPage(page);
  const tableButton = page.getByRole('button', { name: 'What am I looking at? Files in the zip' });
  const figureButton = page.getByRole('button', { name: 'What am I looking at? File names' });

  await tableButton.click();
  await expect(page.getByRole('dialog', { name: 'Files in the zip' })).toBeVisible();

  // The figure sits outside the table's overlay; opening its help closes the table's.
  await figureButton.click();
  await expect(page.getByRole('dialog', { name: 'File names' })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(1);

  // A click elsewhere closes it, without pulling focus back to the help button.
  await page.getByRole('heading', { name: 'Your example data' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(figureButton).not.toBeFocused();
});

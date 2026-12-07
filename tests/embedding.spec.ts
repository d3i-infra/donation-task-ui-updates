import { Page } from '@playwright/test';
import * as path from 'path';
import { test, expect, type App, APP_URL } from './support/app';

/**
 * The task inside the mono stand-in (tests/harness/host.html) behaves like it
 * does under mono: cross-origin frame, handshake, and auto-height so the host
 * page — not the frame — scrolls. A frame that scrolls internally traps
 * keyboard and zoom users in a nested scroll area.
 */

test.skip(({ embedded }) => !embedded, 'embedding checks only apply to the embedded project');

interface HarnessState {
  appLoaded: number;
  liveInits: number;
  resizes: number[];
}

function harnessState(page: Page): Promise<HarnessState> {
  return page.evaluate(() => (window as unknown as { __harness: HarnessState }).__harness);
}

/** The frame shows all of its content: no internal vertical scrolling. */
async function expectFrameFitsContent(page: Page, app: App): Promise<void> {
  await expect.poll(async () => {
    const frameHeight = await page.locator('#feldspar-app iframe').evaluate((el) => el.getBoundingClientRect().height);
    const contentHeight = await app.ui.locator('html').evaluate((el) => el.scrollHeight);
    return Math.abs(frameHeight - contentHeight);
  }, { timeout: 10000 }).toBeLessThanOrEqual(1);
}

test('task loads cross-origin and completes the host handshake', async ({ page, app }) => {
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });

  const frame = page.frames().find((f) => f !== page.mainFrame());
  expect(new URL(frame!.url()).origin).toBe(APP_URL);
  expect(new URL(page.url()).origin).not.toBe(APP_URL);

  const state = await harnessState(page);
  expect(state.appLoaded).toBeGreaterThanOrEqual(1);
  expect(state.liveInits).toBeGreaterThanOrEqual(1);
});

test('frame height follows content on every page', async ({ page, app }) => {
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });
  await expectFrameFitsContent(page, app);

  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'test.zip'));
  await app.ui.getByText('Continue').click();

  await expect(app.ui.getByRole('heading', { name: 'Your example data' })).toBeVisible({ timeout: 60000 });
  await expectFrameFitsContent(page, app);

  const state = await harnessState(page);
  expect(state.resizes.length).toBeGreaterThan(1);
});

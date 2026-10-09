import { test as base, expect, type FrameLocator, type Page } from '@playwright/test';

/**
 * Runs a spec against the donation task either standalone (the dev server on
 * :3000 as the top-level page) or embedded (inside the mono stand-in on :3001,
 * tests/harness/host.html). Which one is a per-project option in
 * playwright.config.ts (`embedded`), so every spec written against `app.ui`
 * runs in both setups.
 *
 * Page-level APIs keep working unchanged when embedded: `page.route`,
 * `page.on('console')` and `page.waitForEvent('filechooser')` all cover the
 * iframe too. Only locators must go through `app.ui`.
 */

export const APP_URL = 'http://localhost:3000';
export const HOST_URL = 'http://localhost:3001';

/** Locator root for the task: the page itself, or the task's iframe. */
export type AppUI = Page | FrameLocator;

export interface App {
  ui: AppUI;
  embedded: boolean;
  /** Open the task; `path` is relative to the app, e.g. `/?locale=nl`. */
  goto: (path?: string) => Promise<void>;
}

export const test = base.extend<{ embedded: boolean; app: App }>({
  embedded: [false, { option: true }],

  app: async ({ page, embedded }, use) => {
    const ui: AppUI = embedded ? page.locator('#feldspar-app iframe').contentFrame() : page;

    async function goto(path = '/'): Promise<void> {
      const target = new URL(path, APP_URL);
      if (!embedded) {
        await page.goto(target.toString());
        return;
      }
      const host = new URL(HOST_URL);
      host.searchParams.set('src', target.toString());
      const locale = target.searchParams.get('locale');
      if (locale != null) host.searchParams.set('locale', locale);
      await page.goto(host.toString());
    }

    await use({ ui, embedded, goto });
  },
});

export { expect };

import { defineConfig, devices } from '@playwright/test';

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
/* Specs left out per platform (see testMatch/testIgnore below). */
const platformIgnore: string[] =
  process.env.VITE_PLATFORM === 'e2etest'
    ? ['**/donation.spec.ts', '**/localization.spec.ts', '**/multifile.spec.ts', '**/help.spec.ts', '**/explainer.spec.ts', '**/layouts.spec.ts', '**/table.spec.ts', '**/filters.spec.ts', '**/chatgpt.spec.ts', '**/a11y.spec.ts', '**/embedding.spec.ts']
    : process.env.VITE_PLATFORM === 'e2etest_multifile'
    ? []
    : process.env.VITE_PLATFORM === 'chatgpt'
    ? []
    : ['**/error-flow.spec.ts', '**/multifile.spec.ts', '**/layouts.spec.ts', '**/figures.spec.ts', '**/timeline.spec.ts', '**/cards.spec.ts', '**/chatgpt.spec.ts', '**/a11y-error-flow.spec.ts'];

/* Specs that do not use the `app` fixture (tests/support/app.ts) open the task
 * at :3000 themselves, so in the embedded project they would only run standalone
 * a second time. They stay out of it until they are written against `app.ui`. */
const standaloneOnly: string[] = [
  '**/help.spec.ts', '**/explainer.spec.ts', '**/upload_help.spec.ts', '**/layouts.spec.ts',
  '**/table.spec.ts', '**/filters.spec.ts', '**/figures.spec.ts', '**/timeline.spec.ts',
  '**/cards.spec.ts', '**/chatgpt.spec.ts',
];

export default defineConfig<{ embedded: boolean }>({
  testDir: './tests',
  /* Platform-keyed spec selection: the e2etest platform's fault-injection
   * spec and the default donation/localization specs never cross-run.
   * e2etest_multifile's specs (tests/multifile.spec.ts, and
   * tests/layouts.spec.ts, which needs its two tables) are kept off both of
   * those, and off the default run too — testMatch narrows it to run ONLY
   * those specs, so a future spec file added to tests/ doesn't accidentally
   * start running under VITE_PLATFORM=e2etest_multifile too. The figures
   * spec (charts and the calendar, which need a declared date column) runs
   * only under e2etest, whose config carries them, and so do the timeline
   * and cards specs (tests/timeline.spec.ts, tests/cards.spec.ts: a second
   * and a third table in the same config). VITE_PLATFORM=chatgpt runs only the ChatGPT
   * explorer's spec (tests/chatgpt.spec.ts, on tests/chatgpt.zip); its config is generated
   * locally with `pnpm generate-config chatgpt`. Accessibility specs follow the
   * same split: a11y.spec.ts and embedding.spec.ts walk the example flow,
   * a11y-error-flow.spec.ts the e2etest error/retry pages. */
  testMatch: process.env.VITE_PLATFORM === 'e2etest_multifile'
    ? ['**/multifile.spec.ts', '**/layouts.spec.ts']
    : process.env.VITE_PLATFORM === 'chatgpt'
    ? ['**/chatgpt.spec.ts']
    : undefined,
  testIgnore: platformIgnore,
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. Cap local workers at 2: each worker
   * boots a full Pyodide runtime (CDN fetch + wheel install) in its own
   * browser context, and more than 2 simultaneous boots can starve the
   * 90s first-render wait on a cold CDN cache — observed as spurious
   * blank-page timeouts under Playwright's uncapped default. */
  workers: process.env.CI ? 1 : 2,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: 'html',
  /* Increase timeout since Pyodide takes time to initialize */
  timeout: 120000,
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: 'http://localhost:3000',
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    /* Capture screenshots on failure */
    screenshot: 'only-on-failure',
  },

  /* Configure projects for major browsers */
  /* `chromium` loads the task as the top-level page; `chromium-embedded`
   * loads it inside the mono stand-in (tests/harness/host.html), cross-origin,
   * the way participants see it. Specs use the `app` fixture from
   * tests/support/app.ts so they run in both. Pick one with --project. */
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'chromium-embedded',
      use: { ...devices['Desktop Chrome'], embedded: true },
      testIgnore: [...platformIgnore, ...standaloneOnly],
    }
  ],

  /* Run your local dev server before starting the tests */
  webServer: [
    {
      /* start:e2e = `pnpm start` without its file watchers. The watchers
       * rebuild feldspar and the wheel right after the server comes up; a page
       * loaded mid-rebuild left Vite serving a half-written feldspar bundle
       * (blank page, "does not provide an export named …") for the rest of
       * the run. A running `pnpm start` is still reused locally. */
      command: 'pnpm run start:e2e',
      url: 'http://localhost:3000',
      reuseExistingServer: !process.env.CI,
      timeout: 120 * 1000,
    },
    {
      command: 'node tests/harness/server.mjs',
      url: 'http://localhost:3001',
      reuseExistingServer: !process.env.CI,
    },
  ],
});

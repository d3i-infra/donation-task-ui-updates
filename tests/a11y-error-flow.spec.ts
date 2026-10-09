import * as path from 'path';
import { test, expect } from './support/app';
import { expectA11yBaseline } from './support/axe';

/**
 * axe scans of the error and retry pages (VITE_PLATFORM=e2etest — see
 * error-flow.spec.ts for the flows themselves).
 */

test.skip(({ embedded }) => !embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)');

test('axe: retry prompt and task-incomplete page', async ({ page, app }, testInfo) => {
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });

  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'invalid.zip'));
  await app.ui.getByText('Continue').click();

  await expect(app.ui.getByRole('heading', { name: 'Try again' })).toBeVisible({ timeout: 60000 });
  await expectA11yBaseline(page, 'retry-prompt', testInfo);

  await app.ui.getByText('Continue', { exact: true }).click();
  await expect(app.ui.getByText('Task not completed')).toBeVisible();
  await expectA11yBaseline(page, 'task-incomplete', testInfo);
});

test('axe: consent-gated error page', async ({ page, app }, testInfo) => {
  await app.goto('/');
  await expect(app.ui.getByRole('heading', { name: 'Select your example file' })).toBeVisible({ timeout: 90000 });

  const fileChooserPromise = page.waitForEvent('filechooser');
  await app.ui.getByText('Choose file').click();
  await (await fileChooserPromise).setFiles(path.join(__dirname, 'error-trigger.zip'));
  await app.ui.getByText('Continue').click();

  await expect(app.ui.getByText('Something went wrong')).toBeVisible({ timeout: 60000 });
  await expectA11yBaseline(page, 'error-consent', testInfo);
});

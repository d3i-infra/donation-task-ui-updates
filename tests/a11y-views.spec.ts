import * as path from 'path';
import { test, expect } from './support/app';
import { expectA11yBaseline } from './support/axe';

/**
 * axe scans of the consent page's views and figures (VITE_PLATFORM=e2etest): the charts, the
 * calendar and the timeline on figures.zip, the cards view on cards.zip, each on a wide screen
 * and on a phone. The example flow's own steps are in a11y.spec.ts.
 */

test.skip(({ embedded }) => !embedded, 'axe scans run in the embedded project (see tests/support/axe.ts)');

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
    test(`axe: ${step}${suffix}`, async ({ page, app }, testInfo) => {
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

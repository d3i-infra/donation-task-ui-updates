import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';

/**
 * axe-core scan of one step of the flow, compared against a checked-in
 * baseline (tests/a11y-baseline/<step>.json) so the suite can run green today
 * and ratchet towards zero:
 *
 * - a rule that fails now but is not in the baseline → test fails (regression)
 * - a rule in the baseline that no longer fails → test fails too, asking you
 *   to shrink the baseline, so fixes are locked in
 *
 * Violations are split by where they occur. `app`: inside the task's iframe —
 * ours to fix. `host`: on the mono stand-in page itself (e.g. the iframe has
 * no title) — mono's to fix, tracked so we notice when the host changes.
 *
 * Scans must run in the embedded project: only there can app and host be told
 * apart (axe reports iframe nodes with a frame-qualified target).
 *
 * Regenerate after an intended change: A11Y_UPDATE_BASELINE=1, then review the
 * JSON diff like any other code change.
 */

export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const BASELINE_DIR = path.join(__dirname, '..', 'a11y-baseline');
const UPDATE = process.env.A11Y_UPDATE_BASELINE === '1';

interface Baseline {
  app: string[];
  host: string[];
}

export async function expectA11yBaseline(page: Page, step: string, testInfo: TestInfo): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

  const app = new Set<string>();
  const host = new Set<string>();
  const details: string[] = [];
  for (const violation of results.violations) {
    for (const node of violation.nodes) {
      const inFrame = node.target.length > 1;
      (inFrame ? app : host).add(violation.id);
      details.push(`${inFrame ? 'app ' : 'host'} ${violation.id} (${violation.impact ?? '-'}): ${JSON.stringify(node.target)}`);
    }
  }
  const actual: Baseline = { app: [...app].sort(), host: [...host].sort() };

  await testInfo.attach(`axe-${step}.json`, {
    body: JSON.stringify(results.violations, null, 2),
    contentType: 'application/json',
  });

  const file = path.join(BASELINE_DIR, `${step}.json`);
  if (UPDATE) {
    fs.mkdirSync(BASELINE_DIR, { recursive: true });
    fs.writeFileSync(file, JSON.stringify(actual, null, 2) + '\n');
    return;
  }

  const baseline: Baseline = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf-8'))
    : { app: [], host: [] };

  const problems: string[] = [];
  for (const where of ['app', 'host'] as const) {
    const added = actual[where].filter((id) => !baseline[where].includes(id));
    const fixed = baseline[where].filter((id) => !actual[where].includes(id));
    if (added.length > 0) problems.push(`new ${where} violations: ${added.join(', ')}`);
    if (fixed.length > 0) problems.push(`${where} rules now pass — remove from ${path.relative(process.cwd(), file)}: ${fixed.join(', ')}`);
  }
  if (problems.length > 0) {
    throw new Error(`a11y baseline mismatch on step "${step}":\n  ${problems.join('\n  ')}\n\nAll violations:\n  ${details.join('\n  ')}`);
  }
}

// Shared jest-axe setup for component tests (`*.test.tsx`, jsdom environment).
//
// Same WCAG tag set as the Playwright scans (tests/support/axe.ts). jsdom has
// no layout or rendering, so color-contrast cannot be computed here; the
// Playwright scans cover it in a real browser.
import { configureAxe, toHaveNoViolations } from 'jest-axe'

expect.extend(toHaveNoViolations)

export const axe = configureAxe({
  runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
  rules: { 'color-contrast': { enabled: false } }
})

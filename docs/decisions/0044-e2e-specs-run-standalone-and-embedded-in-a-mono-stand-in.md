---
status: accepted
date: "2026-10-09"
tags:
    - e2e
    - accessibility
    - iframe
source: Accessibility test infrastructure, 2026-10-09
category: Testing
applies_to:
    - tests/**/*.spec.ts
    - tests/support/**
    - tests/harness/**
    - tests/a11y-baseline/**
    - playwright.config.ts
companions:
    - tests/a11y-baseline/**/*.json
    - tests/support/app.ts
---

# E2E specs run standalone and embedded in a mono stand-in

## Decision

Every Playwright spec drives the task through the `app` fixture (`tests/support/app.ts`) so it runs both standalone and embedded in the mono stand-in (`tests/harness/host.html`, cross-origin on port 3001). Accessibility scans run embedded only and compare each step against a ratcheting per-step baseline in `tests/a11y-baseline/`.

## Guidance

- Projects: `chromium` (dev server as the top-level page) and `chromium-embedded` (the stand-in, which mirrors mono's `FeldsparApp` hook: auto-height on `resize`, `live-init` handshake, donate acknowledgment).
- Locate elements through `app.ui` and navigate with `app.goto(path)`; never `page.getBy*`, `page.locator` or `page.goto` on the app. Page-level APIs (`page.route`, `page.on('console')`, `page.waitForEvent('filechooser')`, `page.keyboard`) stay on `page` — they cover the iframe too.
- The stand-in mirrors mono as it is, including its gaps (no iframe `title`, no `sandbox`, `outline-none` on the frame). Change `host.html` when mono changes, not to make a test pass.
- A new participant-facing step gets an `expectA11yBaseline(page, '<step>', testInfo)` call in an a11y spec. The baseline fails on new violations *and* on rules that no longer fail, so a fix must shrink the baseline in the same change. Regenerate with `A11Y_UPDATE_BASELINE=1` and review the JSON diff.
- Violations are split into `app` (inside the frame, ours) and `host` (the stand-in page, mono's). Never add an `app` rule to a baseline to get a red build green without a tracked follow-up (issue) that will remove it.
- Known gaps that should flip when fixed use `test.fail` (Playwright) or `test.failing` (jest) with a short description of the gap in the title (`known gap: …`), so the fix forces removal of the marker.
- Component-level a11y tests are `*.test.tsx` files with a `@jest-environment jsdom` docblock using `src/test_support/axe.ts`; color-contrast is left to the browser scans.

## Why

Participants only ever see the task inside mono's iframe, where layout, scrolling, focus and the accessibility tree differ from a top-level page (the host sizes the frame and owns the scroll; cross-origin frames restrict focus moves; the host page's own markup joins the accessibility tree). Running every spec in both setups catches regressions in either without duplicating specs. A ratcheting baseline lets automated checks run green from day one on a codebase with known violations, while still failing on regressions and locking in each fix. The cost: the e2e suite takes about twice as long, and the dev server runs on FakeBridge, so the stand-in's `live-init` and donate acknowledgment are only exercised against a production build.

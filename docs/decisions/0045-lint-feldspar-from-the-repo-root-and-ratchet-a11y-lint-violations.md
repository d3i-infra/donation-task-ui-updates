---
status: accepted
date: "2026-10-12"
tags:
    - lint
    - accessibility
    - upstream-alignment
source: Accessibility lint rules, 2026-10-12
category: Testing
applies_to:
    - eslint.config.mjs
    - packages/data-collector/eslint.config*.js
    - '**/eslint-suppressions.json'
companions:
    - eslint-suppressions.json
    - packages/data-collector/eslint-suppressions.json
---

# Lint feldspar from the repo root and ratchet a11y lint violations

## Decision

Accessibility lint rules (`eslint-plugin-jsx-a11y-x`, strict) run on both JS packages via `pnpm lint`: data-collector in its own config, feldspar from the root `eslint.config.mjs` so nothing is added inside `packages/feldspar/`. Existing violations are baselined in `eslint-suppressions.json` (root and data-collector), and the baseline may only shrink.

## Guidance

- Lint tooling for feldspar goes in the root config, scoped by `files: ['packages/feldspar/src/**']`; don't add an ESLint config, script or dependency to `packages/feldspar/`.
- Never grow a suppressions file to get a red lint green. A fix in a baselined file is followed by `pnpm lint:prune` in the same change; the lint fails on unused suppressions, so a forgotten prune shows up.
- Regenerating with `--suppress-all` is only for adding a new rule set; review the diff, which should contain only that rule set.
- Use `eslint-plugin-jsx-a11y-x`, not `eslint-plugin-jsx-a11y`: the original has had no release since Oct 2024 and does not support ESLint 10.
- The rules only see native JSX elements. Problems inside feldspar components used from data-collector are covered by the component tests and axe scans (ADR-0044), not by this lint.

## Why

ADR-0002 keeps `packages/feldspar/` close to upstream `eyra/feldspar`, and every file added there makes upstream syncs more expensive; linting it from outside gives the same coverage with no divergence. The suppressions baseline follows the same ratchet as the axe baseline (ADR-0044): the lint runs green in CI from day one on code with known violations, fails on new ones, and locks in each fix. Whether accessibility *fixes* may go into feldspar is a separate, still-open question; this record covers tooling only.

# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Architecture decisions (adg)

Working agreements live as lean ADRs in `docs/decisions/`, compiled into a brief.
**Consult them while planning a change, not just at write time** — a PreToolUse hook
injects the brief on edits, but pull it yourself *before* you design the change:

    adg lean brief --model docs/decisions <paths you expect to touch>

Treat the brief as constraints:
- **Invariant** → a hard rule; read the full ADR before planning.
- **Forbidden scope matched** → stop and surface the conflict; don't build it.
- **Companions** → check whether the related files also need edits.
- **No brief appeared** → never assume no rule applies.

After editing, run `adg lean index --model docs/decisions --root .` and the tests. If the
change establishes a reusable pattern, record it with `adg lean new`.

> The brief hook and the `adg lean` calls above need `adg` on your PATH — install the
> prebuilt binary (no Go toolchain):
> `curl -fsSL https://raw.githubusercontent.com/daniellemccool/ad-guidance-tool/main/install.sh | sh`
> The copy bundled in the `write-adr` plugin serves only that plugin's authoring skills;
> it is not on PATH. No brief is no excuse.

## Project basics

pnpm monorepo (the Feldspar data-donation workflow). TypeScript/React packages under
`packages/` (`@eyra/feldspar`, `@eyra/data-collector`, built with Vite); Python Pyodide
runtime in `packages/python` (Poetry).

- Build: `pnpm build`
- All tests (JS + Python): `pnpm test`
- JS unit tests: `pnpm test:js` (both packages — `@eyra/feldspar` *and* `@eyra/data-collector`;
  a single package is `pnpm --filter @eyra/feldspar test`)
- Python tests: `pnpm test:py` — extra args pass through, e.g.
  `pnpm test:py -- tests/test_ui_locale.py -q`
- Lint: `pnpm lint` — data-collector's own config, plus accessibility rules
  (eslint-plugin-jsx-a11y-x) for feldspar from the root `eslint.config.mjs`, so feldspar
  itself stays upstream-clean (ADR-0045). Known a11y violations are baselined in
  `eslint-suppressions.json` (root and data-collector); after fixing one, run
  `pnpm lint:prune` or the lint fails.
- Typecheck: `pnpm typecheck:py` (Pyright); tests + typecheck together: `pnpm verify:py`
- E2E (Playwright): `VITE_PLATFORM=<platform> pnpm test:e2e` — boots the dev server on
  port 3000 itself (`pnpm start:e2e`: `pnpm start` without file watchers, or reuses a
  running `pnpm start` locally); runs in CI via `.github/workflows/e2e.yml`, one job per
  platform. `VITE_PLATFORM` is required (`check-deps.sh` enforces it). The
  platform selects the spec set (`playwright.config.ts`):
  `VITE_PLATFORM=example` runs the default donation + localization suite,
  `VITE_PLATFORM=e2etest` runs the error-flow suite (the example platform plus a
  fault-injection trigger) and the figures suite (`tests/figures.spec.ts`: charts and the
  calendar on a declared date column), the timeline suite (`tests/timeline.spec.ts`: a second
  table in the timeline view) and the cards suite (`tests/cards.spec.ts`: a third table in the
  cards view, uploading `tests/cards.zip`), and `VITE_PLATFORM=e2etest_multifile` runs the multi-file
  upload suite (`tests/multifile.spec.ts`). `VITE_PLATFORM=chatgpt` runs the ChatGPT explorer suite
  (`tests/chatgpt.spec.ts` on the fictive `tests/chatgpt.zip`, built by `tests/build_chatgpt_zip.py`);
  generate its config first with `pnpm generate-config chatgpt`. Neither test platform is releasable —
  `release.sh` rejects both explicitly and excludes their modules/configs from the
  production wheel (ADR-0004).
- E2E projects: every spec runs as `chromium` (task as the top-level page) and
  `chromium-embedded` (task inside the mono stand-in `tests/harness/host.html`, served
  cross-origin on port 3001 — participants always see the task in mono's iframe). Pick
  one with `--project`. Specs locate elements via the `app` fixture
  (`tests/support/app.ts`), never `page.getBy*` (ADR-0044). The specs listed in
  `standaloneOnly` (`playwright.config.ts`) predate the fixture and run as `chromium` only
  until they are rewritten against `app.ui`.
- Accessibility: axe scans (`tests/a11y*.spec.ts`, embedded project only) compare each
  step to `tests/a11y-baseline/<step>.json`; regenerate with `A11Y_UPDATE_BASELINE=1`
  after an intended change. Component a11y tests are `*.test.tsx` with jest-axe.
  `pnpm harness` serves the stand-in for manual screen-reader testing
  (`http://localhost:3001/?locale=nl`, app on :3000 via `pnpm start`).
- Memory benchmarks: `scripts/benchmarks/` (see its README)

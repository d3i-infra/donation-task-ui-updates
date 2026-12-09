---
status: accepted
date: "2026-12-07"
tags:
    - accessibility
    - feldspar
    - upstream-alignment
source: Accessibility plan, 2026-12-07
category: Fork governance
applies_to:
    - packages/feldspar/**
    - packages/data-collector/src/**
companions:
    - tests/a11y-baseline/**/*.json
    - eslint-suppressions.json
    - packages/data-collector/eslint-suppressions.json
---

# Accessibility fixes live in data-collector, against WCAG 2.2 AA

## Decision

The participant flow targets WCAG 2.2 AA inside the host's iframe. Fixes go in `packages/data-collector/` (texts in `packages/python/`); feldspar is neither patched nor asked for accessibility changes while Eyra replaces it. Gaps in feldspar and the host are recorded, not worked around.

## Guidance

- A gap in a data-collector component is fixed there, measured by the lint rules (ADR-0045), the component axe tests and the embedded axe scans (ADR-0044).
- A gap in a feldspar component stays visible in the baselines (the root `eslint-suppressions.json`, the axe baselines) and in the accessibility plan; don't patch `packages/feldspar/` for it.
- The theme is ours and reaches every component: `index.tsx` loads feldspar's `styles.css` before our `index.css`, so where both define a class, ours wins. The palette (`tailwind.config.js`), font sizes in rem, the focus ring and the reduced-motion rule (`index.css`) are set there once, for feldspar's components too; that is a theme, not a patch, so it stays within this record.
- A standard feldspar prompt a participant must get through (file input, confirm) is shown by data-collector's own accessible component, registered as a prompt factory in `App.tsx`: feldspar tries the factories it is given before its own, so neither feldspar nor Python changes. Keep the texts and look; fix only what keeps it from being accessible.
- Where data-collector renders the same thing with its own component (as the consent page does for tables, buttons and checkboxes), make that one accessible; don't wrap or restyle a feldspar component from outside to hide its gap.
- Host gaps (no iframe `title`, scrolling to the top on a page change, frame policies) stay `host` entries in the axe baselines and go on the host's list; the task does not imitate the host to cover them.
- Assume the iframe: the host sizes the frame from our `resize` message and owns the scroll position; a cross-origin frame may not get focus moves, so a page or step change is also announced in a live region, not by focus alone.
- Revisit this record when the new feldspar is adopted: what it fixes is dropped from the baselines; what it lacks becomes a request then.

## Why

ADR-0002 keeps `packages/feldspar/` a clean mirror of upstream, and asking Eyra for accessibility changes to a version they are replacing spends their time on code without a future. Data-collector is ours and holds nearly everything a participant sees on the consent page, so fixes there land now and carry over as long as it does. Keeping feldspar's and the host's gaps in the baselines keeps them counted: they are the list to check against the new feldspar and to bring to the host, rather than something quietly papered over.

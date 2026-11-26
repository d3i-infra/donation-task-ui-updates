---
status: accepted
date: "2026-11-26"
tags:
    - consent-page
    - visualization
    - config
    - filter
source: Filtering the data through figures (consent page), 2026-11-26
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/table_container.tsx
    - packages/data-collector/src/components/consent_form_viz/filters.ts
    - packages/data-collector/src/components/consent_form_viz/filter_chips.tsx
    - packages/data-collector/src/components/consent_form_viz/search_rows.ts
    - packages/data-collector/src/components/consent_form_viz/visualization_plugin/figure.tsx
    - packages/data-collector/src/components/consent_form_viz/visualization_plugin/figures/**
    - packages/data-collector/src/components/consent_form_viz/visualization_plugin/visualizationDataFunctions/selectionRows.ts
companions:
    - packages/python/port/helpers/port_config_validator.py
    - packages/python/tests/test_visualization_displays_match_typescript.py
    - doc/source/getting_started/visualizations.md
    - tests/filters.spec.ts
---

# Figures filter the table through removable chips of row positions

## Decision

A click in a figure adds a removable chip, held as row positions, that filters the table. The table always shows only the rows passing every filter. Each visualization has two settings: `interactive` (clicks on or off) and `display` (all data with the filter highlighted, or only the filtered rows).

## Guidance

- The search and the chips form one filter bar under the table's description, right above the table: chips beside the search, below it on a phone. A figure's chips share one pill ("Filter from ‘<figure>’:"), each removable on its own, so the bar stays short on a phone. Chips from one figure combine with OR when it shows all data (`"highlight"`: each pick widens the selection) and with AND when it shows only the filtered rows (`"filtered"`: each pick is made within what the figure shows, so it narrows). In a `"filtered"` figure a pick that refines an earlier pick of that figure (every row of the new pick is a row of the earlier one) replaces it in place: 2021, then March 2021, then 11 March leaves one chip, not a chain; the rows shown are the same either way. Chips from different figures, and the typed search, combine with AND. The typed search matches each word separately, anywhere in the row.
- `interactive` defaults to `true`. `display` is `"highlight"` (default: all data, the filtered part highlighted) or `"filtered"` (only the filtered rows, including the figure's own picks). Both apply to every figure type, interactive or not.

- A chip holds row *positions*: indices into the table's `originalBody.rows`, as a `Uint32Array`. Never copy rows or row-id strings per figure or per chip; a figure keeps no row lists of its own.
- A figure whose granularity follows its data (the calendar; a chart's `auto` date axis) has no zoom control of its own: in display `"filtered"` each pick narrows its data, so it zooms in by itself (a year opens as its months, a month as its days, a day as its hours), and removing the pick zooms back out.
- A chip's rows are computed when the participant clicks, in an ephemeral, column-scoped worker (ADR-0032), against the whole non-deleted table, not the figure's filtered input. Otherwise a second pick in the same figure could only narrow the first. A date-grouped chart computes them with the granularity it displays (`auto` resolved).
- A new figure type supplies three things in `visualizationDataFunctions/`: its data, its highlighted part (the same computation over the filtered rows, with the same buckets), and `selectionRows` for one of its values. It also lists its values for the keyboard list.
- Every interactive figure offers the same picks in a list of its values that keyboard and screen-reader users can reach, folded by default and rendered only when open. Its toggle ("Choose from a list") is visually hidden until it has keyboard focus, so mouse and touch users see only the figure; it is never removed. Clicks in the SVG come in addition to that list, never instead of it. A figure drawn with real buttons, such as the calendar (each month, day or hour a labelled toggle button), is its own list.
- The search text and the chips are view state in `TableContainer`. Layouts never own them (ADR-0047), and they never enter `serializeConsentData()` (ADR-0031).
- "Delete N shown rows" deletes exactly the rows shown after every filter, then clears the search and the chips. Figures have no delete action of their own. This is the participant's own deletion, the one reduction ADR-0031 allows.
- The `display` names live in `zVisualizationDisplay` (`visualization_plugin/types.ts`) and `VISUALIZATION_DISPLAYS` (`port_config_validator.py`); `test_visualization_displays_match_typescript.py` keeps them equal. The validator rejects an unknown `display` or a non-boolean `interactive`. The front end falls back to the defaults with a logged error, so a participant is never blocked.

## Why

Researchers will set up figures in an online configurator. Two closed settings with defaults fit a generated form and work for every figure type, current and future. A chip says where each part of a filter came from, which free text in the search box (the earlier ChatGPT approach, with its `DATE:` terms) could not. Positions computed on click keep no standing memory per figure, unlike the per-bucket row-id lists the charts used to build. A 65k-row table filters through masks of 65 kB and chips of 4 bytes per row (ADR-0034).

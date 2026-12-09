---
status: accepted
date: "2026-11-27"
tags:
    - consent-page
    - mobile
    - config
source: Optimising the consent page for phones, 2026-11-27
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/views/table_cards.tsx
    - packages/data-collector/src/components/consent_form_viz/views/card_summary.ts
    - packages/data-collector/src/components/consent_form_viz/views/table.tsx
    - packages/data-collector/src/index.css
companions:
    - packages/python/port/helpers/port_config_validator.py
    - packages/python/port/api/d3i_props.py
    - tests/table.spec.ts
    - doc/source/getting_started/visualizations.md
---

# On phones a table's rows are an accordion of cards

## Decision

On a phone a consent table shows its rows as an accordion of cards, folded to a title and a second line, when its config asks with `phone_view: "cards"`; without `phone_view` a phone shows the table's `view`, the table included. The summary columns follow a default rule, and a table can name its own with `summary_columns`.

## Guidance

- Until 2026-12-03 every table switched to cards below 640 px; since then a config chooses, per table, and `view: "cards"` shows the cards on every screen (ADR-0052).
- The switch is `PHONE_QUERY` (`use_media_query.ts`, max-width 639.98 px): `table_container.tsx` shows `phone_view` there when the config gives one, else `view`. The cards view is the table with its `cards` flag, so both render the same page of rows, with the same footer, Undo, "Delete all N shown" and paging. The validator checks `phone_view` like `view`.
- One card is open at a time, like the table's expanded row. The summary is the toggle (`aria-expanded`); the bin stays outside it, in the card's corner, so a row can be deleted folded. A long value in an open card shows three lines and "Read more", keeping its own line breaks; the title of an open card shows six lines, then "Read more". The cards view (ADR-0052) uses these cards at every width.
- Default summary (`card_summary.ts`): the first column that is not a declared date as the title, the first declared date column (ADR-0043) as the second line, or else the next column. `summary_columns` takes one or two of the table's own headers; the validator rejects any other, and the front end falls back to the default with a logged error.
- On a phone the page has a 12 px gutter (`index.css`) and a table's card runs to the screen edges, with its figures flat inside it. Mono's frame has no side padding below 1024 px (`Systems.Feldspar.AppView`), so the task has the full screen width. Since feldspar's styles.css loads before ours (ADR-0059), a phone override no longer needs to be marked important; older ones still are.

## Why

At 375 px a table showed two or three of its columns, cut its values off and gave no sign that it scrolled sideways; full cards showed every field but made a page of rows about three screens long. Folded cards keep a page about as short as the table while every value stays readable on demand. Researchers know which two fields identify a row, so the configurator can offer the choice from the table's own columns, and the date rule gives a sensible default for every extractor with no configuration.

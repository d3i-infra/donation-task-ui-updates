---
status: accepted
date: "2026-12-03"
tags:
    - consent-page
    - visualization
    - config
source: Cards view design, 2026-12-03
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/views/cards.tsx
    - packages/data-collector/src/components/consent_form_viz/views/table_cards.tsx
companions:
    - packages/data-collector/src/components/consent_form_viz/views/table.tsx
    - packages/data-collector/src/components/consent_form_viz/views/card_summary.ts
    - packages/python/port/api/d3i_props.py
    - tests/cards.spec.ts
    - doc/source/getting_started/visualizations.md
---

# The cards view shows a table with many columns as one list of cards at every width

## Decision

A table with `view: "cards"` shows its rows as the phone's accordion of cards (ADR-0049) at every width, for tables with many columns, where a table squeezes the columns or scrolls sideways. A folded card shows one column and its date; opening it shows every other field. It is one list, never a grid.

## Guidance

- The view is the table with its `cards` flag (`cards.tsx` renders `Table` with `cards`): search, the filters, deletion, Undo, "Delete all N shown", the footer and paging are the table's. Below 640 px it shows the cards as on a phone, seven to a page; wider, ten. Configs usually set it for phones only (`phone_view: "cards"`, ADR-0049); `view: "cards"` sets it for every screen.
- The folded card's columns are the table's summary columns (`card_summary.ts`, ADR-0049: `summary_columns`, or the first non-date column and the first declared date column).
- Wider than a phone, and when the second summary column is a declared date, a folded card is one line (`TableCards` `wide`): the title cut at the end of the line, the date in a column on the right, under a heading row naming both columns. A second summary column that is not a date goes under the title as on a phone, since only a date fits the narrow column.
- Opened, the other fields are label beside value, as on the phone. A long value is cut with "Read more", which opens it in full over the table: after six lines wider than a phone (the table's open row), three on a phone. The title, cut while folded, shows up to six lines when open, then "Read more", on any screen. Values keep their own line breaks.

## Why

A grid of two or three cards was tried in a mock-up and dropped: cards side by side read as related, and an open card either left gaps beside it or pushed a panel between the rows. What the phone cards solve also holds on a wide screen for a table with many columns: one identifying column and the date per row keep a page short and scannable, and every field is a click away, while a table of nine columns cuts each of them off. One line per row keeps the dates aligned like a table column; two lines showed more of a long title but made the rows uneven. The opened title was shown in full before, so one long message could push the page several screens down.

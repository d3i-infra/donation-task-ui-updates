---
status: accepted
date: "2026-12-02"
tags:
    - consent-page
    - visualization
    - config
source: Timeline view design, 2026-12-02
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/views/timeline.tsx
    - packages/data-collector/src/components/consent_form_viz/views/timeline_nav.tsx
    - packages/data-collector/src/components/consent_form_viz/views/timeline_index.ts
companions:
    - packages/python/port/helpers/port_config_validator.py
    - packages/python/port/api/d3i_props.py
    - tests/timeline.spec.ts
    - doc/source/getting_started/visualizations.md
    - packages/data-collector/src/components/consent_form_viz/views/table_cards.tsx
---

# The timeline view navigates a table's rows by year, month and day

## Decision

A table with `view: "timeline"` shows its rows by its first declared date column: Year, Month and Day blocks pick a day or a whole month, whose rows are listed below as cards, newest first. The same buttons navigate and show where rows are: each holds its row count in brackets, greyed out at none.

## Guidance

- The column is the first in `date_columns` order of the table's headers (`timeline_index.ts` `timelineDateColumn`), read through `wallClockColumn` (ADR-0043) once per table and looked up per row by reference. The validator rejects `view: "timeline"` without `date_columns`; the front end then shows the table with a logged error.
- Counts follow the filters (ADR-0048): the search and the figures' chips change the numbers, and years, months and days without matches are greyed out, so no separate list of matches is needed. The years listed are those with rows after deletions, so they do not move while the participant searches.
- Rows whose date is empty or unreadable are under a "No date (n)" button after the years, so the view shows every row (ADR-0050).
- It opens on the newest day; a picked year opens on its newest month and day, a month on its newest day. When a search or a deletion empties the place shown, it moves to the newest one with rows (`settle`). Clicking the picked day again lists the whole month grouped by day (a picked year or month stays picked: there is no view of a whole year); ‹ › step to the day (or month) with rows before or after, across months and years.
- Years, months and days are shaded by their row count in a narrow range of four pale blues with dark text, pale yellows while a search is on (the search's colour), so the shades show where the rows or the matches are. A picked one keeps its shade, since a different one would misstate its row count, and is drawn 5% larger with a ring around it, a white gap and then a thick deep, saturated blue (#0B33D9) or, while searching, amber (#D17A00), as date pickers mark a pick, the only strong colour in the blocks, and the heaviest font where the others are medium weight. On a wider screen Year and Month sit left of Day; below 640 px (`PHONE_QUERY`) the blocks stack and the years and months are each one row to swipe, the picked one scrolled into view.
- The listed rows are the phone's cards (`table_cards.tsx`, ADR-0049) with the clock time in front of the title: one open at a time across the day groups, the bin in the corner, every other field on unfolding. Under them the table's row count reads "4 rows for this day out of 11 in total" ("1 row", "for this month", "without a date"). Paging, Undo and "Delete all N shown" are the table's.

## Why

Paging a table by date, or a month at a time with a "Jump to" list, was slow to navigate, and a list of matching months as chips grew too long for a common word. Years, then months, then days reach any day in three clicks, and putting the counts on those same buttons makes them the overview of where the rows or the matches are. A separate calendar explorer would have been the same view with or without the calendar, so the two are one.

---
status: accepted
date: "2026-12-04"
tags:
    - consent-page
    - visualization
    - config
source: Designed with the researchers, 2026-12-04; the column type vocabulary is provisional until the extractor redesign settles it
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/visualizations/figures/tiles.tsx
    - packages/data-collector/src/components/consent_form_viz/visualizations/visualizationDataFunctions/prepareTilesData.ts
    - packages/python/port/helpers/tiles_config.py
companions:
    - packages/data-collector/src/components/consent_form_viz/visualizations/visualizationDataFunctions/prepareTilesData.test.ts
    - packages/python/tests/test_tiles_config.py
    - packages/data-collector/src/components/consent_form_viz/visualizations/types.ts
    - doc/source/getting_started/visualizations.md
---

# Tiles show statistics of the whole table, defined by column type

## Decision

A tile shows one statistic of a table in large type. Statistics are defined by the type of the column they read (`column_types`, dates in `date_columns`), never by platform; the config binds them to columns. Tiles follow deletions, not the search or the chips: they describe what will be donated.

## Guidance

- **Statistics** (`TILE_STATISTICS`, types.ts; the column types each accepts in `tiles_config.py`): `rows`; `distinct` and `per_value` (median, mean, max or min rows per value) on an identifier or category; `most_common` (its value, count or share) on an identifier, category or a date grouped by year, month, day, hour, weekday or month of the year; `share` of a category value; `share_true` on a boolean; `share_nonempty` on a list or text; `earliest` and `latest` on a date; `top_word` (the word cloud's words without its stopwords) on text; `number` (sum, median, mean, max, min) on a number. A new statistic is added for a column type, never for a platform, to both lists (a test pins their names).
- **A tile** names its statistics (`stats`, each one value) and fills them into its `value` (default: the first statistic) and `detail` templates by name, as "in {conversations} conversations"; an optional `where` keeps the rows whose identifier, category or boolean column is one of the given values. Platform knowledge lives only there and in the column bindings.
- **Checked at config time:** the validator rejects a statistic on a column of another type, an undeclared column, an unknown colour or a template slot that names no statistic. The front end computes without knowing types (`prepareTilesData.ts`) and shows a dash for a statistic with no value.
- **Computed** in the figures' ephemeral worker over the projected columns (ADR-0032), again after each deletion or undo; one value per statistic, formatted in the participant's language when shown; dates through `wallClockColumn` (ADR-0043).
- **Look:** nine fixed colours (`TILE_COLORS`), a tile's own by name or taken in order; an icon is a Lucide name (`icons/lucideIcons.ts`, shared with the ChatGPT explorer). On a phone two tiles share a line without their icons. A tap or click on the tile or its "i" turns it over: the explanation takes the place of the statistic, anchored to the tile (ADR-0046), and Escape or another tap turns it back. A tile's statistic is text, so it needs no separate text alternative.
- **The type vocabulary** (`COLUMN_TYPES`: identifier, category, text, number, boolean, list, date) is provisional: it will follow the vocabulary of the extractor redesign, which the online task builder will also use.

## Why

Researchers want headline numbers that make a donation tangible, and the task builder will offer them for any table of any platform. Tying statistics to column types, not to platforms, makes each one reusable wherever a column of that type exists and lets the builder offer only the statistics that fit a column. Basing them on the rows left after deletions keeps them about what is donated, while leaving the search out keeps them a stable summary of the whole table.

---
status: accepted
date: "2026-11-27"
tags:
    - consent-page
    - visualization
    - donation
    - config
source: Two categories of visualization, 2026-11-27
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/**
priority: invariant
companions:
    - doc/source/getting_started/visualizations.md
    - packages/python/port/helpers/port_config_validator.py
---

# A visualization either presents the donated data faithfully or gives insight; both are accessible

## Decision

Every visualization is either a view, which presents the data that will be donated faithfully and accessibly, or an insight visualization, which shows aggregates, parts or interpretations and must be accessible but need not be complete. The data object up for donation is separate from every presentation of it.

## Guidance

- **Views** present the donated data: the table and its phone cards, the cards view (ADR-0052) for tables with many columns, and the timeline (ADR-0051), which is also the calendar explorer: it navigates the rows themselves by date, unlike the calendar figure; the ChatGPT conversation explorer (ADR-0054); and possibly later a network graph (e.g. follower and following connections). A view must show every donated row and column, at least on demand (unfolding a card, "Read more", paging), and exactly the rows the filters leave, with what the filters leave said (row count, filter pills). A view whose rows belong together, as messages in a conversation, may show the rows the filters leave within that context, marked, rather than alone.
- **Faithful** is left to the view's designer, within this description: a view may show a reading of a value instead of the raw export (a formatted timestamp, decoded HTML entities, a long value cut off with a way to read it in full), and may restructure the rows to make what matters clearer (the conversation explorer groups messages into conversations), as long as the participant can see what each donated row holds. It never hides a donated row or column, and never shows something that is not donated as if it were.
- **Insight visualizations** (charts, the word cloud, the calendar figure, tiles: ADR-0058) may show a part of the data, aggregates or interpretations, and may serve entertainment more than accuracy. They never change what is donated; their filtering of a view is view state (ADR-0048).
- **Accessibility applies to both:** a text alternative generated from the data, every interaction reachable by keyboard and screen reader, and the target-size and contrast rules.
- **When donation is allowed,** every donated table has a view. Where a flow does not donate (communication, insights, education), a table may be shown through insight visualizations only.
- **Deleting in a view** removes rows of the donated table: deleting a message removes its row, deleting a conversation all of its rows. Views whose items do not map onto rows this simply (e.g. an edge between two rows in a network) need their own decision.
- **Config and code follow the split:** a table's view is its config's `view`, on a phone its `phone_view` when given (a name from `TABLE_VIEW_NAMES` in `views/view_names.ts` and `TABLE_VIEWS` in `d3i_props.py`, kept equal by a test; absent or unknown shows the table), set apart from its insight visualizations (`visualizations`). A view is a component in the `tableViews` registry (`views/index.ts`) taking the same props as the table, and the code lives in two subfolders of `consent_form_viz/`: `views/` and `visualizations/`. The data object (the tables, deletions and the donation in `ConsentFormViz`) belongs to neither (ADR-0031, ADR-0047).
- A third category, gathering the participant's input on items of their own data (e.g. whether they trust an assistant's answer shown from their chat history), is planned and is not covered here.

## Why

A participant decides whether to donate by looking at the consent page, so whatever presents the donated data must not mislead about what leaves their device, while figures that make the data engaging or insightful should not be held to that bar. Naming the two categories gives every new presentation (conversation explorer, timeline, network) a clear test, lets the configurator offer views and insight visualizations as different kinds of choice, and keeps the data object that is donated separate from how it is shown. The faithfulness line cannot be a mechanical check: restructuring, as the conversation explorer does, can serve the participant's decision better than the raw rows, so the rule describes what a view may and may not do and leaves the design within it.

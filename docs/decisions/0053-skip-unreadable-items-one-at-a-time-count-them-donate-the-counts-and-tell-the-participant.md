---
status: accepted
date: "2026-12-03"
tags:
    - extraction
    - donation
    - error-handling
source: Ported from the LISS 2026 ChatGPT study, where it answered an Eyra code review finding (2026-11)
category: Extraction
applies_to:
    - packages/python/port/platforms/**/*.py
    - packages/python/port/helpers/table_extractor.py
    - packages/python/port/helpers/flow_builder.py
    - packages/data-collector/src/components/consent_form_viz/serialized_table.ts
companions:
    - packages/python/port/helpers/port_helpers.py
    - packages/python/port/api/d3i_props.py
    - packages/data-collector/src/components/consent_form_viz/table_container.tsx
    - packages/data-collector/src/components/consent_form_viz/parse_table.ts
    - packages/python/tests/test_chatgpt_malformed.py
    - doc/source/architecture/08-rendering.md
---

# Skip unreadable items one at a time, count them, donate the counts and tell the participant

## Decision

An extractor skips only the smallest unit it cannot read (a file part, a conversation, a message) and counts it under a `ph.SKIPPED_*` key. Each donated table carries its extractor's error counts as `"extraction errors"`, beside `"deleted row count"`, and the table tells the participant what was left out of it, under its description, before review.

## Guidance

- Never wrap a whole extraction loop in one `try/except`: one unexpected value must not empty the table. Catch per item, log the exception's type name only, count, carry on (`chatgpt.py` `conversations_to_df`, `conversation_rows`).
- Missing or `null` text is not an error: it gives an empty cell. Count a skip only when an item cannot be read at all. A structural node (ChatGPT's root, whose `message` is null) is not an item.
- `run_extraction` gives each table the counter delta around its own extractor (`PropsUIPromptConsentFormTableViz.extraction_errors`); `result.errors` keeps the total for the PII-free host log.
- The donated `"extraction errors"` object is always present (`{}` when none), so parsers can rely on it (`serialized_table.ts`). It holds counts by key only, never exception or participant text (ADR-0022, ADR-0023).
- The notice (`ph.omitted_data_notice`, which `FlowBuilder` sets as each table's `notice` from that table's counts; `table_container.tsx` shows it under the table's description, as it is about that table's extractor) names only skipped data: files or parts, conversations, messages. Other counts, such as `TimestampParseError`, leave nothing out; they are donated but not shown.
- A new kind of skipped unit gets its own `SKIPPED_*` key and label in `port_helpers.py`, in every UI locale.
- Zero tables with extraction errors is still an extraction failure, not "no data" (ADR-0019).

## Why

A single malformed message emptied the whole ChatGPT table, so a participant could not donate otherwise valid data. Skipping silently would make the donation incomplete without anyone knowing: the participant must know before consenting, and the researcher needs the counts to interpret the data, as with the rows a participant deletes.

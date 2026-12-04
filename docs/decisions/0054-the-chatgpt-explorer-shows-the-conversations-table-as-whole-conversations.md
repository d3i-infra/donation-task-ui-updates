---
status: accepted
date: "2026-12-03"
tags:
    - consent-page
    - visualization
    - chatgpt
source: Ported from the LISS 2026 ChatGPT study's conversation viewer, 2026-12-03
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/views/chatgpt_explorer/**
companions:
    - packages/python/port/platforms/chatgpt.py
    - packages/data-collector/src/components/consent_form_viz/deleted_rows.ts
    - packages/data-collector/src/components/consent_form_viz/table_container.tsx
    - packages/python/tests/test_chatgpt_explorer_columns_match_typescript.py
    - tests/chatgpt.spec.ts
    - tests/build_chatgpt_zip.py
    - doc/source/getting_started/visualizations.md
---

# The ChatGPT explorer shows the conversations table as whole conversations

## Decision

ChatGPT's conversations table can be shown in the `chatgpt_explorer` view: a list of conversations beside the open one's messages, as ChatGPT shows them. It is specific to ChatGPT. The table container's search and the figures' chips pick which conversations it lists, and each is shown whole, its matching messages marked, never a message out of its context.

## Guidance

- It is a view (ADR-0050): every donated row is shown, restructured into conversations. A hidden branch, thoughts, a reasoning recap and an unread content type each stay visible and labelled; a reference or widget it cannot render shows as a chip with its data (ADR-0055).
- It reads the columns `conversations_to_df` writes, by name (`CHATGPT_COLUMNS` in `conversation_data.ts`, pinned by a Python test). A table without them is shown as the table. Generalising to other chat platforms waits until their exports are known.
- Conversations are grouped by `conversation id`, not title, and listed newest first; messages follow the reply chain, the shown branch first.
- Deleting a message leaves a placeholder that restores it (`handleRestore`, `deleted_rows.ts`); deleting a conversation removes its remaining rows, which the footer's Undo brings back. Only this view restores single rows for now.
- It keeps its own breakpoints (one panel below 1000 px, a third panel from 1500 px) inside a box of fixed height, never sized by the viewport, since the page may be an iframe its host resizes. `phone_view` can still give phones another view.
- Times are the time column's display (cell_display.ts); any other date goes through `interpretTimestamp` (ADR-0043).
- The search box stays outside, above the view, as for every view.

## Why

A participant judges a chat donation by its conversations, not by rows of messages: the explorer shows what they said and got back as they saw it, with the parts ChatGPT kept but did not show marked. Showing a conversation whole keeps a match understandable, and keeping the search outside keeps every view the same to use.

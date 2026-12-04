---
status: proposed
date: "2026-12-03"
tags:
    - chatgpt
    - future-work
source: Ported from the LISS 2026 ChatGPT study, 2026-12-03
category: Extraction
applies_to:
    - packages/python/port/platforms/chatgpt.py
    - packages/data-collector/src/components/consent_form_viz/views/chatgpt_explorer/chat_conversation.tsx
companions:
    - packages/data-collector/src/components/consent_form_viz/views/chatgpt_explorer/genuiMarkup.ts
---

# Donating the places behind GPT-6 map references

## Decision

Open, to decide after more testing: whether the ChatGPT extractor should donate the resolved places of GPT-6 maps, which the export keeps in `metadata.view_state.widgets`. For now it does not.

## Guidance

- A GPT-6 `<MapWidgetV2>` lists its points either written out (name, address, sometimes an emoji icon) or as a reference to a search result (`{"ref":"turn731164business10"}`). The explorer names the written-out ones and counts the references ("Places whose name is not in your data: N"); see `resolveLayoutMap` in `chat_conversation.tsx`.
- For some maps the export resolves those references in the message's `metadata.view_state.widgets["<message id>:<n>"].points`: name, address, category, coordinates, provider and `refs` linking each point to its reference. Seen for one of three maps in a sample export; the other two had empty points there. In the December 2026 export these widgets are stored compressed (`__compressed`, `__encoding`).
- Donating them adds a column (or field) to the extraction, so it needs the study's consent and data-management review, like any new donated field. The places are the same kind of data as the older models' map references, already donated in `content references`.
- If adopted: extract only the map points (not the whole `view_state`), match them to the markup's references through `refs` (`turn_index` + `ref_type` + `ref_index`), and keep counting the references that stay unresolved. Never guess a place for an unresolved reference.

## Why

Participants see a map card that counts places without naming them, while the same places are often named in the answer's text. Donating the resolved points would show them exactly what the map showed, but it changes what is donated.

---
status: accepted
date: "2026-10-12"
tags:
    - consent-page
    - layout
    - config
source: Consent-page layouts (compact, page-by-page, small screens), 2026-10-12
category: UI
applies_to:
    - packages/data-collector/src/components/consent_form_viz/layouts/**
    - packages/data-collector/src/components/consent_form_viz/consent_form_viz.tsx
companions:
    - packages/python/port/api/d3i_props.py
    - packages/python/tests/test_consent_layouts_match_typescript.py
    - tests/layouts.spec.ts
---

# Consent-page layouts present the tables, never own them

## Decision

The consent page is one prompt shown through a layout chosen by the platform (`platform_info.consent_layout`): `single_page` (default), `compact` or `paged`, with a separate layout for small screens. A layout only presents the tables; the tables, deletions and the donation stay in `ConsentFormViz`, so every layout donates the same data.

## Guidance

- A layout is a component taking `ConsentLayoutProps` (`layouts/types.ts`). To add one: the component, its name in `CONSENT_LAYOUT_NAMES` (`layouts/layout_names.ts`) and `CONSENT_LAYOUTS` (`d3i_props.py`), and an entry in `consentLayouts` (`layouts/index.ts`). The `Record` type makes a missing entry a compile error, and `test_consent_layouts_match_typescript.py` keeps the two name lists equal.
- Layouts never serialize, filter or reorder the `tables` state. A layout may sort or hide tables for display only (ADR-0031); `compact` sorts alphabetically, so a specific table is easy to find.
- A layout that hides tables must say that sharing covers all of them (`shareAll` in `shared_texts.ts`) and how many there are.
- Texts more than one layout uses live in `layouts/shared_texts.ts`, written once in all five locales; a layout keeps only its own wording.
- Paging and multi-step flows stay inside this one prompt. Going back, undo and a running summary are layout state, not Python round trips: no change to the generator protocol (ADR-0011) or the donation path (ADR-0033).
- `paged` shows one table per step in config order, then a review step with the donate buttons. Next is the only way forward, so no table can be skipped; a header shows "Step i of n" with the table's title and a progress bar (it must work for any number of tables), and previous/next sit above and below the table. Undo stays on each table's own page, as in every layout; the review shows rows shared and deleted per table and links back to the table, but changes nothing itself.
- Config: `"consent_layout": "<name>"` (every screen) or `{"default": "<name>", "small_screen": "<name>"}`. Small screen means a frame narrower than 640 px, checked once when the consent page opens; the layout then stays fixed. The validator rejects unknown names; the front end falls back to `single_page` with a logged error instead of blocking a participant.
- Dev builds accept `?consent_layout=<name>` to preview a layout; production ignores it.

## Why

Researchers will pick the consent page's presentation in an online configuration tool, with more layouts to come, possibly a different one on phones. Keeping one prompt and one data owner means a new layout is a presentation component and a name, not a new flow: the donation, deletions and their guarantees (ADR-0031, ADR-0033) cannot drift between layouts, and shared texts are translated once. Choosing by frame width rather than device type follows the space the task actually has inside the host's iframe; deciding once avoids losing the participant's place when a phone rotates.

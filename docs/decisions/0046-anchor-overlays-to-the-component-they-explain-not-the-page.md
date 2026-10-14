---
status: accepted
date: "2026-10-12"
tags:
    - accessibility
    - iframe
    - consent-page
source: Help overlays on the consent page, 2026-10-12
category: UI
applies_to:
    - packages/data-collector/src/components/**/*.tsx
companions:
    - packages/data-collector/src/components/consent_form_viz/overlay_panel.tsx
    - packages/data-collector/src/components/consent_form_viz/help_overlay.tsx
    - packages/data-collector/src/components/consent_form_viz/help_texts.ts
    - tests/help.spec.ts
---

# Anchor overlays to the component they explain, not the page

## Decision

An overlay in the task (help, details, explanations) is laid over the component it belongs to, never over the page: it opens where the participant just clicked. On the consent page this is `useOverlayPanel` in `overlay_panel.tsx` (help: `useHelp` in `help_overlay.tsx`; full cell values: `table.tsx`); reuse it rather than building another overlay.

## Guidance

- Don't use `position: fixed`, viewport-centred or page-level modals. The host sizes the iframe to its content and owns the scrolling, so the frame's viewport is the whole task and the part the participant can see is unknown; a page-level dialog can open out of view.
- Put `OVERLAY_STACK` on the component, `OVERLAY_CONTENT` on its content and the panel beside it. A component with a fixed size (a figure) uses `fit: 'scroll'`: the panel is capped at the component's height and its text scrolls under a sticky title and Close, so opening help never changes the layout. Others use the default `fit: 'grow'`: the panel shares the content's grid cell, so a long text grows the component (the frame's resize message follows automatically) instead of being clipped. Never let a panel overflow its component.
- A panel opened from a title (help) opens at the top of the component. One opened from further down (a table row's full value) uses `align: 'opener'`: it opens level with that row, moved up only as far as needed to stay inside the component.
- While open: the content underneath is `inert`, focus moves into the panel (`role="dialog"`, non-modal, labelled by the component's title), and Escape, Close or a backdrop click closes it and returns focus to the button. Only one panel is open at a time: opening another closes it, and a click anywhere outside the panel closes it without moving focus (the participant's click decides where focus goes). Focus moves use `preventScroll`: the host scrolls the frame.
- The opening button carries `aria-expanded`/`aria-controls`, and its name includes the component's title so several buttons on one page stay distinguishable.
- Help texts: a localized default per component kind in `help_texts.ts`; a platform overrides it per table (`help` on the table config / `PropsUIPromptConsentFormTableViz`) or per visualization (`help` in the visualization dict). The config validator checks both like any other text bundle.

## Why

Participants only see the task inside mono's iframe. A modal centred on the frame lands somewhere in a page the host may have scrolled anywhere, and it cannot make the host page inert either, so Tab escapes behind it. Anchoring the overlay to the component keeps it in view by construction, and scoping inertness to that component keeps focus handling entirely inside our own DOM, which works cross-origin. The cost: an overlay covers only its own component, so content that needs more room than the component offers either scrolls inside it or grows it, rather than floating above the page.

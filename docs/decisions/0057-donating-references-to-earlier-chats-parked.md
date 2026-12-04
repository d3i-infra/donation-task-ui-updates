---
status: proposed
date: "2026-12-03"
tags:
    - chatgpt
    - future-work
    - privacy
source: Ported from the LISS 2026 ChatGPT study, 2026-12-03
category: Extraction
applies_to:
    - packages/python/port/platforms/chatgpt.py
    - packages/data-collector/src/components/consent_form_viz/views/chatgpt_explorer/chat_conversation.tsx
    - packages/data-collector/src/components/consent_form_viz/views/chatgpt_explorer/genuiMarkup.ts
---

# Donating references to earlier chats (parked)

## Decision

Open, for future development: references to the participant's earlier chats (ChatGPT's "Past chat" sources, a GPT-6 `<MemoryCite>`) are not donated for now. A working implementation is parked on the branch `park/memory-references` of the LISS 2026 ChatGPT repository.

## Guidance

- The export keeps them per message in `metadata.conversation_context_citation_metadata`: the earlier chat's title, link, date and the user's first question in it.
- The extractor does not read them, and `genuiMarkup` drops `<MemoryCite>` from the text, so nothing about earlier chats reaches the consent page or the donation.
- The parked branch adds a `memory references` column, shows those chats as a "Memory" section in an answer's sources (as in ChatGPT's own), and lets a `<MemoryCite>` open them. Expect to port it rather than merge it.
- Before adopting it, solve the problem below, for example by leaving out references to conversations the participant removed from the donation, and explain the remaining case on the consent page.

## Why

A reference to an earlier chat lives inside a later conversation. If a participant removes a conversation from their donation, its title and first question could still reach the researchers through a later conversation that refers to it. That is unclear to participants and hard to prevent automatically.

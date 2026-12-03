#!/usr/bin/env python3
"""Build tests/chatgpt.zip: a fictive ChatGPT export for the ChatGPT explorer's tests.

Every conversation, name and link here is invented (ADR-0014). The structure follows the
December 2026 export format: two conversations parts, mapping nodes with only ``id``,
``message`` and ``parent``, GPT-5 answers whose reference markers (U+E200 keyword U+E202
params U+E201) are backed by ``metadata.content_references``, and GPT-6 answers written in
its layout markup (``<row>``, ``<Cite/>``, ``<Entity/>``, ...). It covers the content types,
reference types and markup tags seen in a real export, plus the cases the extractor must
handle: a regenerated reply on a hidden branch, two conversations with the same title, a
content type the extractor does not read, and items it cannot read at all.

Run from the repository root:

    python3 tests/build_chatgpt_zip.py
"""

import json
import zipfile
from datetime import datetime, timezone
from pathlib import Path

OUT = Path(__file__).with_name("chatgpt.zip")


def m(*fields: str) -> str:
    """A reference marker as ChatGPT writes it into a message's text."""
    return "" + "".join(fields) + ""


def epoch(text: str) -> float:
    return datetime.fromisoformat(text).replace(tzinfo=timezone.utc).timestamp()


class Conversation:
    """A conversation built message by message, each the child of the one before by default."""

    def __init__(self, cid: str, title: str, start: str, model: str):
        self.cid, self.title, self.model = cid, title, model
        self.time = epoch(start)
        self.mapping: dict = {"client-created-root": {"id": "client-created-root", "message": None, "parent": None}}
        self.last = "client-created-root"
        self.current = self.last

    def add(self, nid: str, role: str, content: dict, *, parent: str | None = None, metadata: dict | None = None,
            shown: bool = True, seconds: float = 20) -> str:
        self.time += seconds
        meta = dict(metadata or {})
        if role == "assistant":
            meta.setdefault("model_slug", self.model)
            meta.setdefault("resolved_model_slug", self.model)
        parent = parent or self.last
        self.mapping[nid] = {
            "id": nid,
            "message": {"id": nid, "author": {"role": role}, "create_time": self.time, "content": content, "metadata": meta},
            "parent": parent,
        }
        if shown:
            self.last = self.current = nid
        return nid

    def export(self) -> dict:
        return {
            "title": self.title, "create_time": self.time - 600, "update_time": self.time,
            "mapping": self.mapping, "current_node": self.current, "conversation_id": self.cid, "id": self.cid,
            "default_model_slug": self.model, "is_archived": False, "is_starred": None,
        }


def text(*parts: str) -> dict:
    return {"content_type": "text", "parts": list(parts)}


def thoughts(*summaries: str) -> dict:
    return {"content_type": "thoughts", "source_analysis_msg_id": "fictive",
            "thoughts": [{"summary": s, "content": "", "chunks": [], "finished": True} for s in summaries]}


def recap(seconds: int) -> dict:
    return {"content_type": "reasoning_recap", "content": f"Thought for {seconds}s"}


def webpage(title: str, site: str, refs: list[tuple[int, str, int]], snippet: str) -> dict:
    return {
        "type": "grouped_webpages", "alt": f"([{site}](https://{site}/))", "prefix": None, "prompt_text": None,
        "fallback_items": None,
        "items": [{
            "title": title, "url": f"https://{site}/{title.lower().replace(' ', '-')}", "attribution": site,
            "snippet": snippet, "pub_date": epoch("2025-02-01T09:00:00"), "attributions": None,
            "attribution_segments": None, "hue": None, "supporting_websites": [],
            "refs": [{"turn_index": t, "ref_type": kind, "ref_index": i} for t, kind, i in refs],
        }],
    }


def search_groups(*sites: tuple[str, list[str]]) -> list[dict]:
    return [{"domain": site, "entries": [
        {"url": f"https://{site}/{t.lower().replace(' ', '-')}", "title": t, "snippet": f"Fictive snippet about {t.lower()}.", "attribution": site}
        for t in titles]} for site, titles in sites]


# --- 1. GPT-5: citations, an entity, links, images, a video, footnote and follow-up; a hidden regenerated reply.
def sourdough() -> dict:
    c = Conversation("c0000001-0000-4000-8000-000000000001", "Sourdough starter on holiday", "2025-03-14T08:12:00", "gpt-5-5")
    c.add("s1-u1", "user", text("How do I keep my sourdough starter alive while I am away for two weeks?"))
    c.add("s1-t1", "assistant", thoughts("Considering fridge storage", "Checking feeding ratios"), seconds=4)
    c.add("s1-r1", "assistant", recap(6), seconds=2)
    answer = (
        "Feed it, let it rise for an hour, then keep it in the fridge "
        + m("cite", "turn0search0") + ". A stiffer starter with more "
        + m("entity", '["food","rye flour","baking ingredient"]')
        + " lasts longer " + m("cite", "turn0search2", "turn0news1") + ".\n\n"
        + "1. Feed 1:5:5 the evening before you leave.\n2. Refrigerate in a jar with a loose lid.\n"
        + "3. When back, discard most and feed twice a day.\n\n"
        + m("image_group", '{"query":["sourdough starter jar","bubbly starter"]}') + "\n\n"
        + "A short demonstration: " + m("video", "Reviving a cold starter", "turn0video0") + "\n\n"
        + "More at " + m("url", "the baking forum", "turn0search3") + "."
    )
    c.add("s1-a1", "assistant", text(answer), seconds=8, metadata={
        "content_references": [
            webpage("Storing a starter", "bread.example.org", [(0, "search", 0)], "Keep a fed starter in the fridge for up to three weeks."),
            {"type": "entity", "name": "rye flour", "alt": "rye flour", "prompt_text": "rye flour", "id": "fictive-entity-1",
             "extra_params": {"disambiguation": "baking ingredient"}, "entity_data": None, "entity_index": None,
             "metadata": None, "notes": None, "prefix": None},
            webpage("Stiff starters", "bakers.example.com", [(0, "search", 2), (0, "news", 1)], "A lower hydration slows fermentation."),
            {"type": "image_group", "alt": "Images of a starter", "prefix": None, "prompt_text": None, "images": [
                {"image_search_query": q, "image_search_system": None, "image_ref_id": None, "image_result": {
                    "title": q, "url": "https://images.example.org/" + q.replace(" ", "-"),
                    "content_url": "https://images.example.org/full.jpg", "thumbnail_url": "https://images.example.org/thumb.jpg",
                    "content_size": {"width": 800, "height": 600}, "thumbnail_size": {"width": 200, "height": 150}}}
                for q in ("sourdough starter jar", "bubbly starter")]},
            {"type": "alt_text", "alt": "[Reviving a cold starter](https://video.example.org/watch?v=fictive01)",
             "prompt_text": "Reviving a cold starter", "prefix": None, "render_as": None},
            {"type": "url", "title": "The baking forum", "alt": "[the baking forum](https://forum.example.net/starters)",
             "logo": None, "prefix": None, "prompt_text": None},
            {"type": "sources_footnote", "alt": "", "has_images": False, "prefix": None, "prompt_text": None, "sources": [
                {"title": "Storing a starter", "url": "https://bread.example.org/storing-a-starter", "attribution": "bread.example.org"},
                {"title": "Stiff starters", "url": "https://bakers.example.com/stiff-starters", "attribution": "bakers.example.com"}]},
            {"type": "followup_a", "alt": "Shall I write a feeding schedule?", "prompt_text": "Write a feeding schedule for after the holiday."},
        ],
        "search_result_groups": search_groups(("bread.example.org", ["Storing a starter"]), ("bakers.example.com", ["Stiff starters"])),
    })
    # An earlier version of the reply, regenerated: on a branch ChatGPT no longer shows.
    c.add("s1-a0", "assistant", text("Put it in the freezer."), parent="s1-r1", shown=False, seconds=1)
    c.add("s1-u2", "user", text("Thanks, and can I dry some as a backup?"), parent="s1-a1", seconds=120)
    c.add("s1-a2", "assistant", text("Yes: spread a thin layer on baking paper, let it dry fully, crumble it and keep it in a closed jar."))
    return c.export()


# --- 2. GPT-5: a map with places, news cards, products and a product entity; a repeat citation in a hidden slot.
def utrecht() -> dict:
    c = Conversation("c0000001-0000-4000-8000-000000000002", "Weekend in Utrecht", "2025-06-02T14:30:00", "gpt-5-6")
    c.add("u2-u1", "user", text("Plan a rainy Saturday in Utrecht with a museum and a good lunch."))
    answer = (
        "Start at the museum " + m("cite", "turn0search0") + ", lunch nearby " + m("cite", "turn0search0") + ".\n\n"
        + m("map") + "\n\n" + m("navlist", "Recent news", "turn0news0") + "\n\n"
        + "If you want to bring something home: " + m("products", '{"selections":[["turn0product0","Umbrella"]]}')
        + " for example " + m("entity", '["turn0product0","Folding umbrella"]') + "."
    )
    c.add("u2-a1", "assistant", text(answer), seconds=9, metadata={
        "content_references": [
            webpage("Museum guide", "city.example.org", [(0, "search", 0)], "Opening hours and tickets."),
            {"type": "hidden", "alt": None, "prefix": None, "prompt_text": None},
            {"type": "map", "alt": None, "answer": None, "prefix": None, "prompt_text": None, "reset_flag": None, "entities": [
                {"category": "restaurant", "entity": {"name": "Café De Fictieve Kade", "address": "Kadestraat 1, Utrecht", "rating": 4.4,
                                                      "latitude": 52.09, "longitude": 5.12}},
                {"category": "museum", "entity": {"name": "Museum Verzonnen", "address": "Museumlaan 2, Utrecht", "rating": 4.7,
                                                  "latitude": 52.08, "longitude": 5.12}}]},
            {"type": "nav_list", "alt": "Recent news", "prompt_text": "Recent news", "title": None, "prefix": None, "items": [
                {"title": "Canal festival moves indoors", "url": "https://news.example.org/canal-festival", "attribution": "news.example.org",
                 "pub_date": epoch("2025-05-30T07:00:00"), "thumbnail_url": "https://news.example.org/thumb.jpg"},
                {"title": "New bike tunnel opens", "url": "https://news.example.org/bike-tunnel", "attribution": "news.example.org",
                 "pub_date": epoch("2025-05-28T07:00:00"), "thumbnail_url": "https://news.example.org/thumb2.jpg"}]},
            {"type": "products", "alt": "Umbrellas", "prompt_text": "Umbrellas", "cite_map": {}, "inline_carousel": True, "prefix": None,
             "products": [{"id": "turn0product0", "cite": "turn0product0", "title": "Folding umbrella", "price": "€ 19,95",
                           "merchants": "Shop Example", "url": "https://shop.example.com/umbrella",
                           "image_urls": ["https://shop.example.com/umbrella.jpg"], "provider": "fictive", "providers": ["fictive"]}]},
            {"type": "product_entity", "alt": "Folding umbrella", "prompt_text": "Folding umbrella", "markdown_context": "",
             "prefix": None},
        ],
        "search_result_groups": search_groups(("city.example.org", ["Museum guide"])),
    })
    return c.export()


# --- 3. GPT-6 layout markup: citations, an image, entities, links, badges, icons, a map, a chart, a code block,
# a reference to an earlier chat, and tags the explorer does not know yet.
def running() -> dict:
    c = Conversation("c0000001-0000-4000-8000-000000000003", "Compare my running shoes", "2026-01-10T19:05:00", "gpt-6")
    c.add("r3-u1", "user", text("Which of these two running shoes suits a 10 km training plan?"))
    c.add("r3-t1", "assistant", thoughts("Comparing cushioning and weight"), seconds=3)
    answer = "\n".join([
        "**The lighter shoe suits your plan best.** <Cite refs={[\"turn1search0\",\"turn1search1\"]}/>",
        "",
        "<row align=start gap={3}>",
        "  <AsyncImage query=\"light running shoe side view\" aspectRatio=\"4:3\" maxWidth=\"120px\"/>",
        "  <box flex=\"1\" gap={1}>",
        "    **<Entity category=\"product\" value=\"Fictive Glide 3\" disambig=\"running shoe\"/>**",
        "    <title size=\"lg\">€ 129</title>",
        "    <text color=\"secondary\" size=\"sm\">240 g · 8 mm drop</text>",
        "    <text><Link url=\"https://shop.example.com/glide-3\" title=\"View at the shop\"/></text>",
        "    <badge color=\"success\">In stock</badge>",
        "  </box>",
        "</row>",
        "<divider color=\"subtle\"/>",
        "<box border radius=\"lg\" padding={3}>",
        "  <icon name=\"activity\" size=\"lg\"/>",
        "  Your last runs, as you described them <MemoryCite/>",
        "</box>",
        "",
        "<Chart content={{\"chartType\":\"line\",\"meta\":{\"title\":\"Pace per week\"},\"xKey\":\"week\",\"series\":[{\"dataKey\":\"pace\"}],"
        "\"data\":[{\"week\":\"1\",\"pace\":6.1},{\"week\":\"2\",\"pace\":5.9},{\"week\":\"3\",\"pace\":5.8}]}}/>",
        "",
        "<MapWidgetV2 title=\"Shops nearby\" points={[{\"ref\":\"turn1business0\"},{\"id\":\"p1\",\"name\":\"Run Shop Fictief\",\"address\":\"Loopstraat 5, Amersfoort\"}]} />",
        "",
        "<LineChart data={[{\"km\":5,\"min\":28},{\"km\":10,\"min\":59}]}><XAxis dataKey=\"km\"/><YAxis/><Line dataKey=\"min\"/></LineChart>",
        "",
        "<WritingBlock id=\"wb1\" variant=\"email\"/>",
        "",
        "<CodeBlock language=\"python\" content=\"pace = minutes / km\nprint(round(pace, 2))\"/>",
    ])
    c.add("r3-a1", "assistant", text(answer), seconds=7, metadata={
        "content_references": [
            {"type": "client_defined_widget", "alt": None, "prefix": "genui", "prompt_text": None},
            {"type": "hidden", "alt": None, "prefix": None, "prompt_text": None},
        ],
        "search_result_groups": search_groups(("shoes.example.org", ["Glide 3 review", "Cushioning compared"])),
    })
    c.add("r3-u2", "user", text("And the heavier one?"), seconds=60)
    c.add("r3-a2", "assistant", text(
        "It is better for long runs " + m("cite", "turn2search0") + " but heavier. "
        + m("genui", '{"charts_widget_v2":{"content":{"meta":{"title":"Weight compared"}}}}')
        + " See also " + m("filecite", "turn2file0", "L1-L4") + " and " + m("calendar") + "."
    ), metadata={"search_result_groups": search_groups(("shoes.example.org", ["Long run shoes"]))})
    return c.export()


# --- 4. Images and audio a user sent; a message part the extractor does not read; a dil widget.
def photo() -> dict:
    c = Conversation("c0000001-0000-4000-8000-000000000004", "What plant is this?", "2025-09-21T10:00:00", "gpt-5-5")
    c.add("p4-u1", "user", {"content_type": "multimodal_text", "parts": [
        {"content_type": "image_asset_pointer", "asset_pointer": "sediment://file_fictive01", "width": 1024, "height": 768,
         "size_bytes": 120000, "mime_type": "image/jpeg", "fovea": None, "metadata": {"sanitized": True}},
        "What plant is this, and is it safe for cats?"]})
    c.add("p4-u1b", "user", {"content_type": "multimodal_text", "parts": [
        {"content_type": "audio_transcription", "text": "It grows next to my window.", "direction": "in"}]}, seconds=5)
    c.add("p4-a1", "assistant", text("It looks like a spider plant, which is considered safe for cats."))
    # A content type the extractor does not read: its message is left empty.
    c.add("p4-a2", "assistant", {"content_type": "code", "language": "unknown", "text": "search(\"spider plant cats\")"})
    c.add("p4-a3", "assistant", text("Standings: " + m("genui")), metadata={"content_references": [
        {"type": "dil", "name": "plant_care_card", "alt": None, "prefix": "genui", "prompt_text": None, "dil_version": "1",
         "dil": {"type": "card", "children": []}, "initialState": {}}]})
    return c.export()


# --- 5 and 6. Two different conversations with the same title.
def new_chat(cid: str, start: str, question: str, reply: str) -> dict:
    c = Conversation(cid, "New chat", start, "gpt-6-mini")
    c.add(cid[-2:] + "-u1", "user", text(question))
    c.add(cid[-2:] + "-a1", "assistant", text(reply))
    return c.export()


# --- Items the extractor cannot read: a message entry that is not an object, a conversation without a mapping.
def damaged() -> dict:
    c = Conversation("c0000001-0000-4000-8000-000000000007", "Partly damaged", "2025-11-05T16:00:00", "gpt-5-5")
    c.add("d7-u1", "user", text("Is this message kept?"))
    c.add("d7-a1", "assistant", text("Yes, only the damaged entry next to it is skipped."))
    data = c.export()
    data["mapping"]["d7-broken"] = "not a message"
    return data


def filler(i: int) -> dict:
    """Plain conversations, so the list has something to scroll through and search."""
    topics = ["Birthday card wording", "Fix a dripping tap", "Dutch past tense", "Packing list for camping",
              "Explain compound interest", "Rename photos in bulk", "Vegetarian lasagne", "Train or car to Paris"]
    c = Conversation(f"c0000001-0000-4000-8000-0000000001{i:02d}", topics[i % len(topics)], f"2025-{1 + i % 12:02d}-{3 + i:02d}T12:00:00",
                     "gpt-5-5" if i % 2 else "gpt-6")
    c.add(f"f{i}-u1", "user", text(f"Help me with: {topics[i % len(topics)].lower()}."))
    c.add(f"f{i}-a1", "assistant", text(f"Here is a short answer about {topics[i % len(topics)].lower()}."))
    return c.export()


def main() -> None:
    part0 = [sourdough(), utrecht(), running(), photo(),
             new_chat("c0000001-0000-4000-8000-000000000005", "2025-04-01T09:00:00", "Hi, what can you do?", "I can answer questions and help you write."),
             new_chat("c0000001-0000-4000-8000-000000000006", "2025-08-15T21:00:00", "Suggest a name for a black cat.", "How about Pepper?")]
    part1 = [damaged(), {"title": "No messages", "conversation_id": "c0000001-0000-4000-8000-000000000008"}] + [filler(i) for i in range(8)]
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("conversations-000.json", json.dumps(part0, ensure_ascii=False, indent=1))
        z.writestr("conversations-001.json", json.dumps(part1, ensure_ascii=False, indent=1))
        z.writestr("user.json", json.dumps({"id": "user-fictive", "email": "someone@example.org"}))
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()

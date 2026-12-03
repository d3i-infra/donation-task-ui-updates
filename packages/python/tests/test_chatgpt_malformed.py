"""The ChatGPT extractor skips only what it cannot read (ADR-0053).

One malformed message, conversation or conversations part must not empty the
whole table. Missing text gives an empty message; anything that cannot be read
is skipped on its own and counted, so the participant can be told and the
researcher receives the counts with the table.
"""
import io
import json
import zipfile
from collections import Counter

import port.helpers.port_helpers as ph
import port.helpers.validate as validate
from port.helpers.extraction_helpers import ZipArchiveReader
from port.platforms.chatgpt import DDP_CATEGORIES, conversations_to_df, message_text


def node(id, parent, role, content):
    return {
        "id": id,
        "parent": parent,
        "message": {"author": {"role": role}, "content": content, "create_time": 1783692498.9, "metadata": {}},
    }


def text(t):
    return {"content_type": "text", "parts": [t]}


def conversation(*nodes, title="Chat", cid="c1"):
    return {"title": title, "conversation_id": cid, "mapping": {n["id"]: n for n in nodes}}


def good_conversation(title="Good", cid="c-good"):
    return conversation(node("q", None, "user", text("question")), node("a", "q", "assistant", text("answer")), title=title, cid=cid)


def extract(files: dict[str, bytes]):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for name, content in files.items():
            z.writestr(name, content)
    buf.seek(0)
    validation = validate.validate_zip(DDP_CATEGORIES, buf)
    errors: Counter = Counter()
    buf.seek(0)
    df = conversations_to_df(ZipArchiveReader(buf, validation.archive_members, errors), errors)
    return df, errors


def extract_conversations(conversations):
    return extract({"conversations.json": json.dumps(conversations).encode()})


def test_null_parts_gives_an_empty_message_not_a_failure():
    df, errors = extract_conversations([
        conversation(node("q", None, "user", {"content_type": "text", "parts": None})),
        good_conversation(),
    ])
    assert list(df["message"]) == ["", "question", "answer"]
    assert errors == Counter()


def test_null_reasoning_recap_content_gives_an_empty_message():
    df, errors = extract_conversations([
        conversation(node("r", None, "assistant", {"content_type": "reasoning_recap", "content": None})),
        good_conversation(),
    ])
    assert list(df["message"]) == ["", "question", "answer"]
    assert errors == Counter()


def test_mapping_entry_that_is_not_an_object_skips_only_that_message():
    bad = good_conversation("Bad", cid="c-bad")
    bad["mapping"]["broken"] = "not a dict"
    df, errors = extract_conversations([bad, good_conversation()])
    assert len(df) == 4
    assert errors == Counter({ph.SKIPPED_MESSAGE: 1})


def test_message_that_is_not_an_object_skips_only_that_message():
    bad = good_conversation("Bad", cid="c-bad")
    bad["mapping"]["odd"] = {"id": "odd", "parent": "a", "message": ["not", "an", "object"]}
    df, errors = extract_conversations([bad, good_conversation()])
    assert len(df) == 4
    assert errors == Counter({ph.SKIPPED_MESSAGE: 1})


def test_message_that_fails_skips_only_that_message(monkeypatch):
    """Any unexpected failure while building one row costs only that row."""
    import port.platforms.chatgpt as chatgpt

    real = chatgpt.message_text

    def failing(content):
        if content == text("boom"):
            raise ValueError("unexpected")
        return real(content)

    monkeypatch.setattr(chatgpt, "message_text", failing)
    bad = good_conversation("Bad", cid="c-bad")
    bad["mapping"]["x"] = node("x", "a", "user", text("boom"))
    df, errors = extract_conversations([bad, good_conversation()])

    assert len(df) == 4 and "boom" not in set(df["message"])
    assert errors == Counter({ph.SKIPPED_MESSAGE: 1})


def test_conversation_without_mapping_is_skipped_and_counted():
    df, errors = extract_conversations([{"title": "no mapping"}, "not a conversation", good_conversation()])
    assert len(df) == 2
    assert errors == Counter({ph.SKIPPED_CONVERSATION: 2})


def test_unreadable_part_is_skipped_and_counted_other_parts_kept():
    df, errors = extract({
        "conversations-000.json": json.dumps([good_conversation("A")]).encode(),
        "conversations-001.json": b'[{"title": "truncated", "mapping": {',
    })
    assert set(df["conversation title"]) == {"A"}
    assert errors[ph.SKIPPED_FILE] == 1


def test_a_part_that_is_not_a_list_is_skipped_and_counted():
    df, errors = extract({
        "conversations-000.json": json.dumps([good_conversation("A")]).encode(),
        "conversations-001.json": json.dumps({"not": "a list"}).encode(),
    })
    assert set(df["conversation title"]) == {"A"}
    assert errors == Counter({ph.SKIPPED_FILE: 1})


def test_message_text_never_raises_and_always_returns_a_string():
    weird = [
        None, "x", {}, {"content_type": None},
        {"content_type": "text", "parts": "plain"},
        {"content_type": "text", "parts": [None, 1, "a", {"b": 1}]},
        {"content_type": "multimodal_text", "parts": None},
        {"content_type": "multimodal_text", "parts": ["a", {"text": "b"}, {"text": None}, 3]},
        {"content_type": "thoughts", "thoughts": None},
        {"content_type": "thoughts", "thoughts": ["s", {"summary": "ok"}, {"summary": None}]},
        {"content_type": "reasoning_recap", "content": ["a"]},
        {"content_type": "something_new"},
    ]
    for content in weird:
        assert isinstance(message_text(content), str)
    assert message_text({"content_type": "multimodal_text", "parts": ["a", {"text": "b"}]}) == "a b"
    assert message_text({"content_type": "thoughts", "thoughts": [{"summary": "ok"}]}) == "ok"


def test_a_content_type_the_extractor_does_not_read_leaves_the_message_empty():
    """ADR-0042: no text of our own in the donated cell; the content type says what it was."""
    df, errors = extract_conversations([conversation(
        node("q", None, "user", text("question")),
        node("c", "q", "assistant", {"content_type": "code", "language": "python", "text": "print(1)"}),
    )])
    row = df.set_index("message id").loc["c"]
    assert row["message"] == "" and row["content type"] == "code"
    assert errors == Counter()


def test_conversations_with_the_same_title_keep_their_own_id():
    df, _ = extract_conversations([good_conversation("New chat", cid="c-1"), good_conversation("New chat", cid="c-2")])
    assert sorted(set(df["conversation id"])) == ["c-1", "c-2"]
    assert set(df["conversation title"]) == {"New chat"}


def test_the_conversation_id_falls_back_to_id_and_else_is_empty():
    with_id = good_conversation(cid="unused")
    del with_id["conversation_id"]
    with_id["id"] = "from-id"
    without = good_conversation("Other", cid="unused")
    del without["conversation_id"]
    df, _ = extract_conversations([with_id, without])
    assert list(df.drop_duplicates("conversation title")["conversation id"]) == ["from-id", ""]


def test_omitted_data_notice_lists_only_skipped_data():
    assert ph.omitted_data_notice(Counter({"TimestampParseError": 4})) is None
    notice = ph.omitted_data_notice(Counter({ph.SKIPPED_MESSAGE: 3, ph.SKIPPED_FILE: 1, "TimestampParseError": 4}))
    assert notice is not None
    en = notice.translations["en"]
    assert "• Messages: 3" in en and "• Files or file parts: 1" in en
    assert "Conversations" not in en and "Timestamp" not in en
    assert "• Berichten: 3" in notice.translations["nl"]
    assert "uw bestand" in notice.translations["nl"]

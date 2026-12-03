"""The ChatGPT extractor on tests/chatgpt.zip, the fictive export built by tests/build_chatgpt_zip.py.

The zip follows the December 2026 export format (two conversations parts, mapping nodes
without ``children``) and holds the cases the extractor must handle in one place.
"""
import json
from collections import Counter
from pathlib import Path

import pytest

import port.helpers.port_helpers as ph
import port.helpers.validate as validate
from port.helpers.extraction_helpers import ZipArchiveReader
from port.platforms.chatgpt import DDP_CATEGORIES, conversations_to_df

ZIP = Path(__file__).resolve().parents[3] / "tests" / "chatgpt.zip"


@pytest.fixture(scope="module")
def extracted():
    with open(ZIP, "rb") as f:
        validation = validate.validate_zip(DDP_CATEGORIES, f)
        f.seek(0)
        errors: Counter = Counter()
        df = conversations_to_df(ZipArchiveReader(f, validation.archive_members, errors), errors)
    return df, errors


def test_the_damaged_entry_and_the_conversation_without_messages_are_skipped_and_counted(extracted):
    df, errors = extracted
    assert errors == Counter({ph.SKIPPED_MESSAGE: 1, ph.SKIPPED_CONVERSATION: 1})
    assert "Is this message kept?" in set(df["message"])


def test_both_parts_are_read_and_rows_are_in_time_order(extracted):
    df, _ = extracted
    assert {"Sourdough starter on holiday", "Partly damaged", "Vegetarian lasagne"} <= set(df["conversation title"])
    assert list(df["time"]) == sorted(df["time"])


def test_the_two_new_chats_stay_apart(extracted):
    df, _ = extracted
    assert df[df["conversation title"] == "New chat"]["conversation id"].nunique() == 2


def test_the_regenerated_reply_is_hidden(extracted):
    df, _ = extracted
    hidden = df.set_index("message id")["hidden"]
    assert hidden["s1-a0"] and not hidden["s1-a1"]


def test_content_types_and_references_are_kept(extracted):
    df, _ = extracted
    rows = df.set_index("message id")
    assert rows.loc["s1-t1", "message"] == "Considering fridge storage Checking feeding ratios"
    assert rows.loc["s1-r1", "message"] == "Thought for 6s"
    assert rows.loc["p4-u1", "message"] == "What plant is this, and is it safe for cats?"
    assert rows.loc["p4-u1b", "message"] == "It grows next to my window."
    assert rows.loc["p4-a2", "message"] == "" and rows.loc["p4-a2", "content type"] == "code"
    types = [ref["type"] for ref in json.loads(rows.loc["s1-a1", "content references"])]
    assert types[:2] == ["grouped_webpages", "entity"] and "sources_footnote" in types
    assert json.loads(rows.loc["r3-a1", "search_result_groups"])[0]["domain"] == "shoes.example.org"
    assert rows.loc["r3-a1", "model"] == "gpt-6"

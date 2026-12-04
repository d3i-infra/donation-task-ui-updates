"""Pins the ChatGPT explorer's columns (TypeScript) to the conversations table chatgpt.py writes.

The explorer (views/chatgpt_explorer/conversation_data.ts, ``CHATGPT_COLUMNS``) reads the
table by its column names and falls back to the plain table when one is missing, so a renamed
column would silently turn the explorer off. Reads the TypeScript source directly, like
test_table_views_match_typescript.py.
"""
import io
import json
import re
import zipfile
from collections import Counter
from pathlib import Path

import port.helpers.validate as validate
from port.helpers.extraction_helpers import ZipArchiveReader
from port.platforms.chatgpt import DDP_CATEGORIES, conversations_to_df

_TS = (
    Path(__file__).resolve().parents[3]
    / "packages" / "data-collector" / "src" / "components" / "consent_form_viz"
    / "views" / "chatgpt_explorer" / "conversation_data.ts"
)
_BLOCK_RE = re.compile(r"export const CHATGPT_COLUMNS = \{(?P<body>[^}]*)\} as const")


def _typescript_columns() -> set[str]:
    match = _BLOCK_RE.search(_TS.read_text(encoding="utf-8"))
    assert match, f"CHATGPT_COLUMNS = {{...}} as const not found in {_TS}"
    return set(re.findall(r":\s*'([^']+)'", match.group("body")))


def _extracted_columns() -> set[str]:
    conversation = {"title": "T", "conversation_id": "c", "mapping": {
        "q": {"id": "q", "parent": None, "message": {"author": {"role": "user"}, "create_time": 1.0,
                                                    "content": {"content_type": "text", "parts": ["hi"]}}}}}
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        z.writestr("conversations.json", json.dumps([conversation]))
    buf.seek(0)
    validation = validate.validate_zip(DDP_CATEGORIES, buf)
    buf.seek(0)
    errors: Counter = Counter()
    return set(conversations_to_df(ZipArchiveReader(buf, validation.archive_members, errors), errors).columns)


def test_the_explorer_reads_exactly_the_columns_chatgpt_writes():
    assert _typescript_columns() == _extracted_columns()

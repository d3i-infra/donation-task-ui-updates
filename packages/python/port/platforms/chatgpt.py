"""
ChatGPT

This module provides an example flow of a ChatGPT data donation study

Assumptions:
It handles DDPs in the english language with filetype JSON.

Configuration
-------------
The ``extraction`` function is driven by ``port_config.json``.  Generate one with::

    pnpm generate-config chatgpt

Each extractor function carries its own table config in a ``Table config::``
JSON block inside its docstring.  The generator reads those blocks and
assembles the JSON file.

Platform info::

    {
        "name": "ChatGPT",
        "filetypes": ["json"],
        "languages": ["en", "nl"],
        "description": "Handles DDPs in English. These data donation flows have not been tested yet, if you find anything wrong with them report to datadonation@uu.nl and they will be fixed!",
        "time_last_tested": "not yet implemented",
        "consent_layout": "single_page"
    }
"""
import logging
from collections import Counter
from typing import Any, Callable

import json
import pandas as pd

import port.helpers.extraction_helpers as eh
import port.helpers.port_helpers as ph
import port.helpers.validate as validate
from port.helpers.extraction_helpers import ZipArchiveReader
from port.helpers.flow_builder import FlowBuilder

from port.helpers.validate import (
    DDPCategory,
    DDPFiletype,
    Language,
)
from port.api.d3i_props import ExtractionResult
from port.api.file_utils import SeekableBinaryReader
from port.helpers.table_extractor import (
    load_port_config,
    run_extraction,
)

logger = logging.getLogger(__name__)

DDP_CATEGORIES = [
    DDPCategory(
        id="json",
        ddp_filetype=DDPFiletype.JSON,
        language=Language.EN,
        known_files=[
            "chat.html",
            "conversations.json",
            "conversations-000.json",
            "message_feedback.json",
            "model_comparisons.json",
            "user.json"
        ]
    )
]


def shown_message_ids(conversation: dict) -> set[str] | None:
    """Return the ids of the messages ChatGPT shows in a conversation.

    A conversation is a tree: regenerating a reply, editing a prompt or
    picking one of two compared replies adds a sibling branch under the same
    parent. ChatGPT shows only the path from ``current_node`` back to the
    root; every message off that path is hidden from the conversation.

    Returns None when that path can't be determined (no or unknown
    ``current_node``), so callers don't mark anything as hidden.
    """
    mapping = conversation["mapping"]
    node_id = conversation.get("current_node")
    if not isinstance(node_id, str) or node_id not in mapping:
        return None

    shown: set[str] = set()
    # The shown check guards against a cyclic parent chain in malformed data.
    while isinstance(node_id, str) and node_id in mapping and node_id not in shown:
        shown.add(node_id)
        node = mapping[node_id]
        node_id = node.get("parent") if isinstance(node, dict) else None
    return shown


def _time_sort_key(value: Any) -> tuple[int, float]:
    """Sort key for the raw ``create_time`` cell; never raises.

    ``value`` can be a native int/float (the common case), ``None`` or ``""``
    (a system/tool message with no timestamp), or — from a malformed export —
    an unparsable string. All four must sort without raising: the sort runs
    once over every row, so an exception here would lose the whole table.
    Empties and malformed values sort last (``(1, 0.0)``); real timestamps
    sort by their numeric value (``(0, float(value))``).
    """
    try:
        return (0, float(value))
    except (TypeError, ValueError):
        return (1, 0.0)


def conversations_to_df(reader: ZipArchiveReader, errors: Counter) -> pd.DataFrame:
    """Extract all ChatGPT conversations into a DataFrame.

    Parameters
    ----------
    reader:
        Archive reader used to load JSON files from the DDP zip.
    errors:
        Mutable counter that accumulates error type counts encountered during
        extraction.  Updated in-place.

    Returns
    -------
    pd.DataFrame
        Columns: ``conversation id``, ``conversation title``, ``role``, ``message``, ``content type``, ``model``, ``time``, ``message id``, ``reaction to``, ``hidden``, ``content references``, ``search_result_groups``.
        Empty DataFrame when the file is absent or nothing in it could be read.

    A part, conversation or message that cannot be read is skipped on its
    own and counted under ``ph.SKIPPED_*`` in ``errors``, so the rest of the
    export is kept (ADR-0053).

    Table documentation::

        {
          "summary": "Each row represents one message turn in a ChatGPT conversation, including the role (user or assistant), the message text, the model used, and the timestamp.",
          "source_file": "conversations files (conversations-000.json, conversations-001.json, ... or conversations.json)",
          "columns": {
            "conversation id": "The export's id of the conversation the message belongs to; groups the messages of one conversation, as titles can repeat.",
            "conversation title": "Title of the conversation as stored in the export.",
            "role": "Role of the message author: 'user' or 'assistant'.",
            "message": "Full text of the message. Empty for a content type the extractor does not read; the content type column says which.",
            "content type": "The content type of the message, e.g. 'text', 'multimodal_text', 'thoughts', or 'reasoning_recap'.",
            "model": "ChatGPT model slug used to generate the assistant reply.",
            "time": "Time of the message (Unix seconds).",
            "message id": "A unique identifier for the message.",
            "reaction to": "The id of the message this message reacts to. ``client-created-root`` indicates the first message in the chat.",
            "hidden": "True when ChatGPT doesn't show the message in the conversation: it is on another branch than the one currently shown, e.g. an earlier version of a regenerated reply, a reply to an edited prompt, or the reply not picked when two were compared. False when shown, or when the export doesn't say which branch is shown.",
            "content references": "Contains content items that are referenced in the message.",
            "search_result_groups": "Contains the web search result groups (sources) used to ground the message, if any."
          }
        }

    Table config::

        {
          "id": "chatgpt_conversations",
          "title": {
            "en": "Your conversations",
            "nl": "Uw gesprekken"
          },
          "description": {
            "en": "Below you find your conversations with ChatGPT. Click or tap a conversation to read it. You can search the conversations with the search box, and remove anything you would rather not share.",
            "nl": "Hieronder vindt u uw gesprekken met ChatGPT. Klik of tik op een gesprek om het te lezen. U kunt de gesprekken doorzoeken met het zoekvak en weghalen wat u liever niet deelt."
          },
          "help": {
            "en": "This overview shows the conversations found in your data. Click a conversation to read its messages. Messages can carry extra information the assistant used, such as sources or references; the buttons below a message open that information. Anything you would rather not share can be removed with the remove button next to a message, or the delete button next to a conversation; a removed message can be restored where it was, and a deleted conversation brought back with Undo below the overview. Typing in the search box above lists only the conversations with matching messages, whole, and marks those messages. Not all content can be shown in its original form, such as images, videos, files or widgets: click these items to see what will be donated instead.",
            "nl": "Dit overzicht toont de gesprekken die in uw gegevens zijn gevonden. Klik op een gesprek om de berichten te lezen. Berichten kunnen extra informatie bevatten die de assistent heeft gebruikt, zoals bronnen of referenties; met de knoppen onder een bericht opent u die informatie. Wat u liever niet deelt, kunt u weghalen met de verwijderknop naast een bericht of naast een gesprek; een verwijderd bericht kunt u op dezelfde plek herstellen, en een verwijderd gesprek terughalen met Herstel onder het overzicht. Als u iets typt in het zoekvak hierboven, ziet u alleen de gesprekken met overeenkomende berichten, in hun geheel, en worden die berichten gemarkeerd. Niet alle inhoud kan in de oorspronkelijke vorm worden getoond, zoals afbeeldingen, video's, bestanden of widgets: klik op deze onderdelen om te zien wat er in plaats daarvan wordt gedoneerd."
          },
          "view": "chatgpt_explorer",
          "headers": {
            "conversation id": {"en": "Conversation ID", "nl": "Gesprek-ID"},
            "conversation title": {"en": "Conversation title", "nl": "Gesprektitel"},
            "role": {"en": "Role", "nl": "Rol"},
            "message": {"en": "Message", "nl": "Bericht"},
            "content type": {"en": "Content type", "nl": "Inhoudstype"},
            "model": {"en": "Model", "nl": "Model"},
            "time": {"en": "Time", "nl": "Tijd"},
            "message id": {"en": "ID", "nl": "ID"},
            "reaction to": {"en": "Reaction to", "nl": "Reactie op"},
            "hidden": {"en": "Hidden", "nl": "Verborgen"},
            "content references": {"en": "Content references", "nl": "Content referenties"},
            "search_result_groups": {"en": "Search result groups", "nl": "Zoekresultaatgroepen"}
          },
          "column_types": {
            "conversation id": "identifier",
            "conversation title": "text",
            "role": "category",
            "message": "text",
            "content type": "category",
            "model": "category",
            "time": "date",
            "message id": "identifier",
            "reaction to": "identifier",
            "hidden": "boolean",
            "content references": "list",
            "search_result_groups": "list"
          },
          "visualizations": [
            {
              "title": {
                "en": "Your ChatGPT use at a glance",
                "nl": "Uw ChatGPT-gebruik in één oogopslag"
              },
              "type": "tiles",
              "tiles": [
                {
                  "title": {"en": "Conversations", "nl": "Gesprekken"},
                  "help": {
                    "en": "Every conversation in your data, counted once, however many messages it holds. The months are those of its first and its last message.",
                    "nl": "Elk gesprek in uw gegevens, één keer geteld, hoeveel berichten het ook bevat. De maanden zijn die van het eerste en het laatste bericht."
                  },
                  "icon": "messages-square",
                  "color": "blue",
                  "stats": {
                    "conversations": {"statistic": "distinct", "column": "conversation id"},
                    "first": {"statistic": "earliest", "column": "time", "dateFormat": "month"},
                    "last": {"statistic": "latest", "column": "time", "dateFormat": "month"}
                  },
                  "detail": {"en": "from {first} to {last}", "nl": "van {first} tot {last}"}
                },
                {
                  "title": {"en": "Messages you sent", "nl": "Berichten die u stuurde"},
                  "help": {
                    "en": "Every message you wrote to ChatGPT, including earlier versions of a message you edited.",
                    "nl": "Elk bericht dat u aan ChatGPT schreef, ook eerdere versies van een bericht dat u heeft aangepast."
                  },
                  "icon": "send",
                  "color": "orange",
                  "where": {"column": "role", "is": "user"},
                  "stats": {
                    "messages": {"statistic": "rows"},
                    "conversations": {"statistic": "distinct", "column": "conversation id"}
                  },
                  "detail": {"en": "in {conversations} conversations", "nl": "in {conversations} gesprekken"}
                },
                {
                  "title": {"en": "Your busiest hour", "nl": "Uw drukste uur"},
                  "help": {
                    "en": "The hour of the day in which you sent the most messages, in your own time zone, over all days together.",
                    "nl": "Het uur van de dag waarin u de meeste berichten stuurde, in uw eigen tijdzone, over alle dagen samen."
                  },
                  "icon": "clock",
                  "color": "green",
                  "where": {"column": "role", "is": "user"},
                  "stats": {
                    "hour": {"statistic": "most_common", "column": "time", "dateFormat": "hour_cycle"},
                    "share": {"statistic": "most_common", "column": "time", "dateFormat": "hour_cycle", "output": "share"}
                  },
                  "detail": {"en": "{share} of your messages", "nl": "{share} van uw berichten"}
                },
                {
                  "title": {"en": "Answers with web sources", "nl": "Antwoorden met webbronnen"},
                  "help": {
                    "en": "Of all the answers ChatGPT gave you, the share for which it searched the web and listed sources.",
                    "nl": "Van alle antwoorden die ChatGPT u gaf, het deel waarvoor het op internet zocht en bronnen vermeldde."
                  },
                  "icon": "globe",
                  "color": "purple",
                  "where": {"column": "role", "is": "assistant"},
                  "stats": {
                    "share": {"statistic": "share_nonempty", "column": "search_result_groups"}
                  },
                  "detail": {"en": "of the answers you got", "nl": "van de antwoorden die u kreeg"}
                },
                {
                  "title": {"en": "A conversation usually has", "nl": "Een gesprek heeft meestal"},
                  "help": {
                    "en": "The median number of messages in a conversation, yours and ChatGPT's together: half of your conversations have fewer, half have more.",
                    "nl": "Het mediane aantal berichten in een gesprek, die van u en van ChatGPT samen: de helft van uw gesprekken heeft er minder, de helft meer."
                  },
                  "icon": "message-square-text",
                  "color": "teal",
                  "stats": {
                    "median": {"statistic": "per_value", "column": "conversation id", "measure": "median"},
                    "longest": {"statistic": "per_value", "column": "conversation id", "measure": "max"}
                  },
                  "value": {"en": "{median} messages", "nl": "{median} berichten"},
                  "detail": {"en": "the longest has {longest}", "nl": "het langste heeft er {longest}"}
                },
                {
                  "title": {"en": "The word you use most", "nl": "Het woord dat u het meest gebruikt"},
                  "help": {
                    "en": "The word that occurs in the most of your own messages. Very common words, such as “the” and “and”, are left out, as in the word cloud.",
                    "nl": "Het woord dat in de meeste van uw eigen berichten voorkomt. Heel gewone woorden, zoals “de” en “en”, tellen niet mee, net als in de woordwolk."
                  },
                  "icon": "whole-word",
                  "color": "pink",
                  "where": {"column": "role", "is": "user"},
                  "stats": {
                    "word": {"statistic": "top_word", "column": "message"},
                    "messages": {"statistic": "top_word", "column": "message", "output": "count"}
                  },
                  "detail": {"en": "in {messages} of your messages", "nl": "in {messages} van uw berichten"}
                }
              ]
            },
            {
              "title": {
                "en": "Messages over time",
                "nl": "Berichten in de loop van de tijd"
              },
              "type": "area",
              "group": {"column": "time", "dateFormat": "auto"},
              "values": [{"aggregate": "count", "label": "Count"}]
            },
            {
              "title": {
                "en": "Your messages in a wordcloud",
                "nl": "Uw berichten in een woordwolk"
              },
              "type": "wordcloud",
              "textColumn": "message",
              "tokenize": true
            }
          ],
          "date_columns": {"time": {"encoding": "epoch-seconds"}}
        }
    """
    rows: list[dict] = []
    # One part at a time: a part is released before the next is parsed.
    for result in reader.json_each(r"^conversations.*\.json"):
        part = result.data
        del result
        if not isinstance(part, list):
            # Unreadable (invalid JSON, a failed read) or not a list of conversations.
            errors[ph.SKIPPED_FILE] += 1
            continue
        for conversation in part:
            try:
                rows.extend(conversation_rows(conversation, errors))
            except Exception as e:
                logger.error("Skipped a conversation: %s", type(e).__name__)
                errors[ph.SKIPPED_CONVERSATION] += 1
        del part

    if not rows:
        return pd.DataFrame()
    rows.sort(key=lambda row: _time_sort_key(row["time"]))
    return pd.DataFrame(rows)


def conversation_rows(conversation: Any, errors: Counter) -> list[dict]:
    """The rows of one conversation's messages.

    A conversation without a ``mapping`` object is skipped and counted; so is
    each message that cannot be read, on its own. A structural node (the
    root, whose ``message`` is null) is not a message and is not counted.
    """
    if not isinstance(conversation, dict) or not isinstance(conversation.get("mapping"), dict):
        errors[ph.SKIPPED_CONVERSATION] += 1
        return []
    conversation_id = conversation.get("conversation_id", conversation.get("id", ""))
    if conversation_id is None:
        conversation_id = ""
    title = conversation.get("title", "<no title>")
    shown_ids = shown_message_ids(conversation)

    rows = []
    for message_id, turn in conversation["mapping"].items():
        if not isinstance(turn, dict):
            errors[ph.SKIPPED_MESSAGE] += 1
            continue
        if turn.get("message") is None:
            continue
        try:
            row = message_row(message_id, turn, conversation_id, title, shown_ids)
        except Exception as e:
            logger.error("Skipped a message: %s", type(e).__name__)
            errors[ph.SKIPPED_MESSAGE] += 1
            continue
        if row["role"] != "":
            rows.append(row)
    return rows


def message_row(message_id: str, turn: dict, conversation_id: Any, title: Any, shown_ids: set[str] | None) -> dict:
    """One row for a mapping entry that holds a message; raises when the message cannot be read."""
    message = turn["message"]
    if not isinstance(message, dict):
        raise TypeError("message is not an object")
    metadata = message.get("metadata")
    if not isinstance(metadata, dict):
        metadata = {}
    content = message.get("content")
    denested_d = eh.dict_denester(turn)
    # The message's own create_time (ADR-0042: the export's value); a missing
    # or null one is "", never a create_time nested deeper in the message.
    time = message.get("create_time", "")
    if time is None:
        time = ""
    return {
        "conversation id": conversation_id,
        "conversation title": title,
        "role": eh.find_item(denested_d, "role"),
        "message": message_text(content),
        "content type": content.get("content_type", "") if isinstance(content, dict) else "",
        "model": eh.find_item(denested_d, "-model_slug"),
        "time": time,
        "message id": message_id,
        "reaction to": eh.find_item(denested_d, "parent"),
        "hidden": shown_ids is not None and message_id not in shown_ids,
        "content references": json.dumps(metadata.get("content_references", [])),
        "search_result_groups": json.dumps(metadata.get("search_result_groups", [])),
    }


def message_text(content: Any) -> str:
    """The text of a message's ``content``, for the content types the extractor reads.

    Missing or null text gives an empty message, not an error. A content type
    the extractor does not read also gives an empty message: the content type
    column says what it was (ADR-0042: nothing of our own in the cell).
    """
    if not isinstance(content, dict):
        return ""
    content_type = content.get("content_type")
    if content_type == "text":
        return _join_text(content.get("parts"))
    if content_type == "multimodal_text":
        # parts mixes plain strings with objects (image and audio pointers,
        # audio transcriptions); keep the text.
        parts = content.get("parts")
        parts = parts if isinstance(parts, list) else []
        return _join_text([part.get("text") if isinstance(part, dict) else part for part in parts])
    if content_type == "thoughts":
        thoughts = content.get("thoughts")
        thoughts = thoughts if isinstance(thoughts, list) else []
        return _join_text([thought.get("summary") for thought in thoughts if isinstance(thought, dict)])
    if content_type == "reasoning_recap":
        return _join_text(content.get("content"))
    return ""


def _join_text(value: Any) -> str:
    """Text from a string or a list of parts; parts that are not text are left out."""
    if isinstance(value, str):
        return value
    if isinstance(value, list):
        return " ".join(part for part in value if isinstance(part, str))
    return ""


# ---------------------------------------------------------------------------
# Extractor registry & platform info
# ---------------------------------------------------------------------------

#: Mapping from the string names used in port_config.json to actual extractor functions.
EXTRACTOR_REGISTRY: dict[str, Callable[..., pd.DataFrame]] = {
    "conversations_to_df": conversations_to_df,
}


# ---------------------------------------------------------------------------
# Main extraction & flow
# ---------------------------------------------------------------------------

def extraction(chatgpt_zip: SeekableBinaryReader, validation) -> ExtractionResult:
    """Extract data from a ChatGPT DDP zip and return consent-form tables.

    Parameters
    ----------
    chatgpt_zip:
        Seekable binary reader over the ChatGPT DDP zip — the upload
        adapter itself, never a path (ADR-0026).
    validation:
        Validation result object whose ``archive_members`` attribute is passed
        to ``ZipArchiveReader``.
    """
    config = load_port_config(EXTRACTOR_REGISTRY, "chatgpt")
    errors: Counter = Counter()
    reader = ZipArchiveReader(chatgpt_zip, validation.archive_members, errors)
    return run_extraction(reader, errors, config)


class ChatGPTFlow(FlowBuilder):
    """Flow implementation for the ChatGPT data donation study."""

    def __init__(self, session_id: str):
        super().__init__(session_id, "ChatGPT")

    def validate_file(self, file):
        return validate.validate_zip(DDP_CATEGORIES, file)

    def extract_data(self, file_value, validation):
        return extraction(file_value, validation)


def process(session_id):
    flow = ChatGPTFlow(session_id)
    return flow.start_flow()

"""Tests for the config-driven table loader in ``table_extractor``.

All fixtures here read the shipped ``example`` platform config (metadata only,
never participant data).
"""

from collections import Counter

import pandas as pd

import port.api.props as props
from port.helpers.table_extractor import TableConfig, run_extraction


def test_load_reference_timezone_reads_example_config(monkeypatch):
    from port.helpers import table_extractor as te

    assert te.load_reference_timezone("example") is None  # example ships null


def test_load_reference_timezone_missing_config_is_none():
    from port.helpers import table_extractor as te

    assert te.load_reference_timezone("no_such_platform") is None


def _stub_extractor(reader, errors):
    return pd.DataFrame({"Timestamp": [1700000000], "Name": ["a"]})


def test_run_extraction_carries_date_columns_into_toDict():
    """A table whose config declares ``date_columns`` carries it through
    ``run_extraction`` into the props and its serialized ``toDict()`` (ADR-0043).

    This is the generic seam ``whatsapp.py``'s hand-rolled ``extraction()``
    missed (final review, Important 1): every config-driven platform goes
    through here, so pinning it here is what would have caught the omission.
    """
    config = [
        TableConfig(
            id="stub_table",
            extractor=_stub_extractor,
            title=props.Translatable({"en": "Stub", "nl": "Stub"}),
            description=props.Translatable({"en": "Stub", "nl": "Stub"}),
            headers={"Timestamp": props.Translatable({"en": "Timestamp", "nl": "Tijdstempel"})},
            date_columns={"Timestamp": {"encoding": "epoch-seconds"}},
        )
    ]
    result = run_extraction(reader=None, errors=Counter(), config=config)
    assert len(result.tables) == 1
    table = result.tables[0]
    assert table.date_columns == {"Timestamp": {"encoding": "epoch-seconds"}}
    assert table.toDict()["date_columns"] == {"Timestamp": {"encoding": "epoch-seconds"}}


def _stub_config(**overrides) -> list[TableConfig]:
    fields = dict(
        id="stub_table",
        extractor=_stub_extractor,
        title=props.Translatable({"en": "Stub", "nl": "Stub"}),
        description=props.Translatable({"en": "Stub", "nl": "Stub"}),
        headers={"Name": props.Translatable({"en": "Name", "nl": "Naam"})},
    )
    fields.update(overrides)
    return [TableConfig(**fields)]


def test_run_extraction_carries_help_into_toDict():
    help_text = props.Translatable({"en": "What this table holds", "nl": "Wat deze tabel bevat"})
    result = run_extraction(reader=None, errors=Counter(), config=_stub_config(help=help_text))
    assert result.tables[0].toDict()["help"] == {
        "translations": {"en": "What this table holds", "nl": "Wat deze tabel bevat"}
    }


def test_toDict_omits_help_when_unset_so_the_default_is_shown():
    result = run_extraction(reader=None, errors=Counter(), config=_stub_config())
    assert "help" not in result.tables[0].toDict()


def test_build_config_reads_help_from_the_json_entry():
    from port.helpers.table_extractor import _build_config

    entry = {
        "id": "t",
        "extractor": "stub",
        "title": {"en": "T"},
        "description": {"en": "D"},
        "headers": {},
        "help": {"en": "Help", "nl": "Hulp"},
    }
    with_help, without_help = _build_config(
        {"tables": [entry, {k: v for k, v in entry.items() if k != "help"}]},
        {"stub": _stub_extractor},
    )
    assert with_help.help is not None
    assert with_help.help.toDict() == {"translations": {"en": "Help", "nl": "Hulp"}}
    assert without_help.help is None


# --- consent-page explainer --------------------------------------------------

import pytest

from port.api.d3i_props import youtube_video_id
from port.helpers.table_extractor import (
    explainer_from_platform_info,
    load_explainer,
    load_upload_help,
    upload_help_from_platform_info,
)


@pytest.mark.parametrize(
    "url",
    [
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "https://youtube.com/watch?v=dQw4w9WgXcQ&t=10s",
        "https://youtu.be/dQw4w9WgXcQ",
        "https://www.youtube.com/embed/dQw4w9WgXcQ",
        "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
        "https://www.youtube.com/shorts/dQw4w9WgXcQ",
    ],
)
def test_youtube_video_id_accepts_the_common_url_forms(url):
    assert youtube_video_id(url) == "dQw4w9WgXcQ"


@pytest.mark.parametrize(
    "url",
    [
        "https://vimeo.com/123456",
        "https://www.youtube.com/watch?v=short",
        "javascript:alert(1)",
        "https://evil.example/youtube.com/watch?v=dQw4w9WgXcQ",
        "not a url",
    ],
)
def test_youtube_video_id_rejects_anything_else(url):
    assert youtube_video_id(url) is None


def test_explainer_carries_overrides_into_toDict():
    explainer = explainer_from_platform_info({
        "explainer": {
            "title": {"en": "How it works"},
            "text": {"en": "Step one."},
            "video": "https://youtu.be/dQw4w9WgXcQ",
        }
    })
    assert explainer is not None
    assert explainer.toDict() == {
        "title": {"translations": {"en": "How it works"}},
        "text": {"translations": {"en": "Step one."}},
        "videoUrl": "https://youtu.be/dQw4w9WgXcQ",
    }


def test_explainer_skips_malformed_values_so_the_defaults_show():
    explainer = explainer_from_platform_info({
        "explainer": {"title": "plain string", "text": {"en": "Kept"}, "video": "https://vimeo.com/1"}
    })
    assert explainer is not None
    assert explainer.toDict() == {"text": {"translations": {"en": "Kept"}}}


@pytest.mark.parametrize("platform_info", [None, {}, {"explainer": None}, {"explainer": {}}, {"explainer": "x"}])
def test_explainer_absent_or_empty_is_none(platform_info):
    assert explainer_from_platform_info(platform_info) is None


def test_load_explainer_missing_config_is_none():
    assert load_explainer("no_such_platform") is None


# --- file-selection page help ---------------------------------------------------


def test_upload_help_is_always_there_with_the_front_ends_defaults():
    for platform_info in (None, {}, {"upload_help": None}, {"upload_help": "x"}):
        assert upload_help_from_platform_info(platform_info).toDict() == {"__type__": "PropsUIPromptUploadHelp"}
    assert load_upload_help("no_such_platform").toDict() == {"__type__": "PropsUIPromptUploadHelp"}


def test_upload_help_carries_overrides_and_skips_malformed_ones():
    help_ = upload_help_from_platform_info({"upload_help": {"title": {"en": "Where is my file?"}, "text": "plain"}})
    assert help_.toDict() == {
        "__type__": "PropsUIPromptUploadHelp",
        "title": {"translations": {"en": "Where is my file?"}},
    }


# --- consent-page layout ------------------------------------------------------

from port.helpers.table_extractor import consent_layout_from_platform_info, load_consent_layout


def test_consent_layout_name_applies_to_every_screen():
    layout = consent_layout_from_platform_info({"consent_layout": "compact"})
    assert layout is not None
    assert layout.toDict() == {"default": "compact"}


def test_consent_layout_with_a_small_screen_layout():
    layout = consent_layout_from_platform_info({"consent_layout": {"small_screen": "compact"}})
    assert layout is not None
    assert layout.toDict() == {"default": "single_page", "smallScreen": "compact"}


@pytest.mark.parametrize(
    "platform_info",
    [None, {}, {"consent_layout": None}, {"consent_layout": "carousel"}, {"consent_layout": {"default": 3}}],
)
def test_consent_layout_absent_or_unknown_is_none_so_the_default_shows(platform_info):
    assert consent_layout_from_platform_info(platform_info) is None


def test_load_consent_layout_missing_config_is_none():
    assert load_consent_layout("no_such_platform") is None

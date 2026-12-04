"""The checks on column types and tiles (ADR-0058, ``port/helpers/tiles_config.py``)."""
import re
from pathlib import Path

from port.helpers.tiles_config import TILE_COLORS, TILE_STATISTICS, validate_column_types, validate_tiles


def _entry(**extra):
    return {
        "headers": {name: {"en": name} for name in ("id", "role", "text", "when", "flag", "items", "amount")},
        "column_types": {
            "id": "identifier", "role": "category", "text": "text", "flag": "boolean",
            "items": "list", "amount": "number",
        },
        "date_columns": {"when": {"encoding": "epoch-seconds"}},
        **extra,
    }


def _tiles(*stats, where=None, **tile):
    tiles = []
    for i, s in enumerate(stats):
        t = {"title": {"en": f"Tile {i}"}, "stats": {"x": s}, **tile}
        if where is not None:
            t["where"] = where
        tiles.append(t)
    return {"type": "tiles", "title": {"en": "Row"}, "tiles": tiles}


def test_a_statistic_on_a_column_of_an_accepted_type_passes():
    viz = _tiles(
        {"statistic": "rows"},
        {"statistic": "distinct", "column": "id"},
        {"statistic": "per_value", "column": "id", "measure": "median"},
        {"statistic": "most_common", "column": "role", "output": "share"},
        {"statistic": "most_common", "column": "when", "dateFormat": "hour_cycle"},
        {"statistic": "share", "column": "role", "is": ["user"]},
        {"statistic": "share_true", "column": "flag"},
        {"statistic": "share_nonempty", "column": "items"},
        {"statistic": "earliest", "column": "when", "dateFormat": "month"},
        {"statistic": "latest", "column": "when"},
        {"statistic": "top_word", "column": "text", "output": "count"},
        {"statistic": "number", "column": "amount", "measure": "sum"},
        where={"column": "role", "is": "user"},
    )
    assert validate_tiles(_entry(), viz, "v") == []


def test_a_statistic_on_a_column_of_another_type_is_reported():
    errors = validate_tiles(_entry(), _tiles({"statistic": "top_word", "column": "role"}), "v")
    assert errors == ["v.tiles[0].stats['x'].column: 'role' is a category column; this reads a column of type text"]


def test_a_column_without_a_declared_type_is_reported():
    entry = _entry(column_types={})
    errors = validate_tiles(entry, _tiles({"statistic": "distinct", "column": "id"}), "v")
    assert errors == ["v.tiles[0].stats['x'].column: declare the type of 'id' in column_types"]


def test_a_date_is_a_column_in_date_columns():
    entry = _entry()
    assert validate_tiles(entry, _tiles({"statistic": "earliest", "column": "when"}), "v") == []
    errors = validate_tiles(entry, _tiles({"statistic": "most_common", "column": "when"}), "v")
    assert any("dateFormat" in e for e in errors)
    errors = validate_tiles(entry, _tiles({"statistic": "most_common", "column": "role", "dateFormat": "day"}), "v")
    assert any("only for a date column" in e for e in errors)


def test_unknown_statistics_colours_columns_and_slots_are_reported():
    viz = _tiles({"statistic": "mode", "column": "role"}, color="beige")
    errors = validate_tiles(_entry(), viz, "v")
    assert any("unknown statistic 'mode'" in e for e in errors)
    assert any("unknown colour 'beige'" in e for e in errors)

    viz = _tiles({"statistic": "distinct", "column": "nope"})
    assert validate_tiles(_entry(), viz, "v") == ["v.tiles[0].stats['x'].column: 'nope' is not a column in headers"]

    viz = _tiles({"statistic": "rows"})
    viz["tiles"][0]["detail"] = {"en": "in {y} rows"}
    assert validate_tiles(_entry(), viz, "v") == ["v.tiles[0].detail['en']: {y} names no statistic of this tile"]


def test_a_where_reads_a_category_or_boolean_column():
    viz = _tiles({"statistic": "rows"}, where={"column": "text", "is": "hello"})
    assert validate_tiles(_entry(), viz, "v") == [
        "v.tiles[0].where.column: 'text' is a text column; this reads a column of type identifier, category, boolean"
    ]


def test_column_types_name_known_columns_and_types():
    entry = _entry(column_types={"role": "category", "ghost": "text", "id": "uuid", "text": "date"})
    assert validate_column_types(entry, "t") == [
        "t.column_types['ghost']: not a column in headers",
        "t.column_types['id']: unknown type 'uuid'; use one of 'identifier', 'category', 'text', 'number', 'boolean', 'list', 'date'",
        "t.column_types['text']: a date column needs its encoding in date_columns",
    ]


# The front end's lists, read from its source (this suite runs under plain pytest).
_TYPES_TS = (
    Path(__file__).resolve().parents[3]
    / "packages" / "data-collector" / "src" / "components" / "consent_form_viz" / "visualizations" / "types.ts"
)


def _ts_list(name: str) -> list[str]:
    match = re.search(rf"export const {name} = \[(?P<members>[^\]]*)\] as const", _TYPES_TS.read_text(encoding="utf-8"))
    assert match, f"{name} = [...] as const not found in {_TYPES_TS}"
    return re.findall(r"['\"]([^'\"]+)['\"]", match.group("members"))


def test_tile_statistics_match_the_typescript_list():
    assert _ts_list("TILE_STATISTICS") == list(TILE_STATISTICS)


def test_tile_colours_match_the_typescript_list():
    assert _ts_list("TILE_COLORS") == list(TILE_COLORS)

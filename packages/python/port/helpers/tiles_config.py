"""Column types and the checks on a table's tiles (ADR-0058).

A tile's statistic is defined by the type of the column it reads, never by platform: a table
declares each column's type in ``column_types`` (dates in ``date_columns``, which also carries
their encoding), and this module checks that every statistic reads a column of a type it
accepts. The front end computes the statistics without knowing the types
(``prepareTilesData.ts``); a mismatch is reported here, when the config is generated.

The type vocabulary is provisional: it is being settled together with the extractor redesign,
and will follow that vocabulary once decided.
"""

import re
from typing import Any

#: The column types a table may declare in ``column_types``. ``date`` is a column in
#: ``date_columns``; declaring it here as well is allowed, not needed.
COLUMN_TYPES: tuple[str, ...] = ("identifier", "category", "text", "number", "boolean", "list", "date")

#: Each tile statistic and the column types it reads (``None``: it reads no column). The names
#: are the front end's ``TILE_STATISTICS`` (visualizations/types.ts), pinned by
#: test_tiles_config.py.
TILE_STATISTICS: dict[str, tuple[str, ...] | None] = {
    "rows": None,
    "distinct": ("identifier", "category"),
    "per_value": ("identifier", "category"),
    "most_common": ("identifier", "category", "date"),
    "share": ("category",),
    "share_true": ("boolean",),
    "share_nonempty": ("list", "text"),
    "earliest": ("date",),
    "latest": ("date",),
    "top_word": ("text",),
    "number": ("number",),
}

#: The tiles' colours by name (``TILE_COLORS`` in visualizations/types.ts, pinned by the same test).
TILE_COLORS: tuple[str, ...] = ("blue", "orange", "green", "purple", "teal", "pink", "yellow", "coral", "slate")

#: The column types a tile's ``where`` may filter on.
_WHERE_TYPES: tuple[str, ...] = ("identifier", "category", "boolean")

_MEASURES: tuple[str, ...] = ("median", "mean", "max", "min")
_DATE_UNITS: tuple[str, ...] = ("year", "month", "day")
_DATE_FORMATS: tuple[str, ...] = (*_DATE_UNITS, "hour_cycle", "weekday_cycle", "month_cycle")
_NAME = re.compile(r"^\w+$")
_SLOT = re.compile(r"\{(\w+)\}")

#: A tile's participant-facing text bundles.
TILE_TEXT_FIELDS: tuple[str, ...] = ("title", "help", "value", "detail")


def column_type(entry: dict[str, Any], column: str) -> str | None:
    """The declared type of *column* in a table config *entry*, or ``None`` when undeclared."""
    date_columns = entry.get("date_columns")
    if isinstance(date_columns, dict) and column in date_columns:
        return "date"
    types = entry.get("column_types")
    declared = types.get(column) if isinstance(types, dict) else None
    return declared if isinstance(declared, str) else None


def validate_column_types(entry: dict[str, Any], prefix: str) -> list[str]:
    """Errors in a table's ``column_types``: unknown columns and unknown types."""
    types = entry.get("column_types")
    if not isinstance(types, dict):
        return []
    errors: list[str] = []
    headers = entry.get("headers") or {}
    date_columns = entry.get("date_columns") if isinstance(entry.get("date_columns"), dict) else {}
    for column, name in types.items():
        where = f"{prefix}.column_types[{column!r}]"
        if column not in headers:
            errors.append(f"{where}: not a column in headers")
        if name not in COLUMN_TYPES:
            errors.append(f"{where}: unknown type {name!r}; use one of {', '.join(map(repr, COLUMN_TYPES))}")
        elif name == "date" and column not in date_columns:
            errors.append(f"{where}: a date column needs its encoding in date_columns")
    return errors


def validate_tiles(entry: dict[str, Any], viz: dict[str, Any], where: str) -> list[str]:
    """Errors in a ``tiles`` visualization *viz* of table config *entry*."""
    tiles = viz.get("tiles")
    if not isinstance(tiles, list) or len(tiles) == 0:
        return [f"{where}.tiles: give a list of one or more tiles"]
    errors: list[str] = []
    for ti, tile in enumerate(tiles):
        at = f"{where}.tiles[{ti}]"
        if not isinstance(tile, dict):
            errors.append(f"{at}: must be an object")
            continue
        if not isinstance(tile.get("title"), dict):
            errors.append(f"{at}.title: missing; give the tile a title")
        if "color" in tile and tile["color"] not in TILE_COLORS:
            errors.append(f"{at}.color: unknown colour {tile['color']!r}; use one of {', '.join(map(repr, TILE_COLORS))}")
        if "icon" in tile and not isinstance(tile["icon"], str):
            errors.append(f"{at}.icon: give a Lucide icon name, as 'message-circle'")
        if "where" in tile:
            errors.extend(_validate_where(entry, tile["where"], f"{at}.where"))

        stats = tile.get("stats")
        if not isinstance(stats, dict) or len(stats) == 0:
            errors.append(f"{at}.stats: give one or more named statistics")
            continue
        for name, statistic in stats.items():
            if not _NAME.match(str(name)):
                errors.append(f"{at}.stats[{name!r}]: a name of letters, digits and underscores only")
            errors.extend(_validate_statistic(entry, statistic, f"{at}.stats[{name!r}]"))

        for field in ("value", "detail"):
            bundle = tile.get(field)
            if not isinstance(bundle, dict):
                continue
            for locale, text in bundle.items():
                for slot in _SLOT.findall(text if isinstance(text, str) else ""):
                    if slot not in stats:
                        errors.append(f"{at}.{field}[{locale!r}]: {{{slot}}} names no statistic of this tile")
    return errors


def _validate_where(entry: dict[str, Any], condition: Any, at: str) -> list[str]:
    if not isinstance(condition, dict) or "column" not in condition or "is" not in condition:
        return [f"{at}: give a column and the value(s) it 'is'"]
    errors = _check_column(entry, condition["column"], _WHERE_TYPES, at)
    if not _is_values(condition["is"]):
        errors.append(f"{at}.is: a value, or a non-empty list of values, as text")
    return errors


def _validate_statistic(entry: dict[str, Any], statistic: Any, at: str) -> list[str]:
    if not isinstance(statistic, dict):
        return [f"{at}: must be an object"]
    name = statistic.get("statistic")
    if name not in TILE_STATISTICS:
        return [f"{at}.statistic: unknown statistic {name!r}; use one of {', '.join(map(repr, TILE_STATISTICS))}"]
    accepted = TILE_STATISTICS[name]
    if accepted is None:
        return []
    errors = _check_column(entry, statistic.get("column"), accepted, at)
    kind = column_type(entry, statistic.get("column", "")) if isinstance(statistic.get("column"), str) else None

    if name == "per_value" and statistic.get("measure") not in _MEASURES:
        errors.append(f"{at}.measure: one of {', '.join(map(repr, _MEASURES))}")
    if name == "number" and statistic.get("measure") not in (*_MEASURES, "sum"):
        errors.append(f"{at}.measure: one of {', '.join(map(repr, (*_MEASURES, 'sum')))}")
    if name == "share" and not _is_values(statistic.get("is")):
        errors.append(f"{at}.is: the value, or a non-empty list of values, whose share to give")
    if name == "most_common":
        date_format = statistic.get("dateFormat")
        if kind == "date" and date_format not in _DATE_FORMATS:
            errors.append(f"{at}.dateFormat: a date is grouped by one of {', '.join(map(repr, _DATE_FORMATS))}")
        if kind != "date" and date_format is not None:
            errors.append(f"{at}.dateFormat: only for a date column")
        if statistic.get("output", "value") not in ("value", "count", "share"):
            errors.append(f"{at}.output: one of 'value', 'count', 'share'")
    if name in ("earliest", "latest") and statistic.get("dateFormat", "day") not in _DATE_UNITS:
        errors.append(f"{at}.dateFormat: one of {', '.join(map(repr, _DATE_UNITS))}")
    if name == "top_word" and statistic.get("output", "value") not in ("value", "count"):
        errors.append(f"{at}.output: one of 'value', 'count'")
    return errors


def _check_column(entry: dict[str, Any], column: Any, accepted: tuple[str, ...], at: str) -> list[str]:
    if not isinstance(column, str):
        return [f"{at}.column: missing; name the column to read"]
    if column not in (entry.get("headers") or {}):
        return [f"{at}.column: {column!r} is not a column in headers"]
    kind = column_type(entry, column)
    if kind is None:
        return [f"{at}.column: declare the type of {column!r} in column_types"]
    if kind not in accepted:
        return [f"{at}.column: {column!r} is a {kind} column; this reads a column of type {', '.join(accepted)}"]
    return []


def _is_values(value: Any) -> bool:
    if isinstance(value, str):
        return True
    return isinstance(value, list) and len(value) > 0 and all(isinstance(v, str) for v in value)

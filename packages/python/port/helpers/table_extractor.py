"""
TableConfig dataclass, config loaders, and generic extraction runner.
"""

import importlib.resources
import json
import logging
from collections import Counter
from dataclasses import dataclass, field
from typing import Any, Callable, cast

import pandas as pd

import port.api.props as props
import port.api.d3i_props as d3i_props
from port.api.d3i_props import ExtractionResult

logger = logging.getLogger(__name__)


@dataclass
class TableConfig:
    """Full specification for a single extracted table shown in the UI.

    Parameters
    ----------
    id:
        Unique identifier for the table, used internally by the consent form.
    extractor:
        Callable with signature ``(reader, errors, **kwargs) -> pd.DataFrame``
        that extracts the data for this table.
    title:
        Human-readable table title as a ``props.Translatable`` mapping.
    description:
        Human-readable table description as a ``props.Translatable`` mapping.
    headers:
        Mapping of DataFrame column names to ``props.Translatable`` labels
        shown as column headers in the UI.
    extractor_kwargs:
        Extra keyword arguments forwarded to ``extractor`` beyond the mandatory
        ``reader`` and ``errors`` parameters.
    visualizations:
        Optional list of visualization descriptors passed directly to
        ``PropsUIPromptConsentFormTableViz``. Each may carry a ``help``
        locale dict that replaces the default help for its type.
    variables:
        Optional list of column names to include in the extracted DataFrame.
        ``None`` (default) keeps all columns produced by the extractor.
        Column names not present in the DataFrame are silently ignored.
    date_columns:
        Per date column, the encoding spec the front end interprets (ADR-0043).
    help:
        Optional help shown from the button next to the table title, as a
        ``props.Translatable``. ``None`` shows the default help for tables.
    summary_columns:
        Optional one or two column names a row shows while folded on a phone
        (its card's title and second line). ``None`` uses the default: the
        first column and the first declared date column.
    view:
        Optional name of the view the table's donated rows are presented in
        (``d3i_props.TABLE_VIEWS``, ADR-0050). ``None`` shows the table.
    phone_view:
        Optional view for phones (screens narrower than 640 px), a name from the
        same list. ``None`` shows ``view`` on every screen.
    """

    id: str
    extractor: Callable[..., pd.DataFrame]
    title: props.Translatable
    description: props.Translatable
    headers: dict[str, props.Translatable]
    extractor_kwargs: dict[str, Any] = field(default_factory=dict)
    visualizations: list[dict[str, Any]] = field(default_factory=list)
    variables: list[str] | None = None
    date_columns: dict[str, dict[str, Any]] = field(default_factory=dict)
    help: props.Translatable | None = None
    summary_columns: list[str] | None = None
    view: str | None = None
    phone_view: str | None = None


def _build_config(
    raw: dict,
    registry: dict[str, Callable[..., pd.DataFrame]],
) -> list[TableConfig]:
    """Build ``TableConfig`` objects from a parsed config dict.

    Parameters
    ----------
    raw:
        Parsed configuration dict with a top-level ``"tables"`` list.
    registry:
        Mapping from extractor name strings to callable extractor functions.

    Returns
    -------
    list[TableConfig]
        One ``TableConfig`` per entry in ``raw["tables"]``.

    Raises
    ------
    KeyError
        If an entry references an extractor name not present in *registry*.
    """
    configs: list[TableConfig] = []
    for entry in raw["tables"]:
        extractor_fn = registry[entry["extractor"]]
        headers = {
            col: props.Translatable(translations)
            for col, translations in entry["headers"].items()
        }
        configs.append(TableConfig(
            id=entry["id"],
            extractor=extractor_fn,
            title=props.Translatable(entry["title"]),
            description=props.Translatable(entry["description"]),
            headers=headers,
            extractor_kwargs=entry.get("extractor_kwargs", {}),
            visualizations=entry.get("visualizations", []),
            variables=entry.get("variables", None),
            date_columns=entry.get("date_columns", {}),
            help=props.Translatable(entry["help"]) if entry.get("help") else None,
            summary_columns=entry.get("summary_columns"),
            view=entry.get("view"),
            phone_view=entry.get("phone_view"),
        ))
    return configs



def load_port_config(
    registry: dict[str, Callable[..., pd.DataFrame]],
    platform: str,
) -> list[TableConfig]:
    """Load the config for *platform* from ``configs/<platform>_config.json``.

    Parameters
    ----------
    registry:
        Mapping from extractor name strings to callable extractor functions.
    platform:
        Platform name, e.g. ``"chatgpt"``.

    Returns
    -------
    list[TableConfig]

    Raises
    ------
    KeyError
        If a table entry references an extractor name not present in *registry*.
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    raw = json.loads(ref.read_text(encoding="utf-8"))
    return _build_config(raw, registry)


def load_public_key_pem(platform: str) -> str | None:
    """Return the RSA public key PEM from the platform config, or None.

    The key lives at ``platform_info.public_key_pem`` in
    ``configs/<platform>_config.json``.  When absent — or when the config
    file does not exist at all — returns None so the platform donates
    plaintext (unchanged from the pre-encryption baseline).
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    try:
        raw = json.loads(ref.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError):
        return None
    return raw.get("platform_info", {}).get("public_key_pem")


def load_reference_timezone(platform: str) -> str | None:
    """Return ``platform_info.timezone`` from the platform config, or None for the default.

    Same lifecycle as ``load_public_key_pem``: read once per session; absent, null or a
    missing config file all mean "not configured" (the front end then uses its default).
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    try:
        raw = json.loads(ref.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError):
        return None
    zone = (raw.get("platform_info") or {}).get("timezone")
    return zone.strip() if isinstance(zone, str) and zone.strip() else None


def _optional_translatable(value: Any) -> props.Translatable | None:
    """A locale dict from config JSON as a ``Translatable``; anything else as None."""
    return props.Translatable(cast(props.Translations, value)) if isinstance(value, dict) else None


def explainer_from_platform_info(platform_info: Any) -> d3i_props.ConsentExplainer | None:
    """Build the consent-page explainer overrides from a config's ``platform_info``.

    Each of ``explainer.title``, ``explainer.text`` (locale dicts) and
    ``explainer.video`` (a YouTube URL) is optional. A malformed value is
    skipped so the default shows; ``port_config_validator`` reports it.
    """
    entry = platform_info.get("explainer") if isinstance(platform_info, dict) else None
    if not isinstance(entry, dict):
        return None
    video = entry.get("video")
    explainer = d3i_props.ConsentExplainer(
        title=_optional_translatable(entry.get("title")),
        text=_optional_translatable(entry.get("text")),
        video_url=video if isinstance(video, str) and d3i_props.youtube_video_id(video) else None,
    )
    return explainer if explainer.toDict() else None


def upload_help_from_platform_info(platform_info: Any) -> d3i_props.PropsUIPromptUploadHelp:
    """Build the file-selection page's help from a config's ``platform_info.upload_help``.

    ``upload_help.title`` and ``upload_help.text`` (locale dicts) are optional overrides of
    the front end's defaults; without them, or when malformed (``port_config_validator``
    reports it), the defaults show. The help itself is always shown.
    """
    entry = platform_info.get("upload_help") if isinstance(platform_info, dict) else None
    if not isinstance(entry, dict):
        return d3i_props.PropsUIPromptUploadHelp()
    return d3i_props.PropsUIPromptUploadHelp(
        title=_optional_translatable(entry.get("title")),
        text=_optional_translatable(entry.get("text")),
    )


def consent_layout_from_platform_info(platform_info: Any) -> d3i_props.ConsentLayout | None:
    """Build the consent-page layout from a config's ``platform_info.consent_layout``.

    Either a layout name (used on every screen size) or
    ``{"default": <name>, "small_screen": <name>}`` with both keys optional.
    An unknown name is skipped so the default shows; ``port_config_validator``
    reports it.
    """
    value = platform_info.get("consent_layout") if isinstance(platform_info, dict) else None
    if isinstance(value, str):
        value = {"default": value}
    if not isinstance(value, dict):
        return None

    def known(name: Any) -> str | None:
        return name if name in d3i_props.CONSENT_LAYOUTS else None

    default, small_screen = known(value.get("default")), known(value.get("small_screen"))
    if default is None and small_screen is None:
        return None
    return d3i_props.ConsentLayout(
        default=default or d3i_props.DEFAULT_CONSENT_LAYOUT,
        small_screen=small_screen,
    )


def load_consent_layout(platform: str) -> d3i_props.ConsentLayout | None:
    """Return the consent-page layout from the platform config, or None for the default.

    Same lifecycle as ``load_reference_timezone``; see ``consent_layout_from_platform_info``.
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    try:
        raw = json.loads(ref.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError):
        return None
    return consent_layout_from_platform_info(raw.get("platform_info"))


def load_explainer(platform: str) -> d3i_props.ConsentExplainer | None:
    """Return the consent-page explainer overrides from the platform config, or None.

    Same lifecycle as ``load_reference_timezone``; see ``explainer_from_platform_info``.
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    try:
        raw = json.loads(ref.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError):
        return None
    return explainer_from_platform_info(raw.get("platform_info"))


def load_upload_help(platform: str) -> d3i_props.PropsUIPromptUploadHelp:
    """Return the file-selection page's help, with the platform config's overrides if any.

    Same lifecycle as ``load_explainer``; see ``upload_help_from_platform_info``.
    """
    config_filename = f"{platform.lower()}_config.json"
    ref = importlib.resources.files("port") / "configs" / config_filename
    try:
        raw = json.loads(ref.read_text(encoding="utf-8"))
    except (FileNotFoundError, OSError):
        return d3i_props.PropsUIPromptUploadHelp()
    return upload_help_from_platform_info(raw.get("platform_info"))


def run_extraction(reader, errors: Counter, config: list[TableConfig]) -> ExtractionResult:
    """Run a config-driven extraction and return non-empty tables.

    Parameters
    ----------
    reader:
        Archive reader passed as the first argument to each extractor.
    errors:
        Mutable counter that accumulates error type counts.  Updated in-place
        by individual extractors.
    config:
        List of ``TableConfig`` objects describing which extractors to run and
        how their output should be presented in the UI.

    Returns
    -------
    ExtractionResult
        Contains only non-empty tables together with the accumulated error counter.
    """
    tables = []
    for table_cfg in config:
        before = Counter(errors)
        df = table_cfg.extractor(reader, errors, **table_cfg.extractor_kwargs)
        # This extractor's own counts are donated with its table (ADR-0053);
        # `errors` keeps the total for the host log and the participant notice.
        table_errors = errors - before
        if table_cfg.variables is not None:
            df = df[[c for c in table_cfg.variables if c in df.columns]]
        table = d3i_props.PropsUIPromptConsentFormTableViz(
            id=table_cfg.id,
            data_frame=df,
            title=table_cfg.title,
            description=table_cfg.description,
            headers=table_cfg.headers,
            visualizations=table_cfg.visualizations if table_cfg.visualizations else None,
            date_columns=table_cfg.date_columns or None,
            help=table_cfg.help,
            summary_columns=table_cfg.summary_columns,
            view=table_cfg.view,
            phone_view=table_cfg.phone_view,
            extraction_errors=dict(table_errors),
        )
        tables.append(table)

    return ExtractionResult(
        tables=[t for t in tables if not t.data_frame.empty],
        errors=errors,
    )

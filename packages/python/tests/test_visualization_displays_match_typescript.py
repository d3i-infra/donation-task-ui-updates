"""Pins ``VISUALIZATION_DISPLAYS`` (Python) and ``VISUALIZATION_DISPLAYS`` (TypeScript) together.

The config validator accepts exactly the ``display`` names the front end draws
(ADR-0048). Reads the TypeScript source directly, like
test_date_encodings_match_typescript.py, since this suite runs under plain
pytest.
"""
import re
from pathlib import Path

from port.helpers.port_config_validator import VISUALIZATION_DISPLAYS

_REPO_ROOT = Path(__file__).resolve().parents[3]
_TYPES_TS = (
    _REPO_ROOT
    / "packages" / "data-collector" / "src" / "components" / "consent_form_viz"
    / "visualization_plugin" / "types.ts"
)

_NAMES_RE = re.compile(r"export const VISUALIZATION_DISPLAYS = \[(?P<members>[^\]]*)\] as const")
_DEFAULT_RE = re.compile(
    r"export const DEFAULT_VISUALIZATION_DISPLAY: VisualizationDisplay = ['\"](?P<name>[^'\"]+)['\"]"
)


def test_visualization_displays_match_the_typescript_list():
    text = _TYPES_TS.read_text(encoding="utf-8")
    match = _NAMES_RE.search(text)
    assert match, f"VISUALIZATION_DISPLAYS = [...] as const not found in {_TYPES_TS}"
    ts_names = re.findall(r"['\"]([^'\"]+)['\"]", match.group("members"))
    assert tuple(ts_names) == VISUALIZATION_DISPLAYS


def test_the_typescript_default_is_a_known_display():
    text = _TYPES_TS.read_text(encoding="utf-8")
    match = _DEFAULT_RE.search(text)
    assert match, f"DEFAULT_VISUALIZATION_DISPLAY not found in {_TYPES_TS}"
    assert match.group("name") in VISUALIZATION_DISPLAYS

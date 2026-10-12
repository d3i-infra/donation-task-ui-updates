"""Pins ``CONSENT_LAYOUTS`` (Python) and ``CONSENT_LAYOUT_NAMES`` (TypeScript) together.

The config validator accepts exactly the layouts the front end can render
(ADR-0047). Reads the TypeScript source directly, like
test_date_encodings_match_typescript.py, since this suite runs under plain
pytest.
"""
import re
from pathlib import Path

from port.api.d3i_props import CONSENT_LAYOUTS, DEFAULT_CONSENT_LAYOUT

_REPO_ROOT = Path(__file__).resolve().parents[3]
_LAYOUT_NAMES_TS = (
    _REPO_ROOT
    / "packages" / "data-collector" / "src" / "components" / "consent_form_viz"
    / "layouts" / "layout_names.ts"
)

_NAMES_RE = re.compile(r"export const CONSENT_LAYOUT_NAMES = \[(?P<members>[^\]]*)\] as const")
_DEFAULT_RE = re.compile(r"export const DEFAULT_CONSENT_LAYOUT: ConsentLayoutName = ['\"](?P<name>[^'\"]+)['\"]")


def test_consent_layouts_match_the_typescript_list():
    text = _LAYOUT_NAMES_TS.read_text(encoding="utf-8")
    match = _NAMES_RE.search(text)
    assert match, f"CONSENT_LAYOUT_NAMES = [...] as const not found in {_LAYOUT_NAMES_TS}"
    ts_names = re.findall(r"['\"]([^'\"]+)['\"]", match.group("members"))
    assert tuple(ts_names) == CONSENT_LAYOUTS


def test_default_layout_matches_the_typescript_default():
    text = _LAYOUT_NAMES_TS.read_text(encoding="utf-8")
    match = _DEFAULT_RE.search(text)
    assert match, f"DEFAULT_CONSENT_LAYOUT not found in {_LAYOUT_NAMES_TS}"
    assert match.group("name") == DEFAULT_CONSENT_LAYOUT

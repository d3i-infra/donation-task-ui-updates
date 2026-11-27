"""Pins ``TABLE_VIEWS`` (Python) and ``TABLE_VIEW_NAMES`` (TypeScript) together.

The config validator accepts exactly the views the front end can render (ADR-0050). Reads the
TypeScript source directly, like test_consent_layouts_match_typescript.py, since this suite runs
under plain pytest.
"""
import re
from pathlib import Path

from port.api.d3i_props import DEFAULT_TABLE_VIEW, TABLE_VIEWS

_REPO_ROOT = Path(__file__).resolve().parents[3]
_VIEW_NAMES_TS = (
    _REPO_ROOT
    / "packages" / "data-collector" / "src" / "components" / "consent_form_viz"
    / "views" / "view_names.ts"
)

_NAMES_RE = re.compile(r"export const TABLE_VIEW_NAMES = \[(?P<members>[^\]]*)\] as const")
_DEFAULT_RE = re.compile(r"export const DEFAULT_TABLE_VIEW: TableViewName = ['\"](?P<name>[^'\"]+)['\"]")


def test_table_views_match_the_typescript_list():
    text = _VIEW_NAMES_TS.read_text(encoding="utf-8")
    match = _NAMES_RE.search(text)
    assert match, f"TABLE_VIEW_NAMES = [...] as const not found in {_VIEW_NAMES_TS}"
    assert tuple(re.findall(r"['\"]([^'\"]+)['\"]", match.group("members"))) == TABLE_VIEWS


def test_default_view_matches_the_typescript_default():
    match = _DEFAULT_RE.search(_VIEW_NAMES_TS.read_text(encoding="utf-8"))
    assert match, f"DEFAULT_TABLE_VIEW not found in {_VIEW_NAMES_TS}"
    assert match.group("name") == DEFAULT_TABLE_VIEW

"""Small helpers shared by the registry, `list` and `task`: Markdown table cells, the module of a screen, row filters."""
from __future__ import annotations

from .model import Inventory


def cell(value) -> str:
    if value is None or value == []:
        return '—'
    if isinstance(value, (list, tuple)):
        value = ', '.join(str(v) for v in value)
    return str(value).replace('|', '\\|').replace('\n', ' ')


def table(headers: list[str], rows: list[list]) -> str:
    out = ['| ' + ' | '.join(headers) + ' |', '|' + '|'.join('---' for _ in headers) + '|']
    out += ['| ' + ' | '.join(cell(c) for c in row) + ' |' for row in rows]
    return '\n'.join(out) + '\n'


def module_of(inv: Inventory, screen: dict) -> str:
    obj = inv.by_id('objects').get(screen.get('object'))
    return obj['module'] if obj else 'Shared/System'


def filter_rows(inv: Inventory, *, site=None, module=None, obj=None, screen=None, status=None, kind='screens') -> list[dict]:
    """Rows of `kind` (screens | states | actions) matching every given filter; `status` is a closing status (N/A, OUT_OF_SCOPE) or `open`."""
    screens = inv.by_id('screens')

    def status_matches(row: dict) -> bool:
        return status is None or (row.get('status') or 'open') == status

    def screen_matches(s: dict) -> bool:
        return ((site is None or s['site'] == site) and (module is None or module_of(inv, s) == module)
                and (obj is None or s.get('object') == obj) and (screen is None or s['id'] == screen))

    if kind == 'screens':
        return [s for s in inv.screens if screen_matches(s) and status_matches(s)]
    rows = inv.states if kind == 'states' else inv.actions
    return [r for r in rows if r['screen'] in screens and screen_matches(screens[r['screen']]) and status_matches(r)]

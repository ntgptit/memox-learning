"""Load the screen registry (docs/screens/*.yaml) into plain dicts."""
from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import yaml

INVENTORY_FILES = {
    'sites': 'sites.yaml',
    'objects': 'objects.yaml',
    'screens': 'screens.yaml',
    'states': 'screen-states.yaml',
    'actions': 'actions.yaml',
    'exclusions': 'exclusions.yaml',
}

# `status` only closes an item: N/A (not applicable) or OUT_OF_SCOPE, always with a `reason`. An item without `status` is open.
CLOSED_STATUSES = ('N/A', 'OUT_OF_SCOPE')
LIFECYCLES = ('EXISTING', 'PLANNED', 'DEPRECATED')
STATE_CATEGORIES = ('data', 'interaction', 'access', 'connectivity', 'domain')
SCREEN_KINDS = ('route', 'layout', 'dialog', 'sheet', 'popover', 'toast', 'tab', 'view', 'wizard')
LAYOUTS = ('mobile', 'tablet', 'desktop')
VERIFY_METHODS = ('e2e', 'unit', 'visual', 'manual', 'axe')
PRIORITIES = ('primary', 'secondary')
ACTION_KINDS = ('navigation', 'form', 'filter', 'destructive', 'keyboard', 'gesture')


@dataclass
class Inventory:
    root: Path
    sites: list[dict] = field(default_factory=list)
    objects: list[dict] = field(default_factory=list)
    screens: list[dict] = field(default_factory=list)
    states: list[dict] = field(default_factory=list)
    actions: list[dict] = field(default_factory=list)
    exclusions: dict = field(default_factory=dict)

    def by_id(self, kind: str) -> dict[str, dict]:
        return {row['id']: row for row in getattr(self, kind) if isinstance(row, dict) and 'id' in row}

    def in_scope(self, screen: dict) -> bool:
        """A screen the app has and keeps: it exists and is not closed (N/A / out of scope)."""
        return screen.get('lifecycle') == 'EXISTING' and screen.get('status') not in CLOSED_STATUSES


def load(repo_root: Path, inventory_dir: Path | None = None) -> Inventory:
    directory = inventory_dir or repo_root / 'docs' / 'screens'
    inv = Inventory(root=repo_root)
    for key, name in INVENTORY_FILES.items():
        path = directory / name
        if not path.exists():
            continue
        data = yaml.safe_load(path.read_text(encoding='utf-8')) or {}
        if key == 'exclusions':
            inv.exclusions = data
        else:
            setattr(inv, key, data.get(key, []) or [])
    return inv

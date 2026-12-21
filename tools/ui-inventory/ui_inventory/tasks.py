"""Batch tasks over screens: a task file (docs/tasks/*.yaml) selects screens from the inventory by filter instead of listing them.

`python3 -m ui_inventory task expand <file>` resolves the selector into concrete screens (files, tests, states, actions) and the next batch of
work; `task check <file>` validates the file. The agent edits the file's `targets` itself to record progress. Nothing here edits any YAML.
"""
from __future__ import annotations

import fnmatch
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .model import Inventory
from .tables import module_of as _module_of

MODES = ('analyze', 'refactor', 'implement', 'verify')
TARGET_STATUSES = ('TODO', 'IN_PROGRESS', 'DONE', 'SKIPPED')
SCOPE_KEYS = ('site', 'module', 'object', 'kind', 'status', 'route', 'screens', 'exclude', 'include_closed')
DEFAULT_BATCH = 6
TASKS_DIR = 'docs/tasks'


@dataclass
class Resolved:
    task: dict
    screens: list[dict] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    stray_targets: list[str] = field(default_factory=list)  # progress entries whose screen is no longer in scope


def load_task(path: Path) -> dict:
    return yaml.safe_load(path.read_text(encoding='utf-8')) or {}


def _as_list(value) -> list:
    if value is None:
        return []
    return list(value) if isinstance(value, (list, tuple)) else [value]


def validate_task(inv: Inventory, task: dict) -> list[str]:
    errors = []
    for key in ('id', 'title', 'mode', 'instructions', 'scope'):
        if not task.get(key):
            errors.append(f'missing `{key}`')
    if task.get('mode') and task['mode'] not in MODES:
        errors.append(f'mode `{task["mode"]}` not one of {", ".join(MODES)}')
    scope = task.get('scope') or {}
    if not isinstance(scope, dict):
        return errors + ['`scope` must be a mapping']
    for key in scope:
        if key not in SCOPE_KEYS:
            errors.append(f'unknown scope key `{key}` (allowed: {", ".join(SCOPE_KEYS)})')
    sites = {s['id'] for s in inv.sites}
    objects = {o['id'] for o in inv.objects}
    screens = {s['id'] for s in inv.screens}
    for site in _as_list(scope.get('site')):
        if site not in sites:
            errors.append(f'scope.site: unknown site `{site}`')
    for obj in _as_list(scope.get('object')):
        if obj not in objects:
            errors.append(f'scope.object: unknown object `{obj}`')
    for key in ('screens', 'exclude'):
        for screen_id in _as_list(scope.get(key)):
            if screen_id not in screens:
                errors.append(f'scope.{key}: unknown screen `{screen_id}`')
    batch = task.get('batch_size', DEFAULT_BATCH)
    if not isinstance(batch, int) or batch < 1:
        errors.append('`batch_size` must be a positive integer')
    for screen_id, target in (task.get('targets') or {}).items():
        if screen_id not in screens:
            errors.append(f'targets: unknown screen `{screen_id}`')
        status = (target or {}).get('status')
        if status not in TARGET_STATUSES:
            errors.append(f'targets.{screen_id}: status `{status}` not one of {", ".join(TARGET_STATUSES)}')
    return errors


def resolve(inv: Inventory, task: dict) -> Resolved:
    result = Resolved(task=task, errors=validate_task(inv, task))
    if result.errors:
        return result
    scope = task['scope']
    sites, objects, kinds = _as_list(scope.get('site')), _as_list(scope.get('object')), _as_list(scope.get('kind'))
    modules, statuses, routes = _as_list(scope.get('module')), _as_list(scope.get('status')), _as_list(scope.get('route'))
    listed, excluded = set(_as_list(scope.get('screens'))), set(_as_list(scope.get('exclude')))
    include_closed = bool(scope.get('include_closed'))

    def matches(screen: dict) -> bool:
        if screen['id'] in excluded:
            return False
        if screen['id'] in listed:
            return True
        if not include_closed and not inv.in_scope(screen):
            return False
        if sites and screen['site'] not in sites:
            return False
        if objects and screen.get('object') not in objects:
            return False
        if kinds and screen['kind'] not in kinds:
            return False
        if modules and _module_of(inv, screen) not in modules:
            return False
        if statuses and (screen.get('status') or 'open') not in statuses:
            return False
        if routes and not any(fnmatch.fnmatch(screen.get('route') or '', pattern) for pattern in routes):
            return False
        # a task that names no filter and no screens selects nothing, never the whole app by accident
        return bool(sites or objects or kinds or modules or statuses or routes)

    result.screens = [s for s in inv.screens if matches(s)]
    in_scope_ids = {s['id'] for s in result.screens}
    result.stray_targets = sorted(set(task.get('targets') or {}) - in_scope_ids)
    return result


def _progress(task: dict, screen_id: str) -> str:
    return ((task.get('targets') or {}).get(screen_id) or {}).get('status', 'TODO')


def render(inv: Inventory, result: Resolved, path: str = TASKS_DIR + '/<task>.yaml') -> str:
    task = result.task
    if result.errors:
        return 'Task file is invalid:\n' + '\n'.join(f'- {e}' for e in result.errors)
    states, actions = {}, {}
    for state in inv.states:
        states.setdefault(state['screen'], []).append(state)
    for action in inv.actions:
        actions.setdefault(action['screen'], []).append(action)
    batch_size = task.get('batch_size', DEFAULT_BATCH)
    counts = {s: sum(1 for x in result.screens if _progress(task, x['id']) == s) for s in TARGET_STATUSES}
    todo = [s for s in result.screens if _progress(task, s['id']) in ('TODO', 'IN_PROGRESS')]
    batch = todo[:batch_size]

    out = [f'# {task["id"]} — {task["title"]}', '', f'Mode: {task["mode"]} · {len(result.screens)} screens in scope · '
           + ' · '.join(f'{k} {v}' for k, v in counts.items()), '', '## Instructions', '', str(task['instructions']).strip(), '']
    if not result.screens:
        out += ['## Scope resolved to no screen', '', 'Check the filters; a task with no filter and no `screens` selects nothing.']
        return '\n'.join(out)
    out += [f'## Next batch ({len(batch)} of {len(todo)} remaining, batch_size {batch_size})', '']
    for screen in batch:
        files = {'route_files': screen.get('route_files'), 'impl': screen.get('impl'), 'tests': screen.get('tests')}
        out.append(f'### {screen["id"]} — {screen["name"]} ({screen["kind"]}, {_progress(task, screen["id"])})')
        out.append(f'- site {screen["site"]} · object {screen.get("object") or "—"} · route {screen.get("route") or "—"} · roles {", ".join(screen.get("roles") or []) or "—"}')
        for label, value in files.items():
            if value:
                out.append(f'- {label}: {", ".join(value)}')
        out.append(f'- states ({len(states.get(screen["id"], []))}): ' + ('; '.join(s['state'] for s in states.get(screen['id'], [])) or '—'))
        out.append(f'- actions ({len(actions.get(screen["id"], []))}): ' + ('; '.join(a['action'] for a in actions.get(screen['id'], [])) or '—'))
        out.append('')
    rest = [s for s in todo if s not in batch]
    if rest:
        out += ['## Remaining after this batch', '', ', '.join(s['id'] for s in rest), '']
    if result.stray_targets:
        out += ['## Progress entries outside the current scope (the inventory changed; ask the owner before removing)', '',
                ', '.join(result.stray_targets), '']
    out += ['## Recording progress', '',
            f'After each screen edit `targets.<SCR-ID>` in `{path}`: `{{status: DONE, notes: "<what changed or found; evidence>"}}` '
            '(`SKIPPED` needs a reason). Do not mark DONE without the verification the instructions ask for.']
    return '\n'.join(out)


def summary_line(inv: Inventory, path: Path) -> str:
    result = resolve(inv, load_task(path))
    if result.errors:
        return f'{path.name}\tINVALID ({len(result.errors)} errors)'
    done = sum(1 for s in result.screens if _progress(result.task, s['id']) in ('DONE', 'SKIPPED'))
    return f'{path.name}\t{result.task["mode"]}\t{done}/{len(result.screens)} done\t{result.task["title"]}'

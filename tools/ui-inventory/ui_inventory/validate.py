"""Validate the screen registry (docs/screens/*.yaml): schema, ids, references, and two-way coverage against the code and the documents."""
from __future__ import annotations

import re
from pathlib import Path

import yaml

from .state_audit import audit as audit_states
from .model import (ACTION_KINDS, CLOSED_STATUSES, LAYOUTS, LIFECYCLES, PRIORITIES, SCREEN_KINDS, STATE_CATEGORIES, VERIFY_METHODS,
                    Inventory)

WEB_SRC = Path('apps/web/src')
ROUTES_DIR = WEB_SRC / 'routes'
SCREENS_GLOB = 'features/*/screens/*.tsx'
# A file that draws an overlay (dialog, sheet, popover, drawer) is a screen of its own or part of one.
OVERLAY_PATTERN = re.compile(r'<(Dialog|AlertDialog|BottomSheet|Drawer|Popover|FormDialog|ConfirmDialog|RequiredDialog)\b|^export function \w+(Dialog|Sheet)\b', re.M)
ID_PATTERNS = {
    'sites': re.compile(r'^SITE-[A-Z0-9-]+$'),
    'objects': re.compile(r'^OBJ-[A-Z0-9-]+$'),
    'screens': re.compile(r'^SCR-[A-Z]-[A-Z0-9-]+$'),
    'states': re.compile(r'^ST-[A-Z]-[A-Z0-9-]+$'),
    'actions': re.compile(r'^ACT-[A-Z]-[A-Z0-9-]+$'),
}
REQUIRED = {
    'sites': ('id', 'name', 'audience', 'source', 'lifecycle'),
    'objects': ('id', 'name', 'module', 'sites', 'lifecycle'),
    'screens': ('id', 'site', 'name', 'kind', 'roles', 'impl', 'layouts', 'lifecycle', 'tests'),
    'states': ('id', 'screen', 'category', 'state', 'trigger', 'expected', 'verify'),
    'actions': ('id', 'screen', 'action', 'expected', 'priority'),
}
# Fields of an earlier process; a registry entry no longer carries them.
RETIRED_FIELDS = ('ux_gate', 'tracking', 'evidence', 'blocker', 'reviewer', 'legacy_impl', 'redesign_impl')


class Report:
    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, where: str, message: str) -> None:
        self.errors.append(f'{where}: {message}')

    def warn(self, where: str, message: str) -> None:
        self.warnings.append(f'{where}: {message}')


def _path_like(value: str) -> str | None:
    """The file part of a reference such as `docs/X.md#6b` or `AGENTS.md (section)`; None when it is not a path."""
    candidate = value.split('#', 1)[0].split(' (', 1)[0].strip()
    if '/' in candidate or candidate.endswith(('.md', '.ts', '.tsx', '.yaml', '.json')):
        return candidate
    return None


def _check_paths(inv: Inventory, report: Report, where: str, values, label: str) -> None:
    for value in values or []:
        path = _path_like(str(value))
        if path is not None and not (inv.root / path).exists():
            report.error(where, f'{label} path does not exist: {value}')


def check_schema(inv: Inventory, report: Report) -> None:
    seen: dict[str, str] = {}
    for kind, required in REQUIRED.items():
        for index, row in enumerate(getattr(inv, kind)):
            where = f'{kind}[{index}]'
            if not isinstance(row, dict):
                report.error(where, 'entry is not a mapping')
                continue
            row_id = row.get('id')
            where = f'{kind}:{row_id}' if row_id else where
            for key in required:
                if key not in row:
                    report.error(where, f'missing required field `{key}`')
            if row_id is None:
                continue
            if not ID_PATTERNS[kind].match(str(row_id)):
                report.error(where, f'id does not match {ID_PATTERNS[kind].pattern}')
            if row_id in seen:
                report.error(where, f'duplicate id (also in {seen[row_id]})')
            seen[row_id] = kind
            if 'status' in row and row['status'] not in CLOSED_STATUSES:
                report.error(where, f'status `{row["status"]}` not in {CLOSED_STATUSES} (leave `status` out for an open item)')
            if row.get('status') in CLOSED_STATUSES and not row.get('reason'):
                report.error(where, f'status {row["status"]} needs a `reason`')
            if 'lifecycle' in row and row['lifecycle'] not in LIFECYCLES:
                report.error(where, f'lifecycle `{row["lifecycle"]}` not in {LIFECYCLES}')
            for retired in RETIRED_FIELDS:
                if retired in row:
                    report.error(where, f'`{retired}` is a retired field; remove it')
    for screen in inv.screens:
        where = f'screens:{screen.get("id")}'
        if screen.get('kind') not in SCREEN_KINDS:
            report.error(where, f'kind `{screen.get("kind")}` not in {SCREEN_KINDS}')
        for layout in screen.get('layouts') or []:
            if layout not in LAYOUTS:
                report.error(where, f'layout `{layout}` not in {LAYOUTS}')
        for category in (screen.get('state_na') or {}):
            if category not in STATE_CATEGORIES:
                report.error(where, f'state_na category `{category}` not in {STATE_CATEGORIES}')
    for state in inv.states:
        where = f'states:{state.get("id")}'
        if state.get('category') not in STATE_CATEGORIES:
            report.error(where, f'category `{state.get("category")}` not in {STATE_CATEGORIES}')
        for method in str(state.get('verify', '')).split('+'):
            if method not in VERIFY_METHODS:
                report.error(where, f'verify method `{method}` not in {VERIFY_METHODS}')
    for action in inv.actions:
        where = f'actions:{action.get("id")}'
        if action.get('priority') not in PRIORITIES:
            report.error(where, f'priority `{action.get("priority")}` not in {PRIORITIES}')
        if 'kind' in action and action['kind'] not in ACTION_KINDS:
            report.error(where, f'kind `{action["kind"]}` not in {ACTION_KINDS}')


def check_references(inv: Inventory, report: Report) -> None:
    sites, objects, screens = inv.by_id('sites'), inv.by_id('objects'), inv.by_id('screens')
    for obj in inv.objects:
        for entry in obj.get('sites') or []:
            if entry.get('site') not in sites:
                report.error(f'objects:{obj["id"]}', f'unknown site `{entry.get("site")}`')
        _check_paths(inv, report, f'objects:{obj["id"]}', obj.get('source'), 'source')
        _check_paths(inv, report, f'objects:{obj["id"]}', obj.get('rules'), 'rules')
    for site in inv.sites:
        _check_paths(inv, report, f'sites:{site["id"]}', site.get('source'), 'source')
    for screen in inv.screens:
        where = f'screens:{screen["id"]}'
        if screen.get('site') not in sites:
            report.error(where, f'unknown site `{screen.get("site")}`')
        if screen.get('object') is not None and screen['object'] not in objects:
            report.error(where, f'unknown object `{screen["object"]}`')
        if screen.get('parent') is not None and screen['parent'] not in screens:
            report.error(where, f'unknown parent `{screen["parent"]}`')
        site_letter = {'SITE-CLIENT': 'C', 'SITE-ADMIN': 'A', 'SITE-PUBLIC': 'S', 'SITE-DEV': 'D', 'SITE-ORG': 'O'}.get(screen.get('site'))
        if site_letter and not (screen['id'].startswith(f'SCR-{site_letter}-') or (site_letter == 'C' and screen['id'].startswith('SCR-S-'))):
            report.error(where, f'id prefix does not match site {screen.get("site")}')
        for key in ('route_files', 'impl', 'tests', 'functional_source'):
            _check_paths(inv, report, where, screen.get(key), key)
        for category, reason in (screen.get('state_na') or {}).items():
            reason = str(reason)
            if reason == 'inherited:parent screen' and screen.get('parent') is None:
                report.error(where, f'state_na.{category} inherits from a parent but the screen has none')
            match = re.match(r'^inherited:(SCR-[A-Z0-9-]+)$', reason)
            if match:
                target = match.group(1)
                if target not in screens:
                    report.error(where, f'state_na.{category} inherits from unknown screen {target}')
                elif not any(s['screen'] == target and s['category'] == category for s in inv.states):
                    report.error(where, f'state_na.{category} inherits from {target}, which has no `{category}` state')
    for kind in ('states', 'actions'):
        for row in getattr(inv, kind):
            if row.get('screen') not in screens:
                report.error(f'{kind}:{row.get("id")}', f'unknown screen `{row.get("screen")}`')
            _check_paths(inv, report, f'{kind}:{row.get("id")}', row.get('tests'), 'tests')


def check_coverage(inv: Inventory, report: Report) -> None:
    """Two-way reconciliation between the manifest and the code."""
    root = inv.root
    screens = inv.by_id('screens')
    states_by_screen: dict[str, set[str]] = {}
    for state in inv.states:
        states_by_screen.setdefault(state['screen'], set()).add(state['category'])
    actions_by_screen = {action['screen'] for action in inv.actions}

    # Code → manifest: every route file, screen component and overlay component is tracked.
    tracked_routes = {path for s in inv.screens for path in s.get('route_files') or []}
    for file in sorted((root / ROUTES_DIR).rglob('*.tsx')):
        rel = file.relative_to(root).as_posix()
        if rel not in tracked_routes:
            report.error('coverage', f'untracked route file {rel}')
    tracked_impl = {path for s in inv.screens for path in s.get('impl') or []}
    excluded = {entry['path']: entry for entry in inv.exclusions.get('overlay_files') or []}
    for entry in excluded.values():
        if not entry.get('reason'):
            report.error('exclusions', f'overlay exclusion {entry["path"]} needs a reason')
        if not (root / entry['path']).exists():
            report.error('exclusions', f'excluded overlay file no longer exists: {entry["path"]}')
    for file in sorted((root / WEB_SRC).glob(SCREENS_GLOB)):
        rel = file.relative_to(root).as_posix()
        if not rel.endswith('.test.tsx') and rel not in tracked_impl:
            report.error('coverage', f'untracked screen component {rel}')
    for file in sorted((root / WEB_SRC).rglob('*.tsx')):
        rel = file.relative_to(root).as_posix()
        if rel.endswith('.test.tsx') or rel in tracked_impl or rel in excluded:
            continue
        if OVERLAY_PATTERN.search(file.read_text(encoding='utf-8')):
            report.error('coverage', f'untracked overlay/view component {rel} (add it to a screen `impl` or to exclusions.overlay_files with a reason)')

    # Manifest → code/coverage: every in-scope screen has states per category, actions, layouts; every object has screens.
    for screen in inv.screens:
        if not inv.in_scope(screen):
            continue
        where = f'screens:{screen["id"]}'
        if screen.get('kind') == 'route' and not screen.get('route_files') and screen['id'] != 'SCR-S-NOT-FOUND':
            report.error(where, 'route screen without `route_files`')
        if not screen.get('impl'):
            report.error(where, 'no implementation files (`impl`)')
        categories = states_by_screen.get(screen['id'], set())
        if not categories:
            report.error(where, 'no screen state recorded')
        na = screen.get('state_na') or {}
        for category in STATE_CATEGORIES:
            if category not in categories and category not in na:
                report.error(where, f'missing `{category}` states and no state_na.{category} reason')
            if category in categories and category in na and not str(na[category]).startswith('inherited:'):
                report.warn(where, f'state_na.{category} given although `{category}` states exist')
        if not screen.get('layouts'):
            report.error(where, 'no layouts (mobile, tablet, desktop)')
        if screen['id'] not in actions_by_screen and not screen.get('actions_na'):
            report.error(where, 'no action recorded and no `actions_na` reason')
        if not screen.get('tests'):
            report.warn(where, 'no existing functional test referenced')
    objects_with_screens = {s.get('object') for s in inv.screens}
    for obj in inv.objects:
        if obj.get('lifecycle') == 'EXISTING' and obj['id'] not in objects_with_screens and not obj.get('no_screen_reason'):
            report.error(f'objects:{obj["id"]}', 'no screen and no `no_screen_reason`')

    # Requirements → screens: every ARP feature the WBS plans maps to a screen or an exclusion.
    mapped = {feature for s in inv.screens for feature in s.get('features') or []}
    feature_exclusions = {entry['feature']: entry for entry in inv.exclusions.get('features') or []}
    for entry in feature_exclusions.values():
        if not entry.get('reason'):
            report.error('exclusions', f'feature exclusion {entry["feature"]} needs a reason')
        if entry['feature'] in mapped:
            report.warn('exclusions', f'{entry["feature"]} is excluded but also mapped to a screen')
    for feature in sorted(wbs_features(root)):
        if feature not in mapped and feature not in feature_exclusions:
            report.error('coverage', f'WBS feature {feature} is not mapped to any screen and not excluded')


def check_state_audit(inv: Inventory, report: Report) -> None:
    """Code → states: state-like messages in a screen's code must map to one of its states."""
    ignored = {entry['message']: entry for entry in inv.exclusions.get('state_audit_ignore') or []}
    for entry in ignored.values():
        if not entry.get('reason'):
            report.error('exclusions', f'state_audit_ignore {entry["message"]} needs a reason')
    for path, message_id, screen_ids in audit_states(inv):
        if message_id not in ignored:
            report.error('state-audit', f'{path} shows `{message_id}` but no state of {screen_ids} names it')


MESSAGES_DIR = WEB_SRC / 'l10n/messages'
MESSAGE_KEY = re.compile(r"^\s+'([\w.]+)':", re.M)
# A dotted id in prose: `deck.list.emptyTitle`, `exam.audio.*`; not part of a path (`learn-complete.ts`), of a longer id or of a setting with `_`.
MESSAGE_MENTION = re.compile(r'(?<![\w/.$-])([a-z][a-zA-Z]+(?:\.[a-zA-Z0-9]+)+)(?![\w-])')
FILE_SUFFIXES = ('.ts', '.tsx', '.md', '.yaml', '.json', '.sql', '.css', '.mjs', '.py', '.png', '.jpg', '.svg')
# Endings a state may leave off when it names a pair of messages (`deck.list.empty` for emptyTitle and emptyBody), as state_audit reads them.
MESSAGE_STEM_ENDINGS = ('Title', 'Body', 'Hint', 'Note')


def message_ids(root: Path) -> set[str]:
    """Every message id of apps/web/src/l10n/messages/*.ts (both locales)."""
    ids: set[str] = set()
    for file in sorted((root / MESSAGES_DIR).glob('*.ts')):
        if not file.name.endswith('.test.ts'):
            ids.update(MESSAGE_KEY.findall(file.read_text(encoding='utf-8')))
    return ids


def unknown_message_mentions(text: str, ids: set[str], namespaces: set[str]) -> list[str]:
    """The dotted ids `text` names that are no message: not an id, not the stem of a Title/Body pair, not a prefix (`exam.audio.*`).
    A dotted name in backticks is not a message (a preference, a system setting, a notification type) and is skipped."""
    found = []
    for mention in MESSAGE_MENTION.findall(re.sub(r'`[^`]*`', ' ', text)):
        if mention.split('.')[0] not in namespaces or mention.endswith(FILE_SUFFIXES):
            continue
        if mention in ids or any(mention + ending in ids for ending in MESSAGE_STEM_ENDINGS) or any(i.startswith(mention + '.') for i in ids):
            continue
        found.append(mention)
    return found


def check_message_mentions(inv: Inventory, report: Report) -> None:
    """States and actions → messages: an `expected` that names a message id names one that exists (a renamed key leaves it stale).
    A PLANNED row may name a message still to be written, and the rows of a screen out of scope are history: both are skipped."""
    ids = message_ids(inv.root)
    if not ids:
        return
    namespaces = {i.split('.')[0] for i in ids}
    screens = inv.by_id('screens')
    for kind in ('states', 'actions'):
        for row in getattr(inv, kind):
            screen = screens.get(row.get('screen'))
            if row.get('lifecycle') == 'PLANNED' or screen is None or not inv.in_scope(screen):
                continue
            for mention in unknown_message_mentions(str(row.get('expected', '')), ids, namespaces):
                report.error(f'{kind}:{row.get("id")}', f'expected names `{mention}`, which is no message id of {MESSAGES_DIR.as_posix()}')


DOC_ROUTE_SOURCES = ('docs/product/business-rules.md', 'docs/product/features/edu-platform.md', 'docs/product/features/admin-platform.md', 'docs/product/features/topik-exam-client.md', 'docs/plans/edu-wbs.md', 'docs/plans/admin-wbs.md', 'AGENTS.md')
DOC_ROUTE = re.compile(r'`(/(?:teach|admin|exams|decks|study|classes|orgs|settings|curated|join|stats|search|login|register)[A-Za-z0-9/$._-]*)\*?`')


def _route_key(route: str) -> str:
    return re.sub(r'\$\w+', '$x', route.split('?')[0].strip().rstrip('/'))


def check_doc_routes(inv: Inventory, report: Report) -> None:
    """Requirements → screens: every route the business documents name is a screen of the inventory (any lifecycle)."""
    known = {_route_key(part) for screen in inv.screens for part in str(screen.get('route', '')).split('|')}
    for source in DOC_ROUTE_SOURCES:
        path = inv.root / source
        if not path.exists():
            continue
        for route in sorted(set(DOC_ROUTE.findall(path.read_text(encoding='utf-8')))):
            key = _route_key(route)
            if key and key not in known and not any(k.startswith(key + '/') or k == key for k in known):
                report.error('coverage', f'{source} names route {route}, which no screen of the inventory has')


def wbs_features(root: Path) -> set[str]:
    features: set[str] = set()
    for file in sorted((root / 'docs/implementation/wbs/tasks').glob('*.yaml')):
        data = yaml.safe_load(file.read_text(encoding='utf-8')) or {}
        for row in (data.get('packages') or []) + (data.get('tasks') or []):
            features.update(row.get('features') or [])
    return features


def validate(inv: Inventory) -> Report:
    report = Report()
    check_schema(inv, report)
    if report.errors:
        return report
    check_references(inv, report)
    check_coverage(inv, report)
    check_state_audit(inv, report)
    check_message_mentions(inv, report)
    check_doc_routes(inv, report)
    return report

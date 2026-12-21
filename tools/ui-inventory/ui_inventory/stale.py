"""Reverse checks: things the manifest lists that the code may no longer have ("surplus"), the opposite of the coverage checks.

Report only. Nothing here edits the YAML or fails validation: every finding is a *suspect* that the owner confirms before it is removed
or corrected (CLAUDE.md "Sổ đăng ký màn hình"). Heuristics, so false positives are possible; read each one.

- route: a route a screen declares must be in the generated route tree (`routeTree.gen.ts`), and every route of the tree must be declared.
- state: a message id named in a state's `trigger`/`expected` must exist in the catalogue (`l10n/messages`) and be used by code outside the catalogue.
"""
from __future__ import annotations

import re
import subprocess
from dataclasses import dataclass

from .model import Inventory

ROUTE_TREE = 'apps/web/src/app/routeTree.gen.ts'
MESSAGES_DIR = 'apps/web/src/l10n/messages'
SOURCE_DIR = 'apps/web/src'
SKIP_ROUTE_PREFIXES = ('/ui-kit',)
MESSAGE_KEY = re.compile(r"^\s*'([\w.]+)':", re.M)
CITED_ID = re.compile(r'(?<![\w./-])([a-z][a-z0-9]*(?:\.[A-Za-z][A-Za-z0-9]*)+)(?![\w(/-])')


@dataclass(frozen=True)
class Finding:
    kind: str       # route-missing-in-code | route-undeclared | state-message-missing | state-message-unused
    item: str       # SCR-/ST- id, or the route path
    detail: str


def _tree_routes(inv: Inventory) -> set[str]:
    text = (inv.root / ROUTE_TREE).read_text(encoding='utf-8')
    block = text.split('export interface FileRoutesByFullPath {', 1)[1].split('}', 1)[0]
    return {m.group(1).rstrip('/') or '/' for m in re.finditer(r"^\s*'([^']+)':", block, re.M)}


def _declared_routes(screen: dict) -> list[str]:
    """Paths of a screen's `route` text: alternatives split on `,` or `|`, query string and placeholders removed."""
    raw = screen.get('route') or ''
    if not raw.startswith('/'):
        return []
    out = []
    for part in re.split(r',\s*|\s+\|\s+', raw):
        part = part.split('?', 1)[0].strip().split(' ', 1)[0]
        if part.startswith('/'):
            out.append(part.rstrip('/') or '/')
    return out


def check_routes(inv: Inventory) -> list[Finding]:
    tree = _tree_routes(inv)
    declared: set[str] = set()
    findings = []
    for screen in inv.screens:
        if screen.get('kind') != 'route' or screen.get('lifecycle') != 'EXISTING':
            continue
        for path in _declared_routes(screen):
            if path.startswith(SKIP_ROUTE_PREFIXES):
                continue
            declared.add(path)
            if path not in tree:
                findings.append(Finding('route-missing-in-code', screen['id'], f'declares {path}, not in {ROUTE_TREE}'))
    for path in sorted(tree - declared):
        if not path.startswith(SKIP_ROUTE_PREFIXES):
            findings.append(Finding('route-undeclared', path, 'in the route tree, declared by no EXISTING route screen'))
    return findings


def _catalogue_ids(inv: Inventory) -> set[str]:
    ids: set[str] = set()
    for file in (inv.root / MESSAGES_DIR).glob('*.ts'):
        if not file.name.endswith('.test.ts'):
            ids |= set(MESSAGE_KEY.findall(file.read_text(encoding='utf-8')))
    return ids


def _used_outside_catalogue(inv: Inventory, wanted: set[str]) -> set[str]:
    """Which of `wanted` appear in non-test source outside the catalogue. The search is ripgrep (project rule: AGENTS.md "Tìm kiếm code")."""
    if not wanted:
        return set()
    # Longest first: with several fixed strings ripgrep reports the first pattern that matches at a position, so `a.b.c` must come before `a.b`.
    patterns = '\n'.join(sorted(wanted, key=lambda i: (-len(i), i))) + '\n'
    command = [
        'rg', '--no-config', '--no-ignore', '--fixed-strings', '--only-matching', '--no-filename', '--no-line-number', '--color', 'never',
        '--glob', '*.ts', '--glob', '*.tsx', '--glob', '!*.test.ts', '--glob', '!*.test.tsx', '--glob', f'!{MESSAGES_DIR}/**',
        '--file', '-', SOURCE_DIR,
    ]
    run = subprocess.run(command, cwd=inv.root, input=patterns, capture_output=True, text=True, encoding='utf-8', check=False)
    if run.returncode not in (0, 1):  # 1 = no match
        raise RuntimeError(f'rg failed ({run.returncode}): {run.stderr.strip()}')
    return set(run.stdout.split())


def check_states(inv: Inventory) -> list[Finding]:
    catalogue = _catalogue_ids(inv)
    namespaces = {i.split('.', 1)[0] for i in catalogue}
    cited: dict[str, set[str]] = {}
    for state in inv.states:
        for text in (state.get('trigger') or '', state.get('expected') or ''):
            for message_id in CITED_ID.findall(text):
                if message_id.split('.', 1)[0] in namespaces:
                    cited.setdefault(message_id, set()).add(state['id'])
    findings = []
    existing = set()
    for message_id, state_ids in sorted(cited.items()):
        exact = message_id in catalogue
        prefix = any(c.startswith(message_id) for c in catalogue)  # a stem such as `deck.list.empty`
        if not exact and not prefix:
            findings.extend(Finding('state-message-missing', s, f'names `{message_id}`, not in the catalogue') for s in sorted(state_ids))
        else:
            existing.add(message_id)
    wanted = {c for c in catalogue if any(c == m or c.startswith(m) for m in existing)}
    used = _used_outside_catalogue(inv, wanted)
    for message_id in sorted(existing):
        matching = {c for c in wanted if c == message_id or c.startswith(message_id)}
        if matching and not (matching & used):
            findings.extend(Finding('state-message-unused', s, f'names `{message_id}`, no code outside the catalogue uses it') for s in sorted(cited[message_id]))
    return findings


def audit(inv: Inventory) -> list[Finding]:
    return check_routes(inv) + check_states(inv)


def render(findings: list[Finding]) -> str:
    titles = {
        'route-missing-in-code': 'Route khai báo trong YAML nhưng không có trong route tree',
        'route-undeclared': 'Route có trong route tree nhưng không màn nào khai báo',
        'state-message-missing': 'State nêu message id không còn trong catalogue i18n',
        'state-message-unused': 'State nêu message id mà không code nào ngoài catalogue dùng',
    }
    out = ['Nghi vấn "thừa/lệch" (chưa sửa gì; chủ dự án xác nhận từng mục trước khi gỡ hoặc đổi YAML).']
    for kind, title in titles.items():
        rows = [f for f in findings if f.kind == kind]
        out.append(f'\n## {title}: {len(rows)}')
        out += [f'- {f.item}: {f.detail}' for f in rows]
    return '\n'.join(out)

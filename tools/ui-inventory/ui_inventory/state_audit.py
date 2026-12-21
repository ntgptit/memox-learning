"""Independent cross-check of dynamic states: state-like message ids used by a screen's code must appear in one of its states.

Static analysis of the manifest cannot see states that only show up at run time; the code's own messages can. A message id such as
`deck.list.emptyTitle` or `card.editScreen.failed` names a state. This audit lists every such id used in a screen's `impl`
files that no state of the screen (or of its child views) mentions in `trigger`/`expected`.
"""
from __future__ import annotations

import re

from .model import Inventory

STATE_WORD = re.compile(r'(empty|error|failed|notfound|none|unavailable|denied|offline|expired|locked|full|invalid|unusable|toomany|nothing|missing|forbidden)', re.I)
MESSAGE_CALL = re.compile(r"""\bt\(\s*['"]([\w.]+)['"]""")


def _stem(message_id: str) -> str:
    """`deck.list.emptyTitle` → `deck.list.empty`: the part a state's text names."""
    return re.sub(r'(Title|Body|Hint|Note)$', '', message_id)


def audit(inv: Inventory) -> list[tuple[str, str, str]]:
    """(file, message id, screens) for each state-like message no screen using that file accounts for in its states."""
    text_by_screen: dict[str, str] = {}
    for state in inv.states:
        text_by_screen[state['screen']] = text_by_screen.get(state['screen'], '') + ' ' + state['trigger'] + ' ' + state['expected']
    screens_by_file: dict[str, list[str]] = {}
    for screen in inv.screens:
        if inv.in_scope(screen):
            for path in screen.get('impl') or []:
                screens_by_file.setdefault(path, []).append(screen['id'])
    findings = []
    for path, screen_ids in sorted(screens_by_file.items()):
        file = inv.root / path
        if not file.is_file():
            continue
        text = ' '.join(text_by_screen.get(screen_id, '') for screen_id in screen_ids)
        ids = {m for m in MESSAGE_CALL.findall(file.read_text(encoding='utf-8')) if STATE_WORD.search(m.split('.')[-1])}
        for message_id in sorted(ids):
            stem = _stem(message_id)
            namespace, _, last = stem.rpartition('.')
            named_in_list = namespace in text and re.search(rf'(?<![\w.]){re.escape(last)}(?!\w)', text) is not None
            if stem not in text and '.'.join(stem.split('.')[-2:]) not in text and not named_in_list:
                findings.append((path, message_id, ', '.join(screen_ids)))
    return findings

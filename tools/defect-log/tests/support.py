"""Fixtures: a throw-away repository root holding docs/defects/*.yaml."""
from __future__ import annotations

import copy
import tempfile
from pathlib import Path
from typing import Any

import yaml

BASE: dict[str, Any] = {
    'id': '2026-11-25-sample-defect',
    'analysis_version': 2,
    'title': 'A sample defect',
    'status': 'FIXED',
    'kind': 'technical',
    'found_by': 'agent',
    'severity': 'minor',
    'area': ['decks'],
    'class': 'async-state',
    'symptom': 'It flashed.',
    'detection': 'Seen in a screenshot.',
    'pattern': 'transient-state-as-stable',
    'direct_cause': 'The list read the first, still empty result as final.',
    'why_chain': ['The page showed an empty state.', 'It read the first result as final.', 'No rule says a first read may be empty.'],
    'root_cause': 'A loading state was read as empty.',
    'fix': 'Wait for the first read.',
    'regression': {'risk': 'low', 'affected': 'Only the deck list.', 'verified': 'The deck list tests.'},
    'similar': {'query': "rg -n 'useLiveRead' apps/web/src", 'results': [], 'note': 'The other readers already wait for the first read.'},
    'prevention': [{'type': 'test', 'what': 'A regression test holds the read back.', 'ref': 'x.test.tsx'}],
    'files': ['apps/web/src/features/decks/screens/deck-list-home-screen.tsx'],
}


def entry(**overrides: Any) -> dict[str, Any]:
    data = copy.deepcopy(BASE)
    for key, value in overrides.items():
        if value is None:
            data.pop(key, None)
        else:
            data[key] = value
    return data


def make_root(entries: list[dict[str, Any]], files: list[str] | None = None) -> Path:
    root = Path(tempfile.mkdtemp(prefix='defect-log-'))
    directory = root / 'docs' / 'defects'
    directory.mkdir(parents=True)
    for data in entries:
        (directory / f'{data["id"]}.yaml').write_text(yaml.safe_dump(data, allow_unicode=True, sort_keys=False), encoding='utf-8')
    for name in files or []:
        target = root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text('', encoding='utf-8')
    return root

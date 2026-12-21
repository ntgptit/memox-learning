"""Finding defects: filters, text search, "what went wrong here before" by path, and entries whose files are gone."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Iterable

from .model import PATTERNS, SEVERITIES, Defect

SEVERITY_ORDER = {name: index for index, name in enumerate(SEVERITIES)}
FEATURE_PATH = re.compile(r'(?:^|/)features/([a-z0-9-]+)/')


def filter_defects(defects: Iterable[Defect], *, kind: str | None = None, found_by: str | None = None, klass: str | None = None,
                   area: str | None = None, status: str | None = None, open_only: bool = False, pattern: str | None = None) -> list[Defect]:
    result = []
    for d in defects:
        if kind and d['kind'] != kind:
            continue
        if found_by and d['found_by'] != found_by:
            continue
        if klass and d['class'] != klass:
            continue
        if area and area not in (d['area'] or []):
            continue
        if status and d['status'] != status:
            continue
        if pattern and d['pattern'] != pattern:
            continue
        if open_only and d['status'] != 'OPEN':
            continue
        result.append(d)
    return sorted(result, key=lambda d: d.id)


def _haystack(d: Defect) -> str:
    parts: list[str] = [d.id]
    for key in ('title', 'symptom', 'root_cause', 'fix', 'detection', 'escape', 'reported', 'direct_cause', 'pattern'):
        parts.append(str(d[key] or ''))
    for key in ('area', 'files', 'tags', 'rules', 'refs'):
        parts.extend(str(item) for item in (d[key] or []))
    parts.extend(str(item.get('what', '')) for item in (d['prevention'] or []) if isinstance(item, dict))
    parts.extend(str(item) for item in (d['why_chain'] or []))
    return '\n'.join(parts).lower()


def search(defects: Iterable[Defect], terms: list[str]) -> list[Defect]:
    """Entries that contain every term (case-insensitive, in any field)."""
    needles = [term.lower() for term in terms if term.strip()]
    return sorted((d for d in defects if all(needle in _haystack(d) for needle in needles)), key=lambda d: d.id)


def areas_of_paths(paths: Iterable[str]) -> set[str]:
    """The feature folders a list of paths falls in: apps/web/src/features/decks/ui/x.tsx → decks."""
    return {match.group(1) for path in paths if (match := FEATURE_PATH.search(path.replace('\\', '/')))}


def consult(defects: Iterable[Defect], paths: list[str], areas: list[str]) -> list[tuple[Defect, str]]:
    """Defects met before in the same place: a listed file that equals or contains one of the paths, or the same area. Worst first."""
    wanted_areas = set(areas) | areas_of_paths(paths)
    normal = [path.replace('\\', '/').rstrip('/') for path in paths]
    found: list[tuple[Defect, str]] = []
    for d in defects:
        reason = ''
        for listed in d['files'] or []:
            if any(listed == path or listed.startswith(path + '/') or path.startswith(listed + '/') for path in normal):
                reason = f'file {listed}'
                break
        if not reason:
            shared = sorted(wanted_areas & set(d['area'] or []))
            if shared:
                reason = 'area ' + ', '.join(shared)
        if reason:
            found.append((d, reason))
    return sorted(found, key=lambda pair: (SEVERITY_ORDER.get(pair[0]['severity'], 9), pair[0].id))


def stale(defects: Iterable[Defect], root: Path) -> list[tuple[Defect, str]]:
    """Report only: listed files that no longer exist (renamed or removed). Never edited automatically."""
    return [(d, path) for d in defects for path in (d['files'] or []) if not (root / path).exists()]


def by_pattern(defects: Iterable[Defect]) -> dict[str, list[Defect]]:
    """Entries grouped by their v2 pattern (entries without one are not here), each group by id."""
    groups: dict[str, list[Defect]] = {}
    for d in sorted(defects, key=lambda item: item.id):
        if d['pattern'] in PATTERNS:
            groups.setdefault(d['pattern'], []).append(d)
    return groups


def recurring_patterns(defects: Iterable[Defect]) -> dict[str, list[Defect]]:
    """Patterns met two or more times: the same bug in more than one place, which a one-off fix did not stop."""
    return {pattern: group for pattern, group in by_pattern(defects).items() if len(group) >= 2}


def pattern_follow_ups(defects: Iterable[Defect]) -> list[tuple[Defect, dict]]:
    """Similar places a fix found but left open (action follow_up): the debt the log still owes."""
    rows: list[tuple[Defect, dict]] = []
    for d in sorted(defects, key=lambda item: item.id):
        similar = d['similar']
        if isinstance(similar, dict):
            rows.extend((d, item) for item in similar.get('results') or [] if isinstance(item, dict) and item.get('action') == 'follow_up')
    return rows


def patterns_in(hits: Iterable[Defect], defects: Iterable[Defect]) -> list[tuple[str, list[Defect]]]:
    """The patterns of the entries a consult found, each with EVERY entry of that pattern in any area: the same mechanism bites elsewhere, so a fix here
    must run the pattern's recipe, not only read the entries of this folder."""
    names = sorted({d['pattern'] for d in hits if d['pattern'] in PATTERNS})
    groups = by_pattern(defects)
    return [(name, groups.get(name, [])) for name in names]

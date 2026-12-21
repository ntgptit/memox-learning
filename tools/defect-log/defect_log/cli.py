"""`python3 -m defect_log check|generate|list|search|consult|new|stale` — run from the repository root with PYTHONPATH=tools/defect-log."""
from __future__ import annotations

import argparse
import datetime as dt
import re
import sys
from pathlib import Path

from .model import CLASSES, DEFECTS_DIR, FOUND_BY, KINDS, LEGACY_PATH, PATTERNS, Defect, is_v2, load, load_legacy, validate
from .query import by_pattern, consult, filter_defects, pattern_follow_ups, patterns_in, recurring_patterns, search, stale
from .report import CATALOGUE_PATH, render

TEMPLATE = """id: {id}
analysis_version: 2      # the v2 analysis below is required for every new entry
title: TODO what went wrong, in the words a reader would search for
status: OPEN             # OPEN | FIXED | WONT_FIX | NOT_A_BUG
kind: {kind}             # technical | business
found_by: {found_by}     # agent | test | gate | review | user
severity: minor          # critical | major | minor
area: [{area}]           # a feature folder or a domain, kebab-case (decks, study, database...)
class: other             # coarse class of the kind (python3 -m defect_log list --classes)
pattern: TODO            # the MECHANISM, one of: python3 -m defect_log patterns
symptom: |
  TODO what was seen, as the user or the test saw it.
detection: |
  TODO how it was caught.
# --- Analysis (required when the status closes the entry: FIXED, WONT_FIX, NOT_A_BUG) ---
direct_cause: |
  TODO 直接原因: the exact mechanism that produced the symptom (the line, the default, the state), not the symptom.
why_chain:               # なぜなぜ: at least 3 whys when FIXED, each answering "why?" for the one before
  - TODO why did the symptom happen?
  - TODO why was that mechanism there?
  - TODO why did the work, a rule or a check allow it? (the last why is the root cause)
root_cause: |
  TODO 根本原因: the last answer of the chain, in one or two sentences.
fix: |
  TODO what changed.
# Required when found_by is user or review:
# reported: |
#   The user's own words.
# escape: |
#   流出原因: why no test, gate or review of ours caught it.
# Required when kind is business:
# rules: [BR-XXX-000]
# --- デグレ確認: can the fix degrade anything else? (required when FIXED) ---
regression:
  risk: low              # none | low | medium (needs ref) | high (needs ref)
  affected: TODO what else uses the changed code or behaviour
  verified: TODO how it was checked (test, screenshot, measurement)
  # ref: path/to/test-or-screenshot
# --- 横展開: the same bug elsewhere? Run the pattern's recipe (python3 -m defect_log patterns) (required when FIXED) ---
similar:
  query: TODO the exact search that was run, e.g. rg -n 'x' apps/web/src
  results: []            # each hit: {{where, action: fixed|not_applicable|follow_up, note, ref?}}; empty needs a note below
  note: TODO what the search covered and why nothing else needs a change
prevention:
  - type: test           # test | guard | convention | process | tooling
    what: TODO what stops this from happening again, concretely (a test or a guard beats advice).
    # ref: path/to/test.ts
# files: [apps/web/src/...]
# refs: ["PR #000"]
# tags: [kebab-case]
"""


def _line(d: Defect) -> str:
    pattern = f'/{d["pattern"]}' if d['pattern'] else ''
    return f'{d.id}  [{d["kind"]}/{d["class"]}{pattern}/{d["severity"]}/{d["status"]}/found by {d["found_by"]}]  {d["title"]}'


def _detail(d: Defect, reason: str = '') -> str:
    lines = [_line(d)]
    if reason:
        lines.append(f'    why shown: {reason}')
    lines.append(f'    symptom: {" ".join(str(d["symptom"]).split())[:200]}')
    if d['direct_cause']:
        lines.append(f'    direct cause: {" ".join(str(d["direct_cause"]).split())[:200]}')
    pattern = d['pattern']
    if pattern in PATTERNS:
        lines.append(f'    check similar places: {PATTERNS[pattern]["recipe"]}')
    for item in d['prevention']:
        lines.append(f'    prevent [{item["type"]}]: {" ".join(str(item["what"]).split())[:200]}')
    return '\n'.join(lines)


def _utf8_stdio() -> None:
    # Entries are Vietnamese; a Windows console defaults to cp1252 and print() raises UnicodeEncodeError.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure') and (stream.encoding or '').lower().replace('-', '') != 'utf8':
            stream.reconfigure(encoding='utf-8')


def main(argv: list[str] | None = None) -> int:
    _utf8_stdio()
    parser = argparse.ArgumentParser(prog='defect_log')
    parser.add_argument('--root', default='.', help='repository root')
    sub = parser.add_subparsers(dest='command', required=True)
    check = sub.add_parser('check', help='validate every entry; with --generated also fail when the catalogue is out of date')
    check.add_argument('--generated', action='store_true')
    sub.add_parser('generate', help=f'write {CATALOGUE_PATH}')
    lst = sub.add_parser('list', help='list entries filtered by kind, found-by, class, area, status')
    lst.add_argument('--kind', choices=list(KINDS))
    lst.add_argument('--found-by', choices=list(FOUND_BY))
    lst.add_argument('--class', dest='klass')
    lst.add_argument('--area')
    lst.add_argument('--status')
    lst.add_argument('--pattern', choices=list(PATTERNS))
    lst.add_argument('--legacy', action='store_true', help='entries still without the v2 analysis')
    lst.add_argument('--open', action='store_true', dest='open_only')
    lst.add_argument('--classes', action='store_true', help='print the closed list of classes and what they mean')
    srch = sub.add_parser('search', help='entries containing every term')
    srch.add_argument('terms', nargs='+')
    cons = sub.add_parser('consult', help='what went wrong before in these paths or areas: run it before changing code')
    cons.add_argument('paths', nargs='*')
    cons.add_argument('--area', action='append', default=[])
    cons.add_argument('--pattern', action='append', default=[], help='also show every entry of this technical pattern, in any area (see: patterns)')
    new = sub.add_parser('new', help='create docs/defects/<today>-<slug>.yaml with TODO placeholders (check fails until they are filled)')
    new.add_argument('slug')
    new.add_argument('--kind', choices=list(KINDS), default='technical')
    new.add_argument('--found-by', choices=list(FOUND_BY), default='agent')
    new.add_argument('--area', default='TODO')
    new.add_argument('--date', default=dt.date.today().isoformat())
    sub.add_parser('stale', help='report only: listed files that no longer exist')
    sub.add_parser('patterns', help='the closed list of technical patterns, each with the recipe that finds its siblings, and how often each was met')
    sub.add_parser('followups', help='similar places a fix found but left open (action follow_up)')
    leg = sub.add_parser('legacy', help=f'entries still on {LEGACY_PATH} (no v2 analysis yet); --shrink removes the ones that now have it')
    leg.add_argument('--shrink', action='store_true')
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()

    if args.command == 'new':
        if not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', args.slug):
            print('slug must be kebab-case (a-z, 0-9, -)')
            return 2
        identifier = f'{args.date}-{args.slug}'
        path = root / DEFECTS_DIR / f'{identifier}.yaml'
        if path.exists():
            print(f'{path} already exists')
            return 2
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(TEMPLATE.format(id=identifier, kind=args.kind, found_by=args.found_by, area=args.area), encoding='utf-8')
        print(path.relative_to(root))
        return 0

    loaded = load(root)
    legacy = load_legacy(root)
    errors = validate(loaded, legacy)

    if args.command == 'check':
        for error in errors:
            print(error)
        if errors:
            print(f'{len(errors)} problem(s) in {len(loaded.defects)} entr(ies)')
            return 1
        if args.generated:
            target = root / CATALOGUE_PATH
            if not target.exists() or target.read_text(encoding='utf-8') != render(loaded):
                print(f'{CATALOGUE_PATH} is out of date: run `python3 -m defect_log generate`')
                return 1
        remaining = sum(1 for d in loaded.defects if not is_v2(d))
        suffix = f'; {remaining} legacy entr(ies) still need the v2 analysis (python3 -m defect_log legacy)' if remaining else ''
        print(f'defect log OK: {len(loaded.defects)} entr(ies)' + (' and the catalogue is up to date' if args.generated else '') + suffix)
        return 0

    if args.command == 'patterns':
        counts: dict[str, int] = {}
        for d in loaded.defects:
            if d['pattern'] in PATTERNS:
                counts[d['pattern']] = counts.get(d['pattern'], 0) + 1
        for name, info in PATTERNS.items():
            print(f'{name}  (met {counts.get(name, 0)}x)')
            print(f'    {info["meaning"]}')
            print(f'    siblings: {info["recipe"]}')
        return 0
    if args.command == 'legacy':
        old = [d.id for d in loaded.defects if not is_v2(d)]
        if args.shrink:
            kept = [line for line in (root / LEGACY_PATH).read_text(encoding='utf-8').splitlines() if line.startswith('#') or not line.strip() or line.strip() in old]
            (root / LEGACY_PATH).write_text('\n'.join(kept) + '\n', encoding='utf-8')
            print(f'{LEGACY_PATH}: {len(old)} entr(ies) left')
            return 0
        for identifier in old:
            print(identifier)
        print(f'{len(old)} of {len(loaded.defects)} entr(ies) have no v2 analysis yet')
        return 0
    if args.command == 'list' and args.classes:
        for kind, classes in CLASSES.items():
            print(kind)
            for name, text in classes.items():
                print(f'  {name}: {text}')
        return 0

    if errors:
        # Reading an invalid log is still useful, but say so: the result may be missing the broken entries.
        print(f'warning: {len(errors)} entry problem(s); run `check` for details\n')
    valid = [d for d in loaded.defects if not any(error.startswith(d.path.name + ':') for error in errors)]

    if args.command == 'generate':
        if errors:
            for error in errors:
                print(error)
            return 1
        target = root / CATALOGUE_PATH
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(render(loaded), encoding='utf-8')
        print(f'wrote {CATALOGUE_PATH} ({len(loaded.defects)} entr(ies))')
        return 0
    if args.command == 'list':
        for d in filter_defects(valid, kind=args.kind, found_by=args.found_by, klass=args.klass, area=args.area, status=args.status, open_only=args.open_only, pattern=args.pattern):
            if args.legacy and is_v2(d):
                continue
            print(_line(d))
        return 0
    if args.command == 'search':
        hits = search(valid, args.terms)
        for d in hits:
            print(_detail(d))
        if not hits:
            print('no entry matches')
        return 0
    if args.command == 'consult':
        hits = consult(valid, args.paths, args.area)
        for d, reason in hits:
            print(_detail(d, reason))
        if not hits:
            print('nothing recorded for these paths or areas')
        wanted = [d for d, _ in hits]
        for name in args.pattern:
            if name not in PATTERNS:
                print(f'unknown pattern {name!r}: python3 -m defect_log patterns')
                return 2
            wanted.extend(by_pattern(valid).get(name, []))
        for name, group in patterns_in(wanted, valid):
            print(f'\npattern {name}: {PATTERNS[name]["meaning"]}')
            print(f'  siblings recipe: {PATTERNS[name]["recipe"]}')
            print('  met in: ' + ', '.join(f'{d.id} ({d["area"]})' for d in group))
        return 0
    if args.command == 'followups':
        rows = pattern_follow_ups(valid)
        for d, item in rows:
            print(f'{d.id}: {item.get("where")}: {" ".join(str(item.get("note", "")).split())[:160]} (tracked by {item.get("ref")})')
        if not rows:
            print('no similar place is left open')
        return 0
    if args.command == 'stale':
        rows = stale(valid, root)
        for d, path in rows:
            print(f'{d.id}: {path} no longer exists (renamed or removed? update "files" after checking; nothing is edited automatically)')
        if not rows:
            print('no listed file is missing')
        return 0
    return 2

"""`python3 -m ui_inventory validate|registry|stale|task|list|routes` — run from the repository root with PYTHONPATH=tools/ui-inventory."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

from .model import load
from .tasks import TASKS_DIR, load_task, render as task_render, resolve as task_resolve, summary_line
from .stale import audit as stale_audit, render as stale_render
from .routes import SITE_SCOPES, entries as route_entries, format_json as routes_json, format_lines as routes_lines, format_markdown as routes_markdown, load_samples
from .recipes import audit as recipe_audit, compare_baseline, format_missing, load_baseline, missing_counts, recipe_lines, write_baseline
from .registry import REGISTRY_PATH, screen_registry
from .tables import filter_rows
from .validate import validate


# docs/_generated/qa/coverage.md counts the screens, states and actions of the registry too (tools/qa-artifacts; its gate test fails when stale).
QA_REMINDER = 'after a registry change also run: PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report'


def _utf8_stdio() -> None:
    # Reports are Vietnamese; a Windows console defaults to cp1252 and print() raises UnicodeEncodeError.
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, 'reconfigure') and (stream.encoding or '').lower().replace('-', '') != 'utf8':
            stream.reconfigure(encoding='utf-8')


def main(argv: list[str] | None = None) -> int:
    _utf8_stdio()
    parser = argparse.ArgumentParser(prog='ui_inventory')
    parser.add_argument('--root', default='.', help='repository root')
    sub = parser.add_subparsers(dest='command', required=True)
    sub.add_parser('validate', help='schema, ids, references and two-way coverage between the registry, the code and the documents')
    reg = sub.add_parser('registry', help='write docs/_generated/screen-registry.md (every screen by site and object, with states and actions)')
    reg.add_argument('--check', action='store_true', help='fail when the committed registry differs from the manifest')
    sub.add_parser('stale', help='reverse checks (report only): routes and state messages the manifest lists but the code no longer has')
    task = sub.add_parser('task', help='batch tasks over screens selected from the inventory (docs/tasks/*.yaml)')
    task_sub = task.add_subparsers(dest='task_command', required=True)
    task_sub.add_parser('list', help='list task files with progress')
    for name, text in (('expand', 'resolve a task file into its screens and the next batch of work'), ('check', 'validate a task file')):
        task_sub.add_parser(name, help=text).add_argument('file')
    rts = sub.add_parser('routes', help='route list of a whole-site verify:screen run, from the registry and docs/screens/route-samples.yaml')
    rts.add_argument('--site', choices=sorted(SITE_SCOPES), default='all', help='client (with the public pages), admin or all')
    rts.add_argument('--check', action='store_true', help='fail when a route has a parameter without a sample or a sample is used by no route')
    rts.add_argument('--format', choices=['lines', 'markdown', 'json'], default='lines', help='lines: input of verify:screen --routes-file (routes, then the explicit state recipes)')
    rts.add_argument('--update-baseline', action='store_true', help='rewrite docs/screens/state-recipes-baseline.json from the data states without a recipe (it must only go down)')
    lst = sub.add_parser('list', help='list screens, states or actions filtered by site/module/object/screen/status')
    lst.add_argument('kind', choices=['screens', 'states', 'actions'])
    for flag in ('site', 'module', 'object', 'screen'):
        lst.add_argument(f'--{flag}')
    lst.add_argument('--status', help='open, N/A or OUT_OF_SCOPE')
    args = parser.parse_args(argv)

    root = Path(args.root).resolve()
    inv = load(root)
    if args.command == 'validate':
        result = validate(inv)
        for warning in result.warnings:
            print(f'warning: {warning}')
        for error in result.errors:
            print(f'error: {error}')
        print(f'{len(inv.sites)} sites, {len(inv.objects)} objects, {len(inv.screens)} screens, {len(inv.states)} states, {len(inv.actions)} actions; '
              f'{len(result.errors)} errors, {len(result.warnings)} warnings')
        return 1 if result.errors else 0

    if args.command == 'task':
        if args.task_command == 'list':
            for path in sorted((root / TASKS_DIR).glob('*.yaml')):
                if not path.name.startswith('_'):
                    print(summary_line(inv, path))
            return 0
        path = Path(args.file)
        path = path if path.is_absolute() else root / path
        result = task_resolve(inv, load_task(path))
        if args.task_command == 'check':
            for error in result.errors:
                print(f'error: {error}')
            print(f'{len(result.errors)} errors; scope resolves to {len(result.screens)} screens')
            return 1 if result.errors else 0
        print(task_render(inv, result, str(path.relative_to(root)) if path.is_relative_to(root) else str(path)))
        return 1 if result.errors else 0

    if args.command == 'stale':
        findings = stale_audit(inv)
        print(stale_render(findings))
        print(f'\n{len(findings)} suspects; nothing was changed. Confirm each with the owner before editing the YAML.')
        return 0

    if args.command == 'registry':
        path = root / REGISTRY_PATH
        text = screen_registry(inv)
        if args.check:
            if not path.exists() or path.read_text(encoding='utf-8') != text:
                print(f'{REGISTRY_PATH} out of date (run `python3 -m ui_inventory registry`)')
                return 1
            print('registry up to date')
            print(QA_REMINDER)
            return 0
        path.write_text(text, encoding='utf-8')
        print(f'wrote {REGISTRY_PATH}')
        print(QA_REMINDER)
        return 0

    if args.command == 'routes':
        samples = load_samples(root)
        routes = route_entries(inv, samples, site=args.site)
        # Recipes are checked over the whole registry, whichever site is asked (as the route samples are).
        recipes = recipe_audit(inv, samples, route_entries(inv, samples, site='all'))
        errors = routes.errors + recipes.errors
        for error in errors:
            print(f'error: {error}', file=sys.stdout if args.check else sys.stderr)
        if args.update_baseline:
            write_baseline(root, recipes)
            print(f'wrote docs/screens/state-recipes-baseline.json: {sum(missing_counts(recipes).values())} data states without a recipe')
            return 1 if errors else 0
        if args.check:
            print(format_missing(inv, recipes))
            worse, stale = compare_baseline(missing_counts(recipes), load_baseline(root))
            for line in worse:
                print(f'error: more data states without a recipe than the baseline: {line}')
            for line in stale:
                print(f'error: fewer data states without a recipe than the baseline (run routes --update-baseline): {line}')
            failed = bool(errors or worse or stale)
            print(f'{len(errors)} errors; {len(routes.entries)} routes, {len(routes.skipped)} skipped, {len(recipes.explicit)} explicit state recipes' + ('' if failed else '; routes up to date'))
            return 1 if failed else 0
        render = {'lines': routes_lines, 'markdown': routes_markdown, 'json': routes_json}[args.format]
        text = render(routes)
        if args.format == 'lines':
            extra = recipe_lines(recipes, args.site)
            text += f'# state recipes of docs/screens/route-samples.yaml (states:): {len(extra)}\n' + ''.join(f'{line}\n' for line in extra)
        sys.stdout.write(text)
        return 1 if errors else 0

    if args.command == 'list':
        rows = filter_rows(inv, site=args.site, module=args.module, obj=args.object, screen=args.screen, status=args.status, kind=args.kind)
        for row in rows:
            label = row.get('name') or row.get('state') or row.get('action')
            print(f"{row['id']}\t{row.get('status') or 'open'}\t{label}")
        print(f'{len(rows)} {args.kind}')
        return 0

    return 1


if __name__ == '__main__':
    sys.exit(main())

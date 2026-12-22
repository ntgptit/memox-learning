"""State recipes (M24 P0, docs/process/m24-home-review/README.md §3): how each data state of the registry is brought on screen for verify-screen.

The whole-site run measured routes, not states: a state that its route's seed never draws (the exam slide of the home hero) was never measured. Each
data state (category `data` in screen-states.yaml) of a screen in scope gets a recipe in the `states:` section of docs/screens/route-samples.yaml:

- `route`: the screen's own route run draws it (its profile, the data state);
- `empty`: the same run's empty state draws it (the profile seeds data, or its --rpc fixture answers empty lists in the empty state);
- `error`: the screen reads the server (its profile has --rpc): an extra line opens its route without the fixture and the seed, the backend cut,
  with `--expect-error yes`, so the run itself fails the line when the page shows no error block (the recipe checks itself);
- `{path, flags, click?}`: an extra line of the run (another seed, a click that opens a dialog...);
- `{missing: <reason>}`: no recipe yet, and why; still counted as missing.

The states without a recipe are counted per screen against docs/screens/state-recipes-baseline.json: a count that grows fails, one that shrinks asks
for the baseline to follow (`routes --update-baseline`), as apps/web/src/architecture-guard.test.ts does for the architecture.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

from .model import Inventory
from .routes import EXCLUDED_SITES, SAMPLES_PATH, SITE_SCOPES, RouteList

BASELINE_PATH = Path('docs/screens/state-recipes-baseline.json')
SHORTHANDS = ('route', 'empty', 'error')
CLOSED_STATE_LIFECYCLES = ('DEPRECATED', 'PLANNED')


@dataclass
class Recipe:
    state: str
    site: str
    path: str
    flags: str
    click: str = ''


@dataclass
class RecipeAudit:
    covered: dict[str, str] = field(default_factory=dict)
    missing: dict[str, list[str]] = field(default_factory=dict)
    reasons: dict[str, str] = field(default_factory=dict)
    explicit: list[Recipe] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def counted_states(inv: Inventory, categories: tuple[str, ...] | None = ('data',)) -> list[dict]:
    """The states a recipe is owed for: category data (any category with None), not deprecated or planned, on a screen in scope outside the labs."""
    screens = inv.by_id('screens')
    out = []
    for row in inv.states:
        if not isinstance(row, dict) or (categories is not None and row.get('category') not in categories) or row.get('lifecycle') in CLOSED_STATE_LIFECYCLES or row.get('status'):
            continue
        screen = screens.get(row.get('screen'))
        if screen is None or not inv.in_scope(screen) or screen.get('site') in EXCLUDED_SITES:
            continue
        out.append(row)
    return out


# The --rpc fixtures whose answers follow the run's state (an empty list in the empty state): scripts/admin-rpc-fixture.mjs adminAnswer,
# scripts/profile-rpc-fixture.mjs profileAnswer, scripts/curated-rpc-fixture.mjs curatedAnswer (M24 P5a), stories and teach-exams take the state;
# classes and support answer the same data in both runs.
STATEFUL_RPCS = ('admin', 'profile', 'curated', 'stories', 'teach-exams')


def _empty_run_is_empty(flags: str) -> bool:
    """A profile whose empty run is a real empty page: verify-screen leaves the seed out, so the page is empty unless a fixture still answers data."""
    if '--signed-in yes' not in flags:
        return False
    parts = flags.split()
    rpc = parts[parts.index('--rpc') + 1] if '--rpc' in parts else None
    if rpc is not None:
        return rpc in STATEFUL_RPCS
    return '--seed' in parts


def audit(inv: Inventory, samples: dict, routes: RouteList) -> RecipeAudit:
    recipes = samples.get('states') or {}
    result = RecipeAudit()
    # Any state in scope may have a recipe (the home hero's variants are domain states); only the data states are owed one and counted.
    known = {row['id']: row for row in counted_states(inv, None)}
    counted = {row['id'] for row in counted_states(inv)}
    screens = inv.by_id('screens')
    # The first listed path of each screen: what its route run opens.
    runs: dict[str, tuple[str, str, str, str]] = {}
    for entry in routes.entries:
        runs.setdefault(entry.screen, (entry.path, entry.profile, entry.flags, entry.key))
    for sid, recipe in recipes.items():
        if sid not in known:
            result.errors.append(f'{SAMPLES_PATH} states: {sid} is not a state of a screen in scope (unknown id, deprecated or planned)')
    for sid, row in known.items():
        screen = screens[row['screen']]
        recipe = recipes.get(sid)
        if recipe is None:
            if sid in counted:
                result.missing.setdefault(row['screen'], []).append(sid)
            continue
        if isinstance(recipe, str):
            if recipe not in SHORTHANDS:
                result.errors.append(f'{sid}: recipe "{recipe}" is not route, empty or a mapping')
                continue
            run = runs.get(row['screen'])
            if run is None:
                result.errors.append(f'{sid}: "{recipe}" needs {row["screen"]} in the route list (a route screen in scope); give a path and flags instead')
                continue
            path, profile, flags, key = run
            if recipe == 'empty' and '$' in key and not any(f'--rpc {rpc}' in flags for rpc in STATEFUL_RPCS):
                result.errors.append(f'{sid}: "empty" on {key}: the empty run has no row for the sample id, so it shows "not found", not this state; give a path and flags')
                continue
            if recipe == 'error':
                parts = flags.split()
                if '--rpc' not in parts:
                    result.errors.append(f'{sid}: "error" needs a screen that reads the server (an --rpc profile); {path} runs with "{flags}"')
                    continue
                kept = [part for index, part in enumerate(parts) if part not in ('--rpc', '--seed') and (index == 0 or parts[index - 1] not in ('--rpc', '--seed'))]
                error_flags = ' '.join([*kept, '--expect-error', 'yes'])
                result.explicit.append(Recipe(sid, screen.get('site', ''), path, error_flags))
                result.covered[sid] = f'{path} {error_flags}'
                continue
            if recipe == 'empty' and not _empty_run_is_empty(flags):
                result.errors.append(f'{sid}: "empty" needs a profile whose empty run is empty (a --seed, or --rpc admin|profile); {path} runs with "{flags}"')
                continue
            result.covered[sid] = f'route {path} ({profile}, {"data" if recipe == "route" else "empty"})'
            continue
        if not isinstance(recipe, dict):
            result.errors.append(f'{sid}: a recipe is route, empty, {{path, flags, click}} or {{missing: reason}}')
            continue
        if 'missing' in recipe:
            if sid in counted:
                result.missing.setdefault(row['screen'], []).append(sid)
            result.reasons[sid] = str(recipe['missing'])
            continue
        path, flags = recipe.get('path', ''), str(recipe.get('flags', '')).strip()
        if not isinstance(path, str) or not path.startswith('/') or '"' in str(recipe.get('click', '')) or set(recipe) - {'path', 'flags', 'click'}:
            result.errors.append(f'{sid}: an explicit recipe is {{path: /route, flags: "...", click: "button name"}}')
            continue
        result.explicit.append(Recipe(sid, screen.get('site', ''), path, flags, str(recipe.get('click', ''))))
        result.covered[sid] = f'{path} {flags}'.strip() + (f' --click "{recipe["click"]}"' if recipe.get('click') else '')
    return result


def recipe_lines(result: RecipeAudit, site: str) -> list[str]:
    """The extra lines of a `--routes-file` run: one per explicit recipe of the site, data state only (a recipe draws one state)."""
    lines = []
    for recipe in result.explicit:
        if recipe.site not in SITE_SCOPES[site]:
            continue
        click = f' --click "{recipe.click}"' if recipe.click else ''
        # A recipe draws one state: the data state of a seeded run (no state at all without a seed: the error recipes).
        # A recipe that names its state (--states empty: a block that leaves the page when there is nothing) keeps it.
        parts = recipe.flags.split()
        states = '' if '--states' in parts else ' --states data' if '--seed' in parts or '--rpc admin' in recipe.flags else ''
        line = f'{recipe.path} {recipe.flags}{click}{states}'.replace('  ', ' ')
        if line not in lines:
            lines.append(line)
    return lines


def missing_counts(result: RecipeAudit) -> dict[str, int]:
    return {screen: len(ids) for screen, ids in sorted(result.missing.items())}


def compare_baseline(actual: dict[str, int], baseline: dict[str, int]) -> tuple[list[str], list[str]]:
    """Screens with more missing states than the baseline (worse), and screens with fewer while the baseline still has the old number (stale)."""
    worse, stale = [], []
    for key in sorted(set(actual) | set(baseline), key=lambda k: (k not in actual, k not in baseline, k)):
        now, before = actual.get(key, 0), baseline.get(key, 0)
        if now > before:
            worse.append(f'{key}: baseline {before}, now {now}')
        elif now < before:
            stale.append(f'{key}: baseline {before}, now {now}')
    return worse, stale


def load_baseline(root: Path) -> dict[str, int]:
    path = root / BASELINE_PATH
    return json.loads(path.read_text(encoding='utf-8')).get('missing', {}) if path.exists() else {}


def write_baseline(root: Path, result: RecipeAudit) -> None:
    counts = missing_counts(result)
    data = {'_comment': 'Data states without a recipe per screen (ui_inventory routes --check). Only goes down: `routes --update-baseline` after adding recipes. Exceptions: 262 -> 263 on 2026-12-12, a native-only state the web run had never drawn (defect 2026-12-12-native-reminders-screen-never-measured); 263 -> 264 and 264 -> 265 on 2026-12-12 (P4), the transient Loading state of the new route screens SCR-A-EXAM-FORMATS and SCR-A-EXAM-FRAMES (transient: shown only while a read is pending; needs a stalled read in verify-screen, like every route screen).',
            'total': sum(counts.values()), 'missing': counts}
    (root / BASELINE_PATH).write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def format_missing(inv: Inventory, result: RecipeAudit) -> str:
    """The missing states grouped by site, then screen, with the reason a `missing:` entry gives."""
    screens = inv.by_id('screens')
    by_site: dict[str, list[str]] = {}
    for screen_id, ids in sorted(result.missing.items()):
        by_site.setdefault(screens[screen_id].get('site', '?'), []).append(screen_id)
    total = sum(len(ids) for ids in result.missing.values())
    out = [f'data states without a recipe: {total} on {len(result.missing)} screens; with a recipe: {len(result.covered)}']
    for site in sorted(by_site):
        out.append(f'{site}: {sum(len(result.missing[s]) for s in by_site[site])} states')
        for screen_id in by_site[site]:
            ids = result.missing[screen_id]
            listed = ', '.join(f'{sid} ({result.reasons[sid]})' if sid in result.reasons else sid for sid in ids)
            out.append(f'  {screen_id} ({len(ids)}): {listed}')
    return '\n'.join(out)

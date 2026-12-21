"""`python3 -m ui_inventory routes`: the route list of a whole-site `verify:screen` run, from the registry (docs/screens/screens.yaml) and
docs/screens/route-samples.yaml (the flags each route needs and a fixed seed id for every route parameter).

A screen is listed when it is in scope (EXISTING, not closed), has its own route (`route` set: kind route, or a wizard with its own address) and its
site is not SITE-DEV. A new screen joins the run on its own; a DEPRECATED one leaves it.
"""
from __future__ import annotations

import json
from dataclasses import asdict, dataclass, field
from pathlib import Path

import yaml

from .model import Inventory
from .tables import table

SAMPLES_PATH = Path('docs/screens/route-samples.yaml')
SITE_SCOPES = {
    # The learner site with the public (sign-in) pages it starts from; the admin site; everything but the labs.
    'client': ('SITE-CLIENT', 'SITE-PUBLIC'),
    'admin': ('SITE-ADMIN',),
    'all': ('SITE-CLIENT', 'SITE-PUBLIC', 'SITE-ADMIN'),
}
EXCLUDED_SITES = ('SITE-DEV',)


@dataclass
class Entry:
    screen: str
    key: str
    path: str
    profile: str
    flags: str


@dataclass
class RouteList:
    site: str
    entries: list[Entry] = field(default_factory=list)
    skipped: list[tuple[str, str, str]] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)


def load_samples(root: Path) -> dict:
    return yaml.safe_load((root / SAMPLES_PATH).read_text(encoding='utf-8')) or {}


def route_keys(route: str) -> list[str]:
    """The addresses of a `route` field: alternatives split on ` | `; a query that only names search params (`?mode`) is dropped, one that holds a
    parameter (`?c=$conversationId`) is kept because it needs a sample."""
    keys = []
    for alternative in (part.strip() for part in route.split(' | ')):
        path, _, query = alternative.partition('?')
        keys.append(alternative if '$' in query else path)
    return [key for key in keys if key != '']


def needs_sample(key: str) -> bool:
    return '$' in key or not key.startswith('/')


def _under(key: str, prefix: str) -> bool:
    return key == prefix or key.startswith(prefix.rstrip('/') + '/')


def profile_of(profiles: list[dict], screen: dict, key: str) -> dict | None:
    """The flags profile of one address: a profile naming the screen, else the longest matching route prefix, else the profile of the site."""
    for profile in profiles:
        if screen['id'] in (profile.get('screens') or []):
            return profile
    best, length = None, -1
    for profile in profiles:
        for prefix in profile.get('prefixes') or []:
            if _under(key, prefix) and len(prefix) > length:
                best, length = profile, len(prefix)
    if best is not None:
        return best
    return next((p for p in profiles if screen.get('site') in (p.get('sites') or [])), None)


def _listed(inv: Inventory, screen: dict) -> bool:
    return inv.in_scope(screen) and bool(screen.get('route')) and screen.get('site') not in EXCLUDED_SITES


def entries(inv: Inventory, samples: dict, site: str) -> RouteList:
    """Every listed address of the site with its sample path(s) and flags. Errors (a parameter without a sample, a sample no listed route uses, an
    address without a profile) are found over the whole registry, so `--check` fails the same way whichever site is asked."""
    profiles = samples.get('profiles') or []
    by_key = samples.get('samples') or {}
    result = RouteList(site=site)
    scope = SITE_SCOPES[site]
    used: set[str] = set()
    found: list[Entry] = []
    for screen in inv.screens:
        if not isinstance(screen, dict) or not _listed(inv, screen):
            continue
        for key in route_keys(screen['route']):
            sample = by_key.get(key)
            if sample is not None:
                used.add(key)
            profile = profile_of(profiles, screen, key)
            in_site = screen.get('site') in scope
            if sample is not None and sample.get('skip'):
                if in_site:
                    result.skipped.append((screen['id'], key, sample['skip']))
                continue
            if sample is None and needs_sample(key):
                result.errors.append(f"{screen['id']}: route {key} has a parameter or no address; add a sample to {SAMPLES_PATH}")
                continue
            if profile is None:
                result.errors.append(f"{screen['id']}: route {key} matches no profile of {SAMPLES_PATH}")
                continue
            if not in_site:
                continue
            for path in (sample or {}).get('paths') or [key]:
                found.append(Entry(screen['id'], key, path, profile['id'], (profile.get('flags') or '').strip()))
    for key in by_key:
        if key not in used:
            result.errors.append(f'sample {key} of {SAMPLES_PATH} is used by no listed route (screen deprecated or route renamed?)')
    order = {profile['id']: index for index, profile in enumerate(profiles)}
    result.entries = sorted(found, key=lambda entry: order[entry.profile])
    return result


def format_lines(result: RouteList) -> str:
    """One line per address: the path, then its verify-screen flags (the input of `verify:screen --routes-file`)."""
    out = [f'# ui_inventory routes --site {result.site}: {len(result.entries)} routes (docs/screens/screens.yaml + {SAMPLES_PATH})']
    out += [f'# skipped {screen} {key}: {reason}' for screen, key, reason in result.skipped]
    out += [f'{entry.path} {entry.flags}'.rstrip() for entry in result.entries]
    return '\n'.join(out) + '\n'


def format_markdown(result: RouteList) -> str:
    rows = [[entry.screen, entry.profile, f'`{entry.path}`', f'`{entry.flags}`' if entry.flags else '—'] for entry in result.entries]
    text = table(['Screen', 'Profile', 'Route', 'Flags'], rows)
    if result.skipped:
        text += '\nSkipped:\n' + ''.join(f'- {screen} `{key}`: {reason}\n' for screen, key, reason in result.skipped)
    return text


def format_json(result: RouteList) -> str:
    """Every entry with its route key, for tools that need to know which part of a path is a sample id (scripts/verify-screen.test.mjs)."""
    return json.dumps([asdict(entry) for entry in result.entries], ensure_ascii=False, indent=1) + '\n'

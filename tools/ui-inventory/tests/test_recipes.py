"""State recipes (M24 P0): every data state of the registry has a way to be measured (a route run, its empty state, or an explicit seed and path);
the states without one are counted per screen against a baseline that may only go down."""
from __future__ import annotations

import io
import json
import shutil
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from ui_inventory.cli import main
from ui_inventory.model import Inventory, load
from ui_inventory.recipes import BASELINE_PATH, audit, compare_baseline, recipe_lines
from ui_inventory.routes import entries, load_samples

ROOT = Path(__file__).resolve().parents[3]

SITES = [{'id': 'SITE-CLIENT', 'lifecycle': 'EXISTING'}, {'id': 'SITE-ADMIN', 'lifecycle': 'EXISTING'}, {'id': 'SITE-PUBLIC', 'lifecycle': 'EXISTING'},
         {'id': 'SITE-DEV', 'lifecycle': 'EXISTING', 'status': 'OUT_OF_SCOPE', 'reason': 'labs'}]
PROFILES = [
    {'id': 'auth', 'flags': '', 'sites': ['SITE-PUBLIC']},
    {'id': 'library', 'flags': '--signed-in yes --seed library', 'sites': ['SITE-CLIENT']},
    {'id': 'classes', 'flags': '--signed-in yes --rpc classes', 'prefixes': ['/classes']},
]


def screen(sid: str, route: str | None = None, site: str = 'SITE-CLIENT', **extra) -> dict:
    row = {'id': sid, 'site': site, 'kind': 'route' if route else 'dialog', 'lifecycle': 'EXISTING', **extra}
    if route:
        row['route'] = route
    return row


def state(sid: str, screen_id: str, category: str = 'data', **extra) -> dict:
    return {'id': sid, 'screen': screen_id, 'category': category, 'state': sid, **extra}


def inventory(screens: list[dict], states: list[dict]) -> Inventory:
    return Inventory(root=ROOT, sites=SITES, screens=screens, states=states)


def run(inv: Inventory, recipes: dict):
    samples = {'profiles': PROFILES, 'samples': {}, 'states': recipes}
    return audit(inv, samples, entries(inv, samples, site='all'))


class AuditTest(unittest.TestCase):
    def setUp(self) -> None:
        self.inv = inventory(
            [screen('SCR-C-DECKS', '/decks'), screen('SCR-C-CLASSES', '/classes'), screen('SCR-C-COPY'), screen('SCR-C-OLD', '/old', lifecycle='DEPRECATED', status='OUT_OF_SCOPE', reason='x'),
             screen('SCR-S-LOGIN', '/login', site='SITE-PUBLIC')],
            [state('ST-C-DECKS-LOADED', 'SCR-C-DECKS'), state('ST-C-DECKS-EMPTY', 'SCR-C-DECKS'), state('ST-C-DECKS-LOADING', 'SCR-C-DECKS'),
             state('ST-C-DECKS-OFFLINE', 'SCR-C-DECKS', category='connectivity'), state('ST-C-CLASSES-LOADED', 'SCR-C-CLASSES'), state('ST-C-CLASSES-EMPTY', 'SCR-C-CLASSES'),
             state('ST-C-COPY-LOADED', 'SCR-C-COPY'), state('ST-C-OLD-LOADED', 'SCR-C-OLD'), state('ST-C-DECKS-GONE', 'SCR-C-DECKS', lifecycle='DEPRECATED'),
             state('ST-S-LOGIN-EMPTY', 'SCR-S-LOGIN')],
        )

    def test_states_without_a_recipe_are_listed_per_screen_and_only_data_states_of_screens_in_scope_count(self) -> None:
        result = run(self.inv, {})
        self.assertEqual(result.missing, {'SCR-C-DECKS': ['ST-C-DECKS-LOADED', 'ST-C-DECKS-EMPTY', 'ST-C-DECKS-LOADING'], 'SCR-C-CLASSES': ['ST-C-CLASSES-LOADED', 'ST-C-CLASSES-EMPTY'],
                                          'SCR-C-COPY': ['ST-C-COPY-LOADED'], 'SCR-S-LOGIN': ['ST-S-LOGIN-EMPTY']})
        self.assertEqual(result.errors, [])

    def test_route_and_empty_recipes_point_at_the_screen_route_run(self) -> None:
        result = run(self.inv, {'ST-C-DECKS-LOADED': 'route', 'ST-C-DECKS-EMPTY': 'empty'})
        self.assertEqual(result.covered['ST-C-DECKS-LOADED'], 'route /decks (library, data)')
        self.assertEqual(result.covered['ST-C-DECKS-EMPTY'], 'route /decks (library, empty)')
        self.assertNotIn('SCR-C-DECKS-LOADED', result.missing.get('SCR-C-DECKS', []))

    def test_a_route_recipe_needs_a_screen_in_the_route_list_and_empty_needs_a_seeded_profile(self) -> None:
        errors = ' | '.join(run(self.inv, {'ST-C-COPY-LOADED': 'route', 'ST-C-CLASSES-EMPTY': 'empty', 'ST-S-LOGIN-EMPTY': 'empty'}).errors)
        self.assertIn('ST-C-COPY-LOADED', errors)
        self.assertIn('ST-S-LOGIN-EMPTY', errors)
        self.assertIn('ST-C-CLASSES-EMPTY', errors, 'the classes fixture answers its data in the empty run too')

    def test_empty_on_a_route_with_a_sample_id_is_refused_unless_the_fixture_answers_the_empty_state(self) -> None:
        inv = inventory([screen('SCR-C-DECK', '/decks/$deckId'), screen('SCR-A-ORG', '/admin/organizations/$orgId', site='SITE-ADMIN')],
                        [state('ST-C-DECK-EMPTY', 'SCR-C-DECK'), state('ST-A-ORG-EMPTY', 'SCR-A-ORG')])
        samples = {'profiles': PROFILES + [{'id': 'admin', 'flags': '--signed-in yes --admin yes --rpc admin', 'sites': ['SITE-ADMIN']}],
                   'samples': {'/decks/$deckId': {'paths': ['/decks/d2']}, '/admin/organizations/$orgId': {'paths': ['/admin/organizations/o1']}},
                   'states': {'ST-C-DECK-EMPTY': 'empty', 'ST-A-ORG-EMPTY': 'empty'}}
        errors = ' | '.join(audit(inv, samples, entries(inv, samples, site='all')).errors)
        self.assertIn('ST-C-DECK-EMPTY', errors)
        self.assertNotIn('ST-A-ORG-EMPTY', errors)

    def test_error_runs_the_screen_route_without_its_fixture_and_expects_the_error_block(self) -> None:
        result = run(self.inv, {'ST-C-CLASSES-LOADED': 'error'})
        self.assertEqual(result.errors, [])
        # Strict since 2026-12-11 (Lead): the whole site measured --final on afbabdb1, error rows included, had no [warn only] line.
        self.assertEqual(recipe_lines(result, site='client'), ['/classes --signed-in yes --expect-error yes'])
        errors = ' | '.join(run(self.inv, {'ST-C-DECKS-LOADING': 'error'}).errors)
        self.assertIn('ST-C-DECKS-LOADING', errors, 'a screen that reads the device only cannot be made to fail by cutting the server')

    def test_a_recipe_that_names_its_state_keeps_it(self) -> None:
        recipe = {'path': '/decks', 'flags': '--signed-in yes --seed library --rpc curated --states empty'}
        result = run(self.inv, {'ST-C-COPY-LOADED': recipe})
        self.assertEqual(recipe_lines(result, site='client'), ['/decks --signed-in yes --seed library --rpc curated --states empty'])

    def test_the_curated_fixture_answers_the_empty_state(self) -> None:
        from ui_inventory.recipes import STATEFUL_RPCS
        self.assertIn('curated', STATEFUL_RPCS)

    def test_empty_with_a_fixture_that_answers_the_empty_state(self) -> None:
        inv = inventory([screen('SCR-A-USERS', '/admin/users', site='SITE-ADMIN')], [state('ST-A-USERS-EMPTY', 'SCR-A-USERS')])
        samples = {'profiles': [{'id': 'admin', 'flags': '--signed-in yes --admin yes --rpc admin', 'sites': ['SITE-ADMIN']}], 'samples': {}, 'states': {'ST-A-USERS-EMPTY': 'empty'}}
        self.assertEqual(audit(inv, samples, entries(inv, samples, site='all')).errors, [])

    def test_an_explicit_recipe_is_a_path_and_flags_and_becomes_a_line_of_the_run(self) -> None:
        recipe = {'path': '/decks', 'flags': '--signed-in yes --seed library+session --warn-only yes', 'click': 'Thao tác cho Nature'}
        result = run(self.inv, {'ST-C-COPY-LOADED': recipe})
        self.assertEqual(result.errors, [])
        self.assertIn('ST-C-COPY-LOADED', result.covered)
        self.assertEqual(recipe_lines(result, site='client'), ['/decks --signed-in yes --seed library+session --warn-only yes --click "Thao tác cho Nature" --states data'])
        self.assertEqual(recipe_lines(result, site='admin'), [])

    def test_a_state_of_another_category_may_have_a_recipe_but_is_not_counted(self) -> None:
        result = run(self.inv, {'ST-C-DECKS-OFFLINE': {'path': '/decks', 'flags': '--signed-in yes --seed library'}})
        self.assertEqual(result.errors, [])
        self.assertIn('ST-C-DECKS-OFFLINE', result.covered)
        self.assertNotIn('ST-C-DECKS-OFFLINE', result.missing['SCR-C-DECKS'])

    def test_a_missing_entry_keeps_the_state_counted_with_its_reason(self) -> None:
        result = run(self.inv, {'ST-C-DECKS-LOADING': {'missing': 'transient: shown while the local read runs'}})
        self.assertIn('ST-C-DECKS-LOADING', result.missing['SCR-C-DECKS'])
        self.assertEqual(result.reasons['ST-C-DECKS-LOADING'], 'transient: shown while the local read runs')

    def test_a_recipe_for_an_unknown_or_not_counted_state_and_a_bad_shape_are_errors(self) -> None:
        errors = ' | '.join(run(self.inv, {'ST-NOPE': 'route', 'ST-C-DECKS-GONE': 'route', 'ST-C-DECKS-LOADED': 'sometimes', 'ST-C-DECKS-EMPTY': {'path': 'decks'}}).errors)
        for needle in ('ST-NOPE', 'ST-C-DECKS-GONE', 'ST-C-DECKS-LOADED', 'ST-C-DECKS-EMPTY'):
            self.assertIn(needle, errors)


class BaselineTest(unittest.TestCase):
    def test_more_missing_states_than_the_baseline_fail_and_fewer_ask_for_an_update(self) -> None:
        worse, stale = compare_baseline({'SCR-A': 3, 'SCR-NEW': 1, 'SCR-B': 1}, {'SCR-A': 2, 'SCR-B': 2, 'SCR-GONE': 1})
        self.assertEqual(worse, ['SCR-A: baseline 2, now 3', 'SCR-NEW: baseline 0, now 1'])
        self.assertEqual(stale, ['SCR-B: baseline 2, now 1', 'SCR-GONE: baseline 1, now 0'])


class RepositoryTest(unittest.TestCase):
    """What `routes --check` runs in the gate: the committed recipes are valid and the missing states match the baseline."""

    def test_the_committed_recipes_match_the_baseline(self) -> None:
        inv = load(ROOT)
        samples = load_samples(ROOT)
        result = audit(inv, samples, entries(inv, samples, site='all'))
        self.assertEqual(result.errors, [])
        baseline = json.loads((ROOT / BASELINE_PATH).read_text(encoding='utf-8'))
        self.assertEqual(compare_baseline({screen: len(ids) for screen, ids in result.missing.items()}, baseline['missing']), ([], []))

    def test_the_home_page_variants_have_recipes(self) -> None:
        inv = load(ROOT)
        samples = load_samples(ROOT)
        covered = audit(inv, samples, entries(inv, samples, site='all')).covered
        for sid in ('ST-C-HOME-NEXT-EXAM', 'ST-C-HOME-NEXT-EXAM-MOCK', 'ST-C-HOME-NEXT-ASSIGNMENT', 'ST-C-HOME-NEXT-RESUME', 'ST-C-HOME-NEXT-START'):
            self.assertIn(sid, covered)


class CliTest(unittest.TestCase):
    def test_check_fails_when_a_screen_has_more_missing_states_than_its_baseline(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            shutil.copytree(ROOT / 'docs/screens', root / 'docs/screens')
            path = root / BASELINE_PATH
            data = json.loads(path.read_text(encoding='utf-8'))
            screen_id = next(iter(data['missing']))
            data['missing'][screen_id] -= 1
            path.write_text(json.dumps(data), encoding='utf-8')
            out = io.StringIO()
            with redirect_stdout(out):
                code = main(['--root', str(root), 'routes', '--check'])
            self.assertEqual(code, 1)
            self.assertIn(f'{screen_id}: baseline', out.getvalue())

    def test_check_lists_the_missing_states_by_screen(self) -> None:
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(['--root', str(ROOT), 'routes', '--check'])
        self.assertEqual(code, 0, out.getvalue())
        self.assertIn('data states without a recipe:', out.getvalue())


if __name__ == '__main__':
    unittest.main()

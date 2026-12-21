"""`ui_inventory routes`: the route list of a whole-site verify-screen run, generated from the registry and docs/screens/route-samples.yaml."""
from __future__ import annotations

import io
import json
import unittest
from contextlib import redirect_stdout
from pathlib import Path

from ui_inventory.cli import main
from ui_inventory.model import Inventory, load
from ui_inventory.routes import entries, format_lines, format_markdown, load_samples, route_keys

ROOT = Path(__file__).resolve().parents[3]

SITES = [
    {'id': 'SITE-CLIENT', 'lifecycle': 'EXISTING'},
    {'id': 'SITE-ADMIN', 'lifecycle': 'EXISTING'},
    {'id': 'SITE-PUBLIC', 'lifecycle': 'EXISTING'},
    {'id': 'SITE-DEV', 'lifecycle': 'EXISTING', 'status': 'OUT_OF_SCOPE', 'reason': 'labs'},
]

SAMPLES = {
    'profiles': [
        {'id': 'auth', 'flags': '', 'sites': ['SITE-PUBLIC']},
        {'id': 'library', 'flags': '--signed-in yes --seed library', 'sites': ['SITE-CLIENT']},
        {'id': 'session', 'flags': '--signed-in yes --seed library --reload yes', 'screens': ['SCR-C-LEARN']},
        {'id': 'exams', 'flags': '--signed-in yes --seed exams', 'prefixes': ['/exams']},
        {'id': 'teach', 'flags': '--signed-in yes --rpc teach-exams', 'prefixes': ['/teach']},
        {'id': 'classes', 'flags': '--signed-in yes --rpc classes', 'prefixes': ['/teach/classes']},
        {'id': 'admin', 'flags': '--signed-in yes --admin yes --rpc admin', 'sites': ['SITE-ADMIN']},
    ],
    'samples': {
        '/decks/$deckId/learn': {'paths': ['/decks/d1/learn']},
        '/admin/users/$userId': {'paths': ['/admin/users/a1']},
        '/search': {'paths': ['/search?q=ne']},
        '(any unmatched path)': {'paths': ['/no-such-page']},
    },
}


def screen(sid: str, site: str, route: str, **extra) -> dict:
    return {'id': sid, 'site': site, 'kind': 'route', 'route': route, 'lifecycle': 'EXISTING', **extra}


def inventory(*screens: dict) -> Inventory:
    return Inventory(root=ROOT, sites=SITES, screens=list(screens))


class RouteKeysTest(unittest.TestCase):
    def test_alternatives_split_and_documentation_query_dropped(self) -> None:
        self.assertEqual(route_keys('/decks/$deckId/learn | /decks/learn?first&second'), ['/decks/$deckId/learn', '/decks/learn'])
        self.assertEqual(route_keys('/exams/history?format'), ['/exams/history'])

    def test_a_query_with_a_parameter_is_kept(self) -> None:
        self.assertEqual(route_keys('/admin/support?c=$conversationId'), ['/admin/support?c=$conversationId'])

    def test_a_description_is_kept_as_its_own_key(self) -> None:
        self.assertEqual(route_keys('(any unmatched path)'), ['(any unmatched path)'])


class EntriesTest(unittest.TestCase):
    def test_only_existing_routes_of_the_site_are_listed(self) -> None:
        inv = inventory(
            screen('SCR-C-HOME', 'SITE-CLIENT', '/study'),
            screen('SCR-C-OLD', 'SITE-CLIENT', '/old', lifecycle='DEPRECATED', status='OUT_OF_SCOPE', reason='gone'),
            screen('SCR-C-LATER', 'SITE-CLIENT', '/later', lifecycle='PLANNED'),
            screen('SCR-D-LAB', 'SITE-DEV', '/ui-kit'),
            {'id': 'SCR-C-DIALOG', 'site': 'SITE-CLIENT', 'kind': 'dialog', 'lifecycle': 'EXISTING'},
            screen('SCR-A-DASHBOARD', 'SITE-ADMIN', '/admin'),
        )
        no_samples = {**SAMPLES, 'samples': {}}
        result = entries(inv, no_samples, site='client')
        self.assertEqual([e.path for e in result.entries], ['/study'])
        self.assertEqual(result.errors, [])
        self.assertEqual([e.path for e in entries(inv, no_samples, site='admin').entries], ['/admin'])
        self.assertEqual(sorted(e.path for e in entries(inv, no_samples, site='all').entries), ['/admin', '/study'])

    def test_a_wizard_with_its_own_route_is_listed(self) -> None:
        inv = inventory(screen('SCR-C-IMPORT', 'SITE-CLIENT', '/decks/import', kind='wizard'))
        self.assertEqual([e.path for e in entries(inv, SAMPLES, site='client').entries], ['/decks/import'])

    def test_client_includes_the_public_site_with_its_own_flags(self) -> None:
        inv = inventory(screen('SCR-S-LOGIN', 'SITE-PUBLIC', '/login'))
        [entry] = entries(inv, SAMPLES, site='client').entries
        self.assertEqual((entry.path, entry.flags, entry.profile), ('/login', '', 'auth'))

    def test_profile_precedence_screen_then_longest_prefix_then_site(self) -> None:
        inv = inventory(
            screen('SCR-C-LEARN', 'SITE-CLIENT', '/decks/$deckId/learn'),
            screen('SCR-C-EXAMS', 'SITE-CLIENT', '/exams/open'),
            screen('SCR-C-TEACH-EXAMS', 'SITE-CLIENT', '/teach/exams'),
            screen('SCR-C-TEACH-CLASSES', 'SITE-CLIENT', '/teach/classes'),
            screen('SCR-C-EXAMSX', 'SITE-CLIENT', '/examsx'),
        )
        profiles = {e.path: e.profile for e in entries(inv, SAMPLES, site='client').entries}
        self.assertEqual(profiles, {'/decks/d1/learn': 'session', '/exams/open': 'exams', '/teach/exams': 'teach', '/teach/classes': 'classes', '/examsx': 'library'})

    def test_parameters_take_the_sample_paths(self) -> None:
        inv = inventory(screen('SCR-A-USER', 'SITE-ADMIN', '/admin/users/$userId'), screen('SCR-C-SEARCH', 'SITE-CLIENT', '/search'),
                        screen('SCR-S-NOT-FOUND', 'SITE-PUBLIC', '(any unmatched path)'))
        self.assertEqual(sorted(e.path for e in entries(inv, SAMPLES, site='all').entries), ['/admin/users/a1', '/no-such-page', '/search?q=ne'])

    def test_a_parameter_without_a_sample_is_an_error_and_not_listed(self) -> None:
        inv = inventory(screen('SCR-C-DECK', 'SITE-CLIENT', '/decks/$deckId'))
        result = entries(inv, SAMPLES, site='client')
        self.assertEqual(result.entries, [])
        self.assertTrue(any('SCR-C-DECK' in e and '/decks/$deckId' in e for e in result.errors))

    def test_a_sample_no_route_uses_is_an_error(self) -> None:
        inv = inventory(screen('SCR-C-HOME', 'SITE-CLIENT', '/study'))
        errors = ' | '.join(entries(inv, SAMPLES, site='client').errors)
        self.assertIn('/admin/users/$userId', errors)
        self.assertIn('/search', errors)

    def test_a_deprecated_screen_leaves_its_sample_unused(self) -> None:
        inv = inventory(screen('SCR-A-USER', 'SITE-ADMIN', '/admin/users/$userId', lifecycle='DEPRECATED', status='OUT_OF_SCOPE', reason='x'))
        self.assertTrue(any('/admin/users/$userId' in e for e in entries(inv, SAMPLES, site='admin').errors))

    def test_a_skipped_sample_lists_nothing_and_is_not_an_error(self) -> None:
        samples = {**SAMPLES, 'samples': {'/auth/callback': {'skip': 'redirects at once'}}}
        inv = inventory(screen('SCR-S-AUTH-CALLBACK', 'SITE-PUBLIC', '/auth/callback'))
        result = entries(inv, samples, site='client')
        self.assertEqual((result.entries, result.errors), ([], []))
        self.assertEqual(result.skipped, [('SCR-S-AUTH-CALLBACK', '/auth/callback', 'redirects at once')])

    def test_a_route_with_no_profile_is_an_error(self) -> None:
        samples = {**SAMPLES, 'profiles': [p for p in SAMPLES['profiles'] if p['id'] != 'library']}
        inv = inventory(screen('SCR-C-HOME', 'SITE-CLIENT', '/study'))
        self.assertTrue(any('SCR-C-HOME' in e and 'profile' in e for e in entries(inv, samples, site='client').errors))

    def test_entries_are_grouped_by_profile_order(self) -> None:
        inv = inventory(screen('SCR-A-DASHBOARD', 'SITE-ADMIN', '/admin'), screen('SCR-C-HOME', 'SITE-CLIENT', '/study'), screen('SCR-S-LOGIN', 'SITE-PUBLIC', '/login'))
        self.assertEqual([e.path for e in entries(inv, SAMPLES, site='all').entries], ['/login', '/study', '/admin'])


class FormatTest(unittest.TestCase):
    def setUp(self) -> None:
        inv = inventory(screen('SCR-S-LOGIN', 'SITE-PUBLIC', '/login'), screen('SCR-C-HOME', 'SITE-CLIENT', '/study'))
        self.result = entries(inv, SAMPLES, site='client')

    def test_lines_are_a_path_then_its_flags(self) -> None:
        lines = [line for line in format_lines(self.result).splitlines() if not line.startswith('#')]
        self.assertEqual(lines, ['/login', '/study --signed-in yes --seed library'])

    def test_markdown_is_one_row_per_route(self) -> None:
        text = format_markdown(self.result)
        self.assertIn('| SCR-C-HOME | library | `/study` | `--signed-in yes --seed library` |', text)


class RepositoryTest(unittest.TestCase):
    """The committed registry and samples agree: what `routes --check` runs in the gate."""

    def test_the_repository_samples_cover_every_route(self) -> None:
        result = entries(load(ROOT), load_samples(ROOT), site='all')
        self.assertEqual(result.errors, [])
        self.assertGreater(len(result.entries), 80)
        self.assertFalse(any('$' in e.path for e in result.entries))


class CliTest(unittest.TestCase):
    def run_cli(self, *args: str) -> tuple[int, str]:
        out = io.StringIO()
        with redirect_stdout(out):
            code = main(['--root', str(ROOT), 'routes', *args])
        return code, out.getvalue()

    def test_lines_of_the_admin_site(self) -> None:
        code, text = self.run_cli('--site', 'admin')
        self.assertEqual(code, 0)
        self.assertIn('/admin --signed-in yes --admin yes --rpc admin', text.splitlines())
        self.assertFalse(any(line.startswith('/study') for line in text.splitlines()))

    def test_json_names_the_route_key_of_each_path(self) -> None:
        code, text = self.run_cli('--site', 'client', '--format', 'json')
        rows = json.loads(text)
        self.assertEqual(code, 0)
        self.assertIn({'screen': 'SCR-C-DECK-DETAIL', 'key': '/decks/$deckId', 'path': '/decks/00000000-0000-4000-8000-00000000d002', 'profile': 'library',
                       'flags': '--signed-in yes --seed library'}, rows)

    def test_check_passes_on_the_repository(self) -> None:
        code, text = self.run_cli('--site', 'all', '--check')
        self.assertEqual(code, 0, text)
        self.assertIn('routes up to date', text)


if __name__ == '__main__':
    unittest.main()

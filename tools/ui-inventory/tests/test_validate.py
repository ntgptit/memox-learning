"""Tests of the screen registry validator on a tiny synthetic repository."""
from __future__ import annotations

import copy
import tempfile
import unittest
from pathlib import Path

import yaml

from ui_inventory.model import load
from ui_inventory.tables import filter_rows
from ui_inventory.validate import validate

BASE = {
    'sites': [{'id': 'SITE-CLIENT', 'name': 'Client', 'audience': 'learners', 'source': ['apps/web/src/routes'], 'lifecycle': 'EXISTING'}],
    'objects': [{'id': 'OBJ-DECK', 'name': 'Deck', 'module': 'Learning', 'lifecycle': 'EXISTING', 'sites': [{'site': 'SITE-CLIENT', 'roles': ['learner'], 'operations': ['browse']}]}],
    'screens': [{'id': 'SCR-C-DECKS', 'site': 'SITE-CLIENT', 'object': 'OBJ-DECK', 'name': 'Decks', 'kind': 'route', 'route': '/decks',
                 'route_files': ['apps/web/src/routes/decks.tsx'], 'roles': ['learner'], 'impl': ['apps/web/src/features/decks/screens/deck-list-screen.tsx'],
                 'layouts': ['mobile'], 'state_na': {'access': 'shell', 'connectivity': 'local', 'domain': 'none'}, 'lifecycle': 'EXISTING',
                 'tests': []}],
    'states': [{'id': 'ST-C-DECKS-LOADING', 'screen': 'SCR-C-DECKS', 'category': 'data', 'state': 'Loading', 'trigger': 'query', 'expected': 'status line',
                'verify': 'e2e'},
               {'id': 'ST-C-DECKS-EMPTY', 'screen': 'SCR-C-DECKS', 'category': 'interaction', 'state': 'Empty', 'trigger': 'none', 'expected': 'deck.list.empty',
                'verify': 'e2e'}],
    'actions': [{'id': 'ACT-C-DECKS-OPEN', 'screen': 'SCR-C-DECKS', 'action': 'Open', 'expected': 'detail', 'priority': 'primary'}],
    'exclusions': {'overlay_files': [], 'features': [], 'state_audit_ignore': []},
}
FILES = {
    'apps/web/src/routes/decks.tsx': 'export const Route = 1\n',
    'apps/web/src/features/decks/screens/deck-list-screen.tsx': "export function DeckList() { return t('deck.list.emptyTitle') }\n",
}
NAMES = {'sites': 'sites.yaml', 'objects': 'objects.yaml', 'screens': 'screens.yaml', 'states': 'screen-states.yaml', 'actions': 'actions.yaml'}


class ValidatorTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.data = copy.deepcopy(BASE)
        self.files = dict(FILES)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def run_validate(self):
        for rel, text in self.files.items():
            path = self.root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(text, encoding='utf-8')
        inventory = self.root / 'docs/screens'
        inventory.mkdir(parents=True, exist_ok=True)
        for key, name in NAMES.items():
            (inventory / name).write_text(yaml.safe_dump({'schema_version': 1, key: self.data[key]}), encoding='utf-8')
        (inventory / 'exclusions.yaml').write_text(yaml.safe_dump(self.data['exclusions']), encoding='utf-8')
        (self.root / 'docs/implementation/wbs/tasks').mkdir(parents=True, exist_ok=True)
        return validate(load(self.root))

    def assertHasError(self, report, fragment: str) -> None:
        self.assertTrue(any(fragment in e for e in report.errors), f'no error containing {fragment!r} in {report.errors}')

    def test_valid_inventory_passes(self) -> None:
        self.assertEqual(self.run_validate().errors, [])

    def test_duplicate_id(self) -> None:
        self.data['states'].append(dict(self.data['states'][0]))
        self.assertHasError(self.run_validate(), 'duplicate id')

    def test_unknown_reference(self) -> None:
        self.data['screens'][0]['object'] = 'OBJ-MISSING'
        self.assertHasError(self.run_validate(), 'unknown object')

    def test_impl_path_must_exist(self) -> None:
        self.data['screens'][0]['impl'].append('apps/web/src/features/decks/ui/gone.tsx')
        self.assertHasError(self.run_validate(), 'impl path does not exist: apps/web/src/features/decks/ui/gone.tsx')

    def test_route_file_path_must_exist(self) -> None:
        self.data['screens'][0]['route_files'].append('apps/web/src/routes/gone.tsx')
        self.assertHasError(self.run_validate(), 'route_files path does not exist: apps/web/src/routes/gone.tsx')

    def with_messages(self) -> None:
        self.files['apps/web/src/l10n/messages/decks.ts'] = (
            "export const vi = {\n  'deck.list.emptyTitle': 'Chưa có bộ',\n  'deck.list.emptyBody': 'Tạo một bộ',\n  'deck.audio.play': 'Phát',\n}\n")

    def test_expected_must_name_an_existing_message(self) -> None:
        self.with_messages()
        self.data['states'][1]['expected'] = 'deck.list.emptyTitle, then deck.list.gone'
        self.data['actions'][0]['expected'] = 'toast deck.list.removed'
        report = self.run_validate()
        self.assertHasError(report, 'states:ST-C-DECKS-EMPTY: expected names `deck.list.gone`')
        self.assertHasError(report, 'actions:ACT-C-DECKS-OPEN: expected names `deck.list.removed`')
        self.assertFalse(any('deck.list.emptyTitle' in e for e in report.errors))

    def test_expected_may_name_a_stem_a_prefix_a_file_or_a_backticked_setting(self) -> None:
        self.with_messages()
        self.data['states'][1]['expected'] = 'deck.list.empty; deck.audio.*; see learn-complete.ts and deck.yaml; preference `deck.list.sort` kept'
        self.assertEqual(self.run_validate().errors, [])

    def test_planned_row_may_name_a_message_still_to_write(self) -> None:
        self.with_messages()
        self.data['states'][1]['expected'] = 'deck.list.later'
        self.data['states'][1]['lifecycle'] = 'PLANNED'
        self.assertFalse(any('deck.list.later' in e for e in self.run_validate().errors))

    def test_screen_needs_impl(self) -> None:
        self.data['screens'][0]['impl'] = []
        self.assertHasError(self.run_validate(), 'no implementation files')

    def test_untracked_route_file(self) -> None:
        self.files['apps/web/src/routes/stats.tsx'] = 'export const Route = 2\n'
        self.assertHasError(self.run_validate(), 'untracked route file apps/web/src/routes/stats.tsx')

    def test_untracked_overlay(self) -> None:
        self.files['apps/web/src/features/decks/ui/copy-dialog.tsx'] = 'export function CopyDialog() { return <BottomSheet /> }\n'
        self.assertHasError(self.run_validate(), 'untracked overlay/view component')

    def test_missing_state_category(self) -> None:
        del self.data['screens'][0]['state_na']['domain']
        self.assertHasError(self.run_validate(), 'missing `domain` states')

    def test_state_audit_flags_unmapped_message(self) -> None:
        self.data['states'][1]['expected'] = 'something else'
        self.assertHasError(self.run_validate(), '`deck.list.emptyTitle` but no state')

    def test_closed_status_needs_reason(self) -> None:
        self.data['screens'][0]['status'] = 'OUT_OF_SCOPE'
        self.assertHasError(self.run_validate(), 'needs a `reason`')
        self.data['screens'][0]['reason'] = 'Not part of the app any more.'
        self.assertEqual(self.run_validate().errors, [])

    def test_status_only_closes_an_item(self) -> None:
        self.data['states'][0]['status'] = 'IMPLEMENTED'
        self.assertHasError(self.run_validate(), 'status `IMPLEMENTED` not in')

    def test_retired_fields_are_rejected(self) -> None:
        self.data['screens'][0]['tracking'] = {'design': 'DONE'}
        self.data['actions'][0]['evidence'] = []
        report = self.run_validate()
        self.assertHasError(report, '`tracking` is a retired field')
        self.assertHasError(report, '`evidence` is a retired field')

    def test_doc_route_must_be_a_screen(self) -> None:
        self.files['docs/product/business-rules.md'] = 'Trang `/decks/archive` liệt kê bộ đã lưu trữ.\n'
        self.assertHasError(self.run_validate(), 'names route /decks/archive')
        self.data['screens'][0]['route'] = '/decks | /decks/archive'
        self.assertFalse(any('names route' in e for e in self.run_validate().errors))

    def test_rows_are_filterable(self) -> None:
        self.run_validate()
        inv = load(self.root)
        self.assertEqual([r['id'] for r in filter_rows(inv, site='SITE-CLIENT', kind='states', status='open')], ['ST-C-DECKS-LOADING', 'ST-C-DECKS-EMPTY'])
        self.assertEqual(filter_rows(inv, kind='states', status='N/A'), [])
        self.assertEqual(filter_rows(inv, module='Exams'), [])


if __name__ == '__main__':
    unittest.main()

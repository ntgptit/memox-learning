"""Tests of docs/tasks batch tasks: the selector resolves screens from the inventory; progress and errors are reported, nothing is edited."""
from __future__ import annotations

import unittest
from pathlib import Path

from ui_inventory.model import load
from ui_inventory.tasks import load_task, render, resolve, validate_task

ROOT = Path(__file__).resolve().parents[3]


def task(**scope) -> dict:
    return {'id': 'TASK-T', 'title': 't', 'mode': 'analyze', 'instructions': 'do', 'batch_size': 2, 'scope': scope, 'targets': {}}


class TaskTest(unittest.TestCase):
    def setUp(self) -> None:
        self.inv = load(ROOT)

    def ids(self, **scope) -> list[str]:
        return [s['id'] for s in resolve(self.inv, task(**scope)).screens]

    def test_filters_select_screens_and_combine(self) -> None:
        dialogs = self.ids(object='OBJ-DECK', kind='dialog')
        self.assertIn('SCR-C-DECK-COPY', dialogs)
        self.assertTrue(all(s['kind'] == 'dialog' and s['object'] == 'OBJ-DECK' for s in self.inv.screens if s['id'] in dialogs))
        self.assertNotIn('SCR-C-DECK-COPY', self.ids(object='OBJ-DECK', kind='dialog', exclude=['SCR-C-DECK-COPY']))

    def test_explicit_screens_and_route_glob(self) -> None:
        self.assertEqual(self.ids(screens=['SCR-C-DECK-COPY']), ['SCR-C-DECK-COPY'])
        self.assertTrue(all((s.get('route') or '').startswith('/decks') for s in self.inv.screens if s['id'] in self.ids(route='/decks*')))

    def test_a_scope_without_filter_selects_nothing(self) -> None:
        self.assertEqual(self.ids(include_closed=True), [])

    def test_unknown_ids_and_bad_mode_are_errors(self) -> None:
        bad = task(site='SITE-NOPE', object='OBJ-NOPE', screens=['SCR-NOPE'], colour='red')
        bad['mode'] = 'dance'
        bad['targets'] = {'SCR-C-DECK-COPY': {'status': 'MAYBE'}}
        errors = ' | '.join(validate_task(self.inv, bad))
        for needle in ('SITE-NOPE', 'OBJ-NOPE', 'SCR-NOPE', 'colour', 'dance', 'MAYBE'):
            self.assertIn(needle, errors)

    def test_render_batches_todo_and_skips_done(self) -> None:
        t = task(object='OBJ-DECK', kind='dialog')
        first = [s['id'] for s in resolve(self.inv, t).screens][0]
        t['targets'] = {first: {'status': 'DONE', 'notes': 'x'}}
        text = render(self.inv, resolve(self.inv, t))
        self.assertIn('DONE 1', text)
        self.assertNotIn(f'### {first}', text)
        self.assertIn('batch_size 2', text)

    def test_progress_outside_scope_is_reported_not_dropped(self) -> None:
        t = task(screens=['SCR-C-DECK-COPY'])
        t['targets'] = {'SCR-C-DECK-EXPORT': {'status': 'DONE'}}
        self.assertEqual(resolve(self.inv, t).stray_targets, ['SCR-C-DECK-EXPORT'])

    def test_template_is_a_valid_task_shape(self) -> None:
        self.assertEqual(validate_task(self.inv, load_task(ROOT / 'docs/tasks/_template.yaml')), [])


if __name__ == '__main__':
    unittest.main()

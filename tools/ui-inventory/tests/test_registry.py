"""Tests of docs/_generated/screen-registry.md generation: it lists every screen, state and action of the manifest and is not stale."""
from __future__ import annotations

import unittest
from pathlib import Path

from ui_inventory.model import load
from ui_inventory.registry import REGISTRY_PATH, screen_registry

ROOT = Path(__file__).resolve().parents[3]


class ScreenRegistryTest(unittest.TestCase):
    def setUp(self) -> None:
        self.inv = load(ROOT)
        self.text = screen_registry(self.inv)

    def test_lists_every_screen_state_and_action(self) -> None:
        for row in self.inv.screens + self.inv.states + self.inv.actions:
            self.assertIn(row['id'], self.text, row['id'])

    def test_lists_every_object(self) -> None:
        for obj in self.inv.objects:
            self.assertIn(obj['id'], self.text, obj['id'])

    def test_committed_file_is_current(self) -> None:
        committed = (ROOT / REGISTRY_PATH).read_text(encoding='utf-8')
        self.assertEqual(committed, self.text, 'run `python3 -m ui_inventory registry`')


if __name__ == '__main__':
    unittest.main()

"""Tests of the reverse (surplus) checks in ui_inventory.stale: they only report, never edit the manifest."""
from __future__ import annotations

import unittest
from pathlib import Path

from ui_inventory.model import load
from ui_inventory.stale import Finding, _declared_routes, audit, render

ROOT = Path(__file__).resolve().parents[3]


class StaleTest(unittest.TestCase):
    def test_declared_routes_split_alternatives_and_drop_query(self) -> None:
        screen = {'route': '/a/b?x=1, /c/ | /d $param'}
        self.assertEqual(_declared_routes(screen), ['/a/b', '/c', '/d'])
        self.assertEqual(_declared_routes({'route': '(any unmatched path)'}), [])

    def test_audit_reports_without_changing_the_manifest(self) -> None:
        inv = load(ROOT)
        before = (len(inv.screens), len(inv.states))
        findings = audit(inv)
        self.assertEqual(before, (len(inv.screens), len(inv.states)))
        self.assertTrue(all(isinstance(f, Finding) for f in findings))

    def test_a_route_missing_in_code_is_found(self) -> None:
        inv = load(ROOT)
        inv.screens.append({'id': 'SCR-X-GHOST', 'kind': 'route', 'lifecycle': 'EXISTING', 'route': '/no-such-route'})
        found = [f for f in audit(inv) if f.item == 'SCR-X-GHOST']
        self.assertEqual([f.kind for f in found], ['route-missing-in-code'])
        self.assertIn('SCR-X-GHOST', render(found))


if __name__ == '__main__':
    unittest.main()

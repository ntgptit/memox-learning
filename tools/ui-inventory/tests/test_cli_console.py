"""The ui_inventory CLI prints Vietnamese messages; it must not crash on a Windows console (cp1252).

docs/defects/2026-12-02-python-tools-crash-on-windows-console.yaml
"""
from __future__ import annotations

import os
import subprocess
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]


class CliOnCp1252(unittest.TestCase):
    def test_validate_does_not_crash_on_a_cp1252_console(self) -> None:
        env = {**os.environ, 'PYTHONIOENCODING': 'cp1252', 'PYTHONPATH': str(REPO / 'tools/ui-inventory')}
        run = subprocess.run([sys.executable, '-m', 'ui_inventory', '--root', str(REPO), 'validate'], capture_output=True, env=env)
        stderr = run.stderr.decode('utf-8', 'replace')
        self.assertNotIn('UnicodeEncodeError', stderr)
        self.assertIn(' screens, ', run.stdout.decode('utf-8'))


class RegistryNamesTheOtherGeneratedFiles(unittest.TestCase):
    def test_registry_reminds_to_regenerate_the_qa_coverage(self) -> None:
        # docs/_generated/qa/coverage.md counts the states of the registry: a new state left it stale and the gate red (2026-12-11-registry-state-left-qa-coverage-stale).
        env = {**os.environ, 'PYTHONPATH': str(REPO / 'tools/ui-inventory')}
        run = subprocess.run([sys.executable, '-m', 'ui_inventory', '--root', str(REPO), 'registry', '--check'], capture_output=True, env=env)
        self.assertIn('qa_artifacts report', run.stdout.decode('utf-8'))


if __name__ == '__main__':
    unittest.main()

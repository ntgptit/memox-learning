"""Guard: the repo's Stop hooks and the defect_log CLI keep working on a Windows console (cp1252), where Vietnamese text cannot be printed as-is.

docs/defects/2026-12-02-python-tools-crash-on-windows-console.yaml: every hook printed json.dumps(..., ensure_ascii=False), crashed on
cp1252 and, by design, let the turn end, so the defect-log, concept and ebook gates were silently off on Windows.
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[3]
CP1252 = {**os.environ, 'PYTHONIOENCODING': 'cp1252', 'PYTHONPATH': str(REPO / 'tools/defect-log')}


def hook_files() -> list[Path]:
    """Every Python hook registered in .claude/settings.json."""
    settings = json.loads((REPO / '.claude/settings.json').read_text(encoding='utf-8'))
    commands = [h['command'] for groups in settings.get('hooks', {}).values() for group in groups for h in group.get('hooks', [])]
    paths = [m.group(1) for c in commands if (m := re.search(r'"\$CLAUDE_PROJECT_DIR"/(\S+\.py)', c))]
    return [REPO / p for p in paths]


class HookEncodingGuard(unittest.TestCase):
    def test_finds_the_registered_hooks(self) -> None:
        names = [p.name for p in hook_files()]
        self.assertIn('defect-log-stop.py', names, 'the settings parser must still find the registered hooks')

    def test_hooks_do_not_depend_on_the_console_encoding(self) -> None:
        for path in hook_files():
            text = path.read_text(encoding='utf-8')
            with self.subTest(hook=path.name):
                self.assertNotIn('ensure_ascii=False', text, 'print ASCII JSON: a cp1252 stdout cannot encode Vietnamese')
                for raw in ('sys.stdin.read()', 'json.load(sys.stdin)'):
                    self.assertNotIn(raw, text, "read stdin as bytes and decode UTF-8 (sys.stdin.buffer.read().decode('utf-8', 'replace'))")
                for call in re.findall(r'subprocess\.run\([^\n]*text=True[^\n]*', text):
                    self.assertIn("encoding='utf-8'", call, f'decode subprocess output as UTF-8: {call[:80]}')


class CliOnCp1252(unittest.TestCase):
    def test_patterns_prints_vietnamese_on_a_cp1252_console(self) -> None:
        run = subprocess.run([sys.executable, '-m', 'defect_log', '--root', str(REPO), 'patterns'], capture_output=True, env=CP1252)
        self.assertEqual(run.returncode, 0, run.stderr.decode('utf-8', 'replace')[-400:])
        self.assertIn('Một mặc định', run.stdout.decode('utf-8'))


if __name__ == '__main__':
    unittest.main()

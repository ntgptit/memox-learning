"""The commands: a scaffolded entry cannot pass until it is filled in; check --generated catches a stale catalogue."""
from __future__ import annotations

import contextlib
import io
import unittest
from pathlib import Path

import yaml

from defect_log.cli import main
from support import entry, make_root


def run(root: Path, *args: str) -> tuple[int, str]:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = main(['--root', str(root), *args])
    return code, out.getvalue()


class CliTest(unittest.TestCase):
    def test_new_makes_a_file_that_fails_check_until_filled_in(self) -> None:
        root = make_root([])
        code, out = run(root, 'new', 'flash-on-tab-switch', '--found-by', 'user', '--date', '2026-11-25', '--area', 'decks')
        self.assertEqual(code, 0)
        path = root / out.strip()
        self.assertEqual(path.name, '2026-11-25-flash-on-tab-switch.yaml')
        code, out = run(root, 'check')
        self.assertEqual(code, 1)
        self.assertIn('still has a TODO', out)
        self.assertIn('"reported" is required', out)  # found_by user asks for the user's words
        data = yaml.safe_load(path.read_text(encoding='utf-8'))
        self.assertEqual((data['kind'], data['found_by'], data['area']), ('technical', 'user', ['decks']))

    def test_new_refuses_an_existing_file_and_a_bad_slug(self) -> None:
        root = make_root([])
        self.assertEqual(run(root, 'new', 'same', '--date', '2026-11-25')[0], 0)
        self.assertEqual(run(root, 'new', 'same', '--date', '2026-11-25')[0], 2)
        self.assertEqual(run(root, 'new', 'Not Kebab')[0], 2)

    def test_check_generate_and_stale_catalogue(self) -> None:
        root = make_root([entry()])
        self.assertEqual(run(root, 'check')[0], 0)
        code, out = run(root, 'check', '--generated')
        self.assertEqual(code, 1)
        self.assertIn('out of date', out)
        self.assertEqual(run(root, 'generate')[0], 0)
        self.assertEqual(run(root, 'check', '--generated')[0], 0)
        (root / 'docs' / 'defects' / '2026-11-25-sample-defect.yaml').write_text(
            yaml.safe_dump(entry(title='Renamed title'), allow_unicode=True, sort_keys=False), encoding='utf-8')
        self.assertEqual(run(root, 'check', '--generated')[0], 1)

    def test_generate_refuses_an_invalid_log(self) -> None:
        root = make_root([entry(symptom=None)])
        code, out = run(root, 'generate')
        self.assertEqual(code, 1)
        self.assertFalse((root / 'docs' / '_generated' / 'defect-catalogue.md').exists())
        self.assertIn('"symptom" is required', out)

    def test_consult_search_list(self) -> None:
        root = make_root([entry()], files=['apps/web/src/features/decks/screens/deck-list-home-screen.tsx'])
        code, out = run(root, 'consult', 'apps/web/src/features/decks/ui/deck-list-mobile.tsx')
        self.assertEqual(code, 0)
        self.assertIn('2026-11-25-sample-defect', out)
        self.assertIn('why shown: area decks', out)
        self.assertIn('prevent [test]', out)
        self.assertIn('nothing recorded', run(root, 'consult', 'apps/web/src/features/exams/a.ts')[1])
        self.assertIn('2026-11-25-sample-defect', run(root, 'search', 'flashed')[1])
        self.assertIn('no entry matches', run(root, 'search', 'zzz')[1])
        self.assertIn('2026-11-25-sample-defect', run(root, 'list', '--kind', 'technical')[1])
        self.assertEqual(run(root, 'list', '--kind', 'business')[1].strip(), '')
        self.assertIn('async-state', run(root, 'list', '--classes')[1])
        # a consult in a place with no entry still reaches the entries of a named pattern, in any area
        code, out = run(root, 'consult', 'apps/web/src/features/exams/a.ts', '--pattern', 'transient-state-as-stable')
        self.assertEqual(code, 0)
        self.assertIn('pattern transient-state-as-stable', out)
        self.assertIn('siblings recipe', out)
        self.assertIn('2026-11-25-sample-defect', out)
        self.assertEqual(run(root, 'consult', 'x', '--pattern', 'nope')[0], 2)


if __name__ == '__main__':
    unittest.main()

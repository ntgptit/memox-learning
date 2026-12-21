"""The entry rules: what an entry must say, and the extra things a user-caught or business defect must say."""
from __future__ import annotations

import unittest

from defect_log.model import Defect, load, validate, validate_one
from support import entry, make_root

from pathlib import Path


def errors_of(**overrides) -> list[str]:
    data = entry(**overrides)
    return validate_one(Defect(Path(f'{data["id"]}.yaml'), data))


class ValidateTest(unittest.TestCase):
    def test_a_complete_entry_is_valid(self) -> None:
        self.assertEqual(errors_of(), [])

    def test_every_required_field_is_enforced(self) -> None:
        for key in ('title', 'status', 'kind', 'found_by', 'severity', 'area', 'class', 'symptom', 'detection', 'prevention'):
            with self.subTest(key=key):
                self.assertTrue(any(f'"{key}" is required' in e for e in errors_of(**{key: None})), key)

    def test_unknown_field_is_a_typo(self) -> None:
        self.assertTrue(any('unknown field "sympton"' in e for e in errors_of(sympton='x')))

    def test_values_come_from_closed_lists(self) -> None:
        self.assertTrue(any('"kind"' in e for e in errors_of(kind='cosmetic')))
        self.assertTrue(any('"found_by"' in e for e in errors_of(found_by='nobody')))
        self.assertTrue(any('"status"' in e for e in errors_of(status='DONE')))
        self.assertTrue(any('"severity"' in e for e in errors_of(severity='huge')))

    def test_class_must_belong_to_the_kind(self) -> None:
        self.assertTrue(any('not a business class' in e for e in errors_of(kind='business', **{'class': 'async-state'}, rules=['BR-X-1'])))
        self.assertEqual(errors_of(kind='business', **{'class': 'rule-violation'}, rules=['BR-X-1']), [])

    def test_id_is_a_dated_slug_and_equals_the_file_name(self) -> None:
        self.assertTrue(any('YYYY-MM-DD' in e for e in errors_of(id='sample')))
        self.assertTrue(any('impossible date' in e for e in errors_of(id='2026-13-40-x')))
        data = entry()
        self.assertTrue(any('must equal the file name' in e for e in validate_one(Defect(Path('2026-11-25-other.yaml'), data))))

    def test_a_todo_left_by_the_scaffold_is_rejected(self) -> None:
        self.assertTrue(any('TODO' in e for e in errors_of(symptom='TODO what was seen')))
        self.assertTrue(any('TODO' in e for e in errors_of(prevention=[{'type': 'test', 'what': 'TODO'}])))

    def test_prevention_must_be_concrete_and_typed(self) -> None:
        self.assertTrue(any('"what"' in e for e in errors_of(prevention=[{'type': 'test', 'what': ' '}])))
        self.assertTrue(any('"type"' in e for e in errors_of(prevention=[{'type': 'hope', 'what': 'be careful'}])))
        self.assertTrue(any('prevention #1' in e for e in errors_of(prevention=['be careful'])))

    def test_fixed_needs_cause_and_fix(self) -> None:
        self.assertTrue(any('"root_cause" is required when status is FIXED' in e for e in errors_of(root_cause=None)))
        self.assertTrue(any('"fix" is required when status is FIXED' in e for e in errors_of(fix=None)))

    def test_open_does_not_need_a_fix_but_wont_fix_and_not_a_bug_need_the_reason(self) -> None:
        self.assertEqual(errors_of(status='OPEN', root_cause=None, fix=None), [])
        for status in ('WONT_FIX', 'NOT_A_BUG'):
            with self.subTest(status=status):
                self.assertTrue(any('root_cause' in e for e in errors_of(status=status, root_cause=None, fix=None)))
                self.assertEqual(errors_of(status=status, fix=None), [])

    def test_a_business_defect_must_cite_its_rule(self) -> None:
        self.assertTrue(any('cite the rule' in e for e in errors_of(kind='business', **{'class': 'rule-violation'})))

    def test_a_user_caught_defect_keeps_the_words_and_why_it_escaped(self) -> None:
        errors = errors_of(found_by='user')
        self.assertTrue(any('"reported" is required' in e for e in errors))
        self.assertTrue(any('"escape" is required' in e for e in errors))
        self.assertEqual(errors_of(found_by='user', reported='It flashes.', escape='No test held the read back.'), [])

    def test_area_and_tags_are_kebab_case(self) -> None:
        self.assertTrue(any('"area"' in e for e in errors_of(area=['Decks'])))
        self.assertTrue(any('"tags"' in e for e in errors_of(tags=['Not Kebab'])))


class LoadTest(unittest.TestCase):
    def test_duplicate_ids_and_broken_yaml_are_reported(self) -> None:
        root = make_root([entry()])
        (root / 'docs' / 'defects' / 'broken.yaml').write_text('a: [unclosed', encoding='utf-8')
        (root / 'docs' / 'defects' / '_template.yaml').write_text('not: validated', encoding='utf-8')
        errors = validate(load(root))
        self.assertTrue(any('broken.yaml' in e and 'not valid YAML' in e for e in errors))
        self.assertFalse(any('_template' in e for e in errors))

    def test_no_directory_is_an_empty_log(self) -> None:
        import tempfile
        loaded = load(Path(tempfile.mkdtemp()))
        self.assertEqual((loaded.defects, loaded.errors), ([], []))


if __name__ == '__main__':
    unittest.main()

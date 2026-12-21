"""The v2 analysis: direct cause, why-chain, pattern, regression check, similar-places check, and the legacy list that only shrinks."""
from __future__ import annotations

import unittest
from pathlib import Path

from defect_log.model import PATTERNS, Defect, Loaded, check_legacy, check_recurrence, load, validate, validate_analysis, validate_one
from defect_log.query import by_pattern, pattern_follow_ups, recurring_patterns
from defect_log.report import render
from support import entry, make_root


def errors_of(**overrides) -> list[str]:
    data = entry(**overrides)
    return validate_one(Defect(Path(f'{data["id"]}.yaml'), data))


class AnalysisTest(unittest.TestCase):
    def test_a_complete_v2_entry_is_valid(self) -> None:
        self.assertEqual(errors_of(), [])

    def test_the_pattern_must_come_from_the_closed_list(self) -> None:
        self.assertTrue(any('known pattern' in e for e in errors_of(pattern='made-up')))
        self.assertTrue(any('"pattern" is required' in e for e in errors_of(pattern=None)))
        for name, info in PATTERNS.items():
            self.assertTrue(info['meaning'] and info['recipe'], name)

    def test_a_fixed_entry_needs_the_direct_cause_and_at_least_three_whys(self) -> None:
        self.assertTrue(any('direct_cause' in e for e in errors_of(direct_cause=None)))
        self.assertTrue(any('at least 3 whys' in e for e in errors_of(why_chain=['one', 'two'])))
        self.assertTrue(any('why_chain' in e for e in errors_of(why_chain=None)))
        self.assertTrue(any('non-empty' in e for e in errors_of(why_chain=['one', '', 'three'])))

    def test_an_open_entry_may_still_be_unanalysed_but_not_have_a_bad_pattern(self) -> None:
        open_entry = dict(status='OPEN', direct_cause=None, why_chain=None, regression=None, similar=None, root_cause=None, fix=None)
        self.assertEqual(errors_of(**open_entry), [])
        self.assertTrue(any('known pattern' in e for e in errors_of(pattern='x', **open_entry)))

    def test_the_regression_check_is_required_and_a_risky_fix_needs_evidence(self) -> None:
        self.assertTrue(any('"regression" is required' in e for e in errors_of(regression=None)))
        self.assertTrue(any('regression.risk' in e for e in errors_of(regression={'risk': 'huge', 'affected': 'a', 'verified': 'b'})))
        self.assertTrue(any('regression.affected' in e for e in errors_of(regression={'risk': 'low', 'affected': '', 'verified': 'b'})))
        self.assertTrue(any('regression.ref' in e for e in errors_of(regression={'risk': 'medium', 'affected': 'a', 'verified': 'b'})))
        self.assertEqual(errors_of(regression={'risk': 'high', 'affected': 'a', 'verified': 'b', 'ref': 'x.test.ts'}), [])

    def test_the_similar_places_check_must_show_the_search_and_what_each_hit_became(self) -> None:
        self.assertTrue(any('"similar" is required' in e for e in errors_of(similar=None)))
        self.assertTrue(any('similar.query' in e for e in errors_of(similar={'query': '', 'results': [], 'note': 'n'})))
        self.assertTrue(any('similar.note' in e for e in errors_of(similar={'query': 'rg x', 'results': []})))
        hit = {'where': 'a.tsx', 'action': 'fixed', 'note': 'same call, fixed'}
        self.assertEqual(errors_of(similar={'query': 'rg x', 'results': [hit]}), [])
        self.assertTrue(any('action' in e for e in errors_of(similar={'query': 'rg x', 'results': [{**hit, 'action': 'ignored'}]})))
        self.assertTrue(any('follow_up needs "ref"' in e for e in errors_of(similar={'query': 'rg x', 'results': [{**hit, 'action': 'follow_up'}]})))
        self.assertEqual(errors_of(similar={'query': 'rg x', 'results': [{**hit, 'action': 'follow_up', 'ref': '2026-11-25-other'}]}), [])

    def test_a_person_finding_it_needs_the_escape_cause(self) -> None:
        self.assertTrue(any('"escape"' in e for e in errors_of(found_by='review')))
        self.assertEqual(errors_of(found_by='review', escape='No test covered the first paint.'), [])

    def test_v2_fields_without_the_version_are_refused(self) -> None:
        data = entry(analysis_version=None)
        self.assertTrue(any('analysis_version' in e for e in validate_analysis(Defect(Path('x.yaml'), data))))


class LegacyTest(unittest.TestCase):
    def test_an_entry_without_v2_must_be_on_the_legacy_list_and_one_with_v2_must_not(self) -> None:
        old = entry(id='2026-11-24-old-one', analysis_version=None, pattern=None, direct_cause=None, why_chain=None, regression=None, similar=None)
        new = entry(id='2026-11-25-new-one')
        loaded = load(make_root([old, new]))
        self.assertEqual(check_legacy(loaded, ['2026-11-24-old-one']), [])
        self.assertTrue(any('needs the v2 analysis' in e for e in check_legacy(loaded, [])))
        self.assertTrue(any('remove it' in e for e in check_legacy(loaded, ['2026-11-24-old-one', '2026-11-25-new-one'])))
        self.assertTrue(any('does not exist' in e for e in check_legacy(loaded, ['2026-11-24-old-one', '2026-01-01-gone'])))
        self.assertEqual(validate(loaded, ['2026-11-24-old-one']), [])


class PatternQueryTest(unittest.TestCase):
    def test_patterns_group_the_entries_and_a_repeat_is_flagged(self) -> None:
        a = entry(id='2026-11-25-a-one')
        b = entry(id='2026-11-25-b-two')
        c = entry(id='2026-11-25-c-three', pattern='partial-rollout')
        loaded = load(make_root([a, b, c]))
        groups = by_pattern(loaded.defects)
        self.assertEqual(len(groups['transient-state-as-stable']), 2)
        self.assertEqual(list(recurring_patterns(loaded.defects)), ['transient-state-as-stable'])

    def test_open_follow_ups_are_the_debt_the_log_still_owes(self) -> None:
        pending = {'query': 'rg x', 'results': [{'where': 'b.tsx', 'action': 'follow_up', 'note': 'still wrong', 'ref': '2026-11-25-other'}]}
        loaded = load(make_root([entry(similar=pending)]))
        self.assertEqual([item['where'] for _, item in pattern_follow_ups(loaded.defects)], ['b.tsx'])

    def test_the_catalogue_shows_the_analysis_the_patterns_and_the_legacy_count(self) -> None:
        old = entry(id='2026-11-24-old-one', analysis_version=None, pattern=None, direct_cause=None, why_chain=None, regression=None, similar=None)
        text = render(load(make_root([entry(), old])))
        for needle in ('Pattern kỹ thuật', 'transient-state-as-stable', 'Nguyên nhân trực tiếp', 'なぜなぜ', 'デグレ', '横展開', 'Công thức tìm chỗ tương tự', '1/2'):
            self.assertIn(needle, text)


if __name__ == '__main__':
    unittest.main()


class HonestyTest(unittest.TestCase):
    def test_a_place_nobody_looked_at_is_not_not_applicable(self) -> None:
        similar = {'query': 'rg x', 'results': [{'where': 'a.tsx', 'action': 'not_applicable', 'note': 'chưa xem ảnh từng màn'}]}
        self.assertTrue(any('not looked at' in e for e in errors_of(similar=similar)))
        similar['results'][0]['note'] = 'Đã xem: không có lỗi'
        self.assertEqual(errors_of(similar=similar), [])

    def test_a_recurrence_names_an_earlier_entry_of_the_same_pattern_and_explains_the_escape(self) -> None:
        a = Defect(Path('2026-11-01-a.yaml'), entry(id='2026-11-01-a'))
        b = Defect(Path('2026-11-02-b.yaml'), entry(id='2026-11-02-b', recurrence_of='2026-11-01-a', escape='The earlier guard only listed known places.'))
        self.assertEqual(check_recurrence(Loaded([a, b], [])), [])
        c = Defect(Path('2026-11-03-c.yaml'), entry(id='2026-11-03-c', recurrence_of='2026-11-01-a', pattern='partial-rollout', escape='x y z'))
        self.assertTrue(any('another pattern' in e for e in check_recurrence(Loaded([a, c], []))))
        d = Defect(Path('2026-11-04-d.yaml'), entry(id='2026-11-04-d', recurrence_of='2026-11-09-zzz', escape='x y z'))
        self.assertTrue(any('not an entry' in e for e in check_recurrence(Loaded([a, d], []))))
        e = Defect(Path('2026-11-05-e.yaml'), entry(id='2026-11-05-e', recurrence_of='2026-11-01-a', escape=None))
        self.assertTrue(any('"escape" is required' in x for x in check_recurrence(Loaded([a, e], []))))

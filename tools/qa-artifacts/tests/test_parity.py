"""Tests of the Lexilize parity register helpers."""
from __future__ import annotations

import os
import tempfile
import textwrap
import unittest

import yaml

from qa_artifacts import parity


class ExpandRefsTest(unittest.TestCase):
    def test_single_list_slash_and_range(self) -> None:
        refs = parity.expand_refs("BR-SRS-019, BR-WSEL-008/012 and BR-TRF-01..04; BR-MREP-007, 008")
        self.assertTrue({"BR-SRS-019", "BR-WSEL-008", "BR-WSEL-012", "BR-TRF-01", "BR-TRF-02", "BR-TRF-03",
                         "BR-TRF-04", "BR-MREP-007", "BR-MREP-008"} <= refs)
        self.assertNotIn("BR-WSEL-010", refs)


class RegisterTest(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        self.features = dict(parity.FEATURES)
        parity.FEATURES.clear()
        parity.FEATURES["FEAT-X"] = "QBATCH-04"
        os.makedirs(os.path.join(self.root, parity.ARP_DIR, "FEAT-X"))
        with open(os.path.join(self.root, parity.ARP_DIR, "FEAT-X", "rules.yaml"), "w") as handle:
            handle.write(textwrap.dedent("""
                business_rules:
                - {id: BR-X-001, kind: state, statement: s1, status: verified}
                - {id: BR-X-002, kind: state, statement: s2, status: verified}
                """))
        os.makedirs(os.path.join(self.root, "docs/product"))
        with open(os.path.join(self.root, "docs/product/business-rules.md"), "w") as handle:
            handle.write("- rule one **S** (BR-X-001)\n")

    def tearDown(self) -> None:
        parity.FEATURES.clear()
        parity.FEATURES.update(self.features)
        self.tmp.cleanup()

    def _rows(self) -> list[dict]:
        return parity.load_register(self.root)["FEAT-X"]

    def _write_rows(self, rows: list[dict]) -> None:
        path = parity.register_path(self.root, "FEAT-X")
        doc = yaml.safe_load(open(path))
        doc["rules"] = rows
        with open(path, "w") as handle:
            yaml.safe_dump(doc, handle)

    def test_sync_creates_one_row_per_rule_with_citation_and_marker(self) -> None:
        parity.sync(self.root)
        rows = {r["id"]: r for r in self._rows()}
        self.assertEqual(set(rows), {"BR-X-001", "BR-X-002"})
        self.assertEqual(rows["BR-X-001"]["marker"], "S")
        self.assertEqual(rows["BR-X-002"]["cited_in"], [])
        self.assertEqual(parity.validate(self.root, set()), [])

    def test_sync_keeps_review_columns(self) -> None:
        parity.sync(self.root)
        rows = self._rows()
        rows[0].update(nature="BUSINESS", parity="WRONG", issues=["QISS-001"], reviewed="2026-11-26")
        self._write_rows(rows)
        parity.sync(self.root)
        self.assertEqual(self._rows()[0]["parity"], "WRONG")

    def test_business_difference_needs_issue_and_cannot_be_accepted(self) -> None:
        parity.sync(self.root)
        rows = self._rows()
        rows[0].update(nature="BUSINESS", parity="WRONG", reviewed="x")
        rows[1].update(nature="BUSINESS", parity="ACCEPTED_DIFFERENCE", reviewed="x")
        self._write_rows(rows)
        problems = parity.validate(self.root, set())
        self.assertTrue(any("WRONG needs an issue" in p for p in problems), problems)
        self.assertTrue(any("cannot be an accepted difference" in p for p in problems), problems)

    def test_completed_batch_with_unreviewed_rule_fails(self) -> None:
        parity.sync(self.root)
        problems = parity.validate(self.root, set(), {"QBATCH-04": "COMPLETED"})
        self.assertTrue(any("never reviewed" in p for p in problems), problems)


if __name__ == "__main__":
    unittest.main()

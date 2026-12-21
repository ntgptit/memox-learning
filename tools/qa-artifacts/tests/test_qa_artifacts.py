"""Tests of the QA artifact validator on a small synthetic repository, plus a smoke test on the real docs/qa."""
from __future__ import annotations

import os
import tempfile
import textwrap
import unittest

from qa_artifacts.coverage import requirement_coverage, screen_coverage
from qa_artifacts.model import load
from qa_artifacts.report import generate
from qa_artifacts.validate import validate

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))

FILES = {
    "docs/screens/screens.yaml": """
        screens:
        - {id: SCR-X-A, site: SITE-CLIENT, object: OBJ-X, kind: route, lifecycle: EXISTING, status: IMPLEMENTED}
        - {id: SCR-X-OLD, site: SITE-CLIENT, object: OBJ-X, kind: route, lifecycle: DEPRECATED, status: OUT_OF_SCOPE}
        """,
    "docs/screens/objects.yaml": "objects:\n- {id: OBJ-X, name: X, lifecycle: EXISTING}\n",
    "docs/screens/screen-states.yaml": "states:\n- {id: ST-X-A-ONE, screen: SCR-X-A}\n",
    "docs/screens/actions.yaml": "actions:\n- {id: ACT-X-A-GO, screen: SCR-X-A}\n",
    "docs/implementation/wbs/tasks/x.yaml": "tasks:\n- {id: WBS-X-UI-001, status: PARTIAL, title: t}\n",
    "docs/qa/inventory/documents.yaml": "documents:\n- {id: DOC-001, path: docs/qa, type: t, authority: A1, status: ACTIVE, read: FULL}\n",
    "docs/qa/inventory/modules.yaml": "modules:\n- {id: MOD-X, name: X, objects: [OBJ-X], task_capabilities: [WBS-X], risk: LOW}\n",
    "docs/qa/inventory/journeys.yaml": "journeys: []\n",
    "docs/qa/requirements/x.yaml": """
        requirements:
        - id: QREQ-X-001
          title: r
          kind: DOCUMENTED
          sources: [DOC-001]
          clauses: {a: one, b: two}
          objects: [OBJ-X]
          screens: [SCR-X-A]
          spec_status: VERIFIED
        """,
    "docs/qa/scenarios/x.yaml": """
        scenarios:
        - {id: QTS-X-001, title: s, objective: o, module: MOD-X, feature: f, screens: [SCR-X-A], objects: [OBJ-X],
           use_cases: [], rules: [QREQ-X-001], acceptance: [], tasks: [WBS-X-UI-001, "WP 1.2"], sources: [DOC-001],
           actor: learner, trigger: t, preconditions: [], main_flow: [], alternative_flows: [], exception_flows: [],
           expected_outcome: e, affected_objects: [OBJ-X], risk: LOW, priority: P2, test_cases: [QTC-X-001],
           spec_status: VERIFIED, design_status: DRAFT}
        """,
    "docs/qa/test-cases/x/a.yaml": """
        defaults:
          module: MOD-X
          scenario: QTS-X-001
          screens: [SCR-X-A]
          objects: [OBJ-X]
          use_cases: []
          acceptance: []
          tasks: [WBS-X-UI-001]
          actor: learner
          level: FUNCTIONAL
          environment: [e]
          automation_candidate: "YES"
          automation_status: NOT_EVALUATED
          spec_status: VERIFIED
          design_status: DRAFT
          preconditions: []
          test_data: []
          data_verification: []
          cross_screen: []
          side_effects: []
          postconditions: []
          cleanup: []
          final_expected: f
        test_cases:
        - id: QTC-X-001
          title: t
          objective: o
          ui_objects: [ST-X-A-ONE, ACT-X-A-GO]
          rules: [QREQ-X-001]
          covers_clauses: [QREQ-X-001.a]
          category: HAPPY_PATH
          priority: P2
          steps:
          - {action: do, expected: the row reads 'x', verify: UI}
        """,
    "docs/qa/issues/issues.yaml": "issues: []\n",
    "docs/qa/batches/batches.yaml": """
        batches:
        - {id: QBATCH-01, objective: o, priority: P1, modules: [MOD-X], screens: [SCR-X-A], depends_on: [],
           estimate: {test_cases: 1}, status: IN_PROGRESS, review_status: NOT_REVIEWED, coverage_status: NOT_COVERED,
           implementation_read: false}
        """,
}


class Fixture(unittest.TestCase):
    def setUp(self) -> None:
        self.tmp = tempfile.TemporaryDirectory()
        self.root = self.tmp.name
        for rel, text in FILES.items():
            self.write(rel, text)

    def tearDown(self) -> None:
        self.tmp.cleanup()

    def write(self, rel: str, text: str) -> None:
        path = os.path.join(self.root, rel)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as handle:
            handle.write(textwrap.dedent(text))

    def problems(self) -> list[str]:
        return list(validate(load(self.root)))


class ValidateTest(Fixture):
    def test_clean_fixture_has_no_problem(self) -> None:
        self.assertEqual(self.problems(), [])

    def test_unknown_screen_and_task_are_reported(self) -> None:
        text = FILES["docs/qa/test-cases/x/a.yaml"].replace("screens: [SCR-X-A]", "screens: [SCR-NOPE]")
        text = text.replace("tasks: [WBS-X-UI-001]", "tasks: [WBS-NOPE-001]")
        self.write("docs/qa/test-cases/x/a.yaml", text)
        problems = self.problems()
        self.assertTrue(any("unknown screen 'SCR-NOPE'" in p for p in problems), problems)
        self.assertTrue(any("unknown task 'WBS-NOPE-001'" in p for p in problems), problems)

    def test_missing_document_path_is_reported_unless_removed(self) -> None:
        missing = "documents:\n- {id: DOC-001, path: docs/gone.md, type: t, authority: A1, status: ACTIVE, read: FULL}\n"
        self.write("docs/qa/inventory/documents.yaml", missing)
        self.assertTrue(any("path does not exist: docs/gone.md" in p for p in self.problems()), self.problems())
        self.write("docs/qa/inventory/documents.yaml", missing.replace("status: ACTIVE", "status: 'REMOVED (left the repo)'"))
        self.assertEqual(self.problems(), [])

    def test_duplicate_id_and_missing_field(self) -> None:
        text = FILES["docs/qa/test-cases/x/a.yaml"].rstrip(" ") + textwrap.indent(textwrap.dedent("""\
            - id: QTC-X-001
              title: dup
            """), "        ")
        self.write("docs/qa/test-cases/x/a.yaml", text)
        problems = self.problems()
        self.assertTrue(any("duplicate id QTC-X-001" in p for p in problems), problems)
        self.assertTrue(any("missing mandatory field 'objective'" in p for p in problems), problems)

    def test_vague_expected_is_rejected(self) -> None:
        self.write("docs/qa/test-cases/x/a.yaml",
                   FILES["docs/qa/test-cases/x/a.yaml"].replace("the row reads 'x'", "it works correctly"))
        self.assertTrue(any("vague" in p for p in self.problems()))

    def test_unknown_clause_is_rejected(self) -> None:
        self.write("docs/qa/test-cases/x/a.yaml",
                   FILES["docs/qa/test-cases/x/a.yaml"].replace("QREQ-X-001.a", "QREQ-X-001.z"))
        self.assertTrue(any("not a clause" in p for p in self.problems()))

    def test_blocked_test_needs_a_requirement_with_an_issue(self) -> None:
        self.write("docs/qa/test-cases/x/a.yaml", FILES["docs/qa/test-cases/x/a.yaml"].replace(
            "design_status: DRAFT", "design_status: BLOCKED_BY_SPEC"))
        self.assertTrue(any("BLOCKED_BY_SPEC without a requirement that names an issue" in p for p in self.problems()))

    def test_unresolved_requirement_must_name_issue(self) -> None:
        self.write("docs/qa/requirements/x.yaml",
                   FILES["docs/qa/requirements/x.yaml"].replace("kind: DOCUMENTED", "kind: UNRESOLVED"))
        problems = self.problems()
        self.assertTrue(any("must name its issue" in p for p in problems), problems)
        self.assertTrue(any("no DOCUMENTED/DERIVED requirement backs it" in p for p in problems), problems)

    def test_in_scope_screen_without_batch(self) -> None:
        self.write("docs/qa/batches/batches.yaml",
                   FILES["docs/qa/batches/batches.yaml"].replace("screens: [SCR-X-A]", "screens: []"))
        self.assertTrue(any("SCR-X-A is in no batch" in p for p in self.problems()))

    def test_completed_batch_needs_review(self) -> None:
        self.write("docs/qa/batches/batches.yaml",
                   FILES["docs/qa/batches/batches.yaml"].replace("status: IN_PROGRESS", "status: COMPLETED"))
        self.assertTrue(any("COMPLETED without owner review" in p for p in self.problems()))

    def test_orphan_test_case(self) -> None:
        self.write("docs/qa/test-cases/x/a.yaml",
                   FILES["docs/qa/test-cases/x/a.yaml"].replace("scenario: QTS-X-001", "scenario: QTS-X-009"))
        self.assertTrue(any("orphan test case" in p for p in self.problems()))


class CoverageTest(Fixture):
    def test_partial_until_every_clause_is_tested(self) -> None:
        repo = load(self.root)
        cov = requirement_coverage(repo)
        self.assertEqual(cov["QREQ-X-001"]["status"], "PARTIALLY_COVERED")
        self.write("docs/qa/test-cases/x/a.yaml", FILES["docs/qa/test-cases/x/a.yaml"].replace(
            "covers_clauses: [QREQ-X-001.a]", "covers_clauses: [QREQ-X-001.a, QREQ-X-001.b]"))
        repo = load(self.root)
        cov = requirement_coverage(repo)
        self.assertEqual(cov["QREQ-X-001"]["status"], "COVERED")
        self.assertEqual(screen_coverage(repo, cov)["SCR-X-A"]["status"], "COVERED")

    def test_blocked_test_does_not_cover(self) -> None:
        self.write("docs/qa/test-cases/x/a.yaml", FILES["docs/qa/test-cases/x/a.yaml"].replace(
            "design_status: DRAFT", "design_status: BLOCKED_BY_SPEC"))
        self.assertEqual(requirement_coverage(load(self.root))["QREQ-X-001"]["status"], "NOT_COVERED")

    def test_out_of_scope_screens_are_not_counted(self) -> None:
        repo = load(self.root)
        self.assertNotIn("SCR-X-OLD", screen_coverage(repo, requirement_coverage(repo)))


class RealRepoTest(unittest.TestCase):
    def test_docs_qa_is_valid_and_generated_files_are_current(self) -> None:
        repo = load(REPO_ROOT)
        self.assertEqual(list(validate(repo)), [])
        for rel, text in generate(repo).items():
            with open(os.path.join(REPO_ROOT, rel), encoding="utf-8") as handle:
                self.assertEqual(handle.read(), text, f"{rel} is stale: run python3 -m qa_artifacts report")


if __name__ == "__main__":
    unittest.main()

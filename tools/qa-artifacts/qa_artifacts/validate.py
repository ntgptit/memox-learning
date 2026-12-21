"""Integrity checks of docs/qa (methodology §7 item 6). Returns a list of human-readable problems."""
from __future__ import annotations

import os
from collections import Counter

from . import parity
from .model import Record, Repo
from .rules import (
    AUTOMATION_CANDIDATE, AUTOMATION_STATUS, BATCH_STATUS, BLOCKED_MARK, CATEGORY, CLAUSE_REF, CONFIDENCE, COVERAGE,
    DESIGN_STATUS, ID, ISSUE_STATUS, LEVEL, PRIORITY, REQ_KIND, REQUIRED, RISK, SEVERITY, SPEC_STATUS, TAXONOMY, VAGUE,
    VERIFY, WP_REF, EXECUTION_STATUS,
)


class Problems(list):
    def add(self, record: Record | None, message: str) -> None:
        where = f"{record.file} {record.id}: " if record else ""
        self.append(where + message)


def _enum(problems: Problems, record: Record, field: str, allowed: set, optional: bool = False) -> None:
    value = record.data.get(field)
    if value is None and optional:
        return
    if value not in allowed:
        problems.add(record, f"{field} '{value}' is not one of {sorted(allowed)}")


def _check_ids(problems: Problems, repo: Repo) -> None:
    every = (repo.documents + repo.modules + repo.journeys + repo.requirements + repo.scenarios + repo.test_cases
             + repo.test_data + repo.issues + repo.batches)
    for record in every:
        pattern = ID[record.kind]
        if not pattern.match(record.id):
            problems.add(record, f"id does not match {pattern.pattern}")
        for field in REQUIRED[record.kind]:
            if field not in record.data:
                problems.add(record, f"missing mandatory field '{field}'")
    counts = Counter(r.id for r in every)
    for rid, n in counts.items():
        if n > 1:
            problems.add(None, f"duplicate id {rid} ({n} records)")


def _refs(repo: Repo):
    return {
        "QREQ": {r.id for r in repo.requirements},
        "QTS": {r.id for r in repo.scenarios},
        "QTC": {r.id for r in repo.test_cases},
        "QISS": {r.id for r in repo.issues},
        "QJ": {r.id for r in repo.journeys},
        "MOD": {r.id for r in repo.modules},
        "DOC": {r.id for r in repo.documents},
        "TD": {r.id for r in repo.test_data},
        "QBATCH": {r.id for r in repo.batches},
    }


def _task_ok(repo: Repo, task: str) -> bool:
    return task in repo.tasks or bool(WP_REF.match(task))


def _check_list(problems, record, field, known, label):
    for value in record.data.get(field) or []:
        if value not in known:
            problems.add(record, f"{field}: unknown {label} '{value}'")


def validate(repo: Repo) -> Problems:
    problems = Problems()
    _check_ids(problems, repo)
    refs = _refs(repo)
    screens, objects = set(repo.screens), set(repo.objects)
    ui = set(repo.states) | set(repo.actions)
    req_by_id = {r.id: r.data for r in repo.requirements}
    scen_by_id = {r.id: r.data for r in repo.scenarios}

    for record in repo.documents:
        path = str(record.data.get("path", ""))
        removed = str(record.data.get("status", "")).startswith("REMOVED")
        if not removed and not path.startswith("http") and not os.path.exists(repo.path(path)):
            problems.add(record, f"path does not exist: {path}")

    for record in repo.modules:
        _check_list(problems, record, "objects", objects, "object")
        _check_list(problems, record, "extra_screens", screens, "screen")
        _enum(problems, record, "risk", RISK)
        for cap in record.data.get("task_capabilities") or []:
            if cap != "none" and not any(t.startswith(cap + "-") for t in repo.tasks):
                problems.add(record, f"task capability {cap} has no task in the WBS YAML")

    for record in repo.journeys:
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "modules", refs["MOD"], "module")
        if record.data.get("owner_batch") not in refs["QBATCH"]:
            problems.add(record, f"owner_batch '{record.data.get('owner_batch')}' is not a batch")
        _enum(problems, record, "priority", PRIORITY)

    for record in repo.requirements:
        req = record.data
        _enum(problems, record, "kind", REQ_KIND)
        _enum(problems, record, "spec_status", SPEC_STATUS)
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "objects", objects, "object")
        _check_list(problems, record, "issues", refs["QISS"], "issue")
        if req.get("kind") in ("UNRESOLVED", "PROPOSED") and not req.get("issues"):
            problems.add(record, "an UNRESOLVED/PROPOSED requirement must name its issue")
        if req.get("kind") in ("DOCUMENTED", "DERIVED") and not req.get("clauses"):
            problems.add(record, "a DOCUMENTED/DERIVED requirement needs at least one clause")
        if req.get("kind") == "DERIVED" and not req.get("derivation"):
            problems.add(record, "a DERIVED requirement needs 'derivation'")
        if not req.get("sources"):
            problems.add(record, "requirement source missing")

    for record in repo.scenarios:
        sc = record.data
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "objects", objects, "object")
        _check_list(problems, record, "affected_objects", objects, "object")
        _check_list(problems, record, "rules", refs["QREQ"], "requirement")
        _check_list(problems, record, "test_cases", refs["QTC"], "test case")
        _check_list(problems, record, "journeys", refs["QJ"], "journey")
        if sc.get("module") not in refs["MOD"]:
            problems.add(record, f"module '{sc.get('module')}' unknown")
        for task in sc.get("tasks") or []:
            if not _task_ok(repo, task):
                problems.add(record, f"tasks: unknown task '{task}'")
        _enum(problems, record, "risk", RISK)
        _enum(problems, record, "priority", PRIORITY)
        _enum(problems, record, "spec_status", SPEC_STATUS)
        _enum(problems, record, "design_status", DESIGN_STATUS)
        if not sc.get("test_cases"):
            problems.add(record, "scenario without test cases")

    for record in repo.test_cases:
        tc = record.data
        scenario = scen_by_id.get(tc.get("scenario"))
        if scenario is None:
            problems.add(record, f"scenario '{tc.get('scenario')}' does not exist (orphan test case)")
        elif tc["id"] not in (scenario.get("test_cases") or []):
            problems.add(record, f"not listed in {tc['scenario']}.test_cases")
        if tc.get("module") not in refs["MOD"]:
            problems.add(record, f"module '{tc.get('module')}' unknown")
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "objects", objects, "object")
        _check_list(problems, record, "ui_objects", ui, "state/action")
        _check_list(problems, record, "rules", refs["QREQ"], "requirement")
        for task in tc.get("tasks") or []:
            if not _task_ok(repo, task):
                problems.add(record, f"tasks: unknown task '{task}'")
        for item in tc.get("test_data") or []:
            head = str(item).split(" ")[0]
            if head.startswith("TD-") and head not in refs["TD"]:
                problems.add(record, f"test_data: unknown data set '{head}'")
        for field, allowed in (("category", CATEGORY), ("level", LEVEL), ("priority", PRIORITY),
                               ("automation_status", AUTOMATION_STATUS), ("automation_candidate", AUTOMATION_CANDIDATE),
                               ("spec_status", SPEC_STATUS), ("design_status", DESIGN_STATUS)):
            _enum(problems, record, field, allowed)
        blocked = tc.get("design_status") == "BLOCKED_BY_SPEC"
        rules = tc.get("rules") or []
        if not rules:
            problems.add(record, "no requirement reference (rules)")
        if not blocked and not any(req_by_id.get(r, {}).get("kind") in ("DOCUMENTED", "DERIVED") for r in rules):
            problems.add(record, "not BLOCKED_BY_SPEC but no DOCUMENTED/DERIVED requirement backs it")
        if blocked and not any(req_by_id.get(r, {}).get("issues") for r in rules):
            problems.add(record, "BLOCKED_BY_SPEC without a requirement that names an issue")
        for ref in tc.get("covers_clauses") or []:
            match = CLAUSE_REF.match(str(ref))
            if not match:
                problems.add(record, f"covers_clauses: '{ref}' is not QREQ-…-NNN.<letter>")
                continue
            req = req_by_id.get(match.group(1))
            if req is None or match.group(2) not in (req.get("clauses") or {}):
                problems.add(record, f"covers_clauses: '{ref}' is not a clause of an existing requirement")
            if match.group(1) not in rules:
                problems.add(record, f"covers_clauses: {match.group(1)} is not in rules")
        steps = tc.get("steps") or []
        if not steps:
            problems.add(record, "no steps")
        for n, step in enumerate(steps, 1):
            for field in ("action", "expected", "verify"):
                if not step.get(field):
                    problems.add(record, f"step {n} missing '{field}'")
            if step.get("verify") and step["verify"] not in VERIFY:
                problems.add(record, f"step {n} verify '{step['verify']}' not in {sorted(VERIFY)}")
            text = str(step.get("expected", ""))
            if any(p.search(text) for p in VAGUE):
                problems.add(record, f"step {n} expected is vague: '{text}'")
            if BLOCKED_MARK in text and not any(req_by_id.get(r, {}).get("issues") for r in rules):
                problems.add(record, f"step {n} is BLOCKED_BY_SPEC but no linked requirement names an issue")
        if any(p.search(str(tc.get("final_expected", ""))) for p in VAGUE):
            problems.add(record, "final_expected is vague")

    for record in repo.scenarios:
        for tc_id in record.data.get("test_cases") or []:
            tc = next((t.data for t in repo.test_cases if t.id == tc_id), None)
            if tc is not None and tc.get("scenario") != record.id:
                problems.add(record, f"lists {tc_id} whose scenario is {tc.get('scenario')}")

    for record in repo.issues:
        issue = record.data
        _enum(problems, record, "primary", TAXONOMY)
        for sec in issue.get("secondary") or []:
            if sec not in TAXONOMY:
                problems.add(record, f"secondary '{sec}' not in taxonomy")
        _enum(problems, record, "severity", SEVERITY)
        _enum(problems, record, "priority", PRIORITY)
        _enum(problems, record, "confidence", CONFIDENCE)
        _enum(problems, record, "status", ISSUE_STATUS)
        _enum(problems, record, "retest", EXECUTION_STATUS)
        _check_list(problems, record, "requirements", refs["QREQ"], "requirement")
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "objects", objects, "object")
        _check_list(problems, record, "test_cases", refs["QTC"], "test case")
        _check_list(problems, record, "regression_tests", refs["QTC"], "test case")
        for task in issue.get("tasks") or []:
            if not _task_ok(repo, task):
                problems.add(record, f"tasks: unknown task '{task}'")
        if issue.get("primary") == "CODE_DEFECT" and issue.get("confidence") == "CONFIRMED" and not issue.get("build"):
            problems.add(record, "a CONFIRMED CODE_DEFECT needs the build it was observed on")

    assigned: set = set()
    for record in repo.batches:
        batch = record.data
        _check_list(problems, record, "screens", screens, "screen")
        _check_list(problems, record, "also_touches", screens, "screen")
        _check_list(problems, record, "modules", refs["MOD"], "module")
        _check_list(problems, record, "depends_on", refs["QBATCH"], "batch")
        _check_list(problems, record, "documentation_issues", refs["QISS"], "issue")
        _enum(problems, record, "status", BATCH_STATUS)
        _enum(problems, record, "coverage_status", COVERAGE)
        _enum(problems, record, "priority", PRIORITY)
        if batch.get("implementation_read") is not False:
            problems.add(record, "implementation_read must be false during test design")
        if batch.get("status") == "COMPLETED" and batch.get("review_status") != "REVIEWED":
            problems.add(record, "COMPLETED without owner review")
        assigned.update(batch.get("screens") or [])
    for screen in repo.in_scope_screens():
        if screen["id"] not in assigned:
            problems.add(None, f"in-scope screen {screen['id']} is in no batch")
    if os.path.isdir(repo.path(parity.ARP_DIR)):
        status = {b.id: b.data.get("status") for b in repo.batches}
        for message in parity.validate(repo.root, refs["QISS"], status) + parity.validate_verification(repo.root):
            problems.add(None, message)
    return problems

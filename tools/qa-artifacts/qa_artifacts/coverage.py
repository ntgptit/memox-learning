"""Coverage computed from canonical records (methodology §6: COVERED only when every clause is tested)."""
from __future__ import annotations

from collections import defaultdict

from .model import Repo
from .rules import CLAUSE_REF

TESTABLE = {"DOCUMENTED", "DERIVED"}


def _active(tc: dict) -> bool:
    return tc.get("design_status") != "BLOCKED_BY_SPEC"


def requirement_coverage(repo: Repo) -> dict[str, dict]:
    covered: dict[str, set] = defaultdict(set)
    linked: dict[str, set] = defaultdict(set)
    for record in repo.test_cases:
        tc = record.data
        for req in tc.get("rules") or []:
            linked[req].add(tc["id"])
        if not _active(tc):
            continue
        for ref in tc.get("covers_clauses") or []:
            match = CLAUSE_REF.match(str(ref))
            if match:
                covered[match.group(1)].add(match.group(2))
    out = {}
    for record in repo.requirements:
        req = record.data
        clauses = set((req.get("clauses") or {}).keys())
        done = covered[req["id"]] & clauses
        if req.get("kind") not in TESTABLE:
            status = "BLOCKED_BY_SPEC"
        elif req.get("spec_status") == "NOT_APPLICABLE":
            status = "NOT_APPLICABLE"
        elif clauses and done == clauses:
            status = "COVERED"
        elif done:
            status = "PARTIALLY_COVERED"
        else:
            status = "NOT_COVERED"
        out[req["id"]] = {
            "status": status, "clauses": sorted(clauses), "covered": sorted(done),
            "test_cases": sorted(linked[req["id"]]), "record": req,
        }
    return out


def screen_coverage(repo: Repo, req_cov: dict[str, dict]) -> dict[str, dict]:
    """A screen is COVERED when it has test cases, every requirement naming it is COVERED and every registered state
    and action of it is referenced by a test case. If the only gap is requirements blocked by the spec, the screen is
    BLOCKED_BY_SPEC (never COVERED)."""
    tcs_by_screen: dict[str, set] = defaultdict(set)
    ui_refs: set = set()
    for record in repo.test_cases:
        tc = record.data
        for screen in tc.get("screens") or []:
            tcs_by_screen[screen].add(tc["id"])
        ui_refs.update(tc.get("ui_objects") or [])
    reqs_by_screen: dict[str, list] = defaultdict(list)
    for req_id, info in req_cov.items():
        for screen in info["record"].get("screens") or []:
            reqs_by_screen[screen].append(req_id)
    states_by_screen: dict[str, list] = defaultdict(list)
    for sid, state in repo.states.items():
        states_by_screen[state["screen"]].append(sid)
    for aid, action in repo.actions.items():
        states_by_screen[action["screen"]].append(aid)
    out = {}
    for screen in repo.in_scope_screens():
        sid = screen["id"]
        ui = states_by_screen[sid]
        ui_done = [u for u in ui if u in ui_refs]
        reqs = reqs_by_screen[sid]
        req_states = {req_cov[r]["status"] for r in reqs}
        req_ok = req_states <= {"COVERED", "BLOCKED_BY_SPEC", "NOT_APPLICABLE"}
        if not tcs_by_screen[sid]:
            status = "NOT_COVERED"
        elif req_ok and len(ui_done) == len(ui):
            # Everything testable is tested; a requirement still blocked by the spec keeps the screen from COVERED.
            status = "BLOCKED_BY_SPEC" if "BLOCKED_BY_SPEC" in req_states else "COVERED"
        else:
            status = "PARTIALLY_COVERED"
        out[sid] = {"status": status, "test_cases": sorted(tcs_by_screen[sid]), "ui_total": len(ui),
                    "ui_covered": len(ui_done), "ui_missing": sorted(set(ui) - set(ui_done)), "requirements": sorted(reqs)}
    return out


def task_coverage(repo: Repo) -> dict[str, list]:
    out: dict[str, list] = defaultdict(list)
    for record in repo.test_cases:
        for task in record.data.get("tasks") or []:
            out[task].append(record.data["id"])
    return out

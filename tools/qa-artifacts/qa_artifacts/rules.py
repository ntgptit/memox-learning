"""Enumerations and ID patterns from docs/qa/methodology.md §4–§6."""
import re

TAXONOMY = {
    "DOC_MISSING", "DOC_INCOMPLETE", "DOC_AMBIGUOUS", "DOC_CONFLICT", "DOC_OUTDATED", "REQUIREMENT_GAP",
    "REQUIREMENT_DEFECT", "CODE_DEFECT", "IMPLEMENTATION_MISSING", "UNDOCUMENTED_BEHAVIOR", "TASK_TRACEABILITY_GAP",
    "TASK_STATUS_MISMATCH", "UI_UX_DEFECT", "DATA_INTEGRITY_DEFECT", "SECURITY_DEFECT", "INTEGRATION_DEFECT",
    "ENVIRONMENT_ISSUE", "TEST_DATA_ISSUE", "TEST_DESIGN_DEFECT", "TEST_AUTOMATION_DEFECT", "FLAKY_TEST",
    "IMPROVEMENT_PROPOSAL", "UNKNOWN",
}
SEVERITY = {"S0", "S1", "S2", "S3", "S4"}
PRIORITY = {"P0", "P1", "P2", "P3"}
CONFIDENCE = {"SUSPECTED", "CONFIRMED"}
SPEC_STATUS = {"VERIFIED", "INCOMPLETE", "AMBIGUOUS", "CONFLICTED", "PROPOSED", "NOT_APPLICABLE"}
DESIGN_STATUS = {"NOT_STARTED", "DRAFT", "BLOCKED_BY_SPEC", "READY_FOR_REVIEW", "REVIEWED", "BASELINED"}
AUTOMATION_STATUS = {"NOT_EVALUATED", "CANDIDATE", "NOT_SUITABLE", "PLANNED", "IMPLEMENTED", "VERIFIED", "OUTDATED"}
ISSUE_STATUS = {"REPORTED", "TRIAGED", "CONFIRMED", "ASSIGNED", "FIXED", "READY_FOR_RETEST", "VERIFIED", "REOPENED",
                "DEFERRED", "REJECTED", "CLOSED"}
EXECUTION_STATUS = {"NOT_RUN", "PASS", "FAIL", "BLOCKED", "SKIPPED", "NOT_APPLICABLE"}
BATCH_STATUS = {"NOT_STARTED", "IN_PROGRESS", "BLOCKED", "READY_FOR_REVIEW", "REVIEWED", "COMPLETED"}
COVERAGE = {"COVERED", "PARTIALLY_COVERED", "NOT_COVERED", "BLOCKED_BY_SPEC", "NOT_APPLICABLE"}
CATEGORY = {"HAPPY_PATH", "NEGATIVE", "BOUNDARY", "VALIDATION", "STATE_TRANSITION", "PERMISSION", "DATA_INTEGRITY",
            "INTEGRATION", "CONCURRENCY", "INTERRUPTION", "RECOVERY", "PERSISTENCE", "REGRESSION", "UI_UX", "SECURITY",
            "COMPATIBILITY"}
LEVEL = {"E2E", "FUNCTIONAL", "INTEGRATION", "VISUAL", "ACCESSIBILITY", "SECURITY", "API", "PERFORMANCE"}
VERIFY = {"UI", "URL", "RELOAD", "SECOND_DEVICE", "SECOND_ACCOUNT", "NETWORK", "A11Y_TREE", "SCREENSHOT"}
REQ_KIND = {"DOCUMENTED", "DERIVED", "PROPOSED", "UNRESOLVED"}
RISK = {"HIGH", "MEDIUM", "LOW"}
AUTOMATION_CANDIDATE = {"YES", "NO", "PARTIAL"}

ID = {
    "document": re.compile(r"^DOC-\d{3}$"),
    "module": re.compile(r"^MOD-[A-Z]+$"),
    "journey": re.compile(r"^QJ-\d{3}$"),
    "requirement": re.compile(r"^QREQ-[A-Z]+-\d{3}$"),
    "scenario": re.compile(r"^QTS-[A-Z]+-\d{3}$"),
    "test_case": re.compile(r"^QTC-[A-Z]+-\d{3}$"),
    "test_data": re.compile(r"^TD-[A-Z]+-\d{2}$"),
    "issue": re.compile(r"^Q(ISS|DEF)-\d{3}$"),
    "batch": re.compile(r"^QBATCH-\d{2}[a-z]?$"),
}
WP_REF = re.compile(r"^WP \d+\.\d+[a-z]?$")
CLAUSE_REF = re.compile(r"^(QREQ-[A-Z]+-\d{3})\.([a-z])$")

REQUIRED = {
    "requirement": ["id", "title", "kind", "sources", "clauses", "objects", "screens", "spec_status"],
    "scenario": ["id", "title", "objective", "module", "feature", "screens", "objects", "use_cases", "rules",
                 "acceptance", "tasks", "sources", "actor", "trigger", "preconditions", "main_flow",
                 "alternative_flows", "exception_flows", "expected_outcome", "affected_objects", "risk", "priority",
                 "test_cases", "spec_status", "design_status"],
    "test_case": ["id", "scenario", "title", "objective", "module", "screens", "ui_objects", "objects", "use_cases",
                  "rules", "acceptance", "tasks", "category", "level", "priority", "actor", "preconditions",
                  "test_data", "environment", "steps", "final_expected", "data_verification", "cross_screen",
                  "side_effects", "postconditions", "cleanup", "automation_candidate", "automation_status",
                  "spec_status", "design_status"],
    "issue": ["id", "title", "primary", "secondary", "severity", "priority", "confidence", "requirements", "screens",
              "objects", "tasks", "test_cases", "expected", "actual", "evidence", "impact", "scope", "root_cause",
              "resolution", "status", "retest", "regression_tests"],
    "batch": ["id", "objective", "priority", "modules", "screens", "depends_on", "estimate", "status",
              "review_status", "coverage_status", "implementation_read"],
    "document": ["id", "path", "type", "authority", "status", "read"],
    "module": ["id", "name", "objects", "task_capabilities", "risk"],
    "journey": ["id", "title", "actor", "modules", "screens", "sources", "owner_batch", "priority"],
    "test_data": ["id", "title"],
}

# Vague expectations the methodology forbids (§9 of the brief).
VAGUE = [re.compile(p, re.IGNORECASE) for p in (
    r"works correctly", r"display(s|ed)? properly", r"as expected", r"hoạt động bình thường", r"hiển thị đúng",
    r"works fine", r"is correct$",
)]
BLOCKED_MARK = "BLOCKED_BY_SPEC"

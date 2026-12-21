"""Lexilize parity register (owner 2026-11-26): every business rule of the Lexilize ARP that concerns SRS and study
modes has one row, so no rule can be skipped. `sync` adds rows and refreshes the mechanical columns (where StudyBloom's
documents cite the rule and with which L/S marker); the review columns are written by a person and never overwritten.

Only documents are read: the ARP rule files (another app's audited analysis) and StudyBloom's own specification
documents. Implementation-derived audits (docs/archive/work/reviews/study-modes-apk-audit.md, -checklist.md) are excluded."""
from __future__ import annotations

import os
import re

import yaml

ARP_DIR = "apk/lexilize/reconstruction/feature-packets"
REGISTER_DIR = "docs/qa/lexilize-parity"

# Features in scope of the rule "SRS and study modes follow Lexilize", with the QA batch that reviews them.
FEATURES = {
    "FEAT-GAME-LEARN-SEQUENCE": "QBATCH-04", "FEAT-GAME-WORD-SELECT": "QBATCH-04", "FEAT-GAME-SESSION": "QBATCH-04",
    "FEAT-GAME-REVIEWIT": "QBATCH-04", "FEAT-GAME-PAIRIT": "QBATCH-04", "FEAT-GAME-GUESSIT": "QBATCH-04",
    "FEAT-GAME-RECALLIT": "QBATCH-04", "FEAT-GAME-TYPEIT": "QBATCH-04", "FEAT-GAME-CARD-ACTIONS": "QBATCH-04",
    "FEAT-WORD-EDIT-IN-GAME": "QBATCH-04",
    "FEAT-SRS-BOX": "QBATCH-05", "FEAT-SRS-BOX-ANSWER": "QBATCH-05", "FEAT-GAME-MODE-REPEAT": "QBATCH-05",
    "FEAT-GAME-MODE-CHECK": "QBATCH-05", "FEAT-GAME-MODE-SIMPLE": "QBATCH-05", "FEAT-GAME-AUTOPLAY": "QBATCH-05",
    "FEAT-SRS-BOX-CONFIG": "QBATCH-07", "FEAT-SRS-REMINDER": "QBATCH-07", "FEAT-GAME-SETTINGS": "QBATCH-07",
    "FEAT-SETTINGS-GAME-SCREEN": "QBATCH-07",
}

# StudyBloom specification documents searched for citations (business-rules points to the docs/product/features ones as
# the step-by-step specs of a game).
SPEC_DOCS = [
    "docs/product/business-rules.md",
    "docs/product/features/review-apk-parity.md",
    "docs/product/features/match-apk-parity.md",
    "docs/product/features/guess-apk-parity.md",
    "docs/product/features/review-replay-apk-parity.md",
    "docs/product/features/session-multitab.md",
    "docs/product/features/study-progress-test-scenarios.md",
]

NATURE = {"UNCLASSIFIED", "BUSINESS", "PRESENTATION", "GESTURE_EFFECT", "PLATFORM", "INTERNAL"}
PARITY = {"NOT_REVIEWED", "MATCH", "MISSING", "WRONG", "ACCEPTED_DIFFERENCE", "ASK", "NOT_APPLICABLE"}
ACCEPTABLE_NATURE = {"PRESENTATION", "GESTURE_EFFECT", "PLATFORM", "INTERNAL"}
VERDICTS = {"CONFIRMED", "PARTIAL", "CONTRADICTED", "NOT_FOUND", "NOT_CODE_VERIFIABLE", "UNCHECKED"}
VERIFY_DIR = REGISTER_DIR + "/verification"
MANUAL = ("nature", "parity", "issues", "sb_reference", "note", "reviewed")

_REF = re.compile(r"BR-([A-Z]+)-(\d{2,3})((?:\s*(?:/|,|\.\.|…|–)\s*\d{2,3})*)")


def expand_refs(text: str) -> set[str]:
    """BR-X-008/012 and BR-X-001..004 style references, expanded."""
    out = set()
    for match in _REF.finditer(text):
        prefix, first, rest = match.group(1), match.group(2), match.group(3)
        width, last = len(first), int(first)
        out.add(f"BR-{prefix}-{first}")
        for sep, num in re.findall(r"(\.\.|…|–|/|,)?\s*(\d{2,3})", rest):
            value = int(num)
            if sep in ("..", "…", "–"):
                out.update(f"BR-{prefix}-{n:0{width}d}" for n in range(last + 1, value + 1))
            else:
                out.add(f"BR-{prefix}-{value:0{width}d}")
            last = value
    return out


def citations(root: str) -> tuple[dict[str, set], dict[str, set]]:
    """rule id -> files citing it; rule id -> L/S markers on the business-rules line(s) citing it."""
    files: dict[str, set] = {}
    markers: dict[str, set] = {}
    for rel in SPEC_DOCS:
        path = os.path.join(root, rel)
        if not os.path.exists(path):
            continue
        for line in open(path, encoding="utf-8"):
            for rule in expand_refs(line):
                files.setdefault(rule, set()).add(rel)
                if rel.endswith("business-rules.md"):
                    found = markers.setdefault(rule, set())
                    if "**L**" in line or "**L /" in line:
                        found.add("L")
                    if "**S**" in line or "/ S**" in line or re.search(r"\bS\s+BR-", line):
                        found.add("S")
                    if re.search(r"\bL\s+BR-", line):
                        found.add("L")
    return files, markers


def arp_rules(root: str, feature: str) -> list[dict]:
    path = os.path.join(root, ARP_DIR, feature, "rules.yaml")
    with open(path, encoding="utf-8") as handle:
        return (yaml.safe_load(handle) or {}).get("business_rules") or []


def register_path(root: str, feature: str) -> str:
    return os.path.join(root, REGISTER_DIR, feature.lower() + ".yaml")


def load_register(root: str) -> dict[str, list[dict]]:
    out = {}
    for feature in FEATURES:
        path = register_path(root, feature)
        if os.path.exists(path):
            with open(path, encoding="utf-8") as handle:
                out[feature] = (yaml.safe_load(handle) or {}).get("rules") or []
    return out


def sync(root: str) -> list[str]:
    files, markers = citations(root)
    current = load_register(root)
    written = []
    os.makedirs(os.path.join(root, REGISTER_DIR), exist_ok=True)
    for feature, batch in FEATURES.items():
        old = {row["id"]: row for row in current.get(feature, [])}
        rows = []
        for rule in arp_rules(root, feature):
            rid = rule["id"]
            row = {
                "id": rid,
                "kind": rule.get("kind"),
                "arp_status": rule.get("status"),
                "cited_in": sorted(files.get(rid, set())),
                "marker": "".join(sorted(markers.get(rid, set()))) or "-",
            }
            prev = old.get(rid, {})
            for key in MANUAL:
                row[key] = prev.get(key, {"nature": "UNCLASSIFIED", "parity": "NOT_REVIEWED", "issues": [],
                                          "sb_reference": "", "note": "", "reviewed": ""}[key])
            rows.append(row)
        doc = {"schema_version": 1, "feature": feature, "review_batch": batch,
               "source": f"{ARP_DIR}/{feature}/rules.yaml", "rules": rows}
        header = ("# Lexilize parity register (owner 2026-11-26). Mechanical columns (kind, arp_status, cited_in, marker) are\n"
                  "# refreshed by `python3 -m qa_artifacts parity-sync`; review columns (nature, parity, issues, sb_reference,\n"
                  "# note, reviewed) are written by the reviewer. Enums: docs/qa/methodology.md §2b.\n")
        with open(register_path(root, feature), "w", encoding="utf-8") as handle:
            handle.write(header + yaml.safe_dump(doc, allow_unicode=True, sort_keys=False, width=140))
        written.append(register_path(root, feature))
    return written


def validate(root: str, issue_ids: set[str], batch_status: dict[str, str] | None = None) -> list[str]:
    problems = []
    register = load_register(root)
    for feature in FEATURES:
        if feature not in register:
            problems.append(f"lexilize-parity: {feature} has no register (run parity-sync)")
            continue
        arp_ids = {r["id"] for r in arp_rules(root, feature)}
        reg_ids = {r["id"] for r in register[feature]}
        for missing in sorted(arp_ids - reg_ids):
            problems.append(f"lexilize-parity {feature}: ARP rule {missing} has no row (run parity-sync)")
        for row in register[feature]:
            where = f"lexilize-parity {feature} {row.get('id')}"
            if row.get("nature") not in NATURE:
                problems.append(f"{where}: nature '{row.get('nature')}' not in {sorted(NATURE)}")
            if row.get("parity") not in PARITY:
                problems.append(f"{where}: parity '{row.get('parity')}' not in {sorted(PARITY)}")
            for issue in row.get("issues") or []:
                if issue not in issue_ids:
                    problems.append(f"{where}: unknown issue {issue}")
            parity, nature = row.get("parity"), row.get("nature")
            if parity in ("MISSING", "WRONG", "ASK") and not row.get("issues"):
                problems.append(f"{where}: {parity} needs an issue")
            if parity == "ACCEPTED_DIFFERENCE" and nature not in ACCEPTABLE_NATURE:
                problems.append(f"{where}: a BUSINESS (or unclassified) rule cannot be an accepted difference")
            if parity != "NOT_REVIEWED" and (nature == "UNCLASSIFIED" or not row.get("reviewed")):
                problems.append(f"{where}: reviewed rows need a nature and 'reviewed' (date + source read)")
            if (batch_status or {}).get(FEATURES[feature]) == "COMPLETED" and parity == "NOT_REVIEWED":
                problems.append(f"{where}: {FEATURES[feature]} is COMPLETED but this rule was never reviewed")
            if parity == "MATCH" and not row.get("sb_reference"):
                problems.append(f"{where}: MATCH needs sb_reference (where StudyBloom states the same rule)")
    return problems


def report_md(root: str) -> str:
    from collections import Counter
    register = load_register(root)
    lines = ["<!-- Do not edit by hand. Generated by `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report` "
             "from docs/qa/lexilize-parity/*.yaml and the Lexilize ARP. -->\n\n",
             "# Lexilize parity — SRS and study modes\n\n",
             "Owner rule 2026-11-26: the learner's study operations and every business rule must equal Lexilize; UI, gestures and "
             "on-screen effects may differ. One row per ARP rule. **cited** = some StudyBloom spec names the rule (not proof that "
             "it says the same). A rule that is BUSINESS and not cited is a suspected omission until reviewed.\n\n"]
    rows, total = [], Counter()
    for feature, batch in FEATURES.items():
        regs = register.get(feature, [])
        c = Counter(r.get("parity") for r in regs)
        cited = sum(1 for r in regs if r.get("cited_in"))
        s_mark = sum(1 for r in regs if "S" in r.get("marker", ""))
        total.update(c)
        total["rules"] += len(regs); total["cited"] += cited; total["s"] += s_mark
        rows.append([feature, batch, len(regs), cited, len(regs) - cited, s_mark, c["NOT_REVIEWED"], c["MATCH"],
                     c["MISSING"], c["WRONG"], c["ASK"], c["ACCEPTED_DIFFERENCE"]])
    rows.append(["**Total**", "", total["rules"], total["cited"], total["rules"] - total["cited"], total["s"],
                 total["NOT_REVIEWED"], total["MATCH"], total["MISSING"], total["WRONG"], total["ASK"],
                 total["ACCEPTED_DIFFERENCE"]])
    head = ["Feature", "Review batch", "Rules", "Cited", "Not cited", "Cited with S", "Not reviewed", "Match", "Missing",
            "Wrong", "Ask", "Accepted diff."]
    lines.append("| " + " | ".join(head) + " |\n|" + "---|" * len(head) + "\n")
    for r in rows:
        lines.append("| " + " | ".join(str(x) for x in r) + " |\n")
    ver = load_verification(root)
    if ver:
        from collections import Counter as _C
        lines.append("\n## ARP checked against Lexilize's Java (owner request 2026-11-26)\n\n")
        lines.append("Per rule: is the ARP statement what the decompiled code does? A rule that is not CONFIRMED must not be used as an "
                     "expected result until its issue is settled.\n\n| Feature | Rules | " + " | ".join(sorted(VERDICTS)) + " | Not in file |\n|"
                     + "---|" * (len(VERDICTS) + 3) + "\n")
        for feature in FEATURES:
            ids = [r["id"] for r in register.get(feature, [])]
            c = _C(ver[i]["verdict"] for i in ids if i in ver)
            lines.append(f"| {feature} | {len(ids)} | " + " | ".join(str(c[v]) for v in sorted(VERDICTS))
                         + f" | {sum(1 for i in ids if i not in ver)} |\n")
        lines.append("\n| Rule | Verdict | Finding |\n|---|---|---|\n")
        for rid, item in ver.items():
            if item.get("verdict") in ("PARTIAL", "CONTRADICTED", "NOT_FOUND", "NOT_CODE_VERIFIABLE"):
                text = " ".join(str(item.get("finding", "")).split())[:400].replace("|", "/")
                lines.append(f"| {rid} | {item['verdict']} | {text} |\n")
    lines.append("\n## Reviewed rows that are not MATCH\n\n| Rule | Feature | Nature | Parity | Issues | Note |\n|---|---|---|---|---|---|\n")
    for feature, regs in register.items():
        for r in regs:
            if r.get("parity") not in ("NOT_REVIEWED", "MATCH"):
                lines.append(f"| {r['id']} | {feature} | {r.get('nature')} | {r.get('parity')} | {', '.join(r.get('issues') or [])} | "
                             f"{str(r.get('note', '')).replace('|', '/')} |\n")
    lines.append("\n## Not cited by any StudyBloom spec (suspected omissions, to review in the batch)\n\n")
    for feature, regs in register.items():
        statements = {x["id"]: x.get("statement", "") for x in arp_rules(root, feature)}
        missing = [r for r in regs if not r.get("cited_in")]
        if not missing:
            continue
        lines.append(f"\n### {feature} ({len(missing)})\n\n| Rule | Kind | Parity | Lexilize statement (first 220 characters) |\n|---|---|---|---|\n")
        for r in missing:
            text = " ".join(str(statements.get(r["id"], "")).split())[:220].replace("|", "/")
            lines.append(f"| {r['id']} | {r.get('kind')} | {r.get('parity')} | {text} |\n")
    return "".join(lines)


def load_verification(root: str) -> dict[str, dict]:
    """rule id -> verification result (agents' check of the ARP rule against Lexilize's decompiled Java)."""
    import glob

    out = {}
    for path in sorted(glob.glob(os.path.join(root, VERIFY_DIR, "*.yaml"))):
        with open(path, encoding="utf-8") as handle:
            data = yaml.safe_load(handle) or {}
        for item in data.get("results") or []:
            out[item["id"]] = {**item, "file": os.path.relpath(path, root)}
    return out


def validate_verification(root: str) -> list[str]:
    problems = []
    known = {r["id"] for f in FEATURES for r in arp_rules(root, f)}
    for rid, item in load_verification(root).items():
        where = f"verification {item['file']} {rid}"
        if rid not in known:
            problems.append(f"{where}: not a rule of the in-scope features")
        if item.get("verdict") not in VERDICTS:
            problems.append(f"{where}: verdict '{item.get('verdict')}' not in {sorted(VERDICTS)}")
        if item.get("verdict") not in ("CONFIRMED",) and not item.get("finding"):
            problems.append(f"{where}: a non-CONFIRMED verdict needs a finding")
    return problems

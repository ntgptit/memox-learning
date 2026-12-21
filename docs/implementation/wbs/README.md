# MemoX — Core implementation WBS

The Work Breakdown Structure that plans the 43 audited Lexilize Core features
in StudyBloom, traced to the audited ARP. It is **planning only**: it dispatches
nothing and changes no business code, migration or audited ARP fact.

## Additional capability outside the audited Core

2026-11-08: Excel hierarchy import/export is implemented as WBS 5.8 (milestone plan); FEAT-DATA-IMPORT/EXPORT remain outside this Core task inventory. Evidence and explicit limitations: [`excel-hierarchy-format.md`](../../product/features/excel-hierarchy-format.md), `apps/web/src/features/import/data/excel-hierarchy.test.ts` and `apps/web/e2e/excel-hierarchy.spec.ts`. No unrelated Core task status is promoted by this addition.

2026-11-09: the Admin platform (milestones M7..M10 in `docs/plans/wbs.md`) is a proposed capability outside the audited Core. It is planned only in [`admin-platform.md`](../../product/features/admin-platform.md) and [`topik-exam-domain.md`](../../product/features/topik-exam-domain.md); it has no ARP trace, so it has no task file here and no Core task status changes.

2026-11-14: the Education Platform (milestone M11 in `docs/plans/wbs.md`, rules in [`edu-platform.md`](../../product/features/edu-platform.md)) is also outside the audited Core and has no ARP trace, but the owner asked for its tasks in this YAML so the validator checks identifiers, dependencies and evidence-backed status. It is the capability `WBS-EDU` (`tasks/education.yaml`) with `features: []` and `trace.specs` pointing at `docs/product/features/edu-platform.md`; it changes no Core task. The human overview (priorities, critical path, production gates) is [`docs/plans/edu-wbs.md`](../../plans/edu-wbs.md); the task IDs there are the same as here.

## Progress and decisions

[`docs/plans/wbs.md`](../../plans/wbs.md) stays the milestone plan (M0..M10, work packages 0.x..10.x); this YAML WBS is the ARP-traced
task breakdown. It is edited directly.

- **Status is evidence-backed.** A task is `VERIFIED_DONE` only when every acceptance criterion is implemented and asserted
  by a test in this repository (file and test evidence). `PARTIAL` names in `notes` what exists and what is missing;
  `REUSE_EXISTING` records what already satisfies the task. Everything else is `NOT_STARTED`; a task that does not apply is
  `DEFERRED` with a note.
- **Packaged SQL is not progress by itself.** The statements under `features/<feature>/data/sql/` compile against the client
  schema (`infrastructure/powersync/packaged-sql.test.ts`), but a "statements and queries" task stays `PARTIAL` until a
  repository uses them and a behavioural test covers them.
- **Owner decisions (`MDEC-*`).** Business rulings are `decided` and were confirmed for StudyBloom by the owner on 2026-11-04.
  Choices that depend on the platform (text-to-speech, media session, reminder delivery, charts, collation, wake lock) are
  `open` questions for the web and Capacitor stack; the tasks that need one stay blocked until it is decided.
- **Reading the prose.** Task text describes behaviour; where it names a layer it means the StudyBloom layout:
  hooks and stores, `l10n/messages.ts`, `Sb*` widgets, Playwright visual references.

| What | Where |
|---|---|
| Program, workstreams, capabilities, statuses, external dependencies, owner decisions | [`manifest.yaml`](manifest.yaml) |
| Packages (L4) and executable tasks (L5), one file per capability | [`tasks/`](tasks/) |
| Issues, each referring to one task | [`issues/`](issues/) |
| Target architecture | `AGENTS.md`, `docs/product/project-brief.md`, `docs/product/business-rules.md`, `DESIGN.md`, `supabase/migrations/` và `supabase/schemas/` (task cũ còn trỏ `docs/archive/design.md` và ảnh chụp `docs/architecture/database/schema-baseline-22-tables.sql`) |

The YAML is the source and is edited directly. The ARP identifiers it cites (`FEAT-`, `UC-`, `BR-`, `TC-`) come from an earlier
behaviour analysis that is not part of this repository; they stay as durable labels. `ui_inventory validate` and
`qa_artifacts` read `tasks/*.yaml` to check the task IDs that the screen registry and the QA records cite.

## Hierarchy and identifiers

| Level | Meaning | Identifier | Where it is declared |
|---|---|---|---|
| L1 | Program | `WBS` | `manifest.yaml` `program` |
| L2 | Business capability | `WBS-<CAP>` (`WBS-DECK`) | `manifest.yaml` `capabilities` |
| L3 | Technical workstream of a capability | `WBS-<CAP>-<WS>` (`WBS-DECK-UI`) | derived from the packages |
| L4 | Work package | `WBS-<CAP>-<WS>-P<NN>` (`WBS-DECK-UI-P03`) | `tasks/<file>.yaml` `packages` |
| L5 | Executable task | `WBS-<CAP>-<WS>-<NNN>` (`WBS-DECK-UI-012`) | `tasks/<file>.yaml` `tasks` |
| L5 subtask | Only when a task cannot otherwise be verified | `<task id>.<n>` | inside the task, `subtasks` |

`<WS>` is the workstream code: `DBC` DB_CLOUD, `DBL` DB_LOCAL, `BE` BACKEND,
`SYN` SYNC, `DOM` DOMAIN, `DATA` DATA, `UI` UI, `COM` COMMON, `INT`
INTEGRATION, `QA` QA, `REL` RELEASE. Identifiers are durable: never renumber
or reuse one; a task that leaves the plan is kept with status `DEFERRED` and a
note.

## Task contract

Fields marked * are required on every task. `layer`, `definition_of_done` and
`quality_gates` are inherited from the task's workstream in the manifest; a
task adds to them with `extra_done` and `extra_gates`.

```yaml
- id: WBS-DECK-UI-004                     # *
  package: WBS-DECK-UI-P02                # * parent work package (parent_id)
  title: Create-deck sheet                # *
  description: What and why, for a fresh coding agent.   # *
  workstream: UI                          # * must match the id's code
  features: [FEAT-CATEGORY-MANAGE]        # * audited Core features (capability tasks)
  trace:
    usecases: [UC-CATM-DIALOG-REQUEST]    # ARP use cases implemented or verified here
    rules: [BR-CATM-001]                  # rules named explicitly (UC rules are derived)
    tests: [TC-CATM-003]                  # ARP acceptance cases verified here
    questions: [FEAT-CATEGORY-MANAGE/Q4]  # ARP open questions this task depends on
    specs: [docs/architecture/database/schema-baseline-22-tables.sql]   # approved documents (must exist)
    deferred_boundary: [FEAT-WORD-IMAGE]  # deferred features only touched at their entry point
  objective: One sentence: the observable result.       # *
  scope:
    in: [behaviour included]              # *
    out: [behaviour explicitly excluded]  # *
  deliverables: [what exists when done]   # *
  files: [apps/web/src/features/decks/components/deck-form.tsx]   # owned files
  touches: [apps/web/src/app/router.ts]   # shared files edited (conflict risk)
  io: {inputs: [...], outputs: [...]}
  contracts: [API or data contract text]
  reuse: [SbDeckCard, Button]            # existing code or packages to reuse
  depends_on: [WBS-DECK-DOM-001]          # hard dependencies (WBS ids or EXT- ids)
  soft_depends_on: [WBS-LANG-UI-002]      # planning order only
  parallel: {eligible: true, note: why or why not}
  priority: P1                            # * P0 critical path … P3 later
  complexity: M                           # * XS S M L XL
  acceptance: [criteria]                  # *
  test_scenarios:                         # * at least one positive and one negative or edge
    - {kind: positive, scenario: ...}
    - {kind: negative, scenario: ...}
    - {kind: edge, scenario: ...}
  status: NOT_STARTED                     # * see manifest statuses
  evidence: [{kind: file|test|commit|pr|doc, ref: ..., note: ...}]
  blocking_reason: required when status is BLOCKED
  decisions: [{ref: MDEC-004, blocking: true, note: ...}]   # MDEC- or ARP question
  subtasks: [{id: WBS-DECK-UI-004.1, title: ..., acceptance: [...]}]
  history: [{status: NOT_STARTED, date: 2026-11-01, ref: baseline}]
  notes: free text
```

Computed, never authored: the L3 nodes, `dependents` (tasks unblocked on
completion), `wave` (from the dependency DAG), `readiness` and the rules and
tests derived from the cited use cases.

## Issues

An issue records a problem, gap or finding that belongs to one task, in
`issues/*.yaml` (`schema_version: 1`, `issues:`). The manifest defines the
fine-grained categories (each in a group: analysis, design, data, coding,
test, release, docs), the technical layers and the statuses.

```yaml
- id: ISS-0004                      # * durable, ISS-<NNNN>, never reused
  task: WBS-DECK-DBC-002            # * the WBS task the issue belongs to
  title: Short statement            # *
  description: What is wrong and where it shows.   # * the content
  category: schema                  # * manifest issue_categories
  layer: database                   # * manifest issue_layers (frontend, domain, client-data, sync, backend, database, platform, infrastructure, cross-cutting)
  status: NOT_STARTED               # * NOT_STARTED, IN_PROGRESS, COMPLETED, LIMITATION, CANCELLED
  priority: P1
  reported_on: '2026-11-01'
  reported_by: who found it
  refs: [BR-CATM-005, UC-…, TC-…, FEAT-X/Q2, MDEC-013]   # resolvable ARP or decision ids
  related_issues: [ISS-0001]
  resolution: required for COMPLETED, LIMITATION and CANCELLED
  history: [{status: NOT_STARTED, date: '2026-11-01'}]   # transitions checked against the manifest
  notes: free text
```

The validator checks ids, the task, category, layer, status, references,
related issues, the resolution of closed issues and the status history.

### Investigation proposals

An open issue may carry a `proposal`: the investigated, evidence-backed
solution for a later implementation. It is **not** the `resolution` (which
closes an issue) and it **never** changes the issue's `status`: an issue
`NOT_STARTED` with an `EVIDENCE_BACKED` proposal is ready to implement, not
fixed. A closed issue needs no proposal; one is never added to it after the
fact.

```yaml
proposal:
  status: EVIDENCE_BACKED           # * EVIDENCE_BACKED, NEEDS_OWNER_APPROVAL, INSUFFICIENT_EVIDENCE, SOURCE_UNAVAILABLE, NOT_APPLICABLE
  investigated_on: '2026-11-02'     # *
  classification: confirmed         # * confirmed, partially-confirmed, disproved, legacy-difference, approved-deviation, implementation-defect, unverified
  summary: One or two sentences shown in the issue table (≤ 320 characters).   # *
  finding: Is the reported problem real, and what exactly is wrong.             # *
  root_cause: The proven cause, or what remains unproven.
  apk_behavior: What Lexilize did (ARP ids, audited EVD- source references).
  expected_behavior: What StudyBloom must do; approved requirement vs new recommendation.
  solution: The recommended change, concrete enough to implement without repeating the analysis.
  rationale: Why this solution.
  alternatives: [{option: ..., tradeoff: ...}]
  affected_layers: [domain, client-data]      # manifest issue_layers
  affected_tasks: [WBS-SRS-DOM-001]           # WBS task ids
  impact: Tasks, rules, migration, rollback, performance, security, sync.
  verification: [Positive …, Negative …, Edge …, Regression …]   # future tests, never reported as run
  evidence:                                   # * what was inspected
    - {kind: arp, ref: BR-SRS-048, note: ...}             # any ARP id (FEAT-, UC-, BR-, TC-, EVD-, SM-, FEAT-X/Qn)
    - {kind: decision, ref: MDEC-013, status: decided, note: ...}   # status at investigation time
    - {kind: file, path: apps/web/src/features/..., note: ...}     # also doc; repository-relative
    - {kind: decoded_source, path: com/lexilize/..., symbol: Class.method, lines: '10-20', note: ...}
    - {kind: issue, ref: ISS-0001, note: ...}             # also task, commit (hash) and pr (#n)
  confidence: high                  # high, medium, low; required when EVIDENCE_BACKED or NEEDS_OWNER_APPROVAL
  approval_required: false          # * true exactly when status is NEEDS_OWNER_APPROVAL
  approval_question: ''             # the owner question, required (and only allowed) when approval is required
  next_action: The concrete next step.        # *
```

Each status needs its own fields: `EVIDENCE_BACKED` needs a root cause,
expected behaviour, solution, rationale, impact, affected tasks, verification
and confidence; `NEEDS_OWNER_APPROVAL` adds an approval question and at least
one alternative; `INSUFFICIENT_EVIDENCE` and `SOURCE_UNAVAILABLE` state what
was inspected (evidence), what is unknown (root cause) and the next meaningful
action; `NOT_APPLICABLE` explains why (rationale) while the issue stays open
until its closure is authorized.

A proposal is **stale** when a `file`/`doc` path it cites no longer exists or
a `decision` it cites has changed status since the investigation; the
validator warns and the issue counts as needing a proposal again. The
computed **Needs proposal** filter shows open issues (`NOT_STARTED`,
`IN_PROGRESS`) with no proposal, an `INSUFFICIENT_EVIDENCE` or
`SOURCE_UNAVAILABLE` one, or a stale one; it is never stored as a status. The
table shows the proposal next to the content (`Not investigated` for an open
issue without one, `Closed` for a closed one), and the issue page shows the
whole investigation under **Investigation & Proposed Solution**, apart from
the Resolution.

## Status, readiness and waves

- **Status** is authored and must be backed by evidence:
  `VERIFIED_DONE` and `REUSE_EXISTING` need file, commit or test evidence whose
  files exist; `IMPLEMENTED_UNMERGED` needs a `pr` evidence; `BLOCKED` needs a
  `blocking_reason`; `DEFERRED` needs `notes`.
- **Readiness** is computed: `done` (verified or reused), `in_review`
  (unmerged PR), `deferred`, `blocked` (status, a blocking decision that is
  still open, or a blocked predecessor), `ready` (every hard dependency done)
  and `waiting` otherwise. A task is never ready while a hard predecessor is
  incomplete. External dependencies count as done only when their manifest
  status is `merged` or `available`.
- **Wave**: done tasks are wave 0; any other task is one more than its latest
  hard predecessor. Waves come from the DAG, never from feature order.

## Validation

The validator of this YAML lived in the ARP Explorer tool, which is not part of this repository. Until a replacement
exists, `ui_inventory validate` checks that every WBS id the screen registry cites exists in `tasks/*.yaml`, and the
`qa_artifacts` tests check the ids the QA records cite. Keep ids durable and the YAML well-formed by hand.

# Ebook guard as one lint command, with the rules of the four patterns: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (inline, in this session; the repo allows no subagent without the owner's confirmation). Steps use checkbox (`- [ ]`) syntax.

**Goal:** One command, run by `lint` of `@memox/ebook-templates` and so by the gate, checks every structural rule of the ebook package on the whole tree: the series rules (ADR-0014, ADR-0015), the rules of ADR-0011 (Abstract Factory, Strategy, Builder, Guard Chain) and five new rules that close the five bypasses measured on 2026-12-26.

**Architecture:** Every whole-tree check becomes a rule id whose findings are `path: message` lines. All rule ids share the one mechanism that exists (`series-conformance.json`: exceptions with an ADR, a baseline that only shrinks, comparison with the tree the branch left `main` with). A thin CLI runs under `node --experimental-strip-types` (0.3 s for the series rules, measured). Vitest keeps only what tests the checks themselves (samples, synthetic trees) and the one runtime check that needs the modules loaded.

**Tech Stack:** TypeScript run by Node 22 type stripping, the `typescript` compiler API for the AST checks (already used), Vitest for unit cases, `scripts/gate.mjs`.

**Spec:** [ADR-0011](../architecture/decisions/0011-ebook-core-factory-and-strategy.md), [ADR-0014](../architecture/decisions/0014-ebook-series-conformance.md), [ADR-0015](../architecture/decisions/0015-ebook-series-skeleton.md); the owner's decisions of 2026-12-26: "Ưu tiên phương án performance + fix hết toàn bộ lỗi mà lint bắt được" and "Thêm luật pattern" (the three steps proposed: the ADR-0011 guard in the same lint command, its file among the rule files, its 49 allowed places shrink-only against `main`; five rules; then the debt, including Core and the three kits of `korean-grammar-in-use`). The debt is a second plan, written after this one is done.

## Global Constraints

- No rule is loosened: the tree that is green today stays green, the tree that is red stays red. Counts of the moved rules are compared before and after the move.
- One mechanism per job: a whole-tree check runs in the CLI only; its Vitest copy is removed in the same task.
- Rule files (`packages/ebook-templates/series-conformance.json`, `tests/series-conformance*`, and from this plan on `tests/architecture-guard*`) are merged only with the owner's consent; no merge and no PR in this plan.
- No exception is added and no baseline number is typed by hand: first numbers of a rule come from the tree of `main` (`baselineCeiling`), through the update command.
- TDD for every rule: the failing case first. A new guard is done only after a break pass on the real tree.
- Files of `tests/` stay under 300 lines where they are new; no comment rule applies outside `apps/web/src`.
- E2E is switched off. No subagent, no worktree, branch `claude/focused-cerf-p17ky6` only.

## Review Focus

1. **A moved check that silently checks less.** Each ADR-0011 check must report, on today's tree, exactly the hits its Vitest version found (the caps of the allowlists tell the numbers: 49, 5, 126, 4 files over 300 lines).
2. **The tree of `main` scanned without what a rule needs** (`apps/web/src/index.css` for the light schemes, the web sources): a rule that finds nothing there would let today's hits count as new, or would let new ones pass.
3. **Type stripping.** A TypeScript feature Node cannot strip (enum, namespace, parameter property) in a file the CLI imports breaks lint for everyone.
4. **No git or no `origin/main`.** The CLI must say what it skipped, never print a plain OK for checks it did not run.
5. **The brand of the kit.** Spreads, `as` casts and test helpers that build a kit by hand: which of them still compile.

---

### Task 1: The ADR-0011 checks as rule ids (`architecture-guard-scan.ts`)

**Files:** Create `packages/ebook-templates/tests/architecture-guard-scan.ts`, `tests/architecture-guard-scan.test.ts`. Modify `tests/series-conformance-types.ts` (rule ids).

**Interfaces:**
- Produces: rule ids `layer-imports`, `volume-css-scope`, `web-imports-fixtures`, `core-css-containment`, `css-dom-coupling`, `core-names-book`, `core-reads-appearance`, `strategy-flags`, `book-reads-children`, `css-specificity-tie`, `dark-on-light-paper`, `imports-followable` appended to `SERIES_RULE_IDS`.
- Produces: `collectArchitectureGuard(input: { files: readonly { rel: string; text: string }[]; series: readonly string[]; prefixes: readonly string[]; webFiles: readonly { rel: string; text: string }[]; lightSchemes: readonly string[]; repoRoot: string }): Record<ArchitectureRuleId, string[]>`; every message starts with `<path>: ` (a line number goes to the end of the message, `(line N)`), so `countByPath` keys by file.

- [ ] Step 1: failing tests: one planted fault per rule id on an in-memory list of sources, reported under that id and keyed by its path; a clean list gives no finding.
- [ ] Step 2: run, expect FAIL (module missing).
- [ ] Step 3: implement by moving the scan loops out of `architecture-guard.test.ts` unchanged; the hand-typed caps (`PREEXISTING_CORE_TOKEN_ALLOWLIST`, `PREEXISTING_CSS_DOM_ALLOWLIST`, `LEGACY_TIE_CAPS`) are not moved: the scan reports every hit.
- [ ] Step 4: run, expect PASS; print the totals of the three rules with debt on the real tree and compare with the caps.
- [ ] Step 5: commit `test(ebook-guard): the ADR-0011 checks as rule ids, not wired yet`.

### Task 2: One runner, one CLI, in `lint`

**Files:** Create `tests/series-conformance-run.ts`, `tests/series-conformance-cli.ts`, `tests/series-conformance-run.test.ts`. Modify `tests/series-conformance-checks.ts` (merge the scan of task 1; `sizes` also holds the Core files ADR-0011 capped: `src/core/blocks/`, `src/core/strategies/`, `src/core/primitives/book-cue-table.tsx`), `tests/series-conformance.test.ts` (delete; its samples move to `series-conformance-rules.test.ts`), `tests/architecture-guard.test.ts` (keeps the samples and the runtime check of the kits), `packages/ebook-templates/package.json`, `scripts/gate.mjs`, `packages/ebook-templates/series-conformance.json` (through the update command).

**Interfaces:**
- Produces: `runSeriesConformance(pkgRoot: string): { failures: string[]; skipped: string[] }` and `updateSeriesBaseline(pkgRoot: string): { failures: string[]; written: boolean }`; the CLI prints the failures, the skipped checks and one line of totals, exit 1 on any failure. `--update-baseline` rewrites the baseline.
- Package scripts: `"guard": "node --experimental-strip-types --no-warnings tests/series-conformance-cli.ts"`, `"lint": "oxlint --deny-warnings && pnpm run guard"`. Gate label: `ebook-templates: lint + structure and pattern rules`.

- [ ] Step 1: failing tests of the runner on a tree written to a temp folder (no git there): a clean tree has no failure and names the checks it skipped; a planted fault is a failure with its message; a stale baseline is a failure; the update refuses a rule that has no first numbers.
- [ ] Step 2: run, expect FAIL.
- [ ] Step 3: implement; move the glue out of `series-conformance.test.ts`.
- [ ] Step 4: `pnpm run guard -- --update-baseline` (seeds the moved rules from the tree of `main`), then `pnpm run guard`, `pnpm run lint`, `pnpm run test`, `pnpm test:scripts`: all green. Time the command.
- [ ] Step 5: break pass: the 34 changes of ADR-0015, run against the CLI: 34 red.
- [ ] Step 6: commit `feat(ebook-guard): one command in lint runs the series rules and the ADR-0011 rules`.

### Task 3: The pattern guard among the rule files

**Files:** Modify `.claude/hooks/rule-files-merge.py`, `.claude/hooks/test_rule_files_merge.py`, `AGENTS.md`.

- [ ] Step 1: failing test: a merge whose diff touches `packages/ebook-templates/tests/architecture-guard-checks.ts` asks for confirmation.
- [ ] Step 2: add the prefix `packages/ebook-templates/tests/architecture-guard`; run `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`.
- [ ] Step 3: commit `feat(hooks): the pattern guard of the ebook package is a rule file`.

### Task 4: Five rules for the five bypasses

**Files:** Modify `src/core/kit/contract.ts`, `src/core/kit/builder.ts` (brand), `tests/architecture-guard-checks.ts` or a new `tests/architecture-guard-patterns.ts` with `tests/architecture-guard-patterns.test.ts`, `tests/series-conformance-skeleton.ts` (volume kit), `tests/architecture-guard-scan.ts`, `tests/series-conformance-types.ts`.

**Interfaces (each returns `path: message` lines):**
- `EbookTemplateKit` carries a phantom brand (`declare const` unique symbol, not exported) that only `defineEbookKit` grants; rule `kit-built-by-builder`: `checkKitCasts(rel, source)` forbids `as EbookTemplateKit` and `satisfies EbookTemplateKit` outside `src/core/kit/builder.ts`.
- `series-door` gains `checkVolumeKit(rel, source)`: in `index.ts` of a volume, `kit:` is a name imported from the door of its series, or a call of one.
- `core-names-book` gains: a string or a selector in Core that starts with the folder of a series and a slash (`'topik/'`, `[data-book^="topik/"]`).
- Rule `core-strategy-from-kit`: `checkCoreStrategySource(rel, source)`: outside `src/core/kit/` and `src/core/strategies/`, Core imports from `core/strategies/` only types, and what the import survey of step 1 shows to be views and builders, never a value named `*Strategy`.
- Rule `grade-only-in-grading`: `checkGradeMinting(rel, source)`: outside `src/core/schema/grading.ts`, no object literal sets `status` to one of the grade statuses read from `EbookItemGradeStatus`.

- [ ] Step 1: survey what the two Core rules would find today (imports from `core/strategies/` outside kit and strategies; `status:` literals outside grading); record the numbers in the ledger and settle the exact wording of the two rules.
- [ ] Step 2: failing tests for each rule (a violating and a clean sample), and typecheck cases for the brand (`@ts-expect-error` on a hand-made kit).
- [ ] Step 3: implement; fix what typecheck now refuses (hand-made kits in tests and fixtures go through `defineEbookKit`).
- [ ] Step 4: `pnpm run guard -- --update-baseline` if a rule has hits on `main`'s tree; `pnpm run check` green.
- [ ] Step 5: break pass: the 13 pattern probes of 2026-12-26: 13 caught, each by the rule or the type meant for it; with the 34 of ADR-0015: 47 red.
- [ ] Step 6: commit `feat(ebook-guard): five rules keep the four patterns (ADR-0016)`.

### Task 5: Documents, defect log, verification, push

**Files:** Create `docs/architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md`. Modify `docs/architecture/decisions/README.md`, ADR-0011, ADR-0014 and ADR-0015 (pointers and the new command), `docs/product/features/ebooks/{architecture,book-design-guide,lessons-learned}.md`, `.claude/skills/ebook-production/SKILL.md` and its `.agents` copy, `AGENTS.md`, the defect entries that name `series-conformance.test.ts` or the update command; new defect entry for the five bypasses.

- [ ] Step 1: write the ADR and the pointers; `defect_log check --generated`, `generate`, `node scripts/check-structure.mjs`.
- [ ] Step 2: `git fetch origin main`, merge if it moved; `pnpm gate` once on the last commit.
- [ ] Step 3: self-review against Review Focus; commit `docs(ebook): the guard is one lint command, and the rules of the patterns (ADR-0016)`; push.

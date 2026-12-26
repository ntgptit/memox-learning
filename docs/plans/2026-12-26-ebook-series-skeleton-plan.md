# Ebook Series Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task (repo rule: no subagent without the owner's consent). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give every ebook series the same folder skeleton, the same file names by role and a one-way import direction, kept by four new rules of the series guard; bring `korean-general` and `topik` to zero violations.

**Architecture:** Four pure rule functions in a new guard file, unit-tested on text fixtures, then wired into the existing ADR-0014 scan so they share its baseline, its exceptions and its comparison with `main`. The two series are moved file by file with no behaviour change, checked by the existing tests, a DOM dump in Chromium and a production-build comparison.

**Tech Stack:** TypeScript, Vitest, React 19, Vite/Rolldown; package `packages/ebook-templates`.

**Spec:** [`docs/architecture/decisions/0015-ebook-series-skeleton.md`](../architecture/decisions/0015-ebook-series-skeleton.md)

## Global Constraints

- No behaviour change in tasks 2 and 3: same DOM, same computed styles, same production CSS. A refactor commit never carries a feature.
- Rule files (`packages/ebook-templates/series-conformance.json`, `packages/ebook-templates/tests/series-conformance*`) change here; merging needs the owner's consent. No exception is added, and a baseline number only appears for a rule that is new.
- A file of `src/series/` or `src/volumes/` under a new path is at most 300 lines (rule 9 of ADR-0014).
- `korean-general` ends at zero for every rule (test "keeps Korean General … at zero" stays untouched and green).
- Commit prefixes `test`, `refactor`, `feat`, `docs` only. Every commit leaves `pnpm --filter @memox/ebook-templates run typecheck`, `run lint` and `run test` green.
- Paths below are relative to `packages/ebook-templates/` unless they start with `docs/` or `.claude/`.

## Review Focus

1. **CSS order through the door.** The palette of a volume must load after the CSS of its series. Pinned by the `series-door` order case (task 1) and by the build comparison of tasks 2 and 3.
2. **The registry chunk must not pull a kit.** `schema.ts` and `*.schema.ts` may reach no `.tsx` and no `react`. Pinned by the `series-layers` schema cases (task 1) and by comparing the `registry` chunk (tasks 2 and 3).
3. **Volume 2 of `korean-general` finds its renderer through the alias** once it uses the table of the series. Pinned by a test written before the move (task 2, step 1).
4. **A file in a nested or unknown folder of a series** (`ui/parts/x.tsx`, `helpers/x.ts`) is a layout fault, not silently unplaced. Pinned in task 1.
5. **`import type` against the direction** (a `ui/` file typing against `strategies/`) counts like a value import. Pinned in task 1.

---

### Task 1: The four rule functions

**Files:**
- Create: `tests/series-conformance-skeleton.ts`
- Test: `tests/series-conformance-skeleton.test.ts`

**Interfaces:**
- Consumes: `extractSpecifiers(source)` from `tests/architecture-guard-checks.ts`.
- Produces (every message starts with `<path>: `, the path being the file at fault, or `src/series/<series>` when a file is missing):

```ts
export type SeriesPlace = 'index' | 'schema' | 'kit' | 'fonts-entry' | 'model' | 'ui' | 'strategies' | 'blocks' | 'styles' | 'fonts'
export function seriesRef(rel: string): { series: string; inner: string } | null   // 'src/series/<series>/<inner>'
export function seriesPlaceOf(inner: string): SeriesPlace | null                   // null: not a place of the skeleton
export function seriesExportStem(series: string): string                           // 'korean-general' -> 'koreanGeneral'
export function strategySlotsOf(contractsSource: string): string[]                 // keys of `interface EbookStrategies`, kebab-case
export function checkSeriesLayout(rel: string): string[]
export function checkSeriesLayers(rel: string, source: string): string[]
export function checkSeriesDoor(rel: string, source: string): string[]             // rel: a file of a volume
export function checkSeriesNames(input: { series: string; files: ReadonlyMap<string, string>; strategySlots: readonly string[] }): string[]
```

Rules, as the spec's sections 1 to 3 state them:

- **Places.** Root files `index.ts`, `schema.ts`, `kit.tsx`, `fonts.ts`; folders `model`, `ui`, `strategies`, `blocks`, `styles`, `fonts`, each one level deep.
- **`checkSeriesLayout`.** No place → fault. Wrong kind for the place → fault: `model/` only `.ts` that is not `.schema.ts`; `ui/` only `.tsx`; `strategies/` `.ts` or `.tsx`; `blocks/` `.tsx`, `.schema.ts` or `renderers.ts`; `styles/` only `.css`; `fonts/` no `.ts`, `.tsx`, `.css`.
- **`checkSeriesLayers`** (only for a code file that has a place; `import type` counts). Targets inside the same series, by place of the importer: `model` → `model`; `ui` → `ui`, `model`; `strategies` → `strategies`, `ui`, `model`; `blocks` → `blocks`, `ui`, `model`, and a `.schema.ts` only → `blocks/*.schema.ts`, `model`; `kit` → `model`, `ui`, `strategies`, `blocks`; `index` → exactly `fonts.ts`, `styles/series.css`, `kit.tsx`, `blocks/renderers.ts`; `schema` → `blocks/*.schema.ts`; `fonts-entry` → `styles/*.css`. Besides: `model`, `schema` and `.schema.ts` import no `react`, `react-dom`, `.tsx` (anywhere) or `.css`; a `.css` import only in `index` and `fonts-entry`; a package import ending in `.css`, `.woff` or `.woff2` only in `fonts-entry`.
- **`checkSeriesDoor`.** In `src/volumes/<s>/<v>/`: `manifest.ts` reaches `src/series/<s>/` only at `schema.ts`; every other file only at `index.ts`. In the volume's `index.ts`, the import of the door comes before `./styles/palette.css`.
- **`checkSeriesNames`.** `kit.tsx` exists and exports `<stem>SeriesKit` or `create<Stem>SeriesKit`; `defineEbookKit(`/`extendEbookKit(` only in `kit.tsx`; `index.ts` exists, defines nothing (imports and re-exports only), exports the kit name, and every name it exports starts with `<stem>Series` or `create<Stem>Series`; it imports `./fonts.ts` when that file exists and `./styles/series.css` when `styles/` holds CSS; `styles/` with CSS has `series.css`; a file of `strategies/` is named `<slot>-strategy`; every `blocks/<name>.schema.ts` has `blocks/<name>.tsx`; a series with block schemas has `schema.ts` naming each of them, `blocks/renderers.ts` exporting `<stem>SeriesCustomBlockRenderers`, and `index.ts` exporting that name; `schema.ts` or `blocks/renderers.ts` without a block schema is a fault.

- [ ] **Step 1: Write the failing tests.** One `describe` per function; for each rule line above one violating case and one clean case (`toHaveLength(1)` with `expect.stringContaining(<the path and the word that names the fault>)`, and `toEqual([])`). Include the five Review Focus cases: door after palette; `blocks/x.schema.ts` importing `./x.tsx` and importing `react`; `ui/parts/x.tsx` and `helpers/x.ts`; `ui/a.tsx` with `import type { Q } from '../strategies/question-strategy.tsx'`. `strategySlotsOf` on a three-key interface with one optional key returns the three kebab-case names; `seriesExportStem('korean-grammar-in-use')` is `koreanGrammarInUse`.
- [ ] **Step 2: Run** `pnpm exec vitest run tests/series-conformance-skeleton.test.ts`. Expected: fails, the module does not exist.
- [ ] **Step 3: Implement** the module (under 300 lines).
- [ ] **Step 4: Run the same command.** Expected: all pass. Then `pnpm run typecheck && pnpm run lint`.
- [ ] **Step 5: Commit** `test(ebook-guard): rules for the skeleton of a series (ADR-0015), not wired yet` with the ADR and this plan.

### Task 2: `korean-general` into the skeleton

**Files (all under `src/series/korean-general/` unless noted):**

| From | To |
|---|---|
| `series.css` | `styles/series.css` |
| `tip-title.ts` | `model/tip-title.ts` |
| `hangeul-strokes.tsx`: types, `HANGEUL_STROKE_DIAGRAMS`, `HANGEUL_JAMO_LIST` | `model/hangeul-strokes.ts` |
| `hangeul-strokes.tsx`: `HangeulStrokeDiagram` | `ui/hangeul-stroke-diagram.tsx` |
| `pronunciation-rule-box.tsx`, `pronunciation-rule-box.schema.ts` | `blocks/` (same names; the `.tsx` stops re-exporting the schema file) |
| new | `blocks/renderers.ts`: `koreanGeneralSeriesCustomBlockRenderers = { [KOREAN_GENERAL_PRONUNCIATION_RULE_BOX_TYPE_ID]: renderPronunciationRuleBox }` |
| new | `schema.ts`: re-exports the two type ids from `blocks/pronunciation-rule-box.schema.ts` |
| new | `index.ts`: `import './styles/series.css'`, exports `koreanGeneralSeriesKit` and `koreanGeneralSeriesCustomBlockRenderers` |
| `kit.tsx` | stays; its two relative imports follow the moves |

- Modify: `src/volumes/korean-general/book-{1..6}/index.ts` (one import of the door, before the palette; books 1 and 2 take `customBlockRenderers: koreanGeneralSeriesCustomBlockRenderers`), `book-1/manifest.ts` and `book-2/manifest.ts` (import `../../../series/korean-general/schema.ts`), the tests that name a moved path, the two allow-lists of `tests/architecture-guard.test.ts` keyed by `src/series/korean-general/series.css`.

- [ ] **Step 1: Pin the renderer of both volumes before moving anything.** In the test file that already covers the rule box, add: for `korean-general/book-1` and `korean-general/book-2`, `resolveCustomBlockRenderer(volume.customBlockRenderers, <the type id of that volume>, <templateKey>)` is `renderPronunciationRuleBox`, and with the other volume's type id it is `undefined`. Run it: passes on the current code (it describes behaviour that must survive).
- [ ] **Step 2: Take the "before" picture.** `node <scratch>/snapshot.mjs before-kg-<book>.json korean-general/<book>` for every `korean-general` book the layout harness serves; keep the production build of the starting commit.
- [ ] **Step 3: Move and split** as the table says, one commit per row group (styles; model + ui; blocks + doors + volumes). After each: `pnpm exec vitest run` on the tests that import the moved files, `pnpm run typecheck`, `pnpm run lint`.
- [ ] **Step 4: Verify no behaviour change.** Snapshots `IDENTICAL`; `build-compare.py` shows only renamed modules (CSS chunks of the six volumes identical, `registry` chunk without new imports); a scratch run of the four rule functions on the real tree prints zero findings for `korean-general`.
- [ ] **Step 5: Commit** each group as `refactor(ebook-korean-general): …`.

### Task 3: `topik` into the skeleton

**Files (under `src/series/topik/`):**

| From | To |
|---|---|
| `audio-strategy.tsx` | `strategies/audio-trigger-strategy.tsx` |
| `question-strategy.tsx` | `strategies/question-strategy.tsx` |
| `write-strategy.tsx` | `strategies/write-surface-strategy.tsx` |
| `headings.tsx`, `ornaments.tsx`, `ranking-table.tsx`, `ranking-table-layouts.tsx`, `recipe-notes.tsx` | `ui/` |
| `recipe-lines.ts` | `model/recipe-lines.ts` |
| `level-opener.tsx`, `listening-transcript.tsx`, `q53-infographic.tsx`, `recipe-pattern.tsx` | `blocks/` |
| `custom-blocks.schema.ts` | `blocks/{level-opener,listening-transcript,q53-infographic,recipe-pattern}.schema.ts`: each holds its type id, its schemas, its inferred type and its `registerCustomBlockValidator` call |
| `custom-blocks.ts` | `blocks/renderers.ts` (still exports `topikSeriesCustomBlockRenderers`) |
| new | `schema.ts`: imports the four block schemas |
| new | `index.ts`: `import './fonts.ts'`, `import './styles/series.css'`, exports `topikSeriesKit` and `topikSeriesCustomBlockRenderers` |
| `kit.tsx`, `fonts.ts`, `styles/*` | stay |

- Modify: `src/volumes/topik/topik-2-recipe/index.ts` and `manifest.ts`, the tests that name a moved path.

- [ ] **Step 1: Take the "before" picture** (`snapshot.mjs before-topik.json topik/topik-2-recipe`; the build of task 2's last commit).
- [ ] **Step 2: Move** in three commits (strategies + model + ui; blocks with the schema split; doors + volume). Same checks after each as in task 2.
- [ ] **Step 3: Verify** as task 2 step 4, for `topik`.
- [ ] **Step 4: Commit** each group as `refactor(ebook-topik): …`.

### Task 4: Wire the rules into the guard

**Files:**
- Modify: `tests/series-conformance-types.ts` (`SERIES_RULE_IDS` gains `series-layout`, `series-door`, `series-layers`, `series-names`), `tests/series-conformance-checks.ts` (call the four functions; strategy slots read from `src/core/strategies/contracts.ts` of the scanned tree, a tree without readable slots is a `problems` line), `tests/series-conformance-adding-a-book.test.ts` (fixtures `demo`, `solo`, `fresh` follow the skeleton; new cases below), `series-conformance.json` (baseline of the four rules).

- [ ] **Step 1: Write the failing cases** in `series-conformance-adding-a-book.test.ts`: a new series laid out flat (`src/series/fresh/kit.tsx`, `series.css`, a loose `banner.tsx`, the volume importing `kit.tsx` and `series.css` directly) reports `series-layout`, `series-door` and `series-names`; the same series in the skeleton reports nothing; a volume importing `../../../series/demo/ui/banner.tsx` reports `series-door`; and `addedSince` is non-empty for a branch that adds a loose file to a series that had none.
- [ ] **Step 2: Run** `pnpm exec vitest run tests/series-conformance-adding-a-book.test.ts`. Expected: the new cases fail (the scan does not know the rules).
- [ ] **Step 3: Wire** the rules and update the fixtures.
- [ ] **Step 4: Write the baseline** with `UPDATE_EBOOK_SERIES_BASELINE=1 pnpm exec vitest run tests/series-conformance.test.ts`, then read the diff of the JSON line by line: the only new lines are for `sejong` and `korean-grammar-in-use` under the four new rules, and no number of an older rule changed.
- [ ] **Step 5: Run** `pnpm exec vitest run tests/series-conformance`. Expected: all pass, `korean-general` and `topik` have no line under the new rules.
- [ ] **Step 6: Mutation check on the real tree** (each must turn the guard red, then be removed by an explicit edit): a loose `src/series/topik/probe.tsx`; `src/volumes/topik/topik-2-recipe/index.ts` importing `../../../series/topik/kit.tsx`; `src/series/topik/model/recipe-lines.ts` importing `../ui/ornaments.tsx`; `src/series/topik/strategies/exam-strategy.tsx`.
- [ ] **Step 7: Commit** `feat(ebook-guard): every series keeps one skeleton (ADR-0015)`.

### Task 5: Documents

**Files:** `docs/architecture/decisions/README.md` (index line), ADR-0014 (pointer to 0015 in its amendments), `docs/product/features/ebooks/architecture.md` (EB3: the skeleton), `book-design-guide.md`, `content-schema.md`, `lessons-learned.md` (paths), `.claude/skills/ebook-production/SKILL.md` and its `.agents` copy (how to start a series: the skeleton, the two doors), `AGENTS.md` (Ebook bullet: one sentence and the ADR), other documents and defect entries that name a moved path (`defect_log stale`).

- [ ] **Step 1:** `rg` every moved path under `docs/`, `.claude/`, `.agents/`, `tools/`, `AGENTS.md`; update each hit that describes the present (dated plans and closed defect narratives keep their wording, their `files` lists follow the move).
- [ ] **Step 2:** `PYTHONPATH=tools/defect-log python3 -m defect_log stale`, `generate`, `check --generated`; `node scripts/check-structure.mjs`.
- [ ] **Step 3: Commit** `docs(ebook): the skeleton of a series (ADR-0015)`.

### Task 6: Verification before reporting

- [ ] `git fetch origin main && git merge origin/main` if `main` moved; then `pnpm gate` once on the last commit. Report every step with its real result; e2e is switched off.
- [ ] Production build of the first and the last commit compared once more, whole tree.
- [ ] Push `claude/focused-cerf-p17ky6`.

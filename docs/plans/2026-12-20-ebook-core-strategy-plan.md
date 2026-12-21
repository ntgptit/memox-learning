# Ebook Core v2 (Abstract Factory + Strategy + Guard Chain) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Refactor `@memox/ebook-templates` Core to **Headless Core + Abstract Factory (`defineEbookKit`) + 5 Strategies + Grading Guard Chain**, explicitly applied to 100% of kits (`koreanGeneralSeriesKit` for Books 1–6, `fallbackReadingKit`, `topikRecipeKit`), with 0% DB changes, 0 lines modified in `volumes/korean-general/book-1..6/*`, and print-accurate TOPIK II `합격 레시피` kit upgrades.

**Architecture:** `EbookTemplateKit` requires `coreKit`, optional `optionalCapabilities`, and explicit `strategies` (`pageLayout`, `chart`, `question`, `writeSurface`, `audioTrigger`) frozen via `defineEbookKit`/`extendEbookKit`. Generic `--eb-*` strategies live in `core/strategies/`; TOPIK-specific `--tr-*` strategies and lazy `@fontsource/noto-serif-kr` live in `volumes/topik/topik-2-recipe/` so the precached core chunk stays clean. Pure domain grading in `core/schema/grading.ts` runs every item through `evaluateGradeGuardChain`.

**Tech Stack:** TypeScript 7, React 19, Zod 4, Tailwind CSS v4, Vitest 5, Vite/Rolldown + Workbox PWA (`apps/web/vite.config.ts`).

**Spec:** [`docs/architecture/ebook-core-strategy-design.md`](../architecture/ebook-core-strategy-design.md) · [`docs/architecture/decisions/0011-ebook-core-factory-and-strategy.md`](../architecture/decisions/0011-ebook-core-factory-and-strategy.md)

## Global Constraints

- 0% changes to Supabase schema, RPCs, PowerSync, or published `document_json` of Books 1–6.
- 0 lines modified inside `packages/ebook-templates/src/volumes/korean-general/book-1..6/*`.
- Preserve `.eb-notebook-surface`, `.eb-memo-card`, `.eb-glossary-surface`, `.eb-artifact-banner` and all existing `data-*` attributes of Books 1–6.
- Every newly created or split file under `core/blocks/` and `core/strategies/` stays `<= 300` lines.
- No `class extends` in React UI; no comments in `apps/web/src` (ADR 0010, SC49); all volume CSS scoped under `[data-book="<templateKey>"]` with zero bare `@media` blocks.
- `@fontsource/noto-serif-kr` installed in `packages/ebook-templates/package.json`, split into lazy chunk `ebook-vol-font-noto-serif-kr` (excluded from Workbox precache), with `'noto-serif-kr'` added to `OPTIONAL_FONT_FILES`.
- Touch targets `>= 44 px` (audio trigger, check button); WCAG AA contrast across all 4 accents (including `quaternary` for 6급) and `>= 3:1` for white chapter `"7"` via localized scrim while keeping exact `PRINT_BANDS`.

## Review Focus

1. **Missing media + wrong answer simultaneously in any of the 5 exercise kinds:** `evaluateGradeGuardChain` must return `unavailable_media` (never `incorrect`), and empty ungraded/open/write/check items must be omitted (`null`), never emitted as `unanswered` or `draft`.
2. **Books 1–6 `.eb-notebook-surface` spiral-binding chrome & `right-col` behavior:** `koreanGeneralSeriesKit` must keep `.eb-notebook-surface` in `notebookWriteStrategy` and render Books 2–3 `right-col` blocks sequentially via `stackedPageLayout`.
3. **TOPIK `splitAsidePageLayout` multi-question continuation vs standalone `해설`:** second `right-col` aside in a continuous run hides duplicate `해설` pill and joins the dashed border, while a standalone non-`right-col` `해설` (`tr-b09-haeseol`) keeps its pill, and a trailing non-`right-col` block breaks back to full width.
4. **TOPIK `wongojiWriteStrategy` Korean IME & newline counting:** `surface === 'notebook'` renders one real `<textarea>` synced with the 20-cell grid (never 200 inputs), `surface === 'default'` renders a plain white `<textarea>`, and `countChars` strips `\r` and all `\n` while Enter advances the visual grid row.
5. **Lazy webfont isolation:** importing `@fontsource/noto-serif-kr` inside `volumes/topik/topik-2-recipe/index.ts` must emit into `ebook-vol-font-noto-serif-kr` (ignored by Workbox precache) and must pass `packages/ebook-templates` typecheck/vitest and `apps/web` `unused-deps.mjs`.

---

## File Structure

- Create: `packages/ebook-templates/src/core/kit/builder.ts` (`defineEbookKit`, `extendEbookKit`)
- Create: `packages/ebook-templates/src/core/strategies/contracts.ts` (5 Strategy interfaces + `EbookStrategies`)
- Create: `packages/ebook-templates/src/core/strategies/aside-context.tsx` (`AsideContinuationContext`, `useAsideContinuation`)
- Create: `packages/ebook-templates/src/core/strategies/page-layout.tsx` (`stackedPageLayout`, `createSplitAsidePageLayout`)
- Create: `packages/ebook-templates/src/core/strategies/chart-screen.tsx` (`screenChartStrategy`)
- Create: `packages/ebook-templates/src/core/strategies/chart-print.tsx` (`printChartStrategy`)
- Create: `packages/ebook-templates/src/core/strategies/question-textbook.tsx` (`textbookQuestionStrategy`)
- Create: `packages/ebook-templates/src/core/strategies/write-notebook.tsx` (`notebookWriteStrategy`)
- Create: `packages/ebook-templates/src/core/strategies/audio-capsule.tsx` (`capsuleAudioStrategy`)
- Create: `packages/ebook-templates/src/core/strategies/defaults.tsx` (`defaultStrategies`, `readingStrategies`, `textbookStrategies`)
- Create: `packages/ebook-templates/src/core/blocks/exercise-session.ts` (headless state + shared helpers)
- Create: `packages/ebook-templates/src/core/blocks/exercise-fill.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-choice.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-match.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-order.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-write.tsx`
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/question-strategy.tsx` (`examPaperQuestionStrategy`)
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/write-strategy.tsx` (`wongojiWriteStrategy`, `countWongojiChars`)
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/audio-strategy.tsx` (`headphoneAudioStrategy`)
- Modify: `packages/ebook-templates/src/core/schema/document.ts` (add `'quaternary'` to `CHAPTER_ACCENTS`)
- Modify: `packages/ebook-templates/src/core/schema/grading.ts` (`evaluateGradeGuardChain`)
- Modify: `packages/ebook-templates/src/core/schema/index.ts` (export `evaluateGradeGuardChain`, `GradeGuardInput`)
- Modify: `packages/ebook-templates/src/core/kit/contract.ts`, `context.tsx`, `reading/index.tsx`
- Modify: `packages/ebook-templates/src/core/renderer/ebook-chapter-renderer.tsx`, `index.ts`
- Modify: `packages/ebook-templates/src/core/blocks/chart-block.tsx`, `chart-marks.tsx`, `content-blocks.tsx`, `exercise-blocks.tsx`, `exercise-set.tsx`, `audio-trigger.tsx`
- Modify: `packages/ebook-templates/src/series/korean-general/kit.tsx`
- Modify: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/{index.ts,manifest.ts,model/tokens.ts,styles/palette.css,kit/kit.tsx,kit/ornaments.tsx,kit/recipe-notes.tsx,kit/recipe.css}`
- Modify: `packages/ebook-templates/package.json`, `apps/web/vite.config.ts`
- Modify: `packages/ebook-templates/tests/architecture-guard.test.ts`, `tests/support/palette.ts`, `tests/topik-recipe-kit.test.tsx`, `tests/topik-recipe-print.test.tsx`
- Create tests: `tests/core-regression-baseline.test.tsx`, `tests/core-kit-builder.test.tsx`, `tests/grading-guard-chain.test.ts`, `tests/core-strategies.test.tsx`

---

### Task 1: Baseline Regression Suite for Books 1–6 & Fallback (`TEST-01`)

**Files:**
- Create: `packages/ebook-templates/tests/core-regression-baseline.test.tsx`

**Interfaces:**
- Consumes: `EbookChapterRenderer`, `fallbackReadingKit`, `loadVolumeDefinition` (`korean-general/book-1`, `book-3`, `book-5`), `KOREAN_GENERAL_BOOK1_UNIT1_DOCUMENT`
- Produces: Locked regression assertions for `.eb-notebook-surface`, `.eb-memo-card`, `.eb-glossary-surface`, `.eb-artifact-banner`, `right-col` sequential rendering in `korean-general`, `BookAudioCapsule`, and `fallbackReadingKit`

- [ ] **Step 1: Write `tests/core-regression-baseline.test.tsx`** asserting exact DOM classes, `data-*` attributes, sequential `right-col` order, chart screen rendering, notebook write area, and `fallbackReadingKit` rendering.
- [ ] **Step 2: Run baseline test**
  Run: `pnpm.cmd --filter @memox/ebook-templates exec vitest run tests/core-regression-baseline.test.tsx`
  Expected: PASS on current code (locks baseline before any Core edit).
- [ ] **Step 3: Commit baseline test**

---

### Task 2: `defineEbookKit`, `core/strategies/` Contracts, `quaternary` Accent & Grading Guard Chain (`TEST-02`, `TEST-03`, `IMPL-01`)

**Files:**
- Create: `packages/ebook-templates/tests/core-kit-builder.test.tsx`
- Create: `packages/ebook-templates/tests/grading-guard-chain.test.ts`
- Create: `packages/ebook-templates/src/core/strategies/contracts.ts`
- Create: `packages/ebook-templates/src/core/strategies/aside-context.tsx`
- Create: `packages/ebook-templates/src/core/kit/builder.ts`
- Modify: `packages/ebook-templates/src/core/schema/document.ts`
- Modify: `packages/ebook-templates/src/core/schema/grading.ts`
- Modify: `packages/ebook-templates/src/core/schema/index.ts`
- Modify: `packages/ebook-templates/src/core/kit/contract.ts`
- Modify: `packages/ebook-templates/src/core/kit/context.tsx`
- Modify: `packages/ebook-templates/src/core/renderer/index.ts`

**Interfaces:**
- Produces:
  - `defineEbookKit(input: EbookKitInput): EbookTemplateKit` (frozen)
  - `extendEbookKit(base: EbookTemplateKit, overrides: EbookKitOverrides): EbookTemplateKit` (frozen)
  - `EbookStrategies`, `PageLayoutStrategy`, `ChartRenderStrategy`, `QuestionPresentationStrategy`, `WriteSurfaceStrategy`, `AudioTriggerStrategy`
  - `AsideContinuationProvider`, `useAsideContinuation()`
  - `CHAPTER_ACCENTS = ['primary', 'secondary', 'tertiary', 'quaternary'] as const`
  - `evaluateGradeGuardChain(input: GradeGuardInput): EbookItemGradeResult | null`

- [ ] **Step 1: Write RED tests** in `tests/core-kit-builder.test.tsx` (builder freeze, extend override isolation, `quaternary` schema acceptance) and `tests/grading-guard-chain.test.ts` (all 5 guard priorities, missing media beating wrong answer on all 5 exercise kinds, empty ungraded omitted).
- [ ] **Step 2: Run RED tests**
  Run: `pnpm.cmd --filter @memox/ebook-templates exec vitest run tests/core-kit-builder.test.tsx tests/grading-guard-chain.test.ts`
  Expected: FAIL (modules/exports missing).
- [ ] **Step 3: Implement** `core/strategies/contracts.ts`, `aside-context.tsx`, `core/kit/builder.ts`, add `'quaternary'` to `document.ts`, refactor `grading.ts` through `evaluateGradeGuardChain` preserving exact existing behavior, update `contract.ts`, `context.tsx`, and `renderer/index.ts`.
- [ ] **Step 4: Verify GREEN**
  Run: `pnpm.cmd --filter @memox/ebook-templates test`
  Expected: PASS (all existing + new tests green).
- [ ] **Step 5: Commit Task 2**

---

### Task 3: `PageLayoutStrategy` & `ChartRenderStrategy` + Split `chart-block.tsx` (`TEST-04a/b`, `IMPL-02`, `IMPL-03`)

**Files:**
- Create: `packages/ebook-templates/tests/core-strategies-layout-chart.test.tsx`
- Create: `packages/ebook-templates/src/core/strategies/page-layout.tsx`
- Create: `packages/ebook-templates/src/core/strategies/chart-screen.tsx`
- Create: `packages/ebook-templates/src/core/strategies/chart-print.tsx`
- Modify: `packages/ebook-templates/src/core/renderer/ebook-chapter-renderer.tsx`
- Modify: `packages/ebook-templates/src/core/blocks/chart-block.tsx` (`<= 300` lines)
- Modify: `packages/ebook-templates/src/core/blocks/chart-marks.tsx` (remove `usePrintCharts()`)
- Modify: `packages/ebook-templates/src/core/blocks/content-blocks.tsx` (separate `subtitle` and `translation` props on `ChapterHeader` & `SectionHeading`)

**Interfaces:**
- Produces:
  - `stackedPageLayout: PageLayoutStrategy`
  - `createSplitAsidePageLayout(options?: { gridClassName?: string }): PageLayoutStrategy`
  - `screenChartStrategy: ChartRenderStrategy`
  - `printChartStrategy: ChartRenderStrategy`
  - `PageFrame` receives `pageIndex`, `pageCount`
  - `ChapterHeader` & `SectionHeading` receive separate `subtitle` and `translation`

- [ ] **Step 1: Write RED tests** in `tests/core-strategies-layout-chart.test.tsx` covering: `stackedPageLayout` order, `createSplitAsidePageLayout` row-pairing + `AsideContinuationContext` (`isContinuation=false` on first, `true` on second in run, trailing non-`right-col` full-width), `PageFrame` `pageIndex`/`pageCount`, `screenChartStrategy` vs `printChartStrategy` marks/unit/pie labels, and `ChapterHeader`/`SectionHeading` `subtitle` vs `translation`.
- [ ] **Step 2: Run RED tests**
  Run: `pnpm.cmd --filter @memox/ebook-templates exec vitest run tests/core-strategies-layout-chart.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement** `page-layout.tsx`, `chart-screen.tsx`, `chart-print.tsx`; wire `ebook-chapter-renderer.tsx`, `chart-block.tsx`, `chart-marks.tsx`, `content-blocks.tsx`; keep every file `<= 300` lines.
- [ ] **Step 4: Verify GREEN**
  Run: `pnpm.cmd --filter @memox/ebook-templates test`
  Expected: PASS.
- [ ] **Step 5: Commit Task 3**

---

### Task 4: `QuestionPresentationStrategy`, `WriteSurfaceStrategy`, `AudioTriggerStrategy` & Split `exercise-blocks.tsx` (`TEST-04c/d/e`, `IMPL-04`, `IMPL-05`, `IMPL-06` core)

**Files:**
- Create: `packages/ebook-templates/tests/core-strategies-exercise.test.tsx`
- Create: `packages/ebook-templates/src/core/strategies/question-textbook.tsx`
- Create: `packages/ebook-templates/src/core/strategies/write-notebook.tsx`
- Create: `packages/ebook-templates/src/core/strategies/audio-capsule.tsx`
- Create: `packages/ebook-templates/src/core/strategies/defaults.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-session.ts`
- Create: `packages/ebook-templates/src/core/blocks/exercise-fill.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-choice.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-match.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-order.tsx`
- Create: `packages/ebook-templates/src/core/blocks/exercise-write.tsx`
- Modify: `packages/ebook-templates/src/core/blocks/exercise-blocks.tsx` (`<= 300` lines)
- Modify: `packages/ebook-templates/src/core/blocks/exercise-set.tsx` (delegate outer prompt to `strategies.question.BlockPrompt`)
- Modify: `packages/ebook-templates/src/core/blocks/audio-trigger.tsx` (delegate to `strategies.audioTrigger.Render`)

**Interfaces:**
- Produces:
  - `textbookQuestionStrategy`, `notebookWriteStrategy`, `capsuleAudioStrategy`
  - `defaultStrategies`, `readingStrategies`, `textbookStrategies`
  - Split exercise block components, each `<= 300` lines

- [ ] **Step 1: Write RED tests** in `tests/core-strategies-exercise.test.tsx` exercising custom `QuestionPresentationStrategy` (`BlockPrompt`, `ItemFrame` with `cueChips`/`translationSource`, `ChoiceOption`, `VisualOptionCard`), custom `WriteSurfaceStrategy` (`Container`, `Input`, custom `countChars` wired into `BookWriteCounter`), and custom `AudioTriggerStrategy` (status/transcript/click wiring).
- [ ] **Step 2: Run RED tests**
  Run: `pnpm.cmd --filter @memox/ebook-templates exec vitest run tests/core-strategies-exercise.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Implement** `question-textbook.tsx`, `write-notebook.tsx`, `audio-capsule.tsx`, `defaults.tsx`, and split `exercise-blocks.tsx` cleanly into `exercise-session.ts` + `exercise-{fill,choice,match,order,write}.tsx` (each `<= 300` lines) + wire `audio-trigger.tsx` and `exercise-set.tsx`.
- [ ] **Step 4: Verify GREEN & line-count cap**
  Run: `pnpm.cmd --filter @memox/ebook-templates test`
  Expected: PASS (0 regressions in all 677+ tests).
- [ ] **Step 5: Commit Task 4**

---

### Task 5: Explicit Adoption Across 100% of Kits + TOPIK II Print Upgrades + Lazy Webfont + Guard (`IMPL-06` webfont, `IMPL-07`)

**Files:**
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/question-strategy.tsx`
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/write-strategy.tsx`
- Create: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/kit/audio-strategy.tsx`
- Create: `packages/ebook-templates/tests/topik-recipe-strategies.test.tsx`
- Modify: `packages/ebook-templates/package.json` (add `@fontsource/noto-serif-kr`)
- Modify: `apps/web/vite.config.ts` (`OPTIONAL_FONT_FILES`, `ebook-vol-font-noto-serif-kr` chunk group, `interface-fonts` `maxEntries: 160`)
- Modify: `packages/ebook-templates/src/core/kit/reading/index.tsx` (`defineEbookKit` + `readingStrategies`)
- Modify: `packages/ebook-templates/src/series/korean-general/kit.tsx` (`defineEbookKit` + `koreanGeneralStrategies`; render `subtitle ?? translation` unchanged)
- Modify: `packages/ebook-templates/src/volumes/topik/topik-2-recipe/{index.ts,manifest.ts,model/tokens.ts,styles/palette.css,kit/kit.tsx,kit/ornaments.tsx,kit/recipe-notes.tsx,kit/recipe.css}`
- Modify: `packages/ebook-templates/tests/support/palette.ts`, `tests/topik-recipe-kit.test.tsx`, `tests/topik-recipe-print.test.tsx`, `tests/architecture-guard.test.ts`

**Interfaces:**
- Consumes: `defineEbookKit`, `createSplitAsidePageLayout`, `printChartStrategy`, `useAsideContinuation`
- Produces:
  - 100% of kits (`fallbackReadingKit`, `koreanGeneralSeriesKit`, `topikRecipeKit`) explicitly built with `defineEbookKit` and 5 strategies
  - Removal of `asideColumn` and `chartStyle` flags from `EbookTemplateKit`
  - Print-accurate `topik/topik-2-recipe`: physical page spine/edge shadow per `side`, hanji band rounded-right + top margin + scrim behind thin white `"7"` (no 6px stroke), `YesangTab` square corners, `exam-cover` white paper + charcoal box, `translation` outside ornament, `Be Vietnam Pro` before `Noto Sans KR`, lazy `@fontsource/noto-serif-kr`, serif removed from `RecipeCard`, 6급 `quaternary` tokens, 2-tier page rhythm, `examPaperQuestionStrategy` (hanging-indent, 2×2, `①②③④` outside frame), `wongojiWriteStrategy` (IME-safe 1-textarea 20-cell grid for `notebook`, clean white textarea for `default`, `\n`-free `countWongojiChars`), `headphoneAudioStrategy` (`>= 44 px`), zero `:has(> div` hacks in `recipe.css`
  - Updated `architecture-guard.test.ts` enforcing all 4 new rules

- [ ] **Step 1: Write RED tests** in `tests/topik-recipe-strategies.test.tsx` (100% kit explicit strategies, `quaternary` 6급 WCAG AA, `wongojiWriteStrategy` IME textarea + 20-cell grid + `countWongojiChars`, `headphoneAudioStrategy` 44px + transcript, `examPaperQuestionStrategy` hanging-indent + `①②③④` outside frame + 2×2, `splitAsidePageLayout` single continuous `해설` pill, `translation` rendered outside ornament, zero `:has(> div` in `recipe.css`, zero `asideColumn`/`chartStyle` on `EbookTemplateKit`).
- [ ] **Step 2: Run RED tests**
  Run: `pnpm.cmd --filter @memox/ebook-templates exec vitest run tests/topik-recipe-strategies.test.tsx`
  Expected: FAIL.
- [ ] **Step 3: Install `@fontsource/noto-serif-kr`** in `packages/ebook-templates/package.json` and update `apps/web/vite.config.ts`.
- [ ] **Step 4: Implement** TOPIK strategies, kit/CSS/palette upgrades, `koreanGeneralSeriesKit` + `fallbackReadingKit` `defineEbookKit` adoption, remove `asideColumn`/`chartStyle` from `contract.ts`, and enable all 4 rules in `architecture-guard.test.ts`.
- [ ] **Step 5: Verify GREEN**
  Run: `pnpm.cmd --filter @memox/ebook-templates run check`
  Expected: `typecheck`, `lint`, and all Vitest tests PASS with 0 errors.
- [ ] **Step 6: Commit Task 5**

---

### Task 6: Verification, Docs Sync & Adversarial Codex Review (`VER-01..03`)

**Files:**
- Modify: `docs/product/features/ebooks/architecture.md` (document Core v2 `strategies`, `defineEbookKit`, Grading Guard Chain, lazy volume webfont)
- Modify: `docs/plans/ebook-core-architecture-wbs.md` (mark completed WPs with evidence)
- Modify: `docs/architecture/decisions/0011-ebook-core-factory-and-strategy.md` (status → Đã triển khai)

- [ ] **Step 1: Verify `apps/web` build + Workbox lazy font chunk isolation**
  Run: `pnpm.cmd --filter @memox/web build`
  Expected: exit 0; `dist/assets/ebook-vol-font-noto-serif-kr-*.css` exists and `dist/sw.js` does NOT precache `noto-serif-kr` `.woff2` or `ebook-vol-*`.
- [ ] **Step 2: Verify `pnpm.cmd gate --base origin/main`**
  Run: `pnpm.cmd gate --base origin/main`
  Expected: exit 0, all affected steps PASS (note: e2e is disabled per `AGENTS.md`).
- [ ] **Step 3: Update docs & commit**
- [ ] **Step 4: Dispatch adversarial Codex review via Orca orchestration** (`orca skills get orchestration`), evaluate all Critical/Important findings, fix any real issues via TDD RED→GREEN, re-run verification, and report final evidence to the owner.

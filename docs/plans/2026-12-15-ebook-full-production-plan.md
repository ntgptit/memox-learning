# Ebook Full Production & Chapter-by-Chapter Rollout Plan (*Tiếng Hàn tổng hợp Sơ cấp 1*)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the full production Ebook subsystem (Schema & Kit v1, Database/RLS/RPC/PowerSync, Learner Reader, Admin Studio with plug-and-play Audio Track Manager, and unified Codex CLI 2.5D artwork pipeline) and roll out *Tiếng Hàn tổng hợp Sơ cấp 1* (`korean-general/book-1`, 378 PDF pages: Hangeul Intro + Units 01–15) chapter-by-chapter with zero hardcoded Vietnamese and zero code changes when attaching audio later.

**Architecture:** Four-layer composition (`@memox/ebook-templates` Core → Series → Volume → Chapter) backed by immutable `ebook_chapter_revisions` + per-language `ebook_chapter_translation_revisions` in PostgreSQL/PowerSync and R2 media managed via EB12. Audio cues reference stable logical track keys (`ebook_audio_tracks`) decoupled from immutable chapter JSON so missing tracks trigger a graceful learner toast without failing grading, and attaching MP3s in Admin later requires zero JSON edits or code redeploys. Book-wide 2.5D artwork is generated in unified style-locked batches via Codex CLI + OpenAI Image Gen 2 from a single Style Bible and Cast Table, while country flags, ID/business cards, spiral notebooks, and page ornaments use pure CSS/SVG.

**Tech Stack:** TypeScript, React 19, TanStack Router, Tailwind CSS + shadcn (`apps/web/src/components/ui`), Zod, Vitest, Supabase PostgreSQL (migrations + `supabase/schemas` + `pnpm test:db`), PowerSync SQLite (`powersync/sync-config.yaml`), Cloudflare R2 Edge Function (`media`), Python + Codex CLI (`codex-cli` + OpenAI Image Gen 2 + `tools/art-check/check_art.py`).

**Spec:**
- [`docs/product/features/ebooks/README.md`](../product/features/ebooks/README.md) (index of all 7 design docs: `vision-and-approaches.md`, `architecture.md`, `content-schema.md`, `data-and-sync.md`, `production-pipeline.md`, `roadmap-and-risks.md`, `thth-so-cap-1-macro-audit.md`)
- [`docs/plans/ebook-wbs.md`](ebook-wbs.md) (`WBS-EBK-PRD-01..05`, `WBS-EBK-VOL1-01..03`)

## Global Constraints

- **Zero hardcoded Vietnamese (strict i18n):** No Vietnamese strings in `packages/ebook-templates/src/` or `apps/web/src/features/ebooks/` (all UI chrome uses `host.t(...)` / `useT()`); no Vietnamese prose inside `EbookChapterDocument` (`document_json`) — `document_json` stores ONLY source-language Korean (`ko`) and semantic IDs, while every localized heading subtitle, grammar explanation, exercise instruction, cultural essay, vocabulary meaning, and sentence translation lives in `ebook_chapter_translation_revisions` keyed by `language_id` (`vi`, `en`, etc.).
- **English code identifiers only:** All variable, function, hook, type, file, SQL, RPC, and `templateKey` identifiers use idiomatic English (`korean-general/book-1`, `ebook_audio_tracks`, `fc_ebooks_*`).
- **No comments in `apps/web/src` (ADR 0010 / `SC49`):** Zero inline or block comments in `.ts`, `.tsx`, `.css` under `apps/web/src` (only functional `KEEP` directives allowed). Max 300 lines of logic per source file (`L1`).
- **No SQL in TypeScript under `features/`:** Every PowerSync query in `apps/web/src/features/ebooks/data/` lives in `data/sql/*.sql` loaded via `statements.ts`.
- **No copyrighted textbook text or images in git (EB8):** Git stores only schema, renderer, kit components, CSS/SVG frames, structural specifications, Style Bible prompts, and self-authored test fixtures. Real textbook JSON, translation JSON, and generated WebP/audio assets are imported via Admin / R2 pipeline (never committed to git).
- **Audio pending behavior:** Every audio cue uses a logical `trackKey` resolved via `ebook_audio_tracks`. When `media_asset_id` is `null`, clicking Listen shows a localized toast warning ("audio is being added") and never throws or marks listening items wrong (`unavailable_media`). Attaching MP3s in Admin later requires zero code or chapter-JSON edits.
- **Unified book artwork style:** Every 2.5D raster illustration across the entire book follows one shared `Style Bible` + `Cast Table` generated in coordinated batches via Codex CLI / OpenAI Image Gen 2, checked by `tools/art-check/check_art.py`, with zero text/numbers baked into AI images.
- **Registry & Verification:** Register every new screen/state/action in `docs/screens/*.yaml` and `docs/qa/` BEFORE coding. E2E (Playwright) is disabled; verify UI with `pnpm verify:site --route <r> --final yes` and final merge with `pnpm gate --jobs 2` + `pnpm test:db`.

## Review Focus

1. **Hardcoded Vietnamese leak into `document_json` or Volume Kit:** An editor or script accidentally leaves Vietnamese text in `document_json` (e.g., `BÀI`, `<Mẫu>`, Vietnamese exercise prompts, or culture paragraphs), breaking future English/Japanese translation packs → pinned by `detectSourceLanguageDrift()` validator test in Task 1 and `kit` i18n test in Task 2.
2. **Audio pending vs attached transition without chapter republish:** Learner clicks Listen when `ebook_audio_tracks.media_asset_id` is `null` → must show localized toast, keep UI interactive, and mark ungradable listening items `unavailable_media` instead of `incorrect`; when Admin later binds an MP3 to `trackKey`, the exact same published `revision_id` immediately plays audio without re-importing JSON → pinned by Task 1, Task 4, Task 6, and Task 7 tests.
3. **Offline revision skew (`r1 → r2 → r3`) & multi-device out-of-order upload:** Learner submits answers from `r1` after Admin publishes typo fix `r2` (`exerciseVersion = 1`) and answer change `r3` (`exerciseVersion = 2`) → `r1` answer stays valid on `r2`, never overwrites `r3`, and flags `outdated` on `r3` → pinned by Task 3 SQL test and Task 5 PowerSync merge test.
4. **Access & parent-chain revocation in PowerSync (`ebook_content`):** Unpublishing a series, unpublishing a book, or unpublishing a translation language must immediately stop syncing its chapters/translations via PowerSync without leaking draft JSON or restricted `access_mode` books → pinned by Task 3 RLS SQL tests and Task 5 sync-config contract test.
5. **Cross-chapter artwork style drift & duplicate asset bloat:** Generating images ad-hoc per page causes character faces/lighting to drift and duplicates occupation/flag assets used on pages 32, 33, 39, 40, 42, 43, 44, 45, 46 → pinned by Task 8 Master Asset Manifest deduplication check + `tools/art-check/check_art.py` + contact-sheet audit before R2 upload.

---

## Book Structural Audit Summary (*Tiếng Hàn tổng hợp Sơ cấp 1* — 378 PDF pages)

### Full Book Chapter Map & Three-Cluster Palette

| Wave / Unit | Book Pages | Count | Cluster Palette (`data-chapter-accent`) | Audio Tracks |
|---|---|---|---|---|
| **Intro: Hangeul** (`unit-00`) | 19–30 | 12 | `primary` (Apricot Orange `#F39247` / `#DF6621`) | `cd1-track-01`..`04` |
| **Bài 01 — 소개** (`unit-01`) | 31–50 | 20 | `primary` (Apricot Orange) | `cd1-track-05`..`13` |
| **Bài 02 — 학교** (`unit-02`) | 51–70 | 20 | `primary` (Apricot Orange) | Track range per p.51–70 |
| **Bài 03 — 일상생활** (`unit-03`) | 71–90 | 20 | `primary` (Apricot Orange) | Track range per p.71–90 |
| **Bài 04 — 날짜와 요일** (`unit-04`) | 91–110 | 20 | `primary` (Apricot Orange) | Track range per p.91–110 |
| **Bài 05 — 하루 일과** (`unit-05`) | 111–130 | 20 | `primary` (Apricot Orange) | Track range per p.111–130 |
| **Bài 06 — 주말** (`unit-06`) | 131–150 | 20 | `secondary` (Emerald Teal `#58B8B4` / `#138480`) | Track range per p.131–150 |
| **Bài 07 — 물건 사기 (1)** (`unit-07`) | 151–170 | 20 | `secondary` (Emerald Teal) | Track range per p.151–170 |
| **Bài 08 — 음식** (`unit-08`) | 171–190 | 20 | `secondary` (Emerald Teal) | Track range per p.171–190 |
| **Bài 09 — 집** (`unit-09`) | 191–210 | 20 | `secondary` (Emerald Teal) | Track range per p.191–210 |
| **Bài 10 — 가족** (`unit-10`) | 211–230 | 20 | `secondary` (Emerald Teal) | Track range per p.211–230 |
| **Bài 11 — 날씨** (`unit-11`) | 231–250 | 20 | `tertiary` (Periwinkle Slate `#9AA5D4` / `#4F62A8`) | Track range per p.231–250 |
| **Bài 12 — 전화 (1)** (`unit-12`) | 251–270 | 20 | `tertiary` (Periwinkle Slate) | Track range per p.251–270 |
| **Bài 13 — 생일** (`unit-13`) | 271–290 | 20 | `tertiary` (Periwinkle Slate) | Track range per p.271–290 |
| **Bài 14 — 취미** (`unit-14`) | 291–310 | 20 | `tertiary` (Periwinkle Slate) | Track range per p.291–310 |
| **Bài 15 — 교통 (1)** (`unit-15`) | 311–331 | 21 | `tertiary` (Periwinkle Slate) | Track range per p.311–331 |
| **Appendices** (source data) | 332–378 | 47 | Listening scripts (332–345) → `transcriptFallback`; Answer keys (346–365) → exercise keys; Master glossary (366–378) | — |

### Unit 01 Page-by-Page Structural & Media Blueprint (Pages 31–50)

| Page | `pageKind` | Exact Component & Block Mapping | Asset Reuse / New Slots | Audio Slot |
|---|---|---|---|---|
| 31 | `chapter-opener` | `section-heading` (`level: 1`, `badge: '01'`), `illustration` (dual-panel greeting scene), `goal-list` / `page-note` (4 localized rows via `translations_json`) | New: `b1-u01-hero-greeting` | — |
| 32 | `vocab-page` | `section-heading` (`기본 어휘`), subheading (`나라`), 4×4 `vocab-grid` (16 countries) | 16 pure SVG vector flags (`flag:kr`..`flag:ru`) | — |
| 33 | `vocab-page` | Subheading (`직업`) + 4×3 `vocab-grid` (10 occupations with `assetId`), subheading (`인사말`) + 2×3 `vocab-grid` (6 greetings) | New: 10 reusable occupation 2.5D cards (`b1-occ-*`) | — |
| 34 | `grammar-page` | `section-heading` (`기본 문법`), 3× `grammar-box` (`입니다`, `입니까`, `은/는`; explanations & translations via `translations_json`) | — | — |
| 35 | `speaking-page` | `section-heading` (`말하기`), `StepSubBar` (`1`), Ex.1: 3-item text→image `exercise-match`, Ex.2: `speaking-drill` (`<Mẫu>` + 6 flag+avatar cards) | New: `b1-u01-greet-a/b/c` + 7 Cast avatars (`b1-cast-*`) | — |
| 36 | `speaking-page` | `StepSubBar` (`2`), 3× `speaking-drill` (`<Mẫu>` + 4 prompt chips) each paired with `page-note` (`tone: 'tip'`) | New: `b1-u01-intro-trio` | — |
| 37 | `speaking-page` | Ex.2: `illustration` (music room) + `speaking-drill` with strikethrough cue table (`~~X~~ / Y`) + 2 drill cue tables | New: `b1-u01-music-room` | — |
| 38 | `speaking-page` | `StepSubBar` (`3`), `illustration` (campus greeting) + `speaking-drill` with taped memo cue cards (1 sample + 4 drills) | New: `b1-u01-campus-trio` | — |
| 39 | `listening-page` | `section-heading` (`듣기`), `StepSubBar` (`1`), Ex.1: 5-picture numbering `exercise-fill`, Ex.2: 6-item `ⓐ/ⓑ` picture `exercise-choice` | Ex.1 reuses 5 `b1-occ-*`; Ex.2 uses 12 compact Cast+Job/Flag sprites | `cd1-track-05`, `cd1-track-06` |
| 40 | `listening-page` | `StepSubBar` (`2`), Ex.1: 4 O/X `exercise-choice`, Ex.2: 2× (2→3) name-to-picture `exercise-match` | Reuses Cast+Occupation sprites | `cd1-track-07`, `cd1-track-08` |
| 41 | `listening-page` | `StepSubBar` (`3`), Ex.1: 2 multi-blank **dialogue cloze** `exercise-fill` (`(1)` 6 blanks, `(2)` 8 blanks), Ex.2: 2 3-option `exercise-choice` | — | `cd1-track-09`, `cd1-track-10` |
| 42 | `reading-page` | `section-heading` (`읽기`), `StepSubBar` (`1`), Ex.1: 5-item sentence→picture `exercise-match`, Ex.2: 2 `artifact-card` (Student ID + Business card) + 4 O/X `exercise-choice` | Reuses Cast sprites; ID & Business cards rendered in pure HTML/CSS | — |
| 43 | `reading-page` | `StepSubBar` (`2`), 3 avatar-prefixed `reading-passage` cards, Ex.1: 3 O/X `exercise-choice`, Ex.2: 3×3 fillable `exercise-table` (`이름/국적/직업`) | Reuses 3 Cast avatars | — |
| 44 | `reading-page` | `StepSubBar` (`3`), 3 `artifact-card` (`variant: 'blog'`) with Cast avatars + 5 `네/아니요` `exercise-choice` | Reuses 3 Cast avatars | — |
| 45 | `writing-page` | `section-heading` (`쓰기`), `StepSubBar` (`1`), Ex.1: 2×5 visual write-in `exercise-fill` (5 flags + 5 jobs), Ex.2: 5 sentence-build `exercise-fill` | **0 new assets** (100% reuse from p.32 & p.33) | — |
| 46 | `writing-page` | `StepSubBar` (`2`), Ex.1: 4 translation-to-Korean `exercise-fill` (prompts from `translations_json`), Ex.2: 2-line guided `exercise-write`, Ex.3: profile `cue-table` + avatar + 3-blank paragraph cloze | Reuses 1 Cast avatar | — |
| 47 | `writing-page` | `StepSubBar` (`3`), Ex.1: 3-row fillable planning `exercise-table`, Ex.2: spiral-bound `exercise-write` (`surface: 'notebook'`) | Pure CSS/SVG spiral notebook frame | — |
| 48 | `pronunciation-page` | `section-heading` (`발음`), Ex.1: liaison pairs + `pronunciation-rule-box` custom block (localized rule via `translations_json`), Ex.2: 4 repeat lines, Ex.3: 4-line read-aloud box | — | `cd1-track-11`, `cd1-track-12`, `cd1-track-13` |
| 49 | `culture-page` | `section-heading` (`문화`), `illustration-gallery` (3 greeting scenes), 5-paragraph localized cultural essay (`translations_json`), discussion prompt (`translations_json`) | New: `b1-u01-culture-bow`, `b1-u01-culture-handshake`, `b1-u01-culture-sebae` | — |
| 50 | `glossary-page` | Open-corner 3-column `glossary-box` (22 terms, localized meanings via `translations_json`, tap-to-SRS) | — | — |

---

## File Structure Map

### 1. Template & Schema Package (`packages/ebook-templates/`)
- Modify: `src/core/schema/audio.ts` — add logical `trackKey` (required or alongside optional `assetId`), `label`, `durationMs?`, and keep `[startMs, endMs]` invariant.
- Modify: `src/core/schema/blocks.ts` — add optional `assetId`/`flagCode` on vocab/match/choice/fill items; add `exercise-fill` multi-blank segments (`segments`) & `speaker`; add `exercise-table`, `speaking-drill`, `artifact-card`, `illustration-gallery`; add `tone: 'tip'` on `page-note`; add `surface: 'notebook'` on `exercise-write`; move all display copy keys cleanly to `translationKey` helpers (`prompt`, `explain`, `itemPrompt`, `caption`, `alt`, `ruleText`, `tabLabel`).
- Modify: `src/core/schema/document.ts` — add `chapterAccent?: 'primary' | 'secondary' | 'tertiary'` on `EbookChapterDocument`.
- Create: `src/core/schema/language-purity.ts` — pure validator `findUnexpectedLocalizedText(doc)` detecting Vietnamese diacritics leaked into source-Korean fields of `document_json`.
- Modify: `src/core/host/runtime-host.ts` — add `resolveTrackAudio(trackKey)` / `onAudioUnavailable(cue)` contract and `host.t` keys for all book chrome (`ebook.chapter.badgePrefix`, `ebook.example.defaultLabel`, `ebook.tip.badge`, `ebook.audio.comingSoon`, `ebook.drill.showSample`, `ebook.drill.hideSample`).
- Create: `src/core/blocks/flags.tsx` — crisp pure-SVG flag renderer for standard ISO codes (`kr`, `vn`, `my`, `jp`, `us`, `cn`, `th`, `au`, `mn`, `id`, `ph`, `in`, `gb`, `de`, `fr`, `ru`, extensible).
- Modify: `src/core/blocks/content-blocks.tsx`, `src/core/blocks/exercise-blocks.tsx` — render new blocks, image-backed options, multi-blank dialogue cloze, fillable tables, localized translation lookups with zero hardcoded language strings.
- Modify: `src/volumes/korean-general/book-1/styles/palette.css` — add `[data-chapter-accent="secondary"]` (Emerald Teal) & `[data-chapter-accent="tertiary"]` (Periwinkle Slate) light + dark WCAG-AA palettes, spiral notebook CSS, taped memo card CSS, open-corner glossary CSS, `TIPS` pill-tab CSS.
- Modify: `src/volumes/korean-general/book-1/kit/index.tsx` & `custom-blocks/pronunciation-rule-box.tsx` — remove hardcoded `'BÀI'` (use `host.t('ebook.chapter.badgePrefix')`), localize `pronunciation-rule-box` via `translations_json`, add `HangeulStrokeTable` optional capability for Intro pages 19–30.

### 2. Backend: Database, RLS, RPCs & PowerSync (`supabase/`, `powersync/`)
- Create: `supabase/migrations/20261216090000_create_ebook_tables_and_routines.sql` — Nhóm A (`ebook_series`, `ebooks`, `ebook_translation_languages`, `ebook_deck_links`, `ebook_chapters`, `ebook_chapter_drafts`, `ebook_chapter_revisions`, `ebook_chapter_translation_revisions`, `ebook_sheet_profiles`, `ebook_audio_tracks`), Nhóm B (`user_ebook_library`, `user_ebook_book_progress`, `user_ebook_chapter_progress`, `user_ebook_answers`), publication updates, RLS, EB12 media usage trigger guard (`ebook_chapter_revisions`, `ebooks`, `ebook_series`, `ebook_audio_tracks`), and `fc_ebooks_*` RPCs.
- Create: `supabase/schemas/public/functions/ebooks/fc_ebooks_*.sql` & `supabase/schemas/private/functions/ebooks/*.sql` (per `supabase/AGENTS.md`).
- Modify: `supabase/schemas/private/functions/media/fc_media_list_asset_usages_internal.sql` — register Ebook series/book covers, published revisions, and `ebook_audio_tracks` into EB12 usage reporting & deletion guard.
- Create: `supabase/tests/sql/ebooks-rls-and-publish.test.sql` — positive, negative, concurrency, `candidate_hash`, `exerciseVersion`, `r1→r2→r3`, audio-track attachment, and EB12 deletion-guard SQL tests.
- Modify: `powersync/sync-config.yaml` — add `global_ebook_catalogue`, `ebook_content` (with parent-chain + language-status + `public_authenticated` filter + `ebook_audio_tracks`), and `user_ebooks`.

### 3. Web Frontend: PowerSync, Learner & Admin (`apps/web/src/`)
- Modify: `apps/web/src/infrastructure/powersync/schema.ts`, `read-only-tables.ts`, `upload-plan.ts`, `supabase-connector.ts`, `apps/web/src/infrastructure/supabase/rpc-names.ts`.
- Create: `apps/web/src/features/ebooks/data/sql/*.sql` + `statements.ts` + `ebook-repository.ts` + `ebook-admin-api.ts` + `ebook-audio-api.ts`.
- Create: `apps/web/src/features/ebooks/domain/` (`reading-anchor.ts`, `audio-player.ts`, `chapter-merge.ts`, `ebook-progress.ts`).
- Create: `apps/web/src/features/ebooks/hooks/` (`use-ebook-shelf.ts`, `use-ebook-reader.ts`, `use-ebook-audio.ts`, `use-admin-ebooks.ts`).
- Create/Update: `apps/web/src/features/ebooks/ui/` & `screens/` — Learner Shelf (`/ebooks`), Book Detail (`/ebooks/$ebookId`), Chapter Reader (`/ebooks/$ebookId/chapters/$chapterId`), and Admin Studio (`/admin/ebooks`, `/admin/ebooks/$ebookId`, `/admin/ebooks/$ebookId/chapters/$chapterId`, `/admin/ebooks/$ebookId/audio`).
- Modify: `docs/screens/*.yaml`, `docs/qa/inventory/modules.yaml`, `docs/qa/batches/batches.yaml`, `apps/web/src/l10n/messages/ebooks.ts`, `apps/web/src/l10n/messages/admin-ebooks.ts`.

### 4. Unified Artwork & Content Digitization Pipeline (`tools/ebook-art-gen/`)
- Create: `tools/ebook-art-gen/style-bible.md` — locked 2.5D textbook illustration Style Bible + Cast Table (characters, ages, outfits, palette rules, negative prompts: zero text/letters/watermarks).
- Create: `tools/ebook-art-gen/manifests/korean-general-book-1.yaml` — master deduplicated asset manifest (reusable Cast sprites, Occupation cards, Unit scenes) with deterministic `asset_slot_key`.
- Create: `tools/ebook-art-gen/generate_batch.py` — Codex CLI / OpenAI Image Gen 2 batch runner with character reference conditioning, WebP conversion, `tools/art-check/check_art.py` verification, and HTML/PNG contact-sheet generator for cross-chapter visual consistency sign-off.
- Create: `tools/ebook-art-gen/tests/test_manifest.py` — verifies manifest deduplication, zero forbidden text prompts, valid aspect ratios, and slot-key uniqueness.

---

## Execution Phases & Tasks

### Phase 1 — Schema, i18n Purity & Kit v1 Upgrade (PR 1)

#### Task 1: Schema v1 Full Coverage, Logical Audio Track Keys & Source-Language Purity Guard

**Files:**
- Modify: `packages/ebook-templates/src/core/schema/audio.ts`
- Modify: `packages/ebook-templates/src/core/schema/blocks.ts`
- Modify: `packages/ebook-templates/src/core/schema/document.ts`
- Modify: `packages/ebook-templates/src/core/schema/grading.ts`
- Create: `packages/ebook-templates/src/core/schema/language-purity.ts`
- Modify: `packages/ebook-templates/src/core/schema/index.ts`
- Test: `packages/ebook-templates/tests/schema.test.ts`
- Test: `packages/ebook-templates/tests/grading-and-semantics.test.ts`

**Interfaces:**
- Consumes: existing Zod schemas in `packages/ebook-templates/src/core/schema/`.
- Produces:
  - `ebookAudioCueSchema`: `{ cueId, trackKey, assetId?: string | null, label?: string, startMs?, endMs?, transcriptFallback? }`
  - `ebookChapterDocumentSchema`: adds `chapterAccent?: 'primary' | 'secondary' | 'tertiary'`
  - New/extended block schemas: `exercise-fill` (`segments` multi-blank + `speaker?` + `assetId?` + `flagCode?`), `exercise-table`, `speaking-drill`, `artifact-card`, `illustration-gallery`, `vocab-grid` item `assetId?`/`flagCode?`, `exercise-match` & `exercise-choice` option `assetId?`/`flagCode?`, `page-note` `tone: 'tip'`, `exercise-write` `surface?: 'default' | 'notebook'`
  - `translationKey`: adds `.prompt(blockId)`, `.explain(blockId)`, `.itemPrompt(blockId, itemId)`, `.caption(blockId)`, `.alt(blockId)`, `.customField(blockId, field)`
  - `findUnexpectedLocalizedText(doc: EbookChapterDocument): SourceLanguageIssue[]`
  - `gradeExerciseBlock(block, answers, { availableTrackKeys?, availableMediaAssetIds? })` returning `unavailable_media` when a listening block's `trackKey` has no attached audio yet.

- [ ] **Step 1: Write failing schema, purity, and pending-audio grading tests**

Add tests in `packages/ebook-templates/tests/schema.test.ts` and `packages/ebook-templates/tests/grading-and-semantics.test.ts`:
- `accepts logical trackKey with null assetId and rejects mismatched startMs/endMs`
- `validates chapterAccent, multi-blank exercise-fill, exercise-table, speaking-drill, artifact-card, and illustration-gallery`
- `findUnexpectedLocalizedText flags Vietnamese diacritics inside source-Korean document_json fields while allowing clean Korean and neutral symbols`
- `gradeExerciseBlock marks listening exercise items as unavailable_media when trackKey is not in availableTrackKeys`

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm.cmd --filter @memox/ebook-templates run test`
Expected: FAIL on missing `trackKey`, `findUnexpectedLocalizedText`, and new block kinds.

- [ ] **Step 3: Implement schema extensions, `language-purity.ts`, and `grading.ts` track-availability check**

Update `audio.ts`, `blocks.ts`, `document.ts`, `grading.ts`, create `language-purity.ts`, and export via `schema/index.ts`. Keep `schema/` 100% pure TypeScript + Zod (zero React/DOM imports).

- [ ] **Step 4: Run tests and package checks**

Run: `pnpm.cmd --filter @memox/ebook-templates run typecheck; pnpm.cmd --filter @memox/ebook-templates run lint; pnpm.cmd --filter @memox/ebook-templates run test`
Expected: PASS (all unit tests & dependency guard green).

- [ ] **Step 5: Commit**

```bash
git add packages/ebook-templates/src/core/schema/ packages/ebook-templates/tests/
git commit -m "feat(ebook-templates): extend schema v1 for full textbook pages, logical audio track keys, and i18n purity guard"
```

---

#### Task 2: Zero-Hardcoded-Vietnamese Renderer, Vector Flags, 3-Cluster Palettes & Book 1 Full Kit v1

**Files:**
- Modify: `packages/ebook-templates/src/core/host/runtime-host.ts`
- Create: `packages/ebook-templates/src/core/blocks/flags.tsx`
- Modify: `packages/ebook-templates/src/core/blocks/content-blocks.tsx`
- Modify: `packages/ebook-templates/src/core/blocks/exercise-blocks.tsx`
- Modify: `packages/ebook-templates/src/core/kit/contract.ts`
- Modify: `packages/ebook-templates/src/core/kit/context.tsx`
- Modify: `packages/ebook-templates/src/core/kit/reading/index.tsx`
- Modify: `packages/ebook-templates/src/core/renderer/ebook-chapter-renderer.tsx`
- Modify: `packages/ebook-templates/src/volumes/korean-general/book-1/styles/palette.css`
- Modify: `packages/ebook-templates/src/volumes/korean-general/book-1/kit/index.tsx`
- Modify: `packages/ebook-templates/src/volumes/korean-general/book-1/custom-blocks/pronunciation-rule-box.tsx`
- Test: `packages/ebook-templates/tests/renderer.test.tsx`
- Test: `packages/ebook-templates/tests/volumes.test.tsx`

**Interfaces:**
- Consumes: Task 1 schema types (`EbookChapterDocument`, `EbookAudioCue`, `translationKey`).
- Produces:
  - `EbookRuntimeHost.resolveAudioTrackUrl(trackKey: string): string | null` and `onAudioPending(cue: EbookAudioCue): void`
  - `EbookFlagSvg({ code }: { code: string })` pure SVG flags for all 16 Book 1 countries
  - `EbookChapterRenderer` applying `data-chapter-accent={document.chapterAccent ?? 'primary'}`
  - Zero hardcoded Vietnamese anywhere in `packages/ebook-templates/src/` (verified by automated regex test over `src/`!).

- [ ] **Step 1: Write failing renderer & i18n-zero-Vietnamese guard tests**

Add tests in `packages/ebook-templates/tests/renderer.test.tsx` and `packages/ebook-templates/tests/volumes.test.tsx`:
- `renders ChapterHeader badge prefix via host.t('ebook.chapter.badgePrefix') and zero Vietnamese literals exist in packages/ebook-templates/src`
- `renders flag SVG, image-backed VocabChip, image-backed exercise-match/choice, multi-blank dialogue cloze, fillable exercise-table, speaking-drill, artifact-card, and spiral notebook`
- `invokes host.onAudioPending(cue) when clicking Listen on a cue whose resolveAudioTrackUrl returns null`
- `applies data-chapter-accent="secondary" and "tertiary" on chapter root`

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm.cmd --filter @memox/ebook-templates run test`
Expected: FAIL (hardcoded `'BÀI'` found in `book-1/kit/index.tsx`, missing `onAudioPending` and new blocks).

- [ ] **Step 3: Implement host audio-pending hook, pure SVG flags, new block renderers, 3-cluster WCAG-AA palettes, and Hangeul stroke capability**

- Replace hardcoded `'BÀI'` with `host.t('ebook.chapter.badgePrefix')`.
- Resolve every localized prompt/subtitle/explanation/caption/alt/ruleText through `host.translations[translationKey.*]` (falling back cleanly to `host.t` for chrome labels like `TIPS` or `<Mẫu>`).
- Wire `AudioTrigger`: when `host.resolveAudioTrackUrl(cue.trackKey) === null && !cue.assetId`, render track badge (`CD1 TRACK 05`) + Listen button that calls `host.onAudioPending(cue)`.
- Add `secondary` (Teal) and `tertiary` (Slate-Blue) light/dark tokens in `palette.css` ensuring ≥ 4.5:1 WCAG AA contrast on banners and badges.
- Add `HangeulStrokeTable` optional capability for Intro pages 19–30.

- [ ] **Step 4: Run package checks + web typecheck/lint/tests**

Run: `pnpm.cmd --filter @memox/ebook-templates run typecheck; pnpm.cmd --filter @memox/ebook-templates run lint; pnpm.cmd --filter @memox/ebook-templates run test; pnpm.cmd --filter @memox/web run typecheck`
Expected: PASS.

- [ ] **Step 5: Commit & open PR 1**

```bash
git add packages/ebook-templates/ apps/web/src/features/ebooks/ apps/web/src/l10n/messages/ebooks.ts
git commit -m "feat(ebook-templates): complete kit v1 with zero hardcoded Vietnamese, 3-cluster palettes, and pending-audio hook"
```

---

### Phase 2 — Database, RLS, RPCs, EB12 Media Guard & PowerSync (PR 2)

#### Task 3: PostgreSQL Migration, RLS, `fc_ebooks_*` RPCs, Audio Track Binding & EB12 Guard (`WBS-EBK-PRD-01`)

**Files:**
- Create: `supabase/migrations/20261216090000_create_ebook_tables_and_routines.sql`
- Create: `supabase/schemas/public/functions/ebooks/fc_ebooks_*.sql` (one file per RPC following `supabase/AGENTS.md`):
  - `fc_ebooks_upsert_series.sql`, `fc_ebooks_upsert_book.sql`, `fc_ebooks_set_translation_language.sql`
  - `fc_ebooks_upsert_chapter.sql`, `fc_ebooks_save_chapter_draft.sql`
  - `fc_ebooks_publish_chapter_revision.sql` (atomic `candidate_hash` + `expected_published_revision_id` + `idempotency_key` + asset published check + revision insert + pointer swap)
  - `fc_ebooks_upsert_audio_track_slot.sql` & `fc_ebooks_attach_audio_track_media.sql` (plug-and-play audio attachment without touching chapter revisions!)
  - `fc_ebooks_upsert_library.sql`, `fc_ebooks_upsert_book_progress.sql`, `fc_ebooks_upsert_chapter_progress.sql`, `fc_ebooks_upsert_answer.sql`
- Modify: `supabase/schemas/private/functions/media/fc_media_list_asset_usages_internal.sql`
- Modify: `supabase/tests/sql/support/permission-matrix.expected`
- Modify: `docs/backend-migration/rpc-signatures.json`
- Test: `supabase/tests/sql/ebooks-rls-and-publish.test.sql`

**Interfaces:**
- Consumes: EB12 media tables (`media_assets`, `fc_media_publish_asset`, `fc_media_unpublish_asset`, `fc_media_list_asset_usages_internal`) and `languages`.
- Produces:
  - Tables Nhóm A: `ebook_series`, `ebooks`, `ebook_translation_languages`, `ebook_deck_links`, `ebook_chapters` (with `is_visible` trigger-maintained flag mirroring `story_chapters`), `ebook_chapter_drafts`, `ebook_chapter_revisions`, `ebook_chapter_translation_revisions`, `ebook_sheet_profiles`, `ebook_audio_tracks` (`id = ebook_id || ':' || track_key`, `media_asset_id nullable`, `duration_ms nullable`).
  - Tables Nhóm B: `user_ebook_library`, `user_ebook_book_progress`, `user_ebook_chapter_progress`, `user_ebook_answers` (deterministic `text` `id`, tombstone `deleted_at`, `client_event_at`).
  - DB trigger guard blocking unpublish/delete of any `media_asset` referenced by published `ebook_series`, `ebooks`, `ebook_chapter_revisions`, or `ebook_audio_tracks`.

- [ ] **Step 1: Write SQL test suite `supabase/tests/sql/ebooks-rls-and-publish.test.sql`**

Cover:
1. Learner cannot read `ebook_chapter_drafts` or unpublished revisions/books/languages.
2. Atomic publish succeeds with matching `candidate_hash` & `expected_published_revision_id`, is idempotent on retry with same `idempotency_key`, and aborts when another editor modifies draft text while keeping image list unchanged.
3. Attaching an MP3 via `fc_ebooks_attach_audio_track_media` populates `ebook_audio_tracks.media_asset_id` without creating a new chapter revision, and EB12 guard blocks deleting that media asset.
4. Learner answer upload enforces `auth.uid()`, preserves `r1` answer on `r2` (`exercise_version = 1`), and prevents `r1` late upload from overwriting `r3` (`exercise_version = 2`).

- [ ] **Step 2: Create migration, schema routine files, and EB12 usage integration**

Add tables, indexes, triggers (`is_visible` parent-chain cascade + EB12 media protection), RLS policies, publication additions, and `fc_ebooks_*` RPCs.

- [ ] **Step 3: Run real PostgreSQL test suite**

Run: `pnpm.cmd test:db`
Expected: PASS (all migrations apply cleanly, `ebooks-rls-and-publish.test.sql` + `media-module-management.test.sql` + permission matrix + routine parity green).

- [ ] **Step 4: Commit**

```bash
git add supabase/ docs/backend-migration/rpc-signatures.json
git commit -m "feat(db): add ebook tables, immutable revisions, audio track bindings, EB12 guard, and fc_ebooks RPCs"
```

---

#### Task 4: PowerSync 3-Stream Sync & Offline Write Merge (`WBS-EBK-PRD-02`)

**Files:**
- Modify: `powersync/sync-config.yaml`
- Modify: `apps/web/src/infrastructure/powersync/schema.ts`
- Modify: `apps/web/src/infrastructure/powersync/read-only-tables.ts`
- Modify: `apps/web/src/infrastructure/powersync/upload-plan.ts`
- Modify: `apps/web/src/infrastructure/powersync/supabase-connector.ts`
- Modify: `apps/web/src/infrastructure/supabase/rpc-names.ts`
- Test: `apps/web/src/infrastructure/powersync/schema-parity.contract.test.ts`
- Test: `apps/web/src/infrastructure/powersync/upload-plan.test.ts`
- Test: `apps/web/src/infrastructure/supabase/rpc-names.test.ts`

**Interfaces:**
- Consumes: Task 3 tables & `fc_ebooks_*` RPCs.
- Produces:
  - PowerSync buckets: `global_ebook_catalogue` (auto-subscribed: published series/books/chapters metadata + published translation languages), `ebook_content` (parameterized by `{ebook_id}`: published revisions, published translation revisions, `ebook_sheet_profiles`, and `ebook_audio_tracks` filtered by full parent-chain `is_visible = true` and `access_mode = 'public_authenticated'`), `user_ebooks` (auto-subscribed per `auth.user_id()`).
  - Offline mutation handlers routing `user_ebook_*` writes to `fc_ebooks_upsert_*` with deterministic conflict merge (`completion_pct = max`, `read_at` latest, `answers` scoped by `exercise_version` + `client_event_at`).

- [ ] **Step 1: Add contract & merge unit tests**

Extend `upload-plan.test.ts` for `user_ebook_library`, `user_ebook_book_progress`, `user_ebook_chapter_progress`, and `user_ebook_answers` (including `r1→r2→r3` late sync and delete tombstone), and verify `schema-parity.contract.test.ts` enforces exact column match with `powersync/sync-config.yaml`.

- [ ] **Step 2: Update `powersync/sync-config.yaml` and web PowerSync layer**

Add explicit column `SELECT` queries (never `SELECT *`), register read-only tables, register `fc_ebooks_*` in `rpc-names.ts`, and wire `upload-plan.ts` + `supabase-connector.ts`.

- [ ] **Step 3: Run contract tests & DB parity**

Run: `pnpm.cmd --filter @memox/web exec vitest run src/infrastructure/powersync/ src/infrastructure/supabase/rpc-names.test.ts; pnpm.cmd test:db`
Expected: PASS. *(Note: Owner deploys updated `powersync/sync-config.yaml` to PowerSync Cloud per `AGENTS.md`.)*

- [ ] **Step 4: Commit & open PR 2**

```bash
git add powersync/ apps/web/src/infrastructure/
git commit -m "feat(sync): wire PowerSync 3-stream ebook sync and offline mutation merge"
```

---

### Phase 3 — Learner Production Reader & Admin Ebook Studio (PR 3 & PR 4)

#### Task 5: Screen Registry & Learner Production Screens (`/ebooks`, `/ebooks/$ebookId`, `/ebooks/$ebookId/chapters/$chapterId`) (`WBS-EBK-PRD-03`)

**Files:**
- Modify: `docs/screens/objects.yaml`, `docs/screens/screens.yaml`, `docs/screens/screen-states.yaml`, `docs/screens/actions.yaml`, `docs/screens/route-samples.yaml`
- Modify: `docs/qa/batches/batches.yaml`
- Create: `apps/web/src/features/ebooks/data/sql/*.sql` & `statements.ts` & `ebook-repository.ts`
- Create: `apps/web/src/features/ebooks/domain/reading-anchor.ts` & `ebook-progress.ts`
- Create: `apps/web/src/features/ebooks/hooks/use-ebook-shelf.ts`, `use-ebook-reader.ts`, `use-ebook-audio.ts`
- Create/Update: `apps/web/src/features/ebooks/ui/` (`ebook-shelf-view.tsx`, `ebook-detail-view.tsx`, `ebook-reader-view.tsx`)
- Create/Update: `apps/web/src/features/ebooks/screens/` (`ebook-shelf-screen.tsx`, `ebook-detail-screen.tsx`, `ebook-reader-screen.tsx`)
- Create/Update: `apps/web/src/routes/_app/ebooks.tsx`, `apps/web/src/routes/_app/ebooks/$ebookId/index.tsx`, `apps/web/src/routes/_app/ebooks/$ebookId/chapters/$chapterId.tsx`
- Modify: `apps/web/src/l10n/messages/ebooks.ts`
- Test: `apps/web/src/features/ebooks/domain/reading-anchor.test.ts`
- Test: `apps/web/src/features/ebooks/screens/ebook-reader-screen.test.tsx`

**Interfaces:**
- Consumes: Task 2 `EbookChapterRenderer` & `EbookRuntimeHost`, Task 4 PowerSync SQLite tables, existing `useToast()`, existing `media` `read-urls` batcher (≤ 200 IDs/request), existing personal SRS card-creation hook.
- Produces:
  - Learner Ebook Shelf (`/ebooks`), Book Detail with Chapter TOC & translation language selector (`/ebooks/$ebookId`), and Interactive Chapter Reader (`/ebooks/$ebookId/chapters/$chapterId`).
  - `useEbookAudio(ebookId, tracks)`: resolves `trackKey` from `ebook_audio_tracks`; when `media_asset_id` is `null`, fires `toast.info(t('ebooks.audio.comingSoon'))` (`"Âm thanh phần này đang được bổ sung."` / `"Audio for this section is being added soon."`) without error; when `media_asset_id` is present, fetches signed R2 URL and plays `[startMs, endMs]` slice!
  - Vocab chip tap → bottom sheet / dialog to save word directly into a personal SRS deck.
  - Reading anchor saved to `user_ebook_chapter_progress` (`char_offset` clamp + block fallback on revision update).

- [ ] **Step 1: Update Screen Registry & QA batches BEFORE writing code**

Register `SCR-C-EBOOKS` (shelf), `SCR-C-EBOOK-DETAIL`, `SCR-C-EBOOK-READER`, states, and actions. Regenerate `screen-registry.md` and `docs/_generated/qa/*` and run `python -m ui_inventory validate`.

- [ ] **Step 2: Write failing tests for reading anchor, pending-audio toast, offline answers, and SRS save**

Test in `reading-anchor.test.ts` and `ebook-reader-screen.test.tsx`:
- Clicking Listen when `ebook_audio_tracks.media_asset_id` is `null` displays `t('ebooks.audio.comingSoon')` toast and does NOT call `HTMLAudioElement.play`.
- Clicking Listen when `media_asset_id` is populated requests signed URL and starts playback at `startMs`.
- Checking a listening exercise with missing audio reports `unavailable_media` instead of `incorrect`.
- Removing an anchored block in revision `r2` falls back to previous existing block without crashing.

- [ ] **Step 3: Implement SQL statements, domain logic, hooks, views, screens, and routes**

Keep every file ≤ 300 logic lines (`L1`), zero comments (`SC49`), zero hardcoded Vietnamese, and all controls from `components/ui` + `shared/ui`.

- [ ] **Step 4: Run typecheck, lint, unit tests, and `verify:site --final yes`**

Run: `pnpm.cmd --filter @memox/web run typecheck; pnpm.cmd --filter @memox/web run lint; pnpm.cmd --filter @memox/web exec vitest run src/features/ebooks/; pnpm.cmd verify:site --route /ebooks --final yes`
Expected: PASS (`clean` at 360/1440/1920px × light/dark).

- [ ] **Step 5: Commit & open PR 3**

```bash
git add docs/screens/ docs/qa/ docs/_generated/ apps/web/src/
git commit -m "feat(ebooks): ship learner shelf, book detail, and offline reader with pending-audio toast"
```

---

#### Task 6: Admin Ebook Studio + Plug-and-Play Audio Track Manager (`WBS-EBK-PRD-04`)

**Files:**
- Modify: `docs/screens/*.yaml`, `docs/qa/batches/batches.yaml`
- Create: `apps/web/src/features/ebooks/data/ebook-admin-api.ts`
- Create: `apps/web/src/features/ebooks/hooks/use-admin-ebooks.ts`
- Create: `apps/web/src/features/ebooks/ui/` (`admin-ebooks-list-view.tsx`, `admin-book-detail-view.tsx`, `admin-chapter-editor-view.tsx`, `admin-audio-tracks-view.tsx`)
- Create: `apps/web/src/features/ebooks/screens/` (`admin-ebooks-screen.tsx`, `admin-book-screen.tsx`, `admin-chapter-screen.tsx`, `admin-audio-tracks-screen.tsx`)
- Create: `apps/web/src/routes/_admin/admin/ebooks/index.tsx`, `$ebookId/index.tsx`, `$ebookId/chapters/$chapterId.tsx`, `$ebookId/audio.tsx`
- Modify: `apps/web/src/app/shell/admin-layout.tsx` (add Ebooks nav item)
- Modify: `apps/web/src/l10n/messages/ebooks.ts`
- Test: `apps/web/src/features/ebooks/screens/admin-chapter-screen.test.tsx`
- Test: `apps/web/src/features/ebooks/screens/admin-audio-tracks-screen.test.tsx`

**Interfaces:**
- Consumes: Task 1 Zod + `diff-semantics` + `findUnexpectedLocalizedText`, Task 3 `fc_ebooks_*` RPCs, EB12 `useMediaUpload` (`module: 'ebooks'`, `entityType: 'ebook_chapter' | 'ebook'`).
- Produces:
  - `/admin/ebooks`: Series & Books CRUD.
  - `/admin/ebooks/$ebookId`: Chapters list, translation languages (`vi`, `en`, ...), deck links, and quick link to **Audio Track Manager**.
  - `/admin/ebooks/$ebookId/chapters/$chapterId`: Import/paste Korean `document_json` + per-language `translations_json` with live Zod validation, **zero-Vietnamese-in-source warning**, `exerciseVersion` diff check, chapter media uploader (EB12 context), live Admin Preview (with signed draft URL refresh), and atomic `candidate_hash` Publish!
  - `/admin/ebooks/$ebookId/audio` (**Plug-and-Play Audio Track Manager**): Auto-lists every `trackKey` referenced across all chapters (`cd1-track-01`..`cd2-track-45`) with status (`Pending` / `Published`), batch drag-and-drop MP3 upload matched by filename or slot selector, single-click Publish Audio → immediately live on learner devices with zero code/JSON changes!

- [ ] **Step 1: Register Admin Ebook screens in `docs/screens/*.yaml` & `docs/qa/`**

Add `SCR-A-EBOOKS`, `SCR-A-EBOOK-DETAIL`, `SCR-A-EBOOK-CHAPTER`, `SCR-A-EBOOK-AUDIO`, states, actions, and `route-samples.yaml` entries; run `ui_inventory validate` & `qa_artifacts report`.

- [ ] **Step 2: Write failing tests for Admin JSON/i18n guard, atomic publish, and Audio Track Manager**

Test in `admin-chapter-screen.test.tsx` & `admin-audio-tracks-screen.test.tsx`:
- Rejects chapter JSON containing hardcoded Vietnamese text or un-bumped `exerciseVersion` on answer change.
- Audio Track Manager lists pending tracks (`media_asset_id = null`), attaches an uploaded MP3 to `cd1-track-05` via `fc_ebooks_attach_audio_track_media`, and flips status to `Published` without mutating chapter revisions.

- [ ] **Step 3: Implement Admin views, screens, routes, and AdminLayout menu link**

- [ ] **Step 4: Run typecheck, lint, unit tests, `verify:site` on admin routes, and `pnpm gate --jobs 2`**

Run: `pnpm.cmd --filter @memox/web run typecheck; pnpm.cmd --filter @memox/web run lint; pnpm.cmd --filter @memox/web exec vitest run src/features/ebooks/; pnpm.cmd verify:site --route /admin/ebooks --final yes; pnpm.cmd gate --jobs 2`
Expected: PASS.

- [ ] **Step 5: Commit & open PR 4 (Platform + Admin Production Ready!)**

```bash
git add docs/ apps/web/src/
git commit -m "feat(admin-ebooks): add chapter importer, atomic publisher, and plug-and-play audio track manager"
```

---

### Phase 4 — Unified Book-Wide 2.5D Artwork Generation via Codex CLI (Zero Style Drift)

#### Task 7: Style Bible, Cast Table, Master Deduplicated Manifest & Codex CLI Batch Generator

**Files:**
- Create: `tools/ebook-art-gen/style-bible.md`
- Create: `tools/ebook-art-gen/manifests/korean-general-book-1.yaml`
- Create: `tools/ebook-art-gen/generate_batch.py`
- Create: `tools/ebook-art-gen/build_contact_sheet.py`
- Test: `tools/ebook-art-gen/tests/test_manifest.py`

**Interfaces:**
- Consumes: `codex-cli` / OpenAI Image Gen 2 (`gpt-image-1` / `gpt-image-2` API via env key — never committed), `tools/art-check/check_art.py`, Pillow (`PIL`).
- Produces:
  - **One Book-Wide Style Bible** locking:
    1. Art direction: warm editorial 2.5D soft-clay/matte-vinyl textbook illustration, clean rounded proportions, subtle ambient occlusion, warm daylight from top-left (`45°`), background `#FFFDF9` or transparent cutout (`cutout.py`), palette harmonized with Apricot `#F39247` / Teal `#58B8B4` / Slate `#9AA5D4`.
    2. **Strict Negative Prompt:** `NO text, NO Hangul, NO Vietnamese, NO numbers, NO speech bubbles, NO watermarks, NO borders, NO photographic collage`.
    3. **Cast Reference Sheet (generated FIRST and passed as image-edit/reference input to ALL subsequent prompts!):** 12 recurring characters (Nam, Hoa, Hương, Tuấn, Lan, Minh, Minjun, Subin, Junyoung, Jihun, Yujin, Hyunwoo) with fixed hair, skin tone, face shape, and clothing silhouette.
  - **Master Manifest (`korean-general-book-1.yaml`)** organized in 3 batches:
    - **Batch A (Foundation Cast & Core Sprites — generated FIRST in ONE run):** 12 Cast avatars + 10 Occupation cards + common objects/places shared across Units 01–15.
    - **Batch B (Unit 01 Scenes — generated right after Batch A using Cast references):** 1 Hero greeting scene, 3 greeting match scenes (`a/b/c`), 1 trio intro, 1 music room, 1 campus trio, 3 cultural greeting scenes (`bow`, `handshake`, `sebae`).
    - **Batch C (Units 02–15 Scenes — generated in one unified book sweep or per 5-unit cluster using the SAME Batch A Cast references!)** so every unit in the book shares identical visual DNA.
  - Automated QA gate: every generated WebP passes `tools/art-check/check_art.py` + `build_contact_sheet.py` (renders a side-by-side contact sheet grid of the entire batch so the owner approves visual consistency BEFORE uploading to R2!).

- [ ] **Step 1: Write `test_manifest.py` validating manifest integrity**

Assert: every `slot_key` is unique, every prompt contains no forbidden text-in-image requests, every `aspect_ratio` is supported, and every character reference ID exists in `cast`.

- [ ] **Step 2: Author `style-bible.md`, `korean-general-book-1.yaml` (Batch A + Batch B complete, Batch C slots mapped), `generate_batch.py`, and `build_contact_sheet.py`**

- [ ] **Step 3: Run manifest tests and generate Batch A + Batch B via Codex CLI in ONE unified run**

Run: `python -m unittest discover -s tools/ebook-art-gen/tests`
Then run Codex CLI / `generate_batch.py` for Batch A (Cast + Occupations) → verify `art-check` + contact sheet → run Batch B (Unit 01 scenes referencing Batch A Cast sheet) → verify `art-check` + contact sheet → **Owner visual sign-off** → upload approved WebP assets to R2 under `module = 'ebooks'`.

- [ ] **Step 4: Commit generator tooling & Style Bible (NOT copyrighted/generated images in git)**

```bash
git add tools/ebook-art-gen/
git commit -m "feat(ebook-art-gen): add unified Style Bible, Cast Table, and Codex CLI batch WebP pipeline"
```

---

### Phase 5 — Chapter-by-Chapter Digitization, Verification & Live Deployment (Zero Code Changes Per Chapter!)

Each chapter follows the exact same repeatable **4-step production SOP** and deploys live to MemoX via Admin Import + Atomic Publish (**no Vercel redeploy required**):

1. **Extract & Page Audit (Local Scratch — never committed to git):** Extract chapter PDF pages + corresponding Appendix Listening Scripts (`tr. 332–345`) + Answer Keys (`tr. 346–365`) into scratch folder; audit every page against `korean-general/book-1` Kit v1.
2. **Author Pure-Korean `document_json` + Separate `vi` `translations_json`:**
   - Validate via Zod + `findUnexpectedLocalizedText(doc)` (0 Vietnamese leaks!) + verify every `trackKey` slot (`cd1-track-XX`) is declared with `transcriptFallback` populated from Appendix (`tr. 332–345`) and every answer matches Appendix (`tr. 346–365`).
   - Run Batch C artwork generation for any new chapter-specific scene slots using the locked Batch A Cast Reference Sheet → pass `art-check` + contact sheet review → upload WebP to R2 (`module = 'ebooks'`).
3. **Cổng 5A → 5B (Draft Import & Verification in Admin):**
   - Import `document_json` + `vi` `translations_json` into `/admin/ebooks/$ebookId/chapters/$chapterId`.
   - Confirm zero Zod/diff errors, verify every image renders in Admin Preview, click every pending Audio Listen button to verify graceful toast, test every interactive exercise & SRS save, and check offline reading + `verify:site`.
4. **Cổng 5C (Atomic Publish → Live Chapter Deploy!):**
   - Click **Publish Chapter** (`candidate_hash` atomic transaction) → chapter is immediately live on MemoX Web & Mobile!

#### Rollout Schedule (Deployable Chapter-by-Chapter Waves)

| Deploy Wave | Scope | Pages | Palette Accent | Exit Gate |
|---|---|---|---|---|
| **Deploy 0 (Pilot Freeze `v1`)** | **Bài 01 — `소개`** (full 20 pages) | 31–50 | `primary` (Apricot) | Cổng 5A–5C + offline `r1→r2→r3` staging test + performance budget check → **Freeze `Schema & Kit v1`** (`WBS-EBK-PRD-05`) |
| **Deploy 1** | **Phần Nhập môn — Hangeul** (full 12 pages) | 19–30 | `primary` (Apricot) | Verify `HangeulStrokeTable`, vowel/consonant/syllable matrices, `cd1-track-01..04` slots (`WBS-EBK-VOL1-01`) |
| **Deploy 2–5** | **Cluster A: Bài 02 → Bài 05** (deploy 1 chapter at a time) | 51–130 | `primary` (Apricot) | Cổng 5A–5C per chapter + record real cost metrics (`min/page`, `min/asset`) (`WBS-EBK-VOL1-02`) |
| **Deploy 6–10** | **Cluster B: Bài 06 → Bài 10** (deploy 1 chapter at a time) | 131–230 | `secondary` (Teal) | Verify Teal cluster palette light/dark + Cổng 5A–5C per chapter (`WBS-EBK-VOL1-03`) |
| **Deploy 11–15** | **Cluster C: Bài 11 → Bài 15** (deploy 1 chapter at a time) | 231–331 | `tertiary` (Slate) | Verify Slate cluster palette light/dark + Cổng 5A–5C per chapter (`WBS-EBK-VOL1-03`) |
| **Deploy 16 (Zero-Code Audio Activation)** | **User uploads MP3 tracks in Admin** | All tracks | — | Upload MP3s in `/admin/ebooks/$ebookId/audio` → click Publish Audio → all listening cues & auto-grading activate immediately with zero code changes! |

---

## Self-Review Check (Completed)

- **Spec coverage:** Covers `WBS-EBK-PRD-01..05`, `WBS-EBK-VOL1-01..03`, EB1–EB15, all 20 pages of Unit 01, Hangeul Intro (12 pages), all 15 Units (3 cluster palettes), Appendix transcripts & answer keys, zero hardcoded Vietnamese, unified Codex CLI artwork generation, and plug-and-play Admin audio binding with learner toast.
- **Step scan & type consistency:** `trackKey` on `EbookAudioCue` matches `ebook_audio_tracks.track_key` across Schema (Task 1), Renderer Host (`resolveAudioTrackUrl` / `onAudioPending` in Task 2), DB/RPC (`fc_ebooks_attach_audio_track_media` in Task 3), PowerSync (`ebook_content` in Task 4), Learner (`useEbookAudio` in Task 5), and Admin (`AdminAudioTracksScreen` in Task 6).
- **Review Focus coverage:** All 5 failure modes are explicitly pinned to automated tests in Tasks 1, 2, 3, 4, 5, 6, and 7.

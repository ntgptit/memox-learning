# TOPIK Question Formats and Blueprint Slots Implementation Plan

> **Đã thay bởi** `docs/product/features/2026-11-15-exam-authoring-simple-design.md` và `docs/plans/2026-11-15-exam-authoring-simple.md` (chủ dự án 2026-11-15): dạng câu hỏi, khe blueprint và ngân hàng câu hỏi bị gỡ.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Exams render like the real TOPIK paper and are assembled slot by slot from question groups of a declared format.

**Architecture:** Two new tables (`question_formats`, `exam_blueprint_slots`) and new columns on `question_groups`, `questions`, `exam_items`, `exams`, all written through SECURITY DEFINER RPCs like the rest of the exam domain. Publication copies every new presentation field into `exam_versions.snapshot`, so the learner app (and PowerSync) only reads the snapshot; no sync change. Pure rules live in `domain/` files with Vitest tests; screens compose existing `Sb*` widgets.

**Tech Stack:** PostgreSQL migrations + `supabase/tests/*.sql` (run by `pnpm test:db`), React 19 + TanStack Router, Zod, Vitest, Playwright.

**Spec:** `docs/product/features/2026-11-15-topik-question-formats-design.md`

## Global Constraints

- Cấu trúc đề là dữ liệu, không ghi cứng quy định TOPIK trong app (TPK-PRN-01); bản đề đã xuất bản bất biến (TPK-PRN-02).
- New migrations only, in `supabase/migrations/`, timestamps `20261115010000`…`20261115040000`; never edit an applied migration. Changing an RPC signature = `drop function` old signature + `create function` + `revoke … from public, anon` + `grant execute … to authenticated` (pattern: `20261115000000_exam_shared_section_audio.sql`). New arguments get defaults so old callers keep working.
- Every write RPC calls `public.write_admin_audit(...)`, like `editor_save_exam_format`.
- Enumerations, exactly: `skill` ∈ `listening|reading`; `question_type` ∈ `mcq|fill`; `option_style` ∈ `text|image`; `option_columns` ∈ `1|2|4`; `prompt_mode` ∈ `shown|hidden`; `group_kind` ∈ `audio|passage|none`; `points_source` ∈ `blueprint|question`. Points per question `1..100`. At most 2 `stem_boxes`. `image` formats always render 2 columns.
- Text markup: only `__text__` = underline; a run of ≥3 `_` is literal; an unclosed `__` is literal; never `dangerouslySetInnerHTML`.
- Korean exam chrome (`점`, `각`, `< 보 기 >`, `번`) are constants of the exam renderer, not `useT()`. Every other new UI string goes through `useT()` with `vi` and `en` in `apps/web/src/l10n/messages.ts`.
- Styles only from tokens in `apps/web/src/shared/styles/theme.css` (the design-token guard runs in `pnpm check`).
- Search with `rg` and always pass a path.
- Gate per task: `pnpm check`; DB tasks also `pnpm test:db`; UI tasks also the affected e2e (`node scripts/e2e-affected.mjs`). Final: `pnpm check`, `pnpm build`, `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e`.

## Review Focus

1. **Existing blueprints, exams and groups without formats or slots** must behave exactly as before (save, check, publish, take). Owned by Tasks 2–4 (DB tests "without slots/format unchanged") and Task 10 (old payload test).
2. **A format edited after its groups were saved** (draft blueprint) must surface `format_violation` in the exam check, never a crash or a silent publish. Owned by Task 4.
3. **Offline devices holding versions published before this change** must open them unchanged. Owned by Task 10 (`exam-payloads` test with an old snapshot).
4. **Phone width (360 px) with 4-column options and the largest card font** must wrap to fewer columns without clipping or horizontal scroll. Owned by Task 11 (e2e at the mobile project).
5. **<보기> blanks written with underscores (`나 : ______`)** must stay literal, not turn into underline. Owned by Task 5 (`parseExamText` test).

---

### Task 1: `question_formats` table and RPCs

**Files:**
- Create: `supabase/migrations/20261115010000_question_formats.sql`
- Create: `supabase/tests/question-formats.sql`

**Interfaces:**
- Produces: table `public.question_formats(id, code, name, skill, question_type, option_style, option_count, option_columns, prompt_mode, group_kind, active, created_by, created_at, updated_at)`; `code` unique, same check as `exam_formats.code` (`^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 40); `option_style = 'image'` ⇒ `question_type = 'mcq'` and `option_columns = 2`; `option_count` 2..8.
- Produces RPCs: `editor_list_question_formats() returns jsonb` (array of rows plus `locked boolean`); `editor_save_question_format(p_id uuid, p_code text, p_name text, p_skill text, p_question_type text, p_option_style text, p_option_count integer, p_option_columns integer, p_prompt_mode text, p_group_kind text, p_active boolean) returns uuid`; helper `question_format_locked(p_id uuid) returns boolean` (true when an `active` blueprint has a slot with this format — the slot table arrives in Task 2, so this task defines it as `false` and Task 2 replaces it).
- Same roles as `editor_save_exam_format` (admin, editor); clients have no table privilege.

- [ ] **Step 1: Write `supabase/tests/question-formats.sql`** in the style of `exam-shared-audio.sql` (`t.expect_error`, `set local role authenticated`, jwt sub of an admin). Assert: creating `nghe-chon-tranh` (listening, mcq, image, 4, 2, hidden, audio) returns an id; `image` with `option_columns = 4` fails `23514`; `image` with `fill` fails `23514`; a bad code `Nghe 1` fails `23514`; a learner (no role) calling save fails `42501`; list returns the row with `locked = false`; one `admin_audit` row `question_format_saved`.
- [ ] **Step 2: Run `pnpm test:db`** — expected FAIL: function `editor_save_question_format` does not exist.
- [ ] **Step 3: Write the migration** (table, checks, RLS on with no grants, the two RPCs, the helper, audit `question_format.saved`). When `question_format_locked(p_id)` is true, an update that changes `question_type`, `option_style`, `option_count`, `prompt_mode` or `group_kind` raises `23514` with message `format is used by an active blueprint`.
- [ ] **Step 4: Run `pnpm test:db`** — expected PASS.
- [ ] **Step 5: Commit** `feat(exams): question formats table and editor RPCs`.

### Task 2: Blueprint slots

**Files:**
- Create: `supabase/migrations/20261115020000_blueprint_slots.sql`
- Create: `supabase/tests/blueprint-slots.sql`
- Modify: `apps/web/src/features/admin/domain/exam-structure.ts` (+ `exam-structure.test.ts`)
- Modify: `apps/web/src/features/admin/data/exam-structure-admin.ts`

**Interfaces:**
- Consumes: `question_formats` (Task 1).
- Produces table `public.exam_blueprint_slots(id, blueprint_id, skill, position, question_count, format_id, points integer[])`, unique `(blueprint_id, skill, position)`, `cardinality(points) = question_count`, each point `1..100`, FK index on `format_id`.
- Produces RPC `editor_save_blueprint_slots(p_id uuid, p_slots jsonb) returns void` — replaces all slots, draft only (`assert_blueprint_draft`); items `{skill, question_count, format_id, points}` in order, position = order within skill. `editor_get_blueprint` adds `slots: [{skill, position, first, question_count, format_id, format_name, points}]` (`first` computed). Replaces `question_format_locked` with the real query. `editor_set_blueprint_status(→ active)` raises `23514` unless every section that has slots satisfies spec §4.3 (count, points length, sum = `max_score`, same skill). `editor_clone_blueprint` copies slots.
- TS: `export interface SlotDraft { skill: Skill; questionCount: number; formatId: string; points: number[] }`; `export type SlotProblem = 'slotCount' | 'slotPoints' | 'slotScore' | 'slotSkill'`; `export function slotProblems(sections: readonly SectionDraft[], slots: readonly SlotDraft[], formatSkill: (formatId: string) => Skill | null): SlotProblem[]`; `export function slotFirstNumbers(slots: readonly SlotDraft[]): number[]` (1-based start per slot, per skill); `activationProblems(sections, bands, slots?, formatSkill?)` adds slot problems. Data: `saveSlots(client, id, slots)`; `BlueprintDetail.slots: SlotDetail[]`.

- [ ] **Step 1: Unit tests in `exam-structure.test.ts`**: listening 30 q / 100 pts with slots `[4 q {4,4,3,3}, 2 q {4,3}, …]` summing to 30/100 → `[]`; total 29 q → `['slotCount']`; points array length 3 for a 4-q slot → `['slotPoints']`; sum 99 → `['slotScore']`; reading format in a listening slot → `['slotSkill']`; a section with no slots → no slot problem; `slotFirstNumbers` of `[4,2,4]` → `[1,5,7]`.
- [ ] **Step 2: Run `pnpm --filter @memox/web test exam-structure`** — expected FAIL.
- [ ] **Step 3: Implement the TS functions and data mapping.**
- [ ] **Step 4: DB test `blueprint-slots.sql`**: saving slots on an active blueprint fails `23514`; activation with a 29-question slot list fails `23514`; activation succeeds with full coverage; after activation `editor_save_question_format` changing `option_style` of a used format fails `23514` but renaming succeeds; a blueprint with sections and no slots still activates (regression, Review Focus 1); clone copies slots.
- [ ] **Step 5: Write the migration; run `pnpm test:db` and the unit tests** — expected PASS.
- [ ] **Step 6: Commit** `feat(exams): blueprint slots with activation checks`.

### Task 3: Groups and questions carry a format

**Files:**
- Create: `supabase/migrations/20261115030000_question_group_formats.sql`
- Create: `supabase/tests/question-group-formats.sql`
- Modify: `apps/web/src/features/admin/domain/question-bank.ts` (+ `question-bank.test.ts`)
- Modify: `apps/web/src/features/admin/data/question-bank-admin.ts` (+ `question-bank-admin.test.ts`), `apps/web/src/features/admin/data/my-question-bank.ts`

**Interfaces:**
- Consumes: `question_formats` (Task 1).
- DB: `question_groups` + `format_id uuid null references question_formats`, `instruction text not null default ''` (≤ 1000), `example jsonb null` (shape `{stem: text, options: text[], answer: int|null}`, checked by `assert_group_example(jsonb)`); `questions` + `stem_boxes text[] not null default '{}'` (≤ 2, each ≤ 4000), `option_columns smallint null` (1|2|4); `questions.prompt` check relaxed to length only.
- RPCs (drop + recreate with defaulted new args): `editor_save_question_group(…, p_transcript, p_audio_start_ms, p_format_id uuid default null, p_instruction text default '', p_example jsonb default null)`; `my_save_question_group(…)` same three; `editor_save_question(…, p_tag_ids, p_stem_boxes text[] default '{}', p_option_columns integer default null)`; `my_save_question(…)` same two. New `assert_question_fits_format(p_group uuid, p_type text, p_prompt text, p_options jsonb, p_option_columns integer)` implements spec §4.1 rules 2–5 (raises `23514`); without format it keeps `btrim(prompt) <> ''`. Group save enforces rule 1 and `assert_question_group_editable` when `format_id` changes. `editor_set_question_status(→ approved)` re-runs the fit check. Clone functions (`editor_clone_question_group`, `editor_clone_question`, `my_clone_system_group`) copy the new columns. `editor_get_question_group` / `my_get_question_group` / list RPCs return `format_id`, `format` (`{code,name,option_style,option_count,option_columns,prompt_mode,group_kind,question_type}`), `instruction`, `example`, and per question `stem_boxes`, `option_columns`; `editor_list_question_groups`/`editor_list_questions` accept `p_format_id uuid default null` filter.
- TS: `GroupDraft` + `formatId: string | null; instruction: string; example: GroupExample | null` with `export interface GroupExample { stem: string; options: string[]; answer: number | null }`; `QuestionDraft` + `stemBoxes: string[]; optionColumns: 1 | 2 | 4 | null`; `export interface FormatRules { questionType: QuestionType; optionStyle: 'text' | 'image'; optionCount: number; optionColumns: 1 | 2 | 4; promptMode: 'shown' | 'hidden'; groupKind: GroupKind }`; `questionProblems(draft, rules?: FormatRules)` adds `'optionImage' | 'formatType' | 'stemBoxes'`, skips `'prompt'` when `rules.promptMode === 'hidden'`, and uses `rules.optionCount` for `'optionCount'`; `export function draftForFormat(rules: FormatRules): QuestionDraft`.

- [ ] **Step 1: Unit tests** (`question-bank.test.ts`): hidden format accepts empty prompt; shown format rejects it; image format with a missing option image → `optionImage`; 3 options for a 4-option format → `optionCount`; 3 stem boxes → `stemBoxes`; `draftForFormat` gives `optionCount` blank options and the format's type; without rules behaviour unchanged.
- [ ] **Step 2: Run them** — expected FAIL.
- [ ] **Step 3: Implement TS rules and data mapping** (`question-bank-admin.test.ts`: `questionGroupOf` maps `format`, `instruction`, `example`, `stem_boxes`, `option_columns`; a record without them maps to `null`/`''`/`[]`).
- [ ] **Step 4: DB test `question-group-formats.sql`**: listening `audio` group with format `group_kind = passage` fails; hidden-format question with `''` prompt saves; group without format + `''` prompt fails (regression); image format option without `media_id` fails; 3 options on a 4-option format fail; changing `format_id` of a group with an approved question fails; approval of a question that no longer fits (format changed while blueprint draft) fails; `example` with `answer = 5` and 4 options fails; clone copies `instruction`, `example`, `stem_boxes`; old 7-argument call of `editor_save_question_group` still works.
- [ ] **Step 5: Write the migration; run `pnpm test:db` and unit tests** — expected PASS.
- [ ] **Step 6: Commit** `feat(exams): question groups and questions follow a format`.

### Task 4: Exam assembly by slot, check and snapshot

**Files:**
- Create: `supabase/migrations/20261115040000_exam_slots.sql`
- Create: `supabase/tests/exam-slots.sql`
- Modify: `apps/web/src/features/admin/domain/exam-builder.ts` (+ `exam-builder.test.ts`), `apps/web/src/features/admin/data/exam-builder-admin.ts`

**Interfaces:**
- Consumes: Tasks 1–3.
- DB: `exam_items.slot_id uuid null references exam_blueprint_slots` (+ index); `exams.points_source text not null default 'blueprint'`. `editor_save_exam_items(p_id uuid, p_items jsonb)` with items `{group_id, slot_id|null}` in order (keep the old `(uuid, uuid[])` signature as a wrapper that passes `slot_id = null`); `editor_save_exam(…, p_points_source text default 'blueprint')`; same for the `/teach` create/save path (`my_create_exam` and the personal exam item save RPC). `exam_check` adds issues `{code:'slot_unfilled', skill, slotPosition, expected, actual}`, `slot_overfilled` (same fields), `{code:'format_mismatch', position, slotPosition}`, `{code:'item_without_slot', position}`, `{code:'format_violation', position, reason}` (reason ∈ `kind|type|optionCount|optionImage|prompt`), and `sections[].slots[{position, first, question_count, format_id, format_name, actual_count}]`, `items[].slot_position`; skips `score_mismatch` for a slotted section when `points_source = 'blueprint'`. `exam_build_snapshot` adds group `instruction`, `example`, `format {code, option_style, prompt_mode}` (null when none), question `stem_boxes`, `option_columns` (question's, else format's, else 1), `points` per spec §4.2 (also in `keys`); orders slotted sections by slot then item position. `exam_scope_groups` and every path that reads snapshot groups passes the new fields through untouched (check and extend).
- TS: extend `ExamIssue` with the five codes; `ExamSection.slots: SlotView[]` (`export interface SlotView { position: number; first: number; questionCount: number; formatId: string; formatName: string; actualCount: number }`); `ExamItem.slotPosition: number | null`; `export function addGroupToSlot(check, groupId: string, skill: Skill, slotPosition: number): ExamItemDraft[]` and `export interface ExamItemDraft { groupId: string; slotPosition: number | null }`; data `saveExamItems(client, examId, items: readonly { groupId: string; slotId: string | null }[])`; `ExamDraft.pointsSource: 'blueprint' | 'question'`; `listGroupChoices(…, formatId?: string)`.

- [ ] **Step 1: Unit tests** (`exam-builder.test.ts`): `addGroupToSlot` appends after the last item of that slot and keeps other slots' order; `issueTarget` maps `slot_unfilled` to `{kind:'section'}` and `format_mismatch`/`format_violation` to `{kind:'item'}`; `sectionViews` exposes slots with `first`.
- [ ] **Step 2: Run** — expected FAIL; **Step 3: implement TS**; run — PASS.
- [ ] **Step 4: DB test `exam-slots.sql`**: build an active blueprint (listening 6 q / 22 pts: slot A 4 q `{4,4,3,3}` format F1, slot B 2 q `{4,4}` format F2); exam with only slot A filled → `slot_unfilled` for B; a F2 group in slot A → `format_mismatch`; group with no slot in a slotted section → `item_without_slot`; change F1's `option_count` while the blueprint is draft (separate draft blueprint) → `format_violation`; fully filled → `ready = true`; publish; snapshot group 1 has `instruction`, `example`, `format.prompt_mode = 'hidden'`, question 2 `points = 4` although its own `points = 1`; with `points_source = 'question'` points are the questions'; an exam on a blueprint without slots publishes byte-identical keys to before (regression).
- [ ] **Step 5: Write the migration; run `pnpm test:db`** — PASS.
- [ ] **Step 6: Commit** `feat(exams): assemble exams by blueprint slot and publish format data`.

### Task 5: Exam text and points line (pure)

**Files:**
- Create: `apps/web/src/features/exams/domain/exam-text.ts` (+ `exam-text.test.ts`)

**Interfaces:**
- Produces: `export type TextRun = { text: string; underline: boolean }`; `export function parseExamText(source: string): TextRun[]`; `export function pointsLayout(groupPoints: readonly number[], hasFormat: boolean): { groupSuffix: number | null; perQuestion: boolean }` — `groupSuffix` = shared points when `hasFormat`, ≥ 2 questions and all equal (then `perQuestion = false`); otherwise `{ groupSuffix: null, perQuestion: true }`.

- [ ] **Step 1: Tests**: `'맞지 __않는__ 것'` → 3 runs, middle underlined; `'나 : ______'` → one literal run (Review Focus 5); `'a __b'` → literal; `'__a__ and __b__'` → two underlined; newline kept inside runs; `pointsLayout([4,4],true)` → `{groupSuffix:4, perQuestion:false}`; `([4,4,3,3],true)` → per question; `([3],true)` → per question; `([4,4],false)` → per question.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(exams): exam text underline and points layout rules`.

### Task 6: Admin — question formats section

**Files:**
- Modify: `apps/web/src/features/admin/screens/exams-screen.tsx`, `apps/web/src/features/admin/components/exam-dialogs.tsx`, `apps/web/src/features/admin/data/exam-structure-admin.ts`, `apps/web/src/features/admin/hooks/use-blueprint.ts` (or the hook that loads formats), `apps/web/src/l10n/messages.ts`
- Test: `apps/web/src/features/admin/exams.integration.test.tsx`

**Interfaces:**
- Consumes: Task 1 RPCs. Data: `export interface QuestionFormat { id; code; name; skill: Skill; questionType; optionStyle; optionCount; optionColumns: 1|2|4; promptMode; groupKind; active; locked }`; `listQuestionFormats(client)`, `saveQuestionFormat(client, draft)`.
- UI: collapsible "Dạng câu hỏi (n)" next to "Định dạng đề (n)", same component pattern; a dialog with the fields of spec §3.1; locked structural fields disabled with the hint message `admin.formats.lockedHint`.

- [ ] **Step 1: Component test**: the section lists a format with its skill and option style; the dialog disables `option_style` for a locked format; choosing `image` forces columns 2 and type mcq.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(admin): manage question formats`.

### Task 7: Admin — blueprint slots table

**Files:**
- Modify: `apps/web/src/features/admin/screens/blueprint-screen.tsx`, `apps/web/src/features/admin/hooks/use-blueprint.ts`, `apps/web/src/l10n/messages.ts`
- Test: `apps/web/src/features/admin/exams.integration.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`SlotDraft`, `slotProblems`, `slotFirstNumbers`, `saveSlots`), Task 6 (`listQuestionFormats`).
- UI per section: rows "Từ câu" (read-only), "Số câu", "Dạng" (formats of that skill, active), "Điểm từng câu" (comma list parsed by `export function parsePoints(text: string): number[] | null` in `exam-structure.ts`, tested there); total line `{count}/{expected} câu · {score}/{max} điểm`; add / remove / move up-down; editable only for `draft`.

- [ ] **Step 1: Tests**: `parsePoints('4, 4,3,3')` → `[4,4,3,3]`, `parsePoints('4,,3')` → `null`; component: adding a 4-question slot shows "Từ câu 1" then the next row "Từ câu 5"; a wrong total shows the problem text; active blueprint shows the table read-only.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(admin): edit blueprint slots`.

### Task 8: Admin — group and question dialogs follow the format

**Files:**
- Modify: `apps/web/src/features/admin/components/question-dialogs.tsx`, `apps/web/src/features/admin/screens/question-group-screen.tsx`, `apps/web/src/features/admin/screens/questions-screen.tsx`, `apps/web/src/features/classes/screens/my-question-group-screen.tsx`, `apps/web/src/features/classes/screens/my-questions-screen.tsx`, `apps/web/src/l10n/messages.ts`
- Test: `apps/web/src/features/admin/questions.test.tsx`

**Interfaces:**
- Consumes: Task 3 (`GroupDraft`, `QuestionDraft`, `FormatRules`, `questionProblems`, `draftForFormat`), Task 6 (`listQuestionFormats`).
- Group dialog: "Dạng" select (same skill + "Không theo dạng"); picking a format sets and disables "Dùng chung"; fields "Lời dẫn (※)" with the hint to put a whole ※ block in one group (spec §5.3) and not to type `(각 n점)`; "<보기>": stem textarea, up to `optionCount` sample options, right sample (radio, optional); body label `admin.questions.group.bodyShared`. Question dialog: type and option count from the format (hide add/remove when fixed); prompt optional for `hidden` with hint; "Khung đề" list (add/remove, max 2); "Số cột" select (1/2/4, default from format, hidden for `image`); per option an image select reusing the group's media select (`files` filtered to `image`), required for `image` with the text field relabelled "Mô tả ảnh"; question image select. Questions list filter by format.

- [ ] **Step 1: Component tests**: with a hidden image format the save button is enabled with an empty prompt once 4 option images are chosen, and disabled while one is missing; choosing a format in the group dialog locks the kind to `audio`; the <보기> right-answer radio offers as many options as entered; a group without format behaves as before (prompt required).
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(admin): format-aware group and question dialogs`.

### Task 9: Admin — exam builder by slot

**Files:**
- Modify: `apps/web/src/features/admin/screens/exam-screen.tsx`, `apps/web/src/features/admin/components/exam-builder-dialogs.tsx`, `apps/web/src/features/admin/hooks/use-exam.ts`, `apps/web/src/features/classes/screens/my-exams-screen.tsx` (if it renders the builder), `apps/web/src/l10n/messages.ts`
- Test: `apps/web/src/features/admin/exams.integration.test.tsx`

**Interfaces:**
- Consumes: Task 4 (`ExamIssue` codes, `SlotView`, `addGroupToSlot`, `saveExamItems`, `ExamDraft.pointsSource`, `listGroupChoices(…, formatId)`).
- UI: a slotted section lists slots `Câu {first}–{last} · {formatName} · {actual}/{count} câu` with "Thêm nhóm" opening the existing picker filtered by format; unslotted sections unchanged; issue lines for the five codes; "Điểm: theo blueprint / theo câu hỏi" switch (draft only).

- [ ] **Step 1: Component tests**: a check with an unfilled slot shows "Câu 5–6 · … · 0/2 câu" and the issue line; the picker receives the slot's `formatId`; the points switch calls `saveExam` with `pointsSource: 'question'`; a section without slots renders as today.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(admin): build exams slot by slot`.

### Task 10: Learner payloads accept the new fields

**Files:**
- Modify: `apps/web/src/features/exams/domain/exam-payloads.ts` (+ `exam-payloads.test.ts`), `apps/web/src/features/exams/domain/exam-model.ts`, `apps/web/src/features/exams/domain/local-exam-server.ts` (only if it rebuilds groups), `apps/web/src/features/admin/data/exam-builder-admin.ts` (`ReviewGroup`/`ReviewQuestion`)

**Interfaces:**
- Produces in `exam-model.ts`: `ExamGroup` + `instruction: string; example: ExamExample | null; format: ExamGroupFormat | null` with `export interface ExamExample { stem: string; options: readonly string[]; answer: number | null }` and `export interface ExamGroupFormat { code: string; optionStyle: 'text' | 'image'; promptMode: 'shown' | 'hidden' }`; `ExamQuestion` + `stemBoxes: readonly string[]; optionColumns: 1 | 2 | 4`. Zod: all optional with defaults `''`, `null`, `null`, `[]`, `1`.

- [ ] **Step 1: Tests**: an old snapshot group (no new keys) parses to `instruction ''`, `example null`, `format null`, `stemBoxes []`, `optionColumns 1` (Review Focus 3); a new one keeps every field; `option_columns: 3` fails loudly.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: Commit** `feat(exams): read format data from published versions`.

### Task 11: Learner question view like the paper

**Files:**
- Modify: `apps/web/src/features/exams/ui/question-view.tsx`, `apps/web/src/features/exams/screens/exam-attempt-screen.tsx` (section heading)
- Create: `apps/web/src/features/exams/components/exam-text.tsx` (renders `TextRun[]`), `apps/web/src/features/exams/components/exam-example.tsx` (the <보기> box)
- Test: `apps/web/src/features/exams/exams.integration.test.tsx`; e2e `apps/web/e2e/exams.spec.ts`, `apps/web/e2e/a11y-learner.spec.ts`, `apps/web/e2e/visual-exams.spec.ts` + screenshots; fixture `apps/web/e2e/exam-fixture.ts`

**Interfaces:**
- Consumes: Task 5 (`parseExamText`, `pointsLayout`), Task 10 types. `QuestionViewProps` gains `groupPoints: readonly number[]` (points of the group's questions, from the step) so the view can call `pointsLayout`.
- Order and rules: spec §5.1–5.4. Options grid: CSS grid with `repeat(auto-fit, minmax(<token-based min>, 1fr))` capped at `optionColumns`; circled numbers `①②③④` as constants; `image` options fill their cell, body is `alt` only. Section heading in the attempt screen: `` `${formatName} ${skillKo} (${first}번 ～ ${last}번)` `` with `skillKo` = `듣기`/`읽기` constants. Group without format: unchanged rendering ("Câu n · x điểm").

- [ ] **Step 1: Component tests**: hidden-format question renders `1. (4점)` and no prompt; a group of two 4-point questions renders `(각 4점)` after the instruction and `15.` alone; `__않는__` renders a `<u>`; <보기> shows `< 보 기 >` and marks the right sample; two stem boxes render as two framed blocks; `optionColumns 4` sets the grid to 4 columns; image options render `img` with the body as `alt`; old group renders the old heading.
- [ ] **Step 2: Run** — FAIL; **Step 3: implement**; **Step 4: run** — PASS.
- [ ] **Step 5: E2E**: extend `exam-fixture.ts` with a format-backed version (instruction + <보기>, a hidden 4-column question, an image question); `exams.spec.ts` answers them; at the `mobile` project with the largest card font assert `document.documentElement.scrollWidth <= innerWidth` on the 4-column question (Review Focus 4); add the screen to `a11y-learner.spec.ts`; refresh `visual-exams` screenshots. Run `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e -- exams a11y-learner visual-exams` — PASS.
- [ ] **Step 6: Commit** `feat(exams): render questions like the TOPIK paper`.

### Task 12: Admin e2e, docs and WBS

**Files:**
- Modify: `apps/web/e2e/admin.spec.ts`, `apps/web/e2e/a11y-admin.spec.ts`, `docs/product/features/topik-exam-domain.md`, `docs/architecture/database/topik-exam-design.md`, `docs/product/features/topik-exam-client.md`, `docs/plans/wbs.md`, `docs/implementation/wbs/*.yaml` (+ regenerate `coverage-report.md`)

- [ ] **Step 1: E2E** `admin.spec.ts`: create format → blueprint slot → group with that format → builder shows the slot filled; add the formats dialog and slot table to `a11y-admin.spec.ts`. Run — PASS.
- [ ] **Step 2: Docs**: `topik-exam-domain.md` terms "Dạng câu hỏi", "Khe" and rules TPK-FMT-01..05 (spec §4.1–4.4); `topik-exam-design.md` tables/columns/RPCs of Tasks 1–4; `topik-exam-client.md` §5 one-question layout (spec §5); WBS entry with evidence files and tests; run the `arp_web validate` and `wbs report` commands from `AGENTS.md`.
- [ ] **Step 3: Final gate**: `pnpm check`, `pnpm build`, `pnpm test:db`, `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e` — all PASS.
- [ ] **Step 4: Commit** `docs(exams): question formats and blueprint slots`.

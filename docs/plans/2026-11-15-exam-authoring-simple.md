# Soạn đề TOPIK gọn: kế hoạch cài đặt

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Người soạn (admin/editor và giáo viên) tạo đề Nghe/Đọc trên khung có sẵn và soạn nhóm câu, câu, tệp ngay trong màn đề; gỡ ngân hàng câu hỏi, dạng câu, khe, màn blueprint.

**Architecture:** Một migration mới đặt lại dữ liệu khu thi, nạp 4 khung, thêm cột trình bày lên `question_groups`, thay RPC soạn bằng bộ `exam_*` theo đề (kiểm quyền bằng `assert_exam_writable`, dùng chung cho hai site), viết lại wrapper `exam_check`/`exam_build_snapshot`. Phía web, `ExamScreen` thành màn soạn duy nhất cho cả `/admin/exams/$id` và `/teach/exams/$id`; mọi màn ngân hàng/dạng/blueprint bị xoá. Người học giữ nguyên, chỉ thêm chữ dưới ảnh cho `image_text`.

**Tech Stack:** PostgreSQL 17 (Supabase, SECURITY DEFINER RPC), React 19 + TanStack Router, Zod, Vitest, Playwright.

**Spec:** `docs/product/features/2026-11-15-exam-authoring-simple-design.md`

## Global Constraints

- Chỉ thêm migration mới `supabase/migrations/20261116010000_exam_authoring_simple.sql`; không sửa migration đã áp.
- Mọi RPC mới: `security definer`, `set search_path = ''`, `revoke all ... from public, anon`, `grant execute ... to authenticated`; ghi `write_admin_audit` cho đề hệ thống như các RPC hiện có.
- Không viết số câu, thời lượng, điểm hay ngưỡng cấp vào code hoặc chuỗi i18n (AGENTS.md); chúng chỉ nằm trong migration nạp khung.
- Chuỗi qua `useT()`, id trong `l10n/messages/admin-content.ts` (đủ `vi` và `en`); xoá id của màn bị xoá.
- Token qua `theme.css`; ô nhập không đặt cỡ chữ/chiều cao riêng; khung kiểm 360 px.
- Không import sâu sang feature khác; `classes` dùng `@/features/admin`.
- Snapshot giữ nguyên cấu trúc JSON hiện có; chỉ thêm `format.option_kind`.
- Vitest `--maxWorkers=2`, Playwright `--workers=2` (máy Windows này OOM nếu nhiều hơn). DB test: `.superpowers/sdd/2026-11-15-topik-question-formats/dbone.sh <file...>` (migrations + file chọn) và `testdb.sh` (toàn bộ).
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Đề `single` đổi file âm thanh sau khi đã có nhóm: mọi nhóm phải trỏ file mới; nhóm thêm sau cũng nhận file đó.
2. Xoá một nhóm ở giữa: các câu sau đánh số lại liền mạch, điểm điền sẵn của câu mới theo số câu mới.
3. Giáo viên gọi `exam_save_group`/`exam_save_question` lên đề hệ thống hoặc đề của giáo viên khác: 42501, không lộ đề tồn tại hay không.
4. Đề đã xuất bản (không phải nháp): mọi RPC soạn bị chặn (`assert_exam_draft`).
5. Đổi `option_kind` của nhóm từ `text` sang `image` khi các lựa chọn chưa có ảnh: lưu được, nhưng kiểm tra đề báo `option_image_missing` cho đúng câu.

Mỗi dòng có test ở Task 2 hoặc Task 3.

---

### Task 1: Migration nền: đặt lại dữ liệu, khung, cột mới, bỏ bảng cũ

**Files:**
- Create: `supabase/migrations/20261116010000_exam_authoring_simple.sql` (phần 1: schema; Task 2–3 nối tiếp cùng file)
- Create: `supabase/tests/exam-authoring.sql`
- Delete: `supabase/tests/question-formats.sql`, `blueprint-slots.sql`, `question-group-formats.sql`, `exam-slots.sql`, `question-bank.sql`, `personal-question-bank.sql`, `reusable-system-groups.sql`

**Interfaces:**
- Produces: bảng/cột `exam_blueprint_sections.points integer[]`, `exams.audio_mode text`, `exams.audio_media_id uuid`, `question_groups.option_kind`, `.option_columns`, `.prompt_mode`; unique `exam_items(group_id)`; 4 blueprint `active`, mỗi cái một phần.

- [ ] **Step 1: Viết test hỏng** `supabase/tests/exam-authoring.sql` (theo khuôn `do $$ ... assert ... $$` của các file khác):
  - có đúng 4 blueprint `active`, mỗi cái đúng 1 section; cặp (format.code, skill) ∈ {(`topik-1`,listening),(`topik-1`,reading),(`topik-2`,listening),(`topik-2`,reading)} (dùng code format thật trong `20261110220000_exam_structure.sql:76`);
  - mỗi section: `cardinality(points) = question_count` và tổng `points = max_score`;
  - TOPIK I Nghe: `question_count = 30`, `duration_seconds = 2400`, `points = '{4,4,3,3,4,3,3,3,3,4,3,3,4,3,4,4,3,3,3,3,3,3,3,3,3,4,3,4,3,4}'`; TOPIK II Nghe và Đọc: 50 câu, mỗi câu 2 điểm;
  - chèn `points` sai độ dài hoặc sai tổng thì bị check chặn (23514);
  - chèn hai `exam_items` cùng `group_id` bị chặn (23505).
- [ ] **Step 2: Chạy** `dbone.sh supabase/tests/exam-authoring.sql` → FAIL (file migration chưa có).
- [ ] **Step 3: Viết phần schema của migration:**
  - `truncate public.exams, public.question_groups cascade;` (xoá đề, phiên bản, lượt làm, bài giao, nhóm, câu; dữ liệu hiện chỉ là dữ liệu thử) — ghi rõ trong header.
  - drop các function phụ thuộc `question_formats`/`exam_blueprint_slots`/`format_id`/`slot_position`/`points_source` (liệt kê bằng `rg -n "question_formats|exam_blueprint_slots|format_id|slot_position|points_source" supabase/migrations/2026111501*.sql supabase/migrations/2026111502*.sql supabase/migrations/2026111503*.sql supabase/migrations/2026111504*.sql supabase/migrations/2026111505*.sql`), các trigger `*_copy_layout`, rồi drop bảng và cột; `questions.option_columns` drop.
  - `alter table exam_blueprint_sections add column points integer[]` + check `points is null or (cardinality(points) = question_count and array_position(points, null) is null and 1 <= all(points))`; tổng = `max_score` kiểm bằng trigger constraint (check không gọi aggregate được) hoặc check qua hàm immutable `int_array_sum(integer[])`.
  - `exams`: `audio_mode text check (audio_mode in ('single','per_group'))`, `audio_media_id uuid references media_assets(id)`.
  - `question_groups`: `option_kind text not null default 'text' check (in ('text','image','image_text'))`, `option_columns smallint not null default 1 check (in (1,2,4))`, `prompt_mode text not null default 'shown' check (in ('shown','hidden'))`.
  - `create unique index exam_items_group_id_key on exam_items(group_id)`.
  - Khung: `update exam_blueprints set status = 'retired' where status = 'active'`; với mỗi cặp ở Step 1 chèn blueprint mới (version = max+1 của format), section, `exam_scoring_scales`, bands. Điểm TOPIK I Đọc (40 câu, 60 phút): lấy 배점 từ một đề chính thức trên topik.go.kr (đề 기출 đã công bố), ghi nguồn vào `docs/product/features/topik-exam-domain.md` §4.1 ở Task 8; TOPIK II Nghe 60 phút, Đọc 70 phút. Bands một kỹ năng: TOPIK I cấp 1 = 40, cấp 2 = 70 (đang dùng cho đề 102); TOPIK II cấp 3..6 = 40, 50, 63, 77 (ngưỡng 120/150/190/230 trên 300 quy về 100, làm tròn).
- [ ] **Step 4: Chạy lại** `dbone.sh supabase/tests/exam-authoring.sql` → PASS.
- [ ] **Step 5: Commit** `feat(exams): reset exam content and seed one frame per level and skill`.

### Task 2: RPC soạn theo đề

**Files:**
- Modify: `supabase/migrations/20261116010000_exam_authoring_simple.sql` (nối tiếp)
- Modify: `supabase/tests/exam-authoring.sql`

**Interfaces:**
- Consumes: `assert_exam_writable(uuid)`, `assert_exam_draft(uuid)`, `assert_content_editor()`, `is_teacher()`, `assert_my_media(uuid)`, `self_authored_source_id()`, `write_admin_audit(...)`.
- Produces (tên và tham số cố định cho Task 5):
  - `exam_list_frames() returns jsonb` → `[{blueprint_id, format_code, format_name, skill, question_count, duration_seconds, max_score}]` (blueprint `active`).
  - `exam_create(p_title text, p_code text, p_blueprint_id uuid, p_audio_mode text, p_personal boolean) returns uuid` — `p_personal=false` cần content editor (đề hệ thống), `true` cần `is_teacher()` (owner = caller). `p_audio_mode` bắt buộc khi section là listening, phải null khi reading (23514).
  - `exam_update(p_id uuid, p_title text, p_code text, p_audio_mode text, p_audio_media_id uuid) returns void` — khi `single`: đặt `media_id = p_audio_media_id` cho mọi nhóm của đề; đổi sang `per_group`: giữ media nhóm, xoá `audio_start_ms`.
  - `exam_save_group(p_exam uuid, p_id uuid, p_group jsonb) returns uuid` — `p_group`: `{instruction, example, body, media_id, audio_start_ms, option_kind, option_columns, prompt_mode, source_id}`; tạo mới thì chèn `exam_items` ở cuối (`position = max+1`), owner theo đề, `kind` suy theo skill: listening → `audio`, reading → `passage` nếu có `body`/`media_id` ảnh, ngược lại `none`; `single` thì `media_id := exams.audio_media_id`. Kiểm media: đề hệ thống thì media tồn tại, đề riêng thì `assert_my_media`. Dùng lại `assert_group_example`.
  - `exam_delete_group(p_exam uuid, p_id uuid) returns void` — xoá nhóm (cascade câu), đánh lại `exam_items.position` liền mạch.
  - `exam_move_group(p_exam uuid, p_id uuid, p_delta integer) returns void` — đổi chỗ với nhóm kề (`p_delta` ∈ {-1, 1}).
  - `exam_save_question(p_exam uuid, p_group uuid, p_id uuid, p_question jsonb) returns uuid` — `p_question`: `{type, prompt, stem_boxes, media_id, points, options:[{body, media_id}], correct, accepted, explanation, tag_ids}`; luôn `status = 'approved'`; `points` null thì lấy `section.points[n]` với n = số câu của câu đó trong đề (nhóm trước cộng vị trí trong nhóm). Nhóm phải thuộc đề (`exam_items`), không thì 42501.
  - `exam_delete_question(p_exam uuid, p_id uuid) returns void`.
  - `exam_authoring(p_id uuid) returns jsonb` → `{exam:{id,title,code,status,audio_mode,audio_media:{id,name,status}|null,personal}, frame:{format_name, skill, question_count, duration_seconds, max_score, points}, groups:[{id, position, first_number, instruction, example, body, media:{id,name,kind,status}|null, audio_start_ms, option_kind, option_columns, prompt_mode, source_id, questions:[{id, number, type, prompt, stem_boxes, media, points, options:[{body, media}], correct, accepted, explanation, tag_ids}]}]}`.
- Xoá (drop function): mọi `editor_*`/`my_*` của ngân hàng, duyệt, dạng, khe, blueprint, nhóm/câu — liệt kê bằng `rg -n "^create (or replace )?function public\.(editor|my)_\w+" supabase/migrations` và giữ lại: `editor_list_exams`, `my_list_exams`, `editor_publish_exam`, `editor_reopen_exam`, `editor_unpublish_exam`, `editor_delete_exam`, `my_archive_exam`, các RPC lượt thử/báo cáo/xem bản đề, `editor_set_exam_vocabulary`. `editor_save_exam` và `my_create_exam` bị thay bởi `exam_create`/`exam_update`.

- [ ] **Step 1: Thêm test hỏng** vào `exam-authoring.sql` (đăng nhập giả như `personal-exams.sql`: một editor, giáo viên A, giáo viên B):
  - editor `exam_create(..., 'single', false)` trên khung TOPIK I Nghe → `exam_authoring` có `frame.question_count = 30`; tạo trên khung Đọc với `'single'` → 23514.
  - `exam_update` đặt file âm thanh; `exam_save_group` hai nhóm → cả hai `media.id` = file đề; đổi file đề → cả hai đổi (Review Focus 1).
  - nhóm 1 có 4 câu, nhóm 2 có 2 câu với `points` null → điểm = `{4,4,3,3}` và `{4,3}`; `exam_delete_group` nhóm 1 → nhóm 2 `first_number = 1`; câu mới thêm vào nhóm 2 có điểm của câu 3 (Review Focus 2).
  - giáo viên B gọi `exam_save_group` lên đề của A và lên đề hệ thống → 42501 (Review Focus 3); giáo viên A tạo đề riêng và soạn được.
  - sau `editor_publish_exam`, `exam_save_question` → lỗi của `assert_exam_draft` (Review Focus 4).
- [ ] **Step 2: Chạy** `dbone.sh supabase/tests/exam-authoring.sql` → FAIL (function chưa có).
- [ ] **Step 3: Viết các RPC trên và các lệnh drop.**
- [ ] **Step 4: Chạy lại** → PASS.
- [ ] **Step 5: Commit** `feat(exams): author groups and questions inside an exam`.

### Task 3: Kiểm tra đề và snapshot

**Files:**
- Modify: `supabase/migrations/20261116010000_exam_authoring_simple.sql`
- Modify: `supabase/tests/exam-authoring.sql`

**Interfaces:**
- Consumes: `exam_check_base(uuid)` và `exam_build_snapshot_base(uuid)` (có từ `20261115040000_exam_slots.sql`), Task 2.
- Produces: `exam_check(uuid)` trả cấu trúc cũ (`ready`, `issues`, `sections`, `items`) bỏ `points_source`, `slot_position`, `format_id`; mã lỗi mới: `answer_missing {position, number}`, `option_image_missing {position, number}`, `audio_missing {position}` (nhóm Nghe không có file), `audio_start_missing {position}` (đề `single`, nhóm không có mốc). Mã cũ bị bỏ: `slot_unfilled`, `slot_overfilled`, `format_mismatch`, `item_without_slot`, `format_violation`, `question_not_approved`. Snapshot: mỗi nhóm có `instruction`, `example`, `format: {code: 'exam', option_style: case option_kind when 'text' then 'text' else 'image' end, prompt_mode, option_kind}`; mỗi câu có `stem_boxes`, `option_columns` (của nhóm), `points` (của câu).

- [ ] **Step 1: Thêm test hỏng:** đề đủ 30 câu nhưng một câu thiếu đáp án → `answer_missing`; nhóm `option_kind='image'` có lựa chọn không ảnh → `option_image_missing` đúng `number` (Review Focus 5); đề `single` thiếu mốc → `audio_start_missing`; sửa hết → `ready = true`; snapshot nhóm có `format.option_kind = 'image_text'` và câu có `option_columns = 2` khi nhóm đặt 2; `keys.<ref>.points` = điểm câu.
- [ ] **Step 2: Chạy** → FAIL.
- [ ] **Step 3: Viết lại** `drop function exam_check, exam_snapshot_rows, exam_build_snapshot` rồi tạo lại wrapper trên `*_base` theo Interfaces.
- [ ] **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(exams): check and snapshot exams authored in place`.

### Task 4: Sửa các DB test còn lại

**Files:**
- Modify: `supabase/tests/exam-builder.sql`, `exam-attempts.sql`, `exam-offline-sync.sql`, `exam-shared-audio.sql`, `exam-trials.sql`, `personal-exams.sql`, `teacher-lists.sql`, `exam-structure.sql`, `media-library.sql`, `admin-dashboard.sql`, `personal-media.sql` (chỉ chỗ dựng dữ liệu bằng RPC hoặc cột đã bỏ)

- [ ] **Step 1: Chạy** `testdb.sh` → ghi danh sách file fail vào ledger.
- [ ] **Step 2:** Mỗi file: thay phần dựng đề (`editor_save_question_group`, `editor_save_question`, `editor_set_question_status`, `editor_save_exam_items`, `editor_place_exam_items`, `my_*`, `editor_save_exam`, `my_create_exam`) bằng `exam_create`/`exam_save_group`/`exam_save_question` trên khung đã nạp; xoá assertion về hành vi đã bỏ (duyệt câu, ngân hàng, blueprint sửa tay, sao chép nhóm hệ thống). Giữ mọi assertion về làm bài, chấm, lượt thử, đồng bộ, quyền.
- [ ] **Step 3: Chạy** `testdb.sh` → toàn bộ PASS.
- [ ] **Step 4: Commit** `test(exams): build exam fixtures through the authoring RPCs`.

### Task 5: Dữ liệu và domain phía web

**Files:**
- Create: `apps/web/src/features/admin/data/exam-authoring.ts`, `apps/web/src/features/admin/domain/exam-authoring.ts` (+ `.test.ts`), `apps/web/src/features/admin/hooks/use-exam-authoring.ts`
- Modify: `apps/web/src/features/admin/domain/exam-builder.ts` (bỏ mã lỗi khe/dạng, thêm 4 mã mới, bỏ `addGroupToSlot`, `itemsOf`, `withoutGroup`, `slotPosition`), `data/exam-builder-admin.ts` (bỏ `saveExam`, `saveExamItems`, `PointsSource`, group choices), `hooks/use-builder-site.ts` (thêm `mediaSpace: 'system' | 'personal'`), `index.ts`
- Delete: `data/builder-data.ts`, `data/my-question-bank.ts`, `data/question-bank-admin.ts`, `domain/question-format.ts`, `domain/question-bank.ts`, phần khe của `domain/exam-structure.ts` (`slotProblems`, `slotFirstNumbers`, `parsePoints`), `data/exam-structure-admin.ts` phần ghi, `hooks/use-format-summary.ts`, `hooks/use-blueprint.ts`, `hooks/use-question-group.ts`, `hooks/use-questions.ts`, và test của chúng

**Interfaces:**
- Produces:
  - `data/exam-authoring.ts`: `listFrames(client): Promise<ExamFrame[]>`, `createExam(client, draft: NewExamDraft): Promise<string>`, `updateExam(client, id, patch: ExamPatch): Promise<void>`, `readAuthoring(client, id): Promise<ExamAuthoring>` (parse bằng Zod), `saveGroup(client, examId, id: string | null, draft: GroupDraft): Promise<string>`, `deleteGroup`, `moveGroup(client, examId, id, delta: -1 | 1)`, `saveQuestion(client, examId, groupId, id: string | null, draft: QuestionDraft): Promise<string>`, `deleteQuestion`, `publishWithMedia(client, authoring: ExamAuthoring): Promise<void>` (gọi `publishMedia` cho mọi media `status = 'draft'` của đề hệ thống rồi `publishExam`).
  - `domain/exam-authoring.ts`: kiểu `ExamFrame`, `NewExamDraft {title, code, blueprintId, audioMode: AudioMode | null, personal}`, `AudioMode = 'single' | 'per_group'`, `OptionKind = 'text' | 'image' | 'image_text'`, `GroupDraft`, `QuestionDraft`, `ExamAuthoring`; `blankGroup(kind: OptionKind): GroupDraft`; `blankQuestion(group: Pick<GroupDraft,'optionKind'>, defaultPoints: number): QuestionDraft` (4 lựa chọn); `nextQuestionPoints(authoring, groupId): number` (= `frame.points[n-1]`, n = số câu kế tiếp của nhóm; vượt khung thì phần tử cuối); `parseTimestamp('1:05') → 65000`, `formatTimestamp(65000) → '1:05'` (null khi sai dạng); `questionProblems(draft, group): ('prompt' | 'answer' | 'optionImage' | 'optionText')[]`.
- [ ] **Step 1: Viết test hỏng** `domain/exam-authoring.test.ts`: `nextQuestionPoints` với frame `{points:[4,4,3]}` và nhóm đã có 2 câu → 3; `parseTimestamp('1:05') === 65000`, `parseTimestamp('1:5') === null`, `parseTimestamp('61') === 61000`; `formatTimestamp(65000) === '1:05'`; `questionProblems` với `image` và lựa chọn thiếu ảnh → chứa `'optionImage'`; `prompt_mode = 'hidden'` thì prompt rỗng không là lỗi.
- [ ] **Step 2: Chạy** `pnpm --filter @memox/web exec vitest run src/features/admin/domain/exam-authoring.test.ts --maxWorkers=2` → FAIL.
- [ ] **Step 3: Cài đặt** domain, data, hook (`useExamAuthoring(examId) → { state: 'loading' | 'failed' | { authoring, check }, reload }`, đọc `exam_authoring` và `exam_check` song song), xoá file cũ, sửa `index.ts`.
- [ ] **Step 4: Chạy** test trên → PASS; `pnpm --filter @memox/web exec tsc -b` báo lỗi chỉ ở các màn sẽ sửa ở Task 6 (ghi danh sách vào ledger).
- [ ] **Step 5: Commit** `feat(admin): client data for authoring an exam in place`.

### Task 6: Màn soạn đề và gỡ màn cũ

**Files:**
- Create: `apps/web/src/features/admin/components/media-field.tsx` (+ `.test.tsx`), `components/new-exam-dialog.tsx`, `components/exam-group-card.tsx`
- Modify: `components/question-dialogs.tsx` (`GroupDialog`, `QuestionDialog` nhận `GroupDraft`/`QuestionDraft` mới và `MediaField` thay picker; bỏ `rules`, bỏ chọn dạng), `screens/exam-screen.tsx` (soạn tại chỗ), `screens/exams-screen.tsx` (chỉ danh sách đề + `NewExamDialog`), `features/classes/screens/my-exams-screen.tsx` (dùng `NewExamDialog` với `personal: true`), `features/classes/components/library-tiles.tsx` (bỏ ô câu hỏi), `domain/admin-nav.ts` (bỏ mục câu hỏi), `l10n/messages/admin-content.ts` (+ vùng `class.` nếu có)
- Delete: routes `routes/_admin/admin/questions*.tsx`, `routes/_admin/admin/exams.blueprints.$blueprintId.tsx`, `routes/_app/teach/questions*.tsx`; screens `question-group-screen`, `questions-screen`, `blueprint-screen`, `classes/screens/my-questions-screen`, `my-question-group-screen`, `system-bank-screen`; components `question-format-dialog`, `slots-dialog`, `exam-builder-dialogs` (giữ `ExamVocabularyDialog`: chuyển sang `components/exam-vocabulary-dialog.tsx`), `exam-dialogs` (format/blueprint); test của chúng; sinh lại `routeTree.gen.ts` bằng `pnpm --filter @memox/web exec vite build`

**Interfaces:**
- Consumes: Task 5.
- Produces: `MediaField({ label, kind: 'audio' | 'image', value: MediaRef | null, space, onChange(ref: MediaRef | null) })` — nút có chữ "Tải tệp", `<input type="file" accept>` ẩn, gọi `uploadMedia(client, file, file.name, space === 'personal' ? { space } : {})`, hiện tên tệp và nút "Bỏ tệp"; lỗi qua `mediaFailureMessage`. `NewExamDialog({ open, onOpenChange, personal, onCreated(id) })` — tên, mã, cấp (từ `listFrames`, gộp theo `format_name`), kỹ năng, và với Nghe là cách đưa âm thanh (`SbChoiceChips`).
- Bố cục `ExamScreen` (khung 360 px, theo mục "Màn hình gọn"): thanh trên (← · ⋮ = Sửa thông tin, Từ vựng, Thử đề, Xem bản đề, Báo cáo, Mở lại / Gỡ, Xoá) → tên đề, "TOPIK Ⅰ · Nghe · 30 câu · 40 phút" → (Nghe `single`) `MediaField` file của đề → `SbMeter` số câu đã soạn / khung → danh sách `ExamGroupCard` (dải "Câu 1–4", câu dẫn rút gọn, mốc âm thanh, các câu với số, điểm, đáp án; menu ⋮ của nhóm: Sửa nhóm, Thêm câu, Lên, Xuống, Xoá) → nút "Thêm nhóm câu" → khung trạng thái với lỗi kiểm tra và nút "Xuất bản" (gọi `publishWithMedia`). Lỗi kiểm tra bấm vào thì cuộn tới nhóm của nó.
- [ ] **Step 1: Viết test hỏng** `media-field.test.tsx` (`renderWithIntl`, `uploadMedia` giả): chọn tệp → `onChange` nhận id; lỗi upload → hiện thông báo; "Bỏ tệp" → `onChange(null)`. Sửa `screens/exam-screen.test.tsx` (nếu có) hoặc tạo: render với `exam_authoring` giả 2 nhóm → thấy "Câu 1–4", "Câu 5–6"; xoá nhóm gọi `deleteGroup` sau `SbConfirmDialog`.
- [ ] **Step 2: Chạy** `vitest run src/features/admin/components/media-field.test.tsx src/features/admin/screens --maxWorkers=2` → FAIL.
- [ ] **Step 3: Cài đặt** các component, sửa màn, xoá route/màn/component cũ, xoá message không còn dùng (`rg -n "'admin\.(questions|blueprints|formats|slots)\." apps/web/src` phải rỗng ngoài file message rồi xoá khoá ở file message), sinh lại route tree.
- [ ] **Step 4: Chạy** `pnpm --filter @memox/web exec tsc -b`, `pnpm --filter @memox/web lint`, test trên và `src/architecture-guard.test.ts`, `src/l10n/messages.test.ts`, `src/shared/styles/design-token-guard.test.ts` → PASS (baseline kiến trúc chỉ được giảm; cập nhật theo hướng dẫn trong file test).
- [ ] **Step 5: Mở app** (`pnpm dev`, phiên admin thật đã đăng nhập hoặc e2e build) ở 360 px: tạo đề Nghe `single`, thêm nhóm có `<보기>` và lựa chọn ảnh; chụp ảnh, tự soát theo CLAUDE.md "Tự soát ảnh"; sửa lỗi thấy được.
- [ ] **Step 6: Commit** `feat(admin): author an exam on one screen and drop the question bank`.

### Task 7: Người học: chữ dưới ảnh

**Files:**
- Modify: `apps/web/src/features/exams/domain/exam-payloads.ts`, `domain/exam-model.ts`, `components/question-view.tsx` (+ test `.test.tsx`, `exam-payloads.test.ts`)

**Interfaces:**
- Produces: `ExamGroupFormat.optionKind: 'text' | 'image' | 'image_text'` (payload không có `option_kind` thì `option_style === 'image' ? 'image' : 'text'`).
- [ ] **Step 1: Test hỏng:** payload có `option_kind: 'image_text'` → `optionKind = 'image_text'`; payload cũ không có → suy đúng; `question-view` với `image_text` hiện cả ảnh (alt = body) và chữ dưới ảnh; với `image` chỉ ảnh.
- [ ] **Step 2: Chạy** `vitest run src/features/exams/domain/exam-payloads.test.ts src/features/exams/components/question-view.test.tsx --maxWorkers=2` → FAIL.
- [ ] **Step 3: Cài đặt.**
- [ ] **Step 4: Chạy** → PASS.
- [ ] **Step 5: Commit** `feat(exams): show the caption under a picture option`.

### Task 8: E2E, tài liệu, gate

**Files:**
- Modify: `apps/web/e2e/exams.spec.ts`, `admin.spec.ts`, `a11y-admin.spec.ts`, `visual-exams.spec.ts`, `support.ts`, `exam-fixture.ts`, spec giáo viên (tìm bằng `rg -l "teach/questions|Thư viện câu hỏi|Câu hỏi của tôi" apps/web/e2e`), `apps/web/e2e/affected.json`
- Modify: `docs/product/features/topik-exam-domain.md` (thay §4.2b TPK-FMT-* bằng TPK-AUT-01..04: khung theo cấp + kỹ năng; nhóm thuộc một đề; âm thanh `single`/`per_group`; kiểm tra xuất bản; §4.1 nguồn điểm khung), `docs/product/features/topik-exam-client.md` §5.6 (`option_kind`), `docs/architecture/database/topik-exam-design.md` §3.9, `docs/plans/wbs.md` dòng 9.10, `docs/product/features/edu-platform.md` và `docs/product/business-rules.md` chỗ nói ngân hàng câu hỏi của giáo viên (QB-01, §6i), WBS YAML các task ngân hàng (`rg -ln "question_bank|ngân hàng" docs/implementation/wbs` → ghi `notes` "thay bởi soạn trong đề 2026-11-15"), đầu spec và plan cũ `2026-11-15-topik-question-formats*` thêm dòng "Đã thay bởi 2026-11-15-exam-authoring-simple".
- [ ] **Step 1:** Viết lại e2e: admin tạo đề TOPIK I Nghe `single` (mock `exam_list_frames`, `exam_create`, `exam_authoring`, `exam_check`, `media` upload trong `exam-fixture.ts`), thêm nhóm có `<보기>`, xuất bản; giáo viên tạo đề riêng ở `/teach/exams`; đề Đọc không có ô âm thanh; axe sạch ở màn soạn. Xoá spec/phần spec của màn đã xoá; cập nhật `affected.json`.
- [ ] **Step 2: Chạy** `pnpm e2e:affected --list` rồi `pnpm e2e:affected -- --workers=2` → PASS.
- [ ] **Step 3:** Sửa tài liệu; chạy `python3 -m arp_web validate ...` và `wbs report` như AGENTS.md.
- [ ] **Step 4: Chạy gate** `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm gate` (trên Windows bỏ biến nếu không có thư mục đó) và `testdb.sh` → PASS. Ba file unit test đã fail sẵn trên `origin/main` (`packaged-sql`, `pwa-update-prompt`, `schema-parity`) ghi rõ nếu còn fail.
- [ ] **Step 5: Commit** `docs(exams): authoring in place replaces the question bank` (+ e2e commit riêng `test(e2e): cover authoring an exam in place`).

---

## Tiến độ (cập nhật 2026-11-15)

- **Task 1: xong** (commit `97e06cd2`): migration phần schema + khung; `supabase/tests/exam-authoring.sql` phần khung qua; đã xoá 7 DB test lỗi thời.
- **Task 2: xong.** RPC `exam_list_frames`, `exam_create`, `exam_update`, `exam_save_group`, `exam_delete_group`, `exam_move_group`, `exam_save_question`, `exam_delete_question`, `exam_authoring` cùng helper nội bộ (`exam_section`, `exam_group_kind`, `assert_exam_media`, `assert_audio_mode`, `assert_exam_authoring`, `assert_exam_group`, `exam_audit`, `exam_renumber_items`, `exam_renumber_questions`, `exam_question_number`, `exam_authoring_media`) nối vào cuối migration; `exam-authoring.sql` qua (thêm test lên/xuống nhóm, nhóm Đọc có bài là `passage`, file âm thanh trên đề Đọc bị chặn, câu vào nhóm của đề khác bị chặn).
- **Task 3: xong.** `exam_check` (bỏ `question_not_approved`; thêm `answer_missing`, `option_image_missing`, `audio_missing`, `audio_start_missing`) và `exam_build_snapshot` (nhóm có `instruction`, `example`, `format {code:'exam', option_style, prompt_mode, option_kind}`; câu có `stem_boxes`, `option_columns` của nhóm, `points` của câu) bọc bản `*_base`. Test: đủ 30 câu rồi lần lượt thiếu đáp án/mốc, thiếu ảnh lựa chọn, sẵn sàng; xuất bản bằng `editor_publish_exam`; mở lại rồi xoá câu/nhóm đã vào phiên bản → `retired`.
- **Task 4: xong.** `pnpm test:db` qua toàn bộ. Fixture dùng chung `supabase/tests/exam-fixture.psql` (nạp bằng `\ir`, đuôi `.psql` nên `test-db.sh` không chạy riêng nó): `t.test_frame` (khung thử của định dạng riêng `topik-fixture`, phiên bản đếm từ 1), `t.test_exam` (ghi thẳng đề, nhóm, câu đã duyệt), `t.group_at`, `t.question_at`. `exam-attempts`, `exam-offline-sync`, `exam-trials` dựng đề hai kỹ năng bằng fixture (giữ nguyên mọi assertion về làm bài, chấm, đồng bộ, lượt thử); `exam-builder`, `exam-shared-audio`, `personal-exams`, `teacher-lists` dựng đề qua `exam_*`. Xoá `exam-structure.sql` (chỉ kiểm màn sửa blueprint/định dạng đã gỡ). `content-owners.sql` bỏ kiểm `reusable_by_teachers`.
- **Migration đã áp lên Supabase production (2026-11-14, chủ dự án đồng ý trong phiên):** lần áp đầu bị từ chối và rollback vì production có định dạng giấy đã đổi tên tay (`topik-i-pbt`, `topik-ii-listen-pbt`); migration được sửa để đưa định dạng giấy về `topik-i`/`topik-ii` rồi áp lại thành công. Đã xoá 2 đề, 2 phiên bản, 1 lượt làm, 15 nhóm, 40 câu, 2 blueprint. Bản ghi lịch sử được chỉnh về version `20261116010000` (công cụ ghi theo giờ áp). 24 function mới trùng md5 với bản cục bộ. **Từ đây migration này đã áp: không sửa nữa, thay đổi DB sau phải là migration mới.** Web đang chạy trên production vẫn gọi RPC cũ (ngân hàng, `editor_save_exam`…) nên màn soạn đề của admin/giáo viên lỗi cho tới khi phần web (Task 5–6) được deploy.
- **Task 7: xong.** `ExamGroupFormat.optionKind` (`exam-payloads.ts`: payload không có `option_kind` thì lấy theo `option_style`); `QuestionView` in chữ dưới ảnh khi `image_text`. Test: `exam-payloads.test.ts`, `question-view.test.tsx`; `vitest run src/features/exams` 117/117.
- **Task 5: xong** (commit `3fc2f25f`): domain/data/hook soạn đề phía web (`exam-authoring.ts` ×2, `use-exam-authoring.ts`), xoá data/domain/hook của ngân hàng, dạng câu, blueprint.
- **Task 6: xong** (commit `49531920`): màn soạn tại chỗ (`ExamScreen`, `ExamGroupCard`, `MediaField`, `NewExamDialog`, hộp thoại nhóm/câu mới), xoá route/màn ngân hàng, dạng, blueprint (admin và `/teach`), ~360 khoá i18n; ảnh 360 px đã soát.
- **Task 8, phần e2e: xong.** Viết lại `admin.spec.ts` (admin tạo đề TOPIK I Nghe `single`, tải âm thanh, thêm nhóm có `<보기>` và lựa chọn tranh, xuất bản cùng tệp; đề Đọc không có ô âm thanh; đề có lỗi kiểm tra, đổi chỗ/xoá nhóm, xem lại), `a11y-admin.spec.ts` (axe: danh sách đề, hộp thoại đề mới, màn soạn, hộp thoại nhóm và câu, xem lại, báo cáo), `classes.spec.ts` (giáo viên tạo đề riêng ở `/teach/exams` không nhập mã, soạn nhóm, tải âm thanh vào không gian riêng và báo hết dung lượng, thi thử, đề người khác không tìm thấy), `visual-admin.spec.ts`, `exams.spec.ts`; `class-fixture.ts` bỏ mock ngân hàng/blueprint. Tài liệu (`7c2168c5`) và WBS YAML (`f3a0c5fa`: BE-011, BE-030, UI-010, UI-020 → `DEFERRED`, bằng chứng của UI-009/UI-011 trỏ sang file mới; validator 0 lỗi, sinh lại `coverage-report.md`) xong.
- **Task 8, gate: xong (2026-11-14, trên `f013aa78`, nhánh đã chứa `origin/main` mới nhất).** `pnpm test:db`: `test-db: ok`. `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm gate`: typecheck và lint sạch; unit theo diff 124 file / 860 test qua (+1 expected fail), 8 file / 441 test và 8 file / 122 test qua; e2e theo diff 219 qua, 26 bỏ qua (test chỉ chạy ở desktop), 0 lỗi.

**Quyết định đã đưa ra khi làm (Ruling):**
- Đánh số lại vị trí (`exam_items`, `questions`) qua dải dịch `+1000000` thay vì số âm: cả hai bảng có check `position > 0`.
- Xoá nhóm/câu mà một phiên bản đã xuất bản còn trỏ tới (`exam_version_index` không cascade): câu chuyển `retired` (nhóm chỉ bị gỡ khỏi đề), không xoá; số câu và `exam_authoring` bỏ qua câu `retired`. Xoá thật khi chưa phiên bản nào trỏ tới.
- Câu được lưu khi chưa có đáp án (không có dòng `question_answer_keys`); xuất bản mới đòi (`answer_missing`, Task 3). Câu Điền nhận đáp án qua `accepted`, câu trắc nghiệm qua `correct`; cả hai lưu ở `question_answer_keys.correct` như trước.
- Nhóm nhận thêm `transcript` trong JSON của `exam_save_group` (cột đã có, người học xem lời thoại sau khi nộp).
- Hàm media của màn soạn tên `exam_authoring_media`: `exam_media_json` đã có (snapshot dùng) với dạng khác.
- Bỏ cột `question_groups.reusable_by_teachers` (tính năng sao chép nhóm hệ thống bị gỡ theo spec §4).
- `exam_check` không còn trả `points_source`; `sections`/`items` giữ nguyên của bản base. `audio_missing` báo theo từng nhóm, kể cả đề `single` chưa có file (mọi nhóm cùng báo).
- Test về làm bài/đồng bộ/lượt thử dựng đề bằng fixture ghi thẳng bảng, không qua RPC soạn: các test này kiểm phần sau khi đề đã có, và cần đề hai kỹ năng (khung của app chỉ có một kỹ năng nên RPC soạn không dựng được); phía làm bài vẫn hỗ trợ nhiều phần.
- Xoá câu/nhóm chỉ có phiên bản **thử** trỏ tới: xoá thật và dọn các phiên bản thử đó (`exam_purge_trials`), như `editor_delete_question` cũ; chỉ phiên bản thật mới giữ câu ở trạng thái `retired`.
- `audio_missing` xét `question_groups.skill = 'listening'` từng nhóm, không theo kỹ năng của khung, để đúng cả với đề nhiều phần.
- Migration đưa định dạng giấy về đúng hai cấp (`topik-i`, `topik-ii`, tên "TOPIK I (paper)"/"TOPIK II (paper)"), xoá định dạng giấy khác: không còn màn sửa định dạng, và production đã có định dạng đổi tên tay khiến phần nạp khung không tìm thấy cấp.
- Lựa chọn `image_text`: ảnh để `alt=""` vì chữ in ngay dưới đã gọi tên lựa chọn (trình đọc màn hình không đọc hai lần); lựa chọn `image` giữ chữ làm `alt` như trước.
- Test DB đọc bảng qua helper `security definer` trong schema `t` (`t.grp`, `t.item_position`, `t.approved`): role `authenticated` không đọc thẳng được bảng có RLS mà không có policy.
- Bỏ `exam_blueprints_one_active_idx`: mỗi cấp giờ có một khung đang dùng cho mỗi kỹ năng; chỉ migration ghi blueprint. Giá nếu sai: ai đó chèn tay hai khung cùng kỹ năng.
- Điểm TOPIK I Đọc lấy từ đề TOPIK102 Đọc của chủ dự án (tổng 100): 31–33: 2·2·2; 34–39: 2·2·2·3·3·2; 40–42: 3·3·3; 43–48: 3·2·3·3·3·2; 49–50: 2·2; 51–60: 3·2·2·3·2·3·3·2·2·3; 61–62: 2·2; 63–66: 2·3·2·3; 67–70: 3·3·3·3.
- Ngưỡng cấp một kỹ năng: TOPIK I cấp 1 = 40, cấp 2 = 70; TOPIK II cấp 3..6 = 40, 50, 63, 77.
- (Task 5) Nháp nhóm/câu giữ `MediaRef {id, name, kind, status}` thay vì chỉ id: ô tệp hiện được tên tệp, và `publishWithMedia` biết tệp nào còn nháp mà không đọc lại; data layer chỉ gửi `media_id`.
- (Task 5) `questionProblems` trả `prompt`, `answer`, `optionImage`, `optionText`; hộp thoại chỉ chặn lưu với `prompt` và `optionText` (`DRAFT_PROBLEMS` = `answer`, `optionImage` vẫn lưu được, kiểm tra đề báo khi xuất bản), đúng như server cho lưu câu thiếu đáp án/ảnh. Lựa chọn của nhóm `image` cần ảnh hoặc chữ (ràng buộc `question_options_body_check`), nhóm `text`/`image_text` cần chữ.
- (Task 5) `parseTimestamp` nhận `m:ss`, `h:mm:ss` và số giây trơn (`61`), trả `null` khi sai dạng hoặc rỗng; `formatTimestamp(null) = ''`.
- (Task 5) `useExamAuthoring` trả `'loading' | 'failed' | 'notFound' | { authoring, detail }`: thêm `notFound` (đề không còn hoặc không phải của người gọi, 42501/22023 đọc như không có); `detail` là `ExamDetail` của `editor_get_exam` (chứa `check`, phiên bản, bộ từ vựng) vì `exam_check` không cấp cho `authenticated`.
- (Task 5) `exam-structure-admin.ts` bị xoá cả file (không chỉ phần ghi): `editor_list_exam_formats`, `editor_list_blueprints`, `editor_get_blueprint` đều đã drop. `exam-builder.ts` bỏ luôn các hàm sắp xếp phía client (`sectionViews`, `moveGroup`, `addGroup`…): server đổi chỗ nhóm (`exam_move_group`).
- (Task 5) Test `data/exam-authoring.test.ts` (môi trường node, `isolate: false`) không dùng `vi.mock`: client giả có `functions.invoke` để `publishMedia` thật chạy qua nó.
- (Task 6) Bố cục `ExamScreen` lấy đúng mục "Bố cục ExamScreen" của plan đã duyệt; không dựng 2–3 hướng mockup (chủ dự án đã duyệt plan).
- (Task 6) "Thêm câu" là hàng cuối danh sách câu của mỗi thẻ nhóm, không nằm trong menu ⋮ của nhóm (AGENTS: không lặp một chức năng ở hai chỗ; thêm câu là việc làm nhiều nhất). Menu nhóm: Sửa nhóm, Đưa lên, Đưa xuống, Xoá nhóm. Bấm một hàng câu mở hộp thoại câu; "Xoá câu" nằm trong hộp thoại đó (hỏi lại bằng `SbConfirmDialog`).
- (Task 6) "Xem lại đề" chuyển vào menu ⋮ của đề (trước là nút cạnh "Quản lý đề"): màn chỉ còn một hàng hành động chính ("Thêm nhóm câu") và nút "Xuất bản" trong khung trạng thái cuối màn.
- (Task 6) Lỗi `media_not_published` của tệp mà chính đề đang dùng (`mediaToPublish`) không hiện và không chặn nút "Xuất bản": `publishWithMedia` xuất bản chúng trước; server vẫn giữ kiểm tra làm lưới an toàn.
- (Task 6) Chọn một trong nhiều (cấp, kỹ năng, cách đưa âm thanh, loại lựa chọn, số cột, nội dung câu, loại câu) dùng `SbFilterChips` (chọn một, `aria-pressed`) qua `ChoiceField`, không dùng `SbChoiceChips` (chọn nhiều) như plan ghi.
- (Task 6) `NewExamDialog` nhận `codeFor?`: "Đề của tôi" truyền `examCodeFrom(title, takenCodes)` nên giáo viên không phải nhập mã (§6i.2 giữ nguyên); admin vẫn nhập mã. Hàm sinh mã nằm ở `classes`, truyền vào thay vì để `admin` import `classes` (tránh vòng import).
- (Task 6) `MediaField` có thêm "Đổi tệp" cạnh "Bỏ tệp" (đổi tệp âm thanh chung của đề là việc thường gặp); `accept` theo loại (`audio/*`, `image/*`), server vẫn kiểm loại và dung lượng.
- (Task 6) Nhóm mới lấy loại lựa chọn của nhóm cuối cùng (mặc định `text`); số cột mặc định 1 với chữ, 2 với tranh.
- (Task 8, e2e) `support.ts` thay `mockExamStructure`/`mockQuestionBank` và `mockExamBuilder` cũ bằng một backend soạn đề có trạng thái (`authoringBackend`, `mockExamBuilder(page, backend, { media })`): trả `exam_list_frames`, `exam_create`, `exam_update`, `exam_save_group`, `exam_save_question`, `exam_delete_*`, `exam_move_group`, `exam_authoring`, `editor_get_exam` (kiểm tra tính lại từ trạng thái, cùng mã lỗi với server), `editor_publish_exam`/`editor_reopen_exam`, bản xem lại; `media: true` thêm hàm `media` (tải lên cấp id `f1`, `f2`…, `publish` đánh dấu tệp). Đề không có trong backend đọc như của người khác (42501).
- (Task 8, e2e) Test xuất bản của admin dùng khung một câu (ghi trong test) để soạn đủ đề trong một test; khung thật vẫn là 4 khung của migration (`FRAMES`).
- (Task 8, e2e) `exam-fixture.ts` để RPC `exam_*` mà nó không xử lý rơi về route trước (`route.fallback()`) thay vì trả 404, để màn soạn và lượt thử dùng chung một trang.
- (Task 8, e2e) Chưa thêm e2e người học cho `image_text`: fixture người học chưa có lựa chọn ảnh (cần URL tệp qua hàm `media`); đã có unit test `question-view.test.tsx` (Task 7).
- (Task 8, e2e) Ảnh nền visual `admin-exams` (mobile, desktop), `admin-dashboard` (mobile, desktop: hàng đợi còn 3 hàng) và `admin-users` desktop (menu bên không còn "Ngân hàng câu hỏi") được cập nhật vì thay đổi có chủ đích.
- (Task 8, e2e) Ảnh nền `exam-detail` (mobile, desktop) cũng được ghi lại: nó đã lệch trên `origin/main` ("Đã tải về máy · 2 KB" thành "3 KB" sau khi `152c38df` làm lớn fixture đề), không do nhánh này.

**Chạy DB test trên máy có Docker/PostgreSQL:** `pnpm test:db` (toàn bộ). Chạy riêng một file: áp mọi migration lên PostgreSQL 17 trống sau `supabase/tests/stub-supabase.sql`, rồi `psql -v ON_ERROR_STOP=1 -f supabase/tests/exam-authoring.sql`; file in `exam-authoring: ok` khi qua.

**Ngoài kế hoạch:** áp migration lên Supabase production, push nhánh, mở PR đã làm (chủ dự án đồng ý 2026-11-14). Còn cần chủ dự án: merge vào `main`, deploy web (màn soạn trên production lỗi tới lúc đó), nhập lại đề 102.

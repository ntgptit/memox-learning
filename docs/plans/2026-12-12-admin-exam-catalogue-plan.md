# P4: danh mục đề thi — kế hoạch thực hiện

> Thực thi inline bằng `superpowers:executing-plans` trong một phiên (Lead giao, 2026-12-12). Bước có ô `- [ ]`. Hai phần: 4a (Task 1–5, nhánh `p4/exam-catalogue`), 4b (Task 6–11, nhánh `p4b/exam-blueprints` tạo từ 4a).

**Goal:** Admin quản lý kỳ thi, hình thức, khung đề kèm thang điểm, và cấu trúc template nhóm câu trên site quản trị, không đổi khung của đề đã có.

**Architecture:** RPC `security definer` miền `exams` (kiểm quyền bằng `fc_accounts_assert_admin_role` để ghi, `fc_accounts_assert_content_editor` để đọc; `fc_admin_write_audit` cùng transaction). Web thêm vào `features/exam-authoring`: `data/` gọi RPC + Zod, `domain/` kiểm phiếu, `ui/` vẽ, `screens/` nối; route mới trong `routes/_admin/admin/`.

**Tech Stack:** PostgreSQL plpgsql (test SQL thuần, `pnpm test:db`), React 19 + shadcn (`components/ui`), Vitest.

**Spec:** [`2026-12-12-admin-exam-catalogue-design.md`](2026-12-12-admin-exam-catalogue-design.md) (§6 là đặc tả); ràng buộc chung: [lộ trình](2026-12-12-admin-catalogue-roadmap.md) §5.

## Global Constraints

- Migration mới từ `20261212210000` (P3 dùng `20261212212000…` sau khi dời ra sau P4); đổi lại nếu `main` lúc gộp đã có mốc lớn hơn. Một mối quan tâm mỗi file; routine ở `supabase/schemas/public/functions/exams/<tên>.sql` giống hệt thân trong migration, `comment on function` đủ 7 khoá (`domain`, `primary_entity`, `purpose`, `reads`, `writes`, `access`, `sync_impact`).
- Mã lỗi: quyền `42501`; hình dạng sai `22023`; tham chiếu không có `23503`; trùng `23505`; trạng thái/luật không cho `23514`.
- Kỳ thi: mã `^[a-z0-9]+(-[a-z0-9]+)*$` ≤ 32, tên 1–80, thứ tự > 0. Hình thức: mã cấp cùng mẫu ≤ 16, tên cấp 1–40, tên 1–80, `pbt`/`ibt`, mã sinh ≤ 32.
- Khung: kỹ năng `listening`/`reading`; số câu 1–500; giây 1–86400; điểm 1–10000; câu đầu 1–1000; edition null hoặc 1–40; ghi chú ≤ 500; cấp 0–20. Template: nhãn 1–40, số câu 1–100.
- Routine mới vào `apps/web/src/infrastructure/supabase/rpc-names.ts` và `docs/backend-migration/rpc-signatures.json` (+ `count`, + số đếm trong `rpc-names.test.ts`); không vào `routine-mapping.csv`.
- Web: chỉ `components/ui` + `shared/ui`; chuỗi `admin.exams.*` ở `l10n/messages/admin-content.ts` đủ `vi` và `en`; không comment trong `apps/web/src`; không giá trị tuỳ ý, hex, màu Tailwind có sẵn; không số câu, thời lượng, điểm, ngưỡng cấp trong code hay chuỗi.
- Không áp production, không e2e; sync config do chủ dự án triển khai.

## Review Focus

1. **Đề nháp trên khung bị thay vẫn xuất bản được** (`fc_exams_check_base` không báo `blueprint_not_active` cho khung `retired`). Test ở Task 7.
2. **Ngừng dùng hình thức có đề đã xuất bản**: `fc_exams_list_formats` vẫn trả hình thức đó; tạo đề mới trên nó bị `23514`. Test ở Task 2.
3. **Sửa khung `active` đang có đề nháp**: khung cũ (phần thi, template, thang) giữ nguyên từng giá trị; bản mới là `draft`. Test ở Task 6.
4. **Đổi thứ tự hai nhóm template đã dùng** (chỉ thứ tự): không tạo dòng mới, không vướng chỉ mục vị trí duy nhất. Test ở Task 8.
5. **Mã kỳ thi gửi kèm khi sửa với hoa/khoảng trắng** (`' TOPIK '`): bị từ chối như đổi mã (`23514`), không âm thầm chuẩn hoá thành mã khác. Test ở Task 1 và `checkExamTypeDraft` ở Task 3.

---

### Task 1: Luật, sổ đăng ký 4a, RPC kỳ thi và hình thức

**Files:**
- Modify: `docs/product/features/topik-exam-domain.md` (TPK-PRN-01, TPK-AUT-01, mục mới TPK-BPR-05), `docs/product/features/admin-platform.md` §3
- Modify: `docs/screens/screens.yaml`, `actions.yaml`, `screen-states.yaml`, `route-samples.yaml` (+ `docs/_generated/screen-registry.md` sinh lại)
- Create: `supabase/migrations/20261212210000_create_fc_exams_list_exam_catalogue.sql`, `…210100_create_fc_exams_save_exam_type.sql`, `…210200_create_fc_exams_save_exam_format.sql` và ba file `supabase/schemas/public/functions/exams/<tên>.sql`
- Test: `supabase/tests/sql/exam-catalogue.test.sql`
- Modify: `docs/backend-migration/rpc-signatures.json`, `apps/web/src/infrastructure/supabase/rpc-names.ts`, `rpc-names.test.ts`

**Interfaces:**
- Produces: `fc_exams_list_exam_catalogue() returns jsonb` `{types: [{id, code, name, sort_order, active, format_count}], formats: [{id, type_id, code, level_code, level_name, delivery, name, active, frame_count, exam_count}]}` (types theo `sort_order, code`; formats theo `code, delivery`); `fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) returns uuid`; `fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) returns uuid`. Audit `exam.type_created|exam.type_updated` (`exam_type`), `exam.format_created|exam.format_updated` (`exam_format`), trước/sau theo thiết kế §6.1.

- [ ] Luật (thiết kế §6.5 phần 4a) và đăng ký (skill `screen-registry`): `SCR-A-EXAM-FORMATS` (route `/admin/exams/formats`, roles `[admin, editor]`, parent `SCR-A-SHELL`, `PLANNED`), hộp thoại `SCR-A-EXAM-TYPE-EDIT`, `SCR-A-EXAM-FORMAT-EDIT`; hành động `ACT-A-EXAM-FORMATS-ADD-TYPE`, `-ADD-FORMAT`, `-EDIT-TYPE`, `-EDIT-FORMAT`, `-RETRY`, `-CONFIRM`/`-CANCEL` của hai hộp thoại; state `LOADING`, `ERROR`, `OFFLINE`, `READY`, `READ-ONLY` (editor), `EMPTY` (không có hình thức) và `VALIDATION`, `SUBMITTING`, `REFUSED` của hộp thoại, theo mẫu `ST-A-COIN-PLANS-*`. `ui_inventory validate` + `generate` xanh; `qa_artifacts validate` xanh.
- [ ] **Test đỏ** `exam-catalogue.test.sql` (người dùng `…e1` admin, `…e2` editor, `…e3` học viên): học viên gọi list → `42501`; editor list được, editor save → `42501`; tạo kỳ thi `'jlpt-n'`… mã sai mẫu, 33 ký tự, tên rỗng, thứ tự 0 → `22023`; mã trùng `topik` → `23505`; sửa kỳ thi đổi mã (kể cả `' TOPIK '`) → `23514`; sửa không đổi gì → không thêm audit; tạo hình thức cho kỳ thi lạ → `23503`; cấp nửa vời (mã không tên) → `22023`; tạo `topik` + cấp `iii` + `pbt` → mã `topik-iii`; tạo trùng (`topik`, `ii`, `pbt`) → `23505`; sửa hình thức đổi hình thức thi/cấp/kỳ thi → `23514`; sửa tên, `active` → được, đúng một dòng audit có trước/sau; list đếm `frame_count`, `exam_count` đúng trên hình thức seed `topik-ii`/`pbt` (tìm theo mã, không cứng id).
- [ ] `pnpm test:db` → đỏ ở `exam-catalogue`.
- [ ] Ba routine theo thiết kế §6.1; thêm chữ ký vào `rpc-signatures.json`, tên vào `rpc-names.ts`.
- [ ] `pnpm test:db` xanh; `vitest run src/infrastructure/supabase/rpc-names.test.ts` xanh. Commit `feat(exams): RPC kỳ thi và hình thức thi (P4a)`.

### Task 2: Hình thức ngừng dùng chỉ chặn đề mới (quyết định 2)

**Files:**
- Create: `supabase/migrations/20261212210300_alter_fc_exams_create_exam_format_active.sql`, `…210400_alter_fc_exams_list_frames_format_active.sql`, `…210500_alter_fc_exams_list_formats_inactive.sql`; sửa ba file `schemas/` tương ứng
- Modify: `powersync/sync-config.yaml` (`SELECT id, code, delivery, name FROM exam_formats`), comment trong `apps/web/src/features/exams/data/sql/select-exam-formats.sql`
- Test: `supabase/tests/sql/exam-catalogue.test.sql` (thêm khối)

- [ ] **Test đỏ**: đặt `topik-ii`/`pbt` `active = false` (qua `fc_exams_save_exam_format`): `fc_exams_create_exam` trên khung của nó → `23514`; `fc_exams_list_frames` không còn khung của nó; `fc_exams_list_formats` vẫn trả nó khi có đề đã xuất bản (tạo một đề, xuất bản theo mẫu `exam-templates.test.sql`, trước khi tắt). Kỳ thi `topik` `active = false` → tạo đề `23514`.
- [ ] `pnpm test:db` đỏ → sửa ba routine → xanh.
- [ ] Sync config + comment SQL; `vitest run src/infrastructure/powersync` xanh (parity không đổi). Commit `feat(exams): hình thức ngừng dùng chỉ chặn tạo đề mới (P4a)`.

### Task 3: Web — dữ liệu và kiểm phiếu kỳ thi, hình thức

**Files:**
- Create: `apps/web/src/features/exam-authoring/domain/exam-catalogue.ts` (+ `.test.ts`), `data/exam-catalogue-admin.ts` (+ `.test.ts`), `hooks/use-exam-catalogue.ts`

**Interfaces:**
- Produces:
  - `ExamType = { id; code; name; sortOrder: number; active: boolean; formatCount: number }`, `ExamFormat = { id; typeId: string | null; code; levelCode: string | null; levelName: string | null; delivery: 'pbt' | 'ibt'; name; active; frameCount: number; examCount: number }`, `ExamCatalogue = { types: ExamType[]; formats: ExamFormat[] }`.
  - `ExamTypeDraft = { id: string | null; code: string; name: string; sortOrder: string; active: boolean }`; `ExamTypeProblem = 'code_invalid' | 'name_invalid' | 'sort_invalid'`; `checkExamTypeDraft(draft): { ok: true; input: ExamTypeInput } | { ok: false; problems }` (mã chỉ kiểm khi tạo; khi sửa gửi mã cũ nguyên văn).
  - `ExamFormatDraft = { id; typeId: string; levelCode: string; levelName: string; delivery: 'pbt' | 'ibt'; name: string; active: boolean }`; `ExamFormatProblem = 'type_required' | 'level_pair' | 'level_code_invalid' | 'level_name_invalid' | 'name_invalid' | 'code_too_long'`; `checkExamFormatDraft(draft, types)`; `formatCodeOf(typeCode: string, levelCode: string): string`.
  - `emptyExamTypeDraft(nextSort: number)`, `draftFromType`, `emptyExamFormatDraft(typeId)`, `draftFromFormat`.
  - `listExamCatalogue(client): Promise<ExamCatalogue>`, `saveExamType(client, input): Promise<string>`, `saveExamFormat(client, input): Promise<string>`; `useExamCatalogue(): { state: ServerRead<ExamCatalogue>; reload }`.

- [ ] **Test đỏ** domain: mã `'JLPT'`, `'a--b'`, 33 ký tự → `code_invalid`; tên 81 ký tự → `name_invalid`; thứ tự `'0'`, `'x'` → `sort_invalid`; sửa (`id` có) không kiểm mã; `formatCodeOf('topik', '')` = `'topik'`, `('topik','ii')` = `'topik-ii'`; cấp có mã không tên → `level_pair`; mã sinh 33 ký tự → `code_too_long`.
- [ ] **Test đỏ** data: list parse `format_count` dạng chuỗi; save gọi đúng tên RPC và tham số (`p_level_code: null` khi trống).
- [ ] Code; `vitest run` hai file xanh. Commit.

### Task 4: Web — trang "Kỳ thi và hình thức"

**Files:**
- Create: `routes/_admin/admin/exams.formats.tsx`, `features/exam-authoring/screens/exam-formats-screen.tsx` (+ `.test.tsx`), `ui/exam-formats-view.tsx`, `ui/exam-type-dialog.tsx`, `ui/exam-format-dialog.tsx`
- Modify: `features/admin/domain/admin-nav.ts` (+ test: mục `examFormats`, path `/exams/formats`, `WITH_EDITOR`, nhóm `exams`, sau `templates`), nhãn menu trong messages, `l10n/messages/admin-content.ts`, `app/routeTree.gen.ts` (sinh lại), `scripts/admin-rpc-fixture.mjs` (trả danh mục mẫu cho `fc_exams_list_exam_catalogue`), `docs/screens/route-samples.yaml`

- [ ] **Test đỏ** màn: admin thấy "Thêm kỳ thi", "Thêm hình thức", "Sửa" ở dòng; editor không thấy nút nào; hộp thoại sửa kỳ thi hiện mã chỉ đọc; lưu gọi RPC rồi toast `admin.exams.catalogue.saved` và đọc lại; `23505` → `admin.exams.catalogue.failed.duplicate`, `23514` → `…failed.fixed`, `42501` → `…failed.forbidden`; lỗi đọc → khối lỗi có "Thử lại".
- [ ] Code theo skill `ui`; route, menu, chuỗi vi+en.
- [ ] `vitest run` màn + `admin-nav.test.ts`, `typecheck`, `lint` xanh; `VITE_E2E=1 vite build` sinh route tree. Registry `SCR-A-EXAM-FORMATS*` → `EXISTING` kèm `impl`/`tests`. Commit `feat(admin): trang Kỳ thi và hình thức (P4a)`.

### Task 5: Kiểm chứng 4a và báo Lead

- [ ] `admin-wbs.md`: dòng P4 ghi 4a xong; nhật ký.
- [ ] Tự review (checklist `requesting-code-review`, ghi là tự review).
- [ ] `git fetch origin main && git merge origin/main` (giải xung đột với P3 nếu đã gộp: `admin-nav.ts`, messages, sổ đăng ký, mốc migration); `pnpm gate` một lần; `pnpm check:serve` nền; `pnpm -s verify:screen --route /admin/exams/formats --final yes` (+ `--click` mở hộp thoại); xem ảnh.
- [ ] Push; báo Lead; tạo nhánh `p4b/exam-blueprints` từ 4a.

### Task 6: RPC khung đề (lưu, phiên bản mới, đọc)

**Files:**
- Create: `supabase/migrations/20261212211000_create_fc_exams_list_frames_manage.sql`, `…211100_create_fc_exams_save_frame.sql` (+ helper nội bộ `fc_exams_check_frame_payload(p_frame jsonb, p_skill text) returns void` nếu thân quá dài, `revoke` khỏi mọi vai trò) và file `schemas/`
- Test: `supabase/tests/sql/exam-frames.test.sql`

**Interfaces:**
- Produces: `fc_exams_list_frames_manage() returns jsonb` (thiết kế §6.2, sắp theo `format code, delivery, skill, edition, version desc`); `fc_exams_save_frame(p_id uuid, p_frame jsonb) returns uuid`. Audit `exam.frame_created`, `exam.frame_updated`, `exam.frame_versioned` (`exam_blueprint`).

- [ ] **Test đỏ**: quyền (học viên/editor ghi → `42501`; editor đọc được); tạo khung `reading` cho `topik-ii`/`pbt` → `draft`, version = max + 1, một phần thi, thang `version = 1` với ngưỡng gửi lên; kỹ năng `writing` → `22023`; ngưỡng không bắt đầu ở 0, cấp cao điểm thấp hơn, ngưỡng vượt điểm tối đa → `23514`; `points` sai tổng → `23514`; sửa bản nháp → cùng id, giá trị mới, phần thi giữ id; sửa khung `active` seed (`topik-ii`/`pbt`/`reading`/edition `83–`) đang có một đề nháp → id mới `draft`, chép đủ nhóm template `active` (cùng số nhóm, nhãn, số câu), khung cũ giữ nguyên phần thi, ngưỡng và trạng thái `active`, đề nháp vẫn trỏ khung cũ; khung `retired` → `23514`; mỗi lần đúng một dòng audit.
- [ ] `pnpm test:db` đỏ → code → xanh; chữ ký + tên. Commit.

### Task 7: RPC trạng thái và xoá khung; đề nháp trên khung bị thay

**Files:**
- Create: `…211200_create_fc_exams_set_frame_status.sql`, `…211300_create_fc_exams_delete_frame.sql`, `…211400_alter_fc_exams_check_base_retired.sql` + `schemas/`
- Test: `supabase/tests/sql/exam-frames.test.sql`

**Interfaces:**
- Produces: `fc_exams_set_frame_status(p_id uuid, p_status text) returns void`, `fc_exams_delete_frame(p_id uuid) returns void`. Audit `exam.frame_status_changed` (`after` có `replaced`: id khung bị thay hoặc null), `exam.frame_deleted`.

- [ ] **Test đỏ**: kích hoạt bản nháp chưa có template → `23514`; bản nháp phiên bản mới (Task 6) kích hoạt → nó `active`, khung cũ `retired`, khung khác edition không đổi; `fc_exams_list_template_frames` chỉ còn bản mới cho cặp đó; đề nháp trên khung cũ: `fc_exams_check_exam` không có issue `blueprint_not_active` (còn có cho khung `draft` nếu cố trỏ bằng postgres); `active → retired` được, `retired → active` → `23514`; xoá khung `active` → `23514`; xoá bản nháp → mất cả phần thi, template, thang.
- [ ] Đỏ → code → xanh. Commit `feat(exams): RPC khung đề, thang điểm và phiên bản (P4b)` (gộp Task 6–7 nếu chung một commit).

### Task 8: RPC cấu trúc template nhóm câu

**Files:**
- Create: `…211500_create_fc_exams_save_section_templates.sql` + `schemas/`
- Modify: `docs/product/features/2026-11-23-exam-creation-from-templates.md` (§9.8)
- Test: `supabase/tests/sql/exam-section-templates.test.sql`

**Interfaces:**
- Produces: `fc_exams_save_section_templates(p_section uuid, p_groups jsonb) returns integer`; phần tử `{id?, label, question_count, instruction?, has_passage, question_content}`. Audit `exam.section_templates_saved` (`exam_blueprint_section`).

- [ ] **Test đỏ** (phần thi của bản nháp mới tạo ở đầu test, và phần thi seed `topik-ii`/`pbt`/`reading`/`83–` có một đề đã áp template): tổng ≠ số câu phần thi → `23514`, không đổi gì; nhãn trùng (hoa thường), số câu 0, `id` của phần thi khác → `22023`; gộp hai nhóm chưa dùng thành một → một dòng sửa tại chỗ, một dòng bị xoá, `first_question` liền nhau; đổi thứ tự hai nhóm đã dùng → cùng id, vị trí đổi, không dòng mới; đổi số câu nhóm đã dùng mà giữ nhãn → `23514`; đổi số câu nhóm đã dùng với nhãn mới → dòng cũ `active = false`, dòng mới `active`, nhóm của đề vẫn trỏ dòng cũ và `fc_exams_get_authoring` của đề vẫn trả số câu cũ; bỏ nhóm đã dùng → `active = false`; `fc_exams_check_template_ranges` true sau mọi lần lưu thành công; editor → `42501`; khung `retired` → `23514`.
- [ ] Đỏ → code → xanh. Luật §9.8. Commit.

### Task 9: Web — trang "Khung đề và thang điểm"

**Files:**
- Create: `routes/_admin/admin/exams.frames.tsx`, `features/exam-authoring/domain/exam-frame.ts` (+ test), `data/exam-frames-admin.ts` (+ test), `hooks/use-exam-frames.ts`, `screens/exam-frames-screen.tsx` (+ test), `ui/exam-frames-view.tsx`, `ui/exam-frame-dialog.tsx`, `ui/exam-frame-confirm.tsx`
- Modify: `admin-nav.ts` (`examFrames`, `/exams/frames`, `WITH_EDITOR`), messages, route tree, `scripts/admin-rpc-fixture.mjs`, sổ đăng ký (`SCR-A-EXAM-FRAMES`, `SCR-A-EXAM-FRAME-EDIT`, `SCR-A-EXAM-FRAME-CONFIRM` cho kích hoạt/ngừng dùng/xoá), `route-samples.yaml`

**Interfaces:**
- Produces: `ExamFrame` (các trường của §6.2, camelCase, `bands: { level: number; minTotal: number }[]`); `ExamFrameDraft` (chuỗi cho từng ô, `points: string`, `bands: { level: string; minTotal: string }[]`); `ExamFrameProblem = 'format_required' | 'edition_invalid' | 'note_invalid' | 'count_invalid' | 'seconds_invalid' | 'score_invalid' | 'first_invalid' | 'points_invalid' | 'points_sum' | 'bands_empty' | 'band_invalid' | 'bands_start' | 'bands_order' | 'bands_over'`; `checkExamFrameDraft(draft)`; `parsePoints(text: string): number[] | null` (tách bằng dấu phẩy/khoảng trắng; trống → `null`); `listFramesManage(client)`, `saveFrame(client, id | null, payload): Promise<string>`, `setFrameStatus(client, id, status)`, `deleteFrame(client, id)`.

- [ ] **Test đỏ** domain: mỗi problem ở trên một trường hợp; `parsePoints('2, 2 3')` = `[2,2,3]`, `parsePoints('')` = `null`, `parsePoints('2,x')` → `points_invalid`.
- [ ] **Test đỏ** màn: editor không thấy nút ghi; sửa khung `active` hiện lời báo "tạo bản nháp phiên bản mới", lưu xong chọn khung mới và toast `admin.exams.frames.versioned`; kích hoạt hỏi xác nhận và nêu khung bị thay; xoá chỉ có ở bản nháp, qua `ConfirmDialog`; mã lỗi `23514` → `admin.exams.frames.failed.rule`.
- [ ] Code, `typecheck`, `lint`, `vitest` xanh; registry `EXISTING`. Commit `feat(admin): trang Khung đề và thang điểm (P4b)`.

### Task 10: Web — sửa cấu trúc template

**Files:**
- Create: `features/exam-authoring/domain/section-templates.ts` (+ test), `ui/section-templates-dialog.tsx`
- Modify: `data/exam-templates.ts` (+ `saveSectionTemplates`, nguồn khung đổi sang `listFramesManage`), `hooks/use-group-templates.ts`, `screens/group-templates-screen.tsx` (+ test), `ui/group-templates-view.tsx`, messages, sổ đăng ký (`SCR-A-GROUP-TEMPLATES-STRUCTURE`, hành động mở/lưu/thêm/bỏ/đổi thứ tự)

**Interfaces:**
- Produces: `SectionGroupRow = { id: string | null; label: string; questionCount: string; hasPassage: boolean; questionContent: 'text' | 'image'; usedBy: number; original: { questionCount: number; hasPassage: boolean; questionContent: 'text' | 'image'; label: string } | null }`; `rangesOf(rows): { first: number; last: number }[]`; `checkSectionRows(rows, sectionCount: number): { ok: true; groups: SectionGroupInput[] } | { ok: false; problems: SectionRowProblem[]; total: number }` với `SectionRowProblem = { index: number; code: 'label_invalid' | 'label_taken' | 'count_invalid' | 'rename_needed' } | { index: -1; code: 'total_mismatch' }`; `saveSectionTemplates(client, sectionId, groups): Promise<number>`.

- [ ] **Test đỏ** domain: dải câu từ số câu; tổng lệch → `total_mismatch` kèm tổng; nhóm đã dùng đổi số câu giữ nhãn → `rename_needed`; nhãn trùng → `label_taken`.
- [ ] **Test đỏ** màn: nút "Sửa cấu trúc" mở hộp thoại với các nhóm hiện có; thêm, bỏ, lên/xuống; lưu gọi `fc_exams_save_section_templates` với `{p_section, p_groups}` đúng thứ tự; tổng lệch thì nút lưu tắt và hiện tổng.
- [ ] Code, kiểm, registry. Commit `feat(admin): sửa cấu trúc template nhóm câu của cả phần thi (P4b)`.

### Task 11: Kiểm chứng 4b và báo Lead

- [ ] `admin-wbs.md` (P4 ✅ hoặc 🟡 theo sự thật, 9.2, nhật ký); tự review; `git merge origin/main`; `pnpm gate` một lần; `verify:screen --route /admin/exams/frames --final yes`, `/admin/exams/templates`, `--click` cho hộp thoại; xem ảnh; push; báo Lead (việc của chủ dự án: áp migration, triển khai sync config).

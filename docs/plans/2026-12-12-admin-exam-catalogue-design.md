# P4: danh mục đề thi (kỳ thi, hình thức, khung đề, thang điểm, cấu trúc template nhóm câu)

Dự án P4 của [lộ trình danh mục dùng chung](2026-12-12-admin-catalogue-roadmap.md). Lead giao 2026-12-12 thay mặt chủ dự án; thiết kế này ghi các quyết định đã chốt và phần agent tự chọn (đánh dấu "Agent chọn").

## 1. Vì sao

Kỳ thi (`exam_types`), hình thức (`exam_formats`), khung đề (`exam_blueprints` + `exam_blueprint_sections`) và thang điểm (`exam_scoring_scales` + `exam_scoring_bands`) hôm nay chỉ đổi được bằng migration. Template nhóm câu sửa được chữ ※, nhãn và "lưu thành mẫu mới" từng nhóm, nhưng số câu, dải câu, thứ tự chỉ đổi bằng SQL (Q19b của [`exam-creation-from-templates.md`](../product/features/2026-11-23-exam-creation-from-templates.md) §9.6–9.7). P4 đưa các việc này lên site quản trị, có kiểm quyền ở server, lịch sử thao tác, và giữ đề đã có không bị đổi khung (TPK-BPR-02).

## 2. Hiện trạng (đối chiếu code và lịch sử git ngày 2026-12-12)

- **Lịch sử:** commit `2e0c8c751` (2026-11-10, PR #194, WBS 9.2) từng có màn `/admin/exams` + chi tiết blueprint và RPC `editor_save_exam_format`, `editor_save_blueprint`, `editor_save_blueprint_sections`, `editor_save_scoring_bands`, `editor_clone_blueprint`, `editor_set_blueprint_status`, `editor_delete_blueprint` (migration `20261110220000_exam_structure.sql`, test `supabase/tests/exam-structure.sql`). Commit `aac627d7f` (2026-11-22, "Adopt v1 database layout") thay toàn bộ bằng schema v1: bảng còn (cùng cột, thêm `edition`, `points`, `first_number`, `exam_types`, `exam_blueprint_groups`), chỉ còn `fc_exams_assert_blueprint_draft`; các RPC ghi và màn không được chuyển. Vì vậy `admin-wbs.md` 9.2 ghi "admin UI ✅" là sai từ 2026-11-22. **Dùng lại từ bản cũ:** mô hình trạng thái `draft → active → retired`, bản nháp mới sửa tại chỗ, "nhân bản thành phiên bản kế tiếp", luật kích hoạt (có phần thi, thang bắt đầu ở 0, cấp cao cần điểm cao hơn, không vượt tổng điểm), chỉ xoá bản nháp.
- **Mô hình hiện tại:** một "khung" là một blueprint có đúng một phần thi (một kỹ năng), kèm `edition` (khoảng kỳ thi, ví dụ `35–64`, `83–`). Một hình thức có nhiều khung `active` cùng lúc (theo kỹ năng × edition). Mỗi khung có một thang điểm (`version = 1`; `fc_exams_publish_exam` và `fc_exams_start_trial` đọc đúng bản này).
- **Đề trỏ tới khung:** `exams.blueprint_id`, `exam_versions.blueprint_id`, `exam_versions.scale_id`. Nhóm của đề trỏ template qua `question_groups.template_group_id`; `fc_exams_get_authoring`, `fc_exams_save_group`, `fc_exams_check_exam` đọc **trực tiếp** số câu, cờ, ※ từ dòng template, nên sửa tại chỗ một template đang dùng là đổi đề nháp.
- **`active` của hình thức hôm nay** ẩn đề khỏi danh mục của người học: `fc_exams_list_formats` lọc `f.active`, và luồng `global_exam_catalogue` chỉ đồng bộ `exam_formats WHERE active = true` (`exam-local-store.ts` dựng danh mục từ bảng đó). `fc_exams_create_exam` không kiểm hình thức hay kỳ thi.
- **Đề nháp trên khung `retired`** hôm nay không xuất bản được: `fc_exams_check_base` báo `blueprint_not_active`.

## 3. Quyết định của chủ dự án (2026-12-12, qua hộp hỏi, Lead chuyển)

1. Sửa khung đề hay template đang được dùng thì tạo **phiên bản mới**; **đề nháp giữ phiên bản cũ**, đề tạo mới dùng bản mới nhất; không đề nào tự đổi khung (TPK-BPR-02).
2. Hình thức `active = false`: **chỉ chặn tạo đề mới**; đề đã có và lượt thi của người học chạy bình thường.
3. **Editor chỉ xem** hai trang mới; admin thêm, sửa.

Đã có từ lộ trình: tổng số câu các nhóm khớp `question_count` của phần thi; dải câu liền nhau, không chồng, không hở; tìm khung theo (mã hình thức, hình thức, kỹ năng), không viết cứng id; RPC mới chỉ gọi hàm kiểm quyền có sẵn; mỗi thao tác ghi có `fc_admin_write_audit` cùng transaction.

## 4. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Admin thêm, sửa, ngừng dùng kỳ thi và hình thức trên trang "Kỳ thi và hình thức".
- Admin tạo khung (bản nháp), sửa bản nháp, kích hoạt, ngừng dùng, xoá bản nháp, và tạo phiên bản mới từ khung đang dùng, kèm thang điểm, trên trang "Khung đề và thang điểm".
- Admin sửa cấu trúc template nhóm câu của một phần thi (thêm, bớt, đổi thứ tự, số câu, nhãn, cờ) trên trang "Template nhóm câu", lưu một lần cho cả phần thi.
- Editor xem được hai trang mới, không thấy nút ghi.

**Không làm**
- Xoá kỳ thi, hình thức (chỉ ngừng dùng). Kỹ năng Viết, Nói (Q6: chưa hỗ trợ). Khung có nhiều phần thi (mô hình hiện tại một khung một kỹ năng). Thang điểm phiên bản 2 trên cùng khung (đổi thang = phiên bản khung mới). Cho editor vào trang Template nhóm câu (Q19b: chỉ admin).
- Đổi khung của đề đã có, kể cả đề nháp.

**Phản mục tiêu**
- Sửa khung hay template làm đổi một đề đã có (nháp hoặc đã xuất bản) hay kết quả cũ.
- Admin tạo được khung mà màn tạo đề không dùng được (kỹ năng Viết/Nói, template không phủ kín) ở trạng thái `active`.
- Ngừng dùng hình thức làm mất đề của người học khỏi danh mục hay làm hỏng lượt thi.
- Đề nháp trên khung đã bị thay không xuất bản được.
- Thao tác ghi không có dòng lịch sử thao tác cùng transaction (ADM-AUD-03); editor ghi được.

## 5. Các phương án đã cân nhắc

**Sửa khung đang `active` mà chưa đề nào dùng.** (a) Sửa tại chỗ khi chưa dùng, tạo phiên bản khi đã dùng: hai đường; khung `active` sửa tại chỗ đổi số câu thì template không còn phủ kín, mà sửa template lại đòi tổng khớp số câu, nên kẹt vòng. (b) **Chỉ bản nháp sửa tại chỗ; mọi sửa trên khung `active` tạo bản nháp phiên bản mới**, kích hoạt bản mới thì bản cũ chuyển `retired` (đúng mẫu `editor_clone_blueprint` + `editor_set_blueprint_status` của 9.2 cũ). Agent chọn **(b)**: một luật, không kẹt, chặt hơn TPK-BPR-02 chứ không lỏng hơn; khung `retired` không sửa được.

**Đề nháp trên khung đã bị thay.** (a) Giữ bản cũ `active` song song: màn tạo đề sẽ thấy hai khung cùng edition. (b) Bản cũ `retired` và `fc_exams_check_base` chỉ chặn khung `draft` (không còn chặn `retired`). Agent chọn **(b)**: `retired` nghĩa là "không cho đề mới", đúng quyết định 1 và cùng nghĩa với `active = false` của hình thức (quyết định 2).

**Template đang dùng đổi cấu trúc.** Giữ cách của Q26 (`fc_exams_save_group_template_as_new`): nhóm template đã có đề dùng mà đổi số câu hay cờ thì dòng cũ `active = false`, dòng mới thay chỗ, tên phải khác tên cũ; nhóm chưa dùng thì sửa tại chỗ; nhóm bị bỏ khỏi danh sách: chưa dùng thì xoá, đã dùng thì `active = false`. Khác Q26: lưu cả phần thi một lần (một lệnh, một transaction), vì đổi số câu một nhóm luôn kéo theo dải câu của các nhóm sau.

**Hình thức `active = false`** (quyết định 2). Chặn ở `fc_exams_create_exam` (thêm kiểm hình thức và kỳ thi đang dùng, `23514`) và ở các danh sách tạo đề (`fc_exams_list_template_frames` đã lọc; `fc_exams_list_frames` thêm lọc). Bỏ lọc `active` ở `fc_exams_list_formats` và ở luồng đồng bộ `exam_formats` để danh mục của người học không mất đề.

**Chia PR.** Agent chọn: **4a** (nhánh `p4/exam-catalogue`): kỳ thi + hình thức + thay đổi `active` của quyết định 2. **4b** (nhánh `p4b/exam-blueprints`, tạo từ 4a): khung đề + thang điểm + cấu trúc template. Khác chữ của Lead ("thang điểm" ở 4a): thang điểm là một phần của khung (một thang mỗi khung, đổi thang = phiên bản khung mới), nên đi cùng khung.

## 6. Thiết kế

### 6.1 Kỳ thi và hình thức (4a)

- `fc_exams_list_exam_catalogue() returns jsonb` (admin, editor: `fc_accounts_assert_content_editor`): `{types: [{id, code, name, sort_order, active, format_count}], formats: [{id, type_id, code, level_code, level_name, delivery, name, active, frame_count, exam_count}]}`; `exam_count` đếm `exams` (kể cả đã xoá mềm) trên các khung của hình thức.
- `fc_exams_save_exam_type(p_id uuid, p_code text, p_name text, p_sort_order integer, p_active boolean) returns uuid` (admin: `fc_accounts_assert_admin_role`).
  - Tạo (`p_id` null): mã đúng mẫu `^[a-z0-9]+(-[a-z0-9]+)*$`, ≤ 32 (`22023`); trùng mã `23505`. Tên `btrim` 1–80, thứ tự > 0 (`22023`).
  - Sửa: không tồn tại `22023`; **mã cố định** sau khi tạo (`p_code` khác mã cũ: `23514`; Agent chọn: mã là khoá để migration và mã đề tìm lại, như mã gói coin). Không đổi gì thì không ghi lịch sử.
  - Lịch sử: `exam.type_created` / `exam.type_updated`, `target_type = 'exam_type'`, trước/sau `{code, name, sort_order, active}`.
- `fc_exams_save_exam_format(p_id uuid, p_type_id uuid, p_level_code text, p_level_name text, p_delivery text, p_name text, p_active boolean) returns uuid` (admin).
  - Tạo: kỳ thi tồn tại (`23503`); cấp: mã và tên cùng có hoặc cùng trống, mã đúng mẫu ≤ 16, tên 1–40 (`22023`); hình thức `pbt` / `ibt` (`22023`); **mã hình thức sinh** = `<mã kỳ thi>` hoặc `<mã kỳ thi>-<mã cấp>` (Agent chọn: đúng cách bốn dòng TOPIK đang có, `topik-i`); quá 32 ký tự `22023`; trùng (mã, hình thức) hoặc (kỳ thi, cấp, hình thức) `23505`.
  - Sửa: kỳ thi, mã cấp, hình thức **cố định** (khác giá trị cũ: `23514`); sửa được tên, tên cấp (chỉ khi có cấp), `active`.
  - Lịch sử: `exam.format_created` / `exam.format_updated`, `target_type = 'exam_format'`, trước/sau `{code, delivery, name, level_name, active}`.
- **Quyết định 2:** migration sửa `fc_exams_create_exam` (khung `active` **và** hình thức `active` **và** kỳ thi `active` nếu hình thức có kỳ thi; ngược lại `23514`), `fc_exams_list_frames` (lọc hình thức và kỳ thi đang dùng), `fc_exams_list_formats` (bỏ `where f.active`). `powersync/sync-config.yaml`: `SELECT id, code, delivery, name FROM exam_formats` (bỏ `WHERE active = true`); không đổi cột nên không đổi publication, `schema.ts`. **Triển khai sync config là việc của chủ dự án**; trước khi triển khai, ngừng dùng một hình thức đang có đề thì máy người học vẫn ẩn đề đó (hôm nay không hình thức nào có đề mà `active = false`).
- `exam_types` không đồng bộ; `exam_formats` không thêm cột.

### 6.2 Khung đề và thang điểm (4b)

- `fc_exams_list_frames_manage() returns jsonb` (admin, editor): mỗi khung `{id, format_id, format_code, format_name, delivery, type_name, level_name, skill, edition, version, status, effective_from, regulation_note, question_count, duration_seconds, max_score, points, first_number, bands: [{level, min_total}], group_count, consistent, exam_count, published_count, replaces}`; `consistent` = `fc_exams_check_template_ranges`; `exam_count` đếm `exams`, `published_count` đếm `exam_versions`.
- **Phiếu khung** (`p_frame jsonb`): `format_id`, `skill` (chỉ khi tạo; `listening` / `reading`, khác thì `22023`), `edition` (null hoặc 1–40), `effective_from` (null hoặc ngày), `regulation_note` (≤ 500), `question_count` (1–500), `duration_seconds` (1–86400), `max_score` (1–10000), `first_number` (1–1000), `points` (null hoặc đủ số câu, mỗi câu ≥ 1, tổng bằng điểm tối đa), `bands` (≥ 1 dòng; cấp 0–20 không trùng; điểm không trùng; cấp cao cần điểm cao hơn; cấp thấp nhất bắt đầu ở 0; không ngưỡng nào vượt điểm tối đa). Sai hình dạng `22023`; sai luật thang `23514`.
- `fc_exams_save_frame(p_id uuid, p_frame jsonb) returns uuid` (admin). Khoá dòng khung `for update`.
  - `p_id` null: hình thức tồn tại (`23503`); tạo khung `draft`, `version = max(version của hình thức) + 1`, một phần thi (`position = 1`), thang `version = 1` và các ngưỡng. Lịch sử `exam.frame_created`.
  - Khung `draft`: sửa tại chỗ (cập nhật dòng phần thi, không xoá, để template của nó giữ liên kết); thay ngưỡng. Lịch sử `exam.frame_updated` kèm trước/sau.
  - Khung `active`: **tạo bản nháp phiên bản mới** từ khung này với phiếu mới: cùng hình thức, kỹ năng (`skill` trong phiếu bị bỏ qua), chép mọi nhóm template `active` của phần thi sang phần thi mới (id mới), thang mới. Khung cũ không đổi. Trả id bản mới. Lịch sử `exam.frame_versioned`, `after.from = <id cũ>`.
  - Khung `retired`: `23514`.
- `fc_exams_set_frame_status(p_id uuid, p_status text) returns void` (admin).
  - `draft → active`: kiểm lại phiếu (thang, điểm từng câu) và template phủ kín phần thi (`fc_exams_check_template_ranges`; khung không có nhóm template cũng bị từ chối, vì màn tạo đề chỉ nhận khung có template), ngược lại `23514`. Khung `active` khác cùng (hình thức, kỹ năng, edition) chuyển `retired` (đó là "phiên bản mới thay bản cũ"; đề tạo mới dùng bản mới nhất, quyết định 1).
  - `active → retired`: không cho đề mới; đề đã có giữ nguyên.
  - Cùng trạng thái: không làm gì. Khác: `23514`. Lịch sử `exam.frame_status_changed`, trước/sau `{status}`, kèm id khung bị thay.
- `fc_exams_delete_frame(p_id uuid) returns void` (admin): chỉ khung `draft` không đề nào trỏ tới (`23514`); xoá kèm phần thi, template, thang (cascade). Lịch sử `exam.frame_deleted` kèm bản chụp.
- Migration sửa `fc_exams_check_base`: chỉ báo `blueprint_not_active` khi khung là `draft` (đề nháp trên khung `retired` vẫn xuất bản được, quyết định 1).
- Bảng `exam_scoring_scales`, `exam_scoring_bands` được đồng bộ; P4 chỉ thêm dòng (khung mới), không đổi cột, không đổi publication. Ngưỡng của khung đang dùng không bao giờ bị sửa (khung `active` chỉ đổi qua phiên bản mới), nên kết quả cũ trên máy không đổi.

### 6.3 Cấu trúc template nhóm câu (4b)

- `fc_exams_save_section_templates(p_section uuid, p_groups jsonb) returns integer` (admin), trả số nhóm `active` sau khi lưu. `p_groups` là danh sách theo thứ tự: `{id?, label, question_count, instruction?, has_passage, question_content}`; cờ khác (`has_example`, `has_passage_image`, `has_transcript`, `option_kind`, `option_columns`, `prompt_mode`, `question_contents`) lấy từ dòng cũ, nhóm mới lấy mặc định của bảng (Agent chọn: giao diện chỉ mở các trường Q19b nêu).
  - Phần thi tồn tại (`23503`); khung `retired`: `23514`. Danh sách rỗng, nhãn rỗng/quá 40/trùng (không phân biệt hoa thường), số câu ngoài 1–100, `id` không phải nhóm `active` của phần thi này, `id` lặp: `22023`.
  - Câu đầu tính từ thứ tự và số câu (dải liền nhau, không chồng, không hở theo cách dựng); tổng khác `question_count` của phần thi: `23514`.
  - Mỗi nhóm có `id`: chưa đề nào dùng → sửa tại chỗ; đã dùng mà chỉ đổi thứ tự, nhãn, ※ → sửa tại chỗ (như `fc_exams_update_group_template_text` hôm nay); đã dùng mà đổi số câu hoặc cờ → dòng cũ `active = false`, chèn dòng mới, nhãn phải khác nhãn cũ (Q26; `23514`). `question_contents` chỉ giữ khi số câu không đổi.
  - Nhóm `active` của phần thi không có trong danh sách: chưa dùng thì xoá, đã dùng thì `active = false`.
  - Chèn và đổi vị trí theo hai bước (tắt hết rồi bật lại theo thứ tự mới) để chỉ mục `exam_blueprint_groups_section_position_active_idx` không vướng. Kiểm lại `fc_exams_check_template_ranges` trước khi xong.
  - Lịch sử `exam.section_templates_saved`, `target_type = 'exam_blueprint_section'`, trước/sau là danh sách `{label, first_question, question_count}`.
- Trang "Template nhóm câu" đổi nguồn danh sách khung sang `fc_exams_list_frames_manage` (khung `draft` và `active`, kỹ năng Nghe/Đọc) để admin dựng template cho bản nháp trước khi kích hoạt. Thêm nút "Sửa cấu trúc" mở hộp thoại sửa cả phần thi; phần sửa ※/nhãn từng nhóm và "lưu thành mẫu mới" có sẵn giữ nguyên.

### 6.4 Giao diện

- Menu nhóm Khảo thí (ADM-NAV-01, ADM-NAV-03): Đề thi · Template nhóm câu · Kỳ thi và hình thức (`/admin/exams/formats`, admin + editor) · Khung đề và thang điểm (`/admin/exams/frames`, admin + editor). Mỗi trang vào menu khi trang xong (4a thêm mục thứ ba, 4b thêm mục thứ tư).
- **Kỳ thi và hình thức:** hai khối bảng (kỳ thi; hình thức nhóm theo kỳ thi), mỗi dòng có trạng thái dùng/ngừng, số hình thức hoặc số khung, số đề. Admin: nút "Thêm kỳ thi", "Thêm hình thức", thao tác "Sửa" trên dòng mở hộp thoại; trong hộp thoại sửa, trường cố định hiện chỉ đọc. Editor: không có nút.
- **Khung đề và thang điểm:** danh sách khung (lọc theo hình thức và kỹ năng; hiện edition, phiên bản, trạng thái, số câu, thời gian, điểm, số đề dùng). Chọn một khung: chi tiết phần thi, điểm từng câu, bảng ngưỡng cấp. Admin: "Thêm khung" (bản nháp), "Sửa" (bản nháp: lưu tại chỗ; khung đang dùng: nói rõ sẽ tạo bản nháp phiên bản mới, đề hiện có giữ bản cũ), "Kích hoạt" (nói rõ khung nào bị thay), "Ngừng dùng" và "Xoá bản nháp" (hỏi xác nhận, `ConfirmDialog`).
- Không viết số câu, thời lượng, điểm hay ngưỡng cấp vào code hay chuỗi i18n (luật khu thi): mọi số đến từ DB hoặc người nhập; giới hạn kiểm phía client chỉ là giới hạn hình dạng của CHECK (giống server).
- Chuỗi qua `useT()` (vi, en) ở `l10n/messages/admin-content.ts` (`admin.exams.*`); chỉ `components/ui` + `shared/ui`; không comment.

### 6.5 Luật phải sửa

- `topik-exam-domain.md`: TPK-PRN-01 (cấu trúc là dữ liệu admin quản lý trên site quản trị), TPK-BPR-02 (chỉ bản nháp sửa tại chỗ; sửa khung `active` tạo bản nháp phiên bản mới; kích hoạt thay bản cũ cùng hình thức, kỹ năng, edition; đề nháp giữ bản cũ và vẫn xuất bản được), TPK-BPR-03 (luật kiểm phiếu và kích hoạt), TPK-AUT-01 (bỏ "không có màn sửa"), mục mới TPK-BPR-05 (kỳ thi, hình thức: mã cố định, `active = false` chỉ chặn đề mới).
- `exam-creation-from-templates.md`: thêm §9.8 (mở lại Q19, Q19b: số câu, dải câu, thứ tự sửa trên trang Template nhóm câu, lưu cả phần thi, nhóm đã dùng theo Q26).
- `admin-platform.md` §3: thêm hai trang vào nhóm Khảo thí; editor thấy hai trang mới.

## 7. Ràng buộc

- Đăng ký trước khi viết code: hai màn route mới, các hộp thoại (sửa kỳ thi, sửa hình thức, sửa khung, kích hoạt, ngừng dùng, xoá khung, sửa cấu trúc template), hành động, state; lô QA.
- Migration chỉ thêm, sau migration mới nhất của `main` lúc gộp; định nghĩa routine ở `supabase/schemas/public/functions/exams/`; `comment on function` đủ khoá; routine mới vào `rpc-names.ts` và `docs/backend-migration/rpc-signatures.json` (không thêm vào `routine-mapping.csv`, theo Lead).
- Test SQL cho từng RPC: quyền (học viên, editor đọc được nhưng không ghi, admin), giới hạn, phiên bản mới không đổi khung cũ, đề nháp trên khung bị thay vẫn qua `fc_exams_check_base`, lịch sử thao tác. Tìm khung seed theo (mã hình thức, hình thức, kỹ năng, edition), không viết cứng id.
- Unit test cạnh file cho domain (kiểm phiếu, sinh mã, tính dải câu) và màn.
- Áp migration lên production và triển khai `sync-config.yaml` là việc của chủ dự án.

## 8. Để lại cho người làm

- Bố cục từng trang và hộp thoại theo `DESIGN.md` và skill `ui`.
- Nhập điểm từng câu: một ô danh sách số (cách nhau bằng dấu phẩy hay khoảng trắng) kèm tổng hiện ngay; để trống nghĩa là không đặt điểm từng câu.
- Có hiện lịch sử phiên bản của một khung (chuỗi `replaces`) hay không: không bắt buộc.

# Thiết kế dữ liệu miền Khảo thí TOPIK (WBS 9.1)

> **Trạng thái: đã duyệt (chủ dự án, 2026-11-10).** Nghiệp vụ: [`../TOPIK_EXAM_DOMAIN.md`](../../product/features/topik-exam-domain.md) (mã `TPK-*`). Kế hoạch: [`../ADMIN_WBS.md`](../../plans/admin-wbs.md) M9. Migration của 9.2–9.6 viết theo bản này. A6 đã chốt 2026-11-11 (chỉ tự biên soạn); A7 đã chốt 2026-11-11 (đề tự tạo, không đối chiếu NIIED; admin tự nhập giá trị blueprint).

**Bổ sung 2026-11-11 (chốt cùng [`../TOPIK_EXAM_CLIENT.md`](../../product/features/topik-exam-client.md), luật TPK-PRC-*, TPK-MRK-01, TPK-VOC-01):** xem §3.6. Chỗ nào §3.6 khác §3.3–§3.5 thì §3.6 thắng.

Phạm vi: TOPIK I và II **Listening/Reading**, chấm tự động. Writing, AI chấm, người chấm, Community Review ngoài phạm vi (OPEN / DEFERRED), nhưng mô hình chừa chỗ để thêm không đổi cấu trúc (§7).

## 1. Nguyên tắc ràng buộc thiết kế

| Mã nghiệp vụ | Hệ quả cho dữ liệu |
|---|---|
| TPK-PRN-01 cấu trúc đề là dữ liệu có phiên bản | Số câu, thời lượng, điểm nằm ở `exam_blueprint_sections`, không ở code hay CHECK |
| TPK-PRN-02 đề đã xuất bản bất biến | `exam_versions` chụp toàn bộ nội dung; trigger chặn UPDATE/DELETE |
| TPK-PRN-03 nhóm câu hỏi được bảo toàn | `question_groups` → `questions`; đề ghép theo **group** có thứ tự |
| TPK-PRN-04 phân biệt PBT/IBT | `exam_formats.delivery`; blueprint thuộc một format |
| TPK-PRN-05 thang điểm có phiên bản | `exam_scoring_scales` gắn blueprint, kết quả ghi `scale_id` |
| TPK-PRN-06 kết quả thi tách khỏi SRS | Không khoá ngoại tới bảng thẻ/tiến độ/phiên học; số liệu thi có RPC riêng |
| TPK-ATT-02 đáp án không tới trình duyệt | Answer Key ở bảng riêng, không client nào đọc; chấm trong RPC |
| TPK-LIC-01 giấy phép | Mọi group/câu/media có `source_id` → `content_sources` (WBS 8.1); không xuất bản nếu nguồn `unknown` |

## 2. Sơ đồ quan hệ

```mermaid
erDiagram
  exam_formats ||--o{ exam_blueprints : has
  exam_blueprints ||--|{ exam_blueprint_sections : defines
  exam_blueprints ||--o{ exam_scoring_scales : scored_by
  exam_scoring_scales ||--|{ exam_scoring_bands : maps
  question_groups ||--|{ questions : contains
  questions ||--|{ question_options : offers
  questions ||--|| question_answer_keys : keyed_by
  questions }o--o{ content_tags : tagged
  question_groups }o--|| content_sources : from
  question_groups }o--o| media_assets : uses
  exams }o--|| exam_blueprints : follows
  exams ||--|{ exam_items : orders
  exam_items }o--|| question_groups : places
  exams ||--o{ exam_versions : publishes
  exam_versions ||--|| exam_version_keys : keyed_by
  exam_versions ||--o{ exam_attempts : taken_in
  exam_attempts ||--o{ exam_attempt_answers : saves
  exam_attempts ||--o| exam_results : graded_as
```

## 3. Bảng

Quy ước chung: khoá `uuid`; `created_at`, `created_by` (không khoá ngoại tới `auth.users` khi bản ghi phải sống sau tài khoản, như `admin_audit_logs`); RLS bật và **không** cấp quyền trực tiếp cho `anon`/`authenticated`: mọi đọc/ghi qua RPC (cùng mẫu `editor_*` của 8.1 và 8.2). Không bảng nào vào publication PowerSync hay `powersync/sync-config.yaml`.

### 3.1 Cấu trúc đề (9.2)

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `exam_formats` | `code` (`topik-i`, `topik-ii`), `delivery` (`pbt`/`ibt`), `name`, `active` | `unique (code, delivery)` |
| `exam_blueprints` | `format_id`, `version int`, `status` (`draft`/`active`/`retired`), `effective_from`, `regulation_note` | `unique (format_id, version)`; một `active` mỗi format |
| `exam_blueprint_sections` | `blueprint_id`, `skill` (`listening`/`reading`/`writing`), `position`, `question_count`, `duration_seconds`, `max_score` | `unique (blueprint_id, skill)`; số > 0 |
| `exam_scoring_scales` | `blueprint_id`, `version`, `status` | `unique (blueprint_id, version)` |
| `exam_scoring_bands` | `scale_id`, `level int`, `min_total` | `unique (scale_id, level)`; phủ kín, không chồng lấn (kiểm trong RPC lưu) |

Blueprint và scale đã được một `exam_versions` dùng thì **không sửa** (trigger); đổi cấu trúc = tạo phiên bản mới (TPK-BPR-02). `writing` có trong `skill` để blueprint khai báo được, nhưng RPC xuất bản từ chối blueprint có section `writing` cho tới khi phạm vi Writing được mở lại.

### 3.2 Ngân hàng câu hỏi (9.3)

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `question_groups` | `skill`, `kind` (`passage`/`audio`/`none`), `body`, `media_id → media_assets`, `source_id → content_sources`, `status` | `kind = audio` cần `media_id`; `source_id` bắt buộc |
| `questions` | `group_id`, `position`, `skill`, `type` (`mcq`/`fill`), `prompt`, `media_id`, `points`, `difficulty`, `status` (`draft`/`review`/`approved`/`retired`), `source_id`, `reviewed_by` | `unique (group_id, position)`; `skill` trùng skill của group |
| `question_options` | `question_id`, `position`, `body`, `media_id` | `unique (question_id, position)` |
| `question_answer_keys` | `question_id` (khoá), `correct` jsonb (vị trí đáp án hoặc danh sách đáp án chấp nhận), `explanation` | MCQ: đúng một đáp án (TPK-QST-01); **bảng bí mật** |
| `question_tags` | `question_id`, `tag_id → content_tags` | `primary key (question_id, tag_id)` |

Chuyển trạng thái: `draft → review → approved → retired`. `approved` là thao tác của `admin`, kể cả người soạn (A5 đã chốt). Câu đang nằm trong một `exam_versions` không xoá được, chỉ `retired` (TPK-QST-03). Câu hoặc group có nguồn `unknown` không được `approved` (TPK-LIC-01).

**Đã làm ở 9.3 (khác thiết kế một chút):** nhóm câu hỏi không có cột `status` riêng: vòng đời nằm ở từng câu, và nguồn/giấy phép kiểm theo nhóm cùng các tệp media lúc duyệt (câu hỏi không có `source_id` riêng; tệp media đã có nguồn của nó ở 8.2). Đáp án đúng lưu ở `question_answer_keys.correct` (số vị trí cho trắc nghiệm, mảng chữ cho điền đáp án). Câu chưa nằm trong đề nào nên chưa có chặn xoá/mở lại theo `exam_versions`: 9.4 thêm khi có bảng đó. Thứ tự câu trong nhóm theo thứ tự tạo (chưa có thao tác đổi chỗ).

### 3.3 Đề và xuất bản (9.4)

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `exams` | `code`, `title`, `format_id`, `blueprint_id`, `scale_id`, `status` (`draft`/`published`) | `unique (code)` |
| `exam_items` | `exam_id`, `position`, `group_id` | `unique (exam_id, position)`; thứ tự theo **group** (TPK-REL-01) |
| `exam_versions` | `exam_id`, `version int`, `blueprint_id`, `scale_id`, `snapshot jsonb`, `published_at`, `unpublished_at`, `published_by` | `unique (exam_id, version)`; **bất biến** |
| `exam_version_keys` | `version_id` (khoá), `keys jsonb` (`question_ref → đáp án`) | bất biến; không client đọc |

`snapshot` chứa group, câu, lựa chọn, media, điểm theo thứ tự đã ghép, **không** có đáp án; mỗi câu có `question_ref` ổn định trong version. Xuất bản (RPC `editor_publish_exam`) kiểm TPK-EXM-01: mọi câu `approved`; số câu, điểm, thời lượng khớp blueprint; mọi media tồn tại; mọi nguồn có giấy phép đã rõ; rồi ghi `exam_versions` + `exam_version_keys` + audit cùng một transaction, và **xuất bản media** của đề (WBS 8.2) để người thi đọc được. Ngừng xuất bản chỉ đặt `unpublished_at`: chặn Attempt mới, giữ bài đang làm và đã nộp (TPK-EXM-02). Sửa đề = tạo `exams` nháp mới từ version rồi xuất bản version mới (TPK-EXM-03).

**Đã làm ở 9.4 (khác thiết kế, 2026-11-11):**
- `exams` không có `format_id`, `scale_id`: suy ra từ blueprint; `exam_versions` ghi `blueprint_id` và `scale_id` đã dùng.
- Sửa đề đã xuất bản (TPK-EXM-03) là **mở lại** chính đề đó thành nháp (`editor_reopen_exam`); phiên bản đang phát hành vẫn chạy tới khi xuất bản phiên bản kế tiếp, lúc đó phiên bản cũ được đóng (`unpublished_at`). Không tạo bản ghi `exams` mới.
- Media: với Cloudflare R2, xuất bản media là việc của Edge Function `media` (chép sang bucket công khai), nên `editor_publish_exam` **không** tự xuất bản media mà chặn khi còn tệp chưa xuất bản (`media_not_published` trong `exam_check`). Ngược lại, `service_media_unpublish` từ chối gỡ tệp mà một phiên bản đang phát hành dùng.
- Xuất bản, ngừng xuất bản, xoá đề: chỉ `admin` (bảng §4 ghi "admin, editor"); đồng nhất với bộ thẻ mẫu và kích hoạt blueprint. Editor soạn, sắp xếp, mở lại.
- Xem lại (TPK-EXM-04): `editor_preview_exam` (bản nháp) và `editor_get_exam_version` (một phiên bản) trả snapshot **kèm đáp án và lời giải** cho admin/editor; người học vẫn chỉ nhận snapshot không có đáp án (9.5). Thêm `editor_list_question_groups` để chọn nhóm theo kỹ năng.
- `exam_check` là hàm kiểm duy nhất cho cả màn soạn và RPC xuất bản: blueprint đang dùng, không có phần Viết, số câu/điểm từng kỹ năng khớp, thứ tự theo phần thi, không còn câu nháp/chờ duyệt, nguồn có giấy phép, media đã xuất bản. Câu `retired` trong nhóm bị bỏ qua khi ghép.
- TPK-QST-03: `editor_delete_question` từ chối câu đã nằm trong một phiên bản (`exam_versions.question_ids`); `editor_delete_question_group` từ chối nhóm đang được ghép vào đề hoặc có câu trong một phiên bản.

### 3.4 Làm bài và kết quả (9.5, 9.6)

| Bảng | Cột chính | Ràng buộc |
|---|---|---|
| `exam_attempts` | `user_id → auth.users (on delete cascade)`, `version_id`, `status` (`in_progress`/`submitted`/`expired`), `started_at`, `deadline_at`, `submitted_at` | một Attempt `in_progress` mỗi (user, version); `deadline_at = started_at + tổng thời lượng` do server tính |
| `exam_attempt_answers` | `attempt_id`, `question_ref`, `answer jsonb`, `saved_at` | `primary key (attempt_id, question_ref)`; chỉ ghi khi `in_progress` và chưa quá hạn |
| `exam_results` | `attempt_id` (khoá), `section_scores jsonb`, `detail jsonb` (từng câu), `total_score`, `level`, `scale_id`, `graded_at` | bất biến; ghi bởi RPC nộp bài (TPK-GRD-01/03) |

Đồng hồ ở server: RPC lưu và nộp so với `deadline_at`, không tin giờ máy khách; quá hạn thì Attempt tự `expired` và vẫn chấm phần đã lưu. Kết quả luôn mang `scale_id` đã dùng nên không tính lại theo quy định mới (TPK-PRN-05).

### 3.5 Lịch sử và tiến bộ của người học (9.8, TPK-HIS-01..04)

Không thêm bảng mới: lịch sử là đọc từ `exam_attempts` + `exam_results` của chính người học. Để xem lại từng câu, lúc chấm RPC nộp bài ghi chi tiết vào `exam_results.detail jsonb` (`question_ref → {đã chọn, đúng/sai, điểm}`) và `section_scores` gồm điểm, số câu đúng/tổng và thời gian từng kỹ năng; bất biến cùng kết quả. Đáp án đúng và lời giải của một câu lấy từ `exam_version_keys`/`question_answer_keys` **chỉ trả sau khi Attempt đã nộp**.

| RPC (người học) | Trả về |
|---|---|
| `exam_list_my_attempts(p_format, p_limit, p_offset)` | Trang lịch sử: đề, định dạng, thời điểm, trạng thái, tổng điểm, cấp độ, `blueprint_version`/`scale_version`; mới nhất trước |
| `exam_get_my_result(p_attempt)` | Chi tiết một lần: điểm từng kỹ năng, đúng/tổng, thời gian, danh sách câu với lựa chọn của mình và (sau khi nộp) đáp án đúng, lời giải |
| `exam_my_progress(p_format)` | Chuỗi điểm theo thời gian của một định dạng (tổng và từng kỹ năng), điểm cao nhất, gần nhất, thay đổi so với lần trước, cờ "khác phiên bản/thang điểm" cho từng điểm |

Index: `exam_attempts (user_id, submitted_at desc)` và `exam_results (attempt_id)`. RLS/RPC: chỉ trả dòng của `auth.uid()`; người học khác và editor không đọc. Số liệu tiến bộ không vào `statistics` của SRS. Client: màn "Lịch sử thi" (danh sách + biểu đồ tiến bộ, dùng `SbDayBarChart` hoặc biểu đồ đường nếu cần theo `docs/archive/component-selection.md`) và màn chi tiết một lần thi; chỉ đọc, cần mạng (Attempt và kết quả ở server, §6).

### 3.6 Bổ sung cho client (2026-11-11)

| Chỗ | Thay đổi |
|---|---|
| `question_groups` | Thêm `transcript text` (lời thoại của đoạn nghe): bí mật như đáp án, không vào `snapshot` |
| `exams` | Thêm `vocabulary_deck_id → curated_decks` (tuỳ chọn), đặt bằng `editor_set_exam_vocabulary`; đọc từ đề hiện tại, không chụp vào phiên bản |
| `exam_version_transcripts` (mới) | `version_id` (khoá), `transcripts jsonb` (`mã nhóm → lời thoại`); trigger chép khi `exam_versions` được ghi; bất biến, không client đọc. `exam_version_keys` giữ nguyên như 9.4 |
| `exam_versions.snapshot` | Giữ nguyên như 9.4 (mã câu `q1…`, mã nhóm `g1…`, media `{id, kind, mime_type}`). Số thứ tự câu và các cờ `explanations`/`transcripts`/`vocabulary_deck_id` do RPC người học tính lúc đọc |
| `exam_attempts` | Thêm `mode` (`practice`/`mock`) và `skill` (null = cả đề). `mock` luôn cả đề và có `deadline_at`; `practice` luôn một phần và `deadline_at` null. Một lượt `in_progress` mỗi (user, version, mode, skill) |
| `exam_attempt_answers` | `question_ref text` (mã câu trong phiên bản); thêm `time_ms` (client gửi, cộng dồn), `checked_at`, `is_correct` (Luyện tập: câu đã kiểm tra thì khoá) |
| `exam_results.detail` | Mỗi câu thêm `time_ms` và `answered` |
| `exam_question_marks` (mới) | `user_id → auth.users on delete cascade`, `version_id`, `question_ref text`, `bookmarked`, `note` (≤ 1000), `updated_at`; khoá chính (`user_id`, `version_id`, `question_ref`) |
| RPC người học thêm | `exam_list_formats`, `exam_get_overview`, `exam_check_answer`, `exam_discard_attempt`, `exam_set_mark`, `exam_list_my_marks`; `exam_start_attempt(p_version, p_mode, p_skill)`, `exam_save_answer(…, p_time_ms)`, `exam_list_my_attempts(p_format, p_exam, …)` |
| Hết hạn | Mọi hàm đọc lượt chốt lượt Thi thử quá hạn (chấm phần đã lưu, `expired`) trước khi trả |
| Media | Edge Function `media` thêm action `read-urls` (nhiều `id` một lần); `snapshot` không chứa URL |
| `exam_version_index` (mới) | `version_id`, `ref`, `number`, `skill`, `group_ref`, `type`, `points`, `question_id → questions` (không cascade); khoá chính (`version_id`, `ref`); trigger ghi khi `exam_version_keys` được ghi; bất biến, không client đọc. Dùng cho lưu, kiểm, chấm đáp án |
| Giữ tệp | Tệp còn được giữ (không gỡ xuất bản, nên không xoá) khi một phiên bản dùng nó đang mở **hoặc** có lượt làm (`exam_media_in_use`, thay `service_media_unpublish` của 9.4, thêm trigger trên `media_assets`) |

### 3.7 Lượt thử của người biên soạn (2026-11-12, TPK-TRY-01..04)

`supabase/migrations/20261112010000_exam_trials.sql`, `supabase/tests/exam-trials.sql`.

| Chỗ | Thay đổi |
|---|---|
| `exam_versions.trial` | `true` = ảnh chụp bản nháp để thử: luôn đóng (`unpublished_at` có giá trị, ràng buộc `exam_versions_trial_closed`), mang số của lần xuất bản kế tiếp nhưng không giữ số đó (khoá duy nhất `(exam_id, version)` chỉ áp cho phiên bản thật) |
| `exam_attempts.trial` | `true` = lượt thử; lượt trên phiên bản thử bắt buộc là lượt thử (trigger). Một lượt đang làm mỗi (user, version, mode, skill, trial) |
| RPC | `editor_start_trial(p_exam, p_mode, p_skill)`: admin/editor; bản nháp → chụp (hoặc dùng lại ảnh chụp không đổi), đã xuất bản → phiên bản đang mở; trả lượt như `exam_start_attempt`. `editor_list_trials(p_exam)`: lượt thử của chính người gọi |
| Lọc | Mọi RPC người học (`exam_list_published`, `exam_list_my_attempts`, `exam_my_progress`, `exam_get_overview`, `exam_list_my_marks`, `exam_start_attempt`), `admin_exam_report`, `exam_media_in_use`, và `editor_get_exam`/`editor_list_exams`/`editor_publish_exam` bỏ qua phiên bản thử và lượt thử |
| Xoá | `exam_purge_trials`: xoá phiên bản thử cùng lượt, dấu, chỉ mục, đáp án, lời thoại của nó; gọi từ `editor_delete_question`, `editor_delete_question_group`, `editor_delete_exam`. Guard bất biến chỉ cho xoá hàng của phiên bản thử |
| Cờ | Xoá `app_settings` `feature.exam` |

### 3.8 Một tệp nghe cho cả phần Nghe (2026-11-15, TPK-PRN-03)

`supabase/migrations/20261115000000_exam_shared_section_audio.sql`, `supabase/tests/exam-shared-audio.sql`.

Hai cách dựng phần Nghe, cùng một mô hình:

- **Mỗi nhóm một đoạn:** nhóm `audio` có tệp riêng, `audio_start_ms` null, phát từ 0 (như trước).
- **Cả phần một tệp** (như đề TOPIK giấy): nhiều nhóm `audio` trỏ cùng `media_id`, mỗi nhóm giữ tiêu đề cụm câu của mình trong `body` ("[1~3] …") và ghi mốc bắt đầu của mình trong tệp bằng `audio_start_ms`.

| Chỗ | Thay đổi |
|---|---|
| `question_groups` | Thêm `audio_start_ms integer` (null hoặc ≥ 0, chỉ cho nhóm `audio`, ràng buộc `question_groups_audio_start_check`) |
| RPC | `editor_save_question_group(…, p_transcript, p_audio_start_ms default null)` và `my_save_question_group(…, p_transcript, p_audio_start_ms default null)`: nhóm không phải `audio` luôn lưu null. `editor_clone_question_group`, `my_clone_system_group` chép mốc |
| `exam_versions.snapshot` | Nhóm có `audio_start_ms` khi mốc được đặt; không có khoá này khi null, nên đề dựng trước đó cho ra snapshot y như cũ (xuất bản và lượt thử so snapshot để dùng lại phiên bản) |
| Client | Trình phát giữ một `<audio>` cho các nhóm liền nhau dùng chung tệp: đang phát thì chạy tiếp sang nhóm sau như thi thật; đang dừng thì chờ ở mốc của nhóm mới; "Nghe lại từ đầu" về mốc của nhóm. Form nhóm câu có ô "Bắt đầu tại" (`m:ss` hoặc `h:mm:ss`) |

**Lượt làm, chấm, lịch sử (9.5, 9.6, 9.8) đã viết và đã áp lên Supabase 2026-11-11 (lịch sử 40 dòng = 40 file; 51 định nghĩa hàm, ràng buộc, index, trigger đối chiếu md5 khớp DB cục bộ):** `supabase/migrations/20261111080000_exam_taking.sql`, dựng trên bản 9.4 đã áp. Nó thêm `question_groups.transcript`, `exam_version_transcripts` (lời thoại chép theo phiên bản), `exams.vocabulary_deck_id`, các bảng `exam_attempts`, `exam_attempt_answers`, `exam_results`, `exam_question_marks` và RPC `exam_*` của người học (`exam_list_my_attempts` có thêm `p_state`). Mã câu ở các bảng này là mã trong phiên bản (`q1…`, kiểu text). Điểm làm khác §3.4–§3.6 và lý do: [`../TOPIK_EXAM_CLIENT.md`](../../product/features/topik-exam-client.md) §12. Migration này thay bản nháp `20261111070000_exam_attempts.sql` (một nhánh khác áp trước, chỉ có Thi thử): nó gỡ bảng và hàm của bản đó khi bảng còn trống, rồi tạo bản trên. `admin_exam_report(p_exam)` (admin, chỉ số tổng hợp theo phiên bản và theo câu, không nêu người học) giữ từ bản nháp, viết lại cho các bảng này; màn của nó chưa làm.

### 3.9 Soạn đề trong đề (2026-11-15, thay dạng câu hỏi và khe; TPK-AUT-01..04)

Migration `20261116010000_exam_authoring_simple.sql` (đã áp lên Supabase 2026-11-14); thiết kế `docs/product/features/2026-11-15-exam-authoring-simple-design.md`. Bản trước (`20261115010000`..`20261115050000`: `question_formats`, `exam_blueprint_slots`, `format_id`, `slot_position`, `points_source`, ngân hàng câu hỏi) bị gỡ; dữ liệu khu thi (đề, phiên bản, lượt làm, bài giao, nhóm, câu, blueprint) được đặt lại.

| Bảng / cột | Nội dung |
|---|---|
| `exam_formats` | Bản giấy chỉ còn `topik-i`, `topik-ii` (migration đưa các định dạng giấy về hai cấp) |
| `exam_blueprints` | Bốn khung `active`: mỗi cặp cấp + kỹ năng một khung, một phần thi (bỏ ràng buộc một blueprint `active` mỗi định dạng) |
| `exam_blueprint_sections` + | `points int[]` (điểm từng câu; đủ số câu, tổng = `max_score`, kiểm bằng `int_array_sum`) |
| `exams` + | `audio_mode` (`single` / `per_group`, null với Đọc), `audio_media_id` |
| `question_groups` + | `option_kind` (`text`/`image`/`image_text`), `option_columns` (4/2/1), `prompt_mode` (`shown`/`hidden`); giữ `instruction`, `example`, `audio_start_ms` (mốc được lưu trước khi có tệp) |
| `exam_items` | unique `group_id`: một nhóm thuộc đúng một đề |
| `question_options` | lựa chọn chỉ có ảnh được phép (chữ rỗng khi có `media_id`) |

RPC (chung cho site quản trị và giáo viên, quyền theo `assert_exam_writable`): `exam_list_frames`, `exam_create`, `exam_update`, `exam_save_group`, `exam_delete_group`, `exam_move_group`, `exam_save_question`, `exam_delete_question`, `exam_authoring`. `exam_check` thêm `answer_missing`, `option_image_missing`, `audio_missing` (`audio_start_missing` đã bỏ ở `20261119010000_exam_audio_start_optional`: mốc của đề `single` là tuỳ chọn), bỏ mã của khe và `question_not_approved`; `exam_build_snapshot` ghi `format {code:'exam', option_style, prompt_mode, option_kind}`, `option_columns` của nhóm, `points` của câu. Không đổi PowerSync.

## 4. Quyền và RPC

| Nhóm | RPC (chỉ qua RPC, `SECURITY DEFINER`, `revoke ... from public, anon`) | Ai gọi |
|---|---|---|
| Cấu trúc đề | `editor_list/save_exam_format`, `editor_save_blueprint`, `editor_activate_blueprint`, `editor_save_scoring_scale` | admin, editor |
| Ngân hàng | `editor_list_questions`, `editor_save_question_group`, `editor_save_question`, `editor_set_question_status`, `editor_clone_question` | admin, editor (duyệt: chỉ admin) |
| Đề | `editor_save_exam`, `editor_preview_exam`, `editor_publish_exam`, `editor_unpublish_exam` | admin, editor |
| Người thi | `exam_list_published`, `exam_start_attempt`, `exam_save_answer`, `exam_submit_attempt`, `exam_get_my_attempt`, `exam_get_my_result`, `exam_list_my_attempts`, `exam_my_progress` (§3.5) | người học đã đăng nhập, chỉ dữ liệu của mình |
| Báo cáo | `admin_exam_report` (số lượt, điểm trung bình, tỉ lệ đúng theo câu; tổng hợp) | admin |

- Người học **không** đọc `question_answer_keys`, `exam_version_keys`, hay bài của người khác (TPK-ATT-03). `exam_start_attempt` trả `snapshot` (không đáp án); `exam_get_my_result` chỉ trả sau khi nộp.
- Admin đọc bài làm của người học chỉ khi có quyền `support_read` (⚠ A3, chưa làm): mặc định chỉ số liệu tổng hợp (ADM-PRV-01).
- Mọi thao tác biên soạn và xuất bản ghi `admin_audit_logs` qua `write_admin_audit` (mã `exam.*`, `question.*`).
- Policy dùng `is_content_editor()` (đã có) cho biên soạn; không thêm vai trò mới.

## 5. Âm thanh và hình ảnh

Dùng thư viện media của 8.2: bucket riêng tư `content-media`, một tệp **chỉ đọc được bởi người học khi `media_assets.status = 'published'`**. Vì vậy `editor_publish_exam` đặt media của đề thành `published`; ngừng xuất bản đề **không** tự gỡ media đã xuất bản nếu media còn dùng ở đề khác (đếm tham chiếu trong RPC). Nghe-lại không giới hạn lượt ở mức dữ liệu; giới hạn lượt nghe (nếu quy chế đòi) là quy tắc của màn làm bài, quyết định ở 9.5.

## 6. Tách khỏi SRS và đồng bộ

- Không khoá ngoại, view hay trigger nào nối bảng `exam_*` với `decks`, `cards`, `card_progress`, `study_sessions`.
- Số liệu thi nằm ở báo cáo riêng, không cộng vào dashboard học (ADM-ANA-03) và không đổi thống kê ngày.
- Không vào publication PowerSync: đề đã xuất bản cần có mạng để bắt đầu Attempt (đáp án và đồng hồ ở server). Hỗ trợ làm bài khi mất mạng nếu cần sau này là quyết định riêng, và khi đó chỉ `snapshot` (không đáp án) mới được cân nhắc đồng bộ.

## 7. Chừa chỗ, chưa làm

| Hướng sau | Chỗ đã chừa |
|---|---|
| TOPIK II Writing | `skill = 'writing'` và `type` mở rộng được; blueprint khai báo được section `writing` nhưng xuất bản bị chặn; bảng bài viết/đánh giá tạo khi phạm vi được mở lại |
| IBT | `exam_formats.delivery = 'ibt'`, blueprint riêng theo format |
| Người chấm, Community Review | không có bảng; `exam_results` chỉ có kết quả tự động (có thể thêm bảng đánh giá riêng sau) |

## 8. Còn mở trước khi viết migration

| ID | Câu hỏi | Ảnh hưởng tới thiết kế |
|---|---|---|
| A5 | ~~Ai duyệt~~ Đã chốt 2026-11-10: mọi admin soạn và duyệt, được tự duyệt | điều kiện chuyển `review → approved` |
| A6 | ~~Có quyền dùng đề TOPIK chính thức~~ Đã chốt 2026-11-11: chỉ ngân hàng tự biên soạn | chỉ ảnh hưởng nội dung nhập vào; mô hình đã gắn nguồn/giấy phép cho mọi mục |
| A7 | ~~Đối chiếu quy định TOPIK (PBT/IBT, thang điểm) với nguồn NIIED~~ Đã chốt 2026-11-11: đề tự tạo, không cần đối chiếu | **giá trị** của blueprint và scale đầu tiên (số câu, thời lượng, điểm, ngưỡng cấp); không đổi cấu trúc bảng |

## 9. Thứ tự làm sau khi duyệt

9.2 (cấu trúc đề) → 9.3 (ngân hàng) → 9.4 (đề, xuất bản) → 9.5 (làm bài) → 9.6 (chấm, báo cáo) → 9.8 (lịch sử và tiến bộ ở client) → 9.7 (kiểm chứng TOPIK I rồi II, gồm 9.8). Mỗi bước là một migration forward-only kèm `supabase/tests/*.sql` (RLS: người thường, editor, người học khác; đường âm của từng ràng buộc) và `pnpm test:db`.

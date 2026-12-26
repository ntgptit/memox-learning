# Học và thi khi không có mạng: đồng bộ dữ liệu site học

Ngày: 2026-11-12. Trạng thái: **chủ dự án duyệt 2026-11-12**. Bước 2 (dữ liệu) đã chạy trên production, xem §8. Bước 3 (chấm trên máy) có code, xem §9. Bước 4a (kho dữ liệu trên máy, connector) có code, xem §10. Bước 4b (màn hình đọc và ghi trên máy, hỏi tải đề) có code, xem §11. Bước 1 (luật) xong: các luật ở §2 đã sửa tại nguồn (`topik-exam-domain.md`, `topik-exam-client.md`, `AGENTS.md`), đánh dấu "chưa cài đặt" tới bước 4.

## 1. Quyết định của chủ dự án (2026-11-12)

| # | Quyết định |
|---|---|
| D1 | Site học dùng được khi không có mạng, kể cả khu thi. Dữ liệu site học đọc nằm trong database trên máy (PowerSync). Bảng chỉ dùng ở site quản trị **không** đồng bộ. |
| D2 | Đáp án, lời giải, lời thoại của đề đã xuất bản tải về máy **dạng rõ, không mã hoá**. Người biết dùng DevTools đọc được; chấp nhận vì đề đã được admin xuất bản và thi thử không xếp hạng. (Sau này có thể giới hạn đề nào người dùng nào được thấy.) |
| D3 | Thi thử tính hạn theo **giờ máy**. |
| D4 | Âm thanh và hình của đề chỉ tải khi người dùng đồng ý tải đề đó về máy (D7); không tự tải mọi đề. |
| D5 | Đồng bộ thêm: lịch sử thi của chính người dùng, bộ thẻ mẫu đã xuất bản. Cờ cấu hình công khai giữ như hiện tại (đọc qua mạng). |
| D6 | **App chấm bài, kể cả khi có mạng.** Nộp bài thì kết quả ghi xuống máy rồi đồng bộ dần lên server, để giảm tải và chi phí Supabase. Server không chấm lại. |
| D7 | Trước khi làm một đề **chưa có trên máy**, app hỏi có tải về không: tải thì học offline được; không tải thì chỉ học được khi có mạng. |
| D8 | Đề chưa có trên máy mà máy đang **không có mạng**: báo rõ là cần mạng để tải đề, không cho bắt đầu, tự thử lại khi có mạng. |

## 2. Luật bị thay

| Luật | Hiện tại | Sau thay đổi |
|---|---|---|
| TPK-ATT-02 | Đáp án không bao giờ xuống trình duyệt trước khi chấm | Đáp án của phiên bản **đã xuất bản** nằm trên máy khi đề có trên máy; app chỉ **hiện** đáp án khi quyền xem mở (câu đã kiểm tra, bài đã nộp) như cũ |
| TPK-PRC-01, TPK-GRD-01 và "client không bao giờ tự chấm" (AGENTS.md) | Server ghi, khoá câu và chấm | App kiểm tra câu, khoá câu và chấm bài (D6); server lưu kết quả app gửi lên |
| TPK-CLI-15, TPK-ATT-01 | Đồng hồ Thi thử theo giờ server, server đóng lượt quá hạn | Giờ máy (D3); app đóng lượt quá hạn khi mở lại |
| TOPIK_EXAM_CLIENT §1 "Ngoài phạm vi: làm bài khi mất mạng" | Ngoài phạm vi | Trong phạm vi |
| AGENTS.md "Khu thi thử: mọi dữ liệu đi qua RPC, không qua PowerSync" | RPC | Đọc từ database trên máy; ghi qua hàng đợi tải lên của PowerSync |

## 3. Đồng bộ những gì

Hiện có 58 bảng trong `public` (59 sau migration này); 21 bảng đang đồng bộ, thêm 19 bảng (14 bảng đề và bộ mẫu, 5 bảng dữ liệu riêng), tổng 40. Hộp thư thông báo ([`notifications.md`](../product/features/notifications.md)) thêm 2 bảng đồng bộ xuống (`notifications`, `notification_state`, luồng `user_data`, chỉ đọc ở máy) và một bảng cục bộ chỉ-chèn `notification_marks` (tải lên qua RPC `apply_notification_marks`), nên `schema-parity.test.ts` kiểm 42 bảng. Phần thêm chia bốn luồng:

**Luồng `exam_catalogue` (tự đồng bộ cho mọi người, nhỏ): danh mục để biết có đề nào**

| Bảng | Lọc / cột |
|---|---|
| `exam_formats` | mọi dòng (P4, 2026-12-12: hình thức ngừng dùng chỉ chặn tạo đề mới, TPK-BPR-05); `id, code, delivery, name` |
| `exams` | `id, vocabulary_deck_id` (tên và mã đề lấy từ `snapshot` của phiên bản, để tên của đề còn nháp không xuống máy) |
| `exam_versions` | mọi phiên bản, **không** gồm `snapshot`: `id, exam_id, version, scale_id, total_questions, total_score, total_seconds, published_at, unpublished_at`, cùng ba trích đoạn JSON của `snapshot`: `exam` (mã, tên), `format`, `sections` |
| `exam_scoring_scales`, `exam_scoring_bands` | mọi thang (nhỏ) | Để chấm cấp độ trên máy |

**Luồng `exam_content` (theo từng đề, chỉ khi người dùng tải: D7): nội dung và đáp án**

Tham số là `version_id`. Gồm `exam_version_contents` (bảng mới, xem dưới), `exam_version_keys`, `exam_version_transcripts` và `exam_version_index` (không gồm `question_id` của ngân hàng câu hỏi) của phiên bản đó.

Bảng mới `exam_version_contents (version_id, snapshot)`: bản sao `snapshot` do trigger ghi lúc xuất bản (phiên bản cũ được điền một lần). Lý do: một bảng không thể vừa đồng bộ thiếu cột (danh mục) vừa đồng bộ đủ cột (nội dung) cho cùng một dòng, và danh mục không nên kéo theo nội dung của mọi đề.

**Thêm vào luồng `user_data`: dữ liệu của chính người dùng**

| Bảng | Lọc | Thay đổi ở server |
|---|---|---|
| `exam_attempts` | `user_id = auth.user_id() AND trial = false` | Không |
| `exam_attempt_answers` | `user_id = auth.user_id() AND (trial IS NULL OR trial = false)` | **Thêm cột `user_id`** (điền từ lượt làm, trigger giữ đúng): lọc bằng subquery sẽ tạo một bucket cho mỗi lượt làm. Thêm cột `trial` theo cùng cách (2026-12-12, xem §8) |
| `exam_results` | `user_id = auth.user_id() AND (trial IS NULL OR trial = false)` | Thêm cột `user_id` và cột `trial` như trên |
| `exam_question_marks` | `user_id = auth.user_id()` | Không |
| `exam_mistake_vault` | `user_id = auth.user_id()` | Bảng mới (WBS-EXM-P2-03, migration `20261216170000`): ghi qua `fc_exams_upsert_mistake_vault`/`fc_exams_delete_mistake_vault`, server tự suy `exam_id` và `skill` |
| `exam_targets` | `user_id = auth.user_id()` | Bảng mới (WBS-EXM-P2-03): ghi qua `fc_exams_save_target`/`fc_exams_delete_target` |
| `deck_curated_origins` | `owner_id = auth.user_id()` | Không |

Trong `powersync/sync-config.yaml` hiện nay, sáu truy vấn của khu thi nằm ở luồng `user_exams`. Ba bảng của một lượt làm đều lọc `trial`, để lượt thử của admin/editor không xuống máy cùng đáp án và kết quả của nó. Hai bảng con viết `(trial IS NULL OR trial = false)`: cột chưa tồn tại được đọc là NULL, nên nếu config được deploy trước migration thêm cột (hoặc còn lại sau khi rollback migration đó), truy vấn không gỡ đáp án và kết quả nào khỏi máy; khi cột đã có (`NOT NULL`) thì nhánh NULL không bao giờ khớp.

**Luồng `curated_library` (tự đồng bộ cho mọi người): bộ thẻ mẫu đã xuất bản (D5)**: `curated_decks` (`status = 'published'`), `curated_cards` (thẻ của bộ đã xuất bản, subquery: số bộ ít), `curated_deck_tags`, `content_tags` (`archived_at IS NULL`), `content_sources` (`id, name, url`).

Bảng có khoá ghép cần cột `id` dạng chữ cho PowerSync, ghép như `language_genders` đang làm.

**Không đồng bộ (chỉ server)**: ngân hàng câu hỏi và bản nháp (`questions`, `question_options`, `question_groups`, `question_answer_keys`, `question_tags`, `exam_items`, `exam_blueprints`, `exam_blueprint_sections`), quản trị (`admin_audit_logs`, `app_settings`, `roles`, `user_roles`, `deactivated_accounts`), media (`media_*`), `client_logs` (chỉ tải lên), `deleted_rows`, lịch và bằng chứng nhắc ôn M41 (`srs_reminder_schedules`, `srs_reminder_receipts`). Bằng chứng nhắc ôn đi lên qua bảng cục bộ chỉ-chèn `srs_reminder_receipts_queue` (tải lên qua RPC `fc_srs_record_reminder_receipt`, không tính vào số thay đổi chờ; [thiết kế](../plans/2026-12-18-srs-reminder-hybrid-design.md) mục 3.5).

## 4. Trước khi làm một đề (D7, D8)

Trang đề biết đề có trên máy hay chưa từ trạng thái đăng ký luồng `exam_content` của phiên bản đó (`hasSynced`).

| Tình huống | App làm gì |
|---|---|
| Đề đã có trên máy | Vào làm ngay, có mạng hay không |
| Chưa có, đang có mạng | Hỏi: **"Tải đề về máy?"** — "Tải về thì bạn làm được cả khi không có mạng. Không tải thì chỉ làm được khi có kết nối Internet." Hai nút: **Tải về máy** / **Làm khi có mạng** |
| → Tải về máy | Đăng ký luồng giữ lâu dài, tải cả âm thanh và hình của đề (D4); hiện tiến độ; xong thì vào làm |
| → Làm khi có mạng | Đăng ký luồng **tạm** (hết hạn sau một khoảng ngắn khi rời đề) và không tải media trước; vào làm khi nội dung về xong. Chấm bài vẫn trên máy (D6), nên phải có nội dung đề trên máy trong lúc làm |
| Chưa có, không có mạng | Báo "Đề này chưa được tải về máy. Hãy kết nối Internet để tải đề." Nút bắt đầu bị khoá; có mạng lại thì tự mở |
| Đang tải thì mất mạng | Giữ phần đã tải, báo đang chờ mạng, tự tải tiếp khi có mạng |

Trang đề có thêm mục quản lý: "Đã tải về máy · <dung lượng>" và nút xoá bản tải. Xoá nội dung đề không xoá lịch sử thi.

## 5. Làm bài và chấm trên máy (D6)

- **Mọi thao tác ghi xuống máy**: tạo lượt (id do máy sinh), lưu câu trả lời, kiểm tra câu (Luyện tập), nộp bài, đánh dấu và ghi chú. Hàng đợi tải lên của PowerSync đưa lên server khi có mạng.
- **Chấm trên máy**: chuyển luật của server (`exam_answer_is_correct`, `exam_normalize_text`, cộng điểm theo phần, cấp độ theo `exam_scoring_bands`, thời lượng) vào `features/exams/domain/`, có test dùng chung bộ case với SQL như validator snapshot đang làm, để kết quả trên máy khớp cách server từng chấm.
- **Server nhận bài**: một RPC tải cả lượt làm (lượt, câu trả lời, kết quả), giống `save_study_session`. Nó kiểm tra lượt thuộc người gọi, phiên bản có thật, câu hỏi thuộc phiên bản, điểm không vượt điểm tối đa, rồi lưu. Server không chấm lại (D6), nên người dùng sửa dữ liệu trên máy thì sửa được điểm của chính mình (không xếp hạng).
- **Thi thử**: hạn nộp = `started_at` + thời lượng đề, theo giờ máy (D3). Hết giờ thì khoá nhập, chấm phần đã lưu. Mở lại app sau hạn thì lượt được đóng và chấm.
- **Hai máy cùng làm một lượt** (sửa 2026-12-22, TPK-CLI-60): server chỉ cho một thiết bị của tài khoản làm bài tại một thời điểm (`exam_device_leases`, RPC `fc_exams_claim_device_lease`, `fc_exams_release_device_lease`; bảng này chỉ ở server, không đồng bộ). Hai máy cùng mất mạng thì không chặn được: bản tải lên sau thắng theo từng câu, câu đã kiểm tra thì khoá, bài **nộp đúng hạn** thay bản hết giờ, bài đã nộp thì không bị ghi đè.
- **RPC cũ** (`exam_start_attempt`, `exam_save_answer`, `exam_check_answer`, `exam_submit_attempt`, `exam_get_*`, `exam_list_*`): app thôi dùng; giữ ở server tới khi bản app mới đã chạy ổn, rồi gỡ bằng một migration riêng. Báo cáo admin (`admin_exam_report`) vẫn đọc bảng ở server như cũ.

## 6. Thứ tự làm (mỗi bước một PR, có test và gate)

1. **Luật và thiết kế**: sửa các luật ở §2 tại nguồn.
2. **Dữ liệu**: migration (`exam_version_contents`, cột `user_id`, publication, RPC tải lượt làm), `sync-config.yaml`, `schema.ts`, `schema-parity.test.ts`; `pnpm test:db`. Chủ dự án duyệt áp migration production và dán `sync-config.yaml` vào dashboard PowerSync. Chưa đổi màn hình.
3. **Chấm trên máy**: luật chấm ở `domain/` với bộ case dùng chung SQL.
4. **Khu thi đọc và ghi trên máy**: danh mục, trang đề (hỏi tải về, D7, D8), làm bài, kết quả, lịch sử, xem lại. ✅ 2026-11-13 (§10, §11).
5. **Tải media của đề** và mục quản lý bản tải.
6. **Bộ thẻ mẫu offline**: xem và thêm vào bộ thẻ của mình khi không có mạng.
7. **Gỡ RPC cũ** khi bản mới đã chạy ổn.

## 7. Rủi ro và giới hạn

- Người dùng có thể đọc đáp án, đổi giờ máy hoặc sửa điểm của mình (D2, D3, D6): chỉ ảnh hưởng chính họ; kết quả không xếp hạng.
- Bước 2 cần chủ dự án thao tác ở dashboard PowerSync. Thứ tự bắt buộc: áp migration, deploy sync rules, rồi merge client; lệch thì đồng bộ báo lỗi.
- Lượt làm trước bản mới (đang mở trên server) được đồng bộ về máy và làm tiếp trên máy như lượt mới.
- **Hạn mức dịch vụ** (tra trang giá 2026-12-26, gói Free; chủ dự án xác nhận trần database 500 MB, chưa xác nhận gói PowerSync): Supabase 500 MB database tính chung cả tổ chức, vượt thì request có thể bị trả 402; PowerSync 2 GB đồng bộ mỗi tháng, 500 MB lưu trên dịch vụ, 50 kết nối cùng lúc. Thiết kế thêm bảng hay cột được đồng bộ, hoặc đổi lượng dữ liệu một máy tải về, phải có bảng dung lượng đối chiếu từng hạn mức với số đo trên production (mẫu: [`stories-editions.md`](../product/features/stories-editions.md) §5.3). Số dòng không phải thước đo: tính bằng byte. Sổ lỗi `2026-12-26-story-editions-design-ignored-sync-quotas`.
- Nguồn kỹ thuật: Sync Streams edition 3 hỗ trợ `IN (SELECT …)` nhưng mỗi dòng của subquery tạo một bucket (docs.powersync.com/sync/supported-sql, /sync/streams/bucket-count); luồng theo yêu cầu dùng `subscription.parameter(...)`; SDK web 2.6 có `db.syncStream(name, params).subscribe({ ttl })`, `waitForFirstSync()` và trạng thái `hasSynced`/`expiresAt` của từng đăng ký.

## 8. Bước 2: đã làm và việc của chủ dự án

**Đã làm** (chưa đổi màn hình nào; app vẫn dùng RPC thi). Migration chạy sau `20261112010000_exam_trials` (lượt **thử đề** của admin, TPK-TRY-01..04, áp production 2026-11-12 từ một nhánh khác): phiên bản thử là bản nháp của editor nên **không bao giờ** xuống máy người học (danh mục và luồng nội dung lọc `trial = false`, chính câu truy vấn chặn vì `version_id` do client chọn; không chép vào `exam_version_contents` vì `exam_purge_trials` xoá phiên bản thử); lượt thử không xuống máy và không tải lên qua `exam_save_attempt`.

- Migration `20261112020000_exam_offline_sync.sql`: bảng `exam_version_contents` (trigger chép `snapshot` lúc xuất bản, điền cho phiên bản cũ, không sửa không xoá được), cột `user_id` trên `exam_attempt_answers` và `exam_results` (trigger luôn lấy từ lượt làm), RPC `exam_save_attempt` (tải cả lượt làm, kiểm chủ, kiểm câu thuộc phiên bản và dạng câu trả lời, câu đã kiểm tra không đổi, câu trả lời cũ hơn không đè câu mới hơn, kết quả lưu một lần và phải khớp đề: điểm, số câu, cấp độ chỉ ở Thi thử), 19 bảng vào publication, cấp `SELECT` cho role replication `powersync_*` (role của PowerSync chỉ được cấp quyền trên các bảng đã có trong publication lúc kết nối).
- Unique index "một lượt đang làm" (TPK-PRC-04) lúc đầu giữ lại và `exam_save_attempt` trả `deferred` cho lượt đang làm thứ hai cùng phạm vi; migration `20261112030000_exam_open_attempts_many.sql` đã bỏ index đó (xem §10).
- `powersync/sync-config.yaml`: luồng `exam_catalogue`, `curated_library`, `exam_content` (theo yêu cầu, tham số `version_id`), thêm 5 truy vấn vào `user_data`. Đã chạy qua bộ phân tích chính thức `@powersync/service-sync-rules` 0.44.0: không lỗi; một cảnh báo "tham số không xác thực" cho `version_id`, đúng thiết kế (đề đã xuất bản ai cũng được tải). Chạy thử từng loại dòng: bộ mẫu nháp không xuống, cột admin (`created_by`) không xuống, `question_id` không xuống, khoá ghép thành `id` dạng `a:b`.
- `schema.ts`: 19 bảng mới, mọi bảng mới nằm trong `READ_ONLY_TABLES` (client không tải lên tới bước 4). `schema-parity.test.ts` đọc cả các `alter publication … add table` và kiểm 40 bảng.
- Test: `supabase/tests/exam-offline-sync.sql` (`pnpm test:db`).
- **2026-12-12 (review chéo M24, CODE-002).** Tới ngày này, chỉ truy vấn của `exam_attempts` lọc `trial = false`; đáp án và kết quả của một lượt thử vẫn xuống máy của chính tài khoản thử đề. Migration `20261212130000_add_exams_trial_to_attempt_children.sql` thêm cột `trial` (`NOT NULL`, mặc định `false`) vào `exam_attempt_answers` và `exam_results`. Trigger `private.fc_exams_guard_row_owner_trigger` chép `trial` cùng `user_id` từ lượt làm; cờ `trial` của một lượt không đổi được sau khi tạo (`private.fc_exams_guard_attempts_trial_trigger`); hàng có từ trước được điền theo lượt cha. `powersync/sync-config.yaml` lọc `trial` ở cả ba bảng của luồng `user_exams` (bảng ở §3). Thứ tự triển khai: áp migration, rồi deploy sync config. Test: `supabase/tests/sql/exam-offline-sync.test.sql` mục 6 và 7, `schema-parity.contract.test.ts`. Sổ lỗi: `2026-12-12-m24-review-trial-children-synced`.

**Việc của chủ dự án, theo đúng thứ tự** (lệch thứ tự thì đồng bộ báo lỗi):

1. ~~Duyệt để agent áp migration `20261112020000_exam_offline_sync` lên Supabase production.~~ **Đã áp 2026-11-12** (chủ dự án duyệt): MCP `apply_migration`, sửa `version` cho khớp file (lịch sử 43 dòng). Kiểm trên production: 19 bảng vào publication, role `powersync_8cd873f981cb9a010b651367` đọc được cả 19, `anon`/`authenticated` không đọc bảng nào, `exam_save_attempt` chỉ `authenticated` gọi được, `exam_version_contents` có 1 dòng = 1 phiên bản thật; md5 thân 4 hàm trùng file; advisor không có loại cảnh báo mới (chỉ thêm vào hai nhóm có chủ đích của `infrastructure/production.md`). Lần Validate đầu ở dashboard (trước khi áp) báo 36 lỗi "permission denied"/"not part of publication": đúng do migration chưa áp.
2. Dashboard PowerSync → Sync Streams: dán nội dung `powersync/sync-config.yaml` → Validate (chấp nhận cảnh báo về `version_id`) → Deploy.
3. Sau đó mới merge PR này (bản app mới có schema 40 bảng).

## 9. Bước 3: chấm trên máy (2026-11-12)

`features/exams/domain/exam-grading.ts`, TypeScript thuần, chép đúng luật của server (`exam_normalize_text`, `exam_answer_is_correct`, `grade_exam_attempt` trong `20261111080000_exam_taking.sql`). Chưa nối vào màn hình nào: bước 4 dùng nó.

- `normalizeExamText`: NFC, cắt **dấu cách** ở hai đầu (như `btrim`, không cắt tab hay xuống dòng), gộp mọi dãy khoảng trắng thành một dấu cách, chữ thường.
- `isAnswerCorrect`: trắc nghiệm so vị trí bằng số (chữ "3" không tính); điền so chữ đã chuẩn hoá với từng đáp án nhận, đáp án không phải chuỗi đọc như `jsonb_array_elements_text` (số thành chữ, `null` thành rỗng).
- `gradeAttempt`: mọi câu trong phạm vi, theo số thứ tự trong đề; điểm, số câu đúng, số câu đã trả lời (như server: có lưu câu trả lời là tính, kể cả chuỗi rỗng), điểm từng phần theo thứ tự đề; Thi thử có cấp độ theo thang và thời lượng từ lúc bắt đầu tới lúc đóng; Luyện tập không có cấp độ, thời lượng là tổng thời gian trên các câu.

**Kiểm chứng**: 31 case dùng chung (`__fixtures__/exam-grading-cases.json`: chuẩn hoá chữ, trắc nghiệm, điền, tiếng Hàn, tiếng Việt tách dấu và dựng sẵn, tab, xuống dòng, chữ toàn khổ, khoá sai dạng) chạy ở cả hai phía: `exam-grading.test.ts` (app) và `scripts/exam-grading-parity-sql.mjs` trong `pnpm test:db` (SQL, locale `C.UTF-8`). Câu truy vấn đó chạy thêm trên production (locale `en_US.UTF-8`, chỉ đọc) ngày 2026-11-12: 31/31. Phần cộng điểm, cấp độ và thời lượng dùng đúng các con số `supabase/tests/exam-attempts.sql` kiểm ở server (7/10 điểm, cấp 1, điểm từng phần; Luyện tập 2/4 điểm trong 5000 ms; hết giờ 4 điểm trong 150000 ms; bài trống cấp 0).

## 10. Bước 4a: kho dữ liệu thi trên máy (2026-11-12)

Phần dữ liệu của bước 4, **chưa nối vào màn hình** (bước 4b): khu thi vẫn đi qua RPC cho tới khi màn hình chọn kho trên máy.

- `features/exams/domain/local-exam-server.ts` (thuần): dựng đúng JSON mà các RPC người học trả (`exam_attempt_payload`, `exam_get_my_result`, `exam_list_formats`, `exam_list_published`, `exam_list_my_attempts`, `exam_my_progress`, `exam_get_overview`, `exam_list_my_marks`) từ các dòng PowerSync giữ trên máy, nên màn hình đọc qua cùng parser (`exam-payloads.ts`) và mapper (`exam-catalogue.ts`).
- `features/exams/data/exam-local-store.ts`: đọc và ghi bằng câu đóng gói `data/sql/*.sql`. Bắt đầu lượt (cần đề đã tải, không thì `ExamNotDownloadedError` cho hộp thoại D7; đề đã đóng thì `23514`; dùng lại lượt đang làm cùng phạm vi, TPK-PRC-04), lưu câu trả lời (thời gian chỉ tăng, kẹp 0..86 400 000 ms; câu đã kiểm thì `locked`), kiểm câu Luyện tập (khoá câu, trả đáp án), nộp và chấm trong một transaction, bỏ lượt đang làm, kết quả, đánh dấu. Lượt Thi thử quá hạn (hạn + 10 s) được đóng là `expired` với giờ đóng là hạn, ngay khi đọc lịch sử; lượt quá hạn của đề chưa tải giữ nguyên tới khi tải. Giờ là giờ máy (D3), `server_now` = giờ máy.
- Connector (`infrastructure/powersync/upload-plan.ts`, `supabase-connector.ts`): `exam_attempts`, `exam_attempt_answers`, `exam_results`, `exam_question_marks` ra khỏi `READ_ONLY_TABLES`. Đổi một dòng của lượt làm thì gửi bản mới nhất của cả lượt (câu trả lời, kết quả nếu đã chấm) bằng `exam_save_attempt`, mỗi lượt một lần trong một transaction; xoá lượt đi qua `exam_discard_attempt` (server không có lượt đó thì coi như xong); đánh dấu gửi bản mới nhất bằng `exam_set_mark`, không còn trên máy thì xoá ở server.
- `sync-config.yaml`: thêm cột `blueprint` cho `exam_versions` (kết quả cần `blueprint_version`). ~~Chủ dự án deploy lại sync rules trước khi merge client.~~ **Chủ dự án đã deploy 2026-11-13** (instance studybloom / Development); sau đó Supabase có slot replication `powersync_…_3_…` đang hoạt động, tức PowerSync đã nhận bản sync rules mới.

**Kiểm chứng**: `exam-local-store.test.ts` (SQLite thật với schema client: thi thử từ đầu tới kết quả, hết giờ, Luyện tập khoá câu, bỏ lượt, đề đã đóng, đánh dấu, trang chủ, tổng quan, tiến độ, danh sách đánh dấu), `supabase-connector.test.ts`, `upload-plan.test.ts`, `packaged-sql.test.ts` biên dịch các câu mới.

**Nhiều lượt đang làm cùng phạm vi (chủ dự án duyệt 2026-11-12)**: với `deferred`, server không giữ lượt thứ hai (hai máy cùng mở một phạm vi khi offline) và PowerSync bỏ dòng cục bộ không có trên server, nên câu trả lời của máy thứ hai có thể mất. Migration `20261112030000_exam_open_attempts_many.sql` bỏ unique index `exam_attempts_one_open_idx` (thay bằng index thường), `exam_start_attempt` dùng advisory lock theo phạm vi thay cho `ON CONFLICT` và dùng lại lượt đang làm mới nhất, `exam_save_attempt` không còn trả `deferred`. Một máy vẫn chỉ mở một lượt mỗi phạm vi (dùng lại lượt đang làm); chỉ hai máy offline mới tạo được hai lượt, mỗi lượt nộp và chấm riêng. Kiểm chứng: `supabase/tests/exam-offline-sync.sql` (lượt thứ hai được lưu, rồi đóng riêng), cả `pnpm test:db`.

## 11. Bước 4b: khu thi chạy trên máy (2026-11-13)

Màn hình của người học thôi gọi RPC thi: mọi đọc và ghi đi qua kho trên máy của bước 4a. **Thứ tự triển khai như §8:** sync rules có cột `blueprint` (§10) phải có trên PowerSync trước khi bản app này lên production; chủ dự án đã deploy 2026-11-13.

- **Một lớp cho cả hai nơi** (`features/exams/data/exam-backend.ts`): `ExamBackend` có hai bản, `createDeviceExamBackend` (kho trên máy) cho người học và `createServerExamBackend` (RPC) cho lượt thử của admin. Màn hình lấy bằng `useExamBackend()`; route lượt thử bọc `TrialExamProviders` (`features/exams/hooks/trial-exam-providers.tsx`), nên bản nháp không bao giờ xuống máy. Mọi màn đọc qua `useExamRead`/`useExamList` (`hooks/use-exam-read.ts`), đọc lại khi bảng thi trên máy đổi (ghi ở máy hoặc dữ liệu đồng bộ về). Trang chủ (`useExamHomeSummary`) cũng đọc trên máy, nên ô thi hiện cả khi không có mạng.
- **Hỏi tải đề (D7, D8)** ở trang đề (`useExamDownload`, `ExamDownloadDialog` trong `features/exams/ui/exam-start-dialogs.tsx`): đề có trên máy là khi có dòng ở `exam_version_contents` và `exam_version_keys`. "Làm bài" với đề chưa có trên máy: có mạng thì hỏi "Tải đề về máy?" (Tải về máy = đăng ký luồng `exam_content` giữ 365 ngày; Làm khi có mạng = giữ 1 giờ), hiện "Đang tải…" hoặc "Mất kết nối…", và mở hộp chọn chế độ ngay khi nội dung về máy; không có mạng thì khoá nút và báo cần mạng, có mạng lại thì nút tự mở. Đề đã có trên máy: dòng "Đã tải về máy · <dung lượng>" (không tính media) và mục "Xoá bản tải về máy" trong menu ⋮ "Quản lý đề" (hỏi xác nhận; lịch sử giữ nguyên).
- **Đọc lượt cũ khi bản tải đã xoá**: làm tiếp, kết quả, xem lại cần nội dung đề; thiếu thì backend tự đăng ký luồng 1 giờ, chờ tối đa 30 giây rồi đọc lại; không tải được thì màn báo cần mạng. Bắt đầu lượt mới thì không tự tải: người học chọn ở D7.
- **Giao tiếp với PowerSync** chỉ ở `infrastructure/powersync/sync-streams.ts` (`useSyncStreams`: `fetch` = đăng ký, chờ dữ liệu về, rồi thả đăng ký để TTL bắt đầu đếm; `evict` = `unsubscribeAll`).
- **Lỗi đã sửa ở kho của bước 4a**: kho đọc qua `database` bên trong `writeTransaction`; PowerSync web có một kết nối nên lệnh đọc chờ chính transaction đó và lưu câu trả lời treo mãi (e2e thấy "Đang lưu 1 câu" không đổi). Kho giờ đọc hết rồi mới mở transaction chỉ để ghi. Adapter test `tests/sqlite-test-database.ts` báo lỗi khi một lệnh đi qua `database` từ trong callback của chính transaction (`AsyncLocalStorage`), nên lỗi này không lọt qua test đơn vị nữa; nó cũng bắt được một test cũ của `study-day-repository` truyền nhầm `database` thay cho transaction (code sản phẩm đúng).

**Giới hạn còn lại**
- "Xoá bản tải" chỉ thả đăng ký; dữ liệu rời máy ở lần đồng bộ sau (offline thì còn tới khi có mạng).
- Đề tải tạm (Làm khi có mạng) vẫn hiện "Đã tải về máy" trong giờ nó còn trên máy.
- Âm thanh, hình của đề vẫn lấy URL qua Edge Function `media` mỗi lần mở: offline thì câu nghe hiện chữ thay cho tệp. Bước 5.
- Chưa kiểm trên app thật với PowerSync thật: tải đề qua luồng `exam_content` mới kiểm bằng dữ liệu nạp thẳng vào database trên máy trong e2e. Sync rules có cột `blueprint` đã deploy 2026-11-13.

**Kiểm chứng**: `exams.test.tsx` (màn hình trên backend RPC giả; hỏi tải, tải giữ lâu/tạm, khoá khi offline, đang chờ mạng, xoá bản tải), `exam-local-store.test.ts` (`readDownloadSize`, backend trên máy tự tải tạm khi xem kết quả, không tự tải khi bắt đầu lượt), `format-bytes.test.ts`; e2e `exams.spec.ts` chạy trên database của máy: luyện tập → kết quả → xem lại không gọi RPC thi nào và mọi bản ghi nằm trong hàng đợi tải lên; thi thử trả lời khi offline; đề chưa tải: offline khoá nút, có mạng thì hỏi tải, nội dung về thì mở hộp chọn chế độ, xoá bản tải. `a11y-learner.spec.ts` quét thêm hộp "Tải đề về máy?"; ảnh baseline `exam-detail` cập nhật vì có dòng "Đã tải về máy" và nút ⋮.

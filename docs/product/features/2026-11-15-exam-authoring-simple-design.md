# Soạn đề TOPIK gọn: thiết kế (2026-11-15)

Thay luồng soạn của `2026-11-15-topik-question-formats-design.md` (dạng câu hỏi, khe blueprint, ngân hàng câu hỏi, duyệt câu). Chủ dự án chốt 2026-11-15: luồng cũ quá phức tạp; soạn thẳng trong đề, khung có sẵn, tải tệp tại chỗ, gỡ code thừa.

## 1. Mục tiêu

Người soạn (admin/editor ở `/admin`, giáo viên ở `/teach`) tạo một đề Nghe hoặc Đọc, trình bày giống đề thật, mà không phải dựng dạng câu, khe, ngân hàng hay xuất bản tệp trước.

Không đổi: phiên bản đề (`exam_versions`, snapshot), làm bài, chấm trên máy, lượt thử, kết quả, cách hiển thị cho người học (§5.6 `topik-exam-client.md`). Snapshot giữ nguyên cấu trúc JSON đang có; chỉ thêm mốc bắt đầu âm thanh.

Ngoài phạm vi: nhập đề từ file MD (pending, chủ dự án làm sau), phần Viết của TOPIK II.

## 2. Luồng

1. **Tạo đề:** tên, mã đề, cấp (TOPIK I / TOPIK II), kỹ năng (Nghe / Đọc). Nghe chọn thêm cách đưa âm thanh: `single` (một file cho cả đề) hoặc `per_group` (mỗi nhóm câu một file). Đọc không có ô âm thanh nào.
2. **Khung tự điền** theo cấp + kỹ năng: số câu, thời gian, điểm từng câu, ngưỡng cấp. Người soạn không chỉnh khung; điểm từng câu sửa được trên câu.
3. **Soạn theo nhóm câu** ngay trong màn đề. Nhóm chiếm một dải câu liên tiếp (ví dụ 1–4), mang:
   - câu dẫn ※ (cú pháp `__gạch chân__` như hiện nay);
   - `<보기>` bật/tắt kèm nội dung;
   - loại lựa chọn: `text` / `image` / `image_text`;
   - số cột lựa chọn: 4 / 2 / 1;
   - có nội dung câu hay chỉ hiện "n. (x점)";
   - Đọc: bài đọc dùng chung (tuỳ chọn);
   - Nghe `per_group`: file âm thanh của nhóm; Nghe `single`: mốc bắt đầu (nhập `phút:giây`, lưu `audio_start_ms`) trong file chung.
   Mỗi câu: nội dung (nếu có), các lựa chọn (chữ và/hoặc ảnh), đáp án, điểm (điền sẵn từ khung).
4. **Tải tệp tại chỗ:** file âm thanh và ảnh tải ở đúng ô dùng nó, qua luồng upload R2 hiện có (`media` Edge Function; giáo viên tải vào không gian riêng `space: 'personal'`). Không có bước xuất bản tệp riêng: bấm xuất bản đề thì màn đề xuất bản các tệp nháp đề dùng trước (§3).
5. **Xuất bản:** kiểm tra đủ số câu của khung, các nhóm không chồng/hở, mỗi câu có đáp án, câu loại `image` có đủ ảnh, Nghe có đủ âm thanh (và mốc bắt đầu khi `single`). Qua thì tạo phiên bản như hiện nay; đề đã phát hành muốn sửa thì mở lại thành phiên bản mới (giữ cơ chế hiện có).

## 3. Dữ liệu (một migration mới, không sửa migration đã áp)

- **Khung:** giữ `exam_formats` / `exam_blueprints` / `exam_blueprint_sections` / thang điểm làm dữ liệu khung, không còn màn sửa. Mỗi blueprint đang hoạt động có đúng một phần (một kỹ năng); thêm `exam_blueprint_sections.points int[]` (điểm từng câu, độ dài = `question_count`, tổng = `max_score`). Migration nạp 4 khung: TOPIK I Nghe, TOPIK I Đọc, TOPIK II Nghe, TOPIK II Đọc; số liệu và nguồn ghi trong `topik-exam-domain.md` §4.1.
- **`exams`:** thêm `audio_mode` (`single` | `per_group`, null với Đọc) và `audio_media_id`. Blueprint của đề suy ra từ cấp + kỹ năng lúc tạo.
- **`question_groups`:** thêm `option_kind` (`text` | `image` | `image_text`), `option_columns` (4/2/1), `prompt_mode` (`shown` | `hidden`); dùng lại `instruction`, `example`, `body`, `media_id`, `audio_start_ms` (đã có từ `20261115000000_exam_shared_section_audio`, phía người học đã tua tới mốc này), `source_id`.
- **Nhóm thuộc một đề qua `exam_items`** (giữ bảng, thêm unique `group_id`): snapshot, lượt thử, đồng bộ offline, báo cáo đều đọc `exam_items`, nên giữ nó rẻ hơn nhiều so với thêm `exam_id` lên nhóm. Số câu tiếp tục suy ra từ thứ tự nhóm và thứ tự câu. Chủ sở hữu của nhóm (`owner_user_id`/`owner_org_id`) lấy theo đề.
- **Âm thanh `single`:** lưu nhóm thì `media_id` của nhóm = `exams.audio_media_id`; đổi file của đề thì cập nhật mọi nhóm của đề. Snapshot vì vậy không đổi.
- **`questions`:** bỏ luồng duyệt; câu lưu qua màn đề luôn ở `status = 'approved'` (cột giữ lại vì kiểm tra đề và snapshot đang lọc theo nó). Giữ `points`, lựa chọn, đáp án, tag.
- **Xuất bản tệp:** tệp hệ thống phải chép sang bucket công khai qua Edge Function `media` nên không làm được trong transaction SQL; màn đề gọi `publish` cho từng tệp nháp mà đề dùng, rồi mới xuất bản đề. Kiểm tra `media_not_published` giữ nguyên làm lưới an toàn.
- **Bỏ:** `question_formats`, `exam_blueprint_slots`, `exams.points_source`, `exam_items.slot_position`, cột `format_id`, `questions.option_columns` (chuyển lên nhóm), các RPC ngân hàng/duyệt/dạng/khe/blueprint.
- **Dữ liệu cũ:** xoá nhóm, câu, đề trong khu thi (gồm đề 102 và lượt làm của nó); đề sẽ nhập lại.
- **Quyền:** admin/editor soạn mọi đề hệ thống; giáo viên soạn đề của mình (giữ quy tắc sở hữu hiện có của `/teach`). RLS theo `exam_id` của nhóm.

## 4. Code

**Giữ và sửa:** `exams-screen` (hộp thoại tạo đề mới), `exam-screen` (trở thành màn soạn: danh sách nhóm theo dải câu, sửa nhóm/câu tại chỗ), `exam-review-screen`, lượt thử, báo cáo; màn đề của giáo viên dùng chung component soạn này. Người học: chỉ thêm hiện chữ dưới ảnh khi lựa chọn là `image_text` (snapshot thêm `format.option_kind`; bản cũ không có thì suy từ `option_style`).

**Xoá:** route và màn `/admin/questions*`, `/admin/exams/blueprints/*`, `/teach/questions*` (gồm thư viện hệ thống); `question-format-dialog`, `slots-dialog`, `exam-builder-dialogs` (thêm từ ngân hàng), `question-group-screen`, `questions-screen`, `blueprint-screen`, `my-questions-screen`, `my-question-group-screen`, `system-bank-screen`; data/hook/domain chỉ phục vụ chúng (`question-format.ts`, `exam-structure.ts` phần khe, `question-bank-admin.ts`, `my-question-bank.ts`, `use-format-summary`, `use-blueprint`, …); message i18n, mục menu, spec e2e và mục `affected.json` tương ứng. Tài liệu: đánh dấu spec và plan 2026-11-15 cũ là "thay thế bởi tài liệu này"; sửa TPK-FMT-*, WBS 9.10.

## 5. Kiểm thử

- DB (`pnpm test:db`): tạo đề lấy đúng khung; xuất bản báo thiếu câu/đáp án/âm thanh/mốc; nhóm chồng dải bị chặn; xuất bản đề xuất bản luôn tệp; giáo viên không sửa được đề người khác.
- Unit: kiểm tra đề phía client (cùng luật với server), điểm điền sẵn.
- E2E: admin tạo đề Nghe `single`, thêm một nhóm có `<보기>` và lựa chọn ảnh, xuất bản; người học thấy đúng câu dẫn, `<보기>`, cột, và âm thanh bắt đầu đúng mốc. Một spec cho đề Đọc không có ô âm thanh.

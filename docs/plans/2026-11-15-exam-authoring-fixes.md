# Soạn đề TOPIK: sửa lỗi và nâng cấp sau lần nhập đề 102 đầu tiên

Chủ dự án dùng màn soạn đề mới (PR #332) trên production để bắt đầu nhập TOPIK I 제102회 듣기 và gặp 3 lỗi, kèm 7 nâng cấp. Nhánh `claude/exam-authoring-fixes`, mỗi mục một commit.

**Migration mới `supabase/migrations/20261117010000_exam_authoring_fixes.sql` CHƯA được áp lên Supabase production.** Phải áp nó trước (hoặc cùng lúc) khi deploy bản web này: web gọi `exam_save_group_at`, `exam_add_blank_questions`, `exam_set_answers`. Nếu web lên trước, mục 1 sẽ hiện thông báo "Ứng dụng vừa được cập nhật" khi người soạn dùng các nút mới (PGRST202).

## Trạng thái

| # | Mục | Trạng thái | Commit |
|---|---|---|---|
| 1 | Sau deploy, bản cũ gọi RPC không còn: thông báo chặn, buộc tải lại vào service worker mới | Xong | `85e27c85` |
| 2 | Nhãn trình đọc màn hình có " : " thừa | Xong | `da991898` |
| 3 | Tên nhóm đổi theo nội dung ("Nhóm 1" → "Câu 1") | Xong | `5b260b79` |
| 4 | Chèn nhóm phía trên / phía dưới (menu ⋮ của nhóm) | Xong | `6fde96d3` |
| 5 | Đọc dải câu trong dòng ※, cảnh báo khi lệch, thêm câu trống một lần | Xong | `2e12ea9e` |
| 6 | Chọn nhiều tranh một lần cho lựa chọn 1..n | Xong | `04e9549d` |
| 7 | "Lưu và thêm câu tiếp" | Xong | `5e05819d` |
| 8 | Lấy mốc bắt đầu từ trình phát tệp của đề | Xong | `01606423` |
| 9 | Tiến độ tải lên và nút huỷ | Xong | `2c6b3faa` |
| 10 | Dán cả bảng đáp án | Xong | `b49489ca` |

Hàm mới/đổi trong migration: `exam_place_group`, `exam_save_group_at`, `exam_add_blank_questions`, `exam_set_answers` (mới, cấp cho `authenticated`); `exam_move_group` (viết lại qua `exam_place_group`); `exam_save_question`, `exam_delete_question`, `exam_delete_group` (bọc bản cũ, nay là `*_base`, không cấp cho `authenticated`); `exam_check` (drop + create, thêm `option_missing`); nội bộ: `exam_lock`, `exam_question_numbers`, `exam_repoint_questions`. Ràng buộc `question_options_body_check` chỉ còn `char_length(body) <= 500`. Test: `supabase/tests/exam-authoring-fixes.sql` (mới), một assertion của `exam-authoring.sql` đổi theo luật điểm mới.

## Ruling

- Chủ dự án 2026-11-15: bỏ test không cần thiết. Chỉ viết test ở chỗ logic có thể hỏng (parser dải ※ và bảng đáp án, SQL mới/đổi, tiến độ/huỷ tải lên, phát hiện bản cũ); không thêm test cho phần nối giao diện (mục 2, 3, 6, 7, 8) ngoài việc sửa test có sẵn bị vỡ; không thêm spec e2e hay test axe mới, chỉ sửa spec có sẵn và mở rộng `authoringBackend` vừa đủ; một ảnh 360 px cho mỗi màn/hộp thoại đổi. (Các test e2e và unit đã viết cho mục 1–6 trước lời dặn này được giữ.)
- (1) Phát hiện ở một chỗ: `fetch` của Supabase client (`infrastructure/supabase/stale-build.ts`) bắt câu trả lời 404 + `PGRST202` trên `/rest/v1/rpc/`, bật một tín hiệu; `StaleBuildNotice` (gắn ở `main.tsx`, chỉ bản web) là hộp thoại không đóng được, nút "Tải lại ngay" gọi `registration.update()`, gửi `SKIP_WAITING` cho service worker đang chờ, đợi `controllerchange` (tối đa 8 giây) rồi tải lại. Toast "Đã có phiên bản mới" giữ nguyên.
- (2) Nhãn ghép bằng một message có tham số ("Tải tệp cho {label}", "Thêm câu vào {group}") đặt ở `aria-label`, bắt đầu bằng chữ nhìn thấy (WCAG label-in-name).
- (3) Nhóm gọi theo dải câu: "Câu 1–2", "Câu 5"; nhóm rỗng "Nhóm mới · từ câu 7" (số câu đầu tiên nó sẽ nhận, `first_number` của server). Trong câu văn dùng dạng thường "nhóm câu 1–2" / "nhóm mới từ câu 7" ("Sửa nhóm câu 1–2", "Xoá nhóm câu 1–2?", "Các câu của nhóm câu 1–2"). Màn xem lại bản đề vẫn dùng message cũ của builder.
- (4) Server có cả `exam_place_group(p_exam, p_id, p_position)` (đặt một nhóm có sẵn ở vị trí 1..n, 22023 khi ngoài khoảng) và `exam_save_group_at(p_exam, p_position, p_group)` (lưu nhóm mới và đặt chỗ trong một transaction); giao diện chỉ dùng cái sau. Mọi hàm đánh số lại khoá dòng `exams` (`for update`) trước, để hai lần ghi cùng một đề chạy lần lượt (vị trí là unique).
- (4) Khi câu bị đánh số lại (đặt nhóm, thêm/xoá câu hay nhóm phía trên), câu nào đang có đúng điểm của khung cho số cũ thì nhận điểm của khung cho số mới; điểm đặt tay (giá trị khác) giữ nguyên. Vì vậy một assertion của `exam-authoring.sql` đổi: xoá nhóm đầu thì nhóm sau (câu 5, 6 điểm 4, 3) thành câu 1, 2 điểm 4, 4. Giá: một câu cố ý đặt tay đúng bằng điểm khung của số cũ sẽ bị đổi theo.
- (4) Nhóm chèn mới lấy loại lựa chọn của nhóm nó đứng cạnh.
- (5) Dải câu đọc từ `[a～b]`, `[a~b]`, `[a-b]`, `[a]` (cả ngoặc, dấu ngã và gạch dạng full-width/typographic); dải ngược (`[4～1]`) coi như không có. Chỉ đề nghị thêm câu trống khi nhóm bắt đầu đúng số mà thiếu câu; nhóm nằm sai chỗ thì nhắc chèn nhóm phía trên hoặc đưa nhóm đi. Câu trống: trắc nghiệm, 4 lựa chọn trống (`NEW_OPTIONS`, như câu mới), điểm theo khung, chưa có đáp án; tối đa số câu của khung mỗi lần.
- (5) `option_missing` báo mọi lựa chọn không có chữ và không có tranh (cả nhóm tranh, cùng lúc với `option_image_missing`). Hộp thoại câu vẫn không cho lưu lựa chọn trống (lỗi `optionText` như trước); câu trống chỉ sinh ra qua nút "Thêm n câu trống".
- (6) Nhiều tranh được xếp theo tên tệp (so sánh số: "2" trước "10"), tải lần lượt; quá số lựa chọn thì thêm lựa chọn tới `MAX_OPTIONS`; một tệp bị từ chối thì dừng, các tranh đã tải vẫn được gắn.
- (7) Nút thứ hai của hộp thoại câu: nếu nhóm còn câu phía sau (ví dụ câu trống vừa tạo) thì là "Lưu và sang câu tiếp" và mở câu đó; nếu không thì "Lưu và thêm câu tiếp", mở câu mới với điểm của khung cho số kế tiếp.
- (8) Trình phát là `<audio controls>` gốc của trình duyệt, URL lấy qua `readMediaUrl` (URL ký ngắn hạn cho tệp nháp); mở ở mốc hiện tại của nhóm; "Lấy thời điểm đang phát" làm tròn xuống giây.
- (9) PUT lên R2 đi qua `XMLHttpRequest` (`putWithProgress`), huỷ bằng `AbortSignal`; huỷ trả lỗi mã `aborted`, không hiện như lỗi. Đóng hộp thoại giữa chừng cũng huỷ. Object đã gửi dở không được đăng ký (bước `complete-upload` không chạy); dọn object mồ côi trên R2 vẫn do cơ chế dọn dẹp hiện có.
- (10) `exam_set_answers(p_exam, p_answers jsonb)` nhận `[{number, correct}]` theo số câu trong đề; tất cả hoặc không: số không có (22023), câu không phải trắc nghiệm hoặc vị trí ngoài số lựa chọn (23514), số lặp (22023). Giữ lời giải đã có. Client chỉ gửi các câu thật sự đổi; số lặp trong bảng dán lấy đáp án cuối và được nêu trong phần xem trước.
- (10) Parser chấp nhận "1-1", "1.1", "1．1", "1) 1", "1: 1", "1 1", "1①", "1-①"; hai chữ số dính nhau ("12") không bao giờ đọc thành cặp; phần không đọc được liệt kê nguyên văn.

## Kiểm chứng

Xem báo cáo của phiên (pnpm test:db, pnpm gate, ảnh 360 px trong scratchpad).

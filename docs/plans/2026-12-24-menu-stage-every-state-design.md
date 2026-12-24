# Khối tối ở mọi trạng thái của màn trên menu — thiết kế

Ngày: 2026-12-24. Chủ dự án hỏi "Về vùng tối, đã đảm bảo 100% rằng các màn hình trên menu đã có vùng tối đúng không?". Đo trên bản dựng của PR 35: chưa. Năm mục (Bộ thẻ, Luyện thi, Sách, Truyện, Lớp học) mất khối tối khi trống và khi lỗi; Học mất khi lỗi. Chủ dự án trả lời: "Phải làm. Cấm được lười".

## Luật

Mọi màn mở từ menu (Học, Bộ thẻ, Luyện thi, Sách, Truyện, Lớp học, Giảng dạy) có đúng một khối tối ở **mọi** trạng thái: có dữ liệu, trống, lỗi, ngoại tuyến, đang tải. Vẫn giữ công thức: khối chứa việc chính và nút đặc màu duy nhất, phần còn lại phẳng; dưới `md` khối là phần tử đầu tiên dưới thanh trên; hình nằm trọn trong khung.

Việc chính của từng trạng thái:

| Màn | Trống | Lỗi |
|---|---|---|
| Học | Đã có khối "Thêm bộ thẻ đầu tiên" | Thử lại (tải lại trang) |
| Bộ thẻ | Tạo bộ thẻ; dưới khối có hai lối khác, phẳng: Nhập thẻ, Bộ thẻ mẫu | Thử lại (tải lại trang) |
| Luyện thi | Vào trang Học; cả khi có loại đề nhưng chưa có đề nào mở | Thử lại |
| Sách | Vào trang Học; cả khi có sách nhưng chưa cuốn nào có bài học | Thử lại |
| Truyện | Vào trang Học | Thử lại |
| Lớp học | Vào lớp bằng mã | Thử lại; "Vào lớp bằng mã" là nút viền dưới khối |
| Giảng dạy | Đã có khối (Tạo lớp, Tạo đề) | Đã có khối |

Ba màn Luyện thi, Sách, Truyện trống là do quản trị viên chưa xuất bản gì: người học không tạo được nội dung ở đó, nên việc hữu ích nhất là quay về học thẻ của mình.

## Cách làm

- `StageNotice` (`shared/ui/stage-notice.tsx`): một khối tối cho lời báo, dùng cùng khung với năm hub (`hub-stage-variants.ts`, `HubStageWatermark`). Nhận tông màu của khu, tiêu đề, một câu, hình, nút. Lỗi và ngoại tuyến tự vẽ biểu tượng, mang `data-state` và `role` cho trình đọc.
- Hình của trạng thái trống là minh hoạ đang dùng (`EMPTY_STATE_ILLUSTRATION`), ẩn ở cỡ chữ Rất lớn như mọi hình trong khối.
- Khối "đã xong" của Truyện và Lớp học chuyển sang `StageNotice` để không còn bản chép.

## Đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| Khối tối cho mọi trạng thái | Màn không đổi hình khi dữ liệu về, trống hay lỗi; người mới gặp cùng một kiểu với mọi màn | Lời báo lỗi nổi hơn trước | **Chọn** |
| Chỉ Bộ thẻ và Lớp học lúc trống | Ít sửa hơn | Vẫn không đủ 100% như chủ dự án hỏi | Không chọn |
| Giữ hộp báo lỗi đỏ, đặt trên một khối tối không nút | Lỗi dễ nhận ra bằng màu | Khối tối rỗng việc, trái công thức | Không chọn |

## Màn Học ở 360 px

Khối tối cách mép 16 px mỗi bên nên phần trong hẹp hơn 32 px so với `main` (sổ lỗi `2026-12-24-home-stage-cuts-name-and-wraps-arrows-at-360`). Sửa để mọi chữ `main` hiện đủ thì nhánh cũng hiện đủ, và nút chính với cụm mũi tên nằm cùng một hàng với hai và ba việc.

## Kiểm chứng

- Test viết trước cho `StageNotice` và từng màn, thấy đỏ rồi mới sửa.
- Mở mọi mục menu ở mọi trạng thái trên bản dựng, 360 và 1440 px, sáng và tối, và đếm khối tối.
- `pnpm verify:site --final yes` cả site vì sửa `shared/ui`; `pnpm gate` trên commit cuối.

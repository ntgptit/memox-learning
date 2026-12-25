# Lô 1 polish màn con Luyện thi (6 màn Duyệt & Chi tiết) — thiết kế

Ngày: 2026-12-26. Chủ dự án chốt triển khai Lô 1 sau khi xem phân tích 14 màn con `/exams/*` ("OK. làm đi"), gộp cùng bản sửa cỡ chữ `TOPIK I` / `TOPIK II` về 26 px trên `/exams`.

## Tóm tắt

Đưa 6 màn Duyệt & Chi tiết của khu Luyện thi (`/exams/formats/$formatId`, `/exams/$examId`, `/exams/open`, `/exams/history`, `/exams/mistakes`, `/exams/arena`) về cùng ngôn ngữ với trang Luyện thi (`/exams`) và trang một bộ thẻ (`/decks/$deckId`): nền sạch `bg-background`, bỏ khay nổi trắng và các hộp bao danh sách/lọc/trống, dọn sạch hộp lồng hộp. Riêng `/exams/$examId` dùng **Phương án A** (một khối tối `bg-stage bg-stage-exam` bo 4 góc chứa việc chính và tờ đề).

## Thiết kế từng màn

1. **Danh sách đề theo loại (`/exams/formats/$formatId`):** nền `bg-background`; đầu trang phẳng (`< Luyện thi`, tên loại đề, cấp độ, kỹ năng, `ExamPaper` nhỏ từ `lg`); thanh lọc `ExamListToolbar` phẳng không hộp; danh sách đề dùng hàng phẳng `ExamRows` (`ROW_LIST`) với `ExamListRow` (`withFeatures`, đồng nhất với `/exams`); trạng thái trống/lọc trống/lỗi/tải phẳng.
2. **Bài đang làm dở (`/exams/open`):** nền `bg-background`; đầu trang phẳng; danh sách bài dở dùng `ExamRows` phẳng (nút *Làm tiếp* và menu `⋯` cuối hàng); ghi chú lưu offline là một dòng chữ có biểu tượng `WifiIcon` nằm phẳng; trống/lỗi/tải phẳng.
3. **Lịch sử thi (`/exams/history`):** nền `bg-background`; đầu trang phẳng; các số liệu tổng quan (`Cao nhất`, `Trung bình`, `So với lượt trước`) xếp thành dải phẳng ngăn bằng đường kẻ `border-y`; thanh lọc loại đề/phạm vi phẳng; mục *Đang làm dở* và *Các lượt đã nộp* dùng `ExamGroupHeading` + `ExamRows` phẳng; trống/lỗi/tải phẳng.
4. **Chi tiết một đề (`/exams/$examId` — Phương án A):** nền `bg-background`; link quay lại nằm ngoài khối từ `md`; một khối tối `bg-stage bg-stage-exam rounded-4xl` ôm nhãn loại đề, tên đề, tóm tắt kỹ năng/thời lượng, tiến độ lượt đang làm dở (nếu có), ghi chú tải về máy, `ActionGroup` (nút đặc màu *Làm bài thi cả đề* / *Làm tiếp* + nút phụ *Làm một phần*, *Tải về máy*) và `ExamPaper` nằm cân bên phải từ `lg` (ẩn ở cỡ chữ Lớn); bên dưới là tab *Tổng quan / Lịch sử / Từ vựng* phẳng: `ExamOverviewTab` bỏ lưới 8 hộp trắng sang dải chỉ số phẳng `border-y`, bỏ hộp lồng hộp ở *Đánh dấu & ghi chú*; `ExamAttemptsTab` và `ExamWordsTab` phẳng không bọc `SectionSurface`.
5. **Sổ câu sai SRS (`/exams/mistakes`):** nền `bg-background`; đầu trang phẳng và sửa lỗi thanh tiến độ dùng màu nền tối (`bg-stage-rail`) sang shadcn `<Progress>` chuẩn; thanh lọc tab phẳng; thống kê theo kỹ năng là dải phẳng 2 cột `border-y`; danh sách câu sai dạng `ROW_LIST` phẳng; trống/lỗi/tải phẳng.
6. **Đấu trường thi (`/exams/arena`):** nền `bg-background`; giữ hộp chọn cho thẻ đợt thi bấm được (`Các đợt thi`) và khung giấy cho vật thể `ExamArenaCertificate`; toàn bộ phần *Đăng ký tham gia*, *Nộp kết quả*, *Phân vị & bảng xếp hạng* (KPI, biểu đồ cột, bảng xếp hạng `ROW_LIST`) bỏ hộp lồng hộp, phân nhóm bằng khoảng cách và đường kẻ.

## Kiểm chứng

- TDD (test đỏ → xanh) trên toàn bộ 7 file test UI của 6 màn.
- `verify:site --final yes` cho cả 6 route mẫu (`/exams/formats/...e0001`, `/exams/...e0100`, `/exams/open`, `/exams/history`, `/exams/mistakes`, `/exams/arena`), kèm `--widths 768,1024` và `--text-size lg` cho các màn trọng điểm (`/exams/formats/...`, `/exams/...e0100`, `/exams/mistakes`).
- Soát ảnh trước và sau; chạy `pnpm gate`.

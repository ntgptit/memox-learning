# Ẩn từng thẻ trong danh sách flashcard

**Ngày:** 2026-12-22
**Trạng thái:** Đã chốt với chủ dự án

## Mục tiêu

Cho phép người học ẩn hoặc hiện lại từng thẻ trực tiếp ngay trong danh sách thẻ của bộ (`SCR-C-DECK-DETAIL`) để loại thẻ đó khỏi cả 5 chế độ học (Học mới, Ôn tập, Ôn sớm, Kiểm tra, Một game — và Tự phát), mà không phải mở từng màn Sửa thẻ.

## Cơ chế hiện có & Hướng chọn

Cơ sở dữ liệu và tầng SRS đã có sẵn cờ `card_progress.is_excluded` (luật R1, `docs/product/business-rules.md` §1.6):
- Mọi chế độ học (`learn`, `repeat`, `repeat_intermediate`, `check`, `single_game`, `auto-play`) đều đã bỏ qua thẻ có `is_excluded = 1`.
- Đổi cờ chỉ cập nhật `is_excluded`, giữ nguyên hộp SRS, số lần trả lời và tiến độ học; đồng bộ sẵn qua PowerSync/Supabase.

**Các phương án đã xét:**
1. **Dùng lại `is_excluded` + nút 1 chạm trên dòng thẻ + lọc `Đã ẩn` + thao tác hàng loạt (Đã chọn):** không cần migration DB, đồng bộ ngay với màn Sửa thẻ và menu trong màn học, thao tác nhanh nhất.
2. Thêm cột mới tách biệt với `is_excluded`: dư thừa, tạo hai cơ chế cho cùng một hành vi ẩn thẻ khỏi chế độ học.

## Thiết kế giao diện & hành vi

1. **Nút ẩn/hiện 1 chạm trên mỗi dòng thẻ (`DeckCardRow`):**
   - Nút biểu tượng con mắt (`EyeOffIcon` khi thẻ đang hiện để ẩn; `EyeIcon` khi thẻ đang ẩn để hiện lại), hiện trên cả mobile và desktop, ẩn đi khi đang ở chế độ chọn nhiều.
   - Bấm cập nhật ngay `setExcluded([card.id], !excluded)` và hiện toast thông báo kèm nút **Hoàn tác** (khôi phục đúng trạng thái trước đó của thẻ).
2. **Hiển thị thẻ đang ẩn:**
   - Thẻ vẫn nằm trong danh sách mặc định để dễ bật lại, làm mờ nhẹ nội dung dòng (`opacity-60`) và gắn nhãn **Đã ẩn** (`card.list.excludedShort`, đổi từ "Bị loại" cho tự nhiên).
3. **Bộ lọc `Đã ẩn`:**
   - Mở rộng `DeckCardFilter` thêm `'excluded'` (`Tất cả / Cần ôn / Mới / Đã thuộc / Đã ẩn`) để rà lại toàn bộ thẻ đang ẩn trong bộ.
4. **Thao tác hàng loạt (`CardSelectionBar`):**
   - Bổ sung hai mục **Ẩn khỏi học** và **Hiện lại** trong menu thao tác của thanh chọn nhiều thẻ.

## Giới hạn

- Ở game Đoán (Guess), nghĩa của thẻ đã ẩn vẫn có thể xuất hiện làm đáp án nhiễu khi bộ ít thẻ (chính thẻ đó không bao giờ được hỏi). Không đổi hành vi này trong phạm vi đợt này.

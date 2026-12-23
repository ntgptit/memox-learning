# 0012 — Minh hoạ mặc định vẽ kiểu tĩnh vật, thay đất sét

- Trạng thái: Accepted (chủ dự án, 2026-12-23, chọn "hướng tĩnh vật" trên tấm 6 hình mẫu). Thay phần chất liệu của [0007](0007-remove-flower-motif.md) mục 5 và [0008](0008-default-illustration-set.md) mục 1; phần còn lại của hai ADR giữ nguyên.

## Bối cảnh

Chủ dự án nhận xét bộ 30 hình đất sét "nhìn đang rất trẻ con, không chuyên nghiệp lắm". Nguyên nhân thấy trên ảnh: mọi khối bo tròn mập, màu bão hoà, vệt phản sáng trắng như nhựa, tỷ lệ kiểu emoji. Các điểm này do chính luật vẽ đất sét sinh ra, nên sửa từng hình không chữa được.

## Phương án

| | Được | Mất |
|---|---|---|
| **A. Tĩnh vật nhiều chất liệu, màu trầm (chọn)** | Mỗi bộ thẻ một dáng và một màu, dễ nhận ra khi lướt danh sách | Ít gắn với màu thương hiệu |
| B. Cùng nét vẽ, đơn sắc tím và một điểm vàng đồng | Đồng bộ nhất | Các bộ thẻ gần giống nhau ở cỡ 48 px |

## Quyết định

1. 30 hình của `CoverIllustration` và hình "hoàn thành" (`Illustration kind="done"`) vẽ lại theo kiểu tĩnh vật: tỷ lệ vật thật, cạnh sắc, khối tạo bằng một mặt sáng và một mặt tối (sáng từ trái), chi tiết thật; không gradient, không vệt bóng trắng.
2. Khoá `1`…`30`, tên hình và khung 140×120 không đổi, nên hình người dùng đã chọn vẫn đúng đồ vật. Không đụng DB, PowerSync hay RPC.
3. Màu ở token `--still-*` trong `apps/web/src/index.css`. Chế độ tối có giá trị riêng (mực, gạch, xanh sáng hơn) cho hình đặt thẳng trên nền tối; trong `.scheme-paper` và `.scheme-sepia` luôn dùng giá trị sáng, vì hình nằm trên giấy.
4. Bốn biểu tượng buổi trong ngày cạnh lời chào trang Học (`DaypartIcon`) vẽ cùng kiểu, cùng token (chủ dự án, 2026-12-23: "cho đồng bộ"). Token `--clay-*` chỉ còn hai màu vàng, dùng cho cúp nhỏ `MiniTrophy` (`mini-objects.tsx`) và bút chì trên thẻ TOPIK II của trang Luyện thi (`exam-format-sheets.tsx`); các token không còn nơi dùng đã xoá.

## Hệ quả

- Hình đổi ở mọi nơi dùng bộ này: bìa bộ thẻ, bìa truyện, lớp học, ô chọn hình, trạng thái rỗng.
- Cách vẽ: skill `tactile-clay-svg`.
- Rollback: hoàn tác commit; không có dữ liệu phải chuyển.

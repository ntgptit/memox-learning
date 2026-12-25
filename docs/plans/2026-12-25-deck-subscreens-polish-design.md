# Đồng bộ Bộ thẻ mẫu và Trang một bộ thẻ với trang Bộ thẻ — thiết kế

Ngày: 2026-12-25. Chủ dự án xem ảnh chụp thật ở 360 và 1440 px (sáng và tối) và chốt **Phương án A** cho Trang một bộ thẻ cùng bản đồng bộ cho Bộ thẻ mẫu ("Chọn A thôi").

## Tóm tắt

Đưa hai màn con dùng nhiều nhất của khu Bộ thẻ (`/curated` và `/decks/$deckId`) về chung ngôn ngữ với trang Bộ thẻ (`/decks`): nền sạch `bg-background`, không khay trắng nổi đè mép, bộ lọc và danh sách phẳng (điện thoại xếp hàng ngăn đường kẻ, máy tính xếp bìa cho bộ thẻ / bộ con và hàng phẳng cho thẻ học). Riêng `/decks/$deckId` giữ một khối tối bo 4 góc (`bg-stage`) ôm trọn việc chính (nút Học/Ôn, số liệu, tiến độ và bìa) thay cho dải tối dính mép + khay trắng nổi cũ.

## Vì sao đổi

- Chuyển tab giữa `/decks` và `/curated` bị nhảy vị trí đầu trang, đổi nền xám và quay về thẻ trắng đóng khung; `/curated` còn lỗi khoảng cách nhóm ở 768 px (sổ lỗi `2026-12-23-curated-heading-wraps-and-band-spacing`).
- `/decks/$deckId` vẫn dùng dải tối cũ dính mép trên điện thoại, tách việc chính ra khay trắng nổi đè mép (chiếm kín màn đầu 360 px); danh sách thẻ đóng khung dùng thanh bậc thang tự vẽ gây 24 lỗi lệch mép và vỡ dòng trên điện thoại (sổ lỗi `2026-12-23-deck-detail-rows-near-miss-edges`).

## Các cách đã cân nhắc cho Trang một bộ thẻ

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| **A. Khối tối bo 4 góc chứa việc chính** | Giữ chất thương hiệu đồng bộ với các hub; gom tên, số liệu, tiến độ, nút Học/Ôn và bìa vào đúng một khối, trên điện thoại hiện ngay danh sách thẻ ở khung nhìn đầu | Đậm mắt hơn khi đi sâu nhiều cấp bộ con | **Chọn** (chủ dự án 2026-12-25) |
| B. Đầu trang phẳng hoàn toàn | Nhẹ nhất, tách rõ màn chính trên menu và trang chi tiết | Mất mảng màu tối thương hiệu khi vào bộ thẻ | Không chọn |

## Thiết kế

### 1. Bộ thẻ mẫu (`/curated`)
- Nền trang `bg-background`, bỏ `StagePageShell` và `DeckListStageContent` (xoá file không còn dùng).
- **Máy tính (≥ 768 px):** `DeckHubHead current="curated"` giữ đúng toạ độ hàng `Bộ thẻ` + `DeckAreaTabs` như `/decks`, dưới là dòng mô tả ngắn; chip lọc tag nằm phẳng không khung; lưới 3 cột (`md`) / 4 cột (`lg`) dùng `DeckCover kind="curated" size="tile"` kèm `DeckCoverCaption` (trạng thái *Đã thêm* / *Bản mới* đặt trên mép trên bìa).
- **Điện thoại (< 768 px):** `DeckHubBar current="curated" showAdd={false}` ngay dưới thanh trên, chip lọc tag nằm phẳng, danh sách hàng phẳng `ROW_LIST` với `DeckCoverThumb size="lg" kind="curated"`.
- Trạng thái tải, lỗi, trống nằm phẳng trên `bg-background`.

### 2. Trang một bộ thẻ (`/decks/$deckId`)
- Nền trang `bg-background`, bỏ `DeckMist`, `DeckStageFrame` và khay nổi `surface="tray"`.
- **Khối tối (`bg-stage rounded-4xl dark scheme-stage shadow-paper-lift`):**
  - Link `< Bộ thẻ` (hoặc bộ cha) nằm ngoài khối trên máy tính (`max-md:hidden`).
  - Trái là cặp ngôn ngữ · tổng số thẻ (kèm `DeckCoverThumb size="sm"` trên điện thoại, ẩn ở cỡ chữ Lớn), tên bộ (`h1`), 3 số liệu (`cần ôn`, `thẻ mới`, `đã thuộc`), thanh `<Progress>` dùng token `.scheme-stage`, và hàng hành động (`ActionGroup` gồm nút đặc màu Học/Ôn/Tiếp tục + nút phụ Thêm thẻ / Tạo bộ con + menu `⋯`, `items-end md:items-center`).
  - Phải (từ `md`, ẩn ở cỡ chữ Lớn): `DeckCover size="hero"` nằm trọn trong khối, cân trên dưới.
  - Trạng thái đang tải vẽ khung chờ khối tối cùng hình để không nháy khi dữ liệu về; trạng thái lỗi/không thấy hiện `Alert` phẳng kèm đường về `/decks`.
- **Danh sách thẻ (`DeckCardList`, `DeckCardRow`):**
  - Phẳng trên `bg-background`, hàng ngăn đường kẻ `ROW_LIST`, bỏ `SectionSurface` bọc bảng/ô tìm/trạng thái trống.
  - Dùng `CaptionedBoxMeter` (`shared/ui`) 7 đoạn đều chiều cao thay thanh bậc thang tự vẽ; mỗi hàng có vùng chạm `min-h-11`, từ/phiên âm/nghĩa/ghi chú mang `data-free-name=""` trên từng phần tử chữ trực tiếp (đạt SC46) và giữ đủ tooltip khi hover.
- **Bộ con (`DeckSubDecks`) & bộ trống (`DeckDetailEmpty`):**
  - `DeckSubDecks` cùng nhịp với `/decks`: hàng phẳng `DeckTile flat` trên điện thoại, lưới bìa `DeckCoverTile` (3 cột `md`, 4 cột `lg`) trên máy tính; `DeckListControls flat`; trống/lọc trống không bọc hộp trắng.

## Kiểm chứng

- Test viết trước (đỏ rồi mới sửa) ở `curated-library-view.test.tsx` và `deck-detail-view.test.tsx`.
- Đo bằng `pnpm verify:site --route /curated --final yes`, `pnpm verify:site --route /decks/00000000-0000-4000-8000-00000000d002 --final yes`, kèm lượt `ST-C-DECK-DETAIL-SUBDECKS`, `ST-C-DECK-DETAIL-EMPTY`, `--text-size lg`, và `--widths 768,1024`.
- Đóng 2 mục sổ lỗi mở (`2026-12-23-curated-heading-wraps-and-band-spacing`, `2026-12-23-deck-detail-rows-near-miss-edges`) và chạy `pnpm gate`.

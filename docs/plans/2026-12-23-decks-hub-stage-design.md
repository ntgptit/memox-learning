# Màn Bộ thẻ: một khối tối chứa việc ôn, điện thoại xếp hàng, máy tính xếp bìa — thiết kế

Ngày: 2026-12-23. Chủ dự án chọn hướng C cùng ngày, sau khi xem bản nháp chạy trên code thật ở 360 và 1440 px ("Chọn C nhé"). Đây là màn thứ hai theo công thức của màn Luyện thi ([`2026-12-23-exam-hub-stage-design.md`](2026-12-23-exam-hub-stage-design.md)).

## Tóm tắt

Màn `/decks` bỏ dải tối đầu trang và khay nổi. Việc chính của màn (ôn thẻ đến hạn, học tiếp, học thẻ mới) chuyển vào một khối tối có số thật to và nút đặc màu duy nhất. Tab, bộ lọc và danh sách nằm phẳng trên nền trang. Danh sách bộ thẻ là hàng trên điện thoại và bìa từ 768 px.

## Vì sao đổi

- Dải tối hiện nay chỉ chứa tab và số bộ thẻ, còn việc chính nằm ở một thẻ trắng bên dưới: mắt bị kéo vào chỗ không có gì để làm.
- Mọi thứ đều đóng khung (khay, thanh lọc, từng bộ thẻ), nên màn không có điểm nhấn.
- Trên máy tính mỗi bộ thẻ chỉ là một ô nhỏ có hình 64 px, dù `DeckCover` cỡ `tile` đã có sẵn.

Không làm trong đợt này: không đổi dữ liệu, luật chọn bước học (`pairNextStep`), thứ tự sắp xếp, bộ lọc, chế độ chọn nhiều, menu "⋯". Màn Bộ thẻ mẫu (`/curated`) giữ dải tối M33 cho tới lượt của họ màn danh sách.

## Bố cục

Nền trang `bg-background`. Từ trên xuống:

1. **Đầu trang, chỉ từ 768 px:** tên màn, tab "Của tôi / Bộ thẻ mẫu", hai nút viền Nhập thẻ và Tạo bộ. Điện thoại không có hàng này: tên màn đã ở thanh trên, và khối tối đứng ngay dưới thanh trên như ở màn Luyện thi (chủ dự án 2026-12-23: hàng công cụ làm mất một dòng và đẩy khối tối xuống thấp hơn các màn khác).
2. **Khối tối** (`bg-stage`, bo 24 px, bóng `shadow-paper-lift`), giống khối của màn Luyện thi:
   - Nhãn: "Cả thư viện", hoặc tên cặp ngôn ngữ đang lọc.
   - Tiêu đề là con số và đơn vị: "15 thẻ đến hạn". Số dùng `type-score`.
   - Một dòng phụ: gợi ý của bước học; khi đang ôn mà còn thẻ mới thì thêm "Còn N thẻ mới chưa học". Điện thoại chỉ giữ câu sau cho gọn.
   - Nút đặc màu duy nhất của màn. Nhiều cặp ngôn ngữ cùng chờ thì nút mở menu chọn cặp như hiện nay.
   - Bên phải là một thẻ học (`StudyCard`) chỉ để trang trí (`aria-hidden`): từ đầu tiên của bộ có nhiều thẻ đến hạn nhất trong phạm vi đang xem. Ẩn ở cỡ chữ Rất lớn, và ẩn khi bộ đó chưa có thẻ nào.
3. **Hàng công cụ của danh sách**, phẳng, không khung:
   - Điện thoại, một hàng ngay dưới khối tối: tab "Của tôi / Bộ thẻ mẫu" bên trái; bên phải là nút lọc (biểu tượng; số bộ lọc đang bật nằm ở góc nút để hàng không xuống dòng) và nút "+" mở menu Tạo bộ thẻ, Nhập thẻ. "Chọn bộ thẻ" nằm cuối tờ lọc; giữ lâu một hàng vẫn vào chế độ chọn như trước.
   - Máy tính: chip trạng thái, chip cặp ngôn ngữ, sắp xếp, chọn.
4. **Danh sách bộ thẻ:**
   - Dưới 768 px: mỗi bộ một hàng (hình nhỏ, tên, số cần ôn, số thẻ và phần trăm đã thuộc, thanh tiến độ, "⋯"), cách nhau bằng đường kẻ.
   - Từ 768 px: mỗi bộ một bìa `DeckCover` cỡ `tile` với chú thích (tên, số thẻ, "Đã thuộc N%" và thanh tiến độ); 3 cột, từ 1024 px 4 cột. Số cần ôn là nhãn trên bìa.
   - Nút "Xem thêm N bộ thẻ" giữ nguyên (12 bộ mỗi lần).

## Trạng thái của khối tối

| Bước (`plan.step`) | Tiêu đề | Dòng phụ | Nút |
|---|---|---|---|
| `review` | N thẻ đến hạn | Gợi ý ôn; thêm "Còn M thẻ mới chưa học" khi M > 0 | Ôn tập N thẻ |
| `resume` | M thẻ mới | Học tiếp từ chỗ bạn dừng | Tiếp tục học |
| `learn` | M thẻ mới | Không có thẻ đến hạn, học thêm từ mới | Học M thẻ mới |
| không còn gì | "Hôm nay xong rồi" (chữ, không có số) | Quay lại khi có thẻ đến hạn | Không có nút |

Các trạng thái khác của màn:

- **Đang tải:** khung chờ của khối tối cùng chiều cao, rồi khung chờ của danh sách (hàng hoặc bìa theo bề rộng).
- **Lỗi:** thông báo lỗi như hiện nay, không có khối tối.
- **Thư viện trống:** không có khối tối và nút lọc; điện thoại vẫn có hàng tab và nút "+"; phần mời tạo, nhập, xem bộ mẫu nằm phẳng trên nền.
- **Lọc không ra bộ nào:** khối tối vẫn hiện (nó tính trên cả thư viện hoặc cặp đang chọn, không theo chip trạng thái); bên dưới là lời báo và nút bỏ lọc, không khung.
- **Đang chọn nhiều:** hàng và bìa đều thành ô chọn, có vòng viền khi được chọn; thanh chọn ở đáy như hiện nay.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| A. Bìa ở mọi bề rộng | Có chất riêng, hợp máy tính | Điện thoại: mỗi bộ cao khoảng 240 px, 7 bộ dài gần gấp ba | Không chọn |
| B. Hàng ở mọi bề rộng | Gọn, lướt nhanh | Máy tính phẳng, phí bề rộng | Không chọn |
| C. Điện thoại hàng, máy tính bìa | Mỗi bề rộng dùng kiểu hợp với nó | Hai kiểu vẽ cho một danh sách | **Chọn** (chủ dự án 2026-12-23) |

## Chỗ sửa

- `features/decks/ui`: thêm `deck-hub-stage.tsx` (khối tối), `deck-hub-head.tsx` (đầu trang), `deck-cover-tile.tsx` (bìa); `deck-tile.tsx` và `deck-list-controls.tsx` thêm kiểu phẳng cho màn này, kiểu có khung giữ cho trang bộ thẻ; xoá `library-band.tsx`.
- `features/decks/domain/deck-list-model.ts`: mỗi cặp ngôn ngữ biết bộ dẫn đầu (`leadDeck`) để lấy từ cho thẻ trang trí. `screens/library-plan.ts` chuyển tiếp.
- Chuỗi mới ở vi, en, ko: đơn vị "thẻ đến hạn", "thẻ mới", câu "Còn N thẻ mới chưa học".
- `DESIGN.md`, sổ màn (`docs/screens`), ảnh đích S15.

Quay lại bằng cách revert một PR. Không có migration, không đổi dữ liệu hay API.

## Kiểm chứng

- Test viết trước cho từng phần ở trên.
- `pnpm verify:site --route /decks --final yes`, thêm `--text-size xl` và `--widths 768,1024`.
- Nhìn ảnh bản build ở 360, 768, 1440 px, sáng và tối, các trạng thái của khối tối.
- `pnpm gate` trên commit cuối.

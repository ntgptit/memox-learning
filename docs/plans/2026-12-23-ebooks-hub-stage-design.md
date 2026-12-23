# Màn Sách: một khối tối chứa việc đọc, một tủ sách duy nhất — thiết kế

Ngày: 2026-12-23. Chủ dự án chọn hướng B cùng ngày, sau khi xem ba hướng nháp chạy trên code thật ở 360 và 1440 px ("Khối tối A, Sách B"). Đây là màn thứ năm theo công thức của màn Luyện thi, Bộ thẻ, Truyện ([`2026-12-23-stories-hub-stage-design.md`](2026-12-23-stories-hub-stage-design.md)) và Lớp học.

## Tóm tắt

Màn `/ebooks` bỏ dải tối dính thanh trên. Việc chính của màn (đọc tiếp cuốn đang học) chuyển vào một khối tối bo góc có số thật to và nút đặc màu duy nhất. Viên chuyển Sách / Truyện, bộ lọc và tủ sách nằm phẳng trên nền trang. Mỗi cuốn chỉ hiện một lần trong tủ sách: mục "Đã tải ngoại tuyến" riêng bị bỏ, thay bằng một nút lọc và một dấu trên từng cuốn. Sách là hàng trên điện thoại và bìa từ 768 px.

## Vì sao đổi

- Trên điện thoại, viên chuyển Sách / Truyện đứng trong dải tối, phía trên việc chính. Công thức đã chốt đặt khối tối ngay dưới thanh trên.
- Cuốn đang học hiện ba lần trên một màn: trong dải tối, trong mục "Đã tải ngoại tuyến" và trong tủ sách.
- Dải tối có hai nút từ 768 px (Đọc tiếp và Xem mục lục). Công thức chỉ cho một nút đặc màu; lối phụ là link chữ.
- Bộ lọc nằm trong một khung nổi và chiếm ba dòng trên điện thoại, trái với "phần còn lại phẳng".
- Ô sách to hơn ô ở các hub khác. Số đo trước khi sửa, 6 cuốn mẫu: 1440 px ô sách 221 × 403 px (màn Truyện sau khi sửa 151 × 305 px); 360 px ô sách 156 × 305 px (hàng truyện cao 87 px). Trang dài 2.290 px trên điện thoại.
- Khi chưa đọc cuốn nào, dải tối chỉ có chữ giới thiệu và không có nút.

Không làm trong đợt này: không đổi dữ liệu, câu SQL, cách tính phần trăm đã đọc, cách tính "đã tải ngoại tuyến", luật chọn cuốn đang học (`pickContinueEbook`). Trang chi tiết sách và trang đọc không đổi.

## Bố cục

Nền trang `bg-background`. Khung trang giống màn Truyện. Từ trên xuống:

1. **Đầu trang, chỉ từ 768 px:** tên màn "Sách giáo trình". Điện thoại không có hàng này: tên màn đã ở thanh trên.
2. **Khối tối** (`bg-stage`, bo 24 px, bóng `shadow-paper-lift`), cùng khung với khối của màn Truyện:
   - Nhãn, tên sách (tiêu đề cấp 2, tối đa hai dòng), một dòng phụ.
   - Con số (`type-score`) và đơn vị.
   - Thanh tiến độ khi đang học; dưới thanh là dòng "Bài tập 0/1 câu" khi cuốn có bài tập.
   - Nút đặc màu duy nhất của màn. Từ 768 px có thêm link chữ "Xem mục lục" khi đang học.
   - Bên phải là bìa sách, chỉ để trang trí (`aria-hidden`), 96 × 134 px trên điện thoại và 192 × 269 px từ 768 px (trước là 240 × 336 px). Bìa trên điện thoại không có nhãn cấp độ. Ẩn ở cỡ chữ Rất lớn.
3. **Hàng công cụ, chỉ dưới 768 px,** ngay dưới khối tối: viên chuyển Sách / Truyện (pill cao 44 px).
4. **Tủ giáo trình:** tiêu đề.
   - Nút lọc "Đã tải ngoại tuyến (N)" (bật/tắt). Từ 768 px nút nằm cuối hàng tiêu đề; dưới 768 px nút đứng đầu hàng chip.
   - Chip cấp độ không khung, chỉ hiện khi có từ hai cấp độ. Dưới 768 px nút lọc và chip nằm trên một dòng, vuốt ngang; từ 768 px chip xuống dòng khi hết chỗ.
   - Sách xếp theo bộ. Mỗi bộ có tên bộ (tiêu đề cấp 3); lời giới thiệu bộ chỉ hiện từ 768 px.
   - Dưới 768 px: mỗi cuốn một hàng. Từ 768 px: lưới bìa 4 cột, từ 1024 px 5 cột, từ 1280 px 7 cột (cùng lưới với màn Truyện).

**Hàng sách (dưới 768 px):** bìa nhỏ 46 × 62 px, tên sách tối đa hai dòng, một dòng phụ, thanh tiến độ khi đã đọc, mũi tên. Cả hàng là một link tới trang sách. Tên sách được hai dòng (hàng truyện chỉ một dòng) vì các cuốn trong một bộ mở đầu bằng cùng tên bộ, phần phân biệt nằm ở cuối ("Tiếng Hàn tổng hợp · Trung cấp 3"). Dòng phụ ghi cấp độ, số bài học, và dấu "Đã tải" khi cuốn đã có trên máy.

**Bìa sách (từ 768 px):** giữ thẻ bìa hiện có (bìa 5:7, tên sách tối đa hai dòng, số bài học, thanh tiến độ, dấu tích ở góc bìa khi đã tải).

## Trạng thái của khối tối

| Trạng thái | Nhãn | Dòng phụ | Con số | Nút |
|---|---|---|---|---|
| Đang học một cuốn | Đang học | Số bài học, kèm "Đã tải ngoại tuyến" khi đã tải | 20% đã đọc, kèm thanh tiến độ | Đọc tiếp (mở đúng bài đang đọc); không có bài để mở thì Mở sách |
| Chưa học cuốn nào, có cuốn đã tải | Đã tải ngoại tuyến | Cấp độ | 15 bài học | Mở sách (mở trang sách) |
| Chưa học cuốn nào, không có cuốn đã tải | Bắt đầu đọc | Cấp độ | 15 bài học | Mở sách |
| Không có cuốn nào có bài học | Không có khối tối | | | |

Luật chọn cuốn để mời (quyết định của Claude theo luật của màn Truyện, chủ dự án chưa duyệt riêng):

1. Cuốn đang học gần nhất (`pickContinueEbook`, không đổi).
2. Nếu không có: cuốn đã tải ngoại tuyến đầu tiên có bài học.
3. Nếu không có: cuốn đầu tiên trong tủ sách có bài học (tủ sách xếp theo thứ tự bộ rồi tên sách).

Bộ lọc của tủ sách không ảnh hưởng tới khối tối. Nút của hai trạng thái mời mở trang sách chứ không mở thẳng bài 1: trang sách có nút đọc, nút tải về và chọn ngôn ngữ dịch.

Các trạng thái khác của màn:

- **Đang tải:** khung chờ của khối tối, hàng công cụ (điện thoại), khung chờ của danh sách (hàng hoặc bìa theo bề rộng).
- **Lỗi:** thông báo lỗi và nút Thử lại, không có khối tối; điện thoại vẫn có viên chuyển Sách / Truyện.
- **Chưa có sách nào:** hình minh hoạ và lời báo, không khung, không có khối tối.
- **Lọc không ra cuốn nào:** khối tối vẫn hiện; dưới tiêu đề tủ sách là lời báo và nút "Bỏ bộ lọc" (hoặc "Xem tất cả sách" khi bật "Đã tải ngoại tuyến" mà chưa tải cuốn nào), không khung.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| A. Giống màn Truyện: mục "Đã tải ngoại tuyến" riêng rồi tủ sách | Đồng bộ với Truyện; sách đã tải thấy ngay | Cuốn đang học hiện ba lần trên một màn | Không chọn |
| B. Một tủ sách; "Đã tải ngoại tuyến" là nút lọc và dấu trên từng cuốn | Ngắn nhất (điện thoại 1.260 px so với 2.290 px với 6 cuốn mẫu); mỗi cuốn hiện một lần trong tủ | Muốn xem riêng sách đã tải phải bấm nút lọc | **Chọn** (chủ dự án 2026-12-23) |
| C. Như B, điện thoại xếp bìa ba cuốn một hàng | Nhận sách bằng bìa | Bìa rộng 99 px: tên sách bị cắt; trang dài hơn; khác màn Truyện | Không chọn |

## Chỗ sửa

- `features/ebooks/domain/ebook-shelf-model.ts`: thêm `pickStageEbook` (đang học, mời, hoặc `null`) theo luật ở trên.
- `features/ebooks/hooks/use-ebook-shelf.ts`: trả `stage`; bỏ `libraryBooks` (không còn mục riêng).
- `features/ebooks/ui`: thêm `ebook-hub-stage.tsx` (khối tối và khung chờ) và `ebook-row.tsx` (hàng); `ebook-shelf-card.tsx` đổi lưới bìa; `ebook-shelf-view.tsx` dựng lại theo khung trang phẳng; xoá `ebook-shelf-hero.tsx` và bản nháp `ebook-shelf-draft.tsx`.
- Chuỗi mới ở vi, en, ko: đơn vị "đã đọc" và "bài học", nhãn "Bắt đầu đọc", dấu "Đã tải". Bỏ các chuỗi không còn dùng.
- `DESIGN.md`, sổ màn (`docs/screens`), biên bản polish UI.

Quay lại bằng cách revert một PR. Không có migration, không đổi dữ liệu hay API.

## Kiểm chứng

- Test viết trước cho luật chọn cuốn, khối tối, hàng, và bố cục theo bề rộng; phải thấy đỏ trước khi viết code.
- `pnpm verify:site --route /ebooks --final yes`, thêm `--text-size xl` và `--widths 768,1024`.
- Nhìn ảnh bản build ở 360, 768, 1440 px, sáng và tối; các trạng thái của khối tối.
- Đo lại cỡ ô cạnh màn Truyện.
- `pnpm gate` trên commit cuối.

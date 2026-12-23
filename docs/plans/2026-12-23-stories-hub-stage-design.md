# Màn Truyện: một khối tối chứa việc đọc, điện thoại xếp hàng, máy tính xếp bìa — thiết kế

Ngày: 2026-12-23. Chủ dự án chọn hướng B cùng ngày, sau khi xem ba hướng nháp chạy trên code thật ở 360 và 1440 px ("Chọn B. Điện thoại xếp hàng, máy tính bìa"). Đây là màn thứ ba theo công thức của màn Luyện thi và màn Bộ thẻ ([`2026-12-23-decks-hub-stage-design.md`](2026-12-23-decks-hub-stage-design.md)).

## Tóm tắt

Màn `/stories` bỏ dải tối tràn mép đầu trang. Việc chính của màn (đọc tiếp truyện đang dở) chuyển vào một khối tối bo góc có số thật to và nút đặc màu duy nhất. Viên chuyển Sách / Truyện, bộ lọc và hai danh sách nằm phẳng trên nền trang. Truyện là hàng trên điện thoại và bìa từ 768 px. Ô truyện nhỏ lại cho ngang các hub khác.

## Vì sao đổi

- Trên điện thoại, viên chuyển Sách / Truyện đứng trong dải tối, phía trên việc chính. Công thức đã chốt đặt khối tối ngay dưới thanh trên.
- Khám phá xếp 2 bìa mỗi hàng trên điện thoại: 8 truyện dài 2.460 px, và mắt phải đọc tên truyện hai lần (trên bìa và dưới bìa).
- Ô truyện to hơn ô ở các hub khác. Chủ dự án 2026-12-23: "về tổng thể item trong truyện cũng lớn hơn các trang khác nữa, tiện thể thì fix luôn" (sổ lỗi `2026-12-23-story-hub-items-larger-than-other-hubs`). Số đo trước khi sửa, 1440 px: ô truyện 221 × 405 px, ô bộ thẻ 282 × 302 px; 360 px: ô truyện 156 × 309 px, hàng bộ thẻ cao 95 px.
- Bộ lọc cấp độ nằm trong một khung nổi, trái với "phần còn lại phẳng".
- Khi chưa đọc truyện nào, dải tối chỉ có chữ giới thiệu và không có nút: người mới vào không biết bấm đâu.

Không làm trong đợt này: không đổi dữ liệu, câu SQL, cách tính phần trăm đã đọc, bộ lọc, địa chỉ `?tab=library`. Trang "Thư viện của tôi" (`?tab=library`) giữ dải tối của nó cho tới khi chủ dự án trả lời câu "màn nào giữ khối tối"; đợt này chỉ đổi cỡ ô ở trang đó. Màn Sách (`/ebooks`) chưa đổi, nên viên chuyển Sách / Truyện đứng ở hai chỗ khác nhau giữa hai màn cho tới lượt của `/ebooks`.

## Bố cục

Nền trang `bg-background`. Khung trang giống màn Bộ thẻ. Từ trên xuống:

1. **Đầu trang, chỉ từ 768 px:** tên màn "Truyện". Điện thoại không có hàng này: tên màn đã ở thanh trên.
2. **Khối tối** (`bg-stage bg-stage-story`, bo 24 px, bóng `shadow-paper-lift`), cùng khung với khối của màn Luyện thi:
   - Nhãn, tên truyện (tiêu đề cấp 2, tối đa hai dòng), một dòng phụ.
   - Con số (`type-score`) và đơn vị.
   - Thanh tiến độ khi đang đọc.
   - Nút đặc màu duy nhất của màn. Từ 768 px có thêm link chữ "Trang truyện" khi đang đọc.
   - Bên phải là bìa truyện (`StoryBook`), chỉ để trang trí (`aria-hidden`). Bìa nằm trọn trong khối, khoảng hở trên và dưới bằng nhau, mép phải bằng lề của chữ. Ẩn ở cỡ chữ Rất lớn.
   - Bìa nhỏ lại: 96 × 134 px trên điện thoại, 192 × 269 px từ 768 px (trước là 150 × 210 và 240 × 336 px). Bìa trên điện thoại không có nhãn cấp độ: ở 96 px nhãn "Trung cấp 1" bị cắt.
3. **Hàng công cụ, chỉ dưới 768 px,** ngay dưới khối tối: viên chuyển Sách / Truyện bên trái (pill cao 44 px), nút lọc bên phải (biểu tượng; số bộ lọc đang bật nằm ở góc nút).
4. **Thư viện của tôi:** tiêu đề và link "Tất cả N".
   - Dưới 768 px: ba truyện đầu, mỗi truyện một hàng.
   - Từ 768 px: một hàng bìa (4 bìa, từ 1024 px 5 bìa, từ 1280 px 7 bìa), kèm dòng giải thích việc tải về máy.
   - Thư viện trống: một dòng chữ mời thêm truyện, không khung.
5. **Khám phá:** tiêu đề; từ 768 px nút "Lọc truyện" ở cuối hàng tiêu đề.
   - Chip cấp độ không khung. Dưới 768 px chip nằm trên một dòng, vuốt ngang; từ 768 px chip xuống dòng khi hết chỗ.
   - Dưới 768 px: mỗi truyện một hàng. Từ 768 px: lưới bìa 4 cột, từ 1024 px 5 cột, từ 1280 px 7 cột (7 cột ở bề rộng hẹp hơn làm bìa còn 119 đến 126 px và nhãn cấp độ trên bìa bị cắt).

**Hàng truyện (dưới 768 px):** bìa nhỏ 46 × 62 px, tên truyện một dòng, một dòng phụ, thanh tiến độ khi đã đọc, mũi tên. Cả hàng là một link tới trang truyện. Các hàng cách nhau bằng đường kẻ.

**Bìa truyện (từ 768 px):** bìa tỉ lệ 5:7, dưới bìa là tên truyện (tối đa hai dòng) và một dòng phụ. Dòng phụ dưới bìa chỉ ghi số chương ("15 chương"): cấp độ đã có trên bìa, và ở bề rộng 125 đến 151 px câu "15 chương, Trung cấp 1" bị cắt. Hàng trên điện thoại vẫn ghi đủ "15 chương, Trung cấp 1" vì bìa nhỏ không có nhãn cấp độ.

## Trạng thái của khối tối

| Trạng thái | Nhãn | Dòng phụ | Con số | Nút |
|---|---|---|---|---|
| Đang đọc dở một truyện | Đọc tiếp | Chương 3 trên 12 | 20% đã đọc, kèm thanh tiến độ | Đọc tiếp chương 3 (mở đúng chương) |
| Chưa đọc dở truyện nào, thư viện có truyện chưa mở | Thư viện của tôi | Cấp độ của truyện | 12 chương | Xem truyện (mở trang truyện) |
| Chưa đọc dở truyện nào, thư viện không có truyện chưa mở | Truyện mới | Cấp độ của truyện | 12 chương | Xem truyện |
| Mọi truyện đã đọc hết | Không có | "Khi có truyện mới, chúng sẽ hiện ở đây." | Không có; tiêu đề là "Bạn đã đọc hết các truyện" | Không có nút |

Luật chọn truyện để mời (quyết định của Claude, chủ dự án chưa duyệt riêng; màn Luyện thi cũng mời đề mới nhất khi không có bài làm dở):

1. Truyện đang đọc dở gần nhất (như hiện nay).
2. Nếu không có: truyện đầu tiên trong thư viện chưa có chỗ đọc.
3. Nếu không có: truyện mới nhất trong danh mục chưa có chỗ đọc (danh mục đã xếp mới nhất trước).

Giới hạn của dữ liệu: chỗ đọc chỉ được đọc cho truyện trong thư viện (`select-continue-reading.sql`). Truyện ngoài thư viện vì vậy không bao giờ có chỗ đọc; để không gọi một truyện đã mở là "Truyện mới", bước 3 còn loại các truyện có trong `readingIds` của danh mục (10 truyện mở gần nhất, kể cả ngoài thư viện). Truyện mở từ lâu hơn 10 truyện đó và không ở trong thư viện vẫn có thể được mời lại.

Truyện chưa có chương nào không được mời. Bộ lọc của Khám phá không ảnh hưởng tới khối tối.

Nút của hai trạng thái mời mở trang truyện chứ không mở thẳng chương 1: danh mục trên máy không giữ mã chương đầu, và trang truyện đã có nút "Đọc" cùng nút thêm vào thư viện.

Các trạng thái khác của màn:

- **Đang tải:** khung chờ của khối tối, hàng công cụ (điện thoại), khung chờ của danh sách (hàng hoặc bìa theo bề rộng).
- **Lỗi:** thông báo lỗi và nút Thử lại, không có khối tối; điện thoại vẫn có viên chuyển Sách / Truyện.
- **Chưa có truyện nào:** hình minh hoạ và lời báo, không khung, không có khối tối.
- **Lọc không ra truyện nào:** khối tối và Thư viện vẫn hiện; dưới Khám phá là lời báo và nút "Bỏ bộ lọc", không khung.
- **Trang Thư viện của tôi (`?tab=library`):** giữ dải tối và nội dung hiện có; danh sách dùng cùng hàng (dưới 768 px) và cùng lưới bìa (từ 768 px) với trang gốc.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| A. Bìa ở mọi bề rộng, 3 bìa mỗi hàng trên điện thoại | Vẫn là kệ sách có bìa trên điện thoại | Bìa rộng 100 px: tên truyện và dòng dưới bìa bị cắt | Không chọn |
| B. Điện thoại xếp hàng, máy tính xếp bìa | Điện thoại đọc được trọn tên và số chương, trang ngắn hơn khoảng 30%; cùng kiểu với màn Bộ thẻ | Hai kiểu vẽ cho một danh sách; Khám phá vẫn lặp truyện đã có trong thư viện | **Chọn** (chủ dự án 2026-12-23) |
| C. Một danh sách "Tất cả truyện", thư viện thành một chip lọc | Ngắn nhất, không lặp truyện | Thư viện mất khu riêng; cần luật sắp xếp mới; trên máy tính hàng cuối hụt | Không chọn |

## Chỗ sửa

- `features/stories/screens/stories-model.ts`: `hero` đổi thành `stage` (`continue`, `start`, hoặc `null`) theo luật chọn ở trên.
- `features/stories/ui`: thêm `stories-hub-stage.tsx` (khối tối và khung chờ) và `story-row.tsx` (hàng); `story-shelf.tsx` đổi lưới bìa và dòng phụ; `stories-view.tsx` dựng lại theo khung trang phẳng; `story-filter-sheet.tsx` có kiểu nút gọn; xoá `stories-hero.tsx` và bản nháp `stories-draft.tsx`.
- Chuỗi mới ở vi, en, ko: đơn vị "đã đọc" và "chương", nhãn "Truyện mới", nút "Xem truyện", tiêu đề "Bạn đã đọc hết các truyện". Bỏ các chuỗi không còn dùng.
- `DESIGN.md`, sổ màn (`docs/screens`), ảnh đích S31, sổ lỗi.

Quay lại bằng cách revert một PR. Không có migration, không đổi dữ liệu hay API.

## Kiểm chứng

- Test viết trước cho luật chọn truyện, khối tối, hàng, và bố cục theo bề rộng; phải thấy đỏ trước khi viết code.
- `pnpm verify:site --route /stories --final yes`, thêm `--text-size xl` và `--widths 768,1024`.
- Nhìn ảnh bản build ở 360, 768, 1440 px, sáng và tối; các trạng thái của khối tối.
- Đo lại cỡ ô cạnh màn Bộ thẻ và màn Luyện thi, ghi số vào sổ lỗi.
- `pnpm gate` trên commit cuối.

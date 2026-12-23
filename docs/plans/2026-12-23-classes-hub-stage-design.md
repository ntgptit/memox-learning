# Màn Lớp học: một khối tối chứa bài cần làm trước, điện thoại xếp hàng, máy tính xếp vé — thiết kế

Ngày: 2026-12-23. Chủ dự án chọn hướng A cùng ngày, sau khi xem ba hướng nháp chạy trên code thật ở 360 và 1440 px ("Chọn hướng A"). Đây là màn thứ tư theo công thức của màn Luyện thi, Bộ thẻ và Truyện ([`2026-12-23-stories-hub-stage-design.md`](2026-12-23-stories-hub-stage-design.md)).

## Tóm tắt

Màn `/classes` bỏ dải tối đầu trang và khung nổi "Bài giao cần làm" đè lên dải đó. Việc chính của màn (làm bài giáo viên giao gần hạn nhất) chuyển vào một khối tối bo góc có tờ lịch ngày hạn, số bài cần làm và nút đặc màu duy nhất. Các bài giao còn lại và danh sách lớp nằm phẳng trên nền trang. Lớp là hàng trên điện thoại và vé từ 768 px.

Năm dòng của màn:

1. Người học vào để làm bài giáo viên giao, rồi mới tới việc mở một lớp.
2. Thứ to nhất: khối tối với tên bài cần làm trước và số bài cần làm.
3. Nút chính duy nhất: "Làm bài" trong khối tối.
4. Bỏ: câu giới thiệu màn, hai viên "2 lớp" và "2 bài cần làm" ở đầu trang, nút "Làm bài" lặp trên từng hàng (cả hàng là link), khung quanh danh sách bài, khung màu quanh dòng riêng tư. Nút "Vào lớp bằng mã" thành nút viền, đứng cạnh tiêu đề "Lớp của tôi".
5. Điện thoại không có hàng tên màn và mỗi lớp là một hàng; từ 768 px có tên màn và lớp là vé.

## Vì sao đổi

- Trên điện thoại dải tối chỉ chứa câu giới thiệu, hai viên đếm và nút "Vào lớp bằng mã"; bài cần làm nằm trong khung nổi bên dưới. Công thức đã chốt đặt việc chính trong khối tối, ngay dưới thanh trên.
- Trang có hai nút "Làm bài" (một đặc, một nhạt) và nút "Vào lớp bằng mã" đổi giữa viền và đặc màu theo dữ liệu. Công thức chỉ có một nút đặc màu.
- Danh sách bài nằm trong khung nổi, vé lớp nổi, dòng riêng tư có khung màu: trái với "phần còn lại phẳng".
- Số đo trước khi sửa, 360 px: hàng bài cao 182 px, vé lớp 328 × 194 px, cả trang dài 2.882 px. 1440 px: hàng bài cao 85 px, vé lớp 588 × 174 px.

Không làm trong đợt này: không đổi dữ liệu, RPC, luật sắp bài (`assignmentsToShow`), chữ của hạn nộp, hộp "Vào lớp bằng mã", trang một lớp (`/classes/$classId`) và khu giáo viên.

## Bố cục

Nền trang `bg-background`. Khung trang giống màn Truyện. Từ trên xuống:

1. **Đầu trang, chỉ từ 768 px:** tên màn "Lớp học". Điện thoại không có hàng này: tên màn đã ở thanh trên.
2. **Khối tối** (`bg-stage bg-stage-class`, bo 24 px, bóng `shadow-paper-lift`), cùng khung với khối của màn Truyện:
   - Nhãn "Bài cần làm trước", tên đề (tiêu đề cấp 2, tối đa hai dòng), một dòng phụ (lớp, giáo viên, chế độ, số lượt còn lại), chip hạn nộp.
   - Con số (`type-score`) là số bài cần làm, đơn vị "bài cần làm".
   - Nút đặc màu duy nhất của màn: "Làm bài", mở đúng bài đó.
   - Bên phải là tờ lịch ngày hạn (tháng ở dải trên, ngày to ở dưới), chỉ để trang trí (`aria-hidden`): hạn đã có bằng chữ trong chip. Tờ lịch nằm trọn trong khối, khoảng hở trên và dưới bằng nhau. Rộng 96 px trên điện thoại, 160 px từ 768 px. Bài không có hạn: dải trên ghi "Không hạn", phần dưới là biểu tượng đồng hồ. Ẩn ở cỡ chữ Rất lớn.
3. **Bài giao khác:** các bài còn lại (bài cần làm rồi tới bài chưa mở), mỗi bài một hàng, không khung. Không còn bài nào thì không có mục này.
4. **Lớp của tôi:** tiêu đề và nút viền "Vào lớp bằng mã" ở cuối hàng tiêu đề.
   - Dưới 768 px: mỗi lớp một hàng.
   - Từ 768 px: vé lớp, 2 vé mỗi hàng, từ 1024 px 3 vé (cỡ chữ Rất lớn: 1 vé, từ 1024 px 2 vé).
5. **Dòng riêng tư:** một dòng chữ có biểu tượng khiên, không khung.

**Hàng bài giao:** ô ngày (52 px), tên đề, dòng phụ (lớp, giáo viên, chế độ, số lượt còn lại), chip hạn nộp (dưới chữ trên điện thoại, cuối hàng từ 768 px), mũi tên. Bài cần làm: cả hàng là một link mở bài. Bài chưa mở: không phải link, không có mũi tên, chip có ổ khoá và giờ mở.

**Hàng lớp (dưới 768 px):** ô ký hiệu lớp (44 px), tên lớp, tên giáo viên, mũi tên; cả hàng là link tới trang lớp. Hàng không nhắc lại bài giao của lớp: bài đó đã có ở khối tối hoặc ở "Bài giao khác", kèm tên lớp.

**Vé lớp (từ 768 px):** vật thể `ClassTicket` như hiện nay (ký hiệu lớp, tên lớp, giáo viên, bài giao kế tiếp và chip hạn).

## Trạng thái của khối tối

| Trạng thái | Nhãn | Tiêu đề | Dòng phụ | Con số | Nút | Hình |
|---|---|---|---|---|---|---|
| Có bài cần làm | Bài cần làm trước | Tên đề gần hạn nhất | Lớp, giáo viên, chế độ, số lượt còn lại; chip hạn | Số bài cần làm | Làm bài | Tờ lịch ngày hạn |
| Ở trong lớp, không còn bài cần làm | Không có | Không còn bài nào cần làm | "Bài giáo viên giao sẽ hiện ở đây." | Không có | Không có nút | Không có |

Bài "cần làm trước" là bài đầu của danh sách hiện có (`assignmentsToShow`: quá hạn và gần hạn nhất trước); luật sắp không đổi.

Quyết định của Claude, chủ dự án chưa duyệt riêng:

- Khi không còn bài cần làm, khối tối chỉ có chữ và không có nút (giống màn Truyện khi đã đọc hết). Trước đây nút "Vào lớp bằng mã" đổi thành đặc màu ở trạng thái này; nay nó luôn là nút viền cạnh "Lớp của tôi", trừ khi chưa ở lớp nào.
- Hàng lớp trên điện thoại không ghi bài giao kế tiếp của lớp.
- Mục bài còn lại tên là "Bài giao khác" khi khối tối đang giữ một bài, và "Bài chưa mở" khi chỉ còn bài chưa mở.

Các trạng thái khác của màn:

- **Đang tải:** khung chờ của khối tối và khung chờ của danh sách.
- **Lỗi, mất mạng:** thông báo và nút Thử lại, không có khối tối; nút viền "Vào lớp bằng mã" vẫn có ở dưới thông báo.
- **Chưa ở lớp nào:** hình minh hoạ, lời mời và nút "Vào lớp bằng mã" đặc màu (nút đặc màu duy nhất của trạng thái này), không khung, không có khối tối.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| A. Khối tối có tờ lịch và số bài; lớp là hàng trên điện thoại, là vé trên máy tính | Cùng kiểu với màn Bộ thẻ và Truyện; điện thoại ngắn (khoảng 1.300 px so với 2.882 px) | Khối tối cao nhất trong ba hướng (338 px trên điện thoại); hai kiểu vẽ cho danh sách lớp | **Chọn** (chủ dự án 2026-12-23) |
| B. Khối tối không có số, hình là ô ký hiệu lớp; lớp là hàng ở mọi bề rộng | Gọn nhất | Mất vé lớp, máy tính trống; không thấy còn bao nhiêu bài | Không chọn |
| C. Lớp (vé) ngay dưới khối tối, bài giao khác ở sau | Giữ vé trên điện thoại; vào lớp nhanh | Điện thoại dài nhất; bài cần làm bị đẩy xuống dưới danh sách lớp | Không chọn |

## Chỗ sửa

- `features/classes/screens/my-classes-model.ts`: thêm `stage` (bài cần làm trước và số bài cần làm, hoặc "không còn bài"); `rows` chỉ còn các bài ngoài khối tối.
- `features/classes/ui`: thêm `my-classes-hub-stage.tsx` (khối tối và khung chờ); `assignment-due.tsx` thêm tờ lịch; `my-classes-view.tsx` dựng lại theo khung trang phẳng; xoá `my-classes-hero.tsx` và bản nháp `my-classes-draft.tsx`.
- Chuỗi mới ở vi, en, ko: nhãn "Bài cần làm trước", đơn vị "bài cần làm", tiêu đề và lời của trạng thái không còn bài, tiêu đề "Bài giao khác" và "Bài chưa mở". Bỏ các chuỗi không còn dùng.
- `DESIGN.md`, sổ màn (`docs/screens`), ảnh đích S34.

Quay lại bằng cách revert một PR. Không có migration, không đổi dữ liệu hay API.

## Kiểm chứng

- Test viết trước cho `stage` của model, khối tối, và bố cục theo bề rộng; phải thấy đỏ trước khi viết code.
- `pnpm verify:site --route /classes --final yes`, thêm `--text-size xl` và `--widths 768,1024`.
- Nhìn ảnh bản build ở 360, 768, 1440 px, sáng và tối; các trạng thái của khối tối.
- `pnpm gate` trên commit cuối.

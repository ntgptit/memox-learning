# Khối tối chỉ ở màn có việc chính, các màn còn lại đầu trang phẳng — thiết kế

Ngày: 2026-12-23. Chủ dự án chọn cách A cùng ngày ("Khối tối A, Sách B"), sau khi xem ba cách bằng ảnh ở 360 và 1440 px trên bốn màn mẫu (Cài đặt, Tiến độ, Hôm nay, Chi tiết truyện). Trước đó chủ dự án yêu cầu: "Cần check xem làm thế nào để đồng bộ toàn hệ thống".

## Tóm tắt

Một luật cho mọi màn của người học: **màn chỉ có khối tối khi khối đó chứa việc chính của màn (một nút đặc màu).** Màn có khối tối thì khối mang cùng hình với khối của các hub: bo đủ bốn góc, trên điện thoại cách mép 16 px và nằm ngay dưới thanh trên. Mọi màn còn lại bỏ dải tối: tên màn, dòng phụ và các nút phụ nằm phẳng trên nền trang.

## Vì sao đổi

Khảo sát 78 màn của người học trên bản build của `main` (360 và 1440 px):

- 50 màn có khối hoặc dải tối ở đầu trang; chỉ 13 màn trong đó có nút đặc màu nằm trong khối.
- 29 màn có dải tối chỉ chứa chữ (Cài đặt và 9 trang con, Tiến độ, Tìm kiếm, Thông báo, Trợ giúp…). Dải tối là thứ nổi nhất màn nhưng không chứa việc gì.
- Hai hình khác nhau cùng tồn tại trên điện thoại: hub có khối bo bốn góc cách mép; màn cũ có dải dính thanh trên, chỉ bo hai góc dưới. Chiều cao dải từ 64 đến 444 px.

## Luật

| Màn | Đầu trang |
|---|---|
| Khối chứa nút đặc màu của màn | Khối tối, hình của hub |
| Còn lại | Phẳng: không nền tối, không bóng, không bo |

**Giữ khối tối (qua `StagePageShell`):** `/study`, `/study/today`, trang kết quả bài thi (`/exams/attempts/$id/result` và kết quả thử đề), `/stories/$storyId`, `/ebooks/$ebookId`, `/teach/classes`, `/teach/exams`, `/teach/exams/$examId/trials`. Trạng thái đang tải và lỗi của các màn này cũng giữ khối tối để trang không đổi hình khi dữ liệu về.

**Chuyển sang phẳng:** `/menu`, `/stats`, `/stats/streak`, `/search`, `/settings` và 9 trang con, `/curated`, `/curated/$deckId`, `/exams/open`, `/exams/formats/$formatId`, `/exams/$examId`, `/exams/history`, `/exams/mistakes`, `/exams/arena`, `/notifications`, `/help`, `/join/$code`, `/classes/$classId`, `/teach/classes/$classId` và các trang con (kết quả bài giao, bản đồ nhiệt), `/teach/exams/$examId/review`, trang soạn đề, trang "Thư viện của tôi" của truyện.

**Không đổi trong đợt này:** năm hub (`/exams`, `/decks`, `/stories`, `/classes`, `/ebooks`) đã theo công thức. Trang chi tiết bộ thẻ (`/decks/$deckId`) và trang chi tiết đề của giáo viên có khối tối riêng, không qua `StagePageShell` và không chứa nút đặc màu: theo luật thì phải phẳng, nhưng bố cục của chúng mới được chủ dự án duyệt cùng màn Bộ thẻ, nên để lại và nêu ở mục "Việc còn mở". Thân trang (nền `--surface-tint`, các khối bên dưới) không đổi.

## Cách làm

Một đòn bẩy: `StagePageShell` (`shared/ui/page-shells.tsx`) nhận thêm `surface`.

- `surface="flat"` (mặc định): phần đầu không có `dark scheme-stage`, nền, bóng, bo; chữ theo màu của trang. Từ `md` phần đầu kéo ra 40 px mỗi bên (`md:-mx-10`) để mép chữ của đầu trang thẳng với mép các khối bên dưới (các màn đang đệm `md:px-10` cho dải tối). Khay nổi giữ nguyên độ kéo lên (−24 px, từ `md` −40 px): các màn có khay đã đệm đáy dải thêm đúng chừng đó, nên khoảng cách từ đầu trang tới khay còn 16 px mà không phải sửa từng màn; khay bỏ lề ngang riêng từ `md`.
- `surface="stage"`: khối tối như cũ từ `md`; dưới `md` khối cách mép 16 px, cách thanh trên 16 px, bo 24 px cả bốn góc (trước: dính mép, bo hai góc dưới). Khay nổi dưới `md` nằm dưới khối, cách 12 px, rộng bằng khối (bản đầu lùi khay vào 32 px làm vỡ dòng ở `/study`; bản thứ hai để khay rộng bằng khối và đè lên, che mất hai góc bo dưới; sửa 2026-12-23, sổ lỗi `2026-12-23-flat-heads-phone-tray-gap-and-alignment`). Khối tối có khay vì thế không chừa lề đáy cho phần đè lên ở dưới `md`.

- Đầu trang phẳng không có khay: khung bỏ lề đáy của phần đầu (`pb-0`), khoảng tới khối đầu tiên là lề trên của thân trang (24 px, từ `md` 32 px). Trước đó mỗi màn tự cộng lề đáy của đầu trang với lề trên của thân, ra 40–61 px trên điện thoại và 56–83 px trên máy tính.
- `width="reading"`: đầu trang và thân trang cùng trần bề rộng 960 px (`/search`), để tiêu đề đứng đúng mép cột hẹp.

Mặc định là phẳng vì đó là luật; màn giữ khối tối phải khai `surface="stage"`, nên thêm một dải tối mới là một quyết định có chủ ý chứ không phải mặc định.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| A. Khối tối chỉ khi chứa việc chính; còn lại phẳng | Khối tối luôn có nghĩa "việc cần làm ở đây"; màn chữ nhẹ đi, nội dung lên cao hơn | 29 màn mất mảng màu thương hiệu ở đầu trang | **Chọn** (chủ dự án 2026-12-23) |
| B. Mọi màn giữ khối tối, cùng một hình bo góc | Ít đổi nhất; thương hiệu ở mọi màn | Khối tối vẫn không nói gì ở 29 màn; nội dung bị đẩy xuống | Không chọn |
| C. Chỉ hub có khối tối | Đơn giản nhất | Hôm nay, kết quả thi, chi tiết truyện mất chỗ nổi cho nút chính | Không chọn |
| Sửa từng màn thay vì sửa khung dùng chung | Tinh chỉnh từng màn | 37 chỗ sửa lặp lại; dễ lệch nhau | Không chọn |

## Chỗ sửa

- `shared/ui/page-shells.tsx`: thêm `surface`; test trong `page-shells.test.tsx`.
- Các view giữ khối tối khai `surface="stage"`.
- Test của các màn chuyển sang phẳng: bỏ kỳ vọng `bg-stage`.
- `DESIGN.md`: một mục "Khối tối toàn hệ thống" thay cho mô tả dải tối ở các mục M30–M37.

Quay lại bằng cách revert một PR. Không đổi dữ liệu, route hay chuỗi.

## Kiểm chứng

- Test viết trước cho khung (phẳng, khối tối, khay), thấy đỏ rồi mới sửa.
- `pnpm verify:site --final yes` cho cả site (vì sửa `shared/ui`).
- Nhìn ảnh 360 và 1440 px của từng họ màn; soát chữ trên nền sáng (những chỗ viết cho nền tối), khoảng trống thừa, mép thẳng hàng.
- `pnpm gate` trên commit cuối.

## Việc còn mở

- Trang chi tiết bộ thẻ và chi tiết đề của giáo viên: khối tối không có nút chính. Giữ hay làm phẳng là việc chủ dự án quyết bằng ảnh.
- `/teach/classes` và `/teach/exams` giữ khối tối vì có nút "Tạo lớp" / "Tạo đề", nhưng khối chỉ có chữ và thấp; có thể chuyển thành hub theo công thức ở một đợt sau.
- Mô tả state trong sổ màn (`docs/screens`) còn nhắc "dải tối" ở nhiều màn; cập nhật theo từng họ.

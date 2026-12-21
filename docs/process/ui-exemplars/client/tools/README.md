# Công cụ dựng concept site học

Sinh lại cả gói `docs/process/ui-exemplars/client/` (màn HTML responsive, ảnh 1440 và 360, gallery, bản đồ router) bằng Python và một script Node. Dùng khi sửa concept hay thêm màn, trước khi giao cho agent code.

## Cài một lần

- Python 3.10+ với Pillow; scipy chỉ cần cho `matte.py`: `pip install pillow scipy`.
- Node 18+ và Chrome hoặc Chromium. Trong thư mục này: `npm i --no-save playwright-core@1.65.2 @fontsource/be-vietnam-pro@5.3.1 @fontsource-variable/noto-sans-kr@5.3.2`. Hoặc đặt `SB_NODE_MODULES=<node_modules đã có ba gói đó>`. Trình duyệt không ở `/usr/bin/google-chrome` thì đặt `CHROME=<đường dẫn>`.
- Thiếu font cục bộ thì HTML vẫn dựng (font qua CDN), nhưng ảnh chụp khi không có mạng sẽ sai font.

## Lệnh (chạy trong thư mục này)

| Lệnh | Làm gì |
|---|---|
| `python3 build.py [S05 S16 …]` | Dựng màn vào `out/screens` (font cục bộ, để chụp) và `../screens` (font CDN), kèm bản `-dark`; ghi `out/manifest.json` |
| `node shoot.mjs [S05 …] [--dark]` | Chụp 1440×900 và 360×800 (DSF 2, cảm ứng) vào `out/shots`; đo tràn ngang, chữ dưới 14 px trên điện thoại (trừ nhãn tab và chữ trong vật thể), chữ bị cắt; kết quả ở `out/report.json` |
| `python3 sheet.py /tmp/x.jpg S05 S16` | Ghép ảnh máy tính và điện thoại để soát nhanh |
| `python3 ia.py` | Dựng bản đồ router `../router.html` từ `routes.py` |
| `python3 gallery.py [thư mục]` | Ảnh JPEG `../shots` và gallery `../index.html`; màn chưa chụp lại thì giữ ảnh cũ |
| `python3 matte.py nguon.png ra.png --bg r,g,b [--box x0,y0,x1,y1]` | Tách nền tối của ảnh vật thể thành PNG nền trong |
| `node shoot.mjs [S05 …] --xl` | Đo ở 360 với cỡ chữ Rất lớn mô phỏng (mọi cỡ chữ × 1,4286, trần `--fs-max` nếu có): tràn ngang, nhãn tab xuống dòng; ghi `out/report-xl.json` |
| `python3 review_n1.py before-after <screens cũ> <shots cũ>` | Bảng trước và sau của 24.N1 (`../review/24-n1/before-after.html`) |
| `python3 review_sheets.py jobs`, `compose` | Ảnh tổng hợp tổ hợp đã chọn (`../review/24-n1/sheets/final-*.png`) và favicon; chụp bằng `node shoot_jobs.mjs out/jobs-final.json`, `out/jobs-compose.json` |

Sửa một màn: sửa `s_*.py`, rồi `python3 build.py S16`, `node shoot.mjs S16 --dark`, xem `out/report.json` phải rỗng, `python3 sheet.py /tmp/s16.jpg S16` để nhìn, cuối cùng `python3 gallery.py`.

## Cấu trúc

- `kit.css`: token màu sáng và tối (`.app`, `.app.dark`), chữ, bố cục, điều khiển, bốn vật thể, breakpoint điện thoại `max-width:719px`. Token theo vai trò: `--fcb1`, `--fcb2` (thẻ sau của thẻ học), `--track` (nền đoạn rỗng của mức thuộc, viền `--ink3`), `--unread` (chấm chưa đọc), `--flag` (đánh dấu câu thi), `--pillar-progress`, `--pillar-progress-foreground` (trụ cột Tiến độ), `--logo`, `--clay-*` (minh hoạ). Màu trụ cột là cặp `--pillar-<trụ cột>` / `-foreground` (vocab, exam, story, class, progress, award; lớp `c-*`, `a-*`); ở `.app.dark` chuyển tông tối (18 % trên surface, chữ nhạt), trong vật thể (`.fc`, `.ep`, `.bk`, `.tk`, `.cv`) giữ giá trị sáng. Chip trạng thái dùng `c-accent` (tím, cần làm) hoặc `c-gray`; xanh, đỏ chỉ cho đúng, sai. Bộ thẻ hiện "Đã thuộc N %" (`learned_percent`), thanh 5 đoạn `mastery` chỉ cho từng thẻ.
- `kit.py`: icon, khối (`btn`, `chip`, `row`, `field`, `seg`, `utabs`, `stat`…), vật thể `flashcard`, `paper`, `book`, `ticket`, `cover`, `mastery` (mức thuộc 5 nấc, thanh 5 đoạn), `illustration` (IllustrationScene, đất sét tiết chế), `logo_mark`, `favicon_svg`, `wordmark` (logo B), `streak_icon`; khung `page(mode=app|form|focus|auth)`; dữ liệu mẫu `DECKS`, `STORIES`, `CLASSES`; decorator `@screen`; `APP_NAME`, `MASTERY_LABELS`.
- `s_*.py`: mỗi file một khu; mỗi màn là một hàm có `@screen(id, tên, route, khu, registry, khuôn, ghi chú)`.
- `routes.py`: nhóm route, khuôn trang, thay đổi điều hướng; một nguồn cho `router.html`, gallery và `routes.md`.

## Bài học khi dựng

- Class bên trong vật thể phải có tên riêng (`.fc .spk`, `.bsheet`, `.rlead`). Class chung như `.sp`, `.f`, `.bk`, `.lead` từng làm nút quay lại mang kiểu bìa truyện.
- Hàng có phần cuối dài dùng `row(..., cls='wrapm')` để trên điện thoại phần cuối xuống dòng dưới tiêu đề.
- Ảnh chụp cả trang đặt tab bar và thanh hành động ở cuối trang (`shoot.mjs` đổi chúng sang `relative` khi chụp); trên máy thật chúng dính đáy màn.
- Thanh mức thuộc 5 đoạn rộng hơn chữ phụ của bìa bộ thẻ ở ô 152 px điện thoại: trong `cover()` nó xuống dòng riêng (`.cv-m`).
- Bảng mức thuộc (S37) là lưới 4 cột tự co theo chữ dài nhất (`.mgrid`), không cột nhãn cố định: không xuống dòng ở cỡ Rất lớn.
- Cỡ chữ Rất lớn (cho 24.2 áp dụng): tiêu đề thanh tập trung (`.ft2`) xuống dòng tối đa 2 thay vì cắt "…"; dải chọn kỳ và bộ lọc đặt trong `.scrollx` (cuộn ngang); nhãn tab và nhãn trục biểu đồ một dòng, theo cỡ chữ nhưng trần 14 px (`--fs-max`, ở app là `min(0.75rem, 14px)`), để "Luyện thi" vừa ô 72 px; nút giữa của thanh dưới S27 dùng nhãn ngắn "41 trên 70".
- Ảnh so màn: nhiễu khử răng cưa của ảnh vật thể làm vài điểm ảnh khác giữa hai lần chụp; khi tìm màn khác nhau, chỉ tính điểm ảnh lệch > 40 và hơn 20 điểm.
- Mọi dữ liệu trong màn là mẫu.

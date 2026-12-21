# 23.1b: số đo và đích của thang chữ B

Đầu vào của WP 23.1b (`docs/plans/client-site-redesign.md`). Chủ dự án báo 2026-12-10, kèm ảnh PWA trên Galaxy S23 Ultra: "Đang thấy bị nặng mắt cho người sử dụng mobile. Cần đánh giá lại fontsize và tỉ lệ hiển thị của các thành phần sớm, tránh lan sang các thành phần khác đang phát triển". Cùng ngày chủ dự án chọn hướng B. Xoá thư mục này khi 23.1b merge.

## Đo trên màn thật

`measure-home.mjs` dựng `/study` (bản e2e, ba bộ thẻ tiếng Hàn như ảnh của chủ dự án) ở khung 384×824 px CSS, `deviceScaleFactor` 508/384, tức cùng lưới pixel với ảnh chủ dự án gửi (rộng 508 px). Vị trí nút chính và thẻ học khớp ảnh đó trong khoảng 1 px CSS, cỡ chữ gốc 16 px: không phải do cài đặt cỡ chữ của máy.

| Số đo | Trước (`main` 2026-12-10) | Bản thử B |
|---|---|---|
| Diện tích chữ đậm (700 trở lên) | 71% (800 riêng: 33%) | 21% (bản thử đo bằng ghi đè kiểu, cách đếm cũ 59 đoạn chữ) |
| Chữ 800 | logo, tiêu đề việc chính, 4 tiêu đề nhóm, từ trên thẻ và trên bìa | chỉ logo |
| Cỡ chữ giao diện (không tính vật thể, ô nhập, thanh tab, logo) | 24, 18, 16, 14, 12 | 22, 17, 15, 14 |
| Từ lớn nhất trên vật thể | 56 px | 44 px |
| Điểm ảnh tối ở màn đầu | 6,97% | 5,83% (giảm 16%) |
| Chiều cao trang | 1737 px | 1701 px |

Be Vietnam Pro rộng hơn Roboto khoảng 12% (bề rộng trung bình chữ thường 0,558 so với 0,499 em, cùng chiều cao chữ 0,53 em), nên 16 px của app trông như gần 18 px chữ hệ thống. Ảnh: `so-sanh-man-dau.png` (hiện tại, A chỉ giảm độ đậm, B), `so-sanh-phan-duoi.png` (hiện tại và B, phần dưới trang).

## Thang B (nguồn: `DESIGN.md` mục Chữ, Cỡ, Nút và `tools/kit.css` đã dựng lại)

| Vai trò (lớp concept) | Điện thoại (≤ 719 px) | Máy tính | Độ đậm |
|---|---|---|---|
| Tiêu đề màn (`.h1`, `.h1.s`, `.mbar .t.big`) | 22/28, khít -0,01em | 48/1,08 (`.h1`), 40 (`.h1.s`) | 700 |
| Tiêu đề nhóm (`.h2`), tiêu đề thanh trên (`.mbar .t`) | 17/24 | 26/1,2 (`.h2`) | 600 |
| Tên hàng, tên mục (`.h3`, `.row .tt`, `.bk-t`) | 15 | 17 (`.h3`), 16 (`.row .tt`, `.bk-t`) | 600 |
| Chữ thường (`.lead`, `.body`) | 15 (dòng 1,55 và 1,6) | 18 (`.lead`), 16 (`.body`) | 400 |
| Nút (`.btn`, `.oauth`), viên (`.pill`), link (`.go`), tab trên (`.utabs a`) | 15, nút cao 48 | 16, nút cao 52; `.pill`, `.go`, `.utabs a` 15 | 600 |
| Chữ phụ (`.meta`, `.sm`, `.row .st`, `.fh`, `.cv-s`) | 14 | 14 (`.sm`, `.fh` 13) | 400 |
| Nhãn, chip, link nhóm (`.chip`, `.fl`, `.more`, `.seg a`, `.sgl`, `.cv-t`) | 14 | 13 đến 17 như kit.css | 600 |
| Câu chào (`.greet`) | 14/20 | 16 | 500 |
| Số thống kê (`.stat b`) | 22 | 30 | 700 |
| Ô nhập (`.fi`) | 16 (iOS không phóng to) | 16 | 400 |
| Nhãn thanh tab (`.mtabs a`) | 12 | không có | 500 |
| Logo chữ (`.logo`) | 17 | 19 | 800 |
| Từ trên thẻ học trang chủ (`.fc.hero`) | tối đa 44, thẻ cao 196 có phiên âm | như cũ | 700 |
| Từ trên bìa bộ thẻ không ảnh (`.cv.noimg .cw`) | 26 | như cũ | 700 |
| Chip cặp ngôn ngữ trên bìa (`.cv .pr`) | 14 | 13 | 600 |
| `b`, `strong` không có lớp | | | 600 |

Bóng nút chính trên điện thoại: `0 8px 16px -10px rgba(91,63,228,.55)` cùng mép dưới `inset 0 -3px 0 rgba(0,0,0,.2)`; máy tính giữ bóng cũ.

## Chỗ app đang khác thang B (đo ở `/study`)

| Thành phần | App bây giờ | Thang B |
|---|---|---|
| Tiêu đề việc chính (`next-slide.tsx`) | 24/30, 800 | 22/28, 700 |
| Tiêu đề nhóm (`home-section.tsx`) | 18, 800 | 17/24, 600 |
| Tên hàng (`object-row.tsx`), nút, viên đầu trang | 16, 700 | 15, 600 |
| Mô tả việc chính | 16, 400 | 15, 400 |
| Nhãn, link nhóm, số, tên bộ dưới bìa | 14, 700 | 14, 600 |
| Tên bộ trong danh sách tiến độ dưới thẻ | 12, 400 | 14, 400 |
| Nhãn thanh tab | 12, 600 | 12, 500 |
| Từ trên thẻ học (khoảng co `phone.max`) | 3,5 rem (56), 800 | 2,75 rem (44), 700; thẻ cao tối thiểu 11,5 rem khi không có phiên âm |
| Từ trên bìa bộ thẻ (`deck-cover.tsx`, `text.phone.max`) | 1,875 rem (30), 800 | 1,625 rem (26), 700 |
| Nút chính của Việc tiếp theo | cao 52, bóng đậm | cao 48, bóng nhẹ |
| Thanh tiến độ dưới thẻ | cao 8 | cao 6 (`.bar` của concept) |

## Đích của WP (đo bằng `measure-home.mjs`)

- `boldAreaPercent` ≤ 25.
- `weight800` chỉ còn logo chữ ở `phone-bar`.
- `uiSizes` có tối đa 4 giá trị: 22, 17, 15, 14.
- `objectWordMax` ≤ 44.

Vật thể (`objectWordMax`, và loại khỏi `uiSizes`) là mọi chữ trong phần tử có `data-object`, như `verify:screen` đếm (WP 24.3). Trước 24.3 script nhận vật thể theo tên class của giao diện trước M24 (`bg-object`, `bg-pillar-…`), nên trên giao diện shadcn đếm từ trên bìa bộ thẻ (19 px) thành cỡ chữ giao diện. Đo lại 2026-12-10 trên `rewrite/m24-3-final-cleanup`: `boldAreaPercent` 1, `weight800` chỉ "Memo", "X" của logo, `uiSizes` [22, 17, 15, 14], `objectWordMax` 44 (sổ lỗi `2026-12-10-mobile-type-too-heavy`).

Chạy:

```bash
cd apps/web && VITE_E2E=1 pnpm exec vite build --outDir dist-e2e && pnpm exec vite preview --outDir dist-e2e --port 4173 --strictPort &
node docs/process/ui-exemplars/client/review/23-1b/measure-home.mjs /tmp/m23-1b/sau
```

## Lỗi có sẵn của concept, không thuộc thang B

Ở `S05b` khung 360 px, hàng cuối thẻ học ("Bạn còn nhớ nghĩa không?" và "Lật thẻ") chạm mép phải thẻ, và thẻ kính "Ghép cặp" che một phần "Tiếp tục". App cho hàng này xuống dòng là đúng; khi so SP, ghi "lỗi concept" thay vì sửa app theo concept.

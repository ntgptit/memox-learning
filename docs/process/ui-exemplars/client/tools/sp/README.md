# Bộ đo SP (so cùng pixel với concept)

Bộ đo do Reviewer đợt 2 (M23, WP 23.42) dựng để làm các bước SP của [`docs/runbooks/screen-compare.md`](../../../../../runbooks/screen-compare.md). Hai bên dùng chung một script: ảnh đích dựng từ `screens/<ID>.html` (và `-dark.html`), màn thật chạy trên bản build e2e với phiên giả.

## Chạy

1. Chạy nền `pnpm check:serve` (build e2e `dist-e2e` ở chế độ watch và preview cổng 4173). `run.mjs` tự chờ bản build mới hơn file nguồn vừa sửa rồi mới đo.
2. Đo một ca (thư mục `out/` để ngoài repo, ví dụ trong scratchpad):
   `node docs/process/ui-exemplars/client/tools/sp/run.mjs <ca> <360|1440> <light|dark> <out> [--fresh yes]`
   Kết quả ghi vào `<out>/<ca>-<w>-<m>/`:
   - `data.json`: các phần của hai bên, ghép theo `data-part` (`parts.mjs`); tên chỉ có ở một bên ghi `không có data-part` và là một phát hiện;
   - `c-viewport.png`, `r-viewport.png`: khung nhìn ở đầu trang; `c-full.png`, `r-full.png`: cả trang, thanh cố định trôi theo trang (để người xem);
   - `c-cut.png`, `r-cut.png`: cả trang, thanh cố định ẩn; `crop.py` cắt từ ảnh này (phần trong thanh cố định cắt từ ảnh khung nhìn) ra `c-NNN.png`, `r-NNN.png` (chỉ ở chế độ sáng), DSF 2;
   - `meta.json`: con trỏ của hai bên, DSF, concept lấy từ đệm hay đo mới.
   Phía concept được đệm trong `.verify-screen/sp-cache/` theo (màn, bề rộng, chế độ, hash của file concept và của `run.mjs`, `lib.mjs`, `parts.mjs`): concept không đổi trong M24. `--fresh yes` đo lại.
3. Phân tích: `python3 docs/process/ui-exemplars/client/tools/sp/analyze.py <out>/<ca>-<w>-<m>`.
   Mỗi phần ra một dòng, nặng trước. Mức lệch:
   - 4–5: thiếu hoặc thừa (tên chỉ có ở một bên);
   - 3: khối lệch > 8 px, hoặc khác cỡ chữ, độ đậm, line-height, màu, bo, viền, bóng;
   - 2: lệch > 2 px trong khối;
   - 1: đệm, khoảng;
   - 0: khớp.

   Cấp: phần ở gốc là `khung`, phần chứa phần khác là `khối` (so như hộp, không so chữ), còn lại là `phần tử`; vị trí của phần tử so trong khối cha (tên bỏ đoạn cuối). Lệnh cũng ghi `rows.json`, và `pairs/NNN.png` là ảnh cắt hai bên đặt cạnh nhau trên lưới 8 px CSS.
4. Gộp báo cáo: `python3 report.py > report.md` hoặc `table.py` (bảng CSV có hướng xử lý).

Test của bộ: `pnpm test:sp` (ghép theo tên, khoá đệm, đo trong trình duyệt, cắt ảnh, đặt tên ở concept).

Cần có: python3 với Pillow; Playwright của `apps/web`. Concept nạp font qua CDN; `ready()` dừng khi `document.fonts.check` sai. Không nạp được font thì làm theo [`../README.md`](../README.md). Mọi lần chờ là điều kiện (`settle` của `scripts/browser-check.mjs`: font, ảnh, không còn `aria-busy`, DOM yên 250 ms, tối đa 4 s), không chờ cứng.

## Thêm màn

Thêm một ca vào `CASES` trong `specs.mjs`: `concept` (ID ảnh đích), `route`, và nếu cần `seed`, `data`, `anon`, `teacher`, `profileName`, `prepare(page)`. Không viết bộ chọn: concept đặt `data-part` cho mọi khối và phần tử (`tools/parts.py`, chạy trong `build.py`), màn thật đặt cùng tên theo luật ở [`docs/runbooks/screen-compare.md`](../../../../../runbooks/screen-compare.md), mục "Luật đặt tên data-part". Xem tên của một màn: `rg -o 'data-part="[^"]+"' docs/process/ui-exemplars/client/screens/S16.html`.

Dữ liệu giả cho màn thật nằm trong `openReal` (`lib.mjs`):
- mock RPC của lớp, bài giao, hồ sơ, quyền; backend bị cắt, cả WebSocket;
- đồng hồ ghim 2026-12-09 09:00 (+07) cho cả hai bên.

Seed dữ liệu cục bộ (thẻ, bộ thẻ, thông báo): ca có `seed: '<tên>'` thì `openReal` chạy các câu của `SEEDS[<tên>]` (khai báo trong `lib.mjs`, hàm trong `seeds.mjs`) trong một giao dịch (`window.__studybloomE2E.executeAll`) sau khi mở màn thật. Có sẵn `decks` (6 bộ gốc giống concept S15, "Món ăn Hàn Quốc" 12 thẻ cho S16; thẻ "vừa trả lời" lấy mốc 2026-12-09 08:00 +07 để khớp đồng hồ ghim). Seed khác lấy từ `scripts/verify-screen.mjs` (`librarySeed`, `inboxSeed`, `examSeed`).

Các ca có sẵn: xem `CASES` trong `specs.mjs`.

## Điều kiện đo

Điện thoại (≤ 600 px) đo với `isMobile` và `hasTouch` (`contextFor`): app đổi mật độ và cỡ chữ khi `(pointer: coarse)` (thang B: cỡ điện thoại khác máy tính). `run.mjs` gọi `assertPointer` sau khi mở cả hai bên và dừng với "Con trỏ sai" nếu không khớp khổ, rồi ghi `meta.json` (con trỏ của hai bên) cạnh `data.json`. Không đo bằng script khác hay `shot1.mjs` (chụp nhanh, không bật cảm ứng). Sổ lỗi: `2026-12-09-sp-360-measured-without-touch`.

## Bài học (đợt 2)

- Đo thuộc tính chữ trên phần tử mang chữ (`tstyle`), không đo trên ô chứa.
- Viền đo từng cạnh.
- Màu `oklab()` và `color(srgb …)` đổi về hex trước khi so.
- Bóng trong suốt coi như không có bóng.
- Bo chỉ so khi phần tử có nền, viền hoặc bóng.
- Avatar tách hai dòng: khung, và nền với chữ.
- `divide-y` vẽ ở `border-bottom` của `li`.
- Ảnh cắt: thanh cố định bị ẩn trong ảnh `-cut.png` nên không dính vào phần nằm dưới nó; phần trong thanh cố định cắt từ ảnh khung nhìn.
- Kết luận "đo nhầm phần tử" thì xác minh bằng Range của nút chữ, căn theo khối cha.

# Duyệt 24.N1: bỏ mô-típ hoa, tên app MemoX

Gói concept đã bỏ mọi hình hoa, cánh hoa, sao, lấp lánh và tên StudyBloom ([ADR 0007](../../../../../architecture/decisions/0007-remove-flower-motif.md)).

## Đã chọn (chủ dự án, 2026-12-10)

- Màu: bỏ hồng (b2). Chuỗi ngày, vạch thẻ, thẻ sau dùng tím (`--p`, `--lk`, `--navbg`, `--fcb1`); trụ cột Tiến độ xanh mòng két (`--pillar-progress` #DDF3F5, `--pillar-progress-foreground` #0C5B66).
- Mức thuộc 5 nấc chỉ cho từng thẻ (hàng S16, S22, S37): thanh 5 đoạn; chữ hàng "5 nấc" … "0 nấc" (en "5 of 5" … "0 of 5"); S37 "Mức thuộc của N thẻ".
- Bộ thẻ không dùng nấc: bìa S15, S05 và đầu trang S16 hiện "Đã thuộc N %" với thanh tiến độ thường (N = thẻ đã thuộc ÷ tổng thẻ, làm tròn; S16: 4 trên 12 = 33 %). S13 hiện "2 thẻ vừa thuộc trong vòng này", không vẽ nấc của bộ.
- Chip và ô biểu tượng của trụ cột ở chế độ tối: nền màu trụ cột 18 % trên surface #1C1936, chữ nhạt; vật thể (thẻ học, tờ đề, bìa truyện, vé lớp, bìa bộ thẻ) giữ giấy sáng.
- Logo B, chữ lồng MX; favicon riêng có khe giữa M và X, kênh trong suốt (`fav/final-16.png`, `fav/final-32.png`).
- Tên: bảng màu "Tím" / "Violet"; bộ minh hoạ `IllustrationScene` (ảnh lớn), `IllustrationEmblem` (ảnh nhỏ), thư mục `shared/ui/illustration/`.
- Màu AA theo `apps/web/src/index.css` (24.1): sáng sai `#BB3550`, đúng `#1C7C52`, chữ phụ nhạt `#716E85`; tối chữ phụ nhạt `#8682A8`, chữ nhấn `#9786FF`.

Ảnh tổng hợp: `sheets/final-1-sang.png`, `sheets/final-2-toi.png` (S38, S09, S06, S15, S16, S37, S13, S27, S33, S39 ở 360 và 1440), `sheets/final-3-logo.png` (favicon 16 và 32 trên tab sáng, tối; thanh trên; nền tím; nền tối; icon app), `sheets/final-4-tru-cot.png` (chip và ô biểu tượng sáu trụ cột, sáng và tối, tỉ lệ đo trên trang).

## Tương phản đo (WCAG; hình ≥ 3:1, chữ ≥ 4.5:1)

| Phần | Màu trên nền | Tỉ lệ |
|---|---|---|
| Đoạn rỗng của mức thuộc (viền 1 px `--ink3`) | #716E85 trên #FFFFFF / #F6F5FA / #F7F5FF; tối #8682A8 trên #121024 / #1C1936 | 4.92 / 4.53 / 4.56; 5.13 / 4.65 |
| Đoạn đầy (`--lk`) | #5B3FE4 trên #FFFFFF / #F6F5FA; tối #9786FF trên #121024 / #1C1936 | 6.41 / 5.91; 6.37 / 5.77 |
| Ngày đã học S38 (chấm 5 px và số, ngoài màu nền ô) | #5B3FE4 trên #EFEBFF; tối #9786FF trên --navbg (#2E2856) | 5.49; 4.61 |
| Cờ đánh dấu câu S27 (chấm 8 px, viền 1,5 px màu nền) | #A86F00 trên #F6F5FA / #EFEBFF / #FFFFFF; tối #FFC44D trên #1C1936 / #2E2856 | 3.92 / 3.64 / 4.25; 10.68 / 8.53 |
| Chip đúng, sai | sáng #1C7C52 trên #E3F6EE, #BB3550 trên #FFE3EA; tối #4FD19A, #FF8FA8 trên nền pha 18 % | 4.61, 4.66; 8.11, 7.38 |
| Chip, ô biểu tượng trụ cột, sáng | từ vựng #3B2AA8/#EFEBFF, thi #1D4E89/#E6F1FF, truyện #8A3B12/#FFEDE3, lớp #1F6B4F/#E3F6EE, tiến độ #0C5B66/#DDF3F5, thành tích #7A5A00/#FFF4D2 | 8.64, 7.35, 6.80, 5.71, 6.74, 5.81 |
| Chip, ô biểu tượng trụ cột, tối | từ vựng #C9BFFF/#302A5A, thi #A8CBF5/#222C53, truyện #FFC3A3/#402A3A, lớp #8FDDBE/#1F3242, tiến độ #8EDDE8/#1C304B, thành tích #FFD978/#3F312C | 7.72, 8.06, 8.44, 8.32, 8.68, 9.16 |
| Chip trạng thái | "Đến hạn" #5B3FE4 trên #EFEBFF (tối 5.17); trung tính #5E5A7A trên #F6F5FA (tối 8.17) | 5.49; 6.01 |

## Lịch sử

Trước khi chủ dự án chọn (commit d19ab03b): `logo.html` (ba hướng A, B, C), `fav/A-*.png`, `fav/B-*.png`, `fav/C-*.png`, `sheets/1a…6-*.png` (so phương án hồng, mức thuộc, chữ, vật thể, logo, tên). Công cụ dựng các trang đó đã bỏ khỏi `tools/`; muốn dựng lại thì lấy `tools/` ở commit đó.

`before-after.html`: 42 màn có hoa, trước 24.N1 và sau (bản dựng cuối); ảnh trước thu nhỏ trong `before/`.

## Dựng lại

Trong `tools/` (xem `tools/README.md`): `python3 build.py`, `node shoot.mjs --dark`, `node shoot.mjs --xl`, `python3 gallery.py`, `python3 ia.py`; `python3 review_sheets.py jobs`, `node shoot_jobs.mjs out/jobs-final.json`, `python3 review_sheets.py compose`, `node shoot_jobs.mjs out/jobs-compose.json`; bảng trước và sau: `python3 review_n1.py before-after <screens cũ> <shots cũ>` (bản cũ: `git archive <commit trước 24.N1> docs/process/ui-exemplars/client/tools docs/process/ui-exemplars/client/img`, chạy `build.py` cũ).

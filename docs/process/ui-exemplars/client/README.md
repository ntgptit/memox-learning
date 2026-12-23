# Concept site học (chủ dự án duyệt hướng 2026-12-09)

Gói hình mẫu để phủ lại site học (người học và khu giảng dạy) theo nhận diện ở `../start/`, đã bỏ mô-típ hoa và đổi tên app thành MemoX ([ADR 0007](../../../architecture/decisions/0007-remove-flower-motif.md), WP 24.N1). Tên app lấy từ một biến `APP_NAME` trong `tools/kit.py`.

**Nhận diện sau 24.N1 (chủ dự án chọn 2026-12-10):** bỏ hồng, trụ cột Tiến độ màu xanh mòng két, mức thuộc 5 nấc vẽ bằng thanh 5 đoạn với chữ hàng "n nấc" (en "n of 5"; **concept cũ: app dùng thanh 7 hộp từ 2026-12-23**, xem ADR 0007), logo B chữ lồng MX. Mỗi lựa chọn là một hằng trong `tools/kit.py`; `tools/build.py` không còn cờ. Màu AA khớp `apps/web/src/index.css` (24.1). Lịch sử so phương án ở `review/24-n1/`.

| Mục | Nội dung |
|---|---|
| `index.html` | Gallery: bốn vật thể của trụ cột, bản đồ router, ảnh từng màn (máy tính, điện thoại; sáng và tối cho màn chính). Mở bằng trình duyệt |
| `router.html` | Bản đồ router: năm khu, thanh trên, tab điện thoại, route ứng với màn, tám khuôn trang |
| `routes.md` | Bảng route, màn, registry; thay đổi so với code; đề xuất thêm vào DESIGN.md |
| `screens/<ID>.html`, `screens/<ID>-dark.html` | Màn sống, responsive (1440 và 360), font qua CDN |
| `shots/<ID>-d.jpg`, `shots/<ID>-m.jpg` (và `-dark`) | Ảnh toàn trang 1440×900 và 360×800 DSF 2 |
| `img/` | Ảnh vật thể (không ảnh hoa); `train-ticket.png` vẽ từ `tools/art/train-ticket.html` |
| `review/24-n1/` | Duyệt 24.N1: ảnh tổng hợp tổ hợp đã chọn (`sheets/final-*.png`), favicon, trước và sau; ảnh so phương án cũ giữ để tra lịch sử |
| `tools/` | Công cụ dựng lại gói (xem `tools/README.md`) |

**S16, S22, S33: `shots/` và `screens/` không còn cùng một mẫu** (bước 26.9 của M26, PR #771; chưa có quyết định chọn bên nào):

- `shots/S16*`, `shots/S22*` (sáng, tối; 1440 và 360) là ảnh **màn thật** chụp ngày 2026-12-12 từ code ở commit `3bcca2f1`; `shots/S33*` từ code ở commit `76b74245`. Chụp bằng bộ SP (`tools/sp/run.mjs` ca `s16`, `s22`, `s33`, ảnh `r-full.png`, seed `decks`/`stories`), theo quyết định KH-3 của `docs/plans/2026-12-12-remediation-roadmap.md` (ảnh mẫu lệch câu chữ của `DESIGN.md` thì sửa bằng ảnh chụp mới từ màn đã sửa).
- `screens/S16*.html`, `S22*.html`, `S33*.html` vẫn là **concept**, chỉ sửa đúng hai điểm đã chốt: chữ "n nấc" dưới thanh mức thuộc ở hàng thẻ (UI-C-003, D2(a); `tools/kit.py` `mastery_captioned`, `tools/s_decks.py`) và bỏ nút "Thích chương" cuối chương (UI-C-004, D1(a); `tools/s_stories.py`).
- Mọi chỗ khác nhau còn lại giữa `shots/` và `screens/` của ba màn **chưa qua quyết định nào**; chủ dự án chốt bên nào là mẫu (sổ lỗi `docs/defects/2026-12-12-exemplar-shots-differ-from-concept-after-kh3.yaml`). Thấy khi mở cả hai ở 1440 sáng:
  - S16: concept chụp lúc menu ⋯ đang mở (che cột chip của hàng), bìa xanh nhạt có ảnh bát mì, thanh trên đánh dấu mục Bộ thẻ bằng nền viên thuốc và ô tìm "Tìm thẻ, bộ thẻ, đề, truyện", dòng phụ "Tiếng Hàn sang tiếng Việt, 12 thẻ", số 6 cần ôn và 2 thẻ mới; màn thật không mở menu, bìa tím có chìa khoá đất sét, mục Bộ thẻ gạch dưới, ô tìm "Tìm thẻ...", dòng phụ "Tiếng Hàn → Tiếng Việt · 12 thẻ", số 3 và 3 (dữ liệu seed), có hàng công cụ Tìm, Chọn thẻ, Lọc và cột chip trạng thái ở từng hàng.
  - S22: concept có 5 kết quả, chip lọc theo bộ (Mọi bộ thẻ, Món ăn Hàn Quốc, Du lịch Seoul), chân trang có logo và câu giới thiệu, ô âm tiết màu xanh trời; màn thật có 1 kết quả (seed `decks`), không có chip lọc và chân trang, ô âm tiết màu tím từ vựng, ô tìm có viền nhấn hai lớp.
  - S33: concept có thanh tiến độ đọc nằm trong cột 112–1328 px, thẻ chú giải có nút loa và "Báo sai", ô bình luận một dòng, cuối chương chỉ có "Hết chương 3" và "Chương 4"; màn thật có thanh tiến độ tràn mép, thẻ chú giải chỉ có "Thêm vào bộ thẻ", khung bình luận trích lại đoạn đang bàn và ô viết nhiều dòng, cuối chương thêm "Chương trước" và "3 bình luận chương", nút cỡ chữ ghi "AA".
- HTML `screens/` của ba màn dựng lại bằng `tools/build.py` nên id mặt nạ logo trong file đổi số (không đổi hình).

Màn S01 đến S52, không có S45 (`/teach` chỉ chuyển hướng); S05b là bảng bốn dạng của "Việc tiếp theo". Prompt dựng màn: `PROMPT-client-screens.md`; prompt lập WBS: `PROMPT-client-wbs.md` (ở gốc nhánh).

Đã đo trên concept, sáng và tối: không tràn ngang ở 1440 và 360; chữ giao diện trên điện thoại từ 14 px (nhãn tab 12 px); ở cỡ chữ Rất lớn mô phỏng (`node tools/shoot.mjs --xl`) không tràn ngang ở 360, nhãn tab một dòng.

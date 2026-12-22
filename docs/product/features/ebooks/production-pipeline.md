# Ebook — Dây chuyền sản xuất PDF → Template + Dữ liệu

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Xem trước: [Dữ liệu, PowerSync & Media](data-and-sync.md) · Xem tiếp: [Sổ tay Thiết kế Sách](book-design-guide.md) · [Quy tắc & Checklist Số hóa](digitization-rules.md) · [Lộ trình & Rủi ro](roadmap-and-risks.md).

> **Thực thi thực tế:** Bộ quy tắc số hóa chi tiết (Luật 1–13, chống lộ đáp án, Checklist `C1–C10`, điều phối Wave song song + Review đối kháng tối đa 2 vòng) nằm tại [`digitization-rules.md`](digitization-rules.md); bộ công cụ CLI tự động hóa Cổng 5A/5B nằm tại [`tools/ebook-pipeline/README.md`](../../../../tools/ebook-pipeline/README.md); quy trình cho agent nằm ở skill [`ebook-production`](../../../../.claude/skills/ebook-production/SKILL.md).

## 1. Nguyên tắc tách 2 dây chuyền & Tách chi phí (EB7)

Chuyển đổi sách PDF thành React chỉ bền vững khi tách rạch ròi **hai dây chuyền độc lập** và nhìn thẳng vào hai loại chi phí:

1. **Dây chuyền dựng Template (chi phí 1 lần cho mỗi tập/mẫu mới):** biến ngôn ngữ thị giác của PDF (bảng màu, hệ chữ, khung trang, primitive, họa tiết SVG, bố cục vùng) thành gói plugin trong `packages/ebook-templates/src/volumes/<series>/<volume>/`.
2. **Dây chuyền số hóa & kiểm duyệt Nội dung (chi phí biên lặp lại theo từng chương):** biến PDF chương thành `EbookChapterDocument` (JSON gốc) + bản dịch đa ngôn ngữ + ảnh minh họa raster + file audio kèm mốc `[startMs, endMs]` + kiểm tra đáp án và quyền sử dụng.

> **Lưu ý thực tế về nút cổ chai:** Tách Template khỏi Nội dung giúp tránh lặp lại code React ở Chương 2..N, nhưng **chi phí biên theo nội dung vẫn không bằng 0** — phần nặng nhất thường nằm ở hiệu đính OCR, căn khớp từng câu với bản dịch và mốc audio, xác minh đáp án (kể cả nhiều đáp án đúng), chuẩn bị tranh minh họa sạch và rà soát quyền phát hành. Vì vậy tài liệu này **không đặt các con số `%` ước lượng cảm tính**, mà quy định bộ chỉ số đo thật trên pilot để dự báo nguồn lực chính xác.

---

## 2. Quy trình (Bước chuẩn bị + 6 bước) gắn đúng thứ tự Pilot → Nghiệm thu dữ liệu thật → Freeze `v1`

### Bước 0 — Chốt đầu vào Pilot (Trước khi khảo sát)
Trước khi bắt tay khảo sát, phải chốt rõ: đầu sách pilot, **nguồn tài liệu và quyền sử dụng hợp pháp**, cặp ngôn ngữ (ngôn ngữ gốc + các ngôn ngữ dịch), nguồn audio gốc (PDF không tự có sẵn audio/đáp án/bản dịch), bộ đáp án chuẩn và phương án chuẩn bị tranh minh họa.

### Bước 1 — Khảo sát tổng thể cả cuốn (Macro Audit — chạy TRƯỚC Chặng 0)
- Rà soát toàn bộ mục lục và các chương của Tập 1 để thống kê:
  - Danh mục toàn bộ **loại trang** (`pageKind`) và các kiểu nhãn trang (`pageLabel`: bìa không số, số La Mã, số thường, trang đôi).
  - Danh mục toàn bộ **dạng bài tập** và **mẫu hình lặp lại** xuyên suốt cuốn (để phân tách `coreKit` vs `optionalCapabilities`).
  - Các **mẫu trang khó ngoài Chương 1** và danh sách trang đặc biệt có khả năng cần `custom-block` hoặc hồ sơ hình học Mức 1 về sau.
- Kết quả của Bước 1 làm đầu vào trực tiếp để thiết kế **Schema & Kit dự thảo (`v0`)** ở Chặng 0.

### Bước 2 — Trích xuất ngôn ngữ thiết kế từ PDF (Chặng 1)
- **Bảng màu (`palette.css`):** trích trực tiếp từ PDF (CMYK → sRGB, tận dụng công cụ đo màu từ `pdfmeasure` với PDF vector; chuẩn hóa rõ ràng với PDF scan), đặt toàn bộ biến CSS dưới `[data-book="<templateKey>"]`.
- **Typography (`tokens.ts`):** chọn họ chữ nguồn mở có giấy phép tương thích (ví dụ họ Noto Sans / Noto Serif / font viết tay nguồn mở) và bảng tỷ lệ cỡ chữ theo `body`.
- **Artwork Brief & Chuẩn đồ họa 3 tầng (EB15 — Chủ dự án chốt 2026-12-15):**
  1. **Tầng 1 — Họa tiết trang, viền sách, viền gáy sách, tab chương, dải hatch, bong bóng thoại, khung `<보기>`, nét kẻ mảnh:** dựng bằng **SVG + CSS thuần** ăn biến màu từ `palette.css` bên trong `packages/ebook-templates/src/` (tự co giãn theo chiều cao trang và đổi màu theo tập; **không dùng Blender Python** cho viền/gáy/ruột sách).
  2. **Tầng 2 — Minh họa 2.5D/3D (người, đồ vật, hành động, phong cảnh, nhà cửa, cây cối, cảnh hội thoại):** sản xuất qua **dây chuyền CLI/script điều phối Image Generation API (ưu tiên OpenAI Image Gen 2)** rồi hậu xử lý sang **WebP** và tải lên R2 theo EB12, bắt buộc tuân thủ 4 luật khóa chất lượng:
     - Lập **Style Bible + Cast Table (hồ sơ nhân vật)** ngay từ đầu cho cả bộ sách (cố định phong cách 2.5D/3D, góc sáng, chất liệu, bảng màu hài hòa `palette.css` và ảnh tham chiếu nhân vật) để tránh lệch phong cách giữa các trang.
     - **Cấm tuyệt đối vẽ chữ/số/watermark vào ảnh**; mọi nhãn chữ, biển báo, đồng hồ, bản đồ đặt bằng lớp HTML/JSON (`labeled-diagram`) để sắc nét, đa ngôn ngữ và nối được SRS.
     - **Hậu xử lý & kiểm định tự động theo [`art-check.md`](../../../runbooks/art-check.md):** resize đúng tỷ lệ khung 2×, nén **WebP chất lượng ~80** (mục tiêu ≤ 60 KB cho đồ vật/nhân vật, ≤ 100 KB cho cảnh rộng), chạy `tools/art-check/check_art.py` kiểm alpha/viền mờ/vùng trống và duyệt contact sheet trên cả nền sáng lẫn nền tối.
     - Tuyệt đối không cắt dán ảnh bản quyền của sách gốc vào git repo hay R2.
  3. **Tầng 3 — Bìa sách 3D vật lý *(tùy chọn)*:** Tập 1 ưu tiên dựng bìa bằng ảnh nền AI WebP + lớp tiêu đề/badge HTML-SVG; chỉ cân nhắc Blender Python về sau nếu cần đồng bộ ánh sáng vật lý 3D tuyệt đối cho cả series nhiều tập (không đưa vào đường găng Tập 1).

### Bước 3 — Dựng Pilot trên Dev Lab theo Mức 1.5 (Chặng 1 — bản dự thảo `v0`)
- Dựng đủ các khối cho Chương 1, **đồng thời dựng thêm vài mẫu trang khó lấy từ ngoài Chương 1 và một biến thể style thứ 2** (giả lập khác màu/phong cách primitive) trên dữ liệu fixture tự viết để kiểm chứng khả năng mở rộng của `v0` ngay từ sớm.
- Nếu bổ sung `custom-block`, bắt buộc khai báo đủ `customTypeId`, `payloadVersion`, validator Zod thuần trong `./schema` và bản `reading` dự phòng.

### Bước 4 — Nghiệm thu giao diện Template trên Dev Lab (Chặng 1)
- Đối chiếu trực quan từng khối với **ảnh tham chiếu đã duyệt** (ghi rõ người duyệt và danh sách lỗi chặn phát hành — **không dùng "% cảm nhận"** làm tiêu chí đạt).
- Kiểm tra trên **Dev Lab** ở `360 / 768 / 1280 / 1440 px`, sáng/tối (chế độ `reading`), chữ lớn, dịch song song dài, điều hướng bàn phím & `focus`, chuyển chế độ `crafted ↔ reading`, và độ đồng nhất hình học giữa các primitive cùng loại. *(Kiểm tra màn sản phẩm thật qua `verify:screen`/`verify:site` theo `AGENTS.md` thực hiện ở Chặng 2a khi các màn Ebook đã dựng xong.)*

### Bước 5 — Số hóa, kiểm nháp & nghiệm thu Chương 1 dữ liệu thật (Chặng 2a — sau khi EB12 xong)
Tách rõ **3 cổng tuần tự** để không bao giờ đưa nội dung chưa kiểm duyệt ra public hoặc sửa thử đáp án trên sách đang phục vụ người học:
1. **Cổng 5A — Kiểm duyệt trên Bản nháp (TRƯỚC khi đưa asset ra bucket public và trước khi xuất bản):**
   - Bóc tách dữ liệu thật → `EbookChapterDocument` + bản dịch theo ngôn ngữ (qua validator Zod), tải ảnh raster & audio vào bản nháp theo đúng ngữ cảnh **Module `ebooks` → Tập → Chương** (EB12) và xem trước qua Admin Preview.
   - Chạy đủ **Checklist nghiệm thu nghiệp vụ trên bản nháp:**
     1. Đối soát đủ số trang (`pageLabel`/`pageOrder`) và đủ số câu so với sách gốc.
     2. Không có ID trùng, không tái dùng ID đã xóa, không có tham chiếu `mediaAssetId` treo.
     3. Kiểm tra độc lập đáp án từng câu (kể cả câu nhiều đáp án đúng hợp lệ và câu viết tự do).
     4. Nghe kiểm biên `[startMs, endMs]` của toàn bộ cue audio và kiểm đường đọc thay thế khi thiếu mạng.
     5. Kiểm khớp toàn bộ khóa bản dịch (`block:*`, `line:*`, `vocab:*`…) đúng với bản ứng viên.
     6. Xác minh nguồn dữ liệu và quyền phát hành hợp lệ.
2. **Cổng 5B — Nghiệm thu sau xuất bản trên môi trường thử nghiệm (Staging / Test, CHƯA phát hành cho người học thật):**
   - Khóa tường minh backend mục tiêu qua `EBOOK_SUPABASE_ENV` + `EBOOK_TARGET_PROJECT` (hoặc `supabaseProjectRef` trong `books.json`) để mọi lệnh deploy/verify/audio Staging tuyệt đối không ghi nhầm lên Supabase production.
   - Xuất bản thành `revision 1`, kiểm màn sản phẩm thật qua `verify:screen`/`verify:site`, mở đọc & làm bài **ngoại tuyến** trên máy thật.
   - Riêng ở **Chặng 2a (nghiệm thu hệ thống)**: chạy kịch bản thử sửa chính tả (`r1 → r2`) và đổi đáp án tăng `exerciseVersion` (`r2 → r3`) **chỉ trên môi trường thử nghiệm**, kiểm tra bài làm gửi muộn và thu hồi quyền.
3. **Cổng 5C — Phát hành chính thức:** chỉ chuyển `EBOOK_TARGET_PROJECT` sang production và công bố sách (`deploy-chapter.mjs --publish-book` sau khi mọi chương và audio đã hoàn tất) sau khi Cổng 5A và 5B đạt. *(Khi lặp lại Bước 5 ở Chặng 2b cho Chương 2..N, chỉ cần chạy Cổng 5A và kiểm hiển thị Cổng 5B cho từng chương, không cần cố tình tạo revision sửa đáp án giả trên từng chương.)*

### Bước 6 — Đóng băng `v1` (Freeze sau Chặng 2a) → Nhân bản
- Nếu cần chốt khung sớm trước Chặng 2a để đẩy nhanh công việc, chỉ gọi đó là **bản ứng viên `v1`** (bắt buộc chạy thử với dữ liệu thật ngoài git); **đóng băng chính thức `Content Schema v1` và `Kit Contract v1` chỉ thực hiện sau khi Chương 1 dữ liệu thật vượt qua Bước 5 ở Chặng 2a**.
- Sau khi khóa `v1`:
  - **Chặng 2b (Chương 2..N cùng tập):** chạy lặp Bước 5 (Cổng 5A → 5B → 5C); chỉ quay lại Bước 3 nếu phát sinh dạng bài mới.
  - **Chặng 3 (Tập 2 cùng bộ):** chạy Bước 1–2 để đối chiếu với Tập 1, rút phần thật sự dùng chung lên `packages/ebook-templates/src/series/<id>/` bằng composition/spread, dựng `packages/ebook-templates/src/volumes/<series>/<vol-2>/` cho phần khác biệt.
  - **Bộ sách mới (khác NXB):** tái sử dụng toàn bộ lõi sản phẩm/hạ tầng (`features/ebooks`, DB/PowerSync, Media R2, Core Behaviors) và mở rộng có kiểm soát các năng lực giao diện mới qua `optionalCapabilities` hoặc `custom-blocks`.

---

## 3. Bộ chỉ số đo thực tế trên Pilot (Thay cho ước lượng cảm tính)

Ở Chặng 1 và Chặng 2a/2b, ghi nhận số liệu thực tế trên cả **chương thường** lẫn **chương khó** để lập kế hoạch dài hạn có căn cứ:

| Nhóm chi phí | Chỉ số cần đo thật | Mục đích |
|---|---|---|
| **Chi phí 1 lần (Kỹ thuật)** | Số giờ dựng nền Chặng 0; số giờ dựng 1 `Volume` template mới; số giờ thêm 1 `Core Block` / `custom-block` mới. | Dự báo công dựng Tập 2..M và bộ sách mới. |
| **Chi phí biên (Nội dung)** | Phút/trang số hóa & hiệu đính OCR; phút/câu căn bản dịch & kiểm đáp án; phút/asset xử lý ảnh & gắn mốc audio `[startMs, endMs]`. | Xác định đúng nút cổ chai của dây chuyền nội dung để tối ưu công cụ hỗ trợ ở Chặng 4. |
| **Chất lượng & Sửa lại** | Tỷ lệ lỗi phát hiện ở Bước 5 (thiếu câu, lệch đáp án, lệch cue audio, vỡ bố cục khi dịch dài) và thời gian sửa lại mỗi chương. | Đánh giá độ ổn định của quy trình trước khi nhân bản hàng loạt. |
| **Hiệu năng & Tải** | Kích thước JSON UTF-8 mỗi chương, thời gian parse/RAM trên máy yếu, kích thước chunk JS/CSS/font của 1 tập vs 20 tập (PWA precache & Capacitor). | Khóa ngân sách kỹ thuật theo EB5 và EB9. |

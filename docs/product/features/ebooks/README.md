# MemoX — Chiến lược & Kiến trúc phát triển Ebook (Mục lục)

> **Trạng thái: đã duyệt chiến lược tổng thể (chủ dự án, 2026-12-15); cập nhật theo phản biện kiến trúc độc lập cùng ngày; chưa cài đặt.** Chưa đăng ký màn vào `docs/screens/*.yaml` (đăng ký trước khi viết code theo `AGENTS.md`, kể cả Dev Lab dưới `SITE-DEV` / `OUT_OF_SCOPE`).

Bộ tài liệu này là nguồn sự thật về chiến lược dài hơi và kiến trúc tổng thể cho phân hệ **Ebook** trên MemoX. Nội dung được tách thành 6 tài liệu chuyên biệt để dễ quản lý lâu dài và giúp agent chỉ nạp đúng phần liên quan tới nhiệm vụ của mình.

> **Ghi chú về hai góc nhìn kiến trúc:** Tài liệu dùng hai cách gọi bổ trợ cho nhau — **3 tầng trách nhiệm** (Dữ liệu ngữ nghĩa · Lõi hành vi & đọc · Gói giao diện tập sách) và **4 cấp tái sử dụng** (`Core → Series → Volume → Chapter`). Đây là hai mặt của cùng một thiết kế: `Core` chứa Schema + Lõi hành vi/đọc; `Series` và `Volume` nằm ở tầng Gói giao diện; `Chapter` nằm ở tầng Dữ liệu.

---

## Bản đồ tài liệu (Index)

| # | Tài liệu | Nội dung chính | Khi nào cần đọc |
|---|---|---|---|
| 1 | [`vision-and-approaches.md`](vision-and-approaches.md) | Bối cảnh bài toán PDF nhiều tập, 5 cái bẫy kiến trúc, mục tiêu / ngoài phạm vi / anti-goals, so sánh 3 phương án (A/B/C), so sánh Mức 1 vs Mức 2 vs **Mức 1.5 (Crafted Page Fidelity)** và lý do chọn. | Khi cần hiểu **tại sao** chọn thiết kế hiện tại và những đánh đổi đã cân nhắc. |
| 2 | [`architecture.md`](architecture.md) | Kiến trúc 4 cấp **`Core → Series → Volume → Chapter`**, hợp đồng mở rộng (`coreKit` + `optionalCapabilities`, `custom-blocks`, tương thích app cũ), tách `@memox/ebook-templates`, đường build/Tailwind/Gate/Guard, **hợp đồng tải đầu & PWA Workbox**, cổng `EbookRuntimeHost` + Control Adapter, Dev Lab và bản quyền. | Khi dựng khung nền Chặng 0, thêm tập/bộ sách mới, hoặc thiết kế ranh giới FE/PWA. |
| 3 | [`content-schema.md`](content-schema.md) | Mô hình **nháp vs bản phát hành bất biến (`published_revision`)**, `EbookChapterDocument` (versioned) và quy tắc ID phân phạm vi không tái dùng, Core Block Kinds v1, tách bản dịch đa ngôn ngữ, `EbookAudioCue`, quy tắc `labeled-diagram`, bố cục Desktop Mức 1.5 và **hồ sơ hình học riêng (`sheetLayoutProfile`) cho Mức 1**. | Khi thiết kế Zod schema, Core Blocks, công cụ số hóa JSON hoặc nâng cấp Mức 1. |
| 4 | [`data-and-sync.md`](data-and-sync.md) | Mô hình bảng DB đề xuất (có revision bất biến và phiên bản bài tập), hợp đồng bảo mật & 3 luồng PowerSync kèm trần/ngân sách, cơ chế hợp nhất ghi offline, chính sách R2 & offline media, và **đặc tả Tiền đề nâng cấp Quản lý Media theo Module & Đối tượng (EB12)**. | Khi làm migration DB, RLS, RPC, PowerSync, R2 hoặc đợt nâng cấp Media Admin. |
| 5 | [`production-pipeline.md`](production-pipeline.md) | Dây chuyền sản xuất **PDF → Template + Dữ liệu**, quy trình 6 bước gắn đúng thứ tự pilot → nghiệm thu Chương 1 dữ liệu thật → Freeze `v1`, bộ chỉ số đo chi phí thật trên pilot và checklist nghiệm thu nghiệp vụ sau nhập. | Khi bắt đầu khảo sát, convert tập sách mới hoặc số hóa chương mới từ PDF. |
| 6 | [`roadmap-and-risks.md`](roadmap-and-risks.md) | Lộ trình dài hơi (**Khảo sát pilot → Chặng 0–1 dự thảo `v0` + Tiền đề Media → Chặng 2a Chương 1 thật & Freeze `v1` → Chặng 2b hết Tập 1 → Chặng 3 Tập 2 & Series → Chặng 4 hệ sinh thái**), bảng rủi ro, câu hỏi mở gắn mốc phụ thuộc WBS và phần để lại cho giai đoạn triển khai. | Khi lập kế hoạch WBS, chia WP hoặc ưu tiên tính năng dài hạn. |
| 7 | [`thth-so-cap-1-macro-audit.md`](thth-so-cap-1-macro-audit.md) | Macro Audit cấu trúc 378 trang Giáo trình Tiếng Hàn tổng hợp Sơ cấp 1 (`WBS-EBK-PREP-02`): 10 loại trang, phân rã `coreKit`/`optionalCapabilities`/`custom-blocks`, trang khó và hệ màu đối chiếu Sơ cấp 2. | Khi dựng `thth/so-cap-1` và nhân bản Sơ cấp 2. |
| 8 | [`thth-trung-cap-3-macro-audit.md`](thth-trung-cap-3-macro-audit.md) | Macro Audit cấu trúc 338 trang Giáo trình Tiếng Hàn tổng hợp Trung cấp 3 (`WBS-EBK-VOL3-01`): mẫu 18 trang và `pageKind`, đếm 386 bài và 66 track theo bài, dạng bài theo phần, biến thể `artifact-card` mới, hệ màu ba cụm đo từ scan, khoảng trống schema cho `VOL3-02`, trang khó. | Khi mở rộng schema, dựng kit `korean-general/book-3` hoặc số hoá Tập 3. |
| 9 | [`thth-trung-cap-4-macro-audit.md`](thth-trung-cap-4-macro-audit.md) | Macro Audit cấu trúc 338 trang Trung cấp 4 (`WBS-EBK-V456-01`): mẫu trang và chỗ lệch, 395 bài và 64 track theo bài, dạng bài theo phần, biến thể `artifact-card` mới, hệ màu, khoảng trống schema. | Khi mở rộng schema chung `V456-02`, dựng kit `korean-general/book-4` hoặc số hoá Tập 4. |
| 10 | [`thth-cao-cap-5-macro-audit.md`](thth-cao-cap-5-macro-audit.md) | Macro Audit cấu trúc 354 trang Cao cấp 5 (`WBS-EBK-V456-01`): mẫu trang và chỗ lệch, 394 bài và 61 track theo bài, dạng bài theo phần, biến thể `artifact-card` mới, hệ màu, khoảng trống schema. | Khi mở rộng schema chung `V456-02`, dựng kit `korean-general/book-5` hoặc số hoá Tập 5. |
| 11 | [`thth-cao-cap-6-macro-audit.md`](thth-cao-cap-6-macro-audit.md) | Macro Audit cấu trúc 366 trang Cao cấp 6 (`WBS-EBK-V456-01`, PDF bản số có lớp chữ): mẫu trang và chỗ lệch, 357 bài và 60 nhãn track (59 file), dạng bài theo phần, biến thể `artifact-card` mới, hệ màu, khoảng trống schema. | Khi mở rộng schema chung `V456-02`, dựng kit `korean-general/book-6` hoặc số hoá Tập 6. |
| 12 | [`topik-2-recipe-macro-audit.md`](topik-2-recipe-macro-audit.md) | Macro Audit cấu trúc 289 trang «TOPIK II 합격 레시피» và cuốn phụ (`WBS-EBK-TR-PREP-02`): bản đồ 23 chương, mẫu trang, 506 câu và 68 track, hệ màu bốn cấp, ánh xạ kit riêng `topik/topik-2-recipe`, khoảng trống schema TR-G1..G11. | Khi dựng kit `topik/topik-2-recipe` hoặc số hoá cuốn này. |

### Tài liệu liên quan trong repo
- Kế hoạch triển khai chi tiết (WBS): [`docs/plans/ebook-wbs.md`](../../../plans/ebook-wbs.md)
- Kiến trúc frontend & luật phẳng: [`docs/architecture/frontend.md`](../../../architecture/frontend.md)
- Đồng bộ ngoại tuyến PowerSync: [`docs/architecture/offline-sync.md`](../../../architecture/offline-sync.md)
- Lưu trữ media trên Cloudflare R2: [`docs/runbooks/media-r2.md`](../../../runbooks/media-r2.md)
- Đặc tả Đọc truyện & Đa ngôn ngữ: [`stories.md`](../stories.md), [`stories-multilingual.md`](../stories-multilingual.md)
- Kiến trúc nền tảng giáo dục & Lớp học: [`edu-platform.md`](../edu-platform.md)
- Bài học lịch sử từ bộ đo PDF sang UI (chỉ tham khảo kinh nghiệm): [`14-module-layout.md`](../../../archive/skills/pdf-to-ui-replica/references/14-module-layout.md)

---

## Quy ước định danh thống nhất

Để tránh nhầm lẫn xuyên suốt schema, CSS, DB và registry:
- **`templateKey`**: định danh duy nhất có namespace cho một bản mẫu tập sách, dạng `<series>/<volume>[@<edition>]` (ví dụ `sejong/1a` hoặc `sejong/1a@2024`). Đây là khóa duy nhất trong `src/volumes/registry.ts`, cột `ebooks.template_key` trong DB và thuộc tính scope CSS `[data-book="<templateKey>"]`.
- **`pageId` / `pageOrder` / `pageLabel`**: `pageId` là mã bất biến nội bộ; `pageOrder` là thứ tự trang trong chương; `pageLabel` là nhãn in trên sách (hỗ trợ bìa không số, số La Mã `iv`, số thường `14쪽`, trang lặp hoặc trang đôi).
- **`published_revision_id`**: con trỏ trỏ tới bản phát hành bất biến đang hiển thị cho người học của một chương.

---

## Bảng quyết định (EB1–EB14)

Phân loại rõ 3 trạng thái: **Đã chốt** (chủ dự án đã duyệt), **Đề xuất kiến trúc** (thiết kế kỹ thuật để chốt cùng bộ tài liệu), **Cần kiểm chứng trên pilot** (phải đo bằng số liệu thực ở Chặng 1/2a trước khi nhân bản).

| ID | Quyết định | Trạng thái | Chi tiết |
|---|---|---|---|
| EB1 | **Kiến trúc 3 tầng (Hướng A):** tách Dữ liệu ngữ nghĩa khỏi Lõi hành vi/đọc và Gói giao diện từng tập. | **Đã chốt** (2026-12-15) | [`vision-and-approaches.md`](vision-and-approaches.md) |
| EB2 | **Mức 1.5 — Crafted Page Fidelity làm chuẩn mặc định**, kết hợp nâng cấp chọn lọc lên **Mức 1 (Print-Exact)** bằng hồ sơ hình học riêng (`sheetLayoutProfile`), giữ nguyên dữ liệu ngữ nghĩa và bài làm người học. | **Đã chốt** (2026-12-15) · *Hồ sơ hình học: Đề xuất & kiểm chứng pilot* | [`vision-and-approaches.md`](vision-and-approaches.md), [`content-schema.md`](content-schema.md) |
| EB3 | **Phân tầng 4 cấp `Core → Series → Volume → Chapter`:** mỗi tập có bảng màu, token, `kit` (gồm `coreKit` + `optionalCapabilities`) và khe `custom-blocks` có hợp đồng chuẩn; chỉ tách `Series` từ tập 2–3 bằng composition/spread. | **Đã chốt hướng** (2026-12-15) · *Chi tiết hợp đồng: Đề xuất* | [`architecture.md`](architecture.md) |
| EB4 | **Tách gói template ra workspace package `@memox/ebook-templates` (`packages/ebook-templates`)** kèm đường build, `@source` Tailwind v4, vùng riêng trong `scripts/gate.mjs` và kiểm đồ thị phụ thuộc; `apps/web/src/features/ebooks/` giữ 100% luật phẳng và `check-ui.mjs`. | **Đề xuất kiến trúc** | [`architecture.md`](architecture.md) |
| EB5 | **Tải theo nhu cầu & tách precache PWA:** loại chunk riêng từng tập khỏi precache chung của Workbox (`vite.config.ts`), tải và giữ cache dependency theo tập khi người học mở/thêm sách, giữ `Fallback Reading Kit` dự phòng offline. | **Đề xuất kiến trúc · Cần kiểm chứng trên pilot (1 vs 20 tập)** | [`architecture.md`](architecture.md) |
| EB6 | **Đơn vị phát hành bất biến & danh tính bài làm:** tách nháp với `revision` bất biến và con trỏ `published_revision_id` thay đổi khi xuất bản (ràng buộc thân + bản dịch + media + phiên bản template); ID có phạm vi và cấm tái dùng; tách sửa chính tả khỏi đổi nghĩa bài tập (`exerciseVersion`). | **Đề xuất kiến trúc** | [`content-schema.md`](content-schema.md), [`data-and-sync.md`](data-and-sync.md) |
| EB7 | **Thứ tự pilot & tách 2 dây chuyền:** chốt pilot và khảo sát cả Tập 1 trước thiết kế `v0`; tách dựng Template khỏi số hóa Nội dung; chạy trọn Chương 1 dữ liệu thật qua Admin/DB/PowerSync ở Chặng 2a rồi mới đóng băng `v1` trước khi nhân bản Chương 2..N. | **Đề xuất kiến trúc · Cần đo chỉ số thật trên pilot** | [`production-pipeline.md`](production-pipeline.md), [`roadmap-and-risks.md`](roadmap-and-risks.md) |
| EB8 | **Không commit nội dung bản quyền vào repo:** git chỉ chứa template, token/palette đo được và `fixtures` tự viết; nội dung và media thật nạp ở runtime qua DB + R2; hồ sơ hình học chứa dữ liệu hạn chế lưu ngoài repo. | **Đã chốt** (kế thừa luật dự án) | [`architecture.md`](architecture.md) |
| EB9 | **Offline Chặng 2 theo hiện trạng repo + tách hạ tầng cache media dùng chung:** Chặng 2 đồng bộ **nội dung JSON, bản dịch, tiến độ và bài làm offline** qua PowerSync và chấm bài trên máy; **cache media offline đa nền tảng** (Web + Capacitor) tách thành hạng mục hạ tầng dùng chung cho cả Ebook, Truyện và Luyện thi. | **Đã chốt** (2026-12-15) · *Ngưỡng kích thước JSON/bucket: Cần đo trên pilot* | [`data-and-sync.md`](data-and-sync.md) |
| EB10 | **Gói template không phụ thuộc hạ tầng app:** `@memox/ebook-templates` nhận i18n, Control Adapter (shadcn), URL media, bản dịch, bài làm và handler qua `EbookRuntimeHost`; không import Supabase/PowerSync/Router/`features/*`. | **Đề xuất kiến trúc** | [`architecture.md`](architecture.md) |
| EB11 | **R2 giữ quy tắc bảo mật & mô hình bucket công khai hiện tại:** trong phạm vi Ebook chỉ dùng ảnh raster và audio trên R2 (tuyệt đối không mở `image/svg+xml`); với sách giới hạn quyền về sau, dùng bucket công khai UUID hiện có và khóa dữ liệu văn bản/bài tập ở **Sync Stream PowerSync + DB/RLS**. | **Đã chốt** (2026-12-15) | [`data-and-sync.md`](data-and-sync.md) |
| EB12 | **Tiền đề bắt buộc trước Chặng 2 — Nâng cấp Quản lý Media hệ thống theo Module & Đối tượng:** chỉ áp dụng cho tệp hệ thống (không đụng media cá nhân/tổ chức/avatar), tách `upload_context` khỏi quan hệ tham chiếu N:N + guard DB, và xây luồng batch upload/publish chịu lỗi giữa chừng (tôn trọng giới hạn 20 vé mở). | **Đã chốt yêu cầu** (2026-12-15) · *Thiết kế chi tiết: Đề xuất* | [`data-and-sync.md`](data-and-sync.md), [`roadmap-and-risks.md`](roadmap-and-risks.md) |
| EB13 | **Tách bản dịch, audio theo đoạn, Desktop khung đơn & Admin gọn:** bản dịch nằm ở bảng phủ theo revision và ngôn ngữ; audio hội thoại/bài nghe dùng 1 track R2/đoạn kèm `[startMs, endMs]`; Desktop Mức 1.5 là chuỗi khung trang đơn cuộn dọc; Admin Chặng 2 dùng luồng tải/dán JSON + Zod + xem trước trực tiếp. | **Đề xuất kiến trúc** | [`content-schema.md`](content-schema.md), [`data-and-sync.md`](data-and-sync.md) |
| EB14 | **Quyền truy cập đặt ngay trong hợp đồng PowerSync:** mặc định loại mọi `access_mode` chưa cài đặt; luồng sync bắt buộc lọc trọn chuỗi đã xuất bản (`series → ebook → chapter → published_revision → translation`) và kiểm quyền bằng `auth.user_id()` với sách hạn chế. | **Đề xuất kiến trúc** | [`data-and-sync.md`](data-and-sync.md) |
| EB15 | **Chuẩn đồ họa 3 tầng & Dây chuyền Artwork:** (1) Khung trang, viền sách, gáy sách, tab chương, dải hatch, khung ví dụ dùng **SVG + CSS thuần** ăn biến màu `palette.css` (không dùng Blender cho viền/gáy); (2) Minh họa 2.5D/3D (người, đồ vật, phong cảnh, nhà cửa, cây cối…) sinh qua **dây chuyền CLI gọi Image Generation API (ưu tiên OpenAI Image Gen 2)** theo **Style Bible + Cast Table** (cấm chữ trong ảnh) → hậu xử lý **WebP** ≤ 60–100 KB → kiểm bằng `tools/art-check/check_art.py` → đẩy R2 theo EB12; (3) Bìa sách 3D vật lý bằng Blender Python là tùy chọn về sau, không đưa vào đường găng Tập 1. | **Đã chốt** (2026-12-15) | [`production-pipeline.md`](production-pipeline.md) |

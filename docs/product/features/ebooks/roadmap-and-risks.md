# Ebook — Lộ trình dài hơi, Hiện trạng & Rủi ro

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Xem trước: [Bài học & Cạm bẫy](lessons-learned.md) · [Dây chuyền sản xuất PDF](production-pipeline.md).

## 0. Hiện trạng đã hoàn thành (Cập nhật 2026-12-22)

| Hạng mục / Chặng | Trạng thái | Kết quả đã xuất bản / triển khai |
|---|---|---|
| **Tiền đề Media (EB12)** | **Hoàn thành** | Quản lý media hệ thống theo `module` + `upload_context` + tham chiếu sử dụng N:N + trigger guard DB + upload/publish hàng loạt chịu lỗi. |
| **Chặng 0–2 (Khung nền + Tập 1)** | **Hoàn thành** | `@memox/ebook-templates`, `features/ebooks/`, DB/RLS/RPC (`fc_ebooks_*`), 3 luồng PowerSync, Admin Ebook Studio, Dev Lab (`SITE-DEV`), Tập 1 (`korean-general/book-1`) xuất bản trọn bộ. |
| **Chặng 3 (Nhân bản Series & Mở rộng Schema)** | **Hoàn thành** | Tách `series/korean-general/kit.tsx`, xuất bản trọn bộ **Tập 1–6** (`korean-general/book-1..6`, 90 chương) cùng mở rộng schema `VOL3-02` (`exercise-set`, `groups`, `translationSource`, `artifact-card` 12 biến thể) và `V456-02` (S1–S9: `chart`, `ungraded`, `open`, `replayOf`, `cueChips`, `marker`, nhóm bảng). |
| **Core v2 & Bộ sách thứ 2 (`topik`)** | **Hoàn thành** | Tái cấu trúc Core v2 ([ADR-0011](../../../architecture/decisions/0011-ebook-core-factory-and-strategy.md): Abstract Factory + 5 Strategy + Grading Guard Chain + webfont lazy PWA), hệ thống **Study-Guide Annotations** (`worked-example`/`after-check` fail-closed), tách bộ sách `topik`, xuất bản trọn bộ **TOPIK II 합격 레시피** (23 chương, 289 trang, 506 câu, 68 track audio, 32 ảnh chọn tranh). |
| **Tinh chỉnh Mobile UX & Hoàn thành tách Đọc/Bài tập** | **Hoàn thành** | Hoàn thiện typography Sans/Serif bản in, viền 원고지 mảnh 1px, ô 2 dòng Q51/52, hoàn thành chương kết hợp Đọc + Bài tập, và chuyển giao trọn bộ CLI [`tools/ebook-pipeline/`](../../../../tools/ebook-pipeline/README.md) + skill [`ebook-production`](../../../../.claude/skills/ebook-production/SKILL.md) sang `memox-learning`. |
| **Chặng 4 (Hệ sinh thái dài hạn)** | **Tiếp theo** | Cache media offline đa nền tảng (Web + Capacitor), tích hợp SRS 2 chiều, Lớp học giao bài theo trang/chương, Mức 1 `sheetLayoutProfile`, audio follow-along, tìm kiếm toàn văn offline. |

---

## 1. Lộ trình triển khai dài hơi (Đã đồng bộ thứ tự Pilot & Freeze — EB7, EB12)

```mermaid
flowchart LR
  PREP["Chuẩn bị: Chốt sách pilot + Khảo sát cả Tập 1 (Macro Audit)"] --> P0["Chặng 0: Khung nền @memox/ebook-templates + Schema/Kit dự thảo v0 + Dev Lab"]
  P0 --> P1["Chặng 1: Pilot giao diện Chương 1 + mẫu khó + style thứ 2 (Mức 1.5)"]
  PRE["Tiền đề Media (EB12): Quản lý Media hệ thống theo Module & Đối tượng (nghiệm thu Stories/Exams)"] --> P2A
  P1 --> P2A["Chặng 2a: DB · PowerSync · Admin · Nghiệm thu Chương 1 dữ liệu thật → Freeze v1"]
  P2A --> P2B["Chặng 2b: Nhân bản Chương 2..N hết Tập 1 + Đo chỉ số thật"]
  P2B --> P3["Chặng 3: Nhân bản Tập 2 + Tách Series"]
  P3 --> P4["Chặng 4: Hệ sinh thái (Cache media chung · SRS 2 chiều · Lớp học · Mức 1 chọn lọc)"]
```

*(Lưu ý: **Tiền đề Media (EB12)** có thể chạy trước hoặc song song với Chặng 0–1 và nghiệm thu sẵn trên `Stories`/`Exams`, nhưng **bắt buộc hoàn tất trước khi vào Chặng 2a**.)*

---

### Chuẩn bị trước Chặng 0 — Chốt Pilot & Khảo sát tổng thể Tập 1
- Chốt nguồn sách pilot hợp pháp, cặp ngôn ngữ, nguồn audio/đáp án/bản dịch và phương án artwork.
- Thực hiện **Macro Audit cả Tập 1** (thống kê đủ `pageKind`, dạng bài tập, mẫu khó ngoài Chương 1) để thiết kế bản dự thảo `v0` không bị mù theo riêng Chương 1.

### Tiền đề bắt buộc (Trước Chặng 2a) — Nâng cấp Quản lý Media hệ thống (EB12)
- **Phạm vi:** chỉ áp dụng cho **tệp hệ thống** (tuyệt đối không đụng media cá nhân giáo viên, tổ chức, avatar; không dùng `purpose` làm `module`). Chi tiết kỹ thuật tại [`data-and-sync.md`](data-and-sync.md) §4.
- **Đầu ra chính:**
  - Tách `upload_context` (lọc và phân trang phía SQL trước `LIMIT`) khỏi bảng tham chiếu sử dụng N:N + backfill có đối soát snapshot (không tự xóa), giữ nguyên trigger guard cũ của Exam/Story tới khi đối soát xong.
  - Luồng upload hàng loạt tôn trọng trần 20 vé mở/người và luồng publish hàng loạt chịu lỗi giữa chừng (resume từng tệp, không gỡ tệp đang public hoặc còn đối tượng khác dùng).
  - Nghiệm thu đầy đủ trên Stories/Exams (lô > 20 tệp, lỗi giữa lô, 2 editor đồng thời, gỡ rồi xuất bản lại).

### Chặng 0 — Khung nền tối thiểu (Foundation — bản dự thảo `v0`)
- **Mục tiêu:** Dựng đường ray kiến trúc sạch, có đường build/lint/gate độc lập trước khi dựng sách.
- **Đầu ra chính:**
  - Khai báo `packages/ebook-templates` (`@memox/ebook-templates`) trong `pnpm-workspace.yaml` xuất source TS/TSX (`./schema` thuần không React, `./renderer`, `./registry`), thêm `@source` Tailwind v4 trong `apps/web/src/index.css`, thêm vùng riêng vào `scripts/gate.mjs` và `scripts/unit-affected.mjs`, cùng bộ kiểm đồ thị phụ thuộc.
  - Thiết kế bản dự thảo `v0` cho `Content Schema` (Zod, ID phân phạm vi, `exerciseVersion`), `Kit Contract` (`coreKit` + `optionalCapabilities`), `EbookRuntimeHost` (+ Control Adapter shadcn), `Core Behaviors` và `Fallback Reading Kit`.
  - Tách quy ước tên chunk riêng cho `src/volumes/*` và `src/series/*` (qua `rolldownOptions.output.codeSplitting.groups`) kèm cấu hình loại khỏi precache toàn cục của Workbox và `runtimeCaching` theo URL build (`vite.config.ts`).
  - Màn **Dev Lab** đăng ký hợp lệ `site: SITE-DEV`, `status: OUT_OF_SCOPE` (và `lifecycle` riêng theo tiến độ) trong `docs/screens/screens.yaml`, đặt theo quy ước `dev.*` và chặn lọt production trong `scripts/check-production-bundle.mjs`.

### Chặng 1 — Pilot giao diện Chương 1 Tập 1 (Mức 1.5 trên Dev Lab)
- **Mục tiêu:** Kiểm chứng chất lượng thị giác Mức 1.5 và khả năng mở rộng của `v0` trước khi gắn DB thật.
- **Đầu ra chính:**
  - Gói template Tập 1 (`palette.css` trích từ PDF, `tokens.ts`, `kit/`, các `Core Blocks` và `custom-blocks` cần thiết).
  - Dựng hoàn chỉnh Chương 1 **cùng vài mẫu trang khó ngoài Chương 1 và một biến thể style thứ 2** trên fixture tự viết ở Dev Lab (`360 / 768 / 1280 / 1440 px`, sáng/tối, chữ lớn, dịch dài, bàn phím/focus).
  - Nghiệm thu thị giác với ảnh tham chiếu đã duyệt (chưa đóng băng `v1` cho tới khi qua dữ liệu thật ở Chặng 2a).

### Chặng 2a — Sản phẩm hóa trên MemoX & Nghiệm thu Chương 1 dữ liệu thật → Đóng băng `v1`
- **Mục tiêu:** Chạy trọn vẹn Chương 1 **dữ liệu thật** từ đầu đến cuối qua toàn bộ hạ tầng MemoX rồi mới khóa `v1`.
- **Đầu ra chính:**
  - Migration DB (có `ebook_chapter_drafts`, `ebook_chapter_revisions` bất biến, `published_revision_id`, `ebook_chapter_translation_revisions`, trigger guard DB cho media Ebook nối vào EB12), RLS, RPC (`fc_ebooks_*`), 3 luồng PowerSync kèm hợp đồng lọc quyền/trạng thái xuất bản và checklist parity đầy đủ (`AGENTS.md`).
  - Phân hệ `apps/web/src/features/ebooks/` (đăng ký đầy đủ `docs/screens/*.yaml`): Kệ sách, Chi tiết sách, Trình đọc Ebook (mục lục, nhảy theo `pageLabel`, neo vị trí đọc có `char_offset` + lùi neo khi xóa khối, lưu bài làm offline có `exerciseVersion`, `ConfirmDialog` khi đặt lại bài làm, tải URL media chia lô ≤ 200, phát audio theo đoạn/câu có fallback khi mất mạng, chạm từ lưu bộ thẻ SRS, tải/cache chunk template theo sách).
  - Khu Admin Ebook gọn: tạo bộ sách/tập, tải/dán JSON gốc + JSON dịch có kiểm Zod, chọn media theo ngữ cảnh chương, xem trước trực tiếp (làm mới URL ký cho bản nháp) và xuất bản revision bất biến.
  - Nhập, nghiệm thu nghiệp vụ trên môi trường thử nghiệm (Bước 5: Cổng 5A → 5B, chạy `verify:screen`/`verify:site`, phép thử liên kết `sheetLayoutProfile` mẫu cho 2 trang cùng `pageKind` khác hình học + 1 trang thiếu hồ sơ), đo kích thước JSON + dịch + dòng sau biến đổi, RAM và bundle production (1 vs giả lập 20 tập + Capacitor) trên **Chương 1 dữ liệu thật** → **chốt đóng băng `Schema & Kit v1` (Freeze)**.

### Chặng 2b — Nhân bản Chương 2..N hết Tập 1
- **Mục tiêu:** Hoàn thiện toàn bộ Tập 1 trên `v1` đã khóa và thu thập bảng chỉ số đo chi phí thật (`production-pipeline.md` §3).
- **Đầu ra chính:** Toàn bộ các chương còn lại của Tập 1 được số hóa, nghiệm thu nghiệp vụ và xuất bản; báo cáo số liệu thời gian/chi phí biên thực tế làm căn cứ cho Tập 2.

### Chặng 3 — Nhân bản Tập 2 (Kiểm chứng chiến lược dài hơi)
- **Mục tiêu:** Chứng minh kiến trúc `Core → Series → Volume` chịu được sự khác biệt màu sắc, style và component riêng giữa các tập mà không bị copy-paste drift.
- **Đầu ra chính:**
  - Dựng Tập 2 với bảng màu, phong cách và component đặc thù riêng.
  - Rút phần thật sự dùng chung giữa Tập 1 & Tập 2 lên `src/series/<id>/` bằng composition/spread.
  - Chuẩn hóa sổ tay quy trình để nhân bản sang Tập 3, 4 và các bộ sách khác.

### Chặng 4 — Mở rộng hệ sinh thái & Nâng cấp chọn lọc Mức 1 (Tầm nhìn dài hạn)
1. **Hạ tầng Cache Media Offline dùng chung (Web + Capacitor iOS/Android):** tải trước ảnh và audio kèm quản lý dung lượng và xóa bản tải cho cả Ebook, Truyện và Luyện thi (EB9).
2. **Tích hợp SRS 2 chiều (`features/decks`, `features/study`):** tự động khớp từ với `ebook_deck_links` theo từng ngôn ngữ dịch và hiển thị ngược trạng thái đã thuộc SRS ngay trên trang sách.
3. **Tích hợp Giảng dạy & Lớp học (`edu-platform`, `features/classes`):** giáo viên giao bài theo phạm vi trang/chương, học viên mở thẳng đúng neo `pageId`/`blockId`; tổng hợp tiến độ & kết quả luyện tập (ghi rõ giới hạn tin cậy của điểm tự chấm trên máy).
4. **Nâng cấp chọn lọc lên Mức 1 (Print-Exact):** bổ sung lớp `sheet/` + hồ sơ hình học riêng (`sheetLayoutProfile`) cho các trang đặc thù (bìa, bảng luyện viết nét chữ, sơ đồ) hoặc đầu sách flagship, tự động rơi về `crafted` khi thiếu hồ sơ/đổi cỡ chữ/bật dịch/tràn, giữ nguyên dữ liệu ngữ nghĩa và bài làm.
5. **Công cụ nhập bán tự động & Phân quyền truy cập:** công cụ hỗ trợ PDF → bản nháp JSON có rà soát cạnh PDF trong Admin; bật các `access_mode` mới (theo lớp/trung tâm, Premium, mã kích hoạt) kèm lọc quyền bằng `auth.user_id()` ngay trong Sync Stream PowerSync + RLS.
6. **Trải nghiệm học sâu:** audio follow-along tự nổi sáng từng câu + tốc độ `0.75×–1.5×`; bookmark, highlight, ghi chú cá nhân đồng bộ PowerSync; tìm kiếm toàn văn offline trong sách đã tải.

---

## 2. Rủi ro dài hạn và biện pháp kiểm soát dự kiến

| Rủi ro | Tác động | Biện pháp kiểm soát dự kiến trong thiết kế |
|---|---|---|
| Sửa chương đang xuất bản làm lộ nháp hoặc hỏng bài làm offline | Sai điểm, mất dữ liệu học viên | Tách `ebook_chapter_drafts` khỏi `ebook_chapter_revisions` bất biến + con trỏ `published_revision_id` + `exerciseVersion` (EB6). |
| Thêm nhiều tập làm phình precache PWA / dung lượng cài app | Chậm tải đầu, tốn băng thông | Tách chunk riêng theo `templateKey`, loại khỏi precache Workbox chung, cache theo sách + `Fallback Reading Kit` + đo production 1 vs 20 tập và Capacitor (EB5). |
| Schema hoặc `Kit` bị gãy khi gặp tập/bộ sách mới khác hẳn | Phải sửa dây chuyền ở mọi tập cũ | Tách `coreKit` + `optionalCapabilities`, khe `custom-blocks` có validator thuần & bản `reading` dự phòng, `schemaVersion` + pure migrator, kiểm tương thích khi app cũ gặp schema mới (EB3). |
| Kho media Admin phình hàng nghìn tệp & lỗi giữa lô publish | Xóa nhầm tệp, chương xuất bản thiếu ảnh | Hoàn tất **Tiền đề EB12** trước Chặng 2a: chỉ áp cho tệp hệ thống, tách `upload_context` khỏi `usage N:N` + trigger guard DB, hàng đợi upload ≤ 20 vé và publish chịu lỗi giữa chừng. |
| Dữ liệu chương hoặc số bucket chạm trần PowerSync | Đồng bộ chậm hoặc lỗi trên máy yếu | Đo kích thước UTF-8, thời gian parse, RAM và tổng số bucket trên Chặng 2a; đặt ngưỡng nhập thấp hơn trần 15 MB và sẵn phương án chia nhỏ theo trang/nhóm khối nếu vượt ngưỡng. |
| Chất lượng thẩm mỹ và độ chính xác nội dung không đồng đều | Giảm uy tín sản phẩm | Trích màu/chữ từ PDF thật, duyệt ảnh mẫu chuẩn kèm tiêu chí lỗi chặn phát hành, và chạy đủ checklist nghiệm thu nghiệp vụ sau nhập (`production-pipeline.md` §2). |

---

## 3. Các quyết định đã chốt từ giai đoạn đầu

| # | Câu hỏi ban đầu | Kết quả đã chốt & triển khai |
|---|---|---|
| 1 | **Bộ sách & Tập pilot đầu tiên** | Đã chốt và xuất bản trọn bộ **Giáo trình Tiếng Hàn tổng hợp Tập 1–6** (`korean-general`), sau đó mở rộng sang bộ thứ 2 **Luyện thi TOPIK** (`topik/topik-2-recipe`). |
| 2 | **Phạm vi quyền truy cập baseline** | Đang vận hành ở `access_mode = 'public_authenticated'` (mặc định đọc trực tuyến, chủ động tải về đọc ngoại tuyến qua `ebook_content`). Quyền theo lớp/tổ chức để sang Chặng 4. |
| 3 | **Vị trí trên thanh điều hướng site học (`_app`)** | Gộp vào khu **Đọc** chung (Truyện + Ebook) theo [ADR 0005](../../../architecture/decisions/0005-learner-site-five-areas.md). |

## 4. Phần còn mở cho Chặng 4
- Thiết kế tầng cache media offline đa nền tảng (Web Cache Storage + `@capacitor/filesystem`, chia sẻ giữa Ebook, Truyện và Luyện thi).
- Giao bài và báo cáo luyện tập theo phạm vi trang/chương trong `features/classes`.
- Bổ sung renderer Mức 1 (`sheet/`) + `ebook_sheet_profiles` nếu triển khai cho đầu sách flagship.

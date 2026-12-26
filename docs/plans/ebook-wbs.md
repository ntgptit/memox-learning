# MemoX — WBS chi tiết: Phân hệ Ebook & Pilot Tiếng Hàn tổng hợp Sơ cấp 1

Kế hoạch phân rã công việc để kiểm soát toàn bộ quá trình xây dựng phân hệ **Ebook** trên MemoX theo chiến lược dài hơi đã duyệt (2026-12-15).

- **Nguồn kiến trúc & quyết định:** [`docs/product/features/ebooks/README.md`](../product/features/ebooks/README.md) (quyết định EB1–EB15 và 6 tài liệu chuyên biệt).
- **Cuốn Pilot đầu tiên (đã xác nhận trên máy chủ dự án):** **Giáo trình Tiếng Hàn tổng hợp dành cho người Việt Nam — Sơ cấp 1** (`D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\Ebook GT Tieng Han Tong Hop - So Cap 1.pdf`, bộ 6 tập Sơ cấp 1–2, Trung cấp 3–4, Cao cấp 5–6; bản PDF scan 378 trang, đã có báo cáo thử OCR `Tieng_Han_Tong_Hop_So_Cap_1_QA.md`).
  - `templateKey` chính thức cho Tập 1: `korean-general/book-1` (Tập 2: `korean-general/book-2`).
  - **Chương Pilot chọn làm chuẩn:** **Bài 1** (bài học chính có cấu trúc lặp lại xuyên suốt 15 bài của Sơ cấp 1 và Sơ cấp 2); **Phần Nhập môn Hangeul** (bảng chữ cái, ô luyện viết) xử lý thành cụm trang đặc thù ở Chặng 2b.
  - **Luật bản quyền (EB8):** tuyệt đối không copy PDF, văn bản hay hình gốc từ ổ `D:\Documents\...` vào git repo; mọi fixture trong repo là nội dung tự biên soạn.
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm/làm một phần · ✅ xong (có bằng chứng kiểm chứng) · ⛔ chờ chủ dự án chốt.
- **Priority:** `P0` đường găng & cổng kiểm soát · `P1` cần cho luồng đầy đủ Tập 1 · `P2` nhân bản & mở rộng · `P3` hệ sinh thái dài hạn.
- **Cỡ tương đối:** `S` (≤ ½ ngày) · `M` (1–2 ngày) · `L` (3–5 ngày).
- **DoD chung cho mọi WP có code:** tuân thủ `AGENTS.md` (không comment `SC49` trong `apps/web/src`, `useT()` đủ vi+en, `ConfirmDialog` cho hành động mất dữ liệu, `docs/screens/*.yaml` đăng ký trước khi viết màn, `pnpm test:db` cho migration/RLS/RPC, `verify:screen`/`verify:site` cho màn sản phẩm, `pnpm gate` trước merge; e2e đang tắt).

---

## 1. Đường găng & Các nhánh chạy song song

```text
Nhánh chuẩn bị & giao diện (Dev Lab):
  PREP-01 ──► PREP-02 ──► FND-01 ──► FND-02 ──► FND-03 ──► PLT-01 ──► PLT-02 ──► PLT-03 ──┐
                  │                               └──────► FND-04 ───────────────┘        │
                  └──► PREP-03 (Style Bible + Cast Table + thử OpenAI Image Gen 2) ───────┤
                                                                                          ▼
Nhánh Tiền đề Media (chạy song song từ đầu, bắt buộc xong trước 2a):                      │
  MED-01 ──► MED-02 ──► MED-03 ──► MED-04 (nghiệm thu trên Stories/Exams) ────────────────┤
                                                                                          ▼
Chặng 2a — Sản phẩm hóa & Nghiệm thu Bài 1 thật → Freeze v1:
  PRD-01 ──► PRD-02 ──► PRD-03 ──► PRD-05 (Cổng 5A → 5B → 5C + Freeze v1)
      └───► PRD-04 ──────────────────┘
                                     ▼
Chặng 2b & Chặng 3 — Hết Tập 1 & Kiểm chứng nhân bản Tập 2:
  PRD-05 ──► VOL1-01 (Hangeul) + VOL1-02 (Bài 2–5) ──► VOL1-03 (Bài 6–15) ──► VOL2-01 ──► VOL2-02

Chặng 5 — Tập 3 (Trung cấp 3), chi tiết ở ebook-book3-wbs.md:
  VOL3-00 ──► VOL3-01 ──► VOL3-02 ──► VOL3-03 ──► VOL3-05 ──► VOL3-06 (Pilot) ──► VOL3-07..09 ──► VOL3-10 ──► VOL3-12
                 └──► VOL3-04 (art, bìa) ──────────┘   └──► VOL3-11 (audio) ─────────────────────────────┘

Chặng 6 — Tập 4–6 (Trung cấp 4, Cao cấp 5, Cao cấp 6) làm đồng thời, chi tiết ở ebook-book456-wbs.md:
  V456-00 ──► V456-01 ──► V456-02 ──► V456-03 ──► V456-05 ──► V456-06 (Pilot × 3) ──► V456-07..09 ──► V456-10 ──► V456-12 ──► V456-13 (review cuối)
                 └──► V456-04 (art, bìa) ──────────┘   └──► V456-11 (audio) ────────────────────────────────┘
```

**Chạy song song được ngay từ tuần đầu:**
1. **`MED-01..04` (Tiền đề Media hệ thống EB12)** chạy độc lập hoàn toàn với **`PREP-02/03` và `FND-01..04`** — không bị chặn nhau.
2. **`PREP-03` (Style Bible + Cast Table + thử OpenAI Image Gen 2 → WebP + `art-check`)** chạy song song với **`FND-01..04`**.
3. Trong Chặng 2a, **`PRD-04` (Admin Ebook)** có thể chạy song song với **`PRD-02` (PowerSync) / `PRD-03` (Client Reader)** ngay sau khi xong **`PRD-01` (DB/RPC)**.

---

## 2. Các điểm cần chủ dự án chốt sớm (Không chặn MED-01 và FND-01)

| # | Điểm cần chốt | Chặn WP nào | Ghi chú |
|---|---|---|---|
| C1 | **Nguồn Audio gốc cho Sơ cấp 1:** thư mục `D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\` hiện chưa có trọn bộ MP3 của Sơ cấp 1 (chỉ thấy 1 file ElevenLabs; có thư mục `D:\Documents\Korean\Sach\103080\Track 01..21.mp3` cần xác nhận có phải audio của sách nào không). | `PRD-05` (Bài 1 thật) | Có thể dùng audio mẫu hợp lệ cho staging `PLT`/`PRD-03`, nhưng trước 5C cần chốt nguồn audio chính thức. |
| C2 | **Vị trí trên thanh điều hướng `_app`:** gộp Truyện + Ebook vào 1 khu Đọc (2 tab), đặt trong Menu, hay mở khu riêng ([ADR 0005](../architecture/decisions/0005-learner-site-five-areas.md)). | `PRD-03` | Không chặn Chặng 0–1 và Tiền đề Media. |
| C3 | **Phạm vi quyền truy cập Chặng 2a:** giữ baseline `public_authenticated` (mặc định), hay mở quyền theo lớp ngay ở Chặng 2a. | `PRD-01`, `PRD-02` | Baseline mặc định là `public_authenticated`; đổi sang theo lớp là yêu cầu mở rộng phạm vi trước WBS 2a. |
| C4 | **Quyền sử dụng & phát hành nội dung Sơ cấp 1:** xác nhận phạm vi dùng nội bộ thử nghiệm / staging hay phát hành công khai. | `PRD-05` (Cổng 5A/5C) | Bắt buộc kiểm ở Cổng 5A trước khi phát hành thật. |

---

## 3. Phân rã Work Packages theo từng Giai đoạn

### Giai đoạn A — Chuẩn bị Pilot & Khảo sát Sơ cấp 1 (`WBS-EBK-PREP`)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-PREP-01` | Chốt đầu vào Pilot Sơ cấp 1 (C1–C4) | — | S | P0 | Ghi nhận rõ cặp ngôn ngữ (`ko → vi`), chiến lược audio chờ có toast + gắn plug-and-play sau ở Admin (`ebook_audio_tracks`), điều hướng qua Menu & AccountMenu (PR #842), baseline `public_authenticated`, `templateKey = korean-general/book-1`. | ✅ |
| `WBS-EBK-PREP-02` | **Macro Audit cả cuốn Sơ cấp 1 (378 trang PDF scan)** | `PREP-01` | M | P0 | Tài liệu khảo sát cấu trúc (không chứa nội dung bản quyền): danh mục đủ 15 bài + Hangeul + phụ lục đáp án; phân loại toàn bộ `pageKind`, `pageLabel`, dạng bài tập, mẫu hình lặp lại (`coreKit` vs `optionalCapabilities`), chọn 2–3 trang khó ngoài Bài 1 và đối chiếu màu/style cơ bản với Sơ cấp 2. | ✅ |
| `WBS-EBK-PREP-03` | **Style Bible + Cast Table & thử dây chuyền OpenAI Image Gen 2 → WebP (EB15)** | `PREP-02` | M | P1 | Chốt Style Bible v2 2.5D matte-clay chống trùng mặt + Cast Table 12 nhân vật (19–48 tuổi) và pipeline Codex CLI `tools/ebook-art-gen/` (PR #850, #852); đã sinh và kiểm qua `tools/art-check/check_art.py` + duyệt contact sheet sáng/tối đủ 32/32 ảnh WebP Batch 0/A/B v2. | ✅ |

---

### Giai đoạn B — Tiền đề bắt buộc: Nâng cấp Quản lý Media hệ thống (`WBS-EBK-MED`, EB12)

*(Chạy song song Giai đoạn A/C/D; bắt buộc hoàn tất trước `WBS-EBK-PRD-01`.)*

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-MED-01` | Thiết kế & Migration DB phân tách Media hệ thống (`upload_context` + `media_asset_usages` N:N) | — | L | P0 | Migration + RLS + RPC `fc_media_*`: chỉ áp cho tệp hệ thống (`owner_user_id IS NULL AND owner_org_id IS NULL AND purpose IS NULL`, không dùng `purpose` làm `module`); lọc & phân trang SQL trước `LIMIT`; bảng `media_asset_usages` N:N có kiểm toàn vẹn; test SQL âm qua `pnpm test:db`. | ✅ |
| `WBS-EBK-MED-02` | Backfill có đối soát snapshot & duy trì `usage` cho Stories / Exams | `MED-01` | M | P0 | Script/migration backfill có báo cáo đối soát (không tự xóa, không giả định cột media trên `curated_cards`); đồng bộ cập nhật `usage` khi sửa/xóa/gỡ/tái xuất bản ở Stories & Exams; giữ nguyên trigger guard cũ tới khi đối soát tương đương cả lượt xem lại đề đã đóng. | ✅ |
| `WBS-EBK-MED-03` | Edge Function `media` & RPC hỗ trợ batch upload + batch publish chịu lỗi giữa chừng | `MED-01` | L | P0 | Truyền `upload_context` qua vé `media_uploads` và kiểm lại ở `complete-upload`; hàng đợi upload tôn trọng trần 20 vé mở/người với retry từng tệp không trùng; batch publish lưu trạng thái từng tệp để resume, khi hủy/lỗi phải gọi `fc_media_unpublish_asset` trên DB trước rồi mới xếp `media_cleanup_tasks`, tuyệt đối không gỡ tệp đã public từ trước hoặc còn nơi khác dùng. | ✅ |
| `WBS-EBK-MED-04` | Nâng cấp UI `/admin/content/media` & Nghiệm thu EB12 trên Stories / Exams | `MED-02`, `MED-03` | L | P0 | Đăng ký cập nhật màn hình (`docs/screens/*.yaml`); UI lọc Module → Đối tượng, phân biệt 4 trạng thái tệp (chưa phân loại / chưa dùng / trong nháp / mồ côi R2), hiển thị nơi dùng có kiểm quyền, upload nhiều tệp & publish hàng loạt theo đối tượng; nghiệm thu thực tế với lô > 20 tệp, lỗi giữa lô, 2 editor đồng thời, gỡ rồi xuất bản lại; qua `verify:site --route /admin/content/media`. *(Còn: chạy nghiệm thu thực tế trên R2 thật sau khi áp migration/deploy Edge Function và nối auto-context upload trong `exam-authoring`.)* | 🔶 |

---

### Giai đoạn C — Chặng 0: Khung nền `@memox/ebook-templates` & Dev Lab (`WBS-EBK-FND`)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-FND-01` | Khởi tạo package `packages/ebook-templates`, Tailwind `@source`, Gate & Dependency Guard | — | M | P0 | Thêm `packages/*` vào `pnpm-workspace.yaml`; dựng cây thống nhất `packages/ebook-templates/src/{core,series,volumes}` (tách `fixtures/` và `tests/` ngoài `src/`); khai báo `@source "../../../packages/ebook-templates/src"` trong `apps/web/src/index.css` + test utility; thêm vùng `ebook-templates` vào `scripts/gate.mjs` & `scripts/unit-affected.mjs` (có test kế hoạch gate); bộ kiểm đồ thị phụ thuộc (tĩnh + động + re-export, i18n, CSS scope, cấm fixture lọt prod). | ✅ |
| `WBS-EBK-FND-02` | Subpath `./schema` bản dự thảo `v0` (TypeScript thuần, không React) | `PREP-02`, `FND-01` | M | P0 | Zod schema cho `EbookChapterDocument`, `pageId`/`pageOrder`/`pageLabel`, ID phân phạm vi không tái dùng, `exerciseVersion`, quy tắc `EbookAudioCue` (cả track vs đủ `startMs < endMs`), `labeled-diagram` (raster + tọa độ), `fallbackText` cho `custom-blocks`, registry validator custom thuần nạp theo nhu cầu, pure migrator và hàm chấm bài thuần + unit test đầy đủ. | ✅ |
| `WBS-EBK-FND-03` | Subpath `./renderer`, `./registry`, `EbookRuntimeHost` & `Fallback Reading Kit` (`v0`) | `FND-02` | L | P0 | `Kit Contract` tách `coreKit` + `optionalCapabilities`; `EbookRuntimeHost` (khóa `sessionContext` theo `ebookId/chapterId/revisionId`, Control Adapter shadcn, `ConfirmDialog` reset, `audioState`, `translations`); bộ `Core Blocks` & `Core Behaviors` lõi; `Fallback Reading Kit` đọc được `fallbackText` khi thiếu chunk `custom-block` + test RTL. | ✅ |
| `WBS-EBK-FND-04` | Cấu hình Bundle Splitting, PWA Workbox & dựng Dev Lab (`SITE-DEV`) | `FND-03` | M | P0 | Tách chunk riêng cho `src/volumes/*` và `src/series/*` qua `rolldownOptions.output.codeSplitting.groups`, loại khỏi precache Workbox chung (`globIgnores`) và thêm `runtimeCaching` theo URL build + kiểm manifest; dựng route `dev.*` cho Dev Lab, đăng ký `site: SITE-DEV` + `status: OUT_OF_SCOPE` trong `docs/screens/screens.yaml` và thêm guard chặn lọt production ở `scripts/check-production-bundle.mjs`. | ✅ |

---

### Giai đoạn D — Chặng 1: Pilot giao diện Bài 1 Sơ cấp 1 theo Mức 1.5 (`WBS-EBK-PLT`)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-PLT-01` | Trích thiết kế `korean-general/book-1` & dựng `coreKit` + `optionalCapabilities` Mức 1.5 | `PREP-02`, `FND-03` | L | P0 | Tạo `src/volumes/korean-general/book-1/` với `palette.css` (lấy mẫu màu chuẩn hóa từ ảnh scan Sơ cấp 1, scope `[data-book="korean-general/book-1"]`), `tokens.ts` (font nguồn mở + tỷ lệ chữ), `kit/` bằng SVG + CSS tinh xảo (SVG `<defs>` dùng `useId()`, không Blender) + đăng ký lazy trong `registry.ts`. | ✅ |
| `WBS-EBK-PLT-02` | Dựng Bài 1 + mẫu khó ngoài Bài 1 + biến thể style thứ 2 trên Dev Lab (fixture tự viết) | `PLT-01`, `FND-04` | L | P0 | Hoàn thiện đủ `Core Blocks` & `custom-blocks` (`pronunciation-rule-box`) cho Bài 1 (từ vựng, ngữ pháp + `<Mẫu>`, luyện nói/hội thoại, luyện nghe, luyện đọc, luyện viết, phát âm/văn hóa, từ mới), cộng mẫu trang khó (sơ đồ `labeled-diagram`, ma trận Hangeul) và biến thể style thứ 2 (`korean-general/book-2`) bằng dữ liệu fixture tự biên soạn trong `fixtures/`. | ✅ |
| `WBS-EBK-PLT-03` | Nghiệm thu chất lượng thị giác Mức 1.5 trên Dev Lab → **Bản ứng viên `v1`** | `PLT-02`, `PREP-03` | M | P0 | Đã nghiệm thu Dev Lab + nâng cấp Schema v1 & Kit v1 hoàn chỉnh (0 hardcode tiếng Việt, 3 cụm màu WCAG-AA, 16 cờ SVG, hook audio chờ `onAudioPending` trong PR #844). | ✅ |

---

### Giai đoạn E — Chặng 2a: Sản phẩm hóa trên MemoX & Nghiệm thu Bài 1 thật → Freeze `v1` (`WBS-EBK-PRD`)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-PRD-01` | Migration DB Ebook, Revision bất biến, Trigger Guard Media & RPC `fc_ebooks_*` | `MED-04`, `FND-02`, `PREP-01` | L | P0 | PR #846: migration `20261216090000_create_ebook_tables_and_routines.sql` (14 bảng Nhóm A & B + `ebook_audio_tracks`), RLS, 13 RPC `fc_ebooks_*`, trigger guard EB12, `ebooks-rls-and-publish.test.sql` & `pnpm test:db` PASS. | ✅ |
| `WBS-EBK-PRD-02` | Đồng bộ PowerSync (3 luồng + lọc trọn chuỗi cha/ngôn ngữ) & Hợp nhất ghi Offline | `PRD-01` | L | P0 | PR #846: `powersync/sync-config.yaml` (3 luồng `global_ebook_catalogue`, `ebook_content`, `user_ebooks`), `schema-ebooks.ts`, `upload-plan.ts`, `ebook-upload.ts`, `rpc-names.ts`, `schema-parity.contract.test.ts` & `pnpm gate` PASS. *(Chủ dự án deploy `powersync/sync-config.yaml` lên PowerSync Cloud.)* | ✅ |
| `WBS-EBK-PRD-03` | Màn hình người học `apps/web/src/features/ebooks/` (6 thư mục phẳng) | `PRD-02`, `PLT-03` | L | P0 | PR #848: đăng ký `SCR-C-EBOOKS`, `SCR-C-EBOOK-PREVIEW`, `SCR-C-EBOOK-DETAIL`, `SCR-C-EBOOK-READER`; 23 câu SQL đóng gói sẵn, lưu tiến độ/bài làm offline, `ConfirmDialog` reset, toast audio chờ, lưu thẻ SRS, `verify:site` clean 4/4 route & `pnpm gate` PASS. | ✅ |
| `WBS-EBK-PRD-04` | Khu Admin Ebook gọn (Nhập JSON + Media theo chương + Preview + Publish nguyên tử) | `PRD-01`, `MED-04`, `PLT-03` | L | P0 | PR #849: đăng ký `SCR-A-EBOOKS`, `SCR-A-EBOOK-DETAIL`, `SCR-A-EBOOK-CHAPTER`, `SCR-A-EBOOK-AUDIO`; CRUD bộ/tập/chương, kiểm Zod + cấm tiếng Việt trong nguồn + diff `exerciseVersion`, upload media EB12, preview trực tiếp, publish nguyên tử `candidate_hash` + Audio Track Manager plug-and-play, `verify:site` clean 4/4 route & `pnpm gate` PASS. | ✅ |
| `WBS-EBK-PRD-05` | Số hóa & Nghiệm thu **Bài 1 dữ liệu thật** (Cổng 5A → 5B → 5C) + Đo hiệu năng → **Freeze `v1`** | `PRD-03`, `PRD-04`, `PREP-03` | L | P0 | **Chốt Freeze `v1` (PR #869, 3/3 reviewer đối kháng V5 ĐẠT: Gemini 4 Neon + Claude Opus 5.5 + Codex CLI trên PG 17):** đã áp migration `20261216130000` lên Supabase live, tái xuất bản Bài 01 Revision 5 (`205b3c8c`) với trọn bộ 32 ảnh MuseCloud đồng bộ (`20` trang, `91` block, `23` bài tập / `81` mục chấm, `195` khóa dịch `vi`, `9` track `cd1-track-05..13`), xác minh trực tiếp trên Vercel (`0px` tràn ngang 360px/1440px, `0` lỗi trang, RPC `fc_ebooks_record_answer_event` HTTP 200 `accepted`). *(Lưu ý: e2e Playwright đang tắt theo chính sách repo; chủ dự án deploy `powersync/sync-config.yaml` trên Dashboard PowerSync khi dùng chế độ tải ngoại tuyến.)* | ✅ |

---

### Giai đoạn F — Chặng 2b: Hoàn thiện Tập 1 — Sơ cấp 1 (`WBS-EBK-VOL1`)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-VOL1-01` | Dựng cụm trang đặc thù **Phần Nhập môn Hangeul** & số hóa | `PRD-05` | L | P1 | Gemini 4 Neon hoàn thiện UI tương thích ngược `v1` (PR #872: SVG nét viết 40 chữ cái Hangeul, ô tập tô mờ, font cổ tự, nhấn mạnh `speaking-drill`, xuống dòng `reading-passage`, biến thể `memo`/`letter`; `69/69` unit test, `8/8` gate, `10/10` verify:site); Claude Code Opus 5.5 số hóa đủ 12 trang Hangeul (tr. 19–30, `63` block, `140` khóa `vi`, `4` track `cd1-track-01..04`, `29` ảnh MuseCloud), đã xuất bản live (`chapter_number = 0`, rev `e65f07d7`) và xác minh trên Vercel. | ✅ |
| `WBS-EBK-VOL1-02` | Số hóa, Artwork WebP & nghiệm thu **Bài 2 → Bài 5** (Lô 1) | `PRD-05` | L | P1 | Claude Code Opus 5.5 số hóa 0 lỗi & khớp phụ lục nghe/đáp án cho trọn Lô 1 (`primary`, 80 trang tr. 51–130, `386` block, `97` bài tập, `1.046` khóa `vi`, `42` track `cd1-track-14..55`); MuseCloud sinh + duyệt mắt + upload R2 (`122` ảnh mới); đã xuất bản live 4/4 chương (Bài 02 `7fc9cef5`, Bài 03 `9e92c95a`, Bài 04 `462926b6`, Bài 05 `884c6f18`) và xác minh trên Vercel. | ✅ |
| `WBS-EBK-VOL1-03` | Số hóa, Artwork WebP & nghiệm thu **Bài 6 → Bài 15 + Phụ lục** (Lô 2 & 3) | `VOL1-02` | L | P1 | Hoàn thành **100% Sơ cấp 1 (16/16 chương, 313 trang tr. 19–331 + phụ lục nghe/đáp án)** trên Supabase & Cloudflare R2: Lô 2 (`secondary`, Bài 06–10: `100` trang, `493` block, `125` bài tập, `1.654` khóa `vi`, `48` track) + Lô 3 (`tertiary`, Bài 11–15: `101` trang, `544` block, `142` bài tập, `1.766` khóa `vi`, `50` track); tổng toàn Tập 1 đạt `1.577` block, `387` bài tập tương tác, `4.801` khóa dịch `vi`, `153` track audio (`cd1-track-01..84` + `cd2-track-01..69`) và `411` ảnh WebP MuseCloud chuẩn hoá (EB8 tuân thủ tuyệt đối, 0 nội dung bản quyền vào git). | ✅ |
| `WBS-EBK-VOL1-04` | Rà nghĩa hình và cấu trúc bài tập so với bản gốc (sổ lỗi `2026-12-17-ebook-match-subgroups-split-into-numbered-blocks`) | `VOL1-03`, `VOL2-02` | M | P1 | Đã sửa (2026-12-17): Tập 1 tr.40 bài 2 gộp thành một khối `exercise-match` có `groups` (`templateVersion: 2`), ảnh lệch giới tính ở tr.39, 40, 42, 220 thay bằng 7 ảnh MuseCloud mới. Còn lại: đối chiếu với bản gốc 66 đề bài dạng `… — (n)` của Tập 1 và Tập 2 (khối `exercise-fill`, `exercise-choice`, luyện nói). Đoạn con nào có số câu bên trong trùng số đoạn, hoặc lặp đề bài và nút audio, thì chuyển sang `groups` hay sửa số hoá. Đồng thời rà mọi chỗ tái dùng ảnh `b1-occ-*`, `b1-cast-*` khi câu chữ nói về người có tên hoặc giới tính rõ. | ⬜ |

---

### Giai đoạn G — Chặng 3: Nhân bản Tập 2 (Sơ cấp 2), Tách `Series` & Hiện đại hóa Menu Sách (`WBS-EBK-VOL2`)

*(Chi tiết theo từng bài & bằng chứng kiểm chứng: [`docs/plans/ebook-book2-wbs.md`](ebook-book2-wbs.md).)*

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-VOL2-01` | Macro Audit Sơ cấp 2, rút `src/series/korean-general/`, dựng `korean-general/book-2` & hiện đại hóa Menu Sách | `VOL1-02` | L | P2 | Claude Opus 5.5 kiểm toàn bộ 362 trang Sơ cấp 2 & mở rộng tương thích ngược `schemaVersion: 1` (PR #876); Gemini 4 Neon dựng Book 2 UI Kit 3 cụm màu chuẩn WCAG AA + kéo `pronunciation-rule-box` lên `src/series/korean-general/` (PR #877) và hiện đại hóa `/ebooks`, `/ebooks/$ebookId`, Command Palette (`Ctrl+K`) cùng thẻ Đọc tiếp `/study` (PR #878). | ✅ |
| `WBS-EBK-VOL2-02` | Số hóa, Artwork MuseCloud & Nghiệm thu live trọn bộ **15/15 bài Sơ cấp 2** | `VOL2-01` | M | P2 | Hoàn thành **100% Sơ cấp 2 (15/15 bài, 300 trang tr. 17–316 + phụ lục nghe/đáp án)** trên Supabase & Cloudflare R2 (`1.465` block, `395` bài tập tương tác, `5.233` khóa dịch `vi`, `141` track audio `cd1-track-01..67` + `cd2-track-01..74`, `383` ảnh WebP MuseCloud mới gồm bìa 5:7 + `206` lượt tái sử dụng ảnh Tập 1). Xác minh live trên Vercel: `788/788` thẻ `<img>` tải HTTP 200 (0 vỡ), `0px` tràn ngang 360px/1440px, `0` block lỗi/fallback; e2e đang tắt. | ✅ |

---

### Giai đoạn H — Chặng 4: Mở rộng hệ sinh thái & Nâng cấp chọn lọc Mức 1 (`WBS-EBK-ECO` — Backlog dài hạn)

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra chính | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-ECO-01` | Hạ tầng Cache Media Offline đa nền tảng (Web + `@capacitor/filesystem` + R2 custom domain/CORS) | `PRD-05` | L | P2 | Dùng chung cho Ebook + Truyện + Luyện thi (quản lý dung lượng, hàng đợi tải, xóa bản tải). | ⬜ |
| `WBS-EBK-ECO-02` | Tích hợp SRS 2 chiều (khớp `ebook_deck_links` & hiện trạng thái đã thuộc lên trang sách) | `PRD-03` | M | P2 | Đồng bộ trạng thái thuộc thẻ SRS từ SQLite hiển thị nhẹ trên từ vựng trong sách. | ⬜ |
| `WBS-EBK-ECO-03` | Tích hợp Lớp học (`edu-platform`): giao bài theo trang/chương & báo cáo tiến độ | `PRD-03` | L | P2 | Giáo viên giao theo `chapterId`/`pageId`, xem tiến độ & điểm luyện tập lớp. | ⬜ |
| `WBS-EBK-ECO-04` | Nâng cấp chọn lọc Mức 1 (`sheet/` + `ebook_sheet_profiles`) | `PRD-05` | L | P3 | Bật renderer đo `pt` cho các trang đặc thù (bìa, bảng viết Hangeul, sơ đồ) hoặc tập flagship, tự rơi về `crafted` khi thiếu hồ sơ/đổi cỡ chữ/bật dịch/tràn. | ⬜ |
| `WBS-EBK-ECO-05` | Công cụ nhập bán tự động PDF → JSON + bật `access_mode` mới + học sâu | `VOL1-03` | L | P3 | Hỗ trợ OCR → JSON có rà soát cạnh ảnh PDF trong Admin; phân quyền lớp/Premium/mã kích hoạt; audio follow-along, tốc độ `0.75×–1.5×`, bookmark/highlight/ghi chú, tìm kiếm offline. | ⬜ |

---

### Giai đoạn I — Chặng 5: Tập 3 (Trung cấp 3) (`WBS-EBK-VOL3`)

*(Khảo sát sơ bộ, điểm cần chốt B3-C1…C6, cổng nghiệm thu từng chương: [`docs/plans/ebook-book3-wbs.md`](ebook-book3-wbs.md).)*

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-VOL3-00` | Chốt đầu vào Tập 3: nguồn audio, bài dịch Việt → Hàn, bản dịch văn hoá, màu, sách bài tập, quyền sử dụng | — | S | P2 | Chủ dự án duyệt toàn bộ đề xuất B3-C1…C6 ngày 2026-12-17 (`ebook-book3-wbs.md` mục 2). | ✅ |
| `WBS-EBK-VOL3-01..05` | Macro Audit, mở rộng schema, Book 3 UI Kit, Cast Table + bìa, khởi tạo Tập 3 trên Supabase | `VOL3-00` | L (gộp, từng WP ở file chi tiết) | P2 | Theo bảng WP của `ebook-book3-wbs.md`. `VOL3-01` ✅ 2026-12-17: [`thth-trung-cap-3-macro-audit.md`](../product/features/ebooks/thth-trung-cap-3-macro-audit.md), 386 bài tập, 66/66 track, khoảng trống schema G1, G3, G4, G5, G6, G9 và D9 cho `VOL3-02` (ba PR: A = G1 + G6 + G9, B = G5 + G3, C = `exercise-set` + G4); G7, G10 để giai đoạn sau. | ✅ 2026-12-17: cả năm WP `VOL3-01..05` xong (bằng chứng ở bảng WP của `ebook-book3-wbs.md`) |
| `WBS-EBK-VOL3-06..12` | Pilot Bài 01, ba lô Bài 02–15, đối soát phụ lục, audio, kiểm chứng live toàn tập | `VOL3-05` | L (gộp, từng WP ở file chi tiết) | P2 | 15/15 bài qua cổng 5A–5B ở mục 4 của `ebook-book3-wbs.md`; 66/66 track gắn và phát được (`VOL3-11`) trước khi đóng (`VOL3-12`). | ✅ 2026-12-17: 15/15 bài qua cổng 5A–5B, 66/66 track gắn và phát, đối soát phụ lục 0 lệch, kiểm live toàn tập qua; báo cáo đóng và mục chờ chủ dự án ở mục 7 của `ebook-book3-wbs.md`. Cổng 5C chờ DB production |


### Giai đoạn I — Chặng 6: Tập 4–6 (`WBS-EBK-V456`)

*(Ba cuốn làm đồng thời; review đối kháng chỉ một lượt cuối cho cả ba cuốn, theo quyết định của chủ dự án ngày 2026-12-17. Chi tiết: [`docs/plans/ebook-book456-wbs.md`](ebook-book456-wbs.md).)*

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-V456-00..05` | Nguồn, Macro Audit ba cuốn, mở rộng schema, UI Kit Tập 4–6, Style Bible + bìa, khởi tạo trên Supabase | `VOL3-12` | L (gộp, từng WP ở file chi tiết) | P2 | Theo bảng WP của `ebook-book456-wbs.md` | 🔶 `V456-00`, `V456-01` ✅ 2026-12-17 (ba tài liệu Macro Audit, hợp đồng schema chung ở mục 1.3 của `ebook-book456-wbs.md`); `V456-02..04` đang làm |
| `WBS-EBK-V456-06..13` | Pilot Bài 01 × 3, ba lô Bài 02–15, đối soát phụ lục, audio, kiểm chứng live, review đối kháng lượt cuối | `V456-05` | L (gộp, từng WP ở file chi tiết) | P2 | 45/45 bài qua cổng 5A–5B ở mục 4 của `ebook-book456-wbs.md`; mọi track gắn và phát; review cuối đạt trước khi gộp | ⬜ |

### Giai đoạn J — Bộ sách 세종학당 한국어 (`WBS-SJ`, làm từng cuốn một)

*(Chi tiết cấu trúc 4 tầng, Cast Table, bản đồ Components, phân công Agent/Model và WBS từng cuốn một: [`docs/plans/ebook-sejong-wbs.md`](ebook-sejong-wbs.md).)*

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-FND-00..03` | Nền móng Series Sejong: chốt đầu vào, `EBOOK_WORKSPACE`/MP3, Style Bible + Cast Table, lõi `series/sejong` Kit (Core v2) | — | L | P2 | Theo `ebook-sejong-wbs.md` Chặng S0; `architecture-guard` và `core-regression-baseline` xanh | 🔶 |
| `WBS-SJ-B1` / `B0` / `B2` | Sơ cấp từng cuốn 1: `sejong/1` (Pilot khóa Kit v1) → `sejong/intro` (+3 component Hangul) → `sejong/2` | `SJ-FND-03` | XL | P2 | Từng cuốn vượt đủ Cổng 5A, Review đối kháng ≤ 2 vòng, Staging 5B, Production 5C & `C10` | ⬜ |
| `WBS-SJ-B3A..B4B` | Trung cấp từng cuốn 1: `3A` → `3B` → `4A` → `4B` (gộp `[연습문제]` vào cuối mỗi bài) | `SJ-B2-08` | XL | P2 | Từng cuốn vượt đủ Cổng 5A, Review đối kháng ≤ 2 vòng, Staging 5B, Production 5C & `C10` | ⬜ |
| `WBS-SJ-B5A..B6B` | Cao cấp từng cuốn 1: `5A` (+`sejong:concept-map`) → `5B` → `6A` → `6B` (tự biên dịch VI) | `SJ-B4B-05` | XL | P2 | Từng cuốn vượt đủ Cổng 5A, Review đối kháng ≤ 2 vòng, Staging 5B, Production 5C & `C10` | ⬜ |
| `WBS-SJ-WB-01..11` | Đợt 2 (Backlog): 10 cuốn `익힘책` (`1-wb` → `6b-wb`, +`sejong:self-check`) | `SJ-B1-08` | XL | P3 | Triển khai từng cuốn theo nhu cầu sau bộ Giáo trình chính | ⬜ |
---

## 4. Năm việc nên làm ngay đầu tiên

| Thứ tự | WP | Vì sao làm trước |
|---|---|---|
| 1 | `WBS-EBK-PREP-01` | Chốt 4 điểm đầu vào (đặc biệt nguồn audio Sơ cấp 1 và quyền sử dụng) để không bị kẹt ở Chặng 2a. |
| 2 | `WBS-EBK-PREP-02` | Macro Audit Sơ cấp 1 là đầu vào bắt buộc trước khi thiết kế `./schema` bản dự thảo `v0`. |
| 3 | `WBS-EBK-MED-01` *(song song)* | Khởi động ngay Tiền đề nâng cấp Quản lý Media hệ thống (EB12) vì đây là nhánh dài và chặn Chặng 2a. |
| 4 | `WBS-EBK-FND-01` *(song song)* | Dựng khung `packages/ebook-templates`, `@source` Tailwind, vùng `gate.mjs` và dependency guard. |
| 5 | `WBS-EBK-PREP-03` *(song song)* | Chốt Style Bible + Cast Table và thử chất lượng OpenAI Image Gen 2 → WebP + `art-check` từ sớm. |

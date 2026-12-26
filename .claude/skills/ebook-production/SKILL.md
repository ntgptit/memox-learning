---
name: ebook-production
description: "Use when designing a new ebook volume/kit, extending @memox/ebook-templates, digitizing PDF books into MemoX chapters, generating ebook art, or verifying and deploying ebook chapters via tools/ebook-pipeline."
---

# Sản xuất, Thiết kế & Triển khai Ebook trên MemoX

## 1. Bản đồ nguồn sự thật (Đọc đúng phần cần trước khi làm)

| Nhiệm vụ bạn sắp làm | Tài liệu bắt buộc đọc |
|---|---|
| Thiết kế sách mới, dựng `Volume` kit, sửa Core v2, CSS/font/mobile | [`docs/product/features/ebooks/book-design-guide.md`](../../../docs/product/features/ebooks/book-design-guide.md) + [ADR-0011](../../../docs/architecture/decisions/0011-ebook-core-factory-and-strategy.md) |
| Số hóa PDF → JSON/dịch/audio, chống lộ đáp án, artwork, điều phối Wave | [`docs/product/features/ebooks/digitization-rules.md`](../../../docs/product/features/ebooks/digitization-rules.md) |
| Tránh lặp 83+ lỗi lịch sử (Sync, RPC, Schema, R2, Biểu đồ, Lưới 8px) | [`docs/product/features/ebooks/lessons-learned.md`](../../../docs/product/features/ebooks/lessons-learned.md) |
| Schema v1, Study-Guide Annotations, DB/PowerSync/EB12 | [`docs/product/features/ebooks/content-schema.md`](../../../docs/product/features/ebooks/content-schema.md), [`data-and-sync.md`](../../../docs/product/features/ebooks/data-and-sync.md) |
| Chạy CLI kiểm định, đẩy R2/Supabase, kiểm live & lưới 8px | [`tools/ebook-pipeline/README.md`](../../../tools/ebook-pipeline/README.md) |

---

## 2. Đường ray bất di bất dịch (Vi phạm = Dừng ngay)

1. **EB8 — Tuyệt đối không đưa nội dung bản quyền vào git:** PDF, trang scan JPG, file MP3, `books.json` thật, `admin-test.env`, `track-map.json`, bản số hóa `unit-XX/*.json`, ảnh chụp kiểm định và cache UUID R2 **phải nằm ngoài repo** trong `EBOOK_WORKSPACE`.
2. **Luật 13 — Trung thực bản in:** Đáp án chỉ chấp nhận đúng dạng in trên sách và sách đáp án. Không tự bịa đáp án phụ, không tự sửa chính tả bản in; mọi lỗi in của sách gốc ghi vào `ui-gaps.md`.
3. **Fail-Closed Anti-Spoiler (Sách luyện thi / `after-check`):**
   - Trên trang `after-check`, `listening-transcript` bỏ hẳn `data.audioCue` (lưu ý schema cấm `assetId` trên cue của `listening-transcript`). Trong nhánh `volume=null` của `core/blocks/content/custom.tsx:60–64`, khi khối đang khóa (bộ sách khai `revealPolicy: 'after-check'` trong `CustomBlockDescriptor`, Core không gọi tên loại khối) renderer in gợi ý ẩn (`hiddenHintForNote` / `ebook.studyGuide.afterCheckHint`), còn `payload.fallbackText` được dùng khi mở khóa hoặc trên client cũ — vì vậy luôn đặt **`payload.fallbackText`** của khối `custom` ngoài cùng là câu giữ chỗ an toàn `"듣기 대본은 정답을 확인한 후에 볼 수 있습니다."`.
   - Không lộ `@A`/`@B`/`@C` hay `audioCue.transcriptFallback` (bị khóa bởi `audio-trigger.tsx` theo `ownerBlockId`) trước khi kiểm ở cả 4 chế độ SSR (`crafted`/`reading` × `volume`/`null`, offline, partial check).
   - Track trải nhiều trang phải tách lời thoại theo từng trang.
4. **Core v2 Architecture Guard:** Mọi kit khởi tạo bằng `defineEbookKit` / `extendEbookKit` với đủ 5 `strategies` tường minh; không thêm cờ đặc thù sách vào Core; không viết `:has(> div` chọc DOM Core; mọi CSS và `@media` trong volume phải scope dưới `[data-book="<templateKey>"]`.
   - **Tập theo bộ ([ADR-0014](../../../docs/architecture/decisions/0014-ebook-series-conformance.md)):** **mọi tập, kể cả tập đầu tiên và duy nhất của một bộ**, chỉ là ba file `index.ts`, `manifest.ts`, `styles/palette.css` (chỉ gán token); kit, component, CSS vẽ hình, phông và `custom-blocks` của bộ nằm ở `series/<bộ>/` ngay từ cuốn đầu, để cuốn sau dựng từ cuốn trước chỉ cần thêm ba file (chủ dự án 2026-12-26: không có chuyện "chờ tới tập thứ hai"). Không tạo `kit/` trong tập, không định nghĩa hàm hay component trong `index.ts`/`manifest.ts` của tập, không viết selector `[data-book="<bộ>/<tập>"]` hay đọc `templateKey` trong `series/`, không tạo thư mục mới dưới `src/` hay đặt CSS theo sách ở `apps/web/src`. Tập cần hình riêng: viết ở `series/<bộ>/` cho cả bộ, tập chọn bằng token, `appearance` hoặc một lựa chọn có tên. Không tự thêm dòng `exceptions` hay tăng `baseline` trong `packages/ebook-templates/series-conformance.json`: dừng và hỏi chủ dự án. Guard so với cây mã của `main`, nên ngoại lệ viết cùng nhánh với sách không có tác dụng; ngoại lệ được duyệt vào `main` trước bằng PR riêng.
   - **Bộ theo khung ([ADR-0015](../../../docs/architecture/decisions/0015-ebook-series-skeleton.md)):** `series/<bộ>/` của mọi bộ có cùng một bố cục, không thêm thư mục hay file ngoài danh sách này và không lồng thêm tầng: `index.ts` (cửa cho `index.ts` của tập: nạp `fonts.ts` và `styles/series.css`, export `<bộ>SeriesKit` và `<bộ>SeriesCustomBlockRenderers`), `schema.ts` (cửa cho `manifest.ts` của tập, chỉ có khi bộ có custom block), `kit.tsx` (nơi duy nhất gọi `defineEbookKit`/`extendEbookKit`), `fonts.ts` (nơi duy nhất import gói phông), `model/` (`.ts` thuần, không React), `ui/` (component `.tsx`), `strategies/` (`<ô>-strategy.tsx`, `<ô>` là tên ô trong `EbookStrategies` viết kebab-case: `question-strategy`, `write-surface-strategy`, `audio-trigger-strategy`…), `blocks/` (mỗi custom block một cặp `<tên>.tsx` + `<tên>.schema.ts`, cùng `renderers.ts`), `styles/` (`series.css` là file vào, file khác nối bằng `@import './tên.css'`), `fonts/` (tệp phông và giấy phép). Import đi một chiều: `model/` ← `ui/` ← `strategies/`, `blocks/` ← `kit.tsx` ← `index.ts`. `index.ts` của tập import từ bộ đúng một file (`series/<bộ>/index.ts`) và đặt nó **trước** `./styles/palette.css`; `manifest.ts` chỉ import `series/<bộ>/schema.ts`; `volumes/registry.ts` không import file nào của bộ. Không dùng `import()` có đích tính toán hay `import.meta.glob`. Bộ mẫu: `series/topik/`, `series/korean-general/` và `series/sejong/`. `korean-grammar-in-use` chưa vào khung (nợ trong baseline, chỉ được giảm): sửa bộ đó thì không thêm file sai chỗ, file mới đặt đúng mục của khung. Khối của Core được bộ chọn bằng thuộc tính theo vai trò mà Core đặt sẵn (`data-row-body`, `data-item-line`, `data-choice-body`, `data-choice-stem`, `data-media-row`, `data-vocab-cells`, `data-artifact-line-text`…), không bằng class tiện ích (`.flex`, `.grid`) hay đường thẻ; thiếu thuộc tính thì thêm vào Core kèm test trong `tests/core-neutral-hooks.test.tsx`.
   - **Bốn pattern của Core ([ADR-0016](../../../docs/architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md)):** kit chỉ dựng bằng `defineEbookKit` hoặc `extendEbookKit` trong `series/<bộ>/kit.tsx` (object viết tay không qua typecheck; không `as EbookTemplateKit`); `index.ts` của tập viết đúng `kit: <stem>SeriesKit` với tên import từ cửa của bộ, không spread, không sửa, không gọi builder; trong Core không viết tên bộ (kể cả `startsWith('<bộ>/')`; luật `core-names-book` là tuyệt đối từ 2026-12-26, không baseline, không ngoại lệ: điều Core cần biết về custom block của bộ thì bộ khai bằng `descriptor` khi gọi `registerCustomBlockValidator`, xem `content-schema.md` mục 3.6), và file ngoài `core/kit/`, `core/strategies/` chỉ import **kiểu** từ `core/strategies/`, lấy strategy qua `useKit().strategies`; chỉ `core/schema/grading.ts` tạo kết quả chấm, component không dựng `{ itemId, status }` và không gán `status` một trạng thái chấm. Máy kiểm chung của mọi luật kiến trúc: `pnpm --filter @memox/ebook-templates run guard` (khoảng 2 giây, nằm trong `run lint`); ghi lại baseline sau khi sửa nợ: thêm `--update-baseline` (chỉ giảm được); xem nợ còn lại: thêm `--list [--rule <id>] [--series <bộ|core>]`.
5. **Builder-First:** Mọi chương sinh từ `build/build.py` (UTF-8 không BOM). Khi sửa lỗi review, sửa `build.py` và build lại — không vá tay trực tiếp vào `.document.json`.
6. **Không tin số liệu từ ghi chú hay bằng chứng thiếu đo:** Không đếm câu/trang từ ghi chú; kiểm live đối chiếu ảnh theo từng chủ sở hữu của revision đang phát hành ở cả 3 bề rộng (1440/768/360px); kiểm lưới 8px xác nhận giấy Sáng ≠ Tối, ảnh decode sạch và SVG CTM ≥ 0.99.

---

## 3. Lộ trình thực thi theo 4 nhánh công việc

### Nhánh A — Khảo sát & Dựng Volume Kit mới (PDF → `@memox/ebook-templates`)
1. **Macro Audit 100% trang sách** (đếm từ trang thật: `pageKind`, dạng bài, track, màu cụm, khoảng trống schema) → lưu `docs/product/features/ebooks/<book>-macro-audit.md` (không trích văn bản bản quyền dài).
2. **Đo bản in trên lưới 8px/32px & lấy mẫu RGB → WCAG AA** (chữ ≥ 4.5:1, viền/UI ≥ 3:1 trên cả Sáng & Tối; tách rõ Sans UI vs Serif đề thi).
3. **Chọn cơ chế mở rộng sạch:**
   - Bộ mới (tập đầu tiên): **mở bộ trước** bằng một PR riêng vào `main` chỉ thêm dòng `classPrefix` của bộ trong `packages/ebook-templates/series-conformance.json`, nêu vì sao đây là bộ mới chứ không phải một tập của bộ đã có; chủ dự án duyệt (ADR-0014, luật 8; guard đỏ với bộ mà `main` chưa biết, tự thêm dòng trên nhánh của sách không có tác dụng). Sau đó, trên nhánh rẽ từ `main` đã có dòng đó, dựng bộ ở `series/<series>/` theo khung của ADR-0015 (`kit.tsx`, `index.ts`, `styles/series.css`; thêm `fonts.ts`, `model/`, `ui/`, `strategies/`, `blocks/` và `schema.ts` khi cần) và tập đầu tiên là đúng ba file ở `volumes/<series>/<volume>/` (`index.ts`, `manifest.ts`, `styles/palette.css`); mẫu: `series/topik/` với `volumes/topik/topik-2-recipe/`. File code và CSS của series và tập không quá 300 dòng (luật 9). Webfont riêng cài ở `packages/ebook-templates/package.json`, import ở `series/<series>/fonts.ts` (không ở tập, không ở file khác của bộ) và khai báo lazy chunk trong `apps/web/vite.config.ts`.
   - Tập tiếp theo của một bộ đã có: chỉ thêm `index.ts`, `manifest.ts`, `styles/palette.css`; hình mới viết ở `series/<series>/` cho cả bộ (ADR-0014), đúng mục của khung: component ở `ui/`, strategy ở `strategies/`, custom block ở `blocks/` rồi thêm vào `blocks/renderers.ts` và `schema.ts` (ADR-0015).
   - Nếu mở rộng `./schema`: giữ tương thích ngược 100% Tập 1–6 (`core-regression-baseline.test.tsx`), cập nhật `inline-emphasis-guard`, `text-field-reach`, `migrator.ts`, và tăng `templateVersion` nếu thêm thành viên union đóng.
4. **Chạy kiểm định Kit:** `pnpm --filter @memox/ebook-templates run typecheck`, `run lint`, `run test`; sau khi có chương pilot thì chạy `grid-ebook.mjs` (360/1440px × Sáng/Tối) và `capture-pages.mjs` + `compose-compare.py` đối chiếu bản in.

### Nhánh B — Số hóa Chương theo Wave & Review Đối kháng
1. **Chuẩn bị ngoài git (`EBOOK_WORKSPACE`):** cập nhật `books.json` (theo `books.example.json`, khai báo rõ `supabaseProjectRef`, `sourceLanguageCode`, `translationLanguages`) và `track-map.json` (đo `dur_ms` bằng `ffprobe`).
2. **Chia Wave 2–4 chương song song** cho worker số hóa (mỗi worker giữ riêng thư mục `unit-XX` và `art/unit-XX-manifest.yaml`, không ghi chéo tệp chia sẻ):
   - Đọc 100% ảnh scan trang chính + sách đáp án; viết `build/build.py` + `ui-gaps.md` (bảng đáp án đủ 100% câu + ghi chú Luật 13).
   - Tự chạy **Cổng 5A** (`C1–C4`, `C6–C8`):
     - `EBOOK_WORKSPACE=<dir> node --experimental-strip-types tools/ebook-pipeline/verify-chapter.ts --book N --unit unit-XX --strict-warnings` → `0 error, 0 warning`
     - `node tools/ebook-pipeline/strict-schema-guard.mjs <unit>.document.json` → `OK`, `replacedBlocks = []`
     - Sách in lời giảng bằng thứ tiếng khác ngôn ngữ học (Luật 14): `node --experimental-strip-types tools/ebook-pipeline/mark-explanations.mjs --write <unit>.document.json` → mã thoát 0; đoạn "cần người soát" phải được quyết, không bỏ qua
     - Giáo trình có phụ lục: `reconcile-appendix.ts --book N unit-XX` → `gapCount = 0`
3. **Review đối kháng độc lập (tối đa 2 vòng — không lặp vô tận):**
   - Dùng reviewer chỉ-đọc khác worker số hóa: **Codex `gpt-6.3-astra` mức `high`** (không `xhigh` để tránh cạn trần 5 giờ; dự phòng **Gemini 4 Helium `high`** nếu hết hạn mức).
   - **Vòng 1 (Exhaustive Single-Pass Audit):** bắt buộc `Inspection Log` (đọc đủ ảnh scan + đáp án + JSON/VI), chạy lại C1/C2 + **C5 (ma trận SSR 4 chế độ chống lộ đáp án + partial check + offline)**, phân loại chặt `[BLOCKER]` vs `[NIT]`. Không chặn vì `[NIT]`.
   - **Vòng 2 (Verification Only):** chỉ xác minh bản sửa các `[BLOCKER]` Vòng 1 và hồi quy `[BLOCKER]` mới; cấm mở rộng phạm vi hay thêm `[NIT]`. Nếu vẫn còn `[BLOCKER]` sau Vòng 2 → **dừng và hỏi chủ dự án**.

### Nhánh C — Sản xuất Artwork (EB15)
1. Lập **Style Bible + Cast Table** trước khi sinh ảnh.
2. Prompt tiếng Anh mô tả chính xác chi tiết phân biệt đúng/sai của câu hỏi (độ tuổi, hành động, đồ vật), luôn kèm `NO TEXT, NO LETTERS, NO NUMBERS, NO WATERMARK`.
3. Hậu xử lý WebP (2×, mục tiêu ≤ 60–160 KB), kiểm tự động bằng `tools/art-check/check_art.py`, rà soát contact sheet trên nền Sáng & Tối.

### Nhánh D — Triển khai & Kiểm định Cổng 5B (Supabase + R2 + Trình duyệt thật)
Luôn truyền `EBOOK_TARGET_PROJECT=<project-ref>` (và `EBOOK_SUPABASE_ENV` khi nhắm Staging) cùng tài khoản test sạch riêng biệt:

1. **Cài đặt sách lần đầu (Staging trước → Production sau):**
   - *Trên Staging (`EBOOK_SUPABASE_ENV` + `EBOOK_TARGET_PROJECT=<staging-ref>`):*
     1. Xác nhận `ebook_series` đã `published`, chạy `setup-book.mjs --book N --series-slug <slug> --dry-run` rồi chạy thật (sách ở trạng thái **`draft`**).
     2. Đẩy các chương (`deploy-chapter.mjs --dry-run` → `deploy-chapter.mjs`) và gắn audio (`upload-and-attach-audio.mjs`).
     3. Công bố sách **trên Staging** (`deploy-chapter.mjs --book N --publish-book`, thêm `--allow-partial-book` chỉ khi test pilot lẻ chương trên Staging) để kích hoạt `ebook_chapters.is_visible = true` theo trigger SQL.
     4. Dựng bản preview local cùng `EBOOK_SUPABASE_ENV` (`SERVE_PORT=4180 bash tools/ebook-pipeline/serve-branch.sh build && start`) nếu nhánh chưa gộp `main`, rồi chạy `verify-live.mjs`, `verify-interactions.mjs`, `grid-ebook.mjs`, `capture-pages.mjs` + `compose-compare.py`.
   - *Cổng 5C trên Production (`EBOOK_TARGET_PROJECT=<prod-ref>`):* chỉ sau khi Staging vượt 100% Cổng 5B mới lặp bước `setup-book` → đẩy đủ mọi chương & audio khi sách còn `draft` → chạy `deploy-chapter.mjs --book N --publish-book` cuối cùng để công bố ra người học.
2. **Cập nhật chương đã xuất bản (Update Flow):**
   - `deploy-chapter.mjs --book N --unit unit-XX --dry-run` → so khớp với bản DB đang chạy qua `compare-deploy-payload.mjs`.
   - Chạy trọn chuỗi Cổng 5B: `bash tools/ebook-pipeline/gate-chapter.sh --book N --chapters "1 2"` (mặc định `--strict-warnings`, chạy tuần tự `verify → deploy → audio → live → interactions`). Khi chạy `deploy-chapter.mjs` lẻ, truyền thêm `--expected-revision <uuid>` để chặn ghi đè đồng thời.
3. **Kiểm sạch cuối đợt (`C10`):**
   - Kiểm tra chỉ-đọc: `reset-progress.mjs --book N --check` (xác nhận 0 tiến độ bẩn và 0 dòng `user_ebook_answers` còn hiệu lực). Nếu cần dọn lại tài khoản test bẩn: chạy tường minh `reset-progress.mjs --book N --clear-answers`.
   - Kiểm tra `git status` trong `memox-learning` sạch hoàn toàn dữ liệu bản quyền.

---

## 4. Tự kiểm công cụ Pipeline (khi sửa `tools/ebook-pipeline/` hoặc `./schema`)

```bash
node tools/ebook-pipeline/test-all.mjs
```

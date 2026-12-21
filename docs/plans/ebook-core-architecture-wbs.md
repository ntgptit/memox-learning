# MemoX — WBS tái cấu trúc Core `@memox/ebook-templates` theo trình tự SDLC + Superpowers

Kế hoạch nâng cấp tầng **Core** của phân hệ Ebook áp dụng tường minh cho **toàn bộ kit** (`korean-general` Tập 1–6, `topik/topik-2-recipe` và `fallbackReadingKit`), giữ nguyên **100% API contract (`EbookRuntimeHost`, `./schema`) và 0% sửa dữ liệu đã phát hành trên Supabase**.

Quy trình tuân thủ chặt trình tự phát triển phần mềm **Design Doc → Plan → Test-First (TDD Red) → Implement (Green/Refactor) → Review & Verify**, điều phối bằng bộ skill **Superpowers**.

- **Bộ pattern đã chốt (2026-12-20):**
  1. **Abstract Factory (`EbookTemplateKit`):** gom trọn bộ họ UI + Strategy của một cuốn sách, cách ly 100% giữa các bộ sách (Composition over Inheritance, không dùng `class extends` ở tầng UI React).
  2. **Strategy (`kit.strategies`):** tách 5 miền hay biến thiên (`pageLayout`, `chart`, `question`, `writeSurface`, `audioTrigger`) ra khỏi Core; xóa sạch cờ `asideColumn`, `chartStyle` và CSS hack `:has(> div > ...)`.
  3. **Functional Builder gọn (`defineEbookKit` / `extendEbookKit`):** khóa bất biến và đảm bảo 100% kit khai báo đủ hợp đồng.
  4. **Grading Guard Chain (tầng domain thuần `grading.ts`):** chuỗi bảo vệ hành vi chấm bài thống nhất cho mọi dạng bài (`context → missing media → ungraded → unanswered → evaluate`); **không** dùng Chain of Responsibility ở tầng render JSX (giữ `switch` + `assertNever`).
- **Tác động tới 6 cuốn cũ (`korean-general/book-1..6`):**
  - Data DB: **0%** (không sửa, không tái xuất bản chương nào).
  - `volumes/korean-general/book-1..6/*`: **0 dòng sửa** (cả 6 cuốn dùng chung 1 kit duy nhất tại `series/korean-general/kit.tsx`).
  - `series/korean-general/kit.tsx`: khai báo tường minh `strategies: koreanGeneralStrategies` (~20–30 dòng), giữ nguyên 4 class CSS đang móc trong `series.css` (`.eb-notebook-surface`, `.eb-memo-card`, `.eb-glossary-surface`, `.eb-artifact-banner`).
- **Tài liệu nền:** [`docs/product/features/ebooks/architecture.md`](../product/features/ebooks/architecture.md) · [`docs/plans/ebook-wbs.md`](ebook-wbs.md) · [`docs/README.md`](../README.md).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng tươi) · ⛔ cổng chờ chủ dự án duyệt.
- **Priority:** `P0` đường găng lõi · `P1` mở rộng cho sách luyện thi & tương lai.
- **Cỡ:** `S` (≤ ½ ngày) · `M` (1–2 ngày) · `L` (3–5 ngày).
- **DoD chung cho mọi WP:** tuân thủ `AGENTS.md` (không comment `SC49` trong `apps/web/src`; chuỗi qua `t()`; tên tài liệu chuẩn `G1–G5`; giữ lazy chunk PWA theo volume; không tuyên bố xong nếu chưa chạy lệnh kiểm chứng tươi; e2e đang tắt).

---

## 1. Luồng điều phối SDLC × Superpowers

```text
Giai đoạn 1 — Thiết kế kiến trúc bằng tài liệu [superpowers:brainstorming]
  DOC-01 (Design Spec + ADR 0011) ──► Builder Check (subagent) ──► ⛔ CỔNG DUYỆT 1 (Chủ dự án)
                                                                          │
Giai đoạn 2 — Kế hoạch triển khai chi tiết [superpowers:writing-plans]    ▼
  PLAN-01 (Implementation Plan + Review Focus + bước TDD) ────────► ⛔ CỔNG DUYỆT 2 (Chọn Subagent/Native)
                                                                          │
Giai đoạn 3 — Viết Test trước [superpowers:test-driven-development]       ▼
  TEST-01 (Baseline XANH khóa 6 cuốn cũ + grading hiện tại)
     └──► TEST-02 (RED: Builder + Strategy Contracts + Guard + 6급 accent)
     └──► TEST-03 (RED: Grading Guard Chain)
     └──► TEST-04 (RED: 5 Strategy + kiểm 100% kit khai báo tường minh)
            │  (Iron Law: 100% test mới phải FAIL đúng lý do trước khi viết 1 dòng code sản phẩm)
            ▼
Giai đoạn 4 — Triển khai TDD Red → Green → Refactor [subagent-driven-development | executing-plans]
  IMPL-01 (defineEbookKit + core/strategies + Grading Guard Chain + quaternary)
     ├──► IMPL-02 (PageLayoutStrategy + PageFrame vật lý sách) ───┐
     ├──► IMPL-03 (ChartRenderStrategy + tách chart-block.tsx) ───┤
     ├──► IMPL-04 (QuestionPresentationStrategy + tách exercise) ─┼──► IMPL-07 (Apply cho 100% kit:
     ├──► IMPL-05 (WriteSurfaceStrategy + 원고지 IME-safe) ────────┤     korean-general + fallback +
     └──► IMPL-06 (AudioTriggerStrategy + Webfont lazy contract) ─┘     topik/topik-2-recipe P0–P2)
                                                                          │
Giai đoạn 5 — Review độc lập & Kiểm chứng [requesting-code-review + verification-before-completion]
  VER-01 (Vitest + Guard + Grid 8 px Sách 1–6 & TOPIK + Bundle) ──► VER-02 (Code Review) ──► VER-03 (pnpm gate)
```

---

## 2. Phân rã Work Packages theo đúng trình tự SDLC

### Giai đoạn 1 — Thiết kế kiến trúc bằng tài liệu (`WBS-EBK-CORE-DOC`)

*Skill điều phối:* `superpowers:brainstorming` (**Hard Gate:** không viết bất kỳ dòng code sản phẩm hay test nào trước khi tài liệu thiết kế được chủ dự án duyệt).

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Skill Superpowers | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EBK-CORE-DOC-01` | **Soạn tài liệu thiết kế kiến trúc Core v2 & ADR 0011** | — | M | P0 | `brainstorming` | Tạo 2 tài liệu đúng chuẩn `G1–G4` của `docs/README.md`: (1) `docs/architecture/ebook-core-strategy-design.md` — mục tiêu, non-goals, phương án so sánh (OOP class vs SOLID Interface/Composition), sơ đồ kiến trúc đầy đủ, chữ ký chi tiết của `defineEbookKit`/`extendEbookKit`, 5 Strategy interface, Grading Guard Chain, hợp đồng Webfont lazy và ma trận tác động 0% DB cho Tập 1–6; (2) `docs/architecture/decisions/0011-ebook-core-factory-and-strategy.md` — chốt quyết định kiến trúc lâu dài. Qua `node scripts/check-structure.mjs`. | ✅ 2026-12-20 |
| `WBS-EBK-CORE-DOC-02` | **Builder Check độc lập & Chốt cổng duyệt Thiết kế** | `DOC-01` | S | P0 | `brainstorming` (builder check) | Dispatch subagent đọc thiết kế với góc nhìn người triển khai mới để bắt điểm mơ hồ/thiếu hợp đồng; xử lý triệt để các câu hỏi kỹ thuật, cập nhật tài liệu, rồi trình chủ dự án duyệt. **Chỉ mở khóa Giai đoạn 2 sau khi chủ dự án xác nhận ĐẠT.** | ✅ 2026-12-20 (chủ dự án duyệt triển khai) |

---

### Giai đoạn 2 — Kế hoạch triển khai chi tiết (`WBS-EBK-CORE-PLAN`)

*Skill điều phối:* `superpowers:writing-plans`.

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Skill Superpowers | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EBK-CORE-PLAN-01` | **Viết Implementation Plan chi tiết từng task & Review Focus** | `DOC-02` | S | P0 | `writing-plans` | Tạo `docs/plans/2026-12-20-ebook-core-strategy-plan.md` (lưu đúng `docs/plans/` theo luật `G3`): bản đồ file tạo/sửa (mỗi file ≤ 300 dòng), `Consumes`/`Produces` từng task, mục **Review Focus** liệt kê 5 failure mode dễ lọt nhất (IME tiếng Hàn trên 원고지, mất `.eb-notebook-surface` của Tập 1–6, thiếu media bị chấm sai, webfont lọt precache chung, vỡ lưới 2×2 ở 1440/360 px) gắn trực tiếp về test của task sở hữu. Tự rà soát 5 bước Self-Review rồi chốt chế độ chạy (`subagent-driven-development` vs `executing-plans`) với chủ dự án. | ✅ 2026-12-20 |

---

### Giai đoạn 3 — Viết Test trước (`WBS-EBK-CORE-TEST`, TDD Red Phase)

*Skill điều phối:* `superpowers:test-driven-development` (**Iron Law:** không viết dòng code sản phẩm nào trước khi test định nghĩa hành vi tương ứng tồn tại và chạy **FAIL đúng lý do**).

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Skill Superpowers | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EBK-CORE-TEST-01` | **Viết bộ Regression Baseline (XANH) khóa Tập 1–6 & `fallbackReadingKit`** | `PLAN-01` | M | P0 | `test-driven-development` | Tạo `packages/ebook-templates/tests/core-regression-baseline.test.tsx`: khóa hành vi, ARIA, `data-*` attributes và các class CSS cốt lõi (`.eb-notebook-surface`, `.eb-memo-card`, `.eb-glossary-surface`, `.eb-artifact-banner`) trên các fixture đại diện Tập 1–6 (gồm `right-col` Tập 2–3, biểu đồ Tập 4–6, bài viết notebook, audio capsule) và `fallbackReadingKit`. Chạy vitest xác nhận **100% XANH** trên code hiện tại. | ✅ 2026-12-20 (`5c18c6d5f`) |
| `WBS-EBK-CORE-TEST-02` | **Viết Test ĐỎ cho Builder, Strategy Contracts, Guard & Accent `quaternary`** | `TEST-01` | S | P0 | `test-driven-development` | Tạo `tests/core-kit-builder.test.tsx` (kiểm `defineEbookKit`, `extendEbookKit`, immutability, đủ 5 strategy, 100% kit trong `VOLUME_REGISTRY` + `fallbackReadingKit` khai báo tường minh `strategies`), thêm case `quaternary` accent (6급) và cập nhật test cho `architecture-guard.test.ts` (cấm `core/strategies/` import `series/` hoặc `volumes/`, cấm cờ `asideColumn`/`chartStyle`, cấm CSS `:has(> div > ...)` trong volume). Chạy vitest xác nhận **FAIL đúng lý do** (module/hợp đồng chưa có). | ✅ 2026-12-20 (`950a1dba0`, `6ac7f0942`) |
| `WBS-EBK-CORE-TEST-03` | **Viết Test ĐỎ cho Grading Guard Chain** | `TEST-01` | S | P0 | `test-driven-development` | Tạo `tests/grading-guard-chain.test.ts`: kiểm chuỗi ưu tiên cứng `context → missing media (unavailable_media) → ungraded/open (draft) → unanswered → evaluate` đồng nhất trên cả 5 dạng bài (`fill`, `choice`, `match`, `order`, `table`), kể cả trường hợp câu vừa trả lời sai vừa thiếu media (bắt buộc trả `unavailable_media`, không chấm sai). Chạy vitest xác nhận **FAIL đúng lý do**. | ✅ 2026-12-20 (`950a1dba0`) |
| `WBS-EBK-CORE-TEST-04` | **Viết Test ĐỎ cho 5 Strategy (Layout, Chart, Question, Write/원고지, Audio/Font)** | `TEST-02` | M | P0 | `test-driven-development` | Tạo bộ test hành vi cho từng strategy (`tests/core-strategies-layout-chart.test.tsx`, `tests/core-strategies-exercise.test.tsx`, `tests/topik-recipe-strategies.test.tsx`): Layout (`stackedPageLayout` vs `splitAsidePageLayout` 1 cột `해설` liền mạch), Chart (`screenChartStrategy` vs `printChartStrategy`), Question (`textbookQuestionStrategy` vs `examPaperQuestionStrategy`), Write (`notebookWriteStrategy` vs `wongojiWriteStrategy` 20 ô/dòng IME-safe), Audio (`capsuleAudioStrategy` vs `headphoneAudioStrategy` ≥ 44 px). Chạy vitest xác nhận **FAIL đúng lý do**. | ✅ 2026-12-20 (`4ac34d7a0`, `3a0fbb4ed`, `6ac7f0942`) |

---

### Giai đoạn 4 — Triển khai theo TDD Red → Green → Refactor (`WBS-EBK-CORE-IMPL`)

*Skill điều phối:* `superpowers:subagent-driven-development` (khuyên dùng: mỗi task có subagent implement + subagent review riêng trước khi chuyển task) hoặc `superpowers:executing-plans`.

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Skill Superpowers | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EBK-CORE-IMPL-01` | **Triển khai `defineEbookKit`, `core/strategies/`, `quaternary` & Grading Guard Chain** | `TEST-02`, `TEST-03` | M | P0 | `test-driven-development` | Cài `core/kit/builder.ts`, `core/strategies/contracts.ts`, `core/strategies/defaults.tsx`, mở rộng `EbookTemplateKit` & `useKit()`, bổ sung accent `quaternary` trong `./schema`, tái cấu trúc `core/schema/grading.ts` qua Grading Guard Chain chung. Làm XANH toàn bộ `TEST-02`, `TEST-03` và giữ nguyên XANH `TEST-01`. | ✅ 2026-12-20 (`950a1dba0`) |
| `WBS-EBK-CORE-IMPL-02` | **Triển khai `PageLayoutStrategy` & nâng cấp `PageFrame` vật lý sách** | `IMPL-01`, `TEST-04` | M | P0 | `test-driven-development` | Chuyển `ebook-chapter-renderer.tsx` sang `strategies.pageLayout.Render(...)`; cung cấp `stackedPageLayout` và `createSplitAsidePageLayout` (72:28, gộp 1 cột `해설` liền mạch); mở rộng `PageFrame` hỗ trợ `pageIndex`/`pageCount` cùng `side`/`runningText`; gỡ bỏ cờ `asideColumn`. Toàn bộ suite XANH. | ✅ 2026-12-20 (`4ac34d7a0`, `6ac7f0942`) |
| `WBS-EBK-CORE-IMPL-03` | **Triển khai `ChartRenderStrategy` & tách nhỏ `chart-block.tsx`** | `IMPL-01`, `TEST-04` | M | P0 | `test-driven-development` | Tách `chart-block.tsx` (502 → 120 dòng) thành Headless `ChartBlockView` + `chart-svg.tsx` + `chart-legend.tsx` + `screenChartStrategy` + `printChartStrategy` (mỗi file ≤ 300 dòng), gỡ cờ `chartStyle` và `usePrintCharts()`. Toàn bộ test biểu đồ XANH 100%. | ✅ 2026-12-20 (`4ac34d7a0`, `6ac7f0942`) |
| `WBS-EBK-CORE-IMPL-04` | **Triển khai `QuestionPresentationStrategy` & tách nhỏ `exercise-blocks.tsx`** | `IMPL-01`, `TEST-04` | L | P0 | `test-driven-development` | Tách `exercise-blocks.tsx` (1.213 → 73 dòng) theo dạng bài (`fill`, `fill-dialogue`, `fill-segments`, `choice`, `match`, `order`, `write`, `session`, mỗi file ≤ 300 dòng). Tách phần trình bày câu hỏi/lựa chọn sang `textbookQuestionStrategy` và `examPaperQuestionStrategy`. Toàn bộ test bài tập XANH. | ✅ 2026-12-20 (`3a0fbb4ed`, `6ac7f0942`) |
| `WBS-EBK-CORE-IMPL-05` | **Triển khai `WriteSurfaceStrategy` (`notebook` + `wongoji`)** | `IMPL-01`, `TEST-04` | M | P1 | `test-driven-development` | Chuyển nhánh `exercise-write` sang `strategies.writeSurface` (`Container`, `Input`, `countChars`); `notebookWriteStrategy` giữ nguyên `.eb-notebook-surface` cho Tập 1–6; triển khai `wongojiWriteStrategy` dùng `<textarea>` thật (IME-safe) kết hợp lưới 20 ô/dòng chuẩn bản in. Toàn bộ test viết XANH. | ✅ 2026-12-20 (`3a0fbb4ed`, `6ac7f0942`) |
| `WBS-EBK-CORE-IMPL-06` | **Triển khai `AudioTriggerStrategy` & Hợp đồng Webfont lazy** | `IMPL-01`, `TEST-04` | S | P1 | `test-driven-development` | Chuyển `audio-trigger.tsx` sang `strategies.audioTrigger.Render(...)` (`capsuleAudioStrategy` + `headphoneAudioStrategy` ≥ 44 px). Nạp webfont `@fontsource/noto-serif-kr` lazy trong chunk của volume `topik/topik-2-recipe`, tách khỏi precache Workbox chung (`OPTIONAL_FONT_FILES`, `ebook-vol-font-noto-serif-kr`) và nâng `interface-fonts` `maxEntries: 160`; sửa thứ tự stack font Latin/Việt (`Be Vietnam Pro`) trước CJK. | ✅ 2026-12-20 (`3a0fbb4ed`, `6ac7f0942`) |
| `WBS-EBK-CORE-IMPL-07` | **Apply tường minh cho toàn bộ kit (`korean-general`, `fallback`, `topik-2-recipe`)** | `IMPL-02..06` | M | P0 | `test-driven-development` | 1. **`series/korean-general/kit.tsx`:** chuyển sang `defineEbookKit` + `textbookStrategies` (áp cho cả 6 cuốn `book-1..6`, 0 dòng sửa ở `book-1..6/*`, 0% sửa data DB). 2. **`fallbackReadingKit`:** `defineEbookKit` + `readingStrategies`. 3. **`volumes/topik/topik-2-recipe/`:** chuyển sang `defineEbookKit` + 5 strategy riêng, xóa sạch CSS hack `:has(> div`, nâng cấp bản in P0/P1/P2 và thêm màu 6급 `quaternary`. 4. Bật cứng 4 rule guard mới của `architecture-guard.test.ts` (45/45 file, 700/700 test PASS). | ✅ 2026-12-20 (`6ac7f0942`) |

---

### Giai đoạn 5 — Review độc lập & Kiểm chứng trước hoàn thành (`WBS-EBK-CORE-VER`)

*Skill điều phối:* `superpowers:requesting-code-review` → `superpowers:verification-before-completion` → `superpowers:finishing-a-development-branch`.

| ID | Tên task | Phụ thuộc | Cỡ | Priority | Skill Superpowers | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EBK-CORE-VER-01` | **Kiểm chứng đa chiều: Vitest + Bundle PWA + `check-structure`** | `IMPL-07` | M | P0 | `verification-before-completion` | Toàn bộ 47 file test (707 test) `@memox/ebook-templates` + `apps/web` + `check-structure` PASS; `apps/web` build xác nhận `ebook-vol-font-noto-serif-kr` tách chunk riêng và `sw.js` precache chứa 0 file `noto-serif-kr` / `ebook-vol-*`. | ✅ 2026-12-20 |
| `WBS-EBK-CORE-VER-02` | **Code Review đối kháng (Codex qua Orca) & Cập nhật tài liệu** | `VER-01` | S | P0 | `requesting-code-review` | Worker Codex (`task_95d0d6dfc885`) review đối kháng diff `4c7ebf400..2911c1106` phát hiện 0 Critical, 6 Important, 6 Minor; đã khóa test RED và sửa triệt để toàn bộ 6/6 Important + các Minor chính (vòng ESM `chart-screen`/`chart-print`, chấm thiếu media cho `materialBlockIds` & `exercise-set`, `ItemMaterials` ở `binary-compact`, tách `<button>` khỏi `region[tabIndex=0]` kèm `aria-describedby`, logic nối cột `해설` theo từng note, `ExamPill` `subtitle`, grapheme 원고지, regex điểm, icon audio không số, font sans cho dòng dịch). Cập nhật `architecture.md` và ADR 0011. | ✅ 2026-12-20 |
| `WBS-EBK-CORE-VER-03` | **Cổng trước merge (`pnpm gate`) & Hoàn tất nhánh** | `VER-02` | S | P0 | `verification-before-completion`, `finishing-a-development-branch` | Chạy `pnpm gate --base origin/main` = PASS 100% (ghi rõ e2e đang tắt); trình báo cáo đầy đủ bằng chứng + ảnh so sánh cho chủ dự án duyệt trước khi mở PR / merge. | ⛔ |

---

## 3. Ràng buộc chất lượng bắt buộc ở mọi bước

| Quy tắc | Cách khóa tự động |
|---|---|
| **Không viết code trước test (TDD Iron Law)** | Mọi WP trong Giai đoạn 4 chỉ bắt đầu khi test tương ứng ở Giai đoạn 3 đã chạy **FAIL đúng lý do** |
| **0% sửa Data DB của Tập 1–6** | Schema `./schema` chỉ mở rộng tương thích ngược (thêm giá trị accent `quaternary`); giữ nguyên `blockId`, `itemId`, `exerciseVersion`, `translationKey` |
| **100% kit dùng chung kiến trúc** | Test trong `TEST-02` duyệt `listRegisteredVolumes()` + `fallbackReadingKit` xác nhận mọi kit đều qua `defineEbookKit` và khai báo tường minh đủ 5 strategy |
| **Không phình file Core** | Mọi file mới hoặc được tách trong `core/blocks/` và `core/strategies/` ≤ 300 dòng |
| **Không tăng tải đầu PWA** | Webfont của volume nạp động trong chunk riêng, loại khỏi `globPatterns` của Workbox |

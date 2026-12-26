# Ebook — Kiến trúc 4 cấp, Tích hợp MemoX & Hợp đồng PWA

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Xem trước: [Tầm nhìn & Phương án](vision-and-approaches.md) · Xem tiếp: [Schema nội dung](content-schema.md) · [Sổ tay Thiết kế Sách](book-design-guide.md).

## 1. Sơ đồ tổng thể

```mermaid
flowchart TD
  subgraph APP["apps/web/src/features/ebooks/ (6 thư mục phẳng đúng luật MemoX)"]
    SCREENS["screens/: Kệ sách · Chi tiết · Trình đọc · Admin"]
    HOOKS["hooks/: Đồng bộ PowerSync · Lưu bài làm · Audio · Đẩy từ SRS"]
    DATA["data/: SQLite PowerSync · RPC Admin · Batch Media Resolver"]
    ADAPTER["ui/: Control Adapter (shadcn) · ConfirmDialog (reset/xóa)"]
  end

  subgraph HOST["Cổng giao tiếp 1 chiều"]
    BRIDGE["EbookRuntimeHost (i18n · controls · mediaUrl · translations · answers · audio · SRS)"]
  end

  subgraph PKG["packages/ebook-templates/src/ (@memox/ebook-templates)"]
    SCHEMA["./schema: Content Schema (Zod, TS thuần không React) + registry validator custom thuần"]
    CORE["./renderer: Core Blocks · Behaviors · coreKit + optionalCapabilities + strategies · defineEbookKit · Fallback Reading Kit"]
    REG["./registry: src/volumes/registry.ts (Nạp động qua host/import() theo templateKey)"]
    SER["src/series/<series-id>/ (có từ tập đầu; khung chung: index.ts · schema.ts · kit.tsx · fonts.ts · model/ · ui/ · strategies/ · blocks/ · styles/ · fonts/)"]
    VOL1["src/volumes/<series>/<vol-1a>/ (index.ts · manifest.ts · styles/palette.css)"]
    VOL2["src/volumes/<series>/<vol-2a>/ (index.ts · manifest.ts · styles/palette.css)"]
  end

  subgraph BACKEND["Hạ tầng MemoX"]
    DB["Supabase PostgreSQL + PowerSync Streams (ebook_catalogue · ebook_content · user_ebook_data)"]
    R2["Cloudflare R2 + Edge Function media (Artwork raster · Audio)"]
  end

  SCREENS --> HOOKS --> DATA
  SCREENS --> ADAPTER
  DATA --> DB
  DATA --> R2
  HOOKS --> BRIDGE
  ADAPTER --> BRIDGE
  BRIDGE --> CORE
  BRIDGE -. "nạp động" .-> REG
  CORE --> SCHEMA
  REG -. "chunk riêng (loại khỏi precache chung)" .-> VOL1
  REG -. "chunk riêng (loại khỏi precache chung)" .-> VOL2
  VOL1 -. "composition" .-> SER
  VOL2 -. "composition" .-> SER
```

---

## 2. Phân tầng 4 cấp: `Core → Series → Volume → Chapter` (EB3)

### Cấp 1 — `Core` (Viết một lần, dùng chung toàn bộ sách)
- **Subpath `./schema` (TypeScript thuần, không React):** Zod schema, pure migrator theo `schemaVersion`, validator thuần cho `custom-blocks`, định nghĩa kiểu trang/khối/bài tập và hàm chấm điểm thuần. Dùng chung được ở web app, màn nhập Admin và công cụ kiểm định CLI.
- **Kit Contract (`core/kit/contract.ts`) & Functional Builder (`core/kit/builder.ts`) — tách 3 nhóm rõ ràng (xem [ADR 0011](../../../architecture/decisions/0011-ebook-core-factory-and-strategy.md) và [`ebook-core-strategy-design.md`](../../../architecture/ebook-core-strategy-design.md)):**
  - **`coreKit` (bắt buộc mọi tập phải triển khai):** những mảnh nền mà cuốn sách nào cũng có (`PageFrame`, `ChapterHeader`, `SectionHeading`, `ExampleFrame`, `DialogueItem`, `VocabChip`, `AnswerLine`, `ItemNumber`, `NoteCallout`, `IllustrationFrame`).
  - **`optionalCapabilities` (tùy chọn theo năng lực):** các primitive chỉ xuất hiện ở một số thể loại sách (ví dụ `WritingGridCell`, `WordBank`, `CueTable`, `MatchConnector`, `LabeledDiagramOverlay`). Tách nhóm tùy chọn giúp **thêm một dạng bài mới không buộc phải sửa toàn bộ các tập cũ đã xuất bản**; nếu tập không cung cấp capability đó thì Core rơi về triển khai mặc định sạch của capability.
  - **`strategies` (bắt buộc khai báo tường minh trên 100% kit qua `defineEbookKit` / `extendEbookKit`):** 5 Strategy độc lập (`pageLayout`, `chart`, `question`, `writeSurface`, `audioTrigger`) thay thế hoàn toàn cờ đặc thù sách (`asideColumn`, `chartStyle`) và CSS hack `:has(> div > ...)`. Bộ mặc định nằm ở `core/strategies/` (`stackedPageLayout`, `screenChartStrategy`, `textbookQuestionStrategy`, `notebookWriteStrategy`, `capsuleAudioStrategy`); sách luyện thi có thể cắm strategy riêng (`createSplitAsidePageLayout`, `printChartStrategy`, `examPaperQuestionStrategy`, `wongojiWriteStrategy`, `headphoneAudioStrategy`) mà không đụng Core hay Tập 1–6.
- **Grading Guard Chain (`core/schema/grading.ts`):** chuỗi bảo vệ thuần chạy theo thứ tự bất biến `context → missing media (unavailable_media) → ungraded (draft/omit) → unanswered → evaluate` cho mọi dạng bài tập, ngăn tuyệt đối việc chấm sai khi thiếu tài nguyên ngoại tuyến.
- **Study-Guide Annotations (`core/study-guide/`):** hệ thống hướng dẫn giải đề song song không tạo vòng import (`StudyGuideProvider`, `EvidenceOverlay` vẽ 3 dạng cung Bézier + ngoặc gộp trên Desktop và chip dẫn chứng trên Mobile `< 640px`), hỗ trợ `worked-example` vs `after-check` fail-closed theo từng khối/tài liệu/chủ sở hữu lời giải (đặc tả chi tiết tại [`ebook-study-guide-annotations-design.md`](../../../architecture/ebook-study-guide-annotations-design.md)).
- **Core Blocks (`core/blocks/`):** Mỗi loại khối chuẩn viết một lần, ghép primitive qua `useKit()` và dùng hook từ `core/behaviors/`. Block không tự vẽ màu, viền hay mũi tên cứng.
- **Behaviors (`core/behaviors/`):** Logic tương tác & chấm bài thuần (chuẩn hóa đáp án, nhiều đáp án đúng, nối cặp, trắc nghiệm, quản lý trạng thái câu/audio) — nhận cổng lưu bền vững từ `EbookRuntimeHost`.
- **Fallback Reading Kit (`core/kit/reading/`):** Bộ hiển thị tối giản, độ tương phản cao, nằm trong bundle lõi để phục vụ 2 mục đích: (1) chế độ đọc tập trung/chữ lớn/dark mode, và (2) **bản dự phòng khi mất mạng mà chunk của tập sách chưa kịp tải về máy**.

### Cấp 2 — `Series` (Cấp bộ sách — nơi đặt mọi hình vẽ của bộ)
- Chứa mọi primitive, khung trang, component, CSS vẽ hình, phông và `custom-blocks` của bộ.
- **Bộ có `src/series/<series-id>/` ngay từ tập đầu tiên** (chủ dự án 2026-12-26; thay quy tắc cũ "Tập 1 viết độc lập, chưa tạo `src/series/`"): một cuốn dựng từ cuốn đã có phải tìm thấy hình vẽ ở series, không phải gỡ nó ra khỏi tập cũ.
- **Mỗi tập chỉ là bảng màu, kể cả tập đầu tiên và duy nhất ([ADR-0014](../../../architecture/decisions/0014-ebook-series-conformance.md), chủ dự án 2026-12-26, thay câu "rút phần thật sự dùng chung" và cách ghép `{ ...seriesKit, DialogueItem: Vol2DialogueItem }` trước đây).** Mọi component, CSS vẽ hình và phông của bộ nằm ở series và phục vụ mọi tập; tập khác nhau bằng token, bằng `appearance` trong dữ liệu, hoặc bằng lựa chọn có tên mà `index.ts` của tập truyền cho hàm dựng kit của series. Series không nhắm riêng một tập (CSS chỉ chọn `[data-book^="<series>/"]`, code không nêu khoá của một tập). Không dùng kế thừa class.

- **Mọi bộ cùng một khung thư mục ([ADR-0015](../../../architecture/decisions/0015-ebook-series-skeleton.md), chủ dự án 2026-12-26).** Biết một bộ là biết mọi bộ: file cùng vai trò mang cùng tên, ở cùng chỗ.

  | Mục của `src/series/<bộ>/` | Chứa | Được import (trong bộ) |
  |---|---|---|
  | `index.ts` | **cửa cho `index.ts` của tập**: nạp `fonts.ts` và `styles/series.css`, export `<bộ>SeriesKit` (hoặc `create<Bộ>SeriesKit`) và `<bộ>SeriesCustomBlockRenderers`; không định nghĩa gì | `fonts.ts`, `styles/series.css`, `kit.tsx`, `blocks/renderers.ts` |
  | `schema.ts` | **cửa cho `manifest.ts` của tập**: import mọi `blocks/*.schema.ts`; chỉ có khi bộ có custom block; không React | `blocks/*.schema.ts` |
  | `kit.tsx` | nơi duy nhất gọi `defineEbookKit`/`extendEbookKit` | `model/`, `ui/`, `strategies/`, `blocks/` |
  | `fonts.ts` | nơi duy nhất import gói phông và CSS `@font-face` | `styles/` |
  | `model/` | file `.ts` thuần: hằng, bảng tra, hàm thuần; không React | `model/` |
  | `ui/` | file `.tsx`: component vẽ cho các ô của kit | `ui/`, `model/` |
  | `strategies/` | `<ô>-strategy.ts(x)`, `<ô>` là tên ô trong `EbookStrategies` của Core viết kebab-case | `strategies/`, `ui/`, `model/` |
  | `blocks/` | mỗi custom block một cặp `<tên>.tsx` + `<tên>.schema.ts`; `renderers.ts` là bảng renderer của bộ | `blocks/`, `ui/`, `model/` |
  | `styles/` | file `.css`; `series.css` là file vào, các file khác nối bằng `@import './tên.css'` | — |
  | `fonts/` | tệp phông và giấy phép | — |

  `index.ts` của tập import từ bộ đúng một file (`src/series/<bộ>/index.ts`) và import nó trước `./styles/palette.css`; `manifest.ts` chỉ import `src/series/<bộ>/schema.ts`; `registry.ts` không import file nào của bộ. Bộ mẫu: `korean-general` và `topik`. `sejong` và `korean-grammar-in-use` chưa chuyển, nợ có đếm trong baseline và chỉ được giảm. Máy kiểm: bốn luật `series-layout`, `series-door`, `series-layers`, `series-names` của lệnh guard của package (`pnpm --filter @memox/ebook-templates run guard`, trong `lint`; [ADR-0016](../../../architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md)).

### Cấp 3 — `Volume` (Cấp từng tập — plugin độc lập theo `templateKey`)
Mỗi tập đăng ký trong `src/volumes/registry.ts` với khóa có namespace bất biến theo ấn bản `templateKey = "<series>/<volume>[@<edition>]"` và khai báo metadata tương thích:
- `templateKey`, `templateVersion` (số nguyên; Studio ghi đúng số này vào `min_template_version` của revision khi xuất bản; phải tăng cả khi chỉ tăng `payloadVersion` của `custom-block` hoặc thêm giá trị cho một trường đóng, xem [`content-schema.md`](content-schema.md) §3.1), `kitVersion`, `supportedSchemaVersions`, `supportedBlockKinds`, `modes`, `sheetPageKinds?`.
- **Mọi tập, kể cả tập đầu tiên của một bộ:** thư mục của tập chỉ có `index.ts`, `manifest.ts`, `styles/palette.css` (chỉ gán token); các mục 2–5 dưới đây đặt ở `src/series/<series>/`. Máy kiểm: lệnh guard của package; tập đặt `kit:` bằng đúng kit import từ cửa của bộ, không ghép lại (`volume-kit-from-door`); vi phạm cũ và ngoại lệ (phải có ADR) ghi ở `packages/ebook-templates/series-conformance.json`. Chỉ còn bộ Korean Grammar in Use giữ file kit trong tập (nợ có đếm trong baseline, chỉ được giảm).
- **Thành phần của một tập (mục 1 ở `src/volumes/<series>/<volume>/`) và của bộ (mục 2–5 ở `src/series/<series>/`):**
  1. `styles/palette.css`: màu trích từ PDF, **bắt buộc scope dưới `[data-book="<templateKey>"]`**; tên `@keyframes` và `@font-face` có tiền tố theo `templateKey`; mọi `id` bên trong `<svg>` (`<defs>`, `<pattern>`, `<clipPath>`) **bắt buộc có tiền tố theo từng instance (`useId()`)** để mở 2 preview cùng một `templateKey` cũng không đụng ID.
  2. `model/`: thông số đo/chuẩn hóa, bảng tra và hàm thuần của bộ.
  3. `kit.tsx` cùng `ui/` và `strategies/`: triển khai đủ `coreKit` + các `optionalCapabilities` mà bộ dùng theo chuẩn Mức 1.5.
  4. `blocks/` cùng cửa `schema.ts` (**hợp đồng bắt buộc**): mỗi khối đặc thù phải có `customTypeId` (dạng `<series>/<volume>:<name>`), `payloadVersion`, **validator Zod thuần nạp qua registry thuần theo nhu cầu trong `./schema` (tránh `Core` import tĩnh `Volume`)**, quy tắc chấm (nếu là bài tập), **bản hiển thị `reading` dự phòng** và **văn bản dự phòng (`fallbackText`) trong JSON** để `Core` tự hiển thị an toàn ngay cả khi thiếu chunk của tập. Nếu sau này nâng một `custom-block` lên `Series` hoặc `Core`, phải giữ tương thích khóa dữ liệu/bài làm cũ (hoặc cung cấp migrator).
  5. Trang luyện viết *(tùy chọn Giai đoạn 2 — Mức 1, chưa có code)*: renderer đọc từ `sheetLayoutProfile` (chi tiết ở [`content-schema.md`](content-schema.md) §5). Khung của ADR-0015 chưa có mục riêng cho phần này: thông số đặt ở `model/`, component ở `ui/`; cần một mục `sheet/` thì sửa ADR-0015 trước khi viết code.

- **Tương thích phiên bản app:** Khi dữ liệu từ server có `schemaVersion` hoặc `templateKey` chưa tồn tại trong phiên bản app hiện tại, trình đọc phải thông báo cần cập nhật ứng dụng (hoặc rơi về `Fallback Reading Kit` nếu schema đọc được cơ bản), **không crash và không xóa dữ liệu bài làm cục bộ**. Khối có `kind` lạ thành khối giữ chỗ hiện `fallbackText`; kit trên máy có `templateVersion` nhỏ hơn `min_template_version` của revision thì trình đọc chỉ mở chế độ `reading` (luật đầy đủ: [`content-schema.md`](content-schema.md) §3.1).

### Cấp 4 — `Chapter` (Cấp chương — thuần dữ liệu có revision bất biến)
Chi tiết cấu trúc dữ liệu và revision bất biến nằm tại [`content-schema.md`](content-schema.md).

---

## 3. Tích hợp sạch vào MemoX & Đường build Chặng 0 (EB4, EB10)

### 3.1 Ranh giới hai vùng mã nguồn

| Vùng | Đường dẫn | Quy tắc kiểm tra | Trách nhiệm |
|---|---|---|---|
| **Nghiệp vụ Ebook** | `apps/web/src/features/ebooks/` | **100% tuân thủ** `check-structure.mjs` (6 thư mục phẳng, ≤ 300 dòng/file) và `check-ui.mjs` (`SC1–SC49`). | Kệ sách, tìm kiếm, thư viện, màn đọc (thanh điều khiển, mục lục, nhảy trang, cỡ chữ, `ConfirmDialog` xác nhận đặt lại bài làm), đồng bộ PowerSync, lưu bài làm, đẩy từ SRS, khu Admin. |
| **Kho Template sách** | `packages/ebook-templates/` (`@memox/ebook-templates`) | **Bộ kiểm tra kiến trúc & đồ thị phụ thuộc riêng** (nối vào `scripts/gate.mjs`). | `Core` (`./schema`, `./renderer`), `./registry`, `series/`, `volumes/` và `fixtures` tự viết. |

### 3.2 Thiết lập kỹ thuật cho Workspace Package ngay Chặng 0
- **Cây thư mục thống nhất:** đặt toàn bộ mã nguồn dưới `packages/ebook-templates/src/{core,series,volumes}/`; mọi `fixtures/` và test đặt **ngoài** `src/` (ví dụ `packages/ebook-templates/fixtures/` và `packages/ebook-templates/tests/`) để không bao giờ lọt vào đường quét `@source` Tailwind v4 hay bundle sản phẩm.
- **Workspace & Xuất source (`pnpm-workspace.yaml`):** thêm `packages/*` vào `pnpm-workspace.yaml`. `@memox/ebook-templates` xuất thẳng source TS/TSX qua `exports` (`./schema`, `./renderer`, `./registry`), `apps/web` phụ thuộc qua `workspace:*`, `react`/`react-dom` là `peerDependencies`. Package có `tsconfig.json`, `typecheck` và `vitest` riêng (nếu về sau chuyển sang xuất `dist` thì phải bật declarations + bước build trước web trong cả dev và gate).
- **Tailwind CSS v4:** `apps/web/src/index.css` đang dùng `@import "tailwindcss" source(".");`. Nếu `@memox/ebook-templates` dùng utility Tailwind v4 (ở `Fallback Reading Kit` hoặc `crafted`), bắt buộc thêm `@source "../../../packages/ebook-templates/src";` kèm test khóa một utility chỉ xuất hiện trong package, và đo kích thước CSS chung phát sinh. CSS riêng từng tập (`palette.css`, `sheet.css`) import trực tiếp bên trong chunk của tập đó.
- **Gate & Unit test theo diff (`scripts/gate.mjs`, `scripts/unit-affected.mjs`):** bổ sung vùng `ebook-templates` để mọi diff trong `packages/ebook-templates/`, cấu hình chung hoặc `pnpm gate --all` đều chạy typecheck, lint/guard, unit test riêng của package, test tích hợp host và build/kiểm bundle web. Thêm unit test cho chính kế hoạch chọn bước của `gate.mjs` (đổi palette, đổi contract, xóa volume).
- **Kiểm đồ thị phụ thuộc (bổ sung cho `architecture-guard`):** quét cả `import` tĩnh, `import()` động, đường tương đối và re-export để chặn:
  - `Core` import tĩnh `registry` hoặc bất kỳ `Volume` nào,
  - `Series` import ngược `Volume`,
  - Import chéo giữa các `Series` hoặc giữa các `Volume`,
  - Package import ngược `apps/web`, Supabase, PowerSync hoặc TanStack Router,
  - `./schema` import React,
  - Chuỗi UI cứng chưa qua `t()`, CSS thiếu scope `[data-book=...]`, hoặc `fixtures` lọt vào bundle production.
- **Kiểm tập theo bộ (`series-conformance`, ADR-0014), áp cho mọi bộ từ tập đầu tiên:** sáu luật `volume-files`, `volume-css-tokens-only`, `volume-imports`, `volume-token-table`, `naming-prefix`, `series-targets-one-volume` luật chỗ đặt file (`layout`, không baseline, không ngoại lệ), và hai luật so với `main`: bộ mới phải có dòng `classPrefix` trên `main` trước khi có tập đầu tiên, file code và CSS của series và tập không quá 300 dòng (file đã dài hơn trên `main` không dài thêm); baseline chỉ được giảm. Test chạy cùng bộ luật trên cây mã của `main` lúc nhánh rẽ ra và đỏ khi nhánh thêm vi phạm, dù baseline hay `exceptions` của nhánh ghi gì; ngoại lệ phải vào `main` trước, trong PR riêng. Phía web: luật BK1 của `scripts/check-structure.mjs` cấm `[data-book=…]` kèm giá trị trong `apps/web/src`.

### 3.3 Cổng giao tiếp 1 chiều (`EbookRuntimeHost`) & Control Adapter
- **Phân trách nhiệm rõ ràng:** `Core` thực hiện logic chấm bài thuần và dựng trạng thái hiển thị; `features/ebooks` chịu trách nhiệm lưu bền vững xuống PowerSync, gọi RPC, quản lý đối tượng audio thật và hiển thị hộp thoại xác nhận mất dữ liệu (`ConfirmDialog` cho thao tác đặt lại bài làm theo `AGENTS.md`).
- **Control Adapter (tuân thủ `AGENTS.md` và `frontend.md`):** `features/ebooks/ui` cung cấp `controls` dựng từ `components/ui` (shadcn `Button`, `Input`, `Textarea`, `Select`, `Popover`, `Dialog`…) bơm xuống qua `EbookRuntimeHost` để `@memox/ebook-templates` không import trực tiếp `@/components/ui` mà vẫn giữ nhất quán nút/ô nhập chuẩn của MemoX.

```ts
export interface EbookAudioCue {
  cueId: string                   // khớp với audioState.activeCueId
  assetId: string
  startMs?: number
  endMs?: number
  transcriptFallback?: string     // đường đọc thay thế khi thiếu mạng/lỗi tải
}

export interface EbookRuntimeHost {
  sessionContext: {               // khóa theo chương & revision lúc mở màn đọc (không tra lại revision mới khi upload muộn)
    ebookId: string
    chapterId: string
    revisionId: string
  }
  t: (key: string, values?: Record<string, string | number>) => string
  controls: EbookUiControls       // adapter shadcn từ features/ebooks/ui
  resolveMediaUrl: (assetId: string) => string | null
  answers: Record<string, EbookAnswerState>
  onAnswerChange: (ref: { blockId: string; itemId: string; exerciseVersion: number }, value: EbookAnswerValue) => void
  onCheckBlock: (ref: { blockId: string; exerciseVersion: number }) => void
  onRequestResetBlock: (ref: { blockId: string; exerciseVersion: number }) => void // app mở ConfirmDialog trước khi xóa
  savedVocabKeys: ReadonlySet<string>
  onOpenVocab: (entry: EbookVocabRef) => void
  onPlayAudio: (cue: EbookAudioCue) => void
  audioState: { activeCueId: string | null; status: 'idle' | 'loading' | 'playing' | 'error' | 'offline' }
  showTranslation: boolean
  translationLang: string
  translations: Record<string, string>           // khóa phân phạm vi: 'block:<id>', 'line:<id>', 'vocab:<id>'...
}
```

- **Chống chấm sai khi thiếu tài nguyên:** với bài tập phụ thuộc ảnh minh họa hoặc audio, nếu tài nguyên đang lỗi hoặc máy đang mất mạng (chưa có cache media), UI hiện trạng thái rõ ràng kèm đường đọc thay thế (`alt`/`transcriptFallback` nếu có) và **không tự động chấm sai** bài của người học.

---

## 4. Hợp đồng tải đầu, Bundle Splitting & PWA Workbox (EB5)

Hiện tại `apps/web/vite.config.ts` cấu hình tách nhóm bằng `rolldownOptions.output.codeSplitting.groups`, Workbox `globPatterns` precache hầu hết JS/CSS/font build ra (tắt khi `VITE_E2E=1`) và `runtimeCaching` hiện chỉ có rule cho font. Nếu chỉ dùng `import()` động mà không chỉnh Workbox, Service Worker vẫn tải hết chunk của 20 tập khi cài PWA — phá vỡ mục tiêu không tăng tải đầu.

**Cơ chế bắt buộc triển khai từ Chặng 0 / kiểm chứng ở Chặng 2a:**
1. **Đặt 3 ngân sách đo riêng:** (a) JS/CSS khởi động app, (b) tổng lưu lượng precache khi cài/cập nhật PWA, (c) kích thước tải thêm của 1 tập sách.
2. **Loại chunk sách và webfont riêng khỏi precache toàn cục:** định nghĩa nhóm tách chunk riêng trong `rolldownOptions.output.codeSplitting.groups` cho từng `src/volumes/*`, `src/series/*` và webfont đặc thù của volume (ví dụ `ebook-vol-font-noto-serif-kr` cho `@fontsource/noto-serif-kr` cài trong `packages/ebook-templates/package.json` và chỉ import ở `topik/topik-2-recipe/index.ts`), rồi loại mẫu tên đó cùng các tệp `.woff2` tùy chọn (`OPTIONAL_FONT_FILES`, `EBOOK_VOLUME_CHUNKS`) khỏi Workbox `globPatterns` (`globIgnores`).
3. **Service Worker phục vụ chunk đã cache theo đúng URL build:** không chỉ ghi tay vào Cache Storage (không bảo đảm `import()` đọc lại được sau reload), mà phải bổ sung **route `runtimeCaching` trong Service Worker** cho tập URL build của chunk tập/Series/CSS/font kèm kiểm tra phiên bản manifest khi nâng cấp app để dọn cache cũ. Chỉ hiển thị trạng thái *"Đủ gói ngoại tuyến"* khi đã đủ **cả dữ liệu PowerSync lẫn toàn bộ dependency mã template tương thích** (phân biệt rõ với trạng thái *"Đọc tạm bằng chế độ dự phòng"*).
4. **Dự phòng khi mất mạng & thiếu chunk `custom-block`:** nếu dữ liệu PowerSync đã có trên máy nhưng chunk của tập (hoặc riêng chunk `custom-block`) bị thiếu khi mất mạng, trình đọc tự rơi về **`Fallback Reading Kit`** (nằm trong precache lõi). Với `custom-block` bị thiếu chunk, `Core` tự đọc trường `fallbackText` trong JSON (hoặc hiện thông báo rõ phần này chưa khả dụng ngoại tuyến), **giữ nguyên bài làm đã lưu và khóa nút chấm của khối đó** mà không cần tải chunk của tập.
5. **Đo kiểm thực tế:** đo bản build production 1 tập vs giả lập 20 tập, test mở lại khi mất mạng sau một lần cập nhật PWA, test xóa riêng chunk `custom-block` khi offline, và đo thêm dung lượng gói cài đặt Capacitor.

---

## 5. Dev Lab và Nguyên tắc Bản quyền (EB8)

- **Đăng ký Dev Lab đúng quy ước repo:** Route xem trước template đặt theo quy ước `dev.*` (`apps/web/vite.config.ts`), đăng ký vào `docs/screens/screens.yaml` với đúng bộ trường của sổ đăng ký (`site: SITE-DEV`, `status: OUT_OF_SCOPE`, và `lifecycle` riêng theo tiến độ — `EXISTING` khi đã cài, đúng tiền lệ `docs/screens/screens.yaml`), đồng thời thêm dấu nhận diện vào `scripts/check-production-bundle.mjs` để bảo đảm Dev Lab và `fixtures` không bao giờ lọt vào bản build production.
- **Tách dữ liệu bản quyền tuyệt đối:** không commit PDF gốc, văn bản bản quyền, tranh bản quyền hoặc dữ liệu hình học nguồn bị hạn chế vào git. Mọi fixture trong repo dùng nội dung tự biên soạn; dữ liệu thật nạp qua Admin/DB + R2 ở runtime.

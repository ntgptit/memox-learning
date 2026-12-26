# Thiết kế kiến trúc Core v2 — `@memox/ebook-templates` (Abstract Factory + Strategy)

> Đầu ra `WBS-EBK-CORE-DOC-01` & `DOC-02` ([`docs/plans/ebook-core-architecture-wbs.md`](../plans/ebook-core-architecture-wbs.md)), quyết định kiến trúc chốt tại [ADR 0011](decisions/0011-ebook-core-factory-and-strategy.md).
> **Trạng thái:** Đã qua Builder Check độc lập (2026-12-20, xử lý đủ 7/7 điểm phản biện), chờ chủ dự án duyệt (Cổng duyệt 1).

---

## 1. Bối cảnh và mục tiêu (Intent & Why)

Hệ thống ebook hiện có 6 cuốn **Tiếng Hàn tổng hợp** (`korean-general/book-1..6`, dùng chung `koreanGeneralSeriesKit`, 92 chương đang phát hành) và cuốn luyện thi đầu tiên **TOPIK II 합격 레시피** (`topik/topik-2-recipe`).

Khi dựng cuốn `topik/topik-2-recipe` đúng bản in, kiến trúc Core hiện tại bộc lộ 4 vết nứt cấu trúc:
1. **Abstract Factory bị "nửa vời":** `EbookTemplateKit` đã trừu tượng hóa 10 primitive trang/nội dung (`coreKit`) và 6 năng lực tùy chọn (`optionalCapabilities`), nhưng các primitive bài tập và dàn trang cốt lõi (`BookChoiceButton`, `BookImageOptionCard`, `BookChartOptionCard`, `BookWriteArea` kèm vỏ xám `eb-notebook-surface`, `BookAudioCapsule`, `NumberedRow`, lưới `sm:grid-cols-3`) vẫn bị **import cứng trong Core**.
2. **Rò rỉ cờ đặc thù sách vào Core:** phải thêm cờ `asideColumn?: boolean` và `chartStyle?: 'screen' | 'print'` lên `EbookTemplateKit` rồi rẽ nhánh `if` trong `ebook-chapter-renderer.tsx`, `chart-block.tsx`, `chart-marks.tsx`.
3. **CSS hack chọc vào DOM nội bộ của Core:** `recipe.css` dùng `div:has(> div > [data-choice-layout="image-grid"])` và ghi đè `.eb-*` — dễ vỡ khi Core sửa DOM và đã từng gây lỗi thứ tự nạp CSS.
4. **Phình file lõi & lặp logic chấm:** `exercise-blocks.tsx` (1.213 dòng), `content-blocks.tsx` (1.145 dòng), `chart-block.tsx` (502 dòng); `grading.ts` (421 dòng) lặp cùng một chuỗi kiểm tra thiếu media / ungraded / unanswered ở cả 5 dạng bài.

**Mục tiêu (Goals):**
- Hoàn thiện mô hình **Headless Core + Abstract Factory + Strategy** để mỗi bộ sách kiểm soát trọn vẹn hình thức sách in (viền trang, gáy sách, cột `해설`, biểu đồ, bố cục câu hỏi, **원고지**, icon audio, webfont) mà **không sửa Core** và **không xung đột với sách cũ**.
- Áp dụng **tường minh cho 100% kit** trong repo (`koreanGeneralSeriesKit` cho Tập 1–6, `topikSeriesKit`, `fallbackReadingKit`), xóa bỏ sự phân biệt giữa "đường cũ" và "đường mới".
- Tách các file lõi bị phình (`exercise-blocks.tsx`, `chart-block.tsx`) về **≤ 300 dòng/file**.
- Khóa cứng chuỗi bảo vệ hành vi chấm bài bằng **Grading Guard Chain** ở tầng domain thuần (`core/schema/grading.ts`).

**Không thuộc phạm vi (Non-goals):**
- Không thay đổi cấu trúc bảng Supabase, RPC `fc_ebooks_*`, luồng PowerSync, hoặc chỉnh sửa/tái xuất bản dữ liệu JSON của 92 chương đã phát hành.
- Không thay đổi chữ ký cổng `EbookRuntimeHost` (trừ trường hợp tối thiểu hoàn toàn tương thích ngược nếu cần, hiện tại giữ nguyên 100%).
- Không redesign giao diện của Tập 1–6 (`korean-general/book-1..6`); 6 cuốn giữ nguyên hiển thị và tương tác hiện tại.
- Không triển khai chế độ thi tính giờ `TR-G8` hay khối chat `TR-G9` (thuộc WBS riêng của TOPIK sau pilot).

**Điều cấm kỵ (Anti-goals):**
- Không đẩy logic chấm bài (`gradeExerciseBlock`), lưu đáp án, kiểm tra thiếu media, i18n hay ARIA semantics vào từng kit/strategy sách.
- Không dùng kế thừa `class extends` ở tầng UI React.
- Không làm tăng dung lượng initial bundle hoặc Workbox precache chung khi thêm webfont riêng cho một cuốn sách.
- Không dùng Chain of Responsibility runtime để thay thế `switch (block.kind)` + `assertNever` ở tầng render JSX.

---

## 2. Ràng buộc hệ thống (Constraints)

1. **Tương thích ngược tuyệt đối với dữ liệu Tập 1–6:**
   - `document_json`, `schemaVersion = 1`, `blockId`, `itemId`, `exerciseVersion`, `translationKey` giữ nguyên 100%.
   - `volumes/korean-general/book-1..6/*`: **0 dòng sửa**.
   - Các selector CSS mà `series/korean-general/styles/series.css` móc vào (`.eb-notebook-surface`, `.eb-memo-card`, `.eb-glossary-surface`, `.eb-artifact-banner`) và các `data-*` attribute hiện có của Tập 1–6 được bảo toàn 100%.
2. **Luật ranh giới module (`architecture-guard.test.ts`):**
   - `./schema` là TypeScript thuần, 0 import React.
   - `core/` (gồm `core/strategies/`) không bao giờ import tĩnh `registry`, `series/` hoặc `volumes/`.
   - CSS trong `volumes/<series>/<book>/` bắt buộc scope dưới `[data-book="<templateKey>"]`, không có khối `@media` trần (gây lỗi scoping guard).
   - Không có comment trong `apps/web/src` (ADR 0010, SC49).
3. **Ngưỡng chất lượng giao diện & lưới 8 px:**
   - Mọi mục tiêu chạm tương tác (nút audio, nút Kiểm tra, nút chọn) đạt tối thiểu **44 × 44 px** (hoặc vùng chạm mở rộng đạt 44 px qua pseudo-element).
   - Biểu đồ đạt `CTM = 1.0`, chữ đọc được `≥ 12 px` ở 360 px, không cắt cột ở `scrollLeft = 0`, đạt tương phản `tests/chart-palette.test.ts` ở cả sáng và tối.
   - Lưới 8 px (`grid-ebook.mjs`) ở 360/1440 × sáng/tối: 0 lỗi `A-odd/B/C/D/B-ext` trên TOPIK và 0 hồi quy mới trên Sách 1, 3, 4, 5, 6.
4. **Hợp đồng PWA (`apps/web/vite.config.ts`):**
   - Chunk volume (`ebook-vol-<series>-<book>`) và webfont phụ (`OPTIONAL_FONT_FILES`) nằm ngoài Workbox `globPatterns` (`globIgnores`) và được cache qua `runtimeCaching` (`CacheFirst`).

---

## 3. Các phương án đã cân nhắc (Approaches)

| Phương án | Mô tả | Đánh đổi | Quyết định |
|---|---|---|---|
| **A. Giữ nguyên Core + thêm cờ & CSS override** | Thêm cờ `hangingNumber`, `wongoji`, `asideRatio`, `headphoneAudio` vào `EbookTemplateKit` và override bằng CSS `:has(...)`. | Nhanh trước mắt, nhưng Core phình đầy `if/else`, CSS phụ thuộc cấu trúc DOM nội bộ rất dễ vỡ, mỗi cuốn sách mới lại đụng vào Core và rủi ro hồi quy Tập 1–6. | ❌ Loại |
| **B. Hệ thống OOP Class Hierarchy (`abstract class BaseBookFactory` + `class TopikBook extends BaseBook`)** | Viết lại kit và strategy bằng `class` + kế thừa OOP cổ điển. | Quen thuộc với Java/C#, nhưng xung đột React Hooks (dễ gọi sai Rules of Hooks / remount), khó tree-shake cho PWA chunk splitting, dễ dính *Fragile Base Class* khi sửa lớp cha, và trái quy ước composition trong `docs/product/features/ebooks/architecture.md` §2. | ❌ Loại |
| **C. Headless Core + Abstract Factory + 5 Strategy + Functional Builder + Grading Guard Chain (SOLID)** | Giữ mô hình React/TS functional, chuẩn hóa `EbookTemplateKit` qua `defineEbookKit`/`extendEbookKit`, ủy quyền 5 miền trình bày sang `kit.strategies` tường minh cho 100% kit, gom chuỗi guard chấm bài ở `grading.ts`. | Tốn công tách `exercise-blocks.tsx` và `chart-block.tsx` một lần, nhưng sau đó thêm sách mới **không sửa Core**, cách ly 100% Tập 1–6, tách chunk PWA sạch và giữ nguyên `assertNever` compile-time. | ✅ **Chọn** |

---

## 4. Kiến trúc chi tiết

### 4.1 Sơ đồ phân tầng & luồng phụ thuộc

```mermaid
flowchart TD
  subgraph SCHEMA["core/schema (Pure TS, no React)"]
    DOC["document.ts (CHAPTER_ACCENTS + quaternary)"]
    GRD["grading.ts (Grading Guard Chain)"]
  end

  subgraph CORE["core/ (Headless Renderer + Contracts)"]
    CON["core/kit/contract.ts (EbookTemplateKit)"]
    BLD["core/kit/builder.ts (defineEbookKit / extendEbookKit)"]
    STR["core/strategies/contracts.ts (5 Strategy Interfaces)"]
    DEF["core/strategies/defaults.tsx (Shared Reusable Strategies)"]
    REN["core/renderer/ebook-chapter-renderer.tsx"]
    BLK["core/blocks/* (≤ 300 lines/file, Headless state + ARIA)"]
  end

  subgraph KITS["100% Kit khai báo tường minh strategies"]
    FB["core/kit/reading/ (fallbackReadingKit)"]
    KG["series/korean-general/kit.tsx (dùng chung book-1..6)"]
    TR["series/topik/ (topikSeriesKit)"]
  end

  REN --> BLK --> STR
  BLD --> CON
  CON --> STR
  FB --> BLD
  KG --> BLD
  TR --> BLD
  KG -. "dùng lại" .-> DEF
  TR -. "dùng lại / tự cài" .-> DEF
  BLK --> GRD
```

---

### 4.2 Functional Builder (`core/kit/builder.ts`)

Thay vì để từng kit tự viết object literal rời rạc (dễ quên trường hoặc để rò rỉ tham chiếu), mọi kit được tạo qua 2 hàm thuần:

```ts
export interface EbookKitInput {
  coreKit: EbookCoreKit
  optionalCapabilities?: EbookOptionalCapabilities
  strategies: EbookStrategies
}

export interface EbookKitOverrides {
  coreKit?: Partial<EbookCoreKit>
  optionalCapabilities?: Partial<EbookOptionalCapabilities>
  strategies?: Partial<EbookStrategies>
}

export function defineEbookKit(input: EbookKitInput): EbookTemplateKit
export function extendEbookKit(base: EbookTemplateKit, overrides: EbookKitOverrides): EbookTemplateKit
```

**Hành vi bắt buộc:**
- `defineEbookKit` yêu cầu `strategies` đầy đủ cả 5 khóa (compile-time enforcement — không cho kit sản phẩm bỏ sót strategy).
- `defineEbookKit` và `extendEbookKit` trả về object **đã đóng băng nông ở cấp kit và từng nhóm** (`Object.freeze`) để ngăn đột biến ngoài ý muốn giữa các volume dùng chung series kit.
- Trên `EbookTemplateKit`, **xóa hoàn toàn 2 cờ cũ** `chartStyle` và `asideColumn`:

```ts
export interface EbookTemplateKit {
  readonly coreKit: EbookCoreKit
  readonly optionalCapabilities?: EbookOptionalCapabilities
  readonly strategies: EbookStrategies
}
```

- `EbookRenderProvider` luôn lấy `effectiveKit = kit ?? fallbackReadingKit` và cung cấp `useKit()` trả về `{ ...effectiveKit, capabilities }` với `effectiveKit.strategies` luôn đầy đủ (không cần optional fallback ngầm).

---

### 4.3 Năm Strategy Interface (`core/strategies/contracts.ts`) và Ranh giới Chunk

Mọi Strategy có thuộc tính định danh `readonly id: string` (phục vụ test hợp đồng, debug và `data-*-strategy` attribute).

**Ranh giới vị trí file (quyết định kỹ thuật để giữ chunk PWA gọn):**
- **`core/strategies/`** *(nằm trong core chunk, chỉ dùng token `--eb-*`, KHÔNG chứa `--tr-*` hay chuỗi tiếng Hàn cố định)*: chứa `contracts.ts` và các strategy dùng chung tái sử dụng được cho nhiều bộ sách (`stackedPageLayout`, factory tổng quát `createSplitAsidePageLayout`, `screenChartStrategy`, `printChartStrategy`, `textbookQuestionStrategy`, `notebookWriteStrategy`, `capsuleAudioStrategy`).
- **`series/topik/`** *(đi vào chunk lazy của tập dùng nó, hiện là `ebook-vol-topik-topik-2-recipe`; được phép dùng token `--tr-*` và chi tiết bản in riêng)*: chứa các strategy đặc thù của cuốn luyện thi (`examPaperQuestionStrategy`, `wongojiWriteStrategy`, `headphoneAudioStrategy` và `recipePageLayoutStrategy` ở `strategies/page-layout-strategy.tsx`, tạo từ `createSplitAsidePageLayout`). Nhờ đó Tập 1–6 không bao giờ phải tải mã trình bày của TOPIK.

#### Strategy 1 — `PageLayoutStrategy` (thay `asideColumn` & `sm:grid-cols-3`)

```ts
export interface PageLayoutProps {
  page: EbookPageModel
  blocks: readonly EbookBlock[]
  renderBlock: (block: EbookBlock) => ReactNode
}

export interface PageLayoutStrategy {
  readonly id: string
  readonly Render: (props: PageLayoutProps) => ReactNode
}
```

- **`stackedPageLayout`** (`id: 'stacked'`, trong `core/strategies/`, dùng cho `koreanGeneralSeriesKit` và `fallbackReadingKit`):
  - Render tuần tự `blocks` theo 1 cột dọc (giữ nguyên hành vi hiện tại của Tập 1–6, kể cả các block có `region: 'right-col'` ở Tập 2–3).
- **`createSplitAsidePageLayout(options?)`** (`id: 'split-aside'`, factory tổng quát trong `core/strategies/`, bộ TOPIK cấu hình ở `series/topik/strategies/page-layout-strategy.tsx`):
  - **Thứ chỉ bộ sách biết thì bộ sách đưa vào, Core không có cờ theo sách** (2026-12-26, rút tên TOPIK khỏi Core): `classNames` (`grid`, `asideBridge`, `rail`, `railStart`, `railTitle`: tên class bộ sách đặt cho hàng, cầu nối và dải kẻ Core vẽ ở cột phụ; Core tự thêm class bố cục), `deriveFrames(blocks)` (các đoạn block liền nhau của cột chính mà bộ sách đóng thành một khung; đoạn ngắn hơn 2, ra ngoài danh sách, nằm trong đoạn khác hoặc chứa block `right-col` bị bỏ qua), `renderFrame({ blocks, children })` (bộ sách vẽ khung đó; không có thì các block xếp chồng) và `headingTakesAsideCap(block)` (tiêu đề nào được mang tên ghi chú của cột phụ lên ngang hàng mình). Phần ghép hàng là TypeScript thuần ở `core/strategies/aside-rows.ts`. Hai cờ cũ `alignHeadingWithAside`, `groupRecipeExample` và `recipeGroupClassName` đã bỏ.
  - **Cấu trúc ghép theo hàng (row-paired alignment — quyết định kỹ thuật):** mỗi block chính đi liền với các block `region === 'right-col'` kế tiếp nó tạo thành một hàng `data-region-row` chia 2 cột desktop tỷ lệ ~72% : 28% (`grid-cols-1 sm:grid-cols-[minmax(0,2.6fr)_minmax(0,1fr)]`), tự động thành 1 cột ở 360 px với thứ tự đọc xen kẽ tự nhiên `Q1 → N1 → Q2 → N2` (không dồn hết lời giải xuống cuối trang mobile) và luôn giữ `N2` thẳng hàng cạnh `Q2` trên desktop.
  - **Cột `해설` liền mạch không lặp pill:** khi nhiều hàng `(main, aside)` nối tiếp nhau thành một cụm liên tục, `createSplitAsidePageLayout` cung cấp ngữ cảnh `AsideContinuationContext` (`isContinuation: boolean`) để lời giải thứ 2 trở đi trong cùng cụm ẩn pill `해설` lặp lại và nối liền đường kẻ dọc mảnh từ hàng trên xuống (khối `해설` độc lập không thuộc `right-col`, như `tr-b09-haeseol`, luôn giữ pill đầy đủ).
  - **Khối không có `right-col` đứng sau hoặc xen giữa cụm:** tự động ngắt cụm và render full-width 100% (giữ đúng hành vi `example-box` sau `n-1` ở `tests/topik-recipe-print.test.tsx`).
- **Nâng cấp `PageFrame`, `ChapterHeader` và `SectionHeading` trong `EbookCoreKit`:**
  - Mở rộng chữ ký hoàn toàn tương thích ngược (các prop mới tùy chọn):
    ```ts
    PageFrame: (props: {
      pageLabel: string
      side?: EbookPageSide
      pageKind: string
      runningText?: string
      pageIndex?: number
      pageCount?: number
      children: ReactNode
    }) => ReactNode
    ChapterHeader: (props: { title: string; subtitle?: string; translation?: string; badge?: string }) => ReactNode
    SectionHeading: (props: { title: string; subtitle?: string; translation?: string; badge?: string; level?: 1 | 2 | 3 }) => ReactNode
    ```
  - `ebook-chapter-renderer.tsx` truyền `pageIndex` (0-based) và `pageCount` (`document.pages.length`) xuống `PageFrame`.
  - `content-blocks.tsx` tách riêng `subtitle={block.payload.subtitle}` (phụ đề in gốc, ví dụ `TOPIK Ⅱ (3급)` hay `▶비교`) và `translation={tr(translationKey.block(block.blockId))}` (bản dịch tiếng Việt bật/tắt). `koreanGeneralSeriesKit` và `fallbackReadingKit` hiển thị `subtitle ?? translation` để giữ nguyên 100% đầu ra cũ; `topikSeriesKit` đặt `translation` ở dòng nhỏ gọn **ngoài/dưới** khung trang trí bản in (quyết định của chủ dự án 2026-12-20).

#### Strategy 2 — `ChartRenderStrategy` (thay `chartStyle` & tách `chart-block.tsx`)

```ts
export interface ChartPreparedData {
  blockId: string
  payload: ChartPayload
  compact: boolean
  title: { source?: string; translated?: string }
  note: { source?: string; translated?: string }
  chartName: string
  svgProps: ChartSvgA11yProps
  categoryTranslations: ReadonlyArray<{ category: { categoryId: string; label: string }; translated?: string }>
  seriesLabels: ReadonlyArray<{ seriesId: string; label: string; translated?: string }>
  unitSuffix: string
  fitWidth?: number
  frameRef: RefObject<HTMLDivElement | null>
}

export interface ChartRenderStrategy {
  readonly id: string
  readonly style: 'screen' | 'print'
  readonly Render: (props: {
    data: ChartPreparedData
    titleId: string
    renderDataTable: (showVisible: boolean) => ReactNode
  }) => ReactNode
}
```

- **Headless `ChartBlockView` (`core/blocks/chart-block.tsx`, ≤ 200 dòng):** chuẩn hóa text (`stripInlineEmphasis`), tra bản dịch qua `host`, tính `svgProps` (`role="img"`, `aria-labelledby`/`aria-label`, `aria-describedby`), dựng bảng dữ liệu a11y (`renderDataTable`) và đo `fitWidth` bằng `useFitWidth()`, sau đó giao hoàn toàn việc dựng SVG/legend/unit cho `strategies.chart.Render(...)`.
- **`screenChartStrategy`** (`id: 'screen'`, `style: 'screen'`, dùng cho `koreanGeneralSeriesKit` và `fallbackReadingKit`): giữ nguyên 100% hành vi biểu đồ Tập 4–6.
- **`printChartStrategy`** (`id: 'print'`, `style: 'print'`, dùng cho `topikSeriesKit`): chuyển toàn bộ logic in (viền cột/lát, nét đứt, dấu điểm, đơn vị trên trục, nhãn cạnh lát bánh, legend theo dạng biểu đồ) vào `core/strategies/chart-print.tsx` (≤ 250 dòng). Xóa hoàn toàn `usePrintCharts()`.

#### Strategy 3 — `QuestionPresentationStrategy` (tách `exercise-blocks.tsx`)

Tách `exercise-blocks.tsx` (1.213 dòng) thành các file theo trách nhiệm (mỗi file ≤ 300 dòng):
- `core/blocks/exercise-blocks.tsx`: entry điều phối + hook state headless dùng chung (`useExerciseBlockSession`: đọc đáp án, `gradeExerciseBlock`, `pendingCheckableCount`, `lockedOf`, `reset`).
- `core/blocks/exercise-fill.tsx`
- `core/blocks/exercise-choice.tsx`
- `core/blocks/exercise-match.tsx`
- `core/blocks/exercise-order.tsx`
- `core/blocks/exercise-write.tsx`

Và định nghĩa `QuestionPresentationStrategy`:

```ts
export interface QuestionBlockPromptProps {
  source?: string
  translated?: string
  audioCue?: ReactNode
  replayControl?: ReactNode
  outdatedLabel?: string
}

export interface QuestionItemFrameProps {
  itemId: string
  sourceLabel?: string
  continuedFrom?: string
  number: ReactNode
  prompt?: ReactNode
  media?: ReactNode
  audioCue?: ReactNode
  gradeBadge?: ReactNode
  cueChips?: ReactNode
  translationSource?: ReactNode
  hint?: ReactNode
  materials?: ReactNode
  children: ReactNode
}

export interface ChoiceOptionRenderProps {
  optionId: string
  label: ReactNode
  selected: boolean
  disabled: boolean
  compact?: boolean
  ariaLabel?: string
  onSelect: () => void
}

export interface VisualOptionCardRenderProps {
  optionId: string
  badge: string
  caption?: string
  kind: 'image' | 'chart'
  media: ReactNode
  chartId?: string
  selected: boolean
  disabled: boolean
  ariaLabel: string
  onSelect: () => void
}

export interface QuestionPresentationStrategy {
  readonly id: string
  readonly BlockPrompt: (props: QuestionBlockPromptProps) => ReactNode
  readonly ItemFrame: (props: QuestionItemFrameProps) => ReactNode
  readonly ChoiceList: (props: { groupProps: Record<string, unknown>; children: ReactNode }) => ReactNode
  readonly ChoiceOption: (props: ChoiceOptionRenderProps) => ReactNode
  readonly VisualOptionGrid: (props: { groupProps: Record<string, unknown>; optionCount: number; children: ReactNode }) => ReactNode
  readonly VisualOptionCard: (props: VisualOptionCardRenderProps) => ReactNode
}
```

- **Phạm vi ủy quyền rõ ràng (quyết định kỹ thuật):**
  - `BlockPrompt`: áp dụng cho **mọi** dạng bài tập (kể cả tiêu đề khối ngoài của `exercise-set`).
  - `ItemFrame`: áp dụng cho `exercise-choice` (dạng chuẩn) và `exercise-write` (hỗ trợ đầy đủ 2 slot `cueChips` và `translationSource` giữ đúng thứ tự phía trên `hint` và `materials`).
  - `ChoiceList` / `ChoiceOption` / `VisualOptionGrid` / `VisualOptionCard`: áp dụng cho `exercise-choice` dạng chuẩn (chữ, ảnh, biểu đồ).
  - Các điều khiển dạng chip/token tương tác (`exercise-match`, `exercise-order`, `FillChoiceSegment`, và `binary-compact` Đúng/Sai) **giữ nguyên `BookChoiceButton` trong Core** vì đây là chip/token thao tác chứ không phải dòng lựa chọn `①②③④` của tờ đề thi.
- **`textbookQuestionStrategy`** (`id: 'textbook'`, trong `core/strategies/`, dùng cho `koreanGeneralSeriesKit` và `fallbackReadingKit`): bọc nguyên `BookChoiceButton`, `BookImageOptionCard`, `BookChartOptionCard` và cấu trúc `NumberedRow` hiện hành → DOM Tập 1–6 giữ nguyên 100%.
- **`examPaperQuestionStrategy`** (`id: 'exam-paper'`, trong `series/topik/`, dùng cho `topikSeriesKit`):
  - `BlockPrompt`: câu lệnh `[1~2]...` có cỡ chữ `≥` cỡ lựa chọn (Bold cho lệnh chính, Regular xám cho `(각 2점)`), sửa triệt để lỗi đảo ngược thứ bậc chữ.
  - `ItemFrame`: bố cục **hanging-indent** — đặt `ItemNumber` (`1.`, `2.`, `53.`) ở cột lề trái ngang đỉnh của khung tư liệu/biểu đồ (`materials`) hoặc câu hỏi, toàn bộ phần nội dung + lựa chọn thẳng trục cột phải.
  - `ChoiceList` / `ChoiceOption`: 1 cột văn bản serif phẳng, mép trái chữ `①` thẳng trục mép trái khung biểu đồ (không thụt `px-3` kiểu nút bấm), giữ vùng bấm `≥ 44 px`.
  - `VisualOptionGrid` / `VisualOptionCard`: lưới **2×2 cố định** từ `sm:` trở lên (1 cột ở 360 px — hết vỡ 3+1 ở tr.131), đặt ký hiệu `①②③④` **bên ngoài góc trên-trái khung chữ nhật** của biểu đồ/tranh như bản in (`p130, p131, p140`), vùng click phủ trọn thẻ (`aria-pressed`, `aria-describedby` đầy đủ).

#### Strategy 4 — `WriteSurfaceStrategy` (gỡ hộp xám cứng + hỗ trợ **원고지**)

```ts
export interface WriteSurfaceRenderProps {
  value: string
  onChange: (nextValue: string) => void
  surface: 'default' | 'notebook'
  mode: EbookRenderMode
  status?: EbookItemGradeStatus
  disabled?: boolean
  ariaLabel: string
  describedBy?: string
  lang?: string
  minChars?: number
  maxChars?: number
}

export interface WriteSurfaceStrategy {
  readonly id: string
  readonly countChars: (text: string) => number
  readonly Container: (props: { surface: 'default' | 'notebook'; mode: EbookRenderMode; children: ReactNode }) => ReactNode
  readonly Input: (props: WriteSurfaceRenderProps) => ReactNode
}
```

- **`notebookWriteStrategy`** (`id: 'notebook'`, trong `core/strategies/`, dùng cho `koreanGeneralSeriesKit` và `fallbackReadingKit`):
  - `countChars`: dùng `countWriteChars` hiện có.
  - `Container`: giữ nguyên `<div data-write-surface={...} className="eb-notebook-surface ...">` khi `surface !== 'default' && mode === 'crafted'` (bảo toàn 100% vở gáy lò xo ở `series.css`).
  - `Input`: dùng `BookWriteArea`.
- **`wongojiWriteStrategy`** (`id: 'wongoji'`, trong `series/topik/`, dùng cho `topikSeriesKit`):
  - `Container`: nền giấy trắng thuần (xóa bỏ hoàn toàn hộp xám bo góc `rounded-2xl` bọc câu `53.`).
  - `Input` (**quyết định kỹ thuật**):
    - Khi `surface === 'notebook'` (các bài viết đoạn 200–300자 / 600–700자 như câu 53–54): render **lưới ô 원고지 IME-safe** — dùng đúng **1 `<textarea>` thật** làm nguồn nhập liệu/con trỏ chuẩn OS (giữ trọn bộ gõ tiếng Hàn Hangul composition, copy/paste, bàn phím mobile, screen-reader) kết hợp lớp lưới **원고지** (20 ô/dòng trên desktop, tự co số ô/dòng theo chiều rộng ở 360 px để không tràn ngang, kẻ đôi mảnh giữa các dòng); nhấn Enter (`\n`) đẩy ký tự tiếp theo sang đầu hàng 20 ô kế tiếp trên lớp lưới hiển thị.
    - Khi `surface === 'default'` (câu viết ngắn 1–2 dòng như câu 51–52): render `<textarea>` nền giấy trắng viền mảnh gọn (không có hộp xám bọc ngoài).
  - `countChars`: chuẩn hóa `\r\n` → `\n` rồi **loại bỏ toàn bộ ký tự `\n`** khỏi số đếm (chỉ đếm ký tự hiển thị + khoảng trắng theo quy ước đếm ô bài viết TOPIK).

#### Strategy 5 — `AudioTriggerStrategy` & Hợp đồng Webfont Lazy theo Volume

```ts
export interface AudioTriggerRenderProps {
  cue: EbookAudioCue
  status: 'idle' | 'loading' | 'playing'
  stateLabel: string
  ariaLabel: string
  compactIconOnly: boolean
  showTranscriptFallback: boolean
  onTrigger: () => void
}

export interface AudioTriggerStrategy {
  readonly id: string
  readonly Render: (props: AudioTriggerRenderProps) => ReactNode
}
```

- **`capsuleAudioStrategy`** (`id: 'capsule'`, trong `core/strategies/`, dùng cho `koreanGeneralSeriesKit` và `fallbackReadingKit`): giữ nguyên `BookAudioCapsule`.
- **`headphoneAudioStrategy`** (`id: 'headphone'`, trong `series/topik/`, dùng cho `topikSeriesKit`): vẽ icon tai nghe mảnh 2 vành đỏ gạch (`var(--tr-track)`) ôm số track (`18`, `19`…) nằm gọn inline ngay sau lệnh bài, kèm vùng chạm tối thiểu `44 × 44 px` (qua `min-h-11 min-w-11` hoặc pseudo hit-box), vẫn hiển thị trạng thái `loading`/`playing` và `transcriptFallback` đầy đủ.

#### Strategy 6 — `ExerciseBehaviorStrategy` (bổ sung 2026-12-23, TypeScript thuần không JSX)

Tách hành vi sau khi kiểm tra bài khỏi trình bày câu hỏi (`core/strategies/exercise-behavior.ts`), loại bỏ hoàn toàn cờ boolean khỏi `*Strategy`:
- **`lockOnCheckBehavior`** (`id: 'lock-on-check'`, mặc định cho `fallbackReadingKit`, `koreanGeneralSeriesKit`, `topikSeriesKit`): khóa mọi câu đã kiểm tra, không hiện nút xem đáp án sai, không ghi đè đếm điểm theo nhóm chỗ trống.
- **`retryThenRevealBehavior`** (`id: 'retry-then-reveal'`, dùng cho bộ `korean-grammar-in-use`): giữ câu sai mở để làm lại cho tới khi người học bấm xem đáp án, và tính điểm theo từng câu đối với `exercise-fill` có nhiều chỗ trống trong cùng một câu.

Đồng thời mở rộng điểm cắm nhận **mảnh có tên** (Core giữ logic, chấm điểm, ARIA, khóa; kit chỉ xếp bố cục theo `appearance`):
- Trên `QuestionPresentationStrategy`: `FillBody` và `FillItem` (mỗi cái tra một bảng `Record<appearance, layout>`: `series/korean-grammar-in-use/fill-body-layouts.tsx` cho `FillBody`, `fill-layouts.tsx` cho `FillItem`), `ItemGroups`.
- Trên `EbookOptionalCapabilities`: `DialogueBlock`, `ExampleBox`, `LabeledDiagram` (cùng `IllustrationGallery` và `LabeledDiagramOverlay`).
- Core gắn móc CSS có tên (`data-slot="dialogue-body"`, `data-slot="source-text"`, `data-slot="artifact-surface"`, `data-slot="placeholder-label"`, `data-sticky-col="true"`) để CSS của series/volume không bám vào thứ tự thẻ con nội bộ của Core.

**Hợp đồng Webfont lazy theo Volume (quyết định kỹ thuật đảm bảo pnpm isolation + lint + PWA):**
- Cài `@fontsource/noto-serif-kr` (chỉ import `400.css` và `700.css`) vào **`packages/ebook-templates/package.json`** (để `packages/ebook-templates` tự resolve khi chạy `tsc --noEmit` / `vitest`, đồng thời không kích hoạt cảnh báo `unused-deps.mjs` của `apps/web`), và chỉ `import` ở series: `packages/ebook-templates/src/series/topik/fonts.ts` (ADR-0014; trước 2026-12-26 dòng import nằm trong `index.ts` của tập).
- Trong `apps/web/vite.config.ts`:
  - Định tuyến `node_modules/@fontsource/noto-serif-kr/` vào nhóm chunk lazy `ebook-vol-font-noto-serif-kr` (khớp mẫu `EBOOK_VOLUME_CHUNKS` → CSS `@font-face` không lọt vào precache ban đầu).
  - Thêm `'noto-serif-kr'` vào `OPTIONAL_FONT_FILES` để toàn bộ `assets/noto-serif-kr-*.woff2` nằm trong `globIgnores` của Workbox.
  - Nâng trần `interface-fonts` `runtimeCaching` `maxEntries` từ `60` lên `160` để chứa đủ subset của cả `noto-sans-kr` và `noto-serif-kr` khi dùng offline.
- Thứ tự font stack bắt buộc cho vùng song ngữ Việt–Hàn: **`"Be Vietnam Pro"` luôn đứng trước `"Noto Sans KR Variable"`** (tránh lệch nét dấu tiếng Việt). Vùng đề thi Hàn dùng `--tr-serif` (`"Noto Serif KR", ...`), còn dòng dịch tiếng Việt luôn giữ `--tr-sans`.

---

### 4.4 Mở rộng `CHAPTER_ACCENTS` (Giải quyết TR-G11 cho 6급)

Trong `packages/ebook-templates/src/core/schema/document.ts`:
```ts
export const CHAPTER_ACCENTS = ['primary', 'secondary', 'tertiary', 'quaternary'] as const
```
- Hoàn toàn tương thích ngược với dữ liệu cũ (chỉ mở rộng enum đóng từ 3 → 4 giá trị).
- `topik/topik-2-recipe/styles/palette.css` bổ sung bộ token `[data-chapter-accent="quaternary"]` cho **6급** (sắc đậm `#705859`, băng `#D7BEB9`, chỉnh độ sáng đạt WCAG AA ở sáng và tối).
- Các kit không cần cấp 4 (`korean-general/book-1..6`) rơi về màu mặc định `primary` nếu nhận `quaternary`.

---

### 4.5 Grading Guard Chain (`core/schema/grading.ts`)

Gom toàn bộ nhánh kiểm tra lặp lại ở 5 dạng bài (`fill`, `choice`, `match`, `order`, `table`) vào một hàm thuần chạy theo **thứ tự ưu tiên bất biến**:

```ts
export interface GradeGuardInput {
  itemId: string
  isContext?: boolean
  missingMedia: boolean
  ungraded: boolean
  isEmpty: boolean
  evaluate: () => boolean
}

export function evaluateGradeGuardChain(input: GradeGuardInput): EbookItemGradeResult | null
```

**Thứ tự bất biến của chuỗi:**
1. `input.isContext === true` → trả `null` (bỏ qua, không đưa vào `items`).
2. `input.missingMedia === true` → trả `{ itemId, status: 'unavailable_media' }` (**luôn chặn trước mọi đánh giá**, kể cả khi người dùng đã nhập câu sai — tuyệt đối không chấm sai khi thiếu ảnh/audio).
3. `input.ungraded === true` → nếu `!input.isEmpty` trả `{ itemId, status: 'draft' }`, nếu `input.isEmpty` trả `null` (bảo toàn 100% bất biến hiện có cho `exercise-write`, câu `open`/`ungraded`, ô `check` của bảng).
4. `input.isEmpty === true` → trả `{ itemId, status: 'unanswered' }`.
5. Gọi `input.evaluate()` → trả `{ itemId, status: matched ? 'correct' : 'incorrect' }`.

---

### 4.6 Áp dụng cho 100% Kit trong repo

1. **`fallbackReadingKit` (`core/kit/reading/index.tsx`):**
   - Dùng `defineEbookKit` với `readingStrategies` (`stackedPageLayout`, `screenChartStrategy`, `textbookQuestionStrategy`, `notebookWriteStrategy`, `capsuleAudioStrategy`).
2. **`koreanGeneralSeriesKit` (`series/korean-general/kit.tsx` — áp cho cả 6 cuốn `book-1..6`):**
   - Dùng `defineEbookKit` với `koreanGeneralStrategies` tường minh (5 strategy giống bộ sách giáo khoa hiện hành).
   - `volumes/korean-general/book-1..6/*`: **0 dòng thay đổi**.
3. **`topikSeriesKit` (`series/topik/`):**
   - Dùng `defineEbookKit` với 5 strategy riêng (`splitAsidePageLayout`, `printChartStrategy`, `examPaperQuestionStrategy`, `wongojiWriteStrategy`, `headphoneAudioStrategy`).
   - Dọn sạch mọi CSS hack `:has(> div > ...)` trong CSS của series (`series/topik/styles/`) và xử lý trọn bộ hạng mục P0/P1/P2 từ bản review thiết kế bản in:
     - `PageFrame`: bóng gáy trái/phải theo `side`, lề gáy rộng hơn lề ngoài, chiều cao trang cân đối + chân trang neo đáy (cỡ số trang `14–16px` Bold, có dấu chấm `·` ở trang trái).
     - `RecipeChapterHeader`: băng hanji bo góc phải + chừa lề trên, hoa văn `창살` rõ nét, bỏ `-webkit-text-stroke` 6 px khỏi số `"7"` và **giữ đúng màu hanji bản in trên cả băng (`PRINT_BANDS` giữ nguyên) kết hợp lớp phủ tối mềm cục bộ (localized gradient scrim) phía sau vùng tam giác + số `"7"` để chữ trắng mảnh đạt `≥ 3:1` trên cả 4 cấp** (quyết định của chủ dự án 2026-12-20), đường gạch đứt trắng 1 px ngang thân số; dòng dịch tiếng Việt (`translation`) khi bật nằm gọn dưới băng, không chen vào trong băng.
     - `SectionNumber` / `LabelFrame` / `YesangTab` / `exam-cover`: bỏ dòng `▶` dịch thừa cạnh `황금 레시피`, `YesangTab` góc vuông viền mảnh không kèm phụ đề ngang (khi bật Dịch, `translation` hiển thị thành dòng nhỏ màu xám bên dưới/ngoài khung trang trí — quyết định của chủ dự án 2026-12-20), `exam-cover` trang giấy trắng + hộp than giữa trang như `p139.jpg`, gỡ `tr-serif` khỏi `RecipeCard` và cột nhãn phụ bảng tr.133, bổ sung accent 6급 `quaternary`.
     - Nhịp gap 2 tầng (gắn nhóm `12–16 px`, ngắt câu `44–56 px`) thay vì `gap-8` cào bằng.

---

### 4.7 Mở rộng `architecture-guard.test.ts`

Bổ sung các kiểm tra tĩnh tự động trong `packages/ebook-templates/tests/architecture-guard.test.ts`:
1. `core/strategies/` không import `registry`, `series/` hoặc `volumes/`.
2. Mọi volume đăng ký trong `listRegisteredVolumes()` và `fallbackReadingKit` đều khai báo tường minh đủ **6 khóa `strategies`** (`pageLayout`, `chart`, `question`, `exerciseBehavior`, `writeSurface`, `audioTrigger`).
3. Khóa danh sách khóa cho phép ở tầng gốc `EbookTemplateKit` (`coreKit`, `optionalCapabilities`, `strategies`) để không lọt lại cờ rẽ nhánh đặc thù sách.
4. **G-a:** cấm token CSS/thuộc tính riêng của `series/` hoặc `volumes/` xuất hiện trong `src/core/`.
5. **G-b (AST TypeScript):** cấm đọc nghĩa `appearance` (`===`, `switch`, `.includes()`, bảng tra…) trong `core/blocks/`, `core/renderer/`, `core/strategies/`, `core/kit/context.tsx`.
6. **G-c:** khóa giới hạn dòng file trong `core/blocks/`, `core/strategies/`, `core/primitives/book-cue-table.tsx` và `series/korean-grammar-in-use/`.
7. **G-d (AST TypeScript):** cấm thành viên kiểu `boolean` trên mọi interface `*Strategy`.
8. **G-e:** cấm `:has(> div` và selector bám thẻ con (`.eb-… > thẻ`, `[data-block-kind…] > thẻ`) trong CSS của cả `series/` và `volumes/`.

---

## 5. Phần để ngỏ cho người triển khai (Left to the Builder)

- Tên biến cục bộ, cấu trúc helper nhỏ nội bộ trong từng file (miễn giữ mỗi file mới/tách trong `core/blocks/` và `core/strategies/` ≤ 300 dòng).
- Giá trị cụ thể của gradient bóng gáy sách và màu xám dịu cột biểu đồ trong `topik-2-recipe` (miễn đạt WCAG AA + vượt `tests/chart-palette.test.ts` ở cả sáng và tối).
- Cách sắp xếp các file test mới dưới `packages/ebook-templates/tests/` (miễn phủ đủ từng mục của `TEST-01..04`).
- Chi tiết kỹ thuật đồng bộ chiều cao cuộn giữa `<textarea>` và lớp lưới ô vuông của `wongojiWriteStrategy` (miễn bảo toàn 100% IME tiếng Hàn, copy/paste và không tràn ngang ở 360 px).

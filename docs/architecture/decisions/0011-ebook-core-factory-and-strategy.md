# 0011. Kiến trúc Core v2 của `@memox/ebook-templates`: Abstract Factory + Strategy + Guard Chain

- Trạng thái: Đã triển khai trên nhánh `feat/ebook-topik-recipe` (2026-12-20; đặc tả tại [`ebook-core-strategy-design.md`](../ebook-core-strategy-design.md))
- Phạm vi: `packages/ebook-templates/src/`, `apps/web/vite.config.ts` (webfont lazy)

## Bối cảnh

Sau khi xuất bản 6 cuốn **Tiếng Hàn tổng hợp** (`korean-general/book-1..6`) và dựng pilot cuốn luyện thi **TOPIK II 합격 레시피** (`topik/topik-2-recipe`), tầng Core của `@memox/ebook-templates` phát sinh xung đột cấu trúc:

1. Nhiều primitive bài tập và dàn trang (`BookChoiceButton`, `BookChartOptionCard`, `BookWriteArea`, `BookAudioCapsule`, lưới `sm:grid-cols-3`) bị import cứng trong `core/blocks/`, khiến sách mới không thể tái dựng đúng bố cục bản in mà không sửa Core.
2. Core phải nhận thêm cờ đặc thù sách (`asideColumn`, `chartStyle`) và volume mới phải viết CSS hack `:has(> div > ...)` chọc vào DOM nội bộ Core.
3. `exercise-blocks.tsx` (1.213 dòng) và `chart-block.tsx` (502 dòng) vượt ngưỡng bảo trì; `grading.ts` lặp lại cùng chuỗi kiểm tra thiếu media / ungraded / unanswered ở 5 dạng bài.

## Quyết định

1. **Giữ Headless Core cố định cho hành vi và dữ liệu:** toàn bộ Zod schema (`./schema`), chấm bài, lưu đáp án qua `EbookRuntimeHost`, kiểm tra thiếu media, i18n và ARIA nằm ở Core. **Không** đẩy logic bài tập sang từng cuốn sách.
2. **Hoàn thiện Abstract Factory bằng Composition + Functional Builder:** mọi `EbookTemplateKit` được khởi tạo qua `defineEbookKit` / `extendEbookKit`, gồm 3 phần: `coreKit`, `optionalCapabilities` và `strategies` (bắt buộc khai báo tường minh cho **100% kit**: `koreanGeneralSeriesKit`, `topikSeriesKit`, `fallbackReadingKit`). Xóa các cờ rẽ nhánh `asideColumn` và `chartStyle`. **Không dùng kế thừa `class extends`** ở tầng UI React.
3. **Tách 5 Strategy độc lập (`core/strategies/`):** `PageLayoutStrategy`, `ChartRenderStrategy`, `QuestionPresentationStrategy`, `WriteSurfaceStrategy`, `AudioTriggerStrategy`. Mọi file mới/được tách trong `core/blocks/` và `core/strategies/` giới hạn ≤ 300 dòng.
4. **Dùng Grading Guard Chain ở tầng domain thuần (`core/schema/grading.ts`):** mọi dạng bài đi qua chung thứ tự bất biến `context → missing media (unavailable_media) → ungraded (draft/omit) → unanswered → evaluate`. Không dùng Chain of Responsibility ở tầng render JSX (giữ `switch (block.kind)` + `assertNever`).
5. **Mở rộng `CHAPTER_ACCENTS` thêm `quaternary`:** tương thích ngược hoàn toàn với dữ liệu cũ, đáp ứng sách 4 cấp như TOPIK II (3급–6급).
6. **Nạp Webfont riêng của sách theo cơ chế lazy volume chunk:** webfont đặc thù của một cuốn sách (như `@fontsource/noto-serif-kr` cài trong `packages/ebook-templates/package.json`) chỉ được import trong volume tương ứng, tách CSS vào chunk `ebook-vol-font-*` (khớp `EBOOK_VOLUME_CHUNKS`) và loại các tệp `.woff2` khỏi Workbox `globPatterns` (`OPTIONAL_FONT_FILES`), không làm tăng tải đầu của app.
7. **Bảo vệ Tập 1–6 bằng 0% sửa dữ liệu DB và 0 dòng sửa trong `volumes/korean-general/book-1..6/`:** cả 6 cuốn chỉ cập nhật một lần tại `series/korean-general/kit.tsx` và khóa hồi quy bằng test baseline + lưới 8 px.

## Các phương án đã loại

- **Tiếp tục thêm cờ boolean/enum vào `EbookTemplateKit` và override CSS:** làm Core phình `if/else`, dễ vỡ DOM và gây xung đột chéo giữa các cuốn sách.
- **Viết lại bằng cây kế thừa `class` OOP (`abstract class BaseBookFactory`):** xung đột với React Hooks, phá tree-shaking/code-splitting chunk PWA và dính lỗi Fragile Base Class (trái [`docs/product/features/ebooks/architecture.md`](../product/features/ebooks/architecture.md) §2).

## Hệ quả

- Thêm cuốn sách mới với ngôn ngữ trình bày khác hẳn (sách luyện thi, sách đọc, vở tập viết) chỉ cần cài Strategy và Volume mới, không sửa Core và không rủi ro hồi quy Tập 1–6.
- `architecture-guard.test.ts` khóa cứng 4 luật mới: cấm `core/strategies/` import ngược `series/`/`volumes/`, bắt buộc 100% kit khai báo tường minh `strategies`, cấm cờ rẽ nhánh đặc thù trên `EbookTemplateKit`, cấm CSS `:has(> div` chọc DOM Core.
- Cần một đợt tách `exercise-blocks.tsx` và `chart-block.tsx` có test baseline bảo vệ trước khi triển khai giao diện hoàn thiện cho `topik/topik-2-recipe`.

## Bổ sung 2026-12-23 (UI-7: giữ kiểu trình bày của sách ngoài Core)

Trong đợt xây bộ ba cuốn **Korean Grammar in Use**, một số kiểu trình bày theo `appearance` (`speech-bubble`, `passage-box`, `columns-2/3`, `picture-right`, `picture-left`, `translation-box`, `word-forms`, `overlay`, `numbers`, `grid-*`), lớp CSS `kgiu-*` và hai cờ boolean trên `QuestionPresentationStrategy` (`inlineFlowFill`, `retryIncorrectAndReveal`) đã rò vào `src/core/`, làm phình kích thước file Core và tạo 29 selector CSS bám thứ tự thẻ con của Core.

### Quyết định bổ sung

1. **Core chỉ truyền `appearance`, không đọc nghĩa của nó:** trong `core/blocks/`, `core/renderer/`, `core/strategies/` và `core/kit/context.tsx` không còn phép so sánh, `switch`, `includes`/`has` hay bảng tra theo giá trị `appearance`. `fallbackReadingKit` (`core/kit/reading/`) chỉ được đọc giá trị chung (`prose`, `formula`).
2. **Tách Strategy thứ 6 — `ExerciseBehaviorStrategy` (`core/strategies/exercise-behavior.ts`, TypeScript thuần không JSX):** thay thế cờ boolean `retryIncorrectAndReveal`. Cung cấp hai bản cài sẵn: `lockOnCheckBehavior` (mặc định: khóa sau khi kiểm tra) và `retryThenRevealBehavior` (KGIU: cho làm lại câu sai trước khi bấm xem đáp án và tính điểm theo từng câu với bài điền nhiều chỗ trống). Khai báo tường minh ở 100% kit.
3. **Ủy quyền bố cục bài điền, nhóm câu hỏi và các khối đặc thù bằng mảnh có tên:**
   - `QuestionPresentationStrategy` mở thêm `FillBody`, `FillItem` và `ItemGroups` (bỏ `inlineFlowFill`); Core dựng dữ liệu, chấm điểm, khóa, ARIA và hai bộ dựng ruột (`renderStandardBody` / `renderInlineFlowBody`), còn kit tra kiểu theo bảng `Record<appearance, layout>` (ví dụ `series/korean-grammar-in-use/fill-layouts.tsx`).
   - `EbookOptionalCapabilities` mở thêm `DialogueBlock`, `ExampleBox`, `LabeledDiagram` (cùng `IllustrationGallery` đã có); Core giữ bản mặc định sạch không phân nhánh theo `appearance`, kit nhận mảnh có tên và tự vẽ kiểu bản in.
4. **Móc CSS có tên (`data-slot`, `data-sticky-col`):** thay toàn bộ selector bám cấu trúc thẻ con (`.eb-dialogue > div:first-child`, `.eb-example-line-source > p`, `[data-block-kind="artifact-card"] > div`, `.eb-image-placeholder > span`, `table.eb-cue-table-sticky > tbody > tr > td:first-child`) bằng móc tường minh do Core đặt (`data-slot="dialogue-body"`, `data-slot="source-text"`, `data-slot="artifact-surface"`, `data-slot="placeholder-label"`, `data-sticky-col="true"`).
5. **Strategy tùy chọn `text` (`TextPresentationStrategy`, `core/strategies/text-contracts.ts`) và `ExerciseBehaviorStrategy.idleCheckButton`:** cách đặt chữ chạy và trạng thái nút Kiểm tra khi chưa có gì để chấm do kit chọn. Không khai `text` thì Core vẽ như sách đã phát hành; `published-books-drawing.test.tsx` ghim điều này cho mọi tập ngoài KGIU và cho chế độ đọc. Strategy tùy chọn `wideTables` (cách giữ bảng rộng khi cuộn) thuộc về sách chứ không thuộc về chế độ, nên gốc sách đọc nó từ kit của tập ở cả chế độ đọc. Hai strategy tùy chọn `translations` (cách hiện lời dịch) và `itemPictures` (cỡ tranh của một mục bài tập) cũng thuộc về sách; `readingKitFor(kit)` ghép cả ba vào kit đọc chung, sách không khai thì nhận đúng kit đọc chung.
6. **Khóa tự động bằng 5 guard bổ sung trong `architecture-guard.test.ts` (G-a..G-e):**
   - **G-a:** cấm lớp/thuộc tính riêng của `series/` và `volumes/` xuất hiện trong `src/core/`.
   - **G-b (AST TypeScript):** cấm đọc nghĩa `appearance` trong `core/blocks/`, `core/renderer/`, `core/strategies/`, `core/kit/context.tsx`.
   - **G-c:** khóa giới hạn dòng (≤ 300 dòng cho file mới/được tách ở `core/blocks/`, `core/strategies/`, `primitives/book-cue-table.tsx` và `series/korean-grammar-in-use/*.{ts,tsx,css}`; `exercise-session.tsx` ≤ 328; `content-blocks.tsx` ≤ 1.261).
   - **G-d (AST TypeScript):** cấm thành viên kiểu `boolean` trên mọi interface `*Strategy`.
   - **G-e:** mở rộng cấm `:has(> div` sang cả `series/` và cấm selector `.eb-… > thẻ`, `[data-block-kind…] > thẻ` trong CSS của series và volume.

## Sửa đổi

### 2026-12-26: guard thành luật có mã, thêm năm luật giữ pattern (ADR-0016)

[ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md) không đổi kiến trúc của ADR này; nó đổi máy giữ kiến trúc đó:

- Các guard G-a đến G-e và các luật ranh giới ở trên không còn là vòng lặp trong `architecture-guard.test.ts`. Chúng là mười hai luật có mã của lệnh `pnpm --filter @memox/ebook-templates run guard` (trong `lint` của package), nợ cũ ghi trong `packages/ebook-templates/series-conformance.json` và so với cây mã của `main`. File test chỉ còn ca mẫu của từng phép kiểm.
- G-c (cỡ file) dùng luật 9 của [ADR-0014](0014-ebook-series-conformance.md): 300 dòng, hoặc số dòng file đó có trên `main` nếu lớn hơn; không còn mức gõ tay theo tên file.
- Đo bằng 13 phép sửa cố ý cho thấy 5 phép phá pattern đi qua mọi guard. Năm luật mới đóng chúng: kit chỉ là thứ `defineEbookKit` trả về (Builder), tập nhận kit của bộ nguyên vẹn (Abstract Factory), Core không gọi tên bộ và chỉ lấy strategy qua kit (Strategy), chỉ `core/schema/grading.ts` tạo kết quả chấm (Guard Chain).

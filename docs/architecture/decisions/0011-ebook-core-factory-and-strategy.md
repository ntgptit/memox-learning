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
2. **Hoàn thiện Abstract Factory bằng Composition + Functional Builder:** mọi `EbookTemplateKit` được khởi tạo qua `defineEbookKit` / `extendEbookKit`, gồm 3 phần: `coreKit`, `optionalCapabilities` và `strategies` (bắt buộc khai báo tường minh cho **100% kit**: `koreanGeneralSeriesKit`, `topikRecipeKit`, `fallbackReadingKit`). Xóa các cờ rẽ nhánh `asideColumn` và `chartStyle`. **Không dùng kế thừa `class extends`** ở tầng UI React.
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

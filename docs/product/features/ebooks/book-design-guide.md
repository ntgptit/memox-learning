# Ebook — Sổ tay Thiết kế Sách & Dựng Template Kit (`@memox/ebook-templates`)

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Áp dụng khi thiết kế ngôn ngữ thị giác cho tập/bộ sách mới, mở rộng Core v2, hoặc tinh chỉnh giao diện đọc trên Desktop và Mobile. Xem thêm: [Kiến trúc 4 cấp](architecture.md) · [ADR-0011](../../../architecture/decisions/0011-ebook-core-factory-and-strategy.md) · [Bài học & Cạm bẫy](lessons-learned.md).

---

## 1. Quy trình phân tích bản in nguồn (PDF Design Analysis)

Trước khi viết một dòng CSS hay React nào cho một cuốn sách mới, luôn thực hiện **Phân tích bản in định lượng** thay vì ước lượng bằng mắt:

1. **Phân loại PDF nguồn ngay từ đầu:**
   - **PDF bản số có lớp chữ (born-digital, ví dụ Tập 6):** dùng `pdftotext` / `PyMuPDF` kiểm tra lớp chữ, màu vector và font gốc; cẩn thận các ký tự PUA / số đóng khung bị ánh xạ font riêng.
   - **PDF chỉ có trang quét (scan-only, ví dụ Tập 1–5, TOPIK II):** xuất toàn bộ trang thành JPG nhất quán (`p001.jpg…`), đặt `pageFileOffset` trong `books.json` ngoài git (EB8).
2. **Đo thực địa trên lưới 8px/32px:**
   - Chọn 12–20 trang đại diện phủ hết mọi `pageKind` (bìa chương, lý thuyết/công thức, bảng từ vựng/Ranking, hội thoại, bài đọc, bài tập, đề thi thử, phụ lục).
   - Quy chuẩn khung trang về bề rộng mục tiêu Desktop (thường `860px`, ví dụ `max-w-215`) và phủ lưới `8px` nhỏ / `32px` lớn để đo chính xác tỉ lệ cột, chiều cao dải tiêu đề, kích thước huy hiệu, khoảng cách dọc giữa câu hỏi.
3. **Lấy mẫu RGB trực tiếp & ánh xạ sang WCAG AA (Sáng & Tối):**
   - Đo RGB của màu nhận diện từng cụm chương (`primary`, `secondary`, `tertiary`, `quaternary`), màu mực chính, mực phụ, màu dẫn chứng, màu viền bảng/ô lưới.
   - Không bê nguyên màu scan nhạt lên chữ web: điều chỉnh độ tối vừa đủ để mọi chữ thường đạt **≥ 4,5:1**, chữ lớn (≥ 24px hoặc đậm ≥ 18,66px) và viền ô nhập/khung bài tập đạt **≥ 3:1** trên **cả nền Sáng lẫn nền Tối**.
   - Nếu chữ nằm trên nền họa tiết trang trí (`svg`/`img` tuyệt đối như băng hanji đầu chương), bắt buộc kiểm tương phản **theo từng pixel** (`grid-ebook.mjs`) chứ không chỉ đo trên màu nền phẳng.
4. **Phân tách ngôn ngữ hình học theo thể loại sách:**

| Chiều thiết kế | Giáo trình nhiều tập (`korean-general/book-1..6`) | Sách luyện thi song song lời giải (`topik/topik-2-recipe`) |
|---|---|---|
| Hệ màu cụm | 3 cụm (`primary`, `secondary`, `tertiary`) xoay theo bài | 4 cấp (`primary` 3급 · `secondary` 4급 · `tertiary` 5급 · `quaternary` 6급) |
| Bố cục trang Desktop | Khung trang đơn xếp dọc (`stackedPageLayout`) | Lưới 2 cột bất đối xứng **`2.1fr : 1fr`** (`createSplitAsidePageLayout`, ~68% : 32%, `gap: 24px`) đặt cột `해설` bên phải câu hỏi |
| Khung lời giải | Không có cột bên; ghi chú đặt trong `NoteCallout` | Khung chữ L bo góc trên trái `╭── [해설] ────`, nét liền mảnh `1px solid`, nối dọc xuyên nhiều hàng, hỗ trợ `continuation: true` trên trang tiếp nối |
| Phong cách câu hỏi | `textbookQuestionStrategy` (nút chọn, nối cặp, điền khuyết, bảng) | `examPaperQuestionStrategy` (đề thi TOPIK sạch, số câu chuẩn đề, lựa chọn 1 cột hoặc 4 cột ngang `choiceLayout: 'row'`, dòng nguồn `TOPIK Ⅱ 〈...〉` căn phải đáy cột trái) |
| Biểu đồ | `screenChartStrategy` (đa sắc hài hòa màu cụm, có kiểm khoảng cách OKLab) | `printChartStrategy` (tông mực in xám/đậm dịu, nhãn đối tượng góc dưới phải `captionBadge`, hỗ trợ thẻ phương án là biểu đồ `options[].chart`) |
| Mặt viết | `notebookWriteStrategy` (vở kẻ dòng, email, thư, dịch) | `wongojiWriteStrategy` (ô vuông 원고지 20 cột cho câu 53–54, ô gọn 2 dòng cho câu 51–52, hỗ trợ chế độ bài mẫu `displayModelInGrid`) |
| Nút nghe | `capsuleAudioStrategy` (viên thuốc có nhãn track) | `headphoneAudioStrategy` (biểu tượng tai nghe 2 tông màu: vòm & số track màu than, 2 ốp tai màu đỏ gạch) |

---

## 2. Hệ chữ & Phân cấp thị giác (Typography Rules)

Bài học đắt giá từ đợt hoàn thiện TOPIK II (PR #931–#936): **tuyệt đối không đánh đổi họ chữ (font-family) đặc trưng của bản in khi sửa cỡ chữ (font-size) hay căn chỉnh**.

1. **Phân tách vai trò họ chữ (Sans vs Serif):**
   - **Nội dung đề thi / đoạn đọc / phương án câu hỏi / đoạn văn mẫu bản in (`--tr-serif` / Noto Serif KR):** giữ đúng họ chữ có chân nếu bản in dùng chữ có chân (như đề thi TOPIK II), để người học quen mặt chữ khi đi thi thật.
   - **Điều khiển UI, nhãn mục lục, lời giải `해설`, công thức, bảng biểu, ghi chú, bản dịch tiếng Việt (stack sans kế thừa của app / `--tr-sans` trong `topik/topik-2-recipe`):** luôn dùng chữ không chân (`sans-serif`), **không để bản dịch tiếng Việt thừa hưởng `serif`** từ đoạn đọc hay hội thoại.
2. **Phân cấp cỡ chữ & trục căn chỉnh câu hỏi (UI-01 → UI-10):**
   - **Số thứ tự câu hỏi:** vừa tầm với nội dung câu hỏi (không phóng quá to gây lệch trục), **căn thẳng đường cơ sở / mép trên** với dòng đầu của nội dung câu hỏi, khoảng cách số → chữ gọn gàng.
   - **Đáp án không được lớn hơn câu hỏi:** cỡ chữ phương án ≤ cỡ chữ thân câu hỏi để giữ đúng phân cấp thị giác (câu hỏi là chủ thể, phương án là tầng con).
   - **Câu hỏi và phương án đồng nhất họ chữ** trong cùng một bài tập (không để câu hỏi sans còn phương án serif trừ khi bản in cố ý phân biệt đề chung và bài đọc).
   - **Không ngắt dòng giữa cặp ngoặc trống:** cụm `(     )` hoặc `(  ㉠  )` phải bọc `whitespace-nowrap` để không bao giờ tách `(` cuối dòng và `)` đầu dòng sau trên màn 360px.
   - **Phân tách giữa các câu hỏi & trạng thái đang chọn:** khoảng cách giữa 2 câu hỏi liên tiếp phải lớn hơn rõ rệt khoảng cách giữa các hàng phương án (ví dụ `mt-8` đến `mt-10` giữa câu hỏi vs `gap-2` giữa các phương án); đáp án đang chọn phải có viền rõ nét (≥ 1,5px, màu nhấn đậm, không giống trạng thái disabled) và màu chữ đủ nổi bật (đạt AA).
   - **Gạch chân trong câu (`__text__`):** độ dày gạch chân mảnh, sắc nét (`text-decoration-thickness: 1px` hoặc `1.5px`, `text-underline-offset` thoáng), không dùng gạch chân dày cộm gây đè chân chữ Hangul/tiếng Việt.

---

## 3. Kiến trúc Core v2 & Hợp đồng dựng Volume Kit (`ADR-0011`)

Toàn bộ mã template nằm trong workspace package `packages/ebook-templates/src/` (`@memox/ebook-templates`) và phải tuân thủ kiến trúc 4 cấp `Core → Series → Volume → Chapter`:

### 3.1. Headless Core + Abstract Factory + 6 Strategy
- **Core là Headless cho hành vi:** mọi Zod schema (`./schema`), chấm điểm, lưu đáp án qua `EbookRuntimeHost`, kiểm tra thiếu media, i18n, ARIA và điều hướng đều sống ở `core/`. Core chỉ truyền `appearance` xuống kit, **không** rẽ nhánh theo tên `appearance` cụ thể và **không** nhân bản logic bài tập vào từng `volume/`.
- **Khởi tạo Kit qua Functional Builder (`defineEbookKit` / `extendEbookKit`):**
  - Mỗi `EbookTemplateKit` gồm đúng 3 phần tường minh:
    1. `coreKit` (bắt buộc): `PageFrame`, `ChapterHeader`, `SectionHeading`, `ExampleFrame`, `DialogueItem`, `VocabChip`, `AnswerLine`, `ItemNumber`, `NoteCallout`, `IllustrationFrame`.
    2. `optionalCapabilities` (tùy chọn): chỉ khai báo những capability tập sách dùng (`WritingGridCell`, `WordBank`, `CueTable`, `MatchConnector`, `IllustrationGallery`, `LabeledDiagramOverlay`, `LabeledDiagram`, `DialogueBlock`, `ExampleBox`, `SpeakingDrill`, `ExerciseMatch`, `MissingPicture`…). Nếu tập không cung cấp, Core rơi về bản mặc định sạch.
    3. `strategies` (**bắt buộc khai báo tường minh trên 100% kit**, gồm `koreanGeneralSeriesKit`, `topikSeriesKit`, `kgiu*Kit`, `fallbackReadingKit`): `pageLayout`, `chart`, `question`, `exerciseBehavior`, `writeSurface`, `audioTrigger`. Không thêm thành viên kiểu `boolean` vào interface `*Strategy`. Thêm một strategy tùy chọn là `text` (`TextPresentationStrategy`: thẻ ngôn ngữ ở gốc sách, dấu ★ và dạng ngữ pháp, xuống dòng trong câu điền, bề rộng ô trống theo đáp án): kit không khai thì chữ vẽ y như sách đã phát hành.
- **Grading Guard Chain (`core/schema/grading.ts`):** mọi dạng bài tập đi qua đúng thứ tự bất biến:
  `context → missing media (unavailable_media) → ungraded (draft/omit) → unanswered → evaluate`.
  Nhờ đó khi mất mạng thiếu ảnh/audio, bài tập không bao giờ bị chấm sai oan.

### 3.2. Các luật khóa tự động (lệnh guard của package)
Mọi PR đụng `packages/ebook-templates/` phải đi qua bộ guard tĩnh (không dựa vào trí nhớ). Guard là một lệnh, `pnpm --filter @memox/ebook-templates run guard` (khoảng 2 giây, bước cuối của `lint` của package, [ADR-0016](../../../architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md)); nợ cũ của từng luật ghi trong `packages/ebook-templates/series-conformance.json`, chỉ được giảm:
1. **Cấm `core/strategies/` import ngược `series/` hoặc `volumes/`.**
2. **100% kit phải khai báo đầy đủ 6 `strategies` tường minh** (không ngầm định cờ rẽ nhánh, cấm thành viên `boolean` trên `*Strategy` — **G-d**).
3. **Cấm cờ đặc thù sách trên `EbookTemplateKit`** và **cấm Core đọc nghĩa `appearance` hay nhắc lớp riêng của sách** (**G-a**, **G-b**).
4. **Cấm CSS hack `:has(> div` và selector bám thẻ con `.eb-… > thẻ` / `[data-block-kind…] > thẻ`** trong cả `series/` và `volumes/` (**G-e**; dùng móc `data-slot` do Core đặt). Khóa cỡ file ≤ 300 dòng cho file mới/tách (**G-c**), cấm `Core` import tĩnh `registry`/`volumes`, cấm import chéo giữa các `Volume`, cấm `./schema` import React, và cấm `@media` không scope dưới `[data-book="<templateKey>"]`.
5. **Tập theo bộ ([ADR-0014](../../../architecture/decisions/0014-ebook-series-conformance.md)):** thư mục của mọi tập, kể cả tập đầu tiên và duy nhất của một bộ, chỉ có `index.ts`, `manifest.ts`, `styles/palette.css`; CSS của tập chỉ gán token; code của tập chỉ khai báo (không import package, không lấy giá trị từ Core ngoài `core/schema/`, không gọi `defineEbookKit`/`extendEbookKit`, không định nghĩa hàm hay component); token của tập phải là token Core hoặc series khai hay đọc; class và token mang tiền tố của bộ (`kg-`, `kgiu-`, `sj-`, `tr-`, khai ở `series-conformance.json`); series không nhắm riêng một tập và không đọc `templateKey` hay `data-book`; `src/` chỉ có `core/`, `series/`, `volumes/`; bộ mới phải có dòng `classPrefix` trên `main` trước khi có tập đầu tiên (PR riêng, chủ dự án duyệt); file code và CSS của series và tập không quá 300 dòng, file đã dài hơn trên `main` không dài thêm. Vi phạm cũ nằm trong `baseline` (chỉ được giảm). Test so với cây mã của `main` lúc nhánh rẽ ra: nhánh thêm vi phạm thì đỏ dù sửa baseline, và ngoại lệ chỉ có hiệu lực khi đã nằm trên `main` (PR riêng gồm ADR và dòng `exceptions`, chủ dự án duyệt).
6. **Bộ theo khung ([ADR-0015](../../../architecture/decisions/0015-ebook-series-skeleton.md)):** `series/<bộ>/` chỉ có `index.ts`, `schema.ts`, `kit.tsx`, `fonts.ts` và sáu thư mục `model/`, `ui/`, `strategies/`, `blocks/`, `styles/`, `fonts/`, không lồng thêm tầng (`series-layout`); `index.ts` của tập import từ bộ đúng `series/<bộ>/index.ts` và import nó trước `./styles/palette.css`, `manifest.ts` chỉ import `series/<bộ>/schema.ts`, `registry.ts` không import file nào của bộ (`series-door`); trong bộ, import đi một chiều `model ← ui ← strategies/blocks ← kit.tsx ← index.ts`, `model/` và file schema không React, CSS chỉ nạp ở `index.ts` và `fonts.ts` (`series-layers`); kit tên `<bộ>SeriesKit` hoặc `create<Bộ>SeriesKit` và chỉ dựng ở `kit.tsx`, file trong `strategies/` tên `<ô>-strategy` theo ô của `EbookStrategies`, custom block là cặp `blocks/<tên>.tsx` + `blocks/<tên>.schema.ts` (`series-names`). `korean-general` và `topik` đạt cả bốn luật và là bộ mẫu; `sejong` và `korean-grammar-in-use` còn nợ trong baseline, chỉ được giảm. Trong toàn `src/`: không `import()` có đích tính toán, không `import.meta.glob`, `@import` chỉ trỏ file cùng thư mục (`architecture-guard.test.ts`, không có baseline).
7. **Bốn pattern của Core không bị đi vòng ([ADR-0016](../../../architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md)):** kit chỉ là thứ `defineEbookKit` hoặc `extendEbookKit` trả về, object viết tay không qua typecheck và không được ép kiểu thành kit (`kit-built-by-builder`); `index.ts` của tập đặt `kit:` bằng đúng tên import từ cửa của bộ, không spread, không sửa, không gọi builder (`volume-kit-from-door`); Core không viết tên bộ, kể cả dạng `startsWith('<bộ>/')` hay `[data-book^="<bộ>/"]` (`core-names-book`); ngoài `core/kit/` và `core/strategies/`, Core chỉ import kiểu từ `core/strategies/` và lấy strategy qua `useKit().strategies` (`core-strategy-from-kit`); chỉ `core/schema/grading.ts` tạo kết quả chấm, nơi khác không dựng `{ itemId, status }` và không gán `status` một trạng thái chấm (`grade-only-in-grading`).

### 3.3. Kit ở Series ngay từ cuốn đầu
- Cuốn đầu tiên của một bộ sách dựng kit ở `series/<series>/` và chỉ để ba file ở `volumes/<series>/<volume>/` (chủ dự án 2026-12-26, thay câu cũ "cuốn đầu viết độc lập trong volume"). Lý do: cuốn sau thường dựng từ cuốn trước; kit nằm sẵn ở series thì cuốn sau chỉ là bảng màu, kit nằm trong tập thì phải gỡ ra trước và việc đó hay bị thay bằng chép.
- Mỗi cuốn chỉ là bảng màu (ADR-0014). Cuốn cần khác đi thì: (1) series đọc một token, cuốn gán giá trị; (2) viết component ở series, dữ liệu chọn bằng `appearance` hoặc `index.ts` của cuốn truyền một lựa chọn có tên cho hàm dựng kit của series; (3) không làm được bằng hai cách đó thì viết ADR và thêm một dòng `exceptions`, chủ dự án duyệt. **Cấm tuyệt đối kế thừa OOP `class extends`** ở tầng React UI.
- Mọi thay đổi ở Core phải giữ **0% hồi quy cho Tập 1–6 và TOPIK đã xuất bản** (`core-regression-baseline.test.tsx`, `published-books-drawing.test.tsx`). Hành vi hay kiểu vẽ mới, kể cả bản vá chung như cỡ ô trống, viền focus, nút bị khoá, đều do kit bật qua strategy hoặc CSS của bộ sách; mặc định của Core là hình đang phát hành, cả ở chế độ đọc. Trước khi gộp, vẽ các chương đã phát hành bằng bản `main` và bản nhánh rồi so từng trang ở 1280 và 360 px, cả lúc chưa làm, đã chấm và ở chế độ đọc.

### 3.4. Bảng chọn: Thêm Core Block vs Optional Capability vs Strategy vs Custom Block

| Nhu cầu gặp trong sách mới | Chọn cơ chế nào | Điều kiện bắt buộc |
|---|---|---|
| Dạng cấu trúc xuất hiện ở nhiều bộ sách (biểu đồ, bộ bài tập nhiều phần, lời giải) | Mở rộng `Core Block` / `optional()` trên `schemaVersion: 1` | Kiểm tương thích client cũ (`migrator.ts`), `inline-emphasis-guard`, `text-field-reach`, tăng `templateVersion` nếu thêm thành viên union đóng |
| Khác hẳn cách trình bày 1 khối đã có (bố cục 2 cột, đề thi, 원고지, tai nghe) | Viết `Strategy` mới trong `series/<bộ>/strategies/<ô>-strategy.tsx` (cắm ở `kit.tsx` của bộ) hoặc `core/strategies/` | Không đổi Zod schema nếu không cần; không đụng kit sách cũ |
| Khối đặc thù chỉ có ở đúng 1 đầu sách (ví dụ `q53-infographic`, `recipe-pattern`, `listening-transcript`) | `custom-block` trong `series/<bộ>/blocks/`: cặp `<tên>.tsx` + `<tên>.schema.ts`, thêm vào `blocks/renderers.ts` và `schema.ts` của bộ | `customTypeId` đúng namespace `<series>/<vol>:<name>`, `payloadVersion`, validator Zod thuần trong `blocks/<tên>.schema.ts`, có bản `reading` dự phòng và `fallbackText` an toàn (không lộ đáp án!) |
| Biến thể thẻ tư liệu (`artifact-card.variant`) | Thêm vào danh sách mở `ARTIFACT_CARD_VARIANTS` ở Core | Chỉ tận dụng các trường có sẵn (`title`, `fields`, `lines`, `avatarAssetId`, `placement`), app cũ rơi về thẻ mặc định |

### 3.5. Muốn thêm kiểu trình bày thì sửa ở đâu?

| Muốn thêm / đổi kiểu trình bày cho… | Sửa ở đâu | Không được sửa |
|---|---|---|
| Một `appearance` mới của `exercise-fill` (bố cục câu hoặc khung bài) | Thêm một dòng trong bảng `Record<appearance, layout>` ở `series/<bộ>/ui/fill-layouts.tsx` (cắm qua `strategies.question.FillItem` / `FillBody`; `korean-grammar-in-use` chưa vào khung nên file này còn ở gốc bộ) + CSS theo đối tượng trong `series/<bộ>/styles/` | `core/blocks/exercise-fill*.tsx` |
| Bố cục nhóm câu hỏi (`groups` trong bài tập) | `strategies.question.ItemGroups` trong `series/<bộ>/strategies/question-strategy.tsx` | `core/blocks/exercise-groups.tsx` |
| Xem đáp án cho `exercise-table`, `exercise-order`, `exercise-set` trong bộ Korean Grammar in Use | Chưa nối: ba cuốn không dùng ba loại này. Nút "Xem đáp án" của kit sẽ khoá ô của bảng và bài sắp xếp mà không hiện đáp án, còn `exercise-set` không có nút. Trước khi dùng loại nào trong bộ này, cho view của Core nhận `isAnswerRevealed` như `exercise-choice` và `exercise-match` đang nhận | Đưa dữ liệu vào sách rồi mới nối |
| Hành vi khóa / làm lại câu sai / xem đáp án / cách gom điểm | Viết một `ExerciseBehaviorStrategy` thuần (không JSX, không cờ boolean) trong `core/strategies/` rồi khai báo trong `strategies.exerciseBehavior` của kit | Thêm cờ boolean vào `QuestionPresentationStrategy` hay `EbookTemplateKit` |
| Cách đặt chữ chạy (★, dạng ngữ pháp, xuống dòng trong câu điền, bề rộng ô trống, dấu câu dính ô trống, thẻ ngôn ngữ) | Khai `strategies.text` trong kit của bộ sách | `core/primitives/book-inline-text.tsx`, `book-blank-input.tsx` |
| Giữ cột đầu và báo còn cột bên phải của bảng rộng, cả ở chế độ đọc | Khai `strategies.wideTables` trong kit; gốc sách ghi `data-wide-tables`, CSS của Core đọc thuộc tính đó. Hành vi nào phải còn ở chế độ đọc cũng theo cách này: không viết dưới `[data-book=…]`, vì chế độ đọc không ghi `data-book` | `core/primitives/book-cue-table.tsx`, luật cuộn bảng trong `core/styles/primitives.css` |
| Cách hiện lời dịch (ẩn lời trùng chữ gốc, lời dịch dưới câu điền, lời dịch dưới tiêu đề) và cỡ tranh của một mục bài tập, cả ở chế độ đọc | Khai `strategies.translations` và `strategies.itemPictures` trong kit. Sách có lời dịch câu điền nói ra đáp án thì khai `fillSentences: 'without-answer'`: lời dịch đó chỉ hiện khi câu đã khoá, hoặc hiện ngay nếu chính nó ghi chỗ trống. Hai strategy này cùng `wideTables` (giữ cột đầu, và ở chế độ đọc giữ bề rộng dễ đọc cho cột câu ví dụ) và `exerciseBehavior` (khoá câu, xem đáp án) thuộc về sách: `readingKitFor` chuyển chúng sang kit của chế độ đọc. Nút "Hiện bản dịch" tính từ `core/blocks/exercise-translations.ts`, cùng danh sách với phần vẽ: view nào vẽ thêm một lời dịch thì thêm lời đó vào đây | `core/kit/reading/index.tsx`, `core/blocks/translation-text.ts` |
| Kiểu vẽ `dialogue`, `example-box`, `labeled-diagram`, `illustration-gallery`, `cue-table`, `speaking-drill`, `exercise-match` theo `appearance` | Cài `optionalCapabilities` tương ứng (`DialogueBlock`, `ExampleBox`, `LabeledDiagram`, `IllustrationGallery`, `CueTable`, `SpeakingDrill`, `ExerciseMatch`) trong `series/` hoặc `volume/` | Thêm `if (block.appearance === ...)` vào `core/blocks/content-blocks.tsx` hoặc `core/kit/context.tsx` |
| Kiểu CSS cho một phần tử nằm trong markup của Core | Nếu chưa có móc tên, thêm `data-slot="..."` ở Core rồi viết selector `[data-slot="..."]` trong CSS của series/volume | Viết selector `.eb-… > div:first-child` hay `:has(> div)` bám cấu trúc thẻ con |
| Màu sắc riêng từng cuốn trong cùng bộ | Token trong `volumes/<bộ>/<cuốn>/styles/palette.css` (scope dưới `[data-book="<templateKey>"]`); series đọc token đó | Viết thuộc tính vẽ (`display`, `padding`…) trong CSS của cuốn |
| Nhãn mục, trang mở chương, hình hay bố cục chỉ một cuốn trong bộ có | Component và CSS ở `series/<bộ>/`, mở cho cả bộ; dữ liệu chọn bằng `appearance`, hoặc `index.ts` của cuốn truyền lựa chọn có tên cho hàm dựng kit của series (ADR-0014) | Tạo `volumes/<bộ>/<cuốn>/kit/`; viết selector `[data-book="<bộ>/<cuốn>"]` hay so `templateKey` trong `series/`; đưa tên sách vào `core/` |

---

## 4. Thiết kế Study-Guide Annotations & Trải nghiệm Luyện thi

Đúc kết từ bộ TOPIK II (`docs/architecture/ebook-study-guide-annotations-design.md` và 7 vòng phản biện + thực chiến người dùng):

1. **Tách chế độ sư phạm (`studyGuideMode`):**
   - **`worked-example` (`기출문제`):** mặc định hiện `해설`, dẫn chứng màu, mũi tên; cho phép người học ẩn đi để tự làm lại.
   - **`after-check` (`예상문제`, `실전모의고사`):** mặc định **ẩn hoàn toàn** (fail-closed) cả cột `해설`, lời thoại `listening-transcript`, dẫn chứng màu `==...==`, huy hiệu `@A/@B/@C`, mũi tên và `transcriptFallback` khi offline. Chỉ mở khóa **đúng khối/câu đã được kiểm tra** (`checked === true` đúng `exerciseVersion`, không `outdated`).
2. **Đặt điều khiển "Ẩn/Hiện hướng dẫn" gọn vào thanh menu trình đọc:**
   - Không lặp nút "Ẩn hướng dẫn để tự làm" to nổi trên từng trang sách làm nhiễu không gian đọc (phản hồi người dùng PR #936); gom công tắc cấp chương/trang vào menu hoặc thanh điều khiển gọn của trình đọc.
3. **Đồng bộ lời thoại nghe (`listening-transcript`) với `해설`:**
   - Lời thoại phải cùng thang cỡ chữ, khoảng cách và phong cách hộp gọn với khu `해설` — không để lời thoại nằm lạc quẻ với cỡ chữ lớn hơn cả bài giải.
4. **Hành vi nút Kiểm tra & Thông điệp rõ ràng (PR #935–#938):**
   - Nếu khối nhiều câu đòi làm đủ mới mở lời giải chung (hoặc mở theo từng câu đã kiểm), thông điệp phải khớp 100% hành vi thực tế; **ngay khi đã hiển thị đáp án/lời giải**, lời nhắc *"Hãy hoàn thành bài làm để xem đáp án"* bắt buộc phải ẩn đi.
5. **Chế độ bài tập viết theo độ dài câu:**
   - Câu viết ngắn điền 1 câu (TOPIK Q51/52): ô nhập gọn **2 dòng** (`rows={2}`), không để khung textarea cao lãng phí màn hình mobile.
   - Câu viết đoạn/bài luận (TOPIK Q53 200–300 chữ, Q54 600–700 chữ): dùng lưới **원고지** 20 cột trên Desktop (và khung nhập + đếm ký tự thân thiện trên Mobile), viền dọc và viền ngang **mỏng đều `1px`** (tuyệt đối không làm viền dọc dày hơn viền ngang — lên mobile bị thô và rối).
6. **Thẻ quảng cáo / Biển hiệu & Bảng Ranking:**
   - Các câu đọc dạng biển quảng cáo/thông báo (TOPIK Q5–8) dùng thẻ `artifact-card` (`ad-banner`, `notice-banner`, `flyer`) có khung và bố cục đúng chất biển quảng cáo thay vì đổ chữ phẳng.
   - Bảng `Ranking` kích hoạt kiểu ruy-băng khi `caption` khớp `/^Ranking\b/` và **không đặt `badge` góc**; cột 0 **chỉ chứa số thứ tự 2 chữ số** (`01`, `02`…) để nằm gọn trong vòng tròn `28×28px`, tuyệt đối không nhét thêm chữ như `01 집` vào cột 0.

---

## 5. Chuẩn Responsive Mobile (360px) & Desktop (1440px)

Mọi kit và màn Ebook bắt buộc thỏa mãn 8 quy tắc đã kiểm chứng thực tế trên điện thoại thật:

1. **Tận dụng tối đa chiều ngang 360px:** trên màn hình hẹp, không thụt lề cả khối nội dung câu hỏi theo độ rộng của cột số thứ tự; căn mép nội dung sát lề tiêu chuẩn của điện thoại để mỗi dòng chữ rộng và dễ đọc.
2. **0px tràn ngang ở mọi bề rộng (`360 / 768 / 1280 / 1440 px`):**
   - Bảng rộng và biểu đồ đặt trong khung cuộn ngang độc lập (`overflow-x: auto`, `role="region"`, `tabIndex={0}`), không làm `document.documentElement.scrollWidth > window.innerWidth`.
   - Tiêu đề căn giữa (`h3` trong `artifact-card`) luôn có `max-w-full` và `break-words` để chuỗi không khoảng trắng không tràn mép thẻ.
   - Bảng số liệu `.sr-only` của biểu đồ phải có kích thước 1px và bị loại trừ đúng cách khỏi phép đo tràn ngang/clipping.
3. **Mũi tên dẫn chứng trên Mobile:** SVG `EvidenceOverlay` chỉ hiện từ `sm:` (`≥ 640px`); dưới `640px` tự chuyển sang chip dẫn chứng gọn ngay dưới phương án khi Study Guide bật.
4. **Thứ tự Bản dịch → Nút nghe:** trong khối hội thoại / câu nghe có dịch, đặt dòng dịch tự nhiên trước hoặc tách hàng hợp lý với biểu tượng nghe để không chen ngang dòng chữ; mọi nút tương tác đạt vùng chạm tối thiểu **`44×44px`** (kể cả bằng pseudo-element hit area).
5. **Bài nối (`exercise-match`):** hàng tên + lựa chọn thẳng mép với lưới ảnh, không để nhãn chữ dài bên trái bị cột nút đáp án bên phải đè cắt ở `768px` / `640px` / `360px` (đo bằng `measure-match-rows.mjs`).
6. **Biểu đồ SVG 1:1:** không bao giờ đặt `max-height` ép SVG co nhỏ hơn `viewBox` (`getScreenCTM().a/d ≥ 0.99`), chữ nhỏ nhất trong SVG ≥ `12px` ở kích thước vẽ thật, nhãn giá trị đi qua `placeValueLabels` chống đè và tự hiện bảng số liệu nếu hết chỗ.
7. **Trang Chi tiết sách (`/ebooks/$ebookId`) & Danh mục chương:**
   - Không cắt cụt metadata chương trên hàng mục lục mobile; nút *"Tải về đọc ngoại tuyến"* căn thẳng trục với nút chính.
   - Hiển thị rõ mô tả đúng theo **bộ sách (`ebook_series.description`)**, không gán nhầm bộ giáo trình cho sách luyện thi.
   - Tiến độ hoàn thành chương tính **kết hợp đọc + làm bài tập** theo quy tắc `core/schema/practice-items.ts` (`collectPracticeExerciseItems`): đếm mọi mục có thể kiểm tra ở đúng `exerciseVersion` hiện tại (bao gồm bài tập chấm tự động, câu `exercise-write` có `sampleAnswer`, và chỗ trống `open` có `sampleAnswer`), đồng thời **loại trừ** trang bài mẫu (`studyGuideMode === 'worked-example'`), dòng ngữ cảnh (`isContext`) và mục không chấm không có câu mẫu. Chương có mục thực hành chỉ đạt 100% hoàn thành khi vừa đọc xong vừa hoàn thành đủ các mục đó.
8. **Chế độ Đọc tập trung (`reading`) & Nền tối (`dark`):**
   - Giấy nền Sáng và Tối bắt buộc khác màu nhau và mọi cặp màu chữ/biểu đồ đạt chuẩn tương phản ở cả 2 chế độ.
   - Trang đọc có năm màu nền dùng chung với truyện (`shared/lib/reader-theme.ts`, `shared/ui/reader-theme-picker.tsx`): sáng dịu, giấy ấm, xanh trà, tối dịu, đêm sâu; mặc định theo giao diện app. Người đọc chọn được giấy sáng khi app đang tối, nên mọi selector `.dark` viết tay trong kit phải chừa giấy sáng: `:where(.dark [data-ebook-root]:not(:where(.scheme-paper *, .scheme-sepia *)))`. `architecture-guard.test.ts` chặn selector thiếu phần này và chặn `prefers-color-scheme`.
   - Màu giấy của năm nền đặt ở cuối `apps/web/src/index.css` (`--eb-paper`, `--eb-surface-soft`); nền sáng dịu giữ nguyên màu giấy của bản in.
   - Biểu đồ tuân thủ bộ kiểm `chart-palette.test.ts` (khoảng cách màu OKLab ≥ 0,08, tránh trùng màu cụm chương, độ tương phản ≥ 3:1 trên cả giấy sáng lẫn giấy tối).

---

## 6. Chuẩn CSS Scoping & Tải lười Webfont PWA

1. **Phạm vi CSS tuyệt đối:** mọi selector trong `palette.css` và `recipe.css` của một volume phải được scope dưới `[data-book="<templateKey>"]` — kể cả quy tắc bên trong `@media (...) { [data-book="..."] ... }`. Không viết selector toàn cục hay `@media` trần (gây đỏ guard phạm vi CSS).
2. **Không đụng ID giữa nhiều instance:** tên `@keyframes`, `@font-face` gắn tiền tố theo `templateKey`; mọi `<defs>`, `<pattern>`, `<clipPath>` trong `<svg>` sinh `id` qua `useId()` của React.
3. **Webfont riêng tải lười theo chunk tập sách:**
   - Cài gói font nguồn mở (ví dụ `@fontsource/noto-serif-kr`) trong `packages/ebook-templates/package.json` và **import ở `series/<bộ>/`**, không ở từng tập (ADR-0014; ADR-0015: chỉ ở `series/<bộ>/fonts.ts`, cửa `index.ts` của bộ nạp nó; mẫu: `series/topik/fonts.ts`). Ba tập Korean Grammar in Use còn import phông trong tập: đó là nợ ghi trong baseline, không phải mẫu.
   - Trong `apps/web/vite.config.ts`, gom vào nhóm chunk `ebook-vol-font-*` (khớp `EBOOK_VOLUME_CHUNKS`) và loại các tệp `.woff2` tùy chọn (`OPTIONAL_FONT_FILES`) khỏi Workbox `globPatterns` để không làm phình dung lượng tải đầu của toàn ứng dụng.

---

## 7. Cổng kiểm định thị giác trước khi đóng băng Kit

Một Volume Kit mới **chỉ được coi là đạt chuẩn sản xuất** khi vượt qua đủ 4 lớp đo thực (không duyệt bằng cảm tính):

1. **Test tự động trong `@memox/ebook-templates`:** `pnpm --filter @memox/ebook-templates run typecheck`, `run lint`, `run test` (gồm `architecture-guard`, `chart-palette`, `inline-emphasis-guard`, `text-field-reach`, `core-regression-baseline`, và test riêng của volume).
2. **Đo lưới 8px & Tương phản tự động (`tools/ebook-pipeline/grid-ebook.mjs`):**
   - Chạy ở `360px` và `1440px` × `light` và `dark` trên chương pilot thật (dựng qua `serve-branch.sh` nếu chưa gộp `main`).
   - Bắt buộc `0` lỗi ở mọi hạng mục: `grid` (`A-odd`, `B`, `C`, `D` = 0), `theme` (Sáng ≠ Tối, `html.dark` không trôi), `chart` (CTM ≥ 0.99, chữ ≥ 12px), `frame` (không cắt dọc/ngang), `target` (vùng chạm ≥ 44px), `contrast` (WCAG AA + đo từng pixel trên nền trang trí), `docScrollWidth ≤ width`.
3. **Đối chiếu song song Bản in ↔ App (`capture-pages.mjs` + `compose-compare.py`):**
   - Chụp từng `[data-page-id]` và ghép cạnh trang quét gốc để rà soát nhịp điệu trang, tỉ lệ khối, bảng biểu, dấu nhấn và sắc độ màu.
4. **Kiểm thực tế trên di động / 360px thật:** mở đọc 1 chương tiêu biểu có đủ loại bài (đọc hiểu, nghe, bảng, biểu đồ, viết) trên mobile để soát độ dễ đọc, độ thoáng và tương tác chạm.

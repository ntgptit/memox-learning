# Quyết định kiến trúc (ADR)

Mỗi quyết định một file `NNNN-chu-de.md` (4 chữ số, không dùng lại số). Quyết định hết hiệu lực chuyển vào `docs/archive/`.

| Số | Quyết định |
|---|---|
| [0001](0001-astryx-ui.md) | Giao diện dựng bằng Astryx theo quy trình chính thức (bị thay bởi 0004, rồi 0006) |
| [0002](0002-flat-business-features-and-layer-boundaries.md) | Kiến trúc module phẳng theo nghiệp vụ và biên tầng nội bộ (ARC-01, ARC-02) |
| [0003](0003-astryx-richtext-editor.md) | Soạn văn bản có định dạng bằng Astryx RichTextEditor, bỏ Tiptap (bị thay bởi 0006) |
| [0004](0004-ui-rules-design-md.md) | Luật giao diện chỉ ở `DESIGN.md` và skill `ui`; từ 2026-12-09 component Astryx thay thẻ HTML gốc, kể cả bố cục (phần Astryx bị thay bởi 0006; phần `BloomClay*` bị thay một phần bởi 0007) |
| [0005](0005-learner-site-five-areas.md) | Site học có năm khu Học, Bộ thẻ, Luyện thi, Truyện, Lớp học; thanh trên máy tính, năm tab điện thoại, Tôi từ ảnh đại diện (Đề xuất) |
| [0006](0006-shadcn-presentation-layer.md) | Tầng hiển thị bằng shadcn: bỏ Astryx, viết mới mọi màn (M24), không chuyển đổi |
| [0007](0007-remove-flower-motif.md) | Bỏ mô-típ hoa và đổi tên app thành MemoX: mức thuộc 5 nấc thay hoa nhớ (điều này bị thay 2026-12-23 bằng 7 hộp ôn), logo không hoa, minh hoạ và bảng màu tên trung tính; định danh kỹ thuật `studybloom` giữ (M24, 24.N0–N3) |
| [0008](0008-default-illustration-set.md) | Bộ 30 minh hoạ mặc định cho bìa bộ thẻ, bìa truyện, lớp học, trạng thái rỗng; người dùng tự chọn (cột `illustration_key`, ngoại lệ 0006 cho 24.N5) |
| [0009](0009-illustration-key-storage.md) | Lưu minh hoạ chọn: cột `illustration_key smallint null` (1…30) trên `decks`, `classes`, `stories`; bộ thẻ ghi qua PowerSync, lớp và truyện qua RPC đặt riêng; sửa phạm vi RPC của 0008 mục 4 (24.N5) |
| [0010](0010-no-comments-in-web-source.md) | Không comment trong `apps/web/src` (cả test, `components/ui`), trừ comment có chức năng; công cụ `scripts/strip-comments.mjs`, máy kiểm SC49 trong `pnpm lint` |
| [0011](0011-ebook-core-factory-and-strategy.md) | Kiến trúc Core v2 của `@memox/ebook-templates`: Headless Core + Abstract Factory (`defineEbookKit`) + 5 Strategy + Grading Guard Chain, áp dụng tường minh cho 100% kit (Đề xuất) |
| [0012](0012-still-life-illustration-style.md) | Bộ minh hoạ mặc định và hình hoàn thành vẽ kiểu tĩnh vật (token `--still-*`), thay chất liệu đất sét của 0007 mục 5 và 0008 mục 1 |
| [0013](0013-ebook-explanation-marks.md) | Dữ liệu ebook ghi rõ đoạn nào là lời giảng (`explanation`), trình đọc thay theo ngôn ngữ người học chọn |
| [0014](0014-ebook-series-conformance.md) | Mỗi tập sách chỉ là bảng màu (ba file), kể cả tập đầu tiên của một bộ; mọi hình vẽ nằm ở series; luật do lệnh guard của package kiểm (0016), ngoại lệ phải có ADR (sửa EB3) |
| [0015](0015-ebook-series-skeleton.md) | Mọi bộ sách cùng một khung thư mục (`index.ts`, `schema.ts`, `kit.tsx`, `fonts.ts`, `model/`, `ui/`, `strategies/`, `blocks/`, `styles/`, `fonts/`), import một chiều, tập và registry chỉ đi qua cửa của bộ; bốn luật `series-layout`, `series-door`, `series-layers`, `series-names` chạy trong guard của 0014 |
| [0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md) | Guard của ebook là một lệnh chạy bằng node trong `lint` của package (`pnpm --filter @memox/ebook-templates run guard`, khoảng 2 giây) thay cho hai file test; 26 luật có mã trong một baseline so với `main`, 11 luật tuyệt đối; năm luật giữ Builder, Abstract Factory, Strategy và chuỗi chấm điểm của 0011; `tests/architecture-guard*` thành file luật |

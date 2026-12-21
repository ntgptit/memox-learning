# 0003. Soạn văn bản có định dạng bằng Astryx RichTextEditor

Trạng thái: bị thay bởi [0006](0006-shadcn-presentation-layer.md) (2026-12-10): soạn văn bản có định dạng dùng thẳng Lexical (`@lexical/react`) trong M24; định dạng lưu giữ nguyên. Trước đó: chấp nhận (chủ dự án, 2026-12-08). Thay thế [0009 (lưu trữ)](../../archive/architecture/decisions/0009-exam-text-editor.md).

## Bối cảnh

Đề thi dùng Tiptap, truyện dùng `TextArea` với markup gõ tay. Astryx 0.7.20 có `@astryxdesign/richtext` (Lexical). Quy tắc dự án: không dùng thư viện ngoài khi Astryx đáp ứng được.

## Quyết định

- Bỏ mọi gói `@tiptap/*`. Mọi ô soạn định dạng dùng `FormattedTextEditor` (`shared/ui`) bọc `RichTextEditor` của Astryx.
- Định dạng lưu **không đổi**: đề thi giữ văn bản thuần với `__gạch chân__`, truyện giữ markup `**đậm**`/`*nghiêng*`. Codec chuyển hai chiều giữa định dạng lưu và trạng thái Lexical (`shared/lib/rich-text-state.ts`, `exam-text-marks.ts`, `story-markup.ts`).
- Thanh công cụ tự dựng từ `Toolbar`/`ToggleButton` của Astryx vì thanh mặc định không tắt được từng nút; plugin chặn định dạng không cho phép và ép dán văn bản thuần.
- `lexical` và các gói `@lexical/*` là peer bắt buộc của Astryx, ghim `0.52.0`.

## Hệ quả

- Một engine soạn thảo thay hai; chỉ nằm trong chunk route admin.
- Nâng Astryx phải nâng đồng bộ `@astryxdesign/richtext` (peer đòi đúng phiên bản core).

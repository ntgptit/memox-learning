# 0013 — Dữ liệu sách ghi rõ đoạn nào là lời giảng

- Trạng thái: Accepted (chủ dự án, 2026-12-24, chốt hướng trong phiên và giao triển khai [WBS ngôn ngữ giải thích](../../plans/ebook-explanation-language-wbs.md)).

## Bối cảnh

Bộ Korean Grammar in Use in hai loại chữ: nội dung học bằng tiếng Hàn và lời giảng bằng tiếng Anh. `document_json` không phân biệt hai loại, nên trình đọc coi mọi chữ in là chữ nguồn. Người học chọn tiếng Việt vẫn thấy tiếng Anh, còn tiếng Việt chỉ nằm thêm bên dưới. Sách của các nước khác cũng sẽ gặp đúng việc này.

## Quyết định

1. Sách có **ngôn ngữ học** (`ebooks.source_language_id`, admin đặt) và **ngôn ngữ giải thích** (người học chọn riêng từng sách). Không có ngôn ngữ mẹ đẻ chung theo tài khoản.
2. `document_json` có trường tuỳ chọn `explanation: { language, keys }`. `keys` là các khoá dịch đang có, chỉ những đoạn là lời giảng. Hợp đồng đầy đủ: [`content-schema.md`](../../product/features/ebooks/content-schema.md) mục 4.3.
3. Trình đọc thay lời giảng theo **khoá**, một lần khi mở bài hoặc đổi ngôn ngữ, trước khi vẽ (`core/explanation/localize-explanation.ts`). Kit và CSS của từng bộ sách chỉ biết vai trò "lời giảng" (`data-explanation`) và `lang` thật của chữ đang hiện.
4. Công cụ sinh danh sách và chặn xuất bản khi còn đoạn chưa phân loại (`tools/ebook-pipeline/mark-explanations.mjs`, `verify-chapter.ts`, `deploy-chapter.mjs`). Đoạn công cụ không chắc thì người soát quyết.

## Phương án đã loại

| Phương án | Vì sao loại |
|---|---|
| Đoán theo mặt chữ lúc hiển thị (không có Hangul là lời giảng) | Sai ở câu lẫn hai thứ tiếng, tên riêng và nhãn như "TIPS", "KTX"; không dùng được cho sách học tiếng Anh |
| So chữ in với lớp dịch tiếng Anh, giống nhau thì là lời giảng | Lớp tiếng Anh của cuốn Trung cấp chép lại 2.129 đoạn chữ Hàn; sửa một dấu chấm là lệch |
| Tách mỗi đoạn thành hai trường, hoặc gắn cờ vào từng đoạn | Đổi hình dạng mọi loại khối, app cũ bỏ khối lạ, phải soạn lại 190 bài đang phát hành |
| Bỏ hẳn chữ in, chỉ lưu bản dịch | Mất nguyên văn của bản in (Luật 13) và không còn chữ dự phòng khi thiếu bản dịch |

## Hệ quả

- Thêm một thứ tiếng chỉ cần nạp và xuất bản bản dịch, không sửa code.
- Bài không khai `explanation` vẽ y như trước; app cũ bỏ qua trường này nên vẫn đọc được bài mới.
- Luật "nguyên văn của sách luôn hiện" chỉ còn áp cho nội dung học. Quyết định UO2-3 (ô in trống của bảng mục lục luôn kèm tiếng Anh, sổ lỗi `2026-12-23-ebook-kgiu-missing-printed-text`) đã bỏ hẳn ngày 2026-12-24, sau khi cả 76 bài KGIU phát hành lại với `explanation`: ô in trống chỉ hiện ngôn ngữ đang chọn.
- Rollback: phát hành lại bài không có `explanation`; bản app giữ nguyên.

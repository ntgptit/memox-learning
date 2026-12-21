# 0006 — Tầng hiển thị bằng shadcn

- Trạng thái: Accepted (chủ dự án, 2026-12-10). Thay [0001](0001-astryx-ui.md), [0003](0003-astryx-richtext-editor.md), [0004](0004-ui-rules-design-md.md). Kế hoạch thực hiện: M24 trong [`docs/plans/wbs.md`](../../plans/wbs.md).

## Bối cảnh

Từ M20 đến M23 tầng hiển thị của `apps/web` dựng bằng Astryx (`@astryxdesign/*`, ghim 0.7.20). Astryx còn là bản beta: API, theme và khối hướng dẫn của CLI đổi theo từng bản, nên mỗi màn vừa làm vừa vá (ngoại lệ `astryx-exception`, ghi đè theme, selector `.astryx-*`, baseline của `check-ui`). Agent phải tra prop bằng CLI, đọc khối `ASTRYX` và runbook riêng trước mỗi việc, tốn token mà màn vẫn lệch concept (M23, 23.1b). Concept "Tím hoa" (tên cũ, xem [0007](0007-remove-flower-motif.md)) thang B (`docs/process/ui-exemplars/client/`) đã đủ để dựng lại mọi màn của site học.

## Quyết định

1. Bỏ Astryx khỏi `apps/web`: gói `@astryxdesign/*`, theme Astryx (`apps/web/themes/`, `src/themes/`, `src/astryx-themes.ts`), lệnh `pnpm astryx`, bước `astryx doctor` của gate, khối `ASTRYX` trong `apps/web/AGENTS.md` và `apps/web/CLAUDE.md`.
2. Tầng hiển thị dùng **shadcn** (component chép vào `apps/web/src/components/ui`, dựng trên Base UI và Tailwind, icon Lucide). Điều khiển (nút, ô nhập, chọn, hộp thoại, menu, sheet, tab, bảng) chỉ dùng component trong `components/ui`; bố cục là thẻ HTML gốc với Tailwind theo token; vật thể và khối dùng chung ở `shared/ui`. Luật hình thức ở `DESIGN.md`, mục "Dựng bằng gì".
3. **Viết mới, không chuyển đổi.** Không đọc, không so, không chép màn và component cũ. Nguồn để viết: hình ở `docs/process/ui-exemplars/client/`, dữ liệu, state, hành động ở `docs/screens/*.yaml` (giữ ID), logic qua export của `features/*/{domain,data,hooks,stores}` và `infrastructure/`, chuỗi ở catalogue i18n.
4. Không sửa `supabase/`, `powersync/`, `features/*/{domain,data,hooks,stores}`, `infrastructure/` trong M24 (ngoại lệ duy nhất: các file đổi tên ở [0007](0007-remove-flower-motif.md) mục 7); màn mới thiếu gì thì thêm vào hook kèm test. Soạn văn bản có định dạng (truyện, soạn đề) dùng thẳng Lexical (`@lexical/react`) thay `RichTextEditor` của Astryx.
5. Làm trên nhánh tích hợp `rewrite/shadcn`; `main` chỉ nhận sửa backend và lỗi chặn người dùng tới khi M24 merge một lần, khi chủ dự án đồng ý.

## Hệ quả

- M23 dừng ngày 2026-12-10; WP chưa xong của M23 không làm tiếp trên Astryx.
- Giữa bước 0b và bước 3 của M24 mọi route trỏ vào một màn giữ chỗ; app chưa dùng được cho người học trên nhánh `rewrite/shadcn`.
- `scripts/check-ui.mjs` bỏ luật riêng của Astryx (V2, V3) và được viết lại theo shadcn ở bước 1; `check-structure` (U2) coi `components/ui` và `shared/ui` là gói giao diện.
- Mục sổ lỗi gắn với file đã xoá không còn áp dụng; dọn ở bước cuối của M24.

## Bổ sung (2026-12-10, trước M24 bước 1)

- **Base UI, không Radix.** `docs/product/project-brief.md` ghi shadcn/ui + Base UI và Lucide React; Base UI là mặc định của shadcn từ 2026-07-03. Bản đầu của ADR này ghi Radix là nhầm.
- **Lexical, không Tiptap.** Codec của domain (`features/exam-authoring/domain/exam-text-marks.ts`, `features/stories/domain/story-markup.ts`) dựng trên trạng thái Lexical ở `shared/lib/rich-text-state.ts`, và các gói `@lexical/*` đã có. Đổi sang Tiptap buộc sửa domain, trái quyết định 4.
- **Cách viết code** (base, kiểu, alias, CLI, token, chữ `type-*`, form, overlay, test, máy kiểm): [`docs/architecture/shadcn-rules.md`](../shadcn-rules.md). Kiểu (`style`) chọn lúc `init` được ghi vào đây.
- **Kiểu `luma`** (M24 bước 1, 2026-12-10, CLI shadcn 4.24.1). Đã thử `luma`, `rhea`, `maia` trong thư mục nháp (`init --base base --preset <kiểu>`, thêm button, input, card): luma có nút hình viên (`rounded-4xl`), ô nhập bo lớn mà không thành viên, thẻ bo lớn với bóng mềm nhiều lớp, gần concept nhất (`kit.css`: nút viên 48/52, ô nhập bo 14, panel bo 24, bóng nhẹ cùng màu); maia làm ô nhập thành viên (concept bo 14), rhea dày hơn (ô nhập cao 32). Chiều cao, bo góc từng bậc và bóng được ghim lại theo `kit.css` trong `index.css` và biến thể của `components/ui`.

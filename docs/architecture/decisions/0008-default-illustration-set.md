# 0008 — Bộ 30 minh hoạ mặc định, người dùng tự chọn

- Trạng thái: Accepted (chủ dự án, 2026-12-10). Chất liệu đất sét ở mục 1 bị thay bởi [0012](0012-still-life-illustration-style.md) (2026-12-23). Ngoại lệ có giới hạn của [0006](0006-shadcn-presentation-layer.md) điều 4, chỉ cho WP 24.N5. Kế hoạch: WP 24.N4, 24.N5 trong [`docs/plans/wbs.md`](../../plans/wbs.md) §24.

## Bối cảnh

Concept site học vẽ bìa bộ thẻ và bìa truyện bằng ảnh đồ vật thật (bát mì, chiếc ô, vé tàu…) và chỉ có một minh hoạ đất sét, hình "xong" (S13). Dữ liệu thật thì khác:

- Bộ thẻ và lớp học không có cột ảnh nào.
- Truyện có `cover_asset_id` (ảnh tải lên R2), nhưng có thể để trống.
- Sổ đăng ký màn đòi minh hoạ cho trạng thái rỗng (ví dụ ST-C-HOME-EMPTY), mà concept không có hình rỗng.

Khi phiên 24.2a hỏi về minh hoạ rỗng (2026-12-10), chủ dự án trả lời: "Vẽ bộ sưu tập svg luôn, user không upload hình thì dùng svg mặc định. Bộ sưu tập 30 cái thay đổi chắc là đủ". Lead hỏi tiếp về phạm vi và cách chọn hình. Chủ dự án chọn: dùng ở bìa bộ thẻ, bìa truyện, trạng thái rỗng và ảnh lớp học; mỗi mục do **người dùng tự chọn** một trong 30 hình. Lựa chọn này đã được nêu rõ trong câu hỏi là phải đổi DB, PowerSync và sync-config, tức ngoài phạm vi 0006 điều 4.

## Quyết định

1. **Bộ 30 minh hoạ SVG** vẽ theo chất liệu đất sét tiết chế của 0007 mục 5 và skill `tactile-clay-svg`: không hoa, không sao, không lấp lánh. Hình là đồ vật đời thường, hợp làm bìa ở cỡ nhỏ. Mỗi hình có khoá ổn định (`1`…`30`), không đổi nghĩa, không dùng lại. Hình nằm trong `shared/ui/illustration/`, vẽ bằng token (chế độ tối giữ giấy sáng theo SC12 khi hình nằm trên vật thể). Chủ dự án duyệt cả bộ trên `/dev` trước khi dùng.
2. **Dùng ở:** bìa bộ thẻ (`DeckCover`), bìa truyện (`StoryBook`) khi không có ảnh tải lên, vé hoặc trang lớp học, và trạng thái rỗng. Mỗi trạng thái rỗng gắn một hình cố định của bộ. Hình "xong" hiện có giữ nguyên vai của nó.
3. **Người dùng chọn hình** cho bộ thẻ của mình. Giáo viên chọn cho lớp, người soạn chọn cho truyện; ảnh tải lên của truyện vẫn thắng hình chọn. Cách lưu (Lead đề xuất, chủ dự án chưa duyệt chi tiết; chốt khi mở 24.N5): cột mới `illustration_key smallint null` có ràng buộc `between 1 and 30` trên `decks`, `classes`, `stories`. Chưa chọn (`null`, gồm mọi dòng có sẵn) thì hiện hình suy ra cố định từ `id` (Lead đề xuất), để một mục luôn mang cùng một hình trên mọi máy.
4. **Ngoại lệ của 0006 điều 4, chỉ cho 24.N5:** được thêm migration cho cột trên, publication, `powersync/sync-config.yaml` (cột chọn rõ), `infrastructure/powersync/schema.ts`, các RPC lưu lớp và truyện nhận thêm tham số, và `data/`, `hooks/` của `decks`, `classes`, `stories` để đọc và ghi cột. Không sửa migration đã áp. Triển khai `sync-config.yaml` lên PowerSync là việc của chủ dự án. **Phạm vi RPC đã được [0009](0009-illustration-key-storage.md) sửa:** lớp và truyện dùng hai RPC đặt hình riêng (`fc_classes_set_class_illustration`, `fc_stories_set_story_illustration`), không thêm tham số vào RPC lưu.

## Hệ quả

- 24.N4 (bộ hình và component, trong phạm vi M24) làm trước. Các màn của 24.2 dùng hình suy ra từ `id` cho tới khi 24.N5 xong.
- 24.N5 cần `pnpm test:db` và kiểm khớp schema (`schema-parity.test.ts`). Ô chọn hình nằm ở form tạo và sửa (bộ thẻ S17; lớp, truyện ở đợt của chúng).
- Rollback 24.N5: migration thêm cột `null` không phá dữ liệu cũ. Gỡ thì bỏ đọc cột trong app trước, xoá cột sau bằng migration mới.

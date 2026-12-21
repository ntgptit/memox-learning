# Thao tác nhanh trên bảng truyện (`/admin/stories`)

Chủ dự án 2026-12-12: "nên có thêm các action quản lý nhanh truyện ngay ở bảng cho tiện"; đồng ý làm cả bốn thao tác, kể cả "Xuất bản mọi chương", chương rỗng thì bỏ qua.

## Vì sao

Truyện nhập hàng loạt (1 008 chương) đều là nháp. Muốn xuất bản phải mở từng truyện, rồi từng chương. Bảng cần làm được những việc thường làm mà không mở trang chi tiết.

## Thiết kế

- **Menu dòng "⋯"** ở cột cuối của bảng (mẫu `RowMenu` của bảng Đề thi, `DropdownMenu` của `components/ui`). Điện thoại: dòng vẫn là link mở trang chi tiết như cũ; menu chỉ ở bảng desktop (chỗ `DataTable` có cột).
- **Mục của menu:**
  1. Mở truyện (link tới `/admin/stories/$storyId`).
  2. Đổi trạng thái: "Xuất bản" khi truyện chưa xuất bản, "Ẩn" khi đang xuất bản. Hỏi xác nhận bằng đúng hộp thoại của trang chi tiết (`admin.stories.statusConfirm.*`). Xuất bản thì xuất bản ảnh bìa trước nếu có (giống trang chi tiết).
  3. Xuất bản mọi chương nháp: chỉ bật khi còn chương chưa xuất bản (`publishedChapterCount < chapterCount`). Hỏi xác nhận. Xong thì báo số chương đã xuất bản; có chương bị bỏ qua thì báo thêm số chương đó.
  4. Xoá truyện: hộp xác nhận như trang chi tiết.
- **Server:** hàm mới `fc_stories_publish_draft_chapters(p_story_id uuid) returns jsonb` `{published, skipped}`. Duyệt các chương **nháp** theo vị trí, mỗi chương gọi `fc_stories_set_chapter_status(id, 'published')` trong một khối `BEGIN … EXCEPTION WHEN check_violation` riêng; chương bị từ chối (rỗng, ảnh chưa xuất bản) được đếm vào `skipped`, không làm hỏng cả lượt. Quyền: `fc_accounts_assert_content_editor()`. Thông báo chương mới cho người đọc đã gộp sẵn trong 30 phút (`fc_stories_notify_new_chapter`), nên xuất bản hàng loạt không thành hàng trăm thông báo.

## Thao tác hàng loạt (chủ dự án 2026-12-12: "Có lẽ nên có chức năng bulk cho các action")

- Ô chọn mỗi dòng và ô chọn cả trang (`DataTable` `selection`, mẫu bảng Đề thi); thanh `StoryBulkBar` hiện khi có truyện được chọn: Bỏ chọn, Xuất bản, Ẩn, Xuất bản mọi chương nháp, Xoá truyện. Nút chỉ áp cho truyện hợp lệ (Xuất bản: truyện chưa xuất bản; Ẩn: truyện đang xuất bản; chương: truyện còn chương chưa xuất bản) và tắt khi không có truyện nào hợp lệ.
- Một hộp xác nhận cho cả lượt, ghi số truyện. Trình duyệt gọi lần lượt hàm server sẵn có cho từng truyện (không có hàm server mới); truyện lỗi được bỏ qua và nêu tên trong một thông báo; mọi truyện đều lỗi thì báo lỗi của server như thao tác một truyện.
- Đổi trang, lọc, tìm kiếm hay làm xong một thao tác thì bỏ chọn. Điện thoại: mỗi dòng của danh sách cũng có ô chọn (`DataTable` tự thêm) và cùng thanh thao tác; ô chọn cả trang chỉ ở bảng desktop. Menu "⋯" của từng dòng chỉ ở bảng desktop.

## Quyết định của agent

- Chỉ chương **nháp** được xuất bản hàng loạt; chương **đã ẩn** giữ nguyên vì người quản trị đã chủ ý ẩn.
- Bảng không có "Về nháp": mục này chỉ hợp lệ với truyện đã ẩn mà chưa từng xuất bản (hiếm), và danh sách không có `first_published_at`. Trang chi tiết vẫn có.
- Ảnh trong chương không được tự xuất bản khi xuất bản hàng loạt (phải tải nội dung từng chương); chương có ảnh chưa xuất bản bị bỏ qua và được đếm.

## Phương án đã loại

- Hộp thoại sửa nhanh thông tin truyện ngay trên bảng: trang chi tiết đã có form đủ trường; lặp lại form là trùng.
- Gọi `fc_stories_set_chapter_status` từng chương từ trình duyệt: 224 lượt gọi mạng cho một truyện, dừng giữa chừng khi mất mạng.

## Kế hoạch

1. **Server:** test SQL (`supabase/tests/sql/stories.test.sql`: xuất bản nháp, bỏ qua chương rỗng, giữ chương ẩn, người không có quyền bị chặn) đỏ → migration `20261212180000_create_fc_stories_publish_draft_chapters.sql` + `supabase/schemas/public/functions/stories/fc_stories_publish_draft_chapters.sql` → `pnpm test:db` xanh; thêm chữ ký vào `docs/backend-migration/rpc-signatures.json`.
2. **Client:** `publishDraftChapters(client, storyId)` trong `data/story-editor-rpc.ts` (test ở `story-editor-rpc.test.ts`); hook `hooks/use-story-row-commands.ts`.
3. **Giao diện:** menu dòng trong `ui/admin-stories-view.tsx`, hộp thoại ở `screens/admin-stories-screen.tsx`, chuỗi vi/en ở `l10n/messages/stories.ts`; đăng ký `ACT-A-STORIES-ROW-*` trong `docs/screens/actions.yaml`; test màn ở `admin-stories-screen.test.tsx`.
4. Kiểm chứng: typecheck, lint, vitest của truyện, `pnpm test:db`, `pnpm gate`, `verify:site --route /admin/stories`.

## Xuất bản truyện kèm chương nháp (chủ dự án 2026-12-12: "xuất bản truyện, thì hỏi xem có muốn xuất bản toàn bộ chương không")

- Hộp xác nhận "Đổi trạng thái?" khi xuất bản có ô "Xuất bản luôn mọi chương nháp (N chương)", mặc định chọn (`PublishStoryDialog` trong `ui/admin-story-dialogs.tsx`), ở trang chi tiết, menu dòng và thanh hàng loạt. Không còn chương chưa xuất bản thì không có ô.
- Chọn: xuất bản truyện trước rồi gọi `fc_stories_publish_draft_chapters` (người đã lưu truyện từng ẩn nhận thông báo chương mới, gộp trong 30 phút). Bỏ chọn: chỉ xuất bản truyện.
- Số N: trang chi tiết đếm đúng chương nháp; bảng đếm `chapterCount - publishedChapterCount` (gồm cả chương đã ẩn, vì danh sách không tách số chương ẩn); dòng gợi ý nói rõ chương đã ẩn giữ nguyên.

# Story & Chapter Page Comments (Facebook-style) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Bổ sung khối bình luận cuối trang kiểu Facebook (bong bóng bình luận, avatar thật, Thích + đếm, ô trả lời inline, thu gọn/mở rộng phản hồi, sắp xếp Mới nhất / Phổ biến nhất) cho cả trang chi tiết truyện (`/stories/$storyId`) và trang đọc chương (`/stories/$storyId/chapters/$chapterId`), tách bạch hoàn toàn với bình luận theo từng đoạn văn trong panel bên cạnh.

**Architecture:** Mở rộng hệ thống `story_comments` hiện có (Phương án A đã chốt): cho phép `chapter_id` null cho bình luận cấp truyện (`CHECK (chapter_id IS NOT NULL OR paragraph_id IS NULL)`), thêm bảng `story_comment_likes` và RPC `fc_stories_toggle_comment_like`, mở rộng `fc_stories_list_comments` hỗ trợ `p_story_id`, `p_sort` (`newest` | `popular`), cursor phân trang và `total_count`. Phía web giữ nguyên `CommentsPanel` cho bình luận đoạn văn, dựng `PageCommentsSection` + `PageCommentItem` cho khối bình luận cuối trang và gắn vào cuối `StoryPageView` và `ReaderView`.

**Tech Stack:** PostgreSQL / Supabase RPC (`supabase/migrations/`, `supabase/schemas/`), React 19, TanStack Router, shadcn `components/ui` + Tailwind tokens (`DESIGN.md`), Vitest + Testing Library, `verify:site`.

**Approaches Considered:**
- **Phương án A (Đã chọn):** Mở rộng `story_comments` (`chapter_id` nullable) + thêm `story_comment_likes`. Kế thừa toàn bộ kiểm duyệt admin, báo cáo, rate-limit, ban và thông báo trả lời mà không nhân đôi logic bảo mật.
- **Phương án B (Loại):** Tạo bảng `story_discussion_comments` riêng cho trang truyện. Loại vì phải nhân đôi toàn bộ RPC, kiểm duyệt, báo cáo, chặn spam và thông báo.

## Global Constraints

- Không có comment trong `apps/web/src` (`*.ts`, `*.tsx`, `*.css`, kể cả test — SC49).
- Giao diện chỉ dùng điều khiển trong `apps/web/src/components/ui` và token theo `DESIGN.md`; mỗi file ≤ 300 dòng logic (`scripts/check-structure.mjs`, `scripts/check-ui.mjs`).
- Mọi chuỗi hiển thị đi qua `useT()`, khai báo đủ cả `vi` và `en` trong `apps/web/src/l10n/messages/stories.ts`.
- Đăng ký state và action mới trong `docs/screens/*.yaml` trước khi viết code; sinh lại `docs/_generated/screen-registry.md` và `docs/_generated/qa/`.
- Không sửa migration đã áp; thêm migration mới ở `supabase/migrations/` đồng bộ với `supabase/schemas/` và có test SQL trong `supabase/tests/sql/`.
- Hành động xoá bình luận luôn qua `ConfirmDialog` (`DeleteCommentDialog`).
- Bình luận theo từng đoạn văn trong side panel / bottom sheet của màn đọc chương giữ nguyên hành vi hiện tại.

## Review Focus

1. **Báo cáo bình luận cấp truyện trong hàng đợi kiểm duyệt admin:** `fc_stories_list_comment_reports` dùng `LEFT JOIN story_chapters` (không `INNER JOIN`) và `CommentModerationView` hiện nhãn + link về `/stories/$storyId` khi `chapterId === null`.
2. **Thông báo trả lời bình luận cấp truyện:** `notificationTarget` cho `story.comment_reply` khi `chapter_id` rỗng phải trả `{ kind: 'story', storyId }` thay vì `NONE`.
3. **Thích bình luận (optimistic + lỗi + bình luận không khả dụng):** Toggle Thích cập nhật ngay UI, hoàn tác sạch nếu RPC lỗi/offline, và server từ chối thích bình luận đã xoá hoặc ẩn (`22023`).
4. **Phân trang sắp xếp Phổ biến nhất (`popular`):** Dùng keyset cursor `(like_count, created_at, id)` thay vì chỉ `created_at` để không trùng hoặc bỏ sót bình luận khi nhiều bình luận có cùng lượt thích.
5. **Trả lời phản hồi con & mở rộng chuỗi:** Bấm Trả lời ở phản hồi con vẫn gắn `parent_id` vào bình luận gốc (1 cấp), mở ô nhập inline ngay dưới chuỗi đó, và sau khi gửi xong chuỗi tự mở rộng để thấy ngay phản hồi vừa đăng.

---

### Task 1: Đăng ký màn hình, state và hành động (`docs/screens/*.yaml`)

**Files:**
- Modify: `docs/screens/screens.yaml`
- Modify: `docs/screens/screen-states.yaml`
- Modify: `docs/screens/actions.yaml`
- Regenerate: `docs/_generated/screen-registry.md`, `docs/_generated/qa/*`

**Interfaces:**
- Produces: Các ID `ST-C-STORY-COMMENTS-*` / `ACT-C-STORY-COMMENTS-*` (thích bình luận, sắp xếp mới nhất/phổ biến, thu gọn/mở rộng phản hồi, bình luận cuối trang truyện và chương).

- [ ] **Step 1: Cập nhật `docs/screens/screens.yaml`, `screen-states.yaml`, `actions.yaml`**
  - Cập nhật `SCR-C-STORY-COMMENTS` (ghi nhận dùng cho bình luận đoạn trong panel và bình luận cuối trang truyện/chương, bổ sung file impl `page-comments-section.tsx`, `page-comment-item.tsx`, `story-page-comments.tsx`).
  - Thêm state cho `SCR-C-STORY` (khối bình luận cuối trang truyện) và `SCR-C-STORY-COMMENTS` (sắp xếp mới nhất / phổ biến nhất, thu gọn/mở rộng phản hồi, đã thích bình luận).
  - Thêm action: thích/bỏ thích bình luận, đổi thứ tự sắp xếp, xem thêm phản hồi, mở khối bình luận cuối chương.

- [ ] **Step 2: Sinh lại bản sinh và kiểm hợp lệ**
  - Run:
    ```powershell
    $env:PYTHONPATH="tools/ui-inventory"; python -m ui_inventory registry; python -m ui_inventory registry --check; python -m ui_inventory validate
    $env:PYTHONPATH="tools/qa-artifacts"; python -m qa_artifacts report; python -m qa_artifacts validate
    ```
  - Expected: `registry --check` up to date, `ui_inventory validate` 0 errors, `qa_artifacts validate` 0 problems.

- [ ] **Step 3: Commit**
  - `git commit -m "docs(screens): đăng ký bình luận cuối trang truyện và thích bình luận"`

---

### Task 2: Database migration, routine và SQL test (`supabase/`)

**Files:**
- Create: `supabase/migrations/20261214140000_alter_story_comments_page_and_likes.sql`
- Create: `supabase/schemas/public/functions/stories/fc_stories_toggle_comment_like.sql`
- Modify: `supabase/schemas/private/functions/stories/fc_stories_assert_comment_target.sql`
- Modify: `supabase/schemas/private/functions/stories/fc_stories_build_comment.sql`
- Modify: `supabase/schemas/public/functions/stories/fc_stories_list_comments.sql`
- Modify: `supabase/schemas/public/functions/stories/fc_stories_add_comment.sql`
- Modify: `supabase/schemas/public/functions/stories/fc_stories_report_comment.sql`
- Modify: `supabase/schemas/public/functions/stories/fc_stories_list_comment_reports.sql`
- Test: `supabase/tests/sql/story-comments.test.sql`, `supabase/tests/sql/story-moderation.test.sql`

**Interfaces:**
- Produces:
  - Table `public.story_comment_likes (comment_id uuid, user_id uuid, created_at timestamptz, PRIMARY KEY (comment_id, user_id))`
  - `public.story_comments.chapter_id` nullable + `CHECK (chapter_id IS NOT NULL OR paragraph_id IS NULL)`
  - `private.fc_stories_assert_comment_target(p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid) RETURNS uuid`
  - `private.fc_stories_build_comment(p_comment, p_viewer)` trả thêm `like_count integer`, `is_liked boolean`
  - `public.fc_stories_toggle_comment_like(p_comment_id uuid) RETURNS jsonb` (`{ like_count, is_liked }`)
  - `public.fc_stories_list_comments(p_story_id uuid, p_chapter_id uuid DEFAULT NULL, p_paragraph_id uuid DEFAULT NULL, p_sort text DEFAULT 'newest', p_before timestamptz DEFAULT NULL, p_before_likes integer DEFAULT NULL, p_before_id uuid DEFAULT NULL, p_limit integer DEFAULT 20) RETURNS jsonb` (`{ items, has_more, total_count }`)
  - `public.fc_stories_add_comment(p_id uuid, p_story_id uuid, p_chapter_id uuid, p_paragraph_id uuid, p_parent_id uuid, p_body text) RETURNS jsonb`
  - `public.fc_stories_list_comment_reports(p_limit integer DEFAULT 50)` trả cả bình luận cấp truyện (`chapter_id: null`).

- [ ] **Step 1: Viết thêm test SQL thất bại trong `supabase/tests/sql/story-comments.test.sql` và `story-moderation.test.sql`**
  - Kiểm: đăng & liệt kê bình luận cấp truyện (`chapter_id = null, paragraph_id = null`), từ chối `chapter_id = null` khi `paragraph_id IS NOT NULL`, trả lời bình luận cấp truyện tạo thông báo với `chapter_id = null`, toggle thích bình luận (bật/tắt, đếm đúng, từ chối bình luận đã xoá/ẩn), sắp xếp `popular` phân trang cursor `(like_count, created_at, id)` không trùng/bỏ sót, và báo cáo bình luận cấp truyện hiện trong `fc_stories_list_comment_reports`.

- [ ] **Step 2: Viết migration `20261214140000_alter_story_comments_page_and_likes.sql` và đồng bộ toàn bộ file trong `supabase/schemas/`**
  - Lưu ý drop overload cũ của `fc_stories_assert_comment_target`, `fc_stories_list_comments`, `fc_stories_add_comment` trong cùng migration để không để lại overload mơ hồ; kèm comment rollback plan ở đầu migration.

- [ ] **Step 3: Chạy `pnpm.cmd test:db`**
  - Expected: Toàn bộ migration + SQL tests PASS.

- [ ] **Step 4: Commit**
  - `git commit -m "feat(db): hỗ trợ bình luận cấp truyện, thích bình luận và sắp xếp phổ biến"`

---

### Task 3: Domain, RPC client, notification target và admin moderation

**Files:**
- Modify: `apps/web/src/features/stories/domain/story-comments.ts`
- Modify: `apps/web/src/features/stories/domain/story-comments.test.ts`
- Modify: `apps/web/src/features/stories/data/story-comment-rpc.ts`
- Modify: `apps/web/src/features/stories/data/story-comment-rpc.test.ts`
- Modify: `apps/web/src/features/notifications/domain/notification-view.ts`
- Modify: `apps/web/src/features/notifications/domain/notification-view.test.ts`
- Modify: `apps/web/src/features/stories/domain/story-moderation.ts`
- Modify: `apps/web/src/features/stories/data/story-moderation-rpc.ts`
- Modify: `apps/web/src/features/stories/ui/comment-moderation-view.tsx`
- Modify: `apps/web/src/features/stories/ui/comment-moderation.contract.test.tsx`

**Interfaces:**
- Consumes: Các RPC từ Task 2.
- Produces:
  - `CommentSort = 'newest' | 'popular'`
  - `CommentTarget = { storyId: string; chapterId: string | null; paragraphId: string | null }`
  - `CommentCursor = { before: string; beforeLikes: number; beforeId: string }`
  - `StoryComment` có thêm `likeCount: number; isLiked: boolean`
  - `CommentPage` có thêm `totalCount: number`
  - `withLikeToggled(comments, commentId, next?: { likeCount: number; isLiked: boolean }): StoryComment[]`
  - `nextCursorOf(comments): CommentCursor | null`
  - `toggleCommentLike(client, commentId): Promise<{ likeCount: number; isLiked: boolean }>`
  - `ReportedComment` với `chapterId: string | null`, `chapterPosition: number | null`, `chapterTitle: string | null`.

- [ ] **Step 1: Viết unit test thất bại** cho `story-comments.test.ts`, `story-comment-rpc.test.ts`, `notification-view.test.ts` (`chapter_id: null` → `{ kind: 'story', storyId }`), và `comment-moderation.contract.test.tsx` (hàng báo cáo cấp truyện).
- [ ] **Step 2: Chạy vitest xác nhận FAIL.**
- [ ] **Step 3: Cài đặt thay đổi domain, RPC, notification và moderation.**
- [ ] **Step 4: Chạy vitest xác nhận PASS.**
- [ ] **Step 5: Commit**
  - `git commit -m "feat(stories): cập nhật domain, RPC, thông báo và kiểm duyệt cho bình luận cấp truyện"`

---

### Task 4: Hook `useCommentThread` (sắp xếp, thích bình luận, phân trang cursor, avatar URLs)

**Files:**
- Modify: `apps/web/src/features/stories/hooks/use-comment-thread.ts`
- Modify: `apps/web/src/features/stories/hooks/use-comment-thread.test.tsx`

**Interfaces:**
- Consumes: `listComments`, `addComment`, `editComment`, `deleteComment`, `reportComment`, `toggleCommentLike` từ Task 3.
- Produces: `useCommentThread(target: CommentTarget, userId: string, onChanged: () => void): CommentThread` với thêm:
  - `totalCount: number`
  - `sort: CommentSort`, `setSort: (sort: CommentSort) => void`
  - `toggleLike: (comment: StoryComment) => Promise<CommentFailure | null>` (optimistic update + rollback khi lỗi)
  - `sendReply: (rootComment: StoryComment, body: string) => Promise<CommentFailure | null>` (hỗ trợ ô trả lời inline ngay dưới từng chuỗi bình luận, tách biệt với ô viết bình luận gốc ở đầu khối).

- [ ] **Step 1: Viết test thất bại trong `use-comment-thread.test.tsx`**
  - Kiểm: đổi `sort` nạp lại từ đầu; `loadMore` gửi đúng `CommentCursor`; `toggleLike` cập nhật tức thì và hoàn tác khi RPC lỗi hoặc offline; `sendReply` gắn `parentId` về bình luận gốc và tăng `totalCount`.
- [ ] **Step 2: Chạy vitest xác nhận FAIL.**
- [ ] **Step 3: Cập nhật `use-comment-thread.ts`.**
- [ ] **Step 4: Chạy vitest xác nhận PASS.**
- [ ] **Step 5: Commit**
  - `git commit -m "feat(stories): hỗ trợ thích, sắp xếp và trả lời inline trong useCommentThread"`

---

### Task 5: Giao diện bình luận cuối trang kiểu Facebook + i18n

**Files:**
- Modify: `apps/web/src/l10n/messages/stories.ts`
- Create: `apps/web/src/features/stories/ui/page-comment-item.tsx`
- Create: `apps/web/src/features/stories/ui/page-comments-section.tsx`
- Create: `apps/web/src/features/stories/ui/page-comments-section.test.tsx`
- Create: `apps/web/src/features/stories/screens/story-page-comments.tsx`
- Create: `apps/web/src/features/stories/screens/story-page-comments.test.tsx`

**Interfaces:**
- Consumes: `useCommentThread`, `useStoryMedia` (nạp ảnh avatar từ `authorAvatarAssetId`), `DeleteCommentDialog`, `ReportCommentDialog`, `useAuth`.
- Produces:
  - `StoryPageComments({ storyId, chapterId, title, onChanged }: StoryPageCommentsProps)` — sẵn sàng nhúng vào cuối `StoryScreen` (`chapterId = null`) và cuối `StoryReaderScreen` (`chapterId = chapterId`).
  - `PageCommentsSection` & `PageCommentItem` theo thiết kế Facebook gọn chuẩn token MemoX:
    - Tiêu đề + tổng số bình luận + bộ chọn **Mới nhất / Phổ biến nhất**.
    - Ô viết bình luận đầu khối kèm avatar người dùng hiện tại + gửi bằng nút hoặc `Ctrl/Cmd+Enter`.
    - Bong bóng bình luận bo tròn (`bg-muted`) với avatar ảnh thật (`AvatarImage` + `AvatarFallback`), tên tác giả, nội dung, pill lượt thích (`likeCount > 0`).
    - Hàng thao tác dưới bong bóng: **Thích** (`aria-pressed`), **Trả lời**, thời gian tương đối, nhãn *Đã chỉnh sửa*, menu `…` (Sửa inline / Xoá qua `DeleteCommentDialog` / Báo cáo qua `ReportCommentDialog`).
    - Chuỗi phản hồi có đường nối mảnh, mặc định thu gọn (*"Xem N phản hồi"*), tự mở rộng khi bấm hoặc khi vừa đăng phản hồi mới, kèm ô trả lời inline ngay dưới chuỗi.

- [ ] **Step 1: Thêm message IDs (`vi` và `en`) trong `apps/web/src/l10n/messages/stories.ts`** (gồm cả `admin.stories.comments.whereStory`, `admin.stories.comments.openStory`).
- [ ] **Step 2: Viết test thất bại** trong `page-comments-section.test.tsx` và `story-page-comments.test.tsx` (render bong bóng + avatar ảnh, bật/tắt Thích, đổi sắp xếp, thu gọn/mở rộng phản hồi, mở ô trả lời inline và gửi, sửa/xoá có xác nhận, offline giữ nháp).
- [ ] **Step 3: Chạy vitest xác nhận FAIL.**
- [ ] **Step 4: Cài đặt `page-comment-item.tsx`, `page-comments-section.tsx`, `story-page-comments.tsx`.**
- [ ] **Step 5: Chạy vitest xác nhận PASS.**
- [ ] **Step 6: Commit**
  - `git commit -m "feat(stories): dựng khối bình luận cuối trang kiểu Facebook"`

---

### Task 6: Tích hợp vào trang truyện & trang đọc chương + Kiểm chứng toàn bộ

**Files:**
- Modify: `apps/web/src/features/stories/ui/story-page-view.tsx`
- Modify: `apps/web/src/features/stories/screens/story-screen.tsx`
- Modify: `apps/web/src/features/stories/ui/reader-view-types.ts`
- Modify: `apps/web/src/features/stories/ui/reader-view.tsx`
- Modify: `apps/web/src/features/stories/screens/story-reader-screen.tsx`
- Modify: `apps/web/src/features/stories/screens/story-comments.tsx` (truyền thêm `storyId`)
- Test: `apps/web/src/features/stories/screens/story-reader-screen.test.tsx`, `apps/web/src/features/stories/ui/story-page-view.test.tsx`, `apps/web/src/features/stories/ui/reader-view.test.tsx`

**Interfaces:**
- Consumes: `StoryPageComments` từ Task 5.
- Produces:
  - `StoryPageView` hiển thị `comments` (`ReactNode`) trực tiếp ở cuối trang dưới khối `Tabs` Chương/Từ vựng.
  - `ReaderView` hiển thị `chapterComments` (`ReactNode`) trực tiếp ở cuối chương dưới `ChapterEnd` (`id="story-chapter-comments"`); nút bình luận chương ở `ChapterEnd` cuộn tới khối này thay vì mở panel; bình luận từng đoạn vẫn mở side panel / bottom sheet như cũ.

- [ ] **Step 1: Cập nhật test cho `StoryPageView`, `ReaderView`, `StoryReaderScreen` và `StoryScreen`.**
- [ ] **Step 2: Gắn `StoryPageComments` vào `StoryScreen` / `StoryPageView` và `StoryReaderScreen` / `ReaderView`; cập nhật `StoryComments` nhận `storyId`.**
- [ ] **Step 3: Chạy unit tests liên quan, `typecheck`, `lint`.**
- [ ] **Step 4: Đo giao diện với `verify:site` trên hai route `/stories/$storyId` và `/stories/$storyId/chapters/$chapterId`** (360/1440 px × sáng/tối, tràn ngang, axe, font).
- [ ] **Step 5: Chạy `pnpm.cmd gate`** (web + db + registry) và xác nhận toàn bộ PASS.
- [ ] **Step 6: Commit**
  - `git commit -m "feat(stories): tích hợp bình luận cuối trang vào trang truyện và trang đọc chương"`

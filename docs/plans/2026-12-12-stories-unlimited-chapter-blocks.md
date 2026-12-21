# Bỏ giới hạn số khối mỗi chương: thiết kế và kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Một chương truyện có bao nhiêu khối cũng lưu được, để soạn tiểu thuyết mà mỗi hồi là một chương.

**Architecture:** Máy chủ bỏ phép kiểm số khối trong `fc_stories_save_chapter_content` và xoá cài đặt `stories.max_paragraphs`. App bỏ `maxBlocks` khỏi `StoryLimits` cùng mọi lỗi `too_many_blocks` (Viết liền, Theo khối, Nhập file chương).

**Tech Stack:** Supabase PostgreSQL (plpgsql, test SQL `pnpm test:db`), React + TypeScript (Vitest).

**Spec:** chính file này, mục "Thiết kế" (chủ dự án duyệt 2026-12-12).

## Thiết kế

- **Vì sao:** chủ dự án soạn tiểu thuyết. Chương 1 *Thần Điêu Hiệp Lữ* đã có 482 khối, vượt mức 400 của STY-06 (con số do agent đề xuất). Lời chủ dự án: "Bỏ hẳn giới hạn đi, 2000 đoạn nhiều truyện dài cũng sẽ không đủ".
- **Làm:** bỏ giới hạn số khối mỗi chương ở máy chủ và ở app, cả khi nhập file chương (STY-85). Xoá dòng cài đặt `stories.max_paragraphs`. Sửa STY-06 và STY-85.
- **Giữ:** 5 000 ký tự mỗi đoạn, 30 ảnh mỗi chương, 500 chương mỗi truyện, 3 ngôn ngữ dịch.
- **Không làm:** tăng tốc màn soạn hay màn đọc cho chương rất dài. Việc này chỉ đo một chương 3 000 khối rồi báo số; chậm ở đâu thì tách thành việc riêng.
- **Cách đã loại:** nâng lên 2 000 hoặc 3 000 khối (chủ dự án bác: không đủ cho truyện dài); tự cắt chương dài thành nhiều phần (làm vỡ cách chia hồi của tác giả).

## Global Constraints

- Không comment trong `apps/web/src` (SC49). Không sửa migration đã áp: thêm migration mới và sửa file `supabase/schemas/` cùng lúc.
- Chuỗi hiển thị có ở cả `vi` lẫn `en`; xoá khoá thì xoá ở cả hai.

## Review Focus

- Dán một chương hơn 400 khối ở Viết liền: không có lỗi, nút Lưu bật (test ở Task 2).
- Nhập file chương hơn 400 dòng: nhận đủ, không báo `tooManyRows` (test ở Task 2).
- Lưu 3 000 khối trên máy chủ: thành công, đếm đúng (test ở Task 1).
- Giới hạn ảnh và ký tự vẫn chặn như cũ (các test hiện có vẫn xanh).

---

### Task 1: Máy chủ không giới hạn số khối

**Files:**
- Create: `supabase/migrations/20261212140000_alter_fc_stories_save_chapter_content_unlimited_blocks.sql`
- Modify: `supabase/schemas/public/functions/stories/fc_stories_save_chapter_content.sql`
- Test: `supabase/tests/sql/stories.test.sql`

- [ ] Thêm test vào mục 4 của `stories.test.sql`: lưu 3 000 khối text cho `ch1` thì trả `blocks = 3000`; `select count(*) from public.app_settings where key = 'stories.max_paragraphs'` bằng 0. Sau đó lưu lại nội dung cũ để các mục sau không đổi.
- [ ] Chạy `pnpm test:db`. Kỳ vọng: FAIL, lỗi 23514 "at most 400 blocks".
- [ ] Migration: xoá dòng `stories.max_paragraphs` khỏi `app_settings`; `CREATE OR REPLACE` hàm theo file schema, bỏ biến `v_max_blocks` và phép kiểm số khối. Sửa file schema giống hệt.
- [ ] Chạy `pnpm test:db`. Kỳ vọng: PASS. Ghi lại thời gian lưu 3 000 khối.

### Task 2: App không giới hạn số khối

**Files:**
- Modify: `apps/web/src/features/stories/domain/story-editing.ts`, `chapter-text.ts`, `chapter-sheet.ts`, `l10n/messages/stories.ts`
- Test: `story-editing.test.ts`, `chapter-text.test.ts`, `chapter-sheet.test.ts`

- [ ] Test: `applyChapterText([], 401 đoạn, {}, newId)` cho `ok: true` với 401 khối; `blockProblems` với 401 khối text không có `too_many_blocks`; `readChapterSheet` với 401 dòng nhận đủ 401 khối. Bỏ `maxBlocks` khỏi các object `limits` trong test.
- [ ] Chạy vitest của 3 file. Kỳ vọng: FAIL ở 3 test mới (và lỗi kiểu do còn `maxBlocks`).
- [ ] Code: bỏ `maxBlocks` khỏi `StoryLimits` và `DEFAULT_LIMITS`; bỏ mã `too_many_blocks` ở `BlockProblem` và `ChapterTextError`; `chapter-sheet.ts` đặt `maxRows: Number.POSITIVE_INFINITY`; xoá khoá `admin.stories.problem.too_many_blocks` và `admin.stories.chapter.wholeText.error.too_many_blocks` ở `vi` và `en`.
- [ ] Chạy vitest `src/features/stories src/l10n`, `typecheck`, `lint`. Kỳ vọng: PASS, 0 lỗi.

### Task 3: Tài liệu, đo và kiểm trước merge

- [ ] Sửa STY-06 trong `docs/product/features/stories.md` (không giới hạn số khối mỗi chương, chủ dự án 2026-12-12) và STY-85 trong `stories-multilingual.md` (không giới hạn số dòng). Thêm mục nhỏ vào `docs/plans/wbs.md`.
- [ ] Đo một chương 3 000 khối: thời gian `applyChapterText`, thời gian render màn soạn Theo khối và màn đọc (Playwright hoặc test jsdom), thời gian lưu (Task 1). Báo số đo, không sửa.
- [ ] `pnpm gate`. Kỳ vọng: xanh.

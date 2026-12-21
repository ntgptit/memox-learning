# Viết liền cả chương (M27): kế hoạch triển khai

> Thực thi bằng `superpowers:executing-plans`, trong phiên, không dùng subagent (luật repo). Bước dùng checkbox (`- [ ]`). WBS: [`wbs.md`](wbs.md) mục 27.

**Vấn đề (chủ dự án, 2026-12-12):** viết một chương truyện gốc bằng trình soạn từng khối (bấm "+ Đoạn văn" cho mỗi đoạn) quá nặng. Chủ dự án muốn viết cả chương trước, sau đó mới chỉnh sửa và gắn công cụ học.

**Mục tiêu:** màn soạn chương có chế độ **Viết liền**: một ô chữ cho cả chương, máy tự tách thành khối khi chuyển chế độ hoặc khi Lưu. Trình soạn **Theo khối** hiện có giữ nguyên để chèn ảnh, đổi loại, đổi thứ tự và gắn công cụ học. Chuyển qua lại giữa hai chế độ bao nhiêu lần cũng không mất chữ, và giữ id đoạn để bản dịch, từ đánh dấu và bình luận còn neo (ST9, ST10).

**Cách các app khác làm (tham khảo, không phải nguồn sự thật):** app viết truyện cho viết liền một ô và giữ id đoạn bên trong để gắn bình luận. App học qua đọc cho dán cả bài, máy tự tách, nghĩa từ gắn theo từ chứ không theo vị trí. Repo đã có phần "gắn theo từ" (STY-56, khớp bộ thẻ) và luật dời từ đánh dấu khi sửa chữ (STY-61, `shiftTerms`).

**Kiến trúc:** không đổi DB, RPC, sync config hay schema client. Lưu vẫn đi `fc_stories_save_chapter_content` một lần cho cả chương (I4). Phần mới gồm:
- Một module TypeScript thuần ở `features/stories/domain/` để chuyển khối thành văn bản và văn bản thành khối, giữ id.
- Một chế độ hiển thị mới trên `SCR-A-STORY-CHAPTER`.
- Một hộp xác nhận khi lần tách làm bỏ khối đang mang dữ liệu.

**Không làm trong M27:**
- Trình soạn rich text kiểu WYSIWYG: kéo theo thư viện mới, trái I11 và bộ component shadcn.
- Thêm ảnh mới trong chế độ Viết liền (thêm ở Theo khối).
- Tách tab "Học tập" riêng.
- Nới điều kiện ảnh bìa (STY-01).

## Quyết định chờ chủ dự án duyệt (Q27)

Các điểm dưới đây là "agent chọn". **Chủ dự án duyệt 2026-12-12** ("Triển khai làm luôn đi").

| ID | Quyết định |
|---|---|
| WC1 | Màn soạn chương có công tắc hai chế độ **Viết liền** / **Theo khối**, nằm trong tab Soạn (tab "Xem như người học" giữ nguyên). Chương chưa có khối nào mở ở Viết liền. Chương đã có khối mở ở Theo khối, như hiện nay. Chế độ không lưu vào DB. |
| WC2 | Cú pháp của Viết liền: một hay nhiều dòng trống tách khối. Khối bắt đầu bằng `# ` là tiêu đề, bằng `> ` là trích dẫn, khối chỉ gồm `---` là ngăn cách, còn lại là đoạn văn. Trong khối giữ `**đậm**`, `*nghiêng*` như I11. Xuống dòng đơn nằm trong cùng khối. Muốn đoạn văn bắt đầu bằng đúng các ký hiệu đó thì thêm `\` phía trước (`\#`, `\>`, `\---`). |
| WC3 | Ảnh hiện trong Viết liền thành một dòng riêng `[[ảnh N]]`, với N là thứ tự ảnh trong chương lúc chuyển sang Viết liền. Dòng này kéo được lên xuống. Xoá dòng là bỏ ảnh, có hỏi xác nhận theo WC5. Số N không có, hoặc một N xuất hiện hai lần, là lỗi. Chú thích ảnh và ảnh mới sửa ở Theo khối. |
| WC4 | Giữ id khi tách, theo ba bước. (1) Khối có cùng loại và cùng chữ với khối cũ, theo đúng thứ tự (dãy con chung dài nhất), giữ id và mọi dữ liệu. (2) Giữa hai khối đã khớp, khối cũ và khối mới còn lại ghép theo vị trí khi cùng nhóm loại (chữ với chữ, ảnh với ảnh): giữ id, bản dịch giữ nguyên, từ đánh dấu dời bằng `withMarkup` / `shiftTerms`, từ nằm trong chỗ sửa thành "cần kiểm lại" (STY-61). (3) Khối mới còn lại nhận id mới; khối cũ còn lại bị bỏ (xoá mềm khi Lưu, ST10). |
| WC5 | Trước khi áp kết quả tách (lúc chuyển sang Theo khối hoặc lúc Lưu), máy hiện tóm tắt: giữ X, sửa Y, thêm Z, bỏ W. Hỏi xác nhận (`ConfirmDialog`) khi có khối bị bỏ đang mang bản dịch, từ đánh dấu hoặc ảnh, hoặc khi chương đã từng xuất bản (bình luận của đoạn bị bỏ sẽ ẩn theo ST10). Huỷ thì giữ nguyên văn bản đang soạn. Không có khối nào bị bỏ thì không hỏi. |
| WC6 | Lỗi cú pháp (WC3) và giới hạn STY-06 (số khối, số ký tự mỗi đoạn, số ảnh) báo theo số dòng ngay dưới ô chữ. Còn lỗi thì không chuyển chế độ và nút Lưu tắt. |
| WC7 | Ở Viết liền không hiện ô dịch, từ đánh dấu hay từ khớp bộ thẻ, kể cả khi truyện học được. Thanh "đã dịch x/y" vẫn hiện. Công cụ học chỉ có ở Theo khối. |

## Luật mới cho đặc tả

WP 27.0 ghi vào [`stories.md`](../product/features/stories.md) một mục **§4.6 Viết liền** (§4.5 đã là Thông báo) với luật **STY-90..STY-96**, tương ứng WC1–WC7. Nghiệm thu thêm **AC-ST12..AC-ST15**:

- **AC-ST12.** Chương trống: dán một văn bản có tiêu đề, trích dẫn, ngăn cách và 20 đoạn, Lưu. Trình soạn Theo khối hiện đúng 23 khối đúng loại, màn đọc hiện đúng.
- **AC-ST13.** Chuyển Theo khối → Viết liền → Theo khối mà không sửa gì: các khối, id, bản dịch và từ đánh dấu y hệt trước. Thao tác này không làm trình soạn coi là có thay đổi chưa lưu.
- **AC-ST14.** Sửa một chữ trong đoạn 5 đang có từ đánh dấu, thêm một đoạn giữa đoạn 2 và 3: đoạn 5 giữ id và bản dịch; từ ngoài chỗ sửa đúng vị trí, từ trong chỗ sửa "cần kiểm lại"; đoạn mới nhận id mới.
- **AC-ST15.** Xoá đoạn đang có bản dịch (hoặc xoá dòng `[[ảnh 1]]`): hiện tóm tắt và hộp xác nhận. Huỷ giữ văn bản; đồng ý thì khối bị bỏ khi Lưu.

## WP 27.0 — Đặc tả và sổ màn (S)

- [ ] Chủ dự án duyệt WC1–WC7. Ghi ngày duyệt vào bảng trên, đánh dấu Q27 ở `wbs.md`.
- [ ] `stories.md`: thêm §4.6 (STY-90..STY-96), AC-ST12..AC-ST15, dòng ở §5 cho màn soạn chương.
- [ ] Sổ màn `docs/screens/*.yaml` (skill `screen-registry`), đăng ký trước code:
  - state của `SCR-A-STORY-CHAPTER`: `ST-A-STORY-CHAPTER-WHOLE-TEXT` (đang ở Viết liền), `ST-A-STORY-CHAPTER-WHOLE-TEXT-ERRORS` (lỗi theo dòng, Lưu tắt);
  - hành động `ACT-A-STORY-CHAPTER-MODE` (đổi chế độ);
  - hộp `SCR-A-STORY-CHAPTER-SPLIT-CONFIRM` cùng state `…-OPEN` (WC5).
- [ ] `python3 -m ui_inventory validate`, `generate`; `node scripts/check-structure.mjs`.

## WP 27.1 — Chuyển khối ↔ văn bản, giữ id (M)

File: `apps/web/src/features/stories/domain/chapter-text.ts` và `chapter-text.test.ts` (TypeScript thuần, viết theo TDD).

- [ ] `chapterToText(blocks)`: khối → văn bản theo WC2, WC3. Ảnh thành `[[ảnh N]]`. Trả về văn bản và bảng `N → id ảnh`.
- [ ] `parseChapterText(text, images)`: văn bản → danh sách khối thô (loại, markup) cùng lỗi theo dòng (WC3, WC6). Kiểm giới hạn bằng `DEFAULT_LIMITS` hiện có, không viết số vào code.
- [ ] `mergeChapterText(previous, parsed, newId)`: ghép theo WC4. Trả về `{ blocks, summary: { kept, edited, added, removed }, removedWithData: boolean }`. Từ đánh dấu dời bằng `withMarkup` có sẵn, không viết lại.
- [ ] Test bắt buộc:
  - chuyển qua rồi chuyển lại không đổi gì (mọi loại khối, có mark, có xuống dòng đơn, có ký tự thoát `\`);
  - chèn, xoá, đổi thứ tự đoạn;
  - sửa chữ có từ đánh dấu (dời đúng, "cần kiểm lại" đúng);
  - hai đoạn trùng chữ;
  - dòng ảnh bị xoá, lặp, sai số;
  - vượt từng giới hạn STY-06;
  - văn bản rỗng.
- [ ] Kiểm trước: màn đọc vẽ xuống dòng đơn trong đoạn ra sao (`ui/reader-blocks.tsx`). Nếu không vẽ được thì ghi vào WC2 là xuống dòng đơn được gộp thành dấu cách, và hỏi lại chủ dự án.
- [ ] `PYTHONPATH=tools/defect-log python3 -m defect_log consult apps/web/src/features/stories` trước khi sửa; áp `prevention` của các mục hiện ra.

## WP 27.2 — Giao diện chế độ Viết liền (M)

File dự kiến:
- `ui/admin-chapter-view.tsx`: công tắc chế độ trong tab Soạn;
- `ui/chapter-whole-text-editor.tsx` (mới): ô chữ và danh sách lỗi;
- `screens/admin-chapter-screen.tsx` cùng hook của trình soạn: giữ văn bản, gọi tách khi đổi chế độ hoặc Lưu;
- `ui/admin-story-dialogs.tsx`: dùng lại `StoryConfirmDialog` cho WC5;
- chuỗi i18n `admin.stories.chapter.wholeText.*` trong `apps/web/src/l10n/messages/stories.ts` (đủ mọi ngôn ngữ có trong file).

- [ ] Nạp skill `ui` và đọc `docs/architecture/shadcn-rules.md`. Công tắc dùng `Tabs` hoặc `ToggleGroup` có sẵn trong `components/ui` (xem trước khi dùng, không đoán prop). Ô chữ dùng `Textarea`, chữ đơn cách theo token, không tô màu cú pháp.
- [ ] Hành vi:
  - đổi chế độ chạy WC4 và WC5;
  - Lưu ở Viết liền tách rồi gửi như cũ;
  - hỏi khi rời trang (`SCR-A-STORY-CHAPTER-UNSAVED`) và Nhập/Xuất bảng tính vẫn chạy ở cả hai chế độ (Xuất dùng khối sau khi tách).
- [ ] Test cạnh file theo state đã đăng ký: `admin-chapter-screen.test.tsx`, test của editor mới.
- [ ] `pnpm --filter @memox/web run typecheck`, `run lint` (không comment trong `apps/web/src`, ADR 0010).

## WP 27.3 — Nghiệm thu (S)

- [ ] AC-ST12..AC-ST15 có test tương ứng; ghi file:test vào `stories.md` §12 (I66 trở đi) cùng các quyết định phát sinh khi cài đặt.
- [ ] `pnpm verify:site --route '/admin/stories/$storyId/chapters/$chapterId' --final yes`.
- [ ] `pnpm gate` trên commit cuối sau khi merge `main` mới nhất (vùng web và registry). E2E đang tắt: ghi "e2e đang tắt".
- [ ] Cập nhật `wbs.md` mục 27 (trạng thái, bằng chứng).

## Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| Ghép theo vị trí gán nhầm id khi người viết sắp xếp lại nhiều đoạn, làm bản dịch theo sai đoạn | Bước (1) của WC4 khớp chữ trước, nên đoạn chỉ đổi chỗ vẫn đúng id. Tóm tắt WC5 nêu số đoạn đã sửa. Test đổi thứ tự. |
| Mất dữ liệu học khi lỡ tay xoá đoạn | Hộp xác nhận WC5. Xoá mềm phía server (ST10) cho khôi phục được. |
| Chương rất dài làm ô chữ chậm | Giới hạn 400 khối × 5 000 ký tự (STY-06). Chỉ tách khi đổi chế độ hay Lưu, không tách mỗi lần gõ. |

# 0010. Không comment trong `apps/web/src`

- Trạng thái: Đã chấp nhận (chủ dự án 2026-12-11; thiết kế Lead duyệt thay mặt chủ dự án trong phiên Lead cùng ngày)
- Phạm vi: `apps/web/src`

## Bối cảnh

Yêu cầu của chủ dự án, nguyên văn: "Tạo quy tắc cấm không viết comment code và tạo tool xóa comment code và code document." Sau đó: "Chỉ xóa ở source chính thôi"; phạm vi được duyệt gồm cả file test.

Trước quyết định này, `apps/web/src` có 6499 comment (JSDoc 4224, comment dòng 2026, comment JSX 57, comment CSS 192) trên 1373 trong 1797 file. Phần lớn ghi lại lý do, mã sổ lỗi, mã WP, "chờ chủ dự án". Những thứ đó đã có chỗ của chúng (sổ lỗi, `docs/`, commit message) và dễ lệch khỏi code khi code đổi.

## Quyết định

1. **Luật:** không viết comment trong `apps/web/src`. Lý do, quyết định, mã sổ lỗi ghi ở sổ lỗi (`docs/defects/`), `docs/` hoặc commit message. Chỗ đã sửa của `components/ui` so với bản gốc shadcn ghi ở [`shadcn-local-changes.md`](../shadcn-local-changes.md) (thay dòng đầu `// studybloom:` của SC38).
2. **Phạm vi:**
   - Gồm mọi `.ts`, `.tsx`, `.css` dưới `apps/web/src`, kể cả test và `components/ui`.
   - Bỏ qua file sinh tự động: tên `*.gen.*` (route tree), hoặc đầu file ghi generated / do not edit.
   - Không áp cho `scripts/`, `tools/`, `supabase/`, `apps/web/e2e/`, `docs/`.
3. **Comment có chức năng thì giữ.** Danh sách là hằng `KEEP` của `scripts/strip-comments.mjs`:
   - `/// <reference`;
   - `eslint-disable`/`eslint-enable`, `oxlint-disable`/`oxlint-enable`;
   - `@ts-expect-error`, `@ts-ignore`, `@ts-nocheck`, `@ts-check`;
   - `@vitest-environment`, `@vite-ignore`, `webpackChunkName`;
   - `#__PURE__`/`@__PURE__`, `#__NO_SIDE_EFFECTS__`, `@jsxImportSource`.
4. **Công cụ:** `scripts/strip-comments.mjs`.
   - `--write` xoá comment. Comment cả dòng xoá cả dòng. Comment cuối dòng xoá cùng khoảng trắng trước nó. `{/* … */}` trong JSX xoá cả cặp ngoặc. Không để lại hai dòng trống liền nhau.
   - `--check` in `file:dòng` và thoát mã 1.
5. **Máy kiểm:** luật SC49 của `scripts/check-ui.mjs`, chạy trong `pnpm lint`. Nó dùng chung bộ tìm của công cụ, nên `package.json` không đổi.

## Cách làm của công cụ và các cách đã loại

- **TS/TSX:** parse file bằng compiler API của TypeScript, rồi lấy đúng vùng comment bằng `getLeadingCommentRanges` và `getTrailingCommentRanges` ở mọi node và token. Vùng nào nằm trong chữ JSX (`JsxText`) thì bỏ qua: "https://…" viết giữa hai thẻ là chữ, không phải comment.
  - Gói `typescript` của repo là TypeScript 7 (bản native), không có JS API. Công cụ dùng `@typescript/typescript6`, gói `apps/web` đã khai báo, nên không thêm dependency.
- **CSS:** một máy trạng thái nhỏ, bỏ qua nội dung chuỗi.
- **Lưới an toàn:** `--write` không ghi một file TS/TSX nếu cây cú pháp của nó đổi sau khi cắt. Phép so bỏ trivia, JSDoc, JSX rỗng và chữ JSX chỉ có khoảng trắng.
- **Đã loại regex:** `//` và `/*` có trong URL, chuỗi, template và regex literal, nên regex sẽ cắt nhầm code.
- **Đã loại in lại bằng printer của TypeScript:** printer định dạng lại cả file. Diff sẽ phình ra, không review được, và lệch với cách viết của repo.

## Kết quả lần chạy đầu (2026-12-11)

- Xoá 6499 comment, giữ 52: `@vitest-environment` 33, `/// <reference` 11, `eslint-disable` 8. Lưới cây cú pháp không từ chối file nào.
- Bundle production (`vite build`, không sourcemap) trước và sau, sau khi chuẩn hoá tên có hash: 467/469 file giống hệt.
  - Khác `index-*.css`: Tailwind v4 quét cả chữ trong comment để tìm tên class, nên 8 rule chỉ có tên trong comment không còn được sinh. Đó là `row-2`, `row-3`, `[scrollbar-width:none]`, `bg-input/90`, `pr-14`, `pr-18`, `shadow`, `blur`, đều không phải class code dùng.
  - Khác `sw.js`: chỉ mã revision của file CSS.

## Hệ quả

- Đọc lý do của một đoạn code thì đọc sổ lỗi (`defect_log consult <file>`), `docs/` hoặc lịch sử git (`git log -L`), không đọc comment.
- Tên hàm, tên biến, kiểu và test phải tự nói ý đồ: Extract Variable, Extract Method, Rename (skill `refactoring-workflow`, smell "Comments").
- Rollback: bỏ luật SC49 khỏi `scripts/check-ui.mjs`. Comment cũ lấy lại từ commit trước khi xoá.

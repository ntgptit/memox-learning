# 0014 — Trong một bộ sách, mỗi tập chỉ là bảng màu

- Trạng thái: Accepted (chủ dự án, 2026-12-26, duyệt trong phiên sau khi revert [#74](https://github.com/ntgptit/memox-learning/pull/74) bằng [#75](https://github.com/ntgptit/memox-learning/pull/75)).
- Phạm vi: `packages/ebook-templates/src/`, và một luật ở `apps/web/src` (BK1). Sửa mục EB3 (Cấp 2 và Cấp 3) của [`architecture.md`](../../product/features/ebooks/architecture.md); bổ sung cho [ADR-0011](0011-ebook-core-factory-and-strategy.md), không thay nó.

## Bối cảnh

Năm tập của bộ Tiếng Hàn tổng hợp dùng chung kit của series, mỗi tập chỉ có một bảng màu khoảng 100 dòng. PR #74 dựng cho riêng Quyển 4 một kit vẽ theo bản in: 96 file, 8.853 dòng, mọi selector khoá vào `[data-book="korean-general/book-4"]`, class `b4-*`, năm phông mới. Không tập nào khác dùng lại được dòng nào.

PR đó qua 17/17 bước của `pnpm gate`. Guard cũ giữ Core khỏi sách và giữ các tập khỏi nhau, nhưng không có luật nào giữ **một tập theo bộ của nó**; EB3 còn cho mỗi tập có `kit/` riêng. Việc "tập này cần hình riêng" vì thế do agent tự quyết, và chỉ lộ ra khi đã tốn công.

## Quyết định

Luật 1–4 áp cho mọi bộ có **từ hai tập** dưới `src/volumes/<bộ>/`. Luật 5–7 áp cho mọi bộ, kể cả bộ một tập (hiện là `topik`), và cho Core.

| # | Luật | Mã trong guard |
|---|---|---|
| 1 | Thư mục của một tập chỉ có `index.ts`, `manifest.ts`, `styles/palette.css`. Không `kit/`, `model/`, `custom-blocks/`, `sheet/`. `src/volumes/<bộ>/` chỉ chứa thư mục tập, không chứa file. | `volume-files` |
| 2 | CSS của tập chỉ gán token (`--tên: giá trị`). Không thuộc tính vẽ, không `@font-face`, `@keyframes`, `@import`. | `volume-css-tokens-only` |
| 3 | Code của tập chỉ **khai báo**: import series của chính nó và file của chính nó; từ Core chỉ lấy kiểu (`import type`) và hằng của `src/core/schema/`; không import package (phông, React, zod); không gọi `defineEbookKit` hay `extendEbookKit`; không định nghĩa hàm, component hay class (`=>`, `function`, `class`). Kit dựng ở series. | `volume-imports` |
| 4 | Tập chỉ đặt token mà Core hoặc series khai hay đọc, và phải đặt mọi token mà Core hoặc series đọc không kèm giá trị dự phòng. | `volume-token-table` |
| 5 | Class và token trong CSS của một bộ mang tiền tố của bộ (khai ở `classPrefix`) hoặc `eb-` của Core. Mỗi bộ một tiền tố, không trùng. Class trong CSS của Core mang `eb-`. | `naming-prefix` |
| 6 | Series vẽ cho cả bộ và **không hỏi mình đang vẽ tập nào**: CSS chỉ chọn `[data-book^="<bộ>/"]` và không chọn thuộc tính nào có giá trị là tên một tập; code không nêu khoá `<bộ>/<tập>` hay tên thư mục của một tập trong dấu nháy (trừ `customTypeId` dạng `<bộ>/<tập>:<tên>` đã nằm trong dữ liệu phát hành), không đọc `templateKey`, `data-book`, `dataset.book`. CSS của Core không có `[data-book=…]` kèm giá trị. | `series-targets-one-volume` |
| 7 | Chỗ đặt file: `src/` chỉ có `core/`, `series/`, `volumes/`, `css.d.ts`; `src/series/<bộ>/` chỉ tồn tại khi có `src/volumes/<bộ>/`; `src/series/` và `src/volumes/` không chứa file lẻ (trừ `volumes/registry.ts`). | `layout`: không baseline, không ngoại lệ |

Luật 6 chặn đường vòng: dời kit riêng của một tập vào thư mục series mà vẫn khoá vào tập đó. Luật 7 chặn việc đặt kit ở một thư mục guard không quét.

Máy kiểm: `packages/ebook-templates/tests/series-conformance.test.ts` (chạy trong `pnpm gate`, vùng `ebook-templates`). Cấu hình ở `packages/ebook-templates/series-conformance.json`:

- `classPrefix`: tiền tố của từng bộ. Thêm bộ mới mà chưa khai thì guard đỏ.
- `baseline`: số vi phạm đang có, theo luật và theo file. **Chỉ được giảm.** `UPDATE_EBOOK_SERIES_BASELINE=1` ghi lại baseline: số được dời giữa các file của một bộ, tổng của một bộ theo từng luật không được tăng.
- `exceptions`: mỗi dòng `{ rule, path, adr, reason }`. Guard đòi luật có thật, đường dẫn còn vi phạm, lý do đủ dài và file `docs/architecture/decisions/<adr>-*.md` tồn tại.

### So với `main`, không so với file cấu hình

Baseline và ngoại lệ là file agent sửa được, nên guard không tin chúng. Mỗi lần chạy, test lấy cây mã `src/` ở commit mà nhánh rẽ khỏi `origin/main` (`git merge-base`, `git archive`), chạy **chính bộ luật hiện tại** trên cây đó, rồi so tổng vi phạm theo từng luật và từng bộ. Nhánh làm tổng nào tăng thì đỏ, dù baseline của nhánh ghi số nào.

Ngoại lệ dùng khi so là ngoại lệ **đã có trên `main`**. Một dòng `exceptions` viết cùng nhánh với đoạn code nó xin miễn không có tác dụng: ngoại lệ phải vào `main` trước, trong một thay đổi riêng chỉ gồm ADR và dòng đó. Bộ mới sinh ra trên nhánh không có nợ để thừa kế nên phải ở mức 0.

Không có git hoặc không có `origin/main` thì test này hiện là bỏ qua (kèm lý do trong tên test); `pnpm gate` tự `git fetch origin main` nên trong gate nó luôn chạy.

### Hai guard đi kèm

- G-a của ADR-0011 (Core không biết sách nào) trước đây viết cứng tên ba bộ và tiền tố `kgiu-`. Nay đọc tên bộ từ `src/volumes/` và tiền tố từ `classPrefix`, nên bộ thêm sau cũng được giữ khỏi Core.
- `scripts/check-structure.mjs`, luật **BK1** (trong `pnpm lint` của web): `apps/web/src` không có `[data-book=…]` kèm giá trị trong CSS hay code. Guard của package không nhìn thấy `apps/web`, nên hình riêng của một sách không được đặt ở đó.

### Một tập cần khác đi thì làm ở đâu

1. Khác **màu, cỡ, khoảng cách**: series đọc một token, tập gán giá trị.
2. Khác **hình hay bố cục**: viết component ở series, mọi tập dùng được. Dữ liệu chương chọn nó bằng `appearance`, hoặc `index.ts` của tập truyền một lựa chọn có tên cho hàm dựng kit của series (`createXKit({ opener: 'ring' })`). Tên lựa chọn nói về hình, không nói về tập.
3. Không làm được bằng hai cách trên: viết ADR nêu vì sao, rồi thêm một dòng `exceptions`, **trong một PR riêng vào `main` trước PR của sách**. Chủ dự án duyệt ADR đó; agent không tự thêm ngoại lệ, và máy không nhận ngoại lệ viết cùng nhánh với sách.

Bộ một tập viết kit trong tập như cũ. Khi thêm tập thứ hai, việc đầu tiên của thay đổi đó là chuyển kit lên `src/series/<bộ>/`, vì luật 1–4 bật ngay lúc ấy.

## Phương án đã loại

| Phương án | Vì sao loại |
|---|---|
| Giữ EB3, chỉ dặn trong skill và tài liệu | Lời dặn đã có ("rút phần thật sự dùng chung lên series") và #74 vẫn xảy ra; không có gì đỏ khi làm trái |
| Trần số dòng cho mỗi tập | Chặn được cỡ, không chặn được hướng: kit riêng 300 dòng vẫn là kit riêng, và dời sang series là qua trần |
| So kit của các tập bằng `===` | Loại luôn cách đúng là series cho tập chọn biến thể có tên |
| Cho tập có `kit/` nhưng buộc khai trong một danh sách | Danh sách chỉ ghi lại, không buộc hình mới đi qua series nên tập sau vẫn không dùng lại được |

## Hệ quả

- Một tập mới của bộ đã có là ba file; hình mới của một tập tự động có cho cả bộ.
- Chạy guard trên cây mã của #74 (commit `51369ed`), riêng Quyển 4 vượt baseline: 56 file ngoài ba file được phép, 2.616 khai báo CSS ngoài token, 30 import, 6 token, 474 tên không mang tiền tố của bộ. PR đó không qua được gate.
- Bộ Tiếng Hàn tổng hợp ở mức 0 cho cả sáu luật (đã xoá `book-1/model/tokens.ts`, file không ai import). Guard có một test giữ riêng mức 0 này.
- Bộ Korean Grammar in Use dựng trước luật nên nằm trong baseline: 4 file kit trong tập, 262 khai báo CSS ngoài token, 19 import, 30 token lệch, 221 chỗ series nhắm riêng một tập (gồm 2 chỗ `audio-disc.tsx` đọc `templateKey`). Core có 3 class `tr-*` của TOPIK trong `primitives.css`. Số chỉ được giảm; chưa có kế hoạch dọn.
- Mức giống bản in của một tập không còn là việc agent tự quyết trong lúc dựng: cần hình riêng thì đi đường 2 (cả bộ hưởng) hoặc đường 3 (chủ dự án duyệt).
- `sheet/` (Mức 1) và `custom-blocks/` của EB3 không còn đặt trong tập của bộ nhiều tập; đặt ở series hoặc xin ngoại lệ.
- Phông của bộ import ở series. `apps/web/vite.config.ts` gom chunk phông theo tên gói phông, không theo nơi import, nên phông vẫn nạp lười; phông mới vẫn cần một dòng chunk ở đó.
- Đã thử phá guard bằng 27 kịch bản thêm sách trên cây mã thật (2026-12-26): 2 cách đúng (tập mới ba file; hình mới ở series cho cả bộ) vẫn xanh, 22 cách sai đỏ, 3 cách còn xanh là ba giới hạn đầu trong danh sách dưới. Các cách đó nằm lại thành test trên cây mã dựng riêng, khối `adding a book (ADR-0014)` của `series-conformance.test.ts`.
- Giới hạn của máy kiểm, phần còn lại do người duyệt PR xem:
  - Guard buộc **đường đi** (hình mới nằm ở series, mang tiền tố của bộ, không khoá vào một tập), không đánh giá một biến thể có đáng thêm hay không. Dựng lại nguyên một kit cho một tập **bên trong** thư mục series, đặt tên trung tính rồi để tập đó chọn, vẫn qua guard: mã ấy dùng lại được cho tập khác, nhưng công bỏ ra thì như một kit riêng. Danh sách `appearance` được phép theo bộ ở phía dữ liệu chưa có.
  - Khai một tập thành **bộ mới một tập** (ví dụ `korean-general-print/book-7`) là thoát luật 1–4. Máy không phân biệt được bộ mới thật với bộ mới để né luật.
  - Core vẽ bằng class Tailwind, không cần file CSS, nên một component đặt trong Core không bị luật nào về CSS bắt. Nó chỉ vẽ riêng cho một tập khi được nối vào, và ba đường nối đều bị chặn: tập không lấy giá trị từ Core (luật 3), series không hỏi tập nào (luật 6), Core không nêu tên sách (G-a). Còn lại: Core tự suy ra sách mà không nêu tên.
  - Sửa chính guard (`tests/series-conformance*.ts`, `scripts/check-structure.mjs`) hoặc xoá ref `origin/main` thì không luật nào trong guard bắt được. Các test "vi phạm cố ý" đỏ khi một luật bị gỡ; phần còn lại là việc của người duyệt PR.
  - Baseline đếm theo file và tổng theo bộ: đổi một vi phạm lấy một vi phạm khác cùng luật trong cùng bộ không làm số tăng.
- Rollback: xoá hai file `tests/series-conformance*.ts` và `series-conformance.json`, gỡ luật BK1 khỏi `scripts/check-structure.mjs`, khôi phục đoạn EB3 cũ. Không có dữ liệu hay sách đã phát hành nào phụ thuộc.

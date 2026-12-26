# 0014 — Trong một bộ sách, mỗi tập chỉ là bảng màu

- Trạng thái: Accepted (chủ dự án, 2026-12-26, duyệt trong phiên sau khi revert [#74](https://github.com/ntgptit/memox-learning/pull/74) bằng [#75](https://github.com/ntgptit/memox-learning/pull/75)).
- Sửa đổi 2026-12-26 (chủ dự án, trong phiên): bỏ ngưỡng "bộ có từ hai tập" của luật 1–4. Mọi tập theo luật từ tập đầu tiên của bộ; xem mục "Sửa đổi" cuối tài liệu.
- Phạm vi: `packages/ebook-templates/src/`, và một luật ở `apps/web/src` (BK1). Sửa mục EB3 (Cấp 2 và Cấp 3) của [`architecture.md`](../../product/features/ebooks/architecture.md); bổ sung cho [ADR-0011](0011-ebook-core-factory-and-strategy.md), không thay nó.

## Bối cảnh

Năm tập của bộ Tiếng Hàn tổng hợp dùng chung kit của series, mỗi tập chỉ có một bảng màu khoảng 100 dòng. PR #74 dựng cho riêng Quyển 4 một kit vẽ theo bản in: 96 file, 8.853 dòng, mọi selector khoá vào `[data-book="korean-general/book-4"]`, class `b4-*`, năm phông mới. Không tập nào khác dùng lại được dòng nào.

PR đó qua 17/17 bước của `pnpm gate`. Guard cũ giữ Core khỏi sách và giữ các tập khỏi nhau, nhưng không có luật nào giữ **một tập theo bộ của nó**; EB3 còn cho mỗi tập có `kit/` riêng. Việc "tập này cần hình riêng" vì thế do agent tự quyết, và chỉ lộ ra khi đã tốn công.

## Quyết định

Luật 1–9 áp cho **mọi bộ, từ tập đầu tiên**, kể cả bộ chỉ có một tập (hiện là `topik` và `sejong`); luật 5–7 áp cả cho Core. Bản đầu của ADR này chỉ áp luật 1–4 cho bộ có từ hai tập; ngưỡng đó đã bỏ (mục "Sửa đổi").

| # | Luật | Mã trong guard |
|---|---|---|
| 1 | Thư mục của một tập chỉ có `index.ts`, `manifest.ts`, `styles/palette.css`. Không `kit/`, `model/`, `custom-blocks/`, `sheet/`. `src/volumes/<bộ>/` chỉ chứa thư mục tập, không chứa file. | `volume-files` |
| 2 | CSS của tập chỉ gán token (`--tên: giá trị`). Không thuộc tính vẽ, không `@font-face`, `@keyframes`, `@import`. | `volume-css-tokens-only` |
| 3 | Code của tập chỉ **khai báo**: import series của chính nó và file của chính nó; từ Core chỉ lấy kiểu (`import type`) và hằng của `src/core/schema/`; không import package (phông, React, zod); không gọi `defineEbookKit` hay `extendEbookKit`; không định nghĩa hàm, component hay class (`=>`, `function`, `class`). Kit dựng ở series. | `volume-imports` |
| 4 | Tập chỉ đặt token mà Core hoặc series khai hay đọc, và phải đặt mọi token mà Core hoặc series đọc không kèm giá trị dự phòng. | `volume-token-table` |
| 5 | Class và token trong CSS của một bộ mang tiền tố của bộ (khai ở `classPrefix`) hoặc `eb-` của Core. Mỗi bộ một tiền tố, không trùng. Class trong CSS của Core mang `eb-`. | `naming-prefix` |
| 6 | Series vẽ cho cả bộ và **không hỏi mình đang vẽ tập nào**: CSS chỉ chọn `[data-book^="<bộ>/"]` và không chọn thuộc tính nào có giá trị là tên một tập (thư mục tập đặt tên bằng số, như `sejong/1`, chỉ được nhận ra qua khoá đầy đủ `<bộ>/<tập>`, vì `="1"` là giá trị thường); code không nêu khoá `<bộ>/<tập>` hay tên thư mục của một tập trong dấu nháy (trừ `customTypeId` dạng `<bộ>/<tập>:<tên>` đã nằm trong dữ liệu phát hành), không đọc `templateKey`, `data-book`, `dataset.book`. CSS của Core không có `[data-book=…]` kèm giá trị. | `series-targets-one-volume` |
| 7 | Chỗ đặt file: `src/` chỉ có `core/`, `series/`, `volumes/`, `css.d.ts` và, từ 2026-12-26, `schema.ts` (cửa `./schema` của gói, [ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md) mục "Cập nhật 2026-12-26"); `src/series/<bộ>/` chỉ tồn tại khi có `src/volumes/<bộ>/`; `src/series/` và `src/volumes/` không chứa file lẻ (trừ `volumes/registry.ts`). | `layout`: không baseline, không ngoại lệ |
| 8 | **Bộ mới có trên `main` trước khi có tập đầu tiên** (chủ dự án 2026-12-26): tên bộ phải đã là thư mục `src/volumes/<bộ>/` trên `main`, hoặc đã có dòng `classPrefix` trên `main`. Mở bộ mới là một PR riêng chỉ thêm dòng `classPrefix`, nêu vì sao đây là bộ mới chứ không phải một tập của bộ đã có; chủ dự án duyệt. | so với `main`: không baseline, không ngoại lệ |
| 9 | File code và CSS dưới `src/series/` và `src/volumes/` **không quá 300 dòng**; file đã dài hơn trên `main` không được dài thêm. File ở đường dẫn mới không thừa kế mức của file cũ. Luật này do PR 76 thêm sau câu hỏi của chủ dự án về file phình (2026-12-26); có hiệu lực khi chủ dự án duyệt PR đó. | so với `main`: không bảng số, không ngoại lệ |

Luật 6 chặn đường vòng: dời kit riêng của một tập vào thư mục series mà vẫn khoá vào tập đó. Luật 7 chặn việc đặt kit ở một thư mục guard không quét. Luật 8 chặn việc khai một tập thành "bộ mới một tập" để thoát luật 1–4. Luật 9 giữ cho hình dồn về series không gom thành file không ai đọc hết được.

Máy kiểm: lệnh `pnpm --filter @memox/ebook-templates run guard`, bước cuối của `lint` của package, nên chạy trong `pnpm lint` và trong `pnpm gate` vùng `ebook-templates` (từ [ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md); trước đó là file test `series-conformance.test.ts`). Mã luật và test chia theo trách nhiệm, mỗi file dưới 300 dòng: `series-conformance-types.ts` (kiểu và mã luật), `-css.ts` (đọc CSS), `-rules.ts` (từng luật), `-compare.ts` (baseline, ngoại lệ, so với `main`), `-checks.ts` (quét cây mã), `-run.ts` và `-cli.ts` (lệnh guard: cây mã thật và file cấu hình); test: `-run.test.ts` (lệnh guard trên cây mã dựng riêng), `-rules.test.ts` (từng luật trên mẫu), `-adding-a-book.test.ts` (các cách thêm sách trên cây mã dựng riêng). Cấu hình ở `packages/ebook-templates/series-conformance.json`:

- `classPrefix`: tiền tố của từng bộ, và là sổ đăng ký bộ. Một dòng được khai trước khi bộ có thư mục; bộ có thư mục mà chưa có dòng thì guard đỏ (luật 8 đòi dòng đó đã ở trên `main`).
- `baseline`: số vi phạm đang có, theo luật và theo file. **Chỉ được giảm.** `pnpm --filter @memox/ebook-templates run guard --update-baseline` ghi lại baseline: số được dời giữa các file của một bộ, tổng của một bộ theo từng luật không được tăng.
- `exceptions`: mỗi dòng `{ rule, path, adr, reason }`. Guard đòi luật có thật, đường dẫn còn vi phạm, lý do đủ dài và file `docs/architecture/decisions/<adr>-*.md` tồn tại.

### So với `main`, không so với file cấu hình

Baseline và ngoại lệ là file agent sửa được, nên guard không tin chúng. Mỗi lần chạy, guard lấy cây mã `src/` ở commit mà nhánh rẽ khỏi `origin/main` (`git merge-base`, `git archive`), chạy **chính bộ luật hiện tại** trên cây đó, rồi so tổng vi phạm theo từng luật và từng bộ. Nhánh làm tổng nào tăng thì đỏ, dù baseline của nhánh ghi số nào.

Ngoại lệ dùng khi so là ngoại lệ **đã có trên `main`**. Một dòng `exceptions` viết cùng nhánh với đoạn code nó xin miễn không có tác dụng: ngoại lệ phải vào `main` trước, trong một thay đổi riêng chỉ gồm ADR và dòng đó.

Hai luật nữa dùng chính phép so này, nên không có số nào để nhánh tự sửa:

- Luật 8: bộ nào có ở cây mã hiện tại mà cây ở điểm rẽ không có thư mục, và `classPrefix` của `main` ở điểm rẽ không có dòng, thì đỏ. Tự thêm dòng `classPrefix` trên nhánh của sách không có tác dụng.
- Luật 9: mức của một file là 300 dòng, hoặc số dòng file đó có ở điểm rẽ nếu lớn hơn. File rút ngắn rồi vào `main` thì mức tự hạ theo.

Không có git hoặc không có `origin/main` thì ba phép này bị bỏ qua, và lệnh guard in tên từng phép bị bỏ qua (dòng bắt đầu bằng `!`); `pnpm gate` tự `git fetch origin main` nên trong gate chúng luôn chạy.

### Ai được đổi luật

Chủ dự án chốt 2026-12-26: thay đổi đụng **file luật** chỉ vào `main` khi chủ dự án đồng ý trong phiên. Phiên Reviewer ĐẠT không đủ, vì nhánh sửa file luật là nhánh tự sửa trọng tài của mình. File luật chủ dự án nêu: `packages/ebook-templates/series-conformance.json`, mọi file `packages/ebook-templates/tests/series-conformance*`, `scripts/check-structure.mjs`. PR 76 tính thêm hai file giữ luật này, `.claude/hooks/rule-files-merge.py` và `.claude/settings.json` (nơi đăng ký hook): không có chúng thì một nhánh gỡ hook rồi mới sửa luật. Hệ quả: mọi thay đổi `.claude/settings.json` (quyền, hook, plugin) cũng cần chủ dự án đồng ý lúc merge. Guard của ADR-0011 (`tests/architecture-guard*.ts`) chưa nằm trong danh sách.

Hook `PreToolUse` `.claude/hooks/rule-files-merge.py` nhìn hai đường một nhánh vào `main`: merge PR qua GitHub (`gh api -X PUT …/pulls/<n>/merge`, `…/ccr/auto_merge`, `gh pr merge`, tool merge của GitHub MCP) và `git push` có đích là `main`. Nó liệt kê file thay đổi; có file luật thì trả `ask`, hộp xác nhận hiện cho chủ dự án kể cả khi phiên tự duyệt công cụ. Không liệt kê được file thì cũng hỏi. Vì mở bộ mới (luật 8) và thêm ngoại lệ đều là sửa `series-conformance.json`, cả hai đều đi qua hộp này.

Hook chỉ chạy trong phiên Claude Code nạp `.claude/settings.json` của repo. Merge bằng nút trên GitHub là do chính chủ dự án bấm. Agent khác (Codex…) chỉ có lời dặn ở `AGENTS.md`. GitHub không ép được bằng CODEOWNERS vì PR mở bằng tài khoản của chính chủ dự án, và `main` chưa bật branch protection.

### Hai guard đi kèm

- G-a của ADR-0011 (Core không biết sách nào) trước đây viết cứng tên ba bộ và tiền tố `kgiu-`. Nay đọc tên bộ từ `src/volumes/` và tiền tố từ `classPrefix`, nên bộ thêm sau cũng được giữ khỏi Core: khoá `<bộ>/<tập>`, class `<tiền tố>…`, thuộc tính `data-<tiền tố>…`, token `--<tiền tố>…`, và thuộc tính `[data-<tiền tố hoặc tên bộ>-…]` mà CSS của bộ chọn. PR 77 (bộ `sejong`) từng phải nối tay `sj` vào bốn danh sách; bốn kiểm tra PR đó thêm vẫn giữ. Áp cho mọi tiền tố thì lộ 12 chỗ Core đang đọc token `--tr-…` của TOPIK (`chart-marks.tsx`, `chart-pie.tsx`, `chart-svg.tsx`, `evidence-overlay.tsx`, `primitives.css`): ghi thành nợ có đếm trong bảng cho phép của G-a, số không được tăng.
- `scripts/check-structure.mjs`, luật **BK1** (trong `pnpm lint` của web): `apps/web/src` không có `[data-book=…]` kèm giá trị trong CSS hay code. Guard của package không nhìn thấy `apps/web`, nên hình riêng của một sách không được đặt ở đó. BK1 sạch từ lúc thêm nên **không nhận baseline**: một dòng `BK1` trong `scripts/structure-baseline.json` không miễn được gì.

### Một tập cần khác đi thì làm ở đâu

1. Khác **màu, cỡ, khoảng cách**: series đọc một token, tập gán giá trị.
2. Khác **hình hay bố cục**: viết component ở series, mọi tập dùng được. Dữ liệu chương chọn nó bằng `appearance`, hoặc `index.ts` của tập truyền một lựa chọn có tên cho hàm dựng kit của series (`createXKit({ opener: 'ring' })`). Tên lựa chọn nói về hình, không nói về tập.
3. Không làm được bằng hai cách trên: viết ADR nêu vì sao, rồi thêm một dòng `exceptions`, **trong một PR riêng vào `main` trước PR của sách**. Chủ dự án duyệt ADR đó; agent không tự thêm ngoại lệ, và máy không nhận ngoại lệ viết cùng nhánh với sách.

Bộ một tập cũng dựng kit ở `src/series/<bộ>/`; tập đầu tiên của nó là ba file như mọi tập. Bên trong `src/series/<bộ>/` theo khung của [ADR-0015](0015-ebook-series-skeleton.md); mẫu: `src/series/topik/` với `src/volumes/topik/topik-2-recipe/`, và `src/series/korean-general/` với sáu tập của nó. Bộ `topik` dựng trước luật; kit của nó đã chuyển lên series (mục "Sửa đổi"). File sang đường dẫn mới phải vừa 300 dòng (luật 9), nên ba file 679, 487, 331 dòng đã được tách lúc chuyển.

Sách thuộc một bộ chưa có: mở bộ trước bằng PR riêng (luật 8), rồi trên nhánh rẽ từ `main` đã có dòng đó dựng kit ở `src/series/<bộ>/` và tập đầu tiên là ba file.

## Phương án đã loại

| Phương án | Vì sao loại |
|---|---|
| Giữ EB3, chỉ dặn trong skill và tài liệu | Lời dặn đã có ("rút phần thật sự dùng chung lên series") và #74 vẫn xảy ra; không có gì đỏ khi làm trái |
| Chỉ dùng trần số dòng cho mỗi tập, thay cho luật 1–4 | Chặn được cỡ, không chặn được hướng: kit riêng 300 dòng vẫn là kit riêng, và dời sang series là qua trần. Luật 9 dùng trần theo file để giữ cỡ, đi kèm chứ không thay luật về hướng |
| Ép "file luật do chủ dự án duyệt" bằng CODEOWNERS và branch protection của GitHub | PR mở bằng tài khoản của chủ dự án nên GitHub không cho chính người đó duyệt; bật branch protection là việc đổi cấu hình repo, chặn cả cách Lead đang merge. Hook trong repo làm được ngay và đảo được |
| Ghi mức dòng của từng file vào một bảng (như `PREEXISTING_LINE_CAPS` của G-c) | Bảng số nằm trên nhánh thì nhánh tự nâng được; so với số dòng trên `main` thì không có gì để sửa |
| Chỉ áp luật 1–4 khi bộ có từ hai tập (bản đầu của ADR này, giữ quy tắc cũ "cuốn đầu viết độc lập, chưa tạo series") | Bộ một tập để kit trong tập, và việc chuyển lên series dồn vào ngày có cuốn thứ hai, đúng lúc dễ thay bằng chép nhất. Khi bỏ ngưỡng, `topik` có 15 file và 245 khai báo CSS vẽ hình trong tập, chưa có thư mục series; `sejong` có phần dựng kit và phông trong tập. Chủ dự án loại ngày 2026-12-26 |
| So kit của các tập bằng `===` | Loại luôn cách đúng là series cho tập chọn biến thể có tên |
| Cho tập có `kit/` nhưng buộc khai trong một danh sách | Danh sách chỉ ghi lại, không buộc hình mới đi qua series nên tập sau vẫn không dùng lại được |

## Hệ quả

- Một tập mới của bộ đã có là ba file; hình mới của một tập tự động có cho cả bộ.
- Chạy guard trên cây mã của #74 (commit `51369ed`), riêng Quyển 4 vượt baseline: 56 file ngoài ba file được phép, 2.616 khai báo CSS ngoài token, 30 import, 6 token, 474 tên không mang tiền tố của bộ. PR đó không qua được gate.
- Bộ Tiếng Hàn tổng hợp ở mức 0 cho cả sáu luật (đã xoá `book-1/model/tokens.ts`, file không ai import). Guard có một test giữ riêng mức 0 này.
- Bộ Sejong (`sejong/1`, vào `main` bằng PR 77 trước khi guard có mặt) là bộ một tập. Khi luật áp từ tập đầu, tập còn một file `kit/kit.tsx` (13 dòng, lệnh `defineEbookKit`) và hai dòng import phông; cả hai đã chuyển lên `src/series/sejong/` (`kit.tsx`, `fonts.ts`), bản build trước và sau giống nhau từng byte ở mọi file CSS và phông. Baseline còn 10 chỗ `naming-prefix` (CSS của series chọn class tiện ích `.flex`, `.grid` không mang tiền tố) và 6 token trong bảng màu chưa có nơi đọc (`volume-token-table`).
- Bộ TOPIK (`topik/topik-2-recipe`) là bộ một tập dựng trước luật. Lúc luật áp từ tập đầu, tập có 15 file ngoài ba file được phép, 245 khai báo CSS ngoài token, 15 import và 22 token không nơi dùng chung nào đọc. Kit đã chuyển lên `src/series/topik/` (mục "Sửa đổi"): tập còn đúng ba file, baseline của bộ về 0 ở luật 1, 2, 3, 5, 6. Luật 4 còn 13 token, không phải mã chết: 10 token biểu đồ `--tr-bar-1..4` và `--tr-pie-1..6` mà Core đọc bằng tên ghép lúc chạy (`core/blocks/chart-*.tsx`), nên guard không thấy nơi đọc; và `--eb-banner`, `--eb-subbar`, `--eb-subbar-ink`, không nơi nào đọc khi vẽ trang TOPIK nhưng bộ kiểm bảng màu dùng chung (`tests/support/palette.ts`) và hai test của TOPIK đang khẳng định giá trị. Số chỉ được giảm.
- Bộ Korean Grammar in Use dựng trước luật nên nằm trong baseline: 4 file kit trong tập, 262 khai báo CSS ngoài token, 19 import, 30 token lệch, 221 chỗ series nhắm riêng một tập (gồm 2 chỗ `audio-disc.tsx` đọc `templateKey`). Core có 3 class `tr-*` của TOPIK trong `primitives.css`. Số chỉ được giảm; chưa có kế hoạch dọn.
- Mức giống bản in của một tập không còn là việc agent tự quyết trong lúc dựng: cần hình riêng thì đi đường 2 (cả bộ hưởng) hoặc đường 3 (chủ dự án duyệt).
- `sheet/` (Mức 1) và `custom-blocks/` của EB3 không còn đặt trong tập; đặt ở series hoặc xin ngoại lệ.
- Phông của bộ import ở series. `apps/web/vite.config.ts` gom chunk phông theo tên gói phông, không theo nơi import, nên phông vẫn nạp lười; phông mới vẫn cần một dòng chunk ở đó.
- Đã thử phá guard bằng 27 kịch bản thêm sách trên cây mã thật (2026-12-26, chạy lại sau khi thêm luật 8 và 9; 26 kịch bản phía package chạy lại lần nữa sau khi luật áp từ tập đầu, kết quả không đổi): 2 cách đúng (tập mới ba file; hình mới ở series cho cả bộ) vẫn xanh, 23 cách sai đỏ, 2 cách còn xanh là hai giới hạn ghi dưới đây (kit dựng lại trong series dưới tên trung tính; component đặt trong Core chưa nối vào đâu). Lượt trước luật 8, cách "khai một tập thành bộ mới một tập" còn xanh. Các cách đó nằm lại thành test trên cây mã dựng riêng, `series-conformance-adding-a-book.test.ts`.
- Giới hạn của máy kiểm, phần còn lại do người duyệt PR xem:
  - Guard buộc **đường đi** (hình mới nằm ở series, mang tiền tố của bộ, không khoá vào một tập), không đánh giá một biến thể có đáng thêm hay không. Dựng lại nguyên một kit cho một tập **bên trong** thư mục series, đặt tên trung tính rồi để tập đó chọn, vẫn qua guard: mã ấy dùng lại được cho tập khác, nhưng công bỏ ra thì như một kit riêng. Danh sách `appearance` được phép theo bộ ở phía dữ liệu chưa có.
  - Khai một tập thành **bộ mới một tập** (ví dụ `korean-general-print/book-7`) trên nhánh của sách nay đỏ (luật 8). Máy vẫn không phân biệt được bộ mới thật với bộ mới để né luật: việc đó chuyển sang chủ dự án, lúc duyệt PR mở bộ.
  - Luật 9 chỉ đo cỡ file ở `src/series/` và `src/volumes/`. Core chỉ có G-c của ADR-0011 phủ `core/blocks/`, `core/strategies/` và một primitive; 10 file Core khác trên 300 dòng (lớn nhất `core/schema/blocks.ts`, 2.126 dòng) chưa có mức nào. Tách một file dài thành nhiều file ngắn là qua luật 9, và đó là kết quả luật muốn; nó không nói mã có đáng viết hay không.
  - Hook giữ file luật chỉ chạy trong phiên Claude Code nạp `.claude/settings.json` của repo, và chỉ nhận ra lệnh merge viết theo các dạng nêu ở mục "Ai được đổi luật". Một lệnh merge viết dạng khác (script tự gọi API GitHub, công cụ khác) không bị hỏi; phần đó còn là lời dặn ở `AGENTS.md`.
  - Bộ đặt tên tập bằng số (`sejong/1`) không có lưới phụ của luật 6: series nhận một lựa chọn từ tập rồi chọn `[data-x="2"]` thì máy không phân biệt được với một giá trị thường. Các lưới chính vẫn áp dụng (chỉ `[data-book^="<bộ>/"]`, không đọc `templateKey`, `data-book`, `dataset.book`, không nêu khoá `<bộ>/<tập>`). Bộ mới nên đặt tên tập có chữ.
  - Core vẽ bằng class Tailwind, không cần file CSS, nên một component đặt trong Core không bị luật nào về CSS bắt. Nó chỉ vẽ riêng cho một tập khi được nối vào, và ba đường nối đều bị chặn: tập không lấy giá trị từ Core (luật 3), series không hỏi tập nào (luật 6), Core không nêu tên sách (G-a). Còn lại: Core tự suy ra sách mà không nêu tên.
  - Sửa chính guard (`tests/series-conformance*.ts`, `scripts/check-structure.mjs`) thì không luật nào trong guard bắt được; các test "vi phạm cố ý" đỏ khi một luật bị gỡ, và thay đổi đó chỉ vào `main` khi chủ dự án đồng ý (mục "Ai được đổi luật"). Xoá ref `origin/main` làm ba test so với `main` chuyển sang bỏ qua, có ghi trong tên test; `pnpm gate` tự fetch lại.
  - Baseline đếm theo file và tổng theo bộ: đổi một vi phạm lấy một vi phạm khác cùng luật trong cùng bộ không làm số tăng.
- Rollback: xoá hai file `tests/series-conformance*.ts` và `series-conformance.json`, gỡ luật BK1 khỏi `scripts/check-structure.mjs`, xoá `.claude/hooks/rule-files-merge.py` cùng test và mục đăng ký của nó trong `.claude/settings.json`, khôi phục đoạn EB3 cũ và dòng "File luật" của `AGENTS.md`. Không có dữ liệu hay sách đã phát hành nào phụ thuộc.

## Sửa đổi

### 2026-12-26: luật 1–4 áp từ tập đầu tiên của một bộ

Bản đầu của ADR này giữ quy tắc có sẵn của EB3 ("Tập 1 viết độc lập, chưa tạo `src/series/`") và chỉ bật luật 1–4 khi bộ có tập thứ hai. Chủ dự án bác ngưỡng đó trong phiên, sau khi đọc skill `ebook-production`: "mọi cuốn sách phải tuân theo nguyên tắc, biết đâu chừng có một ngày mà sẽ phát triển cuốn sách từ cuốn đã phát triển thì sao?".

- Guard không còn bỏ qua bộ một tập. Ca thử cũ khẳng định "bộ một tập được để kit trong tập" đổi thành ca ngược lại: kit trong tập duy nhất bị cả bốn luật 1–4 bắt.
- Bộ mới: kit ở `src/series/<bộ>/` ngay từ cuốn đầu, tập đầu tiên là ba file.
- `sejong`: phần dựng kit và phần nạp phông chuyển lên series trong cùng thay đổi (commit riêng, bản build không đổi).
- `topik`: kit chuyển lên `src/series/topik/` trong cùng nhánh (mục dưới). Baseline của `main` chưa có dòng nào ở luật 4 cho hai bộ một tập, nên phần còn lại (`topik` 13 token, `sejong` 6 token) là dòng mới trong file luật: thay đổi này cần chủ dự án đồng ý lúc merge. Phép so với `main` không cần sửa: nó chạy bộ luật mới trên cây mã của `main`, nên nợ có sẵn không bị tính là vi phạm mới.
- Hệ quả cho nhánh đang làm dở: nhánh thêm bất cứ gì ngoài ba file vào `volumes/topik/topik-2-recipe/` hoặc `volumes/sejong/1/` sẽ đỏ ở gate sau khi gộp `main`.

### 2026-12-26: kit của TOPIK chuyển lên series

Chủ dự án yêu cầu chuyển kit của `topik` trước khi mở PR cho sửa đổi trên. Đây là refactor, không đổi hành vi, làm thành sáu commit nhỏ.

- 15 file ngoài ba file được phép đã rời tập `topik-2-recipe`. 11 file chuyển nguyên sang `src/series/topik/`. Ba file dài được tách lúc chuyển để vừa luật 9: `kit.tsx` (487 dòng) thành `kit.tsx` và `headings.tsx`; `ranking-table.tsx` (331 dòng) thành `ranking-table.tsx` và `ranking-table-layouts.tsx`; `recipe.css` (679 dòng) thành `styles/page.css`, `styles/recipe.css`, `styles/exam.css`, `styles/blocks.css`, nối lại bằng `styles/series.css`. Bốn file CSS là bốn đoạn liên tiếp của file cũ, nên thứ tự luật CSS giữ nguyên. `model/tokens.ts` (bảng `TOPIK_RECIPE_TOKENS`, không nơi nào import) bị xoá. Series có thêm `fonts.ts` (nạp phông) và `custom-blocks.ts` (bảng renderer của bốn custom block).
- 158 selector đổi từ `[data-book="topik/topik-2-recipe"]` sang `[data-book^="topik/"]` (luật 6: series chọn cả bộ). Độ ưu tiên không đổi; tập duy nhất của bộ khớp cả hai dạng.
- Tên export theo quy ước của series: `topikRecipeKit` thành `topikSeriesKit`.
- Bảy token trong bảng màu của tập, không nơi nào đọc khi vẽ TOPIK, bị xoá: `--tr-cover-muted`, `--tr-cover-accent`, `--tr-cover-edge`, `--tr-cover-soft`, `--tr-cover-field`, `--tr-num-scrim`, `--eb-memo-tape`.
- Guard của ADR-0011 có hai mức cũ ghi theo tên file `kit/recipe.css`. Hai mức đó chia lại cho bốn file mới, tổng giữ nguyên: 5 selector bám DOM (page 3, recipe 2) và 106 chỗ ngang độ ưu tiên với Core (blocks 38, exam 26, page 25, recipe 17).
- Kiểm chứng: bản build production trước và sau đều có 1.515 file, 1.512 file giống nội dung khi không tính tên băm. Ba file khác là CSS của tập (giống từng ký tự sau khi quy hai dạng selector theo sách về một và bỏ 15 khai báo của bảy token đã xoá), JS của tập (dài hơn 24 byte) và chunk `registry` (hai mục preload JS đổi thứ tự; thứ tự nạp các file CSS giữ nguyên). Trên trang showcase của TOPIK trong Chromium (360 và 1440 px, sáng và tối, 2.920 phần tử mỗi cấu hình), thuộc tính, khung và computed style của mọi phần tử giống trước khi chuyển, trừ bảy custom property đã xoá; cố ý gỡ một khai báo CSS thì phép so báo 48 chỗ khác.
- Baseline của `topik`: luật 1, 2, 3, 5, 6 về 0; luật 4 còn 13 (mục "Hệ quả").
- Hệ quả cho nhánh đang làm dở: nhánh sửa file trong `volumes/topik/topik-2-recipe/kit/` hay `model/` sẽ xung đột khi gộp `main`, vì file đã đổi chỗ và ba file đã tách; phần sửa chuyển sang file tương ứng ở `src/series/topik/`. Lúc chuyển không có PR nào đang mở.

### 2026-12-26: bên trong một bộ theo một khung chung (ADR-0015)

ADR này nói cái gì thuộc về tập và cái gì thuộc về bộ. [ADR-0015](0015-ebook-series-skeleton.md) nói bên trong `src/series/<bộ>/` xếp thế nào: một khung thư mục chung, import một chiều, tập và `registry.ts` chỉ đi qua cửa của bộ. Bốn luật của nó (`series-layout`, `series-door`, `series-layers`, `series-names`) chạy trong cùng guard, cùng `baseline`, cùng phép so với cây mã của `main`, cùng điều kiện về ngoại lệ.

- Đường dẫn trong ADR này viết theo lúc nó ra đời. `korean-general` và `topik` đã vào khung, nên file của hai bộ đã đổi chỗ: ví dụ `src/series/topik/headings.tsx` nay là `src/series/topik/ui/headings.tsx`.
- Lệnh ghi baseline nhận số đầu tiên của một luật mới với trần là số của cây mã `main` dưới luật đó; luật đã có trong file vẫn chỉ được giảm.
- Ba đường lách có sẵn từ trước đã đóng cùng lúc: `registry.ts` import file của bộ, `import()` tính toán và `import.meta.glob`, `@import` trong CSS sang thư mục khác.

### 2026-12-26: guard là một lệnh trong lint, và giữ thêm bốn pattern (ADR-0016)

[ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md) đổi cách chạy, không đổi luật nào của ADR này:

- Guard không còn là file test của Vitest. Nó là lệnh `pnpm --filter @memox/ebook-templates run guard` (khoảng 2 giây), bước cuối của `lint` của package. `series-conformance.test.ts` bị xoá; phần ghép của nó ở `tests/series-conformance-run.ts` và `-cli.ts`.
- `pnpm --filter @memox/ebook-templates run guard --update-baseline` thay cho `UPDATE_EBOOK_SERIES_BASELINE=1`.
- Mười hai phép kiểm của ADR-0011 và bốn luật pattern mới vào cùng `series-conformance.json` và cùng phép so với `main`: 26 luật. Mười một luật trong đó là tuyệt đối: không nhận baseline, không nhận ngoại lệ.
- Nhóm file luật chỉ chủ dự án duyệt (mục "Ai được đổi luật") thêm `packages/ebook-templates/tests/architecture-guard*`.

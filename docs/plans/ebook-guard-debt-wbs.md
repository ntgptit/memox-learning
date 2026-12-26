# MemoX — WBS trả hết nợ của guard Ebook

> **Cho agent thực thi:** dùng skill `superpowers:executing-plans` (không `subagent-driven-development`, theo `CLAUDE.md`), làm lần lượt từng việc, mỗi việc một commit; ô `- [ ]` để theo dõi. Trước mỗi gói: tra sổ lỗi (`PYTHONPATH=tools/defect-log python3 -m defect_log consult packages/ebook-templates/src/series packages/ebook-templates/src/volumes`), đọc skill `ebook-production` và `refactoring-workflow`.

**Mục tiêu:** `pnpm --filter @memox/ebook-templates run guard` báo `0 findings in all` (hiện 846), `baseline` trong `packages/ebook-templates/series-conformance.json` rỗng, không file sách nào dài quá 300 dòng, và hình của mọi cuốn sách không đổi.

**Cách làm:** bảy gói, đi từ nhỏ tới lớn: công cụ đo → Core → korean-general → TOPIK → Sejong → Korean Grammar in Use (KGIU) → file dài. Mỗi gói là refactor không đổi hành vi, được chứng minh bằng DOM và ảnh chụp bản production trước và sau.

**Công nghệ:** TypeScript 7, React 19, Vitest, Tailwind v4, Vite, Playwright (Chromium có sẵn).

**Đặc tả:** [ADR-0014](../architecture/decisions/0014-ebook-series-conformance.md), [ADR-0015](../architecture/decisions/0015-ebook-series-skeleton.md), [ADR-0016](../architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md). Luật nằm ở `packages/ebook-templates/tests/series-conformance-*.ts` và `tests/architecture-guard-*.ts`.

- **Nguồn yêu cầu:** chủ dự án 2026-12-26 ("lên kế hoạch để fix toàn bộ lỗi của guard").
- **Số đo:** commit `3df4235` (nhánh của PR 78). Đo lại bằng guard trước khi bắt đầu mỗi gói; số trong tài liệu này lệch thì theo số của guard.
- **Điều kiện bắt đầu:** PR 78 đã gộp vào `main`. Mỗi gói một nhánh rẽ từ `main` và một PR riêng.
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng) · ⛔ chờ chủ dự án.
- **Cỡ (tương đối):** `S` vài file · `M` một bộ sách, có test mới · `L` hàng trăm chỗ sửa.
- **Truy vết:** không thêm WBS YAML (theo tiền lệ các WBS ebook khác).

## 1. Nợ hiện tại

846 vi phạm, 14 luật. Số theo bộ:

| Luật | Core | korean-general | TOPIK | Sejong | KGIU | Tổng |
|---|---|---|---|---|---|---|
| `core-strategy-from-kit` | 2 | | | | | 2 |
| `css-specificity-tie` | | 19 | 104 | | | 123 |
| `css-dom-coupling` | | | 5 | | | 5 |
| `volume-token-table` | | | 13 | 6 | 30 | 49 |
| `naming-prefix` | | | | 10 | | 10 |
| `series-layout` | | | | 25 | 29 | 54 |
| `series-layers` | | | | 18 | 11 | 29 |
| `series-names` | | | | 35 | 2 | 37 |
| `series-door` | | | | 3 | 24 | 27 |
| `volume-kit-from-door` | | | | 1 | 3 | 4 |
| `volume-files` | | | | | 4 | 4 |
| `volume-imports` | | | | | 19 | 19 |
| `volume-css-tokens-only` | | | | | 262 | 262 |
| `series-targets-one-volume` | | | | | 221 | 221 |
| **Tổng** | **2** | **19** | **122** | **98** | **605** | **846** |

Ngoài 846 vi phạm, luật `file-length` đang cho sáu file giữ độ dài chúng có trên `main`: `volumes/korean-grammar-in-use/beginner/styles/palette.css` (465), `series/korean-general/kit.tsx` (463), `core/blocks/exercise-session.tsx` (318), `volumes/korean-grammar-in-use/beginner/kit/kit.tsx` (317), `core/blocks/chart-vertical-layout.ts` (308), `volumes/korean-grammar-in-use/advanced/kit/kit.tsx` (302). Ba file của KGIU hết ở gói G5, ba file còn lại ở gói G6.

Một lỗ hổng đo được khi khảo sát: bộ đo bố cục `tests/layout/layout-check.mjs` chạy 8 tập (`korean-general/book-1..6`, `topik/topik-2-recipe`, `sejong/1`) và **không chạy tập KGIU nào**. 27 file `tests/kgiu-*.test.ts(x)` kiểm DOM, không kiểm CSS. Vì vậy G5 phải dựng fixture bố cục cho KGIU trước khi dời CSS.

## 2. Quyết định

| # | Quyết định | Trạng thái |
|---|---|---|
| Q1 | Kế hoạch lưu ở `docs/plans/` | Chủ dự án chốt 2026-12-26 |
| Q2 | KGIU là một bộ có **ba thiết kế có tên**. Mã và CSS của ba kit dời vào `series/korean-grammar-in-use/`; tập chỉ còn ba file và chọn thiết kế qua `createKoreanGrammarInUseSeriesKit({ design })`. Giữ nguyên hình ba cuốn | Chủ dự án chốt 2026-12-26 |
| Q3 | Thiết kế tới được CSS qua một nhãn trung tính của Core: `defineEbookKit` nhận `design?: string`, renderer in `data-kit-design` lên phần tử gốc (cùng điều kiện với `data-book`). Selector của bộ viết `[data-ebook-root][data-book^="korean-grammar-in-use/"]:where([data-kit-design="…"])`. `:where()` có độ ưu tiên 0 nên độ ưu tiên của mọi selector giữ nguyên, việc đổi khoá thành thay chuỗi máy móc. Phương án đã loại: bộ tự in thuộc tính lên `PageFrame` của mình (không sửa Core, nhưng selector bám vào phần tử gốc không với tới được, và hơn 300 selector phải phân tích cấu trúc từng cái) | **Đề xuất, chờ duyệt** (đổi hợp đồng kit của Core) |
| Q4 | Tên ba thiết kế theo hoạ tiết mở bài, không theo cấp độ: `pushpin` (sơ cấp đang dùng), `brush-blob` (trung cấp), `brush-ring` (cao cấp). Luật `series-targets-one-volume` cấm mã của bộ viết `'beginner'`, `'intermediate'`, `'advanced'`; tên theo hình cũng cho phép tập thứ tư dùng lại một thiết kế | **Đề xuất, chờ duyệt** |
| Q5 | Chỗ ngang độ ưu tiên với Core (`css-specificity-tie`) sửa bằng tiền tố ghép `[data-ebook-root][data-book^="<bộ>/"]` cho **mọi** selector của file (đồng loạt +0,1,0, thứ tự giữa các rule của bộ không đổi). Không dùng `@layer`: sổ lỗi `2026-12-23-ebook-css-load-order-specificity-tie` đã loại hướng này vì nó đổi hơn 175 phần tử trên sách TOPIK đang phát hành | Theo tiền lệ |
| Q6 | Luật nào về 0 trên mọi bộ thì chuyển sang `ABSOLUTE_RULE_IDS` và xoá khoá của nó trong `baseline`, ngay trong PR của gói đó (tiền lệ: `core-names-book`, chủ dự án 2026-12-26) | **Đề xuất, chờ duyệt** (sửa file luật) |
| Q7 | Lệnh guard thêm `--list [--rule <id>] [--series <id>]` để in các vi phạm đang nằm trong baseline; không có nó thì mỗi phiên phải tự viết lại script liệt kê | **Đề xuất, chờ duyệt** (sửa file luật) |

**Ngoài phạm vi:** đổi tên file `wave2-*`, `wave3-*` của Sejong; đổi tiền tố class `kgiu-beg-`/`kgiu-int-`/`kgiu-adv-` theo tên thiết kế; chuyển màu viết thẳng trong CSS của ba thiết kế KGIU thành token; thêm KGIU vào `layout-check.mjs` (luật dễ đọc); cho `./renderer` một cửa tự đăng ký custom block; hai việc về chunk khởi động (`task_06260ce3`, `task_eb32aa82`).

## 3. Ràng buộc chung

- Không tự thêm dòng `exceptions`, không tăng `baseline` trong `series-conformance.json`. Baseline chỉ co lại bằng `pnpm --filter @memox/ebook-templates run guard --update-baseline`; diff của file chỉ được xoá dòng hoặc giảm số.
- Guard so tổng theo từng luật của từng bộ với điểm rẽ từ `main`: không tổng nào được tăng ở **bất kỳ commit nào**. Dời vi phạm từ tập sang bộ phải sửa luôn trong cùng commit.
- Mọi PR của kế hoạch này sửa file luật (ít nhất là `series-conformance.json`): chỉ chủ dự án duyệt merge, Reviewer ĐẠT không đủ.
- Refactor, không đổi hành vi, tách commit khỏi mọi sửa lỗi. Thấy hình phải đổi thì dừng và hỏi.
- File code và CSS của bộ, tập, `core/blocks`, `core/strategies` không quá 300 dòng; file mới tách ra cũng vậy.
- **EB8:** tuyệt đối không commit PDF, trang quét, văn bản bản quyền, `books.json` thật hay `admin-test.env` vào git. Fixture chỉ dùng nội dung tự đặt.
- Mọi lỗi lộ đáp án hoặc lộ lời thoại trước khi người học bấm **Kiểm tra** là `[BLOCKER]`: `tests/sejong-anti-spoiler.test.tsx`, `tests/topik-transcript-fail-closed.test.tsx` phải xanh sau mỗi commit.
- Ảnh đo ghi vào `.verify-screen/ebook-shots/` (đã bị git ignore), không commit.
- E2E đang tắt. Không subagent, không worktree.
- Trong lúc sửa chỉ chạy bước nhanh (guard khoảng 2 giây, typecheck, test cạnh file). `pnpm gate` chạy một lần ở commit cuối của mỗi gói.
- Bắt được lỗi thật (ví dụ một chỗ hình đang phụ thuộc thứ tự nạp CSS) thì ghi sổ lỗi trong cùng PR, `recurrence_of` trỏ về mục cùng pattern.

## 4. Cách chứng minh hình không đổi

Công cụ của gói G0, chạy trên **bản production build** của harness `tests/layout/`:

```bash
pnpm --filter @memox/ebook-templates run shots --out .verify-screen/ebook-shots/before
```

```bash
pnpm --filter @memox/ebook-templates run shots --out .verify-screen/ebook-shots/after
```

```bash
pnpm --filter @memox/ebook-templates run shots --compare .verify-screen/ebook-shots/before .verify-screen/ebook-shots/after
```

Một lần chụp cả 8 tập, hai thứ tự, mất khoảng 4 phút. Hai lần chụp trên cùng cây mã trùng nhau cả 944 ảnh và 64 cây DOM (đo ở G0.4). Trên cây trước G1, không ảnh nào phụ thuộc thứ tự stylesheet: các chỗ ngang độ ưu tiên của korean-general và TOPIK chưa lộ trên fixture.

| Phép đo | Đo gì | Đạt khi |
|---|---|---|
| P1 DOM | sha256 của `outerHTML` phần tử `[data-ebook-root]`, mỗi tập × sáng/tối × bề rộng | Trùng trước/sau. Gói có thêm hook `data-*` vào Core: diff chỉ gồm đúng các thuộc tính mới |
| P2 Ảnh | PNG từng trang, mỗi tập × sáng/tối × 360 và 1440 px (KGIU thêm 768), thứ tự nạp CSS thường | Trùng từng điểm ảnh trước/sau |
| P3 Thứ tự | Như P2 nhưng stylesheet của chunk lazy bị đẩy lên đầu `<head>` | Sau khi sửa: ảnh thứ tự đảo trùng ảnh thứ tự thường (`--compare-orders`) |
| P4 Tương đương | `--equivalent <cặp.json>`: selector cũ và selector mới chọn đúng cùng một tập phần tử, và tập đó không rỗng | Mọi cặp trùng. Cặp rỗng (fixture không phủ) phải thêm vào fixture hoặc ghi lý do trong PR |
| P5 Trạng thái | Giá trị computed ở hover, focus, được chọn, khoá, đúng/sai (ảnh tĩnh không thấy) | Phép kiểm viết vào `layout-check.mjs`, xanh trước và sau |

**Quy tắc xử lý một chỗ ngang độ ưu tiên với Core** (guard báo `ties/loses to Core` sau khi đã thêm tiền tố ghép):

1. Giá trị hôm nay ở bản production, thứ tự thường, là đích. Đo ở mọi trạng thái của phần tử và viết thành phép kiểm P5.
2. Bộ đang thắng: giữ selector, tiền tố ghép đã đủ.
3. Core đang thắng ở một trạng thái: selector của bộ loại trạng thái đó bằng `:not(...)`; khai báo chưa từng có hiệu lực ở trạng thái nào thì xoá.
4. Không sửa Core để nhường một bộ.

## 5. Thứ tự và số đích

| Gói | Việc | Cỡ | Guard sau gói | Luật thành tuyệt đối (Q6) |
|---|---|---|---|---|
| G0 | Công cụ đo, `guard --list` | S | 846 | |
| G1 | Core | S | 844 | `core-strategy-from-kit` |
| G2 | korean-general | S | 825 | |
| G3 | TOPIK | M | 703 | `css-specificity-tie`, `css-dom-coupling` |
| G4 | Sejong | M | 605 | `naming-prefix` |
| G5 | KGIU (hai PR) | L | 0 | mười luật còn lại |
| G6 | Ba file dài | S | 0 | bỏ ngoại lệ "độ dài trên `main`" của `file-length` |

G1 tới G4 không phụ thuộc nhau; làm tuần tự để các lần thêm hook vào Core không đụng nhau. G5 cần G0 và nên đi sau G4 vì dùng lại cách dời file của Sejong.

## 6. Work packages

### G0 — Công cụ đo ✅

**File:** sửa `tests/series-conformance-cli.ts`, `tests/series-conformance-run.ts`, `tests/series-conformance-run.test.ts` (file luật); tạo `tests/layout/layout-shots.mjs`, `tests/layout/shot-index.mjs`, `tests/layout-shot-index.test.ts`.

- [x] **G0.1 `guard --list`.** Test trước trong `series-conformance-run.test.ts` cho `listFindings(violations, { rule?, series? }): string[]` (mỗi dòng `<luật>\t<thông báo>`, xếp theo luật rồi thông báo): không lọc trả mọi dòng; lọc `rule`; lọc `series` nhận thông báo bắt đầu bằng `src/series/<id>/` hoặc `src/volumes/<id>/`; luật không có thật thì ném `unknown rule`. Chạy thấy đỏ, viết hàm, nối vào CLI. Kỳ vọng: `pnpm --filter @memox/ebook-templates run guard --list --rule core-strategy-from-kit` in 2 dòng; lệnh không tham số vẫn in `846 findings in all`.
- [x] **G0.2 Chỉ mục ảnh.** Test trước cho `compareShotIndexes(before, after): { changed: string[]; missing: string[]; added: string[] }` và `compareOrders(index, books): string[]`; khoá có dạng `<tập>|<sáng/tối>|<normal/reversed>|<bề rộng>|<pageId hoặc dom>`.
- [x] **G0.3 `layout-shots.mjs`.** Đưa script đo đã dùng ở PR 78 vào repo: `vite build` + `preview` harness, chụp như bảng mục 4, ghi `index.json`. Tham số: `--out`, `--books`, `--widths` (mặc định `360,1440`), `--order normal|reversed|both` (mặc định `both`), `--compare A B`, `--compare-orders DIR`, `--equivalent FILE`. Trước khi so selector ở `--equivalent`, bỏ `::before`, `::after`, `::marker`, `::placeholder` và `:hover`, `:focus`, `:focus-visible`, `:active`, `:disabled`, `:checked`.
- [x] **G0.4 Kiểm tính lặp lại.** Chụp hai lần trên cây mã không đổi, `--compare` phải báo trùng hết. Không trùng thì sửa nguồn dao động (phông chưa nạp xong, chuyển động) trước khi dùng công cụ cho gói sau.
- [x] **G0.5** `pnpm gate`, commit `test(ebook-templates): production pictures of the layout harness and guard --list`.

### G1 — Core: 2 → 0 ✅

Hai file không phải strategy đang nằm trong `core/strategies/`, nên `core/blocks/content-blocks.tsx:6` và `core/primitives/book-audio-capsule.tsx:5` phải import giá trị từ thư mục đó.

- [x] **G1.1** `guard --list --rule core-strategy-from-kit` in đúng hai dòng trên. Chụp `before`.
- [x] **G1.2** `git mv src/core/strategies/aside-context.tsx src/core/kit/aside-context.tsx`; sửa import ở `core/strategies/page-layout.tsx:6`, `core/blocks/content-blocks.tsx:6`, `core/blocks/content/shared.tsx:7`, `core/renderer/index.ts:42`, `series/topik/ui/recipe-notes.tsx:5`. Nếu `layer-imports` tăng thì đích là `src/core/primitives/aside-context.tsx`. **Kết quả:** `layer-imports` chặn `core/strategies` import `core/kit`, nên file nằm ở `core/primitives/`.
- [x] **G1.3** Tạo `src/core/primitives/book-audio-capsule-view.tsx` chứa nguyên văn `AudioGlyph` và `BookAudioCapsuleView` của `core/strategies/audio-capsule.tsx`; file strategy chỉ còn `capsuleAudioStrategy` (import view từ primitives); `book-audio-capsule.tsx` import view từ file cạnh nó.
- [x] **G1.4** Kiểm: guard `844 findings in all`; `run typecheck`; `run test`; P1 trùng trên cả 8 tập.
- [x] **G1.5** Q6: thêm `core-strategy-from-kit` vào `ABSOLUTE_RULE_IDS`, sửa ca "absolute list" trong `tests/series-conformance-rules.test.ts`, `--update-baseline`. Cập nhật ADR-0016. `pnpm gate`. Commit `refactor(ebook-core): the aside context and the capsule view leave core/strategies`.

### G2 — korean-general: 19 → 0 ✅

**File:** `src/series/korean-general/styles/series.css` (153 dòng, 23 selector gốc `[data-book^="korean-general/"]`, 19 cái ở mức (0,2,0)).

- [x] **G2.1** Chụp `before`; `--compare-orders` cho `korean-general/book-1..6`, ghi lại danh sách trang lệch (rỗng nghĩa là chỗ ngang hiện chưa lộ trên fixture).
- [x] **G2.2** Thay cả 23 tiền tố bằng `[data-ebook-root][data-book^="korean-general/"]` (Q5).
- [x] **G2.3** Guard: 825. Có dòng `ties/loses to Core` mới thì xử lý theo quy tắc ở mục 4.
- [x] **G2.4** P2 trùng `before`; P3 không còn trang lệch. `pnpm gate`. Commit `fix(ebook-korean-general): series selectors outrank Core whatever the stylesheet order`. Có trang lệch ở G2.1 thì ghi sổ lỗi.

**Kết quả G2 (2026-12-26):** guard 825, không có dòng `ties/loses to Core` nào. 360 ảnh và 24 cây DOM của sáu tập trùng bản gốc; 384 ảnh và cây DOM giống nhau ở hai thứ tự stylesheet, trước cũng như sau khi sửa. Vì không hình nào đổi, commit mang loại `refactor`, không phải `fix`.

### G3 — TOPIK: 122 → 0 ✅

Sách đang phát hành. Fixture: `fixtures/topik-recipe-showcase.ts`, `fixtures/topik-recipe-sample.ts`.

**T1 — 104 chỗ ngang (825 → 721).** `styles/blocks.css` (48 selector gốc), `exam.css` (50), `page.css` (40), `recipe.css` (27).

- [x] **G3.1** Chụp `before`. Viết P5 vào `layout-check.mjs` cho ba chỗ guard nêu tên, đo ở nghỉ, hover, được chọn, được chọn + hover, khoá: `.eb-choice-btn.tr-exam-choice` (`border-width`, `border-color`, `background-color`), `.eb-choice-btn.tr-exam-choice.eb-choice-selected` (`border-color`, `background-color`), `.tr-visual-option .eb-option-badge` trong `.eb-choice-selected` (`border`, `background-color`, `color`). Giá trị kỳ vọng là giá trị đo được hôm nay.
- [x] **G3.2** Thay cả 165 tiền tố `[data-book^="topik/"]` bằng `[data-ebook-root][data-book^="topik/"]`.
- [x] **G3.3** Guard còn báo chỗ nào thì xử lý theo quy tắc ở mục 4 (ba chỗ ở G3.1 chắc chắn còn: sau khi cộng, chúng ngang (0,4,0) với `[data-ebook-root] .eb-choice-btn:hover:not(:disabled)`).
- [x] **G3.4** P2 trùng, P3 không lệch, P5 xanh, guard 721. Commit.

**T2 — 5 selector bám cấu trúc DOM của Core (721 → 716).**

| Selector của bộ | Hook trung tính Core thêm | Chỗ đặt |
|---|---|---|
| `[data-artifact-lines] > div > span > span:first-child` (`page.css:19–20`, biến thể `browser-window`, `email`) | `data-artifact-line-text=""` | phần tử chữ in của một dòng artifact, `core/blocks/artifact-parts.tsx` |
| `.eb-artifact-sms-bubble > p:not(.eb-muted-ink)` (`page.css:21`) | `data-artifact-line-text=""` | `<p>` chữ in, `core/blocks/artifact-card-extra.tsx:52` |
| `[data-example-captioned] > div:not(.tr-example)` và `… p` (`recipe.css:20`, `27`) | `data-example-caption=""` | phần tử của từng dòng chú thích, `core/blocks/content/example-box.tsx:250` |

- [x] **G3.5** Test trước (`tests/core-neutral-hooks.test.tsx`): render artifact `browser-window`, `email`, `sms` và một `example-box` có chú thích, khẳng định hook có mặt đúng tại phần tử mà selector cũ chọn. Đỏ, rồi thêm hook.
- [x] **G3.6** Đổi năm selector sang hook. P4 cho năm cặp cũ/mới; P1 chỉ lệch đúng hai thuộc tính mới; P2 trùng. Guard 716. Commit.

**T3 — 13 token palette (716 → 703).**

- [x] **G3.7** Mười token biểu đồ (`--eb-chart-print-bar-1..4`, `--eb-chart-print-pie-1..6`): Core có đọc, nhưng bằng tên ghép lúc chạy ở `core/blocks/chart-geometry.ts:60` và `:65` nên guard và `rg` đều không thấy. Viết test đặc tả trước: `printBarColour(0..7)`, `printPieColour(0..11)` trả đúng chuỗi hiện tại. Rồi đổi sang bảng hằng viết đủ tên (`'var(--eb-chart-print-bar-1, '` …). Test vẫn xanh.
- [x] **G3.8** `--eb-banner`, `--eb-subbar`, `--eb-subbar-ink`: không file nào của Core, của bộ TOPIK hay của `apps/web/src` đọc (đã `rg`: chỉ `series/korean-general/styles/series.css` và hai file CSS của Sejong đọc). Xoá mọi dòng gán ba token này khỏi `volumes/topik/topik-2-recipe/styles/palette.css`. P2 trùng.
- [x] **G3.9** Guard 703. Q6: `css-specificity-tie`, `css-dom-coupling` thành tuyệt đối. `pnpm gate`. Commit. Rút đề xuất `task_481673fc` (cùng việc).

**Kết quả G3 (2026-12-26):** guard 703; `css-specificity-tie` và `css-dom-coupling` thành luật tuyệt đối. Khác kế hoạch ở bốn chỗ:

- **Trang trạng thái.** Harness tĩnh (không giữ đáp án) và fixture không có câu chọn tranh, nên thêm `tests/layout/topik-layout-pages.ts`: một trang có lựa chọn chữ và lựa chọn tranh đã được chọn sẵn. P5 đo trên trang này (`tests/layout/state-styles.mjs`).
- **Thêm một chỗ ngang.** Sau khi cộng tiền tố, `.eb-audio-capsule` của bộ ngang ba luật trạng thái của Core. TOPIK vẽ audio bằng `tr-headphone-btn` và không bao giờ dựng capsule, nên hai luật `.eb-audio-capsule`, `.eb-audio-badge` bị xoá thay vì loại trừ trạng thái.
- **T2 không cần hook mới cho chú thích.** Core đã đặt `data-line-role="caption"` và `data-slot="source-text"`; chỉ bong bóng SMS thiếu `data-artifact-line-text`.
- **T3 đụng test.** `--eb-banner` của TOPIK được test ghim là "dải màu bản in" và dùng để đo tương phản, trong khi dải thật vẽ bằng `--tr-hanji` (sáng: cùng giá trị; tối: khác). Test chuyển sang `--tr-hanji`; `expectPaletteMeetsAa` nhận `{ band, subbar }`.

Phủ của harness: 122 trên 158 selector của TOPIK chọn được phần tử; 36 selector còn lại (artifact email, sms, vài biến thể trang) chỉ có lập luận về độ ưu tiên và test jsdom. Phép đảo thứ tự stylesheet của công cụ được sửa thành đảo thật ở gói này (bản G0 chỉ đưa stylesheet đầu xuống cuối).

### G4 — Sejong: 98 → 0 ✅

Một tập (`sejong/1`), không có custom block. 25 file rời ở gốc `src/series/sejong/`. Làm theo cách đã đưa TOPIK và korean-general vào khung (commit `f21056a`, `32cf47c`, `8463b1e`, `86acee0`).

**S1 — vào khung (703 → 669).** Chỉ `git mv` và sửa đường import, trừ ba chỗ tách ghi ở cuối bảng.

| Đích | File |
|---|---|
| `model/` | `tokens.ts`, `wave3-dom-effects.ts`, `prompt-number.ts` (mới: `splitLeadingPromptNumber` tách khỏi `question.tsx`) |
| `ui/` | `block-lookup.tsx` (đổi đuôi từ `.ts`: file dùng `createContext` của React), `char-grid.tsx`, `content.tsx`, `fill-body.tsx`, `fill-item.tsx`, `frames.tsx`, `headings.tsx`, `icons.tsx`, `match.tsx`, `notes-extra.tsx`, `notes.tsx`, `page-frame.tsx`, `phone-icons.tsx`, `question-prompt.tsx`, `speaking.tsx`, `wave2-char-grid.tsx`, `wave3-body-map.tsx`, `wave3-content.tsx`, `wave3-order-slots.tsx`, `wave3-order.tsx`, `wave3-widgets.tsx` |
| `strategies/` | `page-layout-strategy.tsx` (`sejongPageLayout` tách khỏi `frames.tsx`; hook `useSejongBlockAppearance`, `useSejongPageBlocks` ở lại `ui/frames.tsx`), `question-strategy.tsx` (phần còn lại của `question.tsx`), `translations-strategy.ts` (`translations.ts`) |

- [x] **G4.1** Chụp `before`. Dời theo bảng. Sửa đường dẫn trong `tests/sejong-wave2.test.tsx`, `tests/sejong-wave3.test.tsx`, `tests/sejong-palette-contrast.test.ts`, `tests/css-variables-guard.test.ts`.
- [x] **G4.2** Kiểm: `series-layout` của Sejong 0, `series-layers` còn 9 (của `index.ts`), guard 669; `vitest run tests/sejong-*`; P1 và P2 trùng. Commit.

**S2 — cửa và tập (669 → 621).**

- [x] **G4.3** `series/sejong/index.ts` chỉ còn: `import './fonts.ts'`, `import './styles/series.css'`, `export { sejongSeriesKit } from './kit.tsx'`. Test đang lấy hằng `SEJONG_*` và component qua cửa (`tests/sejong-kit.test.tsx`) đổi sang import thẳng file chứa chúng.
- [x] **G4.4** `volumes/sejong/1/index.ts` import từ bộ đúng một file, `series/sejong/index.ts`, đặt trước `./styles/palette.css`.
- [x] **G4.5** Guard 621; `run test`; P1, P2 trùng. Commit.

**S3 — 19 selector bám class tiện ích (621 → 611).** Mười file CSS chọn phần tử bằng `.flex`, `.grid`:

| Dạng selector | Số chỗ | Phần tử thuộc |
|---|---|---|
| `[data-numbered-row] .flex:has([data-media-slot])…` (ba biến thể) | 6 | Core (`exercise-session-helpers.tsx:37`, `exercise-fill-single.tsx`) |
| `[data-numbered-row] .flex > .flex:has(.eb-choice-btn)` | 2 | Core |
| `.sj-single-blank-wrap .flex:has(> [data-grade-badge])` | 3 | xác định khi làm |
| `[data-fill-layout="dialogue"] .flex:has(> [data-media-slot])…` (hai biến thể) | 3 | xác định khi làm |
| `[data-vocab-kind="glossary-box"] .grid`, `[data-appearance="sj-vocab-words"] .grid`, `[data-appearance="sj-number-tiles"] .grid` | 5 | xác định khi làm |

- [x] **G4.6** Với từng dạng: tìm phần tử thật. Phần tử của Core nhận một hook `data-*` theo vai trò, không mang tên bộ (ví dụ `data-row-body`, `data-choice-row`, `data-vocab-cells`); phần tử của bộ nhận class `sj-…`. Test trước cho từng hook Core trong `tests/core-neutral-hooks.test.tsx`.
- [x] **G4.7** Đổi 19 selector. P4 cho 19 cặp, P1 chỉ lệch thuộc tính mới, P2 trùng. Guard 611. Commit.

**S4 — 6 token (611 → 605).**

- [x] **G4.8** `--sj-appendix-band`, `--sj-appendix-bar`, `--sj-shadow-hatch`: không ai đọc. `--eb-memo-tape`, `--eb-subbar`, `--eb-subbar-ink`: chỉ bộ korean-general đọc. Xoá sáu token khỏi `volumes/sejong/1/styles/palette.css`. P2 trùng.
- [x] **G4.9** Guard 605. Q6: `naming-prefix` thành tuyệt đối. Sửa câu "`sejong` … chưa vào khung" trong skill `ebook-production` và ADR-0015. `pnpm gate`. Commit.

**Kết quả G4 (2026-12-26):** guard 605, Sejong không còn vi phạm; `naming-prefix` thành luật tuyệt đối. Số guard sau từng bước: 668 (kế hoạch ghi 669; cửa bỏ thêm một re-export không ai dùng), 621, 611, 605. Khác kế hoạch:

- **S3 cần sáu hook, không phải ba.** Một class `.flex` cũ ăn vào tới bốn khung lồng nhau của Core, nên mỗi khung nhận một tên theo vai trò: `data-row-body`, `data-item-line`, `data-choice-body`, `data-choice-stem`, `data-media-row`, `data-vocab-cells` (16 vị trí trong 8 file Core). Selector mới dùng `:is(...)` ở chỗ class cũ khớp nhiều khung, giữ nguyên điều kiện `:has()` và độ ưu tiên.
- **Trang harness `sj-lay-16`.** Năm trong 19 selector không chọn được phần tử nào trên harness cũ; trang mới vẽ hộp chú giải hai và ba hàng, phần lựa chọn ○/× của một bộ bài, hội thoại có ảnh cạnh dòng. Mục điền có ảnh cắt nằm ở trang riêng `SEJONG_CUT_ITEMS_PAGES`, ngoài harness của gate: khi được đo, nó lộ một lỗi hiển thị có sẵn của Sejong (sổ lỗi `2026-12-26-ebook-sejong-cut-item-number-leaves-its-blank`, còn mở); test hook vẫn dựng trang đó. Một selector (`… [data-sj-item-number]` trong hàng ảnh của hội thoại) không có trạng thái nào vẽ ra; đổi theo cùng quy tắc.
- **P4 chạy bằng jsdom**, thành test thường trực (`tests/sejong-core-hooks.test.tsx`), thay cho `--equivalent` chạy tay. Đọc code đoán sai phần tử của nhóm hội thoại (thật ra là dòng của `ExerciseFillDialogue`); test bắt được trước khi sửa CSS.
- **Bằng chứng ảnh của S3:** 960 ảnh của 8 tập trùng trước/sau; 64 cây DOM chỉ khác đúng sáu thuộc tính mới. Sau S4 (xoá sáu token): 1024 ảnh và cây DOM của 8 tập trùng với sau S3.
- **Công cụ đo chờ đủ trang.** Tài liệu harness của Sejong lên 17 trang, vượt ngưỡng 16 trang mà Core bắt đầu dựng dần từng trang; `layout-check.mjs` và `layout-shots.mjs` đo khi 13 trang còn là khung giữ chỗ. Cả hai nay gọi `waitForEveryPage`, và `layout-check.mjs` dừng nếu còn trang chờ (sổ lỗi `2026-12-26-ebook-layout-check-measures-before-pages-drawn`).
- **Dao động của phép chụp:** một lần trong ba lần chụp `sejong/1` ở 360 px (thứ tự đảo), hai đường nối của bài nối lệch 2,3 px; chụp lại cùng bản build thì trùng. Ghi ở sổ lỗi, chưa sửa.

### G5 — Korean Grammar in Use: 605 → 0 ⬜

Ba tập, mỗi tập một kit riêng (317, 269, 302 dòng; từng cặp khác nhau 167 tới 313 dòng sau khi bỏ tên tập), 29 file rời và `kit.tsx` ở gốc bộ, chưa có `index.ts`. Hai PR: A (K0–K2, cấu trúc mã), B (K3–K5, CSS).

Phân loại 483 chỗ CSS (đo từ thông báo của guard):

| | Selector khác nhau | Có class riêng của thiết kế (`kgiu-beg/int/adv-*`) | Chỉ bám hook chung | Khác |
|---|---|---|---|---|
| `volume-css-tokens-only` (262 khai báo trong 107 rule của ba palette; 111 về màu, 151 về cấu trúc và chữ) | 133 | 102 | 160 | |
| `series-targets-one-volume` (221; `print-details-beginner.css` 53, `opener-and-bands.css` 34, `reference-pages.css` 33, `print-tables.css` 29, `responsive.css` 22, tám file khác 50) | 188 | 80 | 137 | 4 (3 ở `audio-disc.tsx`) |

**K0 — lưới an toàn (605 → 605).**

- [ ] **G5.1** Fixture bố cục cho KGIU trong harness: `tests/layout/kgiu-layout-document.ts` (tách file khi quá 300 dòng), ghép từ các khối tự đặt đã có trong `tests/kgiu-*.test.tsx`; `layout-entry.tsx` nhận `korean-grammar-in-use/*`; `layout-shots.mjs` thêm ba tập, bề rộng `360,768,1440`.
- [ ] **G5.2** Sinh `kgiu-pairs.json` từ `guard --list` (321 selector: 188 của bộ, 133 của ba palette) và chạy P4 với selector cũ ở cả hai vế để đo độ phủ. Bổ sung fixture tới khi mọi selector có phần tử khớp; selector không phủ được ghi lý do trong PR. Chụp `before`. Commit.

**K1 — vào khung (605 → 565).**

- [ ] **G5.3** Dời 29 file rời: `supported-appearances.ts` → `model/`; `audio-disc.tsx` → `strategies/audio-trigger-strategy.tsx`; `page-layout.tsx` → `strategies/page-layout-strategy.tsx`; `question-strategy.tsx` → `strategies/`; `text-presentation.tsx` tách theo ô thành `strategies/text-strategy.tsx`, `translations-strategy.tsx`, `wide-tables-strategy.tsx`, `item-pictures-strategy.tsx`; 24 file `.tsx` còn lại và các component đang nằm trong `kit.tsx` → `ui/`. Component nào bị `series-layers` báo import ngược lên strategy thì tách phần dùng chung xuống `ui/` hoặc `model/`.
- [ ] **G5.4** Sửa `tools/ebook-pipeline/strict-schema-guard.mjs` theo đường dẫn mới của `supported-appearances.ts`; `node tools/ebook-pipeline/test-all.mjs` in `OK (7/7)`.
- [ ] **G5.5** Guard 565; `vitest run tests/kgiu-*`; P1, P2 trùng. Commit.

**K2 — một kit của bộ, ba thiết kế (565 → 513).**

- [ ] **G5.6 Nhãn thiết kế của Core (Q3).** Test trước `tests/kit-design-label.test.tsx`: kit có `design: 'pushpin'` ở chế độ `crafted` thì phần tử gốc có `data-kit-design="pushpin"`; kit không khai thì không có thuộc tính; chế độ `reading` không có; `defineEbookKit({ …, design: 'Bad Name' })` ném lỗi (chỉ nhận `/^[a-z][a-z0-9-]*$/`). Rồi thêm `readonly design?: string` vào `EbookTemplateKit` (`core/kit/contract.ts`), đối số của `defineEbookKit` và phần ghi đè của `extendEbookKit` (`core/kit/builder.ts`), thuộc tính ở `core/renderer/ebook-chapter-renderer.tsx:270`. P1 của mọi tập đang có không đổi.
- [ ] **G5.7** Dời mã của ba kit tập vào bộ, file mang tên thiết kế, mỗi file không quá 300 dòng: `ui/pushpin-*.tsx` (từ `beginner/kit/kit.tsx` và `appendix-headings.tsx`), `ui/brush-blob-*.tsx` (từ `intermediate`), `ui/brush-ring-*.tsx` (từ `advanced`); ba bố cục trang vào `strategies/page-layout-strategy.tsx`.
- [ ] **G5.8** `series/korean-grammar-in-use/kit.tsx` là nơi duy nhất gọi `defineEbookKit`: `createKoreanGrammarInUseSeriesKit(options: { design: 'pushpin' | 'brush-blob' | 'brush-ring' }): EbookTemplateKit`, dựng sẵn ba kit lúc nạp module và trả đúng đối tượng đó ở mỗi lần gọi. Test trước `tests/kgiu-series-kit.test.tsx`: ba thiết kế trả ba kit khác nhau, gọi hai lần cùng thiết kế trả cùng một đối tượng, tên lạ ném lỗi.
- [ ] **G5.9** Cửa `series/korean-grammar-in-use/index.ts`: nạp `fonts.ts`, `styles/series.css`, export `createKoreanGrammarInUseSeriesKit`. Ba tập còn `index.ts`, `manifest.ts`, `styles/palette.css`; `index.ts` viết `kit: createKoreanGrammarInUseSeriesKit({ design: '…' })`; xoá ba thư mục `kit/`.
- [ ] **G5.10** Guard 513; `run test`; P1 chỉ lệch thuộc tính `data-kit-design`; P2 trùng. Cập nhật ADR-0016 và `book-design-guide.md` về nhãn thiết kế. `pnpm gate`. PR A.

**K3 — palette chỉ còn token (513 → 251).** Dời và đổi khoá trong cùng một commit (ràng buộc thứ hai của mục 3).

- [ ] **G5.11** Dời mọi rule vẽ hình của ba `palette.css` sang `series/korean-grammar-in-use/styles/design-pushpin-*.css`, `design-brush-blob.css`, `design-brush-ring.css` (mỗi file không quá 300 dòng), nối vào **cuối** `styles/series.css` để giữ thứ tự cũ (palette vốn nạp sau mọi file của bộ). Đổi khoá theo bảng:

| Trước | Sau |
|---|---|
| `[data-book="korean-grammar-in-use/beginner"]` | `[data-book^="korean-grammar-in-use/"]:where([data-kit-design="pushpin"])` |
| `[data-book="korean-grammar-in-use/intermediate"]` | `[data-book^="korean-grammar-in-use/"]:where([data-kit-design="brush-blob"])` |
| `[data-book="korean-grammar-in-use/advanced"]` | `[data-book^="korean-grammar-in-use/"]:where([data-kit-design="brush-ring"])` |
| `:not([data-book$="beginner"])` | `:where(:not([data-kit-design="pushpin"]))` |

- [ ] **G5.12** P4 cho 133 cặp, P2 trùng ở cả ba bề rộng, P3 không lệch. Guard 251. Commit.

**K4 — CSS và mã của bộ thôi hỏi tập (251 → 30).**

- [ ] **G5.13** Đổi khoá 218 chỗ (188 selector) trong 12 file CSS của bộ theo cùng bảng. Một selector gọi tên tập ở giữa chuỗi sửa tay. P4 cho 188 cặp, P2, P3.
- [ ] **G5.14** `strategies/audio-trigger-strategy.tsx` thôi đọc `templateKey`: test trước cho `createKgiuDiscAudioStrategy({ glyph: 'disc' | 'headphone' })`; `kit.tsx` truyền `headphone` cho thiết kế `brush-blob`.
- [ ] **G5.15** Guard 30. Commit.

**K5 — bảng token (30 → 0).**

| Loại | Token | Cách sửa |
|---|---|---|
| Tập gán, không ai đọc (5 dòng) | `--kgiu-exercise-edge` (ba tập), `--kgiu-adv-test-card`, `--kgiu-int-test-edge` | `rg` trên `packages/ebook-templates/src` và `apps/web/src` xác nhận rồi xoá |
| Bộ đọc không có giá trị dự phòng, token mang tên một thiết kế (18 dòng) | tám token `--kgiu-beg-*`, `--kgiu-adv-table-rule` | Chỗ gán dời từ palette của tập sang stylesheet của thiết kế đó trong bộ (sáng và tối) |
| Bộ đọc không có giá trị dự phòng, token không mang tên thiết kế nào (7 dòng; `--eb-notebook-rule` thiếu ở cả ba tập) | `--eb-notebook-rule`, `--kgiu-tbl-arrow-ink`, `--kgiu-tbl-frame-edge` | Từng tập thiếu: đo rule đọc token có khớp phần tử nào không. Không khớp thì rule thuộc một thiết kế, đổi khoá rule. Có khớp thì hôm nay khai báo đang vô hiệu: thêm token với giá trị cho ra đúng hình hôm nay, P2 làm trọng tài |

- [ ] **G5.16** Sửa theo bảng. P2 trùng. Guard `0 findings in all`.
- [ ] **G5.17** Q6: mười luật còn lại thành tuyệt đối, `baseline` rỗng. Sửa skill `ebook-production` (bỏ câu về nợ của hai bộ, thêm cách tập chọn thiết kế), ADR-0014, ADR-0015. `pnpm gate --all`. PR B.

### G6 — Ba file dài ⬜

- [ ] **G6.1** `series/korean-general/kit.tsx` (463 dòng): component dời sang `ui/`, `kit.tsx` chỉ còn phần dựng kit. P1, P2 trùng trên sáu tập.
- [ ] **G6.2** `core/blocks/exercise-session.tsx` (318) và `core/blocks/chart-vertical-layout.ts` (308): tách theo trách nhiệm. `run test`; P1 trùng trên mọi tập.
- [ ] **G6.3** ⛔ Khi không còn file nào quá 300 dòng: bỏ nhánh "độ dài trên `main`" của luật `file-length` (sửa file luật, chờ chủ dự án). `pnpm gate`. Commit.

## 7. Điểm soát kỹ khi review

1. **Thứ tự nạp CSS của app thật khác harness.** `apps/web` chia chunk theo `codeSplitting.groups`; ảnh thứ tự đảo (P3) phải trùng ảnh thứ tự thường sau G2, G3 và G5.
2. **Trạng thái ảnh tĩnh không thấy.** Hover, được chọn, khoá, chấm đúng/sai: mỗi chỗ ngang còn lại sau khi cộng tiền tố phải có phép kiểm P5.
3. **Selector không khớp phần tử nào trong fixture.** Ảnh trùng không chứng minh gì cho selector đó; P4 phải báo tập khớp không rỗng.
4. **Chế độ `reading` và nhánh `volume = null`.** Không có `data-book` thì cũng không có `data-kit-design`; CSS của bộ không được lọt vào.
5. **Công cụ pipeline đọc đường dẫn file của bộ.** `loadKitSchema` đọc `supported-appearances.ts`; `node tools/ebook-pipeline/test-all.mjs` sau K1.
6. **Chương thật.** Fixture là nội dung tự đặt. Xem mục 8.

## 8. Việc cần chủ dự án

| # | Việc | Khi nào |
|---|---|---|
| C1 | Duyệt Q3 (nhãn `design` của Core), Q4 (tên ba thiết kế), Q6 (luật về 0 thành tuyệt đối), Q7 (`guard --list`) | Trước G0 |
| C2 | Duyệt merge từng PR (PR nào cũng sửa file luật) | Cuối mỗi gói |
| C3 | Sau khi G3, G4, G5 lên production: chạy `grid-ebook.mjs` và `capture-pages.mjs` + `compose-compare.py` trên vài chương thật của TOPIK, Sejong và ba cuốn KGIU. Phiên cloud không làm được: nội dung sách nằm ở `EBOOK_WORKSPACE` ngoài git (EB8) | Sau mỗi lần deploy |
| C4 | Quyết bỏ ngoại lệ "độ dài trên `main`" của `file-length` | G6.3 |

## 9. Rủi ro

| Rủi ro | Giảm bằng |
|---|---|
| Cộng tiền tố ghép làm một rule của bộ đang thua Core thành ngang Core | Guard báo `ties/loses to Core` ngay sau khi sửa; quy tắc ở mục 4; P2 so với `before` |
| Fixture KGIU không phủ hết 321 selector | P4 đo độ phủ ở G5.2 trước khi dời bất cứ gì |
| Dời rule từ palette sang bộ đổi thứ tự cascade | File của thiết kế nối cuối `series.css`; `:where()` giữ nguyên độ ưu tiên; P2 ở ba bề rộng |
| Ảnh chụp không lặp lại được | G0.4 kiểm trước khi dùng |
| Thêm hook vào Core làm lệch DOM của sách đã phát hành | Chỉ thêm thuộc tính `data-*`, không đổi cấu trúc; P1 chỉ lệch đúng thuộc tính mới; không có test snapshot nào trong package |
| G5 kéo dài qua nhiều phiên | Mỗi bước K là một commit có số đích riêng của guard; phiên sau đọc số của guard và tiếp tục ở bước đầu tiên chưa đạt |


## Việc phát sinh ngoài phạm vi (ghi nhận, chưa làm)

Lộ ra trong lúc làm, không thuộc nợ của guard. Mỗi việc có mục sổ lỗi; không việc nào chặn các gói G5, G6.

| Việc | Sổ lỗi | Ghi chú |
|---|---|---|
| Sejong: số câu của mục điền có ảnh cắt đè viền ô trống và rời ô sau khi chấm | `2026-12-26-ebook-sejong-cut-item-number-leaves-its-blank` | Có từ lúc bộ vào `main`. Trang `SEJONG_CUT_ITEMS_PAGES` vẽ lại được lỗi; sửa cần đối chiếu trang in |
| Bốn công cụ đo chương thật (`grid-ebook`, `capture-pages`, `verify-live`, `verify-interactions`) chờ theo thời gian, không theo trạng thái dựng trang | `2026-12-26-ebook-layout-check-measures-before-pages-drawn` | Cần Supabase và `EBOOK_WORKSPACE` để chạy thử |
| Đường nối của bài nối Sejong và bề rộng biểu đồ lệch vài pixel giữa các lần tải | `2026-12-26-ebook-layout-measured-once-drifts-between-loads` | Chụp lại thì trùng; chưa tìm nguyên nhân gốc |
| Luật `css-specificity-tie` không thấy thế hoà khi selector của Core có `:not()` | (chưa có mục) | Đã tái hiện bằng một ca thử; sửa là đổi file luật, cần chủ dự án duyệt |
\n
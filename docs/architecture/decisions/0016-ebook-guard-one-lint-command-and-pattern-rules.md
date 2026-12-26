# 0016 — Guard của ebook là một lệnh trong lint, và giữ cả bốn pattern

- Trạng thái: Accepted (chủ dự án, 2026-12-26, trong phiên: "Ưu tiên phương án perfomance + fix hết toàn bộ lỗi mà lint bắt được", rồi "Thêm luật pattern").
- Phạm vi: máy kiểm của `packages/ebook-templates` (`tests/series-conformance*`, `tests/architecture-guard*`, `series-conformance.json`), lệnh `lint` của package, kiểu `EbookTemplateKit` của Core. Bổ sung cho [ADR-0011](0011-ebook-core-factory-and-strategy.md) (bốn pattern của Core giữ nguyên), [ADR-0014](0014-ebook-series-conformance.md) và [ADR-0015](0015-ebook-series-skeleton.md) (mười luật của bộ sách giữ nguyên, cơ chế baseline và so với `main` giữ nguyên).

## Bối cảnh

Trước ADR này, kiến trúc ebook có hai máy kiểm, cả hai là file test của Vitest:

- `series-conformance.test.ts` (ADR-0014, ADR-0015): mười luật của bộ sách, baseline trong `series-conformance.json`, so với cây mã của `main`.
- `architecture-guard.test.ts` (ADR-0011): mười hai phép kiểm của Core, mỗi phép một vòng lặp trên cả cây mã, nợ cũ ghi trong bốn danh sách gõ tay ngay trong file test.

Chủ dự án hỏi hai câu, và cả hai đều chỉ ra chỗ yếu thật:

1. **"Vì sao không viết gate mà lại viết test case?"** Guard viết như test thì chạy chậm hơn cần thiết (khởi động Vitest), nằm lẫn với test hành vi, và lệnh ghi baseline là một biến môi trường gắn vào một lần chạy test. Nặng hơn: bốn danh sách miễn của ADR-0011 nằm trong file test, **không so với `main` và không phải file luật**. Một nhánh nâng một con số trong đó ở cùng thay đổi với đoạn code vi phạm thì guard xanh, và Reviewer ĐẠT là đủ để merge. Hai trong bốn danh sách còn ghi dư: tổng mức cho phép của "Core nhắc tên sách" là 49 trong khi cây mã có 48 (`src/core/schema/document.ts` cho 6, có 5), của "ngang độ ưu tiên với Core" là 126 trong khi có 125 (`src/series/korean-general/styles/series.css` cho 20, có 19). Mỗi luật đang cho phép thêm một vi phạm mới mà không ai thấy.
2. **"Lint bắt đúng lỗi import và folder, nhưng có giữ được kiến trúc của Abstract Factory, Strategy, Builder, Chain of Responsibility không?"** Đo bằng 13 phép sửa cố ý trên cây mã thật, mỗi phép phá một pattern rồi chạy typecheck, lint và test của guard (2026-12-26): **8 phép bị bắt, 5 phép lọt**. Năm phép lọt:

   | Pattern | Phép lọt |
   |---|---|
   | Abstract Factory | Tập tự ghép lại kit trong `index.ts`: `kit: { ...topikSeriesKit, strategies: { … } }` |
   | Builder | Kit viết tay, không gọi `defineEbookKit` (kiểu `EbookTemplateKit` chỉ là ba trường, ai viết đủ ba trường cũng thành kit) |
   | Strategy | Core rẽ nhánh theo tên bộ: `key.startsWith('topik/')` (luật cũ chỉ bắt khoá đủ `<bộ>/<tập>`) |
   | Strategy | Block của Core import thẳng một strategy cụ thể từ `core/strategies/`, bỏ qua lựa chọn của kit |
   | Chain of Responsibility | Component của bộ tự tạo kết quả chấm `{ itemId, status: … ? 'correct' : 'incorrect' }`, không qua chuỗi của `core/schema/grading.ts` |

## Quyết định

### 1. Một lệnh, chạy trong lint

```bash
pnpm --filter @memox/ebook-templates run guard                     # kiểm
pnpm --filter @memox/ebook-templates run guard --update-baseline   # ghi lại baseline (chỉ giảm)
```

- Lệnh là `node --experimental-strip-types tests/series-conformance-cli.ts`: không Vitest, không bước build. Trên cây mã hiện tại lệnh in `26 rules, 311 files, 899 findings in all` trong khoảng 1,6–2,1 giây (tính cả lần quét cây mã của `main`).
- `lint` của package là `oxlint --deny-warnings && pnpm run --silent guard`, nên guard chạy ở mọi nơi lint chạy: `pnpm lint`, `pnpm check`, bước `ebook-templates: lint + structure and pattern rules` của `pnpm gate`. Một test ghim cách nối này (`tests/series-conformance-run.test.ts`): gỡ guard khỏi `lint` thì test đỏ.
- Lệnh in từng phép kiểm hỏng (`✗ <tên phép>` kèm từng file), thoát mã 1; tham số lạ thoát mã 2.
- Không có git hoặc không có `origin/main` thì ba phép so với `main` (`main`, `new-series`, `file-length`) không chạy được. Lệnh **in tên từng phép bị bỏ qua** (dòng bắt đầu bằng `!`) và vẫn thoát mã 0; `pnpm gate` tự `git fetch origin main` nên trong gate chúng luôn chạy.
- `--update-baseline` thay cho `UPDATE_EBOOK_SERIES_BASELINE=1`. Luật giữ nguyên: không tổng nào được tăng; luật chưa có khoá trong file lấy trần là số mà cây mã của `main` đang mang.
- File test `series-conformance.test.ts` bị xoá. Phần ghép của nó thành `tests/series-conformance-run.ts` (logic) và `tests/series-conformance-cli.ts` (in và mã thoát); ca mẫu của từng luật ở `tests/series-conformance-rules.test.ts`. `architecture-guard.test.ts` chỉ còn ca mẫu của từng phép kiểm và một test chạy thật trên mọi tập đã đăng ký; mọi vòng lặp trên cả cây mã chuyển sang `tests/architecture-guard-scan.ts`.

### 2. Mười sáu luật của Core vào cùng một baseline

Mười hai phép kiểm của ADR-0011 và bốn luật mới của ADR này thành luật có mã, đứng cạnh mười luật của bộ sách: **26 luật, một baseline, một phép so với `main`**.

| Luật | Giữ điều gì | Nợ lúc ghi |
|---|---|---|
| `layer-imports` | hướng import giữa Core, bộ, tập; gói cấm trong package; schema không React; không import `fixtures/`, `tests/` | tuyệt đối |
| `volume-css-scope` | mọi selector trong CSS của một tập nằm dưới `[data-book="<bộ>/<tập>"]` của chính tập đó | tuyệt đối |
| `web-imports-fixtures` | mã sản phẩm của `apps/web` không import fixture của package | tuyệt đối |
| `core-css-containment` | CSS dùng chung của Core không đặt `content-visibility` hay `contain: paint/strict/content` (tập tự bật dưới `[data-book=…]`) | tuyệt đối |
| `core-reads-appearance` | Core không đọc nghĩa `appearance` (AST) | tuyệt đối |
| `strategy-flags` | không cờ rẽ nhánh trên Strategy (AST) | tuyệt đối |
| `book-reads-children` | sách không đọc props của phần tử con Core đưa cho (AST) | tuyệt đối |
| `dark-on-light-paper` | selector `.dark` chừa nền giấy sáng; lớp nền sáng đọc từ `apps/web/src/index.css` | tuyệt đối |
| `imports-followable` | import nào máy cũng đọc được (ADR-0015); import tương đối gọi tên file kèm đuôi, không gọi thư mục (mục 5) | tuyệt đối |
| `core-names-book` | Core không nhắc tên riêng của sách, **kể cả tên bộ đứng một mình** (mục 3) | 48 (về 0 và thành luật tuyệt đối ngày 2026-12-26, xem "Cập nhật 2026-12-26") |
| `css-specificity-tie` | CSS của sách không ngang độ ưu tiên với luật của Core | 125 |
| `css-dom-coupling` | CSS của sách không bám cấu trúc thẻ con của Core | 5 |
| `kit-built-by-builder` | mục 3, Builder | tuyệt đối |
| `volume-kit-from-door` | mục 3, Abstract Factory | 4 |
| `core-strategy-from-kit` | mục 3, Strategy | 2 |
| `grade-only-in-grading` | mục 3, Chain of Responsibility | tuyệt đối |

- **Luật tuyệt đối** (`ABSOLUTE_RULE_IDS`, 11 luật): cây mã sạch từ ngày luật có mặt, nên không nhận baseline và không nhận ngoại lệ. Một vi phạm là đỏ, kể cả khi ai đó viết sẵn một dòng baseline hay một dòng `exceptions` cho nó.
- **Luật có nợ** (5 luật của Core): số ghi vào `baseline` của `series-conformance.json` bằng `--update-baseline`, là số đếm thật (48 và 125, không phải 49 và 126). Như mọi luật khác, số chỉ được giảm và nhánh không được thêm vi phạm so với cây mã của `main`.
- Cỡ file của `core/blocks/`, `core/strategies/` và `core/primitives/book-cue-table.tsx` trước đây là bốn mức gõ tay; nay dùng luật 9 của ADR-0014 (300 dòng, hoặc số dòng file đó có trên `main` nếu lớn hơn).

### 3. Năm luật giữ bốn pattern

| Pattern (ADR-0011) | Điều phải giữ | Máy giữ |
|---|---|---|
| **Builder** | Kit là thứ `defineEbookKit` trả về, không phải một object viết tay | (a) Kiểu `EbookTemplateKit` mang một dấu chỉ có trong kiểu, chỉ `core/kit/builder.ts` gán được: object viết tay không qua typecheck. (b) `kit-built-by-builder`: ngoài `builder.ts`, không có `as EbookTemplateKit`, `as EbookVolumeDefinition` hay ép kiểu dạng `<…>` tới hai kiểu đó. (c) `isBuiltEbookKit` (builder ghi nhớ từng kit nó dựng): test `architecture-guard-patterns.test.ts` đòi kit của mọi tập đã đăng ký và kit đọc mặc định là kit do builder dựng, nên bản sao bằng spread cũng đỏ |
| **Abstract Factory** | Tập nhận kit của bộ nguyên vẹn, không tự ghép lại | `volume-kit-from-door`: trong `index.ts` của tập, `kit:` là một tên import từ cửa `series/<bộ>/index.ts` của chính bộ đó, hoặc một lời gọi tên import từ cửa; tập không spread kit của bộ, không đặt kit qua biến cục bộ, không gọi `extendEbookKit` |
| **Strategy** | Core không biết sách nào đang chạy | `core-names-book` thêm dạng tên bộ đứng một mình: chuỗi hay selector trong Core bắt đầu bằng `<bộ>/` (`key.startsWith('topik/')`, `[data-book^="topik/"]`) |
| **Strategy** | Core lấy strategy qua kit | `core-strategy-from-kit`: ngoài `core/kit/` và `core/strategies/`, file của Core chỉ import **kiểu** từ `core/strategies/`; không import, re-export hay `import()` một giá trị từ đó, và không lấy lại chúng qua cửa của package (`core/renderer/index.ts`, nơi re-export strategy cho app) |
| **Chain of Responsibility** | Chỉ chuỗi chấm mới nói một câu trả lời đúng hay sai | `grade-only-in-grading`: ngoài `core/schema/grading.ts`, không object nào mang cả `itemId` và `status` (hình của `EbookItemGradeResult`), và không `status:` nào được gán một trạng thái chấm (danh sách đọc từ kiểu `EbookItemGradeStatus`; `draft` chỉ tính ở dạng thứ nhất vì nó còn là trạng thái của tài liệu). Đọc, so sánh và hiển thị `status` thì ai cũng được |

Luật viết trong `tests/architecture-guard-patterns.ts`, đọc cây cú pháp bằng trình biên dịch TypeScript của repo (không thêm dependency), mỗi luật có ca vi phạm cố ý và ca sạch trong `tests/architecture-guard-patterns.test.ts`.

Thứ tự của chuỗi chấm (`context → thiếu media → không chấm → bỏ trống → chấm`) là hành vi, không phải cấu trúc: vẫn do `tests/grading-guard-chain.test.ts` giữ.

### 4. File luật

`packages/ebook-templates/tests/architecture-guard*` vào nhóm **file luật chỉ chủ dự án duyệt** của ADR-0014, cạnh `tests/series-conformance*` và `series-conformance.json`: hook `.claude/hooks/rule-files-merge.py` hỏi xác nhận khi một nhánh đụng các file này đi vào `main`. Nợ của các luật Core nay nằm trong `series-conformance.json`, nên nâng một con số cũng là sửa file luật.

### 5. Lượt thử phá

Theo sổ lỗi `2026-12-26-ebook-series-guard-bypassable-when-adding-book`, guard mới chỉ coi là xong sau một lượt cố lách trên cây mã thật. Mỗi phép sửa một chỗ, chạy máy kiểm, rồi ghi lại nguyên văn file đã lưu; `git status` trước và sau lượt giống nhau.

- **Pattern** (typecheck, oxlint, lệnh guard, ba file test của guard): 13 phép ban đầu cộng 10 biến thể của năm lỗ (tập gọi `extendEbookKit`, tập đặt kit qua biến cục bộ, kit là bản sao bằng spread, ép kiểu qua `unknown`, CSS của Core chọn theo tên bộ, Core dùng một behaviour không mang chữ `Strategy`, Core `import()` một strategy, Core lấy strategy qua cửa của package, block của Core tự chấm, bộ sao chép kết quả chấm rồi đổi sai thành đúng) và 2 biến thể "cùng thứ đó, viết khác đi" (cửa của package viết dạng thư mục, khoá viết `['status']`). Dòng tổng của script: **25 phép, bắt 25, lọt 0; lint (oxlint hoặc guard) bắt 22**. Trước ADR này, cùng 13 phép ban đầu: bắt 8, lọt 5.
- **Cấu trúc** (34 phép của ADR-0014 và ADR-0015, chạy qua lệnh guard thay cho hai file test cũ, cộng 6 phép import dạng thư mục): dòng tổng của script: **40 phép, đỏ 40, xanh 0**.

Ba phép pattern không do lint bắt, và lý do:

- Kit viết tay không gọi builder: typecheck bắt (thiếu dấu của builder), test chạy thật bắt. Lint không cần bắt thêm.
- Kit là bản sao bằng spread của một kit đã dựng (`{ ...defineEbookKit({ … }) }`): kiểu vẫn hợp lệ vì spread mang theo dấu, nên chỉ test chạy thật bắt (`isBuiltEbookKit`).
- Đổi thứ tự hai khâu của chuỗi chấm: là hành vi, `grading-guard-chain.test.ts` bắt.

**Cùng đích, viết khác đi.** Lượt tự review cuối của đợt thấy luật chỉ đọc một cách viết của thứ nó canh (sổ lỗi `2026-12-26-ebook-guard-read-one-spelling-of-an-import`). Import gọi tên thư mục (`'../../sejong'`, bundler tự tìm `index.ts`) đi qua `layer-imports` cả trên `main`: Core import thẳng một tập, bộ này import bộ khác, và guard xanh. Hai luật mới của ADR này có cùng kiểu hở: cửa của package viết `'../renderer'`, khoá viết `['status']` hay getter. Sửa bằng một luật chung thay vì vá từng luật: `imports-followable` từ chối mọi import tương đối không gọi tên file kèm đuôi (cây mã có 0 vi phạm trên 1.082 import tương đối), nên các luật ranh giới chỉ còn phải hiểu một cách viết; thêm vào đó `layer-imports` nhận ra bộ và tập cả khi đường dẫn dừng ở thư mục, `core-strategy-from-kit` so thư mục mà đích gọi tên, `grade-only-in-grading` đọc khoá ở mọi dạng viết. Sáu phép cấu trúc và hai phép pattern cuối của hai lượt trên là nhóm này; trước khi sửa, hai trong sáu phép cấu trúc xanh.

### 6. Điều các luật này không giữ

Năm luật đọc cú pháp, không đọc kiểu. Chúng chặn các đường đã đo, không chứng minh được rằng không còn đường nào:

- `kit-built-by-builder` không thấy `as never`, `as any` hay ép tới một kiểu không gọi tên `EbookTemplateKit` (`as typeof otherKit`). Lưới cuối là test chạy thật, và nó chỉ phủ kit **tới được một tập đã đăng ký** hoặc là kit đọc mặc định.
- `grade-only-in-grading` không thấy trạng thái tính qua một hàm rồi gán vào bản sao của kết quả (`{ ...result, status: flip(result.status) }`), và không thấy khoá tính lúc chạy (`{ itemId, [key]: value }`). Nó thấy mọi object mang đủ `itemId` và `status`, là hình mà kiểu kết quả chấm buộc phải có.
- `core-strategy-from-kit` chỉ nhìn Core. Bộ sách import strategy cụ thể của Core để lắp kit là đúng chỗ; việc đó ở đâu trong bộ do `series-layers` và `series-names` của ADR-0015 giữ.
- Hook file luật chỉ chạy trong phiên Claude Code nạp `.claude/settings.json` (giới hạn đã ghi ở ADR-0014).

## Phương án đã loại

- **Giữ guard trong Vitest, chỉ thêm năm test mới.** Ít đổi nhất, nhưng không trả lời câu hỏi thứ nhất: danh sách miễn của ADR-0011 vẫn gõ tay trong file test và nhánh vẫn tự nâng được.
- **Viết luật thành plugin của linter hoặc dùng công cụ ranh giới import có sẵn.** Phần lớn luật ở đây không phải luật import: so với cây mã của `main`, baseline chỉ giảm theo luật và theo bộ, CSS (phạm vi, độ ưu tiên, `@import`), tên file theo ô strategy của Core. Một công cụ ranh giới import chỉ thay được `layer-imports`, và repo sẽ có hai cơ chế cho cùng một việc. Trình biên dịch TypeScript đã là dependency của repo và đủ cho các luật AST.
- **Chặn kit viết tay bằng lớp (class) có trường private.** Chặn được cả bản sao bằng spread ở mức kiểu, nhưng đổi hình của kit lúc chạy (prototype) và mọi nơi đang coi kit là object thường. Dấu chỉ có trong kiểu cộng một test chạy thật đạt cùng kết quả mà không đổi hình của kit.
- **Luật Strategy chỉ cấm giá trị có tên kết thúc bằng `Strategy`.** Không có nợ nào lúc ghi, nhưng strategy cụ thể của Core không theo một hậu tố (`lockOnCheckBehavior`, `createStackedPageLayout`), nên luật theo tên bị lách bằng chính tên có sẵn. Luật "chỉ import kiểu" tổng quát hơn, giá là hai chỗ nợ ghi ở mục Hệ quả.

## Hệ quả

- **Một nơi cho mọi luật kiến trúc của ebook.** Thêm luật là thêm một mã vào `SERIES_RULE_IDS`, một hàm kiểm, ca mẫu, và (nếu cây mã của `main` đã có vi phạm) một lần `--update-baseline`.
- **Nợ của Core hiện rõ và không tăng được nữa.** 48 chỗ Core nhắc tên riêng của sách (16 file), 125 chỗ ngang độ ưu tiên, 5 chỗ CSS bám cấu trúc thẻ.
- **Sáu chỗ nợ của hai luật pattern mới**, ghi vào baseline, chỉ được giảm:
  - `volume-kit-from-door` 4: ba tập của `korean-grammar-in-use` lấy kit từ `./kit/kit.tsx` của chính tập (kit riêng trong tập, nợ đã đếm ở ADR-0014), và `sejong/1` import `series/sejong/kit.tsx` thay vì cửa `index.ts` (bộ chưa vào khung, nợ đã đếm ở ADR-0015).
  - `core-strategy-from-kit` 2: `core/blocks/content-blocks.tsx` import `useAsideContinuation` và `core/primitives/book-audio-capsule.tsx` import `BookAudioCapsuleView`, cả hai từ `core/strategies/`. Đây là một context và một view đang nằm nhầm thư mục strategy, không phải Core chọn thay kit; dời chúng ra khỏi `core/strategies/` là việc của đợt sửa nợ.
- **Product code đổi hai chỗ nhỏ:** kiểu `EbookTemplateKit` thêm dấu của builder (không có lúc chạy: `Object.keys` và `Object.getOwnPropertySymbols` của một kit không đổi), và `core/kit/builder.ts` thêm `isBuiltEbookKit`. Không kit, tập hay test nào phải sửa vì dấu này: trước ADR, mọi kit trong repo đã được dựng bằng builder.
- **Đợt sửa nợ chưa làm.** Chủ dự án quyết riêng (2026-12-26: "Sau khi fix xong lint thì dừng lại, push code rồi chờ quyết định sửa code"). Tổng nợ trong baseline lúc ghi là 899 vi phạm trên 26 luật.

## Cập nhật 2026-12-26: `core-names-book` thành luật tuyệt đối, và cửa `./schema`

Các con số ở trên là số lúc ghi ADR. Sau đợt sửa nợ của Core (bốn commit trên cùng một nhánh, chủ dự án duyệt từng bước), trạng thái là:

- **`core-names-book` về 0 và vào `ABSOLUTE_RULE_IDS`** (12 luật tuyệt đối, 4 luật của Core còn nợ). Dòng `core-names-book` trong `baseline` của `series-conformance.json` rỗng; viết lại một tên bộ vào Core là đỏ, baseline và `exceptions` không miễn được. Đường đi 48 → 0: biến và class CSS mang tên TOPIK trong Core đổi sang tên trung tính, luật riêng của bộ dời về `series/topik/styles/` (48 → 21); `createSplitAsidePageLayout` nhận `classNames`, `deriveFrames`, `renderFrame`, `headingTakesAsideCap` từ bộ sách, ba cờ TOPIK rời `page-layout.tsx` (21 → 15); Core thôi gọi tên bốn custom block của TOPIK (15 → 0).
- **`CustomBlockDescriptor`.** Điều Core cần biết về custom block của một bộ (khoá tới sau khi kiểm tra, id dòng và cue, chữ in, biểu đồ nằm trong khối, khoá dịch, gợi ý tìm bài tập sở hữu) do bộ khai khi gọi `registerCustomBlockValidator` trong `series/<bộ>/blocks/<tên>.schema.ts`. Core chỉ hỏi registry (`core/schema/custom-registry.ts`). Bảng thành viên: [`content-schema.md` mục 3.6](../../product/features/ebooks/content-schema.md).
- **Cửa `./schema` là `src/schema.ts`.** Chính sách khoá trước đây nằm trong Core dưới dạng một chuỗi tên loại khối, nên luôn có hiệu lực. Nay nó đến từ việc đăng ký, nên việc đăng ký phải xảy ra trước khi ai đó đọc document: cửa nạp `volumes/registry.ts` (manifest của mọi tập, manifest nạp `series/<bộ>/schema.ts`) rồi xuất lại `core/schema/index.ts`. Guard giữ cửa bằng `layer-imports` (tuyệt đối): cửa chỉ nạp hai file đó, không `import()`, không gói ngoài; không file nào trong `src/` import cửa (Core mà import cửa là Core nạp registry). Luật chỗ đặt file của ADR-0014 nhận thêm đúng một mục ở gốc `src/`: `schema.ts`.
- **Điều cửa này không giữ:** nơi chỉ nạp `./renderer` mà không nạp `./schema` hay `./registry` thì chưa có loại khối nào được đăng ký, và một khối `after-check` được coi là `'always'`: nhánh dự phòng của Core in `payload.fallbackText` thay vì gợi ý ẩn. Lời thoại (`data.lines`) vẫn không được in, vì chỉ renderer của bộ in nó và renderer đó đến cùng registry; luật biên soạn buộc `fallbackText` là câu giữ chỗ. Trong `apps/web`, ba nơi dựng `EbookChapterRenderer` (màn đọc, màn admin, lab) đều nạp registry trong cùng đồ thị module. Có cho `./renderer` một cửa riêng cũng nạp registry hay không là quyết định của chủ dự án (đổi `PACKAGE_DOOR` trong file luật).
- **Test giữ các điều trên:** `tests/custom-block-descriptor.test.ts` (hợp đồng của descriptor trên một loại khối mẫu), `tests/schema-door.test.ts` (cửa đăng ký mọi custom block của mọi bộ, là TypeScript thuần), `tests/topik-transcript-fail-closed.test.tsx` (chưa nạp kit và `fallbackReadingKit`, hai chế độ, trước và sau khi kiểm tra), cùng các ca của `layer-imports` trong `tests/architecture-guard-scan.test.ts`.

## Cập nhật 2026-12-26: trả nợ theo kế hoạch, luật về 0 thành tuyệt đối

Chủ dự án duyệt 2026-12-26 ([`docs/plans/ebook-guard-debt-wbs.md`](../../plans/ebook-guard-debt-wbs.md), Q6 và Q7):

- Luật nào hết vi phạm trên mọi bộ thì vào `ABSOLUTE_RULE_IDS` ngay trong thay đổi lấy vi phạm cuối cùng của nó khỏi baseline. Bảng dưới ghi từng luật.
- Lệnh guard có thêm `--list [--rule <id>] [--series <thư mục của bộ|core>]`: in các vi phạm còn trong cây, mỗi dòng `<luật>\t<vi phạm>`. Lệnh chỉ đọc, không chạy phép kiểm nào và không ghi gì.

| Luật | Về 0 nhờ |
|---|---|
| `core-strategy-from-kit` | `core/strategies/` chỉ còn strategy. Context của cột phụ (`AsideContinuationProvider`, `useAsideContinuation`) dời sang `core/primitives/aside-context.tsx`; view của nút audio (`BookAudioCapsuleView`) dời sang `core/primitives/book-audio-capsule-view.tsx`. Đích `core/kit/` không dùng được: `layer-imports` cấm `core/strategies` import `core/kit` |
| `css-specificity-tie` | Selector của korean-general và TOPIK mang tiền tố ghép `[data-ebook-root][data-book^="<bộ>/"]`, nên thắng Core bằng độ ưu tiên chứ không bằng thứ tự nạp. Hai chỗ một luật trạng thái của Core ngang luật lúc nghỉ của bộ (khung nút chọn đáp án TOPIK khi rê chuột) được viết lại theo từng trạng thái; hai luật cho `.eb-audio-capsule` và `.eb-audio-badge` của TOPIK, không bao giờ khớp, đã xoá. `tests/layout/layout-check.mjs` đo nút chọn ở nghỉ, rê chuột, khoá, được chọn, ở cả hai thứ tự stylesheet |
| `css-dom-coupling` | Năm selector của TOPIK thôi đi theo thẻ của Core (`> div > span > span:first-child`…), chuyển sang thuộc tính Core đặt sẵn: `data-artifact-line-text`, `data-line-role="caption"`, `data-slot="source-text"`. `tests/core-neutral-hooks.test.tsx` giữ cho các thuộc tính đó nằm đúng phần tử |
| `naming-prefix` | Mười file CSS của Sejong chọn khung bọc của Core bằng `.flex`, `.grid` (19 selector). Core đặt tên các khung đó theo vai trò (`data-row-body`, `data-item-line`, `data-choice-body`, `data-choice-stem`, `data-media-row`, `data-vocab-cells`); mỗi selector giữ nguyên điều kiện và độ ưu tiên, chỉ thay class bằng thuộc tính. `tests/sejong-core-hooks.test.tsx` đặt từng đường cũ cạnh đường mới trên hai tài liệu Sejong; `tests/core-neutral-hooks.test.tsx` ghim từng thuộc tính vào đúng khung |

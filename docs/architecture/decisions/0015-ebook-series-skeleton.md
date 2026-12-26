# 0015 — Mọi bộ sách cùng một khung thư mục

- Trạng thái: Accepted (chủ dự án, 2026-12-26, duyệt khung trong phiên).
- Phạm vi: bên trong `packages/ebook-templates/src/series/<bộ>/`, và cách `src/volumes/<bộ>/<tập>/` với vào bộ của nó. Bổ sung cho [ADR-0014](0014-ebook-series-conformance.md) (chín luật của nó giữ nguyên) và [ADR-0011](0011-ebook-core-factory-and-strategy.md) (ranh giới Core, bộ, tập giữ nguyên).

## Bối cảnh

ADR-0014 giữ cho mỗi tập chỉ là bảng màu và đưa mọi hình vẽ lên series. ADR-0011 giữ hướng import giữa Core, bộ và tập. Nhưng **bên trong một bộ** thì chưa có luật nào:

- File nằm phẳng ở gốc của bộ, không chia theo vai trò: `sejong` 29 file, `korean-grammar-in-use` 30, `topik` 17 (đo trên nhánh, 2026-12-26).
- Mỗi bộ một kiểu cửa. Tập với thẳng vào 2–5 file bên trong bộ, mỗi bộ một tên: stylesheet vào là `series.css` ở gốc (`korean-general`) hay `styles/series.css` (ba bộ còn lại); custom block nối qua `custom-blocks.ts` (`topik`) hay import thẳng `pronunciation-rule-box.tsx` (`korean-general`); phông nạp trong tập (`korean-grammar-in-use`) hay trong bộ.
- `manifest.ts` của tập import thẳng một file schema của bộ. Không gì ngăn nó import nhầm một file kéo theo kit, trong khi manifest nằm trong chunk của registry (nạp khi mở thư viện), còn kit nằm trong chunk riêng của từng sách.

Hệ quả: mở một bộ lạ phải học lại bố cục; máy kiểm không viết được luật theo vai trò vì không biết file nào giữ vai gì; đổi tên một file bên trong bộ làm vỡ tập.

Feature của web đã có một khung chung từ [ADR-0002](0002-flat-business-features-and-layer-boundaries.md) (`domain, data, hooks, ui, screens, stores` + cửa `index.ts`), và đó là lý do chúng còn kiểm soát được. Chủ dự án yêu cầu bộ sách cũng vậy: cùng khung, cùng tên theo vai trò, import một chiều, có máy giữ.

## Quyết định

### 1. Khung của một bộ

```
src/series/<bộ>/
├─ index.ts      cửa cho index.ts của tập
├─ schema.ts     cửa cho manifest.ts của tập (chỉ khi bộ có custom block)
├─ kit.tsx       nơi duy nhất lắp kit (defineEbookKit, extendEbookKit)
├─ fonts.ts      nơi duy nhất nạp phông (chỉ khi bộ có phông riêng)
├─ model/        TypeScript thuần, không React
├─ ui/           component vẽ
├─ strategies/   mỗi ô strategy của Core một file
├─ blocks/       custom block
├─ styles/       CSS, file vào là series.css
└─ fonts/        tệp phông tự lưu và giấy phép của chúng
```

Gốc của bộ không có file hay thư mục nào khác. Sáu thư mục đều phẳng (không có thư mục con). Thư mục nào bộ chưa cần thì không tạo.

### 2. Vai trò và hướng import

Import một chiều: `model ← ui ← strategies, blocks ← kit.tsx ← index.ts`.

| Mục | Chứa | Được import (trong bộ) |
|---|---|---|
| `model/` | file `.ts`: hằng, bảng tra, hàm thuần. Không `react`, không file `.tsx`, không CSS | `model/` |
| `ui/` | file `.tsx`: component vẽ cho các ô của kit | `ui/`, `model/` |
| `strategies/` | `<ô>-strategy.ts(x)`, `<ô>` là tên ô trong `EbookStrategies` của Core viết kebab-case (`question-strategy.tsx`, `write-surface-strategy.tsx`, `audio-trigger-strategy.tsx`…). Phần vẽ dài thì tách sang `ui/` | `strategies/`, `ui/`, `model/` |
| `blocks/` | mỗi custom block một cặp `<tên>.tsx` (hàm vẽ) + `<tên>.schema.ts` (mã loại, schema Zod, đăng ký validator); `renderers.ts` là bảng mã loại → hàm vẽ | `blocks/`, `ui/`, `model/`; file `.schema.ts` chỉ import `.schema.ts` khác và `model/`, không React |
| `styles/` | file `.css`; `series.css` là file vào, các file khác nối bằng `@import` | — |
| `fonts/` | tệp phông (`.woff2`…) và giấy phép; không code, không CSS | — |
| `kit.tsx` | lời gọi `defineEbookKit`/`extendEbookKit`, export `<bộ>SeriesKit` (hoặc `create<Bộ>SeriesKit` khi tập truyền tuỳ chọn) | `model/`, `ui/`, `strategies/`, `blocks/` |
| `fonts.ts` | import gói phông và `styles/*.css` khai báo `@font-face` | `styles/` |
| `schema.ts` | chỉ import và re-export mọi `blocks/*.schema.ts` | `blocks/*.schema.ts` |
| `index.ts` | chỉ import và re-export: nạp `fonts.ts` và `styles/series.css`, export kit và `<bộ>SeriesCustomBlockRenderers` | `fonts.ts`, `styles/series.css`, `kit.tsx`, `blocks/renderers.ts` |

`<bộ>` trong tên export là mã bộ viết camelCase (`korean-general` → `koreanGeneralSeriesKit`). Cửa chỉ export tên bắt đầu bằng `<bộ>Series` hoặc `create<Bộ>Series`.

CSS chỉ được import ở `index.ts` và `fonts.ts`. Gói phông chỉ được import ở `fonts.ts`.

### 3. Tập chỉ đi qua cửa

- `index.ts` của tập import từ bộ đúng một file: `src/series/<bộ>/index.ts`, và import nó **trước** `./styles/palette.css`. Cửa nạp phông và CSS của bộ, nên thứ tự đó giữ cho bảng màu của tập đứng sau CSS của bộ (hai bên cùng độ ưu tiên, bên nạp sau thắng).
- `manifest.ts` của tập import từ bộ đúng một file: `src/series/<bộ>/schema.ts`. Cửa này không kéo theo React hay kit, nên chunk của registry không phình.
- `src/volumes/registry.ts`, file mà cuốn sách mới nào cũng phải sửa, không import file nào của bộ. Nó chỉ import Core, `manifest.ts` của từng tập (import thường) và `index.ts` của từng tập (qua `import()`). Import thường một `index.ts` hay một file của bộ sẽ nạp kit, phông và CSS của bộ đó cho mọi cuốn sách.
- Test trong `packages/ebook-templates/tests/` không bị buộc qua cửa: test một file thì import thẳng file đó.

### 4. Máy kiểm

Bốn luật thêm vào guard của ADR-0014 (`tests/series-conformance-skeleton.ts`, chạy trong lệnh guard của package, tức trong `pnpm lint` và `pnpm gate` vùng `ebook-templates`; [ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md)):

| Luật | Kiểm |
|---|---|
| `series-layout` | mọi file của bộ nằm đúng một mục của khung, đúng loại file của mục đó |
| `series-door` | tập import từ bộ chỉ qua `index.ts` (cho `index.ts` của tập) và `schema.ts` (cho `manifest.ts`); cửa đứng trước bảng màu; `registry.ts` chỉ import Core, `manifest.ts` (import thường) và `index.ts` (qua `import()`) của tập |
| `series-layers` | hướng import giữa các mục theo bảng ở mục 2; `model/` và schema không React; CSS và phông chỉ nạp ở chỗ đã định |
| `series-names` | có `kit.tsx` và `index.ts`; tên export; `defineEbookKit` chỉ ở `kit.tsx`; tên file trong `strategies/` khớp ô của Core (đọc từ `EbookStrategies`, Core thêm ô thì luật tự biết); cặp file của custom block; `schema.ts` và `renderers.ts` có khi và chỉ khi bộ có custom block; `styles/series.css` là file vào |

Bốn luật dùng chung cơ chế của ADR-0014: vi phạm có sẵn ghi vào `baseline` của `series-conformance.json` và chỉ được giảm; nhánh không được thêm vi phạm so với cây mã của `main`; bộ mới không có dòng baseline nào nên phải đạt cả bốn luật ngay từ file đầu tiên; ngoại lệ phải có ADR và vào `main` bằng PR riêng do chủ dự án duyệt.

**Số đầu tiên của một luật mới.** Lệnh ghi baseline (`pnpm --filter @memox/ebook-templates run guard --update-baseline`) từ chối mọi tổng tăng, nên không ghi được số đầu của một luật vừa thêm. Với luật chưa có khoá trong file, trần của lần ghi là số mà cây mã của `main` đang mang dưới luật đó (`baselineCeiling` trong `tests/series-conformance-compare.ts`); luật đã có khoá vẫn lấy trần từ file. Không ai gõ tay con số vào `series-conformance.json`.

**Import nào máy cũng phải đọc được.** Các luật ranh giới (ADR-0011, ADR-0014 và ADR này) đọc câu `import`, `export … from`, `import('…')` và `@import`. Dạng máy không đọc được thì đi qua mọi luật, nên bị cấm trong toàn `src/`, không có baseline (luật `imports-followable`, hàm `checkImportsCanBeFollowed`):

- `import()` mà đích không phải một chuỗi thường (chuỗi template, nối chuỗi, biến);
- `import.meta.glob`;
- `@import` trong CSS trỏ ra ngoài thư mục của chính file đó (chỉ nhận `@import './tên.css'`). Nhờ vậy CSS của bộ này không kéo CSS của bộ khác, của tập hay của Core.

**Lượt thử phá.** Sổ lỗi `2026-12-26-ebook-series-guard-bypassable-when-adding-book` đặt ra: guard mới chỉ coi là xong sau một lượt cố lách. Lượt của ADR này gồm 29 phép sửa trên cây mã thật, mỗi phép chạy qua cả hai guard rồi gỡ. 20 phép đỏ ngay. 9 phép xanh, tức là lỗ: `registry.ts` import file của bộ hoặc import thường cả tập (3 phép: import `kit.tsx`, import một file trong `ui/`, import thường `index.ts` của tập), `import()` tính toán và `import.meta.glob` (4 phép: chuỗi template trong tập, trong `ui/` của bộ, trong Core, và `import.meta.glob` trong tập), `@import` sang bộ khác hoặc sang tập (2 phép). Ba loại lỗ này có sẵn trên `main`, không phải do khung mới sinh ra; hai đoạn trên và dòng `registry.ts` của `series-door` đóng chúng. Sau khi vá, cả 29 phép đều đỏ. Lượt tự review cuối nhánh thêm 5 phép "bộ này import bộ khác" (component trong `ui/`, cửa `index.ts`, cửa `schema.ts`, `kit.tsx`, schema của một block): cả 5 đỏ nhờ luật có sẵn của ADR-0011 và luật `volume-imports`; một lượt chạy đủ 34 phép cho 34 đỏ, 0 xanh (số chép từ dòng tổng script in ra). Sổ lỗi: `2026-12-26-ebook-guard-passes-imports-it-cannot-read`; lỗ cùng loại ở máy kiểm cấu trúc của web còn mở: `2026-12-26-web-structure-check-misses-computed-imports`.

## Phương án đã loại

- **Giữ phẳng, chỉ thêm hậu tố theo vai trò** (`*-strategy.tsx`, `*.model.ts`). Ít xáo trộn nhất, nhưng gốc của bộ vẫn là một túi 20–30 file, và không có ranh giới thư mục để nhìn ra vai trò. Không đạt yêu cầu "cùng khung như feature".
- **Chỉ thêm cửa và tên file vào cố định, bên trong để tự do.** Tập hết với vào bên trong bộ, nhưng mỗi bộ vẫn một bố cục riêng và máy kiểm không viết được luật hướng import.
- **Chia sâu hơn** (mỗi ô kit một thư mục, `ui/<nhóm>/`). Bộ lớn nhất hiện có khoảng 30 file code; thêm tầng lúc này là cấu trúc cho nhu cầu chưa có. Thư mục phẳng cùng giới hạn 300 dòng mỗi file (luật 9 của ADR-0014) là đủ.

## Hệ quả

- **`korean-general` và `topik` về 0 vi phạm trong chính thay đổi này**, và là hai bộ mẫu của khung. Ba file của `topik` đổi tên theo ô của Core (`audio-strategy` → `audio-trigger-strategy`, `write-strategy` → `write-surface-strategy`); `custom-blocks.schema.ts` tách thành bốn file schema theo từng block; `hangeul-strokes.tsx` của `korean-general` tách thành bảng nét (`model/`) và component (`ui/`).
- **`sejong` và `korean-grammar-in-use` vào baseline**, chỉ được giảm. Số lúc ghi: `sejong` 25 file sai chỗ, 3 import vượt cửa, 18 import ngược hướng, 35 lỗi tên (phần lớn là `index.ts` của bộ đang export thẳng component); `korean-grammar-in-use` 29, 24, 11 và 2. `sejong` chuyển là việc cơ học (đổi chỗ file, tách hai file trộn component với strategy). `korean-grammar-in-use` phải gộp kit từ ba tập lên bộ trước (nợ đã đếm ở ADR-0014), rồi mới xếp vào khung.
- **Tập gọn hơn.** `index.ts` của tập còn một dòng import từ bộ thay vì ba đến năm, và không thể quên nạp phông hay CSS của bộ.
- **Bảng renderer của custom block thuộc về bộ.** Tập không tự ghép bảng nữa. Với `korean-general`, tập 2 dùng mã loại riêng là alias của mã tập 1; Core tra renderer qua alias, nên một bảng của bộ phục vụ cả hai tập.
- **`kit.tsx` vẫn được chứa phần ghép nối ngắn giữa ô của Core và `ui/`.** Luật 9 của ADR-0014 giới hạn nó ở 300 dòng. `kit.tsx` của `korean-general` (463 dòng trên `main`, còn chứa component) giữ hạn mức cũ, không được dài thêm; tách nó vào `ui/` là việc tiếp theo, không nằm trong thay đổi này.
- **Test của package vẫn ở `tests/`**, không chuyển về cạnh file như feature của web. Đổi chỗ test là việc riêng, chưa có yêu cầu.
- **Công cụ ngoài package đọc file của bộ theo đường dẫn.** `tools/ebook-pipeline/strict-schema-guard.mjs` nạp `src/series/korean-grammar-in-use/supported-appearances.ts` nếu file tồn tại, không báo gì nếu thiếu. Khi `korean-grammar-in-use` vào khung, file đó chuyển sang `model/` và dòng này phải đổi theo trong cùng thay đổi; chạy `node tools/ebook-pipeline/test-all.mjs`, vì gate không chạy bộ test của pipeline khi diff chỉ đụng `packages/ebook-templates`.
- **File luật thay đổi** (`series-conformance.json`, `tests/series-conformance*`), nên lúc merge cần chủ dự án đồng ý (`AGENTS.md`, mục "Merge và CI").

## Sửa đổi

### 2026-12-26: guard là một lệnh trong lint (ADR-0016)

Bốn luật của ADR này giữ nguyên. [ADR-0016](0016-ebook-guard-one-lint-command-and-pattern-rules.md) đổi nơi chúng chạy: lệnh `pnpm --filter @memox/ebook-templates run guard` trong `lint` của package thay cho file test `series-conformance.test.ts`, và lệnh ghi baseline là `pnpm --filter @memox/ebook-templates run guard --update-baseline`. Cùng ADR đó thêm luật `volume-kit-from-door`: tập không chỉ import qua cửa của bộ (`series-door`) mà còn phải nhận kit của bộ nguyên vẹn, không ghép lại trong `index.ts`.

## Cập nhật 2026-12-26: `sejong` đã vào khung

Bộ `sejong` hết nợ ở cả bốn luật của khung (gói G4 của [`docs/plans/ebook-guard-debt-wbs.md`](../../plans/ebook-guard-debt-wbs.md)): 25 file rời vào `model/`, `ui/`, `strategies/`; cửa `index.ts` chỉ nạp phông, nạp `styles/series.css` và export `sejongSeriesKit`; tập `sejong/1` chỉ import cửa. Ba chỗ không phải dời nguyên file: strategy bố cục trang tách khỏi `frames.tsx` thành `strategies/page-layout-strategy.tsx`, hàm tách số đầu câu thành `model/prompt-number.ts`, `block-lookup.ts` thành `ui/block-lookup.tsx` vì giữ một React context. Chỉ còn `korean-grammar-in-use` mang nợ của khung.


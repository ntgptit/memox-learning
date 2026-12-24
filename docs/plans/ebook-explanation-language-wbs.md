# MemoX — WBS ngôn ngữ giải thích của Ebook

Kế hoạch để người học chọn một ngôn ngữ thì mọi lời giảng trong sách hiện bằng ngôn ngữ đó, còn nội dung học (tiếng Hàn) giữ nguyên. Áp dụng cho cả module Ebook, không riêng bộ nào.

- **Nguồn yêu cầu:** chủ dự án 2026-12-24, sổ lỗi [`2026-12-24-ebook-explanation-shown-in-two-languages`](../defects/2026-12-24-ebook-explanation-shown-in-two-languages.yaml).
- **Tài liệu nền:** [`content-schema.md`](../product/features/ebooks/content-schema.md) mục 4 · [`digitization-rules.md`](../product/features/ebooks/digitization-rules.md) · [ADR-0011](../architecture/decisions/0011-ebook-core-factory-and-strategy.md).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng) · ⛔ cổng chờ chủ dự án duyệt.
- **Cỡ (tương đối):** `S` một chỗ, ít rủi ro · `M` vài file, có test mới · `L` nhiều file hoặc nhiều dữ liệu.
- **Truy vết:** ngoài Core Lexilize, không thêm WBS YAML.

## 1. Quyết định đã chốt

| # | Quyết định |
|---|---|
| L1 | Sách có **ngôn ngữ học** (admin đặt, đã có: `ebooks.source_language_id`) và **ngôn ngữ giải thích** (người học chọn riêng từng sách, ô chọn đã có). Không có ngôn ngữ mẹ đẻ chung theo tài khoản |
| L2 | Dữ liệu ghi rõ đoạn nào là lời giảng. App không đoán theo mặt chữ lúc hiển thị |
| L3 | Lời giảng hiện theo ngôn ngữ đã chọn, thay chữ in. Nội dung học giữ nguyên, nghĩa nằm bên dưới và bật/tắt được như hiện nay |
| L4 | Thêm một thứ tiếng mới chỉ cần nạp và xuất bản bản dịch, không sửa code |
| L5 | Lần đầu mở sách lấy theo ngôn ngữ giao diện nếu sách có tiếng đó |

**Ngoài phạm vi:** đổi cách chọn ngôn ngữ của Truyện; dịch 7 cuốn chỉ có tiếng Việt sang tiếng Anh; thêm tiếng Trung; bổ sung nghĩa tiếng Anh cho cuốn Trung cấp KGIU (2.129 đoạn ở lớp `en` vẫn là chữ Hàn chép lại).

## 2. Hợp đồng dữ liệu dự kiến (chốt ở `DOC-01`)

Thêm một trường tuỳ chọn ở gốc `document_json`, dùng lại đúng khoá dịch đang có:

```json
{
  "schemaVersion": 1,
  "explanation": {
    "language": "en",
    "keys": ["block:u3-title", "note:u3-n1", "cell:u3-t1:h1"]
  },
  "pages": []
}
```

- `language`: ngôn ngữ mà lời giảng được in trong sách. `keys`: các khoá dịch là lời giảng.
- Khoá có trong `keys`: hiện bản dịch của ngôn ngữ đã chọn, thiếu thì hiện chữ in, ô in trống thì lấy lớp của `language`. Không phụ thuộc nút bật/tắt bản dịch.
- Khoá không có trong `keys`: giữ cách vẽ hiện nay.
- Bài không có `explanation`: hiển thị y như hiện nay.
- Ngoại lệ giữ nguyên: `translationSource` (đoạn người học phải dịch) không bao giờ là lời giảng.
- Đáp án, lựa chọn chấm điểm và ID không bao giờ bị thay.

**Đã kiểm trong code (2026-12-24):**

- Schema gốc bỏ qua trường lạ, nên bản app cũ đọc bài mới vẫn hiển thị như cũ, không lỗi.
- Đáp án lưu theo `blockId`, `itemId`, `exerciseVersion`; chỗ đọc lưu theo `blockId`. Phát hành lại mà không đổi các giá trị này thì đáp án và chỗ đọc được giữ. `ROLL-01` kiểm lại trên bài thật.
- Hàm xuất bản bài nhận nguyên `document_json`, nên thêm trường này không cần migration.

## 3. Thứ tự

```text
DOC-01 ─► DOC-02 ⛔ duyệt thiết kế
             ├─► CORE-01 ─► CORE-02 ─► CORE-03 ─► CORE-04 ─┐
             ├─► TOOL-01 ─► TOOL-02 ────────────────────────┼─► PILOT-01 ⛔ duyệt ảnh ─► REL-01 ⛔ merge
             └─► WEB-01 ────────────────────────────────────┘                              │
                                                                                           ▼
                                               ROLL-01 ⛔ phát hành thử ─► ROLL-02 ─► ROLL-03 ─► ROLL-04
TITLE-01 ⛔ ─► TITLE-02 ─► TITLE-03   (đợt 2, sau REL-01)
```

App lên trước, dữ liệu phát hành lại sau. Giữa hai bước sách vẫn hiển thị như hiện nay.

## 4. Work packages

ID đầy đủ là `WBS-EBK-LANG-<mã>`.

### Đợt 1a — Thiết kế

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `DOC-01` | **ADR và đặc tả:** ADR 0013 (vì sao đánh dấu trong dữ liệu, các phương án đã loại: đoán theo mặt chữ, so với lớp tiếng Anh, tách riêng từng đoạn), hợp đồng mục 2 vào `content-schema.md`, luật số hoá mới vào `digitization-rules.md`. Sửa các luật đang trái: chữ in phải luôn hiện, và ô trống luôn kèm tiếng Anh (UO2-3) | — | M | Mỗi loại khối có khoá dịch ghi rõ khoá nào có thể là lời giảng; mọi luật cũ bị thay được nêu tên | ✅ ADR 0013; `content-schema.md` mục 4.3; Luật 14 |
| `DOC-02` | **Chủ dự án duyệt thiết kế** | `DOC-01` | S | Chủ dự án đồng ý trong phiên | ✅ chủ dự án giao triển khai hết WBS, 2026-12-24 |

### Đợt 1b — Lõi Ebook (`packages/ebook-templates`)

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `CORE-01` | **Schema:** trường `explanation`; từ chối khoá không có trong bài, khoá trùng và khoá `translationSource:` | `DOC-02` | S | Test schema; mọi fixture cũ vẫn hợp lệ | ✅ `tests/explanation-language.test.tsx` |
| `CORE-02` | **Một nơi duy nhất nối ô chữ với khoá dịch**, dùng chung cho kiểm khoá và cho bước thay chữ. Hiện quan hệ này nằm rải ở phần kiểm khoá và phần vẽ | `CORE-01` | M | Test đối chiếu: mọi khoá dịch của mọi loại khối đều có trong bảng nối, và ngược lại | ✅ `core/schema/printed-text.ts` |
| `CORE-03` | **Bước thay lời giảng**, chạy một lần khi mở bài hoặc đổi ngôn ngữ, trước khi vẽ, theo khoá chứ không theo nội dung chữ. Bỏ đoạn ghi cứng tiếng Anh ở `cue-table-cell.tsx` | `CORE-02` | M | Test: thay, giữ, thiếu bản dịch, ô in trống, đoạn lẫn hai thứ tiếng, tắt bản dịch, chế độ đọc. Đáp án và kết quả chấm không đổi. Bài không khai `explanation` cho HTML y như trước. Cuộn hoặc làm bài không chạy lại bước này | ✅ 190 bài đang phát hành: 798 lượt so HTML cũ và mới, 0 khác biệt |
| `CORE-04` | **Mã ngôn ngữ, CSS và font của KGIU:** thay các chỗ ghi cứng hoặc tự đoán tiếng Anh (khoảng 20 chỗ ở 8 file) và 29 dòng CSS gắn với `lang="en"` bằng vai trò "lời giảng"; `lang` của mỗi đoạn đúng thứ tiếng đang hiện | `CORE-03` | L | Test `lang` ở `vi` và `en`; không còn chỗ đoán ngôn ngữ trong bộ KGIU; font có đủ dấu tiếng Việt | ✅ `tests/explanation-language-kgiu.test.tsx` |

### Đợt 1c — Công cụ dữ liệu (`tools/ebook-pipeline`)

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `TOOL-01` | **Công cụ sinh danh sách lời giảng** từ file bài và bản dịch; in riêng các đoạn cần người soát (lẫn hai thứ tiếng). Chạy lại nhiều lần cho cùng kết quả, không sửa gì ngoài `explanation` | `DOC-02` | M | Test trên fixture tự viết; chạy trên 3 bài Sơ cấp đã lấy về, ngoài git | ✅ `mark-explanations.mjs`; chạy trên cả 190 bài, ngoài git |
| `TOOL-02` | **Kiểm trước khi xuất bản:** lời giảng chưa phân loại; bản dịch làm mất từ tiếng Hàn hoặc mất chỗ trống; tỉ lệ lời giảng đã dịch theo từng tiếng. Sửa `check-visible-text.mjs` theo luật mới | `CORE-03`, `TOOL-01` | M | Test cho từng lỗi; `verify-chapter.ts` và `deploy-chapter.mjs` dừng khi có lỗi chặn | ✅ `explanation-marks.test.mjs` |

### Đợt 1d — App (`apps/web`)

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `WEB-01` | **Ô chọn ngôn ngữ:** nhãn "Ngôn ngữ giải thích" (vi, en, ko); mặc định theo ngôn ngữ giao diện; trang giới thiệu sách và trang đọc dùng chung một luật chọn | `DOC-02` | S | Test: đã chọn, chưa chọn, sách không có tiếng đó. Lựa chọn đã lưu của người học được giữ | ✅ `use-explanation-language.test.tsx` |

### Đợt 1e — Nghiệm thu và đưa app lên

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `PILOT-01` | **Thử trên bài thật ở bản build cục bộ:** 3 bài Sơ cấp, ở `vi` và `en`, 360 và 1440 px, sáng và tối; đo tràn khung và tốc độ mở bài, đổi ngôn ngữ trước và sau khi sửa ở chế độ giả lập điện thoại chậm | `CORE-04`, `TOOL-02`, `WEB-01` | M | Gửi ảnh trước và sau, gồm hai trang chủ dự án đã chụp. Chủ dự án duyệt ảnh | ✅ chủ dự án duyệt ảnh 2026-12-24. Đã đo cả 76 bài: ở `vi` không còn đoạn tiếng Anh thuần nào, bản `en` không đổi chiều cao; sửa cột bảng bị ép trên điện thoại (sổ lỗi `2026-12-24-ebook-rule-table-squashed-by-short-words`). Máy giả lập chậm 4 lần: mở bài 505 so với 498 ms (Sơ cấp 03), 1155 so với 1055 ms (Cao cấp 03); đổi ngôn ngữ 183 so với 160 ms, 402 so với 384 ms |
| `REL-01` | **Đưa app lên:** `pnpm gate`, `verify:site` cho route ebook, sổ lỗi, PR, merge, theo dõi Vercel | `PILOT-01` | S | Gate xanh; Vercel `READY`; 10 cuốn đang phát hành hiển thị như trước. Merge khi chủ dự án đồng ý | ✅ PR #41, Vercel `READY` 2026-12-24 |

### Đợt 1f — Cập nhật dữ liệu

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `ROLL-01` | **Phát hành thử một bài Sơ cấp** trên trang thật | `REL-01` | S | Kiểm bằng tài khoản thử: chỗ đọc, phần trăm và đáp án còn nguyên; máy đã tải sách nhận bài mới; có cách quay lại nội dung bài trước. Chủ dự án duyệt trước khi phát hành | ✅ bài 3, 2026-12-24: chỗ đọc, 32 % và 9 đáp án còn nguyên trên trình duyệt cũ và mới. Bản trước còn trong `ebook_chapter_revisions`. Máy đã tải sách: chưa thử trên máy thật, chỉ có test |
| `ROLL-02` | **76 bài KGIU:** chạy `TOOL-01`, soát các đoạn lẫn hai thứ tiếng, phát hành theo từng cuốn (Sơ cấp 28, Trung cấp 26, Cao cấp 22) | `ROLL-01` | L | 0 lỗi chặn của `TOOL-02`; `verify-live.mjs` qua ở cả 76 bài; file gốc trong `EBOOK_WORKSPACE` cũng có `explanation` | 🔶 76/76 bài đã phát hành 2026-12-24, 0 lỗi chặn. Mở từng bài trên trang thật bằng tiếng Việt: 0 đoạn tiếng Anh sót, 0 tràn khung (khoảng một phần ba số bài đo ở 360 px), 0 khối không hỗ trợ, 0 lỗi trang. Bằng tiếng Anh thử bài 5 của mỗi cuốn: 0 đoạn tiếng Việt trong nội dung. **Còn:** file gốc trên máy chủ dự án chưa có `explanation` và các sửa dữ liệu ở cuối mục này |
| `ROLL-03` | **Rà 7 cuốn còn lại** (Tập 1–6 và TOPIK II) bằng `TOOL-01` | `ROLL-01` | M | Báo cáo từng cuốn: có lời giảng cần đánh dấu không. Cuốn cần đổi thì phát hành như `ROLL-02` | ✅ chạy trên cả 114 bài của 7 cuốn: không bài nào cần đánh dấu |
| `ROLL-04` | **Đóng đợt 1:** cập nhật `lessons-learned.md`, skill `ebook-production`, sổ lỗi `FIXED`, trạng thái WBS này | `ROLL-02`, `ROLL-03` | S | Sách mới làm theo quy trình có sẵn bước đánh dấu lời giảng | ✅ `lessons-learned.md` mục 3; skill đã có bước Luật 14; bỏ dòng tiếng Anh ghi cứng ở `cue-table-cell.tsx` |

### Đợt 2 — Tên bài trong mục lục

| Mã | Việc | Phụ thuộc | Cỡ | Tiêu chí xong | Trạng thái |
|---|---|---|---|---|---|
| `TITLE-01` | **Thiết kế và duyệt:** tên bài theo từng tiếng lưu sẵn lúc xuất bản (cột `jsonb` trên `ebook_chapters` hoặc bảng riêng); cùng luật dự phòng với lời giảng | `REL-01` | S | Chủ dự án chọn cách lưu và duyệt migration | ✅ chủ dự án duyệt 2026-12-24. Thiết kế: khoá dịch `chapter:title`, cột `ebook_chapters.title_translations` (`jsonb`) |
| `TITLE-02` | **Database và đồng bộ:** migration, hàm xuất bản, điền dữ liệu cho bài đã phát hành, `sync-config.yaml`, schema PowerSync | `TITLE-01` | M | `pnpm test:db`; `schema-parity.test.ts`; áp migration trước khi merge app. Chủ dự án triển khai `sync-config.yaml` | 🔶 migration đã áp lên production 2026-12-24. **Còn:** chủ dự án triển khai `sync-config.yaml` |
| `TITLE-03` | **App:** mục lục, thanh tiêu đề và danh sách chuyển bài hiện tên theo ngôn ngữ giải thích, trực tuyến và offline | `TITLE-02` | M | "Tenses" hiện "Thì" khi chọn tiếng Việt; tên tiếng Hàn giữ nguyên; bài thiếu tên dịch hiện tên in | 🔶 28/28 bài Sơ cấp hiện tên tiếng Việt trên trang thật; tên tiếng Hàn của Trung cấp, Cao cấp giữ nguyên. **Còn:** bản ngoại tuyến chờ `sync-config.yaml` |

Đợt 2 làm cùng đợt 1 để 76 bài KGIU chỉ phải phát hành lại một lần: hàm xuất bản lấy tên bài từ khoá `chapter:title`, nên migration phải áp trước `ROLL-01`. Bài chưa phát hành lại hiện tên in. Cả 28 bài Sơ cấp có đầu đề trùng tên bài, nên tên dịch lấy được tự động; tên bài của Trung cấp và Cao cấp in bằng tiếng Hàn nên giữ nguyên. Thẻ "Đọc tiếp" ở trang chủ vẫn hiện tên in, chưa thuộc phạm vi này.

Dữ liệu cần sửa khi phát hành lại (`ROLL-01`, `ROLL-02`), đều ở cuốn Sơ cấp: nhãn "Unit N" của tiếng Việt thành "Bài N" (48 khoá `badge:`); hai bản dịch `vi` làm mất chữ Hàn (bài 14 `note:kb-1205-p219-note1`, bài 28 `note:kb-kog1-p361-err1`); ba câu trang 47 bài 3 có nhãn tiếng Anh dính vào câu tiếng Hàn ("Present – …"): câu chỉ giữ tiếng Hàn, nhãn chuyển sang bản dịch của từng tiếng.

## 5. Việc cần chủ dự án

| Khi nào | Việc |
|---|---|
| `DOC-02`, `PILOT-01`, `REL-01`, `ROLL-01`, `TITLE-01` | Duyệt |
| `ROLL-02` (phần còn lại) | Bài đã phát hành từ phiên cloud 2026-12-24. Trên máy có `EBOOK_WORKSPACE`: chạy `mark-explanations.mjs --write` cho 76 file `unit-XX.document.json`, làm các sửa dữ liệu ở cuối mục 4 trong `build.py`, rồi so với bản đang phát hành bằng `deploy-chapter.mjs --dry-run`. Chưa làm thì lần phát hành sau từ file gốc bị công cụ chặn vì thiếu `explanation` |
| `TITLE-02` | Triển khai `sync-config.yaml` lên PowerSync |

## 6. Rủi ro

| Rủi ro | Cách giữ |
|---|---|
| Đánh dấu nhầm nội dung học thành lời giảng, làm mất tiếng Hàn | `TOOL-02` chặn bản dịch làm mất từ tiếng Hàn; soát tay các đoạn lẫn hai thứ tiếng; phát hành từng cuốn |
| Tiếng Việt dài hơn tiếng Anh, tràn khung tiêu đề hoặc bảng | Đo ở `PILOT-01`, đo lại từng cuốn ở `ROLL-02` |
| Nạp lại sách từ file gốc cũ làm mất `explanation` | `ROLL-02` cập nhật file gốc; `TOOL-02` báo lỗi khi lời giảng chưa phân loại |
| Đổi khối dùng chung làm lệch 7 cuốn khác | `CORE-03` so HTML trước và sau của bài không khai `explanation`; `verify:site` cho route ebook |
| Máy đã tải sách phải tải lại bài đổi | Phát hành theo từng cuốn; đo dung lượng ở `ROLL-01` |

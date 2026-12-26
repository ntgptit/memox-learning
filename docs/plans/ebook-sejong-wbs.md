# MemoX — WBS Bộ sách 세종학당 한국어 (King Sejong Institute Korean)

Kế hoạch phân rã công việc triển khai trọn bộ **바로 배워 바로 쓰는 세종학당 한국어 (King Sejong Institute Korean)** trên phân hệ Ebook của MemoX theo chiến lược **làm từng cuốn một (book-by-book)**, tái sử dụng một `Series Kit` duy nhất (`series/sejong`) trên nền Core v2 ([ADR-0011](../architecture/decisions/0011-ebook-core-factory-and-strategy.md)).

> **Luật bản quyền (EB8):** Tài liệu này chỉ mô tả kiến trúc, cấu trúc mục lục, danh mục component, quy trình và tiêu chí nghiệm thu; **tuyệt đối không** chứa văn bản, ảnh trang quét, tệp nghe hay đáp án của sách gốc. Toàn bộ tệp sách thật đặt ngoài git tại `EBOOK_WORKSPACE`.

- **Nguồn kiến trúc & vận hành:** [`docs/product/features/ebooks/README.md`](../product/features/ebooks/README.md) · [`book-design-guide.md`](../product/features/ebooks/book-design-guide.md) · [`digitization-rules.md`](../product/features/ebooks/digitization-rules.md) · [`lessons-learned.md`](../product/features/ebooks/lessons-learned.md) · [`tools/ebook-pipeline/README.md`](../../tools/ebook-pipeline/README.md).
- **Nguồn tệp đã tải & kiểm toàn vẹn (ngoài git):** `C:\Users\ntgpt\Downloads\Sejong Korean` (21 cuốn · 25 tệp PDF = 4.580 trang · 17 tệp ZIP nghe MP3 · 1.537,6 MB · 0 lỗi CRC/EOF).
- **Thư mục sản xuất ngoài git (`EBOOK_WORKSPACE` đề xuất):** `D:\Work\sejong-ebook\` (chứa `books.json`, `admin-test.env`, trang render JPG 200–250 DPI, MP3 giải nén + `track-map.json`, `art/`, `unit-XX/build/build.py` và báo cáo review).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng kiểm chứng) · ⛔ chờ chủ dự án chốt.
- **Cỡ tương đối:** `S` (≤ ½ ngày) · `M` (1–2 ngày) · `L` (3–5 ngày) · `XL` (1–2 tuần, chia theo Wave).
- **DoD chung mọi WP có code:** tuân thủ `AGENTS.md` (không comment `SC49` trong `apps/web/src`, `useT()` đủ `vi`/`en`, CSS scope `[data-book="<templateKey>"]`, 5 `strategies` tường minh trên mọi kit, `core-regression-baseline` 0% hồi quy cho `korean-general` & `topik`, `pnpm gate` xanh; e2e Playwright đang tắt).

---

## 1. Tổng quan phạm vi & Bản đồ 21 cuốn

### 1.1 Quy ước tách Đợt

- **Đợt 1 (Ưu tiên — 11 cuốn Giáo trình chính, làm từng cuốn một):** `sejong/1` → `sejong/intro` → `sejong/2` → `sejong/3a` → `sejong/3b` → `sejong/4a` → `sejong/4b` → `sejong/5a` → `sejong/5b` → `sejong/6a` → `sejong/6b`.
  - Bốn tệp `[연습문제]` (58 tr./cuốn của `3A, 3B, 4A, 4B`) được **gộp trực tiếp thành phần `더 해 보기` cuối mỗi bài** trong cuốn giáo trình tương ứng, không tách thành 4 sách lẻ.
- **Đợt 2 (Backlog mở rộng — 10 cuốn Sách bài tập `익힘책`, làm từng cuốn theo nhu cầu):** `sejong/1-wb` … `sejong/6b-wb`.

### 1.2 Bảng thông số kỹ thuật theo tầng (đã kiểm từ PDF thật)

| Tầng | `templateKey` | Số trang PDF | Cấu trúc bài | Số file MP3 | Lớp chữ PDF | Ngôn ngữ bản in | Màu nhận diện (đo AA khi dựng kit) |
|---|---|---|---|---:|---|---|---|
| **Tầng 0 · Nhập môn** | `sejong/intro` | 261 | Bài dự bị + 12 bài + 3 Thực hành | 201 | `text=0` (outline) | Song ngữ VI–KO | Kem ấm / Nâu đất (`#6D3B23`) |
| **Tầng 1 · Sơ cấp** | `sejong/1` | 280 | 20 bài + 4 `종합 문제` (24 chương, `pageFileOffset=1`) | 20 | `text=0` (outline) | Song ngữ VI–KO | Bìa `#F15A4F`/`#FFEFDB` · Ruột Cam `#F9A13F` + Tím `#774E86` |
| **Tầng 1 · Sơ cấp** | `sejong/2` | 280 | 20 bài + 4 `종합 문제` | 20 | `text=0` (outline) | Song ngữ VI–KO | Xanh dương (`#1B98C6`) |
| **Tầng 2 · Trung cấp** | `sejong/3a` | 240 + 58 (`[연습문제]`) | 10 bài (Bài 1–10) + 5 `Part 3` | 10 | `text=0` (outline) | Song ngữ VI–KO | Hồng sen (`#DC4B7B`) |
| **Tầng 2 · Trung cấp** | `sejong/3b` | 240 + 58 (`[연습문제]`) | 10 bài (Bài 11–20) + 5 `Part 3` | 14 | `text=0` (outline) | Song ngữ VI–KO | Hồng sen (`#DC4B7B`) |
| **Tầng 2 · Trung cấp** | `sejong/4a` | 240 + 58 (`[연습문제]`) | 10 bài (Bài 1–10) + 5 `Part 3` | 13 | `text=0` (outline) | Song ngữ VI–KO | Xanh cốm (`#6B9B3A`) |
| **Tầng 2 · Trung cấp** | `sejong/4b` | 240 + 58 (`[연습문제]`) | 10 bài (Bài 11–20) + 5 `Part 3` | 10 | `text=0` (outline) | Song ngữ VI–KO | Xanh cốm (`#6B9B3A`) |
| **Tầng 3 · Cao cấp** | `sejong/5a` | 146 | 10 bài (5 chủ đề × 2) | 10 | `text=0` (outline) | Chỉ tiếng Hàn (tự dịch VI) | Tím oải hương (`#68579E`) |
| **Tầng 3 · Cao cấp** | `sejong/5b` | 145 | 10 bài (5 chủ đề × 2) | 10 | **Có lớp chữ** | Chỉ tiếng Hàn (tự dịch VI) | Tím oải hương (`#68579E`) |
| **Tầng 3 · Cao cấp** | `sejong/6a` | 146 | 10 bài (5 chủ đề × 2) | 10 | `text=0` (outline) | Chỉ tiếng Hàn (tự dịch VI) | Xanh cổ vịt (`#2F8A82`) |
| **Tầng 3 · Cao cấp** | `sejong/6b` | 144 | 10 bài (5 chủ đề × 2) | 10 | `text=0` (outline) | Chỉ tiếng Hàn (tự dịch VI) | Xanh cổ vịt (`#2F8A82`) |
| **Đợt 2 · Workbooks** | `sejong/1-wb`..`6b-wb` | 392–404 (1–2), 240–256 (3A–4B), 53 (5A–6B) | 20 bài (1–2) / 10 bài (3A–6B) | 339 (1–4B); 0 (5A–6B) | `1–4B`: outline; `5A–6B`: **có lớp chữ** | `1–4B`: VI–KO; `5A–6B`: KO | Theo màu cấp độ tương ứng |

---

## 2. Tuyến nhân vật & Danh mục Components

### 2.1 Cast Table dùng chung toàn Series (`WBS-SJ-FND-02`)

Phong cách thống nhất toàn bộ: *flat vector line-art* nét mảnh hiện đại, bảng màu pastel ấm, không chữ/số/watermark trong ảnh (EB15).

- **Tuyến chính Sơ–Trung cấp (`1` → `4B` & `익힘책 1–4B`, đã đối chiếu 100% ảnh quét Tập 1):**
  1. `쯔엉` (Trường — nam, Việt Nam; sinh viên, tóc đen ngắn dựng, hoodie tím)
  2. `나타샤` (Natasha — nữ, Nga; sinh viên, tóc vàng sẫm dài thẳng mái ngang, áo hồng san hô)
  3. `리사` (Lisa — nữ, Mỹ; giáo viên tiếng Anh, da nâu sẫm, tóc đen búi cao, khuyên tròn vàng)
  4. `이지훈 / 지훈` (Jihoon / Jihun — nam, Hàn Quốc; sinh viên/giáo viên, tóc nâu sẫm chải lên, polo nâu xám)
  5. `가영` (Gayoung — nữ; tóc nâu đuôi ngựa thấp, kính tròn, áo vàng chấm bi)
  6. `지연` (Jiyeon — nữ; tóc cam đỏ ngang vai mái thưa, áo hồng)
  7. `샤오위` (Xiaoyu — nữ; tóc đen ngang vai rẽ ngôi, khoác xanh xám; xuất hiện từ Tập 1)
  8. Tuyến bổ sung Tập 2–4B (`사비나`, `마크`, `후안`…) và vai chức danh Tập 1 (`박 선생님`, giáo viên nữ Bài 14, nhân viên giày Bài 12)
- **Tuyến Cao cấp (`5A` → `6B`):** nhân vật chức danh bối cảnh công sở/truyền thông (`기자`, `진행자/사회자`, `전문가`, `회사원`, nhân vật phỏng vấn theo bài).
- **Nhập môn (`입문`):** không có tuyến truyện; sử dụng minh họa khẩu hình phát âm, bối cảnh lớp học và đồ vật văn hóa (sinh lại theo EB15, không dùng ảnh chụp bản quyền).

### 2.2 Bản đồ Components (`@memox/ebook-templates`)

| Nhóm | Component | Trạng thái | WP triển khai |
|---|---|---|---|
| **Tái sử dụng Core (~85%)** | `chapter-opener`, `section-heading`, `page-note`, `vocab-grid`, `vocab-strip`, `glossary-box`, `grammar-box`, `example-box`, `cue-table`, `dialogue`, `reading-passage`, `artifact-card` (35 variants), `chart`, `illustration`, `illustration-gallery`, `speaking-drill`, `exercise-match`, `exercise-fill` (gồm `wordBank`, `dialogue`, inline `choice`), `exercise-choice` (`O/X`, ảnh `①–④`, `ungraded`), `exercise-order` (`tokens[].assetId`), `exercise-table`, `exercise-write` (`notebook`/`email`), `exercise-set`, `studyGuideMode: 'after-check'` | Đã có trong Core | Tái sử dụng ngay |
| **Series Kit mới** | `packages/ebook-templates/src/series/sejong/` (`PageFrame`, `ChapterHeader` huy hiệu tròn lớn, `SectionHeading` pill `Part 01/02`, `GrammarBox` thẻ `의미/형태/예시/정보`, 5 `strategies` tường minh) | Cần dựng | `WBS-SJ-FND-03` |
| **Mở rộng Tầng 0 (`입문`)** | `sejong:syllable-formula` (công thức ghép chữ & biến âm bằng HTML/SVG), `sejong:phonetic-card` (thẻ phát âm 2 góc khẩu hình + audio), `sejong:han-trace-row` (dãy ô tập viết theo từ/câu có nét mờ `trace`) | Cần dựng | `WBS-SJ-B0-02` |
| **Mở rộng Tầng 2 (`3A–4B`)** | Khe ngữ pháp bổ sung `부가 문법`, phân mục `더 해 보기` (gộp `[연습문제]`), biến thể `artifact-card` bổ sung (nếu Macro Audit phát sinh) | Mở rộng nhẹ | `WBS-SJ-B3A-02` |
| **Mở rộng Tầng 3 (`5A–6B`)** | `sejong:concept-map` (sơ đồ tư duy tĩnh & điền nhánh cho khởi động đọc & dàn ý viết) | Cần dựng | `WBS-SJ-B5A-02` |
| **Mở rộng Đợt 2 (`익힘책`)** | `sejong:self-check` (tự chấm ★☆☆–★★★ kèm liên kết bài giáo trình chính), dấu ngữ điệu nội dòng `↗ / ↘` | Backlog Đợt 2 | `WBS-SJ-WB-01` |

---

## 3. Đường găng & Trình tự làm từng cuốn một

```text
Nền móng chung (1 lần duy nhất):
  SJ-FND-00 ──► SJ-FND-01 (Workspace/MP3) ──┐
            ├──► SJ-FND-02 (Style/Cast) ────┼──► SJ-B1 (Cuốn 1: sejong/1 · Pilot khóa Kit v1)
            └──► SJ-FND-03 (series/sejong) ─┘         │
                                                      ▼
  SJ-B0 (Cuốn 2: sejong/intro · +3 component Hangul) ──► SJ-B2 (Cuốn 3: sejong/2)
                                                               │
                                                               ▼
  Trung cấp (từng cuốn 1, gộp [연습문제]):
    SJ-B3A ──► SJ-B3B ──► SJ-B4A ──► SJ-B4B
                                        │
                                        ▼
  Cao cấp (từng cuốn 1, +concept-map & dịch VI):
    SJ-B5A ──► SJ-B5B ──► SJ-B6A ──► SJ-B6B
                                        │
                                        ▼
  Đợt 2 (Backlog, làm khi có nhu cầu):
    SJ-WB-01 (+self-check) ──► sejong/1-wb .. 6b-wb (từng cuốn 1)
```

---

## 4. Điểm đã chốt trước khi chạy (`SJ-FND-00`)

*Chủ dự án đã duyệt mặc định `SJ-C1..C5`, phương án gộp `[연습문제]` và bảng phân công Agent/Model ngày 2026-12-26.*

| # | Hạng mục | Quyết định đã chốt | Chặn WP |
|---|---|---|---|
| SJ-C1 | Đường dẫn `EBOOK_WORKSPACE` ngoài git | `D:\Work\sejong-ebook\` (giữ bản gốc tải về ở `C:\Users\ntgpt\Downloads\Sejong Korean`) | `SJ-FND-01` |
| SJ-C2 | Gộp `[연습문제]` vào cuối từng bài của `3A, 3B, 4A, 4B` | Gộp thành mục `더 해 보기` trong cùng chương (không tách 4 sách rời) | `SJ-B3A-01` |
| SJ-C3 | Chính sách hiển thị & xuất bản | `access_mode = 'public_authenticated'`; làm xong **từng cuốn một** (Staging 5B đạt 100% → deploy ngay lên Production 5C) rồi mới sang cuốn kế tiếp | `SJ-B1-02` |
| SJ-C4 | `ebook_series.slug` trên DB | `sejong-korean` (tách riêng khỏi `korean-general` và `topik`) | `SJ-B1-02` |
| SJ-C5 | Chính sách bản quyền (KOGL Type 4 của KSIF) | Ghi rõ nguồn `세종학당재단` (KSIF) trong mô tả bộ sách; không thương mại hóa nội dung gốc; tuân thủ tuyệt đối EB8 (0 nội dung sách vào git) | `SJ-B1-02` |
| SJ-C6 | Độ giống bản in (chủ dự án 2026-12-26) | Bố cục, màu, layout, họ chữ, cỡ chữ đúng bản in, đo từ PDF gốc và so chồng ảnh, dung sai vị trí 1 px ở bề rộng trang 860 px; Bài 1 làm kỹ, các bài sau dùng lại. Leader suy ra từ yêu cầu này: màu chữ in trên nền in giữ đúng bản in ở chế độ sáng, kể cả khi dưới AA | `SJ-B1-02` |
| SJ-C7 | Mã QR nghe (chủ dự án 2026-12-26) | Không vẽ khung QR; đặt nút nghe của track vào đúng chỗ đó, trang câu hỏi nghe không có nút nghe, như bản in (Leader chọn) | `SJ-B1-02` |
| SJ-C8 | Họ chữ của bản in (Leader đo 2026-12-26) | Gmarket Sans (tiêu đề, số lớn), NanumBarunGothic (đề bài, từ vựng, giải thích), NanumSquare (câu bài tập, đoạn đọc); tiếng Việt dùng Source Sans 3 thay Myriad Pro. Ba họ đầu theo giấy phép OFL; thay cho Black Han Sans, Noto Sans KR và Inter đã chọn trước đó. Bảng vai trò, độ đậm và cỡ: `sejong-1-macro-audit.md` | `SJ-B1-02` |
| SJ-C9 | Trạng thái phải kiểm trước khi đóng băng Kit (Leader 2026-12-26, sau review vòng 2) | Ngoài chế độ giống bản in: hiện đủ bản dịch, cỡ chữ 1.3, màn cảm ứng 768 và 360 px, sau khi bấm Kiểm tra với câu sai, và chương thử dài hơn Bài 1. Không chữ nào bị cắt, đè, ra ngoài tờ giấy; mọi ô nhập và nút bấm trúng tâm. Đo bằng `stress_kit.mjs` trong `EBOOK_WORKSPACE/tools` (12 chế độ, 0 lỗi) | `SJ-B1-03` |
| SJ-C10 | Vùng bấm (Leader 2026-12-26, cùng cách với bộ KGIU) | Màn cảm ứng hoặc dưới 640 px: 44 × 44 px, không chồng nhau, được phép giãn hàng. Dùng chuột ở bố cục rộng: tối thiểu 24 px, giữ hình và khoảng cách hàng của bản in | `SJ-B1-03` |
| SJ-C11 | Khoảng cách riêng của từng trang (Chủ dự án hủy 2026-12-26) | Đã bỏ cơ chế sinh CSS tọa độ riêng từng trang (`volumes/sejong/1/styles/layout/pNNN.css`, `fit_layout_hook`) theo chỉ đạo chủ dự án ngày 2026-12-26; toàn bộ cuốn 1 dùng bộ mẫu đáp ứng Kit v1.3 trong `series/sejong/` không chạm Core và không chứa chữ của sách | `SJ-B1-04` |
| SJ-C12 | Ô chữ vuông (Leader 2026-12-26) | Mỗi từ là một ô nhập; số ô vuông vẽ theo `size` khai trong dữ liệu, đúng số ô của bản in, không suy từ đáp án, để giao diện trước khi kiểm không lộ độ dài đáp án | `SJ-B1-04` |

---

## 5. Phân công Agent & Model bắt buộc (Chủ dự án chốt 2026-12-26)

| Hạng mục công việc | Agent / Model bắt buộc | Phạm vi & Lưu ý vận hành |
|---|---|---|
| **Điều phối (Leader) & Deploy từng cuốn** | Phiên điều phối chính | Phân rã Wave, quản lý `books.json` / `track-map.json`, chạy Cổng 5B (Staging) và **deploy ngay từng cuốn lên Production (Cổng 5C)** khi cuốn đó đạt 100% kiểm định + `C10`. |
| **Tầng kiến trúc code, Schema & Core v2** | **Codex** (`gpt-6.3-astra`, effort `high`) **+ Fable 5.2 (có kiểm soát)** | **Fable 5.2 chỉ gọi tối đa 1 lượt gọn cho quyết định kiến trúc cốt lõi** (như thiết kế `series/sejong` Core v2 hoặc mở rộng schema lớn, tránh đốt token); các lượt rà soát/kiểm định kiến trúc, `architecture-guard`, `migrator`, `diff-semantics` và review đối kháng chạy bằng **Codex `gpt-6.3-astra` mức `high`** (không `xhigh`, tối đa 2 vòng). |
| **Phát triển UI / Giao diện / Kit / Component** | **Gemini 4 Neon** (mức `high`) | Dựng giao diện `series/sejong`, `volumes/sejong/*` (`palette.css` WCAG AA Sáng/Tối), các component đặc thù (`syllable-formula`, `phonetic-card`, `han-trace-row`, `concept-map`, `self-check`), tối ưu Mobile 360px / Desktop 1440px và lưới 8px (`grid-ebook.mjs`). |
| **Số hóa dữ liệu PDF (`build.py` + `ui-gaps.md`)** | **Claude Code Opus** | Đọc trực tiếp 100% ảnh trang quét + phụ lục đáp án, viết `unit-XX/build/build.py` (UTF-8 no BOM) và `ui-gaps.md` theo Luật 1–13, tự chạy Cổng 5A (`verify-chapter --strict-warnings`, `strict-schema-guard`). |
| **Review đối kháng độc lập (tối đa 2 vòng)** | **Codex** (`gpt-6.3-astra`, `high`) / đối kháng chéo | Vòng 1 kiểm toán 1 lượt toàn diện kèm `Inspection Log` (`[BLOCKER]` vs `[NIT]`); Vòng 2 chỉ xác minh sửa `[BLOCKER]`. Còn `[BLOCKER]` sau Vòng 2 thì dừng hỏi chủ dự án. **Quy trình bắt buộc (chủ dự án 2026-12-26):** dán nguyên văn `EBOOK_WORKSPACE/briefs/REVIEW-PROTOCOL.md` vào mọi brief review; Vòng 1 gồm toàn bộ phạm vi (dữ liệu, kit, test, mọi trạng thái hiển thị), không dời phần nào sang Vòng 2; `[NIT]` không bao giờ chặn. Thước đo và ngưỡng chốt trước vòng sửa đầu tiên. |

---

## 6. Phân rã Work Packages chi tiết

### Chặng S0 — Nền móng chung toàn Series (`WBS-SJ-FND`)

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-FND-00` | Chốt đầu vào `SJ-C1..C5`, bảng phân công Agent/Model & khung theo dõi | — | S | P0 | Chủ dự án duyệt `SJ-C1..C5` và phân công Agent/Model (mục 4–5) ngày 2026-12-26. | ✅ |
| `WBS-SJ-FND-01` | Khởi tạo `EBOOK_WORKSPACE` ngoài git, giải nén MP3 & chuẩn bị script render | `SJ-FND-00` | M | P0 | Tạo `D:\Work\sejong-ebook\` với `books.json` (theo `books.example.json`), giải nén sạch MP3 của cuốn đang làm + kiểm `ffprobe` (`dur_ms` nguyên dương, 0 lỗi giải mã), script render JPG 200–250 DPI sẵn sàng theo cuốn. `git status` trong `memox-learning` sạch 100%. | ✅ |
| `WBS-SJ-FND-02` | Lập **Style Bible + Cast Table dùng chung toàn Series** (EB15) | `SJ-FND-00` | M | P0 | Đã lập `tools/ebook-art-gen/style-bible-sejong.md` + `manifests/sejong-1.yaml` (23/23 test PASS), sinh & duyệt mắt bằng MuseCloud đủ Cast Master Sheet (7 nhân vật), bìa 5:7 (`79,8 KB`), 4 chân dung cast, 3 linh vật và 25/25 ảnh Pilot Bài 01 (0 chữ, qua `art-check`). | ✅ |
| `WBS-SJ-FND-03` | Dựng lõi **`series/sejong` Series Kit** trong `@memox/ebook-templates` | `SJ-FND-00` | L | P0 | Tạo `packages/ebook-templates/src/series/sejong/` khởi tạo bằng `defineEbookKit` với đủ 5 `strategies` tường minh; hoàn thiện `PageFrame`, `ChapterHeader` (huy hiệu số bài tròn lớn), `SectionHeading` (pill `Part 01/02`, bậc 2 & 3), `GrammarBox` (`의미/형태/예시/정보`), `NoteCallout`, `glossary-box` (`<새 어휘>`), CSS scope sạch; `pnpm --filter @memox/ebook-templates run typecheck/lint/test` xanh 100%, 0% hồi quy `korean-general` & `topik`. **Hiện trạng 2026-12-26:** Kit dựng xong cho Bài 1, zero diff trong `src/core/`, typecheck, lint và test của gói đạt; đang thêm các kiểu khối của Wave 1. | 🔶 |

---

### Chặng S1 — Cuốn 1 (Pilot khóa khung Series): `sejong/1` — 세종학당 한국어 1 (`WBS-SJ-B1`)

*280 trang · 20 bài chính + 4 bài `종합 문제` (24 chương) · 20 file MP3 · Cam san hô `#E85D3B`.*

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-B1-01` | **Macro Audit 280 trang Tập 1** & `track-map.json` | `SJ-FND-01` | M | P0 | Xuất `docs/product/features/ebooks/sejong-1-macro-audit.md` (24 chương, `pageFileOffset=1`, 20/20 track khớp ASR & `checkTrackMap` 0 lỗi, 300 bài / 626 câu chấm được, 40 bài mở, 16 khoảng trống G1–G16, bảng màu đo thật `#F9A13F` + `#774E86`), `track-map.json` và `cast-and-art-inventory.md` ngoài git. | ✅ |
| `WBS-SJ-B1-02` | Dựng Volume **`volumes/sejong/1/`**, bìa 5:7 & khởi tạo DB Staging | `SJ-FND-02`, `SJ-FND-03`, `SJ-B1-01` | M | P0 | `palette.css` Cam san hô đo RGB → WCAG AA (chữ ≥ 4,5:1, UI ≥ 3:1 trên cả Sáng & Tối), đăng ký lazy trong `registry.ts` & `vite.config.ts`, fixture tự viết trên Dev Lab; sinh bìa 5:7 qua `art-check`; chạy `setup-book.mjs` (`--dry-run` → thật) tạo `sejong/1` ở trạng thái `draft` trên Staging với 24 chương + khe track. **Hiện trạng 2026-12-26:** volume `sejong/1`, bảng màu, bìa và fixture đã có trong gói; `setup-book.mjs` trên Staging chưa chạy. | 🔶 |
| `WBS-SJ-B1-03` | **Pilot Bài 01** (`unit-01`) → Nghiệm thu 5A/5B & **Đóng băng `series/sejong` Kit v1** | `SJ-B1-02` | L | P0 | Viết `unit-01/build/build.py` (UTF-8 no BOM) + `ui-gaps.md` (đối soát đáp án 100%, Luật 13); sinh & duyệt Art Bài 01; qua Cổng 5A (`verify-chapter --strict-warnings` = 0 lỗi/0 cảnh báo, `strict-schema-guard` = OK); review đối kháng ≤ 2 vòng (Codex `gpt-6.3-astra` `high`); đẩy Staging + gắn audio → Cổng 5B (`verify-live`, `verify-interactions`, `grid-ebook` 360/1440px Sáng/Tối = 0 lỗi, `compose-compare.py` so trang in). Trước khi phát hành chương có bài nghe: track đã gắn và nghe thử được trên Staging, vì bài nghe vẫn chấm được khi thiếu track (R2-14). Chủ dự án duyệt → đóng băng `series/sejong` Kit v1. **Hiện trạng 2026-12-26:** dữ liệu, bản dịch và ảnh Bài 1 đạt Cổng 5A; review đối kháng đủ 2 vòng, các BLOCKER đã sửa và đo lại (SJ-C6, C9, C10). Chưa chạy: Cổng 5B, nghe thử track trên Staging, chủ dự án duyệt. | 🔶 |
| `WBS-SJ-B1-04` | **Wave 1:** Bài 02–05 + `종합 문제 1` (5 chương) | `SJ-B1-03` | L | P1 | Số hóa song song 3–4 chương/đợt (`build.py` + `ui-gaps.md` + Art) → Cổng 5A → Review đối kháng ≤ 2 vòng → Staging Cổng 5B (`종합 문제 1` bật `after-check`, kiểm C5 chống lộ đáp án 4 chế độ SSR). **Hiện trạng 2026-12-26:** dữ liệu 5 chương đạt `strict-schema-guard` và `verify-chapter --strict-warnings` (tạm bỏ kiểm ảnh); chấm thử 100% đáp án đúng và sai; bản dịch đã soát. Đang làm: ảnh, kit cho Bài 2–5, canh theo bản in. Chưa: review, 5B. | 🔶 |
| `WBS-SJ-B1-05` | **Wave 2:** Bài 06–10 + `종합 문제 2` (6 chương) | `SJ-B1-04` | L | P1 | Quy trình chuẩn như Wave 1; 6/6 chương qua 5A, Review ≤ 2 vòng, C5 và Staging 5B. | ⬜ |
| `WBS-SJ-B1-06` | **Wave 3:** Bài 11–15 + `종합 문제 3` (6 chương) | `SJ-B1-05` | L | P1 | Quy trình chuẩn như Wave 1; 6/6 chương qua 5A, Review ≤ 2 vòng, C5 và Staging 5B. | ⬜ |
| `WBS-SJ-B1-07` | **Wave 4:** Bài 16–20 + `종합 문제 4` (6 chương) | `SJ-B1-06` | L | P1 | Quy trình chuẩn như Wave 1; 6/6 chương qua 5A, Review ≤ 2 vòng, C5 và Staging 5B. | ⬜ |
| `WBS-SJ-B1-08` | **Kiểm live toàn Tập 1, Production Cổng 5C & Đóng sách (`C10`)** | `SJ-B1-07` | M | P0 | 24/24 chương & 20/20 track phát sạch trên Staging (`verify-live` 1440/768/360px = 0 lỗi, 0 ảnh vỡ, 0 tràn ngang); xuất bản lên Production (Cổng 5C: `setup-book` → đẩy 24 chương & audio khi `draft` → `--publish-book`); kiểm sạch `C10` (`reset-progress --check`, `git status` sạch). | ⬜ |

---

### Chặng S2 — Cuốn 2: `sejong/intro` — 세종학당 한국어 입문 (`WBS-SJ-B0`)

*261 trang · Bài dự bị + 12 bài + 3 Thực hành (16 chương) · 201 file MP3 · Kem ấm / Nâu đất `#6D3B23`.*

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-B0-01` | **Macro Audit 261 trang Nhập môn** & `track-map.json` (201 MP3) | `SJ-B1-03` | M | P0 | `docs/product/features/ebooks/sejong-intro-macro-audit.md`: lập bản đồ 16 chương, ánh xạ đủ 201 file MP3 (đo `ffprobe`), danh sách hình khẩu hình & đồ vật cần sinh lại theo EB15 (tuyệt đối không lấy ảnh chụp bản quyền). | ⬜ |
| `WBS-SJ-B0-02` | **3 Component đặc thù Hangul/Phát âm** + Volume **`volumes/sejong/intro/`** & DB Staging | `SJ-B0-01` | L | P0 | Dựng `sejong:syllable-formula` (HTML/SVG công thức ghép âm & biến âm), `sejong:phonetic-card` (khẩu hình + audio), `sejong:han-trace-row` (dãy ô tập viết từ/câu có nét mờ); dựng `volumes/sejong/intro/` (`palette.css` AA Sáng/Tối) + test Zod/migrator/RTL/a11y + `setup-book.mjs` trên Staging. | ⬜ |
| `WBS-SJ-B0-03` | **Pilot Bài dự bị + Bài 01** (Nguyên âm cơ bản) → Cổng 5A/5B | `SJ-B0-02` | L | P0 | Kiểm chứng thực tế cả 3 component mới trên Staging (`grid-ebook` 360/1440px Sáng/Tối = 0 lỗi, `compose-compare.py` so bản in) + Review đối kháng ≤ 2 vòng. | ⬜ |
| `WBS-SJ-B0-04` | **Wave 1:** Bài 02–05 + Thực hành 1 (5 chương) | `SJ-B0-03` | L | P1 | `build.py` + `ui-gaps.md` + Art → Cổng 5A → Review đối kháng ≤ 2 vòng → Staging 5B. | ⬜ |
| `WBS-SJ-B0-05` | **Wave 2:** Bài 06–09 + Thực hành 2 (5 chương) | `SJ-B0-04` | L | P1 | Quy trình chuẩn Wave 1; kiểm chuẩn công thức biến âm & audio từng âm tiết. | ⬜ |
| `WBS-SJ-B0-06` | **Wave 3:** Bài 10–12 + Thực hành 3 (4 chương) | `SJ-B0-05` | L | P1 | Quy trình chuẩn Wave 1; hoàn tất phần `음 절 / 연음` và 2 bài biểu đạt lớp học. | ⬜ |
| `WBS-SJ-B0-07` | **Kiểm live toàn Tập Nhập môn, Production Cổng 5C & Đóng sách (`C10`)** | `SJ-B0-06` | M | P0 | 16/16 chương & 201/201 track kiểm sạch trên Staging → xuất bản Production (Cổng 5C) → `C10`. | ⬜ |

---

### Chặng S3 — Cuốn 3: `sejong/2` — 세종학당 한국어 2 (`WBS-SJ-B2`)

*280 trang · 20 bài chính + 4 `종합 문제` (24 chương) · 20 file MP3 · Xanh dương `#1B98C6`.*

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-B2-01` | Macro Audit 280 trang Tập 2 & `track-map.json` (20 MP3) | `SJ-B1-08` | M | P1 | `sejong-2-macro-audit.md` + `track-map.json` + bổ sung Cast phụ (`Sabina`, `Xiaoyu`, `Mark`) vào Cast Table dùng chung. | ⬜ |
| `WBS-SJ-B2-02` | Dựng Volume `volumes/sejong/2/` (`palette.css` Xanh dương AA) + Bìa + DB Staging | `SJ-B2-01` | S | P1 | Tái dụng 100% `series/sejong` Kit v1; chỉ thêm `palette.css`, `manifest.ts`, bìa 5:7 và chạy `setup-book.mjs` trên Staging. | ⬜ |
| `WBS-SJ-B2-03` | Pilot Bài 01 (`unit-01`) → Cổng 5A/5B | `SJ-B2-02` | M | P1 | Kiểm màu Xanh dương trên `grid-ebook` Sáng/Tối + tái dụng cache `sha256` ảnh Tập 1; Review ≤ 2 vòng. | ⬜ |
| `WBS-SJ-B2-04..07` | 4 Wave (Bài 02–05 + TH1 · Bài 06–10 + TH2 · Bài 11–15 + TH3 · Bài 16–20 + TH4) | `SJ-B2-03` | XL | P1 | Mỗi Wave 5–6 chương: `build.py` + `ui-gaps.md` + Art → Cổng 5A → Review ≤ 2 vòng (có C5 cho `종합 문제`) → Staging 5B. | ⬜ |
| `WBS-SJ-B2-08` | Kiểm live toàn Tập 2, Production Cổng 5C & Đóng sách (`C10`) | `SJ-B2-07` | M | P1 | 24/24 chương & 20/20 track đạt chuẩn trên Staging → Production Cổng 5C → `C10`. | ⬜ |

---

### Chặng S4–S7 — Trung cấp từng cuốn một: `3A` → `3B` → `4A` → `4B` (`WBS-SJ-B3A` .. `B4B`)

*Mỗi cuốn 240 trang chính + 58 trang `[연습문제]` (gộp vào cuối từng bài) · 10 bài + 5 cụm `Part 3` · Hồng sen (`3A/3B`) & Xanh cốm (`4A/4B`).*

| ID | Cuốn & Phạm vi | Phụ thuộc | Cỡ | Priority | Điểm kỹ thuật riêng & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-B3A-01..06` | **Cuốn 4: `sejong/3a`** (Bài 1–10 + `[연습문제]` 3A · 10 MP3) | `SJ-B2-08` | XL | P2 | `B3A-01` Macro Audit (cả 240+58 tr.) → `B3A-02` mở rộng preset Trung cấp (`부가 문법`, phân mục `더 해 보기` từ `[연습문제]`, `palette.css` Hồng sen AA) + DB Staging → `B3A-03` Pilot Bài 01 → `B3A-04..05` 3 Wave (Bài 2–4, 5–7, 8–10 + `Part 3`) + Review ≤ 2 vòng → `B3A-06` Staging 5B → Production 5C & `C10`. | ⬜ |
| `WBS-SJ-B3B-01..05` | **Cuốn 5: `sejong/3b`** (Bài 11–20 + `[연습문제]` 3B · 14 MP3) | `SJ-B3A-06` | L | P2 | Tái dụng 100% preset Trung cấp & `palette.css` Hồng sen của `3A`; Macro Audit → Volume/Bìa/DB → Pilot Bài 11 → 3 Wave (Bài 12–20) + Review ≤ 2 vòng → Staging 5B → Production 5C & `C10`. | ⬜ |
| `WBS-SJ-B4A-01..05` | **Cuốn 6: `sejong/4a`** (Bài 1–10 + `[연습문제]` 4A · 13 MP3) | `SJ-B3B-05` | L | P2 | Macro Audit → thêm `volumes/sejong/4a/` (`palette.css` Xanh cốm `#6B9B3A` AA) + Bìa + DB → Pilot Bài 01 (`grid-ebook` kiểm màu Xanh cốm Sáng/Tối) → 3 Wave (Bài 2–10) + Review ≤ 2 vòng → Staging 5B → Production 5C & `C10`. | ⬜ |
| `WBS-SJ-B4B-01..05` | **Cuốn 7: `sejong/4b`** (Bài 11–20 + `[연습문제]` 4B · 10 MP3) | `SJ-B4A-05` | L | P2 | Tái dụng 100% preset & `palette.css` Xanh cốm của `4A`; Macro Audit → Volume/Bìa/DB → Pilot Bài 11 → 3 Wave (Bài 12–20) + Review ≤ 2 vòng → Staging 5B → Production 5C & `C10`. | ⬜ |

---

### Chặng S8–S11 — Cao cấp từng cuốn một: `5A` → `5B` → `6A` → `6B` (`WBS-SJ-B5A` .. `B6B`)

*Mỗi cuốn 144–146 trang · 10 bài · 10 file MP3 · Tím oải hương (`5A/5B`) & Xanh cổ vịt (`6A/6B`) · Bản in thuần tiếng Hàn → biên dịch VI đầy đủ.*

| ID | Cuốn & Phạm vi | Phụ thuộc | Cỡ | Priority | Điểm kỹ thuật riêng & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-B5A-01..06` | **Cuốn 8: `sejong/5a`** (146 tr. · 10 bài · 10 MP3) | `SJ-B4B-05` | XL | P2 | `B5A-01` Macro Audit + lập từ điển thuật ngữ dịch VI thống nhất cho Cao cấp → `B5A-02` dựng **`sejong:concept-map`** (mindmap tĩnh & điền nhánh) + preset Cao cấp (bật `chart` biểu đồ cột/tròn, `palette.css` Tím oải hương AA) + bổ sung Cast công sở → `B5A-03` Pilot Bài 01 → `B5A-04..05` 3 Wave (Bài 2–10) + dịch VI + Review ≤ 2 vòng → `B5A-06` Staging 5B → Production 5C & `C10`. | ⬜ |
| `WBS-SJ-B5B-01..05` | **Cuốn 9: `sejong/5b`** (145 tr. · 10 bài · 10 MP3 · **có lớp chữ PDF**) | `SJ-B5A-06` | L | P2 | Tận dụng lớp chữ PDF tăng tốc tạo nháp `build.py` (vẫn đối chiếu ảnh trang thật theo `digitization-rules.md` §1.3); tái dụng preset & `palette.css` Tím của `5A`; Pilot → 3 Wave + dịch VI + Review ≤ 2 vòng → 5B/5C & `C10`. | ⬜ |
| `WBS-SJ-B6A-01..05` | **Cuốn 10: `sejong/6a`** (146 tr. · 10 bài · 10 MP3) | `SJ-B5B-05` | L | P2 | Macro Audit → thêm `volumes/sejong/6a/` (`palette.css` Xanh cổ vịt `#2F8A82` AA) + Bìa + DB → Pilot Bài 01 (`grid-ebook` kiểm màu Cổ vịt + `sejong:concept-map` điền nhánh + bảng chọn cặp tính cách) → 3 Wave + dịch VI + Review ≤ 2 vòng → 5B/5C & `C10`. | ⬜ |
| `WBS-SJ-B6B-01..05` | **Cuốn 11: `sejong/6b`** (144 tr. · 10 bài · 10 MP3) | `SJ-B6A-05` | L | P2 | Tái dụng 100% preset & `palette.css` Xanh cổ vịt của `6A`; Macro Audit → Volume/Bìa/DB → Pilot Bài 01 → 3 Wave + dịch VI + Review ≤ 2 vòng → 5B/5C & `C10`. | ⬜ |

---

### Chặng S12 (Đợt 2 · Backlog) — 10 cuốn Sách bài tập `익힘책` (`WBS-SJ-WB`)

*Triển khai từng cuốn một sau khi hoàn tất (hoặc có nhu cầu bổ trợ cho) 11 cuốn Giáo trình chính.*

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & Tiêu chí nghiệm thu (DoD) | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-SJ-WB-01` | Mở rộng Series cho Workbooks (`sejong:self-check` + dấu ngữ điệu `↗ / ↘`) | `SJ-B1-08` | M | P3 | Custom block `sejong:self-check` (tự chấm 3 mức sao + link trỏ sang chương tương ứng của Textbook) + inline ngữ điệu; test RTL/schema/a11y. | ⬜ |
| `WBS-SJ-WB-02..03` | Sơ cấp WB: `sejong/1-wb` (392 tr., 75 MP3) → `sejong/2-wb` (404 tr., 61 MP3) | `SJ-WB-01`, `SJ-B2-08` | XL | P3 | Làm từng cuốn một theo quy trình chuẩn (Macro Audit → Pilot → Wave → Review ≤ 2 vòng → 5B/5C & `C10`). | ⬜ |
| `WBS-SJ-WB-04..07` | Trung cấp WB: `3a-wb` → `3b-wb` → `4a-wb` → `4b-wb` (240–256 tr., 50–53 MP3/cuốn) | `SJ-WB-01`, `SJ-B4B-05` | XL | P3 | Từng cuốn một, tái dùng `palette.css` cấp độ và `sejong:concept-map`. | ⬜ |
| `WBS-SJ-WB-08..11` | Cao cấp WB: `5a-wb` → `5b-wb` → `6a-wb` → `6b-wb` (53 tr./cuốn, **có lớp chữ PDF**, 0 MP3) | `SJ-WB-01`, `SJ-B6B-05` | L | P3 | Nhanh nhờ 53 tr./cuốn có sẵn lớp chữ số; tự biên dịch VI đồng bộ thuật ngữ với bộ 5A–6B. | ⬜ |

---

## 7. Cổng kiểm soát chuẩn cho mỗi cuốn & mỗi Wave

Mọi cuốn và mọi Wave trong WBS này đều đi qua đúng 4 cổng bắt buộc của [`digitization-rules.md`](../product/features/ebooks/digitization-rules.md) (`C1–C10`) và [`tools/ebook-pipeline/README.md`](../../tools/ebook-pipeline/README.md):

1. **Cổng 5A — Cục bộ trên từng chương (không đụng DB/R2):**
   - Sinh 100% từ `unit-XX/build/build.py` (UTF-8 no BOM) + `ui-gaps.md` đối soát 100% đáp án theo Luật 13.
   - `verify-chapter.ts --strict-warnings` → `0 error, 0 warning`; `strict-schema-guard.mjs` → `OK`, `replacedBlocks = []`.
   - `art-check` đạt 100% ảnh mới, không chữ/số/watermark.
2. **Cổng Review đối kháng độc lập (tối đa 2 vòng — không lặp vô tận):**
   - Reviewer chỉ-đọc: **Codex `gpt-6.3-astra` mức `high`** (không dùng `xhigh`).
   - **Vòng 1:** kiểm toán 1 lượt đầy đủ, bắt buộc `Inspection Log` (ảnh scan + đáp án + JSON/VI), chạy lại `C1/C2/C5` (ma trận SSR 4 chế độ chống lộ đáp án cho `종합 문제` & lời thoại `after-check`), phân loại chặt `[BLOCKER]` vs `[NIT]`.
   - **Vòng 2:** chỉ xác minh sửa `[BLOCKER]` Vòng 1 và kiểm hồi quy `[BLOCKER]` mới; còn `[BLOCKER]` sau Vòng 2 → dừng trả về chủ dự án.
3. **Cổng 5B — Staging (`EBOOK_TARGET_PROJECT=<staging-ref>`):**
   - `deploy-chapter.mjs --dry-run` → `deploy-chapter.mjs` → `upload-and-attach-audio.mjs`.
   - `verify-live.mjs` (1440/768/360px, 0 ảnh vỡ, 0 tràn ngang) + `verify-interactions.mjs` (chấm đúng/sai, offline fallback, reset) + `grid-ebook.mjs` (lưới 8px + Sáng/Tối + AA) + `capture-pages.mjs`/`compose-compare.py` so trang in (bắt buộc ở Pilot & các trang có layout mới).
4. **Cổng 5C — Production & Dọn sạch (`C10`):**
   - Chỉ sau khi cả cuốn đạt 100% Cổng 5B trên Staging mới lặp lên Production ở trạng thái `draft` → nạp đủ mọi chương & audio → chạy `--publish-book` ở bước cuối.
   - Chạy `reset-progress.mjs --book N --check` (0 tiến độ bẩn) và kiểm `git status` trong `memox-learning` sạch 100% dữ liệu bản quyền.

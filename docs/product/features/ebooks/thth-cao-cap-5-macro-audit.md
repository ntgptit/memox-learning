# Macro Audit cấu trúc — Giáo trình Tiếng Hàn tổng hợp Cao cấp 5 (`korean-general/book-5`)

> Đầu ra Macro Audit của Tập 5 (`WBS-EBK-V456-01`, cùng quy trình `WBS-EBK-VOL3-01` của Tập 3). Tài liệu chỉ mô tả cấu trúc trang, dạng bài, tư liệu thực tế, hệ màu và khoảng trống schema. Nó không trích văn bản, bài tập, lời thoại, đáp án hay hình của sách (EB8). Bản chi tiết theo từng trang, bảng ghép track và sổ slot ảnh nằm ở thư mục số hoá cục bộ ngoài git (`scratch/ebook-book5/`, mục 11).

## 1. Tổng quan

- **Nguồn:** PDF scan 354 trang ảnh 1095×1497. File ảnh `pNNN.jpg` = trang in + 1 (`p018.jpg` là tr.17).
- **Cách khảo sát (2026-12-17):** mở cả 354 trang trên contact sheet 6 trang/ảnh; nhãn track đọc trên ảnh phóng 2–3× (OCR tiếng Anh của Windows.Media.Ocr) và bằng mắt, đủ 61/61. OCR tiếng Hàn không chạy được trên máy khảo sát; tiêu đề và nhãn tiếng Hàn đọc bằng mắt. Không ngoại suy từ trang mẫu, trừ chỗ ghi "ước tính".

| Phần | Trang in | Số hoá |
|---|---|---|
| Bìa, lời tựa (KO + VI), lời chúc (KO + VI), giới thiệu cấu trúc, mục lục, bảng 교수요목, trang trắng | 0–16 | Không |
| 15 bài, mỗi bài 18 trang | 17–286 | Có |
| Trang ngăn phụ lục | 287 | Không |
| 듣기 대본 | 288–304 | Nguồn lời thoại (`dialogue`, cue) |
| 정답 | 305–329 | Nguồn đáp án |
| 문화 번역 (tiếng Việt) | 330–338 | Nguồn lớp dịch văn hoá |
| 색인 | 339–352 | Đối soát 새 단어 |

| Bài | Chủ đề | Trang in | Track |
|---|---|---|---|
| 01 | 만남과 교류 | 17–34 | CD1 01–04 |
| 02 | 서울 | 35–52 | CD1 05–08 |
| 03 | 현대인의 건강 | 53–70 | CD1 09–12 |
| 04 | 사회와 봉사 | 71–88 | CD1 13–16 |
| 05 | 뉴스와 신문 | 89–106 | CD1 17–20 |
| 06 | 역사 속의 인물 | 107–124 | CD1 21–24 |
| 07 | 속담과 관용표현 | 125–142 | CD1 25–28 |
| 08 | 광고 | 143–160 | CD1 29–33 |
| 09 | 생활의 변화와 주거 | 161–178 | CD2 01–04 |
| 10 | 대중문화 | 179–196 | CD2 05–08 |
| 11 | 관광과 안내 | 197–214 | CD2 09–12 |
| 12 | 산업과 경제 | 215–232 | CD2 13–16 |
| 13 | 한국인의 사고방식 | 233–250 | CD2 17–20 |
| 14 | 한국인의 일생 | 251–268 | CD2 21–24 |
| 15 | 한국 유학 | 269–286 | CD2 25–28 |

Mục lục in Bài 10 ở tr.178; trang mở bài thực là tr.179 (B5-C1).

## 2. Mẫu trang của một bài và `pageKind`

12/15 bài theo mẫu 18 trang giống Trung cấp 3. Bài 09, 14, 15 lệch: 기본 어휘 hai trang, 듣기 hai trang.

| Vị trí | `pageKind` | Thành phần trang | Khối chính |
|---|---|---|---|
| 0 | `chapter-opener` | Ảnh, biểu đồ hoặc tư liệu chủ đề; 2 câu hỏi khởi động; 학습목표 tiếng Việt | `section-heading`, `illustration`, `artifact-card`, biểu đồ (B5-G1) |
| 1 | `vocab` | 2–5 nhóm 주제 어휘 + 확장 어휘, nghĩa Việt | `vocab-grid`, `labeled-diagram` (Bài 09) |
| 2–3 | `grammar` | 3 điểm ngữ pháp (Bài 06: 4), hộp TIPS | `grammar-box`, `example-box`, `page-note` |
| 4–6 | `speaking` | 1 알아봅시다 (2–3 bài) · 2 이야기해 봅시다 (1–4 bài, thường là tranh luận) | `speaking-drill` (`memo-card`, `cue-table`), `exercise-match`, `exercise-fill`, `exercise-table` |
| 7–9 | `listening` | 1 알아봅시다 (3 bài, mỗi bài một track; Bài 08: 4) · 2 들어 봅시다 (3–4 bài, một bài có track, thêm bài thông dịch) | `exercise-choice`, `exercise-set`, `exercise-fill`, `exercise-write` |
| 10–12 | `reading` | 1 (3 bài) · 2 (1–3 bài) | `reading-passage`, `artifact-card`, `exercise-choice`, `exercise-table` |
| 13–15 | `writing` | 1: dịch Việt → Hàn, đọc bảng rồi điền đoạn, đoạn mẫu + ghi chú rồi viết · 2: bảng ý kiến, viết vở, trình bày | `exercise-write` (`translation`, `notebook`), `exercise-fill`, `exercise-table` |
| 16 | `culture` | Câu hỏi suy nghĩ, bài đọc, câu hỏi, thảo luận | `reading-passage`, `exercise-write` |
| 17 | `glossary` | 새 단어 | `glossary-box` |

**Bài 09, 14, 15:** mở bài 0, 기본 어휘 1–2, 기본 문법 3–4, 말하기 5–7, 듣기 8–9, 읽기 10–12, 쓰기 13–15, 문화 16, 새 단어 17.

Không có trang phát âm.

## 3. `coreKit`, `optionalCapabilities` và `custom`

- **`coreKit`:** kế thừa nguyên của Trung cấp 3.
- **`optionalCapabilities` dùng nhiều hơn Trung cấp 3:**
  - biểu đồ dữ liệu (B5-G1), xuất hiện ở 8 trang mở bài và nhiều bài đọc/viết;
  - `LabeledDiagramOverlay` cho bản đồ có chú thích và ảnh có nhãn;
  - `MemoCard` cho drill 말하기 1;
  - các biến thể `artifact-card` mới (mục 5).
- **`custom`:** không cần. Mọi dạng bài biểu diễn được bằng khối lõi, fallback ghi ở mục 8, hoặc mở rộng tương thích ngược.

## 4. Danh mục dạng bài tập theo phần

### 4.1 Số bài đánh số (Qn) theo bài và phần

| Bài | 말하기 | 듣기 | 읽기 | 쓰기 | 문화 | Tổng |
|---|---|---|---|---|---|---|
| 01 | 6 | 7 | 6 | 5 | 3 | 27 |
| 02 | 3 | 7 | 6 | 6 | 3 | 25 |
| 03 | 6 | 7 | 6 | 5 | 3 | 27 |
| 04 | 5 | 6 | 6 | 6 | 3 | 26 |
| 05 | 5 | 7 | 5 | 6 | 3 | 26 |
| 06 | 5 | 6 | 6 | 5 | 3 | 25 |
| 07 | 4 | 7 | 6 | 5 | 3 | 25 |
| 08 | 6 | 7 | 6 | 6 | 3 | 28 |
| 09 | 5 | 7 | 6 | 6 | 3 | 27 |
| 10 | 3 | 7 | 4 | 4 | 3 | 21 |
| 11 | 5 | 7 | 6 | 6 | 3 | 27 |
| 12 | 7 | 7 | 6 | 6 | 3 | 29 |
| 13 | 5 | 6 | 6 | 6 | 3 | 26 |
| 14 | 6 | 7 | 6 | 6 | 3 | 28 |
| 15 | 5 | 7 | 6 | 6 | 3 | 27 |
| **Tổng** | **76** | **102** | **87** | **84** | **45** | **394** |

### 4.2 Dạng bài theo phần

| Phần | Dạng | Khối |
|---|---|---|
| 말하기 1 | drill theo mẫu với gợi ý là ảnh, chân dung, thẻ ghi chú hoặc biểu đồ nhỏ | `speaking-drill` |
| 말하기 1 | bảng + đoạn điền | `exercise-table` + `exercise-fill` |
| 말하기 2 | phân loại ý kiến vào hai phía rồi tranh luận (Bài 04, 05, 08, 09, 14) | `exercise-match` đảo chiều (B5-G3) + `exercise-write` |
| 말하기 2 | sơ đồ tư duy, danh sách câu hỏi, bảng kế hoạch | `cue-table`, `exercise-table` |
| 듣기 1 | đúng/sai 3 câu dưới một track | `exercise-choice` |
| 듣기 1, 2 | nhiều dạng dưới một track (chọn, điền, nối, viết, bảng) | `exercise-set` (bảng: B5-G2) |
| 듣기 2 | nghe lại rồi thông dịch sang tiếng Việt (13 bài) | `exercise-write`, không gắn track |
| 읽기 1 | đọc biểu đồ/bảng rồi đúng/sai | `exercise-choice` + biểu đồ (B5-G1) |
| 읽기 1 | tư liệu thực tế + câu hỏi | `artifact-card` + `exercise-choice` |
| 읽기 1, 2 | bảng tóm tắt theo đoạn | `exercise-table` |
| 읽기 2 | chọn câu khác nội dung + bảng tóm tắt | `exercise-choice` + `exercise-table` |
| 쓰기 1 | dịch Việt → Hàn, nguồn có thể là quảng cáo hay thiệp mời | `exercise-write` `translation` |
| 쓰기 1 | đọc bảng/biểu đồ rồi điền đoạn trên vở | `exercise-fill` |
| 쓰기 1 | 3–4 đoạn mẫu, mỗi đoạn một hộp ghi chú rồi viết | `reading-passage` + `exercise-write` (B5-G7) |
| 쓰기 2 | bảng so sánh/tranh luận, viết vở, trình bày | `exercise-table`, `exercise-write` `notebook` |
| 문화 | câu hỏi, bài đọc, thảo luận | `reading-passage`, `exercise-write` |

### 4.3 Bài không có đáp án gốc

Phụ lục đáp án có: mẫu 말하기 1, câu đóng của 듣기 và 읽기, bản dịch mẫu và đáp án điền của 쓰기 1, đáp án nối/phân loại. Không có đáp án: 말하기 2, các bài khởi động và trình bày của 듣기/읽기, thông dịch, 쓰기 1-Q3 và 쓰기 2, bài sắp thứ tự ở 듣기 2 của Bài 01, các bài ô chọn/khảo sát (B5-G4), câu hỏi 문화. Phần câu mở dưới track chưa kiểm từng bài (B5-C3).

## 5. Tư liệu thực tế cần biến thể `artifact-card` mới

| Biến thể | Cấu trúc | Bài |
|---|---|---|
| `news-article` | tiêu đề, phụ đề, các đoạn, dòng nguồn và ngày | 02, 04, 05 |
| `headline-clipping` | ô tiêu đề báo ngắn | 05, 07 |
| `invitation` | sự kiện, người mời, thời gian, địa điểm | 14 |
| `obituary` | người mất, tang chủ, thời gian, địa điểm | 14 |
| `bio-card` | tên, mốc năm, gạch đầu dòng tiểu sử | 06 |
| `dictionary-entry` | mục từ và nghĩa | 01 |
| `syllabus` | các cặp khoá/giá trị của đề cương môn học | 15 |
| `ad-slogan` | khẩu hiệu và số điện thoại | 08 |

Dùng lại biến thể có sẵn: `web-board`, `qa-post`, `notice`, `flyer`, `job-posting`, `classified-ad`, `memo`.

## 6. Hệ màu ba cụm (lấy mẫu từ ảnh scan)

| Cụm | Dải mở bài | Đầu mục | Nhấn |
|---|---|---|---|
| Bài 01–05 tím lavender | #B8B6DB | #B38DCA | #733FA2, #9070BE |
| Bài 06–10 xanh ngọc | #A4DACD | #8ED0D8 | #6DA9C5, #618BB2 |
| Bài 11–15 xanh lá chanh | #C3E083 | #AFD45C, #A4D246 | #93A925 |
| Phụ lục | 대본 #C3A8D5 · 정답 #AFD8DC · 문화 번역 #ABB5CE | | |

Mọi màu đầu mục là nền sáng: chữ trên đó phải là mực tối (tương phản với #222 từ 5,7 đến 10,4). Chỉ #733FA2 đủ cho chữ trắng (7,1). Mã là màu scan JPEG, sai số khoảng ±6 mỗi kênh, chưa phải token.

**Ghi chú (V456-03, 2026-12-17): số đo lại thay cho bảng trên.** Kit Tập 5 (`packages/ebook-templates/src/volumes/korean-general/book-5/styles/palette.css`) dùng màu đo lại bằng PIL trên trang mở bài và trang 말하기 của cả 15 bài (trung vị vùng): tab tím `#A87AC3`, mòng két `#81CBD4`, nõn chuối `#A6D048`; nền mở bài `#B3B0DF`, `#9BDACF`, `#BFE470`. Số đo lại lệch bảng trên tới 19 đơn vị một kênh nhưng ổn định trên 15 bài, nên là nguồn của token (lý do ở dòng `WBS-EBK-V456-03` của `docs/plans/ebook-book456-wbs.md`). Style bible `tools/ebook-art-gen/style-bible-book-5.md` và test `tools/ebook-art-gen/tests/test_manifest.py` còn giữ số cũ của bảng trên cho việc vẽ ảnh; đó là màu tham chiếu của ảnh minh hoạ, không phải token giao diện.

## 7. Audio và track

- 2 CD, 61 track, tổng 6 033 472 ms (khoảng 100,6 phút). CD1 33 track (Bài 01–08), CD2 28 track (Bài 09–15).
- Mỗi bài 4 track: 듣기 1-Q1, 1-Q2, 1-Q3 và 2-Q2. Bài 08 thêm 1-Q4 (5 track).
- 61 nhãn in ↔ 61 file: không nhãn thiếu file, không file thừa.
- Bài thông dịch (nghe lại) không gắn track thứ hai, vì luật một track một khối (`AUDIO_TRACK_MULTI_BLOCK`).
- Độ dài so với kịch bản: đo Bài 01 và 08, thứ tự dài/ngắn khớp; các bài còn lại chưa đo.

## 8. Khoảng trống schema cho Tập 5

| Mã | Khoảng trống | Mở rộng tối thiểu | Chặn Pilot |
|---|---|---|---|
| B5-G1 | không có khối biểu đồ dữ liệu | kind mới `data-chart` | Không |
| B5-G2 | `exercise-set` không có phần bảng | thêm part `exercise-table` | Không |
| B5-G3 | nối chỉ một đáp án mỗi dòng trái | `items[].multiple` cho `exercise-match` | Không (fallback `exercise-choice` nhiều đáp án) |
| B5-G4 | lựa chọn không chấm | `items[].ungraded` cho `exercise-choice` | Không |
| B5-G5 | guard số khoanh chặn nhãn nội dung | chỉ chặn số khoanh theo sau bởi khoảng trắng | Không |
| B5-G6 | bảng một dòng tiêu đề | `headerRows` có `colSpan` | Không |
| B5-G7 | đề bài viết không giữ xuống dòng | thêm `whitespace-pre-line` khi hiển thị | Không (fallback cặp khối) |

B5-G1 và B5-G4 nối tiếp B3 G10 và B3 G7.

## 9. Trang khó

| Loại | Bài | Cách xử lý |
|---|---|---|
| Chân dung nhân vật lịch sử thật, chính trị gia thật | 06, 12 | không vẽ chân dung; dùng `bio-card` không ảnh |
| Tiền giấy thật | 06 | bỏ ảnh, mô tả bằng bảng |
| Đầu báo, tên miền, thương hiệu thật | 05, 08 | vẽ lại không tên |
| Poster phim truyền hình thật, biển biểu tình | 10 | vẽ cảnh chung |
| Bản đồ | 02, 10, 11, 12 | `labeled-diagram`, nhãn là dữ liệu |
| Truyện tranh có bóng thoại | 07, 10, 13 | bóng thoại trống, chữ đưa ra ngoài |
| Trang mở bài nhiều chữ hoặc biểu đồ | 02–05, 07, 08, 11–13, 15 | biểu đồ (B5-G1), collage thành `artifact-card` |

## 10. Khác Trung cấp 3

| Mặt | Trung cấp 3 | Cao cấp 5 |
|---|---|---|
| Lệch mẫu trang | Bài 05 | Bài 09, 14, 15 |
| Audio | 1 CD, 66 track | 2 CD, 61 track, 4 track mỗi bài (Bài 08: 5) |
| Dạng bài mới | dịch Việt → Hàn, phiếu khảo sát | thông dịch sau khi nghe lại, phân loại ý kiến để tranh luận, viết theo đoạn mẫu |
| Biểu đồ | một số bài | 8/15 trang mở bài và nhiều bài đọc/viết |
| Người thật | ít | Bài 06 gần như toàn bộ; Bài 10, 12 |
| Văn hoá | có bản tiếng Việt ở phụ lục | như vậy |

## 11. Tài liệu ngoài git (EB8)

Thư mục số hoá cục bộ `scratch/ebook-book5/`:

- `macro-audit.md`: bản đồ sách, bảng 15 bài, mẫu trang và chỗ lệch, ghi chú dạng bài từng bài, số Qn, bài không đáp án, danh mục mẫu, tư liệu, bảng màu, trang khó.
- `track-map.json`: 61 track, trường theo `upload-and-attach-audio.mjs` (`file`, `trackKey`, `chapter`, `page`, `pdfFile`, `exercise`, `dur_ms`), thêm kích thước, trang kịch bản và mức tin cậy.
- `schema-gaps.md`: B5-G1…G7, bằng chứng trang, mở rộng tối thiểu, fallback, mục "Vừa schema hiện có".
- `master-slot-registry.md`: slot `b5-*` theo bài, bảng cast đề xuất, slot dùng chung, slot phải bỏ.

## 12. Điểm chưa chắc

1. **B5-C1:** mục lục in sai trang Bài 10. Dùng trang thực.
2. **B5-C2:** đánh số mục 쓰기 1-Q3 của Bài 09 in lặp. Đánh lại theo thứ tự, ghi chú.
3. **B5-C3:** đáp án của câu mở dưới track chưa kiểm từng bài. Mặc định không chấm, trừ khi phụ lục có đáp án.
4. **B5-C4:** độ dài track so với kịch bản mới đo Bài 01 và 08.
5. **B5-C5:** mã màu là màu scan, chưa phải token.
6. **B5-C6:** số slot ảnh là ước tính (khoảng 150–170 minh hoạ, 35 biểu đồ, 40 ảnh phải bỏ).

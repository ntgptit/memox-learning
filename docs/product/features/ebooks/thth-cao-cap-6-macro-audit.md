# Macro Audit cấu trúc — Giáo trình Tiếng Hàn tổng hợp Cao cấp 6 (`korean-general/book-6`)

> Đầu ra Macro Audit Tập 6. Tài liệu chỉ mô tả cấu trúc trang, dạng bài, tư liệu thực tế, hệ màu, audio và khoảng trống schema. Nó không trích văn bản, bài tập, lời thoại, đáp án hay hình của sách (EB8). Bản chi tiết theo từng trang, bảng ghép track, sổ slot ảnh và danh sách khoảng trống nằm ở thư mục số hoá cục bộ ngoài git (`scratch/ebook-book6/`, mục 11).

## 1. Tổng quan

- **Nguồn:** PDF 366 trang xuất từ InDesign, có lớp chữ thật ở mọi trang. Ảnh trang `pNNN.jpg` 1400×1914; file = trang in + 1 (`p018.jpg` là tr.17).
- **Cách khảo sát (2026-12-17):** mở cả 366 trang. 270 trang của 15 bài xem trên contact sheet (khoảng 0,37); phần đầu sách và phụ lục xem ở tỉ lệ 0,16–0,19. Lớp chữ của cả 366 trang trích bằng PyMuPDF để dò nhãn track, nhãn phần, số câu và ranh giới phụ lục, rồi đối chiếu bằng mắt. Không ngoại suy từ trang mẫu.

| Phần | Trang in | Số hoá |
|---|---|---|
| Bìa, trang tên sách, bản quyền, lời tựa và lời chúc (Hàn + Việt), giới thiệu cấu trúc, mục lục, bảng 교수요목 | 0–15 (ảnh `p001` là tr.0) | Không |
| Trang trắng | 16 | — |
| 15 bài × 18 trang | 17–286 | Có |
| Trang bìa phụ lục | 287 | Không |
| Phụ lục 듣기 대본 (xếp theo bài và số bài tập, không ghi số track) | 288–310 | Nguồn `transcriptFallback` |
| Phụ lục 정답 | 311–337 | Nguồn đáp án và `sampleAnswer` |
| Phụ lục 문화 번역 (bản tiếng Việt chính thức của bài đọc 문화) | 338–346 | Bản dịch `vi` của khối văn hoá |
| Phụ lục 색인 (từ Hàn kèm số trang, không có nghĩa Việt) | 347–364 | Chỉ để đối chiếu |
| Bìa sau | 365 | Không |

- **Bài:** 01 가족제도 · 02 과학과 미래 · 03 한국어와 사회 · 04 한국문학 · 05 한국의 문화유산 · 06 국제사회 · 07 현대사회와 스포츠 · 08 정치제도 · 09 생활과 경제 · 10 한국의 역사 · 11 현대의 의학 · 12 인간과 자연 · 13 정보와 통신 · 14 현대사회의 문제 · 15 취업과 직장 생활. Bài NN bắt đầu ở tr. 17 + 18 × (NN − 1).
- **Audio:** hai CD, **60 nhãn track in** (CD1 01–32, CD2 01–28), **59 file**, tổng 120,97 phút. Mỗi bài đúng 4 track, chỉ ở phần 듣기. Thiếu file của CD1 TRACK 32 (mục 7).

## 2. Mẫu trang của một bài và `pageKind`

12/15 bài theo cùng một mẫu 18 trang. Bài 03, 10, 15 lệch (bảng dưới).

| Vị trí | `pageKind` | Thành phần trang | Khối chính |
|---|---|---|---|
| 0 | `chapter-opener` | Ảnh, biểu đồ hoặc bảng chủ đề; 2 câu khởi động; khung 학습 목표 bằng tiếng Việt | `section-heading`, `illustration`, `exercise-table` tĩnh, `page-note` |
| 1 | `vocab` | ▶주제 어휘 + ▶확장 어휘 (Bài 08: 심화 어휘), bảng từ Hàn + nghĩa Việt | `vocab-grid` |
| 2–3 | `grammar` | 4 điểm ngữ pháp, giải thích tiếng Việt, câu ví dụ, mini hội thoại A/B; hộp TIPS ở vài bài | `grammar-box`, `example-box`, `page-note` |
| 4–6 | `speaking` | 1 알아봅시다 (2 bài) · 2 이야기해 봅시다 (1–3 bài) | `speaking-drill`, `artifact-card`, `labeled-diagram`, `exercise-match`, `exercise-fill`, `exercise-table` |
| 7–9 | `listening` | 1 알아봅시다 (3 bài, mỗi bài một track) · 2 들어 봅시다 (3–4 bài; chỉ bài 2 có track; bài cuối là 통역) | `exercise-choice`, `exercise-set`, `exercise-fill`, `exercise-table`, `exercise-write` |
| 10–12 | `reading` | 1 알아봅시다 (3 bài) · 2 읽어 봅시다 (1–3 bài) | `reading-passage`, `artifact-card`, `exercise-choice`, `exercise-order`, `exercise-table` |
| 13–15 | `writing` | 1 알아봅시다: dịch Việt → Hàn 2 đoạn, bảng tư liệu + đoạn điền có hướng dẫn, đoạn mẫu + khung viết kèm chip 활용 · 2 써 봅시다 | `exercise-write` (`translation`, `notebook`), `exercise-table` |
| 16 | `culture` | 3 câu: suy nghĩ (1)(2), bài đọc (1)(2), thảo luận; 12/15 bài không có ảnh | `reading-passage`, `exercise-write` |
| 17 | `glossary` | 새 단어 3 cột (Bài 04: 4 cột) | `glossary-box` |

| Bài | Lệch mẫu |
|---|---|
| 03 | 듣기 1 một trang (vị trí 7), 들어 봅시다 ở vị trí 8–9 |
| 10 | 말하기 1 ba trang (4–6), 이야기해 봅시다 ở 7, 듣기 1 một trang (8), 들어 봅시다 ở 9 |
| 15 | 듣기 hai trang (7–8), 읽기 bốn trang (9–12) |

Không có trang phát âm.

## 3. `coreKit`, `optionalCapabilities` và `custom`

- **`coreKit` (kế thừa nguyên Tập 3):** `PageFrame`, `ChapterHeader`, `SectionHeading` (ô số phần con 1/2), `ExampleFrame`, `DialogueItem`, `VocabChip`, `AnswerLine`, `ItemNumber`, `NoteCallout`, `IllustrationFrame`, khung mục tiêu ở trang mở bài.
- **`optionalCapabilities` dùng nhiều hơn Tập 3:**
  - `CueTable` và bảng ô mở (mọi bài có bảng ghi nhớ, bảng tranh luận);
  - `MatchConnector`;
  - `LabeledDiagramOverlay` (cây quan hệ, bản đồ có chú thích, sơ đồ mạng nhện);
  - nút nghe lại cho bài 통역 (B6-G1);
  - chip 활용 trên khung viết (B6-G2);
  - nhãn ô số đoạn trong bài đọc (B6-G3);
  - các biến thể `artifact-card` mới (mục 5).
- **`custom`:** không cần. Mọi dạng bài biểu diễn bằng khối lõi cộng mở rộng schema tương thích ngược (mục 8).

## 4. Danh mục dạng bài tập theo phần

### 4.1 Số bài đánh số (Qn) theo bài và phần

Đếm từng trang bằng mắt, đối chiếu lớp chữ.

| Bài | 말하기 | 듣기 | 읽기 | 쓰기 | 문화 | Tổng | Track |
|---|---|---|---|---|---|---|---|
| 01 | 3 | 7 | 4 | 4 | 3 | 21 | 4 |
| 02 | 5 | 7 | 4 | 6 | 3 | 25 | 4 |
| 03 | 5 | 7 | 6 | 6 | 3 | 27 | 4 |
| 04 | 5 | 6 | 6 | 4 | 3 | 24 | 4 |
| 05 | 3 | 7 | 5 | 7 | 3 | 25 | 4 |
| 06 | 4 | 6 | 5 | 4 | 3 | 22 | 4 |
| 07 | 4 | 7 | 4 | 4 | 3 | 22 | 4 |
| 08 | 4 | 6 | 4 | 4 | 3 | 21 | 4 (1 thiếu file) |
| 09 | 5 | 7 | 4 | 6 | 3 | 25 | 4 |
| 10 | 5 | 7 | 6 | 6 | 3 | 27 | 4 |
| 11 | 4 | 7 | 4 | 4 | 3 | 22 | 4 |
| 12 | 3 | 7 | 5 | 7 | 3 | 25 | 4 |
| 13 | 4 | 7 | 4 | 4 | 3 | 22 | 4 |
| 14 | 5 | 7 | 4 | 6 | 3 | 25 | 4 |
| 15 | 4 | 7 | 5 | 5 | 3 | 24 | 4 |
| **Tổng** | **63** | **102** | **70** | **77** | **45** | **357** | **60** |

Theo phần con: 말하기 1 = 30, 말하기 2 = 33, 듣기 1 = 45, 듣기 2 = 57, 읽기 1 = 45, 읽기 2 = 25, 쓰기 1 = 45, 쓰기 2 = 32, 문화 = 45. Bài 통역: 15 (mỗi bài một). Ước khoảng 420–480 mục chấm tự động (OX, chọn, nối, xếp thứ tự, điền đóng, ô bảng có đáp án); số chính xác do phiên số hoá từng bài đếm.

### 4.2 Dạng bài theo phần

| Phần | Dạng | Tần suất | Khối |
|---|---|---|---|
| 말하기 1 | Hội thoại mẫu 〈보기〉 + chip 활용 문장 + 3–4 thẻ gợi ý (chữ, hoặc ảnh + gạch đầu dòng) | 30/30 câu | `speaking-drill` (`cuePairs.chips`, `assetId`, `sampleLines`) |
| | Thẻ di tích, hiện vật, tác phẩm có nhãn trường | Bài 04, 05, 10 | `artifact-card` `default` (`fields`) |
| | Sơ đồ quan hệ họ hàng có chân dung | Bài 01 | `labeled-diagram` |
| 말하기 2 | Bảng tranh luận, ưu/nhược, ghi nhớ mở; trình bày | 15/15 | `exercise-table` ô mở, `cue-table` |
| | Sơ đồ mạng nhện / khái niệm + đoạn điền | Bài 06, 07, 08, 11, 15 | `labeled-diagram` / `cue-table` + `exercise-fill` |
| | Nối hoặc phân loại (một mục nhiều đáp án) | Bài 01, 02 | `exercise-match` đảo chiều (mục trái là mục cần xếp) |
| | Khảo sát, checklist, đánh dấu đồng ý / phản đối (không chấm) | Bài 02, 03, 06, 07, 11, 13 | B6-G6 |
| | Xếp thứ tự slide thu nhỏ | Bài 10 | `exercise-order` `tokens[].assetId` |
| 듣기 1 | OX 3 câu (bài 1) | 15/15 | `exercise-choice` |
| | Chọn ×2 (bài 2, 3) | mọi bài | `exercise-choice` |
| 듣기 (1 và 2) | Một track, câu con khác kind (chọn + điền / viết / nối / bảng / vở) | 31 track ở 14 bài | `exercise-set` (D9) |
| | … trong đó có phần bảng điền | 9 track ở 7 bài | B6-G4 |
| 듣기 2 | Tư liệu thảo luận (biểu đồ, mẩu báo, áp phích, ảnh, bản đồ, trang web) | 15/15 | `artifact-card`, `illustration`, biểu đồ (B6-G8) |
| | 통역: nghe lại track bài 2, dịch sang tiếng Việt | 15/15 | B6-G1 |
| 읽기 1 | OX 2–3 câu trên đoạn văn hoặc tư liệu | 15/15 | `reading-passage` + `exercise-choice` |
| | Mẩu báo, thông báo, quảng cáo + chọn | mọi bài | `artifact-card` + `exercise-choice` |
| | Chọn tiêu đề + bảng tóm tắt từng đoạn (dòng đầu in sẵn) | 15/15 (6 bài có nhãn ô số đoạn) | `exercise-choice` + `exercise-table`; nhãn đoạn B6-G3 |
| 읽기 2 | Đoạn xáo: xếp thứ tự, chèn đoạn hoặc câu, thảo luận | 7 bài | `exercise-order`, `exercise-choice`, B6-G3 |
| | Bài luận + chọn + bảng; thảo luận, viết | mọi bài còn lại | `reading-passage` + `exercise-set` (D9 không audio) |
| | Lựa chọn là đồ thị | Bài 09 | `exercise-choice` `options[].assetId` |
| 쓰기 1 | Dịch Việt → Hàn 2 đoạn | 15/15 (30 mục) | `exercise-write` `surface: 'translation'`, `translationSource` |
| | Bảng tư liệu + đoạn điền có hướng dẫn (đầu câu in sẵn, chỗ trống là mệnh đề) | 15/15 | `exercise-table` tĩnh + B6-G5 |
| | Đoạn mẫu + 3–4 khung viết có tiêu đề và chip 활용 | Bài 01–14 | `exercise-write` + B6-G2 |
| | Mẫu đơn xin việc nhiều ô | Bài 15 | `exercise-table` ô mở |
| 쓰기 2 | Bảng ghi nhớ + vở + trình bày | 15/15 | `exercise-table` + `exercise-write` `notebook` |
| | Khung viết có tiêu đề chứa chỗ trống | Bài 07, 09 | B6-G7 |
| 문화 | Suy nghĩ (1)(2), bài đọc + (1)(2), thảo luận | 15/15 | `reading-passage`, `exercise-write` |

### 4.3 Bài không có đáp án gốc

Mỗi chương liệt kê `blockId` của các nhóm sau trong `no-answer.txt`; đối soát không tính chúng là thiếu:

- 말하기 2, trừ vài câu nối / phân loại / đoạn điền có đáp án (Bài 01, 02, 05, 06, 11);
- 듣기 2 bài 1 (tư liệu), bài thảo luận và **bài 통역**;
- câu thảo luận, viết mở của 읽기 2;
- 쓰기 1-Q3 (khung viết), phần lớn 쓰기 2 (trừ Bài 06, 08, 12 có một câu);
- toàn bộ 문화.

Phụ lục 정답 có: hội thoại mẫu của 말하기 1; mọi câu đóng và ô ghi chú của 듣기 1, 듣기 2 bài 2 và 읽기; bản dịch mẫu 쓰기 1-Q1; câu mẫu theo chỗ trống của đoạn điền 쓰기 1-Q2 (không phải đáp án duy nhất, B6-G5).

## 5. Tư liệu thực tế và biến thể `artifact-card`

Biến thể có sẵn: `default`, `id-card`, `business-card`, `blog-post`, `memo`, `letter`, `sms`, `ticket`, `notice`, `profile-form`, `web-board`, `qa-post`, `email`, `flyer`, `recipe-card`, `menu-board`, `receipt`, `bank-form`, `classified-ad`, `job-posting`, `diary`, `movie-card`. `variant` là trường mở, nên biến thể mới là việc của kit, không phải mở rộng schema.

**Dùng lại:** `notice` (thông báo, áp phích: tr.63–64, 118–119, 206, 242), `web-board` (ảnh chụp trang web, bảng có tab: tr.96, 154, 260), `flyer` (quảng cáo sản phẩm, căn hộ: tr.44, 45, 246), `default` với `fields` (thẻ tác phẩm, di tích, hiện vật: tr.75, 77, 95, 183–185), `memo` (khung ghi chú vàng khi cần dạng giấy).

| Biến thể mới đề xuất | Tư liệu | Trang ví dụ |
|---|---|---|
| `news-article` | Mẩu báo có tên báo / ngày / tiêu đề / thân; thẻ tin có ảnh; mẩu báo rách; tiêu đề báo ghép với bài | tr.27, 39, 61, 80, 100, 167, 188, 261 |
| `survey-form` | Phiếu khảo sát có câu hỏi đánh số và lựa chọn hoặc ô chọn | tr.103, 113, 131, 203 |
| `resume-form` (tuỳ chọn) | Mẫu đơn xin việc nhiều ô gộp, nếu không dùng `exercise-table` | tr.283 |

Không làm thành thẻ: bảng niên biểu, bảng tuyển sinh, bảng xếp hạng → `exercise-table` tĩnh hoặc `cue-table`.

## 6. Hệ màu ba cụm (lấy mẫu từ ảnh trang)

Màu đo bằng PIL trên nền khung mở bài, tab tên phần ở trang 말하기 và băng đầu trang phụ lục (ảnh 1400 px, lượng tử bậc 6). Tỉ lệ theo công thức WCAG 2.x.

| Màu in | Chữ trắng | Chữ `#1A1A1A` | Sắc đậm nhất cùng hue cho chữ trắng |
|---|---|---|---|
| Tím, tab `#A988BF` | 3,02:1 | 5,77:1 | `#9065AC`, 4,52:1 |
| Tím, nền mở bài `#AEB4D8` | 2,03:1 | 8,55:1 | `#6671B5`, 4,57:1 |
| Mòng két, tab `#79C5D3` | 1,96:1 | 8,90:1 | `#2F8190`, 4,50:1 |
| Mòng két, nền mở bài `#96D2D2` | 1,69:1 | 10,32:1 | `#378181`, 4,55:1 |
| Nõn chuối, tab `#B0CB60` | 1,82:1 | 9,58:1 | `#687D29`, 4,61:1 |
| Nõn chuối, nền mở bài `#C6DE84` | 1,48:1 | 11,75:1 | `#667E22`, 4,59:1 |
| Thanh phần con `#B3C1CA` | 1,84:1 | 9,45:1 | `#617A8B`, 4,50:1 |

Sách in chữ đen trên tab màu (đạt AA ở cả ba cụm), chữ trắng trên thanh phần con (không đạt). Kit chọn chữ tối trên màu in, hoặc sắc đậm ở cột cuối cho chữ trắng.

| Cụm (`chapterAccent`) | Bài | Nền mở bài | Tab tên phần | Nền trang 문화 |
|---|---|---|---|---|
| Tím oải hương (`primary`) | 01–05 | `#AEB4D8` | `#A988BF` | `#F0F0F6` |
| Xanh mòng két (`secondary`) | 06–10 | `#96D2D2` | `#79C5D3` | `#F0F6F6` |
| Xanh nõn chuối (`tertiary`) | 11–15 | `#C6DE84` | `#B0CB60` | `#F6F6EA` |

| Token vai trò | Giá trị in |
|---|---|
| Thanh phần con (1 알아봅시다 …) | `#B3C1CA` |
| Dải đầu trang | `#D2D2D2` |
| Nền hộp ví dụ | `#EDEEF0` |
| Đầu trang phụ lục nghe | `#BAA2CC` |
| Đầu trang phụ lục đáp án | `#A2D2DE` |
| Đầu trang phụ lục văn hoá | `#9CAECC` |
| Đầu trang chỉ mục | `#C6D88A` |

## 7. Audio và track

| Bài | Track | Bài | Track | Bài | Track |
|---|---|---|---|---|---|
| 01 | CD1 01–04 | 06 | CD1 21–24 | 11 | CD2 09–12 |
| 02 | CD1 05–08 | 07 | CD1 25–28 | 12 | CD2 13–16 |
| 03 | CD1 09–12 | 08 | CD1 29–32 | 13 | CD2 17–20 |
| 04 | CD1 13–16 | 09 | CD2 01–04 | 14 | CD2 21–24 |
| 05 | CD1 17–20 | 10 | CD2 05–08 | 15 | CD2 25–28 |

- **Khoá và nhãn:** `trackKey` = `cd1-track-NN` / `cd2-track-NN`, nhãn `CD1 TRACK NN` / `CD2 TRACK NN`.
- **Vị trí track:** 듣기 1 알아봅시다 bài 1 (OX), 2, 3 và 들어 봅시다 bài 2. Không track nào ngoài phần 듣기.
- **Ghép:** cả 60 nhãn có trong lớp chữ và đã xác nhận bằng mắt; 59/59 file ghép theo thứ tự, kiểm chéo bằng tỉ lệ âm tiết lời thoại phụ lục / thời lượng (bài OX 2,3–3,7 âm tiết/giây vì có khoảng lặng; bài khác 3,7–5,0). Không file thừa.
- **Thiếu:** CD1 TRACK 32 (Bài 08, 들어 봅시다 bài 2, tr.152). Sách in nhãn, phụ lục có lời thoại, nhưng bộ audio không có file dùng được. Bài 통역 kế tiếp của Bài 08 cũng phụ thuộc track này.
- **Bài 통역** không có nhãn track riêng; dùng lại track bài 2 cùng phần (B6-G1).
- **Bảng ghép từng track:** `track-map.json`, ngoài git (`file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms`, kích thước, bitrate, mức tin cậy).

## 8. Khoảng trống schema

Các gap Tập 3 đã có trong schema (bề mặt `translation`, segment `choice`, `groups`, `assetIds`, `email`/`letter-pad`, `exercise-set`) dùng được nguyên cho Tập 6.

| # | Khoảng trống | Trang ví dụ | Đề xuất trường | Chặn Pilot Bài 01 |
|---|---|---|---|---|
| B6-G1 | **통역:** nghe lại track của bài 2 rồi dịch sang tiếng Việt. Gắn lại track vào khối thứ hai vi phạm luật một track một khối; không có trường cho ngôn ngữ trả lời | Câu cuối 들어 봅시다 cả 15 bài (tr.26, 44, 62 …) | `exercise-write.replayOf: { blockId }` (nút nghe lại bằng cue của khối đích, verifier không đếm là khối mang track) + `responseLanguage: 'vi'` | **Có** |
| B6-G2 | **Chip 활용 trên khung viết:** `items[].hint` không được vẽ | 쓰기 1-Q3 Bài 01–14 (tr.31, 49, 67 …) | `exercise-write.items[].cueChips?: string[]` | **Có** |
| B6-G3 | **Nhãn ô số đoạn** trong bài đọc (bảng tóm tắt theo đoạn, xếp thứ tự, chèn đoạn) | tr.28, 29, 46, 47, 136, 137, 173, 208, 209, 244, 245, 262, 263 | `reading-passage.paragraphs[].marker?: string` | **Có** |
| B6-G4 | **`exercise-set` thiếu phần bảng:** một track gồm bảng điền + câu chọn | 9 track: tr.26, 97, 98, 134, 168, 170, 206, 222, 260 | part `exercise-table` trong `exercise-set` (cần `minTemplateVersion`) | Mềm: tạm dùng phần `exercise-fill`, mỗi hàng một item |
| B6-G5 | **Chỗ trống mở có câu mẫu:** đoạn điền có hướng dẫn, đáp án là câu mẫu | 쓰기 1-Q2 cả 15 bài | blank `{ sampleAnswer, graded: false }`; grading trả `ungraded` | Mềm: tạm dùng `exercise-write`, mỗi chỗ trống một item có `prompt` + `sampleAnswer` |
| B6-G6 | **Lựa chọn / ô đánh dấu không chấm** (khảo sát, checklist, đồng ý / phản đối) | tr.41, 59, 68, 113, 131, 176, 203, 239 | `exercise-choice.poll?: true` (bỏ `correctOptionIds`); ô `check` của bảng để sau | Không |
| B6-G7 | **Tiêu đề khung viết có chỗ trống** | tr.139, 176 | `exercise-write.items[].titleBlank?` | Không |
| B6-G8 | **Biểu đồ** (G10 Tập 3 vẫn mở) | khoảng 16: trang mở bài 01, 09, 11, 13, 14; 듣기 và 읽기 Bài 01, 06, 07, 09, 11, 12 | theo quyết định G10 Tập 3 (khối dữ liệu) | Mềm: tạm `illustration` không chữ + `exercise-table` tĩnh |

**Vừa schema hiện có:** hội thoại mẫu + chip + thẻ gợi ý (`speaking-drill`); nối một mục nhiều đáp án bằng cách đảo chiều `exercise-match`; OX, chọn một, chọn nhiều (`exercise-choice`); một track câu con khác kind không có bảng (`exercise-set`, 22 track); bảng điền có track một kind (`exercise-table` + `audioCue`); dịch Việt → Hàn (`surface: 'translation'`); xếp thứ tự đoạn, sự kiện, slide (`exercise-order`, `tokens[].assetId`); lựa chọn là tranh hoặc đồ thị (`options[].assetId`); quốc kỳ (`flagCode`); bảng mở (`exercise-table` ô không đáp án); cây quan hệ, bản đồ có chú thích (`labeled-diagram`); thơ có chú thích khổ (`reading-passage` + `cue-table`); track thiếu file (`transcriptFallback`). Biến thể `artifact-card` (mục 5) không phải khoảng trống schema.

## 9. Trang khó

| Trang in | Vì sao |
|---|---|
| 22 | Hai cây quan hệ họ hàng có chân dung (25 mảnh ảnh) |
| 40, 112, 143, 150, 152, 251 | Ảnh người thật (nhà phát minh, chính trị gia, lãnh đạo nhà nước, ảnh thời sự): nhân vật chung, không giống người thật |
| 59 | Logo thương hiệu thật: biển hiệu giả định |
| 71, 77, 215 | Bìa sách thật: bìa giả định không chữ |
| 75–76, 81–85 | Thơ, truyện có bản quyền; hai bài thơ đặt cạnh; chú thích khổ |
| 96 | Ảnh chụp trang web, chữ raster |
| 116 | Lưới 20 quốc kỳ (`flagCode`) |
| 152 | Track thiếu file (CD1 TRACK 32) |
| 154 | Bảng có tab kiểu trang web |
| 173 | Lựa chọn là đồ thị |
| 183–186 | 8 thẻ di tích, hiện vật có ảnh; 5 slide thu nhỏ chữ raster để xếp thứ tự |
| 206 | Hai áp phích chữ raster |
| 221 | Bản đồ lớn có mặt bằng nhà theo vùng, nhiều chú thích |
| 233 | Ảnh ghép 57 mảnh, tiêu đề báo dạng vector |
| 260 | Trang web có thanh cuộn |
| 276–281 | Bài 15 lệch mẫu (듣기 2 trang, 읽기 4 trang) |
| 283 | Mẫu đơn xin việc nhiều ô gộp |

## 10. Khác Trung cấp 3

| Mặt | Trung cấp 3 | Cao cấp 6 |
|---|---|---|
| Nguồn | Scan ảnh, OCR | PDF có lớp chữ thật: lấy chữ từ PDF, không OCR (mục 10.1) |
| Trang mỗi bài | 18; Bài 05 lệch | 18; Bài 03, 10, 15 lệch |
| Audio | 1 CD, 66 track, 4–5 track mỗi bài | 2 CD, 60 nhãn / 59 file, đúng 4 track mỗi bài; 1 track thiếu file |
| 듣기 2 | Tư liệu + câu có track + thảo luận | Thêm bài 통역 nghe lại rồi dịch sang tiếng Việt ở mọi bài |
| 읽기 | Tư liệu ngắn, (n) đoạn × ①② | Bài báo, bài luận, đoạn đánh số, xếp thứ tự đoạn, chèn đoạn, bảng tóm tắt từng đoạn |
| 쓰기 | Dịch, đoạn điền ngắn, bảng ghi chú + vở | Dịch 2 đoạn dài, đoạn điền có chỗ trống là mệnh đề, khung viết kèm chip ngữ pháp, mẫu đơn |
| Tư liệu | Diễn đàn, đơn ngân hàng, thực đơn, công thức | Mẩu báo, phiếu khảo sát, trang web, áp phích, biểu đồ, bản đồ, thẻ di tích |
| Ảnh | Ảnh chụp hầu hết các phần | Ảnh thời sự, lịch sử, người thật nhiều hơn; văn hoá ít ảnh; khoảng 270 slot (khoảng 70 tái dùng, khoảng 200 mới) |

### 10.1 Lớp chữ PDF

- Chữ Hàn, chữ Việt có dấu, Latin, số trích đúng (font map đúng; không ký tự thay thế trên 366 trang).
- Số trong ô vuông ra dấu kết hợp đứng một mình U+20DE–U+20E3 (1–6) ở trang bài và ký tự vùng riêng U+E16A–U+E16E (1–5) ở phụ lục đáp án: phải đổi thành nhãn số khi trích.
- Thứ tự dòng đúng trong mỗi khung chữ; nhãn phần nằm cuối văn bản trang; bảng ra từng ô một dòng; biểu đồ ra chuỗi số rời; số câu có lúc là ảnh; xuống dòng cứng giữa từ phải nối lại.
- Chữ raster chỉ ở vài ảnh chụp trang web, slide, áp phích, biểu ngữ trong ảnh.
- Ảnh nhúng trích được, nhưng mọi ảnh vẫn vẽ lại (không dùng ảnh trích).

## 11. Tài liệu ngoài git (EB8)

Thư mục số hoá cục bộ `scratch/ebook-book6/`:

- `macro-audit.md`: bảng từng bài (trang, track, trang phụ lục nghe, đáp án, văn hoá), ghi chú dạng bài từng trang, đếm Qn theo phần con, danh sách không đáp án, danh mục dạng bài, realia, bảng màu, trang khó, kiểm lớp chữ PDF.
- `track-map.json`: 60 nhãn, 59 file, trường theo `upload-and-attach-audio.mjs` (`file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms`), thêm kích thước, bitrate, tần số mẫu, số âm tiết lời thoại phụ lục, mức tin cậy; mục thiếu file đánh dấu `missing`.
- `schema-gaps.md`: B6-G1 … B6-G8 với trang bằng chứng, lý do, mở rộng nhỏ nhất, phương án tạm; mục "Vừa schema hiện có".
- `master-slot-registry.md`: tái dùng slot Tập 1–3, tiền tố `b6-*` và bài sở hữu, nhân vật có tên, luật giới tính và người thật.

## 12. Điểm chưa chắc

1. **CD1 TRACK 32** không có file. Mặc định: số hoá bài đó không `audioCue`, hiện lời thoại phụ lục; bài 통역 kế tiếp dùng lời thoại. Nguồn audio thay thế hỏi lại sau Pilot.
2. Giới tính của ba tên Hàn trung tính trong hội thoại mẫu chưa chắc (sách không có ảnh nhân vật); mặc định ghi ở sổ slot.
3. Đáp án đoạn điền 쓰기 1-Q2 là câu mẫu; mặc định không chấm khớp chữ (B6-G5 phương án tạm).
4. Ranh giới phụ lục ở trang dùng chung 2–3 bài: đọc từ băng tên bài tới băng kế tiếp.
5. Số mục chấm tự động (420–480), số biểu đồ (khoảng 16) và số slot ảnh (khoảng 270) là ước lượng.
6. Hai chỗ phụ lục đánh số bài khác sách (phụ lục nghe Bài 04, đáp án 쓰기 2 Bài 12): ghép theo số in trong bài.
7. Trang ví dụ của tư liệu ở mục 5 và mục 8 có thể lệch ±1 trang trong cùng phần.

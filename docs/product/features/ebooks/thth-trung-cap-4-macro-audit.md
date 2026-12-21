# Macro Audit cấu trúc — Giáo trình Tiếng Hàn tổng hợp Trung cấp 4 (`korean-general/book-4`)

> Đầu ra Macro Audit của Tập 4 (cùng quy trình `WBS-EBK-VOL3-01` của Tập 3). Tài liệu chỉ mô tả cấu trúc trang, dạng bài, tư liệu thực tế, hệ màu và khoảng trống schema. Nó không trích văn bản, bài tập, lời thoại, đáp án hay hình của sách (EB8). Bản chi tiết theo từng trang, bảng ghép track, sổ slot ảnh và danh sách khoảng trống schema nằm ở thư mục số hoá cục bộ ngoài git (`scratch/ebook-book4/`, mục 11).

## 1. Tổng quan

- **Nguồn:** PDF scan 338 trang ảnh 1095×1497. File ảnh `pNNN.jpg` = trang in + 1 (`p019.jpg` là tr.18).
- **Cách khảo sát (2026-12-17):** mở cả 338 trang. Mỗi trang của 15 bài xem trên contact sheet tỉ lệ 0,5; phần đầu sách và phụ lục xem trên contact sheet và ở cỡ thật cho các trang đáp án cần đối chiếu. Cả 338 trang chạy OCR tiếng Hàn (Windows.Media.Ocr) để dò nhãn track, tiêu đề bài trong phụ lục và tên người nói. Không ngoại suy từ trang mẫu (bài học của sổ lỗi `2026-12-17-ebook-book3-plan-survey-from-samples`).

| Phần | Trang in | Số hoá |
|---|---|---|
| Bìa, lời giới thiệu tác giả, lời phát hành và lời chúc (Hàn, Việt), lời nói đầu | 0–8 (ảnh `p001` là tr.0) | Không |
| Giới thiệu cấu trúc giáo trình | 9–11 | Không |
| Mục lục, bảng "Các bài của giáo trình" | 12–15 | Không |
| Trang trắng | 16 | — |
| 15 bài × 18 trang | 17–286 | Có |
| Trang bìa phụ lục | 287 | Không |
| Phụ lục: Nội dung phần nghe (xếp theo bài và số bài tập, không ghi số track) | 288–302 | Nguồn `transcriptFallback` |
| Phụ lục: Đáp án | 303–316 | Nguồn đáp án và `sampleAnswer` |
| Phụ lục: Văn hoá (bản tiếng Việt chính thức của bài đọc 문화) | 317–323 | Bản dịch `vi` của khối văn hoá (như B3-C3) |
| Phụ lục: Bảng từ mới (từ Hàn kèm số trang, không có nghĩa Việt) | 324–336 | Chỉ để đối chiếu |
| Bìa sau | 337 | Không |

Khác Tập 3, phụ lục không có trang trắng xen giữa: phần nghe hết ở tr.302 thì đáp án bắt đầu ở tr.303.

- **Audio:** **hai CD, 64 track** (CD1 35 track, CD2 29 track), tổng 89,54 phút, 128 kbps, 44,1 kHz. Sách in nhãn "TRACK NN" cạnh biểu tượng CD; số track đánh lại từ 01 ở CD2. CD1 phủ Bài 01–08, CD2 phủ Bài 09–15. Mọi track nằm trong phần 듣기, mỗi bài 4–5 track, khớp 64/64 với 64 file MP3 theo đúng thứ tự (mục 7).

## 2. Mẫu trang của một bài và `pageKind`

12/15 bài theo cùng một mẫu 18 trang, giống Tập 3. Bài 07, 09, 10 lệch: 기본 어휘 hai trang, 듣기 hai trang.

| Vị trí | `pageKind` | Thành phần trang | Khối chính |
|---|---|---|---|
| 0 | `chapter-opener` | Ảnh, tư liệu hoặc biểu đồ chủ đề, 2 câu hỏi khởi động, khung 학습목표 bằng tiếng Việt | `section-heading`, `illustration`, `page-note` (mục tiêu ở lớp dịch) |
| 1 | `vocab` | 2–5 nhóm từ, mỗi từ có nghĩa Việt; Bài 07 có thư viện 9 ảnh | `vocab-grid`, `vocab-strip`, `illustration-gallery` |
| 2–3 | `grammar` | 3–4 điểm ngữ pháp, giải thích tiếng Việt, câu ví dụ, mini hội thoại; có hộp TIPS và bảng chia | `grammar-box`, `example-box`, `dialogue`, `page-note`, `cue-table` (tĩnh) |
| 4–6 | `speaking` | 1 알아봅시다 (3 bài) · 2 이야기해 봅시다 (2 bài) | `exercise-fill`, `exercise-match`, `exercise-set` (nối ba cột), `dialogue`, `speaking-drill` (`memo-card`, `cue-table`) |
| 7–9 | `listening` | 1 알아봅시다 (3–4 bài, mỗi bài một track) · 2 들어 봅시다 (3 bài, bài 2 có track) | `exercise-choice` (OX, một và nhiều lựa chọn, `groups`), `exercise-fill` (kể cả ô chọn trong câu), `exercise-set`, `exercise-table`, `exercise-write` |
| 10–12 | `reading` | 1 알아봅시다 (3 bài) · 2 읽어 봅시다 (3 bài), cả 15 bài | `reading-passage`, `artifact-card`, `exercise-choice`, `exercise-set`, `exercise-write`, `exercise-table` |
| 13–15 | `writing` | 1 알아봅시다: dịch Việt → Hàn, đọc bảng rồi điền đoạn văn trên thẻ có tiêu đề, bảng ghi chú rồi viết vở · 2 써 봅시다: viết và nói tự do | `exercise-write` (`translation`, `notebook`), `cue-table`, `exercise-table`, `exercise-fill` |
| 16 | `culture` | Câu hỏi suy nghĩ, bài đọc kèm 1–2 ảnh hoặc tranh, câu hỏi, thảo luận | `reading-passage`, `illustration-gallery`, `exercise-write` |
| 17 | `glossary` | 새 단어 (3 cột; Bài 10, 13 có 4 cột) | `glossary-box` |

**Bài 07** (tr.125–142): mở bài 125, 기본 어휘 126–127, 기본 문법 128–129, 말하기 130–132, 듣기 133–134, 읽기 135–137, 쓰기 138–140, 문화 141, 새 단어 142.
**Bài 09** (tr.161–178): mở bài 161, 기본 어휘 162–163, 기본 문법 164–165, 말하기 166–168, 듣기 169–170, 읽기 171–173, 쓰기 174–176, 문화 177, 새 단어 178.
**Bài 10** (tr.179–196): mở bài 179, 기본 어휘 180–181, 기본 문법 182–183, 말하기 184–186, 듣기 187–188, 읽기 189–191, 쓰기 192–194, 문화 195, 새 단어 196.

Không có trang phát âm.

## 3. `coreKit`, `optionalCapabilities` và `custom`

- **`coreKit` (kế thừa nguyên Tập 3):** `PageFrame`, `ChapterHeader`, `SectionHeading` (ô số phần con 1/2 mang màu cụm), `ExampleFrame`, `DialogueItem`, `VocabChip`, `AnswerLine`, `ItemNumber`, `NoteCallout`, `IllustrationFrame`, khung mục tiêu ở trang mở bài.
- **`optionalCapabilities` dùng nhiều:**
  - `CueTable` (mọi bài có bảng ghi chú và bảng kế hoạch);
  - `MatchConnector` (nối chấm, nối ba cột);
  - `LabeledDiagramOverlay` (sơ đồ Venn, tranh nhà có chú thích, bảng biểu tượng);
  - `WordBank`;
  - ô chọn trong câu (segment `choice`);
  - biến thể `artifact-card` của Tập 3 và ba biến thể mới (mục 5).
- **`custom`:** không có loại riêng của Tập 4. Mọi dạng bài biểu diễn được bằng khối lõi hiện có, hoặc bằng phương án tạm trong khi chờ mở rộng tương thích ngược (mục 8). Verifier chương từ chối khối `custom`.

## 4. Danh mục dạng bài tập theo phần

### 4.1 Số bài đánh số (Qn) theo bài và phần

Đếm theo số bài in (1, 2, 3…) trong từng phần; câu con (1)(2) không đếm riêng.

| Bài | 말하기 | 듣기 | 읽기 | 쓰기 | 문화 | Tổng | Track |
|---|---|---|---|---|---|---|---|
| 01 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 02 | 5 | 6 | 6 | 7 | 3 | 27 | 4 |
| 03 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 04 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 05 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 06 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 07 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 08 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 09 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 10 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 11 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 12 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 13 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 14 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 15 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| **Σ** | **75** | **94** | **90** | **91** | **45** | **395** | **64** |

듣기 có 7 bài ở các bài có 4 câu nghe trong 1 알아봅시다 (Bài 01, 04, 07, 15). 쓰기 có 7 bài chỉ ở Bài 02. Số mục chấm tự động ước tính 200–220 (theo dạng bài, chưa đếm từng mục).

### 4.2 Dạng bài theo phần

| Phần | Dạng | Ghi chú |
|---|---|---|
| 말하기 1 | Q1/Q2: điền hội thoại theo tranh hoặc gợi ý (câu B, có khi cả A và B); nối chấm 〈보기〉+4 rồi luyện (Bài 04, 07, 15); **nối chuỗi ba cột** (Bài 07, 09, 14); bảng luyện theo cột ngữ pháp (Bài 05, 06); nói tiếp sức ba người (Bài 04); suy luận A sự kiện → B gợi ý (Bài 10); cặp gợi ý không chỗ trống (Bài 11); từ gợi ý → người học tự chọn từ rồi viết câu (Bài 08); dòng lập luận "•" rồi "→" (Bài 13) · Q3: mẫu + thẻ ghi chú + bảng gợi ý (1)(2), cả 15 bài | Nối ba cột: `exercise-set` hai phần nối, như G4 Tập 3. Thẻ ghi chú hai tầng tiêu đề hàng ở Bài 10: B4-G3 |
| 말하기 2 | Q1: thảo luận theo ảnh, chip từ (có ô "기타"), biểu đồ tròn (Bài 09) · Q2: bảng kế hoạch 〈보기〉/(1)/(2) + mẫu | Bảng có nhóm hàng ở Bài 11, 13, 15: B4-G3 |
| 듣기 1 | Q1 OX3 (14 bài; Bài 13 là ngân hàng từ 3 thuật ngữ) · Q2–Q4: (n) đoạn × ①② OX (Bài 03, 14), **ô chọn nhị phân trong câu** 3 câu × ①② (Bài 05, 06, 12), một khối chọn gồm OX + chọn, câu hỏi hỗn hợp một track | Hỗn hợp một track: `exercise-set` (28 track, mục 7) |
| 듣기 2 | Q1: bảng hai cột "tôi / bạn", ảnh, mẩu báo có biểu đồ, thảo luận · Q2 (có track): điền câu có khung ①②, chọn, chọn nhiều, ngân hàng từ, bảng 4 hàng có chỗ trống (Bài 08) · Q3: vở, bảng hai hàng, bảng ý kiến 찬성/반대 (Bài 11, 13), phiếu tự kiểm (Bài 10) | Bảng trong bài có track: B4-G4; ô đánh dấu không chấm: B4-G2 |
| 읽기 1 | Q1: đoạn OX2 hoặc (n) đoạn × ①② OX (9 bài; có ảnh hoặc áp phích ở Bài 05, 10) · Q2–Q3: tư liệu thực tế + chọn; đoạn có chỗ trống ①; **phân loại nhiều đáp án** 4 ảnh × 9 đặc điểm (Bài 06); ba tin tuyển dụng mỗi tin ba lựa chọn (Bài 05); mỗi mục có ảnh riêng (Bài 12) | Phân loại: `exercise-choice` chọn nhiều, ảnh ở mục |
| 읽기 2 | Q1: thảo luận theo ảnh, tranh, chip, sơ đồ Venn (Bài 02), khung định nghĩa (Bài 08), bảng phân loại ba cột (Bài 14) · Q2: đoạn dài + câu hỏi hỗn hợp, có bảng tóm tắt (Bài 02, 05, 06) · Q3: thảo luận, viết tiếp | Bảng tóm tắt trong câu hỗn hợp: B4-G4 (không track, tách khối được) |
| 쓰기 1 | Q1 dịch Việt → Hàn A, B (cả 15 bài) · Q2 bảng thông tin + điền đoạn văn trên thẻ có tiêu đề (khoảng 8–12 chỗ trống) · Q3 bảng ghi chú + vở | `translationSource` (G1 Tập 3) |
| 쓰기 2 | ※ dòng chủ đề; Q1 câu hỏi gợi ý, bảng hai cột, danh sách đánh dấu (Bài 01, 10), bảng biểu tượng (Bài 14); Q2 vở hoặc giấy kẻ có 4 mục (Bài 12); Q3 so sánh, chọn bài hay, nói nhóm | Danh sách đánh dấu: B4-G2 |
| 문화 | Câu hỏi suy nghĩ (1)(2), bài đọc + 1–2 ảnh hoặc tranh, câu hỏi (1)(2), thảo luận; Bài 11, 13 có biểu đồ | Bản Việt chính thức ở phụ lục |

### 4.3 Bài không có đáp án gốc

Mỗi bài có các nhóm sau. Bước đối soát phụ lục không tính chúng là thiếu, và mỗi chương liệt kê `blockId` của chúng trong `no-answer.txt`:

- 말하기 1-Q3 (thẻ ghi chú và bảng gợi ý) và toàn bộ 말하기 2;
- 듣기 2-Q1 và 2-Q3;
- 읽기 2-Q1 và 2-Q3;
- 쓰기 1-Q3 (bảng ghi chú và vở) và toàn bộ 쓰기 2;
- toàn bộ 문화.

Phụ lục đáp án có: hội thoại mẫu của 말하기 1-Q1 và 1-Q2 (kể cả mã nối ba cột), mọi câu của 듣기 1 và 듣기 2-Q2, mọi câu đóng của 읽기 1 và 읽기 2-Q2 (kể cả bảng tóm tắt), bản dịch mẫu của 쓰기 1-Q1 và đáp án điền đoạn văn của 쓰기 1-Q2. Kiểm toàn văn ở đáp án Bài 01–03, 06–07, 15; các bài còn lại có cùng sáu nhãn phần con trong OCR (말하기 1, 듣기 1, 듣기 2, 읽기 1, 읽기 2, 쓰기 1). Phiên số hoá xác nhận từng mục.

## 5. Tư liệu thực tế cần biến thể `artifact-card` mới

Biến thể hiện có (22, sau `VOL3-03`): `default`, `id-card`, `business-card`, `blog-post`, `memo`, `letter`, `sms`, `ticket`, `notice`, `profile-form`, `web-board`, `qa-post`, `email`, `flyer`, `recipe-card`, `menu-board`, `receipt`, `bank-form`, `classified-ad`, `job-posting`, `diary`, `movie-card`. `variant` là trường mở (giá trị lạ rơi về thẻ mặc định), nên biến thể mới là việc của kit, không phải mở rộng schema.

**Dùng lại được:**

| Tư liệu | Trang | Biến thể |
|---|---|---|
| Hộp thông báo, hộp thông tin khoá học | 27, 28, 243 | `notice` |
| Ảnh chụp trang web; diễn đàn có trao đổi bình luận; bài tư vấn có hàng tiêu đề (mục, tác giả, ngày, lượt xem, lượt bình chọn) | 33, 87, 64, 65 | `web-board` (trao đổi bình luận: dòng kiểu `qa-post`) |
| Ba màn hình tin nhắn | 68 | `sms` × 3 |
| Giấy ghi nhớ, mẩu ghi chú có chỗ trống | 81, 82 | `memo` |
| Cửa sổ thư điện tử | 82 | `email` |
| Thư trên giấy kẻ | 83 | `letter` |
| Quảng cáo dịch vụ có số điện thoại, địa chỉ web | 80 | `classified-ad` |
| Bảng điểm (giá trị giả định, không thương hiệu) | 99 | `profile-form` |
| Ba tin tuyển dụng | 99 | `job-posting` × 3 |
| Áp phích vận động, thẻ khẩu hiệu quảng cáo, tờ rơi buổi diễn | 189, 208, 279 | `flyer` |
| Thông báo trên blog có danh sách mục | 262 | `blog-post` |
| Hộp tin vắn | 45 | `notice` |

**Biến thể mới:**

| Biến thể đề xuất | Trang | Trường / bố cục |
|---|---|---|
| `news-article` (mẩu báo: tít, dòng nguồn/ngày, thân bài, chỗ cho ảnh hoặc biểu đồ) | 205 (kèm biểu đồ đường), 225 (hai tin vắn có tít), 233 (khối tít ở trang mở bài), 245 (cột ảnh độc giả) | `title` = tít, `fields` = nguồn/ngày, `lines` = thân bài, `avatarAssetId` = ảnh |
| `invitation` (thiệp mời cưới: khung trang trí, tên cha mẹ hai bên, ngày giờ, địa điểm) | 208 | `title`, `lines` = lời mời, `fields` = ngày giờ, địa điểm, người mời |
| `lyrics` (thẻ lời bài hát: tên bài, tranh nhỏ, các dòng lời) | 134 (hai thẻ) | `title`, `avatarAssetId`, `lines` |

Trang tư liệu có thể lệch ±1 trang trong cùng phần; phiên số hoá xác nhận trên trang.

## 6. Hệ màu ba cụm (lấy mẫu từ ảnh scan)

Lấy mẫu bằng PIL trên ảnh scan, làm tròn bước 3. Đây là màu in, chưa phải token.

| Cụm | Bài | `chapterAccent` | Thanh phần, ô số phần con | Dải trang mở bài | Nền trang văn hoá | Phụ lục |
|---|---|---|---|---|---|---|
| Hồng | 01–05 | `primary` | `#F35181` | `#EA6690` | `#FCEDF0` | Nội dung phần nghe `#F67EA2` |
| Xanh lá | 06–10 | `secondary` | `#7ECC51` | `#96D272` | `#F2FBEA` | Đáp án `#A2D87E` |
| Cam | 11–15 | `tertiary` | `#F9990C` | `#F6A21E` | `#FCF3E1` | Bảng từ mới `#F6B448` |
| Phụ lục văn hoá | — | — | `#9CAECC` (tím nhạt) | — | — | — |

- Màu trung tính: thanh phần con xám `#B4C0C6`, hộp 〈보기〉 xám `#EDEDED`, thẻ bài đọc vàng `#FCFCC9`, chữ thân `#1C1C1C`. Nhãn 새 단어 lấy màu cụm.
- Ba màu chính lệch tối đa 6 đơn vị mỗi kênh so với Tập 3 (`#F04878`, `#84CC54`, `#F09C18`): cùng hệ thiết kế bộ sách.
- Độ tương phản WCAG 2.x: chữ trắng trên `#F35181` 3,33, trên `#7ECC51` 1,97, trên `#F9990C` 2,19; chữ `#231F20` trên ba màu này 4,89 / 8,26 / 7,44. Không màu nào đạt AA với chữ trắng; giữ quyết định của Tập 3 (chữ tối trên màu in, hoặc chữ trắng trên sắc đậm hơn đạt 4,5:1).

## 7. Audio và track

| Bài | Track | Bài | Track | Bài | Track |
|---|---|---|---|---|---|
| 01 | CD1 01–05 | 06 | CD1 23–26 | 11 | CD2 09–12 |
| 02 | CD1 06–09 | 07 | CD1 27–31 | 12 | CD2 13–16 |
| 03 | CD1 10–13 | 08 | CD1 32–35 | 13 | CD2 17–20 |
| 04 | CD1 14–18 | 09 | CD2 01–04 | 14 | CD2 21–24 |
| 05 | CD1 19–22 | 10 | CD2 05–08 | 15 | CD2 25–29 |

- **Khoá và nhãn:** `trackKey` = `cd1-track-NN` hoặc `cd2-track-NN`, nhãn `CD1 TRACK NN` / `CD2 TRACK NN` (quy ước Tập 2).
- **Vị trí track:** mỗi bài của 듣기 1 알아봅시다 có một track (3 bài; Bài 01, 04, 07, 15 có 4 bài). Ở 들어 봅시다 chỉ bài 2 có track. Không có track ngoài phần 듣기.
- **Bài hỗn hợp một track (`exercise-set`):** 28 track: CD1 T02, T03, T04 tr.24; T05 tr.25; T08 tr.42; T09 tr.43; T16 tr.78; T18 tr.80; T21 tr.96; T22 tr.97; T25 tr.115; T26 tr.116; T28, T29, T30 tr.133; T31 tr.134; T33 tr.150; T34 tr.151; T35 tr.152 · CD2 T08 tr.188; T11 tr.204; T12 tr.205; T15 tr.222; T16 tr.223; T18 tr.240; T20 tr.241; T26 tr.276; T29 tr.278.
- **Nguồn xác nhận:** OCR đọc được 23/64 nhãn; 41 nhãn còn lại đọc bằng mắt trên ảnh trang tỉ lệ 0,5, vị trí khớp số câu lệnh nghe trên trang. Thời lượng mỗi bài chia số ký tự Hangul của bài đó trong phụ lục nghe cho 266–346 ms/ký tự ở cả 15 bài (đối chiếu thô theo bài).
- **Bảng ghép từng track:** `track-map.json`, ngoài git. Mỗi track có `file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms` (ffprobe, số nguyên dương; ngắn nhất 40,0 s, dài nhất 150,4 s). 64/64 file có chỗ trong sách, 64/64 nhãn có file, không file nào bỏ.

## 8. Khoảng trống schema cho Tập 4

Mọi mở rộng của Tập 3 đã có trong schema (G1 `translationSource`, G3 segment `choice`, G4 bằng `exercise-set`, G5 `groups` có ảnh nhóm, G6 `assetIds`, G9 bề mặt viết, D9 `exercise-set`). Khoảng trống còn lại của Tập 4 **không chặn Pilot Bài 01**; mỗi khoảng trống có phương án tạm dùng khối hiện có.

| # | Khoảng trống | Trang ví dụ | Đề xuất trường | Ghi chú |
|---|---|---|---|---|
| B4-G1 | **Biểu đồ dựng từ dữ liệu** (cột, cột ngang, đường, tròn, cột + đường) | tr.35, 168, 205, 213, 233, 249 | Kind mới `chart` { `chartType`, `title?`, `unit?`, `categories[]`, `series[{ values[], render? }]` }, khoá dịch cho nhãn, `fallbackText` bắt buộc. Đi cùng quyết định G10 Tập 3 | Tạm: tranh không chữ + `cue-table` số liệu. Không raster chữ |
| B4-G2 | **Lựa chọn không chấm**: danh sách tự kiểm, chọn chủ đề, cột 찬성/반대 | tr.32, 188, 193, 206, 242 | Loại ô `check { itemId, exclusiveGroup? }` trong `exercise-table`, không đáp án, không chấm | Tạm: danh sách trong đề của `exercise-write` (như Tập 3 Bài 01), ô `input`. Bài 01 tr.32 dùng phương án tạm |
| B4-G3 | **Bảng có nhóm hàng** (ô đầu gộp nhiều hàng) | tr.185, 203, 239, 275 | `rows[].group?` trên `cue-table` và `exercise-table`; renderer gộp hàng liền nhau cùng nhóm | Tương thích ngược: app cũ bỏ trường, hiện bảng phẳng |
| B4-G4 | **Bảng nhập làm phần của bài hỗn hợp** | tr.152 (CD1 T35); không track: tr.47, 100, 101, 119, 154 | Thêm `exercise-table` vào kind phần của `exercise-set`, cùng giới hạn phần | Tạm: phần `exercise-fill` mỗi hàng một mục, nhãn hàng ở `prompt` của mục; bài đọc tách khối |
| B4-G5 | **Chỗ trống mở** (người học tự chọn từ) trong câu điền | tr.147, 155, 152 | `blank.open?: true`, `acceptedAnswers` không bắt buộc khi mở, không chấm | Tạm: `exercise-write`, khung câu trong đề của mục |

**Trông mới nhưng vừa schema:** ô chọn trong câu (tr.96, 114, 222: segment `choice` + `groups`); nối ba cột (tr.130, 166, 255: `exercise-set` hai phần nối); (n) đoạn có ảnh nhóm (tr.99, 189: `groups[].assetId`); phân loại 4 ảnh × 9 đặc điểm (tr.117: `exercise-choice` chọn nhiều, ảnh ở mục; không dùng `exercise-match` vì bộ chấm nối chỉ nhận một lựa chọn mỗi mục); ba tin tuyển dụng (tr.99: ba cặp thẻ + khối chọn); mục chọn có ảnh (tr.226); ngân hàng từ có biến đổi dạng (tr.40); giấy kẻ có 4 mục (tr.230: `letter-pad`); nói tiếp sức và suy luận (tr.76, 184: `exercise-fill` hàng ngữ cảnh, `speaking-drill`); sơ đồ Venn, tranh có chú thích, bảng biểu tượng (tr.47, 179, 265: `labeled-diagram`, `illustration-gallery`).

Biến thể `artifact-card` (mục 5) không phải khoảng trống schema.

## 9. Trang khó

| Trang | Vì sao |
|---|---|
| 17 | Ảnh phố dày biển hiệu thương hiệu thật: cảnh không chữ, không logo |
| 35, 168, 205, 213, 233, 249 | Biểu đồ (B4-G1); tr.205 nằm trong mẩu báo |
| 40 | Ngân hàng từ phải biến đổi dạng, điền trên giấy ghi chú kẻ dòng |
| 47 | Sơ đồ Venn và bảng tóm tắt trong câu hỏi hỗn hợp (B4-G4) |
| 53, 251 | Ảnh trẻ em: vẽ nhân vật chung, không nhận ra người thật |
| 64, 65, 68 | Diễn đàn có bình luận, bài tư vấn có hàng tiêu đề, ba màn hình tin nhắn |
| 71 | Ảnh chụp cổng thông tin có băng-rôn thương hiệu xa xỉ thật: cảnh thiết bị không chữ |
| 75–76 | Nối chấm và nói tiếp sức ba người |
| 80–83 | Quảng cáo dịch vụ, giấy ghi nhớ, thư điện tử, thư tay: bốn tư liệu trong bốn trang |
| 93, 111 | Bảng luyện theo cột ngữ pháp |
| 96, 114, 222 | Ô chọn nhị phân trong câu, 6 lần chọn |
| 99 | Bảng điểm của kỳ thi có thương hiệu thật (vẽ giả định), ba tin tuyển dụng mỗi tin lựa chọn riêng, nhóm có ảnh |
| 117 | Phân loại 4 ảnh × 9 đặc điểm, nhiều đáp án mỗi ảnh |
| 126–127 | Từ vựng hai trang với thư viện 9 ảnh trò chơi dân gian |
| 130, 166, 255 | Nối chuỗi ba cột |
| 134 | Hai thẻ lời bài hát (biến thể `lyrics`) |
| 147, 155, 152 | Chỗ trống mở (B4-G5); tr.152 là bảng trong bài nghe (B4-G4) |
| 179 | Tranh nhà cắt lớp có khoảng 12 chú thích: tranh không chữ + `labeled-diagram` |
| 185, 203, 239, 275 | Bảng có nhóm hàng (B4-G3) |
| 188, 193, 206, 242 | Danh sách tự kiểm, bảng ý kiến 찬성/반대 (B4-G2) |
| 208 | Thiệp mời cưới (biến thể `invitation`) |
| 215 | Ảnh tai nạn giao thông có người bị thương: vẽ lại không thấy thương tích |
| 225–226 | Tin vắn có tít; ba ảnh mỗi ảnh bốn lựa chọn |
| 231 | Bàn thờ tưởng niệm có ảnh người thật đã mất: vẽ bàn thờ không ảnh chân dung |
| 233 | Trang mở bài: khối tít báo, ảnh bàn nộp hồ sơ có biển chữ, biểu đồ khoảng 20 nước |
| 237–239 | Dòng lập luận; bảng kế hoạch nêu tên một nhân vật lịch sử thật (giữ tên ở dạng chữ, không chân dung) |
| 265 | Bảng 8 biểu tượng đánh số có chú thích |
| 269, 275, 285 | Tranh truyện cổ: vẽ cảnh mới theo phong cách bộ sách, không đồ lại |
| 278 | Ảnh tượng một vị tướng và chân dung một vị vua có thật: nhân vật chung, không giống người thật |

## 10. Khác Trung cấp 3

| Mặt | Trung cấp 3 | Trung cấp 4 |
|---|---|---|
| Trang mỗi bài | 18; Bài 05 lệch mẫu | 18; Bài 07, 09, 10 lệch mẫu (từ vựng và nghe hai trang) |
| Audio | 1 CD, 66 track | 2 CD, 64 track (35 + 29), 4–5 track mỗi bài, chỉ ở 듣기 |
| Số bài đánh số | 386 | 395; 읽기 đủ 6 bài ở cả 15 bài |
| Bài hỗn hợp một track | 21 | 28 |
| Dạng bài mới | Dịch Việt → Hàn, đề chung nhiều câu con, (n) đoạn × ①②, ô chọn trong câu, nối ba cột | Như Tập 3, thêm phân loại nhiều đáp án, bảng trong bài nghe, chỗ trống mở, bảng có nhóm hàng, danh sách tự kiểm, nói tiếp sức và suy luận |
| Tư liệu | Diễn đàn, đơn ngân hàng, phiếu, thực đơn, công thức, áp phích phim | Mẩu báo, thiệp cưới, lời bài hát, thư điện tử, tin tuyển dụng, màn hình tin nhắn |
| Biểu đồ | 3 | 6 |
| Ảnh | Khoảng 410 lượt slot | Ước tính khoảng 376 lượt slot (khoảng 118 tái dùng Tập 1–3, khoảng 258 slot mới); tranh truyện cổ ở Bài 15 |

## 11. Tài liệu ngoài git (EB8)

Thư mục số hoá cục bộ `scratch/ebook-book4/`:

- `macro-audit.md`: bảng từng bài (trang, track, trang phụ lục nghe, đáp án, văn hoá), ghi chú dạng bài từng trang, danh mục mẫu, tư liệu, hệ màu, trang khó.
- `track-map.json`: 64 track, trường như Tập 3 (`file`, `trackKey`, `chapter`, `page`, `pdfFile`, `exercise`, `dur_ms` đo bằng ffprobe), thêm `shape` gợi ý dạng khối, kích thước, bitrate và mức tin cậy.
- `schema-gaps.md`: B4-G1–G5 kèm bằng chứng, lý do, đề xuất, phương án tạm; danh sách dạng vừa schema; kiểm từng bài tập của Bài 01.
- `master-slot-registry.md`: tái dùng slot Tập 1–3, bảng nhân vật cho Cast Table, tiền tố `b4-*` và bài sở hữu, ảnh nhạy cảm.

## 12. Điểm chưa chắc

1. Ranh giới phụ lục nghe, đáp án và văn hoá ở trang dùng chung 2–3 bài (±1 trang). Phiên số hoá đọc tới tiêu đề bài kế tiếp.
2. 41/64 nhãn track chỉ đọc bằng mắt ở tỉ lệ 0,5. Phiên số hoá xác nhận ở cỡ thật; verifier bắt lệch bằng `TRACK_MAP_MISMATCH`.
3. Nhãn CD2 suy từ việc số track đánh lại từ 01 ở Bài 09 và tên file; OCR không đọc được chữ trên biểu tượng CD.
4. Thời lượng mới đối chiếu theo bài, chưa theo từng track.
5. Số chỗ trống của đoạn điền ở 쓰기 1-Q2 là xấp xỉ (8–12).
6. Mã màu là màu in đã làm tròn, chưa phải token.
7. Số mục chấm tự động (200–220) và số slot ảnh (khoảng 376) là ước lượng.
8. Trang ví dụ của tư liệu ở mục 5 có thể lệch ±1 trang.
9. Giới tính của các nhân vật có tên không chỉ rõ giới chưa kiểm trên tranh; Cast Table quyết định theo ảnh trang, không theo tên.

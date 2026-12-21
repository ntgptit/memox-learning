# Macro Audit cấu trúc — Giáo trình Tiếng Hàn tổng hợp Trung cấp 3 (`korean-general/book-3`)

> Đầu ra của `WBS-EBK-VOL3-01` (kế hoạch: [`docs/plans/ebook-book3-wbs.md`](../../../plans/ebook-book3-wbs.md)). Tài liệu chỉ mô tả cấu trúc trang, dạng bài, tư liệu thực tế, hệ màu và khoảng trống schema. Nó không trích văn bản, bài tập, lời thoại, đáp án hay hình của sách (EB8). Bản chi tiết theo từng trang, bảng ghép track, sổ slot ảnh và đặc tả số hoá nằm ở thư mục số hoá cục bộ ngoài git (`scratch/ebook-book3/`, mục 11).

## 1. Tổng quan

- **Nguồn:** PDF scan 338 trang ảnh 1095×1497. File ảnh `pNNN.jpg` = trang in + 1 (`p018.jpg` là tr.17).
- **Cách khảo sát (2026-12-17):** mở cả 338 trang. Mỗi trang của 15 bài xem trên contact sheet tỉ lệ 0,5; phần đầu sách và phụ lục xem ở tỉ lệ 0,25–0,3. Cả 338 trang chạy OCR tiếng Anh và tiếng Hàn (Windows.Media.Ocr) để dò nhãn track và tiêu đề phần. Không ngoại suy từ trang mẫu (bài học của sổ lỗi `2026-12-17-ebook-book3-plan-survey-from-samples`).

| Phần | Trang in | Số hoá |
|---|---|---|
| Bìa, lời tựa, giới thiệu cấu trúc, mục lục, bảng "Các bài của giáo trình" | 0–16 (17 trang; ảnh `p001` là tr.0) | Không |
| 15 bài × 18 trang | 17–286 | Có |
| Trang bìa phụ lục | 287 | Không |
| Phụ lục: Nội dung phần nghe (xếp theo bài và số bài tập, không ghi số track) | 288–300 | Nguồn `transcriptFallback` |
| Trang trắng | 301 | — |
| Phụ lục: Đáp án | 302–314 | Nguồn đáp án và `sampleAnswer` |
| Trang trắng | 315 | — |
| Phụ lục: Văn hoá (bản tiếng Việt chính thức của bài đọc 문화) | 316–323 | Bản dịch `vi` của khối văn hoá (B3-C3) |
| Phụ lục: Bảng từ mới (từ Hàn kèm số trang, không có nghĩa Việt) | 324–335 | Chỉ để đối chiếu |
| Trang trắng, bìa sau | 336, 337 | Không |

- **Audio:** một CD, **66 track**, tổng 77,26 phút. Sách in nhãn "TRACK NN" cạnh biểu tượng CD. Mọi track nằm trong phần 듣기, mỗi bài 4–5 track, khớp 66/66 với 66 file MP3 theo đúng thứ tự (mục 7).

## 2. Mẫu trang của một bài và `pageKind`

14/15 bài theo cùng một mẫu 18 trang. Bài 05 lệch: 기본 어휘 hai trang, 듣기 hai trang.

| Vị trí | `pageKind` | Thành phần trang | Khối chính |
|---|---|---|---|
| 0 | `chapter-opener` | Ảnh hoặc tư liệu chủ đề, 2 câu hỏi khởi động, khung 학습목표 bằng tiếng Việt | `section-heading`, `illustration`, `page-note` (mục tiêu ở lớp dịch) |
| 1 | `vocab` | 2–5 nhóm từ, mỗi từ có nghĩa Việt; Bài 05 có lưới ảnh và sơ đồ mạng nhện | `vocab-grid`, `vocab-strip`, `labeled-diagram` |
| 2–3 | `grammar` | 3–4 điểm ngữ pháp, giải thích tiếng Việt, câu ví dụ, mini hội thoại; có hộp TIPS và bảng chia | `grammar-box`, `example-box`, `dialogue`, `page-note`, `exercise-table` (tĩnh) |
| 4–6 | `speaking` | 1 알아봅시다 (3 bài) · 2 이야기해 봅시다 (2 bài) | `exercise-match`, `exercise-fill` (`dialogue`), `dialogue`, `speaking-drill` (`memo-card`, `cue-table`) |
| 7–9 | `listening` | 1 알아봅시다 (3–4 bài, mỗi bài một track) · 2 들어 봅시다 (3–4 bài, một hoặc hai bài có track) | `exercise-choice` (OX, một và nhiều lựa chọn), `exercise-fill`, `exercise-match`, `exercise-write` |
| 10–12 | `reading` | 1 알아봅시다 (3 bài) · 2 읽어 봅시다 (3 bài); Bài 05, 09, 15 có 2 bài ở phần 1 | `reading-passage`, `artifact-card`, `exercise-choice`, `exercise-write` |
| 13–15 | `writing` | 1 알아봅시다: dịch Việt → Hàn, đọc bảng rồi điền đoạn văn, bảng ghi chú rồi viết vở · 2 써 봅시다: viết và nói tự do | `exercise-write` (`notebook`), `exercise-table`, `exercise-fill`, `cue-table` |
| 16 | `culture` | Câu hỏi suy nghĩ, bài đọc kèm 2–4 ảnh, câu hỏi, thảo luận | `reading-passage`, `illustration-gallery`, `exercise-write` |
| 17 | `glossary` | 새 단어 | `glossary-box` |

**Bài 05** (tr.89–106): mở bài 89, 기본 어휘 90–91, 기본 문법 92–93, 말하기 94–96, 듣기 97–98, 읽기 99–101, 쓰기 102–104, 문화 105, 새 단어 106.

Không có trang phát âm và không có hộp quy tắc phát âm như Sơ cấp 1–2.

## 3. `coreKit`, `optionalCapabilities` và `custom`

- **`coreKit` (kế thừa nguyên):** `PageFrame`, `ChapterHeader`, `SectionHeading`, `ExampleFrame`, `DialogueItem`, `VocabChip`, `AnswerLine`, `ItemNumber`, `NoteCallout`, `IllustrationFrame`. Thêm cho Tập 3:
  - `SectionHeading` mức 2 có ô số phần con 1/2 mang màu cụm (như Sơ cấp, nhưng nhãn phần con là 알아봅시다 và 이야기해/들어/읽어/써 봅시다);
  - khung mục tiêu ở trang mở bài.
- **`optionalCapabilities` dùng nhiều hơn Sơ cấp:**
  - `CueTable`, vì mọi bài có bảng ghi chú;
  - `MatchConnector`;
  - `LabeledDiagramOverlay` cho sơ đồ mạng nhện, nhánh và luồng;
  - `WordBank`;
  - các biến thể `artifact-card` mới (mục 5).
- **`custom`:** không có loại riêng của Tập 3. Mọi dạng bài biểu diễn được bằng khối lõi cộng mở rộng schema tương thích ngược (mục 8). Verifier chương từ chối khối `custom`.

## 4. Danh mục dạng bài tập theo phần

### 4.1 Số bài đánh số (Qn) theo bài và phần

| Bài | 말하기 | 듣기 | 읽기 | 쓰기 | 문화 | Tổng | Track |
|---|---|---|---|---|---|---|---|
| 01 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 02 | 5 | 6 | 6 | 5 | 3 | 25 | 4 |
| 03 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 04 | 5 | 6 | 6 | 5 | 3 | 25 | 4 |
| 05 | 5 | 6 | 5 | 6 | 3 | 25 | 4 |
| 06 | 5 | 6 | 6 | 5 | 3 | 25 | 4 |
| 07 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 08 | 5 | 7 | 6 | 5 | 3 | 26 | 5 |
| 09 | 5 | 7 | 5 | 5 | 3 | 25 | 5 |
| 10 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 11 | 5 | 7 | 6 | 6 | 3 | 27 | 5 |
| 12 | 5 | 7 | 6 | 5 | 3 | 26 | 5 |
| 13 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 14 | 5 | 6 | 6 | 6 | 3 | 26 | 4 |
| 15 | 5 | 6 | 5 | 5 | 3 | 24 | 4 |
| **Tổng** | **75** | **96** | **87** | **83** | **45** | **386** | **66** |

Trong 386 bài, ước khoảng **190–210 bài có mục chấm tự động**: OX, chọn một, chọn nhiều, nối, điền đóng, xếp thứ tự. Phần còn lại là viết, nói và thảo luận mở. Số mục chấm chính xác do phiên số hoá từng bài đếm. `VOL3-10` đối soát với phụ lục đáp án.

### 4.2 Dạng bài theo phần

| Phần | Dạng | Tần suất | Khối |
|---|---|---|---|
| 말하기 1 | Nối 3–4 cặp có 〈보기〉 | 8 bài | `exercise-match` |
| | Điền hội thoại theo tranh hoặc theo gợi ý (2–3 lượt) | mọi bài | `exercise-fill` `dialogue` |
| | Nối chuỗi ba cột | Bài 03, 06 | khoảng trống G4 |
| | Hội thoại mẫu + thẻ ghi chú + bảng gợi ý (1)(2) (Bài 13: ba cột) | 15/15 | `dialogue` + `speaking-drill` `memo-card` / `cue-table` |
| | Chuỗi tranh và bóng thoại tiếp sức | Bài 05, 10, 12 | `speaking-drill` (G11) |
| | Viết lại hội thoại sang 반말 | Bài 11 | `exercise-write` |
| 말하기 2 | Chọn mục (checkbox) rồi nói; bảng kế hoạch 〈보기〉/(1)/(2) + hội thoại mẫu | 15/15 | `exercise-choice` (không chấm), `speaking-drill` `cue-table` |
| 듣기 1 | OX 3–4 câu (bài 1) | 12 bài | `exercise-choice` |
| | OX và chọn dưới cùng một track: cùng kind | 8 track (T03, T04, T23, T27, T28, T44, T54, T65) | một `exercise-choice`, không cần `exercise-set`; có (n) đoạn thì thêm `groups` (G5) |
| | (n) đoạn nghe, mỗi đoạn ①② OX, chung một track | Bài 01, 07, 15 | khoảng trống G5 |
| | Chọn một, chọn nhiều, câu hỏi ngắn | mọi bài | `exercise-choice`, `exercise-write` |
| | Ô chọn nhị phân nằm trong câu | Bài 04, 09 | khoảng trống G3 |
| | Lựa chọn là ảnh hoặc ảnh chụp giao diện | Bài 05, 12 | `exercise-choice` option `assetId` (G6) |
| 듣기 (cả 1 và 2) | Một đề, một track, câu con khác dạng (điền + chọn, chọn + viết, nối + viết …) | 21 track ở 12 bài (danh sách ở mục 8, D9) | `exercise-set` (D9): track ở đề chung, mỗi dạng một phần |
| 듣기 2 | Tư liệu (áp phích, biểu đồ, bảng) + thảo luận | 15/15 | `artifact-card`; câu có track theo hai hàng trên |
| 읽기 1 | (n) đoạn ngắn, mỗi đoạn ①② OX | 7 bài (Bài 15: 5 đoạn) | khoảng trống G5 |
| | Tư liệu thực tế + chọn, OX, câu ngắn | mọi bài | `artifact-card` + `exercise-choice` / `exercise-write` |
| 읽기 2 | Bài báo, tiểu luận, nhật ký, thư + chọn, chọn câu khác, câu mở; thảo luận | mọi bài | `reading-passage` + `exercise-choice` / `exercise-write` |
| 읽기 1–2 | Một câu hỏi in một số, câu con (1)(2) khác dạng trên cùng tư liệu | khoảng 18 câu ở 12 bài | `exercise-set` không audio (D9); tư liệu là khối riêng (`reading-passage` / `artifact-card`) đặt ngay trước |
| | Xếp thứ tự 6 ảnh rồi viết | Bài 05 | D9 + G6 |
| 쓰기 1 | Dịch đoạn tiếng Việt sang tiếng Hàn (A, B) | 15/15 (30 mục; 5 bài đặt đoạn nguồn trong thẻ tư liệu có ảnh) | khoảng trống G1 |
| | Đọc bảng thông tin rồi điền đoạn văn (5–13 chỗ trống) | 15/15 | `exercise-table` tĩnh + `exercise-fill` |
| | Bảng ghi chú rồi viết vở | 15/15 | `exercise-table` + `exercise-write` `notebook`: hai khối, không phải D9 (không có audio; `exercise-table` không là kind của phần), đề in nằm trên bảng, khối viết không có đề |
| | Viết trong khung thư điện tử, trên giấy viết thư | Bài 02, 12 | khoảng trống G9 |
| 쓰기 2 | Gợi ý bằng ảnh và gạch đầu dòng, viết vở, nói nhóm | 15/15 | `exercise-write`, `cue-table` |
| 문화 | Suy nghĩ (1)(2), bài đọc + ảnh, câu hỏi (1)(2), thảo luận | 15/15 | `reading-passage`, `illustration-gallery`, `exercise-write` |
| Khác | Phiếu tự đánh giá thang Likert có điểm tính; bảng có/không | Bài 03, 06 | khoảng trống G7 |
| | Hộp luồng, sơ đồ mạng nhện, sơ đồ nhánh | Bài 06, 10 | `labeled-diagram` / `cue-table` (G8) |

### 4.3 Bài không có đáp án gốc

Mỗi bài có các nhóm sau. `VOL3-10` không tính chúng là thiếu, và mỗi chương liệt kê `blockId` của chúng trong `no-answer.txt`:

- 말하기 2 (bảng kế hoạch, nói tự do);
- 쓰기 1-Q3 phần viết vở;
- toàn bộ 쓰기 2;
- câu thảo luận của 읽기 2, 듣기 2 và 문화.

Phụ lục đáp án có:

- hội thoại mẫu của 말하기 1;
- mọi câu đóng của 듣기 và 읽기;
- câu trả lời ngắn;
- bản dịch mẫu của 쓰기 1-Q1 và đáp án điền đoạn văn của 쓰기 1-Q2.

## 5. Tư liệu thực tế cần biến thể `artifact-card` mới

Biến thể hiện có: `default`, `id-card`, `business-card`, `blog-post`, `memo`, `letter`, `sms`, `ticket`, `notice`, `profile-form`. `variant` là trường mở (giá trị lạ rơi về thẻ mặc định), nên biến thể mới là việc của kit `VOL3-03`, không phải mở rộng schema.

| Biến thể đề xuất | Tư liệu | Trang ví dụ |
|---|---|---|
| `web-board` | Thông báo trong khung trình duyệt, hàng tiêu đề gồm tiêu đề / ngày / người viết / lượt xem, có thể kèm bảng | tr.28, tr.226 |
| `qa-post` | Câu hỏi và trả lời kiểu diễn đàn hỏi đáp, hoặc dạng chữ Q/A lớn | tr.64, tr.82, tr.209, tr.245 |
| `email` | Thư điện tử có trích thư gốc. `letter` dùng được nếu kit thêm dòng trích dẫn | tr.47, tr.65 |
| `flyer` | Tờ câu lạc bộ, tour, chiến dịch | tr.29, tr.41, tr.189 |
| `recipe-card` | Nguyên liệu + các bước đánh số | tr.100 |
| `menu-board` | Món + giá | tr.97 |
| `receipt` | Phiếu ATM (4 phiếu; `ticket` dùng tạm được) | tr.119 |
| `bank-form` | Đơn có ô đánh dấu ⓐⓑⓒ | tr.115 |
| `classified-ad` | Rao vặt có ảnh và giá | tr.225 |
| `job-posting` | Tin tuyển dụng gạch đầu dòng | tr.208 |
| `diary` | Nhật ký hoặc thư bạn đọc trên giấy kẻ | tr.190, tr.280, tr.281 |
| `movie-card` | Thẻ phim có siêu dữ liệu và thanh đánh giá | tr.261–262 |

Không làm thành thẻ: sổ chi tiêu (tr.119) và lịch phát sóng truyền hình (tr.261) dùng `exercise-table` tĩnh. Ghi chú dán (tr.27, 45, 136, 225) dùng `memo`. Hai quảng cáo phòng A/B (tr.171) dùng `notice` hai cột như Tập 2.

## 6. Hệ màu ba cụm (lấy mẫu từ ảnh scan)

Màu đo bằng PIL trên dải đầu trang mở bài, trang 말하기 và trang phụ lục, làm tròn bậc 12. Đây là màu in, cả ba cụm đều không đạt WCAG AA (4,5:1) với chữ trắng. Tỉ lệ đo bằng công thức WCAG 2.x (độ sáng tương đối sRGB):

| Màu in | Chữ trắng | Chữ `#1A1A1A` | Sắc đậm nhất cần cho chữ trắng (cùng hue, cùng độ bão hoà) |
|---|---|---|---|
| Hồng `#F04878` | 3,56:1 | 4,89:1 | `#E81350`, 4,53:1 |
| Hồng phụ `#E46090` | 3,29:1 | 5,28:1 | `#DB2E6D`, 4,54:1 |
| Cam `#F09C18` | 2,22:1 | 7,85:1 | `#A4680B`, 4,60:1 |
| Xanh lá `#84CC54` | 1,95:1 | 8,91:1 | `#4C8327`, 4,58:1 |

`VOL3-03` chọn cho mỗi cụm một trong hai cách: giữ màu in làm nền và dùng chữ tối (đạt AA ở cả bốn màu), hoặc giữ chữ trắng và dùng sắc đậm ở cột cuối (hoặc đậm hơn). Hồng cũng phải đổi: chữ trắng trên `#F04878` không đạt.

| Cụm (`chapterAccent`) | Bài | Dải tiêu đề | Sắc phụ | Ô số phần con |
|---|---|---|---|---|
| Hồng (`primary`) | 01–05 | `#F04878` | `#E46090` | `#F04878` |
| Xanh lá (`secondary`) | 06–10 | `#84CC54` | `#90CC6C` | `#78CC48` |
| Cam (`tertiary`) | 11–15 | `#F09C18` | `#D8600C` | `#F0900C` |

| Token vai trò | Giá trị in |
|---|---|
| Thanh tiêu đề phần (말하기 …) | xám trung tính `#B8B8B8`–`#C0C0C0`, nền nhạt `#E0E0E0` |
| Đầu trang phụ lục nghe | `#F0789C` |
| Đầu trang phụ lục đáp án | `#9CD878` |
| Đầu trang phụ lục văn hoá | `#9CA8CC` |
| Đầu trang bảng từ mới | `#F0B448` |

B3-C4 đã chốt giữ ba cụm màu sách in.

## 7. Audio và track

| Bài | Track | Bài | Track | Bài | Track |
|---|---|---|---|---|---|
| 01 | 01–04 | 06 | 21–24 | 11 | 45–49 |
| 02 | 05–08 | 07 | 25–29 | 12 | 50–54 |
| 03 | 09–12 | 08 | 30–34 | 13 | 55–58 |
| 04 | 13–16 | 09 | 35–39 | 14 | 59–62 |
| 05 | 17–20 | 10 | 40–44 | 15 | 63–66 |

- **Khoá và nhãn:** `trackKey` = `cd1-track-NN`, nhãn `CD1 TRACK NN` (quy ước Tập 2).
- **Vị trí track:** mỗi bài của 듣기 1 알아봅시다 có một track (3 bài; Bài 07, 10, 11 có 4 bài). 들어 봅시다 bài 2 có một track; Bài 08, 09, 12 có thêm track ở 들어 봅시다 bài 3.
- **Nguồn xác nhận:** OCR đọc được 56/66 nhãn. 10 nhãn còn lại (03, 06, 22, 26, 29, 49, 52, 53, 60, 66) đã xác nhận bằng mắt trên ảnh trang.
- **Bảng ghép từng track:** `track-map.json`, ngoài git. Mỗi track có `file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms` (ffprobe, số nguyên dương; ngắn nhất 38,8 s).

## 8. Khoảng trống schema cho `VOL3-02`

| # | Khoảng trống | Trang ví dụ | Đề xuất trường | Ghi chú |
|---|---|---|---|---|
| G1 | **Dịch Việt → Hàn** (B3-C2 (a)): đoạn tiếng Việt là đề bài | Mọi bài, trang 쓰기 đầu (tr.30, 48, 66 …). Đoạn nguồn nằm trong thẻ tư liệu có ảnh: tr.66, 84, 174, 228, 282 | Theo `VOL3-02` (1): `exercise-write.surface: 'translation'` (giá trị mới của trường đóng) và `items[].translationSource: { languageCode: 'vi' }`, chỉ hợp lệ trên khối `surface: 'translation'`. `blockId` của khối và `itemId` của item có `translationSource` không được chứa dấu hai chấm (khoá ghép `translationSource:<blockId>:<itemId>` không được đụng nhau). Khoá bắt buộc ở ngôn ngữ nguồn, thiếu thì chặn xuất bản. Reader đọc theo ngôn ngữ nguồn, kể cả khi tắt dịch | 15 khối, 30 mục. Thẻ tư liệu chứa đoạn nguồn chỉ mang trường tiếng Hàn và ảnh, đặt ngay trước khối dịch. Đặt `fallbackText` tiếng Hàn cho app cũ |
| G5 | **`groups` cho choice và fill:** (n) đoạn, mỗi đoạn ①② câu OX, chung một đề và một track hoặc một tư liệu | tr.24, 132, 276 (nghe); tr.27, 45, 135, 153, 225, 243, 279 (đọc; tr.279 có 5 đoạn); điền đoạn có ①②③: tr.45, 61 | `exercise-choice.groups[{ groupId, itemIds, stimulusRef? }]` và `exercise-fill.groups` theo hợp đồng của `exercise-match.groups` (chia hết, không mục nào chéo nhóm). UI đánh số nhóm (1)(2), mục ①② | Tránh tách khối (sổ lỗi `2026-12-17-ebook-match-subgroups-split-into-numbered-blocks`) |
| D9 | **Bài hỗn hợp dùng chung một đề:** một đề và một track có câu con khác dạng | Nghe, 21 track: T07 tr.42, T08 tr.43, T11 tr.60, T12 tr.61, T15 tr.78, T16 tr.79, T19 tr.97, T20 tr.98, T29 tr.134, T32 tr.150, T33 tr.151, T37 tr.168, T38 tr.169, T39 tr.170, T43 tr.186, T48 tr.205, T49 tr.206, T52 tr.222, T53 tr.223, T58 tr.242, T66 tr.278. Đọc: khoảng 18 câu (tr.100 xếp ảnh rồi viết). Nói: tr.129 (nối rồi viết) | Theo `VOL3-02` (2): kind chứa `exercise-set`. Đề chung (`prompt`, `audioCue`, `assetId`) nằm trên khối; `parts[]` gồm các phần, mỗi phần có `partId` và payload của một kind có sẵn (fill, choice, order, write, match); một `exerciseVersion` cho cả bộ. Đề của phần dùng scope `partPrompt:<blockId>:<partId>`. Luật (h): không có `audioCue` ở phần hay item của phần, không có `parts[].payload.assetId`; không có dấu hai chấm trong `blockId`, `partId`, `itemId` của bộ | Khoảng 40 khối: 21 có track (bắt buộc là bộ, nếu tách thì lặp nút audio), khoảng 18 đọc, 1 nói. Luật chọn: câu con khác kind dưới một số câu in thì dùng bộ; cùng kind (OX + chọn đều là `exercise-choice`, 8 track) thì một khối, (n) đoạn thì `groups`. Tư liệu dùng chung của bài đọc không nằm trong bộ. Một `exercise-set` tính là một khối khi đếm nút audio |
| G6 | **Lựa chọn và token bằng ảnh** | tr.97 (lựa chọn ảnh), tr.222 (ảnh chụp giao diện), tr.226 (một lựa chọn là nhóm 3 vật), tr.100 (xếp 6 ảnh) | `exercise-order.tokens[].assetId?`. `exercise-choice.options[].assetIds?` (nhiều ảnh cho một lựa chọn) | `assetId` của option choice đã có |
| G3 | **Ô chọn nhị phân trong câu** | tr.78 (8 lần chọn), tr.168 (6 lần chọn) | `exercise-fill` thêm loại segment `choice { choiceId, options[], correctOptionId }` | Phương án thay: `exercise-choice` một câu một mục, mất bố cục trong câu |
| G4 | **Nối chuỗi ba cột** | tr.57–59, tr.111–113 (말하기 1-Q2) | `exercise-match.middleOptions?` + cặp ba phần tử, hoặc một `exercise-set` có hai phần nối | Chọn cách nào là quyết định của `VOL3-02` |
| G9 | **Bề mặt viết** khung thư điện tử, giấy viết thư | tr.48, tr.49, tr.224 | `exercise-write.surface` thêm `email`, `letter-pad` | Trường đóng: cần `minTemplateVersion`; client cũ rơi về `default` nếu đổi thành trường mở |
| G7 | **Phiếu khảo sát Likert, bảng có/không** (không chấm, có điểm tính) | tr.62, tr.121 | Tạm dùng `exercise-table` cột ô nhập, không chấm. Khối `survey` riêng để giai đoạn sau | Không chặn Pilot |
| G10 | **Biểu đồ** (cột ngang, tròn, thanh đánh giá) | tr.43, tr.197, tr.262 | Không raster chữ. Biểu đồ dựng từ dữ liệu: `illustration` + bảng `exercise-table` tĩnh tạm thời; khối `chart` để giai đoạn sau | EB8: không chép số liệu dạng ảnh |
| G8, G11, G12 | Sơ đồ luồng / mạng nhện / nhánh; bóng thoại tiếp sức; tranh có bóng thoại tiếng Hàn | tr.117, 183, 193; tr.219; tr.39, 147 | Dùng `labeled-diagram`, `speaking-drill`, `illustration` + `dialogue` hiện có. Ghi vào `ui-gaps.md` nếu kit cần biến thể | Không cần trường schema mới |

Biến thể `artifact-card` (mục 5) không phải khoảng trống schema.

## 9. Trang khó

| Trang | Vì sao |
|---|---|
| 57–59, 111–113 | Nối chuỗi ba cột (G4) |
| 78, 168 | Ô chọn trong câu (G3) |
| 62 | Phiếu Likert có điểm tính (G7) |
| 90–91 | Hai trang từ vựng ảnh (khoảng 20 ảnh món ăn) + sơ đồ mạng nhện |
| 97–98, 100 | Lựa chọn ảnh, bảng thực đơn, thẻ công thức + xếp 6 ảnh (D9, G6) |
| 108 | Ảnh tiền thật: vẽ lại tiền giả định, không chép mẫu tiền |
| 115–119 | Đơn ngân hàng, hộp luồng, 4 phiếu ATM, 2 sổ chi tiêu |
| 129 | Nối rồi viết hội thoại (D9) |
| 179 | Hai bản đồ có nhãn: ảnh không chữ + `labeled-diagram` |
| 197 | Biểu đồ 15 cột (G10) |
| 219 | Bóng thoại tiếp sức |
| 222, 226, 227 | Lựa chọn là ảnh chụp giao diện, lựa chọn là nhóm vật, ảnh chụp blog |
| 238 | Ảnh người thật, có chân dung lịch sử: vẽ nhân vật chung, không giống người thật |
| 251, 256, 264, 267 | Áp phích phim thật, tên diễn viên thật (EB8, chân dung) |
| 261–262 | Lịch phát sóng dạng lưới, thanh đánh giá |
| 269 | Ảnh ghép áp phích chiến dịch nhiều chữ |
| 279 | Năm đoạn × ①② OX (G5) |

## 10. Khác Sơ cấp 1–2

| Mặt | Sơ cấp 1–2 | Trung cấp 3 |
|---|---|---|
| Trang mỗi bài | 20, có trang 발음 | 18, không có trang phát âm; Bài 05 lệch mẫu |
| Audio | Tập 2: 2 CD, 141 track | 1 CD, 66 track, 4–5 track mỗi bài, chỉ ở 듣기 |
| Tiếng Việt trên trang | Ít | Mục tiêu, nghĩa từ, giải thích ngữ pháp, TIPS: tất cả vào lớp dịch |
| Dạng bài | Nối, điền, chọn | Thêm dịch Việt → Hàn, đề chung nhiều câu con, (n) đoạn × ①②, ô chọn trong câu, nối ba cột, phiếu khảo sát |
| Tư liệu | Thư, tin nhắn, vé, thông báo | Nhiều ảnh chụp trang web, diễn đàn, đơn ngân hàng, phiếu, thực đơn, công thức, biểu đồ |
| Câu mở | Ít | Khoảng một nửa số bài |
| Văn hoá | Tự dịch | Có bản tiếng Việt chính thức ở phụ lục (B3-C3) |
| Ảnh | Minh hoạ vẽ | Ảnh chụp thật ở hầu hết các phần: vẽ lại toàn bộ (khoảng 410 lượt slot, khoảng 140 tái dùng Tập 1–2, khoảng 270 slot mới) |

## 11. Tài liệu ngoài git (EB8)

Thư mục số hoá cục bộ `scratch/ebook-book3/` (đường dẫn đầy đủ ở mục đầu của kế hoạch):

- `macro-audit.md`: bảng từng bài (trang, track, trang phụ lục nghe, đáp án, văn hoá), ghi chú dạng bài từng trang, danh mục mẫu, trang khó.
- `track-map.json`: 66 track, trường theo `upload-and-attach-audio.mjs` (`file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms` đo bằng ffprobe), thêm kích thước, bitrate và mức tin cậy.
- `master-slot-registry.md`: tái dùng slot Tập 1–2, tiền tố `b3-*` và bài sở hữu, luật kiểm giới tính và tên.
- `DIGITIZATION_SPEC_BOOK3.md`: kế thừa đặc tả Tập 2, thêm cổng 5A–5C và bài học của hai sổ lỗi ngày 2026-12-17.
- `verify-chapter-b3.ts`: verifier chương, thêm mã `PROMPT_SUBPART_SUFFIX`, `AUDIO_TRACK_MULTI_BLOCK` (một `exercise-set` tính là một khối; khối `dialogue`, `reading-passage` mang cùng track cũng bị đếm), `TRACK_MAP_MISMATCH`, `CUE_END_AFTER_TRACK`, mã cho luật (h) của `exercise-set` (`EXERCISE_SET_PART_AUDIO`, `EXERCISE_SET_PART_ASSET`, `ID_COLON`), `TRANSLATION_SOURCE_*`. Bắt buộc đặt `EBOOK_REPO`. Thư mục `fixtures/` cạnh verifier có một chương hợp lệ và một chương lỗi cho mỗi mã, chỉ chứa chuỗi giữ chỗ; `run-fixtures.mjs` so mã mong đợi và báo lỗi khi có mã lạ. Hai ca chờ `VOL3-02`; ca `TRANSLATION_SOURCE_UNSUPPORTED` bỏ khi `VOL3-02` gộp.
- `reconcile-appendix-b3.ts`: đối soát phụ lục cho `VOL3-10`, đọc chương qua schema của `EBOOK_REPO` (`extractGradableItems` cho đáp án; `extractTranslationKeys` cho văn hoá, đòi đủ khoá đề và đề câu con có chữ cùng mọi `line:`; số mục hộp 새 단어 `glossary-box` so với số mục của bảng từ mới tr.324–335 mang số trang 새 단어 của bài, đọc từ `vocab-index.json` chỉ chứa số trang của mọi mục chỉ mục theo thứ tự in; bảng từ mới là chỉ mục chung có cả từ 기본 어휘 nên không so `vocab-grid`, mục nhiều trang tính cho mọi bài có trang 새 단어 được ghi; chép đúng số in, số in sai sửa qua danh sách `corrections` có trang làm bằng chứng: tr.328 hai mục in 6 thay cho 36, tr.330 một mục in 27 thay cho 270). Thay `reconcile-appendix-b3.py` cũ, vốn luôn thoát 1 vì đọc sai trường (`correctOrder`, `items` của match, đáp án fill) và đòi đủ mọi khoá văn hoá. Thư mục `reconcile-fixtures/` có ba chương hợp lệ thoát 0 (xếp thứ tự, nối, điền, câu hỏi và ảnh văn hoá, từ mới; một chương miễn đáp án qua `no-answer.txt`, một chương có số trang 새 단어 in sai đã sửa qua `corrections`) và mười chương lỗi (thiếu `sampleAnswer`, đề văn hoá chưa dịch, câu hỏi văn hoá con chưa dịch, track thiếu cue, số mục 새 단어 lệch, hộp 새 단어 nhồi từ 기본 어휘, thiếu mục nhiều trang, thiếu `vocab-index.json`, số trang 새 단어 in sai chưa sửa, bản sửa không khớp số in).
- `make-unit-specs.py` và `spec-b3-uNN.md`: đề việc cho từng bài.

## 12. Điểm chưa chắc

1. Ranh giới phụ lục văn hoá và đáp án ở trang dùng chung 2–3 bài (±1 trang). Phiên số hoá đọc tới tiêu đề bài kế tiếp.
2. Số chỗ trống của đoạn điền ở 쓰기 1-Q2 là xấp xỉ (5–13).
3. Mã màu là màu in đã làm tròn, chưa phải token.
4. Số mục chấm tự động (190–210) và số slot ảnh (khoảng 410) là ước lượng theo dạng bài.
5. Trang ví dụ của tư liệu ở mục 5 có thể lệch ±1 trang trong cùng phần.

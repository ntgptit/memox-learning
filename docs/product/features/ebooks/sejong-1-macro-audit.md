# Macro Audit cấu trúc — 세종학당 한국어 1 (`sejong/1`)

> Đầu ra của `WBS-SJ-B1-01` (kế hoạch: [`docs/plans/ebook-sejong-wbs.md`](../../../plans/ebook-sejong-wbs.md)). Tài liệu chỉ mô tả cấu trúc trang, số bài, dạng bài, hệ màu và khoảng trống schema. Nó không trích lời thoại, bài đọc, câu hỏi, đáp án hay hình của sách (EB8). `track-map.json` và danh mục nhân vật, slot ảnh nằm ngoài git (mục 10).

## 1. Tổng quan

- **Nguồn:** PDF 280 trang, không có lớp chữ (chữ đã thành nét), render 200 DPI thành ảnh 1481×2000. Bản tiếng Việt, chú thích song ngữ Hàn–Việt in ngay trên trang.
- **`pageFileOffset = 1`:** số file ảnh = số trang in + 1 (`p022.jpg` là tr.21). Kiểm bằng số trang in ở mục lục, các trang bài và phụ lục.
- **Cách khảo sát (2026-12-26):** xem cả 280 trang trên 24 contact sheet. Đọc ở cỡ lớn: bìa, mục lục, trọn Bài 1, 5, 10, 15, 20, bốn `종합 문제`, phụ lục. Các bài còn lại đếm trên contact sheet và đối chiếu số câu với phụ lục đáp án.

| Phần | Trang in | File ảnh | Số trang | Số hoá |
|---|---|---|---|---|
| Bìa, bìa lót, trang bản quyền, trang tên sách | 0–3 | p001–p004 | 4 | Chỉ bìa (vẽ lại) |
| 발간사, 머리말 (Hàn và Việt) | 4–7 | p005–p008 | 4 | Không |
| 일러두기 (Hàn và Việt) | 8–11 | p009–p012 | 4 | Không |
| 단원 구성 | 12–15 | p013–p016 | 4 | Không |
| 교재 구성표 | 16–17 | p017–p018 | 2 | Đối chiếu ngữ pháp, từ vựng |
| 목차 (có QR chung cho phần nghe) | 18–19 | p019–p020 | 2 | Đối chiếu tên bài |
| Trang cam trang trí, nửa trái của trang mở Bài 1 | 20 | p021 | 1 | Không |
| 20 bài × 12 trang + 4 `종합 문제` × 2 trang | 21–268 | p022–p269 | 248 | Có, 24 chương |
| Phụ lục 답안과 듣기 지문 | 269–277 | p270–p278 | 9 | Nguồn đáp án và `transcriptFallback` |
| Trang trắng, bìa sau | 278–279 | p279–p280 | 2 | Không |

Cộng: 21 + 248 + 9 + 2 = 280.

- **Audio:** 20 file `1_01.mp3`…`1_20.mp3`, tổng 3.466.395 ms (57,8 phút). Mỗi bài đúng một track, `종합 문제` không có audio.
- **Số bài tập:** 220 bài đánh số trong 20 bài (546 câu chấm được, khoảng 721 ô trả lời) và 80 câu trắc nghiệm ở 4 `종합 문제`. Tổng **300 bài / 626 câu chấm được**. Thêm 40 bài mở không có đáp án in.

## 2. Bảng 24 chương

`종합 문제` là chương riêng (6, 12, 18, 24), nên từ Bài 6 trở đi `chapterNumber` lệch với số bài in.

| Ch. | `unitId` | Bài in | Tên tiếng Hàn | Trang in | File ảnh | Track (trang QR) | Accent |
|---|---|---|---|---|---|---|---|
| 1 | `unit-01` | 1과 | 저는 한국 사람이에요 | 21–32 | p022–p033 | `track-001` (28) | primary |
| 2 | `unit-02` | 2과 | 회사원이 아니에요 | 33–44 | p034–p045 | `track-002` (40) | primary |
| 3 | `unit-03` | 3과 | 저도 드라마를 좋아합니다 | 45–56 | p046–p057 | `track-003` (52) | primary |
| 4 | `unit-04` | 4과 | 여기가 지훈 씨의 학교입니까? | 57–68 | p058–p069 | `track-004` (64) | primary |
| 5 | `unit-05` | 5과 | 날씨가 좋지 않아요 | 69–80 | p070–p081 | `track-005` (76) | primary |
| 6 | `unit-06` | — | 종합 문제 (1과~5과) | 81–82 | p082–p083 | — | secondary |
| 7 | `unit-07` | 6과 | 친구한테 편지를 써요 | 83–94 | p084–p095 | `track-006` (90) | primary |
| 8 | `unit-08` | 7과 | 지금 어디에 있어요? | 95–106 | p096–p107 | `track-007` (102) | primary |
| 9 | `unit-09` | 8과 | 토요일에 친구를 만났어요 | 107–118 | p108–p119 | `track-008` (114) | primary |
| 10 | `unit-10` | 9과 | 저는 수영을 못해요 | 119–130 | p120–p131 | `track-009` (126) | primary |
| 11 | `unit-11` | 10과 | 같이 점심을 먹을까요? | 131–142 | p132–p143 | `track-010` (138) | primary |
| 12 | `unit-12` | — | 종합 문제 (6과~10과) | 143–144 | p144–p145 | — | secondary |
| 13 | `unit-13` | 11과 | 떡볶이는 매워서 잘 못 먹어요 | 145–156 | p146–p157 | `track-011` (152) | primary |
| 14 | `unit-14` | 12과 | 운동화를 좀 보고 싶어요 | 157–168 | p158–p169 | `track-012` (164) | primary |
| 15 | `unit-15` | 13과 | 케이 팝(K-pop) 댄스를 출 수 있어요? | 169–180 | p170–p181 | `track-013` (176) | primary |
| 16 | `unit-16` | 14과 | 고향에 가기 전에 여행을 할 거예요 | 181–192 | p182–p193 | `track-014` (188) | primary |
| 17 | `unit-17` | 15과 | 약을 먹은 후에 푹 쉬세요 | 193–204 | p194–p205 | `track-015` (200) | primary |
| 18 | `unit-18` | — | 종합 문제 (11과~15과) | 205–206 | p206–p207 | — | secondary |
| 19 | `unit-19` | 16과 | 여기에서 서울역까지 어떻게 가요? | 207–218 | p208–p219 | `track-016` (214) | primary |
| 20 | `unit-20` | 17과 | 집들이에 뭘 사 가야 돼요? | 219–230 | p220–p231 | `track-017` (226) | primary |
| 21 | `unit-21` | 18과 | 길이 막히니까 공연장까지 지하철로 갑시다 | 231–242 | p232–p243 | `track-018` (238) | primary |
| 22 | `unit-22` | 19과 | 저랑 같이 사러 가요 | 243–254 | p244–p255 | `track-019` (250) | primary |
| 23 | `unit-23` | 20과 | 어머니께서 꽃을 좋아하세요 | 255–266 | p256–p267 | `track-020` (262) | primary |
| 24 | `unit-24` | — | 종합 문제 (16과~20과) | 267–268 | p268–p269 | — | secondary |

**Màu chương:** sách không chia cụm màu theo bài. Cả 20 bài dùng một cặp cam và tím; chỉ `종합 문제` dùng tím oải hương. Accent ở bảng là đề xuất: `primary` cho bài học, `secondary` cho ôn tập.

**`books.json`:** chương dài ngắn khác nhau (12 và 2 trang) nên cần `chapterRanges` theo bảng trên thay cho số trang cố định, `chapterCount: 24`, `pageFileOffset: 1`, `audio.fileNaming: "track-map"`.

## 3. Mẫu trang và `pageKind`

### 3.1 Bài học: 12 trang

| Vị trí | `pageKind` | Tiêu đề in | Thành phần | Khối chính |
|---|---|---|---|---|
| +0 | `chapter-opener` | N과 | Huy hiệu dấu phẩy, tên bài Hàn–Việt, tranh nét trắng, 학습목표 (2 ý), danh sách từ vựng và ngữ pháp, 생각하기 (2 câu) | `chapter-opener`, `illustration`, `page-note` |
| +1 | `vocab` | 어휘 및 표현 | 1–3 nhóm từ; mỗi mục có ảnh, từ, nghĩa, câu ví dụ, bản dịch câu | `vocab-grid` (khoảng trống G1) |
| +2 | `vocab` | Part 01 | 표현: 2–4 tranh kèm mẫu câu hoặc hội thoại ngắn; đôi khi thêm một nhóm từ | `vocab-grid`, `example-box`, `dialogue` |
| +3 | `grammar` | 문법 | Hộp ngữ pháp 1 và 연습 I | `grammar-box`, `cue-table`, `exercise-*` |
| +4 | `grammar` | Part 01 | Hộp ngữ pháp 2 và 연습 II | như trên |
| +5 | `practice` | 어휘 및 문법 연습 | Bài 1 (có khi cả bài 2) | `exercise-*` |
| +6 | `practice` | Part 01 | Bài 2–3 | `exercise-*` |
| +7 | `listening` | 듣고 말하기 | 2 câu khởi động, **QR audio**, ảnh chụp kiểu polaroid, cảnh hội thoại lớn | `speaking-drill` hoặc `page-note`, `listening-transcript`, `illustration` |
| +8 | `listening` | Part 02 | Bài 1–3 của phần nghe | `exercise-*` |
| +9 | `reading` | 읽고 쓰기 | Khung bài đọc nền tím nhạt, minh hoạ, đôi khi bảng từ | `reading-passage` / `artifact-card`, `glossary-box` |
| +10 | `reading` | Part 02 | Bài 1–3 của phần đọc | `exercise-*` |
| +11 | `task` | 말하기·쓰기 과제 | 말하기: 2 câu hỏi trong khung điện thoại; 쓰기: bài mẫu và 6 dòng kẻ | `speaking-drill`, `example-box`, `exercise-write` |

Trang +1 và +2 luôn là một cặp trái–phải, tương tự với +3/+4, +5/+6, +7/+8, +9/+10. Trang +0 và +11 đứng một mình. **QR luôn ở +7, còn câu hỏi nghe ở +8.** Bản ebook không vẽ mã QR: nút nghe của track nằm đúng chỗ đó ở +7, còn +8 không có nút nghe (chủ dự án chốt 2026-12-26).

### 3.2 Chỗ lệch mẫu

| Bài (chương) | Trang in | Lệch |
|---|---|---|
| Bài 3 (ch.3) | 48–51 | Ba trang ngữ pháp (연습 I–III), nên chỉ còn một trang `practice` (tr.51) |
| Bài 10 (ch.11) | 134–135 | Ba điểm ngữ pháp trên hai trang: tr.134 có hai hộp và không có bài tập; tr.135 có 연습 I (bảng), hộp thứ ba, 연습 II |
| Bài 8 (ch.9) | 117 | Trang câu hỏi đọc chỉ có 2 bài |
| Bài 3, 7, 8, 15, 16, 19 | 47, 97, 109, 195, 209, 245 | Trang +2 có thêm một nhóm từ trước phần 표현 |
| Bài 8, 10 | 108, 132 | Từ vựng số đếm: lưới số không có câu ví dụ |
| Bài 15 | 194 | Từ vựng là sơ đồ cơ thể có đường dẫn và vòng khoanh |
| Bài 20 | 256 | Hai nhóm 보통말/높임말 dùng cùng tranh, chỉ đổi người được khoanh |
| Bài 5, 9 | 73, 123 | Một hộp ngữ pháp có hai mẫu và hai bảng chia |
| Bài 16, 18 | 210, 234 | Hộp có hai nghĩa và hai bảng chia; tr.234 có thêm hai tranh kèm hai hội thoại mẫu |
| Bài 5, 6, 11, 12, 15 | 72, 87, 147, 161, 197 | Chú ý thêm: hộp "!" (72 có hai hộp), hộp bóng đèn (147), chú thích trỏ sang bài khác (197) |

**Bảng từ kính lúp** có ở tr.30, 40, 42, 54, 59, 66, 92, 128, 154, 158, 159, 161, 166, 178, 202, 216, 228, 240, 252, 264. Không có ở Bài 5, 7, 8, 10, 14.

**Thể loại bài đọc:** Bài 6 thư, Bài 8 nhật ký kèm lịch, Bài 10 tin nhắn, Bài 17 e-mail, Bài 19 tin nhắn nhóm. Các bài khác là đoạn văn ngắn.

### 3.3 `종합 문제`: 2 trang

Hai trang `chapter-test`, huy hiệu Part 03, bố cục hai cột, 20 câu trắc nghiệm bốn lựa chọn, không audio. Mỗi nhóm câu có một 보기 đã đánh dấu sẵn.

| Chương | Nhóm câu |
|---|---|
| 6 | 1–5 (có tranh), 6–10, 11–18, 19–20 (chủ đề) |
| 12 | 1–5 (có tranh), 6–20 |
| 18 | 1–10, 11–18, 19–20 (chủ đề) |
| 24 | 1–10, 11–18, 19–20 (chủ đề) |

Nên bật `studyGuideMode: 'after-check'` cho cả hai trang.

### 3.4 Ngữ pháp theo bài (42 hộp)

| Bài | Ngữ pháp | Bài | Ngữ pháp |
|---|---|---|---|
| 1 | 이다 · 은 | 11 | -어서 · -고 싶다 |
| 2 | 이 · 이 아니다 | 12 | -지만 · 보다 |
| 3 | -습니다/-습니까 · 을 · 도 | 13 | -을 수 있다 · -고 있다 |
| 4 | 과/하고 · 의 | 14 | -기 전에 · -으려고 |
| 5 | -어요 · -지 않다 (안) | 15 | -은 후에 · -으세요 |
| 6 | 에게/한테 · 만 | 16 | 에서, 까지 · -으십시오 |
| 7 | (장소)에 · 에서 | 17 | -어야 되다 · -고요 |
| 8 | -었- · (시간)에 | 18 | 으로 · -으니까 |
| 9 | 부터 · -지 못하다 (못) | 19 | -으러 · 이랑 |
| 10 | -을까 · -읍시다 · -고 | 20 | 께서 · -으시- |

Phần giới thiệu của sách ghi 44 mục ngữ pháp và 288 từ. Số hộp đếm được là 42; phần chênh có thể do cách tính mẫu kép. Số từ chưa đếm lại.

## 4. Danh mục dạng bài

"Bài" là một số thứ tự in (연습 I, II, III tính mỗi cái một bài). "Câu" là một mục 1), 2)… hoặc một số trong 연습. "Ô" là một chỗ trả lời; số ô là ước lượng vì có câu tính được theo hai cách.

### 4.1 Số bài/số câu theo bài học

| Bài (ch.) | 문법 연습 | 어휘 및 문법 | 듣기 | 읽기 | Tổng bài | Tổng câu | Ô ≈ |
|---|---|---|---|---|---|---|---|
| 1 (1) | 2/4 | 3/13 | 3/5 | 3/7 | 11 | 29 | 37 |
| 2 (2) | 2/8 | 3/8 | 3/3 | 3/8 | 11 | 27 | 30 |
| 3 (3) | 3/9 | 3/8 | 3/3 | 3/8 | 12 | 28 | 47 |
| 4 (4) | 2/4 | 3/11 | 3/6 | 3/9 | 11 | 30 | 32 |
| 5 (5) | 2/4 | 3/8 | 3/6 | 3/6 | 11 | 24 | 37 |
| 6 (7) | 2/5 | 3/9 | 3/4 | 3/6 | 11 | 24 | 39 |
| 7 (8) | 2/6 | 3/11 | 3/7 | 3/6 | 11 | 30 | 49 |
| 8 (9) | 2/6 | 3/10 | 3/7 | 2/4 | 10 | 27 | 38 |
| 9 (10) | 2/8 | 3/8 | 3/7 | 3/4 | 11 | 27 | 41 |
| 10 (11) | 2/6 | 3/10 | 3/6 | 3/3 | 11 | 25 | 42 |
| 11 (13) | 2/4 | 3/11 | 3/6 | 3/4 | 11 | 25 | 28 |
| 12 (14) | 2/5 | 3/10 | 3/6 | 3/5 | 11 | 26 | 37 |
| 13 (15) | 2/4 | 3/11 | 3/6 | 3/6 | 11 | 27 | 31 |
| 14 (16) | 2/7 | 3/10 | 3/6 | 3/4 | 11 | 27 | 31 |
| 15 (17) | 2/4 | 3/12 | 3/6 | 3/11 | 11 | 33 | 33 |
| 16 (19) | 2/6 | 3/10 | 3/6 | 3/4 | 11 | 26 | 34 |
| 17 (20) | 2/4 | 3/12 | 3/6 | 3/9 | 11 | 31 | 37 |
| 18 (21) | 2/6 | 3/9 | 3/6 | 3/7 | 11 | 28 | 34 |
| 19 (22) | 2/4 | 3/12 | 3/6 | 3/6 | 11 | 28 | 35 |
| 20 (23) | 2/4 | 3/10 | 3/6 | 3/4 | 11 | 24 | 29 |
| **Cộng 20 bài** | **41/108** | **60/203** | **60/114** | **59/121** | **220** | **546** | **721** |
| 4 `종합 문제` | — | — | — | — | 80 | 80 | 80 |
| **Toàn sách** | | | | | **300** | **626** | **801** |

### 4.2 Theo dạng bài

| Dạng | Bài | Câu | Khối Core v2 | Ghi chú |
|---|---|---|---|---|
| Điền chỗ trống tự do, có hoặc không có từ gốc trong ngoặc | 38 | 91 | `exercise-fill` | Nhiều câu là hội thoại hai lượt |
| Điền từ ngân hàng từ 보기 | 35 | 92 | `exercise-fill` + `wordBank` | Có ngân hàng bằng ảnh, ngân hàng riêng từng câu (G5) |
| O/X | 26 | 106 | `exercise-choice` | Phần nghe của 16/20 bài có một bài O/X 4 câu; Bài 4, 15, 17 có dạng ô thẻ |
| Chọn tranh ①–④ | 32 | 34 | `exercise-choice` có ảnh | Một số bài chỉ có 3 lựa chọn |
| Điền ô âm tiết | 20 | 38 | `exercise-fill` + surface mới (G2) | Có ở cả 20 bài, luôn là bài đọc số 1; Bài 8 là dạng sửa câu |
| Chọn một trong hai ngay trong dòng (chip vàng/xanh) | 19 | 60 | `exercise-fill` với đoạn `choice` | |
| Nối hai cột | 11 | 40 | `exercise-match` | |
| Chọn câu ①–④ bằng chữ | 9 | 9 | `exercise-choice` | Bài 5 hỏi câu **sai** |
| Sắp xếp tranh theo thứ tự | 7 | 7 | `exercise-order` | Bài 15 dùng 2/3 tranh, Bài 17 dùng 2/4 tranh (G4) |
| Ghép gốc từ với đuôi từ hai ngân hàng | 6 | 24 | `exercise-fill` + `wordBank` | |
| Sắp xếp từ thành câu | 3 | 8 | `exercise-order` | Bài 18 có từ cố định xen giữa (G6) |
| Điền danh từ và tiểu từ theo hai màu ô | 3 | 10 | `exercise-fill` | Bài 6, 7, 18 (G5) |
| Chọn nhiều đáp án | 3 | 3 | `exercise-choice` `multiple` | Bài 14 điền 3 trong 5 vào ô |
| Bảng chia động từ | 2 | 9 | `exercise-table` | Bài 3, 10 |
| Nối ba cột | 2 | 6 | `exercise-set` gồm hai `exercise-match` (G3) | Bài 5, 12 |
| Bảng ghi số tranh | 2 | 6 | `exercise-table` + `illustration-gallery` | Bài 14, 16 |
| Viết lại câu | 1 | 2 | `exercise-write` có đáp án | Bài 20 |
| Nối một với nhiều | 1 | 1 | `exercise-choice` `multiple` (G3) | Bài 10 |
| Trắc nghiệm `종합 문제` | 80 | 80 | `exercise-choice` | |

### 4.3 Bài không có đáp án in

| Loại | Số lượng | Cách số hoá |
|---|---|---|
| 말하기 1 (mỗi bài một, gồm 2 câu hỏi trong khung điện thoại) | 20 bài, 40 câu hỏi | `speaking-drill`, không chấm |
| 쓰기 1 (có bài mẫu 보기) | 20 bài | `exercise-write`, không chấm; bài mẫu là nội dung in, không phải đáp án |
| 생각하기 ở trang mở bài | 40 câu hỏi | `page-note`, không chấm |
| Câu khởi động trước khi nghe | 40 câu hỏi | `speaking-drill` hoặc `page-note`, không chấm |

Không tự viết đáp án mẫu cho nhóm này (Luật 13). Mọi bài khác đều có đáp án ở phụ lục.

## 5. Audio

- QR nhìn thấy ở cả 20 trang +7. QR ở mục lục (tr.19) là liên kết chung, không ứng với track nào. Chưa giải mã QR.
- **Ghép file với bài đã xác nhận bằng nội dung:** nhận dạng giọng nói cả 20 file, so tình huống và người nói với phần 듣기 지문; khớp 20/20.
- Mỗi file có ba đoạn: lời dẫn, hội thoại một lượt, rồi phần nghe và nhắc lại từng câu. Hội thoại kết thúc quanh giây 42–76; phần nhắc lại chiếm hơn nửa thời lượng.
- Phụ lục **không in** lời dẫn và lời nhắc của phần nhắc lại. `transcriptFallback` chỉ nên chứa phần in; việc phần nhắc lại không có trong lời thoại ghi vào `ui-gaps.md`.
- `track-map.json` qua `checkTrackMap` với 0 lỗi, 0 cảnh báo.

## 6. Hệ màu, chữ và motif

### 6.1 Màu đo từ ảnh quét

| Vai trò trong sách | RGB đo | Trang đo | Trên trắng | Trên `#1A1A1A` |
|---|---|---|---|---|
| Nền trang mở bài, dải tiêu đề, nhãn 연습, từ khoá trong ví dụ | `#F9A13F` | p022–p033 | 2,06 | 8,45 |
| Dải tiêu đề, huy hiệu số bài, tiêu đề nhóm | `#774E86` | p022–p033 | 6,53 | 2,67 |
| Nhãn ngữ pháp, 의미/형태, phần biến đổi | `#F0594E` | p025, p026 | 3,36 | 5,17 |
| Highlight mẫu ngữ pháp | `#FFF69D` | p025 | 1,11 | 15,68 |
| Cột đầu bảng chia | `#FEE6CE` | p025 | 1,21 | 14,44 |
| Sọc chéo khung ngữ pháp | `#FFEBD3` | p025 | — | — |
| Nền trang | `#EAEBED` | mọi trang bài | 1,19 | 14,59 |
| Viền thẻ, huy hiệu Part 01 | `#57585A` | p023, p024 | 7,12 | 2,44 |
| Huy hiệu Part 02 | `#88898D` | p030 | 3,49 | 4,98 |
| Chữ dịch tiếng Việt | `#939395` | p024 | 3,07 | 5,68 |
| Chip chọn vàng / xanh | `#FEE191` / `#B8E5FA` | p028 | 1,28 / 1,34 | 13,59 / 12,95 |
| Khung bài đọc / khung bài mẫu | `#E1D9E4` / `#EAE5EC` | p031 / p033 | 1,38 / 1,24 | 12,64 / 14,02 |
| Ngân hàng ảnh | `#E6E7E9` | p030 | — | — |
| Bong bóng hỏi / trả lời của khung điện thoại | `#2E435E` / `#5DC2B2` | p033 | 10,09 / 2,14 | 1,72 / 8,14 |
| `종합 문제`: huy hiệu, số câu, viền 보기 | `#7E78B8` | p082 | 3,99 | 4,36 |
| Phụ lục: dải đầu trang / thanh tên bài | `#C5D3DC` / `#648596` | p270 | 1,53 / 3,93 | 11,38 / 4,42 |
| Bìa: nền / chữ và nhãn đỏ san hô / cỏ | `#FFEFDB` / `#F15A4F` / `#AAC582` | p001 | 1,13 / 3,33 / — | 15,43 / 5,23 / — |

### 6.2 Điều chỉnh để đạt WCAG AA

Bản in có nhiều cặp không đạt AA: chữ trắng trên cam (2,06), từ khoá cam trên trắng (2,06), chữ dịch xám (3,07), chữ trắng trên đỏ san hô (3,36), chữ trắng trên tím oải hương (3,99), chữ xám trong chip chọn.

| Token đề xuất | Nền sáng | Tỉ lệ trên trắng | Nền tối | Tỉ lệ trên `#1A1A1A` |
|---|---|---|---|---|
| Cam, dùng cho chữ | `#A85B00` | 5,05 | `#F9A13F` | 8,45 |
| Cam, dùng làm nền | `#F9A13F` với chữ `#1A1A1A` | 8,45 (chữ trên nền) | giữ nguyên | 8,45 |
| Tím | `#774E86` | 6,53 | `#C9A2DA` | 8,01 |
| Đỏ san hô ngữ pháp | `#C8372D` | 5,20 | `#FF8A80` | 7,62 |
| Tím oải hương ôn tập | `#5F58A0` | 6,19 | `#B9B4E8` | 8,91 |
| Chữ dịch | `#6A6B6F` | 5,32 | `#939395` | 5,68 |
| Xanh ngọc, dùng cho chữ và viền | `#1F7F72` | 4,84 | `#5DC2B2` | 8,14 |

Tỉ lệ trên tính với nền trắng và `#1A1A1A`. Khi có màu giấy thật của kit thì đo lại, nhất là trên nền `#EAEBED` và `#E1D9E4`.

### 6.3 Chữ và motif

- **Chữ:** tiêu đề phần và tên bài dùng sans rất đậm, góc cạnh; nội dung Hàn dùng sans thường; tiếng Việt dùng sans nhân văn, màu xám, đứng ngay dưới hoặc cạnh câu Hàn. Không có chữ serif. PDF đã chuyển chữ thành nét vẽ nên không đọc được tên phông; họ chữ dưới đây xác định ngày 2026-12-26 bằng cách dựng từng phông ứng viên rồi so chồng với trang PDF (Bài 1, trang 21–32). Trang rộng 532,913 pt.

  | Vai trò | Họ chữ | Độ đậm | Cỡ (pt) |
  |---|---|---|---|
  | Tiêu đề phần, tên bài, số lớn `01`/`02` | Gmarket Sans | 700 | theo từng băng |
  | Số thứ tự `1`, `2`, `3` | Gmarket Sans | 700 | 13,0 |
  | Đề bài, từ vựng, giải thích | NanumBarunGothic | 400/700 | theo từng khối |
  | Ô trong bảng ngữ pháp | NanumBarunGothic | 400 | 10,4 |
  | Câu bài tập, đoạn đọc | NanumSquare | 400 | theo từng khối |
  | Nút chọn trong câu | NanumSquare | 400 | 11,9 |
  | Chữ trong ô viết | NanumSquare | 400 | 15,4 |
  | Nhãn dưới lá cờ | NanumSquare | 400 | 11,0 |
  | Chú thích cạnh ảnh | NanumSquare | 400 | 11,1 |
  | Chữ trong hình điện thoại | NanumSquare | 700 | 9,8 |
  | Bong bóng thoại trên ảnh | NanumSquare | 700, thêm viền chữ 0,25 pt | 10,5 |
  | Tiếng Việt | Source Sans 3 (thay Myriad Pro là phông trả phí) | 400/600/700 | theo từng khối |
- **Motif cần giữ:** huy hiệu số bài hình dấu phẩy tím; hai dải màu lệch tầng ở đầu cặp trang (Part 01 tím trước cam, Part 02 cam trước tím); thẻ trắng viền xám đậm, bóng sọc chéo, góc giấy gập ở trang phải; nhãn nhóm từ hình bong bóng thoại; khung sọc chéo quanh ngữ pháp; nhãn 연습 dạng ruy băng cam.
- **Linh vật:** một cô gái áo vàng ở Part 01, một bạn nam tóc xoăn đỏ ở Part 02, một bạn nam cầm kính lúp ở 생각하기, ba biểu tượng nhỏ hỏi/nghe/đọc. Vẽ một lần ở mức series.
- **Phong cách tranh không đồng nhất:** sách trộn tranh vector phẳng, tranh nét ở phần 표현 và ảnh chụp ở trang nghe. Bản số hoá vẽ lại theo một Style Bible duy nhất.

## 7. Tái sử dụng và phần riêng của kit

- **Dùng nguyên từ Core:** `reading-passage`, `glossary-box`, `exercise-match`, `exercise-choice`, `exercise-order`, `exercise-table`, `exercise-write`, `artifact-card` (thư, tin nhắn, e-mail), `listening-transcript`, `flagCode` cho cờ quốc gia.
- **Vẽ ở kit `series/sejong`:** khung trang hai dải màu và huy hiệu Part, trang mở bài, nhãn nhóm từ, hộp ngữ pháp 의미/형태/정보, nhãn 연습, chip chọn hai màu, ô âm tiết, khung điện thoại 말하기, ảnh polaroid.
- Chưa thấy dạng nào **bắt buộc** khối `custom`. Mọi dạng đều biểu diễn được bằng khối lõi, với các quyết định ở mục 8.

## 8. Khoảng trống schema và kit

| Mã | Trường hợp | Nơi gặp | Hướng xử lý đề xuất |
|---|---|---|---|
| **G1** | Mục `vocab-grid` không có trường câu ví dụ kèm bản dịch và từ khoá tô màu | Hầu hết trang +1 và nhiều trang +2 | Quyết định trước pilot: mở rộng tương thích ngược cho mục từ, hoặc ghép `vocab-grid` với `example-box` trong một khung. Đây là khoảng trống lớn nhất |
| **G2** | Ô âm tiết có âm tiết in sẵn và ô trống | 20 bài, trang +10 | `exercise-fill` với `surface` mới do kit vẽ; chấm bỏ qua khoảng trắng |
| **G3** | Nối ba cột; nối một với nhiều | tr.79, 167; tr.141 | Ba cột: `exercise-set` gồm hai phép nối. Một–nhiều: `exercise-choice` nhiều đáp án |
| **G4** | Chỉ xếp một phần số tranh | tr.201, 227 | `exercise-order` đòi đủ mọi token, nên dùng hai ô chọn trong `exercise-fill` |
| **G5** | `wordBank` chỉ có một danh sách chữ cho cả khối | Ngân hàng riêng từng câu: tr.89, 150, 174. Hai màu: tr.89, 101, 236. Kèm ảnh: tr.29, 77 | Tách mỗi câu một khối; đặt ảnh bằng `illustration-gallery`; màu do kit |
| **G6** | Sắp xếp từ có từ cố định giữa câu | tr.237 | `exercise-fill` nhiều ô, hoặc coi từ cố định là phần in sẵn |
| **G7** | Hộp ngữ pháp có tranh, câu mẫu, bảng chia, ghi chú, hai nghĩa hoặc hai mẫu | 42 hộp; nặng nhất tr.72, 73, 123, 134, 210, 234 | Ghép `grammar-box`, `illustration`, `cue-table`, `page-note` trong một khung |
| **G8** | Tranh chứa chữ hoặc số cần để trả lời | Lịch 115, 177; đồng hồ 136; bảng giá 163; thực đơn 161; bản đồ 253; nhãn tên 89, 161 | Không vẽ chữ vào ảnh (EB15): dựng bằng HTML, `labeled-diagram` hoặc bảng |
| **G9** | Bong bóng thoại trong tranh cảnh nghe | Hầu hết trang +7 | Lớp chữ HTML đè lên tranh. Bong bóng có thể trùng lời thoại, nhưng sách in công khai nên không phải lộ đáp án |
| **G10** | Audio ở trang +7, câu hỏi ở trang +8 | 20 bài | Một khối giữ track ở +7; khối câu hỏi ở +8 không khai báo lại track. Lời thoại chỉ mở sau khi kiểm |
| **G11** | Hotspot của `labeled-diagram` không có câu ví dụ | tr.194 | Sơ đồ chỉ gắn nhãn, câu ví dụ đặt ở lưới bên dưới (cùng quyết định với G1) |
| **G12** | Câu có "đáp án là không điền gì" | tr.111 | `acceptedAnswers` cần chuỗi khác rỗng: dùng ký hiệu đúng như phụ lục in và nêu trong hướng dẫn |
| **G13** | Hai chỗ trống, một lựa chọn trả lời cho cả hai | tr.81–82, câu 8 và 16 | Giữ một câu trắc nghiệm, đề có hai chỗ trống |
| **G14** | 보기 đã đánh dấu sẵn | 4 `종합 문제` | Mục `given` hoặc `example-box`; không tính điểm |
| **G15** | Chú thích tiếng Việt in khắp trang | Toàn sách | `language-purity` cấm tiếng Việt trong tài liệu gốc: đưa hết sang lớp dịch, dùng đúng bản dịch in |
| **G16** | `speaking-drill` cần ít nhất một dòng mẫu, còn sách chỉ in câu hỏi | Trang +11 | Dùng câu hỏi in làm dòng mẫu, biến thể khung điện thoại |

## 9. Trang khó và điểm cần ghi ở `ui-gaps.md`

Giữ nguyên bản in và phụ lục, không tự sửa (Luật 13):

- **Bài 10, 연습 II:** thứ tự đáp án 1 và 2 ở phụ lục ngược với thứ tự câu ở tr.135.
- **Bài 19, 어휘 및 문법 연습:** đáp án của bài 3 bị in số "2".
- **Dấu "/" ở phụ lục có hai nghĩa:** thường ngăn các ô trong một câu, nhưng ở Bài 17 lại ngăn hai cách viết đều đúng. Bài 4 và Bài 9 có đáp án thay thế ghi bằng ký hiệu khác. Người số hoá phải quyết từng câu.
- **Bài 3, bài từ vựng 1:** phụ lục dùng dạng từ điển.
- **Bài 20, 연습 II câu 2:** thì của đáp án không khớp ngữ cảnh câu; giữ theo phụ lục.
- **Bài 1:** nghề của cùng một nhân vật khác nhau giữa bài đọc (tr.30) và bài mẫu (tr.32).
- **Tên riêng:** phần tiếng Việt viết nhân vật 지훈 theo hai cách, Jihun và Ji-hun.
- **Nhãn in không thống nhất:** 종합 문제 / 종합문제; tên phụ lục ở mục lục khác tên ở trang phụ lục; tên Bài 17 ở phụ lục viết cách chữ khác.
- **Lời thoại vắt trang** trong phụ lục ở Bài 5, 6, 14: ghép đủ trước khi nhập.

Trang tốn công nhất: 72–73, 134–135 (mật độ ngữ pháp), 108 và 194 (từ vựng đặc biệt), 161–163 và 177 (dữ liệu trong tranh), 236–237.

## 10. Tài liệu ngoài git

Ở `EBOOK_WORKSPACE`, thư mục `sejong-1/`:

- `track-map.json`: 20 track, chương 1–24, trang in của QR, `dur_ms`.
- `cast-and-art-inventory.md`: nhân vật và slot ảnh của bìa và Bài 1.
- `scans/`, `sheets/`, `audio/`, `audio-probe.json`, `asr/`: đầu vào.

## 11. Điểm lệch với kế hoạch và điểm chưa chắc

**Cần sửa ở kế hoạch hoặc brief:**

- Dải trang ghi là file ảnh trong brief thực ra là số trang in: Bài 1 là p022–p033 (không phải p021–p032), `종합 문제` 1 là p082–p083, phụ lục là p270–p278.
- WBS ghi màu chính "cam san hô `#E85D3B`". Màu này không khớp mẫu đo nào: bìa là `#F15A4F`, ruột sách là cam `#F9A13F` và tím `#774E86`.
- WBS tả Lisa "tóc sáng". Trong sách, Lisa có da nâu sẫm và tóc đen búi cao; người tóc vàng là Natasha.
- WBS xếp Sabina, Mark, Juan vào tuyến nhân vật chung; tôi không thấy ba tên này trong Tập 1. Xiaoyu đã có ở Tập 1 (Bài 13, 15, 17, 19), sớm hơn WBS ghi.
- `README.md` của khu Ebook chưa có dòng trỏ tới tài liệu này.

**Cần chủ dự án quyết:**

- **Quyền sử dụng:** bìa sau (p280) ghi sách là hàng không bán do 세종학당재단 phát hành và **cấm mọi hành vi vì lợi nhuận**. Cần xác nhận quyền trước khi công bố sách trên MemoX, nhất là nếu app có thu phí.

**Chưa chắc:**

- Số câu của 15 bài ngoài mẫu đếm trên contact sheet rồi đối chiếu phụ lục; người số hoá phải đếm lại trên ảnh gốc. Số ô chỉ là ước lượng.
- Phân biệt dấu "/" ở phụ lục (mục 9) cần quyết ở từng chương.
- Chưa giải mã QR và chưa nghe trực tiếp audio; việc ghép dựa vào nhận dạng giọng nói tự động.

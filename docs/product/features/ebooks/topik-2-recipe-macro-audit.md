# Macro Audit cấu trúc — TOPIK II 합격 레시피 (`topik/topik-2-recipe`)

> Đầu ra `WBS-EBK-TR-PREP-02` và `PREP-03` ([`ebook-topik-recipe-wbs.md`](../../../plans/ebook-topik-recipe-wbs.md)). Tài liệu này chỉ mô tả cấu trúc của cuốn sách: bản đồ trang, mẫu trang, dạng bài, số câu, track, hệ màu, thành phần trình bày và khoảng trống schema. Nó không trích câu hỏi, đáp án, lời thoại, bài đọc hay hình của sách (EB8). Bản chi tiết theo từng trang ở thư mục số hoá cục bộ ngoài git: `scratch/ebook-topik-recipe/` (`macro-audit.md`, `schema-gaps.md`, `master-slot-registry.md`, `pilot-proposal.md`, `design-analysis.md`).

## 1. Nguồn và bản đồ sách

- **Sách chính:** PDF scan 289 trang; số file `pNNN.jpg` trùng số trang in. Lớp chữ OCR nhiễu, nội dung chép bằng mắt.
- **Cuốn phụ 책 속의 책:** 117 trang; p003–p046 là 어휘와 표현 (từ vựng giải nghĩa bằng tiếng Hàn, theo chương); p047–p116 là 정답과 해설 (đáp án nhanh, lời giải, lời thoại của cả 68 track).

| Phần | Trang | Số hoá |
|---|---|---|
| Bìa, lời nói đầu, mục lục, giới thiệu, TOPIK 안내, sơ đồ dạng câu, kế hoạch học | 1–12 | Không (TOPIK 안내 tuỳ chọn) |
| 3급: trang phân cấp, 7 chương, đề thi thử | 13–152 | Có |
| 4급: trang phân cấp, 5 chương, đề thi thử | 153–200 | Có |
| 5급: trang phân cấp, 2 chương, đề thi thử | 201–238 | Có |
| 6급: trang phân cấp, 5 chương, đề thi thử | 239–288 | Có |

**23 chương trên app:** mỗi cấp gồm các chương rồi đề thi thử của cấp đó. Bốn đề thi thử ghép lại thành một đề TOPIK II đủ 50 câu Nghe, 50 câu Đọc và 4 câu Viết.

## 2. Mẫu trang của một mục (dạng câu)

| Vị trí | `pageKind` | Thành phần | Khối chính |
|---|---|---|---|
| Mở chương | `chapter-opener` | Băng chương, số chương, tên chương | `section-heading` level 1 |
| Mở mục | `exercise-page` | Ô số mục + tên, ▶ mô tả dạng, nhãn khung `<dạng> \| 황금 레시피`, thẻ công thức, khung đề nét đứt | `section-heading` level 2, `page-note` (tip), `example-box` |
| 기출 | `exercise-page` | Nhãn khung `<dạng> \| 기출문제`, lệnh, câu, cột 해설 | `exercise-choice`, `chart`, `reading-passage`, `dialogue`, `page-note` (info) |
| Ranking | `exercise-page` | Pill `Ranking N`, bảng kẻ ngang | `cue-table` |
| 예상 | `exercise-page` | Khung chữ U `예상문제`, câu đánh số lại từ 1, icon track | `exercise-choice` (có `audioCue`), `exercise-write` |
| Đề thi thử | `exam-cover`, `exam-page` | Bìa khối than; pill phần thi | `section-heading` level 1 và level 3 có `badge`, `exercise-choice`, `exercise-write` |

## 3. Số câu và audio

| Loại | Nghe | Đọc | Viết | Tổng |
|---|---|---|---|---|
| Chương luyện (기출 118, 예상 284) | 183 | 201 | 18 | 402 |
| Bốn đề thi thử | 50 | 50 | 4 | 104 |
| **Cả cuốn** | | | | **506** |

- 484 câu chọn chấm được (đáp án ở sách chính cho 기출, ở cuốn phụ cho 예상 và đề thi thử). 22 câu Viết không chấm; mỗi câu có câu mẫu hoặc bài mẫu in.
- Audio: track 01–68, liên tục. Câu Nghe 기출 không có track (lời thoại in sẵn); mọi track có lời thoại ở cuốn phụ.

## 4. Hệ màu và chữ (đo từ scan)

| Cấp | Sắc đậm | Băng chương | `chapterAccent` |
|---|---|---|---|
| 3급 | `#464569` chàm xám | `#B8BDCD` | `primary` |
| 4급 | `#533849` mận | `#C8BBCC` | `secondary` |
| 5급 | `#5A5A42` ô liu | `#B2C8AC` | `tertiary` |
| 6급 | `#705859` hồng đất | `#D7BEB9` | chờ TR-G11 |

- Màu chung: bìa than `#363C40`, đất nung `#C18A77`, hồng tro của 예상/해설 `#AF7077`, đỏ gạch của track `#BA4E4E`, san hô của Ranking `#E09B8C`, dạ quang chanh `#F0F7D3`.
- Hai họ chữ: Gothic cho khung, nhãn và lời giải; 명조 (serif) cho nội dung đề (câu hỏi, lựa chọn, lời thoại, bài đọc).

## 5. Ánh xạ sang kit `topik/topik-2-recipe`

| Dữ liệu | Hiển thị |
|---|---|
| `section-heading` level 1 có `badge` | Băng chương giấy hanji, tam giác, số chương mảnh |
| `section-heading` level 1 trên trang `exam-cover` | Bìa đề thi thử khối than |
| level 2 có `badge` | Ô vuông số mục + tên lớn |
| level 2, tiêu đề chứa ` \| ` | Nhãn khung hai ô, phần sau màu hồng tro; `subtitle` thành `▶ …` |
| level 2 còn lại | Khung chữ U `예상문제` |
| level 3 có `badge` | Pill phần thi thử |
| level 3 | Dòng `▶` |
| `page-note` `tip` / `info` / `culture` / `warning` | Thẻ 황금 레시피 có icon nồi / cột 해설 / băng TIP / vạch đỏ |
| `cue-table` | Bảng Ranking |
| `exercise-choice.options[].chart` | Thẻ biểu đồ 2×2 (TR-G3) |
| `dialogue`, `reading-passage`, lựa chọn | Chữ 명조 |

## 6. Khoảng trống schema

| Gap | Nội dung | Trạng thái |
|---|---|---|
| TR-G1 | Lời giải theo câu | Tạm dùng `page-note` `info` |
| TR-G2 | Đánh dấu bằng chứng trong bài đọc | Tạm dùng `**…**` |
| **TR-G3** | **Lựa chọn là biểu đồ** | **Đã làm:** `exercise-choice.items[].options[].chart` ([`content-schema.md`](content-schema.md)) |
| TR-G4 | Ô 원고지 | Tạm dùng `exercise-write` `surface: 'notebook'` |
| TR-G5 | Số câu in (기출 giữ số TOPIK) | Tạm ghi trong lệnh |
| TR-G6 | Dòng nguồn đề | Tạm ghi trong `page-note` |
| TR-G7 | Khối trải nhiều trang | Chưa làm |
| TR-G8 | Chế độ thi (giờ, nộp bài) | Chưa làm |
| TR-G9 | Khung chat mẫu | Chưa làm |
| TR-G10 | Sơ đồ quan hệ chữ | Chưa làm |
| TR-G11 | 4 màu cấp so với 3 `chapterAccent` | 6급 chờ thêm giá trị accent |

## 7. Lỗi in đã biết

Giữ như in theo luật 13 của đặc tả số hoá, báo chủ dự án:

- Lệnh của câu Nghe 3 in sai dạng ở tr.129 (in lệnh Đọc 10) và tr.131 (in lệnh Nghe 4–8).
- Mục lục của cuốn phụ lệch 1–2 trang so với trang thật.

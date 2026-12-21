# Macro Audit cấu trúc — Giáo trình Tiếng Hàn tổng hợp Sơ cấp 1 (`thth/so-cap-1`)

> Đầu ra của `WBS-EBK-PREP-02`. Tài liệu chỉ mô tả **cấu trúc trang, hệ thống thành phần, mẫu hình lặp lại và bảng màu chuẩn hóa** (tuân thủ tuyệt đối luật bản quyền EB8: không trích dẫn văn bản, bài tập hay hình ảnh gốc của giáo trình).

## 1. Tổng quan toàn cuốn (378 trang PDF scan)

- **Nguồn khảo sát:** `Ebook GT Tieng Han Tong Hop - So Cap 1.pdf` (378 trang, 1095×1497 px) và đối chiếu cấu trúc với `So Cap 2.pdf` (362 trang).
- **Bố cục tổng thể 3 phần lớn:**
  1. **Phần đầu & Nhập môn Hangeul (trang PDF 1–31):** bìa, lời tựa, mục lục tổng quan, bảng nguyên lý tạo âm, 21 nguyên âm, 19 phụ âm, bảng ghép âm tiết, phụ âm cuối (Batchim) và bài tập luyện viết nét — xử lý thành cụm trang đặc thù ở `WBS-EBK-VOL1-01`.
  2. **15 Bài học chính (Bài 01 → Bài 15, trung bình ~18–20 trang/bài):** lặp lại nhất quán 10 loại trang chuẩn, là lõi nhân bản cho toàn bộ Sơ cấp 1 và Sơ cấp 2.
  3. **Phụ lục cuối sách:** đáp án bài tập, lời thoại nghe, bảng tổng hợp ngữ pháp và từ vựng.

---

## 2. Danh mục 10 loại trang (`pageKind`) lặp lại xuyên suốt 15 bài

| # | `pageKind` | Mục tiêu sư phạm | Ánh xạ `Core Blocks` & `optionalCapabilities` |
|---|---|---|---|
| 1 | `chapter-opener` | Trang mở bài (số bài, chủ đề, ảnh mở đầu, 4 mục tiêu bài học) | `section-heading` (`level: 1`), `illustration`, `page-note` (mục tiêu) |
| 2 | `vocab-page` | Từ vựng cơ bản theo nhóm chủ đề | `section-heading`, `vocab-grid` (2–4 cột, ảnh + âm thanh + SRS) |
| 3 | `grammar-page` | Ngữ pháp cơ bản + bảng ví dụ song ngữ | `section-heading`, `grammar-box`, `example-box` |
| 4 | `speaking-page` | Luyện nói 3 bậc (`1 Làm quen`, `2 Luyện tập`, `3 Nâng cao`) | `section-heading` (`level: 2`), `exercise-match`, `example-box`, `dialogue`, `cue-table` |
| 5 | `listening-page` | Luyện nghe kèm audio theo track/cue | `section-heading`, `exercise-choice`, `exercise-fill`, `exercise-match` (có `EbookAudioCue`) |
| 6 | `reading-page` | Bài đọc ngắn theo nhân vật + câu Đúng/Sai + bảng điền thông tin | `section-heading`, `reading-passage`, `exercise-choice` (O/X), `exercise-fill` / `cue-table` |
| 7 | `writing-page` | Lập dàn ý + khung giấy kẻ ngang viết đoạn tự do | `section-heading`, `cue-table`, `exercise-write` (giấy kẻ ngang có gáy lò xo) |
| 8 | `pronunciation-page` | Nghe phát âm + hộp quy tắc phiên âm | `section-heading`, `example-box`, `custom` (`thth/so-cap-1:pronunciation-rule-box`) |
| 9 | `culture-page` | Bài đọc văn hoá Việt–Hàn + câu hỏi thảo luận | `section-heading`, `illustration`, `reading-passage`, `page-note` |
| 10 | `glossary-page` | Bảng từ mới cuối bài (nhiều cột) | `glossary-box` (khung mở góc trên-phải) |

---

## 3. Phân rã `coreKit` vs `optionalCapabilities` vs `custom-blocks`

- **`coreKit` (10 primitive dùng ở hầu hết các trang):**
  - `PageFrame` (khung giấy trắng ấm, chân trang chẵn/lẻ `Bài XX · NN`)
  - `ChapterHeader` (khung bo cam mơ lớn với số bài nét mảnh nổi bật)
  - `SectionHeading` (`level: 1` dải cam mơ cắt chéo cong trắng tách tiêu đề Hàn–Việt; `level: 2` thanh xám ghi có ô số cam bên trái và nhãn tiếng Việt bên phải)
  - `ExampleFrame` (khung xám đá ấm có nhãn `<Mẫu>` / `<보기>`)
  - `DialogueItem` (nhân vật + nội dung + audio + lớp dịch song song)
  - `VocabChip` (thẻ từ có hình/audio + nút lưu SRS)
  - `AnswerLine` (dòng bài tập điền chỗ trống / chọn đáp án)
  - `ItemNumber` (số thứ tự bài / câu)
  - `NoteCallout` (khung ghi chú mục tiêu / lưu ý văn hoá)
  - `IllustrationFrame` (khung ảnh minh họa raster có chú thích)
- **`optionalCapabilities`:** `WritingGridCell` (ô luyện viết Hangeul cho phần Nhập môn), `WordBank` (ngân hàng từ cho bài điền), `CueTable` (bảng tóm tắt/dàn ý), `MatchConnector` (giao diện nối cặp), `LabeledDiagramOverlay` (ảnh sơ đồ có điểm chạm tọa độ).
- **`custom-blocks` đặc thù của `thth/so-cap-1`:**
  - `thth/so-cap-1:pronunciation-rule-box` (`payloadVersion: 1`): hộp quy tắc phát âm có tai tiêu đề xám bo tròn trên đỉnh và cặp ví dụ kèm phiên âm trong ngoặc vuông màu cam đất, có sẵn `fallbackText` và chế độ `reading`.

---

## 4. Mẫu trang khó ngoài Bài 1 (dùng kiểm chứng khả năng mở rộng)

1. **Bảng ghép âm tiết & ô luyện viết Hangeul (phần Nhập môn, trang PDF 21–30):** nhiều cột ma trận + ô kẻ chữ thập đứt nét → kiểm chứng `CueTable` & `WritingGridCell`.
2. **Trang Luyện đọc kết hợp nhiều nhân vật + câu Đúng/Sai + bảng tóm tắt (Bài 1–15):** kết hợp khối đọc (`reading-passage`), trắc nghiệm (`exercise-choice`) và điền bảng (`cue-table` / `exercise-fill`) trên cùng 1 trang.
3. **Trang sơ đồ/hội thoại nhiều vùng (`labeled-diagram` + `dialogue`):** kiểm chứng `labeled-diagram` tọa độ `%` trên ảnh nền raster và tương tác trên màn 360 px.

---

## 5. Hệ màu chuẩn hóa & Đối chiếu Sơ cấp 1 vs Sơ cấp 2

| Token vai trò | `thth/so-cap-1` (Sơ cấp 1 — Cam mơ / Đất nung) | Biến thể `thth/so-cap-2` (Sơ cấp 2 — Đối chiếu nhân bản) |
|---|---|---|
| Dải tiêu đề chính (`--eb-banner`) | `#F39247` (cam mơ tươi) | `#2F8F83` / `#C4884E` (đổi sắc bộ nhận diện tập 2) |
| Nhấn đậm & viền khung (`--eb-accent`) | `#DF6621` (cam đất nung) | `#1F6F66` |
| Chữ nhấn ngữ pháp / phiên âm (`--eb-ink-accent`) | `#B64816` (đạt AA trên nền giấy) | `#175952` |
| Thanh phụ bậc 2 (`--eb-subbar`) | `#C5C9CE` (xám ghi trung tính) | `#C7D1D6` |
| Khung ví dụ (`--eb-surface-soft`) | `#F2F1EE` (đá ấm) | `#EFF4F3` |
| Giấy trang sách (`--eb-paper`) | `#FFFDF9` (sáng) / `#1C1A18` (tối) | `#FCFDFD` (sáng) / `#171C1C` (tối) |

**Kết luận kiến trúc:** Sơ cấp 1 và Sơ cấp 2 chia sẻ cùng 10 `pageKind` và cùng 19 `Core Blocks`, chỉ đổi hệ màu scoped `[data-book="..."]` và một số biến thể primitive/custom-block — khẳng định mô hình 4 cấp `Core → Series → Volume → Chapter` là hoàn toàn khớp thực tế.

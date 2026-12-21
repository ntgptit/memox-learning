# MemoX — Miền Khảo thí TOPIK (kiến trúc dữ liệu nghiệp vụ)

> **Trạng thái: đã duyệt (chủ dự án, 2026-11-11).** Đây là tài liệu khái niệm làm nền cho thiết kế dữ liệu [`database/topik-exam-design.md`](../../architecture/database/topik-exam-design.md) (duyệt 2026-11-10) và các migration TOPIK. Bối cảnh và vai trò: [`admin-platform.md`](admin-platform.md). Kế hoạch: [`wbs.md`](../../plans/wbs.md) M9–M10.

Đặc tả phát triển chức năng thi ở site học (màn hình, hai chế độ làm bài, RPC client cần): [`topik-exam-client.md`](topik-exam-client.md) (đã chốt 2026-11-11; luật thêm cho client ở §4.4c dưới đây).

Thông tin về quy định TOPIK (PBT/IBT, cấu trúc IBT từ 2025, kế hoạch cải tổ tới 2029, bản quyền đề của NIIED) lấy từ báo cáo của SA, chỉ để tham khảo. Mọi đề trong app là đề tự tạo theo dạng TOPIK nên không cần đối chiếu với nguồn chính thức (A7, chủ dự án chốt 2026-11-11). Tài liệu này vì thế không ghi số câu, thời gian, thang điểm cụ thể: các giá trị đó là **dữ liệu** của Blueprint, không phải luật trong tài liệu hay trong code.

---

## 1. Nguyên tắc

| Mã | Nguyên tắc | Lý do |
|---|---|---|
| TPK-PRN-01 | Cấu trúc đề là dữ liệu có phiên bản, không hardcode; admin quản lý trên site quản trị (P4 2026-12-12: kỳ thi, hình thức, khung đề, thang điểm, template nhóm câu) | Quy định TOPIK đổi theo thời gian |
| TPK-PRN-02 | Đề đã xuất bản bất biến | Không ảnh hưởng bài đã nộp |
| TPK-PRN-03 | Nhóm câu hỏi được bảo toàn (bài đọc/audio chung) | Một đoạn phục vụ nhiều câu liên tiếp |
| TPK-PRN-04 | Phân biệt định dạng thi (PBT/IBT) | Khác số câu, thời gian, thang điểm |
| TPK-PRN-05 | Thang điểm có phiên bản | Không tính lại kết quả cũ theo quy định mới |
| TPK-PRN-06 | Kết quả thi tách khỏi thống kê SRS | Hai nghiệp vụ độc lập, không dùng chung bảng |
| TPK-PRN-07 | Nhiều kiểu câu hỏi | MCQ, điền đáp án, câu có media; kiểu tự luận (Writing) chừa chỗ, chưa làm |
| TPK-PRN-08 | Quản lý giấy phép nội dung từ đầu | Xem §6 |

## 2. Đối tượng (thuật ngữ)

| Đối tượng | Là gì | Ghi chú nghiệp vụ |
|---|---|---|
| Exam Format | Loại bài thi: TOPIK I / II, PBT / IBT | Định danh định dạng, không chứa số liệu |
| **Exam Blueprint** | Mẫu cấu trúc của một Format tại một phiên bản quy định: kỹ năng, số câu, thời lượng, điểm tối đa, quy tắc tính cấp | **Có phiên bản** (TPK-PRN-01); kiểm tra tính hợp lệ khi lưu |
| Scoring Scale | Thang điểm và ngưỡng cấp của một Blueprint | Có phiên bản (TPK-PRN-05) |
| Media Asset | Audio, ảnh, tài liệu | Dùng chung với module Học liệu |
| **Question Format** (dạng câu hỏi) | Cách các câu của một nhóm hiện trên đề: MCQ hay điền, lựa chọn chữ hay tranh, số lựa chọn, số cột (4/2/1), câu có nội dung hay chỉ in số câu và điểm, nhóm dùng chung gì | Là dữ liệu do admin quản lý (TPK-PRN-01); cấu trúc bị khoá khi blueprint đang dùng trỏ tới |
| **Blueprint Slot** (khe) | Một dải câu của một phần thi: số câu, dạng, điểm từng câu | Số câu bắt đầu suy ra từ các khe trước; phủ kín phần thi khi kích hoạt |
| **Question Group** | Bài đọc / đoạn nghe / ngữ cảnh chung cho nhiều câu | Có thứ tự, media, nội dung chung; có thể theo một dạng, mang lời dẫn ※ và khung <보기> của đề |
| Question | Một câu: loại, kỹ năng, điểm, độ khó, tags, nguồn, giấy phép | Có trạng thái Draft→Review→Approved→Retired |
| Question Option | Lựa chọn của câu trắc nghiệm | Thứ tự hiển thị |
| Answer Key | Đáp án đúng, lời giải, quy tắc chấm | **Bí mật**: không bao giờ tới thiết bị người học trước khi nộp bài |
| Exam | Đề: mã, tên, Format + Blueprint, danh sách nhóm câu | Ở trạng thái nháp thì sửa được |
| **Exam Version (Published)** | Ảnh chụp bất biến của một Exam lúc xuất bản | Người thi làm trên Version, không làm trên Exam nháp |
| Exam Publication | Trạng thái phát hành, thời gian, quyền truy cập | Duyệt, xuất bản, ngừng xuất bản |
| Exam Attempt | Một lượt làm: người thi, Version, thời gian, trạng thái | Lưu tiến độ, nộp, hết giờ |
| Exam Answer | Đáp án đã nộp, thời điểm lưu | |
| Grading / Result | Điểm kỹ năng, tổng, cấp dự kiến | Trắc nghiệm chấm tự động theo Answer Key |

## 3. Quan hệ chính

```mermaid
flowchart TD
  F["Exam Format"] --> B["Exam Blueprint (version)"]
  B --> S["Scoring Scale (version)"]
  QG["Question Group"] --> Q["Question"]
  Q --> O["Options & Answer Key"]
  M["Media Assets"] --> QG
  M --> Q
  B --> E["Exam (draft)"]
  QG --> E
  E --> V["Exam Version (published, immutable)"]
  V --> A["Exam Attempt"]
  A --> AN["Exam Answers"]
  AN --> G["Grading"]
  S --> G
  G --> RES["Result & Analytics"]
```

**TPK-REL-01.** Exam gồm các **Question Group theo thứ tự**, mỗi group chứa các câu theo thứ tự; không dùng danh sách câu phẳng độc lập.
**TPK-REL-02.** Một Question Group có thể dùng lại trong nhiều Exam; khi xuất bản, nội dung được **chụp vào Exam Version**. Sửa group sau đó không đổi Version đã có.
**TPK-REL-03.** Exam Version ghi Blueprint và Scoring Scale (kèm phiên bản) đã dùng; kết quả cũ không bao giờ tính lại theo phiên bản mới.

## 4. Luật nghiệp vụ

### 4.1 Blueprint và thang điểm
**TPK-BPR-01.** Blueprint khai báo theo kỹ năng: số câu, thời lượng, điểm tối đa; quy tắc tính cấp. TOPIK I có Listening và Reading; TOPIK II có thêm Writing (theo mô hình hiện hành). **Giai đoạn này chỉ làm Listening/Reading** của cả TOPIK I và II; Blueprint vẫn khai báo được kỹ năng khác để thêm Writing sau không đổi mô hình.
**TPK-BPR-02.** Blueprint đang được Exam Version dùng thì không sửa; muốn đổi phải tạo **phiên bản Blueprint mới**. **Cài đặt (P4, chủ dự án 2026-12-12, [thiết kế](../../plans/2026-12-12-admin-exam-catalogue-design.md) §6.2):** chỉ khung `draft` sửa tại chỗ; lưu một khung `active` (đã có đề dùng hay chưa) tạo **bản nháp phiên bản kế tiếp** kèm bản sao template nhóm câu, khung cũ không đổi. Kích hoạt bản nháp thì khung `active` cùng (hình thức, kỹ năng, edition) chuyển `retired`: đề tạo mới dùng bản mới nhất, **đề nháp giữ khung cũ** và vẫn xuất bản được (`fc_exams_check_base` chỉ chặn khung `draft`). Khung `retired` không sửa, không kích hoạt lại. Chỉ xoá được khung `draft` chưa đề nào dùng. Admin làm; editor chỉ xem.
**TPK-BPR-03.** Kiểm tra hợp lệ khi lưu: tổng điểm các kỹ năng khớp, thời lượng > 0, thang điểm phủ kín không chồng lấn. **Cài đặt (P4):** mỗi lần lưu khung kiểm số câu 1–500, thời lượng 1–86400 giây, điểm 1–10000, câu đầu 1–1000; điểm từng câu (nếu có) đủ số câu, mỗi câu ≥ 1, tổng bằng điểm tối đa; thang có ít nhất một nấc, nấc thấp nhất từ 0 điểm, cấp cao hơn cần nhiều điểm hơn, không nấc nào vượt điểm tối đa (`fc_exams_assert_frame_payload`). Kích hoạt còn đòi template nhóm câu phủ kín phần thi theo thứ tự (`fc_exams_check_template_ranges`).
**TPK-BPR-05 (kỳ thi và hình thức, P4 2026-12-12, [thiết kế](../../plans/2026-12-12-admin-exam-catalogue-design.md) §6.1).** Admin thêm, sửa, ngừng dùng kỳ thi (`exam_types`) và hình thức (`exam_formats`) trên trang "Kỳ thi và hình thức" của site quản trị; editor chỉ xem. Không xoá, chỉ ngừng dùng. Mã kỳ thi cố định sau khi tạo; mã hình thức sinh từ mã kỳ thi và mã cấp (`topik` + `ii` → `topik-ii`), và kỳ thi, mã cấp, hình thức thi (giấy/máy) cố định sau khi tạo (là khoá để migration và mã đề tìm lại). Kỳ thi hay hình thức ngừng dùng (`active = false`) **chỉ chặn tạo đề mới** (`fc_exams_create_exam` từ chối, danh sách khung để tạo đề không hiện); đề đã có, đề nháp, đề đã xuất bản và lượt thi của người học chạy bình thường (danh mục của người học không lọc theo `active`).
**TPK-BPR-04 (khung, 2026-11-15).** Mỗi cặp cấp + kỹ năng có đúng một khung đang dùng, một phần thi, mang điểm từng câu (`exam_blueprint_sections.points`, đủ số câu, tổng bằng điểm tối đa). Khung nạp bằng `20261116010000_exam_authoring_simple.sql`:

| Khung | Số câu | Thời gian | Điểm từng câu | Ngưỡng cấp (trên 100) |
|---|---|---|---|---|
| TOPIK I Nghe | 30 | 40 phút | theo đề TOPIK I đã công bố: câu 1–30 = 4,4,3,3,4,3,3,3,3,4,3,3,4,3,4,4,3,3,3,3,3,3,3,3,3,4,3,4,3,4 | cấp 1: 40, cấp 2: 70 |
| TOPIK I Đọc | 40 | 60 phút | theo đề TOPIK102 Đọc của chủ dự án (câu 31–70): 2·2·2, 2·2·2·3·3·2, 3·3·3, 3·2·3·3·3·2, 2·2, 3·2·2·3·2·3·3·2·2·3, 2·2, 2·3·2·3, 3·3·3·3 | cấp 1: 40, cấp 2: 70 |
| TOPIK II Nghe | 50 | 60 phút | 2 điểm mỗi câu | cấp 3..6: 55, 65, 75, 85 |
| TOPIK II Đọc | 50 | 70 phút | 2 điểm mỗi câu | cấp 3..6: 50, 60, 75, 85 |

Ngưỡng một kỹ năng của TOPIK II được đặt theo phân bổ mục tiêu thực tế (Nghe 55/65/75/85, Đọc 50/60/75/85, bù cho phần Viết thường đạt thấp hơn — migration `20261217023500_alter_topik_ii_single_skill_scoring_bands.sql`, thay cho mức chia đều 1/3 cũ 40/50/63/77); của TOPIK I là ngưỡng 80/140 trên 200 quy về 100.

### 4.2 Câu hỏi
**TPK-QST-01.** Mỗi câu thuộc đúng một kỹ năng và một loại (MCQ, điền đáp án, tự luận, có media). Câu MCQ có ít nhất 2 lựa chọn và **đúng một** đáp án đúng.
**TPK-QST-02.** Chuyển Review→Approved là thao tác của mọi tài khoản `admin`, kể cả người soạn (A5 đã chốt 2026-11-10); đáp án, điểm, bản quyền được kiểm. `editor` soạn được bản nháp, không duyệt.
**TPK-QST-03.** Câu đang nằm trong Exam Version đã xuất bản không xoá được; chỉ `Retired` (không dùng cho đề mới).
**TPK-QST-04.** Nhân bản câu/group tạo bản nháp mới, giữ nguồn gốc để truy vết.

### 4.2b Soạn đề trong đề (chủ dự án 2026-11-15; thay dạng câu hỏi và khe, docs/product/features/2026-11-15-exam-authoring-simple-design.md)
~~TPK-FMT-01..05~~ (dạng câu hỏi, khe blueprint, ngân hàng câu hỏi, duyệt câu) bị bỏ: luồng soạn quá phức tạp.
**TPK-AUT-01. Khung theo cấp và kỹ năng.** Đề chọn cấp (TOPIK I / II) và kỹ năng (Nghe / Đọc); khung đang dùng của cặp đó quyết định số câu, thời gian, điểm từng câu, ngưỡng cấp. Khung là dữ liệu: nạp ban đầu bằng migration (§4.1), từ P4 (2026-12-12) admin sửa trên trang "Khung đề và thang điểm" theo TPK-BPR-02/03; điểm từng câu sửa được trên câu.
**TPK-AUT-02. Nhóm thuộc một đề.** Nhóm câu và câu được soạn ngay trong đề, chiếm dải câu liên tiếp theo thứ tự nhóm; nhóm mang lời dẫn ※, `<보기>`, loại lựa chọn (chữ / ảnh / ảnh kèm chữ), số cột (4/2/1), có hay không nội dung câu, bài đọc chung (Đọc). Câu lưu qua đề là đã duyệt. Xoá nhóm/câu thì các câu sau đánh số lại; câu mà một phiên bản đã xuất bản còn trỏ tới thì chuyển `retired` thay vì xoá (TPK-QST-03).
**TPK-AUT-03. Âm thanh của đề Nghe.** `single`: một tệp cho cả đề, phát liền một mạch như đề thật; đổi tệp của đề thì mọi nhóm đổi theo. Mốc bắt đầu của nhóm (`audio_start_ms`) không bắt buộc (chủ dự án, 2026-11-17): có mốc thì trình phát tua tới đó khi mở nhóm lúc đang dừng và "nghe lại từ đầu" quay về đó; không có mốc thì trình phát giữ nguyên vị trí và "nghe lại từ đầu" quay về đầu tệp. `per_group`: mỗi nhóm một tệp. Đề Đọc không có âm thanh.
**TPK-AUT-04. Kiểm tra xuất bản.** Ngoài TPK-EXM-01: mỗi câu có đáp án (`answer_missing`), nhóm ảnh có đủ ảnh lựa chọn (`option_image_missing`), nhóm Nghe có tệp (`audio_missing`; đề `single` là tệp của đề). Không đòi mốc bắt đầu của nhóm (bỏ `audio_start_missing`, migration `20261119010000_exam_audio_start_optional`). Xuất bản đề thì màn đề xuất bản luôn các tệp nháp đề dùng.

### 4.3 Tạo và xuất bản đề
Quy trình: (1) tạo/nhập câu hỏi kèm nguồn, kỹ năng, loại, media → (2) kiểm duyệt → (3) tạo đề chọn Format + Blueprint → (4) ghép đề và xem trước (thứ tự, số câu, audio, thời lượng, tổng điểm) → (5) xuất bản Version bất biến → (6) thu bài, chấm, báo cáo.
**TPK-EXM-01.** Chỉ xuất bản được khi: mọi câu `Approved`, số câu/điểm/thời lượng khớp Blueprint, mọi media có sẵn, mọi nội dung có giấy phép hợp lệ (TPK-LIC-01).
**TPK-EXM-02.** Ngừng xuất bản chỉ chặn lượt thi **mới**; bài đang làm và bài đã nộp giữ nguyên.
**TPK-EXM-03.** Sửa đề đã xuất bản = tạo Exam nháp mới từ Version rồi xuất bản Version mới.
**TPK-EXM-04 (chủ dự án, 2026-11-11).** Site quản trị soạn đề và **xem lại** đề: admin/editor đọc toàn bộ nội dung của bản nháp hoặc của một phiên bản đã xuất bản (nhóm, câu, lựa chọn, đáp án đúng, lời giải, nghe âm thanh) ngay tại site quản trị, không phải vào site học. ~~Site quản trị không có lượt thi~~ (thay bằng §4.3b, chủ dự án 2026-11-12): người học vẫn chỉ thi ở site học; site quản trị có **lượt thử** để kiểm tra phần biên soạn.

### 4.3b Lượt thử của người biên soạn (chủ dự án, 2026-11-12)

Admin và editor làm thử đề ngay trong site quản trị để kiểm tra phần mình soạn, dùng lại toàn bộ màn làm bài, kết quả, xem lại của site học.
**TPK-TRY-01.** Lượt thử bắt đầu từ màn soạn đề (menu "Quản lý đề" → "Thi thử"), cả hai chế độ (Luyện tập, Thi thử). Đề đang là bản nháp thì thử trên **bản nháp hiện tại**, kể cả câu chưa duyệt và khi đề chưa đủ số câu của blueprint; đề đã xuất bản thì thử trên **phiên bản đang phát hành**. Chấm, khoá câu, đồng hồ, lời thoại theo đúng luật của lượt thật (§4.4, §4.4c).
**TPK-TRY-02.** Thử bản nháp tạo một ảnh chụp riêng của bản nháp (phiên bản **thử**), đóng ngay từ đầu: người học không bao giờ thấy, bắt đầu hay đếm nó; nó không lấy số phiên bản, đề vẫn là bản nháp. Bản nháp không đổi thì dùng lại ảnh chụp cũ.
**TPK-TRY-03.** Mọi lượt thử mang nhãn **lượt thử** (trên màn làm bài và màn kết quả) và là dữ liệu thử: không vào lịch sử, tiến bộ, trang đề, số đề đang mở hay trang chủ của site học; không vào báo cáo kết quả (TPK-GRD); không giữ tệp media khỏi bị gỡ. Người biên soạn chỉ thấy lượt thử của chính mình, ở màn "Thi thử" của đề.
**TPK-TRY-04.** Xoá câu, nhóm, hay đề chưa từng xuất bản thì xoá luôn các phiên bản thử và lượt thử dính tới chúng (TPK-QST-03 chỉ bảo vệ phiên bản thật). Phiên bản thật và lượt thật giữ nguyên mọi luật bất biến.

### 4.4 Làm bài và chấm
**TPK-ATT-01.** Attempt luôn gắn một Exam Version cố định; có lưu tiến độ, hết giờ tự nộp. ~~Thời gian còn lại tính phía server.~~ **Sửa 2026-11-12 (chủ dự án, D3 của [`offline-sync.md`](../../architecture/offline-sync.md)):** thời gian tính theo giờ máy, để thi được khi không có mạng; app đóng lượt quá hạn (đã cài đặt 2026-11-13 ở bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)).
**TPK-ATT-02.** Người thi chỉ **thấy** câu hỏi và media của Version; đáp án, lời giải, lời thoại chỉ **hiện** khi quyền xem kết quả mở (câu đã kiểm tra, bài đã nộp). ~~Answer Key không bao giờ gửi xuống trình duyệt. Chấm phía server.~~ **Sửa 2026-11-12 (chủ dự án, D2 và D6 của [`offline-sync.md`](../../architecture/offline-sync.md)):** Answer Key của phiên bản đã xuất bản tải về máy dạng rõ khi người học tải đề đó; app chấm trên máy, kể cả khi có mạng; server lưu kết quả app gửi lên và không chấm lại. Người biết dùng DevTools đọc được đáp án và sửa được điểm của chính mình: chấp nhận vì thi thử không xếp hạng (đã cài đặt 2026-11-13 ở bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)).
**TPK-ATT-03.** Dữ liệu thí sinh khác không đọc được (RLS theo chủ bài làm). Admin xem bài làm chỉ khi có quyền phù hợp và có audit (ADM-PRV-02).
**TPK-GRD-01.** Listening/Reading (trắc nghiệm) chấm tự động theo Answer Key ngay khi nộp; kết quả ghi cùng phiên bản thang điểm. Từ 2026-11-12 việc chấm chạy trên máy (TPK-ATT-02); kết quả đồng bộ lên server (đã cài đặt 2026-11-13 ở bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)).
**TPK-GRD-02.** Không có người chấm; kết quả trắc nghiệm có trạng thái `Đã chấm` ngay sau khi nộp, không có bước duyệt hay công bố thủ công.
**TPK-GRD-03.** Kết quả đã chấm là bất biến; làm lại là một Attempt mới.

### 4.4b Lịch sử thi và tiến bộ của người học (client, chốt 2026-11-10)

Người học xem lại **lịch sử thi, tổng điểm và kết quả của từng lần thi** ở site học để thấy mình tiến bộ.
**TPK-HIS-01 (lịch sử).** Mỗi lần thi đã nộp hoặc hết giờ nằm trong lịch sử của người học, mới nhất trước: đề, định dạng (TOPIK I/II), thời điểm bắt đầu/nộp, trạng thái, tổng điểm, cấp độ ước tính. Lịch sử không bị xoá khi đề bị ngừng xuất bản; chỉ mất khi chính tài khoản bị xoá.
**TPK-HIS-02 (chi tiết một lần thi).** Điểm từng kỹ năng, số câu đúng/tổng, thời gian làm, và xem lại từng câu: đáp án đã chọn, đáp án đúng, lời giải. Đáp án đúng chỉ hiện **sau khi nộp** (TPK-ATT-02).
**TPK-HIS-03 (tiến bộ).** Biểu đồ tổng điểm và điểm từng kỹ năng theo thời gian, điểm cao nhất, điểm gần nhất, thay đổi so với lần trước. Chỉ so sánh các lần thi **cùng định dạng** (TOPIK I với TOPIK I); các lần khác phiên bản blueprint hoặc thang điểm được đánh dấu để người học biết điểm không hoàn toàn cùng thang (TPK-PRN-05).
**TPK-HIS-04 (riêng tư và tách SRS).** Chỉ chính người học thấy lịch sử của mình (TPK-ATT-03); không trộn vào thống kê học SRS (TPK-PRN-06). Admin chỉ thấy số liệu tổng hợp.

### 4.4c Hai chế độ làm bài và dữ liệu riêng của người học (chốt 2026-11-11)

Chủ dự án giao agent chọn phương án; chi tiết màn hình và luật `TPK-CLI-*` ở [`topik-exam-client.md`](topik-exam-client.md).
**TPK-PRC-01 (Luyện tập).** Ngoài Thi thử (cả đề, có giờ, TPK-ATT-01), người học làm được một **phần** (Nghe hoặc Đọc) của đề ở chế độ Luyện tập: không giới hạn giờ, và sau khi bấm kiểm tra một câu thì server ghi, **khoá** câu đó rồi trả đúng/sai, đáp án đúng, lời giải, lời thoại của riêng câu đó. Đây là cách "quyền xem kết quả mở" của TPK-ATT-02 áp cho từng câu. **Sửa 2026-11-12:** app kiểm tra và khoá câu trên máy, đáp án đúng chỉ hiện sau khi khoá; đáp án đã nằm trên máy khi đề được tải (TPK-ATT-02, đã cài đặt 2026-11-13 ở bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)).
**TPK-PRC-02.** Thi thử chỉ làm cả đề. Kết quả Luyện tập không có cấp độ ước tính và không vào biểu đồ tiến bộ của TPK-HIS-03; điểm chỉ so trong cùng phạm vi (cả đề, Nghe, Đọc).
**TPK-PRC-03.** Lời thoại của đoạn nghe là nội dung bí mật như đáp án: chỉ hiện sau khi câu đã kiểm tra (Luyện tập) hoặc sau khi nộp (Thi thử).
**TPK-PRC-04.** Mỗi (người học, phiên bản đề, chế độ, phần) có nhiều nhất một lượt đang làm. Từ 2026-11-12 luật này giữ trên từng máy; hai máy offline có thể mở hai lượt cùng lúc, server nhận cả hai (server: migration `20261112030000_exam_open_attempts_many.sql`; máy: kho thi trên máy, đã cài đặt 2026-11-13 ở bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)). Người học bỏ được lượt **đang làm**; lượt đã nộp hoặc hết giờ không xoá được (TPK-GRD-03, TPK-HIS-01).
**Sửa 2026-12-08 (chủ dự án): mỗi đề chỉ một loại.** Hai chế độ không còn cùng tồn tại trên một đề; đặc tả: [`docs/plans/2026-12-08-exam-kind-split-design.md`](../../plans/2026-12-08-exam-kind-split-design.md).
**TPK-KIND-01.** Mỗi đề có đúng một loại: **Đề thi** (`test`) hoặc **Đề luyện tập** (`practice`).
**TPK-KIND-02.** Đề thi chỉ mở lượt Thi thử (cả đề hoặc một phần, TPK-CLI-10); Đề luyện tập chỉ mở lượt Luyện tập (từng phần, TPK-PRC-01). Vì vậy Đề luyện tập không bao giờ có cấp độ ước tính. **Sửa 2026-12-17 (chủ dự án):** người học mở Đề thi được cả **Phòng thi** (Thi thử) lẫn **Luyện tập** từng phần, chọn trong bảng cài đặt (TPK-CLI-50); Đề luyện tập vẫn chỉ Luyện tập. Bài giao và lượt thử vẫn theo loại đề (TPK-KIND-04). Lượt Luyện tập trên Đề thi không vào điểm cao nhất, xu hướng, cấp hay báo cáo (các số đó chỉ tính Thi thử).
**TPK-KIND-03.** Loại đề chọn khi tạo, sửa được tới khi đề xuất bản lần đầu, sau đó khoá (kể cả khi gỡ rồi xuất bản lại). Đề có từ trước 2026-12-08 là Đề thi.
**TPK-KIND-04.** Bài giao của lớp và lượt thử của admin/giáo viên theo loại đề, không chọn chế độ. Bài giao tạo trước 2026-12-08 giữ chế độ của nó tới khi đóng.
**TPK-KIND-05.** Lượt đã có trước 2026-12-08 giữ nguyên trong lịch sử, kết quả, báo cáo; lượt dở khác loại đề làm tiếp hoặc bỏ được, nhưng không mở lượt mới khác loại đề.
**TPK-MRK-01.** Người học đánh dấu và ghi chú từng câu của một phiên bản đề; đó là dữ liệu riêng tư của họ, không được chấm, không ai khác đọc, mất khi tài khoản bị xoá.
**TPK-VOC-01.** Một đề có thể gắn một bộ thẻ mẫu đã xuất bản làm từ vựng của đề; người học sao chép bộ đó về bộ thẻ cá nhân theo BUSINESS_RULES §6e. Kết quả thi không đổi tiến độ SRS (TPK-PRN-06).

### 4.5 Phạm vi và định hướng (chốt 2026-11-09)

| Hạng mục | Quyết định |
|---|---|
| TOPIK I – Listening/Reading | Trong phạm vi phát triển |
| TOPIK II – Listening/Reading | Trong phạm vi phát triển |
| TOPIK II – Writing | Để dành cho giai đoạn sau |
| AI chấm Writing | **OPEN / DEFERRED** (bỏ ngỏ, chưa triển khai) |
| Người chấm thủ công | Ngoài phạm vi hiện tại |
| Community Review | Ngoài phạm vi hiện tại |

Định hướng tương lai: Writing **có thể** được đánh giá bằng AI. Cách triển khai và quy tắc nghiệp vụ (rubric, model, chi phí, hiệu chỉnh, quyền riêng tư) **chưa được quyết định** và không được phân tích thêm cho đến khi chủ dự án chủ động khởi động lại phạm vi Writing. Hiện không tạo bảng, vai trò hay màn hình nào cho Writing, người chấm hay Community Review.

## 5. Phân quyền dữ liệu khảo thí

| Dữ liệu | admin | editor | Người học |
|---|---|---|---|
| Câu hỏi, Answer Key | đọc/ghi | đọc/ghi | không |
| Exam nháp | đọc/ghi | đọc/ghi | không |
| Exam Version đã xuất bản | đọc | đọc | đọc phần cho phép, **không** có đáp án |
| Attempt / Answer / Result | đọc có kiểm soát + audit | không | của chính mình |

## 6. Bản quyền nội dung

**TPK-LIC-01.** Mỗi Question Group/Question/Media mang `nguồn` và `giấy phép` (tự biên soạn / có giấy phép / chưa rõ). Nội dung `chưa rõ` không thể vào đề xuất bản.
**TPK-LIC-02.** Ngân hàng câu hỏi **chỉ gồm câu tự biên soạn theo định dạng TOPIK**; không nhập đề chính thức của NIIED (A6, chủ dự án chốt 2026-11-11). Muốn dùng đề chính thức sau này phải có quyền sử dụng bằng văn bản và mở lại quyết định này.

## 7. Việc phải làm trước khi viết migration TOPIK

1. Chốt ba quyết định ở `admin-platform.md` §7 (đã nêu: Blueprint có phiên bản, Question Group, Exam Version bất biến).
2. ~~Xác nhận A7~~ Đã chốt 2026-11-11: đề tự tạo, không đối chiếu NIIED (A6 cũng đã chốt: chỉ tự biên soạn).
3. Viết sơ đồ bảng chi tiết (ERD, khoá, RLS, RPC) trong `docs/architecture/database/` rồi duyệt; chỉ sau đó mới tạo migration. Bảng TOPIK **không** vào publication PowerSync mặc định.
4. Kiểm chứng luồng đầu bằng TOPIK I rồi TOPIK II (Listening/Reading); schema chừa chỗ cho Writing và IBT, chưa tạo bảng cho chúng.

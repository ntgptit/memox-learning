# MemoX — Thi thử TOPIK ở site học (client): đặc tả phát triển

> **Trạng thái: đã chốt (2026-11-11).** Chủ dự án giao cho agent tự chọn phương án cho C1–C9 (§10); mọi câu được chốt theo khuyến nghị và đã ghi ngược vào [`topik-exam-domain.md`](topik-exam-domain.md) §4.4c và [`database/topik-exam-design.md`](../../architecture/database/topik-exam-design.md). Tài liệu này mô tả chức năng thi thử cho **người học** (cây route `_app`), viết từ nghiệp vụ `TPK-*`, thiết kế dữ liệu và kế hoạch [`admin-wbs.md`](../../plans/admin-wbs.md) M9.

Ảnh chụp ứng dụng tham chiếu (12 màn, chủ dự án gửi 2026-11-11) chỉ dùng để **kiểm kê chức năng**. Bố cục, màu, chữ và tên nút không sao chép: giao diện đi theo `design.md` và quy trình "khám phá bố cục trước, siết quy tắc sau" (CLAUDE.md) khi tới bước làm màn hình.

---

## 1. Mục đích và phạm vi

Người học mở khu "Thi thử" để: chọn một đề TOPIK đã xuất bản, làm bài (luyện từng phần có phản hồi ngay, hoặc thi thử cả đề có tính giờ), xem kết quả, xem lại từng câu, và theo dõi tiến bộ qua các lần làm.

**Trong phạm vi**

- TOPIK I và TOPIK II, kỹ năng **Nghe** và **Đọc**, câu trắc nghiệm (`mcq`) và điền đáp án (`fill`), chấm tự động (TPK-BPR-01, TPK-GRD-01).
- Danh mục đề, trang đề (tổng quan, lịch sử, từ vựng), làm bài, kết quả, xem lại, lịch sử và tiến bộ, đánh dấu câu, ghi chú theo câu.

**Ngoài phạm vi** (theo quyết định đã chốt, không mở lại ở đây)

- Writing, AI chấm, người chấm, Community Review (TPK §4.5). Không có tab hay nút "Viết" nào, kể cả dạng "sắp có" (ADM-NAV-01).
- IBT (format đang `active = false`).
- ~~Làm bài khi mất mạng hoàn toàn: đề, đáp án và đồng hồ ở server (thiết kế dữ liệu §6). Client chỉ chịu được **rớt mạng giữa chừng** (§6.4).~~ **Đưa vào phạm vi 2026-11-12** (chủ dự án): đề tải về máy theo yêu cầu, làm và chấm trên máy, đồng bộ dần lên server. Thiết kế: [`offline-sync.md`](../../architecture/offline-sync.md); đã cài đặt 2026-11-13 (bước 4b). Âm thanh và hình của đề vẫn đọc qua mạng tới bước 5.
- Quảng cáo trong ảnh tham chiếu.

## 2. Hiện trạng đã xác minh trong repo (2026-11-11)

| Đã có | Chưa có |
|---|---|
| Format, Blueprint, phần thi, thang điểm có phiên bản (WBS 9.2): `supabase/migrations/20261110220000_exam_structure.sql` | `exams`, `exam_items`, `exam_versions`, `exam_version_keys` (WBS 9.4) |
| Ngân hàng câu hỏi (WBS 9.3): `question_groups` (`skill` ∈ listening/reading; `kind` ∈ passage/audio/none; `body`; `media_id`), `questions` (`type` ∈ mcq/fill, `prompt`, `media_id`, `points`, `difficulty`), `question_options` (2–8 lựa chọn, `body` bắt buộc, `media_id`), `question_answer_keys` (`correct`, `explanation` ≤ 2000 ký tự), `question_tags` | `exam_attempts`, `exam_attempt_answers`, `exam_results` (WBS 9.5, 9.6) |
| Cờ công khai `feature.exam` (mặc định `false`) trong `app_settings`, đọc qua `get_public_settings()` | Mọi RPC `exam_*` của người học; client **chưa** gọi `get_public_settings()` ở đâu |
| Media đã xuất bản đọc được qua action `read-url` của Edge Function `media` (trả URL công khai, mỗi lần một tệp) | Lời thoại (transcript) của đoạn nghe; liên kết đề ↔ từ vựng; bản dịch; ngữ pháp có cấu trúc (WBS 8.6) |
| Mẫu client gọi RPC cần mạng: `features/curated/` (`data/curated-library.ts`, `useServerList`) | Feature `exams`, route `/exams*`, ô "Đề thi" và "Lịch sử thi" trên trang chủ (BUSINESS_RULES §6f) |
| Bộ thẻ mẫu và sao chép về bộ thẻ cá nhân (`clone_curated_deck`, BUSINESS_RULES §6e) | Biểu đồ nhiều màu theo trạng thái; trình phát âm thanh tệp (hiện chỉ có đọc TTS) |

Hệ quả: **client không thể làm trước server**. Thứ tự bắt buộc là 9.4 → 9.5 → 9.6 rồi mới tới các màn ở đây; §9 chia việc theo đúng phụ thuộc đó.

## 3. Kiểm kê chức năng từ ảnh tham chiếu

Cột "Quyết định": **Làm** = vào phạm vi; **Đổi** = làm theo cách khác, lý do ở cột cuối; **Sau** = P2, cần dữ liệu chưa có; **Bỏ** = không làm.

| # | Màn tham chiếu | Chức năng | Quyết định | Ghi chú / luật |
|---|---|---|---|---|
| 1 | Trang chủ TOPIK | Chọn loại đề TOPIK I / TOPIK II, kèm cấp độ và kỹ năng | Làm | Tên, cấp độ, kỹ năng lấy từ dữ liệu blueprint (TPK-PRN-01), không viết cứng "Level 1–2" |
| 2 | | Luyện theo cấp độ (Sơ cấp, Trung cấp, Cao cấp) | Sau | Chưa có khái niệm "bộ luyện" ngoài đề theo blueprint; xem C8 |
| 3 | | "Simulated Exams" (đề thi thử cả bài) | Làm | Là chế độ **Thi thử** của cùng một đề (§4), không phải danh mục đề riêng |
| 4 | Danh sách đề | Danh sách đề của một loại, số hiệu, tên | Làm | `exam_list_published` |
| 5 | | Tab Reading / Listening / Writing ở danh sách | Đổi | Chọn phần (Nghe/Đọc) lúc bấm "Làm bài" ở trang đề, không tách danh sách theo kỹ năng; không có Writing |
| 6 | | Nhãn nội dung hỗ trợ (explanation, translation, words, grammars) | Đổi | Hiện nhãn suy ra từ dữ liệu thật: "Có lời giải", "Có lời thoại", "Có từ vựng". Bản dịch và ngữ pháp: Sau (C9) |
| 7 | | Nút tải lại | Làm | Tải lại danh sách; cũng là hành động của trạng thái lỗi mạng |
| 8 | Trang đề: Tổng quan | Tiến độ chung: tỉ lệ đúng, hoạt động gần nhất, tổng thời gian, số lượt, số lượt đã nộp, điểm cao nhất, trung bình, tỉ lệ hoàn thành | Làm | Định nghĩa từng số ở §5.3. Điểm luôn kèm điểm tối đa của đúng phạm vi (ảnh tham chiếu hiện "70/10" là lỗi của nó) |
| 9 | | Xu hướng điểm của các lượt gần đây (mới nhất, cao nhất, trung bình) | Làm | Chỉ so trong cùng phạm vi và cùng phiên bản thang điểm (TPK-HIS-03) |
| 10 | | Cần ôn lại: câu khó nhất, câu bỏ nhiều nhất (~~câu nắm chắc nhất~~, bỏ 2026-11-12) | Làm | Tính trên các lượt đã nộp của phiên bản đề hiện tại; bấm vào mở đúng câu đó ở màn xem lại |
| 11 | | Câu đã đánh dấu | Làm | Dữ liệu mới (§7.2) |
| 12 | | Ghi chú theo câu | Làm | Dữ liệu mới (§7.2) |
| 13 | | Các lượt gần đây | Làm | Rút từ lịch sử, tối đa 3 dòng, có đường tới tab Lịch sử |
| 14 | | Nút "+" bắt đầu lượt mới | Làm | Là hành động chính duy nhất của trang đề (AGENTS: một hành động chính) |
| 15 | Trang đề: Lịch sử | Danh sách lượt: điểm, trạng thái, thời điểm, phần, đúng/tổng, thời lượng | Làm | TPK-HIS-01 |
| 16 | | "Summary" (mở kết quả) và "Resume" (làm tiếp) | Làm | Làm tiếp lượt thi thử chỉ khi chưa quá hạn (TPK-ATT-01) |
| 17 | | Xoá lượt | Đổi | Chỉ **bỏ lượt đang làm dở**; lượt đã nộp là bất biến và không xoá (TPK-GRD-03, TPK-HIS-01). Xem C4 |
| 18 | | Nhiều lượt "Not Started" cùng tồn tại | Đổi | Mỗi (đề, chế độ, phần) chỉ một lượt đang làm; bấm "Làm bài" khi đã có thì hỏi làm tiếp hay bỏ để làm lại |
| 19 | Trang đề: Từ vựng | Danh sách từ của đề | Đổi | Là một **bộ thẻ mẫu** gắn với đề, sao chép được về bộ thẻ cá nhân để học bằng SRS. Xem C6 |
| 20 | Kết quả | Phần đã làm, thời điểm, thời lượng, số câu đúng/tổng | Làm | Thi thử cả đề có thêm điểm từng phần, tổng, cấp độ ước tính (TPK-HIS-02) |
| 21 | | Lọc Tất cả / Sai / Chưa trả lời / Đúng | Làm | |
| 22 | | Biểu đồ thời gian từng câu, tô theo trạng thái | Làm | Cần dữ liệu thời gian từng câu (§7.1). Bảng câu hỏi bên dưới là dạng đọc được thay cho biểu đồ |
| 23 | | Tỉ lệ đúng, đã trả lời, chưa trả lời, câu lâu nhất | Làm | |
| 24 | | Bảng câu: số, đáp án của tôi, đáp án đúng, thời gian, trạng thái | Làm | Lựa chọn hiển thị theo số thứ tự (TOPIK dùng ①–④), không dùng A–D |
| 25 | | Nút "con mắt" ở thanh trên | Làm | Mở màn xem lại từ câu đầu |
| 26 | Làm bài | Thanh trên: tên đề và phần, đánh dấu, báo lỗi, cài đặt | Làm / Sau | Đánh dấu: Làm. Cài đặt làm bài: Làm (§5.5). Báo lỗi câu hỏi: Sau (cần màn xử lý ở admin) |
| 27 | | Số câu đúng / sai đang chạy | Làm | Chỉ ở chế độ Luyện tập (§4) |
| 28 | | Đồng hồ, vị trí "Câu 1/50" | Làm | Luyện tập đếm lên; Thi thử đếm ngược theo giờ server |
| 29 | | Trình phát âm thanh: phát, tạm dừng | Làm | Tệp của nhóm câu hỏi; không ngắt khi chuyển giữa các câu cùng nhóm |
| 30 | | Lời dẫn nhóm ("※ [1~3] …") | Làm | `question_groups.body` |
| 31 | | "Listen Script" (lời thoại) mở/đóng | Đổi | Chỉ mở được **sau khi câu đã được kiểm tra** (Luyện tập) hoặc sau khi nộp (Thi thử). Cần trường mới (§8). Xem C3 |
| 32 | | Câu hỏi kèm điểm, lựa chọn có ảnh | Làm | `points`, `question_options.media_id`; `body` của lựa chọn là chữ thay thế cho ảnh |
| 33 | | Nút gợi ý (bóng đèn) | Đổi | Là "Xem lời giải", chỉ bấm được khi câu đã kiểm tra hoặc bài đã nộp; không có dữ liệu gợi ý riêng |
| 34 | | Trước / Nộp | Làm | Thêm bảng nhảy câu (câu nào đã trả lời, chưa trả lời, đã đánh dấu) vì thi thử cần rà câu bỏ sót trước khi nộp |
| 35 | | Nút ghi chú | Làm | Ghi chú cho câu đang mở |
| 36 | Mọi màn | Quảng cáo | Bỏ | |

## 4. Hai chế độ làm bài

Ảnh tham chiếu là chế độ luyện có phản hồi từng câu; tài liệu đã duyệt mô tả chế độ thi có đồng hồ server và không lộ đáp án. Cần cả hai, dùng **chung** đề, bảng lượt làm và màn làm bài.

**Sửa 2026-12-22 (chủ dự án): thuật ngữ.** Giao diện chỉ nói **Làm bài thi** (`mock`) và **Luyện tập** (`practice`); không còn chữ "thi thử", "phòng thi" hay "như thi thật" (en: Exam / Practice; ko: 시험 / 연습). Giá trị `mock` trong mã và dữ liệu giữ nguyên. Các chữ "Thi thử", "Phòng thi" còn trong tài liệu này đọc là "Làm bài thi". "Thử đề" của admin và giáo viên là việc khác (xem trước đề của mình) nên giữ tên.

**Sửa 2026-12-17:** Luyện tập có các mục Tính giờ, Hết giờ thì tự nộp, Kiểm tra từng câu (TPK-CLI-50..54, ở §5.5). Bảng dưới là Luyện tập khi không tính giờ và kiểm tra từng câu.

| | **Luyện tập** (`practice`) | **Thi thử** (`mock`) |
|---|---|---|
| Phạm vi | Một phần của đề: Nghe **hoặc** Đọc | Cả đề, các phần theo thứ tự blueprint |
| Đồng hồ | ~~Đếm lên, tạm dừng được, chỉ để tham khảo~~ Theo mục Tính giờ (TPK-CLI-51) | Đếm ngược tới `deadline_at` do server đặt; không tạm dừng |
| Trả lời | Chọn rồi bấm "Kiểm tra": server chấm câu đó, **khoá** câu, trả đúng/sai, đáp án đúng, lời giải | Chọn là tự lưu; đổi được tới khi nộp; không có phản hồi nào |
| Lời thoại, lời giải | Từng câu, sau khi câu đó đã kiểm tra | Sau khi nộp |
| Kết thúc | Bấm "Nộp bài"; mọi đáp án đã chọn đều được chấm, dù câu đó đã bấm "Kiểm tra" hay chưa (**sửa 2026-12-22**, chủ dự án: Kiểm tra chỉ để người học xem phản hồi sớm) | Bấm "Nộp bài" hoặc hết giờ (server tự chuyển `expired` và chấm phần đã lưu) |
| Kết quả | Số câu đúng, điểm của phần; **không** có cấp độ | Điểm từng phần, tổng điểm, cấp độ ước tính theo thang điểm của phiên bản |
| Làm tiếp | Bất cứ lúc nào | Chỉ khi chưa quá hạn |
| Âm thanh | Nghe lại, tua, đổi tốc độ | Nghe lại được (thiết kế dữ liệu §5); ~~không đổi tốc độ~~ ~~đổi tốc độ được (sửa 2026-12-17)~~ **Sửa 2026-12-22:** phát liền một mạch như đề TOPIK, xem TPK-CLI-59 |

**Vì sao Luyện tập không vi phạm TPK-ATT-02.** Luật nói đáp án không xuống trình duyệt "cho tới khi quyền xem kết quả mở". Ở Luyện tập, quyền đó mở **từng câu**, sau khi server đã ghi và khoá câu trả lời; đáp án của câu chưa kiểm tra không bao giờ xuống máy; việc chấm vẫn ở server. Cái giá: một người có thể luyện hết một phần rồi mới thi thử cùng đề đó. Điều này vốn đã đúng với thiết kế hiện tại (nộp bài xong được xem đáp án rồi làm lại, TPK-HIS-02, TPK-GRD-03), và kết quả là của riêng người học, không xếp hạng. Luật mới này đã chốt ở C1 (TPK-PRC-01).

## 5. Luật nghiệp vụ phía client

Mã mới dùng tiền tố `TPK-CLI-`. Luật đã có chỉ dẫn lại, không viết lại.

### 5.1 Vào khu thi và danh mục

- **TPK-CLI-01 (sửa 2026-11-12: bỏ cờ `feature.exam`).** Trang chủ hiện hai ô của khu thi khi có ít nhất một đề đang xuất bản, hoặc người học đã có lượt đã nộp hay đang làm dở; chưa đọc được server (mất mạng) thì không hiện. Route `/exams*` luôn mở được; khi chưa có đề, trang gốc hiện trạng thái rỗng.
- **TPK-CLI-02.** Trang gốc liệt kê các **format đang hoạt động có ít nhất một đề đã xuất bản**; mỗi format hiện tên, các kỹ năng và dải cấp độ đọc từ blueprint và thang điểm của nó. Format không có đề thì không hiện. Nếu người học có lượt đang làm dở, trang gốc có một lối "Làm tiếp" tới lượt gần nhất (TPK-CLI-66).
- **TPK-CLI-66.** (Chủ dự án chốt 2026-12-23.) Khối đầu trang gốc mời **đúng một việc**, lấy việc đầu tiên có được theo thứ tự: (1) lượt đang làm dở bắt đầu gần nhất, các lượt còn lại gom vào một liên kết tới danh sách bài đang làm dở; (2) đề thi mới nhất người học chưa làm, trong format dùng gần nhất (TPK-CLI-65); (3) đề thi mới nhất của format đó, khi đã làm hết; (4) đề luyện tập của format đó, chọn theo cùng cách, khi format không có đề thi. "Mới nhất" là số kỳ lớn nhất trong tên đề; cùng số kỳ thì theo thứ tự danh mục. Mời làm một đề là mở trang của đề đó, chế độ vẫn chọn trong bảng cài đặt (TPK-CLI-50). Không có đề nào đang mở thì không có khối này.
- **TPK-CLI-65.** (Chủ dự án chốt 2026-12-23.) Format người học **dùng gần nhất** đứng đầu trang gốc; các format còn lại giữ thứ tự danh mục, không format nào bị ẩn. Dùng = mở danh sách đề của format, mở một đề của nó, hoặc vào màn làm bài; vuốt qua thẻ và lượt thử của admin không tính. Lưu theo tài khoản (`exam.format.last_used`). Chưa có giá trị thì lấy format của lượt có hoạt động gần nhất; chưa có lượt nào thì theo thứ tự danh mục. Thứ tự chỉ đổi khi mở lại trang, không đổi trong lúc đang xem. Cùng luật này áp cho: đề cùng kỳ trong "Đề thi mới nhất", thẻ mục tiêu khi chưa đặt mục tiêu, format chọn sẵn của Lịch sử thi, và các đề gợi ý trong khối "Luyện thi TOPIK" của trang Học. Phương án đã loại: chỉ dựa vào lượt đã làm (bỏ sót người mới chỉ xem đề), để người học tự ghim cấp (thêm thao tác, lên cấp phải nhớ đổi).
- **TPK-CLI-03.** Danh sách đề của một format: mới xuất bản trước, phân trang phía server. Mỗi đề: mã, tên, số câu và thời lượng từng phần, nhãn nội dung hỗ trợ có thật (lời giải, lời thoại, từ vựng), và dấu vết của chính người học (đã làm mấy lượt, điểm thi thử cao nhất, đang có lượt dở).
- **TPK-CLI-04.** Đề bị ngừng xuất bản biến khỏi danh mục, nhưng người học đã từng làm vẫn mở được trang đề từ lịch sử: xem tổng quan, lịch sử, làm tiếp lượt dở; nút "Làm bài" tắt kèm một dòng lý do (TPK-EXM-02).
- **TPK-CLI-05.** Đề có phiên bản mới: trang đề dùng phiên bản đang xuất bản. Lượt của phiên bản cũ vẫn nằm trong lịch sử với nhãn "bản đề cũ" và không tính vào "Cần ôn lại" (mã câu chỉ ổn định trong một phiên bản).

### 5.2 Lượt làm

- **Sửa 2026-12-08 (chủ dự án, TPK-KIND-01..05 ở [`topik-exam-domain.md`](topik-exam-domain.md) §4.4c):** mỗi đề chỉ một loại, Đề thi hoặc Đề luyện tập; trang đề chỉ có hành động của loại đó, khu thi chia hai mục "Đề thi" và "Đề luyện tập". Các luật dưới đây nói "chọn chế độ" nay đọc là "chế độ theo loại đề".
- **TPK-CLI-10.** Bắt đầu một lượt = chọn chế độ, và phần (với Luyện tập). Số câu, điểm, thời lượng hiện trước khi bắt đầu, đọc từ phiên bản đề. Bắt đầu Thi thử có hỏi xác nhận vì đồng hồ không dừng được. **Sửa 2026-11-17 (chủ dự án):** Thi thử có hai phạm vi: **cả đề** (đồng hồ = tổng thời lượng) hoặc **một phần** (đồng hồ = thời lượng của phần đó, như đề TOPIK thật chia Nghe và Đọc). Lượt thi thử một phần có điểm của phần, **không** có cấp (thang cấp chỉ áp cho cả đề), và không tính vào điểm cao nhất của đề, biểu đồ tiến bộ hay điểm trung bình/cao nhất của báo cáo admin (các số đó so sánh cả đề với nhau). Bài giao của lớp và lượt thử của admin/giáo viên vẫn chỉ thi thử cả đề. Trang đề mở bằng phần giới thiệu theo từng phần (Nghe | Đọc): số câu, phút, điểm, cách làm của phần và nút "Làm phần …"; bên dưới là "Thi thử cả đề" và "Luyện tập phần …". Mọi lượt thi thử vẫn hỏi xác nhận trước khi bắt đầu, nêu số câu và thời lượng của phạm vi. Migration `20261120010000_exam_section_mock`.
- **TPK-CLI-11.** Mỗi (người học, phiên bản đề, chế độ, phần) có nhiều nhất **một** lượt đang làm. Đã có thì hỏi: làm tiếp, hay bỏ lượt đó để làm lại. **Sửa 2026-12-22:** bấm Bắt đầu với cài đặt mới mà đã có lượt đang làm thì hộp hỏi hiện ra; làm tiếp dùng cài đặt cũ của lượt, làm lại xoá lượt cũ rồi bắt đầu với cài đặt mới. Lượt của bài giao chỉ làm tiếp được, không làm lại.
- **TPK-CLI-12.** Người học bỏ được lượt **đang làm** (xoá hẳn, có xác nhận, nằm trong menu với `destructive`). Lượt đã nộp hoặc hết giờ không xoá được.
- **TPK-CLI-13.** Mỗi câu một bước. Nội dung chung của nhóm (lời dẫn, bài đọc, âm thanh) hiện cùng từng câu của nhóm. Người học đi tới, lui và nhảy tới câu bất kỳ; không bắt trả lời theo thứ tự.
- **TPK-CLI-14.** Câu trả lời lưu ngay khi chọn (Thi thử) hoặc khi kiểm tra (Luyện tập): xuống máy với người học (2026-11-13), lên server với lượt thử của admin. Màn hình luôn cho biết còn câu nào chưa lưu được (§6.4).
- **TPK-CLI-15.** ~~Thời gian còn lại của Thi thử tính từ giờ server (`deadline_at` trừ giờ server trả về lúc tải lượt), không dùng đồng hồ máy.~~ **Sửa 2026-11-12:** tính theo giờ máy, `deadline_at` = `started_at` + thời lượng đề (D3 của [`offline-sync.md`](../../architecture/offline-sync.md), đã cài đặt 2026-11-13). Còn 5 phút và còn 1 phút có thông báo cho cả trình đọc màn hình. Hết giờ thì khoá nhập, gọi nộp, rồi sang kết quả.
- **TPK-CLI-55.** (Chủ dự án chốt 2026-12-21.) Thi thử phần Nghe: khi biết độ dài tệp nghe, hạn nộp được nâng lên một mốc tuyệt đối `started_at` + độ dài tệp nếu mốc đó muộn hơn hạn hiện có; nâng đúng một lần, gọi lại với cùng độ dài không cộng thêm. Thời gian chờ tải âm thanh vẫn cộng vào hạn (TPK-CLI-15). Màn làm bài luôn đếm theo hạn đã ghi trên máy, không tự giữ một hạn riêng.
- **TPK-CLI-58.** (Chủ dự án báo lỗi 2026-12-21.) Mọi màn có trình phát của khu thi (làm bài, luyện nghe, luyện câu sai, sprint, xếp trình độ, xem lại): rời app, tắt màn hình hoặc sang tab khác thì âm thanh tạm dừng và giữ vị trí. Quay lại thì không tự phát, người học bấm Phát để nghe tiếp từ chỗ đó và không mất thêm lượt nghe. Tệp tải xong lúc app đang ẩn cũng không tự phát. Hạn nộp của bài thi vẫn chạy (TPK-CLI-15).
- **TPK-CLI-59.** (Chủ dự án chốt 2026-12-22: "Cứ làm theo quy tắc của đề topik thôi".) Khi làm bài thi, âm thanh phát liền từ đầu tới cuối ở tốc độ thường: không tạm dừng, tua, nghe lại, lặp hay đổi tốc độ. Câu nào nghe hai lần thì phần lặp đã nằm trong tệp của đề; app không đếm lượt và không có tuỳ chọn giới hạn lượt nghe. Chỉ TPK-CLI-58 (rời app) làm âm thanh dừng. Luyện tập và xem lại nghe tự do.
- **TPK-CLI-60.** (Chủ dự án chốt 2026-12-22.) Tại một thời điểm, một tài khoản chỉ làm bài trên **một thiết bị**, kể cả hai lượt khác nhau, ở cả hai chế độ. Thiết bị mở màn làm bài trước giữ chỗ trên server (`exam_device_leases`), gia hạn định kỳ, và trả chỗ khi rời màn; chỗ tự hết hạn nếu thiết bị tắt đột ngột. Thiết bị thứ hai thấy hộp báo, không nhập được, âm thanh và đồng hồ của màn không chạy; có nút kiểm tra lại và nút rời bài. Hai tab của cùng trình duyệt tính là một thiết bị; lượt thử của admin không bị chặn. Không có mạng thì không hỏi được server: thiết bị vẫn làm bài (luật offline), nên hai máy cùng mất mạng không chặn được nhau. Khi đó bài nộp đúng hạn thay bản hết giờ của máy kia, và bài đã nộp không bị ghi đè nữa.
- **TPK-CLI-61.** (Chủ dự án chốt 2026-12-22.) Đang làm bài mà bấm Back (trình duyệt hoặc máy) thì hiện hộp xác nhận thoát như nút Thoát.
- **TPK-CLI-16.** Nộp bài có xác nhận, nêu số câu chưa trả lời. Sau khi nộp, lượt không sửa được (TPK-GRD-03).
- **TPK-CLI-17.** Thời gian từng câu là thời gian câu đó đang mở và tab đang hiện, do client đo và gửi kèm lúc lưu. Đây là số tham khảo cho biểu đồ; thời lượng chính thức của lượt Thi thử là `submitted_at − started_at` của server.
- **TPK-CLI-18.** Câu `fill` nhập bằng ô chữ; so khớp với các đáp án chấp nhận làm ở server. Quy tắc chuẩn hoá (khoảng trắng, chuẩn Unicode) do 9.6 chốt; client không tự chấm.

### 5.3 Kết quả, lịch sử, tiến bộ

Giữ nguyên TPK-HIS-01..04. Bổ sung:

- **TPK-CLI-20.** "Phạm vi" của một lượt là cả đề, Nghe, hoặc Đọc. Điểm luôn hiện kèm điểm tối đa của phạm vi đó. Cao nhất, trung bình, xu hướng chỉ so các lượt **cùng phạm vi**; cấp độ ước tính chỉ có ở lượt Thi thử cả đề.
- **TPK-CLI-21.** Số liệu tổng quan của một đề, tính ở server trên các lượt của chính người học:

  | Số liệu | Định nghĩa |
  |---|---|
  | Số lượt / đã nộp | Mọi lượt đã bắt đầu / lượt `submitted` hoặc `expired` |
  | Tỉ lệ đúng | Tổng câu đúng ÷ tổng số câu của các lượt đã nộp |
  | Tỉ lệ trả lời | Tổng câu đã trả lời ÷ tổng số câu của các lượt đã nộp |
  | Cao nhất, trung bình, gần nhất | Theo điểm, trong phạm vi đang chọn |
  | Tổng thời gian | Tổng thời lượng các lượt đã nộp; hiện tới giây, không hiện mili giây |
  | Hoạt động gần nhất | Lần lưu câu trả lời hoặc nộp bài gần nhất |
  | Câu khó nhất | Câu sai nhiều lần nhất; bằng nhau thì câu tốn thời gian trung bình hơn |
  | Câu bỏ nhiều nhất | Câu chưa trả lời nhiều lần nhất; chưa từng bỏ câu nào thì không hiện dòng này |

- **TPK-CLI-56.** (Chủ dự án chốt 2026-12-21.) Nhịp làm bài ở màn kết quả so thời gian từng câu với mốc của đề: thời lượng phần (Nghe, Đọc) ÷ số câu của phần đó trong lượt. Nộp sớm không làm mốc nhỏ đi. Đề không có thời lượng phần (lượt thử của admin) thì dùng trung vị thời gian các câu đã có thời gian.
- **TPK-CLI-57.** (Chủ dự án chốt 2026-12-21.) Kho câu sai chỉ nhận câu đã trả lời sai; câu bỏ trống không vào kho. Câu bỏ trống vẫn luyện lại được bằng nút "Luyện lại câu sai, bỏ trống" ở màn kết quả (nhãn rút gọn 2026-12-23 để vừa nút trên điện thoại; ý không đổi).
- **TPK-CLI-22.** Xem lại một lượt đã nộp: từng câu với lời dẫn/bài đọc/âm thanh, lựa chọn của mình, đáp án đúng, lời giải, lời thoại; lọc theo sai, chưa trả lời, đúng, đã đánh dấu.
- **TPK-CLI-23.** Màn "Lịch sử thi" toàn cục (mọi đề của một format) theo TPK-HIS-01/03, mở từ trang gốc khu thi.

### 5.4 Đánh dấu, ghi chú, từ vựng

- **TPK-CLI-30.** Người học đánh dấu và ghi chú một câu khi đang làm hoặc khi xem lại. Dấu và ghi chú gắn với (phiên bản đề, câu), là dữ liệu riêng tư của người học, mất khi tài khoản bị xoá. Ghi chú tối đa 1000 ký tự.
- **TPK-CLI-31.** Ghi chú viết lúc đang làm bài thi là của người học, không phải bài làm: không được chấm, không ai khác đọc.
- **TPK-CLI-32.** Trang đề liệt kê câu đã đánh dấu và ghi chú (số câu, trích đoạn câu hỏi, ghi chú); bấm một mục mở câu đó ở màn xem lại của lượt đã nộp gần nhất có câu ấy. Chưa có lượt nộp nào chứa câu đó thì mục chỉ để đọc, không mở được (không có màn "chỉ câu hỏi": TPK-ATT-02).
- **TPK-CLI-33.** Từ vựng của đề là một bộ thẻ mẫu đã xuất bản do admin gắn vào đề. Trang đề hiện danh sách từ và nút sao chép về bộ thẻ cá nhân; sao chép theo đúng BUSINESS_RULES §6e. Đề không gắn bộ nào thì không có tab Từ vựng. Kết quả thi **không** đổi tiến độ SRS của bản sao (TPK-PRN-06).

### 5.5 Cài đặt làm bài

Lưu trong `user_preferences` (đồng bộ như các tuỳ chọn khác), khoá `exam.*`:

| Khoá | Giá trị | Mặc định | Áp dụng |
|---|---|---|---|
| `exam.audio_autoplay` | bật / tắt | bật | Tự phát âm thanh khi mở câu nghe (trình duyệt vẫn đòi một lần chạm đầu tiên) |
| `exam.audio_rate` | 0.75 / 1 / 1.25 | 1 | ~~Chỉ Luyện tập và xem lại~~ Luyện tập và xem lại (**sửa 2026-12-22**, TPK-CLI-59) |
| ~~`exam.practice_timer`~~ | ~~hiện / ẩn~~ | | **Bỏ 2026-12-17** (thay bằng mục Tính giờ của bảng cài đặt, TPK-CLI-51) |
| `exam.start.mode` | `mock` / `practice` / chưa chọn | chưa chọn | Chế độ chọn lần trước trong bảng cài đặt (TPK-CLI-50) |
| `exam.practice.timed` | bật / tắt (chưa lưu đọc là tắt) | tắt | Luyện tập tính giờ (TPK-CLI-51) |
| `exam.practice.auto_submit` | bật / tắt (chưa lưu đọc là tắt) | tắt | Luyện tập có giờ: hết giờ thì tự nộp (TPK-CLI-52) |
| `exam.practice.check_each` | bật / tắt (chưa lưu đọc là tắt) | tắt | Luyện tập kiểm tra từng câu (TPK-CLI-53) |
| ~~`exam.strict_audio`~~ | | | **Bỏ 2026-12-22** (TPK-CLI-59: nghe theo đúng tệp của đề). Lượt cũ còn mang `strict_audio` trong `settings` vẫn đọc được, giá trị bị bỏ qua |
| `exam.auto_advance` | bật / tắt | tắt | Tự chuyển câu sau khi chọn (trước 2026-12-17 lưu trên máy) |
| `exam.format.last_used` | id của format / chưa có | chưa có | Format dùng gần nhất, đứng đầu trang gốc (TPK-CLI-65); app tự ghi, không có trong màn cài đặt |

**Bảng cài đặt bài thi (chủ dự án 2026-12-17; thiết kế [`2026-12-17-exam-attempt-settings-design.md`](2026-12-17-exam-attempt-settings-design.md)):**

- **TPK-CLI-50.** Mọi lượt của người học bắt đầu từ một bảng cài đặt (bottom sheet trên điện thoại, hộp thoại trên màn rộng) thay hộp Bắt đầu: chế độ (**Làm bài thi** = `mock`, **Luyện tập** = `practice`), phần làm, các mục của Luyện tập, tuỳ chọn phụ và nút Bắt đầu ghi tóm tắt lựa chọn. Chế độ là hai thẻ chọn và **không có mặc định**: tài khoản chưa từng chọn thì không thẻ nào được chọn sẵn, nút Bắt đầu khoá tới khi chọn chế độ. Ba mục của Luyện tập là **công tắc bật/tắt** (chủ dự án 2026-12-17, thay cặp nút Có | Không), tài khoản chưa từng chọn thì công tắc ở trạng thái tắt; người học thấy đủ các công tắc trước khi bấm Bắt đầu. Lựa chọn lưu theo tài khoản khi bấm Bắt đầu và điền sẵn ở lần sau. Làm bài thi hiện dòng ghi chú "đồng hồ chạy liên tục, không dừng khi rời app, hết giờ tự nộp" dưới nhóm cài đặt; bấm Bắt đầu là xác nhận (TPK-CLI-10).
- **TPK-CLI-51.** Luyện tập **Tính giờ = Có**: đồng hồ đếm ngược từ thời lượng thật của phần (đọc từ phiên bản đề). Đồng hồ chỉ chạy khi màn làm bài đang hiện và không chờ tải âm thanh; rời app, tắt màn hình, tắt app thì dừng, mở lại (kể cả trên máy khác) chạy tiếp từ giờ đã làm (`exam_attempts.active_ms`, chỉ tăng). Lượt Luyện tập không có hạn nộp (`deadline_at` trống) nên không bao giờ tự hết hạn khi người học vắng mặt. **= Không**: không có đồng hồ, thanh trên hiện "Không tính giờ".
- **TPK-CLI-52.** Mục con **Hết giờ thì tự nộp** (chỉ hiện khi Tính giờ = Có). Có: về 0 thì khoá nhập, nộp, sang kết quả. Không: về 0 thì báo "Hết giờ" một lần (cả cho trình đọc màn hình), đồng hồ đếm phần vượt (`+mm:ss`), người học tự nộp; kết quả ghi trong giờ hay vượt bao lâu.
- **TPK-CLI-53.** **Kiểm tra từng câu = Có**: như TPK-PRC-01 (nút Kiểm tra, khoá câu, đáp án, lời giải, lời thoại ngay). **= Không**: chọn là lưu, đổi được tới khi nộp, không có nút Kiểm tra; đáp án, lời giải, lời thoại chỉ hiện sau khi nộp (TPK-ATT-02); mọi câu đã trả lời được chấm khi nộp.
- **TPK-CLI-54.** Chế độ, phần, và các mục của Luyện tập chốt trên lượt lúc bắt đầu (`exam_attempts.settings`, không đổi sau đó); làm tiếp dùng cài đặt của lượt. Trong lúc làm chỉ đổi được tự chuyển câu và, ở Luyện tập, âm thanh. Lượt Luyện tập có trước 2026-12-17 (`settings` trống) chạy như "không tính giờ, kiểm tra từng câu". Lượt thử của admin/giáo viên và bài giao giữ hành vi cũ (theo loại đề, không có mục Luyện tập).

Cỡ chữ của nội dung đề dùng lại cỡ chữ tiếng Hàn người học đã chọn cho thẻ (`useCardFontStyle('ko')`, `text-scaled-*`), không thêm tuỳ chọn mới.

### 5.6 Trình bày một câu như đề giấy (2026-11-15)

Mỗi bước vẫn là một câu. Nhóm theo dạng (`format` khác null trong bản đề) hiện từ trên xuống: lời dẫn ※ in đậm (gạch chân `__chữ__`) kèm `(각 n점)` khi mọi câu của nhóm cùng điểm; khung `< 보 기 >` với lựa chọn mẫu đúng gạch chân; bài đọc chung; dòng `n. (x점)` khi câu không có nội dung, hoặc `n. <nội dung> (x점)`; các khung đề riêng; lựa chọn theo 4, 2 hoặc 1 cột (4 cột xuống 2 trên màn hẹp, chữ xuống dòng, không cắt). Bản đề xuất bản trước khi có dạng hiện như cũ. Chi tiết: `docs/product/features/2026-11-15-topik-question-formats-design.md` §5.

Từ 2026-11-15 (soạn trong đề, `docs/product/features/2026-11-15-exam-authoring-simple-design.md`): `format` của nhóm có thêm `option_kind` (`text` / `image` / `image_text`) và số cột lấy theo nhóm. `image_text` in chữ của lựa chọn dưới ảnh (ảnh khi đó `alt=""` vì chữ đã gọi tên lựa chọn); `image` chỉ hiện ảnh, chữ là `alt`. Bản đề không có `option_kind` suy từ `option_style`.

### 5.7 Viết bài TOPIK II (2026-12-22)

- **TPK-CLI-62.** Số chữ của bài viết đếm theo **số ô đã dùng trên giấy 원고지**, kể cả ô trống bắt buộc (thụt đầu đoạn, dấu cách), nên con số bên ngoài bằng số ghi ở lề tờ giấy. Hai chữ số hoặc hai chữ Latin thường vào một ô; dấu câu không đứng đầu dòng mà vào chung ô cuối của dòng trước; dấu nháy mở không đứng cuối dòng. App đếm và gửi con số này kèm bài; server giữ nó khi hợp lý với độ dài bài, không thì đếm ký tự.
- **TPK-CLI-63.** Bài đang viết được giữ trên máy theo tài khoản và đề bài; bấm Back, tải lại trang hay mất mạng không mất bài. Nộp xong thì bản nháp được xoá.
- **TPK-CLI-64.** Bài dài hơn mức server nhận thì báo rõ là bài quá dài và không gửi, không báo lỗi mạng.

## 6. Màn hình và luồng

```mermaid
flowchart LR
  H["/exams<br/>Trang gốc"] --> L["/exams/formats/$formatCode<br/>Danh sách đề"]
  L --> D["/exams/$examId<br/>Trang đề: Tổng quan · Lịch sử · Từ vựng"]
  H --> G["/exams/history<br/>Lịch sử thi và tiến bộ"]
  D -->|Làm bài / Làm tiếp| P["/exams/attempts/$attemptId<br/>Làm bài (toàn màn)"]
  P -->|Nộp / hết giờ| R["/exams/attempts/$attemptId/result<br/>Kết quả"]
  D -->|Lượt đã nộp| R
  G --> R
  R --> V["/exams/attempts/$attemptId/review<br/>Xem lại từng câu"]
```

### 6.1 Từng màn

Mỗi màn ghi: câu hỏi người học mang tới (bước 1 của quy trình thiết kế UI), nội dung bắt buộc, hành động. **Bố cục chưa chốt ở đây**: trước khi code mỗi màn, dựng 2–3 hướng ở 360 px bằng token của dự án và gửi chủ dự án chọn.

| Màn | Người học mở để | Nội dung bắt buộc | Hành động chính (một) | Hành động phụ (vào `SbActionMenu` hoặc biểu tượng có `aria-label`) |
|---|---|---|---|---|
| Trang gốc | "Giờ làm gì tiếp, và tôi thi loại nào?" | Một việc để làm ngay (TPK-CLI-66); các format có đề | "Làm tiếp", hoặc "Làm đề này" khi không có lượt dở | Chọn format; Lịch sử thi |
| Danh sách đề | "Làm đề nào?" | Đề: mã, tên, số câu/thời lượng từng phần, nhãn hỗ trợ, dấu vết của tôi | Mở một đề | Tải lại |
| Trang đề | "Tôi làm đề này tới đâu, giờ làm gì tiếp?" | Tab Tổng quan (số liệu §5.3, xu hướng, cần ôn lại, đánh dấu, ghi chú, lượt gần đây), Lịch sử, Từ vựng | "Làm bài" (đổi thành "Làm tiếp" khi có lượt dở) | Tải lại; bỏ lượt đang làm |
| Bắt đầu (sheet) | "Luyện hay thi, phần nào?" | Hai chế độ kèm mô tả một dòng; phần Nghe/Đọc với số câu và thời lượng | Bắt đầu | — |
| Làm bài | "Trả lời câu này" | Vị trí câu, đồng hồ, trạng thái lưu, nội dung nhóm, trình phát, câu hỏi + điểm, lựa chọn hoặc ô nhập; Luyện tập: số đúng/sai, phản hồi và lời giải sau khi kiểm tra | "Kiểm tra" → "Câu tiếp" (Luyện tập) hoặc "Câu tiếp" (Thi thử); cùng hàng với "Trước" | Bảng nhảy câu, đánh dấu, ghi chú, lời thoại, cài đặt, nộp bài, thoát |
| Kết quả | "Tôi làm thế nào, sai ở đâu?" | Chế độ, phần, thời điểm, thời lượng, đúng/tổng, điểm (và cấp độ nếu thi cả đề), lọc theo trạng thái, thời gian từng câu, bảng câu | "Xem lại bài làm" | Làm lại đề này |
| Xem lại | "Vì sao câu này sai?" | Câu, lựa chọn của tôi, đáp án đúng, lời giải, lời thoại, âm thanh | Câu tiếp | Lọc, đánh dấu, ghi chú, bảng nhảy câu |
| Lịch sử thi | "Tôi có tiến bộ không?" | Bộ chọn format; xu hướng tổng điểm và từng kỹ năng; cao nhất, gần nhất, thay đổi so với lần trước; danh sách lượt; dấu "khác phiên bản/thang điểm" | Mở một lượt | — |

Ràng buộc đã có, áp cho mọi màn ở trên:

- **Gọn trên điện thoại** (AGENTS): tối đa một hàng nút hiện sẵn; hành động mất dữ liệu (bỏ lượt) ở menu, `destructive`, có `SbConfirmDialog`; hộp thoại là component nhận `open`/`onOpenChange` do màn hình giữ.
- **Màn làm bài là toàn màn** (`staticData: { immersive: true }`, DESIGN §7): không có thanh điều hướng dưới và chip đồng bộ. Thoát giữa chừng có xác nhận; Luyện tập thì lượt được giữ, Thi thử thì nói rõ đồng hồ vẫn chạy.
- **Chip đồng bộ:** khu thi là trang con mở từ trang chủ (C5), nên không trang nào của nó có chip trên điện thoại. Từ 2026-11-13 dữ liệu thi của người học đi qua PowerSync như bộ thẻ; trạng thái riêng của khu thi chỉ còn việc đề đã có trên máy hay chưa (§6.4, [`offline-sync.md`](../../architecture/offline-sync.md) §4).
- **Không chỉ dựa vào màu:** đúng, sai, chưa trả lời luôn có chữ hoặc biểu tượng kèm nhãn; dùng token trạng thái sẵn có (`success`, `destructive`, `muted`), thiếu thì thêm vào `theme.css`, không viết màu trong màn hình.
- **Ô nhập** của câu `fill` và ghi chú giữ nguyên cỡ của primitive (16 px, cao 44 px).
- **Bàn phím** (từ `md`): 1–8 chọn lựa chọn, Enter kiểm tra/câu tiếp, ←/→ đổi câu, Esc thoát có xác nhận (cùng quy ước với game, DESIGN §7).

### 6.2 Trạng thái phải vẽ ở mọi màn có dữ liệu server

Đang tải (`role="status"`), lỗi mạng (`SbEmptyState` + "Thử lại"), rỗng (chưa có đề; chưa có lượt nào: mời làm lượt đầu; chưa đánh dấu; chưa ghi chú), và dữ liệu dài (tên đề dài, 50–70 câu, số lượt lớn, chữ Hàn và tiếng Việt lẫn nhau).

### 6.3 Thành phần cần chạy `docs/archive/component-selection.md` trước khi viết

| Thành phần | Vì sao là "đáng kể" | Ứng viên cần xét |
|---|---|---|
| Trình phát âm thanh tệp | State riêng (tải, phát, tạm dừng, lỗi, tua), ARIA, giữ phát qua nhiều câu cùng nhóm | `<audio>` gốc bọc lại; mẫu trong Lucian catalog; không thêm thư viện phát âm thanh |
| Bảng nhảy câu | Lưới 50–70 ô có ba trạng thái, mở dạng sheet | `SbActionMenu`/sheet sẵn có + lưới nút |
| Biểu đồ thời gian từng câu | Cột theo hạng mục, ba màu trạng thái, 50–70 cột trên 360 px | Mở rộng cách vẽ của `SbDayBarChart` (một chuỗi, trục ngày) thành widget cột theo hạng mục; không thêm thư viện biểu đồ khi chưa chứng minh là cần |
| Xu hướng điểm | Ít điểm dữ liệu (số lượt), cần đọc được giá trị từng lượt | `SbDayBarChart` hoặc đường nối điểm tự vẽ bằng SVG (thiết kế dữ liệu §3.5 đã nêu) |
| Vòng đúng/tổng | Có thể chỉ là con số lớn; vòng là trang trí | Quyết ở bước mockup; không phải yêu cầu chức năng |
| Carousel thẻ tổng quan | Ba thẻ trượt ngang ở ảnh tham chiếu | Primitive `carousel` đã có (quyết định 0004), **nếu** bố cục được chọn cần trượt; xếp dọc là phương án không cần gì thêm |

### 6.4 Mạng yếu và rớt mạng

**Thay 2026-11-13 (bước 4b của [`offline-sync.md`](../../architecture/offline-sync.md)):** người học đọc và làm bài trên database của máy; các gạch đầu dòng dưới đây chỉ còn đúng cho **lượt thử của admin** (vẫn qua RPC). Với người học: trang gốc, danh sách, trang đề, lịch sử mở được khi không có mạng; câu trả lời, kiểm tra câu (Luyện tập), nộp và chấm đều ghi xuống máy rồi hàng đợi tải lên của PowerSync đưa lên server; đề chưa tải về máy thì hỏi tải (D7) hoặc báo cần mạng (D8). Kết quả và xem lại của một đề đã xoá bản tải thì tải tạm nội dung khi có mạng. Âm thanh vẫn đọc qua mạng tới bước 5.

- Trang gốc, danh sách, trang đề, kết quả, lịch sử cần mạng: không có thì hiện trạng thái lỗi kèm "Thử lại" (như Bộ thẻ mẫu).
- Trong lúc làm bài, đề đã nằm trong bộ nhớ. Câu trả lời chưa gửi được xếp vào **hàng đợi** lưu ở máy theo mã lượt, gửi lại theo thứ tự khi có mạng; lưu là ghi đè theo (lượt, câu) nên gửi lặp không gây hại. Màn hình hiện "Đã lưu" / "Đang lưu" / "Chưa lưu N câu".
- Luyện tập: không có mạng thì "Kiểm tra" báo cần mạng và giữ lựa chọn; không chấm ở máy.
- Thi thử: câu không tới được server trước hạn thì **không được chấm**. Nộp bài cần mạng; hết giờ khi đang mất mạng thì màn hình nói rõ bài sẽ được chấm theo các câu đã lưu, và tải kết quả khi có mạng lại.
- Tải lại trang hoặc mở trên máy khác: `exam_get_my_attempt` trả lại đề, các câu đã lưu và giờ server, nên lượt tiếp tục đúng chỗ. Hai máy cùng mở một lượt: bản lưu sau thắng theo từng câu; câu đã kiểm tra thì khoá.
- Không ghi nội dung câu hỏi, câu trả lời hay ghi chú vào `client_logs` (cùng nguyên tắc với nội dung thẻ, AGENTS).

## 7. Dữ liệu và RPC mà client cần

Mọi thứ đi qua RPC Supabase (`SECURITY DEFINER`, chỉ dữ liệu của `auth.uid()`), **không** qua PowerSync, đúng thiết kế dữ liệu §3 và §6. Bảng dưới là **hợp đồng client cần**; chữ ký cuối cùng nằm ở migration 9.4–9.6, và thay đổi so với bản thiết kế 2026-11-10 được đánh dấu.

### 7.1 So với thiết kế đã duyệt

| Chỗ | Đã duyệt | Client cần | Lý do |
|---|---|---|---|
| `exam_attempts` | `status`, `started_at`, `deadline_at`, `submitted_at`; một lượt `in_progress` mỗi (user, version) | Thêm `mode` (`practice`/`mock`) và `skill` (null = cả đề); `deadline_at` null với Luyện tập; duy nhất theo (user, version, mode, skill) khi `in_progress` | §4, TPK-CLI-11 |
| `exam_attempt_answers` | `answer`, `saved_at` | Thêm `time_ms` (cộng dồn, do client gửi) và `checked_at` + `is_correct` (Luyện tập: khoá câu, đếm đúng/sai khi làm tiếp) | TPK-CLI-14, 17 |
| `exam_results.detail` | `question_ref → {đã chọn, đúng/sai, điểm}` | Thêm thời gian từng câu và cờ "chưa trả lời" | Ảnh #22–24 |
| Nội dung bí mật của phiên bản | `exam_version_keys.keys` (đáp án) | Lời giải và **lời thoại** đi cùng đáp án (cùng bảng hoặc bảng anh em), không nằm trong `snapshot` | TPK-ATT-02, C3 |
| `snapshot` | group, câu, lựa chọn, media, điểm theo thứ tự | Thêm số thứ tự hiển thị của câu trong đề, `object_path` của media, và các cờ `có lời giải / có lời thoại / bộ từ vựng` | Ảnh #6, §7.3 |
| RPC người học | 8 hàm (thiết kế dữ liệu §4) | Đổi tham số 3 hàm, thêm 6 hàm (§7.2) | |
| Xoá lượt | Không có | `exam_discard_attempt` cho lượt `in_progress` | TPK-CLI-12 |
| Hết hạn | "Attempt tự `expired`" | Mọi hàm đọc lượt (`exam_get_my_attempt`, `exam_list_my_attempts`, `exam_get_overview`) phải chốt lượt quá hạn trước khi trả, để lịch sử không bao giờ hiện lượt "đang làm" đã hết giờ | TPK-CLI-15 |

### 7.2 Danh sách RPC

| RPC | Tham số | Trả về | Trạng thái |
|---|---|---|---|
| `exam_list_formats()` | — | Format đang hoạt động có đề: `code`, `delivery`, tên, kỹ năng, cấp độ thấp nhất/cao nhất, số đề, lượt đang làm gần nhất | Mới |
| `exam_list_published(p_format, p_limit, p_offset)` | format | Đề: `exam_id`, `version_id`, mã, tên, phần thi (`skill`, số câu, thời lượng, điểm tối đa), cờ hỗ trợ, `my_attempts`, `my_best_mock`, `my_in_progress` | Đã duyệt, thêm cột |
| `exam_get_overview(p_exam)` | đề | Thông tin đề + phiên bản hiện tại (hoặc "đã ngừng xuất bản"), số liệu §5.3 theo từng phạm vi, chuỗi xu hướng, ba câu cần ôn lại, số dấu và ghi chú, 3 lượt gần nhất | Mới |
| `exam_start_attempt(p_version, p_mode, p_skill)` | phiên bản, chế độ, phần | `attempt_id`, `snapshot` của phạm vi (không đáp án), `deadline_at`, `server_now`. Đã có lượt đang làm cùng khoá thì trả lượt đó | Đã duyệt, thêm tham số |
| `exam_get_my_attempt(p_attempt)` | lượt | Như trên + các câu đã lưu (với Luyện tập: kèm đúng/sai, đáp án, lời giải, lời thoại của câu **đã kiểm tra**) | Đã duyệt |
| `exam_save_answer(p_attempt, p_question_ref, p_answer, p_time_ms)` | | `saved_at`. `p_answer` null = bỏ chọn | Đã duyệt, thêm tham số |
| `exam_check_answer(p_attempt, p_question_ref, p_answer, p_time_ms)` | | Chỉ Luyện tập: lưu, khoá, trả `is_correct`, đáp án đúng, lời giải, lời thoại của nhóm | Mới (C1) |
| `exam_submit_attempt(p_attempt)` | | Tóm tắt kết quả (đủ để vẽ đầu màn Kết quả) | Đã duyệt |
| `exam_discard_attempt(p_attempt)` | | — | Mới (C4) |
| `exam_get_my_result(p_attempt)` | | Điểm từng phần, đúng/tổng, thời gian, chi tiết từng câu kèm đáp án, lời giải, lời thoại; kèm `snapshot` của phạm vi để vẽ lại câu | Đã duyệt |
| `exam_list_my_attempts(p_format, p_exam, p_limit, p_offset)` | lọc theo format **hoặc** đề | Trang lịch sử, có `mode`, `skill`, `blueprint_version`, `scale_version` | Đã duyệt, thêm tham số |
| `exam_my_progress(p_format)` | | Như thiết kế dữ liệu §3.5; chỉ lượt Thi thử cả đề | Đã duyệt |
| `exam_set_mark(p_version, p_question_ref, p_bookmarked, p_note)` | | Ghi một dòng dấu/ghi chú; cả hai trống thì xoá dòng | Mới |
| `exam_list_my_marks(p_exam)` | | Dấu và ghi chú của tôi trong đề, kèm số câu và trích đoạn câu hỏi | Mới |

Bảng mới cho dấu và ghi chú: `exam_question_marks (user_id → auth.users on delete cascade, version_id, question_ref, bookmarked boolean, note text ≤ 1000, updated_at)`, khoá chính (`user_id`, `version_id`, `question_ref`), RLS bật, không cấp quyền trực tiếp. Từ vựng: `exams.vocabulary_deck_id → curated_decks` (tuỳ chọn), chụp vào phiên bản lúc xuất bản; client dùng lại `get_curated_deck_preview` và `clone_curated_deck` đã có. Giới hạn hiện tại: `get_curated_deck_preview` trả tối đa 100 thẻ đầu kèm tổng số, nên bộ từ vựng dài hơn chỉ xem được 100 từ đầu trước khi sao chép (bản sao vẫn đủ); muốn xem hết thì thêm tham số phân trang cho hàm đó.

Lỗi client phải phân biệt được (mã cụ thể do migration chốt, có test âm): chưa đăng nhập; không tìm thấy hoặc không phải của mình; đề đã ngừng xuất bản (không bắt đầu lượt mới); lượt đã nộp; quá hạn; câu đã khoá; sai chế độ (gọi `exam_check_answer` ở lượt Thi thử).

### 7.3 URL của âm thanh và hình ảnh

`snapshot` chỉ nên mang `id` và `object_path` của media (URL gốc có thể đổi khi chuyển từ `r2.dev` sang tên miền riêng, còn phiên bản đề thì bất biến). Hiện action `read-url` của Edge Function `media` trả URL công khai **từng tệp một**; một phần Nghe có thể cần hàng chục tệp. Đã chốt (C7): thêm action `read-urls` nhận nhiều `id` trong một lần gọi; địa chỉ gốc vẫn chỉ nằm ở secret của function. Việc cần kiểm chứng với R2 thật trước khi làm trình phát: tệp âm thanh trả lời yêu cầu `Range` (để tua) qua domain công khai. [`infrastructure/media-r2.md`](../../runbooks/media-r2.md) mới ghi `Range` là "chưa kiểm" cho video và chưa thử với âm thanh; bucket công khai cũng chưa có CORS `GET` cho origin của app (chỉ cần nếu trình phát đọc tệp bằng `fetch` thay vì `<audio src>`).

## 8. Phụ thuộc phía admin và server

| Việc | Thuộc WP | Client cần gì ở đó |
|---|---|---|
| Ghép đề, xuất bản phiên bản bất biến | 9.4 ⬜ | `snapshot` theo §7.1; `question_ref` và số thứ tự câu ổn định trong phiên bản; media của đề được xuất bản |
| Lượt làm, lưu, đồng hồ server | 9.5 ⬜ | `mode`, `skill`, thời gian từng câu, kiểm tra từng câu, bỏ lượt, chốt lượt quá hạn khi đọc |
| Chấm, kết quả | 9.6 ⬜ | `detail` có thời gian và "chưa trả lời"; quy tắc so khớp câu `fill`; ý nghĩa của cấp độ thấp nhất trong thang (thang bắt đầu từ 0 điểm: hiện "chưa đạt cấp" hay một cấp) |
| Lịch sử, tiến bộ | 9.8 ⬜ | `p_exam` cho lịch sử theo đề; `exam_get_overview` |
| **Lời thoại của đoạn nghe** | 9.3 (bổ sung) | Cột mới `question_groups.transcript` (bí mật như đáp án) + ô nhập ở màn nhóm câu hỏi. Bảng đã áp lên DB thật nên là **migration mới**, không sửa `20261110230000` |
| Gắn bộ từ vựng cho đề | 9.4 | Ô chọn bộ thẻ mẫu đã xuất bản ở màn ghép đề |
| Lấy URL nhiều tệp một lần | 8.2 (bổ sung) | §7.3 |
| Bật khu thi | 2026-11-12 | Không còn cờ: khu thi hiện khi có đề đang xuất bản (TPK-CLI-01). Admin thử đề trong site quản trị trước khi xuất bản (TPK-TRY-01) |
| Giá trị blueprint đầu tiên | A7 (còn mở) | Client không chứa con số nào của quy chế; chỉ cần có một blueprint `active` và một đề xuất bản để kiểm chứng |

## 9. Kiến trúc client và kế hoạch

### 9.1 Chỗ đặt code

```
apps/web/src/features/exams/
  domain/      # TypeScript thuần: kiểu của snapshot/lượt/kết quả (parse bằng Zod), điều hướng câu, hàng đợi lưu,
               # đồng hồ theo giờ server, lọc và tóm tắt kết quả, định dạng thời lượng
  data/        # bọc RPC nhận SupabaseClient, đổi snake_case → camelCase (mẫu: features/curated/data/curated-library.ts)
  stores/      # Zustand: chỉ state UI tạm (câu đang mở, sheet đang mở)
  hooks/       # nạp dữ liệu, chạy lượt làm, đồng hồ, trình phát
  components/  # trình phát, khung câu hỏi, danh sách lựa chọn, bảng nhảy câu, đồng hồ, tóm tắt, biểu đồ, hộp thoại
  screens/     # 7 màn ở §6
apps/web/src/routes/_app/exams*.tsx     # route; app/ và routes/ import thẳng screens/ để giữ chunk riêng
apps/web/src/l10n/messages/exams.ts     # tiền tố id `exam.`, đủ vi và en; thêm vào l10n/messages.ts
```

- Không có SQL ở client: feature này không đọc PowerSync, trừ cài đặt `exam.*` đi qua `features/preferences` sẵn có.
- `snapshot` là JSON từ server, có thể đổi dạng theo phiên bản: parse bằng Zod ở `domain/` và báo lỗi rõ khi không khớp, không ép kiểu.
- Lối vào: hai ô "Đề thi" (`/exams`) và "Lịch sử thi" (`/exams/history`) trên trang chủ khi có đề đang mở hoặc người học đã có lượt (TPK-CLI-01), và lượt đang làm dở ở thẻ "Việc tiếp theo" (BUSINESS_RULES §6f, C5). Thanh điều hướng không đổi.
- Cờ bật khu thi: đã bỏ (2026-11-12). Trang chủ quyết từ `exam_list_formats` và `exam_list_my_attempts` (`useExamHomeSummary`, `examTilesFrom`). Màn làm bài, kết quả, xem lại lấy đường dẫn qua `ExamRoutesContext` (`hooks/use-exam-routes.ts`): site học dùng mặc định, lượt thử ở site quản trị dùng `trialExamRoutes` (TPK-TRY-01).
- Dùng lại: `SbPageHeader`, `SbEmptyState`, `SbActionMenu`, `SbConfirmDialog`, `SbSectionHeader`, `Card`, `Button`, `Input`, `Textarea`, `Dialog`. Cân nhắc dùng `SbStudyGameShell` cho màn làm bài (thanh trên: thoát · tên · công tắc · menu; một thanh tiến độ) trước khi viết khung mới. `useServerList` hiện export từ `@/features/admin`; dùng lại như `features/curated`.

### 9.2 Chia việc

Thứ tự theo phụ thuộc server. Cỡ: S ≤ ½ ngày, M 1–2 ngày, L 3–5 ngày. Mỗi gói client kèm test đơn vị cạnh file, e2e `e2e/exams.spec.ts` (RPC giả qua `mocks` của `openSignedIn`), a11y trong `e2e/a11y-learner.spec.ts`, và cập nhật `e2e/affected.json` (feature `exams`, luật `routes/_app/exams*.tsx`). Mỗi gói server kèm `supabase/tests/*.sql` (người thường, người học khác, đường âm của từng ràng buộc) và `pnpm test:db`.

| Gói | Nội dung | Cần trước | Cỡ |
|---|---|---|---|
| **E0** | ✅ Chốt C1–C9; cập nhật `topik-exam-domain.md` và `topik-exam-design.md` | — | S |
| **E1** | Khung khu thi: đọc cờ, mục điều hướng, route, feature rỗng, i18n; trang gốc và danh sách đề (`exam_list_formats`, `exam_list_published`) | 9.4 | M |
| **E2** | Trang đề (tab Tổng quan với trạng thái rỗng, sheet Bắt đầu) + màn làm bài chế độ **Thi thử**: nạp lượt, trả lời, hàng đợi lưu, đồng hồ server, bảng nhảy câu, trình phát, nộp, hết giờ, làm tiếp | 9.5, C7 | L |
| **E3** | Màn Kết quả và Xem lại (`exam_get_my_result`): lọc, bảng câu, biểu đồ thời gian từng câu | 9.6 | L |
| **E4** | Chế độ **Luyện tập**: chọn phần, kiểm tra từng câu, khoá câu, đếm đúng/sai, lời giải, lời thoại, tốc độ phát, cài đặt làm bài | C1, C3, bổ sung 9.3 | L |
| **E5** | Lịch sử theo đề, số liệu tổng quan, xu hướng, cần ôn lại, màn Lịch sử thi toàn cục (WBS 9.8) | 9.8 | L |
| **E6** | Đánh dấu và ghi chú; tab Từ vựng và sao chép bộ thẻ | C6 | M |
| **E7** (P2) | Luyện theo cấp độ, báo lỗi câu hỏi, bản dịch, ngữ pháp | C8, C9, 8.6 | chưa ước lượng |

Kiểm chứng cuối (thuộc WBS 9.7): một đề TOPIK I rồi một đề TOPIK II đi hết luồng bằng dữ liệu thật trên DB thử: xuất bản → thi thử → hết giờ → kết quả → xem lại → luyện tập → lịch sử; chụp app thật ở 360 px và 320 px, đối chiếu với mockup đã duyệt. Mọi gói qua `pnpm gate` trước khi merge.

## 10. Quyết định (đã chốt 2026-11-11)

Chủ dự án giao agent tự quyết; cả chín câu chốt theo cột "Đã chốt". Cột cuối giữ lại cái giá của phương án không chọn, để mở lại khi cần.

| ID | Câu hỏi | Đã chốt | Nếu chọn khác |
|---|---|---|---|
| C1 | Có chế độ Luyện tập trả đáp án **từng câu** sau khi khoá câu không (luật mới cạnh TPK-ATT-02)? | Có, như §4 | Không có thì bỏ số đúng/sai đang chạy, lời giải và lời thoại trong lúc làm; chỉ còn "làm một phần, nộp, rồi xem" |
| C2 | Thi thử có cho làm **một phần** có tính giờ không, hay chỉ cả đề? | Chỉ cả đề ở bản đầu | Thêm thì xu hướng điểm có ba chuỗi mỗi đề và cấp độ vẫn chỉ tính cho cả đề |
| C3 | Lời thoại mở được **trước** khi trả lời (như ảnh tham chiếu) hay chỉ sau khi kiểm tra? | Sau khi kiểm tra: đọc lời thoại trước thì câu nghe thành câu đọc | Cho mở trước thì lời thoại nằm trong `snapshot` của lượt Luyện tập, đơn giản hơn nhưng số đúng/sai mất nghĩa |
| C4 | Người học có được xoá lượt **đã nộp** khỏi lịch sử không? | Không; chỉ bỏ lượt đang làm (TPK-GRD-03, TPK-HIS-01) | Cho xoá thì phải sửa hai luật đã duyệt và số liệu admin (`admin_exam_report`) lệch theo |
| C5 | "Thi thử" là ô thứ năm của thanh điều hướng, hay nằm trong một tab có sẵn? | ~~Ô thứ năm, đặt sau "Học"~~. **Thay bằng luật trang chủ của chủ dự án (BUSINESS_RULES §6f, 2026-11-11):** thanh dưới giữ 4 mục; khu thi là ô "Đề thi", "Lịch sử thi" trên trang chủ, lượt đang làm dở đứng đầu "Việc tiếp theo" | Ô thứ năm đã làm rồi gỡ khi gộp `main` có luật §6f; quyết định của chủ dự án thắng quyết định agent tự chọn |
| C6 | Tab Từ vựng là bộ thẻ mẫu admin gắn vào đề, hay là từ người học tự lưu khi làm bài? | Bộ thẻ mẫu gắn vào đề: dùng lại toàn bộ tính năng đã có | Từ tự lưu cần cách chọn từ trong câu hỏi và bảng mới; nên là việc riêng sau |
| C7 | Lấy URL media: thêm action `read-urls` hay công khai địa chỉ gốc? | `read-urls` | Công khai địa chỉ gốc thì đổi tên miền phải đổi thêm một chỗ cấu hình |
| C8 | Luyện theo cấp độ (Sơ/Trung/Cao cấp) làm bằng gì? | Để sau bản đầu. Khi làm: mỗi bộ luyện là một đề thuộc một format "luyện tập" có blueprint riêng, không thêm bảng | Một loại "bộ luyện" không theo blueprint thì cần bảng và màn admin mới |
| C9 | Bản dịch câu hỏi và ghi chú ngữ pháp có vào phạm vi không? | Chưa. Lời giải (đã có) viết bằng tiếng Việt là đủ cho bản đầu | Cần trường mới ở ngân hàng câu hỏi và công biên soạn cho mọi câu |

## 11. Điều kiện hoàn thành

Thêm vào DoD chung của [`admin-wbs.md`](../../plans/admin-wbs.md):

- Không có số câu, thời lượng, điểm hay ngưỡng cấp nào trong code client hoặc chuỗi i18n (TPK-PRN-01).
- Không có đáp án, lời giải hay lời thoại của câu chưa kiểm tra/chưa nộp trong bất kỳ phản hồi nào tới trình duyệt; có test DB khẳng định điều này cho từng RPC người học.
- Người học khác và `editor` không đọc được lượt, kết quả, dấu, ghi chú của người khác (test âm).
- Số liệu thi không xuất hiện ở tab Thống kê của SRS và không đổi `study_days` (TPK-PRN-06).
- Mỗi màn: đủ trạng thái ở §6.2, gọn ở 360 px, axe sạch ở theme sáng, vòng focus nhìn thấy, đọc được bằng trình đọc màn hình (đồng hồ không đọc từng giây).
- Kết luận về giao diện dựa trên ảnh chụp app thật đã xem, đối chiếu với mockup đã duyệt.

## 12. Trạng thái triển khai (2026-11-11)

Đã làm, có test trong repo: E1–E6 (mọi dòng "Làm" và "Đổi" của §3). Chưa làm: E7 (P2), màn báo cáo ở site quản trị (RPC `admin_exam_report` đã có, thuộc 9.6), kiểm chứng bằng đề thật trên DB thật (9.7).

**Ghép đề (9.4) là bản của `main`, không phải của nhánh này.** Trong lúc nhánh này làm, `main` nhận một bản 9.4 khác (`20261111060000_exam_builder.sql`, **đã áp lên Supabase**) cùng màn soạn đề của admin. Bản 9.4 nhánh này từng viết đã bị gỡ; phần lượt làm được dựng lại trên cấu trúc của `main`: mã câu trong một phiên bản là `q1, q2…`, mã nhóm là `g1, g2…`, đáp án và lời giải nằm ở `exam_version_keys` theo mã câu.

| Lớp | Ở đâu | Kiểm chứng |
|---|---|---|
| DB | `supabase/migrations/20261111080000_exam_taking.sql` (đã áp lên Supabase 2026-11-11 (lịch sử 40 dòng = 40 file; 51 định nghĩa hàm, ràng buộc, index, trigger đối chiếu md5 khớp DB cục bộ); thay `20261111070000_exam_attempts.sql`, xem dưới) | `pnpm test:db`: `supabase/tests/exam-attempts.sql` (quyền, đường âm, không lộ đáp án, hết hạn, bất biến, xoá theo tài khoản, báo cáo admin) cùng `exam-builder.sql` của `main`; `scripts/test-db.sh` kiểm migration dừng và không đổi gì khi bảng của `070000` đã có lượt làm |
| Edge Function | `supabase/functions/media/` action `read-urls` (đã deploy 2026-11-11, phiên bản 8) | `pnpm --filter @memox/edge-functions check` |
| Admin | ô "Lời thoại" ở nhóm câu hỏi; mục "Bộ từ vựng của đề" trong menu "Quản lý đề" của màn soạn đề | test đơn vị `features/admin` (`questions.test.tsx`, `exams.test.tsx`) |
| Người học | `features/exams/`, `routes/_app/exams*.tsx`, `app/exams/exam-area.tsx`, ô "Đề thi" / "Lịch sử thi" và thẻ "Việc tiếp theo" của trang chủ (`features/home`, `useExamHomeSummary`) | test đơn vị `features/exams` (domain + màn hình), `e2e/exams.spec.ts`, `e2e/a11y-learner.spec.ts` (sáng và tối, điện thoại và máy tính), ảnh chụp 360/320/1280 px đã xem |

**Kiểm chứng trên đề thật (2026-11-12, WBS 9.7, một phần).** Production có một đề đã xuất bản, `topik-i-doc-thu-01` (TOPIK I, chỉ phần Đọc: 5 nhóm, 10 câu gồm 9 trắc nghiệm và 1 câu điền, 20 phút, 30 điểm, cấp 1 từ 12 điểm, cấp 2 từ 21), và cờ `feature.exam` đang **bật**.

- *Server, dữ liệu thật:* gọi chuỗi RPC của client với quyền một người học thường, trong một khối `DO` kết thúc bằng `raise exception` nên mọi thay đổi bị huỷ. Đúng: danh sách đề; thi thử lưu 9 câu, ghi đè, từ chối mã câu lạ và lựa chọn ngoài 1–8 (`22023`); nạp lại không có `correct`/`explanation`/`transcript`; `exam_check_answer` trên thi thử bị chặn (`23514`); kết quả trước khi nộp bị chặn; người học khác không đọc được lượt (`22023`); nộp 25/30 cấp 2, nộp lại không đổi, lưu sau khi nộp trả `closed`; câu điền `" 5 "` được chấm đúng; lượt quá hạn: lưu trả `expired`, chấm phần đã lưu (2/30, cấp 0); luyện tập: phần Nghe bị từ chối vì đề không có, kiểm từng câu trả đáp án và lời giải của riêng câu đó, câu đã kiểm bị khoá (`locked`), kiểm câu trống bị chặn; bỏ lượt đang làm được, lượt đã nộp không bỏ được; dấu và ghi chú, lịch sử, tiến bộ, tổng quan, báo cáo admin (người học bị chặn `42501`); người học không đọc trực tiếp `exam_version_keys`, `exam_attempts` (`42501`).
- *Giao diện:* chạy app thật với nội dung đề thật qua backend giả (bản sao tạm của `e2e/exam-fixture.ts`, không commit) ở 360 và 320 px: trang chủ → Thi thử → định dạng → trang đề → thi thử 10 câu (bảng câu, câu điền) → nộp → kết quả 18/30 cấp 1 → xem lại → luyện tập (kiểm câu, đánh dấu, nộp từ menu ⋮) → lượt hết giờ → tổng quan đề → lịch sử. Không màn nào tràn ngang. Lỗi tìm được và đã sửa: màn Xem lại vẽ câu đang xem **hai lần** vì `QuestionView` và `NoteDialog` là anh em cùng `key` (test `ExamReviewScreen` trong `exams.test.tsx`).
- *Chưa kiểm:* phần Nghe và âm thanh qua R2 (đề thật chưa có câu nghe), TOPIK II (chưa có blueprint), trình đọc màn hình.
- *Phát hiện, đã xử lý 2026-11-12:* "Câu nắm chắc nhất" (`review.best`) xếp theo tỉ lệ đúng rồi số lần đúng, nên một câu từng sai vẫn có thể trùng "Câu khó nhất" (đã thấy: câu 1 sai 1 lần và đúng 2/3 lần đứng ở cả hai mục). Chủ dự án chọn bỏ hẳn mục này: `exam_get_overview` trong `20261112010000_exam_trials.sql` không trả `best` nữa, trang đề chỉ còn "Câu khó nhất" và "Câu bỏ nhiều nhất".

**Thêm vào cấu trúc 9.4 của `main` (trong migration `exam_taking`, không sửa migration đã áp)**

| Thêm | Vì sao | Cách làm |
|---|---|---|
| `question_groups.transcript` + `exam_version_transcripts` | Lời thoại là nội dung bí mật như đáp án (TPK-PRC-03) và phải bất biến theo phiên bản | Cột mới ở nhóm; khi một `exam_versions` được ghi, trigger chép lời thoại các nhóm của nó vào `exam_version_transcripts` theo mã nhóm; bảng này không sửa, không xoá, không client nào đọc. Phiên bản đã xuất bản trước migration: chỉ phiên bản đang mở của đề chưa mở lại mới được chép; còn lại để trống thay vì đoán |
| `exams.vocabulary_deck_id` + `editor_set_exam_vocabulary` | Từ vựng của đề (TPK-VOC-01) | Đọc từ đề **hiện tại**, không chụp vào phiên bản: bộ từ không phải nội dung đề, và bộ thẻ mẫu đã có phiên bản riêng. Người học chỉ thấy khi bộ đó đang xuất bản |
| Số thứ tự câu | Snapshot của `main` không có `number` | RPC người học đánh số theo thứ tự trong đề khi trả câu hỏi (`exam_scope_groups`), nên luyện phần Đọc không bắt đầu lại từ 1 |
| `exam_version_index` | Đọc lại snapshot JSON ở mỗi lần lưu đáp án tốn khoảng 2,4 ms/lần với đề 100 câu | Bảng một dòng mỗi câu của phiên bản, ghi bằng trigger khi `exam_version_keys` được ghi, bất biến; `question_id` có khoá ngoại không cascade tới `questions` (TPK-QST-03 trên chính bảng, không chỉ trong RPC). Phiên bản có sẵn được lập chỉ mục khi migration chạy |
| Giữ tệp của phiên bản đã có lượt làm | 9.4 chỉ giữ tệp của phiên bản **đang mở**: khi đề lên bản 2 với tệp mới, tệp của bản 1 gỡ và xoá được, người học xem lại lượt làm trên bản 1 mất âm thanh | Tệp còn được giữ khi một phiên bản dùng nó đang mở **hoặc** có lượt làm; kiểm ở `service_media_unpublish` (thay bản của 9.4) và bằng trigger trên `media_assets`. Phiên bản đã đóng mà không ai làm thì vẫn gỡ được tệp |

**So sánh hai bản 9.4 (2026-11-11)**

Hai bản viết song song, cùng tên file `20261111060000_exam_builder.sql`. Bản của `main` đã áp lên Supabase. Đo trên cùng một cụm PostgreSQL 16, cùng một đề cỡ TOPIK II (65 nhóm, 100 câu, 4 lựa chọn mỗi câu), mỗi bản đi kèm migration lượt làm viết cho nó; số là trung bình hai lần chạy:

| Tiêu chí | Bản `main` (đã áp) | Bản của nhánh này (đã gỡ) | Bên tốt hơn |
|---|---|---|---|
| Đủ yêu cầu | Có xem trước đề và xem lại phiên bản kèm đáp án cho admin (TPK-EXM-04) | Không có | `main` |
| Lộ id nội bộ cho người học | Không: câu là `q1…`, nhóm là `g1…` | Có: mã câu, mã nhóm là uuid trong bảng | `main` |
| Báo lỗi trước khi xuất bản | 11 mã lỗi, có chi tiết (vị trí nhóm, số câu cần/có, tên tệp chưa xuất bản), có `out_of_order` | 12 mã lỗi, chỉ có mã | `main` |
| Thứ tự phần thi | Admin tự xếp, sai thứ tự thì báo `out_of_order` | Tự xếp theo blueprint, không báo | ngang nhau (cách khác nhau) |
| Giữ tệp của phiên bản đã đóng | **Không**: tệp của bản 1 gỡ và xoá được khi bản 2 thay tệp (đã tái hiện) | Có, mọi phiên bản, bằng trigger | nhánh này; đã đưa sang (chỉ giữ khi có lượt làm) |
| Chặn xoá câu của phiên bản | Kiểm trong RPC (`editor_delete_question`, `editor_delete_question_group`) | Khoá ngoại không cascade (mọi đường) | nhánh này; đã đưa sang qua `exam_version_index` |
| Màn kiểm tra của admin (`editor_get_exam`) | 28–34 ms | 11–12 ms | nhánh này, nhưng cả hai đều nhỏ với một màn quản trị |
| Xuất bản | 46–58 ms | 13–17 ms | nhánh này, cùng lý do |
| Lưu một đáp án (người học) | 2,4 ms trước khi sửa; **0,10 ms** sau khi thêm `exam_version_index` | 0,09–0,13 ms | ngang nhau sau khi sửa |
| Nạp lại lượt làm 100 câu | 4,3 ms (sau khi sửa) | 1,9–2,2 ms | nhánh này, chênh nhỏ |
| Nộp bài và chấm / kết quả / tổng quan | 4–6 ms | 4–5 ms | ngang nhau |
| Đã chạy trên production | Có, lịch sử migration đã khớp | Không | `main` |

Kết luận: giữ bản `main`. Nó đủ yêu cầu hơn (xem trước kèm đáp án cho admin), không lộ id nội bộ, báo lỗi rõ hơn và đã áp lên production. Thay nó bằng bản của nhánh này phải viết migration gỡ bảng và viết lại màn soạn đề, trong khi bản của nhánh này thiếu một yêu cầu. Chênh lệch tốc độ phía admin (khoảng 20–40 ms) không đáng để viết lại hàm đã áp. Hai điểm bản của nhánh này làm tốt hơn đã được đưa sang trong `20261111080000_exam_taking.sql` (đã áp) mà không sửa migration 9.4: giữ tệp của phiên bản có lượt làm, và bảng chỉ mục câu hỏi theo phiên bản (bảng thứ hai và thứ ba của bảng "Thêm vào cấu trúc 9.4" ở trên). Kịch bản đo và kiểm nằm ngoài repo (scratchpad của phiên làm việc); hai luật mới có test trong `supabase/tests/exam-attempts.sql` mục 11–12.

**So sánh hai bản lượt làm (2026-11-11)**

Lần va chạm thứ hai: nhánh `ccr-dc1a683f-uzavfx` (chưa vào `main`) viết lượt làm của riêng nó, cùng tên `20261111070000_exam_attempts.sql`, và đã áp lên Supabase trước. Bảng của nó trống, cờ `feature.exam` tắt, không client nào gọi các RPC đó. Đo bằng cùng đề cỡ TOPIK II như trên (một lượt Thi thử, trả lời đủ 100 câu); số là các lần chạy:

| Tiêu chí | Bản `070000` (nhánh kia, đã áp) | Bản `080000` (nhánh này) | Bên tốt hơn |
|---|---|---|---|
| Luyện tập từng phần, kiểm tra từng câu (TPK-PRC-01..04) | Không có | Có | `080000` |
| Thời gian từng câu, dấu và ghi chú (TPK-MRK-01), bỏ lượt đang làm | Không có | Có | `080000` |
| Lịch sử, tiến bộ, trang đề (9.8: `exam_list_my_attempts`, `exam_my_progress`, `exam_get_overview`) | Không có | Có | `080000` |
| Lời thoại theo phiên bản, bộ từ vựng của đề | Không có | Có | `080000` |
| Lưu đáp án gửi trước hạn mà tới sau hạn | Từ chối và đóng lượt | Nhận nếu trễ không quá 10 giây (`exam_grace()`) | `080000` |
| Báo cáo admin `admin_exam_report` | Có | Không có | `070000`; đã đưa sang, viết lại |
| Ràng buộc `question_ref` dạng `q<số>`, hạn nộp sau giờ bắt đầu | Có | Không có | `070000`; đã đưa sang |
| Lưu một đáp án | 0,11–0,12 ms | 0,11–0,12 ms | ngang nhau |
| Bắt đầu lượt / nạp lại lượt có 100 đáp án | 1,4–1,8 ms / 0,3 ms (trả nguyên snapshot) | 5,9–7,3 ms / 4,4–5,8 ms (đánh số câu, ghép dấu và ghi chú) | `070000`, chênh nhỏ |
| Nộp bài và chấm | **300–2 100 ms** (mỗi phần quét lại snapshot) | 4–6 ms (đọc `exam_version_index`) | `080000`; giữ khoá dòng lâu khi nhiều người nộp cùng lúc |
| Kết quả / báo cáo admin | 3,9–5,0 ms / 0,7–0,9 ms | 4,6–6,0 ms / 0,6–0,7 ms | ngang nhau |
| Client đã viết theo | Không có | `features/exams/` (7 màn, e2e) | `080000` |

Kết luận: dùng bản `080000`. Bản `070000` thiếu nửa đặc tả của client (chế độ Luyện tập, 9.8, dấu và ghi chú) và chấm chậm hơn khoảng 60 lần; thêm các phần đó vào nó nghĩa là viết lại gần hết. Không sửa file đã áp: `070000` nằm nguyên trong repo đúng như bản đã chạy trên production, `080000` gỡ bảng và hàm của nó (dừng với mã `55000` nếu `exam_attempts` đã có dòng, để không migration nào xoá bài của người học) rồi tạo bản của nhánh này. Khi nhánh kia vào `main`, nó phải bỏ `supabase/tests/exam-attempts.sql` của mình (git báo xung đột vì trùng tên) và phần ghi trạng thái 9.5/9.6 trong `wbs.md`, `admin-wbs.md`; file `070000` thì giống hệt, không xung đột.

**Làm khác đặc tả, và lý do**

| Chỗ | Đặc tả | Đã làm |
|---|---|---|
| Hết hạn (TPK-ATT-01) | Quá hạn thì từ chối | Chấp nhận trễ 10 giây cho đường truyền (`exam_grace()`), sau đó từ chối và chấm phần đã lưu |
| Thời lượng lượt Luyện tập | — | Tổng thời gian trên các câu (lượt có thể để dở nhiều ngày); Thi thử dùng giờ server |
| Câu `fill` (TPK-CLI-18) | 9.6 chốt cách so khớp | Không phân biệt hoa thường, chuẩn hoá NFC, gộp khoảng trắng (`exam_normalize_text`) |
| Cấp độ thấp nhất | 9.6 chốt | Mức `0` của thang hiện là "Chưa đạt cấp" |
| Câu nắm chắc nhất (TPK-CLI-21) | Đúng ở mọi lượt | Bỏ hẳn (2026-11-12): trùng với "Câu khó nhất" khi câu từng sai |
| Danh sách đề | Có nút tải lại | Chỉ có "Thử lại" khi lỗi; danh sách đọc lại mỗi lần mở trang |
| `snapshot` (§7.1) | Mang `object_path`, `features`, `number` | Theo `main`: media là `{id, kind, mime_type}`; `features` và `number` do RPC người học tính lúc đọc |
| Bố cục (§6.1, quy trình thiết kế UI) | 2–3 hướng mockup ở 360 px, chủ dự án chọn | Chủ dự án giao agent tự quyết: không dựng mockup để duyệt. Bố cục ghép từ `Sb*` và primitive sẵn có theo các màn Bộ thẻ mẫu, trang bộ thẻ, màn học; đã chụp và soát app thật ở 360, 320, 1280 px (bắt và sửa: thanh trên tràn ngang ở 320 px, vòng focus bị cắt trong vùng cuộn). Muốn đổi bố cục thì làm trên mockup theo quy trình rồi mới sửa code |

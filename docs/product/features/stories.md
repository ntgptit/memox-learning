# MemoX — Đọc truyện (Stories)

> **Trạng thái: đã duyệt hướng (chủ dự án, 2026-12-06); chưa cài đặt.** Phạm vi và các quyết định ST1–ST6 chủ dự án chọn qua hai vòng hỏi ngày 2026-12-06; các điểm ghi "agent chọn" là đề xuất trong tài liệu này, đổi về sau thì ghi ngày và người quyết. Kế hoạch: [`docs/plans/wbs.md`](../../plans/wbs.md) mục 21 (M21). Chưa đăng ký màn vào sổ `docs/screens/*.yaml`: đăng ký ở đầu mỗi WP có màn, trước khi viết code (AGENTS.md "Sổ đăng ký màn hình").

> **Nhớ chỗ đang đọc (M28, chủ dự án duyệt RP1–RP6 2026-12-13):** STY-16..19, AC-ST16..AC-ST23; sửa STY-12, STY-13. Kế hoạch: [`2026-12-13-stories-reading-position.md`](../../plans/2026-12-13-stories-reading-position.md). Đã cài đặt 2026-12-13 (§14 I71–I77); AC-ST23 BLOCKED tới khi thử trên Android thật.

> **Bản ngôn ngữ (M42, chủ dự án duyệt thiết kế 2026-12-26, đang cài đặt):** [`stories-editions.md`](stories-editions.md) cho đọc trọn vẹn một truyện bằng bất kỳ ngôn ngữ nào đã dịch. Phần đọc là một tài liệu cho mỗi chương, mỗi ngôn ngữ, dựng lại từ các bảng theo đoạn của tài liệu này: chữ nằm ở R2, bảng `story_chapter_editions` chỉ giữ mục lục (băm, số byte, bản đã phát hành); luật STY-90–STY-105 thay một phần STY-51, STY-71, STY-74, STY-79 khi WP tương ứng lên production (WBS 42.1–42.6).

> **Đa ngôn ngữ (M25, đã cài đặt 2026-12-12, WBS 25.1–25.8):** [`stories-multilingual.md`](stories-multilingual.md) cho một truyện nhiều ngôn ngữ dịch. Luật STY-70–STY-89 ở tài liệu đó thay một phần ST12, STY-05, STY-50, STY-51, STY-55, STY-56, STY-60, STY-65, STY-66, STY-67 (đánh dấu "Thay một phần" ngay tại từng luật dưới đây); quyết định khi cài đặt ở §12, I59 trở đi. Bước thu hẹp (WBS 25.8: xoá `stories.translation_language_id`, `story_glossary_terms.meaning`) đã áp lên production 2026-12-12.

Tài liệu nói chức năng làm gì, theo luật nào và đi đường kỹ thuật nào; mô hình dữ liệu ở §8 là đề xuất, chưa phải migration (chi tiết cột chốt ở WP nền DB theo `database-conventions`). Dựa trên kiến trúc hiện có: đồng bộ PowerSync ([`offline-sync.md`](../../architecture/offline-sync.md)), media trên R2 ([`media-r2.md`](../../runbooks/media-r2.md)), bộ thẻ mẫu (`curated_decks`), hộp thư thông báo ([`notifications.md`](notifications.md)), site quản trị ([`admin-site.md`](../../runbooks/admin-site.md)).

---

## 1. Mục đích và phạm vi

Người học đọc truyện ngắn và truyện dài theo chương, tương tự một nền tảng đọc truyện, nhưng **chỉ đội quản trị viết và xuất bản truyện**. Một phần truyện được đánh dấu "học được": người học chạm vào từ để xem nghĩa, bật bản dịch theo đoạn và đưa từ vào bộ thẻ của mình để ôn bằng SRS. Mục tiêu là thêm một nguồn đầu vào đọc hiểu có ngữ cảnh cho vòng học cốt lõi, không phải mạng xã hội viết truyện.

**Trong phạm vi:**

- Site quản trị: tạo, sửa, sắp xếp truyện, chương, đoạn; ảnh bìa và ảnh trong chương; xuất bản từng chương; ẩn truyện; công cụ học (bản dịch đoạn, từ đánh dấu, bộ thẻ gắn kèm); hàng kiểm duyệt bình luận.
- Site học: danh mục truyện, trang chi tiết truyện, màn đọc, thư viện của tôi, lưu vị trí đọc và đọc tiếp, đọc ngoại tuyến với truyện trong thư viện, yêu thích, bình luận theo đoạn, báo cáo bình luận, thông báo chương mới.
- Học từ truyện "học được": xem nghĩa, bản dịch song song, thêm từ vào bộ thẻ của tôi.

**Ngoài phạm vi (đợt này):**

- Người học tự viết hoặc đăng truyện; giáo viên soạn truyện (có thể mở về sau cho vai trò giáo viên, cần tài liệu riêng).
- Trả phí mở chương bằng coin (ST2: miễn phí). Cột và luật để mở về sau: §12.
- Âm thanh đọc truyện (ST4: văn bản + ảnh). Để sau: §12.
- Giao truyện cho lớp hay trung tâm (ST2: công khai).
- Trả lời lồng nhiều cấp trong bình luận, nhắc tên (@), reaction nhiều loại: để sau.
- Tra từ điển ngoài (API từ điển, AI dịch).

## 2. Quyết định

| # | Quyết định |
|---|---|
| ST1 | **Chỉ admin tạo truyện** (chủ dự án, 2026-12-06). Quyền soạn giống học liệu M8: mọi tài khoản qua được `fc_accounts_assert_content_editor` (người soạn học liệu hiện có) soạn và xuất bản; không có bước duyệt riêng (A4, A5 của `wbs.md`). |
| ST2 | **Miễn phí, công khai** (chủ dự án): mọi người dùng đã đăng nhập đọc được mọi chương đã xuất bản của truyện đã xuất bản. Không theo lớp, không coin. |
| ST3 | **Hai loại truyện trong một mô hình** (chủ dự án: "cả hai"): cờ `is_learnable` trên truyện. Truyện thường chỉ để đọc; truyện học được bật thêm công cụ học (§6). Màn đọc dùng chung, chỉ khác lớp công cụ. |
| ST4 | **Nội dung chương là văn bản + ảnh** (chủ dự án): văn bản định dạng cơ bản (đậm, nghiêng, tiêu đề phụ, trích dẫn, ngắt đoạn); ảnh là một loại khối riêng, lưu trên R2 qua Edge Function `media`, không ảnh dán từ URL ngoài. |
| ST5 | **Xuất bản từng chương** (chủ dự án): truyện và chương đều có trạng thái nháp / đã xuất bản / đã ẩn; truyện ra chương dần, người có truyện trong thư viện nhận thông báo khi có chương mới. |
| ST6 | **Đủ ba công cụ học** (chủ dự án: "lên kế hoạch để làm cả 3"): (a) bản dịch song song theo đoạn, (b) bộ thẻ gắn với truyện, từ khớp được đánh dấu tự động, (c) admin đánh dấu từng từ trong văn bản kèm nghĩa theo ngữ cảnh. Làm theo thứ tự a → b → c trong M21 (chi phí tăng dần). |
| ST7 | **Bình luận hiện ngay; báo cáo + admin ẩn** (chủ dự án): không duyệt trước; người đọc báo cáo, admin ẩn hoặc xoá ở hàng kiểm duyệt; người viết sửa và xoá bình luận của mình. |
| ST8 | **Ngoại tuyến chỉ với truyện trong thư viện** (chủ dự án): danh mục (tên, bìa, mô tả, danh sách chương đã xuất bản) đồng bộ cho mọi người; **nội dung** chương chỉ đồng bộ cho truyện người đó đã thêm vào thư viện. Bình luận và số yêu thích cần mạng. |
| ST9 | **Nội dung lưu theo đoạn, không một khối HTML** (agent chọn): mỗi đoạn là một dòng có `id` ổn định. Đoạn là neo chung cho bình luận theo đoạn, bản dịch, từ đánh dấu và vị trí đọc; sửa một đoạn không làm lệch neo của đoạn khác. Định dạng trong đoạn lưu bằng một tập mark tối giản (JSON), không lưu HTML, để client vẽ bằng component (không `dangerouslySetInnerHTML`). |
| ST10 | **Sửa chương đã xuất bản không tạo phiên bản** (agent chọn): khác với đề thi (cần kết quả bất biến), truyện không có điểm hay kết quả cần giữ. Admin sửa trực tiếp; đoạn bị xoá thì bình luận của nó bị ẩn cùng (không mất dữ liệu, admin khôi phục được bằng cách khôi phục đoạn). Vị trí đọc trỏ vào đoạn đã xoá thì lùi về đoạn còn lại gần nhất phía trước. |
| ST11 | **Hai phía đi hai đường** (agent chọn, theo C4 của `support-chat.md`): phía người đọc đọc truyện qua PowerSync; thư viện, vị trí đọc và yêu thích **ghi qua hàng đợi tải lên** (offline được); bình luận, báo cáo đi RPC trực tiếp khi có mạng (nội dung người khác đọc được, cần kiểm tra ngay ở server). Phía admin đọc và ghi qua RPC. |
| ST12 | **Thêm từ vào bộ thẻ của tôi tạo thẻ của người học** (agent chọn): thẻ là bản sao (mặt trước, mặt sau, phiên âm, ví dụ = câu chứa từ trong truyện), nằm trong một bộ thẻ người học chọn hoặc bộ mặc định "Từ truyện: <tên truyện>" tạo tự động; sau đó đi đúng vòng học mới → SRS như mọi thẻ khác. Không liên kết sống với nguồn (admin sửa nghĩa không đổi thẻ đã lưu). | _(Thay một phần bởi STY-80, [`stories-multilingual.md`](stories-multilingual.md).)_

## 3. Khái niệm và vai trò

| Khái niệm | Nghĩa |
|---|---|
| **Truyện** (story) | Tên, mô tả, ảnh bìa, ngôn ngữ của văn bản, ngôn ngữ dịch (khi học được), cấp độ, thể loại (tag), trạng thái, cờ học được, cờ đã hoàn (truyện đã ra đủ chương). |
| **Chương** (chapter) | Thuộc một truyện, có thứ tự, tiêu đề, trạng thái, thời điểm xuất bản, số từ (tính ở server). |
| **Đoạn** (paragraph) | Khối nội dung trong chương: `text` (văn bản có mark), `heading`, `quote`, `image`, `divider`. Có thứ tự và `id` ổn định. |
| **Bản dịch đoạn** | Văn bản dịch của một đoạn `text`/`heading`/`quote` sang ngôn ngữ dịch của truyện. |
| **Từ đánh dấu** (glossary term) | Một khoảng ký tự trong một đoạn, admin gắn nghĩa, phiên âm, loại từ, dạng gốc (lemma). |
| **Bộ thẻ gắn kèm** | Bộ thẻ mẫu (`curated_decks`) admin liên kết với truyện; từ trong văn bản khớp thẻ của bộ thì được đánh dấu tự động. |
| **Thư viện của tôi** | Danh sách truyện người học đã thêm; quyết định truyện nào được tải về máy. |
| **Vị trí đọc** | Chương, đoạn và tỉ lệ đã đọc gần nhất của một người trên một truyện. |
| **Bình luận** | Chữ của người đọc gắn vào một đoạn (hoặc cả chương khi không chọn đoạn); một cấp trả lời. |

| Vai trò | Làm được |
|---|---|
| Người học (mọi tài khoản đã đăng nhập) | Đọc, thư viện, vị trí đọc, yêu thích, bình luận, báo cáo, học từ. |
| Người soạn học liệu (`fc_accounts_assert_content_editor`) | Mọi việc soạn và xuất bản truyện (ST1). |
| Admin kiểm duyệt (`admin`, `super_admin`) | Hàng báo cáo, ẩn hoặc xoá bình luận, chặn bình luận của một tài khoản. |

## 4. Luật nghiệp vụ

### 4.1 Soạn và xuất bản

- STY-01. Truyện mới ở trạng thái **nháp**. Xuất bản được truyện có tên và ngôn ngữ. Không cần chương nào đã xuất bản (chủ dự án 2026-12-12): người học thấy danh sách chương rỗng ("Truyện chưa có chương nào") tới khi có chương được đăng. Ảnh bìa không bắt buộc (chủ dự án 2026-12-12): truyện không có bìa hiện ảnh minh hoạ mặc định (ADR 0009); bìa đã chọn thì phải là ảnh đã xuất bản. Khi xuất bản truyện còn chương nháp, hộp xác nhận hỏi có xuất bản luôn mọi chương nháp không (mặc định có; chủ dự án 2026-12-12): truyện được xuất bản trước, rồi tới các chương nháp theo luật STY-02.
- STY-02. Chương mới ở trạng thái nháp. Xuất bản chương ghi `published_at` lần đầu; ẩn rồi xuất bản lại giữ `published_at` cũ (không gửi lại thông báo). Bảng truyện của quản trị xuất bản được mọi chương **nháp** của một truyện trong một lần (chủ dự án 2026-12-12, `fc_stories_publish_draft_chapters`): chương nháp bị luật chương từ chối (chưa có khối nào, ảnh chưa xuất bản) được bỏ qua và đếm; chương đã ẩn giữ nguyên.
- STY-03. Người học chỉ thấy chương **đã xuất bản** của truyện **đã xuất bản**. Truyện bị ẩn biến khỏi danh mục và thư viện (vẫn giữ dòng thư viện và vị trí đọc để hiện lại khi bỏ ẩn).
- STY-04. Thứ tự chương do admin sắp; số chương hiển thị là thứ tự trong các chương **đã xuất bản**, không phải thứ tự cả nháp.
- STY-05. Truyện học được (ST3) bắt buộc có ngôn ngữ dịch khác ngôn ngữ văn bản. Đổi cờ học được sang tắt không xoá bản dịch, từ đánh dấu hay bộ thẻ gắn kèm, chỉ ẩn khỏi người học. _(Thay một phần bởi STY-70, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-06. Giới hạn (agent đề xuất, lưu trong bảng cài đặt, không viết vào code): tối đa 500 chương mỗi truyện, 5 000 ký tự mỗi đoạn, 30 ảnh mỗi chương; ảnh theo luật `media_type_rules` hiện có. Số khối mỗi chương không giới hạn (chủ dự án 2026-12-12, để soạn tiểu thuyết mỗi hồi một chương; trước đó 400).
- STY-07. Mọi thay đổi trạng thái (xuất bản, ẩn, xoá) ghi audit log admin như học liệu.
- STY-08. Xoá truyện là xoá mềm khi đã từng xuất bản (giữ thư viện, bình luận để khôi phục); xoá cứng chỉ cho truyện chưa từng xuất bản. Luôn hỏi xác nhận.

### 4.2 Đọc, thư viện, vị trí đọc

- STY-10. Thêm vào thư viện và bỏ khỏi thư viện ghi được khi offline (ST11). Bỏ khỏi thư viện xoá nội dung đã tải trên máy nhưng giữ vị trí đọc trên server.
- STY-11. Mở một chương tự thêm truyện vào thư viện? **Không** (agent chọn): đọc thử không làm đầy thư viện; màn đọc có nút "Thêm vào thư viện" và lời nhắc khi đọc hết chương đầu.
- STY-12. Vị trí đọc là chỗ đọc **gần nhất** (không phải xa nhất), neo theo STY-16; ghi sau khi người đọc dừng cuộn 2 s và theo STY-18; mỗi chương có chỗ đọc riêng (RP7, thay RP4: bảng `user_chapter_progress`, một dòng mỗi người mỗi chương); mở lại một chương thì về đúng chỗ đọc của chương đó, không về đầu chương vì người đọc vừa đọc chương khác. Riêng nút sang chương sau ở cuối chương luôn mở chương đó từ **đầu trang**, bỏ qua chỗ đọc cũ của nó; chỗ đọc ghi sau lần bấm đó thì vẫn được dùng khi tải lại trang (chủ dự án 2026-12-23). Chương không có chỗ đọc cũng mở ở đầu trang. Dòng của truyện (`user_story_progress`) vẫn giữ chỗ đọc gần nhất cho "Đọc tiếp" và danh sách chương đã đọc. Server giữ bản có `read_at` mới nhất theo STY-17, ở cả hai bảng. _(Sửa 2026-12-13, M28, chủ dự án duyệt RP1–RP6; RP7 duyệt 2026-12-13.)_
- STY-13. Chương tính là **đã đọc** khi người đọc tới đoạn cuối hoặc đã qua ≥ 90 % số **ký tự** của chương (STY-19; trước 2026-12-13 tính theo số đoạn). Tính **một lần**: ghi ngay lúc tới cuối chương lần đầu, sau đó chỗ đọc ở đâu trong chương cũng không đổi lại, và chương đã đọc tính trọn 100 % trong % của truyện ở "Đọc tiếp"; chỉ đặt lại tiến độ (STY-20) mới bỏ dấu này (chủ dự án 2026-12-23). Chương chưa đọc xong mà có chỗ đọc riêng (STY-12) hiện "Đang đọc", nên nhiều chương cùng "Đang đọc" được. Truyện hiện "Đọc tiếp chương N" theo vị trí đọc gần nhất; đọc xong chương cuối thì hiện "Đã đọc hết" và, nếu truyện chưa hoàn, "Chờ chương mới".
- STY-14. Không có mạng và truyện không trong thư viện: trang chi tiết vẫn hiện (danh mục đã đồng bộ), nút Đọc báo cần mạng hoặc thêm vào thư viện để tải khi có mạng.
- STY-15. Ảnh trong chương ngoại tuyến: xem §7.3.
- STY-16. **Neo đọc theo ký tự** (RP1, M28): vị trí đọc gồm chương, đoạn, vị trí ký tự (`char_offset`) của dòng đầu tiên trong vùng đọc, tính trong chữ gốc của đoạn (không tính bản dịch), và thứ tự đoạn lúc lưu (`paragraph_position`). Mở lại thì đặt dòng chứa ký tự đó ở đầu vùng đọc, ngay dưới thanh trên, không bị che. Không lấy được ký tự (trình duyệt không hỗ trợ) thì neo ở đầu đoạn. Chữ đoạn bị sửa ngắn đi thì kẹp `char_offset` vào độ dài mới. Đoạn đã bị xoá thì lùi về đoạn còn lại có thứ tự lớn nhất nhỏ hơn hoặc bằng thứ tự đã lưu (ST10); không còn đoạn nào như vậy thì về đầu chương.
- STY-17. **Nhiều máy** (RP3, M28): vị trí đọc ghi qua RPC hợp nhất `fc_stories_save_reading_position`, không ghi thẳng vào bảng. Server giữ chỗ đọc có `read_at` mới nhất (thời điểm người đọc ở chỗ đó, theo đồng hồ của máy; thời điểm ở tương lai bị kẹp về giờ server; không dùng `updated_at` vì server ghi đè nó bằng giờ của mình); bản cũ tải lên muộn không đè chỗ mới. Danh sách chương đã đọc luôn là **hợp** của mọi lần ghi, không bị ghi đè; ngoại lệ duy nhất là chương đã đặt lại (STY-20). Máy chưa đồng bộ xong mà đã ghi thì vẫn gộp vào đúng một dòng của người đó với truyện đó.
- STY-18. **Khi nào ghi** (RP2, RP5, M28): chỉ ghi khi người đọc đã đọc thật trên chương: đã tự cuộn, hoặc ở trên chương ít nhất 5 s. Mở một chương rồi rời đi trước đó mà không cuộn thì không đổi vị trí đọc. Ngoài lần ghi sau khi dừng cuộn 2 s (STY-12), ghi ngay khi trang bị ẩn hay đóng, app vào nền, đổi chương, rời màn đọc. Neo không đổi thì không ghi (không làm tăng hàng đợi tải lên).
- STY-19. **Giữ chỗ khi bố cục đổi** (RP6, M28): màn đọc tự lo cuộn (không dùng phục hồi cuộn của router). Phục hồi chạy khi các khối đã vẽ và font đã tải; ảnh giữ khung theo tỉ lệ trước khi tải. Tới khi người đọc tự cuộn, và mỗi lần đổi cỡ chữ, bật/tắt bản dịch, xoay máy, dòng đang đọc được giữ ở đầu vùng đọc. Mở lại giữa chương thì tô nhẹ dòng đó một lúc và hiện toast "Đọc tiếp từ chỗ bạn dừng" kèm nút "Đọc từ đầu chương". Tỉ lệ đã đọc của chương và của truyện (thanh tiến độ trên màn đọc, % ở "Đọc tiếp") tính theo số ký tự, thanh trên màn đọc chạy theo vị trí cuộn trong chương.
- STY-20. **Đặt lại tiến độ một chương** (chủ dự án 2026-12-23): trong danh sách chương của trang truyện, chương "Đã đọc" hoặc "Đang đọc" có nút đặt lại nhỏ, màu chữ phụ, ngay sau nhãn trạng thái, hỏi xác nhận trước. Đặt lại bỏ dấu đã đọc và chỗ đọc của đúng chương đó; chương khác giữ nguyên; truyện đang dừng ở chương đó thì về đầu chương. Làm được khi không có mạng: máy đổi ngay và xếp hàng một lần đặt lại (`story_chapter_resets`, chỉ tải lên) cho RPC `fc_stories_reset_chapter_progress`. Server giữ giờ đặt lại (`reset_at`), nên bản ghi cũ từ máy khác không đưa dấu đã đọc hay chỗ đọc trở lại; đọc lại chương sau giờ đó thì tính như thường.

### 4.3 Yêu thích

- STY-20. Mỗi người một lượt yêu thích mỗi **chương** (giống vote); trang truyện hiện tổng yêu thích của các chương. Bấm lại để bỏ. Ghi offline được, đi hàng đợi tải lên.
- STY-21. Số tổng là số đếm ở server, đồng bộ theo danh mục (trễ được, không cần chính xác theo thời gian thực).

### 4.4 Bình luận theo đoạn

- STY-30. Bình luận cần mạng (ST11); offline thì khoá ô gửi, giữ bản nháp trên máy (giống C16 của `support-chat.md`).
- STY-31. Bình luận gắn vào một đoạn của một chương đã xuất bản; tối đa 1 000 ký tự, chỉ chữ (không ảnh, không link bấm được ở đợt đầu: link hiện như chữ thường).
- STY-32. Một cấp trả lời: trả lời một bình luận gốc; trả lời một câu trả lời thì vẫn gắn vào bình luận gốc.
- STY-33. Người viết sửa bình luận của mình (hiện nhãn "Đã sửa") và xoá (xoá mềm; còn trả lời thì hiện "Bình luận đã bị xoá").
- STY-34. Giới hạn tốc độ ở server (agent đề xuất, lưu trong cài đặt): tối đa 10 bình luận mỗi phút, 200 mỗi ngày mỗi tài khoản.
- STY-35. Báo cáo: mỗi người một lần mỗi bình luận, chọn lý do (spam, xúc phạm, tiết lộ nội dung truyện, khác + ghi chú). Không báo cáo bình luận của chính mình.
- STY-36. Bình luận có số báo cáo đạt ngưỡng (mặc định 3, trong cài đặt) tự ẩn khỏi người khác và vào đầu hàng kiểm duyệt; người viết vẫn thấy kèm nhãn "Đang được xem xét".
- STY-37. Admin: giữ (xoá báo cáo, bỏ ẩn tự động), ẩn (có lý do, người viết thấy nhãn "Đã bị ẩn"), xoá; và chặn bình luận của một tài khoản có thời hạn hoặc vĩnh viễn. Mọi hành động ghi audit log.
- STY-38. Người viết bị ẩn bình luận nhận thông báo (nhóm `story`, loại `story.comment_hidden`).
- STY-39. Bình luận hiện tên hiển thị và ảnh đại diện của người viết, không hiện e-mail. Tài khoản bị xoá thì hiện "Người dùng đã xoá".
- STY-40. Mỗi đoạn hiện số bình luận (đếm ở server, không gồm bình luận bị ẩn); mở đoạn thì tải bình luận theo trang (mới nhất trước, 20 một trang).

### 4.5 Thông báo

- STY-45. Chương được xuất bản lần đầu: gửi một thông báo `story.new_chapter` cho người có truyện trong thư viện; xuất bản nhiều chương trong 30 phút thì gộp một thông báo (theo luật gộp của hộp thư). Người học tắt được nhóm `story` trong cài đặt thông báo.
- STY-46. Có người trả lời bình luận của tôi: `story.comment_reply` (gộp theo bình luận gốc).

### 4.6 Viết liền cả chương (M27, chủ dự án duyệt 2026-12-12)

Trình soạn chương có hai chế độ: **Viết liền** (một ô chữ cho cả chương) và **Theo khối** (trình soạn từng khối). Người viết viết cả chương trước rồi mới sửa từng khối và gắn công cụ học. Kế hoạch: [`2026-12-12-stories-whole-chapter-writing.md`](../../plans/2026-12-12-stories-whole-chapter-writing.md) (WC1–WC7).

- STY-90. Công tắc Viết liền / Theo khối nằm trong tab Soạn. Chương chưa có khối nào mở ở Viết liền; chương đã có khối mở ở Theo khối. Chế độ không lưu vào DB.
- STY-91. Cú pháp của Viết liền:
  - một hay nhiều dòng trống tách khối;
  - khối bắt đầu bằng `# ` là tiêu đề, bằng `> ` là trích dẫn; khối chỉ gồm `---` là ngăn cách; còn lại là đoạn văn;
  - trong khối giữ `**đậm**`, `*nghiêng*` (I11); xuống dòng đơn nằm nguyên trong khối;
  - đoạn văn muốn bắt đầu bằng đúng các ký hiệu trên (hoặc bằng `\`, `[[`) thì thêm `\` phía trước; máy tự thêm khi chuyển khối thành văn bản.
- STY-92. Ảnh hiện thành một dòng riêng `[[ảnh N]]`, với N là thứ tự ảnh lúc chuyển sang Viết liền. Dòng này kéo lên xuống được; xoá dòng là bỏ ảnh. Thêm ảnh mới và sửa chú thích ở Theo khối.
- STY-93. Khi tách văn bản thành khối, máy giữ id đoạn theo ba bước:
  1. Khối cùng loại, cùng chữ với khối cũ (theo thứ tự, rồi tới khối chỉ đổi chỗ) giữ id và mọi dữ liệu.
  2. Giữa hai khối đã khớp, khối chữ cũ và khối chữ mới còn lại ghép theo vị trí: giữ id và bản dịch, từ đánh dấu dời theo chỗ sửa, từ nằm trong chỗ sửa thành "cần kiểm lại" (STY-61).
  3. Khối mới còn lại nhận id mới; khối cũ còn lại bị bỏ (xoá mềm khi Lưu, ST10).

  Chuyển qua lại mà không sửa gì thì không đổi khối nào và không tính là có thay đổi chưa lưu.
- STY-94. Trước khi áp kết quả tách (lúc chuyển sang Theo khối hoặc lúc Lưu), nếu có khối bị bỏ đang mang bản dịch, từ đánh dấu hoặc ảnh, hoặc chương đã từng xuất bản mà có khối bị bỏ, máy hiện tóm tắt (giữ, sửa, thêm, bỏ) và hỏi xác nhận. Huỷ thì giữ nguyên văn bản và chế độ.
- STY-95. Lỗi (dòng ảnh không có hoặc lặp, tiêu đề hay trích dẫn rỗng, giới hạn STY-06) báo theo số dòng dưới ô chữ. Còn lỗi thì không chuyển sang Theo khối và nút Lưu tắt.
- STY-96. Ở Viết liền không hiện ô dịch, từ đánh dấu hay từ khớp bộ thẻ, kể cả khi truyện học được; dòng "đã dịch x/y" vẫn hiện. Công cụ học chỉ có ở Theo khối.

## 5. Đọc truyện (giao diện, phạm vi, chưa có mockup)

| Màn | Nội dung chính |
|---|---|
| Danh mục truyện (`/stories`) | Lọc theo ngôn ngữ, cấp độ, thể loại, "học được"; tìm theo tên; hàng "Đang đọc" ở đầu khi có. Trang gốc của khu **Truyện** (tab thứ tư; I58). |
| Chi tiết truyện (`/stories/$storyId`) | Bìa, tên, mô tả, thể loại, cấp độ, số chương, tổng yêu thích; nút chính "Đọc" / "Đọc tiếp chương N"; thêm/bỏ thư viện; danh sách chương (đã đọc, đang đọc, mới). |
| Màn đọc (`/stories/$storyId/chapters/$chapterId`) | Văn bản theo đoạn, cỡ chữ theo cài đặt người học; số bình luận ở lề mỗi đoạn; thanh dưới: chương trước/sau, yêu thích, bình luận chương; với truyện học được: bật/tắt dịch, đánh dấu từ. |
| Bình luận đoạn (sheet ở điện thoại, panel bên ở 1440 px) | Danh sách, ô gửi, trả lời, sửa/xoá của mình, báo cáo qua `ActionsMenu`. |
| Thư viện của tôi (`/read?tab=library`, chung với sách) | Truyện đã thêm, trạng thái tải về, chương mới chưa đọc. |
| Admin: danh sách truyện, soạn truyện, soạn chương, công cụ học, hàng kiểm duyệt | Theo mẫu bảng có lọc và chi tiết có tab của site quản trị. Soạn chương có hai chế độ Viết liền / Theo khối (§4.6). |

Chữ của truyện dùng cỡ chữ thẻ học (`text-scaled-*`, `useCardFontStyle(mãNgônNgữ)`) để theo cỡ chữ người học chọn, vì đây là nội dung học chứ không phải chữ giao diện (AGENTS.md "Chữ trên thẻ học"). Màn dựng theo `DESIGN.md`, một hành động chính mỗi vùng, xoá luôn hỏi xác nhận.

## 6. Công cụ học (truyện học được)

### 6.1 Bản dịch song song (ST6a)

- STY-50. Admin nhập bản dịch cho từng đoạn chữ; đoạn chưa dịch không chặn xuất bản nhưng trang soạn hiện tỉ lệ đã dịch. _(Thay một phần bởi STY-73, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-51. Người đọc bật/tắt dịch cho cả chương (nhớ theo truyện trên máy) và chạm một đoạn để hiện riêng bản dịch đoạn đó (nút ở từng đoạn ẩn được bằng công tắc "Dịch từng đoạn", I79). Bản dịch hiện ngay dưới đoạn gốc, chữ phụ. _(Thay một phần bởi STY-74, [`stories-multilingual.md`](stories-multilingual.md).)_

### 6.2 Bộ thẻ gắn kèm, đánh dấu tự động (ST6b)

- STY-55. Admin gắn 0..n bộ thẻ mẫu đã xuất bản với truyện. Thẻ của bộ phải cùng cặp ngôn ngữ (ngôn ngữ văn bản → ngôn ngữ dịch). _(Thay một phần bởi STY-77, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-56. **Server** tính trước các khoảng khớp (từ trong đoạn khớp mặt trước của thẻ) khi chương được xuất bản hoặc khi bộ thẻ gắn kèm đổi, lưu thành từ đánh dấu nguồn `deck` (§8). Client không tự dò khi đọc: tránh mỗi máy làm lại và giữ kết quả giống nhau. _(Thay một phần bởi STY-78, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-57. Khớp theo chuẩn hoá (NFC, chữ thường, bỏ dấu câu ở hai đầu); với tiếng Hàn thêm bước tách tiểu từ cuối từ theo danh sách tiểu từ thường gặp (agent đề xuất; không dùng bộ phân tích hình thái ở đợt đầu). Rủi ro sót và khớp nhầm ở §11; từ đánh dấu thủ công (§6.3) luôn thắng từ tự động ở cùng khoảng.

### 6.3 Đánh dấu thủ công (ST6c)

- STY-60. Admin chọn một khoảng chữ trong đoạn ở trình soạn, nhập nghĩa (bắt buộc), phiên âm, loại từ, dạng gốc, ghi chú; hoặc chọn một thẻ có sẵn trong bộ gắn kèm để lấy nghĩa. _(Thay một phần bởi STY-76, STY-82, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-61. Sửa văn bản của đoạn làm lệch khoảng của từ đánh dấu: trình soạn tự dời theo chỗ sửa; từ nằm trong chỗ bị sửa thì đánh dấu "cần kiểm lại" và không hiện với người học cho tới khi admin xác nhận.

### 6.4 Người học dùng công cụ

- STY-65. Từ đánh dấu hiện gạch chân nhạt; chạm (hoặc focus + Enter) mở popover: từ, phiên âm, nghĩa, loại từ, câu chứa từ; nút "Thêm vào bộ thẻ". _(Thay một phần bởi STY-79, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-66. Thêm vào bộ thẻ theo ST12: chọn bộ (mặc định bộ "Từ truyện: <tên truyện>" tạo khi cần, cùng cặp ngôn ngữ); thẻ trùng mặt trước trong bộ đích thì báo đã có (theo luật cảnh báo trùng của Cài đặt › Thẻ). Ghi offline được. _(Thay một phần bởi STY-80, [`stories-multilingual.md`](stories-multilingual.md).)_
- STY-67. Trang chi tiết truyện học được có danh sách "Từ trong truyện" (gộp từ đánh dấu các chương đã xuất bản), thêm nhiều từ một lần. _(Thay một phần bởi STY-80, [`stories-multilingual.md`](stories-multilingual.md).)_

## 7. Ngoại tuyến

### 7.1 Danh mục

Luồng `global_story_catalogue` (`auto_subscribe`): truyện đã xuất bản, chương đã xuất bản (không nội dung), thể loại, số đếm. Nhỏ, đồng bộ cho mọi người như `global_curated_library`.

### 7.2 Nội dung

Luồng `story_content` có tham số `story_id`, theo mẫu `version_exam_content` của khu thi: app đăng ký luồng cho từng truyện trong thư viện của tôi và huỷ khi bỏ khỏi thư viện. Truy vấn của luồng tự lọc chương/đoạn chưa xuất bản và truyện bị ẩn (client chọn id nên điều kiện phải nằm trong truy vấn). Gồm đoạn, bản dịch, từ đánh dấu (chỉ khi truyện học được). Truyện không trong thư viện thì màn đọc tải chương qua RPC khi có mạng, không lưu.

### 7.3 Ảnh

PowerSync không mang tệp. Đợt đầu (agent chọn): ảnh trong chương **cần mạng**; offline hiện khung giữ chỗ cùng tỉ lệ và chú thích. Bước sau: tải trước ảnh của truyện trong thư viện vào cache (service worker trên web/PWA, Filesystem trên Capacitor) qua lớp bọc nền tảng; ghi vào §12.

### 7.4 Ghi

`user_story_library`, `user_story_progress`, `story_chapter_likes` của chính người dùng nằm trong luồng `user_stories` (đọc ở máy, ghi qua hàng đợi tải lên, connector gọi RPC kiểm tra).

## 8. Mô hình dữ liệu (đề xuất, chưa phải migration)

| Bảng | Cột chính | Đồng bộ |
|---|---|---|
| `stories` | `id`, `title`, `description`, `cover_asset_id`, `text_language_id`, `translation_language_id`, `level_tag_id`, `is_learnable`, `is_completed`, `status` (`draft`/`published`/`hidden`), `published_at`, `deleted_at`, `created_by`, `updated_at` | danh mục (đã xuất bản) |
| `story_tags` | `story_id`, `tag_id` (dùng `content_tags`) | danh mục |
| `story_chapters` | `id`, `story_id`, `position`, `title`, `status`, `first_published_at`, `word_count`, `updated_at` | danh mục (đã xuất bản, không nội dung) |
| `story_paragraphs` | `id`, `chapter_id`, `position`, `kind` (`text`/`heading`/`quote`/`image`/`divider`), `body` (JSON: chữ + mark), `asset_id`, `caption`, `deleted_at` | `story_content` |
| `story_paragraph_translations` | `paragraph_id` (PK), `body` | `story_content` |
| `story_glossary_terms` | `id`, `paragraph_id`, `start`, `length`, `source` (`manual`/`deck`), `card_id`, `meaning`, `transcription`, `part_of_speech_id`, `lemma`, `needs_review` | `story_content` |
| `story_decks` | `story_id`, `curated_deck_id` | danh mục |
| `story_stats` | `story_id`/`chapter_id`, `like_count`, `reader_count` | danh mục |
| `user_story_library` | `user_id`, `story_id`, `added_at`, `deleted_at` | `user_stories` |
| `user_story_progress` | `user_id`, `story_id`, `chapter_id`, `paragraph_id`, `char_offset`, `paragraph_position` (M28, STY-16), `ratio`, `read_chapter_ids`, `read_at` (STY-17), `updated_at`; ghi qua `fc_stories_save_reading_position` (STY-17) | `user_stories` |
| `user_chapter_progress` | `user_id`, `story_id`, `chapter_id` (khoá duy nhất cùng `user_id`), `paragraph_id`, `char_offset`, `paragraph_position`, `ratio`, `read_at`, `updated_at` (RP7, STY-12); ghi qua `fc_stories_save_chapter_position` (bản có `read_at` mới nhất thắng, STY-17); `reset_at` chỉ ở server, không đồng bộ (STY-20) | `user_stories` |
| `story_chapter_likes` | `user_id`, `chapter_id`, `created_at` | `user_stories` |
| `story_comments` | `id`, `chapter_id`, `paragraph_id`, `parent_id`, `author_id`, `body`, `status` (`visible`/`auto_hidden`/`hidden`/`deleted`), `edited_at`, `hidden_reason`, `created_at` | không (RPC) |
| `story_comment_reports` | `comment_id`, `reporter_id`, `reason`, `note`, `created_at`, `resolved_at`, `resolved_by` | không (RPC, admin) |
| `story_comment_bans` | `user_id`, `until`, `reason`, `created_by` | không |

RLS: người học đọc truyện/chương/đoạn đã xuất bản; ghi chỉ dòng của chính mình ở `user_story_*` và `story_chapter_likes`; bình luận chỉ qua RPC `SECURITY DEFINER` (kiểm chặn, giới hạn tốc độ, chương đã xuất bản). Soạn truyện chỉ qua RPC có kiểm `fc_accounts_assert_content_editor`; audit theo kiểu sự kiện `content.story_*` như `content.deck_*`. Tên routine theo `fc_stories_<hành động>_<đối tượng>` (ví dụ `fc_stories_publish_chapter`, `fc_stories_add_comment`, `fc_stories_resolve_comment_report`). Media của truyện dùng không gian `system` và thêm guard "ảnh đang được dùng" như `fc_exams_check_media_in_use`.

## 9. Kiến trúc frontend

- Module nghiệp vụ `apps/web/src/features/stories/{domain,data,hooks,ui,screens,stores}` dùng chung cho người học và admin (ADR-0002); màn admin ở `features/stories/screens/admin-*` và route `routes/_admin/admin/stories*`, không đặt trong `features/admin`.
- `domain/`: mô hình đoạn và mark, tính vị trí đọc, gộp khoảng từ đánh dấu (thủ công thắng tự động), dời khoảng khi sửa chữ (STY-61), kiểm điều kiện xuất bản. TypeScript thuần, có unit test.
- SQL đọc ở máy là câu đóng gói `data/sql/*.sql` + `statements.ts`.
- Bộ vẽ đoạn: từ JSON mark ra component, không HTML thô.
- Chuỗi giao diện ở `l10n/messages/stories.ts` (tiền tố `story.`) và `admin-content.ts` (`admin.stories.`).
- Thêm vào bộ thẻ gọi qua `@/features/decks` / `@/features/cards` (index công khai), không import vào bên trong feature khác.

## 10. Bảo mật và riêng tư

- Bình luận là nội dung đầu tiên do người dùng viết mà người khác đọc được: chỉ chữ thuần, vẽ như chữ (không HTML, không markdown); giới hạn độ dài và tốc độ ở server.
- Không lộ ai đã yêu thích hay đang đọc gì; chỉ có số đếm.
- Vị trí đọc và thư viện chỉ chủ tài khoản đọc được (RLS) và không xuất hiện trong log thiết bị.
- Admin chỉ thấy bình luận và báo cáo, không thấy thư viện hay tiến độ đọc của người dùng (cần `support_read`, A3).

## 11. Rủi ro và giới hạn chấp nhận

| Rủi ro | Cách xử lý |
|---|---|
| Đánh dấu tự động tiếng Hàn sót nhiều (từ biến đổi theo tiểu từ, đuôi chia) và khớp nhầm từ ngắn | Chấp nhận ở đợt đầu; tách tiểu từ cơ bản (STY-57); thủ công thắng tự động; admin xem trước kết quả và tắt từng khớp sai. Bộ phân tích hình thái để sau (§12). |
| Sửa chương đã xuất bản làm lệch neo bình luận và từ đánh dấu | Neo theo đoạn (ST9), dời khoảng khi sửa (STY-61), xoá đoạn ẩn bình luận chứ không xoá (ST10). |
| Dung lượng máy khi thư viện lớn | Chỉ truyện trong thư viện (ST8); trang thư viện hiện dung lượng ước tính. |
| Bình luận xấu khi chưa có đội kiểm duyệt thường trực | Tự ẩn theo ngưỡng báo cáo (STY-36), chặn tài khoản (STY-37), giới hạn tốc độ (STY-34). |
| Ảnh không xem được khi offline | Chấp nhận ở đợt đầu, khung giữ chỗ (§7.3). |

## 12. Để sau

- Mở chương bằng coin hoặc Premium (thêm `price_coins` trên chương, luật mở ở `coins.md`).
- Âm thanh đọc truyện theo chương hoặc theo đoạn.
- Tải trước ảnh cho ngoại tuyến.
- Bộ phân tích hình thái tiếng Hàn cho đánh dấu tự động.
- Giáo viên soạn truyện, giao truyện cho lớp.
- Câu hỏi đọc hiểu cuối chương.

## 13. Tiêu chí chấp nhận

- AC-ST01. Admin tạo truyện, hai chương, xuất bản chương 1 và truyện; người học thấy truyện trong danh mục với một chương; chương 2 nháp không thấy.
- AC-ST02. Người học thêm truyện vào thư viện, tắt mạng, mở và đọc được chương đã xuất bản; truyện không trong thư viện báo cần mạng.
- AC-ST03. Đọc tới giữa chương, đóng app, mở lại: "Đọc tiếp" mở đúng chương và cuộn tới đúng đoạn.
- AC-ST04. Xuất bản chương mới: người có truyện trong thư viện nhận một thông báo; xuất bản 3 chương trong 30 phút nhận một thông báo gộp.
- AC-ST05. Yêu thích chương khi offline, có mạng lại thì số đếm ở server tăng đúng 1; bấm lại thì giảm.
- AC-ST06. Bình luận vào một đoạn khi có mạng hiện ngay cho người khác; offline thì nút gửi khoá và bản nháp còn sau khi mở lại.
- AC-ST07. Ba người báo cáo một bình luận thì nó tự ẩn với người khác; admin giữ lại thì hiện lại; admin ẩn thì người viết nhận thông báo và thấy nhãn "Đã bị ẩn".
- AC-ST08. Truyện học được: bật dịch hiện bản dịch dưới từng đoạn; chạm từ đánh dấu hiện nghĩa; "Thêm vào bộ thẻ" tạo thẻ trong bộ "Từ truyện: <tên>" và thẻ đó xuất hiện ở Học mới.
- AC-ST09. Từ khớp bộ thẻ gắn kèm được đánh dấu sau khi xuất bản chương; từ đánh dấu thủ công cùng khoảng thắng từ tự động.
- AC-ST10. Admin sửa chữ trong đoạn có từ đánh dấu: từ ngoài chỗ sửa vẫn đúng vị trí; từ trong chỗ sửa chuyển "cần kiểm lại" và ẩn với người học.
- AC-ST11. RLS: người học không đọc được chương nháp qua sync hay RPC (kể cả đăng ký `story_content` với id truyện nháp); không ghi được thư viện, tiến độ, yêu thích của người khác; không bình luận khi bị chặn hoặc vượt giới hạn tốc độ.
- AC-ST12. Chương trống: dán một văn bản có tiêu đề, trích dẫn, ngăn cách và 20 đoạn, Lưu. Trình soạn Theo khối hiện đúng 23 khối đúng loại.
- AC-ST13. Chuyển Theo khối → Viết liền → Theo khối mà không sửa gì: khối, id, bản dịch, từ đánh dấu y hệt trước; trình soạn không coi là có thay đổi chưa lưu.
- AC-ST14. Sửa một chữ trong đoạn 5 có từ đánh dấu và thêm một đoạn giữa đoạn 2 và 3: đoạn 5 giữ id và bản dịch, từ ngoài chỗ sửa đúng vị trí, từ trong chỗ sửa "cần kiểm lại"; đoạn mới nhận id mới.
- AC-ST15. Xoá đoạn có bản dịch (hoặc dòng `[[ảnh 1]]`): hiện tóm tắt và hộp xác nhận; huỷ giữ văn bản, đồng ý thì khối bị bỏ khi Lưu.
- AC-ST16. Ở 360 px, đọc tới giữa một đoạn dài hơn ba màn hình, đóng tab ngay (không chờ 2 s), mở lại: dòng đầu vùng đọc lệch không quá một dòng và không bị thanh trên che (STY-16, STY-18).
- AC-ST17. Đang đọc giữa chương, đổi cỡ chữ, bật bản dịch, xoay ngang: dòng đang đọc vẫn ở đầu vùng đọc (STY-19).
- AC-ST18. Có ảnh chưa tải phía trên chỗ đọc: sau khi ảnh tải xong, chỗ đọc không trôi (STY-19).
- AC-ST19. Máy A offline đọc chương 3 lúc 10:00; máy B online đọc chương 5 lúc 10:05; A có mạng lại: chỗ đọc ở cả hai máy là chương 5; chương đã đọc là hợp của hai máy (STY-17).
- AC-ST20. Máy mới đăng nhập, đọc truyện trước khi đồng bộ xong: chỗ đọc được lưu, không có lỗi tải lên, sau đồng bộ chỉ còn một dòng cho truyện đó (STY-17).
- AC-ST21. Admin xoá đoạn đang được đọc: mở lại tới đoạn còn lại gần nhất phía trước (STY-16, ST10).
- AC-ST22. Đang ở chương 5, mở chương 2 từ danh sách chương rồi thoát trong 3 s mà không cuộn: "Đọc tiếp" vẫn là chương 5 đúng dòng cũ (STY-18).
- AC-ST23. Trên Android (Capacitor), đọc giữa chương, đưa app vào nền rồi buộc dừng app: mở lại đúng dòng (STY-18).
- AC-ST24. Đọc chương 2 tới 70 %, mở chương 3 và đọc thật (cuộn hoặc ở lại 5 s), quay lại chương 2: mở đúng dòng cũ; danh sách chương hiện cả chương 2 và chương 3 là "Đang đọc"; "Đọc tiếp" là chương 3 (STY-12, RP7).
- AC-ST25. Đang ở cuối chương 3, bấm nút sang chương 4 (chương 4 từng đọc dở): chương 4 mở ở đầu trang. Đọc tới giữa chương 4, tải lại trang: về đúng chỗ đang đọc (STY-12).
- AC-ST26. Cuộn tới cuối chương rồi cuộn ngược lên ngay: chương vẫn "Đã đọc", và vẫn "Đã đọc" khi mở lại đọc giữa chương; % của truyện ở "Đọc tiếp" không giảm (STY-13).
- AC-ST27. Đặt lại tiến độ chương 3 và xác nhận: chỉ chương 3 mất "Đã đọc", mở chương 3 thì ở đầu trang; bấm Huỷ thì không đổi gì (STY-20).
- AC-ST28. Máy A đặt lại chương 1; máy B offline từ trước đó có mạng lại và tải chỗ đọc cũ lên: chương 1 vẫn chưa đọc ở cả hai máy (STY-20).

## 14. Nhật ký quyết định khi cài đặt

Chủ dự án giao làm hết M21 liên tục, không dừng hỏi (2026-12-06): agent tự quyết và ghi lại ở đây; điểm không tự quyết được ghi "CHỜ CHỦ DỰ ÁN".

| # | WP | Quyết định | Lý do |
|---|---|---|---|
| I1 | 21.1 | Mỗi WP một nhánh và một PR, xếp chồng: PR của WP sau lấy nhánh của WP trước làm base. | Các WP phụ thuộc nhau; PR nào cũng review được phần riêng của nó. Chỉ phiên Lead merge (AGENTS.md). |
| I2 | 21.1 | `story_stats` lùi sang 21.11, `story_decks` sang 21.9. | Chưa có gì ghi vào chúng trước các WP đó; tránh bảng rỗng không ai dùng. |
| I3 | 21.1 | Ảnh bìa và ảnh trong chương phải là ảnh hệ thống (`media_assets` không chủ) và phải **đã xuất bản** trước khi truyện/chương xuất bản; trigger `media_assets_story_guard` và `fc_media_unpublish_asset` chặn gỡ ảnh đang hiện ở truyện đã xuất bản. | Người học tải ảnh qua URL công khai của ảnh đã xuất bản (giống ảnh đề thi). |
| I4 | 21.1 | Nội dung chương lưu cả chương một lần (`fc_stories_save_chapter_content`), id khối do client sinh, khối bị bỏ thì xoá mềm. | Trình soạn gửi một bản; id ổn định giữ neo (ST9, ST10). |
| I5 | 21.1 | `user_story_progress.read_chapter_ids` là mảng JSON; vị trí đọc ghi trực tiếp vào bảng (RLS chủ sở hữu), không qua RPC. | Ghi offline qua hàng đợi tải lên như các bảng `user_*` khác. |
| I6 | 21.2 | Thêm cột `story_chapters.is_visible` (trigger giữ: chương đã xuất bản, chưa xoá, của truyện đã xuất bản và chưa xoá); luồng `story_content` lọc đoạn theo chương `is_visible` thay vì nối chương với truyện. | Mỗi truy vấn của luồng chỉ dùng một tầng truy vấn con, như các luồng hiện có; chưa kiểm được PowerSync có nhận truy vấn con lồng nhau hay không. |
| I7 | 21.2 | Thư viện và vị trí đọc tải lên bằng upsert PostgREST chung (RLS chủ sở hữu), không RPC; chỉ thêm `read_chapter_ids` vào danh sách cột jsonb. | Không cần kiểm gì thêm ở server ngoài RLS; giống `user_preferences`. |
| I8 | 21.3 | Nội dung truyện trong thư viện giữ trên máy bằng đăng ký luồng `story_content` với TTL 1 năm, đăng ký lại mỗi lần app mở (`useStoryLibrarySync` ở khung app); bỏ khỏi thư viện thì gỡ đăng ký ngay. | Cùng cách tải đề thi về máy (`KEPT_CONTENT_TTL_SECONDS`). |
| I9 | 21.3 | Chương không có trên máy thì đọc một lần qua `fc_stories_get_chapter`, không lưu; offline thì màn đọc báo cần mạng. | STY-14. |
| I10 | 21.3 | `docs/backend-migration/rpc-signatures.json` (danh sách routine "live") thêm tay 16 routine `fc_stories_*` theo chữ ký trong `supabase/schemas/`. | File sinh từ type của DB thật; migration chưa áp lên production nên chưa sinh lại được. Sinh lại sau khi áp. |
| I11 | 21.4 | Trình soạn chương viết chữ đậm/nghiêng bằng đánh dấu nhẹ trong ô chữ: `**đậm**`, `*nghiêng*`, `\\*` cho dấu sao (`domain/story-markup.ts`); máy chỉ lưu chữ thuần + mark như ST9. | Bộ component của app không có trình soạn rich text; đánh dấu nhẹ quen thuộc, kiểm được bằng unit test và đổi qua lại không mất mark. Trình soạn WYSIWYG để sau nếu biên tập viên cần. |
| I12 | 21.4 | Ảnh bìa và ảnh trong chương tải vào không gian `system` ở dạng nháp; khi xuất bản truyện/chương (và khi lưu truyện đang xuất bản), editor gọi `publish` của Edge Function `media` cho từng ảnh trước rồi mới đổi trạng thái. | Guard I3 đòi ảnh đã xuất bản; `publish` của media bỏ qua ảnh đã xuất bản nên gọi lại vô hại. |
| I13 | 21.4 | Chữ nghiêng dùng phần tử ngữ nghĩa `<em>`, chữ đậm dùng `<strong>` (đậm và nghiêng cùng lúc: `<strong>` thêm lớp `italic`). | Phần tử ngữ nghĩa đúng nghĩa với trình đọc màn hình và trình duyệt tự in đậm, nghiêng. |
| I14 | 21.4 | Trang soạn chương chưa chặn rời trang khi còn thay đổi chưa lưu (nút "Lưu" bật khi có thay đổi). | Guard rời trang hiện ở `app/decks` (features không import được `app/`); thêm khi đưa guard đó về `shared/` (việc riêng). |
| I15 | 21.5 | *(Thay bởi I58 ngày 2026-12-09.)* Mục "Truyện" nằm ở khu **Bộ thẻ** (học liệu), sau "Bộ thẻ mẫu", icon dấu trang; ba route `/stories`, `/stories/$storyId`, `/stories/$storyId/chapters/$chapterId` cùng `staticData.nav: 'stories'`; thư viện là tab `?tab=library` của `/stories`. | Không thêm khu thứ sáu vào thanh tab điện thoại (năm tab cố định); truyện là học liệu như bộ thẻ mẫu. |
| I16 | 21.5 | Bìa truyện vẽ bằng component bìa dùng chung của `shared/ui` (trước M24 là `BloomDeckCover`; tên mới không mang mô-típ hoa, [ADR 0007](../../architecture/decisions/0007-remove-flower-motif.md)) tỉ lệ 16:10 (thiếu địa chỉ thì bìa minh hoạ); ảnh trong chương nằm trong khung 16:10 `contain`, offline là khung cùng cỡ ghi "Ảnh cần kết nối mạng" kèm chú thích. Địa chỉ ảnh đọc một lần qua `read-urls` của Edge Function `media`. | Chưa lưu kích thước ảnh nên không giữ được tỉ lệ thật; khung cố định tránh nhảy bố cục. `readPublishedMediaUrls` của stories trùng 8 dòng với `exams/data`; gộp về `features/media` khi có nơi thứ ba dùng. |
| I17 | 21.5 | Nhãn chương trên trang truyện: "Đã đọc" (trong `read_chapter_ids`), "Đang đọc" (chương của vị trí đọc), "Mới" (xuất bản ≤ 7 ngày và chưa đọc). Tab thư viện chưa đếm "chương mới chưa đọc" cho từng truyện. | Danh mục không mang vị trí đọc của từng truyện; số đếm đó đi cùng thông báo chương mới (21.14). |
| I18 | 21.5 | Bỏ khỏi thư viện không hỏi xác nhận, báo bằng toast. | Không mất dữ liệu: vị trí đọc giữ trên server, thêm lại thì tải về lại (STY-10). |
| I19 | 21.5 | Vị trí đọc ghi khi mở chương, sau 2 s ngừng cuộn và khi rời màn; chương tính đã đọc khi khối cuối nằm trọn trên màn (hoặc ≥ 90 %). Nghe cuộn ở `document` (capture) vì trang có thể cuộn trong khung nội dung của shell. | STY-12, STY-13; mở chương rồi rời ngay vẫn có "Đọc tiếp". |
| I20 | 21.5 | Cỡ chữ của màn đọc dùng lại nút cỡ chữ thẻ của màn học (`CardFontButton`, lưu `game.card_font` theo ngôn ngữ của truyện). | Một cài đặt cỡ chữ cho mọi nội dung học (§5, business-rules §3.6). |
| I21 | 21.5 | Đọc dữ liệu cục bộ hỏng thì nút "Thử lại" tải lại trang. | `useLiveRead` không có hàm đọc lại; lỗi này chỉ xảy ra khi DB trên máy hỏng. |
| I22 | 21.6 | Nghiệm thu phía client của AC-ST01..03 bằng integration test `features/stories/stories.integration.test.tsx`: màn, router và repository thật trên SQLite cục bộ chứa đúng dữ liệu luồng đồng bộ giao (chương nháp không có vì `is_visible`). Phía server của AC-ST01 và AC-ST11 (RLS, RPC, `is_visible`) là `supabase/tests/sql/stories.test.sql`. Đăng ký `story_content` với id truyện nháp trả rỗng nhờ điều kiện `is_visible` trong truy vấn của luồng; kiểm trên PowerSync thật là CHỜ CHỦ DỰ ÁN (cần triển khai sync-config). | E2E đang tắt (AGENTS.md); integration test chạy được ở gate. |
| I23 | 21.7 (đổi ở M24) | Công tắc "Bản dịch" của chương hiện bản dịch của mọi đoạn. Khi công tắc tắt, mỗi đoạn có bản dịch có một nút icon nhỏ "Bản dịch của đoạn này" (bật/tắt, báo trạng thái cho trình đọc màn hình) để hiện riêng đoạn đó; con trỏ, cảm ứng và bàn phím dùng cùng nút. Đổi công tắc xoá các đoạn đã bật riêng. | Một nút thật cho mỗi đoạn dùng được bằng bàn phím, thay cho chạm cả đoạn (chạm cả đoạn dễ bật nhầm khi chọn chữ và không có đường cho bàn phím); nút là icon nhỏ cạnh nút bình luận nên không làm rối trang đọc. |
| I24 | 21.7 | Bản dịch lưu cùng lần "Lưu" của chương: mỗi khối chữ (đoạn, tiêu đề, trích dẫn) mang trường `translation` trong `fc_stories_save_chapter_content`; bản dịch rỗng hoặc của khối bị bỏ/đổi sang ảnh bị xoá mềm. Bảng `story_paragraph_translations` chép `chapter_id` để luồng `story_content` chọn như chọn đoạn (khoá chính là `paragraph_id`, đồng bộ thành `id`). | Một lần lưu cho cả chương (I4); không cần RPC thứ hai. |
| I25 | 21.7 | Bản dịch là chữ thường, không in đậm/nghiêng, tối đa bằng giới hạn ký tự của đoạn (`stories.max_paragraph_chars`). Ô bản dịch và tỉ lệ đã dịch chỉ hiện ở trình soạn khi truyện bật "học được"; màn đọc chỉ có công tắc khi truyện học được và chương có ít nhất một bản dịch. Tắt "học được" không xoá bản dịch đã có. | Bản dịch là trợ giúp đọc, không cần định dạng; giữ lại để bật lại không mất công. |
| I26 | 21.7 | Lựa chọn bật/tắt bản dịch nhớ theo truyện trong `localStorage` của máy (`studybloom.stories.translation.<id>`), không đồng bộ giữa máy. | Đặc tả ghi "nhớ theo truyện trên máy" (STY-51). |
| I27 | 21.8 | Admin đánh dấu từ bằng hộp thoại "Đánh dấu từ" dưới mỗi khối chữ: gõ từ đúng như trong đoạn, chọn "Lần xuất hiện" khi từ có nhiều lần, rồi nhập nghĩa (bắt buộc), phiên âm, loại từ, dạng gốc, ghi chú. Không chọn bằng cách bôi chữ trong ô soạn. | Ô soạn chứa cú pháp `**`/`*` nên vị trí bôi chữ khác vị trí trong chữ thật; bôi chữ trên cảm ứng khó. Gõ từ thì làm được trên mọi thiết bị. |
| I28 | 21.8 | Từ đánh dấu thủ công lưu cùng lần "Lưu" của chương (trường `terms` của khối trong `fc_stories_save_chapter_content`), như bản dịch (I24). Cột `start_offset`, `char_count` (thay `start`, `length` ở §8) để tránh trùng tên hàm SQL. Từ bị bỏ khỏi danh sách hoặc khối bị bỏ thì xoá mềm. | Một lần lưu cho cả chương (I4). |
| I29 | 21.8 | STY-61: trình soạn so chữ trước và sau mỗi lần sửa (phần đầu và phần cuối giống nhau), từ trước chỗ sửa giữ nguyên, từ sau chỗ sửa dời theo, từ chạm chỗ sửa được giữ trong chữ và chuyển "Cần kiểm lại". Gõ thêm sát mép từ không tính là chạm. Xác nhận bằng nút ✓ hoặc lưu lại hộp thoại của từ. Từ "Cần kiểm lại" không đồng bộ về máy người học và không có trong RPC đọc. | Dời đúng mà không cần lưu lịch sử thao tác. |
| I30 | 21.8 | Ghi chú của từ chỉ dành cho người soạn, không đồng bộ, không hiện với người học. Popover nghĩa hiện từ (kèm dạng gốc khi khác), phiên âm · loại từ, nghĩa, và câu chứa từ (tách câu theo `. ! ? …` và dấu câu CJK). Nút "Thêm vào bộ thẻ" thuộc WBS 21.10. | §6.4 STY-65 không có ghi chú; câu tách đơn giản đủ cho ngữ cảnh. |
| I31 | 21.8 | "Chọn một thẻ có sẵn trong bộ gắn kèm để lấy nghĩa" (STY-60) làm cùng WBS 21.9, khi đã có `story_decks`. | Chưa có bộ thẻ gắn kèm ở 21.8. |
| I32 | 21.9 | `story_decks` không đồng bộ xuống máy; chỉ admin đọc qua RPC soạn. Từ khớp bộ thẻ chép nghĩa (`second_text`), phiên âm (`first_transcription`) và loại từ của thẻ vào hàng `story_glossary_terms`, nên người học xem nghĩa offline không cần bộ thẻ còn xuất bản. Mỗi lần khớp lại thì nghĩa được làm mới theo thẻ. | Người học chỉ cần từ đánh dấu; tránh phụ thuộc vào luồng đồng bộ bộ thẻ mẫu. |
| I33 | 21.9 | Server khớp lại một chương mỗi khi lưu nội dung chương, khi xuất bản chương và khi đổi bộ gắn kèm (khớp mọi chương). Chương nháp cũng được khớp, nên admin xem trước trước khi xuất bản (AC-ST09). Chỉ khớp từ đơn: thẻ có mặt trước nhiều từ (chứa khoảng trắng) bị bỏ qua ở đợt này. Hai bộ có cùng mặt trước thì bộ gắn trước thắng, rồi tới thẻ đứng trước. | STY-56 ghi "khi xuất bản hoặc khi bộ đổi"; khớp cả khi lưu để offset luôn đúng với chữ mới và để có bản xem trước. Khớp cụm từ cần thuật toán khác, để sau. |
| I34 | 21.9 | Tách tiểu từ tiếng Hàn (STY-57) theo danh sách cố định trong `private.fc_stories_match_chapter_terms` (에서부터, 으로부터, 에게서, 한테서, 께서는, 에서는, 에게는, 으로는, 에서, 에게, 한테, 께서, 으로, 부터, 까지, 처럼, 보다, 마다, 만큼, 조차, 이랑, 이나, 하고, 이다, 이에요, 예요, 은, 는, 이, 가, 을, 를, 에, 의, 로, 와, 과, 도, 만, 랑). Chỉ thử khi cả từ không khớp thẻ nào; tiểu từ dài được thử trước; chỉ phần gốc được đánh dấu. Chuẩn hoá dùng `[[:alnum:]]` của Postgres, nên CSDL cần LC_CTYPE Unicode (C.UTF-8 hoặc en_US.UTF-8). **CHỜ CHỦ DỰ ÁN:** người biết tiếng Hàn soát lại danh sách tiểu từ. | Danh sách do agent đề xuất (STY-57); khớp nhầm thì admin tắt từng khớp. |
| I35 | 21.9 | Tắt khớp sai bằng cột `story_glossary_terms.is_disabled`, lưu ngay khi bấm (không chờ "Lưu"). Từ bị tắt ẩn với người học (RLS, luồng đồng bộ, RPC đọc). Lần khớp sau giữ nguyên trạng thái tắt nếu vẫn là cùng từ, cùng vị trí, cùng thẻ. Sửa chữ làm từ dời chỗ thì nó thành một khớp mới, đang bật. Khi một đoạn đã sửa mà chưa lưu, danh sách khớp của đoạn đó hiện "lưu chương để khớp lại" thay cho các vị trí đã cũ. | AC-ST09, §11 "admin xem trước và tắt từng khớp sai". |
| I36 | 21.9 | Thứ tự bộ gắn kèm là thứ tự gắn. Muốn đổi thứ tự thì bỏ gắn rồi gắn lại (chưa có nút lên/xuống). Mỗi truyện gắn tối đa `stories.max_decks` bộ (mặc định 10). Chỉ truyện học được mới gắn được bộ thẻ. Tắt "Truyện học được" không tự khớp lại; lần lưu hoặc xuất bản chương sau sẽ gỡ các từ khớp. | Đủ cho đợt đầu; giới hạn đặt trong cài đặt (STY-06). |
| I37 | 21.9 | "Lấy nghĩa từ thẻ" (STY-60): hộp thoại đánh dấu từ tìm trong các bộ gắn kèm những thẻ có mặt trước trùng từ đã gõ hoặc là phần đầu của từ (tối đa 10). Chọn một thẻ thì chép nghĩa, phiên âm và loại từ của thẻ vào form; mặt trước thành dạng gốc khi khác từ đã gõ. Từ được lưu là từ thủ công, không giữ `card_id`. | Từ thủ công không cần liên kết với thẻ; sửa thẻ sau đó không làm đổi từ admin đã duyệt. |
| I38 | 21.9 | Offset phía server đếm theo ký tự (code point); phía client đếm theo đơn vị UTF-16. Hai cách đếm chỉ lệch nhau ở ký tự ngoài BMP (emoji, chữ Hán hiếm). Chấp nhận ở đợt này. | Văn bản Hàn, Việt, Anh nằm trong BMP. |
| I39 | 21.10 | Bộ đích chỉ gồm bộ của người học cùng cặp ngôn ngữ **theo đúng thứ tự** (ngôn ngữ truyện là mặt trước, ngôn ngữ dịch là mặt sau), đang hiện và không có bộ con. Bộ lưu ngược cặp không được đưa vào danh sách. Bộ "Từ truyện: <tên>" là bộ gốc tạo khi thêm lần đầu; lần sau tìm lại theo đúng tên (tên quá 120 ký tự thì cắt). Tên theo ngôn ngữ giao diện lúc tạo ("Story words: <title>" khi giao diện tiếng Anh), nên đổi ngôn ngữ giao diện rồi thêm sẽ tạo bộ mới. | Tránh lật mặt thẻ ngầm; nhận lại bộ theo tên là cách đơn giản nhất không cần cột liên kết. |
| I40 | 21.10 | Kiểm trùng (STY-66) chỉ xét mặt trước trong **bộ đích**: bỏ khoảng trắng hai đầu, NFC, không phân biệt hoa thường (như kiểm trùng của bộ thẻ). Từ trùng bị bỏ qua và nêu trong toast; các từ còn lại vẫn được thêm. Thẻ chép không mang loại từ, chỉ mang mặt trước, phiên âm, ví dụ (mặt trước) và nghĩa (mặt sau). Từ không có nghĩa thì không thêm được (thẻ cần mặt sau). | Đúng ST12 "bản sao"; loại từ của truyện là bảng chung, không bảo đảm khớp loại từ của ngôn ngữ bộ. |
| I41 | 21.10 | "Từ trong truyện" (STY-67) đọc từ thiết bị nên chỉ có khi truyện ở trong thư viện. Truyện chưa ở thư viện thì mục này nhắc thêm vào thư viện. Mỗi mặt trước chỉ xuất hiện một lần, lấy câu ở lần gặp đầu. Danh sách hiện 20 từ một lần, có "Xem thêm", "Chọn tất cả". | Giữ ST8: nội dung chương chỉ có trên máy khi truyện ở thư viện; không gọi server cho danh sách. |
| I42 | 21.11 | Yêu thích là bảng `story_chapter_likes`, mỗi người một dòng mỗi chương. Bỏ thích là đặt `deleted_at` trên dòng đó; thích lại là xoá `deleted_at`. Dòng tải lên bằng upsert như thư viện. Server lấy `story_id` theo chương và giữ nguyên người, chương, truyện khi cập nhật; người học chỉ tạo được lượt thích cho chương đọc được. Hai máy cùng thích một chương khi offline: lần tải lên sau trùng khoá `(user_id, chapter_id)` nên bị bỏ (máy kia đã ghi), giống thư viện. | Đúng ST11 (ghi qua hàng đợi tải lên); một lượt mỗi chương (STY-20). |
| I43 | 21.11 | `story_stats` chỉ có một dòng mỗi truyện: `like_count` (lượt thích còn hiệu lực của mọi chương, kể cả chương đã ẩn hay xoá mềm) và `reader_count` (số người có vị trí đọc). Trigger cộng trừ theo thay đổi, không đếm lại toàn bộ, nên nhiều người thích cùng lúc vẫn đúng; tải lên lại cùng trạng thái không đổi số. Số đồng bộ theo danh mục (trễ được, STY-21). Trang truyện hiện tổng khi lớn hơn 0; thẻ trong danh mục chưa hiện số. Màn đọc chỉ hiện trạng thái thích của chính người học, không hiện số của chương. `reader_count` chưa hiện ở đâu, để cho thống kê sau. | Không lộ ai đã thích (§10); đủ cho STY-20, STY-21, AC-ST05. |
| I44 | 21.12 | Bình luận đi RPC trực tiếp, không đồng bộ: `story_comments`, `story_comment_reports`, `story_comment_bans` bật RLS và không cấp quyền nào cho người học; mọi đọc/ghi qua `fc_stories_list_comments`, `fc_stories_count_chapter_comments`, `fc_stories_add_comment`, `fc_stories_edit_comment`, `fc_stories_delete_comment`, `fc_stories_report_comment` (security definer). Gửi có id tạo trên máy nên gửi lại sau khi mất câu trả lời không thành hai bình luận. Mã lỗi riêng: `SC001` bị chặn, `SC002` vượt giới hạn, `SC003` đã báo cáo. | Đúng ST11 và §10 (nội dung người khác đọc được, kiểm ngay ở server); theo mẫu `fc_support_send_message`. |
| I45 | 21.12 | `paragraph_id` để trống là luồng bình luận **của cả chương** (mục 3 "Bình luận", thanh dưới "bình luận chương"); nút ở cuối chương mở luồng này. Số bình luận hiện dưới đoạn văn và trích dẫn, không ở tiêu đề, ảnh, đường kẻ. Đoạn bị xoá mềm (ST10) thì luồng của nó không đọc được và không được đếm; khôi phục đoạn thì hiện lại. | Đặc tả có cả hai loại neo; tiêu đề và ảnh không phải "đoạn" để thảo luận. |
| I46 | 21.12 | Thấy gì: mọi bình luận `visible`; người viết thấy thêm bình luận của mình đang `auto_hidden` ("Đang được xem xét") hoặc `hidden` ("Đã bị ẩn" kèm lý do). Gốc đã xoá còn câu trả lời thì thành chỗ giữ "Bình luận đã bị xoá" không chữ, không tên; câu trả lời đã xoá thì biến mất. Số đếm chỉ tính `visible` (cả câu trả lời). Phân trang theo bình luận gốc (20 một trang, mới trước), câu trả lời của gốc đi kèm đủ, cũ trước. | STY-33, STY-36, STY-40; đơn giản cho một cấp trả lời. |
| I47 | 21.12 | Giới hạn tốc độ đếm mọi bình luận đã gửi trong 1 phút và 1 ngày (cả cái đã xoá, để xoá rồi gửi lại không né được), khoá tư vấn theo tài khoản để hai lần gửi đồng thời không cùng lọt. Tài khoản bị chặn không gửi và không sửa được; vẫn đọc và vẫn xoá bình luận của mình. Báo cáo chỉ cho bình luận `visible` của người khác; lý do "Khác" bắt buộc ghi chú (≤ 500 ký tự); đạt `stories.comment_report_threshold` thì `auto_hidden`. Sửa không gỡ trạng thái ẩn. | STY-34, STY-35, STY-36, STY-37. |
| I48 | 21.12 | Ảnh đại diện: server trả `author_avatar_asset_id` nhưng đợt này chỉ vẽ chữ cái đầu của tên hiển thị trong ô tròn ảnh đại diện, vì địa chỉ ảnh đại diện người khác chưa có đường đọc công khai (Edge Function `media` chỉ trả tệp `published`). Không có tên hiển thị thì hiện "Người đọc". **CHỜ CHỦ DỰ ÁN**: có mở đường đọc ảnh đại diện của người khác (ví dụ action `read-avatars` trong Edge Function `media`) không. | STY-39 không hiện e-mail; ảnh là phần thêm, không chặn bình luận. |
| I49 | 21.12 | Giao diện: máy tính mở `Drawer` bên phải (440 px), điện thoại mở `BottomSheet` cao. Ô soạn đặt trên danh sách (không cần dính đáy), nhãn "Đang trả lời …"/"Đang sửa bình luận" ngay trên ô, Huỷ quay về bình luận mới. Bản nháp giữ trên máy theo tài khoản và luồng (`studybloom.story.comment-draft.<user>.<chương>:<đoạn>`); bản sửa không lưu nháp. Hàm đọc/ghi nháp gom chung với khung chat hỗ trợ ở `shared/lib/device-draft.ts`. Chữ bình luận vẽ thành từng dòng chữ thường (không HTML, link không bấm được). | §5 (sheet ở điện thoại, panel bên ở 1440 px), STY-30, §10. |
| I50 | 21.13 | Hàng kiểm duyệt là trang admin riêng `/admin/stories/comments` ("Bình luận truyện", nhóm Thư viện, ngay sau Truyện), **chỉ admin** (biên tập viên soạn truyện, không kiểm duyệt; server trả 42501). Liệt kê tối đa 50 bình luận còn báo cáo mở (`visible` hoặc `auto_hidden`): `auto_hidden` trước, rồi nhiều báo cáo hơn, rồi báo cáo gần nhất. Mỗi dòng: người viết (không e-mail), nội dung, truyện · chương (link mở chương ở site học), lý do theo số lượng, tối đa 5 ghi chú, nhãn chặn của người viết. Chưa phân trang (hàng dự kiến ngắn); thêm khi cần. | STY-36, STY-37. |
| I51 | 21.13 | Quyết định (`fc_stories_moderate_comment`): **Giữ** = `visible`, đặt lại `report_count`, giải quyết mọi báo cáo mở; **Ẩn** = `hidden` kèm lý do bắt buộc (1–500 ký tự) người viết thấy; **Xoá** = xoá mềm (trả lời vẫn còn). Mọi quyết định giải quyết các báo cáo mở và ghi audit (`story.comment_kept/hidden/deleted`, đối tượng `story_comment`); lặp lại cùng quyết định không ghi thêm. Người đã báo cáo không báo cáo lại cùng bình luận sau khi admin giữ (mỗi người một lần, STY-35). | STY-35, STY-37, AC-ST07. |
| I52 | 21.13 | Chặn (`fc_stories_ban_commenter`): 1, 7, 30 ngày hoặc vĩnh viễn, lý do bắt buộc; bỏ chặn bấm một lần (không hỏi lại vì không mất dữ liệu). Audit `story.commenter_banned` / `story.commenter_unbanned` (đối tượng `user`). Admin không tự chặn mình. Người bị chặn vẫn đọc và xoá bình luận của mình (I47). | STY-37, AC-ST11. |
| I53 | 21.13 | `story.comment_hidden`: nhóm `story`, **bắt buộc** (không tắt được, như quyết định về quyền của mình), tính vào badge, không gộp, không đẩy push (push vẫn chỉ cho `support.reply`). Gửi một lần khi bình luận chuyển sang `hidden` (đổi lý do khi đã ẩn không gửi lại). Bấm mở chương chứa bình luận. Nhóm `story` chưa hiện trong cài đặt thông báo cho tới 21.14 (khi có loại tắt được). | STY-38, STY-45. |
| I54 | 21.13 | **CHỜ CHỦ DỰ ÁN**: chưa có danh sách mọi tài khoản đang bị chặn bình luận; bỏ chặn hiện chỉ làm được từ một dòng của hàng kiểm duyệt (khi người đó còn bình luận bị báo cáo) hoặc gọi RPC. Đề xuất: thêm mục "Chặn bình luận truyện" ở trang chi tiết người dùng (`/admin/users/$userId`). | STY-37 không nói nơi quản lý lệnh chặn. |
| I55 | 21.14 | `story.new_chapter`: gửi trong cùng transaction với lần xuất bản **đầu tiên** của chương (`fc_stories_set_chapter_status` gọi `private.fc_stories_notify_new_chapter`), chỉ khi truyện đang `published`, cho mọi người có truyện trong thư viện (dòng `user_story_library` chưa xoá). Gộp: chương xuất bản trong 30 phút kể từ thông báo **chưa đọc đầu tiên** của truyện đó nhập vào thông báo ấy (số đếm tăng); quá 30 phút hoặc đã đọc thì tạo thông báo mới. Ẩn rồi xuất bản lại không gửi lại (STY-02). Bấm mở trang truyện (vì có thể gộp nhiều chương; trang truyện có nhãn "Mới"). Gửi theo vòng lặp từng người đọc: truyện có rất nhiều người theo dõi thì nên chuyển sang job nền sau. | STY-45, AC-ST04, NTF-01, NTF-07. |
| I56 | 21.14 | `story.comment_reply`: chỉ báo cho người viết **bình luận gốc** (trả lời của trả lời cũng gắn vào gốc, STY-32), gộp theo bình luận gốc khi chưa đọc (`dedupe_key = story_comment:<gốc>:replies`); không báo khi tự trả lời mình, khi tài khoản gốc đã xoá hay bình luận gốc đã xoá; người có câu trả lời bị trả lời tiếp không được báo. Gửi lại cùng id (thử lại) không tạo thêm. Bấm mở chương chứa bình luận. Không hiện tên người trả lời trong thông báo (NTF-03). | STY-46. |
| I57 | 21.14 | Cài đặt thông báo có nhóm "Truyện" cho mọi tài khoản (chương mới, trả lời bình luận); `story.comment_hidden` vẫn bắt buộc. Không đẩy push cho nhóm `story` (push chỉ `support.reply`, N8). Số "chương mới chưa đọc" trên tab thư viện (I17) vẫn chưa làm: hộp thư đã đếm chương mới bằng thông báo gộp. | STY-45, I17. |
| I58 | M23 (23.0; khu dựng ở 23.8) | **Thay I15.** Truyện là **khu riêng** của site học, ngang hàng Học, Bộ thẻ, Luyện thi, Lớp học: tab thứ tư trên điện thoại và mục thứ tư của thanh trên máy tính; ba route `/stories`, `/stories/$storyId`, `/stories/$storyId/chapters/$chapterId` thuộc khu `stories`. Trang gốc `/stories` (S31): Đọc tiếp ở đầu, rồi Thư viện của tôi và Khám phá theo cấp độ, thể loại; thư viện vẫn là tab `?tab=library`. Bộ thẻ mẫu và Nhập thẻ ở lại khu Bộ thẻ. Trang Học có thêm khối "Đọc tiếp" (business-rules §6f). | Chủ dự án 2026-12-09, D3 và D4 của `docs/plans/client-site-redesign.md`; ADR 0005. Thanh tab có năm khu cố định nên khu Truyện thay chỗ tab Thông báo (vào chuông) và Menu (trang Tôi từ ảnh đại diện). |
| I59 | 25.1 | Ngôn ngữ dịch là bảng `story_translation_languages` (`position` = thứ tự thêm, vị trí 1 là ngôn ngữ chính). `fc_stories_save_story` nhận `p_translation_language_ids` và chỉ ghi lại bảng khi danh sách đổi, để không sinh thay đổi đồng bộ thừa. Trình soạn nhận `translations = {}` cho khối chưa dịch. Cột `stories.translation_language_id` và `story_glossary_terms.meaning` được giữ nhưng không ghi nữa (bỏ ràng buộc), xoá ở 25.8. | STY-70, STY-71; mở rộng rồi thu hẹp (đặc tả §7). |
| I60 | 25.2 | Ràng buộc nội dung của `story_glossary_terms` chỉ còn kiểm `card_id` của từ khớp bộ thẻ; từ thủ công chờ duyệt được có `meanings` rỗng (STY-72 chuyển nó sang "cần kiểm lại"). | Cột `meaning` không còn được ghi; ràng buộc cũ bắt buộc nó. |
| I61 | 25.3 | Ngôn ngữ đọc tính một chỗ (`hooks/use-reading-language.ts`) cho màn đọc và trang truyện. Câu SQL cục bộ đọc nghĩa theo khoá JSON ép `CAST(?n AS INTEGER)` vì trình gắn tham số có thể gắn số thành REAL (sổ lỗi `2026-12-12-json-path-bound-number-is-real`). | ML4; tránh `$."2.0"` không khớp khoá `"2"`. |
| I62 | 25.4 | Admin thêm ngôn ngữ dịch bằng ô chọn: chọn là thêm ngay, không có nút "Thêm" riêng; ô ẩn khi đủ `maxTranslationLanguages` (3). Đổi ngôn ngữ văn bản thì ngôn ngữ đó tự rời khỏi danh sách dịch (server từ chối trùng). Bỏ ngôn ngữ đã lưu chỉ hỏi xác nhận lúc bấm Lưu (`SCR-A-STORY-REMOVE-LANGUAGE`). | STY-71, STY-72; ít bước hơn. |
| I63 | 25.5 | Trình soạn chương giữ bản dịch và nghĩa của mọi ngôn ngữ trong bộ nhớ; ô chọn ngôn ngữ (khi có từ 2 ngôn ngữ) chỉ đổi ngôn ngữ đang hiện. Lỗi "bản dịch quá dài" nêu tên ngôn ngữ; từ thủ công không có nghĩa nào chặn Lưu (`term_without_meaning`). Khớp bộ thẻ hiện nghĩa ở ngôn ngữ đang chọn. Rời trang khi còn thay đổi hỏi "Rời trang / Ở lại" (`useLeaveGuard`). Tên ngôn ngữ trên trình soạn qua `languageDisplayName` theo ngôn ngữ giao diện (sổ lỗi `2026-12-12-admin-story-language-name-from-catalogue`). | STY-81–STY-83; đóng I14 cho trình soạn chương. |
| I64 | 25.6 | File nhập **không có** cột `kind` thì khối cũ giữ loại của nó; có cột mà ô trống thì là đoạn (STY-86). Dòng trống bị bỏ trước khi đọc nhưng số dòng báo lỗi vẫn theo file. Tải file dùng chung `shared/lib/download-file.ts` (cả xuất bộ thẻ CSV và Excel). Ghi XLSX lỗi thì báo toast (`ST-A-STORY-CHAPTER-EXPORT-FAILED`). | File dịch thiếu cột `kind` không làm mất tiêu đề, trích dẫn. |
| I65 | 25.7 | Nghiệm thu: `pnpm gate` (web, db, scripts, ui-inventory, qa-artifacts) qua; `verify:screen` sạch ở `/admin/stories/$storyId`, trình soạn chương, `/stories/$storyId` và màn đọc. E2E đang tắt (AGENTS.md). Áp migration và deploy sync config M25 là việc của chủ dự án; 25.8 làm sau đó. | AC-ML01..AC-ML11. |
| I66 | 27.1 | Tách văn bản và giữ id ở `features/stories/domain/chapter-text.ts` (`chapterToText`, `applyChapterText`). Ghép khối dùng `diffArrays` của thư viện `diff` 9.0.0; khối chỉ đổi chỗ khớp theo chữ; khối chữ còn lại trong cùng một chỗ sửa ghép theo vị trí, từ đánh dấu dời bằng `withMarkup`. | Chủ dự án chọn thư viện thay phần so sánh tự viết (lượt tải npm tuần 2026-12-05..11: `diff` 216 triệu, `lexical` 10 triệu). |
| I67 | 27.1 | Xuống dòng đơn nằm nguyên trong khối; màn đọc vẫn vẽ như hiện nay (gộp thành dấu cách). Dòng ảnh đọc mọi chữ trước số (`[[image 1]]`, `[[ 1 ]]`). | Chuyển qua lại không mất chữ; giao diện có thể đổi ngôn ngữ. |
| I68 | 27.2 | Ở Viết liền ẩn Nhập/Xuất bảng tính và ô chọn ngôn ngữ; menu Quản lý chương khoá khi văn bản có thay đổi chưa lưu. Ô chữ không đặt chiều cao (luật SC22), tự giãn theo nội dung. | Tránh lệch giữa văn bản chưa áp và khối; muốn đăng thì Lưu trước. |
| I70 | 27.4 | Bỏ giới hạn số khối mỗi chương (STY-06, chủ dự án 2026-12-12: "Bỏ hẳn giới hạn đi, 2000 đoạn nhiều truyện dài cũng sẽ không đủ"). Máy chủ: migration `20261212140000_alter_fc_stories_save_chapter_content_unlimited_blocks.sql` bỏ phép kiểm và xoá cài đặt `stories.max_paragraphs`; app: `StoryLimits` không còn `maxBlocks`, Nhập file chương không giới hạn số dòng. Đo trên PostgreSQL test: lưu 3 000 khối 0,17 s, đọc lại 0,04 s. Đo trên bản build e2e (Chromium headless, máy cloud), 500 / 3 000 khối: mở màn soạn Theo khối 2,7 / 15,9 s; đổi sang Viết liền 1,3 / 18,6 s; gõ 9 ký tự ở Viết liền 0,25 / 1,0 s; đổi lại Theo khối 2,3 / 24,5 s; màn đọc hiện đoạn đầu 1,1 / 2,4 s, cuộn mượt. | Màn soạn chậm rõ khi chương vài nghìn khối (mỗi khối một ô soạn Lexical); tăng tốc là việc riêng, chờ chủ dự án. |
| I71 | 28.2 | Server so thời điểm bằng cột mới `read_at` (giờ của máy lúc đọc, kẹp về `now()`), không dùng `updated_at`. RPC trả `'saved'` hoặc `'stale'`; bản `stale` vẫn hợp `read_chapter_ids`. Bảng thu quyền INSERT/UPDATE của `authenticated`, chỉ ghi qua RPC. | Trigger `fc_common_set_updated_at_trigger` ghi đè `updated_at` bằng giờ server mỗi lần cập nhật, nên không còn giờ của máy để so. Bản web cũ còn ghi thẳng sẽ nhận 42501 (bị bỏ) tới khi tải bản mới: chủ dự án cần biết trước khi áp migration. |
| I72 | 28.3 | Máy có hai dòng cho một truyện (ghi trước khi đồng bộ xong) đọc bằng `mergePositions` (dòng `read_at` mới nhất, hợp chương đã đọc); ghi vào dòng mới nhất; "Đọc tiếp" và "Đang đọc" chỉ lấy dòng mới nhất mỗi truyện. Dòng thừa tự mất sau khi đồng bộ (server chỉ giữ một dòng). | Không xoá dòng trên máy (PowerSync sẽ tải lệnh xoá lên); để dòng của server thay thế. |
| I73 | 28.3 | Tỉ lệ đọc theo ký tự: khối không chữ (ảnh, đường kẻ) tính như một ký tự; đọc xong khi tới khối cuối hoặc ≥ 90 % ký tự. "Đọc tiếp" giữ công thức theo chương `(số chương trước + tỉ lệ chương) / tổng chương`, tỉ lệ chương nay là tỉ lệ ký tự. | Chương chỉ có ảnh vẫn có tỉ lệ; không đổi cách tính % của truyện ngoài phần trong chương. |
| I74 | 28.4 | Giữ dòng đang đọc ở mọi lần bố cục đổi (ResizeObserver trên `<html>`), không chỉ sau khi phục hồi. Chỉ coi là người đọc cuộn khi có thao tác cuộn thật (lăn chuột, vuốt, phím cuộn ngoài ô nhập và nút, kéo thanh cuộn) trong 1 s trước đó hoặc nối tiếp quán tính; tắt `overflow-anchor` của trình duyệt khi màn đọc mở. | Đo trên Chromium: bấm nút cỡ chữ (pointerdown) từng làm hook thôi giữ dòng, và một cú cuộn trình duyệt tự sinh lúc đổi cỡ chữ bị tính là người đọc cuộn: lệch 451 ký tự. Sau khi sửa: lệch 5–36 ký tự, dưới một dòng (`docs/process/m28/`). |
| I75 | 28.4 | Ảnh trực tuyến không giữ khung theo tỉ lệ trước khi tải (STY-19 ghi "ảnh giữ khung theo tỉ lệ"): việc giữ dòng (I74) thay cho khung ảnh. | Không biết tỉ lệ ảnh trước khi tải (không có cột kích thước); ép một tỉ lệ cố định sẽ cắt ảnh. Thêm cột kích thước ảnh là việc riêng nếu chủ dự án muốn. |
| I76 | 28.5 | Mỗi lần ghi, bản sao chỗ đọc được ghi đồng bộ vào `localStorage` (`data/reading-position-backup.ts`) trước khi ghi PowerSync, xoá khi ghi xong; mở lại thì gộp theo `read_at` và ghi bản mới hơn vào máy. | Đo trên Chromium: đóng trang ngay sau khi cuộn thì lần ghi PowerSync (bất đồng bộ, qua worker) không kịp xong, mở lại về đầu chương. Với bản sao: lệch 0 ký tự (AC-ST16). |
| I77 | 28.6 | "Đọc từ đầu chương" cuộn về đầu trang và chỉ ghi khi người đọc đọc thật ở đó (cuộn hoặc ở lại 5 s), theo `ACT-C-STORY-READER-FROM-START`. Toast dùng `useToast` (5 s), dòng neo tô `bg-muted` 2 s. Thanh trên màn đọc là % ký tự của chương tới dòng đang đọc (khoá mới `chapter-read-percent` trong `scripts/quantity-catalogue.mjs`). | STY-18, STY-19. |
| I78 | 28.8 | Chỗ đọc từng chương ở bảng riêng `user_chapter_progress` với RPC hợp nhất riêng `fc_stories_save_chapter_position` và hành động tải lên riêng (`saveChapterPosition`), không gộp vào dòng của truyện. Máy ghi dòng của chương trước rồi dòng của truyện trong cùng lần ghi; màn đọc chọn chỗ mở bằng `chapterResumePosition` (dòng của truyện nếu nó ở chương này và mới hơn, không thì dòng của chương, không có thì đầu chương). Migration `20261213120200` chép chỗ đọc hiện có của mỗi truyện thành dòng của chương đó. | Gộp vào dòng của truyện thì lần tải lên đọc bản hiện tại của dòng, nên chương 2 mất nếu người đọc sang chương 3 trước khi đồng bộ. Cột JSON nhiều chương bị loại: khó hợp nhất theo `read_at` từng chương. Trước khi chủ dự án triển khai `sync-config.yaml`, dòng của chương có thể mất sau khi tải lên; màn đọc khi đó dùng dòng của truyện như trước. Đo trên Chromium: chương 3 đọc tới đoạn 138/200, sang chương 4 đọc tới đoạn 61, quay lại chương 3 mở đúng đoạn 138; danh sách hiện chương 3 và 4 "Đang đọc". |
| I79 | 2026-12-23 | Bảng cài đặt trình đọc có công tắc "Dịch từng đoạn" (`story.reader.inline_translations`, mặc định bật, đồng bộ theo tài khoản), chỉ hiện khi chương có bản dịch. Tắt thì nút dịch ở từng đoạn biến mất, chữ dùng hết bề ngang, đoạn đang mở riêng cũng ẩn bản dịch; nút "Bản dịch" cả chương trên thanh đọc không đổi. | Chủ dự án: cột nút dịch chiếm diện tích màn hình điện thoại; làm giống công tắc "Bình luận từng đoạn". |
| I80 | 2026-12-23 | Đặt lại chương là một sự kiện riêng (bảng chỉ-chèn `story_chapter_resets` → `fc_stories_reset_chapter_progress`), không suy ra từ danh sách chương đã đọc bị ngắn đi. Dòng đã đặt lại ở `user_chapter_progress` giữ `reset_at`; `fc_stories_save_reading_position` bỏ qua chương có `read_at <= reset_at`. Không đổi cột đồng bộ nên không phải triển khai lại sync config. Nút sang chương sau gửi giờ bấm qua history state (`chapterStartAt`); chỗ đọc ghi trước giờ đó bị bỏ qua. | Server luôn hợp danh sách đã đọc (STY-17) nên máy tự xoá sẽ bị thêm lại. Giới hạn chấp nhận: máy B offline từ trước lần đặt lại vẫn đưa dấu đã đọc về được nếu chương đó đã được đọc dở lại trên máy A. |
| I69 | 27.3 | Nghiệm thu: AC-ST12 (`admin-chapter-screen.test.tsx` "splits a pasted chapter…", `chapter-text.test.ts`), AC-ST13 ("changes nothing on a round trip…", "keeps every block unchanged on a round trip"), AC-ST14 (`chapter-text.test.ts` "keeps the id, translation and shifted words…"), AC-ST15 ("asks before dropping a block…"). `verify:site` route soạn chương `--final` 2/2 sạch; `pnpm gate` qua; e2e đang tắt. | |
| I81 | Chủ dự án 2026-12-24 | **Thay phần trang gốc và mục menu của I58.** Truyện và sách chung một trang `/read` (business-rules §6f, "Khu Đọc"); `/stories` chuyển hướng về `/read?kind=story` và giữ phần còn lại của địa chỉ. `/stories/$storyId` và màn đọc chương giữ nguyên. |

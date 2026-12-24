# Router và màn của site học (concept đã vẽ)

Nguồn hình: `index.html` (gallery), `router.html` (bản đồ), `screens/<ID>.html` (màn sống, responsive, có bản `-dark`), `shots/<ID>-d.jpg` (1440) và `shots/<ID>-m.jpg` (360×800, DSF 2).
Màn concept là mục tiêu hình thức. Dữ liệu, trạng thái, luật nghiệp vụ vẫn theo `docs/product/` và `docs/screens/`; chỗ nào concept khác luật thì luật thắng và ghi lại trong báo cáo.

## Điều hướng

- Năm khu, giống nhau trên máy tính và điện thoại: **Học** `/study`, **Bộ thẻ** `/decks`, **Luyện thi** `/exams`, **Đọc** `/read` (sách và truyện), **Lớp học** `/classes`.
- Máy tính: thanh trên cao 64, nội dung ≤ 1200 px: logo, năm khu (người dạy có thêm **Giảng dạy**), ô tìm, chuông, ảnh đại diện. Menu ảnh đại diện: Tiến độ, Chuỗi ngày học, Giảng dạy*, Cài đặt, Trợ giúp, Trang quản trị**, Đăng xuất.
- Điện thoại: thanh trên 52 (logo hoặc ← và tiêu đề; tìm, chuông, ảnh đại diện) và năm tab 64 ở đáy, nhãn 12 px.
- Khuôn Tập trung (phiên học, làm bài, xem lại, đọc chương, tự phát) không có thanh điều hướng.

## Thay đổi so với code hiện tại

1. Tab điện thoại: Học, Bộ thẻ, Luyện thi, Truyện, Lớp học (thay Trang chủ, Bộ thẻ, Luyện thi, Thông báo, Menu). Thông báo vào chuông, Menu thành trang Tôi mở từ ảnh đại diện.
2. Máy tính bỏ sidebar, dùng thanh trên ≤ 1200 px với đúng năm khu như điện thoại; người dạy có thêm mục Giảng dạy.
3. Truyện tách khỏi khu Bộ thẻ thành khu riêng; Bộ thẻ mẫu và Nhập thẻ vẫn ở Bộ thẻ.
4. Route mới /classes cho khu Lớp học (cần đăng ký màn trong docs/screens trước khi viết code).
5. Tiến độ không còn là khu: vào từ thẻ chuỗi ngày ở trang Học và từ menu Tôi; trang vẫn ở /stats.

## Bảng route

### Vào app

Không có thanh điều hướng. Bên trái giới thiệu đủ bốn trụ cột. Tab điện thoại sáng: —.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S01 | `/login` | Đăng nhập | Vào app | SCR-C-SHELL (auth) | Bên trái giới thiệu đủ bốn trụ cột bằng vật thể; bên phải là form. |
| S02 | `/register` | Tạo tài khoản | Vào app | SCR-C-SHELL (auth) |  |
| S03 | `/forgot-password` | Quên mật khẩu | Vào app | SCR-C-SHELL (auth) |  |
| S04 | `/reset-password` | Đặt mật khẩu mới | Vào app | SCR-C-SHELL (auth) |  |
| — | `/auth/callback` | Xử lý đăng nhập, chỉ hiện vòng chờ | Vào app |  | ẨN |
| — | `/` | Chọn site: người học tới /study, admin tới /admin | — |  | CHUYỂN |

### Học

Trang gốc: Việc tiếp theo trượt qua mọi việc của bốn trụ cột, rồi Lớp, Bộ thẻ, Truyện, Luyện thi, Bộ mẫu, Công cụ. Tab điện thoại sáng: Học.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S05 | `/study` | Học, trang chủ | Khu: trang gốc | SCR-C-HOME | Việc tiếp theo trượt qua mọi việc theo ưu tiên; dưới là Lớp, Bộ thẻ, Truyện, Luyện thi, Bộ mẫu, Công cụ. |
| S06 | `/study/today` | Hôm nay | Trang con | SCR-C-TODAY | Mở khi Ôn tập/Học mới có từ hai bộ gốc trở lên. |
| S37 | `/stats` | Tiến độ | Trang con | SCR-C-STATS | Mở từ thẻ chuỗi ngày ở trang Học và từ menu Tôi. Thời gian học theo ngày (1, 2 tuần) hoặc theo tuần (4, 12 tuần). |
| S38 | `/stats/streak` | Chuỗi ngày học | Trang con | SCR-C-STREAK | Ngày học: có câu trả lời Học mới/Ôn tập hoặc có lượt thi thử. /study/streak tự chuyển tới đây. |
| — | `/study/streak` | Tự chuyển tới /stats/streak | — |  | CHUYỂN |

### Phiên học

Toàn màn, không thanh điều hướng; mở từ Học, Bộ thẻ, Hôm nay. Nút × hỏi khi bỏ dở. Tab điện thoại sáng: ẩn.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S07 | `/decks/$deckId/learn, /decks/learn` | Học mới | Tập trung | SCR-C-LEARN | Cũng là /decks/learn (học từ gốc). Thẻ mới hiện cả hai mặt, rồi tới vòng game. |
| S08 | `/decks/$deckId/review, /decks/review` | Ôn tập: chọn cách ôn | Tập trung | SCR-C-REVIEW-GAME-PICKER | Hỏi trước mỗi vòng; game vòng trước có nhãn “Lần trước”. |
| S09 | (cùng route trên) | Nhớ lại | Tập trung | SCR-C-GAME-RECALL | Hiện nghĩa, che từ; bấm Hiện rồi tự chấm. Đếm ngược mặc định 10 giây. |
| S10 | (cùng route trên) | Chọn đáp án | Tập trung | SCR-C-GAME-GUESS | Trạng thái vừa chọn đúng. |
| S11 | (cùng route trên) | Ghép cặp | Tập trung | SCR-C-GAME-MATCH | Năm thẻ mỗi lượt; ghép sai trước thì thẻ tính sai. |
| S12 | (cùng route trên) | Điền từ | Tập trung | SCR-C-GAME-FILL | Gõ sai rồi thử lại hoặc xem đáp án thì tính sai. |
| S13 | (cùng route trên) | Hoàn thành vòng | Tập trung | SCR-C-REVIEW-COMPLETE, SCR-C-LEARN-COMPLETE | Cùng bố cục cho Học mới xong và Ôn tập xong. |
| S14 | `/decks/$deckId/auto-play` | Tự phát | Tập trung | SCR-C-AUTOPLAY | Hai mặt cùng lúc, chỉ đọc mặt trước; điều khiển duy nhất là tạm dừng. |

### Bộ thẻ

Hai tab Của tôi và Bộ thẻ mẫu. Tìm thẻ, Nhập thẻ, Tạo bộ ở đầu khu. Tab điện thoại sáng: Bộ thẻ.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S15 | `/decks` | Bộ thẻ của tôi | Khu: trang gốc | SCR-C-DECK-LIST | Hai tab Của tôi / Bộ thẻ mẫu dùng chung khu. Một nút học chính cho cả gốc. |
| S16 | `/decks/$deckId` | Trang bộ thẻ | Chi tiết | SCR-C-DECK-DETAIL, SCR-C-DECK-MENU | Một nút học chính; các chế độ khác và thao tác bộ ở menu ⋯ (vẽ ở trạng thái mở trên máy tính). |
| S17 | `/decks/new, /decks/$deckId/edit` | Tạo, sửa bộ thẻ | Form | SCR-C-DECK-CREATE, SCR-C-DECK-EDIT | Một ô tên; ngôn ngữ gọi theo nghĩa (mặt trước / mặt sau). Rời trang khi chưa lưu thì hỏi. |
| S18 | `/decks/$deckId/cards/new, /cards/$cardId` | Soạn thẻ | Form | SCR-C-CARD-NEW, SCR-C-CARD-EDIT | Xem trước bằng chính vật thể thẻ học. |
| S19 | `/decks/import` | Nhập thẻ | Form | SCR-C-IMPORT | Trình hướng dẫn 4 bước; vẽ bước Ghép cột. |
| S20 | `/curated` | Bộ thẻ mẫu | Khu: danh sách | SCR-C-CURATED-LIBRARY | Cần mạng; không đọc được thì báo và vẫn giữ lối quay lại. |
| S21 | `/curated/$deckId` | Xem trước bộ mẫu | Chi tiết | SCR-C-CURATED-PREVIEW | Sao chép mở hộp chọn bộ đích cùng cặp ngôn ngữ. |
| S22 | `/search` | Tìm thẻ | Tiện ích | SCR-C-SEARCH | Mở từ ô tìm ở thanh trên; tìm trên dữ liệu đã có trên máy. |

### Luyện thi

Format TOPIK có đề; hai mục Đề thi và Đề luyện tập; lối Làm tiếp khi có lượt dở. Tab điện thoại sáng: Luyện thi.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S23 | `/exams` | Luyện thi | Khu: trang gốc | SCR-C-EXAM-HUB | Format có đề mới hiện; chia hai mục Đề thi / Đề luyện tập; có lối Làm tiếp khi có lượt dở. |
| S24 | `/exams/formats/$formatId` | Đề theo format | Khu: danh sách | SCR-C-EXAM-LIST | Mới xuất bản trước, phân trang ở server; mỗi đề kèm dấu vết của chính người học. |
| S25 | `/exams/$examId` | Trang đề | Chi tiết | SCR-C-EXAM-DETAIL (+TAB-OVERVIEW/HISTORY/WORDS) | Ba tab Tổng quan, Lịch sử, Từ vựng. Số liệu so trong cùng phạm vi (cả đề, Nghe, Đọc). |
| S26 | `/exams/open` | Bài đang làm dở | Khu: danh sách | SCR-C-EXAM-OPEN | Bỏ lượt nằm trong menu ⋯, có xác nhận. |
| S30 | `/exams/history` | Lịch sử thi | Khu: danh sách | SCR-C-EXAM-HISTORY | Mọi đề của một format; lượt của bản đề cũ có nhãn riêng. |
| S27 | `/exams/attempts/$attemptId` | Làm bài | Tập trung | SCR-C-EXAM-ATTEMPT, SCR-C-EXAM-PALETTE, SCR-C-EXAM-NOTE | Thi thử: chọn là lưu, không phản hồi. Luyện tập: thêm nút Kiểm tra từng câu. |
| S28 | `/exams/attempts/$attemptId/result` | Kết quả | Kết quả | SCR-C-EXAM-RESULT | Cấp độ ước tính chỉ có ở thi thử cả đề; điểm luôn kèm điểm tối đa của phạm vi. |
| S29 | `/exams/attempts/$attemptId/review` | Xem lại đáp án | Tập trung | SCR-C-EXAM-REVIEW | Lọc Sai, Chưa trả lời, Đúng, Đã đánh dấu; đáp án và lời giải chỉ hiện ở bài đã nộp. |

### Truyện

Tách khỏi Bộ thẻ thành khu riêng: đọc tiếp, thư viện của tôi, khám phá. Tab điện thoại sáng: Truyện.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S31 | `/read` | Đọc | Khu: trang gốc | SCR-C-READ | Khối tối giữ sách hoặc truyện đọc gần nhất, rồi Khám phá và Thư viện của tôi theo loại, trình độ; `/stories` và `/ebooks` chuyển hướng về đây. |
| S32 | `/stories/$storyId` | Trang truyện | Chi tiết | SCR-C-STORY, SCR-C-STORY-ADD-WORDS | Đọc thử không tự thêm vào thư viện; tab Từ vựng chọn từ để thêm vào bộ thẻ. |
| S33 | `/stories/$storyId/chapters/$chapterId` | Đọc chương | Tập trung | SCR-C-STORY-READER, SCR-C-STORY-TERM, SCR-C-STORY-COMMENTS | Chú giải từ: khung nổi trên máy tính, sheet trên điện thoại. Bình luận theo đoạn: cột phải trên máy tính, sheet trên điện thoại. |

### Lớp học

Khu mới cho học cùng lớp: mọi bài giao còn phải làm, lớp đang học, vào lớp bằng mã. Tab điện thoại sáng: Lớp học.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S34 | `/classes` | Lớp học | Khu: trang gốc | MỚI: SCR-C-MY-CLASSES (cần đăng ký) | MỚI. Route mới cho tab Lớp học: mọi bài giao còn phải làm, các lớp đang học, vào lớp bằng mã. Chưa ở lớp nào thì trạng thái trống mời nhập mã. |
| S35 | `/classes/$classId` | Lớp của tôi | Chi tiết | SCR-C-MY-CLASS | Nhãn trạng thái mỗi bài: Chưa làm, n lượt, Đã nộp, Chưa mở. Rời lớp ở menu ⋯, có xác nhận. |
| S36 | `/join/$token` | Vào lớp bằng liên kết | Form | SCR-C-JOIN-LINK (+SCR-C-JOIN-CLASS cho mã) | Lần đầu vào lớp hỏi tên hiển thị. Liên kết sai, hết hạn hay lớp đã lưu trữ đều báo cùng một câu. |

### Tôi và tiện ích

Mở từ thanh trên: ảnh đại diện (Tôi), chuông (Thông báo), ô tìm. Không tab nào sáng. Tab điện thoại sáng: không.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| S39 | `/menu` | Tôi | Tiện ích | SCR-C-MENU | Mở từ ảnh đại diện ở thanh trên (máy tính: menu thả; điện thoại: trang). Khu giảng dạy chỉ hiện với người có quyền dạy. |
| S40 | `/notifications` | Thông báo | Tiện ích | SCR-C-NOTIFICATIONS | Mở từ chuông ở thanh trên. Biểu tượng theo trụ cột: lớp, truyện, thi, nhắc học. |
| S41 | `/settings` | Cài đặt | Tiện ích | SCR-C-SETTINGS | Mười nhóm, mỗi nhóm một trang /settings/$group. |
| S42 | `/settings/$group` | Nhóm cài đặt (10 nhóm, cùng khuôn) | Form | SCR-C-SETTINGS-APPEARANCE (+9 nhóm khác cùng khuôn) | Mẫu cho mọi nhóm: tiêu đề, các khối có nhãn, đổi là lưu ngay. |
| S43 | `/help` | Trợ giúp | Tiện ích | SCR-C-HELP | Chủ đề theo trụ cột; cuối trang là lối chat với hỗ trợ. |
| S44 | `/help/chat` | Chat với hỗ trợ | Tiện ích | SCR-C-SUPPORT-CHAT | Cần mạng; mất mạng thì khoá ô gửi và giữ bản nháp. |

### Giảng dạy

Chỉ người có quyền dạy. Máy tính: mục thứ sáu trên thanh trên; điện thoại: từ trang Tôi. Tab điện thoại sáng: không.

| Màn | Route | Tên | Khuôn | Registry | Ghi chú |
|---|---|---|---|---|---|
| — | `/teach` | Tự chuyển tới /teach/classes | — |  | CHUYỂN |
| S46 | `/teach/classes` | Lớp đang dạy | Khu: trang gốc | SCR-C-TEACH-CLASSES | Chỉ hiện khi có quyền dạy. Máy tính: mục “Giảng dạy” thứ sáu trên thanh trên; điện thoại: từ trang Tôi. /teach tự chuyển tới đây. |
| S47 | `/teach/classes/$classId` | Một lớp | Chi tiết | SCR-C-TEACH-CLASS, SCR-C-INVITE-LINKS, SCR-C-ASSIGN-EXAM | Mã lớp hai nhóm 4 ký tự; Link mời và Quản lý lớp ở menu ⋯; học viên không bao giờ hiện e-mail. |
| S48 | `/teach/classes/$classId/assignments/$assignmentId` | Kết quả bài giao | Chi tiết | SCR-C-ASSIGNMENT-RESULTS, SCR-C-DECIDE-ATTEMPT, SCR-C-EDIT-TARGETS | Ba số đã làm / chờ duyệt / chưa làm; lọc; hàng chờ có nút Duyệt mở sheet “Không tính / Tính lượt này”. |
| S49 | `/teach/exams` | Đề của tôi | Khu: danh sách | SCR-C-TEACH-EXAMS, SCR-C-NEW-EXAM | Đề ở trạng thái nháp, đang thử hay đã xuất bản. |
| S50 | `/teach/exams/$examId` | Soạn đề | Chi tiết | SCR-C-TEACH-EXAM (+INFO, QUESTION-GROUP, QUESTION, ANSWER-KEY) | Mục lục nhóm câu bên trái, soạn ở giữa, kiểm tra và hành động bên phải. Điện thoại: mục lục thành ô chọn. |
| S51 | `/teach/exams/$examId/review` | Duyệt đề | Chi tiết | SCR-C-TEACH-EXAM-REVIEW | Xem đề như người học thấy, kèm danh sách cần sửa trước khi xuất bản. |
| S52 | `/teach/exams/$examId/trials (+$attemptId, /result, /review)` | Thử đề; làm, kết quả, xem lại dùng S27 đến S29 | Khu: danh sách | SCR-C-TEACH-TRIALS (+TRIAL-ATTEMPT, TRIAL-RESULT, TRIAL-REVIEW) | Làm bài, kết quả, xem lại của lượt thử dùng lại S27, S28, S29 với dải “Lượt thử” ở đầu; lượt thử không tính vào số liệu người học. |

Bảng biến thể **S05b**: bốn dạng slide của Việc tiếp theo (tờ đề, thẻ học dở, vé lớp, chồng thẻ ôn).

## Tám khuôn trang

- **Khu: trang gốc**: Thanh trên máy tính, tab điện thoại, tiêu đề khu lớn. Dải mist ở đầu khi khu có vật thể chính.
- **Khu: danh sách**: Như trang gốc, thêm nút ← về trang gốc của khu. Danh sách là hàng phẳng có đường kẻ trên.
- **Chi tiết**: Vật thể lớn bên trái, thông tin và một nút chính bên phải; điện thoại xếp dọc, thanh trên có ← và ⋯.
- **Trang con**: Trang phụ của khu (Hôm nay, Tiến độ, Chuỗi ngày): có ←, vẫn giữ tab của khu.
- **Form**: Một cột ≤ 1040 px; điện thoại ẩn tab, nút lưu ở thanh dưới dính đáy; rời trang khi chưa lưu thì hỏi.
- **Tập trung**: Không thanh điều hướng: × hoặc ←, tiến độ mảnh, nội dung giữa màn. Dùng cho phiên học, làm bài, đọc chương.
- **Kết quả**: Dải mist với số lớn và huy hiệu, rồi chi tiết; hai nút: xem lại và làm lại.
- **Tiện ích**: Mở từ thanh trên; có ←; không tab nào sáng.

## Bổ sung cho DESIGN.md, mục Nhận diện (đề xuất để chủ dự án duyệt)

- Mỗi trụ cột có một vật thể, cùng chất liệu sáng ở cả chế độ tối:
  - **Thẻ học** (Từ vựng): chồng thẻ trắng bo 28 (điện thoại 24), vạch hồng gần đỉnh, hai thẻ sau tím và hồng xoay.
  - **Tờ đề** (Luyện thi): giấy trắng bo 16, hai vạch xanh `#1D4E89` mờ dưới tiêu đề kỳ thi, ô tròn ① đến ④ chọn thì tô tím; tờ sau xanh trời xoay −6°.
  - **Bìa truyện** (Truyện): bìa đứng 5:7, gáy bên trái, mép trang bên phải, cấp độ, tên tiếng Hàn, ảnh vật thể nền trong; dưới bìa là tên tiếng Việt và thanh đọc màu đào.
  - **Vé lớp** (Lớp học): vé có hai khía và đường đứt, mã lớp to bên trái trên nền bạc hà, tên lớp, giáo viên, ảnh đại diện học viên, bài giao và hạn.
- Màu nhận ra trụ cột (chỉ nền vật thể, chip, ô biểu tượng): tím nhạt `#EFEBFF`/`#3B2AA8` từ vựng, xanh trời `#E6F1FF`/`#1D4E89` thi, đào `#FFEDE3`/`#8A3B12` truyện, bạc hà `#E3F6EE`/`#1F6B4F` lớp, hồng `#FFE3EA`/`#B0284D` tiến độ, vàng `#FFF4D2`/`#7A5A00` thành tích. Nút hành động luôn tím.
- Hàng của danh sách mở đầu bằng vật thể thu nhỏ của trụ cột: ô âm tiết (bộ thẻ), tờ đề nhỏ (đề), ô số chương (truyện), ô mã lớp (lớp).
- Trang Học: khối Việc tiếp theo là băng chuyền; slide mang vật thể của việc đó (thứ tự ưu tiên giữ nguyên §6f).

## Đã đo trên concept

- 1440×900 và 360×800, sáng và tối: không tràn ngang; chữ giao diện trên điện thoại ≥ 14 px trừ nhãn tab 12 px; vùng chạm ≥ 44 px.
- Thang chữ B (chủ dự án chốt 2026-12-10, `DESIGN.md` mục Chữ, Cỡ): gói đã dựng lại; 800 chỉ còn ở logo chữ; điện thoại dùng 22, 17, 15, 14 px cho chữ giao diện (ô nhập 16, nhãn tab 12), nút chính cao 48.
- Đề xuất cần chủ dự án chốt trước khi code: route `/classes` (màn mới), đổi tab điện thoại, Truyện thành khu riêng, mục Đọc tiếp trên trang Học.

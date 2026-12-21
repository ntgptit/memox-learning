"""Bản đồ router của site học: một nguồn cho bảng IA, gallery và routes.md."""

# (khu, tint, icon, mô tả, tab sáng trên điện thoại, [(route, màn, tên, khuôn, trạng thái)])
# trạng thái: '' có sẵn, 'MỚI' route mới, 'CHUYỂN' tự chuyển hướng, 'ẨN' không vẽ
GROUPS = [
    ('Vào app', 'gray', 'lock', 'Không có thanh điều hướng. Bên trái giới thiệu đủ bốn trụ cột.', '—', [
        ('/login', 'S01', 'Đăng nhập', 'Vào app', ''), ('/register', 'S02', 'Tạo tài khoản', 'Vào app', ''),
        ('/forgot-password', 'S03', 'Quên mật khẩu', 'Vào app', ''), ('/reset-password', 'S04', 'Đặt mật khẩu mới', 'Vào app', ''),
        ('/auth/callback', '', 'Xử lý đăng nhập, chỉ hiện vòng chờ', 'Vào app', 'ẨN'), ('/', '', 'Chọn site: người học tới /study, admin tới /admin', '', 'CHUYỂN')]),
    ('Học', 'vocab', 'home', 'Trang gốc: Việc tiếp theo trượt qua mọi việc của bốn trụ cột, rồi Lớp, Bộ thẻ, Truyện, Luyện thi, Bộ mẫu, Công cụ.', 'Học', [
        ('/study', 'S05', 'Học, trang chủ', 'Khu: trang gốc', ''), ('/study/today', 'S06', 'Hôm nay', 'Trang con', ''),
        ('/stats', 'S37', 'Tiến độ', 'Trang con', ''), ('/stats/streak', 'S38', 'Chuỗi ngày học', 'Trang con', ''),
        ('/study/streak', '', 'Tự chuyển tới /stats/streak', '', 'CHUYỂN')]),
    ('Phiên học', 'progress', 'flip', 'Toàn màn, không thanh điều hướng; mở từ Học, Bộ thẻ, Hôm nay. Nút × hỏi khi bỏ dở.', 'ẩn', [
        ('/decks/$deckId/learn, /decks/learn', 'S07', 'Học mới', 'Tập trung', ''),
        ('/decks/$deckId/review, /decks/review', 'S08', 'Ôn tập: chọn cách ôn', 'Tập trung', ''),
        ('', 'S09', 'Nhớ lại', 'Tập trung', ''), ('', 'S10', 'Chọn đáp án', 'Tập trung', ''), ('', 'S11', 'Ghép cặp', 'Tập trung', ''),
        ('', 'S12', 'Điền từ', 'Tập trung', ''), ('', 'S13', 'Hoàn thành vòng', 'Tập trung', ''),
        ('/decks/$deckId/auto-play', 'S14', 'Tự phát', 'Tập trung', '')]),
    ('Bộ thẻ', 'exam', 'cards', 'Hai tab Của tôi và Bộ thẻ mẫu. Tìm thẻ, Nhập thẻ, Tạo bộ ở đầu khu.', 'Bộ thẻ', [
        ('/decks', 'S15', 'Bộ thẻ của tôi', 'Khu: trang gốc', ''), ('/decks/$deckId', 'S16', 'Trang bộ thẻ', 'Chi tiết', ''),
        ('/decks/new, /decks/$deckId/edit', 'S17', 'Tạo, sửa bộ thẻ', 'Form', ''), ('/decks/$deckId/cards/new, /cards/$cardId', 'S18', 'Soạn thẻ', 'Form', ''),
        ('/decks/import', 'S19', 'Nhập thẻ', 'Form', ''), ('/curated', 'S20', 'Bộ thẻ mẫu', 'Khu: danh sách', ''),
        ('/curated/$deckId', 'S21', 'Xem trước bộ mẫu', 'Chi tiết', ''), ('/search', 'S22', 'Tìm thẻ', 'Tiện ích', '')]),
    ('Luyện thi', 'exam', 'exam', 'Format TOPIK có đề; hai mục Đề thi và Đề luyện tập; lối Làm tiếp khi có lượt dở.', 'Luyện thi', [
        ('/exams', 'S23', 'Luyện thi', 'Khu: trang gốc', ''), ('/exams/formats/$formatId', 'S24', 'Đề theo format', 'Khu: danh sách', ''),
        ('/exams/$examId', 'S25', 'Trang đề', 'Chi tiết', ''), ('/exams/open', 'S26', 'Bài đang làm dở', 'Khu: danh sách', ''),
        ('/exams/history', 'S30', 'Lịch sử thi', 'Khu: danh sách', ''), ('/exams/attempts/$attemptId', 'S27', 'Làm bài', 'Tập trung', ''),
        ('/exams/attempts/$attemptId/result', 'S28', 'Kết quả', 'Kết quả', ''), ('/exams/attempts/$attemptId/review', 'S29', 'Xem lại đáp án', 'Tập trung', '')]),
    ('Truyện', 'story', 'book', 'Tách khỏi Bộ thẻ thành khu riêng: đọc tiếp, thư viện của tôi, khám phá.', 'Truyện', [
        ('/stories', 'S31', 'Truyện', 'Khu: trang gốc', ''), ('/stories/$storyId', 'S32', 'Trang truyện', 'Chi tiết', ''),
        ('/stories/$storyId/chapters/$chapterId', 'S33', 'Đọc chương', 'Tập trung', '')]),
    ('Lớp học', 'class', 'users', 'Khu mới cho học cùng lớp: mọi bài giao còn phải làm, lớp đang học, vào lớp bằng mã.', 'Lớp học', [
        ('/classes', 'S34', 'Lớp học', 'Khu: trang gốc', 'MỚI'), ('/classes/$classId', 'S35', 'Lớp của tôi', 'Chi tiết', ''),
        ('/join/$token', 'S36', 'Vào lớp bằng liên kết', 'Form', '')]),
    ('Tôi và tiện ích', 'gray', 'menu', 'Mở từ thanh trên: ảnh đại diện (Tôi), chuông (Thông báo), ô tìm. Không tab nào sáng.', 'không', [
        ('/menu', 'S39', 'Tôi', 'Tiện ích', ''), ('/notifications', 'S40', 'Thông báo', 'Tiện ích', ''),
        ('/settings', 'S41', 'Cài đặt', 'Tiện ích', ''), ('/settings/$group', 'S42', 'Nhóm cài đặt (10 nhóm, cùng khuôn)', 'Form', ''),
        ('/help', 'S43', 'Trợ giúp', 'Tiện ích', ''), ('/help/chat', 'S44', 'Chat với hỗ trợ', 'Tiện ích', '')]),
    ('Giảng dạy', 'class', 'users', 'Chỉ người có quyền dạy. Máy tính: mục thứ sáu trên thanh trên; điện thoại: từ trang Tôi.', 'không', [
        ('/teach', '', 'Tự chuyển tới /teach/classes', '', 'CHUYỂN'), ('/teach/classes', 'S46', 'Lớp đang dạy', 'Khu: trang gốc', ''),
        ('/teach/classes/$classId', 'S47', 'Một lớp', 'Chi tiết', ''), ('/teach/classes/$classId/assignments/$assignmentId', 'S48', 'Kết quả bài giao', 'Chi tiết', ''),
        ('/teach/exams', 'S49', 'Đề của tôi', 'Khu: danh sách', ''), ('/teach/exams/$examId', 'S50', 'Soạn đề', 'Chi tiết', ''),
        ('/teach/exams/$examId/review', 'S51', 'Duyệt đề', 'Chi tiết', ''),
        ('/teach/exams/$examId/trials (+$attemptId, /result, /review)', 'S52', 'Thử đề; làm, kết quả, xem lại dùng S27 đến S29', 'Khu: danh sách', '')]),
]

TEMPLATES = [
    ('Khu: trang gốc', 'Thanh trên máy tính, tab điện thoại, tiêu đề khu lớn. Dải mist ở đầu khi khu có vật thể chính.'),
    ('Khu: danh sách', 'Như trang gốc, thêm nút ← về trang gốc của khu. Danh sách là hàng phẳng có đường kẻ trên.'),
    ('Chi tiết', 'Vật thể lớn bên trái, thông tin và một nút chính bên phải; điện thoại xếp dọc, thanh trên có ← và ⋯.'),
    ('Trang con', 'Trang phụ của khu (Hôm nay, Tiến độ, Chuỗi ngày): có ←, vẫn giữ tab của khu.'),
    ('Form', 'Một cột ≤ 1040 px; điện thoại ẩn tab, nút lưu ở thanh dưới dính đáy; rời trang khi chưa lưu thì hỏi.'),
    ('Tập trung', 'Không thanh điều hướng: × hoặc ←, tiến độ mảnh, nội dung giữa màn. Dùng cho phiên học, làm bài, đọc chương.'),
    ('Kết quả', 'Dải mist với số lớn và huy hiệu, rồi chi tiết; hai nút: xem lại và làm lại.'),
    ('Tiện ích', 'Mở từ thanh trên; có ←; không tab nào sáng.'),
]

DESK_NAV = ['Học', 'Bộ thẻ', 'Luyện thi', 'Truyện', 'Lớp học', 'Giảng dạy*']
AVATAR_MENU = ['Tiến độ', 'Chuỗi ngày học', 'Giảng dạy*', 'Cài đặt', 'Trợ giúp', 'Trang quản trị**', 'Đăng xuất']
CHANGES = [
    'Tab điện thoại: Học, Bộ thẻ, Luyện thi, Truyện, Lớp học (thay Trang chủ, Bộ thẻ, Luyện thi, Thông báo, Menu). Thông báo vào chuông, Menu thành trang Tôi mở từ ảnh đại diện.',
    'Máy tính bỏ sidebar, dùng thanh trên ≤ 1200 px với đúng năm khu như điện thoại; người dạy có thêm mục Giảng dạy.',
    'Truyện tách khỏi khu Bộ thẻ thành khu riêng; Bộ thẻ mẫu và Nhập thẻ vẫn ở Bộ thẻ.',
    'Route mới /classes cho khu Lớp học (cần đăng ký màn trong docs/screens trước khi viết code).',
    'Tiến độ không còn là khu: vào từ thẻ chuỗi ngày ở trang Học và từ menu Tôi; trang vẫn ở /stats.',
]

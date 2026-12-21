from kit import *
from s_exams import qsheet, EX_CSS

TE_CSS = '''<style>
.codebox{display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:20px 24px;border-radius:22px;background:var(--surface);border:1px solid var(--line)}
.code{font-size:34px;font-weight:700;letter-spacing:.12em;font-variant-numeric:tabular-nums}
.auth3{display:grid;grid-template-columns:260px minmax(0,1fr) 300px;gap:32px;align-items:start;padding-top:24px}
.outline a{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 12px;border-radius:12px;font-size:15px;font-weight:500;color:var(--ink2)}
.outline a.on{background:var(--navbg);color:var(--lk)}
.outline .dotc{width:8px;height:8px;border-radius:50%;flex:none}
.outline h3{font-size:13px;color:var(--ink3);margin:16px 12px 6px;font-weight:600}
.optrow{display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center}
.radio{width:26px;height:26px;border-radius:50%;border:2px solid var(--btnline);display:grid;place-items:center}
.radio.on{border-color:var(--ok)}.radio.on i{width:12px;height:12px;border-radius:50%;background:var(--ok);display:block}
.check{display:flex;gap:12px;align-items:flex-start;padding:12px 0;border-bottom:1px solid var(--line);font-size:15px}
.trial{display:flex;gap:10px;align-items:center;padding:10px 16px;border-radius:14px;background:#FFF4D2;color:#7A5A00;font-weight:600;font-size:14px}
@media (max-width:719px){.auth3{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:12px}.outline{display:none}.code{font-size:26px}.codebox{padding:16px}}
</style>'''


def tpage(body, mtitle, back=True, actions=''):
    return TE_CSS + page(body, active='day', teacher=True, mtitle=mtitle, mback=back, mactions=actions)


def teach_tabs(i):
    return seg(['Lớp học', 'Đề của tôi'], i)


def mono(t, tone):
    return f'<span class="lic c-{tone}" style="font-weight:700;font-size:16px">{t}</span>'


@screen('S46', 'Giảng dạy: lớp học', '/teach/classes', 'Giảng dạy', 'SCR-C-TEACH-CLASSES', 'Khu: trang gốc',
        'Chỉ hiện khi có quyền dạy. Máy tính: mục “Giảng dạy” thứ sáu trên thanh trên; điện thoại: từ trang Tôi. /teach tự chuyển tới đây.')
def s46():
    rows = row('Lớp Sơ cấp 2A', '18 học viên. Mã K7Q2 M9XA', go(), mono('2A', 'class')) + \
        row('Luyện thi TOPIK II tối thứ Ba', '24 học viên', f'{chip("Mã đang tắt", "gray", "lock")}{go()}', mono('T3', 'exam'), cls='wrapm') + \
        row('Lớp Sơ cấp 1B', '12 học viên. Mã P3HD 8WQR', go(), mono('1B', 'story')) + \
        row('<span class="lk">Tạo lớp</span>', 'Đặt tên, nhận mã 8 ký tự để mời học viên', '', f'<span class="lic c-vocab">{ic("plus", 22)}</span>')
    body = f'''<section class="wrap" style="max-width:960px"><div class="ph cl" style="justify-content:space-between"><h1 class="h1 s hide-m">Giảng dạy</h1>{teach_tabs(0)}</div>
  <div class="settings-group mt24">{rows}</div><div class="mt16">{row("Lớp đã lưu trữ, 2", "Chỉ đọc, bỏ lưu trữ để dùng lại", go(), f'<span class="lic c-gray">{ic("archive", 22)}</span>', cls="rows")}</div></section>'''
    return tpage(body, 'Giảng dạy', back=True)


@screen('S47', 'Giảng dạy: một lớp', '/teach/classes/$classId', 'Giảng dạy', 'SCR-C-TEACH-CLASS, SCR-C-INVITE-LINKS, SCR-C-ASSIGN-EXAM', 'Chi tiết',
        'Mã lớp hai nhóm 4 ký tự; Link mời và Quản lý lớp ở menu ⋯; học viên không bao giờ hiện e-mail.')
def s47():
    asg = ''.join(row(t, s, more('Kết quả') if 'Mở lúc' not in s else chip('Chưa mở', 'gray', 'lock'), mini_sheet('class'), cls='wrapm') for t, s in (
        ('Đề luyện tập 05, phần Đọc', 'Hạn 21:00 hôm nay. 12 đã làm, 1 chờ duyệt, 5 chưa làm.'),
        ('Thi thử Đọc, tuần 2', 'Đã đóng 05/12. 17 đã làm, điểm trung bình 71.'),
        ('Đề luyện tập 06, phần Nghe', 'Mở lúc 08:00 ngày 14/12.')))
    people = ''.join(row(n, f'Vào lớp {d}', f'<a class="icb">{ic("more", 20)}</a>', avatar(n[0], t, 40)) for n, d, t in (
        ('Hà Linh', '02/11', 'exam'), ('Tuấn', '02/11', 'story'), ('Ngọc', '05/11', 'progress'), ('Quang', '09/11', 'yel'), ('Maya', '02/11', 'vocab')))
    body = f'''<section class="band"><div class="wrap"><a class="more hide-m" style="color:var(--ink2);padding-top:28px">{ic("cl", 16, 2.6)}Lớp học</a>
  <div class="cl" style="gap:24px;padding:20px 0 32px"><span class="lic c-class" style="width:96px;height:96px;border-radius:26px;font-size:36px;font-weight:700">2A</span>
  <div style="flex:1;min-width:0"><h1 class="h1">Lớp Sơ cấp 2A</h1><p class="lead mt8">18 học viên. Bạn là chủ lớp.</p></div><a class="rbtn hide-m">{ic("more", 20)}</a></div>
  <div class="codebox" style="margin-bottom:40px"><div><div class="meta" style="font-weight:600">Mã lớp</div><div class="code">K7Q2 M9XA</div></div>
  {btn("Sao chép", "s", "m", "copy")}<span class="sp"></span><span class="cl gap8 meta" style="font-weight:600">Mã đang bật {toggle(True)}</span>{btn("Link mời", "t", "m", "link")}</div></div></section>
  <section class="wrap sec" style="padding-top:36px"><div class="g2"><div>{sh("Bài giao", btn("Giao bài", "p", "sm", "plus"))}<div class="rows">{asg}</div></div>
  <div>{sh("Học viên, 18")}<div class="rows">{people}</div>{more("Xem cả 18 học viên")}</div></div></section>'''
    return tpage(body, 'Lớp Sơ cấp 2A', actions=f'<a class="icb">{ic("more", 22)}</a>')


@screen('S48', 'Kết quả bài giao', '/teach/classes/$classId/assignments/$assignmentId', 'Giảng dạy', 'SCR-C-ASSIGNMENT-RESULTS, SCR-C-DECIDE-ATTEMPT, SCR-C-EDIT-TARGETS', 'Chi tiết',
        'Ba số đã làm / chờ duyệt / chưa làm; lọc; hàng chờ có nút Duyệt mở sheet “Không tính / Tính lượt này”.')
def s48():
    st = [('Hà Linh', '2 lượt, nộp 19:40', '<b class="num">36 / 40</b>', 'exam'), ('Tuấn', '1 lượt, gửi lúc mất mạng', f'{chip("Chờ duyệt", "accent")}{btn("Duyệt", "p", "sm")}', 'story'),
          ('Ngọc', '1 lượt, nộp 18:05', '<b class="num">31 / 40</b>', 'progress'), ('Quang', 'Chưa làm', chip('Chưa làm', 'gray'), 'yel'),
          ('Minh Anh', 'Đã rời lớp, 1 lượt', '<b class="num" style="color:var(--ink3)">28 / 40</b>', 'gray')]
    rows = ''.join(row(n, s, e, avatar(n[0], t, 40), cls='wrapm' + (' dim' if t == 'gray' else '')) for n, s, e, t in st)
    sheet = f'''<aside class="panel hide-m"><div class="cl" style="justify-content:space-between"><h2 class="h3">Duyệt lượt của Tuấn</h2><a class="icb">{ic("x", 20)}</a></div>
  <dl class="kv mt16"><dt>Lý do chờ</dt><dd>Nộp sau hạn, bài làm khi mất mạng</dd><dt>Server nhận</dt><dd>21:07 hôm nay</dd><dt>Kết quả</dt><dd>33 / 40</dd></dl>
  <div class="cl mt24">{btn("Không tính", "s", "m")}{btn("Tính lượt này", "p", "m")}</div></aside>'''
    body = f'''<section class="wrap"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Lớp Sơ cấp 2A</a>
  <div class="cl mt8" style="justify-content:space-between"><h1 class="h1 s">Đề luyện tập 05, phần Đọc</h1><a class="rbtn hide-m">{ic("more", 20)}</a></div>
  <p class="lead mt8">Luyện tập. Hạn 21:00 hôm nay. Tính lượt cao nhất.</p>
  <div class="stats mt24">{stat("12", "Đã làm")}{stat("1", "Chờ duyệt", "lk")}{stat("5", "Chưa làm")}</div>
  <div class="side mt32"><div><div class="cl gap8">{chip("Tất cả, 18", "accent")}{chip("Chờ duyệt, 1", "gray")}{chip("Chưa làm, 5", "gray")}</div>
  <div class="rows mt16">{rows}</div></div>{sheet}</div></section>'''
    return tpage(body, 'Kết quả bài giao', actions=f'<a class="icb">{ic("more", 22)}</a>')


@screen('S49', 'Giảng dạy: đề của tôi', '/teach/exams', 'Giảng dạy', 'SCR-C-TEACH-EXAMS, SCR-C-NEW-EXAM', 'Khu: danh sách', 'Đề ở trạng thái nháp, đang thử hay đã xuất bản.')
def s49():
    data = [('Đề luyện tập 06, phần Nghe', 'TOPIK I, 30 câu. Còn 3 câu chưa có đáp án.', chip('Nháp', 'gray')),
            ('Đề kiểm tra giữa kỳ', 'TOPIK I, 70 câu. 2 lượt thử.', chip('Đang thử', 'accent')),
            ('Đề luyện tập 05, phần Đọc', 'TOPIK I, 40 câu. Đang giao cho 2 lớp.', chip('Đã xuất bản', 'gray', 'check')),
            ('Thi thử Đọc, tuần 2', 'TOPIK I, 40 câu. Đã giao 1 lớp.', chip('Đã xuất bản', 'gray', 'check'))]
    rows = ''.join(row(t, s, f'{c}{ic("cr", 18, 2.4, "lk")}', mini_sheet('exam'), cls='wrapm') for t, s, c in data)
    body = f'''<section class="wrap" style="max-width:960px"><div class="ph cl" style="justify-content:space-between"><h1 class="h1 s hide-m">Giảng dạy</h1>{teach_tabs(1)}<span class="sp hide-m"></span>{btn("Tạo đề", "p", "m", "plus")}</div>
  <div class="rows mt24">{rows}</div></section>'''
    return tpage(body, 'Đề của tôi')


@screen('S50', 'Soạn đề', '/teach/exams/$examId', 'Giảng dạy', 'SCR-C-TEACH-EXAM (+INFO, QUESTION-GROUP, QUESTION, ANSWER-KEY)', 'Chi tiết',
        'Mục lục nhóm câu bên trái, soạn ở giữa, kiểm tra và hành động bên phải. Điện thoại: mục lục thành ô chọn.')
def s50():
    outline = '<nav class="outline"><h3>Nghe, câu 1 đến 30</h3>' + ''.join(
        f'<a class="{"on" if on else ""}"><span class="dotc" style="background:{c}"></span>{t}</a>' for t, c, on in (
            ('Câu 1 đến 4', '#1F8A5B', False), ('Câu 5 đến 6', '#1F8A5B', False), ('Câu 7 đến 8, bưu điện', '#E0A100', True), ('Câu 9 đến 12', '#D23B5A', False), ('Câu 13 đến 16', '#C9C5D8', False))) + \
        '<h3>Thêm</h3><a>' + ic('plus', 18) + 'Nhóm câu mới</a></nav>'
    opts = ''.join(f'<div class="optrow"><span class="radio {"on" if i == 1 else ""}"><i></i></span>{field("", v)}</div>' for i, v in enumerate(('우표를 사러 왔어요', '소포를 보내러 왔어요', '돈을 찾으러 왔어요', '편지를 받으러 왔어요')))
    editor = f'''<div class="stack" style="gap:18px"><div class="cl" style="justify-content:space-between"><h2 class="h2">Câu 7 đến 8: ở bưu điện</h2>{btn("Xoá nhóm", "g", "sm", "trash")}</div>
  {row("bai-7-8.mp3", "Âm thanh nhóm, 0:48", btn("Đổi", "s", "sm"), f'<span class="lic c-exam">{ic("headph", 22)}</span>', cls="rows")}
  {field("Lời thoại", '<span class="kr">남자: 어서 오세요. 무엇을 도와 드릴까요?<br>여자: 베트남에 소포를 보내려고 하는데요.</span>', kind="area")}
  <h3 class="h3 mt8">Câu 7</h3>{field("Câu hỏi", '<span class="kr">여자는 왜 우체국에 왔습니까?</span>')}<div class="stack" style="gap:10px">{opts}</div>
  <p class="meta">Chấm vào vòng tròn để chọn đáp án đúng.</p>{field("Lời giải", '<span class="kr">“소포를 보내려고”</span>: người phụ nữ muốn gửi bưu phẩm.', kind="area")}</div>'''
    checks = ''.join(f'<div class="check">{ic(i, 20, 2.2, c)}<span>{t}</span></div>' for i, c, t in (
        ('check', 'ok', 'Đủ 30 câu theo cấu trúc TOPIK I phần Nghe'), ('info', 'bad', '3 câu chưa có đáp án: 9, 11, 12'), ('info', 'bad', 'Nhóm 13 đến 16 thiếu âm thanh')))
    side = f'''<aside class="panel"><h2 class="h3">Đề luyện tập 06</h2><dl class="kv mt12"><dt>Format</dt><dd>TOPIK I</dd><dt>Loại</dt><dd>Đề luyện tập</dd><dt>Phần</dt><dd>Nghe</dd></dl>
  <div class="mt16">{checks}</div><div class="stack mt24" style="gap:10px">{btn("Thử đề", "s", "m", "play", full=True)}{btn("Gửi duyệt", "p", "m", full=True)}</div></aside>'''
    body = f'''<section class="wrap"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Đề của tôi</a>
  <div class="hide-d mt16">{field("Nhóm câu", "Câu 7 đến 8, bưu điện", end=ic("cd", 20))}</div><div class="auth3">{outline}{editor}{side}</div></section>'''
    return tpage(body, 'Soạn đề', actions=f'<a class="icb">{ic("play", 20)}</a>')


@screen('S51', 'Duyệt đề', '/teach/exams/$examId/review', 'Giảng dạy', 'SCR-C-TEACH-EXAM-REVIEW', 'Chi tiết', 'Xem đề như người học thấy, kèm danh sách cần sửa trước khi xuất bản.')
def s51():
    states = [('①', '바다가 좋아서', '', ''), ('②', '날씨가 좋아서', 'ok', '<span class="tag ok">Đáp án</span>'), ('③', '친구가 좋아서', '', ''), ('④', '생선이 맛있어서', '', '')]
    checks = ''.join(f'<div class="check">{ic(i, 20, 2.2, c)}<span>{t}</span></div>' for i, c, t in (
        ('check', 'ok', 'Đủ đáp án cho 40 câu'), ('check', 'ok', 'Không có câu trùng với đề đã xuất bản'), ('info', 'bad', '2 câu chưa có lời giải: 52, 66')))
    body = f'''{EX_CSS}<section class="wrap"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Đề luyện tập 05</a>
  <h1 class="h1 s mt8">Duyệt trước khi xuất bản</h1><p class="lead mt8">Đề luyện tập 05, phần Đọc. 40 câu, câu 41 trên 70 của đề gốc.</p>
  <div class="side mt32"><div>{qsheet(states)}<div class="cl mt16">{btn("Câu trước", "s", "m icm", "cl")}{btn("Sửa câu này", "g", "m", "pencil")}<span class="sp"></span>{btn("Câu sau", "s", "m icm", chev=True)}</div></div>
  <aside class="panel"><h2 class="h3">Cần xem lại</h2><div class="mt8">{checks}</div><div class="stack mt24" style="gap:10px">{btn("Xuất bản đề", "p", "m", full=True)}{btn("Quay lại soạn", "s", "m", full=True)}</div></aside></div></section>'''
    return tpage(body, 'Duyệt đề')


@screen('S52', 'Thử đề', '/teach/exams/$examId/trials (+trials/$attemptId, /result, /review)', 'Giảng dạy', 'SCR-C-TEACH-TRIALS (+TRIAL-ATTEMPT, TRIAL-RESULT, TRIAL-REVIEW)', 'Khu: danh sách',
        'Làm bài, kết quả, xem lại của lượt thử dùng lại S27, S28, S29 với dải “Lượt thử” ở đầu; lượt thử không tính vào số liệu người học.')
def s52():
    rows = ''.join(row(t, s, f'<b class="num">{sc}</b>{more("Xem lại")}', mini_sheet('yel'), cls='wrapm') for t, s, sc in (
        ('Lượt thử 2', 'Thi thử cả đề, hôm nay 14:10, 1 giờ 28 phút', '61 / 70'), ('Lượt thử 1', 'Luyện tập phần Nghe, hôm qua', '27 / 30')))
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Đề kiểm tra giữa kỳ</a>
  <div class="cl mt8" style="justify-content:space-between"><h1 class="h1 s">Thử đề</h1>{btn("Thử đề mới", "p", "m", "play")}</div>
  <p class="lead mt8">Làm thử như người học để kiểm tra đáp án, thời lượng và âm thanh.</p>
  <div class="rows mt24">{rows}</div><h2 class="h3 mt40">Dải báo ở màn làm bài của lượt thử</h2>
  <div class="trial mt12">{ic("info", 18)}Lượt thử của người soạn. Không tính vào thống kê, chuỗi ngày hay kết quả lớp.</div></section>'''
    return tpage(body, 'Thử đề')

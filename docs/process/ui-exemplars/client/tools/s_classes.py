from kit import *

CL_CSS = '''<style>
.dt{width:52px;height:56px;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:center;flex:none;line-height:1}
.dt b{font-size:21px;font-weight:700}.dt span{font-size:12px;font-weight:600;margin-top:3px}
.cbanner{display:flex;gap:28px;align-items:center;padding:32px 0 40px}
.cmono{width:120px;height:120px;border-radius:30px;display:grid;place-items:center;font-size:44px;font-weight:700;letter-spacing:-.02em;flex:none;
 box-shadow:0 10px 0 -5px #CFEBDF,0 20px 0 -10px #BCDFD0}
.join{max-width:520px;margin:0 auto;padding:48px 24px 64px;display:flex;flex-direction:column;gap:18px}
@media (max-width:719px){.cbanner{gap:16px;padding:16px 0 28px}.cmono{width:76px;height:76px;border-radius:22px;font-size:28px}.join{padding:24px 16px 40px}.dt span{font-size:14px}}
</style>'''


def dt(day, mon, tone):
    return f'<span class="dt c-{tone}"><b>{day}</b><span>{mon}</span></span>'


ASSIGN = [('Đề luyện tập 05, phần Đọc', 'Lớp Sơ cấp 2A, cô Lan. Luyện tập, còn 2 lượt.', chip('Hạn 21:00 hôm nay', 'accent', 'clock'), btn('Làm bài', 'p', 'sm'), dt('9', 'Th12', 'progress')),
          ('Thi thử TOPIK II kỳ 96', 'Luyện thi TOPIK II tối thứ Ba, thầy Minh. Thi thử cả đề, 1 lượt.', chip('Hạn thứ Sáu', 'gray', 'clock'), btn('Làm bài', 't', 'sm'), dt('11', 'Th12', 'exam')),
          ('Đề luyện tập 06, phần Nghe', 'Lớp Sơ cấp 2A, cô Lan.', chip('Mở lúc 08:00, 14/12', 'gray', 'lock'), '', dt('14', 'Th12', 'class'))]


@screen('S34', 'Lớp học (đề xuất route mới)', '/classes', 'Lớp học', 'MỚI: SCR-C-MY-CLASSES (cần đăng ký)', 'Khu: trang gốc',
        'Route mới cho tab Lớp học: mọi bài giao còn phải làm, các lớp đang học, vào lớp bằng mã. Chưa ở lớp nào thì trạng thái trống mời nhập mã.')
def s34():
    rows = ''.join(row(t, s, f'{c}{b}', d, cls='wrapm') for t, s, c, b, d in ASSIGN)
    body = f'''<section class="wrap"><div class="ph cl" style="padding-top:36px;justify-content:space-between"><div><h1 class="h1 hide-m">Lớp học</h1>
  <p class="lead mt8">Học cùng lớp: làm bài giáo viên giao và xem kết quả của mình.</p></div>{btn("Vào lớp bằng mã", "p", "m", "key", cls="hide-m")}</div>
  <div class="sec" style="padding-top:36px">{sh("Bài giao cần làm", "", "Xếp theo hạn gần nhất")}<div class="rows">{rows}</div></div>
  <div class="sec">{sh("Lớp của tôi")}<div class="g2" style="gap:24px">{ticket(CLASSES[0])}{ticket(CLASSES[1])}</div></div>
  <div class="mt24">{tip("Giáo viên và bạn cùng lớp chỉ thấy tên hiển thị của bạn, không thấy e-mail.", "shield", "class")}</div></section>'''
    return CL_CSS + page(body, active='lop', mtitle='Lớp học', mactions=f'<a class="icb">{ic("key", 21)}</a><a class="icb">{ic("bell", 21)}<i class="dot"></i></a><a class="icb">{avatar("M", "vocab", 32)}</a>')


@screen('S35', 'Lớp của tôi (một lớp)', '/classes/$classId', 'Lớp học', 'SCR-C-MY-CLASS', 'Chi tiết', 'Nhãn trạng thái mỗi bài: Chưa làm, n lượt, Đã nộp, Chưa mở. Rời lớp ở menu ⋯, có xác nhận.')
def s35():
    data = [('Đề luyện tập 05, phần Đọc', 'Luyện tập. Hạn 21:00 hôm nay, còn 2 lượt.', chip('Chưa làm', 'gray'), btn('Làm bài', 'p', 'sm')),
            ('Thi thử Đọc, tuần 2', 'Thi thử phần Đọc. Hạn 05/12, tính lượt cao nhất.', chip('2 lượt', 'gray'), more('Kết quả')),
            ('Đề luyện tập 04, phần Nghe', 'Luyện tập. Đã nộp 03/12, đúng 29 trên 30.', chip('Đã nộp', 'gray', 'check'), more('Xem lại')),
            ('Đề luyện tập 06, phần Nghe', 'Mở lúc 08:00 ngày 14/12.', chip('Chưa mở', 'gray', 'lock'), '')]
    rows = ''.join(row(t, s, f'{c}{b}', mini_sheet('class'), cls='wrapm') for t, s, c, b in data)
    body = f'''<section class="band"><div class="wrap"><a class="more hide-m" style="color:var(--ink2);padding-top:28px">{ic("cl", 16, 2.6)}Lớp học</a>
  <div class="cbanner"><span class="cmono c-class">2A</span><div style="flex:1;min-width:0"><h1 class="h1">Lớp Sơ cấp 2A</h1>
  <p class="lead mt8">Cô Lan dạy. Bạn vào lớp ngày 02/11.</p><div class="cl mt16">{avatars(CLASSES[0]["people"], 32, 14)}<span class="meta">18 học viên</span></div></div>
  <a class="rbtn hide-m">{ic("more", 20)}</a></div></div></section>
  <section class="wrap sec" style="padding-top:36px">{sh("Bài được giao", "", "4 bài, 1 bài cần làm trước 21:00 hôm nay")}<div class="rows">{rows}</div></section>'''
    return CL_CSS + page(body, active='lop', mtitle='Lớp Sơ cấp 2A', mback=True, mactions=f'<a class="icb">{ic("more", 22)}</a>')


@screen('S36', 'Vào lớp bằng liên kết', '/join/$token', 'Lớp học', 'SCR-C-JOIN-LINK (+SCR-C-JOIN-CLASS cho mã)', 'Form',
        'Lần đầu vào lớp hỏi tên hiển thị. Liên kết sai, hết hạn hay lớp đã lưu trữ đều báo cùng một câu.')
def s36():
    body = f'''<section class="band" style="min-height:calc(100vh - 64px)"><div class="join"><div style="max-width:440px">{ticket(CLASSES[0], notch="var(--mist)", task=False)}</div>
  <h1 class="h1 s">Cô Lan mời bạn vào lớp Sơ cấp 2A</h1><p class="lead">Vào lớp để nhận bài giao và nộp bài. Liên kết còn hạn 6 ngày.</p>
  {field("Tên hiển thị trong lớp", "Maya", kind="focus", hint="Giáo viên thấy tên này, không thấy e-mail của bạn. Một tên cho mọi lớp.")}
  <div class="cl">{btn("Vào lớp", "p", chev=True)}{btn("Để sau", "g")}</div></div></section>'''
    return CL_CSS + page(body, mode='form', active='lop', mtitle='Lời mời vào lớp', mback=True, mactions='')

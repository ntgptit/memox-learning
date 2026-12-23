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


# Trang Lớp học: chủ dự án chọn hướng A ngày 2026-12-23 (docs/plans/2026-12-23-classes-hub-stage-design.md). Cùng công thức với S23, S15 và S31: một khối tối giữ
# bài cần làm gần hạn nhất, phần còn lại phẳng; điện thoại xếp hàng, từ 768 px lớp là vé. Khối tối dùng lại CSS `.xst` của s_exams.HUB_CSS.
CLH_CSS = """<style>
.clh .ph{padding-top:8px}
.clst{height:auto;min-height:392px;margin-top:28px;background-image:radial-gradient(38% 64% at 72% 56%,rgba(63,178,137,.22),transparent),radial-gradient(42% 70% at 0% 100%,rgba(107,82,240,.24),transparent),radial-gradient(40% 60% at 100% 0%,rgba(107,82,240,.24),transparent)}
.clst .xw{width:640px}.clst .xt{margin-top:14px}.clst .xsc{margin-top:auto;padding-top:16px}.clst .xgo{margin-top:16px}
.clchip{display:inline-flex;align-items:center;gap:6px;height:28px;margin-top:12px;padding:0 12px;border-radius:999px;font-size:14px;font-weight:500;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#F2F0FF}
.clleaf{flex:none;width:160px;border-radius:24px;overflow:hidden;background:#F6F4FF;color:#191536;box-shadow:0 1px 2px rgba(0,0,0,.3),0 24px 40px -20px rgba(0,0,0,.55)}
.clleaf span{display:block;padding:10px 0;text-align:center;font-size:16px;font-weight:500;background:#D9F0E6;color:#1F6B4F}
.clleaf b{display:grid;place-items:center;padding:24px 0;font-size:80px;line-height:1;font-weight:600;letter-spacing:-.03em}
.clh .sec{margin-top:40px}.clh .sh{align-items:center;margin-bottom:8px;min-height:44px}.clh .btn.s{font-weight:500}
.clrows .row{min-height:80px;gap:14px}.clrows .tt{font-weight:500}.clrows .st{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.clrows .go{color:var(--ink2);width:20px}
.clrows .chipm{display:none}
.cltks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 24px}.cltks .tk-n{font-weight:500;font-size:16px}.cltks .tk-task{align-items:flex-start;flex-direction:column}
.clmk{flex:none;width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:15px;font-weight:600}
.clcls{display:none}
.clnote{display:flex;gap:12px;align-items:flex-start;margin-top:40px;font-size:14px;line-height:1.45;color:var(--ink2)}
@media (max-width:719px){
 .clst{min-height:0;margin-top:0}.clst .xw{width:auto}.clst .xt{width:180px}.clst .xmeta{width:180px}.clst .xsc{margin-top:16px;padding-top:0}.clst .xgo{margin-top:16px;padding-bottom:12px}
 .clleaf{position:absolute;right:20px;top:92px;width:96px}.clleaf span{padding:6px 0;font-size:14px}.clleaf b{padding:12px 0;font-size:56px}
 .clh .sec{margin-top:24px}.clrows .row{align-items:center}.clrows .tt{font-size:15px}.clrows .end{display:none}.clrows .chipm{display:inline-flex;margin-top:6px}
 .cltks{display:none}.clcls{display:block}.clnote{margin-top:24px}
}
</style>"""

ASSIGN = [('Đề luyện tập 05, phần Đọc', 'Lớp Sơ cấp 2A, Cô Lan. Luyện tập, còn 2 lượt.', ('Hạn 21:00 hôm nay', 'accent', 'clock'), ('9', 'Th12'), True),
          ('Thi thử TOPIK II kỳ 96', 'Luyện thi TOPIK II tối thứ Ba, Thầy Minh. Làm bài thi, còn 1 lượt.', ('Hạn thứ Sáu', 'gray', 'clock'), ('11', 'Th12'), True),
          ('Đề luyện tập 06, phần Nghe', 'Lớp Sơ cấp 2A, Cô Lan.', ('Mở lúc 08:00, 14/12', 'gray', 'lock'), ('14', 'Th12'), False)]


def part_n(name, index):
    return name if index == 0 else f'{name}-{index + 1}'


def assignment_row(part, item):
    """Hàng bài giao: ô ngày, tên đề, dòng phụ một dòng, chip hạn (dưới chữ trên điện thoại, cuối hàng từ 768 px). Bài cần làm thì cả hàng là link."""
    title, sub, due, day, todo = item
    tag = 'a' if todo else 'div'
    arrow = ic("cr", 20, 2.2) if todo else ''
    return (f'<{tag} class="row" data-part="{part}"><div class="rlead" data-part="{part}/rlead">{dt(day[0], day[1], "class")}</div>'
            f'<span class="rb" data-part="{part}/rb"><span class="tt">{title}</span><span class="st">{sub}</span><span class="chipm">{chip(*due)}</span></span>'
            f'<span class="end" data-part="{part}/end">{chip(*due)}</span><span class="go">{arrow}</span></{tag}>')


def class_row(part, c):
    """Hàng lớp trên điện thoại: ô ký hiệu, tên lớp, giáo viên."""
    return (f'<a class="row" data-part="{part}"><span class="clmk c-class">{c["code"]}</span><span class="rb"><span class="tt">{c["name"]}</span>'
            f'<span class="st">{c["teacher"]}</span></span><span class="go">{ic("cr", 20, 2.2)}</span></a>')


def class_ticket(part, c):
    """Vé lớp từ 768 px: ký hiệu, tên, giáo viên, bài giao gần nhất kèm hạn. Bản dựng thật không có số học viên ở danh sách này."""
    due = chip(c["due"], "accent" if c["urgent"] else "gray", "clock")
    return (f'<a class="tk m" data-part="{part}" style="--notch:var(--page)"><div class="tk-l c-class"><span class="mono">{c["code"]}</span></div>'
            f'<div class="tk-r"><div class="tk-n">{c["name"]}</div><div class="meta">{c["teacher"]}</div>'
            f'<div class="tk-task"><span class="meta">Bài giao: <b>{c["task"]}</b></span>{due}</div></div></a>')


@screen('S34', 'Lớp học', '/classes', 'Lớp học', 'SCR-C-MY-CLASSES', 'Khu: trang gốc',
        'Khối tối giữ bài cần làm gần hạn nhất với nút đặc màu duy nhất. Điện thoại: khối tối ngay dưới thanh trên, bài giao và lớp xếp hàng; từ 768 px có đầu trang và lớp là vé. Chủ dự án chọn 2026-12-23.')
def s34():
    from s_exams import HUB_CSS
    first = ASSIGN[0]
    classes = [dict(CLASSES[0]), dict(CLASSES[1], code='LT', due='Hạn thứ Sáu')]
    stage = f"""<div class="xlift"><section class="xst clst" data-part="band"><div class="xw"><span class="xlb" data-part="band/lb">Bài cần làm trước</span>
  <h2 class="xt" data-part="band/h2">{first[0]}</h2><p class="xmeta" data-part="band/meta">{first[1]}</p>
  <span class="clchip" data-part="band/chip">{ic("clock", 15, 2.2)}{first[2][0]}</span>
  <p class="xsc num" data-part="band/score"><b data-part="band/score/b">2</b><span data-part="band/score/u">bài cần làm</span></p>
  <div class="xgo"><a class="btn p" data-part="band/btn">Làm bài</a></div></div>
  <div class="clleaf" data-part="band/scl"><span>{first[3][1]}</span><b class="num">{first[3][0]}</b></div></section></div>"""
    rows = ''.join(assignment_row('sec/rows/' + part_n('row', n), item) for n, item in enumerate(ASSIGN[1:]))
    tickets = ''.join(class_ticket('sec-2/g2/' + part_n('tk', n), c) for n, c in enumerate(classes))
    class_rows = ''.join(class_row('sec-2/rows/' + part_n('row', n), c) for n, c in enumerate(classes))
    body = f"""<div class="wrap xh clh"><div class="ph hide-m" data-part="ph"><h1 class="h1" data-part="ph/h1">Lớp học</h1></div>
  {stage}
  <section class="sec" data-part="sec">{sh("Bài giao khác")}<div class="rows clrows" data-part="sec/rows">{rows}</div></section>
  <section class="sec" data-part="sec-2">{sh("Lớp của tôi", btn("Vào lớp bằng mã", "s", "m", "key"))}
  <div class="cltks" data-part="sec-2/g2">{tickets}</div><div class="rows clrows clcls" data-part="sec-2/rows">{class_rows}</div></section>
  <p class="clnote" data-part="tip">{ic("shield", 20)}<span>Giáo viên và bạn cùng lớp chỉ thấy tên hiển thị của bạn, không thấy e-mail.</span></p></div>"""
    return CL_CSS + HUB_CSS + CLH_CSS + page(body, active='lop', mtitle='Lớp học')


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

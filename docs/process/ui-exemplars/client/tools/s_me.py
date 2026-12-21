import datetime
from kit import *

ME_CSS = '''<style>
.prof{display:flex;gap:20px;align-items:center;padding:36px 0 28px}
.topics{display:grid;grid-template-columns:repeat(4,1fr);gap:16px}
.topic{border:1px solid var(--line);border-radius:20px;padding:18px;display:flex;flex-direction:column;gap:10px;background:var(--surface)}
.themes{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}
.theme{border:1.5px solid var(--btnline);border-radius:18px;padding:12px;display:flex;flex-direction:column;gap:10px;font-weight:600;font-size:15px}
.theme.on{border-color:var(--p);box-shadow:0 0 0 4px rgba(91,63,228,.12)}
.mini{height:86px;border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px}
.mini i{display:block;height:8px;border-radius:9px}
.thread{display:flex;flex-direction:column;gap:12px;padding:24px 0}
.when{font-size:13px;color:var(--ink3);text-align:center;margin:8px 0}
.mgrid{display:grid;grid-template-columns:auto auto minmax(0,1fr) auto;gap:14px 12px;align-items:center;margin-top:4px}.mgrid .meta{white-space:nowrap}.mgrid .num{text-align:right}
.composer{position:sticky;bottom:0;background:var(--page);border-top:1px solid var(--line);padding:12px 0}
@media (max-width:719px){.prof{padding:20px 0 16px}.topics{grid-template-columns:1fr 1fr;gap:12px}.themes{gap:8px}.theme{font-size:14px;padding:8px}.mini{height:64px}.when{font-size:14px}}
</style>'''


def back(label):
    return f'<a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}{label}</a>'


def lic(icon, tone):
    return f'<span class="lic c-{tone}">{ic(icon, 22)}</span>'


@screen('S37', 'Tiến độ', '/stats', 'Tiến độ và Tôi', 'SCR-C-STATS', 'Trang con', 'Mở từ thẻ chuỗi ngày ở trang Học và từ menu Tôi. Thời gian học theo ngày (1, 2 tuần) hoặc theo tuần (4, 12 tuần).')
def s37():
    mins = (22, 18, 0, 35, 12, 26, 41, 15, 9, 30, 24, 0, 18, 12)
    days = ('26', '27', '28', '29', '30', '1', '2', '3', '4', '5', '6', '7', '8', '9')
    bars = ''.join(f'<div><i class="{"on" if i == 13 else ""}" style="height:{max(m, 1) / 41 * 100}%"></i></div>' for i, m in enumerate(mins))
    xs = ''.join(f'<span>{d}</span>' for d in days)
    # Lưới 4 cột tự co theo chữ dài nhất (không cột nhãn cố định, không xuống dòng ở cỡ Rất lớn); thanh đếm trung tính để không tranh với hình mức thuộc.
    levels = '<div class="mgrid">' + ''.join(f'''{mastery(n, 24)}<span class="meta">{mastery_label(n)}</span>{bar(p, "mute")}<b class="num">{c}</b>'''
                                             for n, p, c in ((5, 36, 18), (4, 48, 24), (3, 70, 35), (2, 100, 50), (1, 56, 28), (0, 30, 15))) + '</div>'
    body = f'''<section class="wrap">{back("Học")}<div class="ph cl" style="justify-content:space-between;padding-top:12px"><h1 class="h1 s hide-m">Tiến độ</h1><div class="scrollx">{seg(["1 tuần", "2 tuần", "4 tuần", "12 tuần"], 1)}</div></div>
  <div class="stats mt32">{stat("3 giờ 12 phút", "Thời gian học, hơn 2 tuần trước 18%")}{stat("248", "Lượt ôn thẻ")}{stat("36", "Thẻ mới thuộc")}{stat("86%", "Nhớ đúng khi ôn")}</div>
  <div class="sec" style="padding-top:40px">{sh("Phút học mỗi ngày", "", "26/11 đến hôm nay")}<div class="chartbars">{bars}</div><div class="chartx">{xs}</div></div>
  <div class="sec"><div class="g2"><div>{sh("Mức thuộc của 170 thẻ", "", "Mỗi nấc là 20% tiến độ của thẻ")}{levels}</div>
  <div>{sh("Chuỗi và luyện thi")}<div class="rows">{row(f"15 ngày liên tiếp", "Kỷ lục 32 ngày. Học trong tháng này 9 ngày.", go(), lic("cal", "progress"))}
  {row("Luyện thi TOPIK I", "3 lượt thi thử cả đề, gần nhất 168, tăng 13 điểm", go(), lic("trophy", "yel"))}
  {row("Truyện", "Đã đọc 14 chương trong 2 tuần", go(), lic("book", "story"))}</div></div></div></div></section>'''
    return ME_CSS + page(body, active='hoc', mtitle='Tiến độ', mback=True, mactions='')


@screen('S38', 'Chuỗi ngày học', '/stats/streak', 'Tiến độ và Tôi', 'SCR-C-STREAK', 'Trang con', 'Ngày học: có câu trả lời Học mới/Ôn tập hoặc có lượt thi thử. /study/streak tự chuyển tới đây.')
def s38():
    first = datetime.date(2026, 12, 1)
    lead = first.weekday()
    cells = ''.join(f'<span>{d}</span>' for d in ('T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'))
    for i in range(lead):
        cells += f'<a class="on x">{30 - lead + 1 + i}</a>'
    for d in range(1, 32):
        cls = 'on' if d <= 9 else 'x'
        if d == 9:
            cls += ' today'
        cells += f'<a class="{cls}">{d}</a>'
    body = f'''<section class="wrap" style="max-width:760px">{back("Tiến độ")}<div class="cl gap16 mt16"><span class="lic" style="width:48px;height:48px;background:var(--navbg)">{streak_icon(28)}</span><h1 class="h1 s hide-m">Chuỗi ngày học</h1></div>
  <div class="stats mt24">{stat("15 ngày", "Chuỗi hiện tại")}{stat("32 ngày", "Kỷ lục")}{stat("9 ngày", "Học trong tháng 12")}</div>
  <div class="panel mt32"><div class="cl" style="justify-content:space-between"><a class="rbtn">{ic("cl", 20, 2.4)}</a><b class="h3">Tháng 12, 2026</b><a class="rbtn off">{ic("cr", 20, 2.4)}</a></div>
  <div class="cal mt24">{cells}</div></div>
  <p class="meta mt16">Một ngày được tính khi bạn trả lời ít nhất một thẻ Học mới hoặc Ôn tập, hoặc làm một lượt thi thử. Mở app mà không học thì không tính.</p></section>'''
    return ME_CSS + page(body, active='hoc', mtitle='Chuỗi ngày học', mback=True, mactions='')


@screen('S39', 'Tôi', '/menu', 'Tiến độ và Tôi', 'SCR-C-MENU', 'Tiện ích', 'Mở từ ảnh đại diện ở thanh trên (máy tính: menu thả; điện thoại: trang). Khu giảng dạy chỉ hiện với người có quyền dạy.')
def s39():
    g1 = ''.join(row(t, s, go(), lic(i, tone)) for t, s, i, tone in (('Tiến độ', 'Thời gian học, mức thuộc, luyện thi', 'chart', 'vocab'), ('Chuỗi ngày học', '15 ngày liên tiếp', 'cal', 'progress'),
                                                                   ('Thông báo', '2 thông báo mới', 'bell', 'story'), ('Tìm thẻ', 'Tìm trong mọi bộ thẻ', 'search', 'gray')))
    g2 = ''.join(row(t, s, go(), lic(i, tone)) for t, s, i, tone in (('Lớp đang dạy', '3 lớp, 54 học viên', 'users', 'class'), ('Đề của tôi', '4 đề, 1 đề đang nháp', 'exam', 'exam')))
    g3 = ''.join(row(t, s, go(), lic(i, tone)) for t, s, i, tone in (('Cài đặt', 'Học, ôn tập, giao diện, tài khoản', 'sliders', 'gray'), ('Trợ giúp', 'Hướng dẫn và chat với hỗ trợ', 'help', 'gray'),
                                                                   ('Ngôn ngữ giao diện', 'Tiếng Việt', 'globe', 'gray')))
    body = f'''<section class="wrap" style="max-width:820px"><div class="prof">{avatar("M", "vocab", 72)}<div style="flex:1;min-width:0"><h1 class="h1 s">Maya</h1><p class="meta">maya@example.com</p></div>
  {btn("Sửa hồ sơ", "s", "m", cls="hide-m")}</div>
  <div class="sgl">Học</div><div class="settings-group">{g1}</div>
  <div class="sgl">Giảng dạy</div><div class="settings-group">{g2}</div>
  <div class="sgl">Ứng dụng</div><div class="settings-group">{g3}</div>
  <div class="settings-group mt24">{row('<span class="bad">Đăng xuất</span>', "Dữ liệu chưa đồng bộ sẽ được hỏi trước khi xoá khỏi máy", "", lic("logout", "progress"))}</div></section>'''
    return ME_CSS + page(body, active='', mtitle='Tôi', mback=True, mactions='')


@screen('S40', 'Thông báo', '/notifications', 'Tiến độ và Tôi', 'SCR-C-NOTIFICATIONS', 'Tiện ích', 'Mở từ chuông ở thanh trên. Biểu tượng theo trụ cột: lớp, truyện, thi, nhắc học.')
def s40():
    def n(icon, tone, title, sub, when, unread=False):
        return f'''<div class="notif {"unread" if unread else ""}">{lic(icon, tone)}<div style="flex:1;min-width:0"><div class="tt" style="font-weight:600">{title}</div>
  <div class="meta mt4">{sub}</div><div class="sm mt4">{when}</div></div></div>'''
    today = n('users', 'class', 'Cô Lan giao bài mới: Đề luyện tập 06', 'Lớp Sơ cấp 2A. Mở lúc 08:00 ngày 14/12.', '10 phút trước', True) + \
        n('book', 'story', 'Chương 4 của “Tấm vé đi Gangneung” đã ra', 'Truyện trong thư viện của bạn sẽ tự tải khi có mạng.', '1 giờ trước', True) + \
        n('comment', 'progress', 'Tuấn trả lời bình luận của bạn', 'Ở chương 3, đoạn 2: “Mình nghĩ -며 nhấn việc làm cùng lúc…”', '3 giờ trước')
    before = n('exam', 'exam', 'Lượt thi thử TOPIK II kỳ 91 đã hết giờ', 'Phần đã lưu được chấm: 38 trên 50 câu đúng.', 'Hôm qua') + \
        n('userplus', 'class', 'Bạn đã vào lớp Luyện thi TOPIK II tối thứ Ba', 'Thầy Minh dạy, 24 học viên.', '3 ngày trước') + \
        n('bell', 'vocab', 'Nhắc học: 14 thẻ đến hạn', 'Ôn bây giờ mất khoảng 6 phút.', '4 ngày trước')
    body = f'''<section class="wrap" style="max-width:820px"><div class="ph cl" style="justify-content:space-between"><h1 class="h1 s hide-m">Thông báo</h1>{seg(["Tất cả", "Chưa đọc, 2"], 0)}{btn("Đánh dấu đã đọc", "g", "sm", "check")}</div>
  <div class="sgl">Hôm nay</div>{today}<div class="sgl">Trước đó</div>{before}</section>'''
    return ME_CSS + page(body, active='', mtitle='Thông báo', mback=True, mactions=f'<a class="icb">{ic("sliders", 21)}</a>')


@screen('S41', 'Cài đặt', '/settings', 'Tiến độ và Tôi', 'SCR-C-SETTINGS', 'Tiện ích', 'Mười nhóm, mỗi nhóm một trang /settings/$group.')
def s41():
    learn = [('Học mới', 'Mỗi lượt 10 thẻ, thứ tự theo danh sách', 'newcard', 'vocab'), ('Ôn tập và hộp nhớ', 'Khoảng cách các hộp, ôn sớm', 'refresh', 'vocab'),
             ('Luyện tập và game', 'Đếm ngược Nhớ lại 10 giây', 'grid', 'vocab'), ('Nhắc học', 'Chỉ có trên app điện thoại', 'bell', 'gray'),
             ('Bàn phím', 'Gõ tiếng Hàn ở game Điền từ', 'keyboard', 'gray'), ('Âm thanh', 'Tốc độ đọc 1×, tự đọc mặt trước', 'spk', 'gray'), ('Thẻ', 'Phông và cỡ chữ trên thẻ học', 'cards', 'gray')]
    app = [('Giao diện', 'Sáng, cỡ chữ mặc định', 'moon', 'gray'), ('Thông báo', 'Lớp, truyện, nhắc học', 'bell', 'gray'), ('Tài khoản', 'maya@example.com, đổi mật khẩu, xoá tài khoản', 'lock', 'gray')]
    g = lambda items: ''.join(row(t, s, go(), lic(i, tone)) for t, s, i, tone in items)
    body = f'''<section class="wrap" style="max-width:820px"><h1 class="h1 s hide-m" style="padding-top:36px">Cài đặt</h1>
  <div class="sgl">Học và ôn</div><div class="settings-group">{g(learn)}</div><div class="sgl">Ứng dụng</div><div class="settings-group">{g(app)}</div></section>'''
    return ME_CSS + page(body, active='', mtitle='Cài đặt', mback=True, mactions='')


@screen('S42', 'Nhóm cài đặt: Giao diện', '/settings/$group', 'Tiến độ và Tôi', 'SCR-C-SETTINGS-APPEARANCE (+9 nhóm khác cùng khuôn)', 'Form', 'Mẫu cho mọi nhóm: tiêu đề, các khối có nhãn, đổi là lưu ngay.')
def s42():
    def theme(name, on, dark):
        bg, fg, ln = ('#121024', '#F2F0FF', '#2A2547') if dark else ('#FFFFFF', '#191536', '#ECE9F4')
        return f'''<a class="theme {"on" if on else ""}"><span class="mini" style="background:{bg};border:1px solid {ln}"><i style="width:60%;background:{fg};opacity:.85"></i><i style="width:40%;background:#5B3FE4"></i><i style="width:80%;background:{ln}"></i></span>{name}</a>'''
    sizes = seg(['Nhỏ', 'Mặc định', 'Lớn', 'Rất lớn'], 1)
    body = f'''<section class="wrap" style="max-width:820px">{back("Cài đặt")}<h1 class="h1 s mt8 hide-m">Giao diện</h1>
  <div class="sgl">Chủ đề</div><div class="themes">{theme("Sáng", True, False)}{theme("Tối", False, True)}{theme("Theo máy", False, False)}</div>
  <div class="sgl">Cỡ chữ giao diện</div><div style="overflow-x:auto">{sizes}</div>
  <div class="panel mist mt16"><div class="h3">Hôm nay ôn 14 thẻ</div><p class="meta mt4">Xem trước cỡ chữ đang chọn. Chữ trên thẻ học chỉnh riêng ở mục Thẻ.</p></div>
  <div class="sgl">Khác</div><div class="settings-group">{row("Ngôn ngữ giao diện", "Tiếng Việt", go("", "cd"), lic("globe", "gray"))}
  {row("Giảm chuyển động", "Tắt hiệu ứng lật thẻ và trượt", toggle(False), lic("eye", "gray"))}</div></section>'''
    return ME_CSS + page(body, mode='form', active='', mtitle='Giao diện', mback=True, mactions='')


@screen('S43', 'Trợ giúp', '/help', 'Tiến độ và Tôi', 'SCR-C-HELP', 'Tiện ích', 'Chủ đề theo trụ cột; cuối trang là lối chat với hỗ trợ.')
def s43():
    tps = [('Bắt đầu', 'home', 'vocab', 5), ('Bộ thẻ và thẻ', 'cards', 'vocab', 9), ('Ôn tập và hộp nhớ', 'refresh', 'progress', 7), ('Luyện thi', 'exam', 'exam', 8),
           ('Truyện', 'book', 'story', 4), ('Lớp học', 'users', 'class', 6), ('Đồng bộ, ngoại tuyến', 'wifi', 'gray', 5), ('Tài khoản', 'lock', 'gray', 4)]
    tiles = ''.join(f'<a class="topic">{lic(i, t)}<b class="h3">{n}</b><span class="meta">{c} bài</span></a>' for n, i, t, c in tps)
    faq = ''.join(row(q, '', go(), '') for q in ('Vì sao ôn sớm không làm thẻ lên hộp?', 'Học trên hai máy có bị lệch tiến độ không?',
                                                 'Đang thi thử thì mất mạng, bài làm có mất không?', 'Làm sao để vào lớp của giáo viên?'))
    body = f'''<section class="band"><div class="wrap" style="max-width:1040px;padding-bottom:40px"><h1 class="h1 hide-m" style="padding-top:36px">Trợ giúp</h1>
  <div class="mt24" style="max-width:640px">{field("", ph="Tìm câu trả lời, ví dụ: hộp nhớ", end=ic("search", 20))}</div></div></section>
  <section class="wrap sec" style="max-width:1040px;padding-top:36px">{sh("Chủ đề")}<div class="topics">{tiles}</div></section>
  <section class="wrap sec" style="max-width:1040px">{sh("Câu hỏi hay gặp")}<div class="rows">{faq}</div>
  <div class="panel mist mt32 cl" style="justify-content:space-between"><div><div class="h3">Vẫn cần giúp?</div><div class="meta">Đội hỗ trợ thường trả lời trong vài giờ.</div></div>{btn("Chat với hỗ trợ", "p", "m", "chat")}</div></section>'''
    return ME_CSS + page(body, active='', mtitle='Trợ giúp', mback=True, mactions='')


@screen('S44', 'Chat với hỗ trợ', '/help/chat', 'Tiến độ và Tôi', 'SCR-C-SUPPORT-CHAT', 'Tiện ích', 'Cần mạng; mất mạng thì khoá ô gửi và giữ bản nháp.')
def s44():
    msgs = [('them', 'Chào Maya, mình là Hà ở đội hỗ trợ. Bạn cần giúp gì?'),
            ('me', 'Mình làm bài giao của lớp 2A lúc mất mạng. Giờ có mạng rồi mà chưa thấy nộp.'),
            ('them', 'Bài làm lưu trên máy và tự gửi khi có mạng. Bạn mở lại trang Lớp học giúp mình, nếu vẫn thấy “chờ gửi” thì gửi ảnh màn hình nhé.'),
            ('me', 'Thấy rồi, đã nộp. Cảm ơn bạn!')]
    th = '<div class="when">Hôm nay, 19:42</div>' + ''.join(f'<div class="bubble {w}">{t}</div>' for w, t in msgs)
    body = f'''<section class="wrap" style="max-width:760px"><div class="cl hide-m" style="padding-top:28px">{back("Trợ giúp")}</div>
  <div class="cl gap16 mt16">{avatar("H", "class", 48)}<div><div class="h3">Hỗ trợ {APP_NAME}</div><div class="meta">Thường trả lời trong vài giờ</div></div></div>
  <div class="thread">{th}</div><div class="composer">{field("", ph="Nhập tin nhắn", end=f'<a class="btn p sm ic" style="width:40px;height:40px">{ic("send", 18)}</a>')}</div></section>'''
    return ME_CSS + page(body, mode='form', active='', mtitle=f'Hỗ trợ {APP_NAME}', mback=True, mactions='')

from kit import *

EX_CSS = '''<style>
.fmt{display:flex;gap:28px;align-items:center;padding:28px;border-radius:26px;background:var(--surface);border:1px solid var(--line)}
.ehead{display:grid;grid-template-columns:340px minmax(0,1fr);gap:56px;align-items:center;padding:28px 0 12px}
.qsheet{background:var(--obj);color:var(--oink);border:1px solid #E3E8F2;border-radius:22px;padding:32px 36px;box-shadow:0 30px 60px -40px rgba(29,78,137,.5)}
.qsheet .ins{font-size:16px;font-weight:600;color:#1D4E89}
.qsheet .pas{margin:16px 0 22px;padding:18px 20px;border:1px solid #E3E8F2;border-radius:14px;font-size:18px;line-height:1.85}
.qsheet .qq{font-size:19px;font-weight:600;display:flex;gap:10px;line-height:1.5}
.opt{display:flex;align-items:center;gap:14px;min-height:56px;padding:10px 16px;border-radius:16px;border:1.5px solid #E3E8F2;font-size:18px;font-weight:500;margin-top:10px;background:#fff}
.opt b{width:30px;height:30px;border-radius:50%;border:1.6px solid #9FB4D3;display:grid;place-items:center;font-size:14px;color:#1D4E89;flex:none}
.opt.on{border-color:#5B3FE4;background:#F4F1FF}.opt.on b{background:#5B3FE4;border-color:#5B3FE4;color:#fff}
.opt.ok{border-color:#1F8A5B;background:#EAF8F1}.opt.ok b{background:#1F8A5B;border-color:#1F8A5B;color:#fff}
.opt.bad{border-color:#D23B5A;background:#FFF0F3}.opt.bad b{background:#D23B5A;border-color:#D23B5A;color:#fff}
.opt .tag{margin-left:auto;font-size:14px;font-weight:600}
.att{display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:40px;max-width:1248px;margin:0 auto;padding:32px 24px 24px;align-items:start}
.xbar{position:sticky;bottom:0;z-index:20;background:var(--page);border-top:1px solid var(--line)}
.xbar>div{max-width:1248px;margin:0 auto;padding:12px 24px;display:flex;align-items:center;gap:12px}
.legend{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:13px;color:var(--ink2)}
.legend i{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:6px;vertical-align:-1px}
.lvl{display:flex;align-items:center;gap:28px}
.explain{border-radius:20px;background:var(--mist);padding:20px 22px}
@media (max-width:719px){
 .fmts{display:flex !important;overflow-x:auto;gap:14px;margin:0 -16px;padding:0 16px 8px;scrollbar-width:none}
 .fmt{flex:0 0 250px;flex-direction:column;align-items:flex-start;padding:16px;gap:10px}
 .ehead{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:12px}
 .att{grid-template-columns:minmax(0,1fr);padding:16px 16px 8px;gap:20px}
 .qsheet{padding:18px 16px;border-radius:18px}.qsheet .pas{font-size:16px;padding:14px;line-height:1.8}.qsheet .qq{font-size:17px}
 .opt{font-size:16px;min-height:52px}
 .xbar>div{padding:10px 16px}
 .lvl{gap:18px}}
</style>'''


def fmt_card(name, skills, levels, counts, tone='exam', head='제102회 읽기'):
    obj = scaled(paper(fmt=name, head=head, size='md', second=False), 192, 180, .6)
    chips = ''.join(chip(s, 'gray', i) for s, i in skills)
    return f'''<div class="fmt">{obj}<div class="stack" style="gap:8px;min-width:0"><h2 class="h2">{name}</h2><div class="meta">{levels}</div>
  <div class="cl gap8">{chips}</div><div class="meta">{counts}</div>{more("Xem đề")}</div></div>'''


OPEN = [('TOPIK I kỳ 102', 'Thi thử cả đề, câu 23 trên 70', 'Còn 38 phút', 33),
        ('TOPIK II kỳ 91', 'Luyện tập phần Nghe, câu 12 trên 50', 'Không giới hạn giờ', 24)]


@screen('S23', 'Luyện thi', '/exams', 'Luyện thi', 'SCR-C-EXAM-HUB', 'Khu: trang gốc', 'Format có đề mới hiện; chia hai mục Đề thi / Đề luyện tập; có lối Làm tiếp khi có lượt dở.')
def s23():
    rows_open = ''.join(row(t, f'{s}. {r}', btn('Làm tiếp', 't', 'sm'), mini_sheet()) for t, s, r, p in OPEN)
    exams = ''.join(row(t, s, end, mini_sheet(tone)) for t, s, end, tone in (
        ('TOPIK II kỳ 96', '104 câu, 180 phút', chip('Mới', 'gray'), 'exam'), ('TOPIK I kỳ 102', '70 câu, 100 phút', chip('Đang làm', 'accent'), 'exam'),
        ('TOPIK II kỳ 91', '104 câu, 180 phút', '<span class="meta">Cao nhất 187</span>', 'exam')))
    practice = ''.join(row(t, s, end, mini_sheet('class')) for t, s, end in (
        ('Đề luyện tập 05', 'Đọc, 40 câu, có lời giải', chip('Lớp 2A giao', 'gray')), ('Đề luyện tập 04', 'Nghe, 30 câu, có lời thoại', '<span class="meta">29 trên 30</span>'),
        ('Đề luyện tập 03', 'Đọc, 40 câu', '<span class="meta">Chưa làm</span>')))
    body = f'''<section class="band"><div class="wrap" style="padding-bottom:48px"><div class="ph cl" style="padding-top:36px;justify-content:space-between">
  <div><h1 class="h1 hide-m">Luyện thi</h1><p class="lead mt8" style="max-width:620px">Đề TOPIK như thật. Thi thử có đồng hồ và chấm ngay; luyện tập thì kiểm tra từng câu kèm lời giải.</p></div>
  {btn("Lịch sử thi", "s", "m", "clock", cls="hide-m")}</div>
  <div class="g2 fmts mt32" style="gap:24px">{fmt_card("TOPIK I", [("Nghe", "headph"), ("Đọc", "doc")], "Sơ cấp, cấp 1 và 2", "12 đề thi, 8 đề luyện tập")}
  {fmt_card("TOPIK II", [("Nghe", "headph"), ("Đọc", "doc"), ("Viết", "pencil")], "Trung và cao cấp, cấp 3 đến 6", "9 đề thi, 6 đề luyện tập", head="제96회 듣기")}</div></div></section>
  <section class="wrap sec">{sh("Đang làm dở", more("Tất cả 2"))}<div class="rows">{rows_open}</div></section>
  <section class="wrap sec"><div class="g2"><div>{sh("Đề thi", more("Xem thêm"), "Làm cả đề hoặc một phần, có đồng hồ")}<div class="rows">{exams}</div></div>
  <div>{sh("Đề luyện tập", more("Xem thêm"), "Kiểm tra từng câu, xem lời giải ngay")}<div class="rows">{practice}</div></div></div></section>
  <section class="wrap sec">{row("Lịch sử thi", "3 bài đã nộp. Cao nhất 168 trên 200 ở TOPIK I, cấp 2.", go(), f'<span class="lic c-yel">{ic("trophy", 22)}</span>', cls="rows")}</section>'''
    return EX_CSS + page(body, active='thi', mtitle='Luyện thi', mactions=f'<a class="icb">{ic("clock", 21)}</a><a class="icb">{ic("bell", 21)}<i class="dot"></i></a><a class="icb">{avatar("M", "vocab", 32)}</a>')


@screen('S24', 'Đề theo format', '/exams/formats/$formatId', 'Luyện thi', 'SCR-C-EXAM-LIST', 'Khu: danh sách', 'Mới xuất bản trước, phân trang ở server; mỗi đề kèm dấu vết của chính người học.')
def s24():
    data = [('TOPIK II kỳ 96', 'Có lời giải, lời thoại, từ vựng', chip('Mới', 'gray')), ('TOPIK II kỳ 93', 'Có lời giải, lời thoại', '<span class="meta">Chưa làm</span>'),
            ('TOPIK II kỳ 91', 'Có lời giải, lời thoại, từ vựng', '<span class="meta">2 lượt, cao nhất 187</span>'), ('TOPIK II kỳ 89', 'Có lời giải', chip('Đang làm', 'accent')),
            ('TOPIK II kỳ 87', 'Có lời giải, lời thoại', '<span class="meta">1 lượt, 166</span>'), ('TOPIK II kỳ 85', 'Có lời giải', '<span class="meta">Chưa làm</span>')]
    rows = ''.join(row(t, f'104 câu, 180 phút. {s}', f'{e}{ic("cr", 18, 2.4, "lk")}', mini_sheet(), cls='wrapm') for t, s, e in data)
    sk = ''.join(chip(t, 'exam', i) for t, i in (('Nghe 50 câu, 60 phút', 'headph'), ('Đọc 50 câu, 70 phút', 'doc'), ('Viết 4 câu, 50 phút', 'pencil')))
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 mt8 hide-m">TOPIK II</h1><p class="lead mt8">Trung và cao cấp, cấp 3 đến 6. Điểm tối đa 300.</p><div class="cl gap8 mt16">{sk}</div>
  <div class="mt32">{seg(["Đề thi, 9", "Đề luyện tập, 6"], 0)}</div><div class="rows mt24">{rows}</div>
  <div class="mt24" style="text-align:center">{btn("Xem thêm đề", "s", "m")}</div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='TOPIK II', mback=True, mactions='')


@screen('S25', 'Trang đề', '/exams/$examId', 'Luyện thi', 'SCR-C-EXAM-DETAIL (+TAB-OVERVIEW/HISTORY/WORDS)', 'Chi tiết', 'Ba tab Tổng quan, Lịch sử, Từ vựng. Số liệu so trong cùng phạm vi (cả đề, Nghe, Đọc).')
def s25():
    kv = ''.join(f'<div><div class="meta">{k}</div><div class="h3 num" style="font-size:22px;margin-top:2px">{v}</div></div>' for k, v in (
        ('Số lượt, đã nộp', '3, 2'), ('Tỉ lệ đúng', '64%'), ('Tỉ lệ trả lời', '92%'), ('Cao nhất', '187'), ('Trung bình', '176'), ('Gần nhất', '181'),
        ('Tổng thời gian', '5:12:40'), ('Hoạt động gần nhất', '2 ngày trước')))
    marks = ''.join(row(t, s, go(''), f'<span class="lic c-yel">{ic("flag", 20)}</span>') for t, s in (
        ('Câu 12, Nghe', 'Ghi chú: nghe nhầm 어제 với 어재'), ('Câu 47, Đọc', 'Câu khó nhất, sai 2 lần'), ('Câu 50, Đọc', 'Bỏ trống ở cả hai lượt')))
    head = scaled(paper(fmt='TOPIK II', head='제96회 듣기', size='md', second=False), 320, 300, 1, 'hide-m')
    body = f'''<section class="band"><div class="wrap"><a class="more hide-m" style="color:var(--ink2);padding-top:28px">{ic("cl", 16, 2.6)}TOPIK II</a>
  <div class="ehead">{head}<div><div class="cl gap8">{chip("Đề thi", "gray")}{chip("Có lời giải", "gray")}{chip("Lời thoại", "gray")}{chip("Từ vựng", "gray")}</div>
  <h1 class="h1 mt16">TOPIK II kỳ 96</h1><p class="lead mt8">Nghe 50 câu trong 60 phút, Đọc 50 câu trong 70 phút, Viết 4 câu trong 50 phút.</p>
  <div class="cl mt24">{btn("Thi thử cả đề", "p", chev=True)}{btn("Thi một phần", "s")}{btn("Tải về máy", "g", icon="down")}</div>
  <p class="meta mt12">Đồng hồ thi thử không dừng được. Bấm bắt đầu sẽ hỏi lại.</p></div></div></div></section>
  <section class="wrap"><div class="mt24">{utabs(["Tổng quan", "Lịch sử, 3", "Từ vựng, 86"], 0)}</div>
  <div class="cl mt24" style="justify-content:space-between">{seg(["Cả đề", "Nghe", "Đọc"], 0)}<span class="meta hide-m">So các lượt cùng phạm vi</span></div>
  <div class="g4 mt24" style="row-gap:24px">{kv}</div>
  <div class="sec" style="padding-top:40px">{sh("Đã đánh dấu và ghi chú", more("Tất cả 5"))}<div class="rows">{marks}</div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='TOPIK II kỳ 96', mback=True, mactions=f'<a class="icb">{ic("down", 21)}</a>')


@screen('S26', 'Bài đang làm dở', '/exams/open', 'Luyện thi', 'SCR-C-EXAM-OPEN', 'Khu: danh sách', 'Bỏ lượt nằm trong menu ⋯, có xác nhận.')
def s26():
    rows = ''.join(f'''<div class="row wrapm" style="align-items:flex-start;padding:20px 0">{scaled(paper(fmt=t.split(" kỳ")[0], head="제102회 읽기", size="md", second=False), 96, 90, .3, "hide-m")}<span class="hide-d">{mini_sheet()}</span>
  <div class="rb"><div class="tt">{t}</div><div class="st">{s}</div><div class="mt12" style="max-width:360px">{bar(p, "exam")}</div><div class="meta mt8">{r}</div></div>
  <div class="end">{btn("Làm tiếp", "p", "m")}<a class="rbtn">{ic("more", 20)}</a></div></div>''' for t, s, r, p in OPEN)
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 s mt8 hide-m">Đang làm dở</h1><div class="rows mt24">{rows}</div>
  <div class="mt24">{tip("Câu trả lời lưu ngay trên máy và tự gửi khi có mạng. Lượt thi thử quá hạn sẽ được chấm phần đã lưu.", "wifi", "exam")}</div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Đang làm dở', mback=True, mactions='')


def qsheet(states):
    opts = ''.join(f'<div class="opt {c}"><b>{n}</b><span class="kr">{t}</span>{tag}</div>' for n, t, c, tag in states)
    return f'''<div class="qsheet"><div class="ins kr">[41~42] 다음을 읽고 물음에 답하십시오.</div>
  <div class="pas kr">저는 지난주에 친구와 같이 부산에 갔습니다. 바다를 보고 시장에서 생선을 먹었습니다. 날씨가 좋아서 사진도 많이 찍었습니다. 다음에는 가족과 같이 가고 싶습니다.</div>
  <div class="qq"><b>41.</b><span class="kr">이 사람은 왜 사진을 많이 찍었습니까?</span></div>{opts}</div>'''


def palette(mode='attempt'):
    cells = ''
    for i in range(31, 71):
        c = ''
        if mode == 'attempt':
            c = 'cur' if i == 41 else ('done' if i < 41 and i not in (36, 39) else '')
            c += ' mk' if i in (38, 47) else ''
        else:
            c = 'bad' if i in (35, 41, 47, 52, 58, 63) else ('' if i in (50, 69) else 'ok')
            c += ' mk' if i in (38, 47) else ''
        cells += f'<a class="{c}">{i}</a>'
    leg = ('<i style="background:var(--navbg)"></i>Đã trả lời', '<i style="background:var(--p)"></i>Đang xem', '<i style="background:var(--field)"></i>Chưa trả lời') if mode == 'attempt' else \
        ('<i style="background:var(--okbg)"></i>Đúng', '<i style="background:var(--badbg)"></i>Sai', '<i style="background:var(--field)"></i>Bỏ trống')
    return f'''<aside class="panel hide-m"><div class="cl" style="justify-content:space-between"><h2 class="h3">Phần Đọc, câu 31 đến 70</h2></div>
  <div class="qgrid mt16">{cells}</div><div class="legend mt16">{"".join(f"<span>{x}</span>" for x in leg)}<span><i style="background:var(--flag);border-radius:50%"></i>Đánh dấu</span></div>
  <div class="hr"></div><div class="cl gap8 meta">{ic("check", 18, 2.4, "ok")}Đã lưu trên máy, 0 câu chờ gửi</div></aside>'''


@screen('S27', 'Làm bài', '/exams/attempts/$attemptId', 'Luyện thi', 'SCR-C-EXAM-ATTEMPT, SCR-C-EXAM-PALETTE, SCR-C-EXAM-NOTE', 'Tập trung', 'Thi thử: chọn là lưu, không phản hồi. Luyện tập: thêm nút Kiểm tra từng câu.')
def s27():
    states = [('①', '바다가 좋아서', '', ''), ('②', '날씨가 좋아서', 'on', ''), ('③', '친구가 좋아서', '', ''), ('④', '생선이 맛있어서', '', '')]
    bar_top = focusbar('TOPIK I kỳ 102', f'<span class="timer">{ic("clock", 18, 2.4)}38:20</span>{btn("Nộp bài", "p", "sm")}', center=f'<span class="hide-m">{chip("Đọc", "gray")}</span>')
    tools = f'<div class="cl gap8 mt16">{btn("Đánh dấu", "s", "sm", "flag")}{btn("Ghi chú", "s", "sm", "note")}</div>'
    xbar = f'''<div class="xbar"><div>{btn("Câu trước", "s", "m icm", "cl")}<span class="sp"></span><span class="meta num hide-m" style="font-weight:600">Câu 41, đã trả lời 23 trên 70</span>
  <a class="btn s m hide-d" style="min-width:0">{ic("grid", 20)}<span>41 trên 70</span></a><span class="sp"></span>{btn("Câu sau", "s", "m icm", chev=True)}</div></div>'''
    body = f'''{bar_top}<div class="att"><div>{qsheet(states)}{tools}</div>{palette()}</div>{xbar}'''
    return EX_CSS + page(body, mode='focus')


@screen('S28', 'Kết quả bài thi', '/exams/attempts/$attemptId/result', 'Luyện thi', 'SCR-C-EXAM-RESULT', 'Kết quả', 'Cấp độ ước tính chỉ có ở thi thử cả đề; điểm luôn kèm điểm tối đa của phạm vi.')
def s28():
    trend = ''.join(f'<div><i class="{"on" if i == 2 else ""}" style="height:{h}%"></i></div>' for i, h in enumerate((58, 70, 84)))
    body = f'''<section class="band"><div class="wrap" style="max-width:1040px;padding:40px 24px 48px">
  <div class="cl" style="justify-content:space-between;gap:28px;align-items:center"><div><div class="meta" style="font-weight:600">TOPIK I kỳ 102, thi thử cả đề</div>
  <div class="score mt12"><b class="num">168</b><span>trên 200 điểm</span></div><p class="lead mt12">Cao hơn lượt trước 13 điểm. Ước tính đạt cấp 2.</p></div>
  <div class="medal"><div style="text-align:center"><span style="font-size:14px">Cấp</span><br><b>2</b></div></div></div>
  <div class="cl mt32">{btn("Xem lại bài", "p", chev=True)}{btn("Làm lại", "s")}</div></div></section>
  <section class="wrap sec" style="max-width:1040px"><div class="g2"><div>{sh("Từng phần")}<div class="rows">
  {row("Nghe", "24 trên 30 câu đúng", '<b class="num" style="font-size:20px">82<span class="meta"> / 100</span></b>', f'<span class="lic c-exam">{ic("headph", 22)}</span>')}
  {row("Đọc", "31 trên 40 câu đúng, bỏ trống 2", '<b class="num" style="font-size:20px">86<span class="meta"> / 100</span></b>', f'<span class="lic c-exam">{ic("doc", 22)}</span>')}</div>
  <div class="stats mt32">{stat("79%", "Tỉ lệ đúng")}{stat("68 trên 70", "Đã trả lời")}{stat("1:32:10", "Thời gian")}</div></div>
  <div>{sh("Ba lượt gần nhất", "", "Cùng phạm vi cả đề")}<div class="chartbars" style="height:180px">{trend}</div>
  <div class="chartx"><span>142, 21/11</span><span>155, 30/11</span><span>168, hôm nay</span></div>
  <p class="meta mt16">Cấp độ là ước tính theo thang điểm của đề, không phải kết quả chính thức.</p></div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Kết quả', mback=True, mactions='', tabs=False, footer=False)


@screen('S29', 'Xem lại đáp án', '/exams/attempts/$attemptId/review', 'Luyện thi', 'SCR-C-EXAM-REVIEW', 'Tập trung', 'Lọc Sai, Chưa trả lời, Đúng, Đã đánh dấu; đáp án và lời giải chỉ hiện ở bài đã nộp.')
def s29():
    states = [('①', '바다가 좋아서', 'bad', '<span class="tag bad">Bạn chọn</span>'), ('②', '날씨가 좋아서', 'ok', '<span class="tag ok">Đáp án</span>'), ('③', '친구가 좋아서', '', ''), ('④', '생선이 맛있어서', '', '')]
    words = ''.join(chip(f'<span class="kr">{k}</span>&nbsp;{v}', 'gray') for k, v in (('날씨', 'thời tiết'), ('사진', 'ảnh'), ('찍다', 'chụp')))
    explain = f'''<div class="explain mt16"><h3 class="h3">Lời giải</h3><p class="body mt8">Câu thứ ba nói “<span class="kr">날씨가 좋아서 사진도 많이 찍었습니다</span>”: vì trời đẹp nên chụp nhiều ảnh. Đáp án ②.</p>
  <div class="cl gap8 mt12">{words}</div><div class="hr" style="margin:16px 0"></div><div class="cl gap8 meta">{ic("note", 18)}Ghi chú của bạn: đọc vội câu đầu nên chọn ①.</div></div>'''
    filt = seg(['Tất cả 70', 'Sai 13', 'Bỏ trống 2', 'Đúng 55', 'Đánh dấu 2'], 1)
    bar_top = focusbar('Xem lại: TOPIK I kỳ 102', btn('Kết quả', 's', 'sm'), left_icon='cl', center=f'<span class="hide-m">{chip("Đọc", "gray")}</span>')
    xbar = f'''<div class="xbar"><div>{btn("Câu sai trước", "s", "m icm", "cl")}<span class="sp"></span><span class="meta num" style="font-weight:600">Câu sai 3 trên 13</span><span class="sp"></span>{btn("Câu sai sau", "s", "m icm", chev=True)}</div></div>'''
    body = f'''{bar_top}<div class="wrap" style="padding-top:20px;overflow-x:auto">{filt}</div><div class="att" style="padding-top:20px"><div>{qsheet(states)}{explain}</div>{palette("review")}</div>{xbar}'''
    return EX_CSS + page(body, mode='focus')


@screen('S30', 'Lịch sử thi', '/exams/history', 'Luyện thi', 'SCR-C-EXAM-HISTORY', 'Khu: danh sách', 'Mọi đề của một format; lượt của bản đề cũ có nhãn riêng.')
def s30():
    data = [('TOPIK I kỳ 102', 'Thi thử cả đề, 1 giờ 32 phút, hôm nay', '168 / 200', chip('Cấp 2', 'gray')),
            ('TOPIK I kỳ 101', 'Luyện tập phần Đọc, 48 phút, 02/12', '31 / 40 câu', ''),
            ('TOPIK I kỳ 100', 'Thi thử cả đề, 1 giờ 37 phút, 30/11', '155 / 200', chip('Cấp 2', 'gray')),
            ('TOPIK I kỳ 99', 'Thi thử cả đề, 1 giờ 40 phút, 21/11', '142 / 200', chip('Bản đề cũ', 'gray'))]
    rows = ''.join(row(t, s, f'{c}<b class="num" style="font-size:17px">{sc}</b>', mini_sheet(), cls='wrapm') for t, s, sc, c in data)
    body = f'''<section class="wrap" style="max-width:960px"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Luyện thi</a>
  <h1 class="h1 s mt8 hide-m">Lịch sử thi</h1><div class="cl mt24" style="justify-content:space-between">{seg(["TOPIK I", "TOPIK II"], 0)}{seg(["Cả đề", "Nghe", "Đọc"], 0)}</div>
  <div class="stats mt32">{stat("168", "Cao nhất")}{stat("155", "Trung bình")}{stat("+13", "So với lượt trước", "ok")}</div>
  <div class="sec" style="padding-top:36px">{sh("Tháng 12 và tháng 11")}<div class="rows">{rows}</div></div></section>'''
    return EX_CSS + page(body, active='thi', mtitle='Lịch sử thi', mback=True, mactions='')

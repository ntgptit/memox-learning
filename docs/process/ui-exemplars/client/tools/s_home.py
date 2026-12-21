from kit import *


def next_controls(n, on, next_label):
    return (f'<div class="ctl">{rbtn("cl", off=(on == 0))}{dots(n, on)}'
            f'<a class="btn s m hide-m">{next_label}{ic("cr", 18, 2.4)}</a><span class="hide-d">{rbtn("cr")}</span></div>')


def home_top():
    return f'''<div class="toprow"><span class="greet">Chào buổi tối, Maya</span><span class="sp"></span>
  <a class="pill">{streak_icon(22)}15 ngày liên tiếp</a><a class="pill">{ring(30)}<span class="hide-m">Hôm nay&nbsp;</span>12 trên 40 thẻ</a></div>'''


def slide_exam():
    chip_html = glass(f'{ic("clock", 18, 2.2)}Còn 38:20', 'bottom:64px;right:-48px')
    return dict(
        label='Việc 1 trên 4, đề đang làm dở', title='Làm tiếp đề TOPIK I kỳ 102',
        sub='Thi thử cả đề, bạn đã trả lời 23 trên 70 câu. Đồng hồ vẫn đang chạy, nên làm tiếp trước.',
        prog=f'<div style="max-width:420px" class="mt16">{bar(33, "exam")}<div class="meta mt8">23 trên 70 câu, phần Đọc</div></div>',
        obj=paper(chip_html=chip_html, passage='<p class="kr">저는 주말마다 공원에 갑니다. 공원에서 친구와 같이 (   ) 운동을 합니다.</p>'), cta=btn('Làm tiếp', 'p', chev=True) + btn('Xem đề', 's', cls='hide-m'),
        nxt='Việc sau: bài giao lớp 2A')


@screen('S05', 'Học (trang chủ)', '/study', 'Học', 'SCR-C-HOME', 'Khu: trang gốc', 'Việc tiếp theo trượt qua mọi việc theo ưu tiên; dưới là Lớp, Bộ thẻ, Truyện, Luyện thi, Bộ mẫu, Công cụ.')
def s05():
    s = slide_exam()
    hero = f'''<section class="band"><div class="wrap">{home_top()}
  <div class="hero2"><div class="txt"><div class="meta" style="font-weight:600">{s["label"]}</div><h1 class="h1 mt8">{s["title"]}</h1>
    <p class="lead mt16" style="max-width:520px">{s["sub"]}</p>{s["prog"]}</div>
    <div class="obj">{s["obj"]}</div>
    <div class="cta"><div class="cl gap16" style="row-gap:16px">{s["cta"]}<span class="sp"></span>{next_controls(4, 0, s["nxt"])}</div></div></div></div></section>'''
    classes = f'''<section class="sec wrap">{sh("Lớp của tôi", more("Lớp học"))}
  <div class="g2" style="gap:24px">{ticket(CLASSES[0])}{ticket(CLASSES[1])}</div>
  <a class="row" style="border-top:0"><span class="lic c-class">{ic("key", 22)}</span><span class="rb"><span class="tt">Vào lớp bằng mã</span><span class="st">Nhập mã 8 ký tự giáo viên gửi cho bạn</span></span>{go()}</a></section>'''
    decks = f'''<section class="sec wrap">{sh("Bộ thẻ đang học", more("Tất cả bộ thẻ"))}<div class="g5">{"".join(cover(d) for d in DECKS)}</div></section>'''
    stories = f'''<div>{sh("Đọc tiếp", more("Truyện"))}<div class="cl hs" style="gap:28px;align-items:flex-start;flex-wrap:nowrap">{book("train")}{book("door")}{book("umbrella")}</div></div>'''
    exams = f'''<div>{sh("Luyện thi TOPIK", more("Khu thi"))}<div class="rows">
  {row("TOPIK I kỳ 102", "Đang làm, câu 23 trên 70", go("Làm tiếp"), mini_sheet())}
  {row("TOPIK II kỳ 96", "Đề thi mới, chưa làm lần nào", go("Bắt đầu"), mini_sheet("vocab"))}
  {row("Lịch sử thi", "3 bài đã nộp, cao nhất 168 điểm", go(""), f'<span class="lic c-yel">{ic("trophy", 22)}</span>')}</div></div>'''
    curated = f'''<div>{sh("Bộ thẻ mẫu", more("Thư viện"))}<div class="rows">
  {row('<span class="kr">공항에서</span>', "Ở sân bay, 40 thẻ", go("Xem"), syl("공", "exam"))}
  {row('<span class="kr">병원에서</span>', "Ở bệnh viện, 32 thẻ", go("Xem"), syl("병", "class"))}
  {row('<span class="kr">카페에서</span>', "Gọi đồ ở quán cà phê, 28 thẻ", go("Xem"), syl("카", "story"))}</div></div>'''
    tools = f'''<div>{sh("Công cụ")}<div class="cl gap8">{btn("Tìm thẻ", "s", "m", "search")}{btn("Nhập thẻ", "s", "m", "down")}{btn("Tạo bộ", "s", "m", "plus")}</div>
  <div class="hide-m mt32"><h3 class="h3">Hoạt động</h3><p class="meta mt4">Hôm qua học 18 phút, 42 thẻ. Bảy ngày qua thuộc thêm 36 thẻ.</p>{more("Xem tiến độ")}</div></div>'''
    body = hero + classes + decks + f'<section class="sec wrap"><div class="g2">{stories}{exams}</div></section>' + \
        f'<section class="sec wrap"><div class="g2">{curated}{tools}</div></section>'
    return page(body, active='hoc')


def slide_card(kind):
    """Bốn dạng slide của Việc tiếp theo, dùng cho bảng biến thể."""
    if kind == 'exam':
        s = slide_exam()
        return s['label'], s['title'], s['obj'], 'Làm tiếp'
    if kind == 'learn':
        ch = glass(f'<span class="meta" style="color:var(--oink2)">Ghép cặp</span><b>8 trên 20</b>', 'bottom:-20px;right:28px')
        return ('Việc 2 trên 4, lượt học đang dở', 'Tiếp tục học mới: Món ăn Hàn Quốc',
                flashcard('비빔밥', 'bi-bim-bap', chip_html=ch, foot=('Game: Ghép cặp', 'Tiếp tục')), 'Tiếp tục')
    if kind == 'assign':
        c = CLASSES[0]
        obj = f'<div style="width:420px;max-width:100%">{ticket(c, notch="var(--mist)")}</div>'
        return 'Việc 3 trên 4, bài giao của lớp', 'Làm bài giao: Đề luyện tập 05', obj, 'Làm bài'
    deck_rows = ''.join(f'<div class="cl" style="gap:10px;margin-top:10px;flex-wrap:nowrap"><span style="width:140px;flex:none" class="meta">{n}</span><div style="flex:1;min-width:0">{bar(p)}</div><b class="num" style="width:24px;text-align:right">{v}</b></div>'
                        for n, p, v in (('Món ăn Hàn Quốc', 100, 6), ('Business English', 50, 3), ('Japanese N3', 50, 3)))
    return 'Việc 4 trên 4, thẻ đến hạn', 'Ôn tập 16 thẻ trong 4 bộ', flashcard('국수', 'guk-su') + f'<div style="width:420px;max-width:100%;margin-top:56px">{deck_rows}</div>', 'Ôn tập ngay'


@screen('S05b', 'Học: bốn dạng của Việc tiếp theo', '/study', 'Học', 'SCR-C-HOME', 'Biến thể', 'Mỗi slide mang vật thể của trụ cột: tờ đề, thẻ học, vé lớp, chồng thẻ ôn.')
def s05b():
    cards = ''
    for k in ('exam', 'learn', 'assign', 'review'):
        label, title, obj, cta = slide_card(k)
        cards += f'''<div class="panel mist" style="display:flex;flex-direction:column;gap:18px;align-items:flex-start;min-height:640px;overflow:hidden">
  <div class="meta" style="font-weight:600">{label}</div><h2 class="h2">{title}</h2>
  <div style="flex:1;display:grid;grid-template-columns:minmax(0,1fr);place-items:center;width:100%;padding:24px 0">{obj}</div>{btn(cta, "p", chev=True)}</div>'''
    return page(f'<section class="wrap sec"><div class="g2" style="gap:32px">{cards}</div></section>', active='hoc', footer=False)

from kit import *

ST_CSS = '''<style>
.cardx .f{display:flex;flex-direction:column;gap:0}
.mean{margin-top:22px;padding-top:18px;border-top:1px dashed #E3DFF0}
.mean b{font-size:30px;font-weight:700;letter-spacing:-.01em;display:block}
.mean p{font-size:16px;color:#5E5A7A;margin-top:8px;line-height:1.55}
.hidebox{margin-top:30px;height:96px;border-radius:18px;background:repeating-linear-gradient(-45deg,#F3F0FC 0 12px,#ECE8F9 12px 24px);display:grid;place-items:center;color:#8D89A6;font-weight:600}
.prompt{font-size:44px;font-weight:700;letter-spacing:-.02em;margin-top:40px;line-height:1.15}
.game{display:grid;grid-template-columns:1fr 1fr;gap:16px;width:100%;max-width:760px}
.gt{border:1.5px solid var(--btnline);border-radius:22px;padding:22px;display:flex;gap:16px;align-items:flex-start;background:var(--surface)}
.gt.on{border-color:var(--p);box-shadow:0 0 0 4px rgba(91,63,228,.12)}
.gt .lic{width:52px;height:52px;border-radius:15px}
.feedback{width:100%;max-width:620px;border-radius:20px;padding:16px 18px;display:flex;align-items:center;gap:12px;font-weight:600}
.split{width:min(620px,100%);height:440px;border-radius:28px;overflow:hidden;display:grid;grid-template-rows:1fr 1fr;background:var(--obj);color:var(--oink);border:1px solid #ECE8F7;box-shadow:0 44px 70px -34px var(--shadow)}
.split>div{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;position:relative}
.split>div+div{background:#F7F5FF;border-top:2px solid color-mix(in srgb,var(--p) 55%,transparent)}
.split .lg{position:absolute;top:16px;left:18px}
.bigplay{width:76px;height:76px;border-radius:50%;background:var(--p);color:#fff;display:grid;place-items:center;box-shadow:0 18px 30px -14px rgba(91,63,228,.9),inset 0 -3px 0 rgba(0,0,0,.2)}
.week{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;text-align:center}
.week div{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:13px;color:var(--ink3);font-weight:500}
.week i{width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:var(--field)}
@media (max-width:719px){
 .mean b{font-size:24px}.prompt{font-size:32px;margin-top:30px}
 .game{grid-template-columns:1fr}.gt{padding:16px}.split{height:420px}.week i{width:34px;height:34px}.week div{font-size:14px}}
</style>'''

TINT = {'Món ăn Hàn Quốc': 'exam', 'Business English': 'story', 'Giao thông công cộng': 'class', 'Japanese N3': 'yel', 'Du lịch Seoul': 'progress'}


def card_custom(inner, deck='Món ăn Hàn Quốc', stack=True):
    back = '<div class="b2"></div><div class="b1"></div>' if stack else ''
    return f'''<div class="fc cardx">{back}<div class="f"><div class="fh"><span class="dk">{deck}</span><span class="spk">{ic("spk", 21)}</span></div>
  <div class="rule"></div>{inner}</div></div>'''


def session(title, pct, right, body, extra=''):
    return ST_CSS + page(focusbar(title, right, progress=pct) + f'<div class="focusmain">{body}</div>{extra}', mode='focus')


@screen('S06', 'Hôm nay', '/study/today', 'Học', 'SCR-C-TODAY', 'Trang con', 'Mở khi Ôn tập/Học mới có từ hai bộ gốc trở lên.')
def s06():
    due = [('Món ăn Hàn Quốc', 6, 2), ('Business English', 3, 0), ('Japanese N3', 3, 0), ('Giao thông công cộng', 2, 3)]
    rows = ''.join(row(n, f'{d} thẻ đến hạn' + (f', {nw} thẻ mới' if nw else ''), btn('Ôn', 's', 'sm'),
                       syl(n[0], TINT[n])) for n, d, nw in due)
    new = ''.join(row(n, f'{nw} thẻ mới', btn('Học', 't', 'sm'), syl(n[0], TINT[n])) for n, nw in (('Du lịch Seoul', 10), ('Giao thông công cộng', 3), ('Món ăn Hàn Quốc', 2)))
    days = ''.join(f'<div><i>{streak_day(24) if on else ""}</i>{d}</div>' for d, on in (('T2', 1), ('T3', 1), ('T4', 1), ('T5', 0), ('T6', 0), ('T7', 0), ('CN', 0)))
    side = f'''<aside class="panel mist"><div class="cl" style="gap:16px">{ring(30, 64)}<div><div class="h3">Tiến độ hôm nay</div><div class="meta">12 trên 40 thẻ, 30%</div></div></div>
  <div class="week mt24">{days}</div><a class="row" style="border:0;margin-top:8px"><span class="rb"><span class="tt cl gap8" style="flex-wrap:nowrap">{streak_icon(20)}15 ngày liên tiếp</span><span class="st">Kỷ lục 32 ngày</span></span>{go()}</a></aside>'''
    body = f'''<section class="wrap sec" style="padding-top:40px"><div class="side"><div>
  <a class="more hide-m" style="color:var(--ink2)">{ic("cl", 16, 2.6)}Học</a>
  <h1 class="h1 s mt8">Hôm nay</h1><p class="lead mt8">Thứ Tư, 9 tháng 12. 14 thẻ đến hạn trong 4 bộ, 15 thẻ mới trong 3 bộ.</p>
  <div class="cl mt24">{btn("Ôn tất cả 14 thẻ", "p", chev=True)}{btn("Học 15 thẻ mới", "s")}</div>
  <div class="sec" style="padding-top:40px">{sh("Đến hạn ôn")}<div class="rows">{rows}</div></div>
  <div class="sec" style="padding-top:40px">{sh("Thẻ mới")}<div class="rows">{new}</div></div></div>{side}</div></section>'''
    return ST_CSS + page(body, active='hoc', mtitle='Hôm nay', mback=True, mactions='')


@screen('S07', 'Học mới (phiên)', '/decks/$deckId/learn', 'Phiên học', 'SCR-C-LEARN', 'Tập trung', 'Cũng là /decks/learn (học từ gốc). Thẻ mới hiện cả hai mặt, rồi tới vòng game.')
def s07():
    inner = '''<div class="w kr" style="font-size:var(--wpx)">비빔밥</div><div class="ro">bi-bim-bap</div>
  <div class="mean"><b>cơm trộn</b><p><span class="kr">점심에 비빔밥을 먹었어요.</span><br>Trưa nay tôi đã ăn cơm trộn.</p></div>'''
    body = f'''<div class="meta" style="font-weight:600">Thẻ mới 4 trên 10</div>{card_custom(inner)}
  <div class="cl" style="justify-content:center">{btn("Đã biết, bỏ qua", "s")}{btn("Học từ này", "p", chev=True)}</div>
  <p class="meta hide-m">Học xong 10 thẻ mới sẽ tới vòng Ghép cặp và Điền từ.</p>'''
    return session('Học mới: Món ăn Hàn Quốc', 40, f'<span class="meta num hide-m">4 trên 10</span><a class="icb">{ic("more", 22)}</a>', body)


@screen('S08', 'Ôn tập: chọn cách ôn', '/decks/$deckId/review', 'Phiên học', 'SCR-C-REVIEW-GAME-PICKER', 'Tập trung', 'Hỏi trước mỗi vòng; game vòng trước có nhãn “Lần trước”.')
def s08():
    games = [('flip', 'vocab', 'Nhớ lại', 'Xem nghĩa, tự nhớ từ rồi tự chấm Nhớ hay Quên.', True),
             ('list', 'exam', 'Chọn đáp án', 'Chọn từ đúng trong bốn lựa chọn.', False),
             ('link', 'class', 'Ghép cặp', 'Năm cặp từ và nghĩa mỗi lượt.', False),
             ('keyboard', 'story', 'Điền từ', 'Gõ lại từ vựng từ nghĩa cho sẵn.', False)]
    tiles = ''.join(f'''<a class="gt {"on" if on else ""}"><span class="lic c-{t}">{ic(i, 26)}</span><span><span class="h3" style="display:flex;gap:8px;align-items:center">{n}{chip("Lần trước", "gray") if on else ""}</span>
  <span class="meta" style="display:block;margin-top:4px">{d}</span></span></a>''' for i, t, n, d, on in games)
    body = f'''<div style="text-align:center"><h1 class="h1 s">Ôn 14 thẻ bằng cách nào?</h1><p class="lead mt8">Cách hỏi khác nhau, mỗi thẻ vẫn chỉ tính đúng hoặc sai.</p></div>
  <div class="game">{tiles}</div>{btn("Bắt đầu với Nhớ lại", "p", chev=True)}'''
    return session('Ôn tập: 4 bộ', None, '', body)


@screen('S09', 'Ôn tập: Nhớ lại', '/decks/$deckId/review', 'Phiên học', 'SCR-C-GAME-RECALL', 'Tập trung', 'Hiện nghĩa, che từ; bấm Hiện rồi tự chấm. Đếm ngược mặc định 10 giây.')
def s09():
    inner = f'''<div class="prompt">canh kim chi</div><div class="meta" style="color:#5E5A7A">món ăn, danh từ</div>
  <div class="mean"><div class="kr w" style="margin-top:0">김치찌개</div><p>gim-chi-jji-gae</p></div>'''
    body = f'''<div class="cl" style="justify-content:space-between;width:100%;max-width:620px"><span class="meta" style="font-weight:600">Thẻ 7 trên 14</span>
  <span class="chip c-gray">{ic("clock", 15, 2.2)}Đã hiện</span></div>{card_custom(inner)}
  <div class="grade" style="grid-template-columns:1fr 1fr"><a class="c-bad">Quên<span>Thẻ về hộp đầu</span></a><a class="c-ok">Nhớ<span>Lên hộp tiếp theo</span></a></div>'''
    return session('Ôn tập: Món ăn Hàn Quốc', 50, f'<a class="icb">{ic("pencil", 20)}</a><a class="icb">{ic("more", 22)}</a>', body)


@screen('S10', 'Ôn tập: Chọn đáp án', '/decks/$deckId/review', 'Phiên học', 'SCR-C-GAME-GUESS', 'Tập trung', 'Trạng thái vừa chọn đúng.')
def s10():
    inner = '<div class="w kr" style="font-size:var(--wpx)">떡볶이</div><div class="ro">tteok-bok-ki</div>'
    ans = [('1', 'bánh gạo cay', 'ok'), ('2', 'cơm cuộn rong biển', ''), ('3', 'mì lạnh', ''), ('4', 'thịt bò xào', '')]
    answers = ''.join(f'<a class="ans {c}"><span class="k">{k}</span>{t}{ic("check", 20, 2.6, "ok") if c else ""}</a>' for k, t, c in ans)
    body = f'''<span class="meta" style="font-weight:600">Thẻ 8 trên 14</span>{card_custom(inner)}<div class="answers">{answers}</div>
  <div class="feedback c-ok">{ic("check", 22, 2.6)}Đúng rồi<span class="sp"></span>{btn("Tiếp", "p", "m", chev=True)}</div>'''
    return session('Ôn tập: Món ăn Hàn Quốc', 57, f'<a class="icb">{ic("more", 22)}</a>', body)


@screen('S11', 'Ôn tập: Ghép cặp', '/decks/$deckId/review', 'Phiên học', 'SCR-C-GAME-MATCH', 'Tập trung', 'Năm thẻ mỗi lượt; ghép sai trước thì thẻ tính sai.')
def s11():
    left = [('김밥', 'done'), ('냉면', 'sel'), ('불고기', ''), ('잡채', ''), ('만두', '')]
    right = [('thịt bò xào', ''), ('cơm cuộn rong biển', 'done'), ('miến trộn', ''), ('mì lạnh', ''), ('bánh xếp hấp', '')]
    tiles = ''.join(f'<a class="mt {a[1]} kr">{a[0]}</a><a class="mt {b[1]}" style="font-size:16px">{b[0]}</a>' for a, b in zip(left, right))
    body = f'''<div style="text-align:center"><h1 class="h1 s">Ghép từ với nghĩa</h1><p class="meta mt8">Lượt 2 trên 3, đã ghép 1 trên 5 cặp</p></div>
  <div class="match">{tiles}</div>'''
    return session('Ôn tập: Món ăn Hàn Quốc', 64, f'<a class="icb">{ic("more", 22)}</a>', body)


@screen('S12', 'Ôn tập: Điền từ', '/decks/$deckId/review', 'Phiên học', 'SCR-C-GAME-FILL', 'Tập trung', 'Gõ sai rồi thử lại hoặc xem đáp án thì tính sai.')
def s12():
    inner = f'''<div class="prompt">mì lạnh</div><div class="meta" style="color:#5E5A7A">món ăn, danh từ, 2 âm tiết</div>
  <div class="mt32" style="display:flex;gap:10px"><span class="slot fill kr">냉</span><span class="slot kr">&nbsp;</span></div>'''
    body = f'''<span class="meta" style="font-weight:600">Thẻ 10 trên 14</span>{card_custom(inner)}
  <div style="width:100%;max-width:620px">{field("Gõ từ tiếng Hàn", "냉", kind="focus", end=f'<span class="kbd hide-m">Enter</span>')}</div>
  <div class="cl" style="justify-content:center">{btn("Xem đáp án", "g")}{btn("Kiểm tra", "p")}</div>'''
    return session('Ôn tập: Món ăn Hàn Quốc', 71, f'<a class="icb">{ic("more", 22)}</a>', body)


@screen('S13', 'Hoàn thành vòng học', '/decks/$deckId/review', 'Phiên học', 'SCR-C-REVIEW-COMPLETE, SCR-C-LEARN-COMPLETE', 'Tập trung', 'Cùng bố cục cho Học mới xong và Ôn tập xong.')
def s13():
    wrong = ''.join(row(f'<span class="kr">{w}</span>', m, f'<span class="chip c-bad">Quên</span>', syl(w[0], 'exam')) for w, m in (('잡채', 'miến trộn'), ('순두부', 'đậu phụ non'), ('된장찌개', 'canh tương đậu')))
    body = f'''<div style="text-align:center;display:flex;flex-direction:column;align-items:center;gap:14px">{illustration("done", 140)}
  <h1 class="h1 s">Xong vòng ôn, 14 thẻ</h1><p class="lead">2 thẻ vừa thuộc trong vòng này.</p></div>
  <div class="stats" style="justify-content:center">{stat("11", "Nhớ", "ok")}{stat("3", "Quên", "bad")}{stat("6 phút", "Thời gian")}</div>
  <div style="width:100%;max-width:620px">{sh("Ôn lại thẻ vừa quên")}<div class="rows">{wrong}</div></div>
  <div class="cl" style="justify-content:center">{btn("Ôn lại 3 thẻ", "p")}{btn("Về trang Học", "s")}</div>'''
    return session('Ôn tập: Món ăn Hàn Quốc', 100, '', body)


@screen('S14', 'Tự phát', '/decks/$deckId/auto-play', 'Phiên học', 'SCR-C-AUTOPLAY', 'Tập trung', 'Hai mặt cùng lúc, chỉ đọc mặt trước; điều khiển duy nhất là tạm dừng.')
def s14():
    body = f'''<span class="meta" style="font-weight:600">Thẻ 12 trên 24</span>
  <div class="split"><div><span class="lg chip c-gray">Tiếng Hàn</span><span class="kr" style="font-size:64px;font-weight:700">여권</span>
  <span class="cl" style="color:#5B3FE4;font-weight:600;font-size:15px">{ic("spk", 20)}Đang đọc</span></div>
  <div><span class="lg chip c-gray">Tiếng Việt</span><span style="font-size:34px;font-weight:700">hộ chiếu</span></div></div>
  <a class="bigplay">{ic("pause", 30, 2.8)}</a><p class="meta">Chạm vào thẻ hoặc nút để tạm dừng.</p>'''
    return session('Tự phát: Du lịch Seoul', 50, '', body)

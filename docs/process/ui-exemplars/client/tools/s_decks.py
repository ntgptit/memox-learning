from kit import *

DK_CSS = '''<style>
.ph{display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding-top:36px}
.ph .h1{margin-right:8px}
.dhead{display:grid;grid-template-columns:340px minmax(0,1fr);gap:48px;align-items:center;padding:28px 0 8px}
.dhead .cvw{--ch:232px;--ci:150px}.dhead .cv .cw{font-size:40px}
.menu{position:absolute;right:0;top:56px;width:280px;border-radius:20px;background:var(--surface);border:1px solid var(--line);box-shadow:0 30px 60px -28px rgba(25,21,54,.45);padding:8px;z-index:6}
.menu a{display:flex;align-items:center;gap:12px;height:44px;padding:0 12px;border-radius:12px;font-size:15px;font-weight:500}
.menu a span{margin-left:auto;font-size:13px;color:var(--ink3);font-weight:500}
.menu a.dis{color:var(--ink3)}.menu a.del{color:var(--bad)}.menu a.hl{background:var(--field)}
.menu hr{border:0;border-top:1px solid var(--line);margin:6px 4px}
.ftwo{display:grid;grid-template-columns:minmax(0,1fr) 380px;gap:56px;align-items:start;padding-top:28px}
.ftwo.wide{grid-template-columns:minmax(0,1fr) 440px}
.fstack{display:flex;flex-direction:column;gap:20px}
.pair{display:grid;grid-template-columns:1fr auto 1fr;gap:12px;align-items:end}
.sticky{position:sticky;top:88px}
.actbar{display:flex;gap:12px;justify-content:flex-end;padding:20px 0;border-top:1px solid var(--line);margin-top:32px}
.map th select,.map th .fi{min-height:40px;font-size:14px}
@media (max-width:719px){
 .ph{padding-top:16px;gap:12px}
 .dhead{grid-template-columns:minmax(0,1fr);gap:20px;padding-top:12px}.dhead .cvw{--ch:180px;--ci:120px}.dhead .cv .cw{font-size:30px}
 .ftwo,.ftwo.wide{grid-template-columns:minmax(0,1fr);gap:28px;padding-top:16px}.sticky{position:static}
 .pair{grid-template-columns:minmax(0,1fr)}.pair .swap{justify-self:start}
 .actbar{position:sticky;bottom:0;background:var(--page);margin:24px -16px 0;padding:12px 16px;justify-content:stretch;flex-wrap:wrap-reverse}.actbar .btn{flex:1 1 auto}
 .wiz>span:not(.on){display:none}.wiz>i{display:none}.wiz b{font-size:14px}
 .menu{display:none}}
</style>'''

CURATED = [
    dict(name='Ở sân bay', pair='KO → VI', word='공항에서', kr=True, img='suitcase', total=40, due=0, new=0, learned=0, tint='#E6F1FF', e1='#D5E5FB', e2='#C4D8F4'),
    dict(name='Ở bệnh viện', pair='KO → VI', word='병원에서', kr=True, img='stetho', total=32, due=0, new=0, learned=0, tint='#E3F6EE', e1='#CFEBDF', e2='#BCDFD0'),
    dict(name='Gọi đồ ở quán cà phê', pair='KO → VI', word='카페에서', kr=True, img='tea', total=28, due=0, new=0, learned=0, tint='#FFEDE3', e1='#F9DECF', e2='#F1CDBB'),
    dict(name='Đi chợ', pair='KO → VI', word='시장에서', kr=True, img='produce', total=30, due=0, new=0, learned=0, tint='#FFF4D2', e1='#F8E7B4', e2='#EFD993'),
    dict(name='Ở công ty', pair='KO → VI', word='회사에서', kr=True, img='laptop', total=36, due=0, new=0, learned=0, tint='#EFEBFF', e1='#E0DAFA', e2='#D0C8F2'),
    dict(name='Bốn mùa', pair='KO → VI', word='계절', kr=True, img=None, more='봄, 여름, 가을', total=24, due=0, new=0, learned=0, tint='#E3F6EE', e1='#CFEBDF', e2='#BCDFD0'),
    dict(name='Thời tiết', pair='KO → VI', word='날씨', kr=True, img='umbrella', total=26, due=0, new=0, learned=0, tint='#E7F1FF', e1='#D5E5FB', e2='#C4D8F4'),
    dict(name='Ở thư viện', pair='KO → VI', word='도서관', kr=True, img='book', total=22, due=0, new=0, learned=0, tint='#E3F6EE', e1='#CFEBDF', e2='#BCDFD0'),
]


def curated_tile(d):
    return f'''<div class="cvw">{cover(d, caption=False)}<div class="cv-t">{d["name"]}</div>
  <div class="cv-s"><span>{d["total"]} thẻ</span><a class="go">Xem{ic("cr", 16, 2.6)}</a></div></div>'''


def deck_tabs(active):
    return seg(['Của tôi', 'Bộ thẻ mẫu'], active)


# Trang Bộ thẻ: chủ dự án chọn hướng C ngày 2026-12-23 (docs/plans/2026-12-23-decks-hub-stage-design.md). Cùng công thức với S23: một khối tối giữ bước học,
# phần còn lại phẳng; điện thoại xếp hàng, từ 768 px xếp bìa. Khối tối dùng lại CSS `.xst` của s_exams.HUB_CSS.
DKH_CSS = """<style>
.dkh .ph{padding-top:8px}.dkh .ph .h1{margin-right:8px}.dkic{display:none;gap:4px}
.dkst{height:312px;margin-top:28px}.dkst .xw{width:560px}.dkst .xsc{margin-top:22px}.dkst .xmeta{margin-top:10px}.dkst .xgo{margin-top:auto}
.dkfc .fc .spk,.dkfc .fc .ro,.dkfc .fc .ft{display:none}.dkfc .fc.sm{--w:320px;--h:224px;--wpx:56px}.dkfc{padding:8px 16px 24px 0}
.dkc{position:relative;width:112px;height:80px;display:none}.dkc i{position:absolute;inset:0;border-radius:16px}
.dkc i:nth-child(1){background:var(--fcb2);transform:translate(-6px,8px) rotate(-5deg)}.dkc i:nth-child(2){background:var(--fcb1);transform:translate(6px,4px) rotate(3deg)}
.dkc b{position:absolute;inset:0;border-radius:16px;background:var(--obj);border:1px solid #ECE8F7;display:grid;place-items:center;font-size:21px;font-weight:700;color:var(--oink);box-shadow:inset 0 2px 0 rgba(91,63,228,.55)}
.dkfl{display:flex;align-items:center;gap:8px;margin-top:40px;flex-wrap:wrap}.dkfl.hide-d{display:none}.dkfl .q{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;font-size:14px;font-weight:500;color:var(--ink2)}
.dkh .g4{margin-top:24px;row-gap:40px}.dkrows{display:none}
.dkth{width:64px;height:64px;border-radius:16px;display:grid;place-items:center;flex:none;overflow:hidden;box-shadow:0 5px 0 -3px rgba(25,21,54,.12)}.dkth img{width:52px;height:52px;object-fit:contain}
.dkth em{font-style:normal;font-size:20px;font-weight:700;color:#191536}
.dkrows .row{min-height:80px;gap:14px}.dkrows .tl{display:flex;align-items:center;gap:8px;min-width:0}.dkrows .tt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dkrows .due{height:24px;padding:0 10px;border-radius:999px;background:var(--ac);color:var(--acf);font-size:14px;font-weight:500;display:inline-flex;align-items:center;gap:6px;flex:none}
.dkrows .due::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor}.dkrows .bar{height:6px;margin-top:8px}.dkrows .go{color:var(--ink2)}
@media (max-width:719px){
 .dkh .ph{padding-top:0}.dkic{display:flex;margin-left:auto}
 .dkst{height:auto;margin-top:20px}.dkst .xw{width:auto}.dkst .xsc,.dkst .xmeta{max-width:150px}.dkst .xsc span{margin-top:6px}.dkst .xsc{margin-top:14px}.dkst .xmeta{margin-top:8px;width:auto}.dkst .xgo{margin-top:16px}
 .dkfc{display:none}.dkc{display:block;position:absolute;right:28px;top:64px}
 .dkfl.hide-m{display:none}.dkfl.hide-d{display:flex}.dkfl{margin-top:20px;justify-content:space-between}.dkh .g4{display:none}.dkrows{display:block;margin-top:16px}
}
</style>"""


def deck_row(part, d):
    """Hàng bộ thẻ trên điện thoại: hình nhỏ, tên, số cần ôn, số thẻ và phần trăm đã thuộc, thanh tiến độ."""
    pct = learned_percent(d)
    thumb = img(d['img']) if d['img'] else f'<em class="{"kr" if d["kr"] else ""}">{d["word"][0]}</em>'
    due = f'<span class="due" data-part="{part}/cv/due">{d["due"]} cần ôn</span>' if d['due'] else ''
    fresh = f' · {d["new"]} thẻ mới' if not d['due'] and d['new'] else ''
    return (f'<a class="row" data-part="{part}"><span class="dkth" data-part="{part}/cv" style="background:{d["tint"]}">{thumb}</span><span class="rb"><span class="tl">'
            f'<span class="tt" data-part="{part}/cv-t">{d["name"]}</span>{due}</span><span class="st" data-part="{part}/cv-s">{d["total"]} thẻ · Đã thuộc {pct}%{fresh}</span>'
            f'<span data-part="{part}/cv-m">{bar(pct)}</span></span><span class="go">{ic("more", 20)}</span></a>')


@screen('S15', 'Bộ thẻ của tôi', '/decks', 'Bộ thẻ', 'SCR-C-DECK-LIST', 'Khu: trang gốc',
        'Khối tối giữ bước học của cả thư viện (ôn, học tiếp, học mới) với nút đặc màu duy nhất. Điện thoại xếp hàng, từ 768 px xếp bìa. Chủ dự án chọn 2026-12-23.')
def s15():
    from s_exams import HUB_CSS
    topik = dict(name='TOPIK II, 2000 từ', pair='KO → VI', word='토픽', kr=True, img='pencil', total=240, due=0, new=60, learned=24, tint='#EFEBFF', e1='#E0DAFA', e2='#D0C8F2')
    decks = DECKS[:4] + [topik] + DECKS[4:]
    tiles = ''.join(f'<div style="position:relative" data-part="g4/{nth_part("cvw", n)}">{cover(d)}</div>' for n, d in enumerate(decks)).replace('240 thẻ, 60 thẻ mới', '4 bộ con, 60 thẻ mới')
    rows = ''.join(deck_row('g4/' + nth_part('cvw', n), d) for n, d in enumerate(decks)).replace('240 thẻ ·', '4 bộ con ·')
    states = ''.join(f'<a class="{"on" if i == 0 else ""}">{t}</a>' for i, t in enumerate(['Tất cả', 'Cần ôn 4', 'Mới 3', 'Đã thuộc 0']))
    pairs = ''.join(f'<a class="{"on" if i == 0 else ""}">{t}</a>' for i, t in enumerate(['Mọi cặp', 'KO → VI', 'EN → VI', 'JA → EN']))
    stage = f"""<div class="xlift"><section class="xst dkst" data-part="band"><div class="xw"><span class="xlb" data-part="band/lb">Cả thư viện</span>
  <h2 class="xsc num" data-part="band/h2"><b data-part="band/score/b">14</b><span data-part="band/score/u">thẻ đến hạn</span></h2>
  <p class="xmeta" data-part="band/meta"><span class="hide-m">Ôn từ mọi bộ gốc theo thứ tự đến hạn. </span>Còn 75 thẻ mới chưa học</p>
  <div class="xgo"><a class="btn p" data-part="band/btn">Ôn tập 14 thẻ {ic("cr", 18, 2.2)}</a></div></div>
  <div class="dkfc" data-part="band/scl">{flashcard("김치찌개", "", size="sm", foot=("", ""))}</div><div class="dkc"><i></i><i></i><b class="kr">김치찌개</b></div></section></div>"""
    body = f"""<div class="wrap xh dkh"><div class="ph" data-part="ph"><h1 class="h1 hide-m" data-part="ph/h1">Bộ thẻ</h1>{deck_tabs(0)}<span class="sp hide-m"></span>
  <span class="cl gap8 hide-m" data-part="ph/cl">{btn("Nhập thẻ", "s", "m", "down")}{btn("Tạo bộ", "s", "m", "newcard")}</span>
  <span class="dkic"><a class="icb">{ic("down", 21)}</a><a class="icb">{ic("newcard", 22)}</a></span></div>
  {stage}
  <div class="dkfl hide-m" data-part="cl"><div class="xtg">{states}</div><div class="xtg">{pairs}</div><span class="sp"></span><a class="q">{ic("swap", 16)}Tên A → Z</a><a class="q">{ic("filter", 16)}Chọn bộ thẻ</a></div>
  <div class="dkfl hide-d"><a class="btn s sm">{ic("filter", 16)}Lọc bộ thẻ</a><a class="q">{ic("filter", 16)}Chọn bộ thẻ</a></div>
  <div class="g4" data-part="g4">{tiles}</div><div class="rows dkrows">{rows}</div></div>"""
    return DK_CSS + HUB_CSS + DKH_CSS + page(body, active='the', mtitle='Bộ thẻ')


def nth_part(name, index):
    return name if index == 0 else f'{name}-{index + 1}'


# Chip trạng thái thẻ: "Đến hạn" tím (cần làm), còn lại trung tính; không dùng màu trụ cột, xanh và đỏ (chỉ cho đúng, sai).
CARDS = [('김치찌개', 'canh kim chi', 'Đến hạn', 'accent', 2), ('국수', 'mì sợi', 'Đến hạn', 'accent', 1), ('비빔밥', 'cơm trộn', 'Mới', 'gray', 0),
         ('떡볶이', 'bánh gạo cay', 'Đã thuộc', 'gray', 5), ('불고기', 'thịt bò xào', 'Đến hạn', 'accent', 3), ('냉면', 'mì lạnh', 'Hộp 4', 'gray', 4),
         ('김밥', 'cơm cuộn rong biển', 'Hộp 3', 'gray', 3), ('잡채', 'miến trộn', 'Mới', 'gray', 0)]


@screen('S16', 'Trang bộ thẻ', '/decks/$deckId', 'Bộ thẻ', 'SCR-C-DECK-DETAIL, SCR-C-DECK-MENU', 'Chi tiết', 'Một nút học chính; các chế độ khác và thao tác bộ ở menu ⋯ (vẽ ở trạng thái mở trên máy tính).')
def s16():
    rows = ''.join(row(f'<span class="kr">{w}</span>', m, f'{chip(s, t)}<a class="icb hide-m">{ic("spk", 20)}</a>', f'<span class="lic" style="background:var(--field)">{mastery_captioned(b, 14)}</span>') for w, m, s, t, b in CARDS)
    menu = f'''<div class="menu"><a class="hl">{ic("newcard", 20)}Học mới<span>2 thẻ</span></a><a>{ic("refresh", 20)}Ôn sớm<span>4 thẻ</span></a><a>{ic("target", 20)}Kiểm tra</a>
  <a>{ic("grid", 20)}Một game</a><a>{ic("play", 20)}Tự phát</a><hr><a>{ic("pencil", 20)}Sửa bộ thẻ</a><a class="dis">{ic("plus", 20)}Tạo bộ con<span>bộ đang có thẻ</span></a>
  <a>{ic("copy", 20)}Sao chép</a><a>{ic("up", 20)}Xuất CSV</a><a>{ic("refresh", 20)}Học lại từ đầu</a><hr><a class="del">{ic("trash", 20)}Xoá bộ thẻ</a></div>'''
    d = DECKS[0]
    body = f'''<section class="wrap"><a class="more hide-m mt24" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Bộ thẻ</a>
  <div class="dhead">{cover(d, caption=False)}<div><h1 class="h1">{d["name"]}</h1><p class="lead mt8">Tiếng Hàn sang tiếng Việt, 12 thẻ</p>
  <div class="stats mt24">{stat("6", "cần ôn", "lk")}{stat("2", "thẻ mới")}{stat("4", "đã thuộc")}</div><div class="dprog mt16"><span class="meta">Đã thuộc {learned_percent(d)}%, 4 trên 12 thẻ</span>{bar(learned_percent(d))}</div>
  <div class="cl mt32" style="position:relative">{btn("Ôn tập 6 thẻ", "p", chev=True)}{btn("Thêm thẻ", "s", icon="plus")}<a class="rbtn" style="width:52px;height:52px">{ic("more", 22)}</a>{menu}</div></div></div>
  <div class="sec" style="padding-top:48px">{sh("12 thẻ", f'<span class="cl gap8"><a class="btn s sm">{ic("search", 18)}Tìm</a><a class="btn s sm">{ic("check", 18)}Chọn thẻ</a></span>')}<div class="rows">{rows}</div></div></section>'''
    return DK_CSS + page(body, active='the', mtitle='Món ăn Hàn Quốc', mback=True, mactions=f'<a class="icb">{ic("more", 22)}</a>')


@screen('S17', 'Tạo / sửa bộ thẻ', '/decks/new, /decks/$deckId/edit', 'Bộ thẻ', 'SCR-C-DECK-CREATE, SCR-C-DECK-EDIT', 'Form', 'Một ô tên; ngôn ngữ gọi theo nghĩa (mặt trước / mặt sau). Rời trang khi chưa lưu thì hỏi.')
def s17():
    prev = dict(DECKS[0], name='Món ăn đường phố', word='떡볶이', total=0, due=0, new=0, mastery=0)
    form = f'''<div class="fstack">{field("Tên bộ thẻ", "Món ăn đường phố", kind="focus", hint="Tối đa 120 ký tự.")}
  <div class="pair">{field("Ngôn ngữ từ vựng (mặt trước)", "Tiếng Hàn", end=ic("cd", 20))}<a class="rbtn swap" title="Đảo hai ngôn ngữ">{ic("swap", 20)}</a>{field("Ngôn ngữ nghĩa (mặt sau)", "Tiếng Việt", end=ic("cd", 20))}</div>
  {field("Nằm trong bộ", "Không, đây là bộ gốc", end=ic("cd", 20), hint="Bộ có bộ con thì không chứa thẻ, và ngược lại.")}
  <div class="rows mt8">{row("Thông tin thêm", "Tác giả, nơi, ghi chú, liên kết", go("", "cd"))}</div></div>'''
    side = f'<aside class="sticky"><div class="meta" style="font-weight:600;margin-bottom:14px">Xem trước</div>{cover(prev, caption=False)}<div class="cv-t">Món ăn đường phố</div><div class="cv-s"><span>Chưa có thẻ</span></div></aside>'
    body = f'''<section class="wrap mid" style="max-width:1040px"><h1 class="h1 s mt40 hide-m">Tạo bộ thẻ</h1><div class="ftwo">{form}{side}</div>
  <div class="actbar">{btn("Huỷ", "s")}{btn("Tạo bộ thẻ", "p")}</div></section>'''
    return DK_CSS + page(body, mode='form', active='the', mtitle='Tạo bộ thẻ', mback=True, mactions='')


@screen('S18', 'Soạn thẻ', '/decks/$deckId/cards/new, /decks/$deckId/cards/$cardId', 'Bộ thẻ', 'SCR-C-CARD-NEW, SCR-C-CARD-EDIT', 'Form', 'Xem trước bằng chính vật thể thẻ học.')
def s18():
    form = f'''<div class="fstack"><h2 class="h3">Mặt trước, tiếng Hàn</h2>{field("Từ vựng", '<span class="kr" style="font-size:22px;font-weight:600">냉면</span>', kind="focus")}
  <div class="g2" style="gap:16px">{field("Phiên âm", "naeng-myeon")}{field("Loại từ", "Danh từ", end=ic("cd", 20))}</div>
  <h2 class="h3 mt16">Mặt sau, tiếng Việt</h2>{field("Nghĩa", "mì lạnh")}
  {field("Ví dụ", '<span class="kr">여름에는 냉면이 최고예요.</span><br>Mùa hè thì mì lạnh là nhất.', kind="area")}
  <div class="rows">{row("Ảnh và phông chữ của thẻ", "Không bắt buộc", go("", "cd"))}</div></div>'''
    side = f'<aside class="sticky"><div class="meta" style="font-weight:600;margin-bottom:18px">Xem trước mặt trước</div>{flashcard("냉면", "naeng-myeon", size="md", foot=("Mặt sau: mì lạnh", ""))}</aside>'
    body = f'''<section class="wrap" style="max-width:1100px"><div class="cl mt40 hide-m"><h1 class="h1 s">Thẻ mới</h1><span class="chip c-exam">Món ăn Hàn Quốc</span></div>
  <div class="ftwo wide">{form}{side}</div>
  <div class="actbar">{btn("Lưu và thêm thẻ khác", "s")}{btn("Lưu thẻ", "p")}</div></section>'''
    return DK_CSS + page(body, mode='form', active='the', mtitle='Thẻ mới', mback=True, mactions='')


@screen('S19', 'Nhập thẻ', '/decks/import', 'Bộ thẻ', 'SCR-C-IMPORT', 'Form', 'Trình hướng dẫn 4 bước; vẽ bước Ghép cột.')
def s19():
    steps = '<div class="wiz"><span class="dn cl gap8"><b>✓</b>Chọn tệp</span><i></i><span class="on cl gap8"><b>2</b>Ghép cột</span><i></i><span class="cl gap8"><b>3</b>Kiểm tra</span><i></i><span class="cl gap8"><b>4</b>Nhập</span></div>'
    head = ''.join(f'<th>{field("", v, end=ic("cd", 18))}</th>' for v in ('Mặt trước', 'Mặt sau', 'Bỏ qua'))
    data = [('김치찌개', 'canh kim chi', 'món canh'), ('떡볶이', 'bánh gạo cay', 'ăn vặt'), ('호떡', 'bánh rán nhân đường', 'ăn vặt'), ('순대', 'dồi Hàn Quốc', 'ăn vặt')]
    trs = ''.join(f'<tr><td class="kr" style="font-weight:600">{a}</td><td>{b}</td><td style="color:var(--ink3)">{c}</td></tr>' for a, b, c in data)
    body = f'''<section class="wrap" style="max-width:1040px"><h1 class="h1 s mt40 hide-m">Nhập thẻ</h1><div class="mt24" style="overflow-x:auto">{steps}</div>
  <div class="ftwo"><div><div class="row" style="border-top:1px solid var(--line)"><span class="lic c-class">{ic("doc", 22)}</span><span class="rb"><span class="tt">an-vat.csv</span><span class="st">48 dòng, 3 cột</span></span>{btn("Đổi tệp", "g")}</div>
  <h2 class="h3 mt24">Cột nào là gì?</h2><div style="overflow-x:auto" class="mt12"><table class="table map"><tr>{head}</tr>{trs}</table></div></div>
  <div class="fstack">{field("Nhập vào bộ", "Món ăn đường phố", end=ic("cd", 20))}<div class="row" style="border-top:1px solid var(--line)"><span class="rb"><span class="tt">Dòng đầu là tiêu đề</span><span class="st">Bỏ qua khi nhập</span></span>{toggle(False)}</div>
  {tip("Thẻ trùng mặt trước với thẻ đã có sẽ được báo ở bước Kiểm tra.", "info", "exam")}</div></div>
  <div class="actbar">{btn("Quay lại", "s")}{btn("Tiếp: kiểm tra", "p", chev=True)}</div></section>'''
    return DK_CSS + page(body, mode='form', active='the', mtitle='Nhập thẻ', mback=True, mactions='')


@screen('S20', 'Bộ thẻ mẫu', '/curated', 'Bộ thẻ', 'SCR-C-CURATED-LIBRARY', 'Khu: danh sách', 'Cần mạng; không đọc được thì báo và vẫn giữ lối quay lại.')
def s20():
    topics = ''.join(chip(t, 'accent' if i == 0 else 'gray') for i, t in enumerate(['Tất cả', 'Giao tiếp', 'TOPIK I', 'TOPIK II', 'Công việc', 'Du lịch']))
    body = f'''<section class="wrap"><div class="ph"><h1 class="h1 s hide-m">Bộ thẻ</h1>{deck_tabs(1)}</div>
  <p class="lead mt16" style="max-width:640px">Bộ thẻ soạn sẵn theo chủ đề. Sao chép về để học như bộ của bạn, sửa hay xoá đều không ảnh hưởng bộ mẫu.</p>
  <div class="cl gap8 mt24">{topics}</div><div class="g4 mt32" style="row-gap:40px">{"".join(curated_tile(d) for d in CURATED)}</div></section>'''
    return DK_CSS + page(body, active='the', mtitle='Bộ thẻ', mactions=f'<a class="icb">{ic("search", 21)}</a>')


@screen('S21', 'Xem trước bộ mẫu', '/curated/$deckId', 'Bộ thẻ', 'SCR-C-CURATED-PREVIEW', 'Chi tiết', 'Sao chép mở hộp chọn bộ đích cùng cặp ngôn ngữ.')
def s21():
    d = CURATED[0]
    words = [('여권', 'hộ chiếu'), ('탑승권', 'thẻ lên máy bay'), ('출국', 'xuất cảnh'), ('수하물', 'hành lý ký gửi'), ('환전', 'đổi tiền'), ('면세점', 'cửa hàng miễn thuế')]
    rows = ''.join(row(f'<span class="kr">{w}</span>', m, f'<a class="icb">{ic("spk", 20)}</a>', syl(w[0], 'exam')) for w, m in words)
    body = f'''<section class="wrap"><a class="more hide-m" style="color:var(--ink2);margin-top:28px">{ic("cl", 16, 2.6)}Bộ thẻ mẫu</a>
  <div class="dhead">{cover(d, caption=False)}<div><h1 class="h1 kr">공항에서</h1><p class="lead mt8">Ở sân bay. 40 thẻ, tiếng Hàn sang tiếng Việt.</p>
  <div class="cl mt24">{chip("Giao tiếp", "gray")}{chip("Sơ cấp", "gray")}{chip("Có phát âm", "gray", "spk")}</div>
  <div class="cl mt32">{btn("Sao chép về bộ của tôi", "p", icon="copy")}</div><p class="meta mt12">Bản sao là của bạn. Tiến độ học bắt đầu từ đầu.</p></div></div>
  <div class="sec" style="padding-top:48px">{sh("Thẻ trong bộ", more("Xem cả 40 thẻ"))}<div class="rows">{rows}</div></div></section>'''
    return DK_CSS + page(body, active='the', mtitle='Ở sân bay', mback=True, mactions='')


@screen('S22', 'Tìm thẻ', '/search', 'Bộ thẻ', 'SCR-C-SEARCH', 'Tiện ích', 'Mở từ ô tìm ở thanh trên; tìm trên dữ liệu đã có trên máy.')
def s22():
    res = [('김치찌개', 'canh kim chi', 'Món ăn Hàn Quốc', 2), ('김치', 'kim chi', 'Món ăn Hàn Quốc', 5), ('김치볶음밥', 'cơm rang kim chi', 'Món ăn Hàn Quốc', 1),
           ('물김치', 'kim chi nước', 'Du lịch Seoul', 0), ('김치전', 'bánh xèo kim chi', 'Du lịch Seoul', 3)]
    rows = ''.join(row(f'<span class="kr"><mark style="background:var(--navbg);color:inherit;border-radius:4px">김치</mark>{w[2:]}</span>', f'{m}, trong {dk}', mastery_captioned(b, 14), syl('김', 'exam')) for w, m, dk, b in res)
    body = f'''<section class="wrap" style="max-width:880px"><h1 class="h1 s mt40 hide-m">Tìm thẻ</h1>
  <div class="mt24">{field("", '<span class="kr" style="font-weight:600">김치</span>', kind="focus", end=ic("x", 20))}</div>
  <div class="cl gap8 mt16">{chip("Mọi bộ thẻ", "accent")}{chip("Món ăn Hàn Quốc", "gray")}{chip("Du lịch Seoul", "gray")}</div>
  <div class="sec" style="padding-top:28px">{sh("5 thẻ khớp")}<div class="rows">{rows}</div></div></section>'''
    return DK_CSS + page(body, active='the', mtitle='Tìm thẻ', mback=True, mactions='')

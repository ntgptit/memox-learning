from kit import *

SR_CSS = '''<style>
.shero{display:grid;grid-template-columns:auto minmax(0,1fr);gap:48px;align-items:center;padding:36px 0 52px}
.books{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:32px 24px}
.books .bkw{--bw:100%}
.rbar{position:sticky;top:0;z-index:30;background:var(--page);border-bottom:1px solid var(--line)}
.rbar>div{max-width:1248px;margin:0 auto;height:60px;padding:0 16px;display:flex;align-items:center;gap:8px}
.rlay{display:grid;grid-template-columns:minmax(0,1fr) 380px;max-width:1248px;margin:0 auto;gap:0}
.cpanel{border-left:1px solid var(--line);min-height:100%;padding:28px 24px}
.cm{display:flex;gap:12px;padding:14px 0;border-bottom:1px solid var(--line)}
.cm .nm{font-weight:600;font-size:15px}.cm p{font-size:15px;line-height:1.55;margin-top:2px}
.cm .ac{display:flex;gap:16px;margin-top:6px;font-size:13px;color:var(--ink3);font-weight:600}
.para.sel{background:var(--mist);border-radius:14px;margin:0 -14px;padding:6px 14px}
.endch{border-top:1px solid var(--line);margin-top:28px;padding-top:24px;display:flex;flex-wrap:wrap;gap:12px;align-items:center}
.bsheet{border-radius:24px 24px 0 0;background:var(--surface);box-shadow:0 -20px 40px -24px rgba(25,21,54,.35);padding:10px 18px 24px;border:1px solid var(--line)}
.bsheet .hd{width:40px;height:5px;border-radius:9px;background:var(--btnline);margin:0 auto 14px}
@media (max-width:719px){
 .shero{grid-template-columns:minmax(0,1fr);gap:20px;padding:16px 0 28px}
 .books{grid-template-columns:repeat(2,minmax(0,1fr));gap:24px 16px}
 .rlay{grid-template-columns:minmax(0,1fr)}.cpanel{display:none}
 .rbar>div{height:auto;min-height:52px;padding:4px 6px}
 .books.hs{display:flex}.para .cc{font-size:14px}}
</style>'''


# Trang Truyện: chủ dự án chọn hướng B ngày 2026-12-23 (docs/plans/2026-12-23-stories-hub-stage-design.md). Cùng công thức với S23 và S15: một khối tối giữ
# truyện đang đọc dở, phần còn lại phẳng; điện thoại xếp hàng, từ 768 px xếp bìa (7 cột ở 1440 px). Khối tối dùng lại CSS `.xst` của s_exams.HUB_CSS.
STH_CSS = """<style>
.sth .ph{padding-top:8px}
.stst{height:auto;min-height:384px;margin-top:28px;background-image:radial-gradient(38% 64% at 72% 56%,rgba(224,122,74,.22),transparent),radial-gradient(42% 70% at 0% 100%,rgba(107,82,240,.24),transparent),radial-gradient(40% 60% at 100% 0%,rgba(107,82,240,.24),transparent)}
.stst .xw{width:560px}.stst .xt{margin-top:14px}.stst .xsc{margin-top:auto;padding-top:16px}.stst .xbar span{background:#F4B183}.stst .xgo{margin-top:20px}
.stst .xmore{display:inline-flex;align-items:center;gap:4px;min-height:52px;font-size:16px;font-weight:500;color:#F2F0FF}
.stcv .bkw{--bw:192px;--bh:269px}.stcv .bkw .kt{font-size:24px}
.stbar{align-items:center;gap:8px;margin-top:24px}.stbar .icb{margin-left:auto}
.sth .sec{margin-top:40px}.sth .sh{align-items:baseline}
.sth .books{grid-template-columns:repeat(7,minmax(0,1fr));gap:32px 24px;margin-top:24px}.sth .books .bk{height:auto;aspect-ratio:5/7}.sth .books .kt{font-size:17px}
.sth .books .lv{font-size:11px;height:22px;padding:0 8px}.sth .bk-t{min-height:2.7em}
.stfl{display:flex;align-items:center;gap:8px;margin-top:20px}.stq{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:999px;border:1px solid var(--btnline);font-size:14px;font-weight:500;color:var(--ink)}
.strows{display:none}.strows .row{min-height:80px;gap:14px}.strows .tt{font-size:15px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.strows .bar{height:6px;margin-top:8px;max-width:240px}.strows .go{color:var(--ink2)}
@media (max-width:719px){
 .stbar{display:flex}.stst{min-height:0;margin-top:0}.stst .xw{width:auto}.stst .xt{width:170px}.stst .xsc{margin-top:16px;padding-top:0}.stst .xgo{margin-top:16px;padding-bottom:12px}.stst .xmore{display:none}
 .stcv{position:absolute;right:20px;top:36px}.stcv .bkw{--bw:96px;--bh:134px}.stcv .bkw .kt{font-size:14px;word-break:keep-all}.stcv .bk{padding:12px 8px 0 14px}.stcv .lv{display:none}
 .sth .sec{margin-top:24px}.sth .books{display:none}.strows{display:block;margin-top:12px}
 .stfl{overflow-x:auto;margin:16px -16px 0;padding:0 16px}.stfl .xtg a{white-space:nowrap}
}
</style>"""


def story_row(part, key, progress=True):
    """Hàng truyện trên điện thoại: bìa nhỏ, tên, chương đang đọc hoặc số chương và cấp độ, thanh tiến độ khi đã đọc."""
    s = STORIES[key]
    reading = progress and s['at']
    if reading:
        label = 'Đã đọc hết' if s['at'] >= s['ch'] else f'Chương {s["at"]} trên {s["ch"]}'
        line = f'<span class="st">{label}</span>{bar(round(100 * s["at"] / s["ch"]), "story")}'
    else:
        line = f'<span class="st">{s["ch"]} chương, {s["lv"]}</span>'
    return (f'<a class="row" data-part="{part}">{book(key, "s", caption=False)}<span class="rb"><span class="tt kr">{s["ko"]}</span>{line}</span>'
            f'<span class="go">{ic("cr", 20, 2.2)}</span></a>')


def story_cover(part, key, progress=True):
    """Bìa truyện từ 768 px: bìa 5:7, tên, và một dòng phụ chỉ ghi chương (cấp độ đã có trên bìa)."""
    s = STORIES[key]
    if progress and s['at']:
        label = 'Đã đọc hết' if s['at'] >= s['ch'] else f'Chương {s["at"]} trên {s["ch"]}'
        prog = f'<div class="bk-p"><span>{label}</span>{bar(round(100 * s["at"] / s["ch"]), "story")}</div>'
    else:
        prog = f'<div class="bk-p"><span>{s["ch"]} chương</span></div>'
    return f'<div data-part="{part}">{book(key, caption=False)}<div class="bk-t kr">{s["ko"]}</div>{prog}</div>'


@screen('S31', 'Truyện', '/stories', 'Truyện', 'SCR-C-STORIES', 'Khu: trang gốc',
        'Khối tối giữ truyện đang đọc dở với nút đặc màu duy nhất. Điện thoại: khối tối ngay dưới thanh trên, một hàng Sách / Truyện và lọc dưới nó, rồi xếp hàng; từ 768 px có đầu trang và xếp bìa. Chủ dự án chọn 2026-12-23.')
def s31():
    from s_exams import HUB_CSS
    mine = ('train', 'door', 'umbrella', 'suitcase', 'produce', 'tea')
    every = ('tea', 'produce', 'stetho', 'book', 'suitcase', 'umbrella', 'door', 'train')
    s = STORIES['train']
    pct = round(100 * s['at'] / s['ch'])
    lv = ''.join(f'<a class="{"on" if i == 0 else ""}">{t}</a>' for i, t in enumerate(['Mọi cấp', 'Sơ cấp 1', 'Sơ cấp 2', 'Trung cấp 1', 'Trung cấp 2']))
    stage = f"""<div class="xlift"><section class="xst stst" data-part="band"><div class="xw"><span class="xlb" data-part="band/lb">Đọc tiếp</span>
  <h2 class="xt kr" data-part="band/h2">{s["ko"]}</h2><p class="xmeta" data-part="band/meta">Chương {s["at"]} trên {s["ch"]}</p>
  <p class="xsc num" data-part="band/score"><b data-part="band/score/b">{pct}%</b><span data-part="band/score/u">đã đọc</span></p>
  <div class="xbar" data-part="band/bar"><span style="width:{pct}%"></span></div>
  <div class="xgo"><a class="btn p" data-part="band/btn">Đọc tiếp chương {s["at"]}</a><a class="xmore" data-part="band/more">Trang truyện {ic("cr", 18, 2.2)}</a></div></div>
  <div class="stcv" data-part="band/scl">{book("train", caption=False)}</div></section></div>"""
    lib_covers = ''.join(story_cover('books/' + nth_part('bkw', n), k) for n, k in enumerate(mine))
    lib_rows = ''.join(story_row('books/' + nth_part('bkw', n), k) for n, k in enumerate(mine[:3]))
    disc_covers = ''.join(story_cover('books-2/' + nth_part('bkw', n), k, progress=False) for n, k in enumerate(every))
    disc_rows = ''.join(story_row('books-2/' + nth_part('bkw', n), k, progress=False) for n, k in enumerate(every))
    body = f"""<div class="wrap xh sth"><div class="ph hide-m" data-part="ph"><h1 class="h1" data-part="ph/h1">Truyện</h1></div>
  {stage}
  <div class="stbar hide-d" data-part="ph">{seg(["Sách", "Truyện"], 1)}<a class="icb" title="Lọc truyện">{ic("filter", 21)}</a></div>
  <section class="sec">{sh("Thư viện của tôi", more("Tất cả 6"), '<span class="hide-m">Truyện trong thư viện được tải về máy để đọc khi không có mạng</span>')}
  <div class="books" data-part="books">{lib_covers}</div><div class="rows strows">{lib_rows}</div></section>
  <section class="sec">{sh("Khám phá", f'<a class="stq hide-m">{ic("filter", 16)}Lọc truyện</a>')}
  <div class="stfl" data-part="cl"><div class="xtg">{lv}</div></div>
  <div class="books" data-part="books-2">{disc_covers}</div><div class="rows strows">{disc_rows}</div></section></div>"""
    return SR_CSS + HUB_CSS + STH_CSS + page(body, active='truyen', mtitle='Truyện')


def nth_part(name, index):
    return name if index == 0 else f'{name}-{index + 1}'


@screen('S32', 'Trang truyện', '/stories/$storyId', 'Truyện', 'SCR-C-STORY, SCR-C-STORY-ADD-WORDS', 'Chi tiết', 'Đọc thử không tự thêm vào thư viện; tab Từ vựng chọn từ để thêm vào bộ thẻ.')
def s32():
    s = STORIES['train']
    chs = [('1', '봄방학', 'Kỳ nghỉ xuân', 'done', 31, 12), ('2', '할머니의 편지', 'Lá thư của bà', 'done', 28, 9), ('3', '기차 안에서', 'Trên tàu', 'now', 19, 7),
           ('4', '강릉역', 'Ga Gangneung', '', 0, 0), ('5', '바닷가 기찻길', 'Đường ray ven biển', '', 0, 0)]
    def end(st, h, c):
        st_html = {'done': chip('Đã đọc', 'gray', 'check'), 'now': chip('Đang đọc', 'accent')}.get(st, '')
        meta = f'<span class="meta cl gap8 hide-m">{ic("heart", 16)}{h}&nbsp;&nbsp;{ic("comment", 16)}{c}</span>' if h else ''
        return f'{meta}{st_html}{ic("cr", 18, 2.4, "lk")}'
    rows = ''.join(row(f'Chương {n}: <span class="kr">{k}</span>', v, end(st, h, c), f'<span class="lic c-story" style="font-weight:700">{n}</span>', cls='wrapm') for n, k, v, st, h, c in chs)
    body = f'''<section class="band"><div class="wrap"><a class="more hide-m" style="color:var(--ink2);padding-top:28px">{ic("cl", 16, 2.6)}Truyện</a>
  <div class="shero" style="padding-top:20px">{book("train", "l", caption=False)}<div>
  <div class="cl gap8">{chip(s["lv"], "gray")}{chip("Đời thường", "gray")}{chip("Dịch song song", "gray", "translate")}{chip("Từ được chú giải", "gray")}</div>
  <h1 class="h1 kr mt16">{s["ko"]}</h1><p class="lead mt8">{s["vi"]}. 12 chương, vẫn đang ra chương mới.</p>
  <p class="body mt16" style="max-width:600px">Jimin theo bà đi tàu về Gangneung. Trên đường, bà kể lại mùa xuân năm mười bảy tuổi và một lời hẹn chưa thực hiện.</p>
  <div class="cl mt24">{btn("Đọc tiếp chương 3", "p", chev=True)}{btn("Trong thư viện", "t", icon="check")}<span class="cl gap8 meta" style="font-weight:600">{ic("heart", 18)}214</span></div></div></div></div></section>
  <section class="wrap"><div class="mt24">{utabs(["Chương", "Từ vựng, 48"], 0)}</div><div class="rows mt16" style="border-top:0">{rows}</div></section>'''
    return SR_CSS + page(body, active='truyen', mtitle=s['vi'], mback=True, mactions=f'<a class="icb">{ic("more", 22)}</a>')


@screen('S33', 'Đọc chương', '/stories/$storyId/chapters/$chapterId', 'Truyện', 'SCR-C-STORY-READER, SCR-C-STORY-TERM, SCR-C-STORY-COMMENTS', 'Tập trung',
        'Chú giải từ: khung nổi trên máy tính, sheet trên điện thoại. Bình luận theo đoạn: cột phải trên máy tính, sheet trên điện thoại.')
def s33():
    paras = [
        ('봄방학 첫날, 할머니가 <span class="term">기차표</span> 두 장을 내밀었습니다. 표에는 <span class="term">강릉</span>이라고 쓰여 있었습니다.',
         'Ngày đầu kỳ nghỉ xuân, bà đưa ra hai tấm vé tàu. Trên vé ghi chữ Gangneung.', 4, ''),
        ('지민은 할머니와 함께 <span class="term">기차</span>를 탔습니다. 할머니는 <span class="term on">창밖</span>을 보며 오래된 이야기를 시작했습니다.',
         'Jimin lên tàu cùng bà. Bà nhìn ra ngoài cửa sổ và bắt đầu kể một câu chuyện cũ.', 7, 'sel'),
        ('“이 길을 처음 걸었을 때, 나도 너처럼 열일곱 살이었단다.”', '“Lần đầu bà đi trên con đường này, bà cũng mười bảy tuổi như cháu.”', 2, ''),
        ('지민은 할머니의 손을 꼭 잡았습니다. <span class="term">따뜻했습니다</span>.', 'Jimin nắm chặt tay bà. Bàn tay thật ấm.', 0, '')]
    pop = f'''<div class="pop hide-m" style="left:250px;top:calc(100% - 4px)"><div class="cl" style="justify-content:space-between"><span class="kr" style="font-size:24px;font-weight:700">창밖</span>
  <a class="icb" style="color:var(--lk)">{ic("spk", 20)}</a></div><div class="meta">chang-bak, danh từ</div><div class="h3 mt8">ngoài cửa sổ</div>
  <div class="cl gap8 mt16">{btn("Thêm vào bộ thẻ", "t", "sm", "plus")}{btn("Báo sai", "g", "sm")}</div></div>'''
    out = ''
    for i, (ko, vi, cc, cls) in enumerate(paras):
        extra = pop if cls else ''
        c = f'<span class="cc">{ic("comment", 15)}{cc}</span>' if cc else ''
        out += f'<div class="para kr {cls}" style="position:relative">{ko}<span class="tr">{vi}</span>{c}{extra}</div>'
    comments = ''.join(f'''<div class="cm">{avatar(a, t, 34)}<div><div class="nm">{n}</div><p>{p}</p><div class="ac"><span>Trả lời</span><span>{d}</span></div></div></div>'''
                       for a, t, n, p, d in (('H', 'exam', 'Hà Linh', 'Câu này hay quá, “창밖을 보며” nghe rất tự nhiên.', '2 giờ trước'),
                                             ('T', 'story', 'Tuấn', 'Ai giải thích giúp “-며” khác “-고” chỗ này không?', 'Hôm qua'),
                                             ('N', 'progress', 'Ngọc', 'Đọc tới đây là muốn đi Gangneung luôn.', '3 ngày trước')))
    panel = f'''<aside class="cpanel"><div class="cl" style="justify-content:space-between"><h2 class="h3">Bình luận ở đoạn 2</h2><a class="icb">{ic("x", 20)}</a></div>
  <div class="mt8">{comments}</div><div class="mt16">{field("", ph="Viết bình luận…", end=ic("send", 20))}</div><p class="sm mt8">Bình luận cần mạng. Tối đa 1000 ký tự.</p></aside>'''
    top = f'''<div class="rbar"><div><a class="icb">{ic("cl", 22, 2.2)}</a><span class="ft2" style="flex:1;min-width:0">Chương 3: <span class="kr">기차 안에서</span></span>
  <a class="btn t sm">{ic("translate", 18)}<span class="hide-m">Bản dịch</span></a><a class="icb">{ic("text", 21)}</a><a class="icb">{ic("heart", 21)}</a></div><div class="fprog">{bar(35, "story")}</div></div>'''
    sheet = f'''<div class="bsheet hide-d" style="margin-top:20px"><div class="hd"></div><div class="cl" style="justify-content:space-between"><span class="kr" style="font-size:24px;font-weight:700">창밖</span>
  <a class="icb" style="color:var(--lk)">{ic("spk", 20)}</a></div><div class="meta">chang-bak, danh từ</div><div class="h3 mt8">ngoài cửa sổ</div>
  <div class="cl gap8 mt16">{btn("Thêm vào bộ thẻ", "t", "sm", "plus")}{btn("Báo sai", "g", "sm")}</div></div>'''
    reader = f'''<div class="reader"><div class="meta" style="font-weight:600"><span class="kr">{STORIES["train"]["ko"]}</span>, chương 3 trên 12</div><h1 class="h1 s kr mt8">기차 안에서</h1>
  <div class="mt24">{out}</div><div class="endch"><span class="meta">Hết chương 3</span><span class="sp"></span>{btn("Chương 4", "p", "m", chev=True)}</div>{sheet}</div>'''
    return SR_CSS + page(top + f'<div class="rlay">{reader}{panel}</div>', mode='focus')

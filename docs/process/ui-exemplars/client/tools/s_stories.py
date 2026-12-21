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


@screen('S31', 'Truyện', '/stories', 'Truyện', 'SCR-C-STORIES', 'Khu: trang gốc', 'Đọc tiếp ở đầu, rồi Thư viện của tôi và Khám phá theo cấp độ, thể loại.')
def s31():
    lib = ''.join(book(k) for k in ('train', 'door', 'umbrella', 'suitcase', 'tea'))
    disc = ''.join(book(k, progress=False) for k in ('tea', 'produce', 'stetho', 'book', 'suitcase'))
    lv = ''.join(chip(t, 'accent' if i == 0 else 'gray') for i, t in enumerate(['Mọi cấp', 'Sơ cấp 1', 'Sơ cấp 2', 'Trung cấp 1', 'Trung cấp 2']))
    s = STORIES['train']
    body = f'''<section class="band"><div class="wrap"><div class="shero">{book("train", "l", caption=False)}<div>
  <div class="meta" style="font-weight:600">Đọc tiếp</div><h1 class="h1 mt8">{s["vi"]}</h1><p class="lead mt8"><span class="kr">{s["ko"]}</span>, chương 3: <span class="kr">기차 안에서</span></p>
  <div class="mt16" style="max-width:420px">{bar(35, "story")}<div class="meta mt8">Đã đọc 35% chương 3, chương 3 trên 12</div></div>
  <div class="cl mt24">{btn("Đọc tiếp chương 3", "p", chev=True)}{btn("Trang truyện", "s", cls="hide-m")}</div></div></div></div></section>
  <section class="wrap sec">{sh("Thư viện của tôi", more("Tất cả 6"), "Truyện trong thư viện được tải về máy để đọc khi không có mạng")}<div class="books hs">{lib}</div></section>
  <section class="wrap sec">{sh("Khám phá")}<div class="cl gap8">{lv}</div><div class="books mt24">{disc}</div></section>'''
    return SR_CSS + page(body, active='truyen', mtitle='Truyện', mactions=f'<a class="icb">{ic("search", 21)}</a><a class="icb">{ic("bell", 21)}<i class="dot"></i></a><a class="icb">{avatar("M", "vocab", 32)}</a>')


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

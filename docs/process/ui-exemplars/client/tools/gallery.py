"""Gallery của gói: ảnh JPEG từ tools/out/shots và index.html. python3 gallery.py [thư mục đích, mặc định là thư mục gói]"""
import json, os, sys
from PIL import Image
TOOLS = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(TOOLS, 'out')
PACK = os.path.dirname(TOOLS)
import kit
from kit import *
from ia import ia_fragment
from routes import GROUPS

DARK_KEYS = ['S05', 'S15', 'S16', 'S23', 'S27', 'S31', 'S33', 'S34', 'S01', 'S28']
man = json.load(open(f'{OUT}/manifest.json'))
by_id = {s['id']: s for s in man}


def to_jpg(src, dst, q=78):
    if not os.path.exists(src):
        return  # màn chưa chụp lại: giữ ảnh JPEG đang có
    im = Image.open(src).convert('RGB')
    if im.width > 1440:
        im = im.resize((1440, int(im.height * 1440 / im.width)))
    im.save(dst, quality=q, optimize=True, progressive=True)


def make_jpgs(root):
    os.makedirs(f'{root}/shots', exist_ok=True)
    for s in man:
        for v in ('d', 'm'):
            to_jpg(f'{OUT}/shots/{s["id"]}-{v}.png', f'{root}/shots/{s["id"]}-{v}.jpg')
            if s['id'] in DARK_KEYS or root == PACK:
                to_jpg(f'{OUT}/shots/{s["id"]}-dark-{v}.png', f'{root}/shots/{s["id"]}-dark-{v}.jpg')


G_CSS = '''<style>
.gtop{position:sticky;top:0;z-index:40;background:var(--page);border-bottom:1px solid var(--line)}
.gtop .wrap{display:flex;align-items:center;gap:16px;min-height:64px;flex-wrap:wrap;padding-top:8px;padding-bottom:8px}
.gtop .wrap.gnav{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;scrollbar-width:none;padding-top:4px;padding-bottom:12px;min-height:0}
.gnav a{white-space:nowrap}
.pillars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:24px;margin-top:28px}
.pil{border-radius:26px;background:var(--mist);padding:24px;display:flex;flex-direction:column;gap:12px}
.pil .stage{height:250px;display:grid;place-items:center}
#router .ia{max-width:1248px;padding:64px 24px 0}
@media (max-width:719px){#router .ia{padding:40px 16px 0}}
.grp-h{padding-top:64px;border-top:1px solid var(--line);margin-top:64px}
.scr{padding-top:40px}
.scr-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.scr-h .sid{font-weight:800;color:var(--lk)}
.scr-h code{font-family:'Be Vietnam Pro';font-size:14px;color:var(--ink3);word-break:break-all}
.scr-h .chip{white-space:normal;height:auto;min-height:28px;padding:4px 11px;flex:0 1 auto}
.shots{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:24px;margin-top:16px;align-items:start}
.shots a{display:block;border:1px solid var(--line);border-radius:16px;overflow:hidden;background:#fff}
.shots img{width:100%;height:auto}
.shots .lab{font-size:13px;color:var(--ink3);font-weight:700;margin-bottom:6px}
.mode-d .shots{grid-template-columns:minmax(0,1fr)}.mode-d .sm-only{display:none}
.mode-m .shots{grid-template-columns:minmax(0,360px)}.mode-m .sd-only{display:none}
@media (max-width:719px){.gtop .logo,[data-mode=""]{display:none !important}.gtop .wrap{min-height:56px;gap:8px}.gtop .seg a{padding:0 10px}.pillars{grid-template-columns:minmax(0,1fr)}.shots{grid-template-columns:minmax(0,1fr)}.grp-h{padding-top:40px;margin-top:40px}}
</style>'''

G_JS = '''<script>
(function(){var b=document.body;function mode(m){b.classList.remove('mode-d','mode-m');if(m)b.classList.add(m);
document.querySelectorAll('[data-mode]').forEach(function(a){a.classList.toggle('on',a.getAttribute('data-mode')===(m||''))});}
document.querySelectorAll('[data-mode]').forEach(function(a){a.addEventListener('click',function(){mode(a.getAttribute('data-mode'))})});
document.querySelectorAll('[data-theme]').forEach(function(a){a.addEventListener('click',function(){var dk=a.getAttribute('data-theme')==='dark';
document.querySelectorAll('[data-theme]').forEach(function(x){x.classList.toggle('on',x===a)});
document.querySelectorAll('img[data-dark]').forEach(function(i){if(!i.dataset.light)i.dataset.light=i.getAttribute('src');i.setAttribute('src',dk?i.dataset.dark:i.dataset.light)});})});
if(window.innerWidth<720)mode('mode-m');})();
</script>'''


def pillars():
    items = [
        ('Thẻ học', 'vocab', 'Từ vựng', scaled(flashcard('국수', 'guk-su', size='sm'), 222, 150, .85),
         'Chồng thẻ, vạch tím gần đỉnh, chữ tự co. Ở trang Học, Bộ thẻ và mọi phiên học.'),
        ('Tờ đề', 'exam', 'Luyện thi', scaled(paper(size='md', second=False), 240, 225, .75),
         'Giấy trắng, hai vạch xanh, ô tròn ① đến ④. Ở khu thi, bài thi dở, slide Làm tiếp.'),
        ('Bìa truyện', 'story', 'Truyện', book('train', caption=False), 'Bìa đứng có gáy và mép trang, tên tiếng Hàn, vật thể. Ở Truyện và Đọc tiếp.'),
        ('Vé lớp', 'class', 'Lớp học', scaled(f'<div style="width:290px">{ticket(CLASSES[0], notch="var(--mist)")}</div>', 232, 150, .8), 'Vé có khía, mã lớp, giáo viên, bài giao và hạn. Ở Lớp học và trang Học.')]
    cards = ''.join(f'<div class="pil"><div class="stage">{obj}</div><div class="cl gap8">{chip(p, tone)}</div><h3 class="h3">{n}</h3><p class="meta">{d}</p></div>'
                    for n, tone, p, obj, d in items)
    return f'''<section class="wrap" id="concept" style="padding-top:40px"><h1 class="h1">Concept site học: đủ bốn trụ cột</h1>
  <p class="lead mt16" style="max-width:900px">Giữ nhận diện đã duyệt (tím, nội dung là vật thể), đã bỏ mô-típ hoa theo ADR 0007. Bổ sung: mỗi trụ cột có một vật thể riêng, và trang Học trượt qua việc của cả bốn trụ cột thay vì chỉ một chiếc thẻ.
  Nút hành động luôn tím; màu pastel chỉ để nhận ra trụ cột.</p><div class="pillars">{cards}</div></section>'''


def shot_block(sid):
    s = by_id[sid]
    dk = lambda v: f' data-dark="shots/{sid}-dark-{v}.jpg"' if sid in DARK_KEYS else ''
    return f'''<article class="scr" id="{sid}"><div class="scr-h"><span class="sid">{sid}</span><h3 class="h3">{s["name"]}</h3><code>{s["route"]}</code>{chip(s["tpl"], "gray")}{chip(s["reg"], "vocab")}</div>
  <p class="meta mt4">{s["note"]}</p><div class="shots"><div class="sd-only"><div class="lab">Máy tính 1440</div><a href="shots/{sid}-d.jpg"><img loading="lazy" src="shots/{sid}-d.jpg"{dk("d")} alt="{s["name"]}, máy tính"></a></div>
  <div class="sm-only"><div class="lab">Điện thoại 360</div><a href="shots/{sid}-m.jpg"><img loading="lazy" src="shots/{sid}-m.jpg"{dk("m")} alt="{s["name"]}, điện thoại"></a></div></div></article>'''


def gallery(portable):
    ids_in_groups = []
    secs = ''
    nav = f'<a href="#concept" class="chip c-vocab">Concept</a><a href="#router" class="chip c-gray">Router</a>'
    for gi, (name, tone, icn, desc, tab, routes) in enumerate(GROUPS):
        sids = []
        for r in routes:
            if r[1] and r[1] not in sids:
                sids.append(r[1])
            if r[1] == 'S05':
                sids.append('S05b')
        ids_in_groups += sids
        anchor = f'g{gi}'
        nav += f'<a href="#{anchor}" class="chip c-gray">{name}</a>'
        secs += f'<section class="wrap grp-h" id="{anchor}"><div class="cl gap16"><span class="lic c-{tone}">{ic(icn, 22)}</span><h2 class="h1 s">{name}</h2></div><p class="lead mt8">{desc}</p>{"".join(shot_block(s) for s in sids)}</section>'
    top = f'''<header class="gtop"><div class="wrap"><span class="logo">{logo_mark(26)}{wordmark()}</span><span class="meta hide-m">Concept site học, {len(ids_in_groups) - 1} màn.</span><span class="sp"></span>
  <span class="seg"><a data-mode="" class="on">Cả hai</a><a data-mode="mode-d">Máy tính</a><a data-mode="mode-m">Điện thoại</a></span>
  <span class="seg"><a data-theme="light" class="on">Sáng</a><a data-theme="dark">Tối</a></span></div><div class="wrap gnav">{nav}</div></header>'''
    body = f'<div class="app">{G_CSS}{top}{pillars()}<div id="router">{ia_fragment()}</div>{secs}<footer class="foot"><div class="wrap"><span class="meta">Bản tối có ở các màn chính; bản đầy đủ nằm trong gói.</span></div></footer></div>'
    missing = [s['id'] for s in man if s['id'] not in ids_in_groups]
    return kit.html(f'{APP_NAME}: concept site học', body + G_JS, portable).replace('../img/', 'img/'), missing


if __name__ == '__main__':
    root = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else PACK
    make_jpgs(root)
    if root != PACK:
        os.makedirs(f'{root}/img', exist_ok=True)
        for f in os.listdir(f'{PACK}/img'):
            open(f'{root}/img/{f}', 'wb').write(open(f'{PACK}/img/{f}', 'rb').read())
    page_html, missing = gallery(True)
    open(f'{root}/index.html', 'w').write(page_html)
    print('missing from groups:', missing)

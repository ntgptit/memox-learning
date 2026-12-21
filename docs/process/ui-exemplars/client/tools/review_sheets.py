"""Ảnh tổng hợp của tổ hợp đã chọn ở 24.N1 (../review/24-n1/sheets/final-*.png).

Các ảnh 1a…6 cùng thư mục là ảnh so phương án trước khi chủ dự án chọn (dựng bằng bản công cụ ở commit d19ab03b); giữ để tra lịch sử.
Cần trước: python3 build.py.
python3 review_sheets.py jobs      ghi out/jobs-final.json (chụp màn, favicon); rồi node shoot_jobs.mjs out/jobs-final.json
python3 review_sheets.py compose   cắt ảnh, dựng out/final-src/*.html; rồi node shoot_jobs.mjs out/jobs-compose.json
"""
import json, os, sys
from PIL import Image
TOOLS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOLS)
import kit
from kit import APP_NAME, logo_mark, wordmark, favicon_svg, ic

OUT = os.path.join(TOOLS, 'out')
REVIEW = os.path.join(os.path.dirname(TOOLS), 'review', '24-n1')
SHOTS = os.path.join(OUT, 'final-shots')
SRC = os.path.join(OUT, 'final-src')
WIDTH = 1080
# (màn, nhãn, bộ chọn và chiều cao tối đa ở 360, ở 1440)
ROWS = [('S38', 'Chuỗi ngày: ngày đã học có chấm ngoài màu', ('main section', 520), ('main section', 520)),
        ('S09', 'Thẻ học: vạch và thẻ sau tím', ('.fc', 420), ('.fc', 460)),
        ('S06', 'Hôm nay: tuần và chuỗi ngày', ('aside.panel', 360), ('aside.panel', 360)),
        ('S15', 'Bìa bộ thẻ: Đã thuộc N %, thanh tiến độ thường', ('div:has(> div > .cvw.m)', 420), ('div:has(> div > .cvw.m)', 300)),
        ('S16', 'Trang bộ thẻ: mức thuộc từng thẻ, chip trạng thái (360); Đã thuộc 33 % của bộ (1440)', ('.rows', 330), ('.dhead', 330)),
        ('S37', 'Tiến độ: mức thuộc của 170 thẻ', ('.g2 > div', 330), ('.g2 > div', 330)),
        ('S13', 'Xong vòng ôn: minh hoạ và mức thuộc của bộ', ('.focusmain', 420), ('.focusmain', 380)),
        ('S27', 'Làm bài: tiêu đề xuống dòng (360), cờ đánh dấu câu (1440)', ('.fbar', 120), ('.qgrid', 200)),
        ('S33', 'Đọc chương: tiêu đề xuống dòng (360), từ có chú giải (1440)', ('.rbar', 120), ('.para', 200)),
        ('S39', 'Tôi: ô biểu tượng trụ cột', ('.settings-group', 330), ('.settings-group', 330))]
PILLARS = [('vocab', 'Từ vựng', 'cards'), ('exam', 'Luyện thi', 'exam'), ('story', 'Truyện', 'book'), ('class', 'Lớp học', 'users'), ('progress', 'Tiến độ', 'chart'), ('yel', 'Thành tích', 'trophy')]


def key(sel):
    return sel.replace(' ', '_').replace('>', 'gt')


def jobs():
    j = []
    for sid, _, m, d in ROWS:
        for dark in ('', '-dark'):
            for w, (sel, _) in ((360, m), (1440, d)):
                j.append(dict(file=f'{OUT}/screens/{sid}{dark}.html', out=f'{SHOTS}/{sid}{dark}-{w}-{key(sel)}.png', w=w, dsf=2, mobile=w == 360, rects=[sel]))
    os.makedirs(os.path.join(OUT, 'fav'), exist_ok=True)
    for s in (16, 32):
        f = os.path.join(OUT, 'fav', f'final-{s}.html')
        open(f, 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>*{{margin:0}}html,body{{background:transparent}}</style></head><body>{favicon_svg(s)}</body></html>')
        j.append(dict(file=f, out=os.path.join(REVIEW, 'fav', f'final-{s}.png'), w=s, h=s, dsf=1, full=False, transparent=True))
    json.dump(j, open(f'{OUT}/jobs-final.json', 'w'))
    print(len(j), 'jobs -> node shoot_jobs.mjs out/jobs-final.json')


def crop(png, sel, max_h, pad=12):
    rect = json.load(open(png.replace('.png', '.json')))[sel]
    im = Image.open(png).convert('RGB')
    x0, y0 = max(0, rect['x'] - pad), max(0, rect['y'] - pad)
    x1, y1 = min(im.width / 2, rect['x'] + rect['w'] + pad), min(rect['y'] + min(rect['h'], max_h) + pad, im.height / 2)
    out = im.crop(tuple(round(v * 2) for v in (x0, y0, x1, y1)))
    os.makedirs(f'{SRC}/crops', exist_ok=True)
    name = os.path.basename(png)
    out.save(f'{SRC}/crops/{name}')
    return f'crops/{name}'


CSS = '''<style>*{margin:0;box-sizing:border-box}body{width:''' + str(WIDTH) + '''px;font-family:'Be Vietnam Pro',sans-serif;background:#fff;color:#191536;padding:32px 28px 36px}
h1{font-size:38px;line-height:1.15;font-weight:700;letter-spacing:-.02em}.q{font-size:22px;line-height:1.45;color:#5E5A7A;margin-top:8px}
.row{display:grid;grid-template-columns:330px minmax(0,1fr);gap:14px;align-items:start;margin-top:10px}.lab{font-size:23px;font-weight:700;margin-top:26px}
.colh{font-size:20px;font-weight:700;color:#3B2AA8;background:#EFEBFF;border-radius:12px;padding:8px 12px}
img.c{width:100%;display:block;border:1px solid #ECE9F4;border-radius:12px}
.dark{background:#121024;color:#F2F0FF}.dark .q{color:#B5B0D6}.dark .colh{background:#2A2547;color:#C9BFFF}.dark img.c{border-color:#2A2547}
.tabs{display:flex;gap:16px;flex-wrap:wrap;margin-top:12px}.tab{display:flex;align-items:center;gap:10px;height:40px;padding:0 14px;border-radius:10px 10px 0 0;font-size:15px}
.fav{display:flex;gap:20px;align-items:flex-end;flex-wrap:wrap;margin-top:12px}.fav figure{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:15px;color:#5E5A7A}
.zoom{image-rendering:pixelated;width:128px;height:128px}.box{border:1px solid #ECE9F4;border-radius:16px;padding:16px;margin-top:12px}
.bar{display:flex;align-items:center;gap:20px;height:64px;padding:0 16px;border-bottom:1px solid #ECE9F4}.logo{display:flex;align-items:center;gap:9px;font-weight:800;font-size:19px;letter-spacing:-.01em;white-space:nowrap}
.logo .wx{color:#5B3FE4}.tint{border-radius:16px;padding:18px;display:flex;gap:28px;align-items:center;margin-top:12px}.violet{background:#5B3FE4;color:#fff}.violet .wx{color:#fff}.nightbg{background:#121024;color:#F2F0FF}.nightbg .wx{color:#9786FF}
.av{width:32px;height:32px;border-radius:50%;background:#EFEBFF;color:#3B2AA8;display:grid;place-items:center;font-weight:600;font-size:13px}.ico{width:96px;height:96px;display:grid;place-items:center;background:#5B3FE4}.sq{border-radius:22px}.rd{border-radius:50%}</style>'''


def page(inner, dark=False):
    return f'<!doctype html><html lang="vi"><head><meta charset="utf-8"><style>{kit.fonts_css(False)}</style>{CSS}</head><body class="{"dark" if dark else ""}">{inner}</body></html>'


def screens_sheet(dark):
    t = '-dark' if dark else ''
    rows = '<div class="row"><div class="colh">Điện thoại 360</div><div class="colh">Máy tính 1440</div></div>'
    for sid, lab, (ms, mh), (ds, dh) in ROWS:
        m = crop(f'{SHOTS}/{sid}{t}-360-{key(ms)}.png', ms, mh)
        d = crop(f'{SHOTS}/{sid}{t}-1440-{key(ds)}.png', ds, dh)
        rows += f'<div class="lab">{sid} {lab}</div><div class="row"><img class="c" src="{m}"><img class="c" src="{d}"></div>'
    mode = 'tối' if dark else 'sáng'
    return page(f'''<h1>24.N1 đã chọn ({mode}): bỏ hồng, Tiến độ xanh mòng két, thanh 5 đoạn, chữ "n nấc", logo B</h1>
  <p class="q">Bản dựng cuối của gói concept. Màu AA theo app (24.1).</p>{rows}''', dark)


V = '#5B3FE4'


def logo_sheet():
    fav = ''.join(f'<figure><img src="{REVIEW}/fav/final-{s}.png" width="{s}" height="{s}"><span>{s} px thật</span></figure>'
                  f'<figure><img class="zoom" src="{REVIEW}/fav/final-{s}.png"><span>{s} px phóng to</span></figure>' for s in (16, 32))
    tabs = ''.join(f'<div class="tab" style="background:{bg};color:{fg}"><img src="{REVIEW}/fav/final-16.png" width="16" height="16">{APP_NAME}: Học</div>'
                   for bg, fg in (('#FFFFFF', '#1F1F1F'), ('#DEE1E6', '#1F1F1F'), ('#35363A', '#E8EAED'), ('#202124', '#E8EAED')))
    nav = '<span style="font-size:15px;color:#5E5A7A">Học&nbsp;&nbsp;&nbsp;Bộ thẻ&nbsp;&nbsp;&nbsp;Luyện thi</span>'
    phone = (f'<div class="box" style="width:360px;padding:0"><div class="bar" style="height:52px;gap:2px"><span class="logo" style="font-size:17px;gap:7px;flex:1">{logo_mark(24, V)}{wordmark()}</span>'
             f'{ic("search", 21)}&nbsp;&nbsp;{ic("bell", 21)}&nbsp;&nbsp;<span class="av">M</span></div></div>')
    return page(f'''<h1>Logo B: chữ lồng MX</h1><p class="q">Favicon riêng có khe giữa M và X, kênh trong suốt; kiểm trên tab sáng và tối.</p>
  <div class="lab">Favicon</div><div class="fav">{fav}</div><div class="tabs">{tabs}</div>
  <div class="lab">Thanh trên máy tính và điện thoại</div><div class="box" style="padding:0"><div class="bar"><span class="logo">{logo_mark(26, V)}{wordmark()}</span>{nav}</div></div>{phone}
  <div class="lab">Nền tím và nền tối</div><div class="tint violet"><span class="logo">{logo_mark(26, "#fff")}{wordmark()}</span><span class="logo" style="font-size:16px;gap:6px">{logo_mark(16, "#fff")}{wordmark()}</span></div>
  <div class="tint nightbg"><span class="logo">{logo_mark(26, "#9786FF")}{wordmark()}</span><span class="logo" style="font-size:16px;gap:6px">{logo_mark(16, "#9786FF")}{wordmark()}</span></div>
  <div class="lab">Icon app</div><div class="tint" style="padding:0"><div class="ico sq">{logo_mark(58, "#fff", bare=True)}</div><div class="ico rd">{logo_mark(52, "#fff", bare=True)}</div></div>''')


def pillar_sheet():
    """Sáu trụ cột: chip và ô biểu tượng ở sáng và tối, kèm tỉ lệ tương phản đo trên trang render (getComputedStyle)."""
    def panel(dark):
        cells = ''.join(f'<div class="pc"><span class="lic c-{t}" data-pair="{t}">{ic(i, 22)}</span><span class="chip c-{t}">{n}</span><span class="cr" data-cr="{t}"></span></div>' for t, n, i in PILLARS)
        return f'<div class="app {"dark" if dark else ""}" style="min-height:0;padding:20px;border-radius:16px"><div class="h3">{"Tối" if dark else "Sáng"}</div><div class="pgrid">{cells}</div></div>'
    css = '<style>.pgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:12px}.pc{display:flex;align-items:center;gap:10px}.cr{font-size:14px;color:var(--ink2)}</style>'
    js = """<script>
function L(c){const m=c.match(/[\\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*m[0]+.7152*m[1]+.0722*m[2]}
document.querySelectorAll('[data-cr]').forEach(el=>{const t=el.parentElement.querySelector('.lic');const cs=getComputedStyle(t);const a=L(cs.color),b=L(cs.backgroundColor);
el.textContent=((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)+':1'})
</script>"""
    body = f'<div class="app" style="min-height:0;padding:28px">{css}<h1 class="h1 s">Màu trụ cột: chip và ô biểu tượng</h1><p class="lead mt8">Tối: nền là màu trụ cột 18 % trên surface, chữ nhạt. Vật thể giữ giấy sáng. Số là tỉ lệ đo trên trang.</p><div class="mt24">{panel(False)}</div><div class="mt16">{panel(True)}</div></div>'
    return kit.html('Trụ cột', body + js)


def compose():
    os.makedirs(SRC, exist_ok=True)
    sheets = {'final-1-sang': screens_sheet(False), 'final-2-toi': screens_sheet(True), 'final-3-logo': logo_sheet(), 'final-4-tru-cot': pillar_sheet()}
    j = []
    for name, html in sheets.items():
        open(f'{SRC}/{name}.html', 'w').write(html)
        j.append(dict(file=f'{SRC}/{name}.html', out=f'{REVIEW}/sheets/{name}.png', w=WIDTH, h=800, dsf=1))
    json.dump(j, open(f'{OUT}/jobs-compose.json', 'w'))
    print(len(j), 'sheets -> node shoot_jobs.mjs out/jobs-compose.json')


if __name__ == '__main__':
    if sys.argv[1:2] == ['jobs']:
        jobs()
    elif sys.argv[1:2] == ['compose']:
        compose()
    else:
        print(__doc__)

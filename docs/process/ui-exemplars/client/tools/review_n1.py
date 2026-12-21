"""Bảng trước và sau của 24.N1 (bỏ mô-típ hoa): ../review/24-n1/before-after.html, ảnh trước thu nhỏ trong before/.

python3 review_n1.py before-after <screens cũ> <shots cũ>
Trang logo.html và ảnh so phương án (sheets/1a…6) dựng bằng bản công cụ ở commit d19ab03b, trước khi chủ dự án chọn; giữ để tra lịch sử.
Ảnh tổng hợp tổ hợp đã chọn: review_sheets.py.
"""
import json, os, sys
TOOLS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOLS)
import kit
from kit import APP_NAME

PACK = os.path.dirname(TOOLS)
REVIEW = os.path.join(PACK, 'review', '24-n1')
OUT = os.path.join(TOOLS, 'out')


def before_after(old_screens, old_shots):
    """Bảng trước và sau cho mọi màn có hoa (logo, hoa nhớ, ảnh hoa). Ảnh trước thu nhỏ từ shots/ cũ vào before/; ảnh sau là ../../shots/ của gói."""
    from PIL import Image
    man = json.load(open(os.path.join(OUT, 'manifest.json')))
    os.makedirs(os.path.join(REVIEW, 'before'), exist_ok=True)
    rows, ids = '', []
    for s in man:
        old = open(os.path.join(old_screens, f"{s['id']}.html")).read()
        found = [lab for lab, key in (('logo hoa', 'FFB0C2'), ('hoa nhớ', 'var(--petal)'), ('ảnh hoa', 'img/blossom.png')) if key in old]
        if not found:
            continue
        ids.append(s['id'])
        for k, w in (('d', 640), ('m', 320)):
            im = Image.open(os.path.join(old_shots, f"{s['id']}-{k}.jpg")).convert('RGB')
            im.resize((w, round(im.height * w / im.width))).save(os.path.join(REVIEW, 'before', f"{s['id']}-{k}.jpg"), quality=62)
        img = lambda src, alt: f'<a href="{src}"><img loading="lazy" src="{src}" alt="{alt}"></a>'
        rows += (f'<section class="ba" id="{s["id"]}"><h2 class="h3">{s["id"]} {s["name"]} <span class="meta">({", ".join(found)})</span></h2><div class="grid">'
                 f'<div><div class="lab">Trước, máy tính</div>{img(f"before/{s["id"]}-d.jpg", "trước")}</div><div><div class="lab">Sau, máy tính</div>{img(f"../../shots/{s["id"]}-d.jpg", "sau")}</div>'
                 f'<div><div class="lab">Trước, điện thoại</div>{img(f"before/{s["id"]}-m.jpg", "trước")}</div><div><div class="lab">Sau, điện thoại</div>{img(f"../../shots/{s["id"]}-m.jpg", "sau")}</div></div></section>')
    css = """<style>.lp{max-width:1320px;margin:0 auto;padding:32px 24px 64px}.ba{margin-top:40px}.grid{display:grid;grid-template-columns:2fr 2fr 1fr 1fr;gap:12px;margin-top:12px;align-items:start}
.grid img{width:100%;border:1px solid var(--line);border-radius:10px;display:block}.lab{font-size:13px;color:var(--ink3);margin-bottom:6px}.toc{display:flex;flex-wrap:wrap;gap:6px;margin-top:16px}
@media (max-width:719px){.grid{grid-template-columns:1fr 1fr}.lp{padding:20px 16px}}</style>"""
    toc = ''.join(f'<a class="chip c-gray" href="#{i}">{i}</a>' for i in ids)
    body = f'''<div class="app">{css}<div class="lp"><h1 class="h1 s">Trước và sau 24.N1: {len(ids)} màn có hoa</h1>
  <p class="lead mt8" style="max-width:900px">Trước: gói concept trước 24.N1. Sau: tổ hợp chủ dự án chọn 2026-12-10 (bỏ hồng, Tiến độ xanh mòng két, thanh 5 đoạn, chữ "n nấc", logo B).</p>
  <div class="toc">{toc}</div>{rows}</div></div>'''
    open(os.path.join(REVIEW, 'before-after.html'), 'w').write(kit.html(f'{APP_NAME}: trước và sau 24.N1', body, portable=True))
    return ids


if __name__ == '__main__':
    if sys.argv[1:2] == ['before-after']:
        print('before-after.html:', before_after(sys.argv[2], sys.argv[3]))
    else:
        print(__doc__)

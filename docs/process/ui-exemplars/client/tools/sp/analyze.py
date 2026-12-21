import json, re, sys, os
from PIL import Image, ImageDraw

def oklab_hex(L, a, b):
    l_ = L + 0.3963377774 * a + 0.2158037573 * b; m_ = L - 0.1055613458 * a - 0.0638541728 * b; s_ = L - 0.0894841775 * a - 1.2914855480 * b
    l, m, s3 = l_ ** 3, m_ ** 3, s_ ** 3
    rl = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s3; gl = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s3; bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s3
    f = lambda x: max(0, min(255, round(255 * (1.055 * x ** (1 / 2.4) - 0.055 if x > 0.0031308 else 12.92 * x))))
    return '#%02X%02X%02X' % (f(rl), f(gl), f(bl))
def rgb(s):
    if not s: return None
    mo = re.match(r'oklab\(([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: / ([\d.]+))?\)', s.strip())
    if mo:
        h = oklab_hex(float(mo.group(1)), float(mo.group(2)), float(mo.group(3))); a_ = float(mo.group(4) or 1)
        return 'trong suốt' if a_ == 0 else h if a_ == 1 else f'{h}/{a_:.2f}'
    m0 = re.match(r'color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: / ([\d.]+))?\)', s.strip())
    if m0:
        r_, g_, b_ = (float(m0.group(i)) * 255 for i in (1, 2, 3)); a_ = float(m0.group(4) or 1)
        h = '#%02X%02X%02X' % (round(r_), round(g_), round(b_))
        return 'trong suốt' if a_ == 0 else h if a_ == 1 else f'{h}/{a_:.2f}'
    m = re.match(r'rgba?\(([^)]+)\)', s.strip())
    if not m: return s.strip()
    p = [float(x) for x in re.split(r'[ ,/]+', m.group(1)) if x]
    a = p[3] if len(p) > 3 else 1
    if a == 0: return 'trong suốt'
    h = '#%02X%02X%02X' % tuple(round(v) for v in p[:3])
    return h if a == 1 else f'{h}/{a:.2f}'
def px(s):
    try: return float(str(s).replace('px', ''))
    except: return None
def border(s):
    if not s: return None
    w = re.match(r'([\d.]+)px', s); st = re.search(r'\b(none|solid|dashed|dotted|hidden)\b', s)
    width = float(w.group(1)) if w else 0
    style = st.group(1) if st else ''
    if width == 0 or style in ('none', 'hidden'): return 'không'
    c = [rgb(m.group(0)) for m in re.finditer(r'(rgba?|oklab|color)\([^)]+\)', s)]
    return f'{width:g}px {style} {c[0] if c else ""}'
def shadow(s):
    if not s or s == 'none': return 'không'
    parts = re.split(r',(?![^(]*\))', s)
    keep = [p.strip() for p in parts if not re.search(r'rgba\([^)]*,\s*0\)|transparent', p) and not re.search(r'color\(srgb[^)]*/ 0\)', p)]
    if not keep: return 'không'
    return re.sub(r'(rgba?|color)\([^)]+\)', lambda m: rgb(m.group(0)), ', '.join(keep))
def same_color(a, b):
    if a == b: return True
    ha, hb = (a or '').split('/')[0], (b or '').split('/')[0]
    if ha.startswith('#') and hb.startswith('#') and ('/' in (a or '')) == ('/' in (b or '')):
        return all(abs(int(ha[i:i+2], 16) - int(hb[i:i+2], 16)) <= 2 for i in (1, 3, 5))
    return False
def lh(m):
    v = m['style']['line-height']
    return v if v == 'normal' else f"{px(v):g}"
def fam(m): return m['style']['font-family'].split(',')[0].strip().strip('"\'')
def desc(m):
    if m is None: return 'không có'
    if m.get('missing'): return m['missing']
    if m['hidden']: return 'ẩn'
    s = m['style']; t = m.get('tstyle')
    font = f"{px(t['font-size']):g}/{t['font-weight']}/{lh({'style': t})}; {rgb(t['color'])}" if t else f"(không chữ) {rgb(s['color'])}"
    return f"{m['x']:.0f}, {m['y']:.0f}, {m['width']:.0f}, {m['height']:.0f}; {font} trên {rgb(s['background-color'])}"
def present(m): return m is not None and not m.get('missing') and not m['hidden']

def compare(item, by_name, mode):
    c, r, o = item['c'], item['r'], item['opts']
    name, level = item['name'], item['level']
    res = {'diffs': [], 'sev': 0}
    if not present(c) and not present(r):
        res['diffs'].append('cả hai ẩn hoặc không có'); return res
    if not present(c):
        res['diffs'].append('thừa ở màn thật' + (' (ảnh đích ẩn ở cỡ này)' if c and not c.get('missing') else '')); res['sev'] = 5 if level != 'phần tử' else 4; return res
    if not present(r):
        res['diffs'].append('thiếu ở màn thật' + (' (ẩn)' if r and not r.get('missing') else '')); res['sev'] = 5 if level != 'phần tử' else 4; return res
    cs, rs = c['style'], r['style']
    if o.get('divider'):
        a, b = border(cs['border-bottom']), border(rs['border-bottom'])
        if a != b and not (a.split(' ')[:2] == b.split(' ')[:2] and same_color(a.split(' ')[-1], b.split(' ')[-1])):
            res['diffs'].append(f'đường chia {a} → {b}'); res['sev'] = 3
        return res
    tc, tr = (c.get('tstyle'), r.get('tstyle')) if level == 'phần tử' and not o.get('box') else (None, None)
    if mode == 'light':
        dx, dy, dw, dh = r['x'] - c['x'], r['y'] - c['y'], r['width'] - c['width'], r['height'] - c['height']
        textdiff = c['text'] != r['text']
        if level in ('khung', 'khối'):
            if abs(dx) > 8 or abs(dy) > 8: res['diffs'].append(f'vị trí x {dx:+.0f}, y {dy:+.0f}'); res['sev'] = max(res['sev'], 3)
            if abs(dw) > 2 or abs(dh) > 2: res['diffs'].append(f'cỡ rộng {dw:+.0f}, cao {dh:+.0f}'); res['sev'] = max(res['sev'], 2)
        else:
            p = by_name.get(o.get('parent'))
            if p and present(p['c']) and present(p['r']):
                rx = (r['x'] - p['r']['x']) - (c['x'] - p['c']['x']); ry = (r['y'] - p['r']['y']) - (c['y'] - p['c']['y'])
                if abs(rx) > 2 or abs(ry) > 2: res['diffs'].append(f'vị trí trong khối x {rx:+.0f}, y {ry:+.0f}'); res['sev'] = max(res['sev'], 2)
            elif abs(dx) > 2 or abs(dy) > 2:
                res['diffs'].append(f'vị trí x {dx:+.0f}, y {dy:+.0f}'); res['sev'] = max(res['sev'], 2)
            if abs(dw) > 2 or abs(dh) > 2:
                res['diffs'].append(f'cỡ rộng {dw:+.0f}, cao {dh:+.0f}' + (' (chữ khác)' if textdiff else '')); res['sev'] = max(res['sev'], 2)
        T = lambda m: {'style': m['tstyle']}
        for k, f in ([('font-size', lambda m: f"{px(m['style']['font-size']):g}"), ('font-weight', lambda m: m['style']['font-weight']), ('line-height', lh), ('font-family', fam)] if tc and tr else []):
            a, b = f(T(c)), f(T(r))
            if a != b:
                if k == 'line-height' and a != 'normal' and b != 'normal' and abs(float(a) - float(b)) < 0.6: continue
                res['diffs'].append(f'{k} {a} → {b}'); res['sev'] = max(res['sev'], 3)
        if tc and tr and tc['letter-spacing'] != tr['letter-spacing'] and not ({tc['letter-spacing'], tr['letter-spacing']} <= {'normal', '0px'}):
            res['diffs'].append(f"letter-spacing {tc['letter-spacing']} → {tr['letter-spacing']}"); res['sev'] = max(res['sev'], 3)
        a, b = cs['border-radius'], rs['border-radius']
        na = ' '.join(f'{px(x) or 0:g}' if px(x) is not None and px(x) < 1000 else 'full' for x in a.split())
        nb = ' '.join(f'{px(x) or 0:g}' if px(x) is not None and px(x) < 1000 else 'full' for x in b.split())
        if min(c['width'], c['height']) / 2 <= max([px(x) or 0 for x in a.split()] or [0]): na = 'full'
        if min(r['width'], r['height']) / 2 <= max([px(x) or 0 for x in b.split()] or [0]): nb = 'full'
        vis = lambda st: rgb(st['background-color']) != 'trong suốt' or any(border(st['border-' + q]) != 'không' for q in ('top', 'right', 'bottom', 'left')) or shadow(st['box-shadow']) != 'không'
        if o.get('noradius') or not (vis(cs) or vis(rs)): na = nb
        if na != nb and not (set(na.split()) | set(nb.split())) <= {'0'}: res['diffs'].append(f'bo {na} → {nb}'); res['sev'] = max(res['sev'], 3)
        sa, sb = shadow(cs['box-shadow']), shadow(rs['box-shadow'])
        if sa != sb: res['diffs'].append(f'bóng {sa} → {sb}'); res['sev'] = max(res['sev'], 3)
        for k in ('padding', 'gap'):
            va = [px(x) for x in cs[k].split()] if cs[k] != 'normal' else [0]; vb = [px(x) for x in rs[k].split()] if rs[k] != 'normal' else [0]
            if None in va or None in vb: continue
            def ex(v, n): return (v * 4)[:4] if len(v) == 1 else (v + v)[:4] if len(v) == 2 and n == 4 else (v + [v[1]])[:4] if len(v) == 3 else v
            n = 4 if k == 'padding' else 2
            if any(abs(x - y) > 2 for x, y in zip(ex(va, n)[:n], ex(vb, n)[:n])): res['diffs'].append(f'{k} {cs[k]} → {rs[k]}'); res['sev'] = max(res['sev'], 1)
    textcol = [('màu chữ', rgb(tc['color']), rgb(tr['color']))] if tc and tr else ([('màu (icon)', rgb(cs['color']), rgb(rs['color']))] if 'icon' in name or 'mũi tên' in name or o.get('icon') else [])
    checks = textcol + [('nền', rgb(cs['background-color']), rgb(rs['background-color']) if not o.get('nobg') else rgb(cs['background-color']))]
    checks += [(f'viền {side}', border(cs['border-' + side]), border(rs['border-' + side])) for side in ('top', 'right', 'bottom', 'left') if not o.get('noborder')]
    for label, a, b in checks:
        if label.startswith('viền'):
            if a != b:
                ca, cb = a.split(' ')[-1] if a != 'không' else a, b.split(' ')[-1] if b != 'không' else b
                if not (a.split(' ')[:2] == b.split(' ')[:2] and same_color(ca, cb)):
                    res['diffs'].append(f'{label} {a} → {b}'); res['sev'] = max(res['sev'], 3)
        elif not same_color(a, b):
            res['diffs'].append(f'{label} {a} → {b}'); res['sev'] = max(res['sev'], 3)
    return res

def main(dirpath):
    data = json.load(open(f'{dirpath}/data.json'))
    mode = 'dark' if dirpath.rstrip('/').endswith('dark') else 'light'
    by_name = {d['name']: d for d in data}
    rows, prev_shift = [], None
    for i, d in enumerate(data):
        res = compare(d, by_name, mode)
        cas = ''
        if mode == 'light' and d['level'] in ('khung', 'khối') and present(d['c']) and present(d['r']) and not d['r'].get('fixed'):
            dy = d['r']['y'] - d['c']['y']
            if prev_shift is not None and abs(dy) > 8 and abs(dy - prev_shift) <= 8: cas = f'kéo theo khối trên (y {prev_shift:+.0f})'
            if not d['opts'].get('parent'): prev_shift = (d['r']['y'] + d['r']['height']) - (d['c']['y'] + d['c']['height'])
        rows.append({'i': i, 'name': d['name'], 'level': d['level'], 'c': desc(d['c']), 'r': desc(d['r']), 'diffs': res['diffs'], 'sev': res['sev'], 'cascade': cas, 'note': d['opts'].get('note', '')})
    json.dump(rows, open(f'{dirpath}/rows.json', 'w'), ensure_ascii=False, indent=1)
    if mode == 'light':
        os.makedirs(f'{dirpath}/pairs', exist_ok=True)
        for r in rows:
            if r['sev'] == 0: continue
            ims = [Image.open(p) if os.path.exists(p) else None for p in (f"{dirpath}/c-{r['i']:03d}.png", f"{dirpath}/r-{r['i']:03d}.png")]
            if not any(ims): continue
            w = sum(im.width if im else 0 for im in ims) + 48; h = max(im.height if im else 0 for im in ims) + 16
            canvas = Image.new('RGB', (w, h), (255, 255, 255)); dr = ImageDraw.Draw(canvas)
            for gx in range(0, w, 16): dr.line([(gx, 0), (gx, h)], fill=(225, 225, 235))
            for gy in range(0, h, 16): dr.line([(0, gy), (w, gy)], fill=(225, 225, 235))
            x = 16
            for im in ims:
                if im: canvas.paste(im, (x, 16)); x += im.width + 16
                else: x += 16
            canvas.save(f"{dirpath}/pairs/{r['i']:03d}.png")
    return rows

if __name__ == '__main__':
    for r in sorted(main(sys.argv[1]), key=lambda r: -r['sev']):
        print(r['sev'], r['name'][:50].ljust(50), '; '.join(r['diffs'])[:160], r['cascade'])

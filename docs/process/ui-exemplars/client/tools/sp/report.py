import json, sys, re, collections
cases = [('shell', 'Khung (S05 ↔ /study)'), ('s34', 'S34 ↔ /classes'), ('s39', 'S39 ↔ /menu')]
def load(c, w, m): return json.load(open(f'out/{c}-{w}-{m}/rows.json'))
def group(rows):
    g = collections.OrderedDict()
    for r in rows:
        if r['sev'] == 0: continue
        key_name = re.sub(r'(ô|viên|icon|nhãn|khu) (Học|Bộ thẻ|Luyện thi|Truyện|Lớp học)$', r'\1 *', r['name'])
        key_name = re.sub(r'hàng \d', 'hàng *', key_name); key_name = re.sub(r'Vé lớp \d', 'Vé lớp *', key_name)
        key_name = re.sub(r'hàng [^>]+ > (tên|mũi tên|ô biểu tượng|dòng phụ|đường chia với hàng dưới)$', r'hàng * > \1', key_name)
        key_name = re.sub(r'Nhóm [^>]+ > (nhãn|hàng)', r'Nhóm * > \1', key_name)
        diffs = '; '.join(r['diffs'])
        norm = re.sub(r'[+-]\d+', '±n', diffs) if key_name != r['name'] else diffs
        g.setdefault((key_name, norm), []).append(r)
    return g
for c, title in cases:
    for w in (360, 1440):
        rows = load(c, w, 'light')
        print(f'\n### {title}, {w}, sáng: {len(rows)} thành phần, {sum(1 for r in rows if r["sev"])} lệch, {sum(1 for r in rows if not r["sev"])} khớp')
        for (kn, norm), rs in sorted(group(rows).items(), key=lambda kv: -kv[1][0]['sev']):
            r = rs[0]
            label = kn if len(rs) > 1 else r['name']
            extra = f' (×{len(rs)})' if len(rs) > 1 else ''
            diffs = '; '.join(r['diffs']) if len(rs) == 1 else norm
            cas = f' [{r["cascade"]}]' if r['cascade'] else ''
            print(f'- [{r["sev"]}] {label}{extra}: {diffs}{cas}')
    for w in (360, 1440):
        rows = load(c, w, 'dark')
        print(f'\n### {title}, {w}, tối (so màu): {len(rows)} thành phần, {sum(1 for r in rows if r["sev"])} lệch')
        for (kn, norm), rs in sorted(group(rows).items(), key=lambda kv: -kv[1][0]['sev']):
            r = rs[0]
            diffs = [d for d in r['diffs'] if re.match(r'(màu|nền|viền|đường chia|thiếu|thừa)', d)]
            if not diffs: continue
            print(f'- {kn if len(rs) > 1 else r["name"]}{f" (×{len(rs)})" if len(rs) > 1 else ""}: {"; ".join(diffs)}')

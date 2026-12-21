#!/usr/bin/env python3
"""Gộp kết quả `analyze.py` của nhiều ca thành `sp-table.csv` (mẫu bảng của runbook screen-compare, SP 7).

Dùng: python3 table.py <thư mục out> <rules.json> <sp-table.csv> <ca> [<ca> ...]
  <out>/<ca>-<360|1440>-<light|dark>/rows.json phải có (chạy run.mjs rồi analyze.py trước).
  rules.json: danh sách [regex tên thành phần, hướng xử lý] hoặc [regex tên, hướng, regex ca] (rule đầu khớp thì dùng).
Mọi dòng lệch phải có hướng: còn dòng chưa gán thì script in danh sách và thoát với mã 1 (không ghi file).
"""
import csv, json, re, sys

MODES = [('light', 'sáng'), ('dark', 'tối')]

def split(cell):
    if cell in ('không có', None): return ('', '', '')
    parts = [p.strip() for p in cell.split(';')]
    geom = parts[0] if parts else ''
    text = parts[1] if len(parts) > 1 and '/' in parts[1] else ''
    rest = [p for p in parts[1:] if p != text]
    return (geom, text, '; '.join(rest))

def direction(rule_list, case, name):
    for rule in rule_list:
        if re.search(rule[0], name) and (len(rule) < 3 or re.search(rule[2], case)):
            return rule[1]
    return None

def main():
    out, rules_path, csv_path, *cases = sys.argv[1:]
    rules = json.load(open(rules_path, encoding='utf8'))
    lines, missing = [], []
    for case in cases:
        for width in (360, 1440):
            for mode, label in MODES:
                for r in json.load(open(f'{out}/{case}-{width}-{mode}/rows.json', encoding='utf8')):
                    cg, ct, cc = split(r['c']); rg, rt, rc = split(r['r'])
                    diffs = '; '.join(r['diffs']) if r['diffs'] else 'khớp'
                    if r['sev'] == 0: why = 'khớp'
                    else:
                        why = direction(rules, case, r['name'])
                        if why is None: missing.append(f'{case} {width} {mode}: {r["name"]}: {diffs}'); why = ''
                    lines.append([case.upper(), width, label, r['name'], cg, ct, cc, rg, rt, rc, r['sev'], diffs, why])
    if missing:
        print('Thiếu hướng cho', len(missing), 'dòng:'); print('\n'.join(missing)); sys.exit(1)
    with open(csv_path, 'w', encoding='utf8', newline='') as f:
        w = csv.writer(f)
        w.writerow(['Màn', 'Cỡ', 'Chế độ', 'Thành phần', 'Ảnh đích: x, y, rộng, cao', 'Ảnh đích: chữ (cỡ/đậm/dòng)', 'Ảnh đích: màu, nền, bo, viền', 'Màn thật: x, y, rộng, cao', 'Màn thật: chữ (cỡ/đậm/dòng)', 'Màn thật: màu, nền, bo, viền', 'Mức', 'Lệch', 'Hướng'])
        w.writerows(lines)
    print(f'{len(lines)} dòng, {sum(1 for l in lines if l[10] != 0)} lệch, tất cả có hướng -> {csv_path}')

main()

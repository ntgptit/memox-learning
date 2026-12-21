#!/usr/bin/env python3
"""Cuts the picture of every part from one shot per side (M24, WBS 24.1t): one full-page shot is 0.14–0.34 s where 40 element shots took 1.8–2.7 s.

Dùng: python3 crop.py <out>/<ca>-<w>-<m>
  Đọc data.json (vị trí theo CSS px, run.mjs ghi) và meta.json (dsf). Phần nằm dưới phần tử fixed (thanh trên, thanh tab) cắt từ <side>-viewport.png
  (chụp ở đầu trang); phần khác cắt từ <side>-cut.png (cả trang, phần tử fixed bị ẩn để không đè lên nội dung). Ghi <side>-NNN.png, lề 2 px CSS.
"""
import json, os, sys
from PIL import Image

MARGIN = 2


def crop_all(out):
    items = json.load(open(f'{out}/data.json', encoding='utf8'))
    dsf = json.load(open(f'{out}/meta.json', encoding='utf8')).get('dsf', 2)
    shots, written = {}, 0
    for index, item in enumerate(items):
        for side in ('c', 'r'):
            part = item.get(side) or {}
            if part.get('missing') or part.get('hidden') or not part.get('width') or not part.get('height'):
                continue
            source = f"{out}/{side}-{'viewport' if part.get('fixed') else 'cut'}.png"
            if source not in shots:
                shots[source] = Image.open(source) if os.path.exists(source) else None
            shot = shots[source]
            if shot is None:
                continue
            box = (max(0, round((part['x'] - MARGIN) * dsf)), max(0, round((part['y'] - MARGIN) * dsf)),
                   min(shot.width, round((part['x'] + part['width'] + MARGIN) * dsf)), min(shot.height, round((part['y'] + part['height'] + MARGIN) * dsf)))
            if box[2] <= box[0] or box[3] <= box[1]:
                continue
            shot.crop(box).save(f'{out}/{side}-{index:03d}.png')
            written += 1
    return written


if __name__ == '__main__':
    print(crop_all(sys.argv[1]), 'ảnh cắt')

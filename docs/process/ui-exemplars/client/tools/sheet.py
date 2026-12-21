"""Ghép nhanh ảnh máy tính + điện thoại để soát: python3 sheet.py /tmp/x.jpg S05 S16"""
import os, sys
from PIL import Image, ImageDraw
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out')
ids = sys.argv[2:]; out = sys.argv[1]
DW, MW, H = 640, 250, 1000
tiles = []
for i in ids:
    d = Image.open(f'{OUT}/shots/{i}-d.png').convert('RGB'); m = Image.open(f'{OUT}/shots/{i}-m.png').convert('RGB')
    d = d.resize((DW, int(d.height * DW / d.width))).crop((0, 0, DW, min(H, int(d.height * DW / d.width))))
    m = m.resize((MW, int(m.height * MW / m.width))).crop((0, 0, MW, min(H, int(m.height * MW / m.width))))
    t = Image.new('RGB', (DW + MW + 30, max(d.height, m.height) + 26), '#d9d6e6')
    t.paste(d, (0, 26)); t.paste(m, (DW + 30, 26)); ImageDraw.Draw(t).text((6, 6), i, fill='black'); tiles.append(t)
W = max(t.width for t in tiles); Ht = sum(t.height + 10 for t in tiles)
s = Image.new('RGB', (W, Ht), 'white'); y = 0
for t in tiles: s.paste(t, (0, y)); y += t.height + 10
s.save(out, quality=78)

"""Tách nền tối gần đồng màu của ảnh vật thể thành PNG nền trong (để đặt lên bìa pastel).

python3 matte.py nguon.png ra.png [--bg 12,31,38] [--box x0,y0,x1,y1]

Nền là vùng màu gần --bg nối với mép ảnh, cộng các lỗ lớn rất gần màu nền (ví dụ lòng ống nghe).
Viền được làm mềm 2 px và gỡ ám màu nền. Ảnh nền trắng thì không cần tách: kit.img() dùng mix-blend-mode multiply.
"""
import argparse
import numpy as np
import scipy.ndimage as nd
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('src'); ap.add_argument('dst')
ap.add_argument('--bg', default='12,31,38'); ap.add_argument('--box', default=None)
a = ap.parse_args()
im = Image.open(a.src).convert('RGB')
if a.box:
    im = im.crop(tuple(int(v) for v in a.box.split(',')))
px = np.asarray(im).astype(float)
bg = np.array([float(v) for v in a.bg.split(',')])
d = np.sqrt(((px - bg) ** 2).sum(-1))
lab, _ = nd.label(d < 34)
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
mask = np.isin(lab, list(edge))
holes, k = nd.label(d < 14)
sizes = nd.sum(np.ones_like(d), holes, range(1, k + 1))
mask |= np.isin(holes, [i + 1 for i, s in enumerate(sizes) if s > 120])
near = nd.binary_dilation(mask, iterations=2) & ~mask
alpha = np.ones(d.shape); alpha[mask] = 0
alpha[near] = np.minimum(alpha[near], np.clip((d - 10) / 60, 0, 1)[near])
ae = np.clip(alpha, 0.05, 1)[..., None]
col = np.where(((alpha > 0) & (alpha < 1))[..., None], (px - (1 - ae) * bg) / ae, px)
out = Image.fromarray(np.dstack([np.clip(col, 0, 255), alpha * 255]).astype(np.uint8), 'RGBA')
out.crop(out.getbbox()).save(a.dst)
print(a.dst, out.getbbox())

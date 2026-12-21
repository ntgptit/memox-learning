"""Tách nền trắng ảnh MuseCloud thành WebP có alpha, dựng lại bóng tiếp đất #064E43.

Dùng: python cutout.py <in> <out.webp> <W> <H> <fill> [quality]
fill = tỉ lệ cạnh lớn nhất của vật chiếm trong khung (0..1). Vật đặt giữa-dưới.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

SHADOW = np.array([0x06, 0x4E, 0x43], float)
MAX_SHADOW_ALPHA = 0.22
GRAD = float(__import__('os').environ.get('B3_GRAD', '0.012'))


def shadow_t(rgb):
    """Độ đậm t của nền/bóng: nền = trắng pha xanh sâu T với tỉ lệ t. Trả (t, residual)."""
    T = np.array([29.0, 101.0, 82.0])
    d = 255.0 - T
    v = 255.0 - rgb.astype(float)
    t = (v @ d) / (d @ d)
    res = np.linalg.norm(v - t[..., None] * d, axis=2)
    return t, res


def segment(rgb):
    t, res = shadow_t(rgb)
    ts = ndi.gaussian_filter(t, 1.0)
    gt = np.hypot(ndi.sobel(ts, 0), ndi.sobel(ts, 1)) / 8.0
    cand = (res < 16) & (t > -0.05) & (t < 1.2) & (gt < GRAD)
    lab, _ = ndi.label(cand)
    border = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    bg = np.isin(lab, border[border > 0])
    obj = ~bg
    gap = np.zeros_like(obj)
    obj = ndi.binary_opening(obj, iterations=1)
    obj = ndi.binary_fill_holes(obj) & ~gap
    lab, n = ndi.label(obj)
    if n > 1:
        sizes = ndi.sum(obj, lab, range(1, n + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s > 0.002 * obj.size]
        obj = np.isin(lab, keep)
    # lõi bóng (xanh sâu mờ dưới vật) bị tính nhầm là vật: trả về dạng bóng
    Y0 = int(float(__import__('os').environ.get('B3_Y0', '0.78')) * rgb.shape[0])
    solid = obj & (res < 16) & (t >= 0.93)
    solid = ndi.binary_opening(solid, iterations=2)
    lab, n = ndi.label(solid)
    if n:
        sizes = ndi.sum(solid, lab, range(1, n + 1))
        solid = np.isin(lab, [i + 1 for i, z in enumerate(sizes) if z > 3000])
    protect = ndi.binary_dilation(solid, iterations=6)
    core = obj & (res < 16) & (t > 0.15) & (t < 0.93) & ~protect
    near_bg = ndi.distance_transform_edt(obj) < 40
    core &= near_bg
    core[:Y0] = False
    core = ndi.binary_opening(core, iterations=2)
    core = ndi.binary_dilation(core, iterations=2)
    obj = obj & ~core
    circ = __import__('os').environ.get('B3_CIRCLE')  # "cx,cy,r": vật tròn xanh sâu cần giữ (đồng hồ)
    if circ:
        cx, cy, r = (float(v) for v in circ.split(','))
        yy, xx = np.mgrid[: obj.shape[0], : obj.shape[1]]
        outside = np.hypot(xx - cx, yy - cy) > r
        slab = obj & (res < 16) & (t >= 0.6) & outside
        slab[:Y0] = False
        slab = ndi.binary_opening(slab, iterations=3)
        obj = obj & ~ndi.binary_dilation(slab, iterations=3)
    return obj


def main(src, out, W, H, fill, q=80):
    W, H, fill, q = int(W), int(H), float(fill), int(q)
    rgb = np.array(Image.open(src).convert("RGB"))
    obj = segment(rgb)
    ys, xs = np.where(obj)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    # margin quanh vật cho bóng
    pad = int(0.04 * max(y1 - y0, x1 - x0))
    # bóng: độ tối của nền so với trắng, chỉ ngoài vật
    # bóng tiếp đất dựng lại (bỏ bóng của AI: không đều, có vệt trắng): dải đáy của vật, dịch xuống, nhòe rộng
    oh = y1 - y0
    strip = np.zeros_like(obj)
    strip[int(y1 - 0.10 * oh): y1] = obj[int(y1 - 0.10 * oh): y1]
    strip = np.roll(strip, int(0.035 * oh), axis=0)
    strip = ndi.binary_dilation(strip, iterations=int(0.012 * oh))
    sh = ndi.gaussian_filter(strip.astype(float), float(__import__('os').environ.get('B3_SHBLUR', '0.03')) * oh)
    sh = np.where(ndi.binary_erosion(obj, iterations=2), 0, sh)
    sh = np.clip(sh / max(sh.max(), 1e-6), 0, 1) * MAX_SHADOW_ALPHA
    # alpha vật: mép mềm 1px, khử viền trắng bằng co 1px
    a = ndi.binary_erosion(obj, iterations=2).astype(float)
    a = ndi.gaussian_filter(a, 1.0)
    alpha = np.maximum(a, sh)
    col = np.where(a[..., None] > 0.5, rgb.astype(float), SHADOW)
    # lan màu vật ra mép để không lộ trắng
    idx = ndi.distance_transform_edt(a < 0.99, return_distances=False, return_indices=True)
    inner = rgb.astype(float)[tuple(idx)]
    col = np.where((a[..., None] > 0.01), np.where(a[..., None] > 0.99, rgb, inner), SHADOW)
    rgba = np.dstack([col, alpha * 255]).clip(0, 255).astype(np.uint8)
    im = Image.fromarray(rgba, "RGBA")
    # cắt theo bbox vật + bóng
    ay = np.where(alpha > 0.02)
    im = im.crop((max(ay[1].min() - pad, 0), max(ay[0].min() - pad, 0), min(ay[1].max() + pad, im.width), min(ay[0].max() + pad, im.height)))
    # đặt vào khung W×H: vật chiếm `fill` cạnh lớn nhất
    ob = obj[y0:y1, x0:x1]
    scale = fill * max(W, H) / max(y1 - y0, x1 - x0) if W == H else min(fill * W / (x1 - x0), 0.75 * H / (y1 - y0))
    im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ox = W - im.width - int(0.02 * W) if W != H else (W - im.width) // 2
    oy = H - im.height - int(0.04 * H) if W != H else (H - im.height) // 2
    canvas.alpha_composite(im, (ox, oy))
    canvas.save(out, "WEBP", quality=q, method=6, exact=True)
    print(out, canvas.size)


if __name__ == "__main__":
    main(*sys.argv[1:])

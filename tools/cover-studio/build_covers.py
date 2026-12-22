#!/usr/bin/env python3
"""Normalize raw cover artwork into 5:7 (600x840) WebP/PNG assets and StoryBook preview sheets.

Usage:
  python tools/cover-studio/build_covers.py \
    --config .verify-screen/generated-covers/covers.json \
    --src-dir /path/to/raw/images \
    --out .verify-screen/generated-covers \
    --art-check
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parents[2]
ART_CHECK_SCRIPT = REPO_ROOT / "tools" / "art-check" / "check_art.py"

TARGET_W, TARGET_H = 600, 840
DEFAULT_MAX_KB = 140
QUALITY_LADDER = (86, 82, 78, 74, 70, 66, 62)

TIER_RIBBONS = {
    "beginner": "#4A7559",
    "intermediate": "#B55D3C",
    "advanced": "#253D6E",
    "topik": "#8E2A3B",
}

ALLOWED_GITIGNORED_ROOTS = (".verify-screen", ".tmp", "pdf-to-ui-output")


def assert_safe_output_dir(out_dir: Path, repo_root: Path = REPO_ROOT) -> None:
    resolved_out = out_dir.resolve()
    resolved_repo = repo_root.resolve()
    try:
        rel = resolved_out.relative_to(resolved_repo)
    except ValueError:
        return
    if not rel.parts or rel.parts[0] not in ALLOWED_GITIGNORED_ROOTS:
        allowed = ", ".join(ALLOWED_GITIGNORED_ROOTS)
        raise ValueError(
            f"EB8 guard: output directory '{out_dir}' is inside the git repo outside ignored folders ({allowed}). "
            "Write generated artwork to .verify-screen/..., .tmp/..., or a path outside the repo."
        )


def resolve_ribbon(item: dict) -> str:
    if item.get("ribbon"):
        return str(item["ribbon"])
    tier = str(item.get("tier") or "beginner").lower()
    return TIER_RIBBONS.get(tier, TIER_RIBBONS["beginner"])


def crop_to_aspect(img: Image.Image, target_w: int = TARGET_W, target_h: int = TARGET_H, trim: float = 0.0) -> Image.Image:
    if trim < 0 or trim >= 0.4:
        raise ValueError(f"trim must be in [0, 0.4), got {trim}")
    w, h = img.size
    if trim > 0:
        dx = int(round(w * trim))
        dy = int(round(h * trim))
        img = img.crop((dx, dy, w - dx, h - dy))
        w, h = img.size
    target_ratio = target_w / target_h
    cur_ratio = w / h
    if cur_ratio > target_ratio:
        new_w = int(round(h * target_ratio))
        left = (w - new_w) // 2
        img = img.crop((left, 0, left + new_w, h))
    else:
        new_h = int(round(w / target_ratio))
        top = (h - new_h) // 2
        img = img.crop((0, top, w, top + new_h))
    return img.resize((target_w, target_h), Image.Resampling.LANCZOS).convert("RGB")


def save_webp_under_cap(img: Image.Image, path: Path, max_kb: int = DEFAULT_MAX_KB) -> tuple[int, float]:
    for q in QUALITY_LADDER:
        img.save(path, format="WEBP", quality=q, method=6)
        kb = path.stat().st_size / 1024
        if kb <= max_kb:
            return q, kb
    return QUALITY_LADDER[-1], path.stat().st_size / 1024


def _load_first_font(candidates: list[str], size: int):
    for p in candidates:
        if Path(p).exists():
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def load_latin_font(size: int, bold: bool = False):
    candidates = [
        r"C:\Windows\Fonts\segoeuib.ttf" if bold else r"C:\Windows\Fonts\segoeui.ttf",
        r"C:\Windows\Fonts\arialbd.ttf" if bold else r"C:\Windows\Fonts\arial.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf" if bold else "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    return _load_first_font(candidates, size)


def load_kr_font(size: int, bold: bool = False):
    candidates = [
        r"C:\Windows\Fonts\malgunbd.ttf" if bold else r"C:\Windows\Fonts\malgun.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc" if bold else "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
        "/System/Library/Fonts/AppleSDGothicNeo.ttc",
    ]
    font = _load_first_font(candidates, size)
    if font == ImageFont.load_default():
        return load_latin_font(size, bold)
    return font


def is_hangul(ch: str) -> bool:
    code = ord(ch)
    return 0xAC00 <= code <= 0xD7AF or 0x1100 <= code <= 0x11FF or 0x3130 <= code <= 0x318F


def draw_mixed_text(draw: ImageDraw.ImageDraw, pos: tuple[int, int], text: str, fill, size: int, bold: bool = False):
    latin_font = load_latin_font(size, bold)
    kr_font = load_kr_font(size, bold)
    x, y = pos
    buf = ""
    buf_kr = None
    for ch in text:
        ch_kr = is_hangul(ch)
        if buf_kr is None or ch_kr == buf_kr:
            buf += ch
            buf_kr = ch_kr
        else:
            f = kr_font if buf_kr else latin_font
            draw.text((x, y), buf, fill=fill, font=f)
            x += round(draw.textlength(buf, font=f))
            buf = ch
            buf_kr = ch_kr
    if buf:
        f = kr_font if buf_kr else latin_font
        draw.text((x, y), buf, fill=fill, font=f)


def render_book_mockup(cover_img: Image.Image, item: dict, w: int = 220, h: int = 308) -> Image.Image:
    base = cover_img.resize((w, h), Image.Resampling.LANCZOS).convert("RGBA")
    mask = Image.new("L", (w, h), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.rounded_rectangle((0, 0, w - 1, h - 1), radius=18, fill=255)
    mdraw.rectangle((0, 0, 18, h - 1), fill=0)
    mdraw.rounded_rectangle((0, 0, 32, h - 1), radius=5, fill=255)

    card = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    card.paste(base, (0, 0), mask)

    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    spine_w = max(8, round(w * 0.065))
    odraw.rectangle((0, 0, spine_w, h), fill=(15, 10, 28, 56))
    odraw.line((spine_w, 0, spine_w, h), fill=(255, 255, 255, 95), width=2)
    odraw.line((1, 0, 1, h), fill=(255, 255, 255, 110), width=1)

    if item.get("kind") == "book":
        rb_w, rb_h = 18, 30
        rx = w - 12 - rb_w
        poly = [(rx, 0), (rx + rb_w, 0), (rx + rb_w, rb_h), (rx + rb_w // 2, rb_h - 8), (rx, rb_h)]
        odraw.polygon(poly, fill=resolve_ribbon(item))

    chip_text = str(item.get("level") or "").strip()
    if chip_text:
        chip_font = load_latin_font(12, bold=True)
        tb = odraw.textbbox((0, 0), chip_text, font=chip_font)
        tw, th = tb[2] - tb[0], tb[3] - tb[1]
        px, py = 10, 5
        cx, cy = 14, 12
        odraw.rounded_rectangle(
            (cx, cy, cx + tw + px * 2, cy + th + py * 2),
            radius=99,
            fill=(255, 255, 255, 232),
            outline=(22, 18, 48, 38),
            width=1,
        )
        odraw.text((cx + px - tb[0], cy + py - tb[1]), chip_text, fill=(22, 18, 48, 255), font=chip_font)

    card.alpha_composite(overlay)
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.paste(card, (0, 0), mask)
    return out


def build_shelf_sheet(items: list[dict], out_dir: Path, title: str, out_path: Path, cols: int = 4) -> None:
    if not items:
        return
    cols = max(1, min(cols, len(items)))
    card_w, card_h = 220, 308
    gap_x, gap_y = 26, 28
    pad_x, pad_top, cap_h = 36, 56, 56
    rows = (len(items) + cols - 1) // cols
    panel_w = pad_x * 2 + cols * card_w + (cols - 1) * gap_x
    panel_h = pad_top + rows * (card_h + cap_h + gap_y) + 18

    canvas = Image.new("RGB", (panel_w, panel_h * 2), "#FFFFFF")
    draw = ImageDraw.Draw(canvas)
    title_font = load_latin_font(20, bold=True)
    meta_font = load_latin_font(11, bold=False)

    themes = [
        ("Light Mode (#F8F7FC)", "#F8F7FC", "#191536", "#5E587A", (25, 21, 54, 42)),
        ("Dark Mode (#121024)", "#121024", "#F4F2FF", "#A8A2C6", (0, 0, 0, 110)),
    ]

    for t_idx, (t_label, bg, fg, muted, sh_rgba) in enumerate(themes):
        y0 = t_idx * panel_h
        draw.rectangle((0, y0, panel_w, y0 + panel_h), fill=bg)
        draw.text((pad_x, y0 + 18), f"{title} — {t_label}", fill=fg, font=title_font)

        for idx, item in enumerate(items):
            r, c = divmod(idx, cols)
            x = pad_x + c * (card_w + gap_x)
            y = y0 + pad_top + r * (card_h + cap_h + gap_y)

            sh = Image.new("RGBA", (card_w + 16, card_h + 16), (0, 0, 0, 0))
            sdraw = ImageDraw.Draw(sh)
            sdraw.rounded_rectangle((6, 10, card_w + 10, card_h + 12), radius=18, fill=sh_rgba)
            canvas.paste(sh, (x - 4, y - 2), sh)

            webp_path = out_dir / f"{item['slug']}.webp"
            with Image.open(webp_path) as img:
                mock = render_book_mockup(img, item, card_w, card_h)
            canvas.paste(mock, (x, y), mock)

            kb = webp_path.stat().st_size / 1024
            draw_mixed_text(draw, (x, y + card_h + 10), str(item.get("title") or item["slug"]), fill=fg, size=12, bold=True)
            draw.text((x, y + card_h + 30), f"{item['slug']}.webp · {kb:.1f} KB", fill=muted, font=meta_font)

    canvas.save(out_path)


def resolve_source_path(item: dict, src_dir: Path | None, config_dir: Path) -> Path:
    raw = Path(item["src"])
    if raw.is_absolute():
        return raw
    if src_dir is not None:
        cand = src_dir / raw
        if cand.exists():
            return cand
    return config_dir / raw


def build_from_config(
    config_path: Path,
    out_dir: Path,
    src_dir: Path | None = None,
    only: set[str] | None = None,
    max_kb: int = DEFAULT_MAX_KB,
    width: int = TARGET_W,
    height: int = TARGET_H,
    run_art_check: bool = False,
) -> list[dict]:
    assert_safe_output_dir(out_dir)
    cfg = json.loads(config_path.read_text(encoding="utf-8"))
    items = cfg.get("items") if isinstance(cfg, dict) else cfg
    if not isinstance(items, list) or not items:
        raise ValueError(f"Config '{config_path}' must contain a non-empty 'items' list")

    effective_src = src_dir
    if effective_src is None and isinstance(cfg, dict) and cfg.get("srcDir"):
        effective_src = Path(cfg["srcDir"])
        if not effective_src.is_absolute():
            effective_src = (config_path.parent / effective_src).resolve()

    png_dir = out_dir / "png"
    out_dir.mkdir(parents=True, exist_ok=True)
    png_dir.mkdir(parents=True, exist_ok=True)

    manifest_path = out_dir / "manifest.json"
    manifest: dict[str, dict] = {}
    if only and manifest_path.exists():
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

    selected = [i for i in items if not only or i["slug"] in only]
    if not selected:
        raise ValueError("No items matched --only filter")

    summary: list[dict] = []
    for item in selected:
        slug = item["slug"]
        kind = item.get("kind", "story")
        if kind not in ("book", "story"):
            raise ValueError(f"{slug}: kind must be 'book' or 'story', got '{kind}'")
        src_path = resolve_source_path(item, effective_src, config_path.parent)
        if not src_path.exists():
            raise FileNotFoundError(f"Missing source artwork for {slug}: {src_path}")

        trim = float(item.get("trim") or 0.0)
        with Image.open(src_path) as raw_img:
            img = crop_to_aspect(raw_img, width, height, trim=trim)

        webp_path = out_dir / f"{slug}.webp"
        png_path = png_dir / f"{slug}.png"
        img.save(png_path, format="PNG", optimize=True)
        q, kb = save_webp_under_cap(img, webp_path, max_kb)

        level = str(item.get("level") or "")
        title = str(item.get("title") or slug)
        manifest[webp_path.name] = {
            "width": width,
            "height": height,
            "maxKb": max_kb,
            "transparent": False,
            "use": f"{kind} cover: {title}" + (f" ({level})" if level else ""),
        }
        summary.append(
            {
                "slug": slug,
                "kind": kind,
                "level": level,
                "quality": q,
                "webp_kb": round(kb, 1),
                "png_kb": round(png_path.stat().st_size / 1024, 1),
            }
        )

    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # Build grouped StoryBook contact sheets for all items whose WebP exists
    groups: dict[str, list[dict]] = {}
    for item in items:
        if not (out_dir / f"{item['slug']}.webp").exists():
            continue
        grp = str(item.get("group") or ("ebooks" if item.get("kind") == "book" else "stories"))
        groups.setdefault(grp, []).append(item)

    sheet_meta = (cfg.get("sheets") or {}) if isinstance(cfg, dict) else {}
    for grp, grp_items in groups.items():
        meta = sheet_meta.get(grp, {})
        sheet_title = meta.get("title") or f"{len(grp_items)} Covers ({grp})"
        sheet_cols = int(meta.get("cols") or (3 if len(grp_items) in (3, 6) else 4))
        sheet_file = meta.get("file") or f"contact-sheet-{grp}.png"
        build_shelf_sheet(grp_items, out_dir, sheet_title, out_dir / sheet_file, cols=sheet_cols)

    if run_art_check:
        if not ART_CHECK_SCRIPT.exists():
            raise FileNotFoundError(f"Missing art-check script: {ART_CHECK_SCRIPT}")
        cmd = [sys.executable, str(ART_CHECK_SCRIPT), str(out_dir), "--sheet", str(out_dir / "art-check-sheet.png")]
        res = subprocess.run(cmd, check=False)
        if res.returncode != 0:
            raise RuntimeError(f"art-check failed with exit code {res.returncode}")

    return summary


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Normalize raw cover images to 600x840 WebP/PNG and build StoryBook contact sheets.")
    parser.add_argument("--config", required=True, type=Path, help="Path to covers JSON config")
    parser.add_argument("--out", required=True, type=Path, help="Gitignored or outside-repo output directory")
    parser.add_argument("--src-dir", type=Path, default=None, help="Directory holding raw source images")
    parser.add_argument("--only", default="", help="Comma-separated slugs to rebuild")
    parser.add_argument("--max-kb", type=int, default=DEFAULT_MAX_KB, help="Max WebP size in KB (default: 140)")
    parser.add_argument("--width", type=int, default=TARGET_W, help="Target width in px (default: 600)")
    parser.add_argument("--height", type=int, default=TARGET_H, help="Target height in px (default: 840)")
    parser.add_argument("--art-check", action="store_true", help="Run tools/art-check/check_art.py after building")
    args = parser.parse_args(argv)

    only = {s.strip() for s in args.only.split(",") if s.strip()} or None
    summary = build_from_config(
        config_path=args.config,
        out_dir=args.out,
        src_dir=args.src_dir,
        only=only,
        max_kb=args.max_kb,
        width=args.width,
        height=args.height,
        run_art_check=args.art_check,
    )
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

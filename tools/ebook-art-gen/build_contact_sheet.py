"""Render a labelled light/dark contact-sheet PNG for visual consistency review.

Usage:
    python tools/ebook-art-gen/build_contact_sheet.py <folder> [--manifest manifest.json] [--out contact-sheet.png] [--columns 4]
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path
from typing import Any

from PIL import Image, ImageDraw, ImageFont

LIGHT_CARD_BG = "#FFFDF9"
DARK_CARD_BG = "#1C1917"
SHEET_BG = "#EFECE6"
CARD_BORDER = "#D6CFC5"
HEADER_BG = "#2B2623"
HEADER_TEXT = "#FFFDF9"
SUBTEXT_COLOR = "#D6CFC5"


def _load_font(size: int) -> ImageFont.ImageFont:
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def build_contact_sheet(
    folder: Path | str,
    manifest_dict: dict[str, dict[str, Any]],
    out_path: Path | str,
    columns: int = 4,
) -> Path:
    """Build a grid PNG displaying every image on both #FFFDF9 light and #1C1917 dark cards."""
    folder_path = Path(folder)
    target_path = Path(out_path)
    items = list(manifest_dict.items())

    cols = max(1, min(int(columns), len(items) or 1))
    rows = max(1, math.ceil(len(items) / cols))

    swatch_w = 220
    swatch_h = 165
    swatch_gap = 8
    inner_pad = 10
    header_h = 44
    cell_w = inner_pad * 2 + swatch_w * 2 + swatch_gap
    cell_h = header_h + inner_pad * 2 + swatch_h
    grid_gap = 16
    outer_pad = 20

    canvas_w = outer_pad * 2 + cols * cell_w + (cols - 1) * grid_gap
    canvas_h = outer_pad * 2 + rows * cell_h + (rows - 1) * grid_gap

    canvas = Image.new("RGB", (canvas_w, canvas_h), SHEET_BG)
    draw = ImageDraw.Draw(canvas)
    title_font = _load_font(14)
    meta_font = _load_font(12)

    if not items:
        draw.text((outer_pad, outer_pad), "No images in manifest.", fill=HEADER_BG, font=title_font)
        target_path.parent.mkdir(parents=True, exist_ok=True)
        canvas.save(target_path, format="PNG")
        return target_path

    for idx, (filename, spec) in enumerate(items):
        row = idx // cols
        col = idx % cols
        x0 = outer_pad + col * (cell_w + grid_gap)
        y0 = outer_pad + row * (cell_h + grid_gap)

        draw.rectangle([x0, y0, x0 + cell_w, y0 + cell_h], fill="#FFFFFF", outline=CARD_BORDER, width=1)
        draw.rectangle([x0, y0, x0 + cell_w, y0 + header_h], fill=HEADER_BG)

        slot_key = Path(filename).stem
        img_path = folder_path / filename
        if img_path.exists():
            size_kb = img_path.stat().st_size / 1024.0
            with Image.open(img_path) as opened:
                actual_w, actual_h = opened.size
                rgba = opened.convert("RGBA")
            meta_line = f"{actual_w}x{actual_h}px  |  {size_kb:.1f} KB / {spec.get('maxKb', '?')} KB"
        else:
            rgba = None
            meta_line = f"MISSING  |  expected {spec.get('width', '?')}x{spec.get('height', '?')}px"

        draw.text((x0 + inner_pad, y0 + 6), slot_key, fill=HEADER_TEXT, font=title_font)
        draw.text((x0 + inner_pad, y0 + 24), meta_line, fill=SUBTEXT_COLOR, font=meta_font)

        swatch_y = y0 + header_h + inner_pad
        for swatch_idx, bg_hex in enumerate((LIGHT_CARD_BG, DARK_CARD_BG)):
            sx = x0 + inner_pad + swatch_idx * (swatch_w + swatch_gap)
            card = Image.new("RGBA", (swatch_w, swatch_h), bg_hex)
            if rgba is not None:
                thumb = rgba.copy()
                thumb.thumbnail((swatch_w - 12, swatch_h - 12), Image.Resampling.LANCZOS)
                paste_x = (swatch_w - thumb.width) // 2
                paste_y = (swatch_h - thumb.height) // 2
                card.alpha_composite(thumb, (paste_x, paste_y))
            canvas.paste(card.convert("RGB"), (sx, swatch_y))
            draw.rectangle([sx, swatch_y, sx + swatch_w - 1, swatch_y + swatch_h - 1], outline=CARD_BORDER, width=1)

    target_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(target_path, format="PNG")
    return target_path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Build a light/dark contact-sheet PNG for an ebook art folder.")
    parser.add_argument("folder", help="Folder containing generated .webp files and manifest.json.")
    parser.add_argument("--manifest", default="manifest.json", help="Manifest JSON filename or path.")
    parser.add_argument("--out", default=None, help="Output PNG path (default: <folder>/contact-sheet.png).")
    parser.add_argument("--columns", type=int, default=4, help="Grid column count (default: 4).")
    args = parser.parse_args(argv)

    folder_path = Path(args.folder)
    manifest_path = Path(args.manifest)
    if not manifest_path.is_absolute():
        manifest_path = folder_path / manifest_path

    manifest_dict = json.loads(manifest_path.read_text(encoding="utf-8"))
    out_path = Path(args.out) if args.out else folder_path / "contact-sheet.png"
    saved = build_contact_sheet(folder_path, manifest_dict, out_path, columns=args.columns)
    print(f"Wrote contact sheet: {saved} ({len(manifest_dict)} images)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Compose side-by-side print scan vs rendered app page PNGs named pNNN-<width>.png.

Usage:
  EBOOK_WORKSPACE=<dir> python tools/ebook-pipeline/compose-compare-lab.py \
    --book N --pages-dir DIR --out-dir DIR --width-tag 360|1440
"""
import argparse
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent.parent.resolve()


def assert_outside_repo(p: Path, label: str) -> Path:
    resolved = p.resolve()
    try:
        resolved.relative_to(REPO_ROOT)
        sys.exit(f"EB8 violation: {label} ({resolved}) must be OUTSIDE the git repository ({REPO_ROOT})")
    except ValueError:
        return resolved


def main() -> None:
    workspace = Path(os.environ["EBOOK_WORKSPACE"]).resolve()
    assert_outside_repo(workspace, "EBOOK_WORKSPACE")
    cfg = json.loads((workspace / "books.json").read_text(encoding="utf-8-sig"))

    ap = argparse.ArgumentParser()
    ap.add_argument("--book", required=True)
    ap.add_argument("--pages-dir", required=True)
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--width-tag", required=True)
    args = ap.parse_args()

    book = cfg["books"].get(str(args.book))
    if not book:
        sys.exit(f"Unknown --book {args.book}")
    offset = book.get("pageFileOffset")
    if offset is None:
        sys.exit(f"Missing pageFileOffset for book {args.book}")

    scans_dir = (workspace / book["scansDir"]).resolve()
    pages_dir = assert_outside_repo(Path(args.pages_dir), "pages-dir")
    out_dir = assert_outside_repo(Path(args.out_dir), "out-dir")
    out_dir.mkdir(parents=True, exist_ok=True)

    pages = json.loads((pages_dir / "pages.json").read_text(encoding="utf-8-sig"))
    target_h = 1400

    def compose_one(p: dict) -> str:
        page_num = p.get("pageNum")
        if not isinstance(page_num, int):
            raise RuntimeError(f"Missing integer pageNum in {p!r}")
        scan_path = scans_dir / f"p{page_num + offset:03d}.jpg"
        if not scan_path.exists():
            raise RuntimeError(f"Missing scan: {scan_path}")
        app_img = Image.open(pages_dir / p["file"]).convert("RGB")
        scan_img = Image.open(scan_path).convert("RGB")
        s_resized = scan_img.resize((round(scan_img.width * target_h / scan_img.height), target_h), Image.Resampling.LANCZOS)
        # Keep 360px crisp without upscaling; gently scale very tall captures only if wider than 1100
        a_img = app_img
        if a_img.height > 2600:
            scale = 2600 / a_img.height
            a_img = a_img.resize((round(a_img.width * scale), 2600), Image.Resampling.LANCZOS)
        gap = 24
        canvas = Image.new("RGB", (s_resized.width + gap + a_img.width, max(s_resized.height, a_img.height)), "white")
        canvas.paste(s_resized, (0, 0))
        canvas.paste(a_img, (s_resized.width + gap, 0))
        out_path = out_dir / f"p{page_num:03d}-{args.width_tag}.png"
        canvas.save(out_path, optimize=True)
        return out_path.name

    with ThreadPoolExecutor(max_workers=6) as pool:
        written = list(pool.map(compose_one, pages))
    print(f"composed {len(written)} compare PNGs in {out_dir} ({args.width_tag}px)")


if __name__ == "__main__":
    main()

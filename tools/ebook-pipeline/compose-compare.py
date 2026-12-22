"""Place each rendered app page screenshot next to its printed scan page for side-by-side QA.

Usage:
  EBOOK_WORKSPACE=<dir> python tools/ebook-pipeline/compose-compare.py --book N unit-NN [--pages-dir DIR] [--out-dir DIR]
Reads <gate>/<unit>/app-pages/pages.json from capture-pages.mjs; scan file = p{printed page + pageFileOffset:03d}.jpg
in the book's scansDir (from books.json). Writes <gate>/<unit>/compare/tr<page>-<pageId>.png.
"""
import argparse
import json
import os
import sys
from pathlib import Path

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

from PIL import Image

HERE = Path(__file__).resolve().parent


def resolve_config() -> tuple[Path, Path]:
    if os.environ.get("EBOOK_BOOKS_JSON"):
        cfg = Path(os.environ["EBOOK_BOOKS_JSON"]).resolve()
    elif os.environ.get("EBOOK_WORKSPACE"):
        cfg = Path(os.environ["EBOOK_WORKSPACE"]).resolve() / "books.json"
    else:
        cfg = HERE / "books.json"
    workspace = Path(os.environ["EBOOK_WORKSPACE"]).resolve() if os.environ.get("EBOOK_WORKSPACE") else cfg.parent
    if not cfg.exists():
        sys.exit(f"Missing books.json at {cfg}. Set EBOOK_WORKSPACE or EBOOK_BOOKS_JSON.")
    return cfg, workspace


CONFIG_PATH, WORKSPACE = resolve_config()
CONFIG = json.loads(CONFIG_PATH.read_text(encoding="utf-8-sig"))

ap = argparse.ArgumentParser()
ap.add_argument("--book", required=True)
ap.add_argument("unit")
ap.add_argument("--pages-dir")
ap.add_argument("--out-dir")
a = ap.parse_args()

book = CONFIG["books"].get(str(a.book))
if not book or book.get("legacy"):
    valid = "|".join(k for k, v in CONFIG["books"].items() if not v.get("legacy"))
    sys.exit(f"--book {a.book}: must be one of {valid}")
offset = book.get("pageFileOffset")
if offset is None:
    print(f'PENDING: books.json: Book {a.book} is missing "pageFileOffset" (source: {book.get("pageFileOffsetSource")}).', file=sys.stderr)
    sys.exit(2)

scans = WORKSPACE / book["scansDir"]
gate = WORKSPACE / book["workDir"] / "gate" / a.unit
pages_dir = Path(a.pages_dir) if a.pages_dir else gate / "app-pages"
out = Path(a.out_dir) if a.out_dir else gate / "compare"
pages = json.loads((pages_dir / "pages.json").read_text(encoding="utf-8-sig"))
out.mkdir(parents=True, exist_ok=True)

H = 1400
missing = []
for p in pages:
    scan_path = scans / f"p{int(p['label']) + offset:03d}.jpg"
    if not scan_path.exists():
        missing.append(str(scan_path))
        continue
    app = Image.open(pages_dir / p["file"]).convert("RGB")
    scan = Image.open(scan_path).convert("RGB")
    s = scan.resize((round(scan.width * H / scan.height), H))
    a_img = app.resize((round(app.width * H / app.height), H)) if app.height > H else app
    canvas = Image.new("RGB", (s.width + 24 + max(a_img.width, 10), max(H, a_img.height)), "white")
    canvas.paste(s, (0, 0))
    canvas.paste(a_img, (s.width + 24, 0))
    canvas.save(out / f"tr{p['label']}-{p['id']}.png", optimize=True)
    print(p["label"], canvas.size)

if missing:
    sys.exit("missing scans: " + ", ".join(missing))

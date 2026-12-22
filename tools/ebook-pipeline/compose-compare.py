"""Place each rendered app page screenshot next to its printed scan page for side-by-side QA.

Usage:
  EBOOK_WORKSPACE=<dir> python tools/ebook-pipeline/compose-compare.py --book N unit-NN [--pages-dir DIR] [--out-dir DIR]
Reads <gate>/<unit>/app-pages/pages.json from capture-pages.mjs; scan file = p{printed page + pageFileOffset:03d}.jpg
in the book's scansDir (from books.json). Writes <gate>/<unit>/compare/tr<page>-<pageId>.png.
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding="utf-8")
    except AttributeError:
        pass

from PIL import Image

HERE = Path(__file__).resolve().parent
REPO_ROOT = HERE.parent.parent.resolve()
PAGE_NUM_RE = re.compile(r"^\s*(?:tr\.\s*|p\.\s*)?(\d+)(?:\s*쪽)?\s*$", re.IGNORECASE)


def assert_outside_repo(p: Path, label: str) -> Path:
    resolved = p.resolve()
    try:
        resolved.relative_to(REPO_ROOT)
        sys.exit(f"EB8 violation: {label} ({resolved}) must be OUTSIDE the git repository ({REPO_ROOT})")
    except ValueError:
        return resolved


def resolve_config() -> tuple[Path, Path]:
    if os.environ.get("EBOOK_BOOKS_JSON"):
        cfg = Path(os.environ["EBOOK_BOOKS_JSON"]).resolve()
    elif os.environ.get("EBOOK_WORKSPACE"):
        cfg = Path(os.environ["EBOOK_WORKSPACE"]).resolve() / "books.json"
    else:
        sys.exit("Missing EBOOK_WORKSPACE or EBOOK_BOOKS_JSON (EB8: books.json must live outside git).")
    workspace = Path(os.environ["EBOOK_WORKSPACE"]).resolve() if os.environ.get("EBOOK_WORKSPACE") else cfg.parent
    if not cfg.exists():
        sys.exit(f"Missing books.json at {cfg}. Set EBOOK_WORKSPACE or EBOOK_BOOKS_JSON.")
    assert_outside_repo(cfg, "books.json")
    assert_outside_repo(workspace, "EBOOK_WORKSPACE")
    return cfg, workspace


def parse_page_number(label) -> int | None:
    if not isinstance(label, str):
        return None
    m = PAGE_NUM_RE.match(label)
    if not m:
        return None
    n = int(m.group(1))
    return n if n > 0 else None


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
out = assert_outside_repo(Path(a.out_dir) if a.out_dir else gate / "compare", "compare output dir")
pages = json.loads((pages_dir / "pages.json").read_text(encoding="utf-8-sig"))
if not isinstance(pages, list) or len(pages) == 0:
    sys.exit(f"Empty or invalid pages.json in {pages_dir}; refusing to pass with 0 compared pages.")
out.mkdir(parents=True, exist_ok=True)

H = 1400
missing = []
for p in pages:
    page_num = parse_page_number(p.get("label"))
    if page_num is None:
        sys.exit(f"Non-numeric page label in pages.json: {p!r}")
    scan_path = scans / f"p{page_num + offset:03d}.jpg"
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
    canvas.save(out / f"tr{page_num}-{p['id']}.png", optimize=True)
    print(page_num, canvas.size)

if missing:
    sys.exit("missing scans: " + ", ".join(missing))

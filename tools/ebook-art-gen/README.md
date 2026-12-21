# `tools/ebook-art-gen` — Unified Book-Wide 2.5D Artwork Pipeline

Generates style-locked, cast-consistent WebP editorial illustrations for MemoX interactive ebooks using **MuseCloud Image Generation** (`POST /v1/images/generations` via `musecloud_client.py`), a locked Style Bible (`style-bible.md`), and a deduplicated per-book YAML manifest (`manifests/korean-general-book-1.yaml`). The legacy Codex CLI backend (`--backend codex`) remains available as fallback.

> **EB8 Rule (Never Commit Generated Artwork or API Keys):** Always write generated PNGs, WebPs, and contact sheets to an untracked local directory (for example `.tmp/ebook-art/...`) and upload approved WebPs to Cloudflare R2 through the admin media pipeline. Put `MUSECLOUD_IMAGE_KEY` (or `MUSECLOUD_API_KEY`) only in environment variables or the git-ignored local file `tools/ebook-art-gen/.env.local`. **Never commit generated raster artwork or API keys into git.**

## Files

- `musecloud_client.py` — Zero-dependency (Python stdlib + Pillow) MuseCloud image API client with 7s rate-limit throttling, HTTP 429 retry, `reference_images` (up to 3 refs), crash-safe `.task.json` resume, and `download_url → media_url` fallback.
- `style-bible.md` — MemoX Warm Editorial 2.5D Textbook Style Bible, Book 1 cluster palette harmony (`#F39247`, `#58B8B4`, `#9AA5D4`, `#2B2623`, `#FFFDF9`), mandatory zero-text negative block, and the 12-character Cast Table.
- `manifests/korean-general-book-1.yaml` — Master deduplicated manifest for *Korean General Book 1* (`batch_0_anchor`, `batch_a_cast_and_occupations`, `batch_b_unit_01_scenes`, `batch_c_units_02_15_planned`).
- `style-bible-book-3.md` and `manifests/korean-general-book-3.yaml` — Book 3 (Trung cấp 3) supplement: same medium and zero-text rules, print palette (`#F04878`, `#84CC54`, `#F09C18`), an 8-person named cast (`b3-cast-*`), the 5:7 cover `b3-cover-book-3`, and the shared slots that units outside the owner need before the Pilot (`b3-web-*`, `b3-bank-*`, `b3-food-*`, `b3-people-*`, `b3-move-*`). Generate the anchor first, then pass `b3-cast-master-sheet.webp` as `--ref-image` for `batch_b3_cast`.
- `style-bible-book-{4,5,6}.md` and `manifests/korean-general-book-{4,5,6}.yaml` — Books 4–6 (`WBS-EBK-V456-04`): same medium and zero-text rules, each book's print palette, a Cast Table with fixed names, genders and ages (`b4-cast-*`, `b5-cast-*` role figures, `b6-cast-*`), two cast sheets per book (`b{N}-cast-master-sheet-*`), the 5:7 cover `b{N}-cover-book-{N}` and the shared slots that units outside the owner need before the Pilot. Generate the sheets first, then each portrait batch with its own sheet as `--ref-image` (`batch_b4_cast_vn` ← `b4-cast-master-sheet-vn.webp`, and so on).
- `manifest_loader.py` — Loads YAML, validates invariants (unique `slot_key`, valid `cast_refs`, minimum dimensions, zero-text prompt guard), composes final prompts, and exports `art-check` `manifest.json`.
- `generate_batch.py` — Runs `dry-run`, `musecloud` (recommended) or `codex` (legacy) batch generation, WebP normalization, `tools/art-check/check_art.py` verification, and contact-sheet rendering.
- `build_contact_sheet.py` — Builds a labelled light (`#FFFDF9`) / dark (`#1C1917`) comparison grid PNG for eye checks.

## MuseCloud Setup

1. Put your key in the git-ignored file `tools/ebook-art-gen/.env.local`:
   ```env
   MUSECLOUD_IMAGE_KEY=...
   ```
2. Verify connectivity (0 credits):
   ```bash
   python tools/ebook-art-gen/musecloud_client.py models
   ```

## Workflow

### 1. Dry-Run (Validate Manifest & Inspect Prompts)

```bash
python tools/ebook-art-gen/generate_batch.py \
  --manifest tools/ebook-art-gen/manifests/korean-general-book-1.yaml \
  --batch batch_a_cast_and_occupations \
  --out .tmp/ebook-art/batch_a \
  --backend dry-run
```

Writes `<out>/prompts.json` and `<out>/manifest.json` without calling MuseCloud or Codex CLI.

### 2. Generate Batch 0 Anchor (Cast Master Sheet) via MuseCloud

```bash
python tools/ebook-art-gen/generate_batch.py \
  --manifest tools/ebook-art-gen/manifests/korean-general-book-1.yaml \
  --batch batch_0_anchor \
  --out .tmp/ebook-art/batch_0 \
  --backend musecloud
```

Inspect `.tmp/ebook-art/batch_0/contact-sheet.png` and approve `b1-cast-master-sheet.webp` before generating downstream batches.

### 3. Generate Downstream Batches with Cast Master Sheet Reference

Pass up to 3 reference images via `--ref-image` (forwarded to MuseCloud `reference_images`) so all 12 characters keep identical faces, hair, glasses, and outfits:

```bash
python tools/ebook-art-gen/generate_batch.py \
  --manifest tools/ebook-art-gen/manifests/korean-general-book-1.yaml \
  --batch batch_a_cast_and_occupations \
  --ref-image .tmp/ebook-art/batch_0/b1-cast-master-sheet.webp \
  --out .tmp/ebook-art/batch_a \
  --backend musecloud
```

Useful flags:
- `--only b1-u01-music-room,b1-u01-campus-trio` — regenerate specific slots only.
- `--skip-existing` — keep already-approved `.webp` files in `<out>`.
- `--include-planned` — include `status: planned` structural slots (for example `batch_c_units_02_15_planned`).
- `--workers 3` — concurrent MuseCloud polling threads (rate limiter still spaces API calls by 7s).
- `--aspect-ratio 4:3` — override auto-detected aspect ratio per slot.
- `--env-file <path>` — load `MUSECLOUD_IMAGE_KEY` from a custom local env file.
- `--no-resume-tasks` — ignore leftover `<slot_key>.task.json` files instead of resuming pending tasks without re-charging.
- `--postprocess-only` — re-run WebP normalization, `art-check`, and contact sheet on PNGs already placed in `<out>/raw/`.

### 4. Verify with `art-check` & Contact Sheet

`generate_batch.py` automatically runs `tools/art-check/check_art.py` and builds `<out>/contact-sheet.png` after generation or `--postprocess-only`. You can also run them standalone:

```bash
python tools/art-check/check_art.py .tmp/ebook-art/batch_a
python tools/ebook-art-gen/build_contact_sheet.py .tmp/ebook-art/batch_a --columns 4
```

Open `contact-sheet.png` and verify by eye on both `#FFFDF9` (light) and `#1C1917` (dark) cards:
1. Consistent 2.5D matte-vinyl clay look and top-left `45°` warm lighting.
2. Zero leaked text, letters, Hangul, or numbers.
3. Exact character continuity against `b1-cast-master-sheet.webp`.

## Tests

```bash
python -m unittest discover -s tools/ebook-art-gen/tests -v
```

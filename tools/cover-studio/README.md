# `tools/cover-studio` — Ebook & Story Cover Production Pipeline

Reusable CLI toolkit for normalizing generated cover artwork (Nano Banana, MuseCloud, etc.) into MemoX's `StoryBook` **5:7 (`600×840`)** format, previewing Light/Dark shelves, deploying to Cloudflare R2 + Supabase via official RPCs, and verifying live rendering in Chromium.

> **EB8 Rule (Never Commit Artwork or Credentials):** Keep all raw images, WebP/PNG outputs, real `covers.json`, `deploy-log.json`, screenshots, and credentials (`.env.test.local`, ignored by `*.local`) strictly inside gitignored folders (`.verify-screen/...`, `.tmp/...`) or outside the repo. `build_covers.py` refuses to write into tracked repo paths.

## Files

- `build_covers.py` — Crops raw artwork to exact `600×840` (5:7) with optional edge `trim`, compresses WebP `<= 140 KB` + lossless PNG backup, emits `tools/art-check/check_art.py`-compatible `manifest.json`, and renders Light (`#F8F7FC`) + Dark (`#121024`) `StoryBook` preview sheets (with spine overlay, level chip, Ebook tier ribbon, and mixed Vietnamese + Hangul fonts).
- `deploy_covers.mjs` — Authenticates as Admin via `.env.test.local`, lists live catalog (`--list-live`), uploads WebP covers to R2 through the `media` Edge Function (`upload-url` → `PUT` → `complete-upload` → `publish-batch`), and assigns them via `fc_ebooks_upsert_book` / `fc_stories_get_story_editor` + `fc_stories_save_story` without losing existing fields. Records `deploy-log.json` (`previousAssetId` → `newAssetId`).
- `verify_live.mjs` — Signs into production/staging in headless Playwright Chromium, scrolls full page to flush lazy-loaded covers, verifies every `main img` loads at `600×840`, and saves full-page screenshots.
- `covers.example.json` — Synthetic config template showing the exact schema.

## Setup (One-Time Local Credentials)

Create `.env.test.local` at the repo root (already ignored by `.gitignore` via `*.local`):

```env
ADMIN_TEST_EMAIL=your-admin@example.com
ADMIN_TEST_PASSWORD=your-password
```

## Workflow

### 1. List Live Ebooks & Stories on Supabase

```bash
node tools/cover-studio/deploy_covers.mjs --list-live
```

### 2. Generate Raw Artwork (Prompt Checklist for `StoryBook`)

- **Aspect ratio:** `5:7` (or `3:4` portrait when using Nano Banana, auto-cropped cleanly to `600×840`).
- **Textless full-bleed:** Explicitly forbid text, Hangul, Hanzi, numbers, watermarks, white borders, or panel seams.
- **Safe zones:** Leave upper ~30% calm for the frosted top-left level chip and top-right Ebook tier ribbon, and leftmost ~8% calm for `book-cover-spine-overlay`.
- **Ebook tier palette harmony:** `beginner` (sage `#4A7559`), `intermediate` (terracotta `#B55D3C`), `advanced` (navy `#253D6E`), `topik` (burgundy `#8E2A3B`).

### 3. Normalize to `600×840`, Run `art-check`, and Build Light/Dark Contact Sheets

Copy `covers.example.json` into `.verify-screen/my-covers/covers.json`, fill in your items, then run:

```bash
python tools/cover-studio/build_covers.py \
  --config .verify-screen/my-covers/covers.json \
  --src-dir /path/to/raw/images \
  --out .verify-screen/my-covers \
  --art-check
```

Useful flags: `--only slug1,slug2` (rebuild specific covers), `--max-kb 140`, `--width 600 --height 840`.

### 4. Dry-Run & Deploy to R2 + Supabase

```bash
# Preview exact targets without writing to R2 or DB
node tools/cover-studio/deploy_covers.mjs \
  --config .verify-screen/my-covers/covers.json \
  --dir .verify-screen/my-covers \
  --dry-run

# Deploy all (or add --only slug1,slug2 / --kind book|story)
node tools/cover-studio/deploy_covers.mjs \
  --config .verify-screen/my-covers/covers.json \
  --dir .verify-screen/my-covers
```

### 5. Verify Live Production Pages

```bash
node tools/cover-studio/verify_live.mjs \
  --routes /ebooks,/stories \
  --out .verify-screen/my-covers
```

## Tests

```bash
python -m unittest discover -s tools/cover-studio/tests -v
node --test tools/cover-studio/deploy_covers.test.mjs
```

"""Generate, normalize, validate, and review 2.5D ebook illustrations via MuseCloud (or legacy Codex CLI).

Usage:
    python tools/ebook-art-gen/generate_batch.py \
      --manifest tools/ebook-art-gen/manifests/korean-general-book-1.yaml \
      --batch batch_a_cast_and_occupations \
      --ref-image .tmp/ebook-art/batch_0/b1-cast-master-sheet.webp \
      --out .tmp/ebook-art/batch_a \
      --backend musecloud
"""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import io
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

from PIL import Image, ImageOps

TOOL_DIR = Path(__file__).resolve().parent
REPO_ROOT = TOOL_DIR.parents[1]
ART_CHECK_DIR = REPO_ROOT / "tools" / "art-check"

for path in (TOOL_DIR, ART_CHECK_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import build_contact_sheet  # noqa: E402
import check_art  # noqa: E402
import manifest_loader  # noqa: E402
import musecloud_client  # noqa: E402

WEBP_QUALITY_LADDER = (90, 84, 78, 72, 65, 58)
WARM_IVORY_RGB = (255, 253, 249)


def normalize_to_webp(
    src_path: Path | str,
    dst_path: Path | str,
    width: int,
    height: int,
    max_kb: int | float,
    transparent: bool = False,
) -> dict[str, Any]:
    """Resize/crop source image to exact (width, height) WebP under max_kb."""
    source = Path(src_path)
    target = Path(dst_path)
    max_bytes = int(max_kb * 1024)

    with Image.open(source) as opened:
        if transparent:
            prepared = opened.convert("RGBA")
        else:
            if "A" in opened.getbands() or opened.mode == "P":
                rgba = opened.convert("RGBA")
                backdrop = Image.new("RGBA", rgba.size, (*WARM_IVORY_RGB, 255))
                backdrop.alpha_composite(rgba)
                prepared = backdrop.convert("RGB")
            else:
                prepared = opened.convert("RGB")

        fitted = ImageOps.fit(
            prepared,
            (int(width), int(height)),
            method=Image.Resampling.LANCZOS,
        )

    last_size = 0
    for quality in WEBP_QUALITY_LADDER:
        buf = io.BytesIO()
        fitted.save(buf, format="WEBP", quality=quality, method=6)
        payload = buf.getvalue()
        last_size = len(payload)
        if last_size <= max_bytes:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(payload)
            return {
                "path": str(target),
                "width": int(width),
                "height": int(height),
                "bytes": last_size,
                "quality": quality,
            }

    raise ValueError(
        f"Cannot fit {source.name} into {max_kb} KB at {width}x{height}px: "
        f"lowest quality ({WEBP_QUALITY_LADDER[-1]}) produced {last_size / 1024.0:.1f} KB."
    )


def build_codex_prompt(
    batch_id: str,
    slots_with_prompts: list[dict[str, Any]] | list[tuple[dict[str, Any], str]],
    raw_dir: Path | str,
) -> str:
    """Build a single-session Codex CLI prompt to generate all batch raw PNGs."""
    raw_path = Path(raw_dir)
    lines: list[str] = [
        f"You are executing MemoX ebook illustration batch `{batch_id}`.",
        "Use the `image_generation` tool in THIS single session to generate every slot below so lighting, "
        "matte-vinyl 2.5D clay rendering, palette harmony, and character faces stay 100% locked across the entire batch.",
        f"Save each generated image as `<slot_key>.png` inside `{raw_path.as_posix()}`.",
        "If reference image(s) are attached via `-i` (such as the Cast Master Sheet), match every character's "
        "exact face, hair, glasses, skin tone, and outfit silhouette from the attached reference.",
        "HARD ZERO-TEXT RULE: Never render ANY text, letters, Hangul, Vietnamese, Latin alphabet, numbers, "
        "speech bubbles, logos, signage text, borders, or frames in any image. Keep all books, signs, posters, "
        "and boards strictly blank.",
        "",
        "## Slots To Generate",
    ]

    for index, item in enumerate(slots_with_prompts, start=1):
        if isinstance(item, tuple):
            slot, composed = item
        else:
            slot = item
            composed = item.get("composed_prompt") or item["prompt"]

        slot_key = slot["slot_key"]
        width = slot["width"]
        height = slot["height"]
        out_file = (raw_path / f"{slot_key}.png").as_posix()
        lines.extend(
            [
                f"### {index}. `{slot_key}.png` ({width}x{height}px)",
                f"Output path: `{out_file}`",
                composed,
                "",
            ]
        )

    lines.append(
        "After generating all files, list every written PNG path and confirm zero text/letters appear in any image."
    )
    return "\n".join(lines)


def run_codex_batch(
    prompt_text: str,
    work_dir: Path | str,
    ref_images: list[Path | str] | None = None,
    model: str | None = None,
) -> subprocess.CompletedProcess[str]:
    """Invoke `codex exec --enable image_generation` with prompt piped via stdin."""
    work_path = Path(work_dir).resolve()
    work_path.mkdir(parents=True, exist_ok=True)

    codex_bin = shutil.which("codex") or "codex"
    cmd: list[str] = [
        codex_bin,
        "exec",
        "--enable",
        "image_generation",
        "-s",
        "workspace-write",
        "--skip-git-repo-check",
        "-C",
        str(work_path),
    ]
    for ref in ref_images or []:
        cmd.extend(["-i", str(Path(ref).resolve())])
    if model:
        cmd.extend(["-m", model])
    cmd.extend(["-o", str(work_path / "codex-last-message.md"), "-"])

    return subprocess.run(
        cmd,
        input=prompt_text,
        text=True,
        encoding="utf-8",
        check=True,
    )


def run_musecloud_batch(
    composed_entries: list[dict[str, Any]],
    raw_dir: Path | str,
    *,
    ref_images: list[Path | str] | None = None,
    source_image: Path | str | None = None,
    aspect_ratio_override: str | None = None,
    env_file: Path | str | None = None,
    max_workers: int = 3,
    resume_tasks: bool = True,
    skip_existing_raw: bool = False,
) -> list[dict[str, Any]]:
    """Generate raw PNGs via MuseCloud image API (throttled, crash-resumable, parallelized)."""
    raw_path = Path(raw_dir).resolve()
    raw_path.mkdir(parents=True, exist_ok=True)
    refs = [str(Path(ref).resolve()) for ref in (ref_images or []) if Path(ref).is_file()]

    def _run_slot(entry: dict[str, Any]) -> dict[str, Any]:
        slot_key = entry["slot_key"]
        out_png = raw_path / f"{slot_key}.png"
        task_path = raw_path / f"{slot_key}.task.json"
        meta_path = raw_path / f"{slot_key}.meta.json"
        aspect_ratio = aspect_ratio_override or musecloud_client.aspect_ratio_for_dimensions(
            int(entry["width"]),
            int(entry["height"]),
        )
        if skip_existing_raw and out_png.is_file() and out_png.stat().st_size > 0:
            print(f"  [musecloud] {slot_key} ({aspect_ratio}): SKIP (raw exists)", flush=True)
            return {
                "slot_key": slot_key,
                "aspect_ratio": aspect_ratio,
                "refs": refs[: musecloud_client.MAX_REFS],
                "out_png": str(out_png),
                "result": {"provider": musecloud_client.NAME, "status": "skipped_existing_raw"},
            }

        resumed_task_id: str | None = None
        resumed_refs = len(refs[: musecloud_client.MAX_REFS])
        if resume_tasks and task_path.is_file():
            try:
                saved = json.loads(task_path.read_text(encoding="utf-8"))
                if isinstance(saved, dict) and isinstance(saved.get("task_id"), str) and saved["task_id"]:
                    resumed_task_id = saved["task_id"]
                    resumed_refs = int(saved.get("refs_sent", resumed_refs))
            except ValueError:
                resumed_task_id = None

        def _submit_fresh() -> dict[str, Any]:
            return musecloud_client.generate_image(
                entry["composed_prompt"],
                out_png,
                refs=refs,
                source=source_image,
                aspect_ratio=aspect_ratio,
                env_file=env_file,
                task_file=task_path,
            )

        try:
            if resumed_task_id:
                meta = musecloud_client.resume_image_task(
                    resumed_task_id,
                    out_png,
                    n_refs=resumed_refs,
                    env_file=env_file,
                    task_file=task_path,
                )
                meta["resumed"] = True
                if meta.get("status") == "failed":
                    # A failed MuseCloud task is terminal (refunded): resuming it again can never succeed.
                    task_path.unlink(missing_ok=True)
                    print(f"  [musecloud] {slot_key}: saved task {resumed_task_id} had failed, submitting a new one", flush=True)
                    meta = _submit_fresh()
            else:
                meta = _submit_fresh()
        except Exception as err:
            meta = {"provider": musecloud_client.NAME, "error": f"{type(err).__name__}: {err}"}
        if meta.get("status") == "failed":
            task_path.unlink(missing_ok=True)

        record = {
            "slot_key": slot_key,
            "aspect_ratio": aspect_ratio,
            "refs": refs[: musecloud_client.MAX_REFS],
            "out_png": str(out_png),
            "result": meta,
        }
        meta_path.write_text(json.dumps(record, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        status_label = f"FAILED {meta['error']}" if meta.get("error") else f"OK ({meta.get('seconds', '?')}s)"
        print(f"  [musecloud] {slot_key} ({aspect_ratio}): {status_label}", flush=True)
        return record

    workers = max(1, int(max_workers))
    if workers == 1 or len(composed_entries) <= 1:
        results = [_run_slot(entry) for entry in composed_entries]
    else:
        with ThreadPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(_run_slot, composed_entries))

    failures = [r for r in results if r["result"].get("error")]
    if failures:
        lines = [f"  - {r['slot_key']}: {r['result']['error']}" for r in failures]
        raise RuntimeError(
            f"MuseCloud generation failed for {len(failures)}/{len(results)} slot(s):\n" + "\n".join(lines)
        )
    return results


def _find_raw_source(raw_dir: Path, slot_key: str) -> Path:
    for ext in (".png", ".webp", ".jpg", ".jpeg"):
        candidate = raw_dir / f"{slot_key}{ext}"
        if candidate.exists():
            return candidate
    raise FileNotFoundError(f"Missing raw image for '{slot_key}' in {raw_dir} (expected {slot_key}.png).")


def postprocess_batch(
    out_dir: Path,
    slots: list[dict[str, Any]],
    art_manifest: dict[str, dict[str, Any]],
    *,
    skip_existing: bool = False,
) -> Path:
    """Normalize raw PNGs to WebP, verify via tools/art-check, and render contact-sheet.png."""
    raw_dir = out_dir / "raw"
    for slot in slots:
        dst_path = out_dir / f"{slot['slot_key']}.webp"
        if skip_existing and dst_path.exists():
            continue
        src_path = _find_raw_source(raw_dir, slot["slot_key"])
        normalize_to_webp(
            src_path=src_path,
            dst_path=dst_path,
            width=int(slot["width"]),
            height=int(slot["height"]),
            max_kb=slot["max_kb"],
            transparent=bool(slot.get("transparent", False)),
        )

    _, errors = check_art.check(out_dir)
    if errors:
        joined = "\n".join(f"  - {err}" for err in errors)
        raise RuntimeError(f"art-check failed for {out_dir}:\n{joined}")

    sheet_path = out_dir / "contact-sheet.png"
    return build_contact_sheet.build_contact_sheet(out_dir, art_manifest, sheet_path)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="MemoX unified 2.5D ebook artwork batch generator.")
    parser.add_argument("--manifest", required=True, help="Path to book YAML manifest.")
    parser.add_argument("--batch", required=True, help="Batch ID from manifest (or 'all').")
    parser.add_argument("--out", required=True, help="Output directory (never commit generated art to git).")
    parser.add_argument(
        "--backend",
        choices=("dry-run", "musecloud", "codex"),
        default="dry-run",
        help="Generation backend: dry-run (default), musecloud (recommended), or codex (legacy).",
    )
    parser.add_argument(
        "--ref-image",
        action="append",
        default=[],
        help="Repeatable reference image path (MuseCloud reference_images[<=3] or Codex -i, e.g. Cast Master Sheet).",
    )
    parser.add_argument(
        "--source-image",
        default=None,
        help="Optional image-to-image source path forwarded as MuseCloud image_base64.",
    )
    parser.add_argument(
        "--aspect-ratio",
        default=None,
        help="Optional MuseCloud aspect_ratio override (e.g. 1:1, 4:3, 16:9). Defaults to auto-match slot dimensions.",
    )
    parser.add_argument(
        "--env-file",
        default=None,
        help="Optional path to local env file containing MUSECLOUD_IMAGE_KEY / MUSECLOUD_API_KEY.",
    )
    parser.add_argument(
        "--workers",
        type=int,
        default=3,
        help="Parallel worker threads for MuseCloud batch generation (default: 3; API throttle still enforces 7s gap).",
    )
    parser.add_argument(
        "--no-resume-tasks",
        action="store_true",
        help="Ignore any leftover <slot_key>.task.json files and submit fresh MuseCloud tasks.",
    )
    parser.add_argument(
        "--only",
        default=None,
        help="Optional comma-separated subset of slot_key values to run.",
    )
    parser.add_argument(
        "--skip-existing",
        action="store_true",
        help="Skip slots whose normalized <out>/<slot_key>.webp already exists.",
    )
    parser.add_argument(
        "--include-planned",
        action="store_true",
        help="Include slots with status: planned (default runs status: ready only).",
    )
    parser.add_argument(
        "--codex-model",
        default=None,
        help="Optional Codex CLI model override passed via -m.",
    )
    parser.add_argument(
        "--postprocess-only",
        action="store_true",
        help="Skip generation and normalize/check PNGs already present in <out>/raw/.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    manifest_path = Path(args.manifest).resolve()
    manifest = manifest_loader.load_manifest(manifest_path)

    errors = manifest_loader.validate_manifest(manifest)
    if errors:
        print("Manifest validation failed:", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    style_bible_path = manifest_loader.resolve_style_bible_path(manifest_path, manifest)
    style_bible_text = style_bible_path.read_text(encoding="utf-8")

    only_set = (
        {part.strip() for part in args.only.split(",") if part.strip()}
        if args.only
        else None
    )
    selected_slots = manifest_loader.select_slots(
        manifest,
        args.batch,
        include_planned=args.include_planned,
        only=only_set,
    )

    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    active_slots = [
        slot
        for slot in selected_slots
        if not (args.skip_existing and (out_dir / f"{slot['slot_key']}.webp").exists())
    ]

    composed_entries: list[dict[str, Any]] = []
    for slot in active_slots:
        composed_entries.append(
            {
                "slot_key": slot["slot_key"],
                "width": int(slot["width"]),
                "height": int(slot["height"]),
                "max_kb": int(slot["max_kb"]),
                "transparent": bool(slot.get("transparent", False)),
                "status": slot["status"],
                "cast_refs": list(slot.get("cast_refs") or []),
                "pages_reused": list(slot.get("pages_reused") or []),
                "composed_prompt": manifest_loader.compose_prompt(manifest, style_bible_text, slot),
            }
        )

    raw_dir = out_dir / "raw"
    codex_prompt = build_codex_prompt(args.batch, composed_entries, raw_dir)
    selected_art_manifest = manifest_loader.build_art_check_manifest(selected_slots)
    art_manifest: dict[str, dict[str, Any]] = {}
    existing_manifest_path = out_dir / "manifest.json"
    if only_set and existing_manifest_path.exists():
        try:
            existing_manifest = json.loads(existing_manifest_path.read_text(encoding="utf-8"))
        except ValueError:
            existing_manifest = {}
        if isinstance(existing_manifest, dict):
            for filename, spec in existing_manifest.items():
                if (out_dir / filename).exists():
                    art_manifest[filename] = spec
    art_manifest.update(selected_art_manifest)

    prompts_payload = {
        "book_id": manifest["book_id"],
        "batch_id": args.batch,
        "manifest": str(manifest_path),
        "style_bible": str(style_bible_path),
        "ref_images": [str(Path(ref).resolve()) for ref in args.ref_image],
        "slot_count": len(composed_entries),
        "slots": composed_entries,
        "codex_prompt": codex_prompt,
    }
    (out_dir / "prompts.json").write_text(
        json.dumps(prompts_payload, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    existing_manifest_path.write_text(
        json.dumps(art_manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    if args.postprocess_only:
        sheet_path = postprocess_batch(out_dir, selected_slots, art_manifest, skip_existing=args.skip_existing)
        print(f"Postprocessed {len(selected_slots)} slot(s). art-check OK. Contact sheet: {sheet_path}")
        return 0

    if args.backend == "dry-run":
        print(
            f"Dry-run OK for batch '{args.batch}': {len(composed_entries)} slot(s) prepared in {out_dir}"
        )
        return 0

    raw_dir.mkdir(parents=True, exist_ok=True)
    if active_slots:
        if args.backend == "musecloud":
            run_musecloud_batch(
                composed_entries,
                raw_dir,
                ref_images=args.ref_image,
                source_image=args.source_image,
                aspect_ratio_override=args.aspect_ratio,
                env_file=args.env_file,
                max_workers=args.workers,
                resume_tasks=not args.no_resume_tasks,
                skip_existing_raw=args.skip_existing,
            )
        else:
            run_codex_batch(
                prompt_text=codex_prompt,
                work_dir=out_dir,
                ref_images=args.ref_image,
                model=args.codex_model,
            )

    sheet_path = postprocess_batch(out_dir, selected_slots, art_manifest, skip_existing=args.skip_existing)
    print(f"{args.backend} batch '{args.batch}' complete ({len(selected_slots)} slot(s)). Contact sheet: {sheet_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

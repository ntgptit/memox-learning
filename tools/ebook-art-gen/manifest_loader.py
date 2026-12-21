"""Load, validate, and compose prompts for MemoX ebook 2.5D art manifests."""
from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import yaml

ALLOWED_STATUSES = frozenset({"ready", "planned"})
MIN_DIMENSION = 256
MIN_MAX_KB = 20

MANDATORY_NEGATIVE_PROMPT = (
    "NO text, NO letters, NO Hangul, NO Vietnamese, NO Latin alphabet, NO numbers, "
    "NO speech bubbles, NO signage text, NO watermarks, NO borders, NO frames, "
    "NO photographic collage."
)

_STYLE_LOCK_RE = re.compile(
    r"<!--\s*STYLE_LOCK_START\s*-->(.*?)<!--\s*STYLE_LOCK_END\s*-->",
    re.DOTALL | re.IGNORECASE,
)

_HANGUL_RE = re.compile(r"[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]")

_TEXT_NOUN = (
    r"(?:speech\s+bubbles?|dialogue\s+bubbles?|word\s+bubbles?|thought\s+bubbles?|"
    r"price\s+tags?|name\s+tags?|nameplates?|wall\s+signs?|signage\s+text|dashboard\s+text|"
    r"text|letters?|hangul|hangeul|alphabet|numbers?|numerals?|digits?|captions?|subtitles?|"
    r"labels?|signage|signs?|logos?|watermarks?|words?|writing|symbols?|arrows?|badges?|"
    r"calligraphy|typography|lettering)"
)

_NEGATED_PHRASE_RE = re.compile(
    rf"\b(?:no|zero|without|never|avoid|free\s+of|devoid\s+of)\s+"
    rf"(?:any\s+)?(?:visible\s+)?(?:written\s+|printed\s+|baked-in\s+|rendered\s+|korean\s+|vietnamese\s+|latin\s+)?"
    rf"(?:{_TEXT_NOUN})(?:\s+(?:with|on)\s+(?:{_TEXT_NOUN}|[a-z-]+(?:\s+[a-z-]+)?))?"
    rf"(?:\s*(?:,\s*(?:(?:or|and)\b\s*)?|/\s*|\b(?:or|and)\b\s*)(?:no\s+|zero\s+|without\s+)?(?:{_TEXT_NOUN}))*",
    re.IGNORECASE,
)

_BLANK_SURFACE_RE = re.compile(
    r"\b(?:completely\s+)?blank\s+(?:[a-z-]+\s+){0,2}?"
    r"(?:signposts?|signs?|posters?|boards?|chalkboards?|whiteboards?|banners?|"
    r"placards?|pages?|notebooks?|pennants?|panels?|awnings?|badges?|labels?|monitors?|folders?)\b",
    re.IGNORECASE,
)

_FORBIDDEN_POSITIVE_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("Hangul Unicode characters", _HANGUL_RE),
    ("Hangul text request", re.compile(r"\b(?:hangul|hangeul)\b", re.IGNORECASE)),
    (
        "speech/dialogue bubble request",
        re.compile(r"\b(?:speech|dialogue|word|thought)\s+bubbles?\b", re.IGNORECASE),
    ),
    (
        "caption/typography/lettering request",
        re.compile(r"\b(?:captions?|subtitles?|typography|calligraphy|lettering|watermarks?)\b", re.IGNORECASE),
    ),
    (
        "letters/numbers/labels request",
        re.compile(
            r"\b(?:letters?|alphabet|numerals?|numbers?|digits?|labels?|signage|"
            r"logos?|price\s+tags?|name\s+tags?|nameplates?|words?|writing)\b",
            re.IGNORECASE,
        ),
    ),
    (
        "written/rendered text request",
        re.compile(
            r"\b(?:written\s+(?:signs?|words?|text|messages?)|printed\s+text|text\s+overlay|"
            r"(?:korean|vietnamese|english|latin)\s+(?:text|words?|characters?|writing|signs?)|"
            r"(?:signpost|sign|poster|banner|board)\s+reading\b|"
            r"\btext\b)",
            re.IGNORECASE,
        ),
    ),
)


def load_manifest(path: Path | str) -> dict[str, Any]:
    """Load a YAML art manifest from disk."""
    manifest_path = Path(path)
    data = yaml.safe_load(manifest_path.read_text(encoding="utf-8"))
    if not isinstance(data, dict):
        raise ValueError(f"Manifest at {manifest_path} must be a YAML mapping.")
    return data


def resolve_style_bible_path(manifest_path: Path | str, manifest: dict[str, Any]) -> Path:
    """Resolve the style_bible path relative to the manifest file."""
    raw_ref = manifest.get("style_bible")
    if not isinstance(raw_ref, str) or not raw_ref.strip():
        raise ValueError("Manifest is missing a valid 'style_bible' path.")
    return (Path(manifest_path).resolve().parent / raw_ref).resolve()


def has_forbidden_text_request(prompt: str) -> list[str]:
    """Return reasons if prompt positively asks to render text/letters/Hangul/bubbles."""
    if not isinstance(prompt, str):
        return ["prompt is not a string"]

    sanitized = _NEGATED_PHRASE_RE.sub(" ", prompt)
    sanitized = _BLANK_SURFACE_RE.sub(" ", sanitized)

    findings: list[str] = []
    for reason, pattern in _FORBIDDEN_POSITIVE_PATTERNS:
        match = pattern.search(sanitized)
        if match:
            findings.append(f"{reason} ({match.group(0)!r})")
    return findings


def validate_manifest(data: dict[str, Any]) -> list[str]:
    """Validate manifest structure, slot invariants, cast refs, and zero-text rules."""
    errors: list[str] = []
    if not isinstance(data, dict):
        return ["Manifest root must be a mapping."]

    if not isinstance(data.get("book_id"), str) or not data["book_id"].strip():
        errors.append("Manifest missing non-empty 'book_id'.")
    if not isinstance(data.get("style_bible"), str) or not data["style_bible"].strip():
        errors.append("Manifest missing non-empty 'style_bible'.")

    cast = data.get("cast")
    if not isinstance(cast, dict) or not cast:
        errors.append("Manifest 'cast' must be a non-empty mapping.")
        cast = {}
    else:
        for cast_id, entry in cast.items():
            if not isinstance(entry, dict):
                errors.append(f"cast.{cast_id}: entry must be a mapping.")
                continue
            for field in ("name", "role", "visual_dna"):
                val = entry.get(field)
                if not isinstance(val, str) or not val.strip():
                    errors.append(f"cast.{cast_id}: missing non-empty '{field}'.")

    batches = data.get("batches")
    if not isinstance(batches, dict) or not batches:
        errors.append("Manifest 'batches' must be a non-empty mapping.")
        return errors

    seen_slot_keys: dict[str, str] = {}

    for batch_id, slots in batches.items():
        if not isinstance(slots, list) or not slots:
            errors.append(f"batches.{batch_id}: must be a non-empty list of slots.")
            continue
        for index, slot in enumerate(slots):
            loc = f"batches.{batch_id}[{index}]"
            if not isinstance(slot, dict):
                errors.append(f"{loc}: slot must be a mapping.")
                continue

            slot_key = slot.get("slot_key")
            if not isinstance(slot_key, str) or not slot_key.strip():
                errors.append(f"{loc}: missing non-empty 'slot_key'.")
                slot_label = loc
            else:
                slot_label = f"{batch_id}/{slot_key}"
                if slot_key in seen_slot_keys:
                    errors.append(
                        f"{slot_label}: duplicate slot_key '{slot_key}' "
                        f"(already defined in {seen_slot_keys[slot_key]})."
                    )
                else:
                    seen_slot_keys[slot_key] = batch_id

            width = slot.get("width")
            if not isinstance(width, int) or isinstance(width, bool) or width < MIN_DIMENSION:
                errors.append(f"{slot_label}: invalid width {width!r} (must be integer >= {MIN_DIMENSION}).")

            height = slot.get("height")
            if not isinstance(height, int) or isinstance(height, bool) or height < MIN_DIMENSION:
                errors.append(f"{slot_label}: invalid height {height!r} (must be integer >= {MIN_DIMENSION}).")

            max_kb = slot.get("max_kb")
            if not isinstance(max_kb, (int, float)) or isinstance(max_kb, bool) or max_kb < MIN_MAX_KB:
                errors.append(f"{slot_label}: invalid max_kb {max_kb!r} (must be >= {MIN_MAX_KB}).")

            transparent = slot.get("transparent")
            if not isinstance(transparent, bool):
                errors.append(f"{slot_label}: 'transparent' must be a boolean.")

            status = slot.get("status")
            if status not in ALLOWED_STATUSES:
                errors.append(
                    f"{slot_label}: invalid status {status!r} (expected one of {sorted(ALLOWED_STATUSES)})."
                )

            cast_refs = slot.get("cast_refs", [])
            if not isinstance(cast_refs, list):
                errors.append(f"{slot_label}: 'cast_refs' must be a list.")
            else:
                for ref in cast_refs:
                    if not isinstance(ref, str) or ref not in cast:
                        errors.append(f"{slot_label}: unknown cast_refs entry {ref!r}.")

            prompt = slot.get("prompt")
            if not isinstance(prompt, str) or not prompt.strip():
                errors.append(f"{slot_label}: missing non-empty 'prompt'.")
            else:
                text_findings = has_forbidden_text_request(prompt)
                for finding in text_findings:
                    errors.append(f"{slot_label}: forbidden text-in-image request: {finding}.")

    return errors


def select_slots(
    manifest: dict[str, Any],
    batch_id: str,
    *,
    include_planned: bool = False,
    only: set[str] | None = None,
) -> list[dict[str, Any]]:
    """Return filtered slots for a batch (or 'all' batches)."""
    batches = manifest.get("batches", {})
    if batch_id == "all":
        raw_slots = [slot for group in batches.values() for slot in group]
    else:
        if batch_id not in batches:
            available = ", ".join(batches.keys())
            raise KeyError(f"Unknown batch '{batch_id}'. Available batches: {available}")
        raw_slots = list(batches[batch_id])

    selected: list[dict[str, Any]] = []
    for slot in raw_slots:
        if not include_planned and slot.get("status") != "ready":
            continue
        if only is not None and slot["slot_key"] not in only:
            continue
        selected.append(slot)
    return selected


def extract_style_lock(style_bible_text: str) -> str:
    """Extract the condensed style-lock block from style-bible.md."""
    match = _STYLE_LOCK_RE.search(style_bible_text)
    if match:
        return " ".join(match.group(1).strip().split())
    cleaned = " ".join(
        line.strip()
        for line in style_bible_text.splitlines()
        if line.strip() and not line.strip().startswith("#")
    )
    return cleaned[:900]


def compose_prompt(manifest: dict[str, Any], style_bible_text: str, slot: dict[str, Any]) -> str:
    """Merge Style Bible lock, referenced Cast visual DNA, slot scene, and zero-text guard."""
    style_lock = extract_style_lock(style_bible_text)
    cast_map = manifest.get("cast", {})
    cast_refs = slot.get("cast_refs") or []

    sections: list[str] = [f"[STYLE LOCK]\n{style_lock}"]

    if cast_refs:
        cast_lines: list[str] = []
        for cast_id in cast_refs:
            entry = cast_map.get(cast_id)
            if not entry:
                raise KeyError(f"Unknown cast_ref '{cast_id}' in slot '{slot.get('slot_key')}'.")
            cast_lines.append(f"- {entry['name']} ({cast_id}): {entry['visual_dna']}")
        sections.append("[CAST CONTINUITY]\n" + "\n".join(cast_lines))

    scene_prompt = " ".join(str(slot["prompt"]).strip().split())
    target_w = slot["width"]
    target_h = slot["height"]
    bg_hint = (
        "Transparent cutout background with crisp matte silhouette edges."
        if slot.get("transparent")
        else "Full-bleed opaque warm editorial illustration harmonized with #FFFDF9 ivory paper."
    )
    sections.append(
        f"[SCENE — {slot['slot_key']}]\n"
        f"{scene_prompt}\n"
        f"Target composition: {target_w}x{target_h}px. {bg_hint}"
    )
    sections.append(f"[MANDATORY NEGATIVE CONSTRAINTS]\n{MANDATORY_NEGATIVE_PROMPT}")
    return "\n\n".join(sections)


def build_art_check_manifest(slots: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    """Build manifest.json dictionary compatible with tools/art-check/check_art.py."""
    return {
        f"{slot['slot_key']}.webp": {
            "width": int(slot["width"]),
            "height": int(slot["height"]),
            "maxKb": int(slot["max_kb"]),
            "transparent": bool(slot.get("transparent", False)),
        }
        for slot in slots
    }

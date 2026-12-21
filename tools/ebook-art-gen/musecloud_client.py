"""MuseCloud image generation client for MemoX ebook artwork.

Adapted from the MuseCloud image provider (POST /v1/images/generations, scope: image).
Uses only Python stdlib (`urllib`) + Pillow so it runs in any environment without extra packages.

API contract (https://ai.sanmmo.com/docs/quickstart):
- POST /v1/images/generations
    Body: {prompt, aspect_ratio, output_format: "png", image_base64?, reference_images?[<=3]}
- GET  /v1/images/tasks/{task_id}?wait=25
    Polls until status in ("completed", "failed"). Charged 1 image credit on success only.
- Auth: Bearer MUSECLOUD_IMAGE_KEY (falls back to MUSECLOUD_API_KEY) from real env vars or
  a git-ignored local env file (`tools/ebook-art-gen/.env.local`, `<repo>/.env.local`, or `--env-file`).

CLI usage:
    python tools/ebook-art-gen/musecloud_client.py models
    python tools/ebook-art-gen/musecloud_client.py generate --prompt "..." --out test.png --aspect-ratio 4:3
    python tools/ebook-art-gen/musecloud_client.py resume --task-id <id> --out test.png
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from PIL import Image

TOOL_DIR = Path(__file__).resolve().parent
REPO_ROOT = TOOL_DIR.parents[1]

NAME = "musecloud"
DEFAULT_BASE = "https://ai.sanmmo.com"
MIN_GAP_SECONDS = 7.0
MAX_REFS = 3
MAX_RATE_LIMIT_ATTEMPTS = 8
MAX_POLL_SECONDS = 900.0
MAX_NON_JSON_POLLS = 10

SUPPORTED_ASPECT_RATIOS: tuple[tuple[str, float], ...] = (
    ("1:1", 1.0),
    ("16:9", 16.0 / 9.0),
    ("4:5", 4.0 / 5.0),
    ("7:12", 7.0 / 12.0),
    ("9:16", 9.0 / 16.0),
)
RETRYABLE_STATUS_CODES = frozenset({429, 502, 503, 504})

_rate_lock = threading.Lock()
_last_call_ts = [0.0]


@dataclass(frozen=True)
class HttpResponse:
    status_code: int
    headers: dict[str, str]
    body: bytes

    def json(self) -> Any:
        return json.loads(self.body.decode("utf-8"))

    @property
    def text(self) -> str:
        return self.body.decode("utf-8", errors="replace")


def base_url() -> str:
    return (os.environ.get("MUSECLOUD_BASE_URL") or DEFAULT_BASE).rstrip("/")


def load_local_env(env_file: Path | str | None = None) -> list[Path]:
    """Load KEY=VALUE lines from git-ignored local env files without overriding real env vars."""
    candidates: list[Path] = []
    if env_file:
        candidates.append(Path(env_file).expanduser())
    candidates.extend(
        [
            TOOL_DIR / ".env.local",
            TOOL_DIR / ".env",
            REPO_ROOT / ".env.local",
        ]
    )
    loaded: list[Path] = []
    for path in candidates:
        if not path.is_file():
            continue
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            stripped = raw_line.strip()
            if not stripped or stripped.startswith("#"):
                continue
            key, sep, value = raw_line.partition("=")
            if not sep:
                continue
            clean_key = key.strip()
            clean_val = value.strip().strip('"').strip("'")
            if clean_key and not clean_key.startswith("#"):
                os.environ.setdefault(clean_key, clean_val)
        loaded.append(path)
    return loaded


def get_api_key(env_file: Path | str | None = None) -> str:
    load_local_env(env_file)
    key = os.environ.get("MUSECLOUD_IMAGE_KEY") or os.environ.get("MUSECLOUD_API_KEY")
    if not key:
        raise RuntimeError(
            "MUSECLOUD_IMAGE_KEY (or MUSECLOUD_API_KEY) is not set. "
            "Export it in the environment or place it in git-ignored tools/ebook-art-gen/.env.local."
        )
    return key


def auth_headers(env_file: Path | str | None = None) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {get_api_key(env_file)}",
        "Accept": "application/json",
        "User-Agent": "MemoX-EbookArtGen/1.0",
    }


def _http_request(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    params: dict[str, Any] | None = None,
    json_body: dict[str, Any] | None = None,
    timeout: float = 180.0,
) -> HttpResponse:
    target_url = url
    if params:
        query = urllib.parse.urlencode(params)
        separator = "&" if "?" in target_url else "?"
        target_url = f"{target_url}{separator}{query}"

    req_headers = dict(headers or {})
    data: bytes | None = None
    if json_body is not None:
        data = json.dumps(json_body).encode("utf-8")
        req_headers.setdefault("Content-Type", "application/json")

    request = urllib.request.Request(target_url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as resp:
            resp_headers = {k.lower(): v for k, v in resp.headers.items()}
            return HttpResponse(status_code=int(resp.status), headers=resp_headers, body=resp.read())
    except urllib.error.HTTPError as err:
        resp_headers = {k.lower(): v for k, v in (err.headers.items() if err.headers else [])}
        try:
            err_body = err.read()
        except Exception:
            err_body = b""
        return HttpResponse(status_code=int(err.code), headers=resp_headers, body=err_body)


def throttled_call(
    method: str,
    url: str,
    *,
    headers: dict[str, str] | None = None,
    params: dict[str, Any] | None = None,
    json_body: dict[str, Any] | None = None,
    timeout: float = 180.0,
    min_gap: float = MIN_GAP_SECONDS,
) -> HttpResponse:
    """Rate-limited request across threads; retries HTTP 429 with Retry-After (default 30s)."""
    last_resp: HttpResponse | None = None
    for _ in range(MAX_RATE_LIMIT_ATTEMPTS):
        with _rate_lock:
            wait = _last_call_ts[0] + min_gap - time.time()
            if wait > 0:
                time.sleep(wait)
            _last_call_ts[0] = time.time()
        last_resp = _http_request(
            method,
            url,
            headers=headers,
            params=params,
            json_body=json_body,
            timeout=timeout,
        )
        if last_resp.status_code not in RETRYABLE_STATUS_CODES:
            return last_resp
        retry_after = last_resp.headers.get("retry-after")
        default_delay = 30.0 if last_resp.status_code == 429 else 10.0
        try:
            delay = float(retry_after) if retry_after else default_delay
        except ValueError:
            delay = default_delay
        time.sleep(max(1.0, delay))
    assert last_resp is not None
    return last_resp


def aspect_ratio_for_dimensions(width: int, height: int) -> str:
    """Map target pixel dimensions to a valid MuseCloud aspect_ratio ('1:1','16:9','4:5','7:12','9:16')."""
    if width <= 0 or height <= 0:
        return "1:1"
    ratio = float(width) / float(height)
    if ratio >= 1.25:
        return "16:9"
    best_label, _ = min(SUPPORTED_ASPECT_RATIOS, key=lambda pair: abs(pair[1] - ratio))
    return best_label


def encode_image_data_uri(path: Path | str, max_width: int = 1024) -> str:
    """Downscale an image via Pillow into a compact JPEG data URI for MuseCloud refs/source."""
    with Image.open(Path(path)) as opened:
        if "A" in opened.getbands() or opened.mode == "P":
            rgba = opened.convert("RGBA")
            backdrop = Image.new("RGBA", rgba.size, (255, 253, 249, 255))
            backdrop.alpha_composite(rgba)
            rgb = backdrop.convert("RGB")
        else:
            rgb = opened.convert("RGB")

        if rgb.width > max_width:
            new_height = max(2, int(round(rgb.height * (max_width / float(rgb.width)))))
            rgb = rgb.resize((max_width, new_height), Image.Resampling.LANCZOS)

        buf = io.BytesIO()
        rgb.save(buf, format="JPEG", quality=88, optimize=True)
        encoded = base64.b64encode(buf.getvalue()).decode("ascii")
        return f"data:image/jpeg;base64,{encoded}"


def _is_error_payload(payload: bytes) -> bool:
    return not payload or payload[:1] in (b"{", b"<")


def _convert_bytes_to_png(payload: bytes, out_png: Path) -> None:
    """MuseCloud may return WebP bytes even when png is requested; normalize to real PNG."""
    with Image.open(io.BytesIO(payload)) as opened:
        out_png.parent.mkdir(parents=True, exist_ok=True)
        opened.save(out_png, format="PNG")


def build_generation_payload(
    prompt: str,
    *,
    refs: list[Path | str] | None = None,
    source: Path | str | None = None,
    aspect_ratio: str = "16:9",
    with_images: bool = True,
) -> dict[str, Any]:
    body: dict[str, Any] = {
        "prompt": prompt,
        "aspect_ratio": aspect_ratio,
        "output_format": "png",
    }
    existing_refs = [Path(r) for r in (refs or []) if Path(r).is_file()][:MAX_REFS]
    if source and Path(source).is_file():
        body["image_base64"] = encode_image_data_uri(source, 1536) if with_images else f"<{source}>"
    if existing_refs:
        body["reference_images"] = (
            [encode_image_data_uri(r, 1024) for r in existing_refs]
            if with_images
            else [f"<{r}>" for r in existing_refs]
        )
    return body


def generate_image(
    prompt: str,
    out_png: Path | str,
    *,
    refs: list[Path | str] | None = None,
    source: Path | str | None = None,
    aspect_ratio: str = "16:9",
    env_file: Path | str | None = None,
    task_file: Path | str | None = None,
) -> dict[str, Any]:
    """Submit a MuseCloud image generation task, persist task_id, poll, and write PNG."""
    target = Path(out_png)
    task_path = Path(task_file) if task_file else target.with_suffix(".task.json")

    existing_refs = [Path(r) for r in (refs or []) if Path(r).is_file()][:MAX_REFS]
    body = build_generation_payload(
        prompt,
        refs=existing_refs,
        source=source,
        aspect_ratio=aspect_ratio,
        with_images=True,
    )

    t0 = time.time()
    resp = throttled_call(
        "POST",
        f"{base_url()}/v1/images/generations",
        headers=auth_headers(env_file),
        json_body=body,
        timeout=180.0,
    )
    if resp.status_code >= 400:
        return {"error": f"HTTP {resp.status_code}: {resp.text[:500]}"}
    try:
        created = resp.json()
    except ValueError:
        return {"error": f"non-JSON create response (HTTP {resp.status_code}): {resp.text[:300]}"}

    task_id = created.get("task_id") or created.get("id")
    if not task_id:
        return {"error": f"no task_id in response: {resp.text[:500]}"}

    task_path.parent.mkdir(parents=True, exist_ok=True)
    task_path.write_text(
        json.dumps(
            {
                "task_id": task_id,
                "aspect_ratio": aspect_ratio,
                "refs_sent": len(existing_refs),
                "created_at": time.time(),
            },
            indent=2,
            ensure_ascii=False,
        )
        + "\n",
        encoding="utf-8",
    )
    return resume_image_task(
        task_id,
        target,
        t0=t0,
        n_refs=len(existing_refs),
        env_file=env_file,
        task_file=task_path,
    )


def resume_image_task(
    task_id: str,
    out_png: Path | str,
    *,
    t0: float | None = None,
    n_refs: int = 0,
    env_file: Path | str | None = None,
    task_file: Path | str | None = None,
) -> dict[str, Any]:
    """Poll an existing MuseCloud image task (never re-charges) and save normalized PNG."""
    target = Path(out_png)
    task_path = Path(task_file) if task_file else target.with_suffix(".task.json")
    started = t0 if t0 is not None else time.time()
    non_json_count = 0
    headers = auth_headers(env_file)
    api_base = base_url()

    while True:
        poll_resp = throttled_call(
            "GET",
            f"{api_base}/v1/images/tasks/{task_id}",
            params={"wait": 25},
            headers=headers,
            timeout=60.0,
        )
        try:
            data = poll_resp.json()
        except ValueError:
            non_json_count += 1
            if non_json_count > MAX_NON_JSON_POLLS:
                return {
                    "error": f"poll returned non-JSON {non_json_count} times (HTTP {poll_resp.status_code})",
                    "task_id": task_id,
                }
            time.sleep(10.0)
            continue

        if poll_resp.status_code >= 400:
            return {"error": f"HTTP {poll_resp.status_code}: {str(data)[:400]}", "task_id": task_id}

        if data.get("status") in ("completed", "failed"):
            break
        if time.time() - started > MAX_POLL_SECONDS:
            return {"error": "timeout after 15 min", "task_id": task_id}

    meta: dict[str, Any] = {
        "provider": NAME,
        "task_id": task_id,
        "status": data.get("status"),
        "billing_status": data.get("billing_status"),
        "seconds": round(time.time() - started, 1),
        "refs_sent": n_refs,
    }
    if data.get("status") != "completed":
        meta["error"] = str(data.get("error") or data)[:800]
        return meta

    res = data.get("result") or {}
    for key in ("width", "height", "media_url"):
        if key in res:
            meta[key] = res.get(key)

    download_url = res.get("download_url")
    media_url = res.get("media_url")
    payload: bytes | None = None

    if download_url:
        full_dl_url = f"{api_base}{download_url}" if download_url.startswith("/") else download_url
        dl_resp = throttled_call("GET", full_dl_url, headers=headers, timeout=300.0)
        ctype = dl_resp.headers.get("content-type", "").lower()
        if dl_resp.status_code < 400 and ctype.startswith("image") and not _is_error_payload(dl_resp.body):
            payload = dl_resp.body
        else:
            meta["download_note"] = (
                f"download_url unusable ({dl_resp.status_code}, {ctype or 'no type'}), used media_url"
            )

    if payload is None:
        if not media_url:
            meta["error"] = "download failed: neither download_url nor media_url returned image bytes"
            return meta
        fallback_resp = _http_request("GET", media_url, timeout=300.0)
        if fallback_resp.status_code >= 400 or _is_error_payload(fallback_resp.body):
            meta["error"] = f"download failed from media_url (HTTP {fallback_resp.status_code}): {fallback_resp.body[:200]!r}"
            return meta
        payload = fallback_resp.body

    try:
        _convert_bytes_to_png(payload, target)
    except Exception as err:
        meta["error"] = f"PNG decode failed: {type(err).__name__}: {err}"
        return meta

    if task_path.exists():
        task_path.unlink()
    return meta


def list_models(env_file: Path | str | None = None) -> dict[str, Any]:
    resp = _http_request("GET", f"{base_url()}/v1/models", headers=auth_headers(env_file), timeout=30.0)
    if resp.status_code >= 400:
        raise RuntimeError(f"HTTP {resp.status_code}: {resp.text[:500]}")
    return resp.json()


def _cli(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="MuseCloud image gateway CLI for MemoX.")
    parser.add_argument("--env-file", default=None, help="Optional path to local .env file.")
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("models", help="Check MuseCloud connectivity and list available models (0 credits).")

    gen = sub.add_parser("generate", help="Generate one image via MuseCloud.")
    gen.add_argument("--prompt", required=True)
    gen.add_argument("--out", required=True)
    gen.add_argument("--aspect-ratio", default="16:9")
    gen.add_argument("--ref", action="append", default=[])
    gen.add_argument("--source", default=None)

    res = sub.add_parser("resume", help="Resume polling an existing task_id (0 extra credits).")
    res.add_argument("--task-id", required=True)
    res.add_argument("--out", required=True)

    args = parser.parse_args(argv)
    if args.cmd == "models":
        data = list_models(args.env_file)
        print(json.dumps(data, indent=2, ensure_ascii=False))
        return 0
    if args.cmd == "generate":
        meta = generate_image(
            args.prompt,
            args.out,
            refs=args.ref,
            source=args.source,
            aspect_ratio=args.aspect_ratio,
            env_file=args.env_file,
        )
        print(json.dumps(meta, indent=2, ensure_ascii=False))
        return 1 if meta.get("error") else 0
    meta = resume_image_task(args.task_id, args.out, env_file=args.env_file)
    print(json.dumps(meta, indent=2, ensure_ascii=False))
    return 1 if meta.get("error") else 0


if __name__ == "__main__":
    raise SystemExit(_cli())

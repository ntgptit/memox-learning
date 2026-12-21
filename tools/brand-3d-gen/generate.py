"""Sinh ảnh 3D clay qua MuseCloud API (ai.sanmmo.com). Khoá đọc từ env, không ghi ra file.

Dùng: python generate.py <prompt-file> <aspect_ratio> <out.webp>
"""
import os, sys, time, json, requests

HOST = "https://ai.sanmmo.com"
SUFFIX = os.environ.get("B3_SUFFIX", " On a plain, flat, uniform pure white (#FFFFFF) background, no floor, no props beyond the named objects.")


def key():
    k = os.environ.get("MUSECLOUD_IMAGE_KEY") or os.environ.get("MUSECLOUD_API_KEY")
    if not k:
        sys.exit("thiếu MUSECLOUD_IMAGE_KEY / MUSECLOUD_API_KEY")
    return k


def call(method, path, headers, **kw):
    for _ in range(8):
        r = requests.request(method, HOST + path, headers=headers, timeout=60, **kw)
        if r.status_code == 429:
            time.sleep(int(r.headers.get("Retry-After", "30")))
            continue
        return r
    sys.exit("429 quá nhiều lần")


def main(prompt_file, ratio, out):
    h = {"Authorization": f"Bearer {key()}"}
    prompt = open(prompt_file, encoding="utf-8").read().strip() + SUFFIX
    r = call("POST", "/v1/images/generations", {**h, "Content-Type": "application/json"},
             data=json.dumps({"prompt": prompt, "aspect_ratio": ratio, "output_format": "png"}))
    r.raise_for_status()
    tid = r.json()["task_id"]
    t0 = time.time()
    while time.time() - t0 < 900:
        r = call("GET", f"/v1/images/tasks/{tid}?wait=25", h)
        try:
            d = r.json()
        except ValueError:
            time.sleep(10)
            continue
        if d.get("status") == "failed":
            sys.exit("task failed: " + json.dumps(d)[:300])
        if d.get("status") == "completed":
            break
    else:
        sys.exit("quá 15 phút")
    res = d["result"]
    data = None
    url = res.get("download_url")
    if url:
        u = HOST + url if url.startswith("/") else url
        rr = requests.get(u, headers=h if url.startswith("/") else None, timeout=120)
        if rr.ok and rr.headers.get("Content-Type", "").startswith("image"):
            data = rr.content
    if data is None:
        rr = requests.get(res["media_url"], timeout=120)
        rr.raise_for_status()
        data = rr.content
    open(out, "wb").write(data)
    print("saved", out, len(data))


if __name__ == "__main__":
    main(*sys.argv[1:4])

import io
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

TOOL_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = TOOL_DIR.parents[1]
ART_CHECK_DIR = REPO_ROOT / "tools" / "art-check"

for path in (TOOL_DIR, ART_CHECK_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import generate_batch  # noqa: E402
import musecloud_client  # noqa: E402


def _make_webp_bytes(width: int = 128, height: int = 96, color: tuple[int, int, int] = (243, 146, 71)) -> bytes:
    buf = io.BytesIO()
    Image.new("RGB", (width, height), color).save(buf, format="WEBP", quality=85)
    return buf.getvalue()


class MuseCloudClientTests(unittest.TestCase):
    def test_aspect_ratio_mapping_matches_book_slot_dimensions(self) -> None:
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(512, 512), "1:1")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(640, 480), "16:9")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(800, 500), "16:9")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(1536, 1024), "16:9")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(1280, 720), "16:9")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(800, 1000), "4:5")
        self.assertEqual(musecloud_client.aspect_ratio_for_dimensions(720, 1280), "9:16")

    def test_build_generation_payload_caps_refs_at_three_and_encodes_jpeg_data_uris(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            refs = []
            for idx in range(4):
                p = tmp_dir / f"ref_{idx}.png"
                Image.new("RGBA", (1400, 700), (243, 146, 71, 200)).save(p)
                refs.append(p)

            payload = musecloud_client.build_generation_payload(
                "Friendly student portrait",
                refs=refs,
                aspect_ratio="16:9",
                with_images=True,
            )
            self.assertEqual(payload["prompt"], "Friendly student portrait")
            self.assertEqual(payload["aspect_ratio"], "16:9")
            self.assertEqual(payload["output_format"], "png")
            self.assertEqual(len(payload["reference_images"]), 3)
            for uri in payload["reference_images"]:
                self.assertTrue(uri.startswith("data:image/jpeg;base64,"))

    def test_generate_image_falls_back_to_media_url_and_normalizes_webp_to_png(self) -> None:
        webp_payload = _make_webp_bytes(640, 480)
        calls: list[tuple[str, str]] = []

        def fake_http(method: str, url: str, **kwargs):
            calls.append((method, url))
            if method == "POST" and url.endswith("/v1/images/generations"):
                return musecloud_client.HttpResponse(
                    status_code=200,
                    headers={"content-type": "application/json"},
                    body=json.dumps({"task_id": "task_img_01"}).encode("utf-8"),
                )
            if method == "GET" and "/v1/images/tasks/task_img_01" in url:
                return musecloud_client.HttpResponse(
                    status_code=200,
                    headers={"content-type": "application/json"},
                    body=json.dumps(
                        {
                            "status": "completed",
                            "billing_status": "charged",
                            "result": {
                                "width": 640,
                                "height": 480,
                                "download_url": "/v1/files/missing",
                                "media_url": "https://cdn.example.invalid/image.webp",
                            },
                        }
                    ).encode("utf-8"),
                )
            if method == "GET" and url.endswith("/v1/files/missing"):
                return musecloud_client.HttpResponse(
                    status_code=200,
                    headers={"content-type": "image/png"},
                    body=b'{"detail":"File not found on node"}',
                )
            if method == "GET" and url == "https://cdn.example.invalid/image.webp":
                return musecloud_client.HttpResponse(
                    status_code=200,
                    headers={"content-type": "image/webp"},
                    body=webp_payload,
                )
            raise AssertionError(f"Unexpected HTTP call: {method} {url}")

        with tempfile.TemporaryDirectory() as tmp:
            out_png = Path(tmp) / "raw" / "b1-test.png"
            task_path = out_png.with_suffix(".task.json")
            with (
                mock.patch.dict(os.environ, {"MUSECLOUD_IMAGE_KEY": "test-key"}, clear=False),
                mock.patch.object(musecloud_client, "_http_request", side_effect=fake_http),
                mock.patch.object(musecloud_client, "MIN_GAP_SECONDS", 0.0),
                mock.patch.object(musecloud_client.time, "sleep"),
            ):
                meta = musecloud_client.generate_image(
                    "Warm classroom illustration",
                    out_png,
                    aspect_ratio="16:9",
                    task_file=task_path,
                )

            self.assertNotIn("error", meta)
            self.assertEqual(meta["task_id"], "task_img_01")
            self.assertIn("download_note", meta)
            self.assertTrue(out_png.exists())
            self.assertFalse(task_path.exists())
            with Image.open(out_png) as saved:
                self.assertEqual(saved.format, "PNG")
                self.assertEqual(saved.size, (640, 480))

    def test_throttled_call_retries_http_429_and_502(self) -> None:
        responses = [
            musecloud_client.HttpResponse(status_code=429, headers={"retry-after": "2"}, body=b"rate limited"),
            musecloud_client.HttpResponse(status_code=502, headers={}, body=b"bad gateway"),
            musecloud_client.HttpResponse(status_code=200, headers={"content-type": "application/json"}, body=b"{}"),
        ]
        with (
            mock.patch.object(musecloud_client, "_http_request", side_effect=responses) as mock_http,
            mock.patch.object(musecloud_client.time, "sleep") as mock_sleep,
        ):
            resp = musecloud_client.throttled_call("GET", "https://ai.sanmmo.com/v1/models", min_gap=0.0)

        self.assertEqual(resp.status_code, 200)
        self.assertEqual(mock_http.call_count, 3)
        mock_sleep.assert_any_call(2.0)
        mock_sleep.assert_any_call(10.0)

    def test_run_musecloud_batch_resumes_existing_task_without_reposting(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            raw_dir = Path(tmp) / "raw"
            raw_dir.mkdir(parents=True)
            task_path = raw_dir / "b1-occ-student.task.json"
            task_path.write_text(json.dumps({"task_id": "existing_task_99", "refs_sent": 1}), encoding="utf-8")

            entries = [
                {
                    "slot_key": "b1-occ-student",
                    "width": 512,
                    "height": 512,
                    "max_kb": 90,
                    "composed_prompt": "Student portrait",
                }
            ]

            def fake_resume(task_id: str, out_png: Path, **kwargs):
                Image.new("RGB", (512, 512), (243, 146, 71)).save(out_png, format="PNG")
                return {"provider": "musecloud", "task_id": task_id, "status": "completed", "seconds": 1.2}

            with (
                mock.patch.object(musecloud_client, "generate_image") as mock_gen,
                mock.patch.object(musecloud_client, "resume_image_task", side_effect=fake_resume) as mock_resume,
            ):
                results = generate_batch.run_musecloud_batch(entries, raw_dir, max_workers=1)

            mock_gen.assert_not_called()
            mock_resume.assert_called_once()
            self.assertEqual(results[0]["result"]["task_id"], "existing_task_99")
            self.assertTrue(results[0]["result"]["resumed"])
            self.assertTrue((raw_dir / "b1-occ-student.meta.json").exists())

    def test_run_musecloud_batch_submits_fresh_task_when_saved_task_already_failed(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            raw_dir = Path(tmp) / "raw"
            raw_dir.mkdir(parents=True)
            task_path = raw_dir / "b1-occ-student.task.json"
            task_path.write_text(json.dumps({"task_id": "failed_task_1", "refs_sent": 0}), encoding="utf-8")
            entries = [
                {"slot_key": "b1-occ-student", "width": 512, "height": 512, "max_kb": 90, "composed_prompt": "Student"}
            ]

            def fake_resume(task_id: str, out_png: Path, **kwargs):
                return {"provider": "musecloud", "task_id": task_id, "status": "failed", "error": "server crash"}

            def fake_generate(prompt: str, out_png: Path, **kwargs):
                Image.new("RGB", (512, 512), (243, 146, 71)).save(out_png, format="PNG")
                Path(kwargs["task_file"]).write_text(json.dumps({"task_id": "fresh_task_2"}), encoding="utf-8")
                return {"provider": "musecloud", "task_id": "fresh_task_2", "status": "completed", "seconds": 1.0}

            with (
                mock.patch.object(musecloud_client, "resume_image_task", side_effect=fake_resume) as mock_resume,
                mock.patch.object(musecloud_client, "generate_image", side_effect=fake_generate) as mock_gen,
            ):
                results = generate_batch.run_musecloud_batch(entries, raw_dir, max_workers=1)

            mock_resume.assert_called_once()
            mock_gen.assert_called_once()
            self.assertEqual(results[0]["result"]["task_id"], "fresh_task_2")
            self.assertNotIn("error", results[0]["result"])

    def test_run_musecloud_batch_forgets_task_that_failed_so_next_run_retries(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            raw_dir = Path(tmp) / "raw"
            raw_dir.mkdir(parents=True)
            entries = [
                {"slot_key": "b1-occ-student", "width": 512, "height": 512, "max_kb": 90, "composed_prompt": "Student"}
            ]

            def fake_generate(prompt: str, out_png: Path, **kwargs):
                Path(kwargs["task_file"]).write_text(json.dumps({"task_id": "failed_task_3"}), encoding="utf-8")
                return {"provider": "musecloud", "task_id": "failed_task_3", "status": "failed", "error": "server crash"}

            with mock.patch.object(musecloud_client, "generate_image", side_effect=fake_generate):
                with self.assertRaises(RuntimeError):
                    generate_batch.run_musecloud_batch(entries, raw_dir, max_workers=1)

            self.assertFalse((raw_dir / "b1-occ-student.task.json").exists())


if __name__ == "__main__":
    unittest.main()

import json
import sys
import tempfile
import unittest
from pathlib import Path

from PIL import Image

TOOL_DIR = Path(__file__).resolve().parents[1]
if str(TOOL_DIR) not in sys.path:
    sys.path.insert(0, str(TOOL_DIR))

import build_covers  # noqa: E402


class BuildCoversTest(unittest.TestCase):
    def test_eb8_guard_rejects_tracked_repo_paths(self) -> None:
        with self.assertRaises(ValueError):
            build_covers.assert_safe_output_dir(build_covers.REPO_ROOT / "apps" / "web" / "public")
        with self.assertRaises(ValueError):
            build_covers.assert_safe_output_dir(build_covers.REPO_ROOT / "docs" / "covers")
        # Gitignored directories and outside-repo temp paths are allowed
        build_covers.assert_safe_output_dir(build_covers.REPO_ROOT / ".verify-screen" / "test-covers")
        build_covers.assert_safe_output_dir(build_covers.REPO_ROOT / ".tmp" / "test-covers")
        with tempfile.TemporaryDirectory() as tmp:
            build_covers.assert_safe_output_dir(Path(tmp))

    def test_crop_and_trim_produces_exact_5x7(self) -> None:
        raw = Image.new("RGB", (900, 1200), (180, 140, 100))
        out = build_covers.crop_to_aspect(raw, 600, 840, trim=0.05)
        self.assertEqual(out.size, (600, 840))
        self.assertEqual(out.mode, "RGB")
        with self.assertRaises(ValueError):
            build_covers.crop_to_aspect(raw, trim=0.5)

    def test_build_from_config_writes_webp_png_manifest_and_sheets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp_str:
            tmp = Path(tmp_str)
            src_dir = tmp / "raw"
            out_dir = tmp / "out"
            src_dir.mkdir()
            Image.new("RGB", (900, 1200), (74, 117, 89)).save(src_dir / "book1.jpg", format="JPEG")
            Image.new("RGB", (900, 1200), (142, 42, 59)).save(src_dir / "story1.jpg", format="JPEG")

            cfg_path = tmp / "covers.json"
            cfg_path.write_text(
                json.dumps(
                    {
                        "items": [
                            {
                                "slug": "ebook-test-1",
                                "src": "book1.jpg",
                                "kind": "book",
                                "group": "ebooks",
                                "tier": "beginner",
                                "level": "Sơ cấp 1",
                                "title": "Tiếng Hàn tổng hợp · Sơ cấp 1",
                            },
                            {
                                "slug": "story-test-1",
                                "src": "story1.jpg",
                                "kind": "story",
                                "group": "stories",
                                "level": "",
                                "title": "강릉행 기차표 · Anh Hùng Xạ Điêu",
                            },
                        ]
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

            summary = build_covers.build_from_config(cfg_path, out_dir, src_dir=src_dir, run_art_check=True)
            self.assertEqual(len(summary), 2)
            for slug in ("ebook-test-1", "story-test-1"):
                webp = out_dir / f"{slug}.webp"
                png = out_dir / "png" / f"{slug}.png"
                self.assertTrue(webp.exists())
                self.assertTrue(png.exists())
                with Image.open(webp) as im:
                    self.assertEqual(im.size, (600, 840))

            manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(set(manifest.keys()), {"ebook-test-1.webp", "story-test-1.webp"})
            self.assertTrue((out_dir / "contact-sheet-ebooks.png").exists())
            self.assertTrue((out_dir / "contact-sheet-stories.png").exists())
            self.assertTrue((out_dir / "art-check-sheet.png").exists())


if __name__ == "__main__":
    unittest.main()

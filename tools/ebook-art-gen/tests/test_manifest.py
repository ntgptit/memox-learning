import copy
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

TOOL_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = TOOL_DIR.parents[1]
ART_CHECK_DIR = REPO_ROOT / "tools" / "art-check"
MANIFEST_PATH = TOOL_DIR / "manifests" / "korean-general-book-1.yaml"
STYLE_BIBLE_PATH = TOOL_DIR / "style-bible.md"

for path in (TOOL_DIR, ART_CHECK_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))

import build_contact_sheet  # noqa: E402
import check_art  # noqa: E402
import generate_batch  # noqa: E402
import manifest_loader  # noqa: E402


class ManifestValidationTests(unittest.TestCase):
    def setUp(self) -> None:
        self.manifest = manifest_loader.load_manifest(MANIFEST_PATH)
        self.style_bible_text = STYLE_BIBLE_PATH.read_text(encoding="utf-8")

    def test_real_manifest_passes_validation_with_expected_counts(self) -> None:
        errors = manifest_loader.validate_manifest(self.manifest)
        self.assertEqual(errors, [], f"Unexpected manifest errors: {errors}")

        self.assertEqual(self.manifest["book_id"], "korean-general-book-1")
        self.assertEqual(len(self.manifest["cast"]), 12)

        batches = self.manifest["batches"]
        self.assertEqual(len(batches["batch_0_anchor"]), 1)
        self.assertEqual(len(batches["batch_a_cast_and_occupations"]), 22)
        self.assertEqual(len(batches["batch_b_unit_01_scenes"]), 10)
        self.assertEqual(len(batches["batch_c_units_02_15_planned"]), 14)

        self.assertEqual(batches["batch_0_anchor"][0]["slot_key"], "b1-cast-master-sheet")
        self.assertEqual(batches["batch_c_units_02_15_planned"][0]["slot_key"], "b1-u02-hero-school")
        self.assertEqual(batches["batch_c_units_02_15_planned"][-1]["slot_key"], "b1-u15-hero-transport")

    def test_book3_manifest_passes_validation_with_named_cast_and_shared_prefixes(self) -> None:
        manifest = manifest_loader.load_manifest(TOOL_DIR / "manifests" / "korean-general-book-3.yaml")
        self.assertEqual(manifest_loader.validate_manifest(manifest), [])
        self.assertEqual(manifest["book_id"], "korean-general-book-3")
        style_bible = manifest_loader.resolve_style_bible_path(TOOL_DIR / "manifests" / "korean-general-book-3.yaml", manifest)
        self.assertEqual(style_bible.name, "style-bible-book-3.md")
        bible_text = style_bible.read_text(encoding="utf-8")
        for entry in manifest["cast"].values():
            self.assertIn(f"| {entry['name']} |", bible_text)
        slot_keys = [slot["slot_key"] for slots in manifest["batches"].values() for slot in slots]
        pattern = re.compile(r"^b3-(cover|cast|food|bank|move|web|people)-[a-z0-9]+(-[a-z0-9]+)*$")
        for key in slot_keys:
            self.assertRegex(key, pattern)
        cast_slots = {key for key in slot_keys if key.startswith("b3-cast-") and key != "b3-cast-master-sheet"}
        self.assertEqual(cast_slots, {f"b3-cast-{entry['name'].lower()}" for entry in manifest["cast"].values()})
        cover = next(slot for slot in manifest["batches"]["batch_b3_cover"] if slot["slot_key"] == "b3-cover-book-3")
        self.assertEqual(cover["width"] * 7, cover["height"] * 5)

    def test_books_4_to_6_manifests_lock_cast_names_genders_slots_and_cover(self) -> None:
        books = {
            4: (r"^b4-(cover|cast|repair|folk|office|eco|tale|people|fashion|web|chore)-[a-z0-9]+(-[a-z0-9]+)*$", "Trung cấp 4", ("#F35181", "#7ECC51", "#F9990C")),
            5: (r"^b5-(cover|cast|shared)-[a-z0-9]+(-[a-z0-9]+)*$", "Cao cấp 5", ("#B38DCA", "#8ED0D8", "#AFD45C")),
            6: (r"^b6-(cover|cast|news|heritage|med|econ|nature)-[a-z0-9]+(-[a-z0-9]+)*$", "Cao cấp 6", ("#A988BF", "#79C5D3", "#B0CB60")),
        }
        for number, (slot_grammar, cover_title, print_colours) in books.items():
            with self.subTest(book=number):
                path = TOOL_DIR / "manifests" / f"korean-general-book-{number}.yaml"
                manifest = manifest_loader.load_manifest(path)
                self.assertEqual(manifest_loader.validate_manifest(manifest), [])
                self.assertEqual(manifest["book_id"], f"korean-general-book-{number}")
                bible_path = manifest_loader.resolve_style_bible_path(path, manifest)
                self.assertEqual(bible_path.name, f"style-bible-book-{number}.md")
                bible_text = bible_path.read_text(encoding="utf-8")
                style_lock = manifest_loader.extract_style_lock(bible_text)
                for colour in print_colours:
                    self.assertIn(colour, style_lock)
                self.assertIn(f'"{cover_title}"', bible_text)

                rows = {
                    match.group(1): match.group(2)
                    for match in re.finditer(r"^\| `(cast-[a-z0-9-]+)` \|(.*)$", bible_text, re.MULTILINE)
                }
                self.assertEqual(set(rows), set(manifest["cast"]))
                for cast_id, entry in manifest["cast"].items():
                    cells = [cell.strip() for cell in rows[cast_id].split("|")]
                    self.assertEqual(cells[0], entry["name"])
                    gender_cell = next(cell for cell in cells if re.match(r"^(Female|Male)\b", cell))
                    bible_gender = gender_cell.split()[0].lower()
                    role_words = re.findall(r"\b(female|male)\b", entry["role"].lower())
                    self.assertEqual(role_words, [bible_gender], f"{cast_id} role {entry['role']!r}")
                    self.assertIn(re.search(r"(\d+)", gender_cell).group(1), entry["visual_dna"])

                slots = {slot["slot_key"]: slot for group in manifest["batches"].values() for slot in group}
                for key in slots:
                    self.assertRegex(key, slot_grammar)
                    self.assertLessEqual(len(key), 64)
                sheets = {key for key in slots if key.startswith(f"b{number}-cast-master-sheet")}
                portraits = {key for key in slots if key.startswith(f"b{number}-cast-") and key not in sheets}
                self.assertEqual(portraits, {f"b{number}-{cast_id}" for cast_id in manifest["cast"]})
                for key in portraits:
                    self.assertEqual(slots[key]["cast_refs"], [key.removeprefix(f"b{number}-")])
                on_sheets = [ref for key in sheets for ref in slots[key]["cast_refs"]]
                self.assertEqual(sorted(on_sheets), sorted(manifest["cast"]))
                for key in sheets:
                    self.assertIn(f"`{key}`", bible_text)
                cover = slots[f"b{number}-cover-book-{number}"]
                self.assertEqual(cover["width"] * 7, cover["height"] * 5)
                self.assertEqual(cover["cast_refs"], [])
                shared = [key for key in slots if key not in sheets | portraits | {f"b{number}-cover-book-{number}"}]
                self.assertTrue(shared)
                for key in shared:
                    self.assertEqual(slots[key]["cast_refs"], [], key)

    def test_duplicate_slot_key_fails_validation(self) -> None:
        broken = copy.deepcopy(self.manifest)
        dup = copy.deepcopy(broken["batches"]["batch_0_anchor"][0])
        broken["batches"]["batch_b_unit_01_scenes"].append(dup)

        errors = manifest_loader.validate_manifest(broken)
        self.assertTrue(any("duplicate" in err.lower() and "b1-cast-master-sheet" in err for err in errors), errors)

    def test_missing_cast_ref_fails_validation(self) -> None:
        broken = copy.deepcopy(self.manifest)
        broken["batches"]["batch_b_unit_01_scenes"][0]["cast_refs"] = ["cast-unknown-person"]

        errors = manifest_loader.validate_manifest(broken)
        self.assertTrue(any("cast-unknown-person" in err for err in errors), errors)

    def test_tiny_dimensions_and_invalid_status_fail_validation(self) -> None:
        broken = copy.deepcopy(self.manifest)
        slot = broken["batches"]["batch_a_cast_and_occupations"][0]
        slot["width"] = 128
        slot["height"] = 64
        slot["max_kb"] = 10
        slot["status"] = "draft"

        errors = manifest_loader.validate_manifest(broken)
        joined = "\n".join(errors).lower()
        self.assertIn("width", joined)
        self.assertIn("height", joined)
        self.assertIn("max_kb", joined)
        self.assertIn("status", joined)

    def test_positive_text_requests_fail_validation_while_negations_pass(self) -> None:
        positive_bad_prompts = [
            "Two students waving with speech bubbles above their heads",
            "Classroom wall poster with Hangul letters and numbers",
            "Campus signpost reading Welcome in Korean text",
            "Friendly greeting with caption at the bottom",
            "Shop banner with 안녕하세요 written clearly",
        ]
        for bad_prompt in positive_bad_prompts:
            broken = copy.deepcopy(self.manifest)
            broken["batches"]["batch_b_unit_01_scenes"][0]["prompt"] = bad_prompt
            errors = manifest_loader.validate_manifest(broken)
            self.assertTrue(
                errors,
                f"Expected text-in-image guard to reject prompt: {bad_prompt!r}",
            )

        safe_prompt = (
            "Two students chatting beside a blank wooden signpost and a blank poster, "
            "with no text, zero letters, and without speech bubbles."
        )
        valid = copy.deepcopy(self.manifest)
        valid["batches"]["batch_b_unit_01_scenes"][0]["prompt"] = safe_prompt
        self.assertEqual(manifest_loader.validate_manifest(valid), [])

    def test_compose_prompt_includes_style_bible_cast_dna_and_zero_text_guard(self) -> None:
        slot = next(
            s
            for s in self.manifest["batches"]["batch_b_unit_01_scenes"]
            if s["slot_key"] == "b1-u01-music-room"
        )
        composed = manifest_loader.compose_prompt(self.manifest, self.style_bible_text, slot)

        self.assertIn("2.5D", composed)
        self.assertIn("#FFFDF9", composed)
        for cast_id in slot["cast_refs"]:
            cast_entry = self.manifest["cast"][cast_id]
            self.assertIn(cast_entry["visual_dna"], composed)
        self.assertIn("NO text", composed)
        self.assertIn("NO Hangul", composed)
        self.assertIn("NO speech bubbles", composed)


class ImagePipelineTests(unittest.TestCase):
    def test_normalize_to_webp_passes_art_check(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            raw_rgba = tmp_dir / "raw_rgba.png"
            raw_rgb = tmp_dir / "raw_rgb.png"

            rgba_img = Image.new("RGBA", (900, 600), (243, 146, 71, 200))
            rgba_img.save(raw_rgba)

            rgb_img = Image.new("RGB", (800, 800), (88, 184, 180))
            rgb_img.save(raw_rgb)

            opaque_out = tmp_dir / "b1-test-opaque.webp"
            alpha_out = tmp_dir / "b1-test-alpha.webp"

            generate_batch.normalize_to_webp(raw_rgba, opaque_out, 640, 480, max_kb=110, transparent=False)
            generate_batch.normalize_to_webp(raw_rgba, alpha_out, 512, 512, max_kb=90, transparent=True)
            generate_batch.normalize_to_webp(raw_rgb, tmp_dir / "b1-test-rgb.webp", 512, 512, max_kb=90, transparent=False)

            art_manifest = manifest_loader.build_art_check_manifest(
                [
                    {"slot_key": "b1-test-opaque", "width": 640, "height": 480, "max_kb": 110, "transparent": False},
                    {"slot_key": "b1-test-alpha", "width": 512, "height": 512, "max_kb": 90, "transparent": True},
                    {"slot_key": "b1-test-rgb", "width": 512, "height": 512, "max_kb": 90, "transparent": False},
                ]
            )
            (tmp_dir / "manifest.json").write_text(json.dumps(art_manifest, indent=2), encoding="utf-8")

            checked_manifest, errors = check_art.check(tmp_dir)
            self.assertEqual(len(checked_manifest), 3)
            self.assertEqual(errors, [], f"check_art reported errors: {errors}")

    def test_build_contact_sheet_creates_readable_png(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            slots = [
                {"slot_key": "b1-card-one", "width": 512, "height": 512, "max_kb": 90, "transparent": False},
                {"slot_key": "b1-card-two", "width": 640, "height": 480, "max_kb": 110, "transparent": False},
            ]
            for idx, slot in enumerate(slots):
                color = (243, 146, 71) if idx == 0 else (88, 184, 180)
                img = Image.new("RGB", (slot["width"], slot["height"]), color)
                img.save(tmp_dir / f"{slot['slot_key']}.webp", format="WEBP", quality=84)

            art_manifest = manifest_loader.build_art_check_manifest(slots)
            sheet_path = tmp_dir / "contact-sheet.png"
            build_contact_sheet.build_contact_sheet(tmp_dir, art_manifest, sheet_path, columns=2)

            self.assertTrue(sheet_path.exists())
            self.assertGreater(sheet_path.stat().st_size, 0)
            with Image.open(sheet_path) as sheet_img:
                self.assertEqual(sheet_img.format, "PNG")
                self.assertGreater(sheet_img.width, 400)
                self.assertGreater(sheet_img.height, 200)

    def test_generate_batch_dry_run_creates_prompts_and_manifest(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "batch_a"
            proc = subprocess.run(
                [
                    sys.executable,
                    str(TOOL_DIR / "generate_batch.py"),
                    "--manifest",
                    str(MANIFEST_PATH),
                    "--batch",
                    "batch_a_cast_and_occupations",
                    "--out",
                    str(out_dir),
                    "--backend",
                    "dry-run",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, f"stderr:\n{proc.stderr}\nstdout:\n{proc.stdout}")

            prompts_file = out_dir / "prompts.json"
            manifest_file = out_dir / "manifest.json"
            self.assertTrue(prompts_file.exists())
            self.assertTrue(manifest_file.exists())

            prompts_data = json.loads(prompts_file.read_text(encoding="utf-8"))
            art_manifest = json.loads(manifest_file.read_text(encoding="utf-8"))

            self.assertEqual(prompts_data["batch_id"], "batch_a_cast_and_occupations")
            self.assertEqual(len(prompts_data["slots"]), 22)
            self.assertEqual(len(art_manifest), 22)
            self.assertIn("b1-cast-huong.webp", art_manifest)
            self.assertIn("b1-occ-student.webp", art_manifest)
            self.assertIn("codex_prompt", prompts_data)
            self.assertIn("b1-cast-huong.png", prompts_data["codex_prompt"])

    def test_normalize_to_webp_raises_when_max_kb_impossible(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            noisy_path = tmp_dir / "noisy.png"
            raw_bytes = os.urandom(512 * 512 * 3)
            Image.frombytes("RGB", (512, 512), raw_bytes).save(noisy_path)

            with self.assertRaises(ValueError):
                generate_batch.normalize_to_webp(
                    noisy_path,
                    tmp_dir / "out.webp",
                    512,
                    512,
                    max_kb=1,
                    transparent=False,
                )

    def test_postprocess_only_normalizes_checks_and_builds_contact_sheet(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "anchor"
            raw_dir = out_dir / "raw"
            raw_dir.mkdir(parents=True)
            Image.new("RGBA", (1600, 1100), (255, 253, 249, 255)).save(raw_dir / "b1-cast-master-sheet.png")

            proc = subprocess.run(
                [
                    sys.executable,
                    str(TOOL_DIR / "generate_batch.py"),
                    "--manifest",
                    str(MANIFEST_PATH),
                    "--batch",
                    "batch_0_anchor",
                    "--out",
                    str(out_dir),
                    "--postprocess-only",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc.returncode, 0, f"stderr:\n{proc.stderr}\nstdout:\n{proc.stdout}")
            self.assertTrue((out_dir / "b1-cast-master-sheet.webp").exists())
            self.assertTrue((out_dir / "contact-sheet.png").exists())
            self.assertTrue((out_dir / "manifest.json").exists())

    def test_run_codex_batch_pipes_prompt_via_stdin_and_attaches_refs(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            work_dir = Path(tmp) / "run"
            ref_img = Path(tmp) / "master.webp"
            ref_img.write_bytes(b"fake")

            with mock.patch.object(generate_batch.subprocess, "run") as mock_run:
                mock_run.return_value = subprocess.CompletedProcess(args=[], returncode=0)
                generate_batch.run_codex_batch(
                    "PROMPT_BODY",
                    work_dir,
                    ref_images=[ref_img],
                    model="gpt-5.4",
                )

            mock_run.assert_called_once()
            args, kwargs = mock_run.call_args
            cmd = args[0]
            self.assertIn("exec", cmd)
            self.assertIn("--enable", cmd)
            self.assertIn("image_generation", cmd)
            self.assertIn("-s", cmd)
            self.assertIn("workspace-write", cmd)
            self.assertIn("--skip-git-repo-check", cmd)
            self.assertIn("-i", cmd)
            self.assertIn(str(ref_img.resolve()), cmd)
            self.assertIn("-m", cmd)
            self.assertIn("gpt-5.4", cmd)
            self.assertEqual(cmd[-1], "-")
            self.assertEqual(kwargs["input"], "PROMPT_BODY")
            self.assertTrue(kwargs["text"])

    def test_oxford_comma_negation_allowed_and_positive_logos_rejected(self) -> None:
        self.assertEqual(
            manifest_loader.has_forbidden_text_request("Warm classroom desk, no text, letters, or numbers."),
            [],
        )
        self.assertTrue(
            manifest_loader.has_forbidden_text_request("Coffee shop storefront with bright logos and price tags.")
        )

    def test_only_preserves_existing_manifest_entries_during_partial_regeneration(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            out_dir = Path(tmp) / "batch-b"
            raw_dir = out_dir / "raw"
            raw_dir.mkdir(parents=True)
            for key, size in (
                ("b1-u01-music-room", (800, 500)),
                ("b1-u01-campus-trio", (800, 500)),
            ):
                Image.new("RGB", size, (255, 253, 249)).save(raw_dir / f"{key}.png")

            proc_first = subprocess.run(
                [
                    sys.executable,
                    str(TOOL_DIR / "generate_batch.py"),
                    "--manifest",
                    str(MANIFEST_PATH),
                    "--batch",
                    "batch_b_unit_01_scenes",
                    "--only",
                    "b1-u01-music-room,b1-u01-campus-trio",
                    "--out",
                    str(out_dir),
                    "--postprocess-only",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc_first.returncode, 0, proc_first.stderr)

            proc_regen = subprocess.run(
                [
                    sys.executable,
                    str(TOOL_DIR / "generate_batch.py"),
                    "--manifest",
                    str(MANIFEST_PATH),
                    "--batch",
                    "batch_b_unit_01_scenes",
                    "--only",
                    "b1-u01-music-room",
                    "--out",
                    str(out_dir),
                    "--postprocess-only",
                ],
                capture_output=True,
                text=True,
                check=False,
            )
            self.assertEqual(proc_regen.returncode, 0, proc_regen.stderr)
            merged = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
            self.assertIn("b1-u01-music-room.webp", merged)
            self.assertIn("b1-u01-campus-trio.webp", merged)


if __name__ == "__main__":
    unittest.main()

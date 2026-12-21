"""Check an illustration folder against its manifest.json (docs/runbooks/art-check.md).

Usage: python tools/art-check/check_art.py <folder> [--sheet out.png]
"""
import json
import sys
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw

CARDS = ("#F1F6EF", "#1A2320")
VISIBLE = 8          # alpha at or below this reads as empty
CLEAR_TOLERANCE = 0.005
MIN_PAIR_OVERLAP = 0.7


def mask(image):
    return image.getchannel("A").point(lambda a: 255 if a > VISIBLE else 0)


def coverage(binary):
    return binary.histogram()[255] / (binary.width * binary.height)


def check(folder):
    manifest = json.loads((folder / "manifest.json").read_text(encoding="utf-8"))
    errors = [f"{p.name}: not listed in manifest.json" for p in folder.glob("*.webp") if p.name not in manifest]
    for name, spec in manifest.items():
        path = folder / name
        if not path.exists():
            errors.append(f"{name}: file missing")
            continue
        image = Image.open(path)
        width, height = image.size
        if image.size != (spec["width"], spec["height"]):
            errors.append(f"{name}: size {image.size}")
        if path.stat().st_size > spec["maxKb"] * 1024:
            errors.append(f"{name}: {path.stat().st_size / 1024:.1f} KB > {spec['maxKb']} KB")
        if ("A" in image.getbands()) != spec["transparent"]:
            errors.append(f"{name}: alpha channel does not match transparent={spec['transparent']}")
            continue
        if not spec["transparent"]:
            continue
        painted = mask(image)
        for x0, y0, x1, y1 in spec.get("clear", []):
            zone = painted.crop((round(x0 * width), round(y0 * height), round(x1 * width), round(y1 * height)))
            if coverage(zone) > CLEAR_TOLERANCE:
                errors.append(f"{name}: zone {[x0, y0, x1, y1]} is {coverage(zone):.1%} painted")
        if "maxCoverage" in spec and coverage(painted) > spec["maxCoverage"]:
            errors.append(f"{name}: covers {coverage(painted):.1%} > {spec['maxCoverage']:.0%} (background wash?)")
        if "pairOf" in spec:
            other = mask(Image.open(folder / spec["pairOf"]))
            both = ImageChops.darker(painted, other)
            either = ImageChops.lighter(painted, other)
            overlap = coverage(both) / coverage(either)
            if overlap < MIN_PAIR_OVERLAP:
                errors.append(f"{name}: only {overlap:.0%} silhouette overlap with {spec['pairOf']}")
    return manifest, errors


def sheet(folder, manifest, out):
    """Each image on the light and the dark card colour, for the checks only eyes can do."""
    cell, label = 420, 18
    canvas = Image.new("RGB", (cell * 2, (cell * 2 // 3 + label) * len(manifest)), "white")
    draw = ImageDraw.Draw(canvas)
    for row, name in enumerate(manifest):
        top = row * (cell * 2 // 3 + label)
        draw.text((4, top + 3), name, fill="black")
        image = Image.open(folder / name).convert("RGBA")
        image.thumbnail((cell, cell * 2 // 3))
        for column, colour in enumerate(CARDS):
            card = Image.new("RGBA", (cell, cell * 2 // 3), colour)
            card.alpha_composite(image, ((cell - image.width) // 2, (card.height - image.height) // 2))
            canvas.paste(card.convert("RGB"), (column * cell, top + label))
    Path(out).parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out)


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    manifest, errors = check(folder)
    if "--sheet" in sys.argv:
        sheet(folder, manifest, sys.argv[sys.argv.index("--sheet") + 1])
    print("\n".join(errors) or f"OK: {len(manifest)} images")
    sys.exit(1 if errors else 0)

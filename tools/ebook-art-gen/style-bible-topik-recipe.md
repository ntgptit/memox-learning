# MemoX Style Bible: TOPIK II 합격 레시피 (`topik/topik-2-recipe`)

`WBS-EBK-TR-PREP-04`. This book does **not** reuse the warm clay 2.5D medium of the Korean General books. The print uses clean black ink line art with grey wash for listening pictures, and a charcoal and terracotta cover with fine white kitchen-tool line drawings. The app art follows that: an exam-paper ink drawing, warm grey wash, and one muted level accent. Manifest: [`manifests/topik-2-recipe.yaml`](manifests/topik-2-recipe.yaml). Design analysis of the print (outside git): `scratch/ebook-topik-recipe/design-analysis.md` §5.

## Core Style Lock

<!-- STYLE_LOCK_START -->
Clean editorial ink illustration in the manner of a modern Korean exam-preparation workbook. Confident black ink contour drawing with even, fine line weight, filled with soft flat warm-grey wash tones (#D9D6D2, #B9B4AE, #8C8682) and at most one muted accent colour used sparingly on a single garment or prop: indigo slate (#5B5A7F), plum (#7A5468), sage olive (#7C8A5C) or rose clay (#A9746A). Realistic adult proportions, calm everyday poses, objects drawn clearly and recognisably so a learner can tell them apart at a glance. Flat even lighting with only light grey cast shadows, plain white or warm off-white (#FBFAF8) ground. Korean adults with natural East Asian features and distinct individual faces; nobody looks childlike. Zero 3D clay, zero vinyl or plastic sheen, zero photorealism, zero anime eyes, zero heavy gradients, zero saturated colour fields.
<!-- STYLE_LOCK_END -->

## Why this medium

| Print evidence | App rule |
|---|---|
| Listening option pictures (pp. 43–48, 140): black ink contour, grey tone, real proportions, framed 4:3 | Scenes are 4:3 ink + grey wash, full-frame (the app draws the thin frame and the ①–④ marker) |
| Cover (p. 1): charcoal `#363C40`, terracotta `#C18A77`, fine white line drawings of pans, pots, whisk, steamer | Cover is a charcoal field with white line kitchen tools and a terracotta band, no people, upper third empty for the app title |
| Pages are white with colour only in labels | Art stays mostly grey: colour only on the two cast outfits and at most one prop in the level accent |

## Palette

Print colours measured from the scans (design analysis §1), not app tokens.

| Role | Hex | Use in art |
|---|---|---|
| Ink | `#1F1F22` | Contours |
| Wash light / mid / dark | `#D9D6D2` / `#B9B4AE` / `#8C8682` | Tones, shadows |
| Ground | `#FBFAF8` | Background, negative space |
| 3급 accent (indigo slate) | `#5B5A7F` | One garment or prop in 3급 scenes |
| 4급 accent (plum) | `#7A5468` | Same, 4급 |
| 5급 accent (sage olive) | `#7C8A5C` | Same, 5급 |
| 6급 accent (rose clay) | `#A9746A` | Same, 6급 |
| Cover charcoal / terracotta | `#363C40` / `#C18A77` | Cover only |

## Cast Table

TOPIK listening scripts name speakers only as 남자 and 여자, and the print draws a different person in every picture. The app keeps two recurring figures so a conversation's pictures show the same pair; other people are unnamed and drawn per slot.

| Cast ID | Gender · Age | Distinct facial anatomy | Hair & glasses | Signature outfit |
|---|---|---|---|---|
| `cast-man` | Male · 30 · office worker | Long oval face, narrow double-lid eyes, straight nose with a medium bridge, short straight brows | Short black hair with a side part; thin rectangular glasses | Indigo slate (`#5B5A7F`) knit sweater over a white collar, grey trousers |
| `cast-woman` | Female · 28 · office worker | Round-oval face with soft cheekbones, monolid eyes, small rounded nose, full lips | Shoulder-length black bob tucked behind one ear; no glasses | Off-white blouse, rose clay (`#A9746A`) cardigan, dark skirt |

Every `visual_dna` says "adult proportions, never childlike". Unnamed people never wear a cast outfit.

## Slots

- Prefix `tr-`. Scenes `tr-c<chapter>-<scene>`, mock exams `tr-mock<level>-<scene>`, shared `tr-shared-*`.
- Scenes 1024 × 768 (4:3), full-frame, no inset frame; the app draws the option frame.
- Cover `tr-cover-book` 600 × 840 (5:7), no people.
- Charts, tables, notices, posters and any realia with writing are built by the app from data (TR-G3), never baked into art.

## Check after every batch

`art-check` only measures size, weight and transparency. Open every image and check:

1. Ink contour + grey wash; no clay, gloss or 3D shading.
2. Colour only on the cast outfits and at most one prop in the chapter's level accent; everything else stays grey.
3. Gender and age match the script; adults never look childlike.
4. The object the question turns on (shoes, chair, camera…) is clear and whole.
5. No letters, digits, logos or UI glyphs; signs and screens are blank.

Regenerate a slot that fails; keep the old file aside (`<batch>-rN/`).

## App kit decisions (PLT-03, 2026-12-18)

These apply to the app kit (`packages/ebook-templates/src/series/topik/`, with the palette in `src/volumes/topik/topik-2-recipe/styles/palette.css`), not to generated art.

- **명조 (serif) font.** The repo ships no Korean serif webfont, and adding one is a bundle decision outside the pilot. The kit sets `--tr-serif` to a system serif stack (Noto Serif KR, Nanum Myeongjo, AppleMyungjo, Batang, then generic serif) for the recipe card, example frame and text options, the parts the print sets in 명조. Headings and UI stay in the app sans.
- **6급 colours.** Measured from print p239/p240: dark `#705859`, band `#D7BEB9`. The app cannot show them yet: a fourth `chapterAccent` value is a schema change (TR-G11, blocked). The kit keeps three accents until TR-G11 lands.
- **Chart palette (round 2, lead decision 2026-12-18, option A).** The print draws charts in greys and tells series apart by lightness, solid or dashed lines, point markers and outlines. The thresholds of `tests/chart-palette.test.ts` stay as they are. Measured limits: greys with 3:1 on the paper span Oklab L 0–0.667 in light mode (#000–#949494, at most 7 levels 0.1 apart) and L 0.507–1 in dark mode (#656565–#fff, at most 5 levels). Every pair involving a neutral must differ in L by 0.1, and the coloured series must also sit 0.1 away from every grey, so only 4 greys fit in both modes, not the 5 the lead allowed. The kit uses greys for series 1–4 and muted hues for 5–8, the same for all three chapter accents (the accent overrides were dropped): light `#171719 #929295 #57575a #747477 #622207 #19440f #083d69 #57214d`; dark `#f5f5f8 #919194 #b1b1b4 #d2d2d5 #a3593f #4f7e45 #217b98 #955788`. The kit sets `chartStyle: 'print'`, so the core draws bar and slice outlines in `--eb-chart-edge`, line dashes and point shapes per series, the unit on the value axis, the legend beside bars or under lines, and pie labels beside each slice with leader lines (the legend becomes screen-reader text unless translations exist).
- **Chart size.** Charts are not clamped by CSS: the core lays out at the frame width (`useFitWidth`), so the SVG maps 1:1 to the screen (CTM 1) and text stays 12 px or larger at 360 px. Option charts use `--eb-chart-option-svg-max-height`, which the kit sets to `none`. Axis domains come from the data (`axis`), e.g. 0–100 for tr.129 and 0–120 for tr.131 2①.
- **Native `<table>` and `<button>`.** The cue table (`RankingTable`) is a native `<table>`: neither the core primitives nor `host.controls` offer a table, and the print needs merged label cells (`rowSpan`). The vocabulary chip is a native `<button>`: `host.controls.Button` is an action button with its own padding, height and centred label, while the chip is a full-width list row with left-aligned text, the same as every other kit's `VocabChip`.
- **Hairlines.** `1px` borders in `recipe.css` are hairlines, not spacing; every other size in the kit CSS uses `--spacing` or `--text-*`.
- **Print colours used by the kit:** section box `#735d65`, chapter triangle `#3e385f`, opener band `#b3bbc8`, recipe pot `#bcbdb8`, recipe text `#7a7a7a` (app uses `#3f3f44` for 4.5:1 contrast), question number `#6e6c7d`.

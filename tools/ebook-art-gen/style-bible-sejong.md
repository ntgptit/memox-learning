# MemoX Style Bible: King Sejong Institute Korean (`series/sejong`)

`WBS-SJ-FND-02`. Unified visual language and 7-character recurring Cast Table for **바로 배워 바로 쓰는 세종학당 한국어** (`sejong/1` first, reused across `sejong/2`–`sejong/4b`). Manifest: [`manifests/sejong-1.yaml`](manifests/sejong-1.yaml).

## Core Style Lock

<!-- STYLE_LOCK_START -->
Modern warm flat-vector editorial storybook illustration for an adult Korean language textbook, featuring clean thin even dark-charcoal outlines (#3C3D40), soft warm pastel fills, minimal gentle shading, rounded friendly shapes, and clean uncluttered studio or campus backgrounds harmonized with warm ivory paper (#FFFDF9). Palette anchored to Sejong Tangerine Orange (#F9A13F), Royal Plum Purple (#774E86), Coral Red (#F0594E), Soft Peach (#FFEFDB), and Mint Teal (#5DC2B2). CRITICAL FACIAL DIVERSITY RULE: keep the flat-vector line weight and pastel warmth unified while giving every character unmistakably distinct face shape, skin tone, hair silhouette, age (21 to 28 years old), and signature outfit — NEVER clone faces across characters. Zero photorealism, zero 3D plastic speculars, zero anime exaggeration.
<!-- STYLE_LOCK_END -->

## Mandatory Rules (EB8 & EB15)

- **Zero text in artwork:** all signs, chalkboards, notebooks, folders, monitors, clocks, and posters inside scenes stay completely blank (clocks show tick marks only, zero numerals). National flags are rendered via `flagCode` / SVG overlays, never painted into images.
- **Anti-spoiler `alt` & framing:** distractor images (such as Unit 1 reading p.31 options 1–4) share identical room framing, lighting, and figure scale so no option visually stands out; `alt` describes observable posture/action only.
- **Re-illustrated from scratch:** photographs from the printed book (such as polaroid group selfies) are re-illustrated in the same flat-vector editorial style.

## 7-Character Cast Table (`sj1-cast-*`)

Verified directly against all 280 rendered pages of `sejong/1` (2026-12-26).

| Cast ID | Name | Gender · Age · Role | Distinct visual DNA | Signature outfit |
|---|---|---|---|---|
| `cast-truong` | Truong (`쯔엉`) | Male · 21 · Vietnamese university student | Natural young Vietnamese look: oval face with gently full cheeks, clear rounded chin separate from a normal-width neck, light warm-tan skin (about `#F0C49A`), dark-brown eyes with a fine double-eyelid crease and visible whites, low soft nose with a small rounded tip, straight jet-black hair in a short student cut brushed lightly up and to the side. Never dot eyes, blocky brows, spiky hair, a chinless face, orange skin, or a pale Korean-idol look | Purple hooded sweatshirt (`#774E86`), dark navy trousers, grey sneakers, backpack with yellow straps |
| `cast-natasha` | Natasha (`나타샤`) | Female · 21 · Russian university student | Fair rosy skin, blue eyes, long straight golden-blonde hair with blunt bangs | Coral-pink long-sleeve top with white neckline trim, blue flared jeans, black flats, blue backpack |
| `cast-lisa` | Lisa (`리사`) | Female · 27 · American English teacher | Deep warm dark-brown skin, warm bright smile, black hair styled in a neat high top bun, small gold hoop earrings | Magenta-pink short-sleeve polo top, black trousers, pink tote or backpack |
| `cast-jihoon` | Jihoon (`지훈`) | Male · 24 · Korean student / teacher | Fair warm-beige skin, calm narrow eyes, short dark-brown hair swept neatly upward | Taupe-brown short-sleeve polo shirt with rolled cuffs, turquoise trousers, white sneakers |
| `cast-gayoung` | Gayoung (`가영`) | Female · 23 · Korean student | Soft oval face, round thin dark glasses, long chestnut-brown hair in a low ponytail | Warm yellow blouse with small orange polka dots, navy skirt, black low heels |
| `cast-jiyeon` | Jiyeon (`지연`) | Female · 23 · Korean student | Heart-shaped face, cheerful smile, shoulder-length orange-red bob hair with airy bangs | Soft pink short-sleeve tee, long medium-blue skirt, black flats |
| `cast-xiaoyu` | Xiaoyu (`샤오위`) | Female · 23 · Chinese student | Oval face, gentle expression, shoulder-length straight black hair parted to the side | Slate-blue open jacket over teal inner shirt, dark trousers |

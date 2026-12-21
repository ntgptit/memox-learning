# MemoX Style Bible: Book 3 supplement (`korean-general/book-3`)

`WBS-EBK-VOL3-04`. Book 3 (Trung cấp 3) keeps the medium, lighting and zero-text rules of the Book 1 bible ([`style-bible.md`](style-bible.md)). It changes only the palette (the three print colour clusters) and adds its own recurring cast. Manifest: [`manifests/korean-general-book-3.yaml`](manifests/korean-general-book-3.yaml).

## Core Style Lock

<!-- STYLE_LOCK_START -->
Warm editorial 2.5D soft matte-vinyl and clay-painted storybook illustration for a modern intermediate language textbook. Soft tactile shading, subtle ambient occlusion, and a consistent warm daylight key light from top-left (45 degrees) with gentle ivory bounce fill. Set on or harmonized with a warm ivory paper surface (#FFFDF9). Balanced palette anchored to Blossom Pink (#F04878), Fresh Leaf Green (#84CC54), Marigold Orange (#F09C18), Warm Charcoal (#2B2623), and Soft Cream (#FFFDF9), used as gentle accents on clothing and props rather than flat colour fields. CRITICAL FACIAL DIVERSITY RULE: keep only the clay-vinyl shading medium unified — NEVER share or clone facial anatomy across characters; give every character unmistakably distinct face shape, eye shape, nose width and bridge, eyebrow shape, lip proportions, skin undertone, and authentic adult age (21 to 38 years old). Zero photorealism, zero glossy plastic speculars, zero flat clip-art, zero anime sharp black ink outlines.
<!-- STYLE_LOCK_END -->

## What stays from the Book 1 bible

- Medium, lighting, backdrop, disallowed aesthetics and the mandatory negative prompt (`manifest_loader.MANDATORY_NEGATIVE_PROMPT`).
- All signs, screens, posters, menus, receipts, forms and book covers inside a scene stay **blank**. Book 3 realia (web boards, e-mails, flyers, menus, receipts, bank forms, job posts, diaries, movie cards) are drawn by the reader in HTML (`artifact-card` variants, `content-schema.md` §3.1), never baked into art.
- Book 3 photographs are re-rendered as clay scenes. Never trace a photo, never a real face, logo, banknote or poster.

## Book 3 palette harmony

| Role | Name | Hex | Usage |
|---|---|---|---|
| Cluster 1 (Units 01–05) | Blossom Pink | `#F04878` | Knitwear, scarves, mugs, flowers, stationery accents |
| Cluster 2 (Units 06–10) | Fresh Leaf Green | `#84CC54` | Shirts, plants, park foliage, notebooks |
| Cluster 3 (Units 11–15) | Marigold Orange | `#F09C18` | Jackets, evening light, cushions, props |
| Ink & Structure | Warm Charcoal | `#2B2623` | Hair, eyewear rims, trousers, grounded shadows |
| Paper Surface | Soft Cream | `#FFFDF9` | Studio backdrop, wall highlights, negative space |

## Reuse of Book 1–2 art

A Book 1 or Book 2 slot is reused only when the gender, age band and context of the image match the sentence it sits next to (check the page, not the key name). `b1-cast-*` people keep their Book 1 names and are never reused for a differently named Book 3 person. Book 3 text that names a recurring person uses the cast below; unnamed people use `b3-uNN-*` scenes. Every reuse is logged per unit (`reuse-log.md`, outside git).

## 8-Character Cast Table

Names and genders are fixed so reused portraits can be checked against the text. Slot keys are `b3-cast-<name>`.

| Cast ID | Name | Gender · Age · Role | Distinct facial anatomy | Hair & glasses | Signature outfit |
|---|---|---|---|---|---|
| `cast-thu` | Thu | Female · 22 · Vietnamese exchange student at a Korean university | Young adult (never childlike): soft oval face with gently rounded chin, large bright almond eyes with double lids, small straight nose, light freckles across the nose bridge, warm light-tan skin | Long straight black hair in a high ponytail with a few loose strands; no glasses | Blossom pink (`#F04878`) zip hoodie over a cream tee, canvas tote bag |
| `cast-khoa` | Khoa | Male · 24 · Vietnamese graduate student | Long rectangular face with high flat cheekbones, hooded calm eyes, straight medium nose, thin straight brows, small composed smile, medium olive skin | Short neat black hair with a clean side part; thin black rectangular glasses | Fresh leaf green (`#84CC54`) knit polo with rolled sleeves, charcoal chinos |
| `cast-mai` | Mai | Female · 29 · Vietnamese office worker in Seoul | Defined heart face with pointed chin, expressive upturned eyes with soft liner look, slim nose with a small rounded tip, full lips, warm golden skin | Shoulder-length wavy dark brown hair with a side part; no glasses | Marigold orange (`#F09C18`) blazer over a cream blouse, slim lanyard without text |
| `cast-seoyeon` | Seoyeon | Female · 21 · Korean undergraduate, language-exchange partner | Young adult (never childlike): soft oval face with gentle defined cheekbones, wide-set monolid eyes, small straight nose, short straight brows, cheerful closed smile, fair rosy skin | Chin-length straight black bob parted in the centre, no bangs; round thin silver glasses | Cream cable cardigan with a blossom pink accent over a plain cream blouse |
| `cast-dohyun` | Dohyun | Male · 25 · Korean university club leader | Strong square face with wide jaw, bright crescent eye-smile, wide straight nose, thick arched brows, broad open grin, light warm-beige skin | Short spiky dark brown hair, shaved sides; no glasses | Fresh leaf green varsity jacket without lettering over a white tee |
| `cast-jaeho` | Jaeho | Male · 37 · Korean team lead at Mai's company | Long oval face with a slight stubble shadow, narrow focused monolid eyes, high nose bridge, low straight brows, polite reserved smile, medium beige skin | Short swept-back black hair with a few grey strands; dark tortoise-shell glasses | Charcoal suit, cream shirt, marigold orange tie |
| `cast-emma` | Emma | Female · 23 · Australian exchange student (international friend) | Long face with a narrow chin, deep-set light hazel eyes, longer straight nose, light freckled cheeks, wide friendly smile, fair skin with pink undertone | Wavy shoulder-length auburn hair; no glasses | Denim jacket over a blossom pink striped top without logos |
| `cast-wei` | Wei | Male · 23 · Chinese exchange student (international friend) | Young adult (never childlike): lean broad square face with a defined jawline, small calm eyes with single lids, broad low nose bridge, soft curved brows, gentle shy smile, light warm skin | Medium-length straight black hair with a centre part; black round glasses | Marigold orange crewneck sweater over a white collar, grey backpack |

Face references. `b3-cast-master-sheet` fixes the medium, palette and outfits. Generate every cast image with it as `--ref-image`, including a single regenerated portrait; without it a portrait drifts to a flat painterly medium. The sheet still shows Wei's earlier rounder face, because later tries at the sheet cut figures at the frame edge. For Wei, `b3-cast-wei` is the face reference: when a scene shows Wei, pass both the sheet and `b3-cast-wei` (MuseCloud takes up to three references).

## Check after every batch

`art-check` only measures size, weight and transparency. After each batch, open every image (not only the contact sheet) and compare it with the attributes its prompt requires:

1. Age band and gender of every person, against the Cast Table or the prompt. Adults never look childlike.
2. The main action happens: for example, the card touches the terminal.
3. Nothing important touches or crosses the frame edge, and there is no inset frame or border.
4. No letters, digits, logos or UI glyphs.
5. Unnamed people do not wear a cast member's signature outfit (for example Wei's orange crewneck with a white collar).

Regenerate a slot that fails any of these; keep the old file aside for comparison.

Cast `visual_dna` for adults says "adult proportions, never childlike" when the description has soft or round features.

## Cover

`b3-cover-book-3`, 600 × 840 (5:7), no people. The title "Trung cấp 3" and the level label are drawn by the app over the image, never in it; leave the upper third open.

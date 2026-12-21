# MemoX Style Bible: Book 5 supplement (`korean-general/book-5`)

`WBS-EBK-V456-04`. Book 5 (Cao cấp 5) keeps the medium, lighting and zero-text rules of the Book 1 bible ([`style-bible.md`](style-bible.md)) and the checks of the Book 3 supplement ([`style-bible-book-3.md`](style-bible-book-3.md)). It changes the palette (the three print colour clusters of Book 5) and adds a cast of role figures. Manifest: [`manifests/korean-general-book-5.yaml`](manifests/korean-general-book-5.yaml).

## Core Style Lock

<!-- STYLE_LOCK_START -->
Warm editorial 2.5D soft matte-vinyl and clay-painted storybook illustration for a modern advanced language textbook. Soft tactile shading, subtle ambient occlusion, and a consistent warm daylight key light from top-left (45 degrees) with gentle ivory bounce fill. Set on or harmonized with a warm ivory paper surface (#FFFDF9). Balanced palette anchored to Soft Lavender (#B38DCA) with deep violet accents (#733FA2), Aqua Teal (#8ED0D8) with steel-blue accents (#6DA9C5), Lime Green (#AFD45C) with olive accents (#93A925), Warm Charcoal (#2B2623), and Soft Cream (#FFFDF9), used as gentle accents on clothing and props rather than flat colour fields. CRITICAL FACIAL DIVERSITY RULE: keep only the clay-vinyl shading medium unified — NEVER share or clone facial anatomy across characters; give every character unmistakably distinct face shape, eye shape, nose width and bridge, eyebrow shape, lip proportions, skin undertone, and an authentic age that matches the role (young adults look like adults, never childlike; working adults in their thirties and forties have smooth adult faces; elders look their age with natural grey hair and gentle wrinkles). Korean and Vietnamese people have clearly East Asian or Southeast Asian features. Zero photorealism, zero glossy plastic speculars, zero flat clip-art, zero anime sharp black ink outlines.
<!-- STYLE_LOCK_END -->

## What stays from the Book 1 and Book 3 bibles

- Medium, lighting, backdrop, disallowed aesthetics and the mandatory negative prompt (`manifest_loader.MANDATORY_NEGATIVE_PROMPT`).
- Signs, screens, posters, newspapers, ads, slogans, invitations and book covers inside a scene stay **blank**. Realia (web boards, flyers, ad slogans, invitations, obituaries, syllabi, dictionary entries) are drawn by the reader in HTML (`artifact-card`), never baked into art. Charts are built from data, never drawn.
- Book 5 photographs are re-rendered as clay scenes. Never trace a photo, never a real face, logo, brand, banknote, film poster or newspaper masthead.
- Real people are never drawn: historical figures (Unit 06), politicians (Unit 12), actors and singers (Unit 10). Use a `bio-card` without a picture, or a neutral scene of objects or places (Book 5 registry, "Không dựng").
- Scenes are full-frame: they run off all four edges, with no cream diorama base, no white brush edge and no inset frame. Cast portraits and the cast sheets are the only studio-backdrop images.
- Unnamed people never wear a cast member's signature outfit.

## Book 5 palette harmony

Measured from the scans (Macro Audit Tập 5, §6; JPEG error about ±6 per channel). Print colours, not app tokens.

| Role | Name | Hex | Usage |
|---|---|---|---|
| Cluster 1 (Units 01–05) | Soft Lavender / Deep Violet | `#B38DCA` / `#733FA2` | Knitwear, scarves, flowers, stationery accents |
| Cluster 2 (Units 06–10) | Aqua Teal / Steel Blue | `#8ED0D8` / `#6DA9C5` | Shirts, sky, water, glass, tiles |
| Cluster 3 (Units 11–15) | Lime Green / Olive | `#AFD45C` / `#93A925` | Jackets, foliage, trail markers, cushions |
| Ink & Structure | Warm Charcoal | `#2B2623` | Hair, eyewear rims, trousers, grounded shadows |
| Paper Surface | Soft Cream | `#FFFDF9` | Studio backdrop, wall highlights, negative space |

## Reuse of Book 1–4 art

A slot from another book is reused only when the gender, age band and context of the image match the sentence it sits next to (check the page, not the key name). `b1-cast-*`, `b3-cast-*` and `b4-cast-*` people keep their own names and are never reused for a Book 5 person. Every reuse is logged (`reuse-log.md`, outside git): the shared batch in `scratch/ebook-book5/art/reuse-log.md`, unit scenes in `<unit>/reuse-log.md`.

## 9-Character Cast Table (role figures)

Book 5 has no recurring named cast (Book 5 registry, "Nhân vật"): its people are adults by role who change from unit to unit, and the one-off names printed in drills are drawn per unit. The cast below gives each recurring role one fixed person so the same student, office worker or elder looks the same across units. The name is an internal label for checking art (alt text and reuse logs), never shown as the person's name in a chapter. Use a role portrait next to text that names someone only when gender, age band and role match the page; otherwise draw a `b5-uNN-*` scene. Slot keys are `b5-<cast id>` (the keys of the Book 5 registry, with `b5-cast-elder` split by gender).

| Cast ID | Name | Gender · Age · Role | Units | Distinct facial anatomy | Hair & glasses | Signature outfit |
|---|---|---|---|---|---|---|
| `cast-student-f` | Lan | Female · 22 · Vietnamese student in Korea | U01, U07, U15 | Oval face with high rounded cheekbones, bright almond double-lid eyes, small straight nose, warm light-tan skin | Long straight black hair in a low ponytail; no glasses | Soft lavender (`#B38DCA`) cardigan over a white tee |
| `cast-student-m` | Seojun | Male · 23 · Korean university student | U01, U09, U15 | Lean long face with a defined jaw, monolid eyes, narrow straight nose, straight brows, fair skin | Short black hair with a soft fringe swept aside; no glasses | Aqua teal (`#8ED0D8`) hoodie with a grey backpack |
| `cast-volunteer` | Hyunwoo | Male · 26 · Korean volunteer | U04 | Square face with a broad open grin, crescent eyes, wide straight nose, thick brows, sun-warmed beige skin | Short spiky black hair; no glasses | Lime green (`#AFD45C`) volunteer vest without lettering over a white tee, cotton work gloves |
| `cast-office-f` | Eunji | Female · 33 · Korean office worker and presenter | U03, U11, U13 | Heart-shaped face, gentle double-lid eyes, slim nose with a rounded tip, smooth adult skin, light beige undertone | Shoulder-length straight black hair with a centre part; thin silver rectangular glasses | Deep violet (`#733FA2`) blazer over a cream blouse |
| `cast-office-m` | Taeho | Male · 36 · Korean office worker | U08, U12, U13 | Wide rectangular face with a faint stubble shadow, narrow monolid eyes, high nose bridge, low straight brows, medium beige skin | Short black side-parted hair; no glasses | Charcoal suit, light-blue shirt, olive (`#93A925`) tie |
| `cast-reporter` | Sora | Female · 35 · Korean TV reporter and host | U05, U14 | Long oval face with a pointed chin, narrow dark-brown double-lid eyes, clearly Korean features, straight nose, defined lips, smooth adult skin, fair warm undertone | Chin-length dark-brown bob tucked behind the ears; no glasses | Steel blue (`#6DA9C5`) jacket over a white top, a plain handheld microphone without markings |
| `cast-counselor` | Mihee | Female · 45 · Korean academic counsellor | U15 (p278) | Round-oval face with soft cheeks and fine smile lines only, kind hooded eyes, rounded nose, light beige skin | Wavy shoulder-length brown hair; thin brown-rimmed glasses | Lime green (`#AFD45C`) knit top with a cream cardigan |
| `cast-elder-f` | Oksun | Female · 72 · Korean grandmother | U04, U14 | Round face with natural wrinkles and laugh lines, gentle narrow eyes, broad soft nose, warm beige skin | Short permed grey hair; no glasses | Soft lavender (`#B38DCA`) quilted vest over a cream blouse |
| `cast-elder-m` | Deoksu | Male · 75 · Korean grandfather | U04, U14 | Long lean face with deep forehead lines, narrow eyes, high nose bridge, thin white moustache, tanned skin | Short thinning white hair; gold-rimmed reading glasses | Olive (`#93A925`) cardigan over a white shirt, charcoal trousers |

Every young-adult `visual_dna` says "adult proportions, never childlike"; working adults say "smooth adult face"; elders state their age and grey or white hair.

### Roles without a portrait

Drawn per unit as `b5-uNN-*` scenes. Check age and role against the page.

| Role | Age band | Where |
|---|---|---|
| Family at a first birthday or wedding (two adults and a one-year-old) | parents 30–40, baby about 1 | U14 |
| Teachers and professors | 40–60 | U01, U15 |
| Interviewees on the radio, passers-by, tourists | 20–60 by the page | U04, U11 |
| Elderly people at a 60th or 70th birthday | 60–75 | U14 |
| Historical figures, politicians, celebrities | not drawn | U06, U10, U12 |

## Face references

The two cast sheets fix medium, palette and outfits: `b5-cast-master-sheet-a` (Lan, Seojun, Hyunwoo, Eunji, Taeho) and `b5-cast-master-sheet-b` (Sora, Mihee, Oksun, Deoksu). Generate every portrait with its sheet as `--ref-image`, including a single regenerated portrait. When a scene shows a cast member, pass the sheet and that person's portrait (MuseCloud takes up to three references).

## Check after every batch

`art-check` only measures size, weight and transparency. After each batch, open every image (not only the contact sheet) and compare it with the attributes its prompt requires:

1. Age band, gender and ethnicity of every person, against the Cast Table or the prompt. Adults never look childlike; people in their forties are not drawn as elderly; elders look their age.
2. The main action happens.
3. Nothing important touches or crosses the frame edge; scenes are full-frame with no inset frame, border or cream base.
4. No letters, digits, logos or UI glyphs.
5. Unnamed people do not wear a cast member's signature outfit.

Regenerate a slot that fails any of these; keep the old file aside (`<batch>-rN/`).

## Cover

`b5-cover-book-5`, 600 × 840 (5:7), no people. The title "Cao cấp 5" and the level label are drawn by the app over the image, never in it; leave the upper third open.

## Shared slots (`batch_b5_shared`)

The cross-unit slots of the Book 5 registry ("Slot dùng chung giữa bài"), generated before the Pilot: `b5-shared-hanok`, `b5-shared-psa-poster` (a campaign illustration; the slogan stays in HTML), `b5-shared-first-birthday`, `b5-shared-campus`. `b5-shared-notebook` is not an image: the ruled-notebook background of the writing tasks is a reader surface.

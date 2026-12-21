# MemoX Style Bible: Book 6 supplement (`korean-general/book-6`)

`WBS-EBK-V456-04`. Book 6 (Cao cấp 6) keeps the medium, lighting and zero-text rules of the Book 1 bible ([`style-bible.md`](style-bible.md)) and the checks of the Book 3 supplement ([`style-bible-book-3.md`](style-bible-book-3.md)). It changes the palette (the three print colour clusters of Book 6) and adds its own named cast. Manifest: [`manifests/korean-general-book-6.yaml`](manifests/korean-general-book-6.yaml).

## Core Style Lock

<!-- STYLE_LOCK_START -->
Warm editorial 2.5D soft matte-vinyl and clay-painted storybook illustration for a modern advanced language textbook. Soft tactile shading, subtle ambient occlusion, and a consistent warm daylight key light from top-left (45 degrees) with gentle ivory bounce fill. Set on or harmonized with a warm ivory paper surface (#FFFDF9). Balanced palette anchored to Dusty Lavender (#A988BF) with periwinkle (#AEB4D8), Sea Teal (#79C5D3) with pale aqua (#96D2D2), Banana-Leaf Green (#B0CB60) with soft lime (#C6DE84), Warm Charcoal (#2B2623), and Soft Cream (#FFFDF9), used as gentle accents on clothing and props rather than flat colour fields. CRITICAL FACIAL DIVERSITY RULE: keep only the clay-vinyl shading medium unified — NEVER share or clone facial anatomy across characters; give every character unmistakably distinct face shape, eye shape, nose width and bridge, eyebrow shape, lip proportions, skin undertone, and an authentic age that matches the role (young adults look like adults, never childlike; working adults have smooth adult faces; elders look their age with natural grey hair and gentle wrinkles). Korean and Vietnamese people have clearly East Asian or Southeast Asian features. Zero photorealism, zero glossy plastic speculars, zero flat clip-art, zero anime sharp black ink outlines.
<!-- STYLE_LOCK_END -->

## What stays from the Book 1 and Book 3 bibles

- Medium, lighting, backdrop, disallowed aesthetics and the mandatory negative prompt (`manifest_loader.MANDATORY_NEGATIVE_PROMPT`).
- Signs, screens, posters, banners, placards, newspapers, slides and book covers inside a scene stay **blank**. Realia (web boards, news articles, posters' copy, résumés) are drawn by the reader in HTML (`artifact-card`), charts are built from data, national flags use `flagCode`: none of them is baked into art.
- Book 6 photographs (news, history, medicine, politics, economy) are re-rendered as clay scenes. Never trace a photo, never a real face, logo, brand, banknote, real poster or real book cover.
- Real people (politicians, heads of state, inventors, kings and historical figures, poets, people in news photos) become generic figures with no likeness and no real name in the slot key (Book 6 registry §2 rule 4). Statues and historical portraits become generic period works, never a copy of a real one.
- Scenes are full-frame: they run off all four edges, with no cream diorama base, no white brush edge and no inset frame. Cast portraits and the cast sheets are the only studio-backdrop images.
- Unnamed people never wear a cast member's signature outfit.

## Book 6 palette harmony

Measured from the scans (Macro Audit Tập 6, §6: tab and opener background, quantised in steps of 6). Print colours, not app tokens.

| Role | Name | Hex (tab / opener) | Usage |
|---|---|---|---|
| Cluster 1 (Units 01–05) | Dusty Lavender / Periwinkle | `#A988BF` / `#AEB4D8` | Knitwear, scarves, flowers, stationery accents |
| Cluster 2 (Units 06–10) | Sea Teal / Pale Aqua | `#79C5D3` / `#96D2D2` | Shirts, sky, water, glass, tiles |
| Cluster 3 (Units 11–15) | Banana-Leaf Green / Soft Lime | `#B0CB60` / `#C6DE84` | Jackets, foliage, trail markers, cushions |
| Ink & Structure | Warm Charcoal | `#2B2623` | Hair, eyewear rims, trousers, grounded shadows |
| Paper Surface | Soft Cream | `#FFFDF9` | Studio backdrop, wall highlights, negative space |

## Reuse of Book 1–5 art

A slot from another book is reused only when the gender, age band and context of the image match the sentence it sits next to (check the page, not the key name). Cast portraits of other books (`b1-cast-*`, `b3-cast-*`, `b4-cast-*`, `b5-cast-*`) keep their own people and are never reused for a Book 6 person, even when the printed name is the same (Book 4 디엠 is a man; Book 6 디엠 is a woman). Every reuse is logged (`reuse-log.md`, outside git): the shared batch in `scratch/ebook-book6/art/reuse-log.md`, unit scenes in `<unit>/reuse-log.md`.

## 11-Character Cast Table

The names are the speakers of the 〈보기〉 dialogues of 말하기 1 (Book 6 registry §3). The book draws no picture of them, so the gender comes from the name: Vietnamese names are unambiguous; the Korean names 유진, 지원 and 수빈 are used by both genders and are marked **chưa chắc** with the registry's default (female). Fixed here so every unit uses the same person. Slot keys are `b6-<cast id>`, as the registry lists them.

| Cast ID | Name | Printed | Gender · Age · Role | Units | Distinct facial anatomy | Hair & glasses | Signature outfit |
|---|---|---|---|---|---|---|---|
| `cast-tuan` | Tuan | 뚜안 | Male · 26 · Vietnamese graduate student | 01, 07, 09, 11, 13, 14 | Long rectangular face with high cheekbones, calm hooded eyes, straight nose with a low bridge, thin lips, medium tan skin | Short black hair with a neat side part; thin black rectangular glasses | Dusty lavender (`#A988BF`) knit polo, charcoal chinos |
| `cast-diem` | Diem | 디엠 | Female · 25 · Vietnamese graduate student | 02, 06, 07, 08, 11, 15 | Heart-shaped face with a pointed chin, large almond double-lid eyes, small straight nose, full lips, warm golden skin | Long straight black hair in a low bun; no glasses | Sea teal (`#79C5D3`) blouse with a cream cardigan |
| `cast-huong` | Huong | 흐엉 | Female · 24 · Vietnamese student | 02, 04, 05 | Oval face with soft round cheekbones, gentle smiling eyes, rounded nose, light tan skin | Shoulder-length black hair with a side-swept fringe; no glasses | Banana-leaf green (`#B0CB60`) cardigan over a white tee |
| `cast-hoa` | Hoa | 화 | Female · 26 · Vietnamese student | 09, 14 | Narrow long face, upturned eyes, slim high nose, thin brows, fair warm skin | Wavy chin-length bob; round tortoise-shell glasses | Periwinkle (`#AEB4D8`) shirt dress |
| `cast-hien` | Hien | 히엔 | Female · 23 · Vietnamese student | 13 | Mature adult face with defined cheekbones, soft square jaw, narrow dark almond eyes, short straight nose, light golden-tan skin, clearly Vietnamese features | High black ponytail; no glasses | Soft lime (`#C6DE84`) sweater over a white collar |
| `cast-yujin` | Yujin | 유진 | Female (chưa chắc) · 25 · Korean friend | as 뚜안 | V-line oval face, monolid eyes, small high nose, fair rosy skin | Long straight black hair with a centre part; no glasses | Cream trench coat over a dusty lavender (`#A988BF`) top |
| `cast-jihoon` | Jihoon | 지훈 | Male · 26 · Korean friend | 06, 07, 08, 11, 13, 14, 15 | Strong square face with a wide jaw, crescent eye-smile, wide straight nose, thick arched brows, light beige skin | Short textured black hair; no glasses | Sea teal (`#79C5D3`) field jacket over a white tee |
| `cast-jeongu` | Jeongu | 정우 | Male · 27 · Korean friend | 05, 09 | Long oval face, narrow double-lid eyes, high nose bridge, low straight brows, medium beige skin | Swept-back black hair; thin silver round glasses | Charcoal blazer over a banana-leaf green (`#B0CB60`) knit |
| `cast-jiwon` | Jiwon | 지원 | Female (chưa chắc) · 24 · Korean friend | 04 | Round-oval face with defined cheekbones, inner double-lid eyes, short straight nose, warm beige skin | Chin-length layered bob with a fringe swept aside; no glasses | Periwinkle (`#AEB4D8`) hoodie |
| `cast-minjun` | Minjun | 민준 | Male · 25 · Korean friend | 12 | Lean face with a pointed chin, monolid eyes, narrow nose, straight brows, fair skin | Black two-block haircut; no glasses | Soft lime (`#C6DE84`) overshirt over a grey tee |
| `cast-subin` | Subin | 수빈 | Female (chưa chắc) · 24 · Korean friend | 12 | Diamond face with high cheekbones, upturned monolid eyes, slim nose, light skin | Long dark-brown hair in loose waves with a half-up tie; no glasses | Sea teal (`#79C5D3`) cardigan over a cream dress |

Every `visual_dna` says "adult proportions, never childlike".

### Roles without a portrait

Drawn per unit as `b6-uNN-*` scenes or from the shared prefixes. The listening scripts name speakers only as 남 / 여 and by role; draw the gender of the script.

| Role | Age band | Where |
|---|---|---|
| Professor, lecturer, scientist, centre director, presenter | 40–60, smooth adult faces, grey only when the role is older | U02, U03, U04, U09, U11 |
| TV host, announcer, reporter | 30–45 | U01, U05, U08, U13 |
| Elderly people (family, care, health) | 65–85, natural grey hair and wrinkles | U01, U11, U14 |
| Job seekers, office workers | 25–40 | U14, U15 |
| Historical figures (kings, scholars, inventors, poets, politicians) | adult, period or formal dress, generic, no likeness | U02, U03, U04, U06, U08, U10, U11 |

## Face references

The two cast sheets fix medium, palette and outfits: `b6-cast-master-sheet-vn` (Tuan, Diem, Huong, Hoa, Hien) and `b6-cast-master-sheet-kr` (Yujin, Jihoon, Jeongu, Jiwon, Minjun, Subin). Generate every portrait with its sheet as `--ref-image`, including a single regenerated portrait. When a scene shows a cast member, pass the sheet and that person's portrait (MuseCloud takes up to three references).

The VN sheet was drawn before the Hien row was corrected (adult face, Vietnamese features). For Hien the face reference is the portrait `b6-cast-hien`, not the sheet: pass the portrait whenever she appears.

## Check after every batch

`art-check` only measures size, weight and transparency. After each batch, open every image (not only the contact sheet) and compare it with the attributes its prompt requires:

1. Age band, gender and ethnicity of every person, against the Cast Table or the prompt. Adults never look childlike; people in their forties are not drawn as elderly; elders look their age.
2. The main action happens.
3. Nothing important touches or crosses the frame edge; scenes are full-frame with no inset frame, border or cream base.
4. No letters, digits, logos, flags or UI glyphs.
5. Unnamed people do not wear a cast member's signature outfit, and no one resembles a real public figure.

Regenerate a slot that fails any of these; keep the old file aside (`<batch>-rN/`).

## Cover

`b6-cover-book-6`, 600 × 840 (5:7), no people. The title "Cao cấp 6" and the level label are drawn by the app over the image, never in it; leave the upper third open.

## Shared slots (`batch_b6_shared`)

Slots whose prefix belongs to one unit but which other units use (Book 6 registry §4.1), generated before the Pilot: `b6-news-*` (owner U01), `b6-heritage-*` (U05), `b6-med-*` (U11), `b6-econ-*` (U09), `b6-nature-*` (U12). Device art for U05, U13 and U14 (registry §4.1 names `b3-web-*`) reuses the Book 4 devices `b4-web-laptop-desk` and `b4-web-phone-hand` (no people, blank screens), logged in `reuse-log.md`; `b3-web-*` has a white brush edge that breaks the full-frame rule. Units add their own slots in their batch; a missing shared slot is requested in `ui-gaps.md`, never created under another unit's prefix.

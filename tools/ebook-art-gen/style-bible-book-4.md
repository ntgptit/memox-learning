# MemoX Style Bible: Book 4 supplement (`korean-general/book-4`)

`WBS-EBK-V456-04`. Book 4 (Trung cấp 4) keeps the medium, lighting and zero-text rules of the Book 1 bible ([`style-bible.md`](style-bible.md)) and the checks of the Book 3 supplement ([`style-bible-book-3.md`](style-bible-book-3.md)). It changes the palette (the three print colour clusters of Book 4) and adds its own recurring cast. Manifest: [`manifests/korean-general-book-4.yaml`](manifests/korean-general-book-4.yaml).

## Core Style Lock

<!-- STYLE_LOCK_START -->
Warm editorial 2.5D soft matte-vinyl and clay-painted storybook illustration for a modern intermediate language textbook. Soft tactile shading, subtle ambient occlusion, and a consistent warm daylight key light from top-left (45 degrees) with gentle ivory bounce fill. Set on or harmonized with a warm ivory paper surface (#FFFDF9). Balanced palette anchored to Rose Pink (#F35181), Spring Green (#7ECC51), Amber Orange (#F9990C), Warm Charcoal (#2B2623), and Soft Cream (#FFFDF9), used as gentle accents on clothing and props rather than flat colour fields. CRITICAL FACIAL DIVERSITY RULE: keep only the clay-vinyl shading medium unified — NEVER share or clone facial anatomy across characters; give every character unmistakably distinct face shape, eye shape, nose width and bridge, eyebrow shape, lip proportions, skin undertone, and an authentic age that matches the role (young adults look like adults, never childlike; middle-aged and older people look their stated age). Korean and Vietnamese people have clearly East Asian or Southeast Asian features. Zero photorealism, zero glossy plastic speculars, zero flat clip-art, zero anime sharp black ink outlines.
<!-- STYLE_LOCK_END -->

## What stays from the Book 1 and Book 3 bibles

- Medium, lighting, backdrop, disallowed aesthetics and the mandatory negative prompt (`manifest_loader.MANDATORY_NEGATIVE_PROMPT`).
- Signs, screens, posters, menus, receipts, forms, banners and book covers inside a scene stay **blank**. Realia (portal pages, job notices, memo cards, invitations, campaign posters) are drawn by the reader in HTML (`artifact-card`), never baked into art.
- Book 4 photographs are re-rendered as clay scenes. Never trace a photo, never a real face, logo, brand, banknote or poster. Real historical people (the admiral statue and the king of Unit 15) become generic figures of the period with no likeness and no real name in the slot key.
- Scenes are full-frame: they run off all four edges, with no cream diorama base, no white brush edge and no inset frame. Cast portraits and the cast sheets are the only studio-backdrop images.
- Unnamed people never wear a cast member's signature outfit.

## Book 4 palette harmony

Measured from the scans (Macro Audit Tập 4, §6, rounded to steps of 3). Print colours, not app tokens.

| Role | Name | Hex | Usage |
|---|---|---|---|
| Cluster 1 (Units 01–05) | Rose Pink | `#F35181` | Knitwear, scarves, blossoms, stationery accents |
| Cluster 2 (Units 06–10) | Spring Green | `#7ECC51` | Shirts, plants, park foliage, appliances accents |
| Cluster 3 (Units 11–15) | Amber Orange | `#F9990C` | Jackets, lantern light, cushions, festive props |
| Ink & Structure | Warm Charcoal | `#2B2623` | Hair, eyewear rims, trousers, grounded shadows |
| Paper Surface | Soft Cream | `#FFFDF9` | Studio backdrop, wall highlights, negative space |

## Reuse of Book 1–3 art

A Book 1–3 slot is reused only when the gender, age band and context of the image match the sentence it sits next to (check the page, not the key name). `b1-cast-*` and `b3-cast-*` people keep their own names and are never reused for a Book 4 person. Every reuse is logged (`reuse-log.md`, outside git): the shared batch in `scratch/ebook-book4/art/reuse-log.md`, unit scenes in `<unit>/reuse-log.md`.

## 9-Character Cast Table

Names and genders are fixed so reused portraits can be checked against the text. Gender evidence is the page drawing where one exists (file number `pNNN`, printed page + 1); otherwise the name. Slot keys are `b4-<cast id>`.

| Cast ID | Name | Printed | Gender · Age · Role | Gender evidence | Distinct facial anatomy | Hair & glasses | Signature outfit |
|---|---|---|---|---|---|---|---|
| `cast-huong` | Huong | 흐엉 | Female · 24 · Vietnamese student in Korea; a young office worker in Unit 09 | Vietnamese name Hương (no drawing) | Oval face with softly defined cheekbones, almond double-lid eyes, small rounded nose, natural full lips, warm light-tan skin | Long straight black hair worn loose past the shoulders, tucked behind one ear; no glasses | Rose pink (`#F35181`) cardigan over a white tee, light-blue jeans |
| `cast-luyen` | Luyen | 루이엔 | Female · 22 · Vietnamese student, friend of Huong and Minjun | p022, p275 (girl with a conical hat) | Mature adult face with defined cheekbones, heart-shaped with a pointed chin, wide smile with dimples, almond double-lid eyes, short straight nose, warm golden-tan skin, no freckles | Shoulder-length black hair in a low side braid; no glasses | Spring green (`#7ECC51`) blouse with a cream skirt |
| `cast-hien` | Hien | 히엔 | Female · 23 · Vietnamese student | p022 (shopping girl), p203 (ponytail) | Narrow oval face with a long chin, upturned monolid-like hooded eyes, slim straight nose, thin brows, light warm skin | High dark-brown ponytail with no fringe; no glasses | Amber orange (`#F9990C`) knit top over cream trousers |
| `cast-diem` | Diem | 디엠 | Male · 25 · Vietnamese student who works long hours at the computer | p022 (man with glasses at a computer) | Long rectangular face, high forehead, calm narrow eyes, straight nose with a low bridge, thin lips, medium tan skin | Short neat black hair with a side part; black square glasses | Charcoal crewneck sweater over a white collar |
| `cast-tuan` | Tuan | 뚜안 | Male · 24 · Vietnamese student and job seeker | p022 (man who likes Hoa) | Broad face with a strong square jaw, thick straight brows, wide-set dark almond eyes, low flat nose bridge, light-medium tan skin, clearly Vietnamese features | Short straight black hair, close at the sides (not curly); no glasses | Amber orange (`#F9990C`) polo shirt with charcoal chinos |
| `cast-minjun` | Minjun | 민준 | Male · 23 · Korean student, friend | p275 (boy with glasses) | Slim oval face with a sharp jaw, monolid eyes, high narrow nose bridge, thin straight brows, fair skin | Black two-block haircut, short sides; thin round metal glasses | Cream knit sweater over a rose pink collar |
| `cast-yujin` | Yujin | 유진 | Female · 24 · Korean friend | p059, p077 (woman with long hair) | V-line oval face, inner double-lid eyes, small high nose, soft smile, fair rosy skin | Long dark-brown hair with soft waves; no glasses | Spring green (`#7ECC51`) blouse with a cream skirt and a thin cardigan |
| `cast-minjae` | Minjae | 민재 | Male · 24 · Korean friend | p076 (boy icon) | Lean square face with defined cheekbones and a clear adult jaw, crescent smiling eyes, rounded nose, thick brows, light beige skin | Short tousled dark-brown hair; no glasses | Amber orange (`#F9990C`) bomber jacket over a white tee |
| `cast-jiwon` | Jiwon | 지원 | Female · 27 · Korean friend preparing her wedding (Unit 11) | p203 (worried woman) | Soft square face with a defined jaw, gentle double-lid eyes, straight medium nose, full brows, light beige skin | Shoulder-length bob with a side part; no glasses | Rose pink (`#F35181`) blouse with a charcoal skirt |

Book 4 cast `visual_dna` says "adult proportions, never childlike" for every young adult.

### Named people without a portrait

Drawn per unit as `b4-uNN-*` scenes (one-off speakers). Gender comes from the page drawing; where there is none, from the name, marked "chưa chắc".

| Printed | Gender · Age · Role | Units | Gender evidence |
|---|---|---|---|
| 화 (Hoa) | Female · 20s · student | 01 | p022 (woman in a suit) |
| 남 (Nam) | Male · 20s · Vietnamese student | 04 | p077 (man in áo dài) |
| 풍 (Phong) | Male · 20s · student | 03, 09 | p059 (man in a green shirt) |
| 반 (Văn) | Male · 20s · student | 01, 15 | name, chưa chắc |
| 유나 | Female · 20s · friend | 04, 07 | p076 (girl icon) |
| 정훈 | Male · 20s · friend | 04 | name, chưa chắc |
| 수빈, 준영, 지훈 | 수빈 female, 준영 and 지훈 male · 20s–30s | 05, 06, 07, 08, 12, 13, 15 | name, chưa chắc |
| 김선희 | Female · about 40 · office manager (Unit 09) | 09 | name, chưa chắc |
| 김영숙 | Female · about 60 · hanbok designer, interviewee (Unit 01 listening) | 01 | name and role, chưa chắc |

### Roles without a name

Check age and role against the page, as for named people.

| Role | Age band | Where |
|---|---|---|
| Office workers, managers, interviewers | 30–50, smooth adult faces, no grey unless the page shows it | U02, U05, U09 |
| Older people (parents at holidays, grandparents) | 60–75, natural grey hair, gentle wrinkles | U02, U03, U07, U10 |
| Children (folk songs, crying baby, recycling) | infants to about 10, generic, non-identifiable | U03, U07, U14, U15 |
| Historical figures (admiral, king) | adult, period dress, generic, no likeness | U13, U15 |

## Face references

The two cast sheets fix medium, palette and outfits: `b4-cast-master-sheet-vn` (Huong, Luyen, Hien, Diem, Tuan) and `b4-cast-master-sheet-kr` (Minjun, Yujin, Minjae, Jiwon). Generate every portrait with its sheet as `--ref-image`, including a single regenerated portrait. When a scene shows a cast member, pass the sheet and that person's portrait (MuseCloud takes up to three references).

The sheets were drawn before the Tuan and Minjae rows were corrected (Tuan: Vietnamese features, straight hair; Minjae: adult lean face). For those two the face reference is the portrait (`b4-cast-tuan`, `b4-cast-minjae`), not the sheet: pass the portrait whenever they appear.

## Check after every batch

`art-check` only measures size, weight and transparency. After each batch, open every image (not only the contact sheet) and compare it with the attributes its prompt requires:

1. Age band, gender and ethnicity of every person, against the Cast Table or the prompt. Adults never look childlike; middle-aged people are not drawn as elderly.
2. The main action happens (the hand presses the switch, the plug leaves the socket).
3. Nothing important touches or crosses the frame edge; scenes are full-frame with no inset frame, border or cream base.
4. No letters, digits, logos or UI glyphs.
5. Unnamed people do not wear a cast member's signature outfit.

Regenerate a slot that fails any of these; keep the old file aside (`<batch>-rN/`).

## Cover

`b4-cover-book-4`, 600 × 840 (5:7), no people. The title "Trung cấp 4" and the level label are drawn by the app over the image, never in it; leave the upper third open.

## Shared slots (`batch_b4_shared`)

Slots whose prefix belongs to one unit but which other units use (`master-slot-registry.md` §3.1 of Book 4), generated before the Pilot. Device art for the `b4-web-*` consumers (U01, U03, U05, U13) is `b4-web-laptop-desk` and `b4-web-phone-hand`. `b3-web-laptop-desk` and `b3-web-phone-app` are not reused: their white brush edge breaks the full-frame rule. Units add their own slots in their batch; a missing shared slot is requested in `ui-gaps.md`, never created under another unit's prefix.

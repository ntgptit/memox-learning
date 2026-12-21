# MemoX Warm Editorial 2.5D Textbook Style Bible

Locked visual direction for *Korean General Book 1* (`korean-general/book-1`). Every generated illustration across all 15 units, cast portraits, occupation cards, and cultural scenes must obey this bible and reference the Batch 0 Cast Master Sheet (`b1-cast-master-sheet.webp`) via Codex CLI `-i`.

## Core Style Lock

<!-- STYLE_LOCK_START -->
Warm editorial 2.5D soft matte-vinyl and clay-painted storybook illustration for a modern language textbook. Soft tactile shading, subtle ambient occlusion, and a consistent warm daylight key light from top-left (45 degrees) with gentle ivory bounce fill. Set on or harmonized with a warm ivory paper surface (#FFFDF9). Balanced palette anchored to Apricot (#F39247), Emerald Teal (#58B8B4), Periwinkle Slate (#9AA5D4), Warm Charcoal (#2B2623), and Soft Cream (#FFFDF9). CRITICAL FACIAL DIVERSITY RULE: keep only the clay-vinyl shading medium unified — NEVER share or clone facial anatomy across characters; give every character unmistakably distinct face shape (heart, square, long oval, diamond, round, oblong, rectangular), eye shape (wide round, narrow crinkled, monolid almond, crescent eye-smile, upturned cat-eye, deep-set), nose width/bridge, eyebrow shape, lip proportions, skin undertone, and authentic age (19 to 48 years old). Zero photorealism, zero glossy plastic speculars, zero flat clip-art, zero anime sharp black ink outlines.
<!-- STYLE_LOCK_END -->

## Medium & Lighting Rules

- **Medium:** Soft matte-vinyl / hand-sculpted clay-painted 2.5D editorial textbook illustration. Surfaces look slightly powdery and velvety rather than shiny or metallic.
- **Proportions & Expressions:** Approachable rounded silhouettes, clear shoulder/head framing, warm everyday expressions, natural East and Southeast Asian facial features.
- **Lighting:** Warm daylight key light from top-left (`45°`), soft diffused fill, subtle ambient occlusion in folds and contact shadows. Never harsh chiaroscuro or neon rim lights.
- **Backdrop & Paper Integration:** Warm ivory paper surface `#FFFDF9` for bust portraits and clean studio cards; sunlit architectural or courtyard backgrounds harmonized to `#FFFDF9` highlights for narrative scenes.
- **Disallowed Aesthetics:** Zero photorealism, zero glossy plastic 3D renders, zero flat vector clip-art, zero anime sharp outlines, zero collage cutouts.

## Book 1 Palette Harmony (3 Cluster Palettes)

| Role | Name | Hex | Usage |
|---|---|---|---|
| Cluster 1 (Units 01–05) | Apricot | `#F39247` | Warm accent knits, scarves, sunlit wood, terracotta props |
| Cluster 2 (Units 06–10) | Emerald Teal | `#58B8B4` | Shirts, campus foliage accents, notebooks, ceramic mugs |
| Cluster 3 (Units 11–15) | Periwinkle Slate | `#9AA5D4` | Denim, jackets, evening sky tints, structured blazers |
| Ink & Structure | Warm Charcoal | `#2B2623` | Hair, eyewear rims, dark trousers, soft grounded shadows |
| Paper Surface | Soft Cream | `#FFFDF9` | Studio portrait backdrop, wall highlights, clean negative space |

## Mandatory Negative Prompt (Injected Into Every Slot)

```text
NO text, NO letters, NO Hangul, NO Vietnamese, NO Latin alphabet, NO numbers, NO speech bubbles, NO signage text, NO watermarks, NO borders, NO frames, NO photographic collage
```

All signposts, posters, notebooks, whiteboards, storefronts, and name badges in scenes must remain **completely blank** so MemoX renders crisp localized text overlays in HTML/CSS instead of baked-in image glyphs.

## 12-Character Cast Table

Keep **both** facial anatomy (face shape, eye shape, nose, brows, age) **and** hair/glasses/outfit silhouette locked across every unit of Book 1 so every character is unmistakable even without hair or clothing.

| Cast ID | Name | Age & Role | Distinct Facial Anatomy (Anti-Same-Face) | Hair & Glasses | Signature Outfit Silhouette |
|---|---|---|---|---|---|
| `cast-huong` | Huong | 20 · Vietnamese female university student | Petite heart-shaped face, wide bright round double-eyelid eyes, small button nose, subtle cheek dimples, open toothy smile, warm honey skin | Shoulder-length dark espresso hair with soft side-swept bangs tucked behind one ear; no glasses | Apricot ribbed cardigan (`#F39247`) over soft cream collared blouse (`#FFFDF9`) |
| `cast-nam` | Nam | 22 · Vietnamese male university student | Broad angular square jaw, warm sun-tanned bronze-olive skin, upbeat narrow crinkled smiling eyes, wider athletic nose, thick straight horizontal brows | Short textured warm charcoal hair with tidy tapered sides; no glasses | Emerald teal cotton overshirt (`#58B8B4`) layered over cream crewneck tee |
| `cast-hoa` | Hoa | 25 · Vietnamese female grad student | Slender elongated oval face, calm delicate monolid almond eyes, straight narrow nose bridge, thin soft arched brows, serene closed-lip smile, fair-peach skin | Mid-length wavy dark brown hair in low relaxed ponytail; thin round tortoise-shell glasses | Periwinkle slate knit vest (`#9AA5D4`) over white collared shirt |
| `cast-tuan` | Tuan | 34 · Vietnamese male civil servant | Mature structured rectangular face, strong cheekbones, deeper-set eyes, fuller brow ridge, subtle laugh lines, composed warm smile, medium-tan skin | Neat side-parted dark charcoal hair; slim rectangular charcoal-rimmed glasses | Tailored periwinkle-grey blazer over ivory button-down and warm apricot tie |
| `cast-phong` | Phong | 19 · Vietnamese male freshman | Youthful round full-cheeked boyish face, short slightly upturned nose, playful high-arched brows, wide cheeky grin, golden-tan skin | Short tousled dark brown hair with slightly lifted fringe; no glasses | Cozy heather-cream hooded sweatshirt under warm charcoal utility vest |
| `cast-lan` | Lan | 27 · Vietnamese female bank clerk | Sculpted diamond face with defined high cheekbones and tapered chin, expressive slightly upturned cat-shaped eyes, defined Cupid's-bow lips, light sun-kissed honey skin | Chin-length dark bob with neat straight fringe; no glasses | Soft teal tailored jacket (`#58B8B4`) with neat cream scarf collar |
| `cast-hien` | Hien | 40 · Vietnamese female Korean teacher | Graceful mature soft-oval face, kind wise eyes with gentle outer-corner laugh lines, refined cheekbones, slender arched brows, serene warm closed smile, fair-medium ivory skin | Long dark brown hair gathered in neat low chignon bun; thin gold-wire oval glasses | Soft terracotta-apricot collared blouse with structured warm charcoal cardigan |
| `cast-junyoung` | Junyoung | 21 · Korean male music student | Slender narrow Korean V-line face with pointed chin, distinct cool monolid eyes, straight slender nose, relaxed subtle half-smile, fair porcelain skin | Soft medium-short parted dark chestnut hair with airy curtain bangs; no glasses | Relaxed denim-periwinkle button shirt (`#9AA5D4`) over cream tee |
| `cast-minjun` | Minjun | 30 · Korean male office colleague | Crisp lean oblong face with prominent chiseled jawline and sharp straight nose bridge, bold straight dark brows, calm focused narrow eyes, polite closed smile, warm beige skin | Clean short cropped charcoal-black hair; no glasses | Crisp warm charcoal tailored suit jacket over ivory shirt and emerald teal tie |
| `cast-subin` | Subin | 20 · Korean female student & tour guide | Soft plump round doll-like cheeks, joyful curved crescent eye-smile (`nun-useum`), petite rounded nose, bright bubbly open laugh, fair rosy-ivory skin | Long straight silky dark brown hair with wispy bangs; no glasses | Soft cream knitted pullover with emerald-teal collar accent (`#58B8B4`) |
| `cast-jiwon` | Jiwon | 35 · Korean female pharmacist | Poised elongated heart-oval face, calm deep-set almond eyes, slender longer nose, delicate straight brows, gentle reassuring smile, light porcelain skin | Medium-length layered chestnut-brown hair with gentle inward C-curl; angular matte-charcoal glasses | Clean periwinkle-tinted collared tunic blouse (`#9AA5D4`) with rolled sleeves |
| `cast-hyunwoo` | Hyunwoo | 48 · Korean male senior doctor & mentor | Distinguished mature wider square-round face with fuller jaw, warm crow's-feet around gentle wise eyes, broader rounded nose, subtle smile folds, trustworthy calm smile, warm beige skin | Neat combed-back dark espresso hair with subtle silver-grey temples; classic dark charcoal browline glasses | Warm apricot crewneck sweater (`#F39247`) over white oxford collar |

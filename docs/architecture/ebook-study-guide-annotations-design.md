# Thiết kế hệ thống Study-Guide Annotations & Chỉnh chuẩn bản in cho TOPIK II 합격 레시피

> **Trạng thái:** Đề xuất v2 (đã đo lại trên scan bản in gốc ở độ phóng đại 2× có lưới 8px/32px và lấy mẫu RGB trực tiếp từ 18 trang in) — chờ chủ dự án duyệt trước khi viết test và code.
> **Nhánh làm việc:** `feat/ebook-study-guide-annotations` (tách từ `main` sau PR #923 `e63aa2fb4`).
> **Phạm vi:** Gói `@memox/ebook-templates` (cơ chế core tùy chọn + kit `topik/topik-2-recipe`) và cầu nối nhãn i18n nhỏ ở `apps/web`. **0 thay đổi phá vỡ** với 6 cuốn Sơ cấp 1–2, Trung cấp 3–4, Cao cấp 5–6 và mọi JSON chương đã phát hành trên Supabase (`schemaVersion: 1`).

---

## 1. Mục tiêu và bài toán sư phạm

Giá trị cốt lõi của bộ **TOPIK II 합격 레시피** không chỉ là đề thi phẳng mà là **bố cục hướng dẫn giải đề song song**:
1. **Cột `해설` song song bên phải** phần câu hỏi (`기출문제`), tách bằng khung kẻ nét liền bo góc trên trái `╭── [해설] ────`, chạy dọc xuyên suốt hết phần giải đề để người học đối chiếu từng phương án mà không phải cuộn ngược xuống cuối trang.
2. **Hệ thống dẫn chứng trực quan đa lớp** liên kết trực tiếp giữa câu hỏi / bài viết mẫu và dữ liệu gốc:
   - **Mũi tên cong kèm nhãn `(O)` / `(X)`** (tr.127 đọc biểu đồ, tr.134–135 viết câu 53 trên 원고지), gồm cả mũi tên nhóm 2 nhãn bằng dấu ngoặc `{` và mũi tên vòng từ cuối dòng bên phải.
   - **Tô màu mệnh đề dẫn chứng & huy hiệu chữ tròn đa sắc (`🅐`, `🅑`, `🅒`)** (tr.092–093 đọc hiểu câu 19–20, tr.129–130 hội thoại nghe, tr.240 tiểu thuyết 6급) khớp màu 1-1 với các dòng `not A / not B / not C` trong cột `해설`.
3. **Tách chế độ sư phạm theo vai trò bài tập** (chủ dự án chốt):
   - **Bài mẫu có lời giải (`worked-example`, ví dụ `기출문제`):** mặc định **hiện** `해설` + dẫn chứng + mũi tên; có nút bật/tắt cục bộ **"Ẩn hướng dẫn để tự làm"** / **"Hiện hướng dẫn"**.
   - **Bài tự luyện (`after-check`, ví dụ `예상문제`):** mặc định **ẩn** toàn bộ đánh dấu dẫn chứng để giữ đề thi sạch; tự động mở khi người học bấm **Kiểm tra**.
4. **Sửa toàn bộ sai lệch hình thức so với bản in** vừa phát hiện qua đo lưới 8px (11 hạng mục ở Mục 3).

---

## 2. Bảng đo thực địa từ bản in gốc (hệ quy chiếu `860px` × `1214px`, lưới 8px)

Toàn bộ số đo dưới đây lấy trực tiếp từ 18 trang scan bản in (`1400×1977px`, tỉ lệ `0.708`, quy chuẩn về chiều rộng trang web `max-w-215` = `860px`, mỗi ô lưới nhỏ = `8px`, lưới lớn = `32px`): `p032`, `p055`, `p080`, `p092`, `p093`, `p126`, `p127`, `p128`, `p129`, `p130`, `p131`, `p134`, `p135`, `p136`, `p137`, `p139`, `p154`, `p202`, `p240`.

### 2.1. Bảng màu RGB mẫu thực tế & ánh xạ WCAG AA

| Thành phần | Trang mẫu | RGB đo trên bản in | Token đề xuất (Sáng — đạt WCAG AA) | Token đề xuất (Tối) | Ghi chú đối chiếu |
|---|---|---|---|---|---|
| 3급 băng hanji / tam giác `Chapter` | `p126` | `#b2b8c8` / `#4a436e` | Giữ `--tr-hanji: #b8bdcd` / `--eb-badge-bg: #464569` (sai khác ΔE < 2 do ánh sáng scan) | `#33334a` / `#4a4970` | Khớp màu giấy xanh xám lạnh + chàm đậm, không phá test `PRINT_BANDS` |
| 4급 băng hanji / tam giác `Chapter` | `p154` | `#c4b7c7` / `#593e53` | Giữ `--tr-hanji: #c8bbcc` / `--eb-badge-bg: #533849` | `#3d2c38` / `#5f4256` | Mận tím nhạt + mận đậm |
| 5급 băng hanji / tam giác `Chapter` | `p202` | `#abc0a7` / `#5c5c4c` | Giữ `--tr-hanji: #b2c8ac` / `--eb-badge-bg: #4a5a36` | `#2e3a28` / `#4a5a36` | Xanh xô thơm + ô-liu trầm |
| 6급 băng hanji / tam giác `Chapter` | `p240` | `#d3bbb6` / `#97817c` | Giữ `quaternary` hiện có (`#d7beb9` / `#6e5a54`) | `#403431` / `#6e5a55` | Đã có trong `palette.css:163-189`; chỉ thêm `'quaternary'` vào `LAB_ACCENTS` |
| Khung & đường kẻ dọc `해설` | `p127`, `p093` | `#cbcbcb` (`1px solid`) | `--tr-haeseol-line: #c7c3c5` | `#47454d` | **Nét liền xám nhạt**, KHÔNG nét đứt, KHÔNG đỏ đậm |
| Viên thuốc `해설` trên thanh ngang | `p127`, `p130` | `#b3757c` (`46×17px`) | `--tr-haeseol-pill: #a15c64` (chữ `#ffffff` = 4.7:1) | `#d99aa2` (chữ `#18181b`) | Căn giữa theo trục dọc ngay trên đường kẻ ngang đỉnh khung |
| Đáp án `③번`, `❸`, `정답`, chữ đỏ dẫn chứng | `p127`, `p093` | `#ac414f` / `#aa3543` | `--tr-answer: #a83947` (5.7:1 trên trắng) | `#f2959f` | Dùng cho `③번`, vòng tròn `❸`, chữ `정답`, mệnh đề `==...==` |
| Dẫn chứng đa sắc `🅐` / `not A` | `p092`, `p093` | `#4f4a82` | `--eb-evidence-a: #47437a` (7.9:1) | `#b2afe8` | Xanh chàm (huy hiệu `🅐` + mệnh đề tùy chọn) |
| Dẫn chứng đa sắc `🅑` / `not B` | `p092`, `p093`, `p240` | `#94b989` (scan mảnh) | `--eb-evidence-b: #3f6f39` (5.6:1) | `#9bd492` | Xanh lá xô thơm (tăng độ đậm chữ để đạt WCAG AA 4.5:1) |
| Dẫn chứng đa sắc `🅒` / `not C` | `p092`, `p093` | `#ad6986` | `--eb-evidence-c: #934565` (6.2:1) | `#e5a1bd` | Hồng tím rượu vang |
| Mũi tên cong đọc / viết | `p127`, `p134` | `#bc9fb0` / `#595471` | `--eb-evidence-arrow: #8c6676` / `--eb-evidence-arrow-write: #615b78` | `#c8a5b4` / `#a9a3c4` | Nét mảnh `1px`, chấm tròn gốc `r=1.5px`, đầu mũi tên chữ V hở |
| Khung ngoặc đỉnh `예상문제` | `p128`, `p136` | `#c66e77` / chữ `#c86e7a` | viền `#c66e77`, chữ `#a84a55` (5.2:1) | `#dfa0a8` | Ngoặc mở `┌──────────┐` dày `1.5px`, chân đứng `~40px` |
| Tai nghe nghe (`CD TRACK`) | `p131`, `p055` | vòm `#4a4648`, đệm tai `#a04042` | vòm `--eb-ink-muted` / `#4a4648`, đệm tai `#a83e40` | vòm `#c4c2cc`, đệm `#f08f8a` | **Hai tông màu**: vòm & số track màu than, CHỈ 2 ốp tai màu đỏ gạch |
| Thanh cột biểu đồ `p127` Q2 | `p127` | cột đậm `#7f7f7f`, nhạt `#cacaca` | `--eb-chart-1: #3f3f44`, `--eb-chart-2: #8e8e93`, `--eb-chart-3: #5b5b60`, `--eb-chart-4: #747478` | `#e4e4e9` / `#919194` / `#b1b1b4` / `#d2d2d5` | Dịu hơn `#171719` nhưng vẫn đạt **≥ 3:1 với giấy** + khoảng cách `oklab ≥ 0.08` & neutral gap `≥ 0.10` (`chart-palette.test.ts`) |
| Nhãn đối tượng góc phải biểu đồ | `p128` | `#565656` (chữ trắng) | `--tr-chart-tag-bg: #525256`, chữ `#ffffff` | `#3d3d42`, chữ `#f4f4f6` | Dải chữ nhật đen xám sát góc dưới phải khung biểu đồ |
| Chú thích nguồn `TOPIK Ⅱ 〈52회...〉` | `p127`, `p093` | `#747474` (`11px`) | `--tr-source-ink: #6b6a72` (5.2:1) | `#a8a6b0` | Căn phải ở **đáy cột câu hỏi bên trái**, KHÔNG nằm trong cột `해설` |
| Đường kẻ ô 원고지 | `p134`, `p136` | `#c9c9c9` (`1px`) | `--tr-wongoji-border: #c8c6ca` | `#4c4a52` | Ô vuông 20 cột, khoảng cách đôi giữa các dòng `5px` |
| Bìa `실전모의고사` | `p139` | hộp `#3a3e39`, thanh `#b9b9b9` | nền giấy trắng `#ffffff`, hộp bo `16px` `#3a3e39`, thanh `#c4c4c4` | nền `#18181b`, hộp `#2f3330`, thanh `#3c3d42` | 4 khối tách rời trên nền giấy trắng, không nhốt vào 1 hộp đen |
| Bảng `Ranking 10` | `p080` | ruy-băng `#d98d77`, nền cột 1 `#fcf5f3` | nhãn nghiêng `#c26a52` (4.6:1), cột số nền `#fcf5f3` + vòng trắng | `#b9624a` / `#262123` | Đường kẻ ngang mảnh, số `01` nằm trong vòng tròn trắng |

### 2.2. Sai lệch đo được giữa bản hiện tại (hoặc bản nháp v1) và bản in gốc

| # | Khu vực | Hiện tại / Bản nháp v1 (SAI) | Bản in gốc (ĐO TRÊN LƯỚI 8PX @860W) |
|---|---|---|---|
| 1 | **Tỉ lệ cột `해설`** (`p127`, `p093`) | `2.6fr : 1fr` (72% : 28%) | Cột trái `x=48..550` (`502px`), đường kẻ `x=568`, lề trái chữ `해설` `x=592..800` (`232px` gồm `24px` đệm) → **`2.1fr : 1fr`** (~68% : 32%), `gap: 24px` |
| 2 | **Kiểu khung `해설`** (`p127`, `p130`, `p093`) | Viền trái `border-l border-dashed` màu đỏ rượu, bắt đầu ở câu 1; mỗi block tự nối nét | **Khung chữ L bo góc trên trái `╭──`** (`border-top` + `border-left`, `border-top-left-radius: 20px`), **nét liền `1px solid #c7c3c5`**, bắt đầu ngang hàng nhãn `읽기 10번 \| 기출문제`, viên thuốc `해설` (`46×18px`, `rounded-full`) **nằm vắt ngang lên thanh ngang đỉnh khung**, nét dọc chạy liền mạch xuống tận cuối phần giải. Trang tiếp nối (`p093`) chỉ có nét dọc liền không lặp viên thuốc |
| 3 | **Màu dòng `❸` trong `해설`** (`p127` Q2) | Bản nháp v1 mô tả tô đỏ cả dòng `❸ 60대 < 40대 정답` | Chỉ **`❸`** (vòng tròn đặc đỏ, số trắng) và chữ **`정답`** màu đỏ rượu; biểu thức **`60대 < 40대`** ở giữa vẫn là **mực xám đen bình thường** |
| 4 | **Vị trí nguồn đề `TOPIK Ⅱ 〈...〉`** (`p127`, `p093`, `p135`) | Đang vẽ trong cột `해설` bên phải | Luôn căn phải ở **đáy cột câu hỏi bên trái** (`x=420..550`), cỡ `11px` màu `#6b6a72` |
| 5 | **Dẫn chứng đa sắc `🅐 🅑 🅒`** (`p092`, `p093`, `p240`) | Chưa có trong bản nháp v1 (chỉ nghĩ có màu đỏ) | Đoạn văn đọc hiểu dùng 3 màu huy hiệu tròn đặc `🅐` (chàm), `🅑` (xanh lá), `🅒` (hồng tím) + câu chữ cùng màu + màu đỏ gạch cho câu khác, khớp 1-1 với `not A / not B / not C` bên cột `해설` |
| 6 | **Hình học mũi tên cong** (`p127`, `p134`, `p135`) | Bản nháp v1 chỉ thiết kế 1-1 đơn giản đầu tam giác đặc | Bản in có **3 mẫu hình học**: (a) cung trái đơn, (b) cung trái trỏ tới **ngoặc gộp `{` cho 2 nhãn biểu đồ** (`월급 12%` + `적성 13%`), (c) cung **phải từ cuối dòng chữ** (`④ ...반을 넘는다.` → `근무 조건 48%`) và cung **từ cụm ngoặc trong 원고지 đi lên** biểu đồ/hộp thông tin; đầu mũi tên là **chữ V hở (`<`)**, gốc có **chấm tròn `r=1.5px`** |
| 7 | **Đầu chương `RecipeChapterHeader`** (`p126`, `p202`, `p240`) | Tam giác `Chapter` nhét bên trong băng hanji cao `176px`; số `"7"` `font-light` (`300`); dải scrim đen dày phía trái | **Tam giác `Chapter` nhô hẳn lên trên băng hanji** (`y=32..80` trong khi băng hanji chỉ nằm `y=64..168`, cao **`104px`**, rộng `~91.6%` sát mép trái); góc `창살` chạm `y=0`; số `"7"` **đậm (`font-weight: 700`)**; vạch đứt trắng chỉ nằm bên trong chiều cao băng; bỏ khối scrim chữ nhật dày (thay bằng text-shadow mềm rất nhẹ quanh số `"7"` nếu cần tương phản) |
| 8 | **Thẻ `황금 레시피`** (`p126`, `p202`, `p240`) | Thẻ chỉ bọc chữ bước `1, 2, 3`, bỏ rơi hộp ví dụ `<그래프>` ra ngoài; khoảng cách nồi thưa | Một thẻ bo tròn đổ bóng mềm bao trọn các bước nồi (bước dọc gọn ~32px/hàng, trang chỉ 1 đoạn thì 1 nồi đặc không số) **cùng hộp ví dụ đi kèm**; câu `★ 읽지 말고 확인합시다.` đỏ đậm căn giữa, hàng `① 비교 ② 비교 ③ 비교 ④ 비교` xếp ngang 1 hàng dưới hộp |
| 9 | **Đầu mục `예상문제`** (`p128`, `p131`, `p136`) | Hiện đang đóng khung cả 3 cạnh cao bằng chữ | Là **ngoặc mở phía trên (`┌──────────┐`)** rộng hết trang, viền `1.5px solid #c66e77`, 2 chân đứng cao `~40px` (không viền dưới), chữ `예상문제` đậm cỡ `24px` nằm lệch trái bên trong |
| 10 | **Tai nghe audio (`headphoneAudioStrategy`)** (`p131`, `p055`) | Toàn bộ SVG tô 1 màu đỏ `currentColor` | **2 tông màu**: vòm tai nghe và số track (`18`, `05`) màu than `#4a4648`, **chỉ 2 ốp tai** màu đỏ gạch `#a83e40` |
| 11 | **Bìa `실전모의고사` (`exam-cover`)** (`p139`) | Nhét tất cả vào 1 hộp nền đen xám góc vuông | Nền **giấy trắng**, 4 tầng căn giữa dọc: (1) dòng nhỏ cách chữ `한·국·어·능·력·시·험·T·O·P·I·K·Ⅱ` căn phải trên mép hộp, (2) hộp bo góc `16px` nền than `#3a3e39` chữ trắng đậm `실전모의고사` (không giãn tracking quá rộng), (3) hai đường kẻ ngang mảnh kẹp chữ lớn đen đậm `TOPIK Ⅱ (3급)` trên giấy trắng, (4) thanh chữ nhật xám nhạt `#c4c4c4` ghi `듣기, 쓰기, 읽기` |
| 12 | **Lựa chọn ngắn 1 hàng (`p092` Q19) & Nhãn biểu đồ (`p128`) & Bảng `Ranking 10` (`p080`)** | 4 phương án ngắn luôn xếp dọc 4 hàng; biểu đồ thiếu hộp đen góc dưới phải `4~14세... 대상`; bảng `Ranking` kẻ ô vuông kín | Phương án 1 từ (như `① 비록 ② 물론 ③ 만약 ④ 과연`) hỗ trợ xếp ngang 4 cột khi bật; biểu đồ hỗ trợ nhãn `badge` nền `#525256` góc dưới phải; bảng `Ranking 10` dùng ruy-băng nghiêng `#c26a52` + nền cột 1 `#fcf5f3` + số trong vòng trắng + chỉ kẻ ngang mảnh |

---

## 3. Kiến trúc hệ thống Study-Guide Annotations (4 trụ cột)

Thiết kế tuân thủ triệt để nguyên tắc Core v2 ([ADR-0011](decisions/0011-ebook-template-kit-architecture.md)):
- **Mọi trường schema mới đều `optional()`** trên `./schema` v1 — 92 chương đã xuất bản (6 cuốn Tiếng Hàn tổng hợp + TOPIK II) pass kiểm tra 100% không cần di trú bắt buộc.
- **Tách rạch ròi tầng:** Schema/parser thuần ở `core/schema/` & `core/primitives/`, context & overlay đo DOM ở `core/study-guide/`, còn hình thức bản in riêng của sách nằm trong `series/topik/`.

```mermaid
flowchart LR
  subgraph Schema["core/schema (Zod v1 additive + migrator)"]
    P["ebookPageSchema\n+ studyGuideMode?\n+ evidenceLinks?"]
    B["page-note (+continuation?)\nexerciseItem (+sourceCitation?,\n+choiceLayout?, +displayModelInGrid?)\nchart (+captionBadge?)"]
  end

  subgraph Core["core/study-guide + core/primitives"]
    SG["StudyGuideProvider\n(visible, mode, toggle,\nactiveAnchorId)"]
    IT["book-inline-text.tsx\n==text==, ==a/b/c:text==,\n@A/@B/@C, [[id|text]]"]
    OV["EvidenceOverlay\n(ResizeObserver + fonts.ready\nSVG cubic Bézier + brace\n+ mobile chip fallback)"]
  end

  subgraph TopikKit["series/topik"]
    PL["createSplitAsidePageLayout\n(2.1fr : 1fr + section-anchored\n╭── [해설] ── frame)"]
    RN["recipe-notes.tsx\n(solid #c7c3c5 border,\n❸ red + dark expr + red 정답)"]
    PF["Print-Fidelity Kit\n(Opener, RecipeCard, YesangTab,\n2-tone Headphone, MockCover,\nWongoji model mode, Ranking)"]
  end

  P --> SG
  P --> OV
  B --> IT
  B --> PF
  SG --> PL
  SG --> OV
  SG --> IT
  PL --> RN
```

### Trụ cột 1: Khung `해설` chuẩn bản in (`╭── [해설] ────`) & Tỉ lệ cột `2.1fr : 1fr`

1. **Cấu trúc cột trong `core/strategies/page-layout.tsx` (`createSplitAsidePageLayout`):**
   - Tỉ lệ desktop cho TOPIK kit: `sm:grid-cols-[minmax(0,2.1fr)_minmax(0,1fr)] sm:gap-6` (~68% : 32%, ứng với `502px : 232px` ở `860px`).
   - **Căn đỉnh khung `╭── [해설] ────` ngang hàng `읽기 10번 | 기출문제`:** mở rộng `PairedRow.main` thành mảng `EbookBlock[]`. Khi một `section-heading` mà bộ sách nhận là tiêu đề được đội khung (vị từ `headingTakesAsideCap`; bộ TOPIK: `isRecipeHeading`, tức `level: 3` hoặc tiêu đề có ` | ` như `읽기 10번 | 기출문제`) đứng ngay trước một khối có `right-col` đi kèm mà bản thân `section-heading` chưa có `right-col` riêng, `pairAsideRows` gộp `section-heading` vào cùng cột trái của hàng đầu tiên đó (stack dọc với câu 1), nhờ vậy thanh ngang `╭── [해설] ────` tự động nằm **đúng ngang tầm `읽기 10번 | 기출문제`** như `p127` mà không bắt tác giả tạo `page-note` rỗng!
   - **Nối đường kẻ dọc liền mạch xuyên nhiều hàng:**
     - Đặt viền trái `1px solid var(--tr-haeseol-line)` trên cột `[data-region-aside]` ở mức grid track (chiều cao tự giãn 100% hàng) kèm cầu bù `sm:after:top-full` đúng `row-gap` giữa các hàng trong cùng một cụm (`data-aside-bridge-next="true"`, giữ đúng hợp đồng hình học của `codex-review-fixes.test.tsx`), tắt cầu ở mobile `< 640px`.
     - Hàng đầu cụm (không phải trang tiếp nối) có thêm `border-top: 1px solid var(--tr-haeseol-line)` và `rounded-tl-[20px]`, với viên thuốc `.tr-haeseol-pill` đặt `position: absolute; top: 0; left: 20px; transform: translateY(-50%)` (nằm vắt chính giữa đường kẻ ngang đỉnh khung!).
     - **Trang tiếp nối (`p093` sau `p092`) — không xung đột test cũ:** thêm trường optional **`continuation?: boolean`** vào `pageNoteBlockSchema.payload` và `EbookCoreKit['NoteCallout']`. Chỉ khi `continuation === true` mới vẽ đường kẻ dọc `1px solid var(--tr-haeseol-line)` không có góc bo/viên thuốc; một `page-note` `info` không tiêu đề không gắn `continuation: true` (như dòng nguồn cũ) vẫn ngắt cụm như `codex-review-fixes.test.tsx:421-448` đang khóa!
2. **Phân tích dòng trong `series/topik/model/recipe-lines.ts` (`explanationLines`):**
   - Dòng đáp án mở đầu `정답은 ③번`: tách `lead: '정답은 '`, `highlight: '③번'`, `rest`.
   - Dòng phương án đúng có số tròn đặc **`❶`–`❹`** (`^[❶❷❸❹]`):
     - Tách thành `kind: 'correct-option'` với `badge: '❸'`, `middle: '60대 < 40대'`, `tail: '정답'` (nếu kết thúc bằng `정답`).
     - Khi render: `<span className="tr-answer-badge">❸</span>` (đỏ rượu), `middle` màu mực chính bình thường (`--eb-ink`), `<span className="tr-answer">정답</span>` (đỏ rượu đậm). Khớp 100% `p127` Q2 và `p093` Q20!
   - Dòng nguồn `TOPIK Ⅱ 〈...〉` (**cấp item, không chỉ cấp block**):
     - Thêm trường optional **`sourceCitation?: string`** vào `exerciseItemSourceFields` (`core/schema/blocks/base.ts:38`) — vì trên cùng một trang/khối (như `p127` Q1=`52회`, Q2=`47회` hay `p093` Q20=`60회`/`52회`), mỗi câu thuộc một kỳ thi TOPIK khác nhau!
     - Truyền `sourceCitation` qua `QuestionPresentationStrategy` (`ChoiceOption` / chân mục câu hỏi) và `WriteSurfaceRenderProps` (từ `ExerciseChoiceView` / `ExerciseWriteView`), luôn đi qua `renderInlineEmphasis` (đáp ứng `inline-emphasis-guard.test.tsx`), render căn phải `text-[11px] leading-4 text-[var(--tr-source-ink)]` dưới **đáy cột câu hỏi bên trái** (đúng `p127`, `p093`, `p135`).
     - Giữ nguyên fallback đọc dòng `^TOPIK\s` trong `page-note` cho dữ liệu cũ chưa di trú.

### Trụ cột 2: Dẫn chứng nội tuyến đa sắc & Huy hiệu `🅐 🅑 🅒` (`core/primitives/book-inline-text.tsx`)

Mở rộng parser hiện có (`**bold**`, `__underline__`) theo hướng **tương thích ngược hoàn toàn** (không xung đột với dấu câu tiếng Hàn/Việt):

| Cú pháp trong chuỗi JSON | Kết quả render khi Study Guide BẬT | Kết quả khi Study Guide ẨN (`[data-study-guide="hidden"]`) | Kết quả `stripInlineEmphasis` (ARIA / text thuần) |
|---|---|---|---|
| `==mệnh đề==` | `<mark data-evidence="default" className="eb-ev-mark">` (chữ đỏ rượu `#a83947`, nền trong suốt, giữ nguyên font serif của đoạn văn, `font-weight: inherit`) | Trở về chữ thường (`color: inherit`), không lộ đáp án | `mệnh đề` |
| `==a:mệnh đề==` | `<mark data-evidence="a" className="eb-ev-mark">` (xanh chàm `#47437a`) | `color: inherit` | `mệnh đề` |
| `==b:mệnh đề==` | `<mark data-evidence="b" className="eb-ev-mark">` (xanh lá `#3f6f39`) | `color: inherit` | `mệnh đề` |
| `==c:mệnh đề==` | `<mark data-evidence="c" className="eb-ev-mark">` (hồng tím `#934565`) | `color: inherit` | `mệnh đề` |
| `@A` / `@B` / `@C` (hoặc ký tự Unicode `🅐` `🅑` `🅒`) | `<span data-evidence-badge="a\|b\|c" aria-hidden="true" className="eb-ev-badge">A</span>` (vòng tròn đặc `1.05em` màu khớp `a/b/c`, chữ trắng đậm) | `display: none` | `""` (gom khoảng trắng dư cạnh vị trí đã gỡ) |
| `[[anchorId\|văn bản]]` | `<span data-evidence-anchor={`inline:${anchorId}`}>{renderInner(văn bản)}</span>` (luôn dùng tiền tố chuẩn `inline:`) | Giữ nguyên `văn bản`, chỉ tắt màu dẫn chứng nếu có | `văn bản` |

> **Quy tắc văn phạm đệ quy & tránh đụng độ (`book-inline-text.tsx`):**
> - Chuyển từ `text.split(...)` phẳng sang bộ phân tách đệ quy gọn nhẹ (hỗ trợ lồng hợp lệ cả 2 chiều `[[id|==b:text==]]`, `==b:[[id|text]]==`, `**==text==**`, `[[id|**text**]]`); cặp dấu mở không đóng rơi về văn bản thuần an toàn.
> - Dấu `==...==` dùng ranh giới `(?<!=)==(?!=)` không tham lam nên **không làm hỏng dấu `=` đơn** trong tiếng Hàn (ví dụ `증가하다 = 늘다`); tiền tố màu chỉ khớp đúng `^(a|b|c):` nên `==시간: 10시==` không bị hiểu nhầm.
> - Dấu `@A`/`@B`/`@C` dùng ranh giới `(?<![A-Za-z0-9._%+-])@([ABC])(?![A-Za-z0-9])`: **không đụng địa chỉ email** (`user@ABC.com` trong `artifact-card`) hay từ tiếng Anh (`@App`), nhưng vẫn bắt chuẩn khi đứng liền trước chữ Hangul (`@A비밀번호`, `@B보안` như `p093`)!
> - `stripInlineEmphasis` bóc sạch mọi cú pháp mới và gom khoảng trắng đôi/đầu chuỗi do gỡ `@A` sinh ra.

### Trụ cột 3: Mũi tên cong neo theo DOM (`evidenceLinks` + `EvidenceOverlay`)

#### 3.1. Schema (`core/schema/evidence.ts`, gắn optional vào `ebookPageSchema`)

```ts
export const EVIDENCE_LINK_SIDES = ['left', 'right', 'top'] as const
export const EVIDENCE_VERDICTS = ['correct', 'incorrect', 'neutral'] as const
export const EVIDENCE_ANCHOR_MAX = 280 // đủ cho option-end:<120>:<120>

export const ebookEvidenceLinkSchema = z.object({
  linkId: scopedIdSchema,
  fromAnchor: z.string().trim().min(1).max(EVIDENCE_ANCHOR_MAX),
  toAnchors: z.array(z.string().trim().min(1).max(EVIDENCE_ANCHOR_MAX)).min(1).max(4),
  side: z.enum(EVIDENCE_LINK_SIDES).default('left'),
  verdict: z.enum(EVIDENCE_VERDICTS).optional(),
  label: z.string().trim().min(1).max(12).optional(), // ví dụ "(O)", "(X)"
  targetSummary: z.string().trim().min(1).max(80).optional(), // nguồn tiếng Hàn thuần (đạt language-purity.ts), dùng cho chip mobile 360px
  tone: z.enum(['reading', 'writing']).default('reading'),
})
```

- **Quy ước mã neo chuẩn (`data-evidence-anchor`):**
  - Phương án trắc nghiệm (mép trái hàng): `option:<itemId>:<optionId>`
  - Cuối văn bản phương án trắc nghiệm (mép phải chữ, cho cung `④` trên `p127`): `option-end:<itemId>:<optionId>` (đặt là `<span className="inline-block w-0 h-0 align-baseline" data-evidence-anchor=...>` **ngay bên trong `<span>` chữ** để đo chuẩn sau ký tự cuối kể cả khi phương án xuống 2 dòng!)
  - Nhãn lát cắt / cột / mục biểu đồ (chỉ cho block `chart` độc lập, **không** gom biểu đồ nhúng trong phương án): `chart:<blockId>:<categoryId>` — trên `LabelledPieChart` gắn vào `<text>` (KHÔNG gắn vào `<g>` có `<path d={label.leader}>` để `getBoundingClientRect()` trả đúng hộp chữ!)
  - Cụm chữ nội tuyến (đoạn đọc, tiêu đề, `sampleAnswer` trong 원고지 mẫu `p134`–`p135`): `inline:<anchorId>` (sinh từ `[[anchorId|...]]`)
- **Kiểm tra toàn vẹn trong `document.ts` (`superRefine`) & khả năng chịu lỗi của `migrator.ts`:**
  - Vì `SCOPED_ID_REGEX` cho phép dấu `:` trong `itemId`/`optionId`, `document.ts` **không dùng `.split(':')`** mà thu thập tập `Set<string>` các chuỗi anchor hợp lệ đầy đủ trên trang (duyệt qua `blocks`, `groups`, `exercise-set.parts`, và `extractInlineAnchorIds(...)` trên văn bản/đoạn đọc/`sampleAnswer`), rồi kiểm tra `validAnchors.has(...)`. Không trùng `linkId` trên trang; tối đa 20 liên kết/trang.
  - **`migrator.ts` (`tolerateUnknownBlocks: true`):** khi một block hỏng/lạ bị thay bằng `unsupported-block`, `migrator.ts` tự lọc bỏ các `evidenceLinks` trỏ vào anchor không còn tồn tại trên trang và làm sạch `studyGuideMode` lạ trong `sanitizePageShell`, bảo đảm **không làm rơi cả chương thành `invalid_document`**.

#### 3.2. Hình học vẽ SVG & Chống chồng chéo (`core/study-guide/evidence-overlay.tsx`)

1. **Ba mẫu hình học bám sát bản in (`p127`, `p134`, `p135`):**
   - **Cung trái đơn (`side: 'left'`, `toAnchors.length === 1`):** xuất phát từ mép trái nút `①`/`③`, vồng ra vùng đệm trái `gutter` theo làn `laneIdx` (mũi tên có khoảng cách dọc `|Δy|` lớn hơn tự động xếp ra làn ngoài hơn — giống hệt `①` trong cùng, `②` giữa, `③` ngoài cùng trên `p127`!), kết thúc ngay mép trái nhãn biểu đồ.
   - **Cung trái kèm ngoặc gộp 2 mục (`side: 'left'`, `toAnchors.length >= 2`):** tính hộp bao `[minY, maxY]` của tất cả mục đích (ví dụ `월급 12%` và `적성 13%`), vẽ **ngoặc móc cong dọc mềm `{`** ôm sát mép trái hai nhãn đó, rồi nối cung cong từ `②` vào **tâm ngoặc** — tái hiện chính xác Q1 `②` trên `p127`!
   - **Cung phải từ cuối dòng (`side: 'right'`):** xuất phát từ `option-end:<itemId>:<optionId>` (ngay sau chữ `...반을 넘는다.`) hoặc từ mép phải cụm trong 원고지, vồng rộng sang phải rồi uốn trái trỏ vào mép phải nhãn biểu đồ (`근무 조건 48%` trên `p127` hoặc `변화 이유` / `이용 목적` trên `p135`).
   - **Cung đi lên (`side: 'top'`):** dùng cho các cụm `(결혼문화연구소)`, `(20대 이상 성인 남녀 3,000명)` ở dòng đầu 원고지 `p134` vồng nhẹ lên hộp thông tin phía trên.
2. **Nét vẽ & đầu mũi tên chuẩn in:**
   - Đường cong: `stroke="var(--eb-evidence-arrow)"` (hoặc `--eb-evidence-arrow-write`; mũi tên của đáp án đúng đọc `--eb-evidence-arrow-correct`, bộ TOPIK gán bằng `--tr-answer`), `strokeWidth="1.1"`, `fill="none"`.
   - Gốc: chấm tròn đặc `<circle r="1.75" fill="currentColor" />`.
   - Đích: đầu chữ V hở (`M -5.5 -3.5 L 0 0 L -5.5 3.5`, `fill="none"`, `strokeWidth="1.2"`, xoay theo tiếp tuyến cuối đường cong Bézier!).
   - Nhãn `(O)` / `(X)`: chữ sans `11px`, đặt ở điểm lệch ngoài đường cong (không đè đường nét), với nền viền trắng halo `paint-order: stroke; stroke: var(--eb-paper); stroke-width: 3px` để luôn sắc nét.
3. **Tương tác, SSR & Chống vòng import (`core/study-guide/`):**
   - `core/study-guide/` chỉ import React và `core/schema/` — **tuyệt đối không import `core/kit/`** (chặn vòng import bắc cầu khi `core/strategies/page-layout.tsx` import `core/study-guide/`).
   - Bọc an toàn `typeof ResizeObserver !== 'undefined'` và `document.fonts?.ready`, bỏ qua các anchor có `width === 0 && height === 0` trong jsdom/SSR, gom nhịp qua `requestAnimationFrame` → không lệch hydration, không lỗi jsdom.
   - Khi hover hoặc focus vào một phương án (hoặc cụm neo), liên kết tương ứng đậm lên (`strokeWidth: 1.7`) và các mũi tên khác dịu xuống (`opacity: 0.28`) — đặc biệt hữu ích cho trang nhiều mũi tên như `p135`.
   - **Mobile `< 640px` (`360px`):** SVG overlay tự ẩn (`hidden sm:block`); ngay dưới các phương án có liên kết hiện chip dẫn chứng gọn (`→ 직업의 안정성 16% (X)`) khi Study Guide bật, bảo đảm **0px tràn ngang**.

### Trụ cột 4: `StudyGuideContext` & Chế độ sư phạm (`core/study-guide/context.tsx`)

- Trường optional mới trên `ebookPageSchema`: `studyGuideMode?: 'worked-example' | 'after-check'`. Khi trang có `evidenceLinks` nhưng không ghi `studyGuideMode`, mặc định `'worked-example'`.
- Khi trang không có `evidenceLinks`, không có đánh dấu `==...==` / `@A..@C`, và không khai báo `studyGuideMode`: **không hiện thanh công tắc**, giữ nguyên 100% trải nghiệm cũ.
- **Vị trí thanh công tắc:** render **1 lần ở đầu trang** bên trong `StudyGuideProvider` / `pageLayout` (hoạt động đồng nhất ở cả TOPIK kit lẫn Reading fallback, không gắn nhầm vào `LabelFrame` của `황금 레시피`).
- **Quy tắc trạng thái `worked-example` vs `after-check`:**
  - **`worked-example` (`기출문제`):** mặc định `visible = true`. Nút toggle `aria-pressed` ghi `ebook.studyGuide.hide` (*"Ẩn hướng dẫn để tự làm"*) ↔ `ebook.studyGuide.show` (*"Hiện hướng dẫn"*). Khi ẩn: `data-study-guide="hidden"` tắt màu dẫn chứng, ẩn huy hiệu `🅐 🅑 🅒`, ẩn lớp mũi tên SVG và thay nội dung cột `해설` bằng gợi ý gọn `ebook.studyGuide.hiddenHint` (*"Bấm Hiện hướng dẫn để đối chiếu"*).
  - **`after-check` (`예상문제`):** mặc định `visible = false`. Tính trạng thái đã kiểm tra từ `host.answers` bằng đúng bộ lọc phiên bản như `exercise-session.tsx:166` (bỏ qua `state.outdated || state.exerciseVersion !== block.exerciseVersion`):
    - **Cấp từng khối bài tập:** khối nào đã có ít nhất 1 mục `checked === true` thì mở khóa `해설` / dẫn chứng của riêng khối đó (không làm lộ câu 2 khi người học mới kiểm câu 1!).
    - **Cấp trang (`evidenceLinks`):** tự mở khi mọi khối có nút Kiểm tra trên trang đã được kiểm; khi người học bấm **Làm lại (Reset)** làm `checked` về `false`, tự động ẩn lại.
    - **Chống bế tắc trên bài viết tự do (`p136`, không có `sampleAnswer` nên `showCheckButton = false`):** nếu trang `after-check` không có mục nào bật được nút Kiểm tra, vẫn hiện nút `ebook.studyGuide.show` cho người học chủ động mở hướng dẫn khi cần.
- **Nối đủ 3 khóa i18n (`ebook.studyGuide.hide`, `ebook.studyGuide.show`, `ebook.studyGuide.hiddenHint`) ở cả 4 vị trí:** `core/host/runtime-host.ts` (`EBOOK_HOST_MESSAGE_KEYS` + `DEFAULT_EBOOK_I18N`), `apps/web/src/features/ebooks/screens/ebook-host-config.ts`, `apps/web/src/l10n/messages/ebooks.ts` (`vi`, `en`, `ko`), và `apps/web/src/app/dev/ebook-lab-page.tsx` (`LAB_MESSAGES`).

---

## 4. 11 hạng mục chỉnh chuẩn bản in (từ kiểm toán lưới 8px)

Áp dụng trực tiếp trong kit của TOPIK, nay ở `packages/ebook-templates/src/series/topik/` (và 2 mở rộng optional sạch ở `core/`):

1. **`RecipeChapterHeader` (`series/topik/ui/headings.tsx`, `ui/ornaments.tsx`, `styles/page.css`):**
   - Tách lớp vỏ ngoài có đệm đỉnh `pt-8` (`32px`) đặt `ChapterTriangle` nhô lên trên băng hanji + `LatticeCorner` chạm đỉnh `y=0`, còn bản thân `[data-tr-opener]` là **băng hanji** giữ nguyên `overflow-hidden` (đảm bảo `topik-recipe-kit.test.tsx:87` không bị phá!), cao gọn `min-h-26 sm:min-h-28` (~`104–112px` ở desktop thay vì `176px`), rộng `sm:w-[92%]` sát mép trái, bo góc phải `rounded-r-2xl` (`16px`).
   - Họa tiết chữ Hunminjeongeum chỉ phủ `20%` mép phải băng.
   - Số chương `"7"` đổi từ `font-light` sang **`font-bold` (`700`)**, bỏ dải scrim chữ nhật tối nặng (`.tr-opener-scrim`), thay bằng bóng chữ mềm cực nhẹ sát nét số để chữ trắng vẫn dễ đọc mà mặt giấy hanji trong trẻo như sách in.
   - Đường đứt dọc trắng (`border-l-2 border-dashed`) chỉ chạy bên trong chiều cao băng hanji giữa số và tiêu đề.
   - Giữ nguyên bảng màu `quaternary` đã có trong `palette.css:163-189`, bổ sung `'quaternary'` vào `LAB_ACCENTS` ở `ebook-lab-page.tsx`.
2. **`RecipeCard` (`series/topik/ui/recipe-notes.tsx`, `core/strategies/page-layout.tsx`, `series/topik/styles/recipe.css`):**
   - Thu gọn bước dọc của danh sách nồi (`gap-2.5`, biểu tượng nồi `size-7` gọn gàng hơn).
   - **Gom `tip` + `example-box` liền kề bằng tầng layout (KHÔNG dùng `:has(> div)` bị `architecture-guard.test.ts:204-215` cấm):** bộ TOPIK khai báo cặp đó cho `createSplitAsidePageLayout` qua `deriveFrames` (`deriveRecipeFrames` ở `series/topik/strategies/page-layout-strategy.tsx`) và tự vẽ khung qua `renderFrame`: cặp block liền kề `[page-note(tone='tip'), example-box]` được bọc chung trong một `<div data-tr-recipe-group="" className="tr-recipe-card ...">` (Core không còn cờ `groupRecipeExample` và không viết class `tr-`), sao cho các bước nồi + `<그래프>` + `★ 읽지 말고 확인합시다.` (đỏ đậm căn giữa) + hàng ngang `① 비교 ② 비교 ③ 비교 ④ 비교` nằm gọn trong **1 thẻ bo tròn đổ bóng mềm** như `p126`.
   - Nhãn gợi ý từ vựng `어휘와 표현(p.17)을 미리 공부하자!` (`tone: 'warning'`): thu nhỏ xuống `text-xs font-bold` + nồi đặc `size-4` + thụt lề ngang hàng đoạn dẫn `▶`.
3. **`YesangTab` (`series/topik/ui/headings.tsx`, `styles/page.css`):**
   - Sửa thành **ngoặc mở phía trên (`┌──────────┐`)**: viền trên + 2 chân dọc dày `1.5px` màu `#c66e77`, chiều cao gọn `min-h-10` (`~40px`), chữ `예상문제` cỡ `text-2xl font-extrabold` lệch trái bên trong, không viền dưới.
4. **`headphoneAudioStrategy` (`series/topik/strategies/audio-trigger-strategy.tsx`):**
   - Tách SVG thành **2 màu**: `<path>` vòm tai nghe dùng `--tr-headphone-arch` (`#4a4648` sáng / `#c4c2cc` tối), số track dùng cùng màu than, **2 `<rect>` ốp tai** dùng `--tr-track` (`#a83e40` sáng / `#f08f8a` tối). Giữ vùng chạm tối thiểu `44×44px`.
5. **`examPaperQuestionStrategy` (`core/strategies/contracts.ts`, `core/blocks/exercise-choice.tsx`, `series/topik/strategies/question-strategy.tsx`):**
   - Mở rộng `QuestionPresentationStrategy`: thêm `choiceLayout?: 'stack' | 'row'` vào `ChoiceList`, thêm `itemId` vào `ChoiceOption`, và `sourceCitation?: string` cho chân mục câu hỏi.
   - Giữ đệm trái chọn đáp án đã sửa ở PR #923 (`-ml-2.5 px-2.5 w-[calc(100%+0.625rem)]`) cho `'stack'`; **tắt phần tràn âm này khi `choiceLayout === 'row'`** (tránh đè vào rãnh cột trong lưới 4 cột ngang `grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2` như `p092` Q19!).
   - Gắn `data-evidence-anchor="option:<itemId>:<optionId>"` trên dòng phương án và `<span data-evidence-anchor="option-end:<itemId>:<optionId>">` là span nội tuyến rộng 0 bên trong chuỗi `{label}`.
   - Render `sourceCitation` căn phải dưới đáy cột trái (qua `renderInlineEmphasis`).
6. **`PrintChartView` & `ScreenChartView` (`core/schema/chart.ts`, `core/blocks/chart-*.tsx`, `core/strategies/chart-*.tsx`):**
   - Thêm trường optional `captionBadge?: string` trên `chartPayloadSchema` (tiếng Hàn thuần đạt `language-purity.ts`, kèm khóa dịch optional `chart:<blockId>:captionBadge` trong `ids.ts`/`document.ts`, đi qua `renderInlineEmphasis`/`stripInlineEmphasis`, render trên **cả `PrintChartView` lẫn `ScreenChartView`** để không mất nội dung khi ở Reading mode!): ở Print mode vẽ dải chữ nhật nền `--tr-chart-tag-bg` (`#525256`) chữ trắng sát góc dưới phải khung biểu đồ (`p128`).
   - Truyền `blockId` + `categoryIds` vào `LabelledPieChart`, `VerticalChart`, `HorizontalChart`; gắn `data-evidence-anchor="chart:<blockId>:<categoryId>"` trực tiếp lên phần tử chữ nhãn (`<text>` trên pie, không dính `<path d={label.leader}>`).
   - Tinh chỉnh màu cột in mặc định của TOPIK kit (`#3f3f44`, `#8e8e93`, `#5b5b60`, `#747478`) đạt toàn bộ ngưỡng tương phản & khoảng cách `oklab` của `tests/chart-palette.test.ts`.
7. **`exam-cover` (`series/topik/ui/headings.tsx`, `styles/exam.css`):**
   - Truyền `pageKind` từ `PageFrame` xuống `RecipeChapterHeader` qua context nội bộ nhẹ (`PageKindContext`). Khi `pageKind === 'exam-cover'`, dựng đúng **4 tầng trên nền giấy trắng** như `p139` (vẫn giữ `<h1>실전모의고사</h1>` để pass `topik-recipe-kit.test.tsx:78`, tự tách `subtitle` dạng `"TOPIK Ⅱ (3급) · 듣기, 쓰기, 읽기"` theo dấu `·` thành tầng 3 và tầng 4):
     1. Dòng nhỏ căn phải trên mép hộp (`한·국·어·능·력·시·험·T·O·P·I·K·Ⅱ`).
     2. Hộp bo góc `rounded-2xl` (`16px`) nền `#3a3e39` chữ trắng đậm `<h1>실전모의고사</h1>`.
     3. Hai đường kẻ ngang mảnh `1px` kẹp tiêu đề lớn `TOPIK Ⅱ (3급)` trên giấy trắng.
     4. Thanh chữ nhật xám `#c4c4c4` căn giữa ghi `듣기, 쓰기, 읽기`.
8. **`wongojiWriteStrategy` (`core/schema/blocks.ts`, `core/strategies/contracts.ts`, `core/blocks/exercise-write.tsx`, `series/topik/strategies/write-surface-strategy.tsx`):**
   - Tái sử dụng trường **`sampleAnswer`** sẵn có của mục `exercise-write` (đã được miễn kiểm ngôn ngữ ở `language-purity.ts:24` và nối sẵn vào `grading.ts`) + chỉ thêm cờ boolean optional **`displayModelInGrid?: boolean`** (không tạo thêm trường trùng lặp `modelAnswer`!).
   - Truyền `itemId`, `sampleAnswer`, `displayModelInGrid`, `sourceCitation` qua `WriteSurfaceRenderProps`:
     - Khi `displayModelInGrid === true` và `studyGuide.visible === true`: điền `sampleAnswer` thẳng vào lưới 원고지 20 cột (gộp số 2 chữ số như `20`, `00`, `80` vào 1 ô, gắn `data-evidence-anchor="inline:<id>"` lên cụm `[[id|...]]` để nối mũi tên `p134`–`p135`), ẩn `<textarea>` & `BookWriteCounter` và cung cấp `<p className="sr-only">{stripInlineEmphasis(sampleAnswer)}</p>` cho trình đọc màn hình!
     - Khi `studyGuide.visible === false`: chuyển mượt sang lưới nhập trống + `<textarea>` + `BookWriteCounter` để người học tự viết.
   - Viền ô 원고지 đổi sang `#c8c6ca` mảnh gọn với khoảng cách dòng đôi `5px` đúng `p134`/`p136`.
9. **`RankingTable` (`series/topik/ui/ranking-table.tsx`, `ui/ranking-table-layouts.tsx`, `styles/exam.css`, `styles/blocks.css`):**
   - Ruy-băng `Ranking 10` dùng dáng nghiêng màu `#c26a52` (`clip-path` góc vát nhẹ), bỏ viền dọc nặng, chỉ kẻ đường ngang mảnh, cột thứ tự có nền ấm `#fcf5f3` và số `01`, `02` nằm trong vòng tròn trắng (`p080`).
10. **`SectionNumber` (`series/topik/ui/headings.tsx`):**
    - Thu gọn hộp số `[ 1 ]` từ `size-10` về `size-7` (`28×28px`, viền `1.5px`) cho cân tỉ lệ với chữ tiêu đề như `p126`/`p240`.
11. **Độc lập chuỗi dịch & khoảng cách dọc (`series/topik/styles/page.css`):**
    - Đảm bảo mọi dòng dịch tiếng Việt trong `reading-passage` và `dialogue` luôn dùng `--tr-sans` (không thừa hưởng serif).
    - Khoảng cách giữa 2 câu hỏi liên tiếp trong `기출문제` đạt `40–48px` (`mt-10`) đúng nhịp thoáng của `p127`.

---

## 5. Ranh giới an toàn & Tương thích ngược

| Khía cạnh | Cam kết | Cách kiểm chứng |
|---|---|---|
| 6 cuốn Sơ/Trung/Cao cấp | **0 dòng thay đổi** ở `volumes/seoul-korean/`, `core-regression-baseline` xanh 100% | `core-regression-baseline.test.tsx` + `architecture-guard.test.ts` |
| 92 chương đang phát hành trên Supabase | Mọi trường schema mới đều `optional()`; không đổi `schemaVersion` | Chạy `ebookChapterDocumentSchema.safeParse` trên toàn bộ fixture hiện có |
| Không comment trong `apps/web/src` (SC49) | Mọi thay đổi i18n ở `apps/web/src` sạch comment | `pnpm lint` (`check-structure` + `check-ui`) |
| Tràn ngang & WCAG AA | 360px & 1440px, Sáng & Tối, 0 tràn ngang, tương phản chữ ≥ 4.5:1 | Đo Chromium thực + chụp đối chiếu song song **Bản in ↔ App** |
| Kiến trúc không vòng import | `core/study-guide` không import `volumes/*`, `core/primitives` không import `core/kit` | ESM standalone import test + `architecture-guard.test.ts` |

---

## 6. Kế hoạch thực hiện theo trình tự SDLC (WBS)

Mọi bước chỉ bắt đầu **sau khi chủ dự án duyệt bản thiết kế này**:

| Mã WP | Giai đoạn SDLC | Nội dung công việc | Tiêu chí xong |
|---|---|---|---|
| **WBS-EBK-SG-01** | Design (hiện tại) | Hoàn thiện tài liệu thiết kế chuẩn bản in (đo 8px grid + RGB mẫu), rà soát độ kín với Builder Check, trình chủ dự án duyệt | Chủ dự án đồng ý thiết kế |
| **WBS-EBK-SG-02** | TDD Red — Schema, Migrator, Parser & `after-check` | Viết unit test đỏ trước cho: (a) `evidenceLinks` (`max 280`, kiểm membership không `.split(':')`), `studyGuideMode`, `page-note.continuation`, `sourceCitation` cấp item, `choiceLayout`, `captionBadge` (+ khóa dịch), `displayModelInGrid`; (b) `migrator.ts` tự lọc `evidenceLinks` mồ côi khi `tolerateUnknownBlocks: true`; (c) parser đệ quy `==...==`, `==a/b/c:...==`, `@A/@B/@C` (không đụng email/`=`), `[[id\|text]]` (`inline:`) + `stripInlineEmphasis` + `inline-emphasis-guard`; (d) `explanationLines` (`❸` + biểu thức mực thường + `정답` đỏ) và `StudyGuideContext` (`worked-example`, `after-check` từng khối, outdated, reset, bài viết tự do) | Toàn bộ test mới chạy và FAIL đúng lý do chưa implement |
| **WBS-EBK-SG-03a** | Implement — Core Schema, Migrator & Inline Parser | Cài đặt `core/schema/evidence.ts`, mở rộng `blocks.ts`/`chart.ts`/`ids.ts`/`document.ts`/`migrator.ts`, nâng cấp `book-inline-text.tsx` thành parser đệ quy, thêm 3 khóa i18n vào `core/host/runtime-host.ts` | Toàn bộ test schema, migrator, parser, `inline-emphasis-guard` xanh 100% |
| **WBS-EBK-SG-03b** | Implement — Contracts, Block Anchors, `StudyGuideContext` & `EvidenceOverlay` | Mở rộng `core/strategies/contracts.ts`, nối neo DOM & props trong `core/blocks/{exercise-choice,exercise-write,chart-block,chart-pie,chart-svg}.tsx`, `core/strategies/{chart-print,chart-screen,page-layout}.tsx`, `core/renderer/ebook-chapter-renderer.tsx`, và xây `core/study-guide/{context,evidence-overlay}.tsx` (3 dạng cung + chip mobile 360px, không import `core/kit/`) | Test `StudyGuideContext` + `EvidenceOverlay` + ESM standalone import xanh 100% |
| **WBS-EBK-SG-04** | TDD Red → Green — Khung `해설` & 11 hạng mục chuẩn bản in TOPIK Kit | Viết test DOM/hình học cho khung `╭── [해설] ────` (`2.1fr : 1fr`, nét liền `#c7c3c5`, pill trên thanh ngang, `continuation: true`, giữ `codex-review-fixes.test.tsx`), 11 hạng mục bản in (`RecipeChapterHeader`, `RecipeCard` nhóm `tip+example-box`, `YesangTab`, tai nghe 2 màu, `exam-cover` 4 tầng, `wongoji` dùng `sampleAnswer` + `displayModelInGrid`, `choiceLayout: 'row'`, `captionBadge`, `RankingTable`) và cài đặt | Test kit + `chart-palette.test.ts` + `core-regression-baseline` + `architecture-guard` xanh 100% |
| **WBS-EBK-SG-05** | Tích hợp App Web & Fixture đối chiếu mẫu | Nối đủ 3 khóa i18n ở `ebook-host-config.ts`, `l10n/messages/ebooks.ts` (`vi`/`en`/`ko`), `ebook-lab-page.tsx` (+ `'quaternary'` vào `LAB_ACCENTS`); thêm fixture trình diễn riêng `TOPIK_RECIPE_SHOWCASE_DOCUMENT` (không làm lệch bộ đếm của `TOPIK_RECIPE_SAMPLE_DOCUMENT`) phủ đủ 6 mẫu in (`p126`, `p127`, `p092`–`p093`, `p128`/`p131`, `p134`, `p139`) | Fixture pass strict Zod + `language-purity`, Dev Lab chạy mượt Sáng/Tối |
| **WBS-EBK-SG-06** | Đối chiếu thị giác song song Bản in ↔ App | Chụp Chromium thật ở 1440px & 360px (Sáng + Tối), ghép ảnh **song song Bản in ↔ App** (kèm kiểm tra hình học: 0 tràn ngang, độ thẳng đường kẻ `해설`, vị trí mũi tên/ngoặc, khoảng đệm chọn đáp án) | Bộ ảnh đối chiếu sạch lỗi hiển thị |
| **WBS-EBK-SG-07** | Review đối kháng (Codex) | Gửi toàn bộ diff + ảnh đo sang worker Codex phản biện độc lập; sửa triệt để mọi phát hiện `[CRITICAL]`/`[IMPORTANT]`/`[MINOR]` có cơ sở cho tới khi **ĐẠT** | Codex kết luận **ĐẠT** |
| **WBS-EBK-SG-08** | Cổng kiểm chứng & PR | Chạy `pnpm gate --base origin/main` (ghi rõ "e2e đang tắt"), mở PR và báo chủ dự án | `pnpm gate` xanh 100% |

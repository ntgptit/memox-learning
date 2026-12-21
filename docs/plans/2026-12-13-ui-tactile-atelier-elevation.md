# M29 — Kế hoạch nâng tầm UI toàn app (Tactile Study Atelier ×100)

- **Ngày lập:** 2026-12-13
- **Cơ sở đo đạc:** Commit production `0a0a93526` (PR #813), nhánh `main`.
- **Ảnh hiện trạng toàn app:** `.verify-screen/production-by-object/` (173 lượt chụp = 100 route + 73 state, 543 ảnh PNG ở `light`, `360 × 800` và `1920 × 1080`, gom theo 27 đối tượng + 1 màn 404, mục lục tại `.verify-screen/production-by-object/INDEX.md`).
- **Trạng thái:** ✅ Chủ dự án đã duyệt `Q29.1`–`Q29.6` theo mặc định ngày 2026-12-13 ("Làm đi"); đang triển khai trên nhánh tích hợp `m29/tactile-atelier`.
- **Liên kết nguồn sự thật:** [`DESIGN.md`](../../DESIGN.md), [`docs/architecture/shadcn-rules.md`](../architecture/shadcn-rules.md), [`docs/plans/wbs.md`](wbs.md), [`docs/screens/screens.yaml`](../screens/screens.yaml), [`docs/screens/objects.yaml`](../screens/objects.yaml).

---

## 1. Hiện trạng & Kết quả rà soát tổng thể bản production (`0a0a93526`)

### 1.1. Tóm tắt số đo tự động

| Hạng mục kiểm tra | Phạm vi | Kết quả thật trên `0a0a93526` |
|---|---|---|
| `node scripts/check-ui.mjs` | 22 luật code SC1–SC49 | **OK** (baseline 0, không vi phạm mới) |
| `node scripts/check-structure.mjs` | Cấu trúc thư mục, cỡ file, luật tài liệu G1–G5 | **OK** (408 vi phạm baseline: 403 `G5` ảnh tài liệu, 1 `U2`, 4 `U3`) |
| `node scripts/showcase-coverage.mjs` | Phủ component trên `/dev` | **OK** (33/33 `components/ui`, 25/25 vật thể `shared/ui`) |
| `node scripts/unused-messages.mjs` | Khoá i18n `vi` / `en` | **OK** (4.071 ids, 0 thừa, 546 dynamic) |
| `python -m ui_inventory routes --site all --check` | Sổ đăng ký màn & công thức state | **OK** (0 lỗi; 100 route, 5 skipped, 73 state recipes tường minh) |
| Kiểm tương phản toàn bộ token `index.css` | Mọi cặp sáng/tối (AA 4.5:1, UI 3:1, rail 1.16:1) | **OK** (0 cặp trượt) |
| `verify:screen --final --phone-height 640` | 6 màn cốt lõi (`/study`, `/decks`, `/exams`, `/stories`, `/classes`, `/admin`) | **5/6 clean**; `/study` đỏ 2 hàng (`1440 light/dark empty`) |
| `verify:screen --widths 768,1024` | 4 màn cốt lõi (`/study`, `/decks`, `/exams`, `/stories`) | **3/4 clean**; `/study` đỏ 4 hàng ở `768 px` |
| `verify:screen --text-size xl` (`360, 1440`) | 4 màn cốt lõi (`/study`, `/decks`, `/exams`, `/stories`) | **0/4 clean** (tràn ngang, đè điều khiển, cắt chữ) |
| `verify:screen --routes-file` (`light`, `360, 1920`) | Toàn bộ **100 route + 73 state** (173 lượt, 543 ảnh) | **172/173 clean**; 1 màn đỏ (`/stories/$storyId` ở `360 light data`) |

### 1.2. Danh sách 10 lỗi cụ thể phát hiện trên `0a0a93526` (nặng nhất trước)

1. **Cỡ chữ Rất lớn (`--text-size xl`) gây tràn ngang, đè điều khiển và cắt chữ trên cả 4 màn chính:**
   - `/decks` (`360 px`): `horizontal scroll`, 9 phần tử tràn khỏi viewport (hàng `Tabs` + nút Nhập/Tạo vượt mép phải); nút `⋯` trên `DeckCover` đè che chip `EN → VI`; `object-word-cut "negotiate"`; `orphan "Đã thuộc 100%"`.
   - `/study` (`360 px`): 1 phần tử tràn khỏi viewport; (`1440 px`): `object-word-cut "negotiate"` và `dead space 161 px`.
   - `/stories` (`360 px`): 1 phần tử tràn khỏi viewport, `control-cut "Trung cấp 1"`, `"Trung cấp 2"` trên `StoryBook`, `short-heading-wraps`.
   - `/exams` (`360 px`): 1 phần tử tràn khỏi viewport.
   - *Luật:* `DESIGN.md` "Sàn chất lượng", `shadcn-rules.md` SC0.
2. **Khoảng trống chết (`dead space`) trong Hero `/study` ở `1440 px`:**
   - `band/hero2/txt` ở `1440 light/dark empty` (có bài giao): khoảng trống dọc **132 px** (> ngưỡng 128 px) giữa mô tả và nút `"Làm bài >"`; ở `xl` lên tới **161 px**.
   - *Luật:* `verify-screen-dead-space.mjs`, `DESIGN.md` Luật 4.
3. **Hai khía vé lớp (`ClassTicket`) biến thành 2 chấm đen trên Hero nền tím đêm:**
   - `apps/web/src/shared/ui/objects/class-ticket.tsx:7-8, 36-37` vẽ khía bằng 2 `<span>` tròn tô `bg-background`/`bg-muted` (`#121024`), lệch màu nền tím xanh có lưới của Hero.
   - *Luật:* `DESIGN.md` "Vật thể của bốn trụ cột".
   - *Sửa:* Khoét trong suốt bằng CSS `mask-image: radial-gradient(...)`.
4. **Vòng focus của biểu đồ Recharts gần như vô hình:**
   - `apps/web/src/shared/styles/behaviour.css:167-171` đặt `outline: 2px solid var(--color-accent)` (`#ece7fd` sáng ~1.2:1, `rgb(139 120 255 / 0.16)` tối — sót từ hệ token cũ).
   - *Luật:* WCAG 1.4.11, `DESIGN.md` "Vòng focus".
   - *Sửa:* Gỡ ghi đè hoặc đổi sang `var(--ring)`.
5. **Biến CSS `--color-error-emphasis` không tồn tại (code/CSS chết):**
   - `apps/web/src/shared/styles/behaviour.css:87` tham chiếu `--color-error-emphasis` không có trong `index.css`; `WRONG_FIELD_ANIMATION_CLASS` ở `shared/lib/answer-feedback.ts:10` không còn nơi dùng.
   - *Luật:* `shadcn-rules.md` SC11.
6. **Lệch chiều cao nút và lệch mép chữ trên `/stories/$storyId` (`360 light data`):**
   - Nút `"Đọc"` và `"Trong thư viện"` lệch chiều cao **4 px**; dòng `"214 lượt yêu thích"` lệch mép trái **4 px** so với `"Jimin theo bà đi tàu"`.
   - *Luật:* `DESIGN.md` "Sàn chất lượng" (`verify-screen-grid.mjs`, `verify-screen-geometry.mjs`).
7. **Lỗi lưới Luật 4 trên `/study` ở tablet `768 px`:**
   - `D groups 64 px apart, 56 px inside (rule 4)` và `C gaps 8.5 / 190.3 px` ở khối Hoạt động.
8. **Chia 2 cột sớm ở `md:` (`768 px`) thay vì `lg:` (`1024 px`):**
   - Còn ở `exam-hub-view.tsx:152`, `exam-result-view.tsx:129`, `exam-attempts-tab.tsx:176`, `home-learning-blocks.tsx:47`.
   - *Luật:* `DESIGN.md` Luật 6, `shadcn-rules.md` SC34.
9. **29 file (81 vị trí) vẫn viết tay vòng focus riêng (`outline-none focus-visible:ring-*`):**
   - Trái luật "Vòng focus là một luật chung trong `index.css` (không viết trong từng component)" của `DESIGN.md`.
10. **Vệ sinh kỹ thuật nhỏ:**
    - `index.css:10` nạp thừa `@fontsource/be-vietnam-pro/700.css` (0 nơi dùng weight 700, trái SC14).
    - 6 file `shared/ui` (`app-loading.tsx`, `confirm-dialog.tsx`, 4 file `data-table/*`) thiếu `data-slot` ở gốc (trái SC40).
    - 11 mục sổ lỗi UI đang `OPEN` trong `docs/defects/` (chủ yếu về `xl`, `rule-4-gaps-skipped-by-grid-check`, `home-start-slide-clay-art-lost-in-rewrite`, `home-hero-deck-name-cut-with-room-left`, `reader-comment-panel-offline-state`).

---

## 2. Chẩn đoán chiến lược & Tầm nhìn ×100

### 2.1. Vì sao app đã rất sạch nhưng chưa thấy "đã"? (Bẫy Tuân Thủ)

MemoX hiện có **sàn chất lượng (Quality Floor)** thuộc nhóm rất cao nhờ `check-ui` và `verify:screen`. Tuy nhiên dự án đang bị mắc kẹt trong **Bẫy Tuân Thủ (Compliance Trap)**:
- **Máy đo chỉ đảm bảo app không xấu, không tạo ra trần cảm xúc (Quality Ceiling):** vá từng pixel trên 100 màn không tạo ra sự hào hứng khi mở app.
- **Đứt gãy thị giác giữa Hero và phần thân:** Hero `/study` (nền tím đêm có lưới, chiều sâu, tương phản rõ) mang dáng dấp sản phẩm hiện đại, nhưng 95% màn hình còn lại vẫn là nền trắng phẳng + chữ đen + danh sách kẻ ngang kiểu wireframe sạch sẽ.
- **Dàn trải công sức trên 100 màn thay vì đầu tư đậm vào 4 màn cốt lõi:** Người học dành 85–90% thời gian ở 4 nơi: Trang chủ `/study`, Phiên học/ôn thẻ, Trình đọc truyện, Phòng thi TOPIK.
- **Desktop 1440/1920 mới là bản kéo rộng của điện thoại:** Hầu hết màn hình chỉ là một cột 1200 px nằm giữa hai khoảng trắng rộng, chưa tận dụng được sức mạnh màn hình lớn (split-pane, tra cứu song song, bàn phím `Cmd+K`).

### 2.2. Tầm nhìn ×100: "The Tactile Study Atelier" (Phòng học cá nhân có chất liệu thật)

Kết hợp độ sắc bén, tốc độ của **Linear / Things 3**, sự ấm áp có chất liệu của **Apple Books / Readwise Reader**, và nhịp học gây nghiện tinh tế dành cho **người lớn** (không biến thành đồ chơi trẻ con, không biến thành dashboard hành chính).

**5 trục dịch chuyển cốt lõi:**

| Trục | Hiện tại (1× — Sạch & Đúng luật) | Đích M29 (100× — Có linh hồn & Gây nghiện) |
|---|---|---|
| **1. Chất liệu & Ánh sáng** | Phẳng, viền xám mảnh; chỉ Hero có chiều sâu | Phân tầng bề mặt rõ (Canvas → Surface → Elevated Paper → Hero/Focus); bóng đổ đa lớp mềm theo độ cao; viền specular 1 px cho dark/hero; 4 vật thể trụ cột có cảm giác giấy thật và phản hồi hover/press. |
| **2. Khoảnh khắc Vàng** | 4 trụ cột tách rời, màn học/đọc/thi ở mức chuẩn cơ bản | 4 **Signature Moments** đẳng cấp quốc tế: Living Daily Brief (`/study`), Lật thẻ 3D vật lý + tổng kết có cảm xúc (`study/review`), Đọc truyện đắm chìm + lưu thẻ 1 chạm (`stories`), Phòng thi split-pane + bản đồ năng lực (`exams`). |
| **3. Chuyển động & 0 ms** | Chuyển trang cứng, tương tác tĩnh | Chuyển động có vật lý (quán tính, lực cản khi vuốt, sóng âm nhỏ khi đọc); View Transitions nối vật thể giữa danh sách và chi tiết; Optimistic UI triệt để trên nền PowerSync offline-first. |
| **4. Đa thiết bị thực thụ** | 1 cột 1200 px giữa màn 1920 px | **Desktop Power-User:** `Cmd+K` Command Palette, phím tắt hiển thị tinh tế, Split-Pane / Master-Detail cho Đọc truyện, Thi thử, Bộ thẻ, Quản trị. **Mobile Native-Feel:** thao tác một tay (thumb-zone), cử chỉ vuốt mượt, bottom sheet kéo thả tự nhiên. |
| **5. Phương pháp làm việc** | Vá lỗi dàn trải 100 màn theo cảnh báo máy | **Đòn bẩy 3 tầng 80/20:** Tầng 1 (Hệ thống & Vật thể → tự nâng 100 màn) → Tầng 2 (4 North Star thủ công trên `/dev` rồi đưa vào app) → Tầng 3 (Nâng cấp cấu trúc Desktop/Mobile cho các khu danh sách/vận hành). `verify:screen` đóng vai trò **phanh an toàn** phía sau, không dẫn đường thẩm mỹ. |

---

## 3. Các quyết định cần chủ dự án chốt trước khi code (`Q29.1`–`Q29.6`)

| ID | Quyết định | Phương án đề xuất (mặc định nếu duyệt nhanh) | Tác động |
|---|---|---|---|
| **Q29.1** | Ngôn ngữ bề mặt toàn app | Mở rộng chiều sâu từ Hero sang toàn app theo 3 tầng bề mặt (`--surface-canvas`, `--surface-raised`, `--surface-paper`) + bóng đa lớp mềm; **không** biến cả trang thành nền tối mà giữ nền sáng sạch cho vùng đọc/viết, chỉ nâng độ sâu và ánh sáng cho vật thể, header dải và panel nổi. | `DESIGN.md`, `index.css`, `29.2` |
| **Q29.2** | Luật `DESIGN.md` Luật 4 (hộp & bóng) | Giữ cấm "hộp trong hộp" và lưới thẻ trắng viền xám, nhưng cho phép bóng đa lớp tinh tế + phản hồi nhấc (`hover`/`active`) cho **vật thể bấm được** (4 vật thể trụ cột, thẻ chọn chế độ, panel nổi). | `DESIGN.md`, `29.2`, `29.3` |
| **Q29.3** | Ràng buộc `1920 px` trên Desktop | Giữ trần đọc chữ 640–800 px cho vùng văn bản (truyện, bài đọc, form), nhưng cho phép **khung Split-Pane / Master-Detail** (Phòng thi, Trình đọc có panel từ/bình luận, Bộ thẻ, Quản trị) mở rộng tới `1440 px` (`max-w-360`) trên màn rộng để xoá mảng trắng vô duyên. | `DESIGN.md`, `29.7`–`29.12` |
| **Q29.4** | Command Palette (`Cmd+K`) | Thêm một lối vào tìm kiếm & nhảy nhanh toàn cục trên Desktop (`Cmd/Ctrl+K`) ở thanh trên của cả `_app` và `_admin`; không thêm nút mới làm rối thanh trên (tái sử dụng chính ô "Tìm thẻ…" trên thanh trên và phím tắt). | `29.11`, `docs/screens/` |
| **Q29.5** | Cỡ chữ Rất lớn (`xl`) | Chuẩn hoá lưới/header để không tràn ngang ở `360` và `1440` khi chọn `xl`, đồng thời đặt ngưỡng giới hạn phóng đại cho kích thước container (`max-w` dùng `px` hoặc `min(78rem, 100%)`) để chữ to lên mà khung trang không bị đẩy tràn 1440/1920. | `29.1`, `index.css` |
| **Q29.6** | Cổng duyệt North Star | Mỗi khoảnh khắc vàng (`29.5`–`29.8`) bắt buộc dựng **2–3 biến thể concept tương tác trên `/dev`** (ảnh chụp 360 + 1920, sáng + tối) để chủ dự án chọn 1 hướng trước khi áp vào màn thật. | `29.5`–`29.8` |

---

## 4. WBS chi tiết M29 (`29.0` → `29.15`)

### 4.1. Bảng tổng quan WBS M29

| WP | Giai đoạn | Tên công việc & Đầu ra chính | Phụ thuộc | Cỡ | Tầng |
|---|---|---|---|---|---|
| **29.0** | GĐ 0: Chuẩn bị | Chốt `Q29.1`–`Q29.6`, cập nhật `DESIGN.md`, kiểm định "Tường ảnh" 173 màn, bổ sung trạng thái mới vào `docs/screens/` | — | S | Nền |
| **29.1** | GĐ 0: Dọn nền | Sửa dứt điểm 10 lỗi production `0a0a93526` (khía `ClassTicket`, `dead space` Hero, vòng focus Recharts, `--color-error-emphasis`, `/stories/$id`, `xl` overflow, `md:grid-cols-2`, 29 file focus thừa, font 700, `data-slot`) | 29.0 | M | Sàn |
| **29.2** | GĐ 1: Hệ thống | Nâng cấp hệ Token ánh sáng, độ sâu, bóng đa lớp, trạng thái rỗng/ít dữ liệu và 6 component lõi (`components/ui`) | 29.1 | M | Tầng 1 |
| **29.3** | GĐ 1: Vật thể | Nâng cấp 4 vật thể trụ cột (`StudyCard`, `ExamPaper`, `StoryBook`, `ClassTicket`) + `DeckCover` có chất liệu giấy, ánh sáng, phản hồi hover/press và `data-slot` chuẩn | 29.2 | M | Tầng 1 |
| **29.4** | GĐ 1: Chuyển động | Xây dựng thư viện chuyển động vật lý dùng chung (`behaviour.css`, View Transitions nối vật thể, gesture vuốt/kéo sheet, tôn trọng `prefers-reduced-motion`) | 29.2 | M | Tầng 1 |
| **29.5** | GĐ 2: North Star 1 | **Khoảnh khắc Vàng 1 — Phiên Học & Ôn Thẻ** (`OBJ-STUDY-SESSION`): lật 3D có quán tính, vuốt có lực + haptic, sóng âm phát âm, màn hoàn thành có cảm xúc | 29.3, 29.4 | L | Tầng 2 |
| **29.6** | GĐ 2: North Star 2 | **Khoảnh khắc Vàng 2 — Trang chủ `/study` & Tiến độ** (`OBJ-STATS`): xoá đứt gãy Hero–Thân, Living Daily Brief, bố cục 1440/1920 không ô trống, Streak & Stats giàu động lực | 29.3, 29.4 | L | Tầng 2 |
| **29.7** | GĐ 2: North Star 3 | **Khoảnh khắc Vàng 3 — Truyện song ngữ & Trình đọc** (`OBJ-STORY`, `OBJ-STORY-CHAPTER`): kệ sách có chiều sâu, chế độ đọc đắm chìm, popover tra từ + lưu thẻ 1 chạm, đánh dấu tiến độ | 29.3, 29.4 | L | Tầng 2 |
| **29.8** | GĐ 2: North Star 4 | **Khoảnh khắc Vàng 4 — Luyện thi TOPIK** (`OBJ-EXAM`, `OBJ-EXAM-ATTEMPT`): phòng thi Split-Pane desktop (đề trái / câu hỏi & phiếu tô phải), màn kết quả có bản đồ điểm mạnh/yếu & bước ôn tiếp | 29.3, 29.4 | L | Tầng 2 |
| **29.9** | GĐ 3: Không gian học | Nâng cấp **Bộ thẻ, Thẻ & Thư viện mẫu** (`OBJ-DECK`, `OBJ-CARD`, `OBJ-CURATED-DECK`): Master-Detail desktop cho duyệt bộ/thẻ, tìm kiếm tức thì, form nhập thẻ mượt 1 tay | 29.3, 29.4 | M | Tầng 3 |
| **29.10** | GĐ 3: Lớp học & Giảng dạy | Nâng cấp **Lớp học, Bài giao & Soạn đề giáo viên** (`OBJ-CLASS`, `OBJ-ASSIGNMENT`, khu `/teach/*`): trải nghiệm vé lớp, bảng theo dõi bài giao, xem trước đề mượt | 29.3, 29.8 | M | Tầng 3 |
| **29.11** | GĐ 3: Power-User & Shell | **Command Palette (`Cmd+K`)**, phím tắt hiển thị tinh tế, Optimistic UI & nâng cấp **Tài khoản, Cài đặt, Thông báo, Hỗ trợ, 404** (`OBJ-ACCOUNT`, `OBJ-PREFERENCES`, `OBJ-NOTIFICATION`, `OBJ-SUPPORT-CONVERSATION`, `SCR-S-NOT-FOUND`) | 29.2, 29.4 | M | Tầng 3 |
| **29.12** | GĐ 3: Site Quản trị | Nâng cấp toàn bộ **Site Quản trị Vận hành** (12 đối tượng `OBJ-ADMIN-METRICS` → `OBJ-SYSTEM-SETTING`): Master-Detail desktop cho bảng dày, nâng cấp `DataTable` & biểu đồ, tối ưu 1440/1920 px | 29.2, 29.11 | L | Tầng 3 |
| **29.13** | GĐ 4: Phủ toàn site | Đối chiếu từng đối tượng trên **100 route + 73 state**: chụp mới toàn bộ (light/dark, 360/768/1024/1440/1920, `md` & `xl`), sửa sạch mọi sai lệch còn sót | 29.5–29.12 | M | Nghiệm thu |
| **29.14** | GĐ 4: Khoá chuẩn | Cập nhật `/dev` showcase, `DESIGN.md`, ảnh mẫu `docs/process/ui-exemplars/`, nâng cấp guard `verify:screen` (bật chặn `xl` và `768/1024` cho các probe đã sạch), cập nhật `wbs.md` | 29.13 | S | Khoá chuẩn |
| **29.15** | GĐ 4: Phát hành | Chạy `pnpm gate --all`, kiểm tra production bundle, review chéo, merge `main` và kiểm tra deploy Vercel `READY` | 29.14 | S | Phát hành |

---

### 4.2. Hướng dẫn thực thi chi tiết từng step (`29.0` → `29.15`)

#### `29.0` — Chốt quyết định, Tường ảnh & Sổ đăng ký
- **Mục tiêu:** Đồng thuận thẩm mỹ và ranh giới kỹ thuật trước khi viết code.
- **Cách thực hiện từng bước:**
  1. Chủ dự án duyệt bảng `Q29.1`–`Q29.6` ở Mục 3.
  2. Duyệt nhanh thư mục `.verify-screen/production-by-object/` (27 đối tượng) để xác nhận danh sách màn xấu nhất/trống nhất cần ưu tiên trong `29.5`–`29.12`.
  3. Cập nhật các điều chỉnh nguyên tắc vào `DESIGN.md` (giữ ≤ 120 dòng: thêm luật mới thì gộp luật cũ).
  4. Đăng ký các hành động/state mới dự kiến (như `Cmd+K` Command Palette nếu chốt Q29.4, trạng thái split-pane/celebration mới) vào `docs/screens/*.yaml` bằng skill `screen-registry` rồi chạy `ui_inventory validate`.
- **Kiểm chứng:** `node scripts/check-structure.mjs`, `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate`.
- **Tiêu chí xong:** Q29.1–Q29.6 chốt rõ; `DESIGN.md` ≤ 120 dòng; sổ màn hợp lệ 0 lỗi.

#### `29.1` — Dọn sạch 10 lỗi nền trên production (`0a0a93526`)
- **Mục tiêu:** Đưa nền kỹ thuật về 100% sạch ở cả `360`, `768`, `1024`, `1440`, `1920` và cỡ chữ `xl` trước khi xây tầng thẩm mỹ mới.
- **Cách thực hiện từng bước:**
  1. **Khía `ClassTicket`:** Sửa `apps/web/src/shared/ui/objects/class-ticket.tsx` — bỏ 2 `<span>` tròn `NOTCH[ground]`, thay bằng CSS `mask-image: radial-gradient(...)` khoét đúng 2 nửa hình tròn tại ranh giới cuống vé (xử lý cả `md:` left offset).
  2. **Hero `dead space` & tablet `768 px` trên `/study`:** Sửa `apps/web/src/features/home/ui/home-next.tsx` (bỏ khoảng đẩy trống > 128 px khi slide không có thanh tiến độ) và `home-view.tsx` (chỉnh nhịp gap ở `md:` đạt Luật 4: giữa nhóm ≥ 2× trong nhóm).
  3. **Vòng focus & CSS hỏng:** Sửa `apps/web/src/shared/styles/behaviour.css` — đổi `.recharts-wrapper:focus-visible` sang `var(--ring)` (hoặc bỏ ghi đè để ăn luật chung `index.css`); sửa/xoá `--color-error-emphasis` và `WRONG_FIELD_ANIMATION_CLASS` chết.
  4. **Tràn ngang cỡ chữ `xl`:** Sửa `apps/web/src/features/decks/ui/deck-list-view.tsx` (hàng `Tabs` + nút hành động tách hàng sạch ở `360 xl`), `deck-tile.tsx` + `deck-cover.tsx` (chip ngôn ngữ không bị nút `⋯` đè, từ bìa thu gọn hợp lý), `story-book.tsx` (badge cấp độ không cắt chữ ở `xl`). Kiểm tra thêm các mục `OPEN` về `xl` trong `docs/defects/2026-12-12-*-xl-*.yaml`.
  5. **Lệch 4 px trên `/stories/$storyId`:** Sửa `apps/web/src/features/stories/ui/story-detail-view.tsx` (cùng cỡ nút cho `"Đọc"` và `"Trong thư viện"`, căn thẳng mép trái dòng lượt yêu thích với mô tả).
  6. **Chuẩn hoá `md:grid-cols-2` → `lg:grid-cols-2`:** Sửa 4 vị trí tại `exam-hub-view.tsx:152`, `exam-result-view.tsx:129`, `exam-attempts-tab.tsx:176`, `home-learning-blocks.tsx:47`.
  7. **Dọn vòng focus viết tay & vệ sinh:** Gỡ `outline-none focus-visible:ring-*` thừa ở 29 file; bỏ import `@fontsource/be-vietnam-pro/700.css` ở `index.css:10`; thêm `data-slot` cho 6 file `shared/ui` thiếu.
- **Kiểm chứng:** `pnpm --filter @memox/web run typecheck`, `run lint`; `verify:screen --final --phone-height 640` + `--widths 768,1024` + `--text-size xl` trên `/study`, `/decks`, `/exams`, `/stories`, `/stories/00000000-0000-4000-8000-000000000501`, `/admin`.
- **Tiêu chí xong:** 0 lỗi trên mọi bề rộng và `xl` ở các màn đã sửa; cập nhật đóng các mục `docs/defects/` tương ứng.

#### `29.2` — Nâng cấp Hệ thống Token, Ánh sáng, Độ sâu & 6 Component lõi (Tầng 1)
- **Mục tiêu:** Sửa 1 chỗ ở tầng nền để tự động nâng chất lượng thị giác của cả 100 màn hình.
- **Cách thực hiện từng bước:**
  1. Thiết kế bộ token độ sâu mới trong `apps/web/src/index.css` (cả `:root` và `.dark`):
     - Tầng bề mặt: `--surface-canvas`, `--surface-subtle`, `--surface-elevated` (có viền specular nhẹ `inset 0 1px 0 rgb(255 255 255 / 0.08)` ở `.dark` và trên Hero).
     - Hệ bóng đổ đa lớp có màu mực (`--shadow-card-rest`, `--shadow-card-hover`, `--shadow-paper-lift`, `--shadow-popover-elevated`) thay cho bóng đơn mỏng.
     - Cập nhật `tokens-contrast.contract.test.ts` khoá tương phản AA và `1.4.11` cho mọi token mới.
  2. Nâng cấp 6 component lõi trong `apps/web/src/components/ui/` (ghi rõ thay đổi vào `docs/architecture/shadcn-local-changes.md` theo SC38):
     - `button.tsx`: phản hồi nhấn vật lý tinh tế (`pressable`), ánh sáng viền trên nút `default` (primary), trạng thái hover mượt trên `outline`/`secondary`.
     - `tabs.tsx`: rãnh chia đoạn có chiều sâu nhẹ, tab đang chọn nổi rõ với bóng mềm.
     - `input.tsx`, `input-group.tsx`, `select.tsx`: nền trường nhập có độ sâu tinh tế, chuyển trạng thái focus mượt 150 ms.
     - `badge.tsx`: cân chỉnh sắc độ chip trụ cột & trạng thái để sắc nét trên cả nền sáng, sương, tối và hero.
     - `sheet.tsx`, `dialog.tsx`: backdrop blur nhẹ, bóng nổi rõ, góc bo và padding thống nhất.
     - `empty.tsx`: nâng cấp trạng thái rỗng thành khối mời hành động cân đối (không lọt thỏm trên màn 1920 px).
  3. Cập nhật trang `/dev` (`apps/web/src/app/dev/`) để hiển thị trực tiếp ma trận sáng/tối và trạng thái hover/focus/active của hệ token & component mới.
- **Kiểm chứng:** `tokens-contrast.contract.test.ts`, `showcase-coverage.mjs`, `verify:screen --final` trên `/study`, `/decks`, `/admin`, `/login`.
- **Tiêu chí xong:** Mọi màn nhìn có chiều sâu, độ tách lớp rõ ràng hơn ở cả sáng và tối; 0 lỗi tương phản.

#### `29.3` — Nâng cấp 4 Vật thể Trụ cột (`shared/ui/objects`) (Tầng 1)
- **Mục tiêu:** Biến 4 vật thể biểu tượng của MemoX thành thứ "nhìn là muốn chạm".
- **Cách thực hiện từng bước:**
  1. `StudyCard` (`shared/ui/objects/study-card.tsx`): tinh chỉnh độ lệch 2 thẻ nền phía sau, thêm viền sáng mép trên (paper highlight), vạch nhấn gần đỉnh sắc nét, hiệu ứng nhấc nhẹ khi hover/focus (chỉ `motion-safe:`).
  2. `DeckCover` (`deck-cover.tsx`): tạo cảm giác chồng thẻ dày thật (3 lớp bìa có độ chuyển màu tinh tế), bố trí lại từ mẫu + minh hoạ đất sét + badge ngôn ngữ cân đối ở cả cỡ nhỏ (360) và lớn (1440/1920).
  3. `StoryBook` (`story-book.tsx`): cải thiện hiệu ứng gáy sách trái, rãnh gấp bìa, độ dày trang giấy cạnh phải, thanh tiến độ đọc màu đào ăn khớp vào chân bìa.
  4. `ExamPaper` (`exam-paper.tsx`) & `ClassTicket` (`class-ticket.tsx`): sắc nét hoá vạch xanh đề thi + ô ①–④, hoàn thiện đường đứt và khía trong suốt (`mask-image`) của vé lớp.
  5. Cập nhật `showcase-objects.tsx` trên `/dev` để chủ dự án duyệt toàn bộ 4 vật thể ở mọi kích cỡ & chế độ sáng/tối.
- **Kiểm chứng:** Unit test từng object (`*.test.tsx`), `verify:screen --final` trên `/study`, `/decks`, `/exams`, `/stories`, `/classes`.
- **Tiêu chí xong:** Cả 4 vật thể có độ sắc nét và cảm giác chạm cao hơn rõ rệt, không vỡ ở `360` hay `xl`.

#### `29.4` — Thư viện Chuyển động Vật lý & View Transitions (Tầng 1)
- **Mục tiêu:** Mọi thao tác trong app có nhịp điệu phản hồi mượt mà, không giật cục, tôn trọng `prefers-reduced-motion`.
- **Cách thực hiện từng bước:**
  1. Chuẩn hoá bảng đường cong chuyển động (`--ease-spring-snappy`, `--ease-out-expo`, `--duration-fast/base/slow`) trong `apps/web/src/shared/styles/behaviour.css` (trong `@layer` đúng SC10).
  2. Hoàn thiện View Transitions nối vật thể (`view-transition-name` động theo ID) cho 3 cặp điều hướng chính:
     - Bìa bộ thẻ (`/decks`) ↔ đầu trang chi tiết bộ thẻ (`/decks/$deckId`).
     - Bìa truyện (`/stories`) ↔ đầu trang truyện (`/stories/$storyId`).
     - Thẻ/đề trên trang Học (`/study`) ↔ phiên học/thi.
  3. Chuẩn hoá cử chỉ chạm trên mobile (swipe có lực cản cho thẻ học, kéo xuống để đóng bottom sheet).
  4. Viết contract test xác nhận khi `prefers-reduced-motion: reduce` mọi chuyển động trượt/3D tắt về đổi ngay hoặc mờ chéo nhẹ.
- **Kiểm chứng:** `behaviour-layers.contract.test.ts`, kiểm tra trực tiếp trên trình duyệt cả bật/tắt `reduced-motion`.
- **Tiêu chí xong:** Chuyển trang mượt 60fps, không nháy layout, không làm chậm thao tác nhanh.

#### `29.5` — North Star 1: Phiên Học & Ôn Thẻ (`OBJ-STUDY-SESSION`)
- **Phạm vi:** `SCR-C-LEARN`, `SCR-C-REVIEW`, `SCR-C-AUTOPLAY` (`features/study`, `features/review`, `features/autoplay`).
- **Cách thực hiện từng bước:**
  1. **Concept trên `/dev`:** Dựng 2–3 phương án trên `/dev` cho: (a) Thẻ lật 3D có độ dày và bóng thay đổi theo góc xoay; (b) Phản hồi vuốt trái/phải (nghiêng thẻ theo tay, ánh sáng xanh/đỏ cực tinh tế ở mép, rung haptic); (c) Màn hoàn thành phiên ("Đã củng cố X từ sắp quên · Chuỗi N ngày"). Chủ dự án chọn 1 hướng (Q29.6).
  2. **Triển khai màn Học & Ôn (`Recall`, `Guess`, `Match`, `Fill`):**
     - Nâng cấp không gian tập trung: nền tối dịu / sương tĩnh giúp từ vựng to và đậm nhất (Luật 2), thanh tiến độ mảnh ở đỉnh, phím tắt (`Space`, `1`–`4`, `R`) hiển thị tinh tế trên desktop.
     - Nút phát âm có hiệu ứng sóng âm tối giản khi đang đọc.
     - Đảm bảo `AutoPlay` có thẻ chia đôi mượt, chỉ báo nhịp đọc êm mắt.
  3. **Màn tổng kết phiên:** Hiển thị rõ số từ mới nắm vững, số từ lên nấc SRS, nút tiếp tục 1 chạm (giữ đúng 1 nút đặc màu).
- **Kiểm chứng:** `verify:screen --final` trên toàn bộ route `/decks/$id/learn`, `/decks/learn`, `/decks/$id/review`, `/decks/review`, `/decks/$id/auto-play` (kèm `--speech fake` và state rỗng).
- **Tiêu chí xong:** Cảm giác học mượt như app native; unit test các game xanh; 0 lỗi `verify:screen`.

#### `29.6` — North Star 2: Trang chủ `/study` & Khu Tiến độ (`OBJ-STATS`)
- **Phạm vi:** `SCR-C-HOME` (`/study`), `SCR-C-TODAY` (`/study/today`), `SCR-C-STATS` (`/stats`), `SCR-C-STREAK` (`/stats/streak`), `SCR-C-HELP` (`/help`).
- **Cách thực hiện từng bước:**
  1. **Concept trên `/dev`:** Dựng 2 phương án nối liền ngôn ngữ Hero tím đêm của `/study` với phần thân dưới (xoá cảm giác đứt gãy trên/dưới), và bố cục desktop `1440/1920` khi có ít hoặc đủ dữ liệu (không để khối `Bộ thẻ mẫu` lẻ loi bên trái). Chủ dự án chọn 1 hướng.
  2. **Living Daily Brief trên `/study`:**
     - Hero giữ ngân sách `fold-budget` ở `360 × 640` và `slide-steady` qua mọi slide.
     - Khôi phục minh hoạ đất sét cho slide bắt đầu khi chưa có bộ thẻ (`defect 2026-12-12-home-start-slide-clay-art-lost-in-rewrite`) và sửa cắt sớm tên bộ thẻ trên hero (`2026-12-12-home-hero-deck-name-cut-with-room-left`).
     - Phần thân dưới áp dụng đúng lưới lấp chỗ của Luật 6 (`DESIGN.md`: khối lẻ cuối chiếm cả hàng hoặc ghép cặp hợp lý).
  3. **Nâng cấp `/study/today`, `/stats`, `/stats/streak`:** Biểu đồ tiến độ sắc nét hơn (tương tác hover/click cột mượt, không dùng thẻ trắng viền xám rập khuôn), lịch chuỗi ngày có nhịp thị giác rõ ràng giữa ngày đã học / hôm nay / cột mốc.
- **Kiểm chứng:** `verify:screen --final --phone-height 640` + `--widths 768,1024` + `--text-size xl` trên cả 7 state recipe của `/study`, `/study/today`, `/stats`, `/stats/streak`.
- **Tiêu chí xong:** Mở `/study` ở cả 360 và 1920 thấy liền mạch từ đầu tới cuối; 0 `dead space`, 0 lỗi lưới.

#### `29.7` — North Star 3: Truyện song ngữ & Trình đọc (`OBJ-STORY`, `OBJ-STORY-CHAPTER`)
- **Phạm vi:** `SCR-C-STORIES` (`/stories`), `SCR-C-STORY` (`/stories/$storyId`), `SCR-C-STORY-READER` (`/stories/$storyId/chapters/$chapterId`), cộng phần quản trị truyện (`SCR-A-STORIES`, `SCR-A-STORY`, `SCR-A-STORY-CHAPTER`, `SCR-A-STORY-COMMENTS`) kế thừa hệ thống.
- **Cách thực hiện từng bước:**
  1. **Concept trên `/dev`:** Dựng 2 phương án cho Trình đọc Truyện (typography chuẩn sách in, thanh tiến độ mảnh cố định ở đỉnh, popover tra từ nổi + phản hồi "Đã lưu vào bộ thẻ" 1 chạm, chế độ bật/tắt bản dịch mượt không giật vị trí đọc). Chủ dự án chọn 1 hướng.
  2. **Kệ truyện (`/stories`) & Trang truyện (`/stories/$storyId`):** Nâng cấp dải "Đọc tiếp" và kệ sách bằng `StoryBook` mới từ `29.3`; đảm bảo đầu trang `/stories/$storyId` gọn, không còn lệch 4 px ở 360.
  3. **Trình đọc (`/stories/$storyId/chapters/$chapterId`):**
     - Trên desktop `1440/1920`: giữ cột chữ tối ưu 640–720 px căn giữa, khi mở panel Bình luận hoặc Danh sách từ của chương thì trượt mở mượt ở cột phải (split-pane) thay vì che mất văn bản đang đọc.
     - Đảm bảo không phá cơ chế neo vị trí đọc của M28 (`use-reading-anchor`).
     - Xử lý luôn lỗi `2026-12-12-reader-comment-panel-offline-state-fails-verify-screen`.
- **Kiểm chứng:** `verify:screen --final` trên `/stories`, `/stories/$id`, `/stories/$id/chapters/$chapterId` (cả light/dark, online/offline).
- **Tiêu chí xong:** Cảm giác đọc truyện đắm chìm, tra & lưu từ 1 chạm không đứt mạch đọc; neo vị trí đọc M28 vẫn pass test.

#### `29.8` — North Star 4: Luyện thi TOPIK (`OBJ-EXAM`, `OBJ-EXAM-ATTEMPT`)
- **Phạm vi:** Khu người học (`/exams`, `/exams/open`, `/exams/formats/$formatId`, `/exams/$examId`, `/exams/history`, `/exams/attempts/$attemptId`, `/result`, `/review`), và khu thử đề/soạn đề (`/teach/exams/*`, `/admin/exams/*`).
- **Cách thực hiện từng bước:**
  1. **Concept trên `/dev`:** Dựng 2 phương án cho: (a) **Phòng thi Split-Pane desktop** (đoạn văn/ngữ cảnh/âm thanh bên trái cố định cuộn riêng, câu hỏi + đáp án ①–④ + bảng số câu bên phải); (b) **Trang Kết quả** (điểm tổng nổi bật, phân tách điểm từng phần/dạng câu trực quan, nút hành động tiếp theo rõ ràng). Chủ dự án chọn 1 hướng.
  2. **Hub Luyện thi (`/exams`) & Danh sách đề (`/exams/formats/$id`, `/exams/$id`):** Tận dụng `ExamPaper` mới, tối ưu luồng 1 chạm vào đề tiếp theo hoặc đề đang làm dở (`/exams/open`).
  3. **Phòng thi (`/exams/attempts/$attemptId`) & Xem lại (`/review`):**
     - Mobile (`360 px`): giữ thanh đáy gọn trong tầm ngón cái, chuyển câu mượt, bảng số câu dạng bottom sheet.
     - Desktop (`1024/1440/1920`): bố cục 2 cột split-pane thật sự cho câu có đoạn đọc/ngữ cảnh dài; phím tắt `1`–`4` chọn đáp án, `←`/`→` chuyển câu.
     - Tuân thủ tuyệt đối luật `features/exams/AGENTS.md` (chấm trên máy, không hardcode số câu/thời lượng/ngưỡng, đáp án chỉ lộ khi khoá/nộp).
- **Kiểm chứng:** `verify:screen --final` toàn bộ route `/exams*`, `/teach/exams*`, `/admin/exams*`; unit test `features/exams`.
- **Tiêu chí xong:** Phòng thi desktop đạt cảm giác thi chuyên nghiệp, mobile gọn tay, 0 vi phạm luật nghiệp vụ thi.

#### `29.9` — Nâng cấp Không gian Bộ thẻ, Thẻ & Thư viện mẫu (`OBJ-DECK`, `OBJ-CARD`, `OBJ-CURATED-DECK`)
- **Phạm vi:** `/decks`, `/decks/$deckId`, `/decks/new`, `/decks/$deckId/edit`, `/decks/import`, `/decks/$deckId/cards/new`, `/decks/$deckId/cards/$cardId`, `/search`, `/curated`, `/curated/$deckId`.
- **Cách thực hiện từng bước:**
  1. **Danh sách bộ thẻ (`/decks`) & Chi tiết bộ (`/decks/$deckId`):** Áp dụng `DeckCover` mới; tối ưu thanh lọc và thanh chọn nhiều (bulk action bar nổi mượt, không che nội dung). Trên desktop `1440/1920`, bổ sung tuỳ chọn/bố cục xem nhanh chi tiết thẻ bên cạnh danh sách thẻ (master-detail) hoặc danh sách thẻ gọn giàu ngữ cảnh (mức thuộc 5 nấc + nút nghe nhanh).
  2. **Tìm kiếm (`/search`):** Phản hồi tức thì, làm nổi bật từ khớp, phân tách rõ tên bộ và cặp từ.
  3. **Biểu mẫu tạo/sửa bộ, tạo/sửa thẻ, nhập bảng tính (`/decks/new`, `/cards/new`, `/decks/import`):** Trải nghiệm nhập liên tiếp nhanh bằng bàn phím trên desktop, gọn 1 tay trên mobile; bước xem trước bảng nhập sáng rõ.
  4. **Thư viện mẫu (`/curated`, `/curated/$deckId`):** Trưng bày bìa bộ mẫu cùng chất liệu với `/decks`, xem trước từ vựng trực quan, nút "Thêm vào bộ của tôi" 1 chạm.
- **Kiểm chứng:** `verify:screen --final` + `--text-size xl` trên toàn bộ route của `OBJ-DECK`, `OBJ-CARD`, `OBJ-CURATED-DECK`.
- **Tiêu chí xong:** Duyệt/tìm/thêm thẻ cực nhanh, không tràn `xl`, 0 lỗi `verify:screen`.

#### `29.10` — Nâng cấp Lớp học, Bài giao & Khu Giảng dạy (`OBJ-CLASS`, `OBJ-ASSIGNMENT`, `/teach/*`)
- **Phạm vi:** `/classes`, `/classes/$classId`, `/join/$token`, `/teach/classes`, `/teach/classes/$classId`, `/teach/classes/$classId/assignments/$assignmentId`, `/teach/exams`, `/teach/exams/$examId`, `/teach/exams/$examId/review`, `/teach/exams/$examId/trials*`.
- **Cách thực hiện từng bước:**
  1. **Khu người học (`/classes`, `/classes/$classId`, `/join/$token`):** Áp dụng `ClassTicket` mới (khía trong suốt, chất liệu giấy bạc hà); làm nổi bật bài giao sắp đến hạn với 1 nút làm bài duy nhất; trang mời `/join/$token` trình bày vé lớp trung tâm như tấm vé mời thật.
  2. **Khu giáo viên (`/teach/classes*`, `/teach/exams*`):** Tách rõ khối "Cần chấm/theo dõi" và danh sách học viên/bài giao; trang kết quả bài giao (`/assignments/$id`) hiển thị tỷ lệ nộp bài và phân bố điểm dễ quét trong 3 giây; khu soạn đề giáo viên dùng chung cải tiến từ `29.8` và `29.12`.
- **Kiểm chứng:** `verify:screen --final` với `--rpc classes` và `--rpc teach-exams`.
- **Tiêu chí xong:** Vé lớp và bài giao sắc nét trên cả mobile và desktop; khu giáo viên rõ ràng, không rối.

#### `29.11` — Command Palette (`Cmd+K`), Shell, Tài khoản, Cài đặt, Thông báo, Hỗ trợ & 404
- **Phạm vi:** `app/layout/*`, `shared/ui/app/*`, `OBJ-ACCOUNT` (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/settings/account`), `OBJ-PREFERENCES` (`/menu`, `/settings/*`), `OBJ-NOTIFICATION` (`/notifications`, `/settings/notifications`), `OBJ-SUPPORT-CONVERSATION` (`/help/chat`), `SCR-S-NOT-FOUND` (`/no-such-page`).
- **Cách thực hiện từng bước:**
  1. **Command Palette (`Cmd+K` / `Ctrl+K`):** Khi nhấn phím tắt hoặc bấm ô tìm kiếm trên thanh trên desktop, mở hộp lệnh nhanh tìm đồng thời: Bộ thẻ, Thẻ, Đề thi, Truyện, Lớp học, và Hành động nhanh ("Ôn thẻ đến hạn", "Tạo bộ thẻ mới", "Đổi chế độ tối"). Tận dụng dữ liệu cục bộ PowerSync để phản hồi < 16 ms.
  2. **Nhóm Đăng nhập (`/login`, `/register`, `/forgot-password`, `/reset-password`):** Hoàn thiện cụm minh hoạ bàn học (`AuthDesk`) với 4 vật thể mới từ `29.3`; đảm bảo căn giữa, liền khối autofill.
  3. **Cài đặt (`/menu`, `/settings/*`), Thông báo (`/notifications`), Hỗ trợ (`/help/chat`), 404 (`/no-such-page`):** Tự động hưởng lợi từ hệ token & `components/ui` của `29.2`; tinh chỉnh nhịp khoảng cách, trạng thái đọc/chưa đọc của thông báo, bong bóng chat hỗ trợ và trạng thái đang gửi/đã xem.
- **Kiểm chứng:** Unit test Command Palette (phím tắt, điều hướng, a11y), `verify:screen --final` trên toàn bộ route của nhóm này.
- **Tiêu chí xong:** `Cmd+K` hoạt động mượt trên cả `_app` và `_admin`; 0 lỗi trên mọi trang auth/settings/notifications/support/404.

#### `29.12` — Nâng cấp toàn bộ Site Quản trị Vận hành (12 đối tượng Admin)
- **Phạm vi:** Toàn bộ 34 route `/admin/*` thuộc 12 đối tượng: `OBJ-ADMIN-METRICS`, `OBJ-USER`, `OBJ-ORGANIZATION`, `OBJ-CURATED-DECK` (admin), `OBJ-CONTENT-TAG`, `OBJ-CONTENT-SOURCE`, `OBJ-MEDIA`, `OBJ-REFERENCE-CATALOGUE`, `OBJ-COIN-PLAN`, `OBJ-STORY` / `OBJ-STORY-CHAPTER` / `OBJ-STORY-COMMENT` (admin), `OBJ-EXAM` / `OBJ-EXAM-ATTEMPT` (admin), `OBJ-SUPPORT-CONVERSATION` (admin), `OBJ-CLIENT-LOG`, `OBJ-AUDIT-ENTRY`, `OBJ-SYSTEM-SETTING`.
- **Cách thực hiện từng bước:**
  1. **Nâng cấp `DataTable` (`shared/ui/data-table/*`) & `AdminFrame` (`app/admin/admin-frame.tsx`):**
     - Nâng cấp 1 lần cho toàn bộ bảng admin: tiêu đề cột dính nhẹ khi cuộn, hàng hover tinh tế, thanh lọc phẳng thẳng hàng, nút mở chi tiết hàng dạng **Slide-over Sheet** hoặc **Master-Detail** mượt trên 1440/1920 px (giữ 1 cột nội dung 1200 px hoặc mở rộng có kiểm soát theo Q29.3).
  2. **Tổng quan (`/admin`):** Tinh chỉnh biểu đồ Recharts (tooltip sắc nét, vòng focus `var(--ring)` từ `29.1`), khối "Cần xử lý" có phân cấp thị giác rõ giữa mức khẩn cấp và thông tin.
  3. **Các màn soạn nội dung nặng (`/admin/exams/$id`, `/admin/stories/$id/chapters/$id`, `/admin/content/decks/$id`):** Tối ưu thanh công cụ dính (sticky), vùng xem trước song song trên desktop rộng, sửa sạch các lỗi `xl` trong `docs/defects/` (`media-match`, `chapter-editor`, `admin-curated-decks`).
  4. **Hộp thư hỗ trợ (`/admin/support`):** Bố cục 2 cột inbox trái / hội thoại phải sắc nét, phản hồi nhanh.
- **Kiểm chứng:** `verify:screen --final` trên toàn bộ route `--site admin` (62+ lượt).
- **Tiêu chí xong:** Toàn bộ site quản trị đồng bộ chất liệu mới, gọn, dày thông tin nhưng thoáng mắt, 0 lỗi `verify:screen`.

#### `29.13` — Quét toàn site 100 route + 73 state & Đối chiếu ảnh trước/sau
- **Mục tiêu:** Đảm bảo không một route hay state nào trong 173 lượt bị hồi quy.
- **Cách thực hiện từng bước:**
  1. Chạy `verify:screen --routes-file` toàn bộ 173 dòng ở:
     - `--final yes --phone-height 640` (`360 × 640`, `1440 × 900`, `1920 × 1080`, sáng & tối, `data` & `empty`).
     - `--widths 768,1024` (sáng & tối) cho các màn chính và màn có lưới nhiều cột.
     - `--text-size xl` (`360, 1440`) cho các màn chính và mọi màn từng có lỗi `xl`.
  2. Gom ảnh mới ra thư mục theo đối tượng bằng script gom ảnh và so sánh trực tiếp cạnh bộ ảnh baseline `0a0a93526` (`.verify-screen/production-by-object/`).
  3. Sửa dứt điểm mọi lỗi phát sinh trước khi sang `29.14`.
- **Kiểm chứng:** `173/173` route/state clean ở `--final yes`.
- **Tiêu chí xong:** 0 lỗi đỏ trên toàn site, ảnh trước/sau chứng minh rõ bước nhảy chất lượng.

#### `29.14` — Khoá chuẩn tài liệu, `/dev` Showcase & Guard tự động
- **Mục tiêu:** Biến chất lượng mới thành tiêu chuẩn vĩnh viễn của repo.
- **Cách thực hiện từng bước:**
  1. Cập nhật `DESIGN.md` (chốt chính thức các giá trị đã kiểm chứng thực tế), `docs/architecture/shadcn-local-changes.md`, và ảnh mẫu mới trong `docs/process/ui-exemplars/` (kèm `README.md` ghi commit & ngày theo luật G5).
  2. Cập nhật `/dev` showcase đủ mọi component, token, vật thể và biến thể chuyển động mới (`showcase-coverage.mjs` 100%).
  3. Nâng cấp `verify:screen` và `check-ui`: cân nhắc bật chặn các probe đã sạch 100% (như `xl` overflow, không viết tay `focus-visible:ring-*`).
  4. Cập nhật trạng thái M29 và đóng các mục `docs/defects/` đã sửa trong cùng thay đổi.
- **Kiểm chứng:** `node scripts/check-ui.mjs`, `node scripts/check-structure.mjs`, `node scripts/showcase-coverage.mjs`, `pnpm test:scripts`.

#### `29.15` — Cổng trước merge & Phát hành production
- **Cách thực hiện từng bước:**
  1. Chạy `pnpm gate --all` trên commit cuối cùng sau khi merge `main` mới nhất.
  2. Kiểm tra `scripts/check-production-bundle.mjs` (không kéo nặng bundle chính bởi Recharts/Lexical).
  3. Phiên Reviewer đối chiếu ảnh trước/sau và kết quả gate; chờ chủ dự án đồng ý merge vào `main`.
  4. Merge vào `main` và theo dõi bản deploy Vercel tới trạng thái `READY`.

---

## 5. Ma trận triển khai trên TỪNG ĐỐI TƯỢNG & TỪNG MÀN HÌNH (100 route + 73 state = 173 lượt)

> Mọi đối tượng đều **tự động hưởng lợi từ Tầng 1 (`29.1`–`29.4`)**: token ánh sáng/bóng đa lớp, 6 component lõi nâng cấp, 4 vật thể trụ cột có chất liệu, View Transitions, sửa lỗi `xl` & focus. Bảng dưới đây nêu rõ **phần triển khai đặc thù** cho từng đối tượng và từng màn hình trên đủ 173 lượt đo.

### Nhóm A — 4 Khoảnh khắc Vàng (Tầng 2 North Star — Thiết kế thủ công trên `/dev` trước)

#### 1. `OBJ-STUDY-SESSION` — Phiên học, ôn tập & tự động phát (`WP 29.5` | 3 màn · 8 lượt chụp)
- **Màn & Route:**
  - `SCR-C-LEARN`: `/decks/$deckId/learn`, `/decks/learn?first&second` (3 lượt)
  - `SCR-C-REVIEW`: `/decks/$deckId/review?mode`, `/decks/review?first&second` (3 lượt)
  - `SCR-C-AUTOPLAY`: `/decks/$deckId/auto-play` (2 lượt)
- **Cách triển khai:**
  - `360 px`: Nền tập trung tĩnh, thẻ lật 3D có độ dày giấy, vuốt trái/phải có lực cản + haptic, nút "Nhớ / Quên" và phím Hangul vừa tầm ngón cái.
  - `1440/1920 px`: Khung giữa 640–800 px chủ ý, gợi ý phím tắt tinh tế (`Space`, `1`–`4`, `R`), nút phát âm có sóng âm tối giản.
  - **Các state (`data`, `empty`, `resume`, `done`):** Màn `done` nâng thành thẻ tổng kết có cảm xúc ("Đã củng cố X từ · Chuỗi N ngày"); hộp thoại `resume` và chọn chế độ ôn hưởng lợi từ `Dialog`/`Toggle` mới.

#### 2. `OBJ-STATS` — Trang chủ Học, Kế hoạch hôm nay, Thống kê & Chuỗi ngày (`WP 29.6` | 5 màn · 12 lượt chụp)
- **Màn & Route:**
  - `SCR-C-HOME`: `/study` (7 lượt: data, empty, mock, session, classes…)
  - `SCR-C-TODAY`: `/study/today` (2 lượt)
  - `SCR-C-STATS`: `/stats` (1 lượt)
  - `SCR-C-STREAK`: `/stats/streak` (1 lượt)
  - `SCR-C-HELP`: `/help` (1 lượt)
- **Cách triển khai:**
  - `/study`: Xoá đứt gãy giữa Hero tím đêm và phần thân dưới; sửa `dead space 132 px` (empty 1440) và lỗi lưới Luật 4 ở 768 px; khôi phục minh hoạ đất sét slide đầu; lấp ô trống ở 1440/1920 khi thiếu khối.
  - `/study/today`, `/stats`, `/stats/streak`: Biểu đồ cột có hover/active mượt, lịch chuỗi ngày nhấn mạnh cột mốc & hôm nay rõ ràng, không dùng lưới thẻ trắng viền xám.
  - `/help`: Kế thừa hệ thống Tầng 1, tối ưu thẻ lối vào chat hỗ trợ.

#### 3. `OBJ-STORY` & `OBJ-STORY-CHAPTER` — Truyện song ngữ & Trình đọc (`WP 29.7` + `29.12` | 6 màn · 9 lượt chụp)
- **Màn & Route (Client):**
  - `SCR-C-STORIES`: `/stories` (1 lượt)
  - `SCR-C-STORY`: `/stories/$storyId` (1 lượt — đang có lỗi lệch 4 px ở `360 light data`)
  - `SCR-C-STORY-READER`: `/stories/$storyId/chapters/$chapterId` (1 lượt)
- **Màn & Route (Admin):**
  - `SCR-A-STORIES`: `/admin/stories` (2 lượt)
  - `SCR-A-STORY`: `/admin/stories/$storyId` (2 lượt)
  - `SCR-A-STORY-CHAPTER`: `/admin/stories/$storyId/chapters/$chapterId` (2 lượt)
- **Cách triển khai:**
  - Client: Kệ sách dùng `StoryBook` mới có gáy/bóng thật; sửa lệch 4 px trên `/stories/$id`; Trình đọc áp dụng typography sách in, thanh tiến độ mảnh đỉnh trang, popover tra từ + lưu thẻ 1 chạm, desktop mở panel bình luận/từ vựng dạng split-pane phải không che văn bản; giữ nguyên neo vị trí đọc M28.
  - Admin: Kế thừa `DataTable` mới (`29.12`); trình soạn chương sửa lỗi tràn `xl` và tối ưu thanh công cụ dính + xem trước song song trên 1920 px.

#### 4. `OBJ-EXAM` & `OBJ-EXAM-ATTEMPT` — Luyện thi TOPIK, Phòng thi & Soạn đề (`WP 29.8` + `29.10` + `29.12` | 26 màn · 48 lượt chụp)
- **Màn & Route (Client học — 9 màn · 10 lượt):**
  - `SCR-C-EXAM-HUB` (`/exams`, 2), `SCR-C-EXAM-OPEN` (`/exams/open`, 1), `SCR-C-EXAM-LIST` (`/exams/formats/$formatId`, 1), `SCR-C-EXAM-DETAIL` (`/exams/$examId`, 1), `SCR-C-EXAM-ATTEMPT` (`/exams/attempts/$attemptId`, 1), `SCR-C-EXAM-HISTORY` (`/exams/history`, 1), `SCR-C-EXAM-RESULT` (`/exams/attempts/$attemptId/result`, 1), `SCR-C-EXAM-REVIEW` (`/exams/attempts/$attemptId/review`, 1).
- **Màn & Route (Giảng dạy — 7 màn · 14 lượt):**
  - `SCR-C-TEACH-EXAMS` (`/teach/exams`, 2), `SCR-C-TEACH-EXAM` (`/teach/exams/$examId`, 2), `SCR-C-TEACH-EXAM-REVIEW` (`/teach/exams/$examId/review`, 2), `SCR-C-TEACH-TRIALS` (`/teach/exams/$examId/trials`, 2), `SCR-C-TEACH-TRIAL-ATTEMPT` (2), `SCR-C-TEACH-TRIAL-RESULT` (2), `SCR-C-TEACH-TRIAL-REVIEW` (2).
- **Màn & Route (Admin — 11 màn · 24 lượt):**
  - `SCR-A-EXAMS` (`/admin/exams`, 2), `SCR-A-EXAM` (`/admin/exams/$examId` + `?write=true`, 5), `SCR-A-EXAM-REVIEW` (2), `SCR-A-EXAM-REPORT` (2), `SCR-A-EXAM-FORMATS` (`/admin/exams/formats`, 2), `SCR-A-EXAM-FRAMES` (`/admin/exams/frames`, 3), `SCR-A-GROUP-TEMPLATES` (`/admin/exams/templates`, 1), `SCR-A-TRIALS` (2), `SCR-A-TRIAL-ATTEMPT` (2), `SCR-A-TRIAL-RESULT` (2), `SCR-A-TRIAL-REVIEW` (2).
- **Cách triển khai:**
  - **Phòng thi (`ATTEMPT` / `TRIAL-ATTEMPT`) & Xem lại (`REVIEW`):** Desktop 1024/1440/1920 chuyển sang **Split-Pane** (đoạn đọc/nghe cố định bên trái, câu hỏi + đáp án ①–④ + bảng số câu bên phải); mobile giữ thanh đáy 1 tay. Đổi `md:grid-cols-2` → `lg:grid-cols-2` trên Hub, Result, Attempts tab.
  - **Kết quả (`RESULT`):** Điểm lớn sắc nét, trực quan hoá điểm mạnh/yếu theo phần thi, 1 nút bước tiếp theo rõ ràng.
  - **Soạn đề & Quản trị đề (`/admin/exams/*`, `/teach/exams/*`):** Dùng chung `ExamPaper` mới, `DataTable` nâng cấp (`29.12`), sửa lỗi tràn `xl` ở `media-match`, xem trước đề giống hệt phòng thi thật.

---

### Nhóm B — Không gian học tập & Lớp học (Tầng 1 kế thừa + Tầng 3 nâng cấp cấu trúc)

#### 5. `OBJ-DECK` — Bộ thẻ phân cấp (`WP 29.1` + `29.3` + `29.9` | 5 màn · 8 lượt chụp)
- **Màn & Route:** `SCR-C-DECK-LIST` (`/decks`, 1), `SCR-C-DECK-DETAIL` (`/decks/$deckId`, 4 lượt: phẳng, cây 3 cấp, bộ rỗng, lọc), `SCR-C-DECK-CREATE` (`/decks/new`, 1), `SCR-C-DECK-EDIT` (`/decks/$deckId/edit`, 1), `SCR-C-IMPORT` (`/decks/import`, 1).
- **Cách triển khai:** Sửa tràn ngang `360 xl` trên `/decks` và đè chip `EN → VI`; áp dụng `DeckCover` chồng thẻ mới + View Transition sang chi tiết bộ; desktop `1440/1920` cải thiện mật độ hiển thị danh sách thẻ & bộ con, thanh chọn nhiều nổi mượt.

#### 6. `OBJ-CARD` — Thẻ từ vựng & Tìm kiếm (`WP 29.9` + `29.11` | 3 màn · 3 lượt chụp)
- **Màn & Route:** `SCR-C-CARD-NEW` (`/decks/$deckId/cards/new`, 1), `SCR-C-CARD-EDIT` (`/decks/$deckId/cards/$cardId`, 1), `SCR-C-SEARCH` (`/search`, 1).
- **Cách triển khai:** Form tạo/sửa thẻ giữ trần 720 px gọn mắt, hỗ trợ nhập nhanh liên tiếp bằng bàn phím; `/search` kết nối trải nghiệm với Command Palette `Cmd+K`, làm nổi bật từ khoá và mức thuộc 5 nấc.

#### 7. `OBJ-CURATED-DECK` — Bộ thẻ mẫu (`WP 29.9` + `29.12` | 4 màn · 8 lượt chụp)
- **Màn & Route:** Client: `SCR-C-CURATED-LIBRARY` (`/curated`, 2), `SCR-C-CURATED-PREVIEW` (`/curated/$deckId`, 2). Admin: `SCR-A-CONTENT-DECKS` (`/admin/content/decks`, 2), `SCR-A-CURATED-DECK` (`/admin/content/decks/$deckId`, 2).
- **Cách triển khai:** Client đồng bộ chất liệu bìa `DeckCover` và nút "Thêm vào bộ của tôi" 1 chạm; Admin kế thừa `DataTable` mới và sửa lỗi tràn `xl` (`2026-12-12-admin-curated-decks-overflows-at-xl-phone`).

#### 8. `OBJ-CLASS` & `OBJ-ASSIGNMENT` — Lớp học & Bài giao (`WP 29.1` + `29.3` + `29.10` | 6 màn · 11 lượt chụp)
- **Màn & Route:** `SCR-C-MY-CLASSES` (`/classes`, 2), `SCR-C-MY-CLASS` (`/classes/$classId`, 2), `SCR-C-JOIN-LINK` (`/join/$token`, 2), `SCR-C-TEACH-CLASSES` (`/teach/classes`, 1), `SCR-C-TEACH-CLASS` (`/teach/classes/$classId`, 2), `SCR-C-ASSIGNMENT-RESULTS` (`/teach/classes/$classId/assignments/$assignmentId`, 2).
- **Cách triển khai:** Vé lớp `ClassTicket` dùng khía trong suốt (`mask-image`) và phản hồi nhấc khi hover; `/join/$token` trình bày vé mời nổi bật ở trung tâm; `/assignments/$id` trực quan hoá tỷ lệ nộp & phân bố điểm cho giáo viên quét nhanh.

---

### Nhóm C — Tài khoản, Cài đặt, Thông báo, Hỗ trợ & Hệ thống (Tầng 1 kế thừa + `WP 29.11`)

#### 9. `OBJ-ACCOUNT` — Đăng nhập, Đăng ký, Mật khẩu & Tài khoản (`WP 29.11` | 5 màn · 5 lượt chụp)
- **Màn & Route:** `SCR-S-LOGIN` (`/login`), `SCR-S-REGISTER` (`/register`), `SCR-S-FORGOT` (`/forgot-password`), `SCR-S-RESET` (`/reset-password`), `SCR-C-SETTINGS-ACCOUNT` (`/settings/account`).
- **Cách triển khai:** Cụm minh hoạ bàn học `AuthDesk` tự động sắc nét hơn nhờ 4 vật thể mới (`29.3`); form đăng nhập/đăng ký hưởng lợi từ `Input` và `Button` mới (`29.2`); `/settings/account` giữ khối hồ sơ gọn rõ.

#### 10. `OBJ-PREFERENCES` — Trang Tôi & 8 màn Cài đặt (`WP 29.11` | 9 màn · 10 lượt chụp)
- **Màn & Route:** `SCR-C-MENU` (`/menu`), `SCR-C-SETTINGS` (`/settings`), `SCR-C-SETTINGS-APPEARANCE`, `-AUDIO`, `-CARDS`, `-INPUT`, `-LEARNING`, `-PRACTICE`, `-REVIEW` (2 lượt).
- **Cách triển khai:** Toàn bộ nhóm hàng `SettingsList` và `Switch`/`Select`/`Slider` tự nâng cấp từ Tầng 1 (`29.2`); gỡ vòng focus viết tay ở `settings-row-variants.ts`; trên desktop giữ cột biểu mẫu ≤ 720 px căn trái nhất quán.

#### 11. `OBJ-NOTIFICATION` — Hộp thư & Cài đặt thông báo (`WP 29.11` | 2 màn · 2 lượt chụp)
- **Màn & Route:** `SCR-C-NOTIFICATIONS` (`/notifications`), `SCR-C-SETTINGS-NOTIFICATIONS` (`/settings/notifications`).
- **Cách triển khai:** Làm rõ tương phản thị giác giữa thông báo chưa đọc / đã đọc bằng chấm nhấn tím + nhịp khoảng cách (không thêm hộp nặng); chuyển tiếp mượt tới deep link khi bấm.

#### 12. `OBJ-SUPPORT-CONVERSATION` — Chat hỗ trợ (`WP 29.11` + `29.12` | 3 màn · 3 lượt chụp)
- **Màn & Route:** Client: `SCR-C-SUPPORT-CHAT` (`/help/chat`, 1). Admin: `SCR-A-SUPPORT-INBOX` (`/admin/support`, 1), `SCR-A-SUPPORT-CONVERSATION` (`/admin/support?c=$id`, 1).
- **Cách triển khai:** Bong bóng tin nhắn có độ bo và sắc độ sạch, trạng thái gửi/đã xem tinh tế; trang admin giữ bố cục split-pane 2 cột hộp thư + hội thoại mượt trên 1440/1920 px.

#### 13. Hệ thống (`SCR-S-NOT-FOUND`, Shell `_app` & `_admin`) (`WP 29.11` | 1 màn · 1 lượt chụp)
- **Màn & Route:** `SCR-S-NOT-FOUND` (`/no-such-page`).
- **Cách triển khai:** Khung trên desktop tích hợp `Cmd+K` Command Palette (`29.11`); trang 404 dùng minh hoạ đất sét sắc nét + 1 nút quay về trang chính.

---

### Nhóm D — 12 Đối tượng Site Quản trị Vận hành (Tầng 1 kế thừa + `WP 29.12`)

> Mọi màn dưới đây tuân thủ bố cục Vận hành (`adminPageVariants`, một cột nội dung chuẩn, biểu mẫu ≤ 720 px căn trái), nâng cấp đồng loạt qua `DataTable` mới, `AdminFrame`, và các cải tiến ở `29.12`.

| # | Đối tượng | Màn & Route | Số lượt | Cách triển khai đặc thù |
|---|---|---|---:|---|
| 14 | `OBJ-ADMIN-METRICS` | `SCR-A-DASHBOARD` (`/admin`) | 2 | Sửa vòng focus Recharts (`29.1`), nâng cấp tooltip biểu đồ & phân cấp khối "Cần xử lý" (`29.12`). |
| 15 | `OBJ-USER` | `SCR-A-USERS` (`/admin/users`, 2), `SCR-A-USER` (`/admin/users/$userId`, 5), `SCR-A-ROLES` (`/admin/roles`, 2) | 9 | Nâng cấp `DataTable` (tiêu đề dính, lọc thẳng hàng, mở chi tiết mượt); trang chi tiết user rõ trạng thái khoá/vai trò/Premium. |
| 16 | `OBJ-ORGANIZATION` | `SCR-A-ORGS` (`/admin/organizations`, 2), `SCR-A-ORG` (`/admin/organizations/$orgId`, 3) | 5 | Kế thừa `DataTable` & `Dialog` mới; gỡ `focus-visible:ring` viết tay; tối ưu bảng thành viên trung tâm trên 1920 px. |
| 17 | `OBJ-CONTENT-TAG` | `SCR-A-CONTENT-TAGS` (`/admin/content/tags`) | 2 | Kế thừa `DataTable` & `Badge` sắc nét; trạng thái lưu trữ phân biệt nhẹ nhàng. |
| 18 | `OBJ-CONTENT-SOURCE` | `SCR-A-CONTENT-SOURCES` (`/admin/content/sources`) | 2 | Kế thừa `DataTable` & `Dialog` mới; căn thẳng thanh lọc và nút tạo mới. |
| 19 | `OBJ-MEDIA` | `SCR-A-CONTENT-MEDIA` (`/admin/content/media`) | 3 | Cải thiện ô xem trước ảnh/âm thanh R2, thông tin dung lượng/MIME gọn dễ quét, trạng thái tải lên rõ. |
| 20 | `OBJ-REFERENCE-CATALOGUE` | `SCR-A-CATALOGUE` (`/admin/catalogue` + `?tab=games\|media\|parts-of-speech`) | 9 | Nâng cấp `Tabs` gạch dưới/chia đoạn (`29.2`), bảng quy tắc media & ngôn ngữ thẳng hàng, dialog sửa không tràn `xl`. |
| 21 | `OBJ-COIN-PLAN` | `SCR-A-COIN-PLANS` (`/admin/premium`) | 3 | Kế thừa `DataTable` & `Dialog` mới; hiển thị giá/thời hạn/trạng thái gói bằng `tabular-nums` rõ ràng. |
| 22 | `OBJ-STORY-COMMENT` | `SCR-A-STORY-COMMENTS` (`/admin/stories/comments`) | 1 | Hàng hàng chờ kiểm duyệt hiển thị ngữ cảnh đoạn truyện + thao tác duyệt/ẩn 1 chạm rõ ràng, không hộp lồng hộp. |
| 23 | `OBJ-CLIENT-LOG` | `SCR-A-LOGS` (`/admin/logs`) | 2 | Tối ưu hiển thị mức log (`error`/`warn`), khung chi tiết stack/JSON cuộn ngang sạch trong khung; gỡ `focus-visible:ring` viết tay. |
| 24 | `OBJ-AUDIT-ENTRY` | `SCR-A-AUDIT` (`/admin/audit`) | 2 | Kế thừa `DataTable` mới, lọc hành động/đối tượng/thời gian thẳng hàng, xem payload gọn trong `DataTableRowView`. |
| 25 | `OBJ-SYSTEM-SETTING` | `SCR-A-SETTINGS` (`/admin/settings`) | 3 | Form cấu hình hệ thống giữ trần 720 px căn trái, phản hồi lưu tức thì bằng `Toast`, trạng thái lỗi rõ. |

*(Cộng thêm 2 đối tượng `OBJ-CURATED-DECK` và `OBJ-EXAM`/`OBJ-STORY` đã có phần Admin gộp ở Nhóm A & B → đủ **27/27 đối tượng**, **100/100 route**, **73/73 state recipes** = **173/173 lượt chụp**.)*

---

## 6. Kiểm soát rủi ro & Nguyên tắc thực thi

1. **Không sửa đồng loạt 100 màn trong 1 nhánh:** Mỗi WP (`29.1` → `29.15`) là một nhánh riêng, kiểm nhanh khi sửa (`typecheck`, `lint`, unit test cạnh file, `verify:screen --route`), chỉ chạy quét rộng ở mốc tích hợp (`29.13`) và `pnpm gate --all` ở `29.15`.
2. **Không phá sàn chất lượng hiện có:** Mọi thay đổi thẩm mỹ đều phải giữ 0 vi phạm `check-ui` (SC1–SC49), 0 vi phạm tương phản AA, vùng chạm ≥ 44 px trên mobile, và hoạt động trọn vẹn khi offline (PowerSync) cũng như khi bật `prefers-reduced-motion`.
3. **Không đụng domain / DB trừ khi thật sự cần:** M29 thuần tầng hiển thị (`index.css`, `behaviour.css`, `components/ui`, `shared/ui`, `app/`, `features/*/ui`, `features/*/screens`); mọi luật nghiệp vụ, SRS, chấm thi trên máy và đồng bộ PowerSync giữ nguyên.
4. **Duyệt hình trước khi code ở Tầng 2 (`29.5`–`29.8`):** Luôn dựng concept tương tác trên `/dev` để chủ dự án chọn hướng bằng mắt thật trước khi đưa vào màn sản phẩm.

---

## 7. Chiến lược điều phối đội Agent, Model & Effort (`orchestration` + `orca-cli`)

### 7.1. Đội hình 3 Agent (Maker – Checker đối kháng)

| Vai trò | Agent | Model khuyến nghị | Effort | Nhiệm vụ chính |
|---|---|---|---|---|
| **Lead / Orchestrator & Visual Judge** | **`agy`** | **Gemini Pro / Neon** (mạnh nhất hiện có) | **`high`** | Giữ toàn cục 100 route / 73 state, điều phối Task DAG qua `orchestration`, quản lý child worktree & cổng preview riêng qua `orca-cli`, so sánh trực quan ảnh trước–sau với baseline `.verify-screen/production-by-object/`, quản lý Decision Gates với chủ dự án. |
| **Principal UI Designer & Core Maker** (Tầng 1 & Tầng 2 North Star) | **`claude`** | **Claude Opus** (bản mới nhất, vd. Opus 4.6) | **`high` → `max`** (`max` cho 4 North Star) | Thiết kế & code hệ Token ánh sáng/bóng, 6 component lõi, 4 vật thể trụ cột, Motion/View Transitions và 4 Khoảnh khắc Vàng North Star (`29.2`–`29.8`). |
| **Scale Maker** (Tầng 3 — nhân bản theo chuẩn đã khoá) | **`claude`** | **Claude Sonnet** (bản mới nhất, vd. Sonnet 4.6) | **`medium` → `high`** | Chạy song song trên nhiều child worktree để phủ Tầng 3 (`29.9`, `29.10`, `29.12`) theo đúng token/component đã chốt ở Tầng 1. |
| **Systems Engineer, Guard Builder & Adversarial Reviewer** | **`codex`** | **Flagship Codex / GPT-5.4** (bản mới nhất) | **`high` → `xhigh`** (`xhigh` cho review đối kháng) | Dọn 10 lỗi nền production (`29.1`), xây lõi `Cmd+K` Command Palette & a11y (`29.11`), viết guard mới (`29.14`), và **review đối kháng bắt buộc** trước mỗi lần gộp vào nhánh tích hợp. |

### 7.2. Phân công chi tiết từng WP (`29.0` → `29.15`)

| Giai đoạn | WP | Agent thực thi | Model / Effort | Reviewer đối kháng | Chế độ chạy (`orca-cli` + `orchestration`) |
|---|---|---|---|---|---|
| **GĐ 0** | `29.0` (Chốt Q29, `DESIGN.md`, `screens/*.yaml`) | **`agy`** | Pro / `high` | Chủ dự án | Nhánh tích hợp `m29/tactile-atelier` (**Decision Gate 0**) |
| **GĐ 0** | `29.1` (Sửa 10 lỗi production `0a0a93526`) | **`codex`** | Flagship / `high` | **`agy`** (`verify:screen`) | 1 child worktree riêng |
| **GĐ 1** | `29.2` (Token ánh sáng/bóng + 6 component lõi) | **`claude`** | **Opus / `high`** | **`codex` (`high`)** + Chủ dự án | 1 child worktree → **Decision Gate 1** trên `/dev` |
| **GĐ 1** | `29.3` (4 vật thể) ‖ `29.4` (Motion & View Transitions) | **`claude`** (`29.3`) ‖ **`claude`** (`29.4`) | **Opus / `high`** | **`codex` (`high`)** | **2 child worktree song song** sau `29.2` |
| **GĐ 2** | `29.5` (Phiên học) ‖ `29.6` (`/study`) ‖ `29.7` (Truyện) ‖ `29.8` (Thi TOPIK) | **`claude`** (mỗi WP 1 worker; Concept Shootout dùng 2 worker song song) | **Opus / `max`** | **`codex` (`xhigh`)** + **`agy`** (so ảnh) | **2 đợt × 2 worktree song song**; dựng 2–3 concept trên `/dev` → **Decision Gate 2** |
| **GĐ 3** | `29.9` (Bộ thẻ) ‖ `29.10` (Lớp học) ‖ `29.12` (12 đối tượng Admin) | **`claude`** (3 worker) | **Sonnet / `high`** | **`codex` (`high`)** | **3 child worktree song song** |
| **GĐ 3** | `29.11` (`Cmd+K`, Shell, Auth, Settings, Notifications, Support, 404) | **`codex`** (lõi `Cmd+K` & a11y) + **`claude`** Sonnet (polish UI) | Flagship `high` / Sonnet `medium` | **`agy`** + **`codex`** | 1 child worktree song song cùng `29.9`/`29.10` |
| **GĐ 4** | `29.13` (Quét đủ 173 màn + so ảnh baseline) | **`agy`** | Pro / `high` | Tự động + mắt thật | Nhánh tích hợp `m29/tactile-atelier` |
| **GĐ 4** | `29.14` (Guard mới, `/dev`, `DESIGN.md`, `defects/`) | **`codex`** | Flagship / `medium` | **`agy`** | 1 child worktree |
| **GĐ 4** | `29.15` (`pnpm gate --all`, bundle, Reviewer tổng, merge `main`) | **`agy`** (Lead) | Pro / `high` | **`codex` (`xhigh`)** | Chỉ merge khi Reviewer ĐẠT + Chủ dự án duyệt |

### 7.3. Bốn nguyên tắc vận hành của Leader

1. **Concept Shootout ở 4 Khoảnh khắc Vàng (`29.5`–`29.8`):** Ở bước concept trên `/dev`, dispatch 2 worker độc lập song song theo 2 hướng thẩm mỹ rõ rệt (*Apple Books / Editorial ấm áp* vs *Linear / Crisp Atelier sắc nét*), chụp ảnh `360` + `1920` (sáng/tối) đặt cạnh nhau cho chủ dự án chọn trước khi code vào màn thật.
2. **Cô lập tuyệt đối worktree & cổng preview (`orca-cli`):** Mỗi worker chạy trên child worktree riêng với cổng preview riêng (`4175`, `4176`, `4177`…), không bao giờ dùng chung cổng `4173` hay `dist-e2e` của worktree khác.
3. **Visual Context Pack gọn cho từng worker:** Chỉ truyền đúng 4 thứ khi giao việc: (a) mục WP trong tài liệu này, (b) thư mục ảnh hiện trạng của đúng đối tượng trong `.verify-screen/production-by-object/<OBJ>/`, (c) `DESIGN.md`, (d) `shadcn-rules.md`.
4. **Cổng kiểm duyệt 2 lớp trước khi gộp về nhánh tích hợp:**
   - **Lớp 1 — Kỹ thuật (`codex` `high`/`xhigh`):** soi SC1–SC49, `xl`, `768/1024`, `reduced-motion`, PowerSync offline; chặn mọi hack CSS ở màn lẻ (thiếu token/variant thì đẩy về `29.2`/`29.3`).
   - **Lớp 2 — Thị giác (`agy` `high`):** so ảnh mới cạnh ảnh baseline `0a0a93526`; chỉ đạt test mà không đẹp vượt trội hơn về chiều sâu & cảm xúc thì trả lại làm tiếp.

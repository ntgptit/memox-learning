# Phủ lại site học theo concept Tím hoa (M23)

> **M23 dừng ngày 2026-12-10** (chủ dự án). Tầng hiển thị viết lại bằng shadcn ở M24 ([ADR-0006](../architecture/decisions/0006-shadcn-presentation-layer.md), kế hoạch: [`wbs.md`](wbs.md) §24, các bước 24.0a, 24.0b, 24.1, 24.2, 24.3). 23.1b không làm, PR #748 đã đóng; 23.16 dừng; không mở WP mới. Tới khi merge M24, `main` chỉ nhận sửa backend và lỗi chặn người dùng. Nội dung dưới đây giữ làm lịch sử M23, không phải nguồn của việc mới; chỉ dẫn Astryx trong đó đã hết hiệu lực.

Kế hoạch chi tiết của mốc M23 trong [`wbs.md`](wbs.md) §23. Chủ dự án giao 2026-12-09. Tài liệu này chỉ lập kế hoạch: không có code, không đổi registry, không đổi `DESIGN.md`. Mỗi WP dưới đây chạy được trong một phiên cloud mới và một PR, theo mẫu prompt ở mục 7. Bản đầu viết 2026-12-09; cùng ngày chủ dự án bổ sung D9 đến D15 và trả lời Q23.1 đến Q23.8, bản này đã gồm các thay đổi đó.

Nguồn hình: gói concept `docs/process/ui-exemplars/client/` (README, `routes.md`, `router.html`, `index.html`, `screens/<ID>.html`, `shots/<ID>-d.jpg` 1440×900, `shots/<ID>-m.jpg` 360×800, bản `-dark`) và `docs/process/ui-exemplars/start/` (theme, số đo 360×800, `target.html`). Hai thư mục đang ở nhánh vận chuyển `design/client-screens`; WP 23.0 đưa vào `main`. Hai file prompt `PROMPT-client-screens.md`, `PROMPT-brand-kit.md` chỉ ở gốc nhánh vận chuyển (tên viết hoa trái luật G1 nên không chép vào `docs/`); đọc bằng `git show origin/design/client-screens:<tên file>`.

## 1. Mục tiêu và phạm vi

**Mục tiêu:** toàn bộ site học (người học và khu Giảng dạy) mang nhận diện "Tím hoa" và bố cục của concept đã duyệt: theme, font, bốn vật thể của trụ cột (thẻ học, tờ đề, bìa truyện, vé lớp), năm khu Học · Bộ thẻ · Luyện thi · Truyện · Lớp học, 51 màn S01 đến S52 (không có S45) và bảng biến thể S05b. Dữ liệu, trạng thái và luật nghiệp vụ giữ nguyên trừ bốn quyết định ở mục 2.

**Trong phạm vi:**

- Mọi route dưới `apps/web/src/routes/_app/` và `_auth/`, cùng `/auth/callback`, `/` và trang không tìm thấy (route lab `/dev/*` không tính).
- Hộp thoại, sheet, popover, toast, wizard thuộc các màn đó (cột "Registry" của bảng mục 3).
- Trạng thái tải, trống, lỗi, mất mạng, đang đồng bộ của từng màn theo `docs/screens/screen-states.yaml`.
- Chế độ sáng và tối; bốn cỡ chữ giao diện (Nhỏ, Mặc định, Lớn, Rất lớn; màn nhiều chữ kiểm thêm Lớn và Rất lớn ở 360 px).
- Khung site học: thanh trên máy tính, thanh trên và thanh tab điện thoại, menu ảnh đại diện, trang Tôi.

**Ngoài phạm vi:**

- Site quản trị (`/admin/*`): giữ bố cục và menu bên. Theme mới vẫn đổi màu của nó (giả định A6); màn dùng chung với site quản trị (làm bài thử đề, soạn đề) phải chụp cả bản quản trị để không vỡ.
- Thay đổi server: migration, RPC, sync config, Edge Function. Màn nào concept cần dữ liệu chưa có thì ghi vào câu hỏi mở, không thêm (giả định A4).
- e2e (đang tắt theo `AGENTS.md`): không viết hay sửa spec e2e làm điều kiện xong.
- Tính năng mới ngoài bốn quyết định của mục 2 (ví dụ tìm bộ thẻ, đề, truyện ở ô tìm: Q23.3; ảnh bìa bộ thẻ gán theo id: Q23.8).
- Màn `DEPRECATED` trong registry: `SCR-C-DECK-TREE-CARDS`, `SCR-C-STUDY-CARD-MENU`, `SCR-C-TEACH-QUESTIONS`.

## 2. Quyết định, giả định, câu hỏi mở

### 2.1 Trạng thái nền (kiểm 2026-12-09 bằng `gh api "repos/ntgptit/study-bloom/pulls?state=all&per_page=20"` và `git ls-remote`)

- **PR #712** (`refactor/ui-rules`: `DESIGN.md` mới, skill `ui`, `scripts/check-ui.mjs`): đã merge vào `main` lúc 2026-12-09 06:05 UTC (commit `f3b99edc`). Chặn "luật cũ chỉ cho component Astryx" đã gỡ. `verify:screen` hiện hành kiểm 360×800 và 1440×900, sáng và tối, 1920 chỉ kiểm tràn ngang (runbook Astryx (đã xoá ở M24)).
- **PR brand-kit** (`ui/brand-kit`): chưa có nhánh, chưa có PR. Nền (theme, font, token, khối thương hiệu) nằm trong mốc này: WP 23.1 đến 23.7.
- `DESIGN.md` ở `main` vẫn là bản nhận diện teal và Lexend, và có câu "Thư mục chưa có ảnh nghĩa là loại đó chưa có mẫu: chỉ được làm chính màn mẫu của loại đó". Q23.2 đã duyệt: 23.1 thêm dòng ảnh mẫu cho site học.
- Tailwind chưa nối token của Astryx (runbook Astryx (đã xoá ở M24), mục "Tailwind với token: bridge chưa nối"); WP 23.1 nối.

### 2.2 Quyết định của chủ dự án (2026-12-09: D1 đến D8 qua AskUserQuestion, D9 đến D15 qua góp ý cho PR #713)

| # | Câu hỏi | Trả lời | Hệ quả trong kế hoạch |
|---|---|---|---|
| D1 | Route `/classes` (S34) và Lớp học thành khu, tab | Đồng ý | Đăng ký `SCR-C-MY-CLASSES` (23.0); route, khu và tab thứ năm ở 23.14 |
| D2 | Tab điện thoại Học, Bộ thẻ, Luyện thi, Truyện, Lớp học; Thông báo vào chuông; Menu thành trang Tôi mở từ ảnh đại diện | Lần đầu chọn "Theo PROMPT-brand-kit" (tab Tôi thay Lớp học); ở câu 5 chủ dự án viết lại: "Phần khung và tab lấy theo router mới (năm khu có Lớp học, tôi mở từ ảnh đại diện), bỏ phần tab cũ trong PROMPT-brand-kit.md". Kế hoạch theo câu sau | Máy tính: thanh trên năm khu (+ Giảng dạy cho người dạy), không có mục Tiến độ. Điện thoại: năm tab trên; Tôi từ ảnh đại diện. Phần tab và menu ngang có "Tiến độ" của `PROMPT-brand-kit.md` §5 không làm |
| D3 | Tách Truyện thành khu riêng | Đồng ý | Khu `stories` mới ở 23.8; thay quyết định I15 của `stories.md` (23.0) |
| D4 | Mục "Đọc tiếp" trên trang Học | Đồng ý | Thêm vào §6f (23.0), dựng ở 23.12 |
| D5 | Nền | Phương án 1, kèm điều chỉnh ở D2 | `PROMPT-brand-kit.md` tách thành WP nền 23.1 đến 23.7 (và khung 23.8, 23.9), mỗi WP một PR vào `main`; WP màn chờ nền vào `main` |
| D6 | Giao | Mỗi WP một PR vào `main` | Khu chưa đổi chạy bố cục cũ trong khung mới (mục 6) |
| D7 | Gói concept | Vào `main` ở WP đầu | 23.0 chép `client/` và `start/` |
| D8 | Khu Giảng dạy | Trong mốc này | WP 23.36 đến 23.39 |
| D9 | Model của WP nền | WP nền (theme và token, khối thương hiệu, khung và router, thư viện vật thể dùng chung, trang Học) chạy `/model opus`, `/effort high` | 23.0 đến 23.9, 23.11, 23.12, 23.14 chạy Opus high (mục 5.1) |
| D10 | WP thử Sonnet | Ngay sau phần nền, làm Bộ thẻ (S15, S16) bằng `/model sonnet`, `/effort xhigh`. Tiêu chí: khớp ảnh concept ở 360 và 1440, sửa không quá một vòng. Đạt thì các WP màn còn lại dùng Sonnet xhigh; không đạt thì Opus high | 23.17 thành WP thử gồm S15 và S16 (23.18 gộp vào); điểm quyết định QĐ1 (mục 5.1) |
| D11 | Duyệt ảnh | Mọi WP có màn: PR có ảnh màn thật đặt cạnh ảnh concept ở 360 và 1440, kèm kết quả `verify:screen`; chủ dự án duyệt ảnh trước khi merge | TCC 9 |
| D12 | Soát cuối đợt | Cuối mỗi đợt một WP soát bằng `/model opus`, `/effort high`, so cả khu với ảnh concept | Thêm 23.42 (đợt 2) và 23.43 (đợt 7); 23.16, 23.25, 23.32, 23.40 so cả khu; cổng đợt (mục 5) |
| D13 | Câu hỏi mở | Q23.1, Q23.2 duyệt; Q23.3 đến Q23.8 theo mặc định | Mục 2.4; 23.1 thêm dòng ảnh mẫu, luật bốn vật thể, màu nhận ra trụ cột vào `DESIGN.md` |
| D14 | Thứ tự vật thể | 23.2 chạy trước một mình để chốt cách viết khối dùng chung; 23.3 đến 23.7 chạy sau, theo đúng cách đó; 23.2 đến 23.7 và 23.11 chạy Opus high | 23.2 điền mục 4.2; 23.3 đến 23.7 phụ thuộc 23.2 |
| D15 | Rollout khung | Giữ PR 23.8 và 23.9 chưa merge tới khi 23.14 sẵn sàng, rồi merge liền ba PR. 23.16 có điểm quyết định QĐ2 cho đợt 4 trở đi | Mục 6; 23.14 chuyển vào đợt 2 để thời gian giữ PR ngắn; QĐ2 (mục 5.1) |
| D16 | Thang chữ (2026-12-10, sau ảnh PWA trên Galaxy S23 Ultra: "nặng mắt cho người sử dụng mobile") | Chọn hướng B: 800 chỉ cho logo chữ, tiêu đề màn 700, tiêu đề nhóm, tên hàng, nút, nhãn 600, chữ thường 400; điện thoại 22, 17, 15, 14 px (ô nhập 16, nhãn tab 12); từ trên thẻ trang chủ tối đa 44 px, trên bìa 26; nút chính cao 48, bóng nhẹ | `DESIGN.md` (Chữ, Cỡ, Nút, luật 5) và gói concept dựng lại theo B; WP 23.1b; không mở WP màn mới tới khi 23.1b vào `main` |

### 2.3 Giả định

- **A1. Đích của `/study` là S05 và S05b của concept** (Q23.5 chốt theo mặc định), không phải `start/target-*.png`. Concept site học vẽ sau, có Lớp của tôi và Đọc tiếp, và hero là băng chuyền "Việc tiếp theo" đúng §6f. `start/` vẫn là nguồn số đo của khối (thẻ học, nút, chữ, thanh trên, thanh tab) và các tình huống khó (từ dài, cỡ chữ Rất lớn, 360×720). Tiêu đề "Hôm nay ôn N từ, khoảng M phút" của `start/` không làm. Xem Q23.5.
- **A2.** Nhánh vận chuyển `design/client-screens` giữ tới khi xong 23.41 (hai file prompt chỉ ở đó).
- **A3. Concept khác luật thì luật thắng**, ghi trong PR. Các chỗ đã thấy khi lập kế hoạch: (a) vé lớp của người học vẽ số học viên và chữ cái của bạn cùng lớp, nhưng `MyClass` không có số học viên và danh sách bạn cùng lớp chỉ có khi giáo viên bật (E36, §6i.1): Q23.4; (b) S34 trên máy tính có hai nút đặc màu ("Vào lớp bằng mã", "Làm bài") trái luật 3 của `DESIGN.md`; (c) ô tìm ghi "Tìm thẻ, bộ thẻ, đề, truyện" nhưng `/search` chỉ tìm thẻ trên máy: Q23.3; (d) S16 không vẽ bộ có bộ con: dùng khuôn Danh sách (hàng phẳng) cho bộ con; (e) "mã lớp to" trên vé lớp của người học: người học không có mã vào lớp trong dữ liệu, nên ô hiện chữ tắt của tên lớp (hàm thuần trong `features/classes/domain`), không hiện mã vào lớp.
- **A4.** M23 không đổi server. Dữ liệu concept cần mà chưa có thì ẩn phần đó và ghi câu hỏi mở.
- **A5.** Cỡ của mốc này theo luật chia WP (mục 4.1), không theo S/M/L tính ngày ở đầu `wbs.md`.
- **A6.** Theme mới áp cho cả site quản trị (cùng provider); site quản trị chỉ giữ bố cục. Theme cũ còn trong Cài đặt › Giao diện; người đã lưu theme cũ vẫn thấy theme cũ.
- **A7.** Màu nhận ra trụ cột (`routes.md`) vào theme ở 23.1 dưới tên theo vai trò; luật bốn vật thể và màu trụ cột vào `DESIGN.md` cũng ở 23.1 (Q23.1 đã duyệt).
- **A8.** Lần thử đề của giáo viên và admin (`/teach/exams/*/trials*`, `/admin/exams/*/trials*`) dùng lại màn S27 đến S29 với dải "Lượt thử", nên đổi theo 23.28, 23.29.

### 2.4 Câu hỏi mở (chủ dự án trả lời 2026-12-09)

| ID | Câu hỏi | Trả lời | Hệ quả |
|---|---|---|---|
| Q23.1 | Thêm luật "vật thể của bốn trụ cột" và "màu nhận ra trụ cột" (`routes.md`, phần đề xuất cho DESIGN.md) vào `DESIGN.md` ngay ở 23.1? | Đồng ý; viết gọn, `DESIGN.md` vẫn ≤ 120 dòng | 23.1 thêm; 23.41 chỉ còn bảng ánh xạ khuôn (Q23.6) và chỉnh theo điều học được |
| Q23.2 | `DESIGN.md` chỉ cho redesign màn mẫu khi thư mục loại màn chưa có ảnh. Thêm dòng ảnh mẫu cho site học? | Duyệt: 23.1 thêm dòng "Gói docs/process/ui-exemplars/client/ là ảnh mẫu đã duyệt cho mọi màn của site học" | Gỡ chặn từ đợt 3 |
| Q23.3 | Ô tìm ở thanh trên: giữ tìm thẻ trên máy hay mở rộng sang bộ thẻ, đề, truyện? | Mặc định: giữ tìm thẻ (placeholder "Tìm thẻ") | 23.8, 23.21; mở rộng là việc nghiệp vụ ngoài M23 |
| Q23.4 | Vé lớp của người học: số học viên và chữ cái bạn cùng lớp? | Mặc định: hàng chữ cái chỉ khi giáo viên bật danh sách lớp (E36); bỏ số học viên | 23.6, 23.12, 23.14 |
| Q23.5 | Đích của `/study`: S05 của concept hay `start/target-*.png`? | Mặc định: S05 | A1; 23.11, 23.12 |
| Q23.6 | Ghép "Tám khuôn trang" của concept vào "Bốn loại màn" của `DESIGN.md`? | Mặc định: đề xuất bảng ánh xạ ở 23.41 để chủ dự án duyệt | 23.41 |
| Q23.7 | Hai theme cũ giữ lâu dài trong Cài đặt? | Mặc định: giữ | 23.41 không xoá theme cũ |
| Q23.8 | Ảnh vật trên bìa bộ thẻ gán theo id bộ (nhánh `pilot/3d-town`) có làm trong M23? | Mặc định: không; bìa chỉ có chữ | 23.3 |

## 3. Bảng phủ màn

Ảnh đích của mọi màn: `shots/<ID>-d.jpg` (1440) và `shots/<ID>-m.jpg` (360), cùng `-dark-d`, `-dark-m`, chỉ để xem nhanh; số đo ở `screens/<ID>.html`, và mọi lần so với màn thật dựng lại từ đó theo SP (mục 4.1). Cột "State" ghi số state trong registry và các state chính; WP đọc đủ danh sách bằng `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory list states --screen <ID>`. ★: màn nhiều chữ, kiểm thêm cỡ chữ Lớn và Rất lớn ở 360. Đường dẫn code tính từ `apps/web/src/`.

### 3.1 Màn có trong concept

| Màn | Route | Registry (kể cả hộp thoại, sheet) | Code hiện tại (chính) | WP | State phải vẽ | Rủi ro |
|---|---|---|---|---|---|---|
| S01 | `/login` | SCR-S-LOGIN, SCR-S-AUTH-LAYOUT | `features/auth/screens/sign-in-screen.tsx`, `app/layout/auth-layout.tsx`, `features/auth/ui/auth-page.tsx` | 23.10 | 7: mặc định, lỗi nhập, đang gửi, bị khoá, lỗi, dữ liệu một phần, đã đăng nhập | Cột trái cần cả bốn vật thể |
| S02 | `/register` | SCR-S-REGISTER | `features/auth/screens/sign-up-screen.tsx` | 23.10 | 7: như S01, thêm thành công | |
| S03 | `/forgot-password` | SCR-S-FORGOT | `features/auth/screens/forgot-password-screen.tsx` | 23.10 | 6 | |
| S04 | `/reset-password` | SCR-S-RESET | `features/auth/screens/reset-password-screen.tsx` | 23.10 | 6: tải, lỗi, mặc định, lỗi nhập, đang gửi, thành công | |
| S05 ★ | `/study` | SCR-C-HOME (JOIN-CLASS xem S34) | `features/home/screens/home-screen.tsx`, `features/home/ui/*`, `features/home/domain/home-blocks.ts` | 23.11 (đầu trang, Việc tiếp theo), 23.12 (khối dưới) | 26: tải, lỗi, chưa có bộ, phiên dở, đến hạn, thẻ mới, bài giao, đề dở, nhiều việc, bộ đang học, bộ mẫu cần mạng, chưa có chuỗi, tiến độ hôm nay (4 dạng)…; mới: Đọc tiếp (có, không), Lớp của tôi dạng vé | §6f có bố cục cũ (2026-11-27) phải thay; 22 mục sổ lỗi ở `features/home` |
| S05b | (biến thể của S05) | SCR-C-HOME: Exam in progress, Resume existing session, Assignment pending, Review due | như S05 | 23.11 | Bốn slide đã vẽ (tờ đề, thẻ học dở, vé lớp, chồng thẻ ôn); hai slide không vẽ: Học mới (thẻ học, từ mới kế), Thêm bộ đầu tiên (BloomClay trống) | Nội dung câu trên tờ đề chỉ hiện khi đọc được trên máy |
| S06 | `/study/today` | SCR-C-TODAY | `features/study/screens/today-screen.tsx` | 23.13 | 3: tải, trống, có dữ liệu | |
| S07 | `/decks/$deckId/learn`, `/decks/learn` | SCR-C-LEARN, SCR-C-LEARN-COMPLETE, SCR-C-SESSION-RESUME, SCR-C-STUDY-CARD-EDIT, SCR-C-CARD-FONT | `features/study/screens/learn-screen.tsx`, `new-learning-session-view.tsx`, `features/study/ui/study-session-frame.tsx` | 23.22 | 15 (+1, 1, 5, 2) | Snapshot `study_sessions` không đổi; khoá học trên hai máy |
| S08 | `/decks/$deckId/review`, `/decks/review` | SCR-C-REVIEW, SCR-C-REVIEW-GAME-PICKER | `features/review/screens/review-screen.tsx`, `features/review/ui/review-game-picker.tsx` | 23.22 | 10 + 2 (mặc định, "Lần trước") | |
| S09 | (route S08) | SCR-C-GAME-RECALL | `features/study/ui/recall-game.tsx` | 23.23 | 2: che, đã hiện | Đếm ngược đọc từ cài đặt, không viết số |
| S10 | (route S08) | SCR-C-GAME-GUESS | `features/study/ui/guess-game.tsx` | 23.23 | 3 | |
| S11 | (route S08) | SCR-C-GAME-MATCH | `features/study/ui/match-game.tsx` | 23.23 | 4 | Số thẻ mỗi lượt theo logic có sẵn |
| S12 | (route S08) | SCR-C-GAME-FILL | `features/study/ui/fill-game.tsx`, `shared/ui/hangul-keyboard.tsx` | 23.23 | 4 | Bàn phím Hangul (sổ lỗi `shared/ui`) |
| S13 | (route S07, S08) | SCR-C-REVIEW-COMPLETE, SCR-C-LEARN-COMPLETE | `features/review/ui/review-complete.tsx`, `features/study/ui/session-complete.tsx` | 23.22 | 1 + 2 | |
| S14 | `/decks/$deckId/auto-play` | SCR-C-AUTOPLAY | `features/autoplay/screens/auto-play-screen.tsx`, `ui/auto-play-view.tsx` | 23.24 | 9 | |
| S15 | `/decks` | SCR-C-DECK-LIST, -DECK-LIST-DETAIL, -DECK-FILTER, -DECK-REVIEW-PICK, -ROOT-STUDY-PICKER | `features/decks/screens/deck-list-home-screen.tsx`, `ui/deck-menus.tsx`, `ui/deck-filter-sheet.tsx`, `ui/deck-review-sheet.tsx` | 23.17 (WP thử) | 24 + 3 + 3 + 1 + 1 | Cây bộ thẻ, chọn nhiều, nhấn giữ; 29 mục sổ lỗi ở `features/decks`; ROOT-STUDY-PICKER không có `impl`: kiểm còn dùng không |
| S16 | `/decks/$deckId` | SCR-C-DECK-DETAIL, -DECK-MENU, -DECK-COPY, -DECK-EXPORT, -DECK-RELEARN, -CARD-TRANSFER | `features/decks/screens/deck-page-screen.tsx`, `use-deck-menu.tsx`, `deck-page-dialogs.tsx` | 23.17 (WP thử) | 19 + 5 + 4 + 2 + 5 + 4 | Bộ có bộ con không được vẽ (A3d) |
| S17 | `/decks/new`, `/decks/$deckId/edit` | SCR-C-DECK-CREATE, -DECK-EDIT, -UNSAVED-GUARD | `features/decks/screens/create-deck-screen.tsx`, `edit-deck-screen.tsx`, `ui/deck-form.tsx`, `app/decks/use-unsaved-guard.tsx` | 23.19 | 8 + 10 + 1 | |
| S18 | `/decks/$deckId/cards/new`, `/decks/$deckId/cards/$cardId` | SCR-C-CARD-NEW, -CARD-EDIT, -CARD-MOVE, -CARD-RELEARN | `features/cards/screens/card-editor-screen.tsx`, `ui/card-form.tsx`, `ui/card-editor-page.tsx` | 23.19 | 8 + 10 + 5 + 3 | Xem trước bằng thẻ học (23.2) |
| S19 ★ | `/decks/import` | SCR-C-IMPORT | `features/import/screens/import-csv-screen.tsx`, `ui/import-view.tsx` | 23.20 | 10: bốn bước, kéo thả, Excel phân cấp, lỗi, đang gửi, xong | |
| S20 | `/curated` | SCR-C-CURATED-LIBRARY | `features/curated/screens/curated-library-screen.tsx`, `ui/curated-views.tsx` | 23.21 | 5: tải, lỗi, trống, có dữ liệu, ngoại tuyến | Là tab "Bộ thẻ mẫu" của khu Bộ thẻ |
| S21 | `/curated/$deckId` | SCR-C-CURATED-PREVIEW | `features/curated/screens/curated-preview-screen.tsx` | 23.21 | 9 | |
| S22 | `/search` | SCR-C-SEARCH | `features/cards/screens/search-screen.tsx`, `ui/search-view.tsx` | 23.21 | 8 | Q23.3 |
| S23 | `/exams` | SCR-C-EXAM-HUB | `features/exams/screens/exam-hub-screen.tsx`, `ui/exam-hub-view.tsx`, `ui/exam-page.tsx` | 23.26 | 6 | Đọc `features/exams/AGENTS.md` trước |
| S24 | `/exams/formats/$formatId` | SCR-C-EXAM-LIST | `features/exams/screens/exam-list-screen.tsx`, `ui/exam-list-view.tsx` | 23.26 | 8 | Phân trang ở server |
| S25 ★ | `/exams/$examId` | SCR-C-EXAM-DETAIL, -EXAM-TAB-OVERVIEW, -TAB-HISTORY, -TAB-WORDS, -EXAM-DOWNLOAD, -EXAM-START | `features/exams/screens/exam-detail-screen.tsx`, `ui/exam-detail-view.tsx`, `ui/exam-dialogs.tsx` | 23.27 | 11 + 3 + 4 + 5 + 1 + 3 | |
| S26 | `/exams/open` | SCR-C-EXAM-OPEN | `features/exams/screens/exam-open-screen.tsx` | 23.26 | 5 | Bỏ lượt có xác nhận |
| S27 ★ | `/exams/attempts/$attemptId` | SCR-C-EXAM-ATTEMPT, -EXAM-PALETTE, -EXAM-NOTE (dùng chung SCR-C-TEACH-TRIAL-ATTEMPT) | `features/exams/screens/exam-attempt-screen.tsx`, `ui/exam-attempt-view.tsx`, `ui/question-view.tsx`, `ui/note-dialog.tsx` | 23.28 | 13 + 1 + 2 | Lượt thử của site quản trị dùng chung; đáp án chỉ hiện khi đã khoá |
| S28 | `/exams/attempts/$attemptId/result` | SCR-C-EXAM-RESULT (+ TEACH-TRIAL-RESULT) | `features/exams/screens/exam-result-screen.tsx`, `ui/exam-result-view.tsx` | 23.29 | 6 | Không viết điểm hay ngưỡng cấp |
| S29 ★ | `/exams/attempts/$attemptId/review` | SCR-C-EXAM-REVIEW (+ TEACH-TRIAL-REVIEW) | `features/exams/screens/exam-review-screen.tsx`, `ui/exam-review-view.tsx` | 23.29 | 6 | |
| S30 | `/exams/history` | SCR-C-EXAM-HISTORY | `features/exams/screens/exam-history-screen.tsx` | 23.26 | 5 | |
| S31 | `/stories` | SCR-C-STORIES | `features/stories/screens/stories-screen.tsx`, `ui/stories-catalogue-view.tsx`, `ui/story-card.tsx` | 23.30 | 6: tải, lỗi, trống, không khớp lọc, có dữ liệu, thư viện trống | Lọc làm cuộn về đầu (sổ lỗi) |
| S32 ★ | `/stories/$storyId` | SCR-C-STORY, -STORY-ADD-WORDS | `features/stories/screens/story-screen.tsx`, `ui/story-detail-view.tsx`, `ui/add-words-dialog.tsx` | 23.30 | 12 + 4 | |
| S33 ★ | `/stories/$storyId/chapters/$chapterId` | SCR-C-STORY-READER, -STORY-TERM, -STORY-COMMENTS, -STORY-REPORT-COMMENT, -STORY-DELETE-COMMENT | `features/stories/screens/story-reader-screen.tsx`, `ui/story-reader-view.tsx`, `ui/story-blocks-view.tsx`, `ui/comments-panel.tsx` | 23.31 | 10 + 1 + 12 + 2 + 1 | Ảnh trong chương cần mạng |
| S34 | `/classes` (mới) | SCR-C-MY-CLASSES (PLANNED ở 23.0), SCR-C-JOIN-CLASS | mới trong `features/classes/screens/`; `features/classes/ui/join-class-dialog.tsx`, `hooks/use-my-assignments.ts`, `hooks/use-my-classes.ts` | 23.14 | Đăng ký ở 23.0: tải, lỗi, ngoại tuyến, chưa ở lớp nào, có dữ liệu, bài chưa mở; JOIN-CLASS 5 | A3a, A3b, A3e |
| S35 | `/classes/$classId` | SCR-C-MY-CLASS | `features/classes/screens/my-class-screen.tsx`, `ui/my-class-view.tsx` | 23.15 | 9 | |
| S36 | `/join/$token` | SCR-C-JOIN-LINK (mã: SCR-C-JOIN-CLASS ở 23.14) | `features/classes/screens/join-by-link-screen.tsx`, `ui/join-by-link-view.tsx` | 23.15 | 8 | |
| S37 | `/stats` | SCR-C-STATS | `features/stats/screens/stats-screen.tsx`, `ui/stats-view.tsx`, `ui/period-chart.tsx` | 23.13 | 5 | Biểu đồ toàn 0 (sổ lỗi) |
| S38 | `/stats/streak` (`/study/streak` chuyển tới) | SCR-C-STREAK | `features/stats/screens/streak-screen.tsx`, `ui/streak-view.tsx`, `app/shell/section-pages.tsx` | 23.13 | 4 | |
| S39 | `/menu` | SCR-C-MENU | `app/shell/menu-page.tsx` | 23.9 | 1 + mới: người dạy, quản trị | |
| S40 | `/notifications` | SCR-C-NOTIFICATIONS | `features/notifications/screens/notifications-screen.tsx`, `ui/*` | 23.33 | 11 | Chip cuộn ngang, bề rộng desktop (sổ lỗi) |
| S41 | `/settings` | SCR-C-SETTINGS | `features/settings/screens/settings-screen.tsx` | 23.34 | 2 | |
| S42 | `/settings/$group` | SCR-C-SETTINGS-APPEARANCE, -ACCOUNT, -NOTIFICATIONS, -REMINDERS (23.34); -LEARNING, -REVIEW, -PRACTICE, -INPUT, -AUDIO, -CARDS, SCR-C-SRS-INTERVALS (23.35) | `app/shell/section-pages.tsx`, `features/settings/ui/settings-topic-frame.tsx` và file section của từng nhóm | 23.34, 23.35 | 2–4 mỗi nhóm | |
| S43 | `/help` | SCR-C-HELP | `features/help/screens/help-screen.tsx` | 23.33 | 1 | |
| S44 | `/help/chat` | SCR-C-SUPPORT-CHAT | `features/support/screens/support-chat-screen.tsx`, `ui/support-*` | 23.33 | 11 | Chuỗi `data-fill-page` (sổ lỗi 2026-12-08) |
| S46 | `/teach/classes` (`/teach` chuyển tới) | SCR-C-TEACH-CLASSES, -CLASS-NAME | `features/classes/screens/teaching-classes-screen.tsx`, `ui/teaching-classes-view.tsx`, `ui/class-name-dialog.tsx` | 23.36 | 7 + 4 | |
| S47 | `/teach/classes/$classId` | SCR-C-TEACH-CLASS, -INVITE-LINKS, -ASSIGN-EXAM | `features/classes/screens/class-detail-screen.tsx`, `ui/class-detail-view.tsx`, `ui/invite-links-dialog.tsx`, `ui/assign-exam-dialog.tsx` | 23.36 | 12 + 6 + 7 | Không bao giờ hiện e-mail học viên |
| S48 | `/teach/classes/$classId/assignments/$assignmentId` | SCR-C-ASSIGNMENT-RESULTS, -DECIDE-ATTEMPT, -EDIT-TARGETS | `features/classes/screens/assignment-results-screen.tsx`, `ui/assignment-results-view.tsx` | 23.37 | 10 + 5 + 4 | |
| S49 | `/teach/exams` | SCR-C-TEACH-EXAMS, -NEW-EXAM | `features/classes/screens/my-exams-screen.tsx`, `ui/my-exams-view.tsx`, `features/exam-authoring/ui/new-exam-dialog.tsx` | 23.37 | 7 + 4 | |
| S50 ★ | `/teach/exams/$examId` | SCR-C-TEACH-EXAM, -TEACH-EXAM-INFO, -TEACH-QUESTION-GROUP, -TEACH-QUESTION, -TEACH-ANSWER-KEY | `features/exam-authoring/screens/exam-screen.tsx`, `ui/exam-editor-view.tsx`, `ui/exam-view.tsx` | 23.38 | 12 + 4 + 4 + 3 + 4 | Dùng chung với `/admin/exams/$examId` |
| S51 | `/teach/exams/$examId/review` | SCR-C-TEACH-EXAM-REVIEW | `features/exam-authoring/screens/exam-review-screen.tsx` | 23.39 | 8 | Dùng chung với `/admin/exams/$examId/review` |
| S52 | `/teach/exams/$examId/trials`, `/teach/exams/$examId/trials/$attemptId`, `/teach/exams/$examId/trials/$attemptId/result`, `/teach/exams/$examId/trials/$attemptId/review` | SCR-C-TEACH-TRIALS, -TEACH-TRIAL-ATTEMPT, -TRIAL-RESULT, -TRIAL-REVIEW | `features/exams/screens/exam-trials-screen.tsx`, `ui/exam-trials-view.tsx` (+ màn S27 đến S29) | 23.39 (danh sách, dải "Lượt thử"); làm bài, kết quả, xem lại theo 23.28, 23.29 | 11 + 13 + 8 + 6 | A8 |

### 3.2 Màn có trong registry hoặc route nhưng concept không vẽ

| Registry / route | Loại | WP | Khuôn dùng |
|---|---|---|---|
| SCR-S-AUTH-CALLBACK `/auth/callback` (`routes/auth/callback.tsx`) | route | 23.10 | Vào app, chỉ vòng chờ (concept: ẩn) |
| SCR-S-ROOT-REDIRECT `/`, SCR-S-SITE-CHOICE | route chuyển, hộp thoại | 23.10 | Không có giao diện; hộp thoại chọn site theo theme |
| SCR-S-NOT-FOUND (đường dẫn không khớp) | route | 23.10 | Trạng thái lỗi một hình BloomClay, một nút về Học |
| SCR-C-SHELL | layout | 23.8 (máy tính), 23.9 (điện thoại) | Thanh trên, tab, menu ảnh đại diện; 12 state (đồng bộ, chuông có số, Tập trung…) |
| SCR-C-SPEECH-PROBLEM | hộp thoại | 23.9 | Hộp thoại theo theme |
| SCR-S-PWA-UPDATE, SCR-S-PWA-INSTALL, SCR-S-STALE-BUILD | toast, hộp thoại | 23.9 | Toast nằm trên thanh tab |
| `/study/streak`, `/teach` | route chuyển | 23.13, 23.36 | Không có giao diện; kiểm vẫn chuyển đúng |
| `curated.tsx`, `exams.tsx`, `stories.tsx` (`routes/_app/`) | layout chỉ có Outlet | 23.21, 23.26, 23.30 | Không có giao diện |
| SCR-C-DECK-TREE-CARDS, SCR-C-STUDY-CARD-MENU, SCR-C-TEACH-QUESTIONS | DEPRECATED | — | Không làm |

Route lab không tính: `routes/dev.compositions.tsx`, `dev.frame.tsx`, `dev.workbench.tsx`.

## 4. Work package

### 4.1 Luật chung của mọi WP

**Cỡ (luật của mốc):** S: tối đa 3 màn đơn giản hoặc 1 khối dùng chung. M: 1 màn phức tạp hoặc 4 đến 6 màn đơn giản. Không có L. Ngoại lệ duy nhất: WP thử 23.17 gồm hai màn phức tạp S15 và S16 do chủ dự án chỉ định (D10). Mỗi WP một phiên cloud, một PR vào `main` (dạng thường, không draft), kiểm chứng độc lập.

**Model:** theo dòng "Model" của WP. WP màn (◆) chạy theo kết luận mới nhất của QĐ1, QĐ2 ở `wbs.md` §23 (mục 5.1).

**Bắt đầu mỗi WP:**

1. `git fetch origin main`, tạo nhánh của WP (mục 7) từ `origin/main`. Gói concept đọc trên `main`; trước khi 23.0 vào `main` thì `git fetch origin +refs/heads/design/client-screens:refs/remotes/origin/design/client-screens` rồi `git worktree add ../sb-design origin/design/client-screens` (chỉ đọc). Riêng 23.9 và 23.14: sau khi tạo nhánh, merge nhánh khung chưa merge của WP trước (mục 6).
2. Đọc WP này, `AGENTS.md`, `DESIGN.md`, skill `ui`; đọc `routes.md` và ảnh đích của các màn trong WP; `screens/<ID>.html` khi cần số đo.
3. `PYTHONPATH=tools/defect-log python3 -m defect_log consult <thư mục sẽ đụng>` và làm theo `prevention`; PR nêu ID đã áp.
4. Đọc registry của các ID trong WP và màn hiện tại để lấy dữ liệu, state, hành động. Không chép bố cục cũ.
5. Quy tắc dựng màn: `git show origin/design/client-screens:PROMPT-client-screens.md`, chỉ áp mục 1, mục 3 bước 4 và 5, phần nội dung báo cáo của mục 4. Bỏ mục 0, 2, 3 bước 1 đến 3 (đã chia thành WP); nhánh và lệnh kiểm chứng theo tài liệu này và `AGENTS.md`.

**Khi làm:**

- State, hành động mới hay đổi: đăng ký trong `docs/screens/*.yaml` trước khi viết code, trong cùng PR (skill `screen-registry`).
- Vật thể và khối lấy từ `shared/ui` (23.2 đến 23.7). Thiếu biến thể thì thêm vào chính khối đó, chụp lại mọi màn đang dùng nó (sổ lỗi, pattern `shared-change-unchecked-consumers`); không tạo bản riêng trong feature.
- Mỗi file chỉ do một WP của cùng đợt sửa (cột "Sở hữu file" ở mục 5). File của WP khác cần đổi thì đợi WP đó vào `main`.
- Prop Astryx tra bằng `pnpm astryx component <Tên>`, không đoán. Không hex, không màu Tailwind có sẵn trong TSX.
- **Astryx ghim cứng `0.7.20` suốt M23** (chủ dự án 2026-12-09): mọi gói `@astryxdesign/*` giữ đúng phiên bản trong `apps/web/package.json`, không WP nào nâng (kể cả `pnpm astryx upgrade`, đổi lockfile kéo theo Astryx). Muốn nâng thì làm WP riêng sau M23, có chụp so ảnh toàn site.
- **Vật thể và khối mới trong `shared/ui`** (chủ dự án 2026-12-09): dựng bằng component Astryx (bố cục và hành vi), Tailwind với token chỉ bổ sung khi prop không đủ; phần hình Astryx không vẽ được (vật thể SVG, cuống vé…) là ngoại lệ có chú thích `astryx-exception` (sửa 2026-12-09 theo `DESIGN.md`, mục "Dựng bằng gì").

**Tiêu chí chấp nhận chung (TCC), áp cho mọi WP có màn:**

1. Màn dựng và ảnh đích chụp theo SP (mục ngay dưới) ở 1440×900 và 360×800 (sáng; tối với màn có ảnh `-dark`), so từng thành phần: cùng khuôn trang (`routes.md`, "Tám khuôn trang"), cùng thứ tự khối; thanh trên 64 (máy tính) và 52 (điện thoại), thanh tab 64, nút chính 48 trên điện thoại (D16), cỡ và độ đậm chữ đúng `DESIGN.md` mục Chữ, Cỡ và concept đã dựng lại theo thang B (`start/target.html` không còn là nguồn cỡ chữ); khối lệch vị trí quá 8 px so với `screens/<ID>.html` (đo bằng `getBoundingClientRect`) và thành phần vượt ngưỡng SP 6 được liệt kê kèm lý do trong PR.
2. `pnpm verify:screen --route <route>` không lỗi (tràn ngang, axe, font) ở 360 và 1440, sáng và tối, cho mọi route của WP; hộp thoại, sheet mở bằng `--click`; cảnh báo còn lại ghi trong PR.
3. Đủ mọi state và hành động trong registry của các ID thuộc WP; `ui_inventory validate` không thêm lỗi so với trước WP.
4. Mọi chữ qua `useT()`, có cả vi và en. Không viết số câu, thời lượng, điểm, ngưỡng vào code hay chuỗi i18n.
5. `apps/web/src/shared/styles/ui-baseline.json` không tăng (`check-ui` trong lint); file đã sửa còn trong baseline thì co lại bằng `node scripts/check-ui.mjs --shrink-baseline`.
6. Vật thể giữ chất liệu sáng ở chế độ tối; một nút đặc màu mỗi khung nhìn (luật 3 của `DESIGN.md` thắng concept).
7. Màn ★: chụp thêm cỡ chữ giao diện Lớn và Rất lớn ở 360, không tràn, nút chính không bị che.
8. Concept khác luật nghiệp vụ: luật thắng, PR ghi chỗ khác và cách chọn.
9. PR có: bảng màn (ID, route, đã làm hay chưa); với mọi màn trong WP, **ảnh màn thật đặt cạnh ảnh concept ở 360 và 1440** (ảnh ghép hai cột theo SP: trái là concept dựng lại từ `screens/<ID>.html`, phải là bản dựng, cùng viewport và cùng `deviceScaleFactor`; thêm bản tối khi concept có ảnh `-dark`) và **bảng lệch theo thành phần** (SP 7), đặt ở `docs/process/ui-exemplars/client/review/<WP>/` và chèn bằng link `https://github.com/ntgptit/study-bloom/blob/<sha>/<đường dẫn>?raw=true`; **kết quả `verify:screen`** (route × khổ × chế độ, số lỗi tràn ngang, axe, font); số vòng sửa sau lần so ảnh đầu; lệnh đã chạy với kết quả thật, phần chưa chạy ghi "chưa chạy", "e2e đang tắt". Merge theo mục "Soát và merge" dưới đây: chưa merge thì dòng WP ở `wbs.md` ghi 🔶 "chờ soát". Trước khi merge, xoá `review/<WP>/` trong commit cuối (link theo SHA vẫn mở được).
10. Đã chạy `defect_log consult` cho mọi thư mục WP đụng; PR nêu ID đã áp dụng. e2e đang tắt: không là điều kiện xong.
11. Chữ chỉ qua token theo vai trò của 23.1b: không `font-extrabold`, `font-black` hay cỡ chữ trần (luật của `check-ui` từ 23.1b); `verify:screen` không cảnh báo quá bốn cỡ chữ giao diện ở điện thoại (D16).

**So cùng pixel (SP; chủ dự án chốt 2026-12-09): áp cho phiên WP (TCC 1, TCC 9), Reviewer và mọi WP soát (23.16, 23.25, 23.32, 23.40, 23.42, 23.43).** Soát màn phải bóc màn thành thành phần và so từng thành phần trên cùng một lưới pixel, theo [`docs/runbooks/screen-compare.md`](../runbooks/screen-compare.md) (các bước 1 đến 8 của runbook gọi là SP 1 đến SP 8: điều kiện chụp, bóc thành phần, cắt 1:1, đo, ngưỡng, bảng lệch). Nhìn cả màn bằng mắt, hay đặt cạnh nhau hai ảnh khác hệ pixel, không được tính là đã soát. Trong M23, ảnh đích luôn dựng lại từ `docs/process/ui-exemplars/client/screens/<ID>.html` (tối: `<ID>-dark.html`); không so với `shots/*.jpg` (JPEG nén; ảnh điện thoại chụp `deviceScaleFactor` 2, ảnh máy tính 1, còn `verify:screen` chụp 1).

**Kiểm chứng (KC; chủ dự án chốt 2026-12-09: trong phạm vi M23, mục này thắng mục "Kiểm chứng" của `AGENTS.md`):**

- KC-nhanh (phiên con, trong lúc sửa và trước mỗi commit; đây là toàn bộ việc kiểm của phiên con, **phiên con không chạy `pnpm gate`**): `pnpm --filter @memox/web run typecheck`; `pnpm --filter @memox/web run lint` (gồm `check-structure`, `check-ui`); `pnpm --filter @memox/web exec vitest run <test cạnh file đã đổi>` và `pnpm --filter @memox/web exec vitest related --run <file đã đổi>`; KC-màn cho route của WP; một lần `pnpm --filter @memox/web exec vite build` ở commit cuối (thêm route thì chạy `VITE_E2E=1 pnpm --filter @memox/web exec vite build` lúc sửa để sinh `src/app/routeTree.gen.ts`; build thường ghi route tree vào `.tanstack/`). Trước khi báo xong: `pnpm --filter @memox/web exec astryx docs is-my-code-good --full`, Source check trên file TS/TSX đã đổi, thay thẻ HTML gốc theo `DESIGN.md` ("Dựng bằng gì"; chủ dự án chốt 2026-12-09). PR ghi SHA đã kiểm (commit cuối đã chạy đủ các bước trên).
- KC-màn: server preview theo runbook Astryx (đã xoá ở M24), `pnpm verify:screen --route <route> --signed-in yes` (thêm `--seed library|tree|inbox|exams|exam-design` khi có dữ liệu mẫu, `--admin yes` cho route quản trị dùng chung, `--states data,empty` khi cần cả hai), chụp và so theo SP (TCC 1).
- KC-registry (khi đổi `docs/screens`): `export PYTHONPATH=tools/ui-inventory && python3 -m ui_inventory registry && python3 -m ui_inventory registry --check && python3 -m ui_inventory validate`.
- KC-khối (khối `shared/ui`): mục trong Component Workbench (`app/dev/workbench/`) và `node scripts/workbench-check.mjs --only <id> --content long` rồi `--content extreme`; cập nhật baseline chỉ sau khi chủ dự án duyệt ảnh. `workbench-check --all` chỉ chạy khi WP đổi theme hoặc khối `shared/ui`; WP màn chỉ kiểm workbench của khối nó đổi.
- KC-merge (Lead, lúc merge): SHA phiên con đã kiểm vẫn là đầu nhánh và `main` chưa đi tiếp thì merge luôn, không chạy lại. `main` đã đi tiếp thì merge `main` vào nhánh: không xung đột thì chỉ chạy typecheck và `vite build`; có xung đột hoặc phần merge đụng `shared/ui` thì chạy lại KC-nhanh cho phần đụng.
- KC-gate (`pnpm gate` đầy đủ, `--jobs` mặc định, không `--jobs 1`) chỉ chạy ở ba chỗ: (a) WP đổi `package.json` hoặc lockfile và (b) WP khối dùng chung 23.2 đến 23.9: Lead chạy một lần trên nhánh trước khi merge, `main` chưa đi tiếp kể từ lần chạy đó thì không chạy lại; (c) một lần mỗi đợt, trên `main`, trong WP soát 23.42, 23.16, 23.25, 23.32, 23.40, 23.43. Gate hỏng thì sửa và chạy lại riêng phần hỏng.
- TDD (Superpowers `test-driven-development`): viết test trước cho logic mới (dữ liệu của `/classes`, Đọc tiếp, thứ tự Việc tiếp theo, co chữ trên thẻ). Phần chỉ đổi hình thức không ép TDD (bảng "Quy trình mỗi việc" của `CLAUDE.md`).
- KC-WBS (khi sửa evidence ở `docs/implementation/wbs/`): `PYTHONPATH=tools/arp-web python3 -m arp_web validate --input apk/lexilize/reconstruction --annotations docs/arp-explorer/lexilize-business.json --wbs docs/implementation/wbs` rồi `wbs report … --output docs/implementation/wbs/coverage-report.md`.
- Lỗi bắt được trong WP: ghi sổ lỗi cùng bản sửa (`new`, `check --generated`, `generate`).
- Không chạy `pnpm e2e*`.

**Kết thúc mỗi WP:** cập nhật dòng của WP ở `docs/plans/wbs.md` §23 (trạng thái, ngày, file chính, lệnh đã chạy), evidence WBS YAML nếu file đổi tên hay bị xoá (mục 8), push nhánh, mở PR (không draft), báo lại. Phiên WP không merge.

**Soát và merge (Reviewer; chủ dự án chốt 2026-12-09):**

1. **Phiên Reviewer:** mỗi đợt một phiên Reviewer mới (`create_session`, `claude-opus-5-5`, effort `high`), khác mọi phiên đã dựng WP của đợt. Reviewer chỉ đọc và kiểm: không sửa code, không commit, không push lên nhánh WP, không mở PR, không merge. Reviewer tính vào giới hạn 3 phiên con chạy cùng lúc.
2. **Giao soát:** phiên WP báo xong thì Lead giao PR cho Reviewer (link PR, SHA đầu nhánh, ID màn, route). Reviewer trả kết luận **ĐẠT** hoặc **CHƯA ĐẠT** về Lead bằng `send_message`, kèm bảng kiểm (mỗi dòng: đạt hay không, bằng chứng file:line, lệnh, ảnh):
   - diff đúng phạm vi WP ("Vùng đụng") và đúng cột sở hữu file (mục 5);
   - đúng `DESIGN.md`, skill `ui`, `check-ui`: không hex, một nút đặc mỗi khung nhìn, vật thể giữ nền sáng ở chế độ tối;
   - thẻ HTML gốc (chủ dự án chốt 2026-12-09, WP bắt đầu từ ngày đó): PR có bảng rubric `is-my-code-good` và bảng "Ngoại lệ thẻ gốc"; Reviewer tự tìm thẻ gốc trong file đã đổi, thẻ không có chú thích `astryx-exception` hợp lệ thì CHƯA ĐẠT;
   - tự dựng lại cả hai bên theo SP trên đúng SHA (không dùng ảnh hay bảng của phiên WP), bóc thành phần, so cùng pixel ở 360 và 1440, sáng và tối; bảng lệch của Reviewer đủ mọi thành phần (SP 7); khối lệch quá 8 px hoặc thành phần vượt ngưỡng SP 6 mà PR không có lý do thì CHƯA ĐẠT (WP khối: theo SP 8);
   - đủ state và hành động trong registry của các ID; chữ qua `useT()` có cả vi và en; không viết số câu, thời lượng, điểm vào code hay chuỗi i18n;
   - lệnh kiểm chứng đã chạy theo KC-nhanh (mục 4.1), đúng SHA đầu nhánh; logic mới có test;
   - ghi "cần chủ dự án xem" khi có điểm cần chủ dự án quyết (lệch concept có chủ ý, đổi hành vi, luật nghiệp vụ khác concept).
3. **CHƯA ĐẠT:** Lead giao lại phiên WP kèm danh sách lỗi cụ thể của Reviewer, rồi giao Reviewer soát lại SHA mới. Tối đa hai vòng sửa; quá hai vòng thì Lead báo chủ dự án.
4. **ĐẠT:** Lead tự merge (chủ dự án chốt 2026-12-09, thay ý cũ "chờ chủ dự án duyệt"), trừ hai chỗ: 23.9 chỉ merge cùng 23.14 theo mục 6 (23.8 đã merge sớm theo lời chủ dự án); 23.17 dừng ở QĐ1, gửi chủ dự án link PR và ảnh S15, S16 cạnh concept, chờ trả lời. WP soát đợt merge xong thì gửi chủ dự án bảng lệch, không chờ. Merge theo KC-merge (và KC-gate khi thuộc trường hợp (a), (b)), xoá `review/<WP>/`, đánh dấu ✅ trong `wbs.md`, theo dõi Vercel tới `READY`, rồi báo chủ dự án link PR và 2 dòng tóm tắt. Chủ dự án xem ảnh sau, thấy sai thì nhắn "revert <WP>" (Lead revert PR đó).
5. **Không dừng chờ chủ dự án** (trừ QĐ1): câu hỏi thiết kế và luật, lệch có chủ ý, điểm Reviewer ghi "cần chủ dự án xem", và QĐ2 (Lead quyết theo tiêu chí ở mục 5.1) đều chọn tạm theo concept và luật repo, ghi vào [`m23-open-issues.md`](m23-open-issues.md) (mỗi dòng: WP, SHA, vấn đề, mức độ, đề xuất); xong M23, Lead trình chủ dự án quyết từng dòng. Lỗi làm hỏng app (main không build, deploy Vercel lỗi, màn trắng, mất dữ liệu) thì sửa ngay, không đợi.

### 4.2 Cách viết khối dùng chung (23.2 chốt, 23.3 đến 23.7 làm theo)

23.2 điền mục này trong PR của nó, sau khi khối Thẻ học đã chạy và qua kiểm chứng. 23.3 đến 23.7 làm đúng như vậy; muốn làm khác thì hỏi chủ dự án trước. Soát đợt 2 (23.42) đánh giá lại sau khi đủ sáu khối.

1. Vị trí và tên file, cách export qua `shared/ui/index.ts` (theo skill `folder-architecture`).
2. Hình dạng prop: biến thể, cỡ (máy tính, điện thoại, hàng), nội dung tuỳ chọn; khối không nhận dữ liệu nghiệp vụ thô (id, đáp án, e-mail).
3. Màu và chất liệu chỉ qua token theo vai trò của 23.1; chế độ tối giữ chất liệu sáng của vật thể.
4. Chữ: co chữ, cắt dòng, cỡ chữ giao diện; đo sau khi font đã tải.
5. Mục Component Workbench, lệnh `workbench-check` và dữ liệu `--content long|extreme`.
6. Test cạnh file: những ca bắt buộc (chữ dài, thiếu dữ liệu, nhãn cho trình đọc màn hình).

**Đã chốt ở 23.2 (khối Thẻ học, `shared/ui/objects/study-card.tsx`):**

1. **Vị trí, tên, export.** Mỗi vật thể một file `apps/web/src/shared/ui/objects/<tên-kebab>.tsx`, test `<tên>.test.tsx` cạnh file; logic thuần (đo, chia, tính) ở `shared/lib/<tên>.ts` có test `.test.ts`, hook đo DOM ở `shared/hooks/use-<tên>.ts` (ví dụ `shared/lib/fit-text.ts`, `shared/hooks/use-fit-text.ts`). Export từng thành phần và kiểu của nó qua `shared/ui/index.ts` (một khối `export { … } from './objects/<tên>'`), không export hằng số nội bộ. Khối không import `features/`, không import registry theme (`astryx-themes`).
2. **Hình dạng prop.** Ghép bằng thành phần con thay cho chuỗi cờ boolean (`vercel-composition-patterns`): gốc `<StudyCard size label isFlat glass>` giữ chồng thẻ và cỡ (truyền xuống bằng context), các phần con (`StudyCardHeader`, `StudyCardTerm`, `StudyCardMeaning`, `StudyCardFooter`, `StudyCardAction`, `StudyCardGlass`) đặt theo thứ tự màn cần (S09 để nghĩa trước). Cỡ là tên theo chỗ dùng (`hero`, `session`, `preview`), mỗi cỡ tự đổi giữa điện thoại và máy tính ở `md` (48rem, như khung). Khối chỉ nhận chữ và số đã định dạng, mã ngôn ngữ, màu trụ cột (`StudyCardTone`) và hàm xử lý; không nhận id, bản ghi hay đáp án. Mọi chữ (tên cho trình đọc màn hình, nhãn nút) do màn truyền vào từ `useT()`; khối không có chuỗi riêng. Nút có `onPress`/`onListen` thì vẽ nút, không có thì không vẽ hoặc chỉ là chữ gợi ý.
3. **Màu và chất liệu.** Chỉ token theo vai trò của 23.1: giấy `bg-object`, `border-object-line`; chữ `text-on-object`, `text-on-object-secondary`; thẻ sau `bg-object-back`, `bg-object-back-soft`; vạch `border-blossom/55`; chip, ô biểu tượng `bg-pillar-<x>` với `text-on-pillar-<x>`; bóng qua `var(--color-object-shadow)` và `color-mix(in srgb, var(--color-on-object) n%, transparent)` trong giá trị tuỳ ý của Tailwind (không `rgba`, không hex). **Mỗi khối chữ trên giấy mang lớp `text-on-object*` riêng**: CSS nền tô `:where(p)` theo màu chữ của trang, ở chế độ tối thành chữ sáng trên giấy sáng (sổ lỗi `2026-12-09-object-paper-text-follows-page-dark-mode`). **Điều khiển nằm trên giấy là `<button>` thường** tô bằng token của vật thể (vùng chạm 44 px, vòng focus `ring-on-pillar-vocab`, `motion-safe:` cho hiệu ứng nhấn): Astryx Button theo chế độ màu của trang nên sẽ tối trên giấy sáng. Hành vi phức tạp (menu, hộp thoại, sheet, ô nhập) vẫn là Astryx, đặt ngoài giấy. Phần trang trí thò ra (thẻ sau xoay) nằm trong đệm của gốc trên điện thoại (`px-4`), để khối không tràn ở bất kỳ vật chứa nào; máy tính theo concept (`md:px-10`, cột 560 của S05).
4. **Chữ.** Chữ to của vật thể co bằng `useFitText(ref, range, offsetPx, text)`: khoảng cỡ viết bằng rem (theo cỡ chữ giao diện), tìm nhị phân số px nguyên lớn nhất vừa một dòng, không vừa thì đặt cỡ nhỏ nhất và cho tối đa hai dòng (`data-fit-wraps="true"` + `line-clamp-2`, `[overflow-wrap:anywhere]`). Đo trước khi vẽ (`useLayoutEffect`), đo lại khi `document.fonts.ready` và mỗi `loadingdone` (Noto Sans KR tải theo đoạn mã khi chữ Hàn đầu tiên hiện) và khi bề ngang đổi (`ResizeObserver`, đo lại ở khung hình sau); cỡ ghi thẳng vào phần tử, không qua state nên đo không làm vẽ lại. Ở trang Học không theo cỡ chữ thẻ; trong phiên học (`isScaled`) cả hai đầu khoảng cộng `cardFontOffsetPx` của ngôn ngữ đó, chữ phụ dùng `--sc-size` + `--card-font-offset` (từ `useCardFontStyle`). Chữ một dòng khác (tên bộ, phiên âm) cắt bằng `truncate` và giữ đủ chữ trong `title`; đoạn nhiều dòng ngắt bằng `[overflow-wrap:anywhere]`. Đặt `lang` (và `dir`) trên đúng phần tử chứa chữ của ngôn ngữ đó.
5. **Workbench.** Mỗi vật thể một mục `OBJ-<TÊN>` (ví dụ `OBJ-STUDY-CARD`) trong `app/dev/workbench/object-entries.tsx`, thêm vào cuối `BRAND_ENTRIES` của `registry.ts`; khi `object-entries.tsx` vượt 300 dòng (luật cỡ file của `check-structure`) thì mục mới nằm ở file riêng `<tên>-entry.tsx` (như `object-row-entry.tsx`); mẫu dữ liệu ở `<tên>-words.ts` (bốn độ dài `short`, `normal`, `long`, `extreme`; `long` có chữ dài thật, `extreme` có chuỗi liền không khoảng trắng ở mọi ô chữ), thành phần mẫu ở `<tên>-samples.tsx` (oxlint `only-export-components`). Ba khung: `preview` (một vật thể như trên màn chính), `variants` (mọi cỡ và cách ghép, mỗi cái một `Labeled`), `states` (focus qua `data-wb-focus`, thiếu dữ liệu). Kiểm: `node scripts/workbench-check.mjs --only OBJ-<TÊN> --content long` rồi `--content extreme` (360 và 1920, sáng và tối), cần sạch tràn ngang, "thò ra", lỗi console; ảnh 360 và 1440 tự chụp bằng Playwright cho PR. Khung `/dev/frame` tô nền trang (`bg-body` trên `body`, 23.42) nên ảnh và axe dùng cùng nền với app: mẫu không bọc dải nền riêng, lỗi axe ở chế độ tối là lỗi thật.
6. **Test cạnh file (bắt buộc).** Logic thuần viết test trước (TDD). Test component phủ: chữ dài thật và chuỗi liền (co hoặc cắt đúng, không tràn), thiếu dữ liệu tuỳ chọn (không vẽ phần đó, không vẽ nút khi không có hàm xử lý), tên cho trình đọc màn hình (`role="group"` + `aria-label`, nhãn của nút, `lang` của chữ, phần trang trí `aria-hidden`), và **mọi `p`, `h1` đến `h6` trên giấy có lớp `text-on-object*`**. Đo bố cục trong jsdom bằng cách giả `clientWidth`/`scrollWidth` theo mô hình bề rộng chữ, và giả `matchMedia` cho máy tính hay điện thoại (`study-card.test.tsx`).

**Đánh giá lại ở 23.42 (đủ sáu khối: thẻ học, bìa bộ thẻ, tờ đề, bìa truyện, vé lớp, hàng phẳng).** Sáu khối làm đúng 1, 2, 4, 6 (mỗi khối một file trong `objects/` có test cạnh file, ghép bằng thành phần con, chữ co bằng `useFitText` hoặc cắt có `title`, không nhận dữ liệu thô), nên giữ nguyên. Đổi ba chỗ, áp từ đợt 3:

- **Ý 2, kiểu màu trụ cột:** một kiểu chung `PillarTone` (`shared/lib/pillar-tone.ts`); khối nhận màu trụ cột dùng kiểu này, không tự khai union riêng (23.42 bỏ `DeckCoverTone`, `StoryCoverTone`, `StudyCardTone`, `ObjectRowTone`).
- **Ý 3, màu:** không mượn token trạng thái (`--color-warning`, `--color-success`…) cho màu thương hiệu, và không tính màu bằng cú pháp màu tương đối (`oklch(from …)`, rủi ro WebKit cũ). Thiếu một vai trò màu thì thêm local token vào theme Tím hoa và một dòng dự phòng trong khối `@theme` của `index.css` (23.42: `--color-blossom-heart` cho nhuỵ hoa nhớ và logo, `--color-pillar-<x>-bar` cho thanh tiến độ mảnh như thanh đọc).
- **Ý 5, workbench:** như sửa ở trên (file `<tên>-entry.tsx` riêng khi `object-entries.tsx` vượt 300 dòng; khung `/dev/frame` có nền trang nên mẫu không bọc dải nền riêng).

Điểm yếu còn lại, chưa đổi: khía vé lớp tô theo nền nó nằm trên (`bg-body` ở hàng, `bg-mist` ở cỡ single), nên đặt vé trên nền khác thì khía lộ màu; khi một màn cần thì thêm prop nền cho vé thay vì một cỡ mới.

### 4.3 Danh sách WP

#### 23.0 Chuẩn bị: gói concept, registry, luật nghiệp vụ, ADR

- **Mục tiêu:** đưa bốn quyết định D1 đến D4 và gói concept vào nguồn sự thật trước khi có code.
- **Đầu vào:** mục 2 của tài liệu này; `routes.md`, `router.html`; registry SCR-C-SHELL, SCR-C-MENU, SCR-C-HOME, SCR-C-STORIES, SCR-C-MY-CLASS, SCR-C-JOIN-CLASS; `business-rules.md` §6f, §6i; `stories.md` quyết định I15; `docs/archive/ui-redesign/explorations/navigation-client/` (quyết định điều hướng 2026-11-25).
- **Việc:**
  1. `git checkout origin/design/client-screens -- docs/process/ui-exemplars/client docs/process/ui-exemplars/start`; không chép `PROMPT-*.md`. Chạy lint; nếu `oxlint` hay `check-structure` bắt file trong `client/tools/` thì bỏ `tools/` khỏi bản chép và ghi vào `client/README.md` cách lấy lại từ nhánh vận chuyển.
  2. Registry: thêm SCR-C-MY-CLASSES (`lifecycle: PLANNED`, route `/classes`, parent SCR-C-SHELL; state: tải, lỗi, ngoại tuyến, chưa ở lớp nào, có dữ liệu, bài chưa mở; hành động: làm bài, mở lớp, vào lớp bằng mã); JOIN-CLASS mở từ cả SCR-C-HOME và SCR-C-MY-CLASSES; SCR-C-SHELL: thanh trên máy tính năm khu (+ Giảng dạy), menu ảnh đại diện, thanh trên và năm tab điện thoại, chuông thay số trên sidebar, Form và Tập trung ẩn tab; SCR-C-MENU: trang Tôi mở từ ảnh đại diện; SCR-C-HOME: state Đọc tiếp (có, không) và Lớp của tôi dạng vé; SCR-C-STORIES: trang gốc của khu Truyện.
  3. `business-rules.md` §6f: thay đoạn điều hướng (năm khu, Giảng dạy, Tiến độ vào từ thẻ chuỗi ngày và Tôi, năm tab, chuông, Tôi từ ảnh đại diện, máy tính thanh trên ≤ 1200 px); thêm "Đọc tiếp" vào thứ tự trang; thay đoạn "Bố cục mới của Trang chủ (2026-11-27)" bằng một dòng trỏ tới S05 trong gói concept (luật dữ liệu giữ nguyên). §6i: khu Lớp học `/classes` của người học; Giảng dạy trên thanh trên máy tính và trong Tôi. `stories.md`: quyết định mới thay I15 (Truyện là khu riêng, tab thứ tư).
  4. ADR `docs/architecture/decisions/0005-learner-site-five-areas.md` (trạng thái Đề xuất): bối cảnh, quyết định (năm khu, thanh trên, tab, Tôi), hệ quả (`nav-registry.ts`, `nav-routes.contract.test.ts`, site quản trị giữ menu bên), phương án đã loại (năm tab cũ; tab Tôi của `PROMPT-brand-kit.md`).
- **Vùng đụng:** `docs/process/ui-exemplars/`, `docs/screens/`, `docs/_generated/screen-registry.md`, `docs/product/business-rules.md`, `docs/product/features/stories.md`, `docs/architecture/decisions/`, `docs/plans/wbs.md`.
- **Tiêu chí chấp nhận:** gói trên nhánh có 104 file trong `client/screens/` và 208 ảnh trong `client/shots/` (đếm bằng `ls | wc -l`); `registry --check` báo up to date, `validate` không thêm lỗi; SCR-C-MY-CLASSES có state và hành động; `rg -n "Thông báo · Menu|sidebar" docs/product/business-rules.md` không còn dòng mâu thuẫn với D1 đến D4 (dòng còn lại có lý do trong PR); `check-structure` xanh (G1 đến G4).
- **Kiểm chứng:** diff chỉ ở `docs/` nên không chạy `pnpm gate`; chạy `pnpm check:structure`, KC-registry, `pnpm --filter @memox/web run lint` (gói có file `.mjs`, `.py`).
- **Phụ thuộc:** — · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** repo nặng thêm khoảng 24 MiB (đo bằng `git ls-tree -r -l`); `stale` có thể báo nghi vấn cho state khung mới tới khi 23.9 xong (không sửa YAML theo nó).

#### 23.1 Nền: theme Tím hoa, font, token, `DESIGN.md` (Nhận diện, vật thể, màu trụ cột, ảnh mẫu)

- **Mục tiêu:** mọi màn dùng được token Tím hoa; `DESIGN.md` mang nhận diện, luật bốn vật thể, màu nhận ra trụ cột và dòng ảnh mẫu đã duyệt (Q23.1, Q23.2).
- **Đầu vào:** `PROMPT-brand-kit.md` §2 (đoạn Nhận diện; dòng "Khung site học" chỉ giữ ý thanh trên ≤ 1200 px và thanh tab dưới, không liệt kê mục, theo D2), §3; `start/target.html` (số đo, màu); `routes.md` "Bổ sung cho DESIGN.md" (vật thể của bốn trụ cột, màu trụ cột → token theme và luật, A7); runbook Astryx (đã xoá ở M24) (Theme, Tailwind bridge).
- **Việc:** theme `studybloom-bloom` sáng và tối viết ở `apps/web/themes/studybloom-bloom/studybloom-bloom.theme.ts`, build và nối bằng `pnpm astryx theme build`, `astryx theme add` đúng các bước của runbook Astryx (đã xoá ở M24) mục Theme; mặc định cho người chưa chọn, thêm vào Cài đặt › Giao diện, giữ hai theme cũ và lựa chọn đã lưu; nút chính và phụ sửa trong theme (hình viên, mép dưới đậm, bóng cùng màu); token màu trụ cột và vật thể; font Be Vietnam Pro (400 đến 800, nghiêng 400 và 500) thêm qua `@fontsource` và Noto Sans KR (đã có trong `apps/web/package.json`), nạp bằng `studybloom-bloom.fonts.css` như hai theme hiện có (`studybloom-ink`, `studybloom-terracotta`); nối Tailwind với token (bridge chính thức hoặc khối `@theme inline` tên theo vai trò) và sửa hai chỗ đổi nghĩa mà runbook nêu; thay mục Nhận diện của `DESIGN.md`; thêm vào `DESIGN.md` ba nội dung đã duyệt, viết gọn: dòng "Gói docs/process/ui-exemplars/client/ là ảnh mẫu đã duyệt cho mọi màn của site học" (sửa câu "Thư mục chưa có ảnh…" cho khỏi mâu thuẫn), luật bốn vật thể (thẻ học, tờ đề, bìa truyện, vé lớp: chất liệu, bo góc, một vật thể lớn mỗi khung nhìn, vật thể nhỏ ở đầu hàng) và màu nhận ra trụ cột (sáu cặp nền và chữ theo vai trò; nút luôn tím); cập nhật runbook mục bridge.
- **Vùng đụng:** `apps/web/themes/`, `apps/web/src/themes/` (CLI sinh, kèm `*.fonts.css`), `apps/web/src/astryx-themes.ts` (CLI sinh), `apps/web/src/index.css`, `apps/web/package.json`, `pnpm-lock.yaml`, `features/preferences/ui/appearance-section.tsx`, `shared/lib/card-typography.ts`, `features/review/screens/review-screen.tsx` (một class), `DESIGN.md`, runbook Astryx (đã xoá ở M24).
- **Tiêu chí chấp nhận:** tài khoản mới thấy theme Tím hoa, tài khoản đã lưu theme cũ vẫn thấy theme cũ (test của store giao diện); mở `/study` khi tắt mạng không có request font ra ngoài (Playwright ghi network); class token Tailwind ra đúng màu ở sáng và tối (ảnh một trang thử); `pnpm astryx doctor` và `pnpm astryx:check` sạch; `verify:screen` `/study`, `/decks`, `/exams`, `/admin` không có lỗi tương phản; `DESIGN.md` có dòng ảnh mẫu, luật bốn vật thể, màu trụ cột và vẫn ≤ 120 dòng (`check-ui` V4).
- **Kiểm chứng:** KC-nhanh; `pnpm build` rồi `pnpm astryx:check`; `node scripts/workbench-check.mjs --all yes` (đổi theme); KC-merge (lockfile đổi: gate chạy vùng cấu hình chung).
- **Phụ thuộc:** 23.0 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** giá trị theme cần chủ dự án duyệt (runbook Astryx): PR có ảnh trước và sau để duyệt; mọi màn và site quản trị đổi màu cùng lúc (chụp trước và sau `/study`, `/decks`, `/exams`, `/admin`); bridge đổi `text-sm`, `rounded-*`; bundle font lớn hơn; baseline của workbench đổi hết.

#### 23.1b Thang chữ B cho mọi màn (chủ dự án chốt 2026-12-10, D16)

- **Mục tiêu:** chữ của mọi màn theo thang B qua token theo vai trò; không còn 800 ngoài logo chữ; các màn và khối đã merge (ngày 2026-12-10: S01 đến S06, S15, S16, S34 đến S38, khung, sáu vật thể; thêm màn nào merge trước 23.1b) đổi cùng lúc; máy chặn để WP sau không viết lại cỡ và độ đậm trần. Không đổi màu, bố cục hay state.
- **Đầu vào:** nhánh `design/type-scale-b` (`DESIGN.md` mục Chữ, Cỡ, Nút và luật 5; gói `docs/process/ui-exemplars/client/` dựng lại theo B; hai mục sổ lỗi `2026-12-10-mobile-type-too-heavy`, `2026-12-10-home-greeting-row-short-name` ở trạng thái OPEN); `docs/process/ui-exemplars/client/review/23-1b/README.md` (số đo trước, bảng vai trò của thang B, chỗ app đang khác, đích, script `measure-home.mjs`).
- **Việc:**
  1. Nhánh WP tạo từ `origin/main`, rồi merge `origin/design/type-scale-b` vào (nhánh design không merge riêng vào `main`).
  2. Theme `studybloom-bloom`: `--text-display-1/2/3-weight` 700, `--text-heading-1-weight` 700, `--text-heading-2/3/4-weight` 600, bỏ khít -0,035em của heading (khít đi theo token vai trò ở việc 3), nút 600, `avatar-fallback` và `side-nav-item` đang chọn 600; bóng nút chính như `kit.css` (điện thoại nhẹ; theme không chia được theo cỡ màn thì dùng bóng nhẹ cho mọi cỡ và ghi trong PR). Build theme theo runbook Astryx (đã xoá ở M24) mục Theme.
  3. Token cỡ chữ theo vai trò ở `src/index.css` (một nguồn, giá trị điện thoại và máy tính đúng bảng "Thang B" của `review/23-1b/README.md`): tiêu đề màn, tiêu đề nhóm, tên hàng, chữ thường, chữ phụ, nhãn; mỗi token mang cỡ, dòng, độ đậm, khít. Đặt tên theo skill `ui` và `DESIGN.md` mục "Dựng bằng gì".
  4. Thay ở code đã dựng: mọi `font-extrabold`, `font-black`, `font-bold`, `weight="bold"` và cỡ chữ trần (`text-xs` đến `text-5xl`, `text-[..]`) trong `shared/ui`, `features/*/ui`, `app/` (86 chỗ trong 51 file trên `main` sau 23.13, ngày 2026-12-10; đếm lại bằng lệnh ở mục `similar` của sổ lỗi), trước hết ở các màn và khối đã merge, đổi sang token vai trò hoặc prop của Astryx (`Heading level`, `Text weight`). Vật thể: thẻ học trang chủ `WORD_RANGE.hero.phone.max` 2,75 rem và cao tối thiểu 11,5 rem; bìa bộ thẻ `text.phone.max` 1,625 rem; chữ trên vật thể 700. Trang Học: nút chính cao 48, thanh tiến độ cao 6, tên bộ trong danh sách tiến độ 14 px, nhãn thanh tab 500.
  5. Sửa lỗi câu chào (`home-top.tsx`): trên điện thoại câu chào một dòng riêng, hai viên một hàng, không phụ thuộc độ dài tên; test cạnh file với tên "An" và tên dài.
  6. Guard: luật mới trong `scripts/check-ui.mjs` (có test trong `scripts/check-ui.test.mjs`, baseline chỉ co): trong `features/*/ui`, `shared/ui`, `app/` cấm `font-extrabold`, `font-black` (ngoại lệ duy nhất: logo chữ) và cỡ chữ trần ngoài token vai trò. `verify:screen` thêm phép đếm cỡ chữ giao diện ở điện thoại (không tính chữ trên vật thể, ô nhập, nhãn thanh tab, logo), quá 4 thì in cảnh báo (màn chưa phủ M23 còn nhiều cỡ; WP màn từ sau 23.1b coi cảnh báo này là chưa đạt theo TCC 11); có test.
  7. Bộ đo SP (`tools/sp/specs.mjs`): thêm ca S05 tên ngắn; chạy SP mọi màn đã merge với concept mới ở 360 và 1440, sáng và tối.
  8. Hai mục sổ lỗi chuyển FIXED với kết quả thật (`fix`, `regression`, `similar`, `prevention.ref` trỏ guard và test vừa thêm), `check --generated`, `generate`.
  9. Ảnh mẫu `start`, `list`, `focus`, `operate` chưa dựng lại: khi lệch về chữ, `DESIGN.md` thắng; ghi một dòng trong PR. Xoá `review/23-1b` ở commit cuối.
- **Vùng đụng:** `apps/web/themes/studybloom-bloom/`, `apps/web/src/themes/` (CLI sinh), `apps/web/src/astryx-themes.ts` (CLI sinh), `apps/web/src/index.css`, các file ở việc 4, `features/home/ui/home-top.tsx`, `scripts/check-ui.mjs` và test, baseline của luật mới, `scripts/verify-screen.mjs` và test, `docs/process/ui-exemplars/client/tools/sp/specs.mjs`, `docs/defects/`, `docs/_generated/defect-catalogue.md`, `docs/plans/wbs.md`.
- **Tiêu chí chấp nhận:** `measure-home.mjs` trên `/study` (384 px, cùng lưới pixel với ảnh chủ dự án): chữ đậm ≤ 25% diện tích chữ, chữ 800 chỉ còn logo, cỡ chữ giao diện tối đa 4 (22, 17, 15, 14), từ trên vật thể ≤ 44 px; SP các màn đã merge với concept mới không còn dòng lệch cỡ hay độ đậm ngoài "do dữ liệu" hoặc lý do ghi trong PR; câu chào đúng hai dòng với tên ngắn và dài; luật mới của `check-ui` và phép đếm của `verify:screen` bắt được ca sai trong test; `workbench-check --all` sạch; ảnh trước và sau `/study`, `/decks`, `/login`, `/classes`, `/admin/exams` trong PR.
- **Kiểm chứng:** KC-nhanh; `node scripts/workbench-check.mjs --all yes` (đổi theme); SP các màn đã merge; `measure-home.mjs` trước và sau; KC-gate (theme dùng chung, `scripts/`).
- **Phụ thuộc:** nhánh `design/type-scale-b`; WP màn đang chạy merge trước, WP màn chưa mở chờ 23.1b vào `main` (D16) · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** đổi theme đổi chữ mọi màn, kể cả site quản trị (chụp trước và sau `/admin`); bảng SP của các WP đã ĐẠT sẽ lệch tới khi 23.1b vào; token vai trò đặt sai tên làm WP sau dùng lẫn: chốt tên trong PR này và ghi vào mục 4.2.

#### 23.2 Vật thể: thẻ học (chồng thẻ) và thẻ kính

- **Mục tiêu:** một khối Thẻ học dùng cho trang Học, phiên học, soạn thẻ, Vào app; chốt cách viết khối dùng chung cho 23.3 đến 23.7 (mục 4.2). Chạy một mình: 23.3 đến 23.7 chờ 23.2 vào `main` (D14).
- **Đầu vào:** `PROMPT-brand-kit.md` §4 (Tấm thẻ học, Thẻ kính); `start/target.html` (đoạn script co chữ cuối file), `start/mobile-360-measurements.png`; `screens/S05b.html`, `S07.html`, `S09.html`, `S18.html`.
- **Việc:** khối trong `shared/ui/` (thư mục và tên theo skill `folder-architecture`): từ, phiên âm, chip tên bộ, nút nghe, "Lật thẻ", cỡ máy tính và điện thoại, hai thẻ sau tím và hồng xoay; co chữ cho vừa một dòng (máy tính 112 → 48 px, điện thoại 56 → 32 px), quá nữa thì tối đa 2 dòng và thẻ cao thêm; ở trang Học không theo `text-scaled-*`, trong phiên học theo; thẻ kính tuỳ chọn (một mỗi khung nhìn); mục Component Workbench; điền đủ sáu ý của mục 4.2 trong cùng PR.
- **Vùng đụng:** `shared/ui/` (khối mới, `index.ts`), `app/dev/workbench/`, `docs/plans/client-site-redesign.md` (mục 4.2).
- **Tiêu chí chấp nhận:** test cạnh file: co chữ với `냉장고에서 꺼내요` và `negotiate a contract`, tên bộ dài cắt bằng dấu ba chấm, nhãn cho trình đọc màn hình; `workbench-check --only <id>` với `--content long` và `extreme` không tràn ở 360 và 1440, sáng và tối; nền thẻ giữ sáng ở chế độ tối; file mới có V1 = 0; mục 4.2 đã điền đủ sáu ý.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.1 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** đo chữ trước khi font tải xong (pattern `transient-state-as-stable`); co chữ bằng `ResizeObserver` gây nháy.

#### 23.3 Vật thể: bìa bộ thẻ và hoa nhớ

- **Mục tiêu:** bìa bộ thẻ (màu nhạt riêng, từ thật của bộ, hai lớp thẻ ở mép dưới) và hoa nhớ 5 cánh.
- **Đầu vào:** mục 4.2 (cách 23.2 chốt, làm đúng như vậy); `PROMPT-brand-kit.md` §4 (Bìa bộ thẻ, Hoa nhớ); `screens/S05.html` (Bộ thẻ đang học), `S15.html`, `S16.html`.
- **Việc:** màu một trong 6, dùng màu đã lưu của bộ nếu dữ liệu có, không thì chọn ổn định theo id bộ (không theo tên); 1 đến 3 từ; ảnh chỉ khi dữ liệu gán theo id (Q23.8), không thì chỉ chữ; tên tối đa 2 dòng; số từ, số cần ôn; hoa nhớ tô cánh theo phần trăm thuộc, nhãn "Thuộc 40%"; mục workbench. Khối cũ `shared/ui/bloom/bloom-deck-cover.tsx` giữ tới 23.41.
- **Vùng đụng:** `shared/ui/`, `app/dev/workbench/`.
- **Tiêu chí chấp nhận:** test: hoa nhớ ở 0, 1, 39, 40, 100 % ra đúng số cánh; màu ổn định theo id; tên dài 2 dòng; workbench như 23.2.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.2 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** màn cũ dùng `bloom-deck-cover` không đổi trong WP này.

#### 23.4 Vật thể: tờ đề (lớn và nhỏ)

- **Mục tiêu:** tờ đề của trụ cột Luyện thi.
- **Đầu vào:** mục 4.2 (cách 23.2 chốt, làm đúng như vậy); `routes.md` (Tờ đề: giấy trắng bo 16, hai vạch xanh dưới tiêu đề kỳ thi, ô ① đến ④, chọn thì tô tím, tờ sau xanh trời xoay −6°); `screens/S05b.html`, `S23.html`, `S24.html`.
- **Việc:** bản lớn (nội dung câu truyền vào; không có thì vạch thay chữ) và bản nhỏ cho đầu hàng danh sách; nhãn kỳ thi, chip đồng hồ tuỳ chọn; mục workbench.
- **Vùng đụng:** `shared/ui/`, `app/dev/workbench/`.
- **Tiêu chí chấp nhận:** test: không có nội dung thì chỉ vạch, có nội dung câu dài thì cắt dòng; không chứa số câu cố định; workbench như 23.2.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.2 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** tờ đề hiện đáp án: chỉ vẽ ô chọn, không bao giờ nhận đáp án đúng làm prop.

#### 23.5 Vật thể: bìa truyện và thanh đọc

- **Mục tiêu:** bìa truyện của trụ cột Truyện.
- **Đầu vào:** mục 4.2 (cách 23.2 chốt, làm đúng như vậy); `routes.md` (bìa đứng 5:7, gáy trái, mép trang phải, cấp độ, tên tiếng Hàn, ảnh vật nền trong; dưới bìa tên tiếng Việt và thanh đọc màu đào); `screens/S05.html` (Đọc tiếp), `S31.html`, `S32.html`.
- **Việc:** bìa nhiều cỡ (hàng cuộn, lưới, lớn ở Chi tiết), thanh đọc theo phần trăm, trạng thái "Đã đọc hết"; ảnh bìa cần mạng, không có thì bìa chữ; mục workbench.
- **Vùng đụng:** `shared/ui/`, `app/dev/workbench/`.
- **Tiêu chí chấp nhận:** test: tên dài, không ảnh, đọc 0 % và 100 %; workbench như 23.2.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.2 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** ảnh bìa ngoại tuyến (`stories.md` §7.3).

#### 23.6 Vật thể: vé lớp

- **Mục tiêu:** vé lớp của trụ cột Lớp học.
- **Đầu vào:** mục 4.2 (cách 23.2 chốt, làm đúng như vậy); `routes.md` (vé có hai khía và đường đứt, ô mã to bên trái nền bạc hà, tên lớp, giáo viên, ảnh đại diện học viên, bài giao và hạn); `screens/S05.html`, `S05b.html`, `S34.html`, `S46.html`; A3a, A3e, Q23.4.
- **Việc:** ô bên trái nhận chữ ngắn (chữ tắt tên lớp cho người học, A3e); dòng giáo viên; hàng chữ cái học viên chỉ khi được truyền danh sách; dòng bài giao với chip hạn (gần hạn, còn lâu, chưa mở); cỡ hàng và cỡ đơn; mục workbench.
- **Vùng đụng:** `shared/ui/`, `features/classes/domain/` (hàm chữ tắt, có test), `app/dev/workbench/`.
- **Tiêu chí chấp nhận:** test: tên lớp dài, không có bài giao, không có danh sách học viên; workbench như 23.2.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.2 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** lộ mã vào lớp hay e-mail (không có prop cho chúng).

#### 23.7 Khối: hàng phẳng có vật thể nhỏ

- **Mục tiêu:** hàng danh sách dùng chung cho mọi khu.
- **Đầu vào:** mục 4.2 (cách 23.2 chốt, làm đúng như vậy); `PROMPT-brand-kit.md` §4 (Hàng phẳng, Ô âm tiết); `routes.md` (hàng mở đầu bằng vật thể thu nhỏ); `screens/S05.html`, `S16.html`, `S23.html`, `S34.html`.
- **Việc:** hàng kẻ trên, không đóng hộp: vật thể đầu hàng (ô âm tiết 48 px chữ Hàn đầu tiên, tờ đề nhỏ, ô số chương, ô chữ lớp, ô ngày), tiêu đề, dòng phụ, nhãn hoặc hành động bên phải, thanh tiến độ tuỳ chọn; vùng chạm ≥ 44; mục workbench. `bloom-list-item` giữ tới 23.41.
- **Vùng đụng:** `shared/ui/`, `app/dev/workbench/`.
- **Tiêu chí chấp nhận:** test: tiêu đề dài, không có dòng phụ, hành động bên phải căn phải (sổ lỗi `2026-12-08-clickable-card-chevron-not-right-aligned`); workbench như 23.2.
- **Kiểm chứng:** KC-nhanh, KC-khối, KC-merge.
- **Phụ thuộc:** 23.2 (ô tờ đề nhỏ lấy từ 23.4 khi đã có, không thì thêm ở 23.26) · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** RTL (sổ lỗi `2026-11-27-deck-row-physical-padding-overlaps-actions-in-rtl`): dùng thuộc tính logic.

#### 23.8 Khung máy tính và sổ khu

- **Mục tiêu:** site học trên máy tính bỏ sidebar, dùng thanh trên; sổ khu theo D2, D3.
- **Đầu vào:** `routes.md` "Điều hướng", `router.html`; ảnh thanh trên của S05-d, S16-d; ADR 0005; §6f mới; registry SCR-C-SHELL.
- **Việc:** `nav-registry.ts`: khu Học, Bộ thẻ (Của tôi, Bộ thẻ mẫu, Nhập thẻ), Luyện thi, Truyện (mới), Giảng dạy (`teachOnly`); khu Lớp học thêm ở 23.14; Tiến độ và Chuỗi ngày thành trang của nhóm tài khoản; `staticData.nav` của route truyện đổi khu; `PHONE_TABS` giữ nguyên tới 23.9. Thanh trên 64 px, nội dung ≤ 1200 px: logo, các khu (Giảng dạy thứ sáu cho người dạy), ô tìm, chuông, ảnh đại diện; menu ảnh đại diện: Tiến độ, Chuỗi ngày học, Giảng dạy (người dạy), Cài đặt, Trợ giúp, Trang quản trị (admin), Đăng xuất. `AppFrame` có chế độ thanh trên cho site học; site quản trị giữ `SideNav`. Route Tập trung (`immersive`, `focusFrame`) không có thanh trên. Sửa `nav-routes.contract.test.ts`, test của `nav-registry`, `app-frame`, `app-layout`.
- **Vùng đụng:** `app/shell/` (`nav-registry.ts`, `learner-nav.tsx`, `app-layout.tsx`, `account-menu.tsx`, `header-entries.tsx`, `notification-bell.tsx`), `shared/ui/app/` (`app-frame.tsx`, `app-nav.ts`), `routes/_app/stories*.tsx` (chỉ `staticData`), `l10n/messages/`; `features/admin/ui/admin-shell.tsx` chỉ chụp, không đổi.
- **Tiêu chí chấp nhận:** TCC 9 cho phần khung (1440: cạnh S05-d, S16-d; 360: chụp để thấy điện thoại chưa đổi); ở 1440, thanh trên cao 64, nội dung ≤ 1200 px căn giữa, thứ tự mục như S05-d; mục sáng theo `staticData.nav` (test); người dạy thấy Giảng dạy, người học không (test); admin thấy "Trang quản trị"; mọi trang trước đây có lối vào trên máy tính vẫn có (contract test); 1366×768 không cuộn ngang, thanh trên không xuống dòng với nhãn en; chụp hàng thanh trên ở trạng thái xấu nhất (đồng bộ lỗi, chuông 9+, tên dài) theo sổ lỗi `2026-11-25-app-bar-cluttered-sync-chip-and-bell`; site quản trị ảnh trước và sau cùng bố cục; `/help/chat` ở 360×800 có dữ liệu tràn chiều cao vẫn thấy ô nhập (sổ lỗi `2026-12-08-support-chat-mobile-composer-offscreen`).
- **Kiểm chứng:** KC-nhanh; `pnpm verify:screen --routes /study,/decks,/curated,/stories,/exams,/stats,/settings,/notifications,/help/chat,/teach/classes,/admin --signed-in yes`; KC-registry nếu đổi state; KC-merge.
- **Phụ thuộc:** 23.0, 23.1 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** PR giữ chưa merge tới khi 23.14 sẵn sàng (mục 6): sửa sau review phải merge lại vào nhánh 23.9 và 23.14; `AppFrame` dùng chung với site quản trị (`shared-change-unchecked-consumers`); màn cũ vẽ cho sidebar nay rộng 1200 px (chụp mọi route); bỏ sót lối vào (`partial-rollout`).

#### 23.9 Khung điện thoại, trang Tôi (S39), khuôn Form và Tập trung

- **Mục tiêu:** điện thoại có thanh trên 52, thanh tab theo D2, trang Tôi mở từ ảnh đại diện.
- **Đầu vào:** `routes.md` "Điều hướng", "Tám khuôn trang"; S05-m, S16-m, S34-m, S39-m; registry SCR-C-SHELL, SCR-C-MENU, SCR-C-SPEECH-PROBLEM, SCR-S-PWA-*, SCR-S-STALE-BUILD.
- **Việc:** thanh trên 52 (trang gốc của khu: logo; trang con và Chi tiết: ← và tiêu đề, ⋯ khi có; tìm, chuông, ảnh đại diện); thanh tab 64, nhãn 12: Học, Bộ thẻ, Luyện thi, Truyện (tab Lớp học thêm ở 23.14); `phoneTabOf` theo khu; Thông báo chỉ ở chuông; trang Tôi `/menu` (thẻ tài khoản, Tiến độ, Chuỗi ngày học, Giảng dạy: Lớp đang dạy và Đề của tôi khi có quyền, Cài đặt, Trợ giúp, Quản trị khi có vai trò, Đăng xuất); khuôn Form ẩn tab và có chỗ cho nút lưu dính đáy; khuôn Tập trung ẩn thanh trên và tab; toast PWA và hộp thoại nằm trên thanh tab.
- **Vùng đụng:** `app/shell/` (`nav-registry.ts`, `menu-page.tsx`, `phone-header-actions.tsx`), `shared/ui/app/` (`tab-bar.tsx`, `app-frame.tsx`), `app/pwa/` (chỉ vị trí), `l10n/messages/`.
- **Tiêu chí chấp nhận:** TCC 9 cho khung và S39 (360: cạnh S05-m, S16-m, S39-m; 1440: cạnh S39-d); ở 360×800, thanh trên 52, tab 64, nhãn 12 không xuống dòng với en và cỡ chữ Rất lớn (sổ lỗi `2026-11-30-tab-bar-label-wraps-and-lifts-pill`); tab sáng đúng khu (test `phoneTabOf`); mọi trang có lối vào trên điện thoại (contract test); `/menu` khớp S39-m; `/decks/new` không có tab; vùng chạm ≥ 44.
- **Kiểm chứng:** KC-nhanh; `verify:screen` các route như 23.8 thêm `/menu`, `/decks/new`, `/decks/<id>/review`; KC-registry; KC-merge.
- **Phụ thuộc:** 23.8 (nhánh 23.8 chưa merge, mục 6) · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** bốn tab chỉ có trên nhánh, không tới người dùng, vì PR 23.9 merge liền cùng 23.8 và 23.14 (mục 6); nhánh nối tiếp nhánh 23.8 nên mỗi lần 23.8 đổi phải merge lại.

#### 23.10 Vào app (S01 đến S04, callback, không tìm thấy)

- **Mục tiêu:** khuôn Vào app: bên trái giới thiệu bốn trụ cột bằng vật thể, bên phải là form.
- **Đầu vào:** S01 đến S04; registry SCR-S-LOGIN, -REGISTER, -FORGOT, -RESET, -AUTH-LAYOUT, -AUTH-CALLBACK, -NOT-FOUND, -SITE-CHOICE.
- **Việc:** `auth-layout` hai cột trên máy tính, điện thoại một cột; bốn form; callback chỉ vòng chờ; trang không tìm thấy một hình BloomClay và một nút về Học; hộp thoại chọn site theo theme.
- **Vùng đụng:** `app/layout/auth-layout.tsx`, `features/auth/{screens,ui}/`, `app/routing/not-found-view.tsx`, `features/admin/ui/site-choice-dialog.tsx` (chỉ kiểm).
- **Tiêu chí chấp nhận:** TCC; `features/auth/ui/auth-page.tsx` ra khỏi V2 của baseline hoặc giảm.
- **Kiểm chứng:** KC-nhanh, KC-màn (`/login`, `/register`, `/forgot-password`, `/reset-password`, một đường dẫn không có), KC-merge.
- **Phụ thuộc:** 23.2, 23.4, 23.5, 23.6, 23.9, 23.17 (QĐ1) · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** bốn vật thể làm cột trái nặng trên điện thoại: điện thoại chỉ giữ một vật thể nhỏ nếu concept S01-m làm vậy.

#### 23.11 Trang Học: đầu trang và băng chuyền "Việc tiếp theo" (S05 phần đầu, S05b)

- **Mục tiêu:** khối chính của trang Học theo S05 và S05b, đúng thứ tự ưu tiên §6f.
- **Đầu vào:** S05, S05b; §6f (sáu việc theo ưu tiên; băng chuyền: vuốt, kéo, nút "Việc trước / Việc sau" ≥ 44 px tắt ở đầu và cuối, phím ← → khi focus trong khối, chấm vị trí, máy đọc "Việc n / tổng", slide cao bằng nhau, không tự chuyển, một hành động mỗi slide); `PROMPT-brand-kit.md` §6 (bảng số đo 360×800); registry SCR-C-HOME.
- **Việc:** lời chào, chip chuỗi ngày (→ `/stats/streak`), chip Hôm nay (tử số và mẫu số theo §6f); slide theo vật thể: tờ đề (đề dở), thẻ học (phiên học mới dở; học mới), vé lớp (bài giao), chồng thẻ và tối đa 3 thanh bộ (ôn tập), trống (thêm bộ đầu tiên, mở Bộ thẻ mẫu).
- **Vùng đụng:** `features/home/{screens,ui,hooks,domain}/`.
- **Tiêu chí chấp nhận:** TCC; test domain thứ tự slide và test bàn phím, nút của băng chuyền; các slide cao bằng nhau (đo); ở 360×800 nút chính nằm trên thanh tab với cỡ chữ Mặc định, Lớn, Rất lớn và ở 360×720.
- **Kiểm chứng:** KC-nhanh, KC-màn (`/study` với `--seed library` và tài khoản trống), KC-registry, KC-merge.
- **Phụ thuộc:** 23.2, 23.4, 23.6, 23.9 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** 22 mục sổ lỗi ở `features/home` (làm mà không so ảnh cạnh nhau, chữ to hơn app, khối ló mép phải); A1.

#### 23.12 Trang Học: các khối dưới và "Đọc tiếp" (S05 phần dưới)

- **Mục tiêu:** phần dưới trang Học theo S05, thêm Đọc tiếp (D4).
- **Đầu vào:** S05; §6f (Bộ thẻ đang học, Khám phá, Công cụ, Hoạt động, đọc lười bộ mẫu); §6i (Lớp của tôi); registry SCR-C-HOME (state Đọc tiếp từ 23.0).
- **Việc:** Lớp của tôi (vé lớp; hàng "Vào lớp bằng mã" mở JOIN-CLASS; không đọc được thì ẩn), Bộ thẻ đang học (bìa bộ thẻ, hàng cuộn ngang, máy tính thấy 5), Đọc tiếp (truyện đang đọc lấy từ dữ liệu trên máy qua `@/features/stories`, bìa và thanh đọc, lối "Truyện ›"; không có truyện đang đọc thì ẩn), Luyện thi TOPIK (3 hàng phẳng), Bộ thẻ mẫu (3 hàng, đọc lười, cần mạng), Công cụ, Hoạt động (máy tính), chân trang.
- **Vùng đụng:** `features/home/{screens,ui,hooks,domain}/`, `features/stories/index.ts` (thêm export nếu cần).
- **Tiêu chí chấp nhận:** TCC; Đọc tiếp hiện khi tắt mạng (test với database trên máy); thứ tự khối đúng S05 và §6f mới.
- **Kiểm chứng:** KC-nhanh, KC-màn (`/study`), KC-merge.
- **Phụ thuộc:** 23.11, 23.3, 23.5, 23.7 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** Q23.4; khối bộ mẫu trống khi chưa có bộ (sổ lỗi `2026-11-28-home-curated-section-blank-without-decks`).

#### 23.13 Hôm nay, Tiến độ, Chuỗi ngày học (S06, S37, S38)

- **Mục tiêu:** ba trang con theo khuôn Trang con (có ←, giữ tab của khu Học).
- **Đầu vào:** S06, S37, S38; §6f (Hôm nay, ngày học, chuỗi, lịch tháng); registry SCR-C-TODAY, -STATS, -STREAK.
- **Việc:** S06 danh sách bộ có thẻ đến hạn hoặc thẻ mới (hàng phẳng); S37 thời gian học theo ngày (1, 2 tuần) hoặc tuần (4, 12 tuần), số liệu; S38 ba số, lịch tháng, ngày đã chọn; `/study/streak` vẫn chuyển tới `/stats/streak`.
- **Vùng đụng:** `features/study/screens/today-screen.tsx`, `features/stats/{screens,ui}/`, `shared/ui/bloom/bloom-activity-chart*` (token biểu đồ nếu cần).
- **Tiêu chí chấp nhận:** TCC; biểu đồ toàn 0 không hiện như rỗng (sổ lỗi `2026-12-02-chart-all-zero-shown-as-empty`).
- **Kiểm chứng:** KC-nhanh, KC-màn (`/study/today`, `/stats`, `/stats/streak`), KC-merge.
- **Phụ thuộc:** 23.3, 23.7, 23.9, 23.17 (QĐ1) · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** token biểu đồ dùng chung với trang chủ quản trị.

#### 23.14 Khu Lớp học: route `/classes` (S34) và tab thứ năm

- **Mục tiêu:** khu Lớp học của người học (D1). Thuộc đợt 2, ngay sau 23.9, để ba PR khung merge liền nhau (D15, mục 6).
- **Đầu vào:** S34; §6i mới; registry SCR-C-MY-CLASSES (PLANNED), SCR-C-JOIN-CLASS; `useMyAssignments`, `useMyClasses`.
- **Việc:** route `routes/_app/classes.index.tsx` và màn trong `features/classes/screens/`; khu `classes` trong `nav-registry.ts`, tab thứ năm, mục trên thanh trên máy tính; `/classes/$classId` và `/join/$token` sáng tab Lớp học; Bài giao cần làm (xếp theo hạn, nhãn hạn, chưa mở), Lớp của tôi (vé lớp), nút Vào lớp bằng mã mở JOIN-CLASS (sheet trên điện thoại, hộp thoại từ `md`, 8 ô mã); trống: mời nhập mã; dòng riêng tư; cập nhật registry PLANNED → EXISTING với `route_files`, `impl`, `tests`.
- **Vùng đụng:** `routes/_app/classes.index.tsx` (mới), `features/classes/{screens,ui,hooks}/`, `app/shell/nav-registry.ts`, `routes/_app/classes.$classId.tsx` và `join.$token.tsx` (chỉ `staticData`), `l10n/messages/`, `docs/screens/`.
- **Tiêu chí chấp nhận:** TCC; một nút đặc màu mỗi khung nhìn (A3b: chọn một, ghi trong PR); contract test có `/classes`; ảnh thanh tab năm mục ở 360 với cỡ chữ Rất lớn.
- **Kiểm chứng:** KC-nhanh (`VITE_E2E=1 vite build` sinh route tree), KC-màn (`/classes` có lớp, không lớp, mất mạng), KC-registry, KC-merge.
- **Phụ thuộc:** 23.6, 23.7, 23.9 (nhánh 23.9 chưa merge, mục 6) · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** nhánh nối tiếp nhánh 23.9 (đã gồm 23.8): mỗi lần hai PR đó đổi phải merge lại; A3a, A3e; RPC lớp cần mạng (§6i: báo lỗi kèm Thử lại).

#### 23.15 Lớp của tôi và vào lớp bằng liên kết (S35, S36)

- **Mục tiêu:** hai màn còn lại của khu Lớp học.
- **Đầu vào:** S35, S36; §6i, §6i.1 (nhãn trạng thái bài: Chưa làm, n lượt, Đã nộp, Chưa mở; Bạn cùng lớp khi bật; Rời lớp ở ⋯ có xác nhận; liên kết sai hay hết hạn báo một câu chung, liên kết đủ người báo riêng).
- **Việc:** S35 khuôn Chi tiết (vé lớp, bài giao hàng phẳng, bạn cùng lớp); S36 khuôn Form (tên hiển thị lần đầu).
- **Vùng đụng:** `features/classes/{screens,ui}/` (`my-class-*`, `join-by-link-*`).
- **Tiêu chí chấp nhận:** TCC; `my-class-view.tsx`, `join-by-link-view.tsx` giảm V2 trong baseline.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.14, 23.17 (QĐ1) · **Cỡ:** S · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** không bao giờ hiện e-mail.

#### 23.16 Soát đợt 3 và điểm quyết định QĐ2

- **Mục tiêu:** so cả khu với ảnh concept: Vào app (S01 đến S04), Học (S05, S05b, S06, S37, S38), Bộ thẻ phần đã làm (S15, S16), Lớp học (S34 đến S36); kết luận QĐ2 (D15).
- **Đầu vào:** `main` sau khi 23.10 đến 23.15 và 23.17 đã merge; ảnh đích dựng lại từ `screens/*.html` theo SP; bảng lệch và số vòng sửa ghi trong PR của từng WP màn đợt 3.
- **Việc:**
  1. So theo SP ở 1440 và 360, sáng và tối (bóc thành phần, bảng lệch đủ mọi thành phần); liệt kê lệch từ nặng đến nhẹ; sửa lệch nhỏ (một hai file mỗi lệch) trong PR này; lệch lớn thì thêm WP sửa vào `wbs.md` §23 hoặc mục sổ lỗi.
  2. **QĐ2:** nếu một WP màn chạy bằng Sonnet ở đợt 3 (23.17; 23.10, 23.13, 23.15 khi QĐ1 chọn Sonnet) phải sửa quá một vòng hoặc còn lệch ảnh concept (TCC 1 không đạt), thì mọi WP màn từ đợt 4 chuyển sang `/model opus`, `/effort high`; không thì giữ Sonnet xhigh. Ghi kết luận vào bảng "Điểm quyết định model" ở `wbs.md` §23, kèm số liệu từng WP (model, số vòng sửa, lệch còn lại).
- **Vùng đụng:** chỉ file của màn trong đợt; `docs/plans/wbs.md`; ảnh ghép đặt ở `docs/process/ui-exemplars/client/review/<WP>/`.
- **Tiêu chí chấp nhận:** mọi màn của đợt có dòng trong bảng lệch; mỗi lệch có hướng xử lý; ảnh ghép trong PR; dòng QĐ2 ở `wbs.md` có kết luận và số liệu.
- **Kiểm chứng:** KC-màn cho mọi route của đợt; có sửa code thì KC-nhanh và KC-merge.
- **Phụ thuộc:** 23.10 đến 23.15, 23.17 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** sửa lớn trong PR soát (giữ mỗi lệch một hai file, còn lại thành WP mới); QĐ2 dựa trên ba đến bốn WP nên ghi rõ từng WP để chủ dự án tự xét lại.

#### 23.17 WP thử Sonnet: khu Bộ thẻ, danh sách và trang bộ thẻ (S15, S16)

- **Mục tiêu:** dựng trang gốc khu Bộ thẻ (S15) và khuôn Chi tiết của một bộ thẻ (S16) theo concept bằng Sonnet xhigh, để chốt model cho các WP màn còn lại (D10, QĐ1). Chạy đầu đợt 3, ngay sau soát nền 23.42; song song với 23.11 được vì không chung file.
- **Đầu vào:** S15, S16 (menu ⋯ vẽ ở trạng thái mở); §6b; registry SCR-C-DECK-LIST, -DECK-LIST-DETAIL, -DECK-FILTER, -DECK-REVIEW-PICK, -ROOT-STUDY-PICKER, SCR-C-DECK-DETAIL, -DECK-MENU, -DECK-COPY, -DECK-EXPORT, -DECK-RELEARN, -CARD-TRANSFER.
- **Việc:**
  1. S15: hai tab Của tôi và Bộ thẻ mẫu (tab thứ hai dẫn `/curated`); Tìm thẻ, Nhập thẻ, Tạo bộ ở đầu khu; một nút học chính cho cả gốc; bìa bộ thẻ, bộ con theo hàng phẳng; sheet lọc, sheet chọn bộ ôn, menu ⋯; chọn nhiều; trống, lọc trống, bộ ẩn.
  2. S16: bìa lớn bên trái; tên, cặp ngôn ngữ, số thẻ; cần ôn, thẻ mới, đã thuộc, hoa nhớ; một nút học chính, Thêm thẻ, ⋯ (Học mới, Ôn sớm, Kiểm tra, Một game, Tự phát; Sửa bộ, Tạo bộ con (tắt khi bộ có thẻ), Sao chép, Xuất CSV, Học lại từ đầu; Xoá có xác nhận); danh sách thẻ hàng phẳng (hoa nhớ nhỏ, nhãn Đến hạn, Mới, Đã thuộc, Hộp n, nghe), Tìm, Chọn thẻ; bộ có bộ con: hàng phẳng bộ con trên danh sách thẻ (A3d).
  3. PR ghi số vòng sửa sau lần so ảnh đầu và bảng lệch còn lại; đó là số liệu của QĐ1.
- **Vùng đụng:** `features/decks/screens/` (`deck-list-home-screen.tsx`, `deck-page-screen.tsx`, `use-deck-menu.tsx`, `deck-page-dialogs.tsx`), `features/decks/ui/` (`deck-list-*`, `deck-menus.tsx`, `deck-filter-sheet.tsx`, `deck-review-sheet.tsx`, `deck-card*.tsx`, `deck-detail*.tsx`, `deck-action-model.ts`, dialog sao chép, xuất, học lại, chuyển thẻ); không đụng `deck-form*`, `create-deck-screen.tsx`, `edit-deck-screen.tsx` (23.19).
- **Tiêu chí chấp nhận:** TCC; **tiêu chí thử (QĐ1):** ảnh S15 và S16 ở 360 và 1440 khớp concept theo TCC 1 sau không quá một vòng sửa; `verify:screen` với `--seed library` và `--seed tree` (tên rất dài, bộ rỗng, bộ ẩn, hai cặp ngôn ngữ); menu ⋯ mở bằng `--click` không tràn ở 360.
- **Kiểm chứng:** KC-nhanh, KC-màn (`/decks` với `--seed library` và `--seed tree`; `/decks/<id>` với `--seed tree` và `--click`), KC-merge.
- **Phụ thuộc:** 23.3, 23.7, 23.9 (đầu đợt 3, sau 23.42) · **Cỡ:** M (ngoại lệ D10: hai màn phức tạp) · **Model:** `/model sonnet`, `/effort xhigh` (cố định, không theo QĐ).
- **Kết luận QĐ1:** chủ dự án kết luận đạt hay không khi duyệt ảnh PR này; phiên 23.17 ghi kết luận vào bảng "Điểm quyết định model" ở `wbs.md` §23 trong commit cuối, đúng lời chủ dự án. Phiên dừng ở S15 thì QĐ1 chấm trên S15; S16 chưa làm không tính là Sonnet kém (mục 5.1).
- **Rủi ro:** WP lớn hơn cỡ M thường: phiên không gói được thì dừng ở S15 hoàn chỉnh và báo lại, chủ dự án quyết định (không tự tách); 29 mục sổ lỗi ở `features/decks` (nút nháy khi đổi tab `2026-11-25-deck-button-flash-on-tab-switch`, đọc hẹp làm mất đích sao chép `2026-11-25-narrowing-read-would-cut-copy-targets`, tên dài tràn lưới `2026-11-26-astryx-grid-long-name-overflow`, trống tràn 360).

#### 23.18 Gộp vào 23.17

- Phạm vi S16 chuyển vào WP thử 23.17 (D10, chủ dự án chốt 2026-12-09). ID giữ để không dùng lại cho việc khác; không có prompt.

#### 23.19 Form bộ thẻ và thẻ (S17, S18)

- **Mục tiêu:** khuôn Form cho tạo, sửa bộ và soạn thẻ.
- **Đầu vào:** S17, S18; §6b, §6c; registry SCR-C-DECK-CREATE, -DECK-EDIT, -UNSAVED-GUARD, -CARD-NEW, -CARD-EDIT, -CARD-MOVE, -CARD-RELEARN.
- **Việc:** một cột ≤ 1040 px; điện thoại ẩn tab, nút lưu dính đáy; rời trang chưa lưu thì hỏi; S17 một ô tên, ngôn ngữ gọi theo nghĩa (mặt trước, mặt sau); S18 xem trước bằng thẻ học (23.2).
- **Vùng đụng:** `features/decks/screens/{create,edit}-deck-screen.tsx`, `features/decks/ui/deck-form*.tsx`, `features/cards/{screens/card-editor-screen.tsx,ui/card-form.tsx,ui/card-editor-page.tsx,ui/card-side-fields.tsx}`, `app/decks/use-unsaved-guard.tsx`.
- **Tiêu chí chấp nhận:** TCC; `card-form.tsx`, `card-side-fields.tsx` giảm V2.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.2, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** bật tắt chi tiết làm gãy nhập nhanh (sổ lỗi `2026-11-28-card-details-toggle-breaks-fast-entry`); trình soạn cắt chữ (`2026-11-28-card-editor-bare-and-clips-text`); hỏi khi rời trang bỏ sót đường thoát.

#### 23.20 Nhập thẻ (S19)

- **Mục tiêu:** trình hướng dẫn 4 bước theo S19 (vẽ bước Ghép cột).
- **Đầu vào:** S19; §6d; `excel-hierarchy-format.md`; registry SCR-C-IMPORT.
- **Việc:** khuôn Form, bước, kéo thả, Excel phân cấp, lỗi, tóm tắt.
- **Vùng đụng:** `features/import/{screens,ui}/`.
- **Tiêu chí chấp nhận:** TCC; từng bước chụp ở 360 và 1440.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.7, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** wizard bị kéo giãn trên máy tính (sổ lỗi `2026-11-29-import-wizard-stretched-desktop`); mất lề trang (`2026-12-07-app-frame-lost-page-gutter`).

#### 23.21 Bộ thẻ mẫu, xem trước, tìm thẻ (S20, S21, S22)

- **Mục tiêu:** ba màn đơn giản của khu Bộ thẻ.
- **Đầu vào:** S20, S21, S22; §6e; registry SCR-C-CURATED-LIBRARY, -CURATED-PREVIEW, -SEARCH; Q23.3.
- **Việc:** S20 khuôn Khu: danh sách (tab Bộ thẻ mẫu), cần mạng, không đọc được thì báo và vẫn giữ lối quay lại; S21 Chi tiết, Sao chép mở hộp chọn bộ đích cùng cặp ngôn ngữ; S22 Tiện ích, mở từ ô tìm ở thanh trên.
- **Vùng đụng:** `features/curated/{screens,ui}/`, `features/cards/{screens/search-screen.tsx,ui/search-view.tsx}`.
- **Tiêu chí chấp nhận:** TCC.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.3, 23.7, 23.9 · **Cỡ:** S · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** viền lỗi mờ và tab dạng viên (sổ lỗi `2026-12-08-astryx-guard-red-border-subtle-and-tab-pill`); kết quả tìm sai kiểu (`2026-11-27-search-results-wrong-style`); Q23.3.

#### 23.22 Khung phiên học: Học mới, chọn cách ôn, hoàn thành (S07, S08, S13)

- **Mục tiêu:** khuôn Tập trung cho phiên học.
- **Đầu vào:** S07, S08, S13; §2, §2.5, §4.1; registry SCR-C-LEARN, -REVIEW, -REVIEW-GAME-PICKER, -REVIEW-COMPLETE, -LEARN-COMPLETE, -SESSION-RESUME, -STUDY-CARD-EDIT, -CARD-FONT.
- **Việc:** × hỏi khi bỏ dở, tiến độ mảnh, nội dung giữa màn; S07 thẻ mới hiện cả hai mặt rồi vào vòng game; S08 hỏi trước mỗi vòng, game vòng trước có nhãn "Lần trước"; S13 một bố cục cho Học mới xong và Ôn tập xong; hộp thoại tiếp tục phiên, sửa thẻ trong phiên, cỡ chữ thẻ.
- **Vùng đụng:** `features/study/{screens,ui}/` (`study-session-frame.tsx`, `study-mode-frame.tsx`, `new-learning-session-view.tsx`, `session-complete.tsx`, `session-resume-dialog.tsx`, `card-edit-dialog.tsx`, `card-font-button.tsx`, `game-hint-dialogs.tsx`, `study-game-*.tsx`), `features/review/{screens/review-screen.tsx,ui/review-game-picker.tsx,ui/review-complete.tsx,ui/check-hint-dialog.tsx}`.
- **Tiêu chí chấp nhận:** TCC; snapshot `study_sessions` không đổi (diff không đụng schema Zod); thoát rồi tiếp tục đúng chỗ (test có sẵn vẫn xanh).
- **Kiểm chứng:** KC-nhanh, KC-màn (`/decks/<id>/learn`, `/decks/<id>/review`), KC-merge.
- **Phụ thuộc:** 23.2, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** sổ lỗi `2026-11-28-study-screens-lost-styles`, `2026-11-28-review-pager-slides-stacked`.

#### 23.23 Bốn game (S09 đến S12)

- **Mục tiêu:** Nhớ lại, Chọn đáp án, Ghép cặp, Điền từ trong khung 23.22.
- **Đầu vào:** S09 đến S12; §3.2 đến §3.5; registry SCR-C-GAME-RECALL, -GUESS, -MATCH, -FILL.
- **Việc:** Recall hiện nghĩa, che từ, Hiện rồi tự chấm, đếm ngược theo cài đặt; Guess trạng thái vừa chọn đúng và sai; Match ghép sai trước thì thẻ tính sai; Fill gõ sai rồi thử lại hoặc xem đáp án thì tính sai, bàn phím Hangul.
- **Vùng đụng:** `features/study/ui/{recall,guess,match,fill}-game.tsx`, `features/study/ui/study-panels.tsx`, `shared/ui/hangul-keyboard.tsx`.
- **Tiêu chí chấp nhận:** TCC; test hành vi của game có sẵn vẫn xanh; viền ô Match không đen sau trạng thái (sổ lỗi `2026-11-29-match-tile-border-turns-black-after-state`).
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.22 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** bàn phím Hangul (sổ lỗi `2026-11-29-hangul-keyboard-layout-and-chieut-reported-wrong`, `2026-11-29-hangul-keyboard-active-key-icon-black-on-accent`, `2026-11-30-keyboard-keys-feel-unresponsive`); dấu phản hồi lệch tâm (`2026-11-29-feedback-mark-icon-not-centred`).

#### 23.24 Tự phát (S14)

- **Mục tiêu:** khuôn Tập trung cho tự phát.
- **Đầu vào:** S14; §4.2; registry SCR-C-AUTOPLAY.
- **Việc:** hai mặt cùng lúc, chỉ đọc mặt trước; điều khiển duy nhất là tạm dừng.
- **Vùng đụng:** `features/autoplay/{screens,ui}/`.
- **Tiêu chí chấp nhận:** TCC.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.22 · **Cỡ:** S · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** khoá theo id thẻ không có (sổ lỗi `2026-11-28-autoplay-keyed-by-missing-card-id`); giọng đọc không có trên máy (SCR-C-SPEECH-PROBLEM).

#### 23.25 Soát đợt 4 (Bộ thẻ, Phiên học)

- **Mục tiêu:** so cả khu với ảnh concept: Bộ thẻ (S15 đến S22, kể cả S15, S16 đã làm ở đợt 3) và Phiên học (S07 đến S14).
- **Đầu vào:** `main` sau khi 23.19 đến 23.24 đã merge; ảnh đích dựng lại từ `screens/*.html` theo SP; bảng lệch trong PR của từng WP.
- **Việc, tiêu chí chấp nhận, kiểm chứng:** như 23.16 (bảng lệch đủ mọi màn của đợt, mỗi lệch có hướng xử lý, ảnh ghép trong PR; KC-màn cho mọi route của đợt; có sửa code thì KC-nhanh và KC-merge).
- **Vùng đụng:** chỉ file của màn trong đợt; ảnh ghép ở `docs/process/ui-exemplars/client/review/<WP>/`.
- **Phụ thuộc:** 23.19 đến 23.24 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** như 23.16.

#### 23.26 Luyện thi: trang gốc và danh sách (S23, S24, S26, S30)

- **Mục tiêu:** khu Luyện thi theo S23 và ba danh sách.
- **Đầu vào:** S23, S24, S26, S30; `features/exams/AGENTS.md`; `topik-exam-client.md`; registry SCR-C-EXAM-HUB, -EXAM-LIST, -EXAM-OPEN, -EXAM-HISTORY.
- **Việc:** S23 dải mist, thẻ format có tờ đề, nút phụ Lịch sử thi, Đang làm dở với Làm tiếp, hai mục Đề thi và Đề luyện tập; S24 mới xuất bản trước, phân trang server, dấu vết của người học; S26 bỏ lượt trong ⋯ có xác nhận; S30 lượt của bản đề cũ có nhãn riêng.
- **Vùng đụng:** `features/exams/screens/` (`exam-hub-screen.tsx`, `exam-list-screen.tsx`, `exam-open-screen.tsx`, `exam-history-screen.tsx`), `features/exams/ui/` (`exam-hub-view.tsx`, `exam-hub-brand-parts.tsx`, `exam-list-view.tsx`, `exam-open-view.tsx`, `exam-history-view.tsx`, `exam-page.tsx`, `attempt-rows.tsx`, `score-tile.tsx`). WP này sở hữu `exam-page.tsx` trong đợt 5.
- **Tiêu chí chấp nhận:** TCC; không viết số câu, thời lượng, điểm vào code.
- **Kiểm chứng:** KC-nhanh, KC-màn (`--seed exams` cho `/exams`, `/exams/open`, `/exams/history`), KC-merge.
- **Phụ thuộc:** 23.4, 23.7, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** sổ lỗi `2026-12-02-exam-open-list-overflows-phone`, `2026-11-25-exam-hub-header-misaligned-with-subtitle`.

#### 23.27 Trang đề (S25)

- **Mục tiêu:** khuôn Chi tiết của một đề.
- **Đầu vào:** S25; registry SCR-C-EXAM-DETAIL, -EXAM-TAB-OVERVIEW, -TAB-HISTORY, -TAB-WORDS, -EXAM-DOWNLOAD, -EXAM-START.
- **Việc:** ba tab Tổng quan, Lịch sử, Từ vựng; số liệu so trong cùng phạm vi; tải đề về máy, bắt đầu lượt.
- **Vùng đụng:** `features/exams/screens/exam-detail-screen.tsx`, `features/exams/ui/` (`exam-detail-view.tsx`, `exam-detail-tabs.tsx`, `exam-dialogs.tsx`).
- **Tiêu chí chấp nhận:** TCC; đổi tab không cuộn về đầu (sổ lỗi `2026-11-25-tab-click-scrolls-to-top`).
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.26 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** lỗi tải đề luôn đổ cho mạng (sổ lỗi `2026-11-29-exam-load-error-always-blames-network`); tab Từ vựng cần dữ liệu tải về máy.

#### 23.28 Làm bài (S27)

- **Mục tiêu:** khuôn Tập trung cho làm bài.
- **Đầu vào:** S27; `features/exams/AGENTS.md`; registry SCR-C-EXAM-ATTEMPT, -EXAM-PALETTE, -EXAM-NOTE, SCR-C-TEACH-TRIAL-ATTEMPT; A8.
- **Việc:** bảng câu cột phải trên máy tính, sheet trên điện thoại; đánh dấu, ghi chú, đồng hồ, nộp bài có xác nhận; thi thử chọn là lưu, không phản hồi; luyện tập có nút Kiểm tra từng câu; dải "Lượt thử" cho lượt thử của giáo viên và admin.
- **Vùng đụng:** `features/exams/screens/exam-attempt-screen.tsx`, `features/exams/ui/` (`exam-attempt-view.tsx`, `question-view.tsx`, `note-dialog.tsx`).
- **Tiêu chí chấp nhận:** TCC; đáp án và lời giải chỉ hiện khi câu đã khoá hoặc đã nộp (test có sẵn); chụp `/admin/exams/<id>/trials/<attempt>` trước và sau.
- **Kiểm chứng:** KC-nhanh, KC-màn (`--seed exams`; bản quản trị với `--admin yes`), KC-merge.
- **Phụ thuộc:** 23.4, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** `writeTransaction` chỉ ghi qua `transaction`; nháy khi chọn (sổ lỗi `2026-12-01-exam-attempt-click-flicker`).

#### 23.29 Kết quả và xem lại đáp án (S28, S29)

- **Mục tiêu:** khuôn Kết quả và màn xem lại.
- **Đầu vào:** S28, S29; registry SCR-C-EXAM-RESULT, -EXAM-REVIEW, -TEACH-TRIAL-RESULT, -TEACH-TRIAL-REVIEW.
- **Việc:** dải mist với số lớn và huy hiệu, hai nút xem lại và làm lại; cấp độ ước tính chỉ ở thi thử cả đề; điểm luôn kèm điểm tối đa của phạm vi; S29 lọc Sai, Chưa trả lời, Đúng, Đã đánh dấu.
- **Vùng đụng:** `features/exams/screens/{exam-result-screen.tsx,exam-review-screen.tsx}`, `features/exams/ui/{exam-result-view.tsx,exam-review-view.tsx}`.
- **Tiêu chí chấp nhận:** TCC; chụp bản lượt thử của site quản trị.
- **Kiểm chứng:** KC-nhanh, KC-màn (`--seed exams`; bản quản trị với `--admin yes`), KC-merge.
- **Phụ thuộc:** 23.26, 23.28 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** điểm và ngưỡng cấp viết cứng (luật `features/exams/AGENTS.md`); vòng radio tương phản dưới 3:1 (sổ lỗi `2026-11-29-radio-ring-contrast-below-3-to-1`); lượt của bản đề cũ.

#### 23.30 Truyện và trang truyện (S31, S32)

- **Mục tiêu:** khu Truyện (D3) và khuôn Chi tiết của truyện.
- **Đầu vào:** S31, S32; `stories.md`; registry SCR-C-STORIES, -STORY, -STORY-ADD-WORDS.
- **Việc:** S31 Đọc tiếp ở đầu (bìa lớn, một nút), Thư viện của tôi (tải về máy để đọc ngoại tuyến), Khám phá lọc theo cấp độ, thể loại; S32 đọc thử không tự thêm thư viện, tab Từ vựng chọn từ thêm vào bộ thẻ.
- **Vùng đụng:** `features/stories/screens/{stories-screen.tsx,story-screen.tsx}`, `features/stories/ui/` (`stories-catalogue-view.tsx`, `story-card.tsx`, `story-detail-view.tsx`, `story-words-section.tsx`, `add-words-dialog.tsx`).
- **Tiêu chí chấp nhận:** TCC; đổi lọc không cuộn về đầu (sổ lỗi `2026-12-06-stories-catalogue-filter-resets-scroll`).
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.5, 23.7, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** ảnh bìa cần mạng (`stories.md` §7.3); thư viện trống và lọc trống là hai trạng thái khác nhau.

#### 23.31 Đọc chương (S33)

- **Mục tiêu:** khuôn Tập trung cho đọc chương.
- **Đầu vào:** S33; `stories.md` (ST6, bình luận, chú giải); registry SCR-C-STORY-READER, -STORY-TERM, -STORY-COMMENTS, -STORY-REPORT-COMMENT, -STORY-DELETE-COMMENT.
- **Việc:** chú giải từ: khung nổi trên máy tính, sheet trên điện thoại; bình luận theo đoạn: cột phải trên máy tính, sheet trên điện thoại; bản dịch, cỡ chữ, thích chương, chương sau; ảnh không có mạng.
- **Vùng đụng:** `features/stories/screens/{story-reader-screen.tsx,story-comments-panel.tsx}`, `features/stories/ui/` (`story-reader-view.tsx`, `story-blocks-view.tsx`, `comments-panel.tsx`, `comment-item.tsx`, `report-comment-dialog.tsx`).
- **Tiêu chí chấp nhận:** TCC; bản nháp bình luận ngoại tuyến vẫn giữ (test có sẵn).
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.30 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** popover chú giải che chữ trên điện thoại (dùng sheet); panel bình luận làm hẹp cột đọc ở 1024–1280 px; ảnh trong chương ngoại tuyến.

#### 23.32 Soát đợt 5 (Luyện thi, Truyện)

- **Mục tiêu:** so cả khu với ảnh concept: Luyện thi (S23 đến S30) và Truyện (S31 đến S33).
- **Đầu vào:** `main` sau khi 23.26 đến 23.31 đã merge; ảnh đích dựng lại từ `screens/*.html` theo SP; bảng lệch trong PR của từng WP.
- **Việc, tiêu chí chấp nhận, kiểm chứng:** như 23.16 (bảng lệch đủ mọi màn của đợt, mỗi lệch có hướng xử lý, ảnh ghép trong PR; KC-màn cho mọi route của đợt; có sửa code thì KC-nhanh và KC-merge).
- **Vùng đụng:** chỉ file của màn trong đợt; ảnh ghép ở `docs/process/ui-exemplars/client/review/<WP>/`.
- **Phụ thuộc:** 23.26 đến 23.31 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** như 23.16.

#### 23.33 Thông báo, trợ giúp, chat hỗ trợ (S40, S43, S44)

- **Mục tiêu:** ba màn Tiện ích (có ←, không tab nào sáng).
- **Đầu vào:** S40, S43, S44; `notifications.md`; registry SCR-C-NOTIFICATIONS, -HELP, -SUPPORT-CHAT.
- **Việc:** S40 biểu tượng theo trụ cột (lớp, truyện, thi, nhắc học); S43 chủ đề theo trụ cột, cuối trang là lối chat; S44 cần mạng, mất mạng thì khoá ô gửi và giữ bản nháp.
- **Vùng đụng:** `features/notifications/{screens,ui}/`, `features/help/{screens,ui}/`, `features/support/{screens,ui}/`.
- **Tiêu chí chấp nhận:** TCC; `/help/chat` có dữ liệu tràn chiều cao ở 360×800 vẫn thấy ô nhập.
- **Kiểm chứng:** KC-nhanh, KC-màn (`--seed inbox` cho `/notifications`), KC-merge.
- **Phụ thuộc:** 23.7, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** sổ lỗi `2026-11-25-notification-chips-scroll-sideways`, `2026-11-29-notifications-page-width-capped`.

#### 23.34 Cài đặt: trang nhóm và bốn nhóm (S41, S42 phần 1)

- **Mục tiêu:** trang Cài đặt và khuôn nhóm (tiêu đề, các khối có nhãn, đổi là lưu ngay).
- **Đầu vào:** S41, S42; registry SCR-C-SETTINGS, -SETTINGS-APPEARANCE, -SETTINGS-ACCOUNT, -SETTINGS-NOTIFICATIONS, -SETTINGS-REMINDERS.
- **Việc:** S41 mười nhóm; khuôn nhóm trong `settings-topic-frame`; áp cho Giao diện, Tài khoản, Thông báo, Nhắc ôn.
- **Vùng đụng:** `features/settings/{screens,ui}/`, `app/shell/section-pages.tsx`, `features/preferences/ui/{appearance-section.tsx,reminder-settings-section.tsx}`, `features/notifications/ui/notification-settings.tsx`, `features/auth/ui/change-password-dialog.tsx`. WP này sở hữu `settings-topic-frame.tsx`.
- **Tiêu chí chấp nhận:** TCC.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** cột tài khoản lệch trên máy tính (sổ lỗi `2026-11-25-account-desktop-columns-misaligned`); quay lại về cha cố định (`2026-11-25-back-goes-to-fixed-parent-and-header-inconsistent`).

#### 23.35 Cài đặt học: sáu nhóm (S42 phần 2)

- **Mục tiêu:** áp khuôn nhóm của 23.34 cho Học, Ôn tập (và hộp thoại khoảng ôn), Luyện tập, Bàn phím, Âm thanh, Thẻ.
- **Đầu vào:** S42; registry SCR-C-SETTINGS-LEARNING, -REVIEW, -PRACTICE, -INPUT, -AUDIO, -CARDS, SCR-C-SRS-INTERVALS.
- **Vùng đụng:** `features/study/ui/{study-settings-section.tsx,game-settings-section.tsx}`, `features/review/ui/{srs-settings-section.tsx,srs-intervals-dialog.tsx}`, `features/preferences/ui/{input-settings-view.tsx,speech-section.tsx}`, `features/autoplay/ui/auto-play-settings-section.tsx`, `features/cards/ui/card-settings-section.tsx`.
- **Tiêu chí chấp nhận:** TCC.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.34 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** mười nhóm dùng chung khuôn của 23.34: đổi khuôn sau 23.34 phải chụp lại cả mười; vòng radio tương phản (sổ lỗi `2026-11-29-radio-ring-contrast-below-3-to-1`).

#### 23.36 Giảng dạy: lớp đang dạy và một lớp (S46, S47)

- **Mục tiêu:** khu Giảng dạy (mục thứ sáu trên máy tính, từ Tôi trên điện thoại).
- **Đầu vào:** S46, S47; §6i, §6i.1; registry SCR-C-TEACH-CLASSES, -CLASS-NAME, -TEACH-CLASS, -INVITE-LINKS, -ASSIGN-EXAM.
- **Việc:** S46 lớp đang dạy (vé lớp), lớp đã lưu trữ; S47 mã lớp hai nhóm 4 ký tự, bài giao, học viên (không e-mail), công tắc danh sách lớp, Link mời và Quản lý lớp ở ⋯; `/teach` vẫn chuyển tới `/teach/classes`.
- **Vùng đụng:** `features/classes/screens/{teaching-classes-screen.tsx,class-detail-screen.tsx,assign-exam-screen.tsx}`, `features/classes/ui/` (`teaching-classes-view.tsx`, `class-detail-*.tsx`, `class-name-dialog.tsx`, `invite-links-dialog.tsx`, `assign-exam-dialog.tsx`, `target-picker.tsx`).
- **Tiêu chí chấp nhận:** TCC; người không có quyền dạy mở thẳng `/teach/classes` thì về trang Học.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.6, 23.7, 23.15 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** màu số liệu lớp chỉ khác sắc độ (sổ lỗi `2026-11-25-class-figures-hue-only-for-cvd`); không bao giờ hiện e-mail học viên.

#### 23.37 Giảng dạy: kết quả bài giao và đề của tôi (S48, S49)

- **Mục tiêu:** giáo viên xem kết quả bài giao, duyệt lượt và quản lý đề của mình theo khuôn Chi tiết và Khu danh sách.
- **Đầu vào:** S48, S49; §6i.1, §6i.2; registry SCR-C-ASSIGNMENT-RESULTS, -DECIDE-ATTEMPT, -EDIT-TARGETS, -TEACH-EXAMS, -NEW-EXAM.
- **Việc:** S48 ba số đã làm, chờ duyệt, chưa làm; lọc; hàng chờ có nút Duyệt mở sheet "Không tính / Tính lượt này"; ⋯ đổi cách tính điểm, thu hồi; S49 đề nháp, đang thử, đã xuất bản; tạo đề.
- **Vùng đụng:** `features/classes/{screens,ui}/` (`assignment-results-*`, `decide-attempt-*`, `edit-targets-*`, `my-exams-*`), `features/exam-authoring/ui/new-exam-dialog.tsx`.
- **Tiêu chí chấp nhận:** TCC.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.36 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** sheet duyệt lượt quyết định điểm của học viên: giữ đúng hành vi và test hiện có; lọc làm cuộn về đầu.

#### 23.38 Giảng dạy: soạn đề (S50)

- **Mục tiêu:** trình soạn đề ba cột trên máy tính, một cột trên điện thoại, dùng chung cho giáo viên và site quản trị.
- **Đầu vào:** S50; §6i.2; registry SCR-C-TEACH-EXAM, -TEACH-EXAM-INFO, -TEACH-QUESTION-GROUP, -TEACH-QUESTION, -TEACH-ANSWER-KEY.
- **Việc:** mục lục nhóm câu bên trái, soạn ở giữa, kiểm tra và hành động bên phải; điện thoại mục lục thành ô chọn; bốn hộp thoại.
- **Vùng đụng:** `features/exam-authoring/{screens,ui}/` (`exam-screen.tsx`, `exam-editor-view.tsx`, `exam-view.tsx`, `exam-group-card.tsx`, `answer-key-dialog.tsx`, `exam-fields.tsx`), `features/media/ui/media-field.tsx` (chỉ khi cần).
- **Tiêu chí chấp nhận:** TCC; chụp `/admin/exams/<id>` trước và sau, bố cục quản trị không vỡ.
- **Kiểm chứng:** KC-nhanh, KC-màn (`--seed exam-design`; `/admin/exams/<id>` với `--admin yes`), KC-merge.
- **Phụ thuộc:** 23.4, 23.9 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** màn dùng chung với site quản trị; 17 mục sổ lỗi ở `features/exam-authoring` (mất sửa khi nhảy bước, xoá cứng và mềm).

#### 23.39 Giảng dạy: duyệt đề và thử đề (S51, S52)

- **Mục tiêu:** xem đề như người học trước khi xuất bản, và danh sách lượt thử dùng lại màn làm bài, kết quả, xem lại.
- **Đầu vào:** S51, S52; registry SCR-C-TEACH-EXAM-REVIEW, -TEACH-TRIALS, -TEACH-TRIAL-ATTEMPT, -TRIAL-RESULT, -TRIAL-REVIEW; A8.
- **Việc:** S51 xem đề như người học thấy, kèm danh sách cần sửa trước khi xuất bản; S52 danh sách lượt thử; kiểm ba route lượt thử dùng màn của 23.28, 23.29 với dải "Lượt thử"; lượt thử không tính vào số liệu người học.
- **Vùng đụng:** `features/exam-authoring/{screens/exam-review-screen.tsx,ui/exam-review-view.tsx}`, `features/exams/{screens/exam-trials-screen.tsx,ui/exam-trials-view.tsx}`.
- **Tiêu chí chấp nhận:** TCC; chụp `/admin/exams/<id>/review` trước và sau.
- **Kiểm chứng:** KC-nhanh, KC-màn, KC-merge.
- **Phụ thuộc:** 23.38, 23.29 · **Cỡ:** M · **Model:** `/model sonnet`, `/effort xhigh` (WP màn ◆: theo QĐ1, QĐ2 ở mục 5.1).
- **Rủi ro:** màn duyệt đề dùng chung với site quản trị; lượt thử lẫn vào số liệu người học.

#### 23.40 Soát đợt 6 (Tôi và tiện ích, Giảng dạy)

- **Mục tiêu:** so cả khu với ảnh concept: Tôi và tiện ích (S39 đến S44), Giảng dạy (S46 đến S52).
- **Đầu vào:** `main` sau khi 23.33 đến 23.39 đã merge; ảnh đích dựng lại từ `screens/*.html` theo SP; bảng lệch trong PR của từng WP.
- **Việc, tiêu chí chấp nhận, kiểm chứng:** như 23.16 (bảng lệch đủ mọi màn của đợt, mỗi lệch có hướng xử lý, ảnh ghép trong PR; KC-màn cho mọi route của đợt; có sửa code thì KC-nhanh và KC-merge).
- **Vùng đụng:** chỉ file của màn trong đợt; ảnh ghép ở `docs/process/ui-exemplars/client/review/<WP>/`.
- **Phụ thuộc:** 23.33 đến 23.39 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** như 23.16.

#### 23.41 Dọn dẹp và `DESIGN.md`

- **Mục tiêu:** xoá phần bị thay, co baseline, chốt luật hình thức.
- **Đầu vào:** bảng lệch của 23.42, 23.16, 23.25, 23.32, 23.40; Q23.6 (đề xuất bảng ánh xạ), Q23.7 (giữ theme cũ); `routes.md` phần đề xuất cho `DESIGN.md`; `ui-baseline.json` lúc bắt đầu M23.
- **Việc:** soát thẻ HTML gốc của code làm trước 2026-12-09 (23.2 đến 23.9, 23.14, 23.42 và các màn cũ còn dùng) theo `DESIGN.md` "Dựng bằng gì": thay bằng component Astryx hoặc ghi `astryx-exception` (chủ dự án chốt 2026-12-09: phần đã làm soát sau);
  xoá component và style site học không còn dùng (`shared/ui/bloom/*` bị thay như `bloom-deck-cover`, `bloom-list-item`, `bloom-split-layout`, `bloom-entrance` nếu không còn nơi dùng; tìm bằng `rg -w`), xoá mục workbench tương ứng; `node scripts/check-ui.mjs --shrink-baseline`; xoá khoá i18n thừa (`messages.test.ts` không đỏ); cập nhật `DESIGN.md`: đề xuất bảng ánh xạ tám khuôn trang sang bốn loại màn (Q23.6) để chủ dự án duyệt, chỉnh luật vật thể và màu trụ cột (đã có từ 23.1) theo điều học được qua các đợt, vẫn ≤ 120 dòng; giữ hai theme cũ (Q23.7); ADR 0005 sang Đã chấp nhận; cập nhật `docs/process/ui-exemplars/client/README.md` (ảnh chụp bản dựng thật thay concept nếu chủ dự án muốn); dòng M23 trong `wbs.md`.
- **Vùng đụng:** `shared/ui/`, `app/dev/workbench/`, `apps/web/src/shared/styles/ui-baseline.json`, `l10n/messages/`, `DESIGN.md`, `docs/architecture/decisions/0005-*.md`, `docs/plans/wbs.md`.
- **Tiêu chí chấp nhận:** `rg -w <tên component đã xoá> apps/web/src` trả 0; tổng V2 của baseline giảm so với lúc bắt đầu M23 (184 chỗ ở 100 file, đo 2026-12-09); `DESIGN.md` ≤ 120 dòng; gate xanh.
- **Kiểm chứng:** KC-nhanh, `pnpm check` (toàn bộ unit vì xoá code dùng chung), KC-merge.
- **Phụ thuộc:** 23.40 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** xoá nhầm component site quản trị còn dùng (`bulk-edit-collateral`): đếm nơi dùng trước và sau.

#### 23.42 Soát đợt 2 (nền: theme, vật thể, khung, khu Lớp học)

- **Mục tiêu:** so nền với concept trước khi dựng màn: thanh trên máy tính, thanh trên và thanh tab điện thoại, menu ảnh đại diện, trang Tôi (S39), khu Lớp học (S34); sáu vật thể trong workbench cạnh vật thể trong `screens/*.html`; màu, font, nút cạnh `start/target.html`. Đợt 0 và 1 không có soát riêng (chưa có khu nào mang bố cục concept), theme của 23.1 được so ở đây.
- **Đầu vào:** `main` sau khi 23.1 đến 23.9 và 23.14 đã merge; ảnh đích dựng lại từ `screens/*.html` theo SP; mục 4.2.
- **Việc:** so theo SP ở 1440 và 360, sáng và tối (bóc thành phần, bảng lệch đủ mọi thành phần); liệt kê lệch từ nặng đến nhẹ; sửa lệch nhỏ trong PR này, lệch lớn thành WP mới hoặc mục sổ lỗi; đánh giá cách viết khối ở mục 4.2 sau khi đủ sáu khối, cần đổi thì sửa trước đợt 3. Sửa gốc sổ lỗi `2026-12-09-workbench-frame-paints-no-page-background` (chủ dự án chốt 2026-12-09): `app/dev/workbench/frame-page.tsx` tô nền trang (`bg-body`) ở chế độ tối, bỏ dải nền tạm mà 23.3 đến 23.7 bọc quanh mẫu, chạy `workbench-check --all yes`, chủ dự án duyệt lại ảnh chuẩn tối; cân nhắc token vai trò cho tâm hoa nhớ (23.3 đang mượn `--color-warning`). Lệch nền khung do phiên 23.9 nêu: ở chế độ tối cột trang đang nền surface và thanh trên nền body, concept là trang body và khối surface (danh sách có khung chỉ hiện bằng viền); ảnh đại diện xám màu Astryx, concept tím nhạt (đổi qua theme).
- **Vùng đụng:** chỉ file của đợt 2, thêm `app/dev/workbench/frame-page.tsx`; ảnh ghép ở `docs/process/ui-exemplars/client/review/23.42/`.
- **Tiêu chí chấp nhận:** mọi vật thể, phần khung, S34 và S39 có dòng trong bảng lệch; mỗi lệch có hướng xử lý; ảnh ghép trong PR; `verify:screen` các route như 23.8 và 23.9 sạch.
- **Kiểm chứng:** KC-màn; `node scripts/workbench-check.mjs --all yes`; có sửa code thì KC-nhanh và KC-merge.
- **Phụ thuộc:** 23.2 đến 23.9, 23.14 · **Cỡ:** S · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** sửa vật thể sau khi S34, S39 đã dùng: chụp lại mọi màn dùng khối đó.

#### 23.43 Soát cuối toàn site (đợt 7)

- **Mục tiêu:** so cả site học với ảnh concept sau dọn dẹp (xoá component có thể làm vỡ màn), đóng M23.
- **Đầu vào:** `main` sau 23.41; bảng lệch của 23.42, 23.16, 23.25, 23.32, 23.40.
- **Việc:** so mọi màn S01 đến S52 theo SP ở 360 và 1440 (tối với màn có ảnh `-dark`) bằng một script, bóc thành phần, ghép cạnh concept; so với ảnh của các lần soát trước để bắt thoái lui; sửa lệch nhỏ, lệch lớn thành WP hoặc mục sổ lỗi; đánh dấu dòng M23 ở `wbs.md`.
- **Vùng đụng:** file của màn có lệch nhỏ; `docs/plans/wbs.md`; ảnh ghép ở `docs/process/ui-exemplars/client/review/23.43/`.
- **Tiêu chí chấp nhận:** 51 màn và S05b có dòng trong bảng lệch; không có lệch mới so với lần soát trước mà chưa có hướng xử lý; `pnpm verify:screen --routes <mọi route của site học> --signed-in yes` sạch.
- **Kiểm chứng:** KC-màn toàn site; có sửa code thì KC-nhanh và KC-merge.
- **Phụ thuộc:** 23.41 · **Cỡ:** M · **Model:** `/model opus`, `/effort high`.
- **Rủi ro:** chụp 51 màn ở hai khổ tốn thời gian: dùng `verify:screen --routes` và một script chụp; không sửa lớn trong PR soát.

## 5. Đường găng, các đợt, điểm quyết định model

```
23.0 → 23.1 → 23.8 → 23.9 → 23.14 → 23.42 → 23.17 (QĐ1) → 23.15 → 23.16 (QĐ2) → 23.22 → 23.23 → 23.25 → 23.28 → 23.29 → 23.32 → 23.36 → 23.37 → 23.40 → 23.41 → 23.43
```

**Chen giữa đợt 3 và đợt 4 (D16, 2026-12-10):** 23.1b (thang chữ B) chạy một mình sau khi các WP màn đang chạy merge; WP màn chưa mở chờ 23.1b vào `main`, rồi đối chiếu concept đã dựng lại theo B.

Mỗi đợt chỉ ghi một làn dài nhất; các làn khác cùng đợt chạy song song bên cạnh. Chủ dự án tự mở phiên cloud cho từng làn (không dùng subagent). Hai làn cùng đợt không sửa cùng file; `shared/ui/index.ts` và `docs/plans/wbs.md` là ngoại lệ (mỗi WP thêm hoặc sửa dòng của mình, merge `main` mới nhất trước khi mở PR).

**Cổng đợt:** WP của đợt sau bắt đầu khi WP soát của đợt trước đã xong (bảng lệch, sửa nhỏ đã merge, quyết định đã ghi ở `wbs.md`). Lý do: lệch ở khối dùng chung phải sửa trước khi thêm màn dùng nó, và QĐ2 chọn model cho đợt 4 trở đi. Đợt 0 và 1 không có soát riêng vì chưa có khu nào mang bố cục concept để so; theme của 23.1 được so ở 23.42.

| Đợt | Làn | Sở hữu file trong đợt | Soát cuối đợt (Opus high) |
|---|---|---|---|
| 0 Chuẩn bị | 23.0 | `docs/` | — (chỉ tài liệu) |
| 1 Nền | 23.1 | theme, font, `index.css`, `DESIGN.md` | — (so ở 23.42) |
| 2 Vật thể và khung | 23.2 một mình trước; sau đó (a) 23.3 · (b) 23.4 · (c) 23.5 · (d) 23.6 · (e) 23.7; song song từ đầu đợt: (f) 23.8 → 23.9 → 23.14 (23.14 chờ thêm 23.6, 23.7) | 23.2 đến 23.7: mỗi khối một file mới trong `shared/ui/`, 23.6 thêm `features/classes/domain/`; (f) `app/shell/`, `shared/ui/app/`, rồi `features/classes` | 23.42 |
| 3 Học, WP thử, Lớp học, Vào app | (a) 23.11 → 23.12 · (b) 23.17 (WP thử) → QĐ1; sau QĐ1: (c) 23.10 · (d) 23.13 · (e) 23.15 | (a) `features/home`; (b) `features/decks` trừ file của 23.19; (c) `features/auth`, `app/layout`; (d) `features/stats`, `today-screen.tsx`; (e) `features/classes` (`my-class-*`, `join-by-link-*`) | 23.16, kèm QĐ2 |
| 4 Bộ thẻ còn lại, Phiên học | (a) 23.19 · (b) 23.20 · (c) 23.21 · (d) 23.22 → 23.23 · (e) 23.24 (sau 23.22) | (a) `deck-form*`, `create-deck-screen.tsx`, `edit-deck-screen.tsx`, `app/decks/use-unsaved-guard.tsx`, `features/cards` trừ search; (b) `features/import`; (c) `features/curated`, search; (d) `features/study`, `features/review`, `hangul-keyboard`; (e) `features/autoplay` | 23.25 |
| 5 Luyện thi, Truyện | (a) 23.26 → 23.27 · (b) 23.28 → 23.29 (23.29 sau 23.26) · (c) 23.30 → 23.31 | (a) `exam-hub/list/open/history/detail`, `exam-page.tsx`; (b) `exam-attempt/result/review`; (c) `features/stories` | 23.32 |
| 6 Tôi, Giảng dạy | (a) 23.33 · (b) 23.34 → 23.35 · (c) 23.36 → 23.37 · (d) 23.38 → 23.39 (23.39 sau 23.29) | (a) `notifications` trừ `notification-settings.tsx`, `help`, `support`; (b) `settings`, file section của mười nhóm (kể cả `notification-settings.tsx`); (c) `features/classes`, `exam-authoring/ui/new-exam-dialog.tsx`; (d) `features/exam-authoring` trừ `new-exam-dialog.tsx`, `exam-trials-*` | 23.40 |
| 7 Dọn dẹp | 23.41 | toàn app | 23.43 |

### 5.1 Điểm quyết định model

| Nhóm WP | Model, effort |
|---|---|
| Nền (D9): 23.0, 23.1, 23.2 đến 23.7, 23.8, 23.9, 23.14, trang Học 23.11 và 23.12 | `/model opus`, `/effort high` cố định |
| Soát cuối đợt (D12): 23.42, 23.16, 23.25, 23.32, 23.40, 23.43; dọn dẹp 23.41 | `/model opus`, `/effort high` cố định |
| WP thử (D10): 23.17 | `/model sonnet`, `/effort xhigh` cố định |
| WP màn ◆: 23.10, 23.13, 23.15 (đợt 3); 23.19 đến 23.24, 23.26 đến 23.31, 23.33 đến 23.39 (đợt 4 đến 6) | Mặc định `/model sonnet`, `/effort xhigh`; đổi theo QĐ1, QĐ2 |

| Điểm | Khi nào | Điều kiện | Hệ quả | Ai kết luận, ghi ở đâu |
|---|---|---|---|---|
| QĐ1 | Chủ dự án duyệt ảnh PR 23.17 | Đạt: ảnh S15, S16 ở 360 và 1440 khớp concept theo TCC 1, sau không quá một vòng sửa | Đạt: WP màn ◆ chạy Sonnet xhigh. Không đạt: mọi WP màn ◆ chạy `/model opus`, `/effort high` | Chủ dự án; phiên 23.17 ghi vào bảng "Điểm quyết định model" ở `wbs.md` §23 |
| QĐ2 | Trong 23.16, cuối đợt 3 | Một WP màn chạy Sonnet ở đợt 3 (23.17; 23.10, 23.13, 23.15 khi QĐ1 đạt) phải sửa quá một vòng hoặc còn lệch concept | WP màn ◆ từ đợt 4 chạy `/model opus`, `/effort high`; không thì giữ theo QĐ1. QĐ2 chỉ đổi Sonnet sang Opus, không đổi ngược | Phiên 23.16 ghi vào `wbs.md` kèm số liệu từng WP; chủ dự án duyệt cùng PR |

- **Một vòng sửa:** một lần chủ dự án hoặc WP soát chỉ ra lệch so với concept trên bản đã báo xong và phiên phải sửa lại. Sửa trong lúc tự kiểm trước khi báo xong không tính.
- **Lệch ảnh concept:** TCC 1 không đạt (khác khuôn trang, khác thứ tự khối, khối lệch quá 8 px không có lý do được chủ dự án chấp nhận).
- **23.17 dừng ở S15** (lối dừng ở rủi ro của 23.17): QĐ1 chấm trên S15. S15 khớp concept sau không quá một vòng sửa thì đạt; S16 chưa làm kịp là vấn đề khối lượng, không tính là Sonnet kém (chủ dự án chốt 2026-12-09). S16 làm ở đâu do chủ dự án quyết định khi duyệt.
- Luật của prompt gốc vẫn giữ: WP màn đã hỏng hai lần khi chạy bằng Sonnet thì chạy lại bằng `/model opus`, `/effort high`, kể cả khi QĐ đang là Sonnet. Không lên kế hoạch dùng `max`.

## 6. Rollout khi khung mới đã vào mà các khu chưa đổi xong

- Mỗi WP một PR vào `main` (D6). Reviewer của đợt soát từng PR; merge theo mục 4.1 "Soát và merge" (chủ dự án chốt 2026-12-09, thay D11: Reviewer ĐẠT thì Lead merge mọi WP, chủ dự án xem ảnh sau và nhắn "revert <WP>" khi sai; câu hỏi thiết kế và luật ghi vào `m23-open-issues.md` để hỏi sau M23; 23.9 vẫn merge cùng 23.14; QĐ1 vẫn dừng hỏi); Vercel deploy.
- **Khung: giữ PR 23.8 và 23.9 chưa merge tới khi 23.14 sẵn sàng (đã duyệt ảnh, gate xanh), rồi merge liền ba PR theo thứ tự 23.8 → 23.9 → 23.14** (D15). Thực tế: chủ dự án cho merge 23.8 sớm (2026-12-09, PR #720); 23.9 tách từ `main` đã có 23.8 và vẫn giữ PR tới khi 23.14 sẵn sàng, rồi merge liền 23.9 → 23.14. Người dùng không thấy bước giữa: không có lúc máy tính đã có thanh trên mà điện thoại còn tab cũ, cũng không có lúc điện thoại chỉ có bốn tab.
  - Nhánh: 23.9 tách từ `origin/main` rồi `git merge origin/ui/m23-08-desktop-shell`; 23.14 tách từ `origin/main` rồi `git merge origin/ui/m23-09-phone-shell` (đã gồm 23.8). PR trước đổi sau review thì merge lại vào nhánh sau; không rebase, không force-push.
  - Sau khi 23.8 merge, diff của PR 23.9 chỉ còn phần của nó; tương tự 23.14. Trước khi merge PR 23.14: merge `main` mới nhất vào nhánh rồi kiểm theo KC-merge (mục 4.1).
  - 23.14 cần 23.6 và 23.7, nên nằm trong đợt 2 cùng khung: thời gian giữ PR ngắn, và WP đợt 3 tách nhánh từ `main` đã có đủ khung.
- Thứ người dùng thấy theo từng lần merge:
  1. Sau 23.1: màu, font, nút Tím hoa trên bố cục cũ (cả site quản trị đổi màu, A6). Người đã chọn theme cũ không đổi.
  2. Sau 23.2 đến 23.7: không đổi gì (khối chỉ có trong workbench).
  3. Sau khi merge liền 23.8, 23.9, 23.14: máy tính có thanh trên năm khu; điện thoại có thanh trên 52 và năm tab; Tôi mở từ ảnh đại diện; có khu Lớp học `/classes`. Màn chưa tới lượt giữ bố cục cũ trong khung mới (23.8, 23.9 chụp mọi route `_app` để chắc không tràn).
  4. Từ đợt 3: từng khu chuyển sang bố cục concept sau khi chủ dự án duyệt ảnh.
- Giữ được trong suốt rollout: mọi trang có lối vào trên máy tính và điện thoại (`nav-routes.contract.test.ts`); không đổi dữ liệu (A4) nên không có migration cần lùi.
- Lùi một WP: revert PR của nó. Lùi khung: revert cả ba PR theo thứ tự ngược 23.14 → 23.9 → 23.8, cùng mọi WP sau đó có sửa `nav-registry.ts`, vì contract test gắn với sổ khu. Lùi 23.1 trước khi 23.2 vào `main`: revert là đủ. Sau đó các khối đã dùng token của theme mới, nên muốn người dùng quay về hình cũ thì đổi theme mặc định về theme cũ (một chỗ trong store giao diện) thay vì revert; revert 23.1 lúc này phải lùi cả các WP dùng token đó.

## 7. Mẫu prompt chạy một WP

Mỗi phiên WP: gõ hai lệnh model và effort ở đầu phiên (mỗi lệnh một lần gửi riêng), rồi dán phần còn lại. Model và effort theo mục 5.1: WP nền, soát, dọn dẹp in sẵn `/model opus`, `/effort high`; WP thử 23.17 in sẵn `/model sonnet`, `/effort xhigh`; WP màn ◆ in sẵn `/model sonnet`, `/effort xhigh` và **phải đổi thành `/model opus`, `/effort high` khi QĐ1 hoặc QĐ2 ở `wbs.md` §23 kết luận Opus**, hoặc khi WP đó đã hỏng hai lần bằng Sonnet. Prompt của 23.9 và 23.14 có thêm một dòng merge nhánh khung chưa merge (mục 6). 23.18 đã gộp vào 23.17 nên không có prompt.

Mẫu:

~~~text
/model sonnet
/effort high
Làm WP <ID> trong docs/plans/client-site-redesign.md. Nhánh ui/<id-kebab> tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

Prompt đã điền cho từng WP. Thứ tự dưới đây theo đợt (mục 5), không theo số. ◆: WP màn, hai dòng đầu theo QĐ1, QĐ2.

**23.0 Chuẩn bị**

~~~text
/model opus
/effort high
Làm WP 23.0 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-00-prep tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.1 Nền: theme, font, token, DESIGN.md**

~~~text
/model opus
/effort high
Làm WP 23.1 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-01-theme tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.2 Thẻ học, thẻ kính; chốt cách viết khối (chạy một mình trước)**

~~~text
/model opus
/effort high
Làm WP 23.2 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-02-study-card tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.3 Bìa bộ thẻ, hoa nhớ**

~~~text
/model opus
/effort high
Làm WP 23.3 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-03-deck-cover tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.4 Tờ đề**

~~~text
/model opus
/effort high
Làm WP 23.4 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-04-exam-sheet tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.5 Bìa truyện**

~~~text
/model opus
/effort high
Làm WP 23.5 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-05-story-cover tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.6 Vé lớp**

~~~text
/model opus
/effort high
Làm WP 23.6 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-06-class-ticket tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.7 Hàng phẳng**

~~~text
/model opus
/effort high
Làm WP 23.7 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-07-object-row tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.8 Khung máy tính, sổ khu (PR giữ chưa merge)**

~~~text
/model opus
/effort high
Làm WP 23.8 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-08-desktop-shell tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.9 Khung điện thoại, trang Tôi (PR giữ chưa merge)**

~~~text
/model opus
/effort high
Làm WP 23.9 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-09-phone-shell tách từ origin/main.
Trước khi làm: git merge origin/ui/m23-08-desktop-shell (PR 23.8 giữ chưa merge tới khi 23.14 sẵn sàng, mục 6).
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.14 Khu Lớp học (đợt 2, merge liền sau 23.8, 23.9)**

~~~text
/model opus
/effort high
Làm WP 23.14 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-14-classes tách từ origin/main.
Trước khi làm: git merge origin/ui/m23-09-phone-shell (đã gồm 23.8; PR 23.8, 23.9 giữ chưa merge, mục 6).
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.42 Soát đợt 2**

~~~text
/model opus
/effort high
Làm WP 23.42 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-42-check-wave-2 tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.11 Học: Việc tiếp theo**

~~~text
/model opus
/effort high
Làm WP 23.11 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-11-home-next tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.12 Học: khối dưới, Đọc tiếp**

~~~text
/model opus
/effort high
Làm WP 23.12 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-12-home-blocks tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.17 WP thử Sonnet: Bộ thẻ S15, S16 (QĐ1)**

~~~text
/model sonnet
/effort xhigh
Làm WP 23.17 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-17-decks-trial tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.10 Vào app** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.10 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-10-auth tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.13 Hôm nay, Tiến độ, Chuỗi ngày** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.13 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-13-today-stats tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.15 Lớp của tôi, vào lớp bằng liên kết** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.15 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-15-my-class tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.16 Soát đợt 3 và QĐ2**

~~~text
/model opus
/effort high
Làm WP 23.16 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-16-check-wave-3 tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.19 Form bộ thẻ và thẻ** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.19 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-19-deck-card-forms tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.20 Nhập thẻ** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.20 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-20-import tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.21 Bộ thẻ mẫu, xem trước, tìm thẻ** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.21 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-21-curated-search tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.22 Khung phiên học** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.22 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-22-session-frame tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.23 Bốn game** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.23 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-23-games tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.24 Tự phát** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.24 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-24-autoplay tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.25 Soát đợt 4**

~~~text
/model opus
/effort high
Làm WP 23.25 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-25-check-wave-4 tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.26 Luyện thi: trang gốc, danh sách** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.26 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-26-exam-hub tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.27 Trang đề** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.27 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-27-exam-detail tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.28 Làm bài** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.28 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-28-exam-attempt tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.29 Kết quả, xem lại** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.29 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-29-exam-result tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.30 Truyện, trang truyện** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.30 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-30-stories tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.31 Đọc chương** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.31 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-31-story-reader tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.32 Soát đợt 5**

~~~text
/model opus
/effort high
Làm WP 23.32 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-32-check-wave-5 tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.33 Thông báo, trợ giúp, chat** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.33 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-33-inbox-help tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.34 Cài đặt: bốn nhóm** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.34 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-34-settings tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.35 Cài đặt học: sáu nhóm** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.35 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-35-settings-study tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.36 Giảng dạy: lớp** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.36 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-36-teach-classes tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.37 Giảng dạy: kết quả, đề của tôi** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.37 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-37-teach-results tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.38 Soạn đề** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.38 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-38-exam-authoring tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.39 Duyệt đề, thử đề** ◆

~~~text
/model sonnet
/effort xhigh
Làm WP 23.39 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-39-exam-review-trials tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.40 Soát đợt 6**

~~~text
/model opus
/effort high
Làm WP 23.40 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-40-check-wave-6 tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.41 Dọn dẹp, DESIGN.md**

~~~text
/model opus
/effort high
Làm WP 23.41 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-41-cleanup tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

**23.43 Soát cuối toàn site**

~~~text
/model opus
/effort high
Làm WP 23.43 trong docs/plans/client-site-redesign.md. Nhánh ui/m23-43-check-final tách từ origin/main.
Gói concept: docs/process/ui-exemplars/client/ (nếu chưa có trên main thì lấy từ nhánh design/client-screens).
Đúng phạm vi và tiêu chí chấp nhận của WP; quy tắc dựng màn theo PROMPT-client-screens.md; kiểm chứng theo mục 4.1 (KC-nhanh; không chạy pnpm gate), ghi SHA đã kiểm vào PR.
Xong thì cập nhật trạng thái WP trong docs/plans/wbs.md, push, mở PR (không draft), báo lại. Không merge.
~~~

## 8. WBS YAML

Không thêm capability mới (như M21), trừ khi chủ dự án yêu cầu. M23 chỉ đổi hình thức nên không task nào đổi trạng thái. WP nào đổi tên, dời hay xoá một file đang làm evidence thì sửa đường dẫn evidence trong cùng PR theo skill `wbs-update` và chạy KC-WBS. Danh sách dưới lấy ngày 2026-12-09 (task có evidence trỏ tới file giao diện còn tồn tại):

| File YAML | Task | File evidence | WP |
|---|---|---|---|
| `decks.yaml` | WBS-DECK-UI-008 | `app/shell/app-layout.tsx` | 23.8 |
| `decks.yaml` | WBS-DECK-UI-009, -010, -013, -014 | `features/cards/screens/search-screen.tsx` | 23.21 |
| `decks.yaml` | WBS-DECK-UI-019, -021, -022, -023 | `features/decks/screens/{create,edit}-deck-screen.tsx` | 23.19 |
| `cards.yaml` | WBS-CARD-UI-001, -014, -017, -020 | `features/cards/screens/card-editor-screen.tsx` | 23.19 |
| `cards.yaml` | WBS-CARD-UI-019, WBS-CARD-DATA-004, WBS-CARD-DOM-010 | `features/cards/ui/card-settings-section.tsx` | 23.35 |
| `language-pairs.yaml` | WBS-LANG-INT-002 | `features/decks/screens/create-deck-screen.tsx` | 23.19 |
| `audio.yaml` | WBS-AUDIO-UI-006, -008, -010 | `features/preferences/ui/speech-section.tsx` | 23.35 |
| `audio.yaml` | WBS-AUDIO-UI-013 | `app/shell/speech-problem-dialog.tsx` | 23.9 |
| `audio.yaml` | WBS-AUDIO-UI-029, -031, -033 | `features/autoplay/screens/auto-play-screen.tsx` | 23.24 |
| `education.yaml` | WBS-EDU-UI-001 | `app/shell/app-layout.tsx` | 23.8 |
| `education.yaml` | WBS-EDU-UI-002, -003, -005, -019 | `features/classes/screens/teaching-classes-screen.tsx`, `class-detail-screen.tsx`, `ui/class-detail-view.tsx`, `ui/my-class-view.tsx` | 23.36, 23.15 |
| `education.yaml` | WBS-EDU-UI-004 | `features/classes/ui/join-class-dialog.tsx` | 23.14 |
| `education.yaml` | WBS-EDU-UI-006, -018 | `features/classes/screens/my-class-screen.tsx`, `join-by-link-screen.tsx`, `features/exams/screens/exam-detail-screen.tsx` | 23.15, 23.27 |
| `education.yaml` | WBS-EDU-UI-007, -009 | `features/classes/screens/assignment-results-screen.tsx`, `my-exams-screen.tsx` | 23.37 |
| `education.yaml` | WBS-EDU-UI-008 | `features/exam-authoring/screens/exam-screen.tsx` | 23.38 |
| `notifications.yaml` | WBS-NTF-UI-001, -002, -003 | `features/notifications/screens/notifications-screen.tsx`, `app/shell/notification-bell.tsx`, `features/notifications/ui/notification-settings.tsx` | 23.33, 23.8, 23.34 |
| `srs.yaml` | WBS-SRS-UI-001 đến -008 | `features/review/ui/srs-settings-section.tsx` | 23.35 |
| `srs.yaml` | WBS-SRS-UI-010, WBS-SRS-INT-003 | `app/shell/section-pages.tsx`, `features/preferences/ui/reminder-settings-section.tsx`, `app/shell/app-layout.tsx`, `app/shell/review-reminders.tsx` | 23.34, 23.8 |
| `statistics.yaml` | WBS-STAT-UI-001, -002, -003, -007, -008, -009, WBS-STAT-INT-001 | `features/stats/screens/stats-screen.tsx`, `features/study/screens/today-screen.tsx`, `app/shell/app-layout.tsx` | 23.13, 23.8 |
| `study.yaml` | WBS-STUDY-UI-001, -002, -006, -009 đến -012, -021 đến -023, -025 đến -027, -030, -031 | `features/study/screens/learn-screen.tsx`, `features/review/screens/review-screen.tsx`, `features/study/screens/use-card-edit.tsx` | 23.22 |
| `study.yaml` | WBS-STUDY-UI-013, -014 | `features/study/screens/today-screen.tsx` | 23.13 |
| `study.yaml` | WBS-STUDY-UI-016, -018, -035, -039, -040, -042 đến -045 | `features/review/screens/review-screen.tsx`, `features/review/ui/srs-settings-section.tsx`, `features/study/ui/{game,study}-settings-section.tsx`, `features/preferences/ui/speech-section.tsx` | 23.22, 23.35 |
| `support-chat.yaml` | WBS-SUP-UI-001, WBS-SUP-BE-006 | `features/support/ui/support-chat-phone.tsx`, `support-push-offer.tsx` | 23.33 |
| `visual-meaning.yaml` | WBS-VIS-COM-001, WBS-VIS-UI-002 đến -005 | nhiều file trong `features/*/ui`, `shared/ui/visual-meaning.ts` | WP sửa file đó; 23.41 soát lại |

Ngoài M23: WBS-SUP-UI-002, -003 và WBS-EDU-UI-013 (màn của site quản trị). Có 38 task mà evidence chỉ trỏ tới file đã không còn (ví dụ `features/decks/screens/deck-list-screen.tsx`, `shared/ui/sb-*.tsx`); M23 không sửa chúng trừ khi WP thay đúng chức năng đó, và chủ dự án quyết định có mở việc dọn evidence riêng hay không.

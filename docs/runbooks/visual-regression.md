# Visual regression baseline và kiểm tra hình học (pha 1.1, F-14)

**Trạng thái:** đã triển khai trên nhánh `ccr-6618aec0-visual-baseline` (2026-11-12). Chỉ thêm hạ tầng kiểm thử; không sửa component, màn hình, token hay logic của app.

Tài liệu này là hướng dẫn dùng và là báo cáo của pha 1.1 trong audit kiến trúc UI 2026-11-12 (đã xoá, xem lịch sử git). Bối cảnh: phát hiện F-14 của audit đó.

## 1. Hệ thống gồm những gì

| Thành phần | File | Việc |
|---|---|---|
| Môi trường cố định | `apps/web/e2e/visual-env.ts` | Viewport, tỉ lệ điểm ảnh, locale, múi giờ, "bây giờ", ngưỡng màu, nơi được so ảnh. Một nguồn cho cả `playwright.config.ts` lẫn các spec |
| Hai project Playwright | `apps/web/playwright.config.ts` | `visual-mobile` (360×740) và `visual-desktop` (1280×800) chỉ chạy `e2e/visual-*.spec.ts`; `mobile` và `desktop` không chạy các spec đó |
| Bộ chạy màn hình | `apps/web/e2e/visual.ts` | `defineVisualScreens`: mở màn ở trạng thái cố định → chờ ổn định → so ảnh → đo hình học ở mọi độ rộng. Dữ liệu mẫu `seedLibrary` |
| Helper hình học | `apps/web/e2e/geometry.ts` | Dùng lại được cho mọi spec layout, không gắn với baseline |
| Spec màn hình | `visual-decks`, `visual-study`, `visual-settings`, `visual-stats`, `visual-exams`, `visual-admin` (`.spec.ts`) | 23 trạng thái màn (đếm lại 2026-11-14) |
| Tự kiểm helper | `e2e/visual-helpers.spec.ts` | Mỗi helper phải qua trên bố cục đúng và **đỏ** trên lỗi nó sinh ra để bắt |
| Ảnh baseline | `apps/web/e2e/__screenshots__/<project>/<tên>.png` | 48 ảnh, 2.6M (2026-11-13: thêm `admin-users`, `admin-exams`, `exam-hub`; 2026-11-14: thêm `stats`, `stats-year`, `streak`, cả ba có bản tối) |
| Chọn spec theo diff | `apps/web/e2e/affected.json`, `scripts/e2e-affected.test.mjs` | Feature → spec visual của nó; helper và ảnh → mọi spec visual |
| Lệnh | `pnpm e2e:visual` (root `package.json`) | Chạy riêng hai project visual |

Không có hệ thống test song song: cùng Playwright, cùng web server (bản build `VITE_E2E=1` + `vite preview`), cùng `openSignedIn`, `seedCatalogue`, các `mock*` và `exam-fixture.ts` sẵn có.

## 2. Viewport, theme, môi trường

| | `visual-mobile` | `visual-desktop` |
|---|---|---|
| Thiết bị giả lập | Pixel 7 (cảm ứng, `isMobile`) | Desktop Chrome |
| Ảnh baseline | 360×740 | 1280×800 |
| Đo hình học thêm (không chụp) | 320 px | 768 px |
| Theme sáng | 20 ảnh | 20 ảnh |
| Theme tối | 8 ảnh | không |
| Tỉ lệ điểm ảnh | 1 (`scale: 'css'`) | 1 |

Cố định cho mọi test visual:

- **Thời gian:** đồng hồ của trang đứng ở `2026-01-15T05:00:00Z` (`page.clock.setFixedTime`), nên thẻ "đến hạn" luôn đến hạn. Phải là một thời điểm trong quá khứ: phiên giả của `openSignedIn` hết hạn sau giờ thật một tiếng.
- **Locale và múi giờ của trình duyệt:** `vi-VN`, `Asia/Ho_Chi_Minh`. Giao diện tiếng Việt (mặc định của app).
- **Dữ liệu:** id, tên, thời điểm tạo và lần trả lời cuối đều viết sẵn; không có giá trị ngẫu nhiên nào hiện lên màn. Xáo thẻ tắt (`seedCatalogue`).
- **Mạng:** backend bị cắt như mọi spec có đăng nhập; không gọi ra ngoài.
- **Trạng thái đồng bộ:** trình duyệt báo **ngoại tuyến** (`navigator.onLine = false` qua init script). Lý do: khi backend bị cắt mà trình duyệt "có mạng", chip đồng bộ đổi qua lại giữa "Đang đồng bộ" và "Lỗi đồng bộ" theo từng lần thử lại và sau khoảng 24 giây hiện toast đề nghị tải lại. "Ngoại tuyến" là trạng thái thật của app và là trạng thái duy nhất không tự đổi. Hệ quả: mọi ảnh có chip đều ghi "Ngoại tuyến"; các trạng thái khác của chip chưa có ảnh (§9).
- **Font:** chỉ chụp khi `document.fonts.ready` đã xong, không còn font đang tải, và mọi font của app mà chữ đang hiện thật sự dùng đã ở trạng thái `loaded` (nếu không, test đỏ thay vì chụp bằng font dự phòng). Trước 2026-11-12 hàm này đòi cả Newsreader, nên một màn không có chữ serif (màn chọn game) không bao giờ ổn định.
- **Thứ tự xáo trộn:** game Đoán và Ghép đôi xáo đáp án bằng `Math.random`, được gọi xen với các lần gọi khác của app với số lần phụ thuộc thời điểm, nên seed `Math.random` không cho thứ tự ổn định (đã thử). Hai game này chưa có ảnh; muốn ghi ảnh thì phải cố định thứ tự ở tầng dữ liệu (một tuỳ chọn của bản build e2e), không ở tầng trình duyệt. Dữ liệu mẫu chỉ có chữ Latin và tiếng Việt, là những glyph có trong font app tự host; chữ Hàn hay Nhật sẽ được vẽ bằng font của máy.
- **Chuyển động:** `animations: 'disabled'`, `caret: 'hide'`; trước khi chụp chờ mọi animation hữu hạn kết thúc và hai khung hình. Không có `waitForTimeout` nào.
- **Trình duyệt:** Chromium của `@playwright/test` `1.63.0` (ghim chính xác trong `apps/web/package.json`).
- **So ảnh:** không cho phép pixel nào khác (`maxDiffPixels` mặc định 0), ngưỡng màu `0.02` thay cho mặc định `0.2` (lý do ở §8, đột biến 3). Không có `mask`.

**Nơi ảnh được so.** Ảnh baseline được ghi trên Linux bằng Chromium nói trên. `comparesScreenshots()` (`visual-env.ts`) chỉ bật so ảnh khi `process.platform === 'linux'` và không có biến `CI`; ở nơi khác các spec visual vẫn chạy đủ phần hình học và ghi chú vào báo cáo rằng ảnh không được so. `VISUAL_SCREENSHOTS=1` hoặc `=0` ghi đè. Lý do: chữ được vẽ khác nhau giữa các hệ điều hành, và runner CI của GitHub chưa được kiểm với bộ ảnh này (§9).

## 3. Màn hình trong baseline

Đối chiếu với router (`screen-inventory.md` §3): 16 route, 20 trạng thái (pha 1.3 thêm hai trạng thái chỉ đo hình học, cuối bảng; 4.8 thêm danh sách người dùng và đề thi của site quản trị, trang chính khu thi thử).

| # | Tên ảnh | Route | Trạng thái được ghi | Sáng 360 | Sáng 1280 | Tối 360 | Hình học 320/360/768/1280 |
|---:|---|---|---|:-:|:-:|:-:|:-:|
| 1 | `decks` | `/decks` | 4 bộ: có thẻ đến hạn (huy hiệu 2), rỗng với tên không dấu cách, còn thẻ mới, đã thuộc hết; khung tóm tắt 4 đoạn | ✓ | ✓ | ✓ | ✓ |
| 2 | `deck-detail` | `/decks/$deckId` | Bộ 5 thẻ mới: khung tóm tắt, chip lọc, **danh sách thẻ** (thẻ đầu có nghĩa dài 3 dòng) | ✓ | ✓ | | ✓ |
| 3 | `deck-menu` | `/decks/$deckId` | Menu "Quản lý bộ thẻ" đang mở: bottom sheet ở điện thoại, dropdown ở desktop | ✓ | ✓ | ✓ | ✓ |
| 4 | `deck-delete-confirm` | `/decks/$deckId` | Hộp thoại xác nhận xoá | ✓ | ✓ | ✓ | ✓ |
| 5 | `deck-new` | `/decks/new` | Form trống, hai ngôn ngữ đã chọn sẵn | ✓ | ✓ | ✓ | ✓ |
| 6 | `card-new` | `/decks/$deckId/cards/new` | Form trống, ô đầu đang focus (có vòng focus) | ✓ | ✓ | | ✓ |
| 7 | `home` | `/study` | Thẻ "Đến hạn ôn" + 4 ô | ✓ | ✓ | | ✓ |
| 8 | `today` | `/study/today` | 2 bộ: một bộ chỉ có ôn, một bộ chỉ có học mới (mỗi hàng một nút tắt) | ✓ | ✓ | | ✓ |
| 9 | `game-review` | `/decks/$deckId/learn` | Game Xem lại, thẻ đầu (có phiên âm và ví dụ), 0% | ✓ | ✓ | ✓ | ✓ |
| 10 | `settings` | `/settings` | Mục lục 7 nhóm | ✓ | ✓ | | ✓ |
| 11 | `settings-practice` | `/settings/practice` | Ô chọn gọn, checkbox, ô chọn đầy đủ | ✓ | ✓ | | ✓ |
| 12 | `settings-audio` | `/settings/audio` | Công tắc tắt và bật, ô chọn gọn, nút phụ | ✓ | ✓ | | ✓ |
| 13 | `exam-detail` | `/exams/$examId` | Đề chưa làm: tiêu đề hai dòng, nút chính, tab, trạng thái rỗng | ✓ | ✓ | | ✓ |
| 14 | `admin-dashboard` | `/admin` | Shell admin, 7 ô số liệu, 2 biểu đồ | ✓ | ✓ | | ✓ |
| 15 | `exam-attempt` | `/exams/attempts/$attemptId` | Câu 1 chưa trả lời | không chụp | không chụp | | ✓ |
| 16 | `deck-detail-unspaced-name` | `/decks/$deckId` | Bộ rỗng tên `korean_flashcards_TOPIK_II_100` (lỗi UI-9) | không chụp | không chụp | | ✓ |
| 17 | `deck-edit-unspaced-name` | `/decks/$deckId/edit` | Form sửa bộ có tên đó | không chụp | không chụp | | ✓ |

**Số ảnh:** 14 × 2 + 5 = **33**. `exam-attempt` chỉ được đo: câu hỏi của fixture là tiếng Hàn, vẽ bằng font của máy, nên ảnh sẽ phụ thuộc máy.

Ảnh chỉ chụp **màn hình đầu** (khung nhìn), không chụp cả trang: đó là phần người học thấy trước, và ảnh cả trang làm các thanh `fixed` nằm giữa ảnh. Phần dưới màn hình đầu vẫn nằm trong các phép đo hình học (§4).

Mọi ảnh đã được xem bằng mắt trước khi coi là baseline (bảng ghép 4 ảnh điện thoại hoặc 2 ảnh desktop mỗi tấm): không ảnh nào đang tải, trống, hay ở trạng thái lỗi; font của app đã vào; theme tối đúng là tối. Một lưu ý về trạng thái: ở `deck-delete-confirm` trên desktop trang phía sau hộp thoại đã cuộn xuống, vì mục "Xoá bộ thẻ" nằm dưới mép màn hình trong menu (mục V-1, §10).

> **Baseline kỹ thuật, không phải duyệt thẩm mỹ.** Ảnh ghi lại giao diện *đang có* để phát hiện thay đổi ngoài ý muốn. Chúng chứa cả những vấn đề đã biết (§10) và không có nghĩa là thiết kế trong ảnh đã được chấp nhận.

## 4. Helper hình học (`e2e/geometry.ts`)

| Helper | Khẳng định | Sai số mặc định |
|---|---|---|
| `expectWithinViewport(page, { root?, scrollers? })` | Không phần tử nhìn thấy nào vượt mép trái/phải của khung nhìn *đã cấu hình*; khung nhìn bố cục không bị nới; trang không cuộn ngang | 0,5 px |
| `expectRowHeightsEqual(locator)` | Các control của một hàng cao bằng nhau và cùng một đường tâm | 0,5 px |
| `expectEqualWidths(locator)` | Các phần tử rộng bằng nhau | 0,5 px |
| `expectAligned(locator \| locator[], cạnh)` | Thẳng hàng theo `left`, `right`, `top`, `bottom`, `centreX` hoặc `centreY` | 0,5 px |
| `expectCentred(trong, ngoài, { axis })` | Một phần tử nằm giữa phần tử khác | 0,5 px |
| `expectIconsCentred(nút)` | Icon nằm giữa nút icon | 0,5 px |
| `expectTextCentred(control)` | Chữ nhìn thấy nằm giữa chiều cao control (đo bằng `Range`) | 1,5 px (chữ Latin lệch đường tâm do đường chân chữ) |
| `expectEvenGaps(locator, trục)` | Khoảng cách giữa các mục liên tiếp bằng nhau | 0,5 px |
| `gapBetween(a, b, trục)` | Trả về khoảng cách để spec tự so | — |
| `boxesOf(locator)` | Hộp của từng phần tử kèm nhãn, cho thông báo lỗi | — |

Sai số là tham số tường minh của từng lời gọi (`{ tolerance }`); nâng nó lên phải kèm lý do viết cạnh lời gọi.

**`expectWithinViewport` phân biệt gì.**

- So từng phần tử với độ rộng khung nhìn đã đặt, không với `scrollWidth` (không thấy phần bị cắt trong phần tử cha có `overflow: hidden`) và không với `innerWidth` (trên điện thoại Chrome nới khung nhìn rồi vẽ trang nhỏ lại, nên `innerWidth` lớn theo).
- **Bỏ qua** vì không phải lỗi: phần tử không được vẽ (không có hộp, `display: none`, `visibility: hidden`, nằm trong `[hidden]`/`[inert]`); chữ chỉ dành cho trình đọc màn hình (bị cắt hết bằng `clip-path`/`clip` hoặc còn 1 px); mọi thứ nằm *trong* một vùng cuộn ngang có chủ đích.
- **Vùng cuộn ngang có chủ đích** phải được khai báo: mặc định là `[data-slot="tabs-list"]` và `[data-slot="carousel-content"]`; màn nào có thêm (ví dụ bảng rộng) truyền `scrollers`. Một vùng `overflow-x: auto` không được khai báo mà có nội dung tràn vẫn bị báo, vì đó chính là dạng lỗi "thanh trên bị cắt" (REVIEW UI-2).
- **Phần tử `fixed`/`sticky`, lớp phủ và portal** được đo như mọi phần tử khác (gốc mặc định là `body`).

**Khi nào dùng.** Các helper khẳng định *quan hệ bố cục có chủ đích* của một màn (hàng nút trả lời, cột nút của danh sách, mép của các khối cùng cột). Chúng không phải luật chung "mọi nút phải bằng nhau": mỗi lời gọi nằm trong spec của màn, kèm một dòng nói vì sao quan hệ đó phải đúng.

**Tự kiểm.** `visual-helpers.spec.ts` dựng trang nhỏ bằng `page.setContent` và kiểm 9 ca: mỗi helper qua trên bố cục đúng và đỏ trên lỗi tương ứng (nút thấp hơn 8 px, khối thụt 2 px, icon lệch 3 px, chữ lệch 6 px, một khoảng cách lớn hơn 4 px, nội dung bị cắt trong `overflow: hidden`, vùng cuộn chưa khai báo, nút `fixed` thò ra mép), và không báo nhầm sáu trường hợp tràn có chủ đích hoặc không nhìn thấy.

### Kết quả đo trên app hiện tại

Tất cả 15 trạng thái màn, ở cả 320, 360, 768 và 1280 px:

| Kiểm tra | Kết quả |
|---|---|
| Không phần tử nào vượt mép màn hình; khung nhìn không bị nới; không cuộn ngang | Đạt ở 60/60 lượt đo (15 trạng thái × 4 độ rộng) |
| Hàng nút cao bằng nhau: chip lọc (bộ thẻ, thẻ), nút thanh trên, hai nút của hàng "Hôm nay", nút hộp thoại (≥ 768), tab của đề thi, "Trước/Kiểm tra" của bài thi | Đạt |
| Cột thẳng hàng: khung tóm tắt với thẻ bộ (trái, phải); nút học và nút "⋯" của thẻ bộ (phải); nút đọc to và nút loại khỏi ôn tập của hàng thẻ (tâm); nút "Học mới" và "Ôn tập" của "Hôm nay" qua các hàng; ô chọn và công tắc cài đặt (phải) | Đạt |
| Rộng bằng nhau: nút học của thẻ bộ, mục menu, nút hộp thoại xếp dọc, ô của trang chủ, mục cài đặt, hai mặt của form thẻ, đáp án bài thi | Đạt |
| Icon giữa nút: thanh trên game, hàng thẻ, thanh trên bài thi | Đạt |
| Màn học cao đúng một màn hình (không cuộn) | Đạt |
| Form tạo bộ: một cột dưới 768, hai cột từ 768, ô chọn cao bằng ô nhập | Đạt |

Lần chạy đầu tiên có hai kỳ vọng sai của chính spec (form tạo bộ và form thẻ là hai cột ở desktop, không phải một) và một dương tính giả của helper (liên kết "Bỏ qua" chỉ dành cho trình đọc màn hình); cả ba đã được sửa ở phía test. Không có lỗi hình học nào của app được che đi.

## 5. Ánh xạ shared component → màn kiểm thử

"Thấy trong ảnh" nghĩa là component được vẽ trong trạng thái đã ghi (đã đối chiếu bằng cách xem ảnh), không chỉ là có đường import. Cột cuối là thứ bảo vệ nó khi ảnh không đủ.

| Shared component (số file dùng) | Thấy trong ảnh của | Đo hình học ở | Ghi chú |
|---|---|---|---|
| `Button` (86) | 12/14 màn có ảnh. `default`: decks, deck-detail, home, card-new, exam-detail, deck-new (desktop). `secondary`: delete-confirm, settings-audio, today. `ghost` + `icon`: mọi thanh trên. `destructive`: delete-confirm. `outline`: decks (desktop). Cỡ `sm`: decks, game. Cỡ `xl`: game | chiều cao hàng, độ rộng, tâm icon | Chưa có ảnh: `variant="link"`, cỡ `lg` và `icon-sm`, trạng thái hover/focus/loading |
| `Input`, `Textarea`, `Label` (26 / 9 / 14) | deck-new, card-new | cột, độ rộng, chiều cao so với select | Trạng thái lỗi (`aria-invalid`) chưa có ảnh |
| `Select` (30) | Trigger đầy đủ: deck-new, settings-practice. Trigger gọn (`SbInlineSelectTrigger`): settings-practice, settings-audio, decks, deck-detail | mép phải | Danh sách đang mở (`SelectContent`) chưa có ảnh |
| `Card` (pha 1.4: 13 chỗ) | settings-practice, settings-audio (`size="lg"`, có và không tiêu đề), admin-dashboard (ô số liệu) | mép phải của control trong thẻ | Các nhóm cài đặt khác và Thống kê không có ảnh |
| `Checkbox`, `Switch` (10 / 7) | settings-practice; settings-audio (tắt và bật) | mép trái, mép phải | |
| `Dialog` (21) | deck-delete-confirm (sáng, tối) | nút | Hộp thoại form (admin) chưa có ảnh |
| `Sheet`, `DropdownMenu` | deck-menu: sheet ở 360, dropdown ở 1280 (sáng, tối ở 360) | mục menu | |
| `Tabs` (3) | exam-detail | chiều cao tab | |
| `SbAppShell`, `SbBottomNav`, `SbSideNav` | Mọi ảnh: thanh dưới 4 ô (learner) và 5 ô có "Thêm" (admin) ở 360; sidebar phẳng và sidebar chia nhóm ở 1280; chế độ immersive ở game | tràn mép ở 4 độ rộng (768 = điểm đổi sang sidebar) | |
| `SbPageHeader` (36) | 10 màn: tiêu đề + chip + menu (decks); có nút quay lại + mô tả (deck-new, card-new, exam-detail); tiêu đề hai dòng (settings-audio, exam-detail); `actions` (exam-detail); mô tả dài (admin) | chiều cao nút thanh trên | Khe `descriptionAction` chưa có ảnh |
| `SbSyncStatusIndicator` | decks, home, settings (360); mọi màn learner (1280, đáy sidebar) | — | Chỉ trạng thái "Ngoại tuyến" |
| `SbSettingRow`, `SbInlineSelectTrigger` (8 / 9) | settings-practice, settings-audio | mép phải | |
| `SbFormField` (25) | deck-new, card-new | cột | Gợi ý có ảnh; lỗi chưa |
| `SbActionMenu` (16) | deck-menu | mục menu | |
| `SbConfirmDialog` (19) | deck-delete-confirm | nút | |
| `SbStudyGameShell`, `SbStudyProgress`, `SbStudyPanels`, `SbStudyPanel`, `SbStudyFace`, `SbCardWord`, `SbSpeakButton` | game-review (sáng 360/1280, tối 360) | icon, nút "Tiếp", chiều cao màn | Chỉ game Xem lại; bốn game còn lại và Tự phát chưa có ảnh |
| `SbDeckCard` | decks (4 biến thể thẻ) | cột, nút | Chế độ chọn nhiều chưa có ảnh |
| `SbDeckStudyRow` | today | cột, hàng | |
| `SbEmptyState` (22) | exam-detail | — | |
| `SbDayBarChart` | admin-dashboard | mép | |
| `theme.css` (token, font, dark) | Mọi ảnh; riêng `.dark` ở 5 ảnh tối | — | |
| `cn()` (`shared/lib/utils.ts`) | Mọi ảnh (mọi class của primitive đi qua nó) | — | |

**Shared component chưa có màn nào trong baseline:** `SbSectionHeader`, `SbSelectionBar`, `SbSessionResumeBanner`, `SbSessionResumeDialog`, `SbSplitCard`, `SbCardBadge`, `Popover`, `Slider`, `Toast`, `Skeleton` (trạng thái đang tải), và bốn widget không có consumer (F-09).

**Hệ thống biết phải chạy gì khi một shared component đổi** (không dựa vào việc spec có import component hay không):

| Thay đổi | `pnpm e2e:affected` chạy | Căn cứ trong `affected.json` |
|---|---|---|
| `src/shared/**` (primitive, `Sb*`, `theme.css`, `cn()`), `src/index.css`, `app/shell/**`, `app/layout/**`, `app/providers/**`, layout route, `playwright.config.ts` | **Cả bộ e2e**, gồm mọi spec visual ở hai project | `runAll` (có sẵn) |
| `features/decks`, `cards`, `catalogue`, `languages` | spec của feature + `visual-decks` (catalogue thêm `visual-study`) | `features` |
| `features/study`, `srs`, `review`, `home`, `stats` | + `visual-study` (study và review thêm `visual-settings`) | `features` |
| `features/settings`, `preferences`, `autoplay`, `audio` | + `visual-settings` | `features` |
| `features/exams`, `e2e/exam-fixture.ts` | + `visual-exams` | `features`, `paths` |
| `features/admin` | + `visual-admin` | `features` |
| `e2e/visual.ts`, `visual-env.ts`, `geometry.ts`, ảnh trong `e2e/__screenshots__/` | mọi spec `visual-*` và chỉ chúng | `paths` → feature `visual` |
| `features/auth`, `curated`, `import` | không spec visual nào (chưa có màn trong baseline) | — |

Các luật này có test: `scripts/e2e-affected.test.mjs`, ca "the visual baseline follows the screens it records, its helpers and its images" (chạy bằng `pnpm test:scripts`).

## 6. Chạy cục bộ

Component của `components/ui`, vật thể của `shared/ui` và khung app hiện trên trang `/dev` (chỉ có trong `pnpm dev` và bản build `VITE_E2E=1`; WP 24.1, shadcn-rules SC44): `node scripts/showcase-coverage.mjs` (trong `pnpm lint` của apps/web) báo component chưa có mặt trên `/dev`; ảnh 360 và 1440, sáng và tối chụp bằng script Playwright ngắn, đo tràn ngang bằng khung không bật `isMobile`. Workbench của giao diện trước M24 (`workbench-check`, `workbench-select`, `/dev/frame`) đã bỏ ở M24 (ADR 0006).

```bash
# Chỉ bộ visual (hai project, 15 trạng thái + tự kiểm helper), khoảng 50 giây trên máy 4 nhân:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e:visual

# Một spec, một màn (cả hai project):
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e:visual visual-decks -g "deck-detail"

# Chỉ một project: gọi Playwright trực tiếp
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm --filter @memox/web exec playwright test visual-decks --project=visual-mobile

# Theo diff, như gate (visual được chọn cùng các spec khác):
pnpm e2e:affected --list
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm gate

# Đang lặp trên một spec và muốn dùng lại bản build + preview đang chạy:
E2E_REUSE_SERVER=1 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e:visual visual-settings

# Chỉ hình học, bỏ so ảnh (máy không phải Linux thì mặc định đã thế):
VISUAL_SCREENSHOTS=0 pnpm e2e:visual
```

Web server của Playwright luôn build mới (`pnpm build`, khoảng 10 giây khi đã có cache), nên ảnh luôn được so với mã hiện tại.

**Ba tầng kiểm**

| Tầng | Khi nào | Chạy gì |
|---|---|---|
| Phản hồi nhanh | Đang sửa một feature | `pnpm e2e:affected`: spec của feature, trong đó có spec visual của các màn thuộc feature đó (hình học + ảnh). Hoặc `pnpm e2e:visual <spec>` |
| Hồi quy UI đầy đủ | Đổi `theme.css`, token, primitive, `Sb*`, `cn()`, shell, layout | Tự động: các đường dẫn đó nằm trong `runAll`, nên `e2e:affected` và `pnpm gate` chạy cả bộ, gồm toàn bộ baseline |
| Accessibility | Như trước | Các spec `a11y-*` (axe) không đổi; ảnh và axe kiểm hai thứ khác nhau và không thay nhau |

## 7. Khi ảnh khác baseline

Ảnh khác baseline **không tự động là lỗi**, và cũng không tự động là thứ được phép cập nhật. Phân biệt hai trường hợp:

- **Hồi quy ngoài ý muốn:** màn đổi mà yêu cầu không nói tới màn đó. Sửa mã, không sửa ảnh.
- **Cải tiến có chủ đích:** màn đổi đúng như yêu cầu (thiết kế lại, đổi token, sửa lỗi hiển thị). Ảnh mới thay ảnh cũ, sau khi đã xem.

### Quy trình review

1. **Đọc danh sách test đỏ trước.** Màn nào đỏ? Có màn nào nằm ngoài phạm vi yêu cầu không? Một thay đổi ở `Button` làm đỏ 15 ảnh là đúng; một thay đổi ở form tạo bộ làm đỏ trang cài đặt là dấu hiệu rò rỉ.
2. **Mở ảnh diff, không đoán.** Với mỗi test đỏ, Playwright ghi vào `apps/web/test-results/<test>/` ba file: `<tên>-expected.png`, `<tên>-actual.png`, `<tên>-diff.png` (pixel khác tô đỏ). Xem cả ba. Ví dụ ảnh diff khi nới đệm của `Button` 4 px: `evidence/visual-mutation-button-padding-diff.png` (chỉ nút "Ôn ngay" đổi).
3. **Với mỗi vùng khác, trả lời:** thay đổi này có được yêu cầu không, và có đúng như định làm không. Vùng nào không trả lời được "có" thì là hồi quy.
4. **Lỗi hình học đi kèm** (test đỏ ở bước `geometry at …px`) được xử lý trước ảnh: thông báo nêu phần tử và số đo. Không nới sai số để qua.
5. **Ghi lại** trong mô tả thay đổi: ảnh nào đổi, vì sao, và ảnh nào đáng lẽ không đổi mà vẫn đổi (nếu có, kèm cách đã xử lý).

### Bấm vào menu khi nó đã mở xong (2026-11-14)

`deck-delete-confirm` (visual-desktop) từng lệch khoảng 2 trong 30 lần chạy: trang phía sau hộp thoại cuộn 172 px thay vì 190 px. Hai nguyên nhân, đã sửa cả hai:

1. **App:** menu ⋮ của trang bộ thẻ cao 914 px trên màn 800 px và không giới hạn chiều cao, nên chạy qua đáy màn; muốn bấm mục cuối, trình duyệt phải cuộn cả trang. `DropdownMenuContent` nay cao tối đa `--available-height` và tự cuộn bên trong.
2. **Test:** `ready` bấm mục menu khi menu còn đang nở ra (zoom 95 % → 100 %), nên vị trí mục khác nhau giữa các lần, kéo theo lượng cuộn khác nhau và có lần bấm hụt. Màn đó nay chờ hiệu ứng mở chạy xong (`menuOpened` trong `visual-decks.spec.ts`).

Đo lại: trước 28/30 lần qua; sau 30/30, và cả bộ visual chạy 5 lần song song 4 luồng qua 320/320. Màn mới mở menu rồi bấm một mục thì chờ như vậy trước khi bấm.

### Cập nhật baseline an toàn

1. Chỉ cập nhật sau khi đã qua năm bước trên và thay đổi là có chủ đích.
2. Cập nhật **đúng những ảnh đã review**, không cập nhật cả bộ:

   ```bash
   PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e:visual visual-decks -g "deck-new" --update-snapshots
   ```

   `--update-snapshots` không kèm bộ lọc sẽ ghi đè mọi ảnh đang khác, kể cả ảnh của một hồi quy chưa ai nhìn.
3. Chạy lại `pnpm e2e:visual` không có cờ cập nhật: phải xanh.
4. `git status apps/web/e2e/__screenshots__` chỉ được liệt kê những ảnh đã định đổi. `git diff --stat` cho thấy ngay nếu có ảnh ngoài dự kiến.
5. Commit ảnh **cùng** thay đổi mã gây ra nó, và nói trong commit ảnh nào đổi vì gì. Người review xem ảnh trước/sau ngay trong diff của nhánh.
6. Chỉ cập nhật trong môi trường ghi baseline (Linux, Chromium của Playwright đã ghim). Ảnh ghi ở máy khác sẽ lệch với mọi lần chạy sau.
7. Nâng phiên bản `@playwright/test` (đổi Chromium) là một thay đổi riêng: chạy bộ visual trước và sau, và nếu ảnh đổi vì cách vẽ chữ thì cập nhật cả bộ trong đúng commit nâng phiên bản đó, không lẫn với thay đổi giao diện.

### Thêm một màn vào baseline

Thêm một mục vào mảng của `defineVisualScreens` trong spec của khu vực (`name`, `path`, `library`/`mocks`, `ready`, `geometry`). `ready` phải chờ một phần tử chứng minh trạng thái đã tới; lần khảo sát cho thấy "hết skeleton" chưa đủ (trang bộ thẻ và form tạo bộ có lúc trống mà không có skeleton). Ghi ảnh bằng lệnh ở bước 2, **xem ảnh**, rồi commit. Spec mới thì thêm vào `affected.json` dưới feature của nó.

### Không làm

- Không thêm `mask`, không nâng `threshold` hay `maxDiffPixels`, không bỏ một assertion hình học để test xanh.
- Không sửa mã app chỉ để ảnh ổn định. Nếu một màn không ổn định được bằng fixture, ghi nó vào §9.
- Không coi ảnh baseline là thiết kế đã duyệt (§3).

## 8. Độ tin cậy

Máy chạy: container Linux 4 nhân, Chromium của Playwright 1.63.0, 4 worker.

**Chạy liên tiếp (cấu hình cuối, không cập nhật ảnh)**

| Lần | Kết quả | Thời gian |
|---|---|---|
| 1 | 44 đạt, 14 bỏ qua, 0 hỏng | 51 s |
| 2 | 44 đạt, 14 bỏ qua, 0 hỏng | 48 s |
| 3 | 44 đạt, 14 bỏ qua, 0 hỏng | 49 s |

44 = 15 trạng thái × 2 project + 5 ảnh tối + 9 ca tự kiểm helper. 14 bỏ qua = 5 ảnh tối và 9 ca tự kiểm trên project desktop (chỉ chạy ở project điện thoại).

**Chạy lặp để tìm chập chờn.** `--repeat-each=6` hai lượt: 264/264 và 264/264 test đạt. Sáu lần chạy riêng lẻ nữa: 6/6 xanh.

**Một lần đỏ chưa giải thích được.** Trong lần chạy đầu tiên ngay sau khi siết ngưỡng màu, 1/44 test đỏ; log của lần đó không được giữ nên không biết là test nào. Không tái hiện được trong 6 lần chạy và 528 lượt test lặp ngay sau đó. Sau lần đỏ ấy, phần đo hình học được bọc bằng `expect(...).toPass({ timeout: 3000 })` (đo lại trong lúc bố cục còn đang ổn định sau khi tải hoặc đổi độ rộng, và vẫn đỏ nếu lỗi còn đó khi hết thời gian; đột biến 2 xác nhận điều này). Không bật `retries`. Đây là rủi ro còn lại (§11): nếu gặp lại, giữ thư mục `test-results/` của lần đó để xác định nguyên nhân.

**Sau pha 1.3:** bộ visual có 48 test (thêm hai trạng thái chỉ đo hình học × 2 project); ba lần chạy liên tiếp 48/48, ảnh không đổi.

**Gate đầy đủ.** `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm gate` trên cây làm việc cuối (đổi `playwright.config.ts` và `package.json` nên gate chạy toàn bộ): typecheck và lint sạch; unit 224 file, 1.905 test đạt (thêm 119 test của `supabase/functions`); e2e cả bộ 202 test: **180 đạt, 22 bỏ qua, 0 hỏng, 0 chập chờn** trong 4,6 phút, trong đó 44 test visual và 18 test axe (`a11y-*`) đều đạt. Tổng thời gian gate 351 giây. Bộ visual chạy riêng mất khoảng 50 giây; đây là lần chạy xanh thứ tư của nó, lần này dưới tải của cả bộ e2e.

**Đột biến có kiểm soát.** Mỗi đột biến sửa tạm một dòng mã app, build lại, chạy bộ visual, rồi `git checkout` file đó. Sau cùng `git diff --stat -- apps/web/src` rỗng và bộ visual xanh lại. Không đột biến nào được commit.

| # | Đột biến | Kỳ vọng | Kết quả |
|---|---|---|---|
| 1 | `Button` cỡ mặc định: `px-5` → `px-6` (`shared/ui/primitives/button.tsx`) | Ảnh của các màn có nút cỡ mặc định trong khung nhìn đỏ; màn khác xanh | **15 ảnh đỏ**, 29 test xanh. Đỏ đúng ở: decks, deck-detail, delete-confirm, card-new, settings-audio (cả hai project), 2 ảnh tối tương ứng, và ở desktop thêm deck-new, exam-detail, admin-dashboard (nút của chúng nằm dưới màn hình đầu hoặc trải hết chiều ngang ở điện thoại). Trên ảnh `decks` 360 px: 490 pixel khác (0,18% ảnh) |
| 2 | Nút "Ôn tập" của `SbDeckStudyRow` thêm `h-10`, chạy với `VISUAL_SCREENSHOTS=0` (chỉ hình học) | `expectRowHeightsEqual` của `today` đỏ | **2 test đỏ** (today ở cả hai project): `heights differ: button "Học mới · 0": 48 \| button "Ôn tập · 2": 44`; 42 test xanh. (Nút ra 44 px chứ không phải 40 vì `min-h-touch` của `Button` là chiều cao tối thiểu và vẫn áp) |
| 3 | Token của theme tối: `.dark { --card: #222326 → #2c2d31 }` (`theme.css`) | Chỉ 5 ảnh tối đỏ | Với ngưỡng màu mặc định `0.2`: **không ảnh nào đỏ**. Sau khi đặt ngưỡng `0.02`: **đúng 5 ảnh tối đỏ**, 39 test xanh |

Hai điều rút ra và đã đưa vào cấu hình:

- **Ngưỡng màu mặc định của Playwright quá rộng cho việc bảo vệ token.** Nó bỏ qua một bề mặt đổi 10/255 mức sáng. Ngưỡng `0.02` bắt được khoảng 5 mức; với fixture tất định, ngưỡng chặt không gây chập chờn trong các lần chạy ở trên.
- **Một hồi quy cục bộ chỉ đổi dưới 0,2% số pixel.** Vì vậy không thể cho phép "tỉ lệ pixel khác" nào: `maxDiffPixelRatio` 1% sẽ nuốt mất đột biến 1.

## 9. Vùng chưa có coverage

**Màn và trạng thái chưa có ảnh**

- Cả khu đăng nhập (4 màn), Thống kê, Tìm thẻ, Nhập thẻ, Bộ thẻ mẫu (2 màn), sửa bộ, sửa thẻ, trang bộ có bộ con.
- Học: bốn game còn lại (Ghép đôi, Đoán, Nhớ lại, Điền), vòng Ôn tập, màn chọn game, màn kết thúc phiên, Tự phát.
- Thi thử: hub, danh sách đề, lịch sử, kết quả, xem lại; màn làm bài chỉ có hình học.
- Admin: mọi màn trừ Tổng quan (18 route), kể cả các hộp thoại form.
- Cài đặt: các nhóm Học mới, Ôn tập, Quản lý thẻ, Giao diện, Tài khoản.
- Trạng thái: đang tải (skeleton), lỗi, rỗng (trừ đề thi chưa làm), form có lỗi, chế độ chọn nhiều, select đang mở, toast, hover, focus bằng bàn phím (trừ ô đầu của form thẻ).
- Chip đồng bộ ở các trạng thái khác "Ngoại tuyến".
- Phần dưới màn hình đầu của các trang dài (chỉ có hình học).

**Môi trường chưa có ảnh**

- Theme tối: chỉ 5 trạng thái, chỉ ở 360 px.
- 320 px và 768 px: chỉ hình học.
- Giao diện tiếng Anh; chữ không phải Latin (Hàn, Nhật, Ả Rập/RTL); cỡ chữ thẻ khác mặc định.
- Tỉ lệ điểm ảnh 2 và 3 (ảnh ghi ở 1).

**Chưa kiểm chứng**

- **Runner CI của GitHub** chưa chạy bộ ảnh này: so ảnh mặc định tắt khi có biến `CI`. Muốn bật, chạy thử một lần với `VISUAL_SCREENSHOTS=1` trong workflow, xem có lệch do font không, rồi mới quyết định.
- **Máy không phải Linux** (macOS, Windows): chỉ chạy hình học.
- Bộ ảnh chưa được chạy trên một container hay máy Linux khác với máy đã ghi nó.

## 10. Vấn đề giao diện có sẵn thấy khi review ảnh

Không sửa trong đợt này; ảnh baseline đang chứa chúng. Khi sửa, ảnh tương ứng sẽ đổi và được cập nhật theo §7.

| Mã | Vấn đề | Thấy ở | Trạng thái |
|---|---|---|---|
| **V-1 (mới)** | Menu "Quản lý bộ thẻ" dạng dropdown cao hơn màn hình 800 px: mục cuối bị cắt ở mép dưới, phải cuộn trang mới bấm được "Xoá bộ thẻ". `DropdownMenuContent` (`shared/ui/primitives/dropdown-menu.tsx:23-26`) không có chiều cao tối đa hay cuộn trong | `visual-desktop/deck-menu.png`, `deck-delete-confirm.png` | Mới ghi nhận. Đề xuất xử lý riêng: `max-h-(--available-height) overflow-y-auto` cho popup |
| F-10 | Nhãn hàng cài đặt xuống hai dòng cạnh ô chọn rộng cố định | `visual-mobile/settings-practice.png` | Đã có trong audit (đã xoá) |
| F-07 | Thanh tiến độ game 240 px không thẳng mép ô thẻ | `game-review.png` (cả hai project) | Đã có |
| F-02 | Cột nội dung lệch giữa `/decks` (960 px) và `/decks/$deckId` (768 px); nút "Ôn tập" của trang chủ trải hết 930 px | `visual-desktop/decks.png`, `deck-detail.png`, `home.png` | Đã có |
| REVIEW UI-5 | Chữ trên bìa bộ thẻ ngắt giữa từ ("negotiat / e", "research / er"); tên bộ dài bị cắt sớm ở 360 px | `decks.png` | Đã có trong `docs/archive/2026-11-11-ui-review.md` |
| REVIEW UI-17 | Thanh dưới của admin ngắt "Người dùng" thành hai dòng | `visual-mobile/admin-dashboard.png` | Đã có |

## 11. Rủi ro còn lại

| Rủi ro | Mức | Giảm thiểu |
|---|---|---|
| Một lần đỏ không tái hiện được (§8) | Thấp, chưa rõ nguyên nhân | Giữ `test-results/` nếu gặp lại; không bật `retries` để không che |
| Ảnh phụ thuộc môi trường ghi (font, phiên bản Chromium) | Trung bình | So ảnh chỉ bật ở nơi đã ghi; Playwright ghim chính xác; quy tắc 6 và 7 ở §7 |
| Ảnh chỉ có màn hình đầu: thay đổi dưới đó chỉ được hình học bắt | Trung bình | Thêm trạng thái đã cuộn cho màn cần, khi có nhu cầu |
| Agent cập nhật ảnh hàng loạt để qua gate | Trung bình | Quy trình §7; thông báo lỗi của test trỏ tới tài liệu này; ảnh nằm trong diff của nhánh nên người review thấy |
| Baseline thành rào cản thiết kế lại | Thấp | §7 nói rõ ảnh khác không phải lỗi khi thay đổi có chủ đích; ảnh không phải thiết kế đã duyệt |
| Thời gian gate tăng | Thấp | Khoảng 50 giây cho cả bộ visual; chỉ chạy khi diff chạm màn liên quan hoặc mã dùng chung |
| Coverage còn hẹp (23 trạng thái trên 50 màn; 15 lúc viết) | Trung bình | Danh sách §9; thêm màn theo từng bước của `migration-plan.md` trước khi sửa vùng đó |

## 12. Đề xuất cho `AGENTS.md` (chưa sửa)

Thêm vào mục "Lệnh" hoặc "Quy ước → Test", sau khi chủ dự án đồng ý:

> **Visual baseline:** `e2e/visual-*.spec.ts` so ảnh 23 trạng thái màn ở 360 và 1280 px (8 ảnh theme tối) và đo hình học ở 320/360/768/1280 px, trong hai project `visual-mobile`, `visual-desktop`. Chạy riêng: `pnpm e2e:visual`. Ảnh khác baseline: mở `test-results/**/*-diff.png` trước, chỉ cập nhật ảnh của thay đổi có chủ đích và chỉ đúng ảnh đó (`pnpm e2e:visual <spec> -g "<tên>" --update-snapshots`); không thêm mask, không nới ngưỡng. Hướng dẫn: `docs/runbooks/visual-regression.md`.

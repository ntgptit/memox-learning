# Game Review (Học mới): đối chiếu với APK Lexilize

Trạng thái: **ĐẶC TẢ ĐÃ CHỐT** (SA/BA, 2026-11-17). Chủ dự án đã trả lời mọi câu Q-A1..Q-A4, Q-B1..Q-B6 và QĐ1..QĐ4 (`review-improvements.md` §3) (2026-11-17); AC và phân việc của QĐ1..QĐ4 ở §13, cảnh báo đa tab ở [`session-multitab.md`](session-multitab.md). Phân việc giao ngay: §10. Chưa có code theo đặc tả này. Luật tóm tắt ở `docs/product/business-rules.md` §3.1; file này giữ chi tiết, nguồn và việc cần làm.

Quyết định của chủ dự án (2026-11-17): Review làm **giống APK hoàn toàn**, "từ các action nhỏ nhất cho đến nghiệp vụ và cách hiển thị màn hình". Quyết định này huỷ mọi lựa chọn **S** trước đó của màn: Q2 (trang "Tiếp: <game kế>"), Q3 (lần đầu theo tài khoản), Q4 (tay lắc 3 vòng), Q6 (giữ đủ `queue` khi mở lại), nút Tiếp (chốt 2026-11-08), phím ←/→, lăn chuột, đọc tự động mặc định tắt. Chỗ nào web không làm y hệt được thì ghi **BẮT BUỘC LỆCH**, kèm cách làm gần nhất. Khung màn chung cho cả 5 game ở §12.

Nguồn đọc: `apk/lexilize/reconstruction/feature-packets/FEAT-GAME-REVIEWIT/*`, `FEAT-GAME-SESSION/rules.yaml`, `FEAT-WINDOW-SELECTION`, mã dịch ngược `analysis-rerun/supplementary/jadx-src` và `jadx-full/resources/res` (bị `.rgignore` loại, tìm bằng `rg --no-ignore-dot`). Cột "Đã kiểm" = ✅ khi đã đọc nguồn gốc.

## 1. Kiểm kê hành động (ReviewIt trong màn Learn, `GameActivity`)

| # | Điều kiện / hành động | Hệ quả nhìn thấy | Ghi dữ liệu | Nguồn | Đã kiểm |
|---|---|---|---|---|---|
| A1 | Game Review được kích hoạt (bậc LEARN_IT của chuỗi game) | Tiêu đề toolbar = tên game ("Review It", chuỗi `game_reviewit_title`). Pager dựng N trang thẻ + 1 trang kết thúc, mở ở `lastIndex` (= 0 khi vừa dựng). | Xoá tập "đã tính" của vòng (`viewit_words`) | GameActivity.selectGame; ReviewItPresenter.prepareRound:53–61; ReviewItView.update:274–297; BR-REVW-001/003 | ✅ |
| A2 | Tập thẻ của game | Thẻ trong cửa sổ đang ở hộp 0 và chưa qua game nào (`latest == null`), giữ thứ tự cửa sổ. Còn dưới 5 thẻ mà cửa sổ có ≥ 5 thẻ thì **nối thêm vào cuối** thẻ NORMAL của cửa sổ cho đủ 5; cắt bớt nếu vượt cỡ cửa sổ. Bật `random_words` thì xáo trộn mỗi lần kích hoạt. | — | GameBasePresenter.makeCurrentWordSet; BR-WSEL-010, BR-WSEL-011 | ✅ |
| A3 | Lần đầu mở game Review **trên thiết bị** (`FirstRunForGame_LEARN_IT`; host không phải Player) | Hộp thoại toàn màn hình, nền `?attr/stroke.neutral.weak`. Ở giữa là biểu tượng `ic_swipe_new` 100×100 dp tô `?attr/colorText`, dịch ngang −10 % → +10 % chiều rộng của chính nó, 500 ms, tuyến tính, lặp vô hạn, đảo chiều. **Không có chữ.** Chạm bất kỳ đâu thì đóng, lần chạm đó không đi xuống game. | Cờ lần đầu ghi **trước** khi hiện | ReviewItView.onPostActivate:222–234, showTutorialDialog:252–269; `layout/dialog_tutorial_for_review_it.xml`; `anim/swipe_animation.xml`; BR-GSES-027(b) | ✅ |
| A4 | Không phải lần đầu, gợi ý giọng TTS chưa hiện | Coach mark "giọng TTS" (FEAT-APP-HINTS) | Cờ `SHOW_TTS_VOICES_HINT` | onPostActivate; BR-GSES-027(a) | ✅ (ngoài phạm vi, xem Q-B3) |
| A5 | Một trang thẻ được chọn (mở lần đầu, vuốt tới, vuốt lùi, `invalidate`) | Hiện thẻ đó; thanh tiến độ cập nhật; đọc từ theo "Đọc tự động" (mặc định **bật**); không chờ đọc xong | Thẻ **vừa rời** (nếu chưa tính trong vòng): `setResult(true, LEARN_IT)` (attempts+1, success+1, game gần nhất = LEARN_IT), save, trạng thái ngày LEARNING | ReviewItView.onChangeWord:213–220; ReviewItPresenter.recordSelected:64–77, recordAlreadyPlayed:20–28; State.setResult:684–705; BR-REVW-004/008, BR-USTAT-013, BR-GSES-023 | ✅ |
| A6 | Vuốt lùi | Như A5. Hàm tính không đọc hướng vuốt | Như A5 | recordSelected (không dùng `dir`) | ✅ |
| A7 | Đổi trang qua thẻ đã tính | Đổi trang | Không ghi | recordAlreadyPlayed:21; State.setResult:685 | ✅ |
| A8 | Ở thẻ đầu vuốt lùi | ViewPager kéo được một đoạn rồi bật lại (hiệu ứng mép), không đổi trang, không ghi | — | androidx ViewPager | ✅ (hành vi chuẩn của ViewPager) |
| A9 | Từ thẻ cuối vuốt tới trang kết thúc | Khi trang kết thúc được chọn (thả tay, ViewPager bắt đầu hút): thẻ cuối được tính, game chuyển **ngay** sang game kế được bật (hoặc hộp thoại hết chuỗi); không đọc | Như A5 cho thẻ cuối | onChangeWord → recordSelected(null) → changeGame; BR-WSEL-012, BR-GSES-031 | ✅ |
| A10 | Kéo một phần rồi thả; vuốt nhanh | ViewPager hút trang theo quãng (quá nửa trang) hoặc vận tốc (fling); mỗi lần tối đa một trang | — | androidx ViewPager mặc định; BR-REVW-012 | ✅ (ngưỡng mặc định của ViewPager) |
| A11 | Hiệu ứng chuyển trang | Với vị trí trang `f` ∈ [−1, 1]: `s = max(0.9, 1 − |f|)`; scale = s; alpha = 0.8 + (s − 0.9)/0.1 × 0.2; translationX = ±(w(1−s)/2 − h(1−s)/4) kéo trang về phía giữa. **Thu nhỏ/mờ xong trong 10 % quãng đầu**, phần còn lại giữ 0.9 / 0.8. Ngoài [−1, 1]: alpha 0 | — | ZoomOutPageTransformer.java; ReviewItView:114 | ✅ |
| A12 | Chạm vào thân thẻ (cả hai ô) | Không có gì (listener rỗng `ReviewItView.c()`) | — | ReviewItFragment.initViews; BR-REVW-013 | ✅ |
| A13 | Nút loa | Đọc từ của bản ghi trang đang xem (`fireSpeakRecordByButton`), luôn đọc, không phụ thuộc Đọc tự động. Ô nào có loa: xem §2 "Loa" | — | ReviewItView.createSayButtonListener; BR-REVW-013 | ✅ |
| A14 | Nút bút chì (chỉ ô trên) | Hộp thoại sửa từ (chỉ khi trang có item); lưu thì dựng lại pager ở trang đang xem | Thẻ đang hiện **được tính** (dựng lại chọn lại trang); có thể đọc lại | createEditButtonListener; BR-REVW-010, BR-REVW-013 | ✅ |
| A15 | Nút forget | **Không có ở Learn** (vị trí của nó ở góc dưới trái ô dưới để trống, `INVISIBLE`) | — | BR-REVW-009; ChangeTextSizeTextView.updateForgetButton | ✅ |
| A16 | Toolbar: nút cỡ chữ | Popup hai thanh trượt, mỗi ngôn ngữ một thanh (−5..10); mỗi nấc ±2 sp | Lưu ngay | BR-GSES-025; TextSizeChanger | ✅ |
| A17 | Toolbar: nút tốc độ đọc (khi TTS đọc được) | Hộp thoại cài đặt TTS | — | BR-GSES-020/021 | ✅ |
| A18 | Toolbar ⋮: Ẩn từ / Đọc tự động / Sao chép từ / Cài đặt game / Trợ giúp | Ẩn từ: bật/tắt loại khỏi ôn tập của **thẻ đang xem** (Review ghi đè `getCurrentRecord`). Đọc tự động: bật/tắt `SpeakingEnabled`, mặc định bật. Sao chép: "từ(phiên âm)[ghi chú],\nnghĩa…" kèm toast. Cài đặt game (Learn): hộp thoại tiêu đề "Show", ba lựa chọn "Image + Text" / "Only Image" / "Only Text", Huỷ / OK; OK lưu kiểu hiển thị của LEARN_IT, làm mới trang và tính thẻ đang hiện. Trợ giúp: hộp thoại `game_help_learn_it` | Xem từng rule | `menu/game_menu.xml`; BR-GSES-020..024; ReviewItSettingsDialog.generateResult; `layout/dialog_review_it_game_settings.xml` | ✅ |
| A19 | Back (phím hoặc nút ← của toolbar) | Đóng màn học ngay, **không hỏi** | Thẻ đang hiện không được tính | GameActivity.onBackButtonPressed:814–816; BR-REVW-004 | ✅ |
| A20 | Xoay màn hình | Không xảy ra: khoá dọc trên điện thoại | — | BR-GSES-016 | ✅ |
| A21 | Ra nền / quay lại | onStop ngừng đọc; đồng hồ thời gian học dừng khi ẩn | — | BR-GSES-017, BR-GSES-018 | ✅ |
| A22 | Giữ màn hình sáng | `SCREEN_ON_WHILE_LEARNING`, mặc định bật | — | BR-GSES-016 | ✅ |
| A23 | Mở lại màn Learn sau khi thoát giữa Review | Dựng lại game từ thẻ chưa qua (A2), mở ở trang 0. Thẻ đã tính không quay lại, trừ khi được nối thêm cho đủ 5. Mọi thẻ đã qua thì bỏ qua Review | Không có snapshot | BR-REVW-003, BR-WSEL-010..012 | ✅ |
| A24 | Chạm vào ảnh / phiên âm / ví dụ / giống từ; chạm giữ | Ảnh, phiên âm, ví dụ nằm trong `constraintlayout_inner` → cùng listener rỗng của A12. Không có chạm giữ. Nội dung dài thì cuộn dọc trong ô (`ScrollView`, `fillViewport`) | — | `layout/change_text_size_text_view_layout.xml`; ChangeTextSizeTextView.initializeViews | ✅ |
| A25 | Kéo trang kết thúc (chưa thả) | Trang kết thúc là **trang thẻ rỗng**: hai ô viền trống, bút chì vẫn vẽ ở ô trên (loa ẩn vì không có từ); chỉ thấy trong lúc kéo vì vừa chọn là đổi game | — | ReviewItFragment.initViews (return sớm khi `word == null`, sau `updateView`) | ✅ |
| A26 | Bấm bút chì trên trang kết thúc (khi đang kéo) | Thực tế không bấm được (trang chỉ hiện lúc kéo); nếu có, `getInfo` khác null nên vẫn gọi `fireEditCard` | — | createEditButtonListener | ✅ (không làm theo, xem §5) |

## 2. Hiển thị

| Phần | APK | Nguồn |
|---|---|---|
| Khung màn | Toolbar (`minHeight 64sp`, nút ← Up, tiêu đề = tên game) → hàng tiến độ: ProgressBar cao 8 dp, rộng `game_view_pager_progress_bar_width` (200 dp; 300 dp `large`; 400 dp `xlarge`) + nhãn `"%s%%"` (`game_main_progress`, 16 sp, `?attr/colorProgressBarLabelText`), cách dưới 8 dp → khung game (lề trái/phải 8 dp, dưới 6 dp). Nền `?attr/colorGameActivityBackground` | `layout/game_view_pager.xml`, `activity_game_toolbar.xml`, `values*/dimens.xml` |
| Số tiến độ | Learn **không** hiện "n / N". % = trung bình trên các thẻ của game đang chạy của `min(1, số game thẻ đã qua / số game được bật)`, × 100, cắt phần lẻ | GameActivity.getGameLearningProgress:416–425; State.getGameLearningProgress:405–414; BR-REVW-007 |
| Trang thẻ | Hai ô xếp dọc, **cao bằng nhau** (chuỗi constraint `0dp`), ô dưới cách ô trên 6 dp, rộng hết khung | `layout/game_reviewit_item.xml` |
| Ô (`ChangeTextSizeTextView`) | Khung bo góc 16 dp, viền 1.5 dp `?attr/stroke.neutral.weak`, nền `?attr/background.color`. Bên trong: cuộn dọc, đệm 12 dp, nội dung căn giữa theo chiều dọc và ngang. Thứ tự từ trên: ảnh (nếu có) → từ (+ giống) → phiên âm `[...]` → ví dụ | `layout/change_text_size_text_view_layout.xml`; `drawable/edit_word_frame.xml` |
| Cỡ chữ | Từ: 20 sp gốc + 10 % = **22 sp**, màu `?attr/colorText`. Phiên âm: **18 sp**, `?attr/text.neutral.weak`. Ví dụ: **16 sp**, nghiêng, `?attr/colorDisabledText`, font `font_family_for_sample`. Mỗi nấc cỡ chữ ±2 sp cho cả ba | `values/dimens.xml:904–908`; TextSizeChanger |
| Ô trên / ô dưới | Ô trên: từ của **ngôn ngữ đang học** (danh sách đảo có chủ ý), có bút chì. Ô dưới: từ của ngôn ngữ nguồn (thường là tiếng mẹ đẻ) | BR-REVW-001 |
| Bút chì | Góc trên phải ô trên, biểu tượng 24 sp, đệm 15 dp mỗi phía (vùng chạm ≈ 54 dp), nền tròn `?attr/background.weak.color`, alpha 0.7, tô `?attr/colorIcon`, cách mép 2 dp | `change_text_size_text_view_layout.xml` |
| Loa | Biểu tượng 28 sp, đệm 15 dp, cùng nền/alpha. Ô trên: góc **dưới** phải (`sayButtonAlignment="bottom"`). Ô dưới: góc **trên** phải (mặc định top). Ô nào có loa: một trong hai là ngôn ngữ chủ đề → cả hai; ngôn ngữ mẹ đẻ là ô dưới hoặc không ô nào là tiếng mẹ đẻ → chỉ ô trên; tiếng mẹ đẻ là ô trên → chỉ ô dưới; luôn kèm điều kiện engine đọc được. Không có loa thì vị trí để trống (`INVISIBLE`) | ReviewItFragment.showWordSayButton / showTranslationSayButton; ChangeTextSizeTextView.updateSayButton |
| Giống từ | Nối sau từ: "từ␣␣<giống>␣". Bật "tô màu theo giống" (`COLORIZED_WORD_IN_GENDER_COLOR`, mặc định bật) thì chữ của từ mang màu của giống | ReviewItFragment.initViews; ChangeTextSizeTextView.setGender |
| Kiểu hiển thị (TEXT_IMAGE / IMAGE / TEXT) | Mặc định TEXT_IMAGE: ảnh cao 60 % ô (55 % khi có ví dụ) rồi chữ. TEXT: ẩn ảnh. IMAGE: ô có ảnh chỉ hiện ảnh (95 % chiều cao), và **đảo** hai ô (từ đang học xuống dưới). Chỉ áp cho ô trên (ảnh chỉ gắn ở ô trên) | ChangeTextSizeTextView.arrangeControls / updateControlVisibility; BR-REVW-011 |
| Trang kết thúc | Xem A25 | |
| Tutorial | Xem A3 | |

## 3. Nghiệp vụ và dữ liệu

- **Đếm:** thẻ vừa rời, theo cả hai chiều, mỗi vòng một lần (A5–A7).
- **Kết thúc game:** chỉ khi trang kết thúc được chọn (A9).
- **Ghi DB khi tính một thẻ** (cùng transaction với snapshot): `card_completed_games(review)` (đã có) và trạng thái ngày `learning` của thẻ trong `study_day_cards` (**app chưa có cho Review**). Không tăng bộ đếm đúng/sai. Lệch attempts/success là lệch chung của Học mới (app chỉ tăng khi thẻ lên hộp 1), không riêng Review: giữ nguyên, ghi ở §3.1.
- **Sửa thẻ** (A14) và **OK của Cài đặt game** (A18): thẻ đang hiện được tính.
- **Mở lại phiên đang ở Review — chốt khuyến nghị: cách (b), không migration.**
  - Danh sách trang của Review được **tính lại** mỗi lần game Review được kích hoạt (vào game lần đầu hoặc mở lại phiên), không lưu: `pages = [thẻ của queue chưa có trong results.review, theo thứ tự queue]`; nếu ít hơn 5 mà `queue` có ≥ 5 thẻ thì nối thêm thẻ đã tính của `queue` (theo thứ tự `queue`) tới khi đủ 5. `pages` rỗng thì qua bước (Review đã xong). Mở ở trang 0.
  - Nguồn "đã qua" lấy từ `results.review` của snapshot thay vì đọc `card_completed_games`: hai nguồn tương đương trong một phiên (cùng transaction ghi), snapshot thì có sẵn khi mở, không cần câu SQL mới. Một thẻ đã qua Review ở phiên khác không thể nằm trong cửa sổ mới vì `learningCandidates` chỉ chọn thẻ hộp 0 theo game còn thiếu.
  - **Ổn định:** `pages` chỉ phụ thuộc `queue` (cố định trong phiên) và `results.review` (chỉ tăng), nên hai lần mở với cùng snapshot cho cùng danh sách. Trong lúc chơi, `pages` giữ trong bộ nhớ, không tính lại khi một thẻ được tính (nếu không trang sẽ trôi).
  - `position` của snapshot: chỉ số trong `queue` của thẻ đang xem (luôn hợp lệ với Zod v3 và `is_valid_new_learning_state_v3`). Khi mở lại không dùng nó (APK mở ở trang 0). Snapshot v3 **không đổi cấu trúc**, không migration, không case parity mới.
  - Cách (a) (snapshot v4 lưu `pages`) không cần: APK không giữ danh sách cũ khi mở lại, mà danh sách tính lại được từ dữ liệu đã có.
- **Xáo trộn** (`random_words`): APK xáo `pages` mỗi lần kích hoạt game. App xáo một lần khi chọn cửa sổ (`settings.shuffleCards`). Đây là lệch chung của Học mới (mọi game), xem Q-B2.

## 4. Bảng lệch app ↔ APK (app hiện tại)

| # | APK | App hiện tại | file:line |
|---|---|---|---|
| D1 | Chỉ vuốt, theo tay, hai chiều, hiệu ứng zoom-out | Chỉ đi tới: nút Tiếp, →, vuốt trái ≥ 50 px tính khi nhấc tay, lăn chuột xuống; không theo tay | `features/study/ui/review-game.tsx:28-41`, `hooks/use-review-gestures.ts:5-70` |
| D2 | Không có nút Tiếp | Có nút "Tiếp" ở chân | `review-game.tsx:41-46` |
| D3 | Đọc tự động mặc định **bật** | `speech.auto_read` mặc định **tắt** | `business-rules.md` §3; `shared/hooks/use-auto-read` |
| D4 | Tính thẻ khi rời theo cả hai chiều; trang kết thúc | Tính khi bấm tiếp (`answerReview`); không có trang kết thúc | `features/study/domain/new-learning-session.ts:67-71` |
| D5 | Trạng thái ngày LEARNING khi tính thẻ | Không ghi (`answer: null`) | `features/study/data/session-writer.ts:48-66` |
| D6 | Mở lại: dựng từ thẻ chưa qua, trang 0, nối đủ 5 | Mở ở `position`, giữ cả `queue` | `features/study/data/learning-session.ts:52-56` |
| D7 | Chỉ % tiến độ | "n / N" và thanh các bước | `components/new-learning-session-view.tsx:105-115` |
| D8 | Back đóng ngay, không hỏi | **Khớp**: `exit` chỉ `flush()` rồi thoát, không hỏi | `screens/learn-screen.tsx:153-156`, `ui/study-session-frame.tsx:41` |
| D9 | Toolbar: cỡ chữ, tốc độ đọc, ⋮ 5 mục | Nút "T" cỡ chữ, menu "Thẻ này" (sửa, loại, sao chép) | `components/new-learning-session-view.tsx:108-113` |
| D10 | Bút chì góc trên phải ô trên; loa ô trên góc dưới phải | Sửa thẻ nằm trong menu; loa chỉ ở ô từ | `review-game.tsx:51-56` |
| D11 | Tutorial lần đầu theo thiết bị, lặp vô hạn, không chữ | Không có | — |
| D12 | Hai ô cao bằng nhau, cách 6 dp, viền bo 16 dp, đệm 12 dp, chữ căn giữa | `StudyPanels` (cần đo) | `ui/study-panels.tsx` |
| D13 | Chữ 22 / 18 / 16 sp (từ / phiên âm / ví dụ), ±2 sp mỗi nấc | Thang `text-scaled-*` theo §3.6 (cần đối chiếu số) | `shared/styles/behaviour.css` |
| D14 | Kiểu hiển thị Ảnh + chữ / Chỉ ảnh / Chỉ chữ (Cài đặt game) | Không có: màn học chưa hiện ảnh của thẻ (không có `img` trong `features/study/ui`, `components`) | — (Q-B1) |

## 5. Lệch bắt buộc (web không làm y hệt được) và cách gần nhất

- **ViewPager → Embla Carousel** (`@shadcn/carousel`, đã cài ở lab): `skipSnaps: false` (một trang mỗi lần), `loop: false`, `containScroll: false` để thẻ đầu kéo được một đoạn rồi bật lại như ViewPager; `dragThreshold`/`duration` chỉnh để thả quá nửa trang hoặc vuốt nhanh thì sang trang.
- **Hiệu ứng zoom-out:** công thức A11 áp trên sự kiện `scroll` của Embla (thu nhỏ/mờ xong trong 10 % quãng đầu, có bù translateX). `prefers-reduced-motion`: không thu nhỏ/mờ, kéo vẫn theo tay (WCAG 2.3.3, luật repo).
- **Back của Android** → nút ← trên thanh trên (đã có) và nút Back của trình duyệt/hệ điều hành; đều đóng ngay, không hỏi.
- **Khoá xoay dọc:** web không khoá được (chỉ PWA `orientation` khi cài). Không khoá; bố cục vẫn dọc.
- **Giữ màn hình sáng:** Screen Wake Lock API khi có, nhả khi rời màn học hoặc tab ẩn; không có thì bỏ qua.
- **Lần đầu theo tài khoản (QĐ1, chủ dự án 2026-11-17, thay "theo thiết bị"):** cờ trong `user_preferences`, `localStorage` làm dự phòng (BUSINESS_RULES §2.5, §13.1 dưới đây). APK lưu theo thiết bị; đây là thay thế có chủ ý, không phải lệch bắt buộc.
- **Chạm để đóng tutorial:** chạm hoặc bấm phím bất kỳ (Esc gồm) đều đóng; lần chạm không đi xuống thẻ. Phím là lệch bắt buộc vì a11y (bàn phím phải đóng được lớp phủ).
- **Lặp vô hạn của tutorial:** giữ lặp vô hạn như APK; `prefers-reduced-motion` thì biểu tượng đứng yên (WCAG 2.2.2 không áp vì lớp phủ đóng bằng một chạm, nhưng repo tôn trọng giảm chuyển động).
- **Bàn phím / trình đọc màn hình**: APK không có cách đổi trang ngoài vuốt. Web phải có (WCAG 2.1.1). Cách gần nhất: không có nút nhìn thấy; ←/→ khi focus ở vùng thẻ; vùng thẻ có vai trò băng chuyển và tên tiếng của giao diện; hai nút "Thẻ trước"/"Thẻ sau" chỉ dành cho trình đọc màn hình (`sr-only`, hiện khi focus). Không lăn chuột (APK không có; trên máy tính kéo chuột vẫn đổi trang được nhờ Embla).
- **Trang kết thúc:** vẽ như A25 (hai ô rỗng); **không** vẽ bút chì và không cho bấm (APK vẽ nhưng không bấm được trong thực tế; vẽ nút không làm gì là lỗi a11y).
- **Ngôn ngữ mẹ đẻ** (vị trí loa): app chưa lưu ngôn ngữ mẹ đẻ, coi mặt sau (nghĩa) là tiếng mẹ đẻ (§3) → theo luật loa của APK thì **chỉ ô trên có loa** khi trình duyệt đọc được ngôn ngữ của nó. Khớp APK với trường hợp phổ biến.

## 6. Bản thử pager ở lab (`apps/web/src/features/study/ui/review-pager.tsx`, ảnh `review-swipe/`): giữ / bỏ

| Phần | Quyết định | Lý do |
|---|---|---|
| Carousel official (Embla) trong `shared/ui/primitives/carousel.tsx`, `aria-roledescription` bằng chuỗi i18n, trang ngoài màn hình bị ẩn với trình đọc màn hình | **Giữ** | Đúng §5 |
| `skipSnaps: false`, một trang mỗi lần; lọc kéo bắt đầu trên nút / vùng cuộn; `EDGE_PX` chừa cử chỉ Back hệ thống | **Giữ** | A10, §5 |
| Tween zoom-out tuyến tính theo cả quãng (`1 − distance·0.1`) | **Sửa** | APK đạt 0.9/0.8 sau 10 % quãng và bù translateX (A11) |
| Trang kết thúc "Tiếp: <game kế>" có biểu tượng | **Bỏ** | APK: trang thẻ rỗng (A25) |
| `FINISH_DELAY_MS` 350 ms chờ trượt xong rồi mới kết thúc | **Sửa** | APK đổi game ngay khi trang được chọn; web có thể chờ trượt xong để tránh giật, nhưng việc tính thẻ cuối và chọn game kế phải chạy ngay lúc chọn (ghi dữ liệu không chờ hoạt ảnh) |
| Nút "Tiếp" nhìn thấy, phím ← → ở cấp cửa sổ (`useWindowKeys`), lăn chuột (`WHEEL_*`) | **Bỏ** nút; phím chỉ khi focus ở vùng thẻ. Lăn chuột: bỏ ở bản 2026-11-17 đầu, rồi **đưa lại** theo luật mới (một thẻ mỗi đợt, S; AC-R19) | §5 |
| Tutorial: bàn tay `HandIcon` của Lucide, lắc 3 vòng rồi đứng, có dòng chữ | **Sửa** | APK: lặp vô hạn, không chữ, biểu tượng vuốt (gần nhất trong Lucide: chọn ở bước UI, ghi mapping), nền phủ cả màn |
| Hai ô `StudyPanels` | **Sửa** theo §2 (cao bằng nhau, 6 dp ~ `gap-1.5`, viền bo, đệm, căn giữa, bút chì / loa ở góc) | D12 |
| Bộ đếm "Thẻ n / N" trên mỗi trang cho trình đọc màn hình | **Giữ** (chỉ cho trình đọc màn hình) | a11y; không mâu thuẫn Q-A4 vì không nhìn thấy |

## 7. Câu hỏi mở (khuyến nghị giống APK nhất)

Đã trả lời (chủ dự án 2026-11-17, đều theo khuyến nghị):

- **Q-A1.** Bỏ nút Tiếp nhìn thấy. Chỉ vuốt; giữ ←/→ và nút chỉ cho trình đọc màn hình (lệch bắt buộc vì a11y).
- **Q-A2.** `speech.auto_read` mặc định bật cho mọi game; tài khoản đã tự lưu giá trị thì giữ. Giới hạn trình duyệt và cách xử lý: §12.5.
- **Q-A3.** Thanh trên theo APK cho cả 5 game, thay menu "Thẻ này" (§12). Ghi chú sửa lại: "Loại khỏi ôn tập" **không mất** mà chính là mục "Ẩn từ" của APK (bật/tắt `EXCLUDED_FROM_LEARNING`), chỉ không có ở Match. Review dùng thẻ đang xem (`ReviewItPresenter.getCurrentRecord` = thẻ đang hiện), không phải "chỉ khi vòng có 1 thẻ" như ghi ở A18 trước đây.
- **Q-A4.** Chỉ thanh tiến độ + %, bỏ "n / N" và thanh chia đoạn, ở khung dùng chung (§12.4).

Đã trả lời thêm (chủ dự án 2026-11-17):

- **Q-B1.** Vẽ ảnh của thẻ để sau. "Cài đặt game" có trên menu nhưng tạm tắt (`disabled`) ở cả 5 game; lệch tạm, việc riêng.
- **Q-B2.** Xáo thẻ mỗi lần một game bắt đầu, giống APK, làm ở việc riêng sau Review (BUSINESS_RULES §3.1, chưa cài đặt). Không thuộc đợt này.
- **Q-B3.** Gợi ý chỉ vào nút giọng đọc làm cùng thanh trên mới.

- **Q-B4.** Chế độ Ôn tập dùng thanh trên và ⋮ của APK, giữ hàng tiến độ riêng; việc riêng sau Học mới, chưa cài đặt.
- **Q-B5.** Bút chì trên thẻ (Review, Guess, Recall, Fill; không Match), tạm ở góc trên phải ô từ vựng.
- **Q-B6.** Cài đặt game theo APK, chuyển giá trị cũ (BUSINESS_RULES §2.5). Hệ quả cùng Q-B1: mục Cài đặt game bật ở Recall, Fill; tắt ở Review, Match, Guess (chỉ còn kiểu hiển thị).

## 8. Acceptance criteria

Trừ khi ghi khác, AC áp cho game Review trong Học mới (`/study/...` màn Learn), khung 360 px.

**Trang và tập thẻ**

- **AC-R1** Given phiên mới vào bước Review với `queue` N thẻ, When game hiện, Then có N trang thẻ theo thứ tự `queue` và một trang kết thúc sau trang N; trang 0 hiện; không thẻ nào được tính. (BR-REVW-001, BR-REVW-003, A1)
- **AC-R2** Given phiên đang ở Review với tập đã tính T (`results.review`), When mở lại phiên, Then trang = các thẻ của `queue` không thuộc T theo thứ tự `queue`; nếu ít hơn 5 và N ≥ 5 thì nối thẻ thuộc T theo thứ tự `queue` cho đủ 5; mở ở trang 0. (BR-WSEL-011, A23)
- **AC-R3** Given mọi thẻ của `queue` đã được tính, When mở lại, Then bỏ qua Review và vào game kế được bật (hoặc màn kết thúc khi Review là game cuối). (BR-WSEL-012)
- **AC-R4** Given cùng một snapshot, When mở lại hai lần, Then danh sách trang giống hệt nhau; trong lúc chơi danh sách không đổi khi một thẻ được tính.

**Đổi trang và đếm**

- **AC-R5** Given đang ở trang k (thẻ chưa tính), When vuốt sang trang k+1 hoặc k−1, Then thẻ k được tính đúng một lần: `card_completed_games(review)` và `study_day_cards` trạng thái `learning` ghi trong cùng transaction với snapshot; bộ đếm đúng/sai không đổi. (BR-REVW-004, BR-USTAT-013, BR-SRS-050)
- **AC-R6** Given thẻ k đã tính, When rời k lần nữa theo bất kỳ chiều nào, Then không ghi gì thêm. (BR-REVW-016)
- **AC-R7** Given trang 0, When vuốt lùi, Then trang kéo được một đoạn rồi bật lại, không đổi trang, không ghi.
- **AC-R8** Given thẻ cuối, When thả tay ở trang kết thúc, Then thẻ cuối được tính (nếu chưa) và game kế được bật mở ngay, không có hộp thoại riêng của Review, không đọc. (A9, BR-GSES-031)
- **AC-R9** Given đang kéo, When thả dưới nửa trang với vận tốc thấp, Then trang hút về chỗ cũ và không ghi; vuốt nhanh hoặc quá nửa trang thì sang đúng một trang. (A10, BR-REVW-012)
- **AC-R10** Given đang kéo với độ lệch `f`, Then trang có scale `max(0.9, 1 − |f|)` và opacity theo A11; khi `prefers-reduced-motion` thì scale 1, opacity 1, trang vẫn theo tay.
- **AC-R11** Chạm vào thân thẻ, ảnh, phiên âm, ví dụ không đổi trang, không đọc, không ghi. Nghĩa/ví dụ dài cuộn dọc trong ô mà không đổi trang. (A12, A24)

**Thoát và mở lại**

- **AC-R12** Given đang ở trang k chưa tính, When bấm ← trên thanh trên hoặc Back của trình duyệt, Then màn học đóng ngay, không hỏi, thẻ k không được tính, snapshot đã lưu. (A19)

**Thẻ**

- **AC-R13** Mỗi trang có hai ô cao bằng nhau, cách nhau 6 px, rộng hết khung; ô trên là từ vựng (kèm giống, phiên âm, ví dụ, ảnh nếu có), ô dưới là nghĩa; nội dung căn giữa. (§2, BR-REVW-001)
- **AC-R14** Ô trên có nút bút chì ở góc trên phải (vùng chạm ≥ 44 px, `aria-label`); bấm mở hộp thoại sửa thẻ; lưu thì trang giữ nguyên, nội dung mới hiện ngay và thẻ đang hiện **được tính**. (A14, BR-REVW-010)
- **AC-R15** Ô trên có nút loa ở góc dưới phải khi trình duyệt đọc được ngôn ngữ của từ; bấm luôn đọc từ vựng, kể cả khi Đọc tự động tắt. Ô dưới không có loa. Không có nút loại khỏi ôn tập trên thẻ. (A13, A15, §5)
- **AC-R16** Chữ của thẻ theo cỡ chữ người học (§3.6); tỉ lệ từ : phiên âm : ví dụ theo 22 : 18 : 16 ở mức mặc định. (§2)
- **AC-R17** Trang kết thúc khi kéo tới hiện hai ô rỗng cùng khung, không nút. (A25, §5)

**Đọc**

- **AC-R18** Given Đọc tự động bật (mặc định bật), When một trang thẻ được chọn xong (không phải lúc đang kéo), Then đọc từ vựng một lần, không chờ đọc xong để cho đổi trang; đổi trang thì huỷ lượt đọc đang chạy; trang kết thúc không đọc. (BR-REVW-008)

**Khung màn** (phụ thuộc Q-A1, Q-A3, Q-A4)

- **AC-R19** Không có nút Tiếp nhìn thấy. Bàn phím: khi focus ở vùng thẻ, → / ← đổi một trang (đảo khi `dir=rtl`); trình đọc màn hình có nút "Thẻ trước"/"Thẻ sau" và nghe "Thẻ n / N". **Lăn chuột** (sửa 2026-11-17, chủ dự án yêu cầu, **S**, BUSINESS_RULES §3.1): lăn xuống thì sang thẻ sau, lăn lên thì về thẻ trước, theo trục dọc. Mỗi đợt lăn, kể cả phần quán tính, đổi đúng một thẻ. Lăn ngang (vuốt ngang trên bàn di chuột) không đổi thẻ. Lăn trong ô dài còn cuộn được theo chiều đó thì chỉ cuộn ô, cả đợt đó không đổi thẻ. Đếm thẻ và trang kết thúc như khi vuốt (AC-R4..R8). Code: `features/study/hooks/wheel-pager.ts` (`createWheelPager`: `WHEEL_THRESHOLD` 80, `WHEEL_IDLE_MS` 180, `WHEEL_COOLDOWN_MS` 600), `ui/review-pager.tsx` (be198049).
- **AC-R20** Thanh trên không có "n / N" và không có thanh các bước; hàng tiến độ có thanh và nhãn "x%" với x theo công thức §2, cập nhật mỗi khi một thẻ được tính.
- **AC-R21** Thanh trên theo AC-F1..F11 (§12.6). Riêng Review: Ẩn từ áp cho thẻ đang xem.
- **AC-R22** 360 px: không tràn ngang với từ/nghĩa dài và chữ Hàn; axe sạch (sáng, tối); vùng chạm ≥ 44 px.

**Lần đầu, màn hình**

- **AC-R23** (sửa theo QĐ1, 2026-11-17) Given tài khoản chưa từng mở Review (`game.review.swipe_hint_seen` của tài khoản chưa có **và** cờ `localStorage` của máy chưa có), When game Review hiện, Then cờ được ghi trước, rồi lớp phủ toàn màn hình hiện biểu tượng vuốt dịch ±10 % chiều rộng của nó, 500 ms mỗi chiều, lặp tới khi đóng, không có chữ nhìn thấy (có tên cho trình đọc màn hình); chạm bất kỳ đâu hoặc phím bất kỳ thì đóng và không đổi trang; `prefers-reduced-motion` thì biểu tượng đứng yên. Lần sau không hiện trên máy này và trên máy khác của cùng tài khoản sau khi đồng bộ về. (A3, AC-D1)
- **AC-R24** Trong màn học, khi trình duyệt có Wake Lock thì giữ màn hình sáng; nhả khi rời màn hoặc tab ẩn. (A22)

## 9. Traceability

| AC | Rule | Tầng / file bị ảnh hưởng | Test cần có |
|---|---|---|---|
| R1, R2, R3, R4 | BR-REVW-001/003, BR-WSEL-010..012 | domain `features/study/domain/new-learning-session.ts` (hàm mới `reviewPages(state)`; `resumeReview`), `data/learning-session.ts` (mở lại) | unit `new-learning-session.test.ts` (phiên mới, mở lại có T, nối đủ 5, N < 5, rỗng → qua bước, ổn định); `learn-screen.test.tsx` mở lại |
| R5, R6, R8 | BR-REVW-004/016, BR-USTAT-013, BR-SRS-050, BR-GSES-031 | domain `moveReview(state, pageIndex)` thay `answerReview`; `data/session-writer.ts` (ghi `learning` không bộ đếm); `StudyDayRepository` + SQL đóng gói `features/*/data/sql/` nếu cần câu mới | unit domain (hai chiều, không ghi lần hai, trang kết thúc qua bước); test repository `session-writer` (transaction, `study_day_cards`); e2e `study-loop` |
| R7, R9, R10, R11, R17 | BR-REVW-012, A8, A10, A11, A24, A25 | UI `features/study/ui/review-pager.tsx`, `shared/ui/primitives/carousel.tsx` (official, không sửa) | e2e mới `review-pager.spec.ts` (kéo, hút, bật lại ở mép, cuộn dọc không đổi trang); unit tween thuần (hàm `zoomOut(f)`) |
| R12 | A19 | `screens/learn-screen.tsx` (đã khớp) | giữ test hiện có; thêm case "thoát không tính thẻ đang hiện" |
| R13, R14, R15, R16 | BR-REVW-001/010/013, §3.6 | UI `ui/study-panels.tsx` hoặc ô mới của Review, hộp thoại sửa thẻ dùng lại | component test; e2e `card-menu`/`study-layout` (hình học 2 ô, vị trí nút); ảnh 360 px |
| R18 | BR-REVW-008 | `shared/hooks/use-auto-read`, mặc định `speech.auto_read` (`features/preferences/domain/preferences.ts:109`; công tắc `features/study/components/auto-read-toggle.tsx`) | unit hook (đọc khi chọn xong, huỷ khi đổi); test mặc định |
| R19 | WCAG 2.1.1 (lệch bắt buộc) | UI pager | e2e bàn phím (desktop, `E2E_FULL`), axe |
| R20 | BR-REVW-007, BR-GSES-034 | domain hàm `gameLearningPercent(cards, completedGames, enabledSteps)`; `components/new-learning-session-view.tsx`, `ui/study-session-frame.tsx` | unit công thức (cắt phần lẻ, trần 1); e2e |
| R21 | BR-GSES-020..024 | `study-session-frame.tsx`, `new-learning-session-view.tsx`, i18n `l10n/messages/study.ts` (hoặc vùng tương ứng) | component test menu; e2e `card-menu` |
| R22 | luật repo | mọi file UI trên | `a11y-learner.spec.ts`, `visual-study` |
| R23 | BR-GSES-027(b) | UI lớp phủ (component mới trong `features/study/ui/`), `localStorage` qua tiện ích có try/catch | component test (cờ ghi trước, chạm đóng không đổi trang, giảm chuyển động); e2e |
| R24 | BR-GSES-016 | hook `useWakeLock` trong `features/study/hooks/` | unit với `navigator.wakeLock` giả |

Không đổi: schema Postgres, migration, publication, `powersync/sync-rules.yaml`, `schema.ts`, Zod snapshot v3, `is_valid_new_learning_state_v3` (cách (b)). Q-A2: mặc định `speech.auto_read` là `fallback: false` phía client (`features/preferences/domain/preferences.ts:109`), không nằm trong DB, nên đổi mặc định không cần migration; người đã lưu giá trị giữ giá trị của mình.

WBS: chưa đề xuất `VERIFIED_DONE` cho task nào của Review; khi xong code + test thì cập nhật `docs/plans/wbs.md` và task tương ứng trong `docs/implementation/wbs/` (FEAT-GAME-REVIEWIT) kèm evidence `file` + `test`, rồi chạy validate và sinh lại `coverage-report.md`.

## 10. Phân việc (giao ngay)

Nhánh gốc của cả hai phiên đợt 1: nhánh Lead đang làm. Hai phiên chạy song song; **mỗi file chỉ một chủ**. Phiên nào cần đổi file của phiên kia thì nhắn Lead. Ngoài phạm vi đợt này: vẽ ảnh và kiểu hiển thị (Q-B1), xáo thẻ mỗi game (Q-B2), chế độ Ôn tập (Q-B4, việc riêng sau Học mới), thân của Match/Guess/Recall/Fill ngoài chỗ khung đụng tới.

### Đợt 1 — BE Developer (Sonnet)

API cho UI dùng (chốt tên, UI code theo đúng chữ ký này):

- `reviewPages(state: NewLearningState): string[]` — AC-R1..R4 (thẻ chưa có trong `results.review` theo thứ tự `queue`; dưới 5 mà `queue` ≥ 5 thì nối thẻ đã tính theo thứ tự `queue`; rỗng khi đã tính hết).
- `moveReview(state, pages: readonly string[], fromPage: number, toPage: number): SessionTransition` — chỉ `|toPage − fromPage| = 1`; tính thẻ `pages[fromPage]` nếu chưa có trong `results.review` (`passedCardId`); `toPage === pages.length` (trang kết thúc) thì kết thúc bước như `completeStep`; `position` = chỉ số trong `queue` của `pages[toPage]` (hoặc giữ nguyên ở trang kết thúc). `answer` luôn null.
- `skipFinishedReview(state): SessionTransition | null` — dùng khi mở phiên: `reviewPages` rỗng thì qua bước Review; không thì null.
- `gameLearningPercent(cardIds: readonly string[], completedGames: ReadonlyMap<string, readonly NewLearningStep[]>, enabledSteps: readonly NewLearningStep[]): number` — §12.4.
- `copyCardText(front: CardFaceText, back: CardFaceText): string` — BR-GSES-024 (`text(phiên âm)[ghi chú]`, ",\n" giữa hai mặt); `CardFaceText = { text: string; transcription?: string; comment?: string }`.
- `OpenedLearningSession` (`data/learning-session.ts`) trả thêm `completedGames: Map<cardId, NewLearningStep[]>` của các thẻ trong `queue` (đọc khi mở; UI cộng thêm theo `passedCardId`).

Sửa:
- `apps/web/src/features/study/domain/new-learning-session.ts` + `.test.ts` (thêm hàm; giữ `answerReview` cho tới khi UI bỏ, đánh dấu `@deprecated`).
- `apps/web/src/features/study/domain/game-progress.ts` + `.test.ts` (mới: `gameLearningPercent`).
- `apps/web/src/features/study/domain/copy-card-text.ts` + `.test.ts` (mới).
- `apps/web/src/features/study/data/session-writer.ts` + `.test.ts`: khi Review tính thẻ, ghi trạng thái ngày `learning` không bộ đếm, cùng transaction (AC-R5); dùng `features/stats` qua `@/features/stats` (thêm export vào `features/stats/index.ts` nếu cần).
- `apps/web/src/features/stats/data/study-day-repository.ts` + test, `features/stats/index.ts` (nếu cần phương thức mới), SQL đóng gói `features/*/data/sql/*.sql` + `statements.ts` nếu cần câu mới.
- `apps/web/src/features/study/data/learning-session.ts` + `.test.ts` (`completedGames`), SQL đóng gói mới nếu cần.
- `apps/web/src/features/preferences/domain/preferences.ts` + test: `speech.auto_read` `fallback: true`; sửa chú thích "off by default".
- `apps/web/src/features/preferences/domain/game-preference-values.ts`, `preferences.ts` + test (Q-B6): `isRecallTimerSeconds` nhận số nguyên ≥ 1, đọc 0 thành 10; khoá mới `game.fill.case_sensitive` (`Record<mã ngôn ngữ, boolean>`, mặc định `{}`); hàm thuần `fillCaseSensitive(languageCode, byLanguage)` (giá trị riêng → mặc định: chỉ tiếng Đức; **không** đọc `game.fill.case_mode` cũ, Q-C1). Không migration DB. Sửa nơi chấm Fill trong `features/study/domain/**` gọi hàm này.
- `apps/web/src/shared/lib/speech.ts` + `.test.ts`: lượt đọc bị trình duyệt chặn (`not-allowed`, chưa có kích hoạt của người dùng) được coi là "đọc xong", không ném lỗi, không log mức lỗi (§12.5, AC-F8).
- `apps/web/src/features/study/index.ts` nếu cần export.

Không đụng: `features/study/ui/**`, `features/study/components/**`, `features/study/screens/**`, `features/study/hooks/**`, `shared/hooks/**`, `shared/ui/**`, `l10n/**`, `e2e/**`, `docs/**`, `supabase/**`, `powersync/**`, Zod snapshot `session-state.ts` (không đổi cấu trúc v3).

Kiểm chứng: `pnpm --filter @memox/web run typecheck`, `run lint`, `exec vitest run` cho từng test đã sửa/thêm, và `infrastructure/powersync/packaged-sql.test.ts` nếu thêm SQL.

### Đợt 1 — UI Developer (Sonnet)

Quy trình redesign: nạp `studybloom-design`, `shadcn`; chụp 360 px và xem ảnh; cập nhật mapping. Dùng API của BE theo đúng chữ ký trên; trong lúc BE chưa push thì code theo chữ ký và chờ gộp trước khi chạy test màn.

Sửa:
- `apps/web/src/features/study/ui/review-pager.tsx` + `review-pager.test.tsx`: làm lại theo §6 và AC-R7..R19 (tween A11, trang kết thúc rỗng, không nút Tiếp, lăn chuột một thẻ mỗi đợt theo AC-R19 (sửa 2026-11-17, đã có ở be198049), ←/→ khi focus ở vùng thẻ, nút chỉ cho trình đọc màn hình, startIndex 0).
- `apps/web/src/features/study/ui/review-game.tsx`, `hooks/use-review-gestures.ts`, `ui/review-gestures.test.tsx`: thay bằng pager rồi xoá.
- `apps/web/src/features/study/ui/study-panels.tsx` (hoặc ô mới của Review trong `ui/`): hai ô theo §2, bút chì và loa (AC-R13..R17).
- `apps/web/src/features/study/ui/review-swipe-hint.tsx` (mới): lớp phủ lần đầu (AC-R23; cờ theo tài khoản theo QĐ1, §13.1).
- `apps/web/src/features/study/ui/study-session-frame.tsx`: thanh trên ← · tên · cỡ chữ · tốc độ đọc · ⋮, hàng tiến độ thanh + "x%" (AC-F1, F7, F9, F10).
- `apps/web/src/features/study/ui/study-game-menu.tsx` (mới, thay `study-card-menu.tsx` ở Học mới; `study-card-menu.tsx` giữ cho chế độ Ôn tập): 5 mục theo §12.2, Cài đặt game `disabled` (AC-F2..F6).
- `apps/web/src/features/study/ui/study-game-settings-dialog.tsx` (mới): Recall, Fill theo AC-F5 (dùng khoá preferences và hàm của BE).
- `apps/web/src/features/study/ui/game-settings-section.tsx` + test (Cài đặt → Game của app): Recall bỏ lựa chọn 0, dùng bộ tăng/giảm như hộp thoại; Fill ô chọn theo ngôn ngữ (cùng khoá).
- `apps/web/src/features/study/ui/study-game-help-dialog.tsx` (mới): mô tả 5 game bằng lời của MemoX; tạm dừng đồng hồ Recall khi mở.
- `apps/web/src/features/study/ui/speech-rate-hint.tsx` (mới): gợi ý nút giọng đọc (Q-B3).
- `apps/web/src/features/study/hooks/use-wake-lock.ts` + test (AC-R24); `hooks/use-card-actions.ts` (Ẩn từ bật/tắt; sao chép dùng `copyCardText`).
- `apps/web/src/features/study/components/new-learning-session-view.tsx` + test, `components/auto-read-toggle.tsx` + test (chuyển vào ⋮ nếu cần).
- `apps/web/src/features/study/screens/learn-screen.tsx` + `.test.tsx`: nối `reviewPages`/`moveReview`/`skipFinishedReview`, `completedGames` và `gameLearningPercent`.
- `apps/web/src/l10n/messages/study.ts`: chuỗi mới (vi + en).
- `apps/web/src/shared/hooks/use-auto-read.ts` + test chỉ khi cần cho Review (đọc khi trang được chọn xong).
- `docs/ui-redesign/inventory/component-mapping.yaml` (MAP-C-LEARN-*), ảnh trong `docs/work/reviews/review-swipe/`.

Không đụng: `features/study/domain/**`, `features/study/data/**`, `features/stats/**`, `features/preferences/**`, `shared/lib/speech.ts`, `shared/ui/primitives/**` (official), `e2e/**`, `supabase/**`, `powersync/**`, `docs/product/business-rules.md`, file parity này.

Kiểm chứng: typecheck, lint, vitest cạnh file, `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate`, `vite build` nếu đổi route, ảnh 360 px (sáng, tối) của: thẻ đầu, giữa lúc kéo, trang kết thúc lúc kéo, lớp phủ lần đầu, menu ⋮ của Review và Match, nhãn % sau vài thẻ, chữ Hàn dài.

### Đợt 2 — Tester (Sonnet), sau khi Lead gộp đợt 1

Sửa: `apps/web/e2e/review-pager.spec.ts` (mới), `study-loop.spec.ts`, `study-layout.spec.ts`, `card-menu.spec.ts` (Học mới dùng ⋮; Ôn tập giữ "Thẻ này"), `a11y-learner.spec.ts`, `visual-study*.spec.ts`, `apps/web/e2e/affected.json`; helper mới trong `e2e/support.ts` chỉ khi Lead giao quyền sở hữu file đó. Không đụng code trong `src/`.

Kiểm: kéo/hút/bật lại ở mép, cuộn dọc không đổi trang, đếm hai chiều (đọc `localRows` của `card_completed_games`, `study_day_cards`), mở lại phiên (trang 0, nối đủ 5), ← không tính thẻ, ⋮ theo từng game, % tăng, lớp phủ lần đầu, giảm chuyển động, bàn phím (chạy `E2E_FULL=1` cho desktop), axe. Báo theo mẫu QA của CLAUDE.md (lỗi thật / flaky / visual), không sửa code, không cập nhật baseline.

### Sau đợt 2 — SA/BA

Cập nhật `docs/plans/wbs.md` và task FEAT-GAME-REVIEWIT trong `docs/implementation/wbs/` với evidence `file` + `test`; chạy validate và sinh lại `coverage-report.md`.

## 11. File đã đọc (phiên này)

`jadx-src/.../game/learn/view/ReviewItFragment.java`, `ReviewItFragmentAdapter.java`, `ReviewItViewPager.java`, `ReviewItView.java`, `ZoomOutPageTransformer.java`, `TextSizeChanger.java`, `controls/textview/ChangeTextSizeTextView.java`, `dialogs/gamesettings/ReviewItSettingsDialog.java`, `statistic/sqlite/impl/State.java` (405–425), `game/learn/GameActivity.java` (414–425, 828–850), `presenter/GameBasePresenter.java` (371), `preferences/PreferenceParams.java` (COLORIZED_WORD_IN_GENDER_COLOR); `jadx-full/resources/res/layout/{game_reviewit_item,change_text_size_text_view_layout,dialog_review_it_game_settings,game_view_pager}.xml`, `drawable/{edit_word_frame,word_card_button_background}.xml`, `values/{styles,dimens,strings}.xml`; `FEAT-GAME-REVIEWIT/rules.yaml` (BR-REVW-001/007/011/012/013), `FEAT-WINDOW-SELECTION` BR-WSEL-011, `FEAT-GAME-SESSION` BR-GSES-034; app: `features/study/domain/new-learning-session.ts`, `data/learning-session.ts`, `screens/learn-screen.tsx`, `ui/study-session-frame.tsx`, `ui/review-pager.tsx`; `docs/product/business-rules.md` §3, §3.1; `docs/ui-redesign/specs/scr-c-learn.md`; `inventory/component-mapping.yaml` (MAP-C-LEARN-*).

## 12. Khung màn Học mới chung cho 5 game (Q-A3, Q-A4; chủ dự án 2026-11-17)

Nguồn: `menu/game_menu.xml`; `GameActivity` (onCreateOptionsMenu:871, onOptionsItemSelected:906, onPrepareOptionsMenu:955, selectGame:1095–1111, prepareSubMenu:1073, isVisibleHideWordMenuItem:752, isVisibleTTSMenuItem:756, copyCurrentWordIntoClipboard:602, getHideCurrentRecordIndex:644, onBeforeShow:818–850, getGameLearningProgress:416); `GameBasePresenter.getCurrentRecord:311` và bản ghi đè ở `ReviewItPresenter:36`; `LexilizeGameSettingsDialog.mGameTypeLayoutIds:179–183`; `layout/dialog_*_game_settings.xml`; `State.getGameLearningProgress:405`, `getGamesSize:190`, `GameOption.getActualGameSize:221`; rules BR-GSES-020..025/034, BR-GSET-002..010.

### 12.1 Thanh trên (giống nhau ở 5 game)

← (Up) · tiêu đề = tên game (Review It / Pair It / Guess It / Recall It / Type It; MemoX dùng tên game hiện có: Review, Match, Guess, Recall, Fill) · **cỡ chữ** (luôn hiện) · **tốc độ đọc** (hiện khi TTS bật và engine đọc được ngôn ngữ TTS) · **⋮**. Hai nút giữa là biểu tượng hiện sẵn (`showAsAction="always"`).

### 12.2 Menu ⋮ theo game

| Mục (thứ tự) | Review | Match | Guess | Recall | Fill | Hành vi |
|---|---|---|---|---|---|---|
| Ẩn từ | ✓ thẻ đang xem | **ẩn** | ✓ thẻ đang hỏi | ✓ thẻ đang hỏi | ✓ thẻ đang hỏi | Bật/tắt EXCLUDED_FROM_LEARNING ↔ NORMAL của thẻ, lưu ngay; mục tô "đang chọn" khi thẻ đang bị loại (đánh giá lại mỗi lần mở ⋮). Không có thẻ hiện tại thì không ghi gì |
| Đọc tự động | ✓ | ✓ | ✓ | ✓ | ✓ | Hiện khi đọc được (như tốc độ đọc). Bật/tắt `SpeakingEnabled` (mặc định bật) ngay, tô "đang chọn" khi bật. Tắt thì game không đọc tự động; nút loa vẫn đọc |
| Sao chép từ | ✓ | ✓ nhưng không làm gì khi khối > 1 thẻ | ✓ | ✓ | ✓ | `từ(phiên âm)[ghi chú]` + ",\n" + `nghĩa(phiên âm)[ghi chú]`; không chép giống, ví dụ; toast "Copied". Không có thẻ hiện tại thì không làm gì |
| Cài đặt game | tắt | tắt | tắt | ✓ | ✓ | Tắt ở game chỉ có kiểu hiển thị (Q-B1). Hộp thoại không đóng bằng Back/chạm ngoài, chỉ Huỷ/OK; game tạm dừng khi mở, chạy tiếp khi đóng; OK mới lưu rồi `updateAfterSettingsChanging` (làm mới game đang chạy) |
| Trợ giúp | ✓ | ✓ | ✓ | ✓ | ✓ | Hộp thoại một nút OK với mô tả game (`game_help_learn_it`, `_pair_it`, `_select_it`, `_check_it`, `_type_it`); tạm dừng game khi mở |

"Thẻ hiện tại" = `getCurrentRecord()`: Review là thẻ đang xem; Guess/Recall/Fill là thẻ của câu đang hỏi (vòng có đúng 1 thẻ); Match là khối nhiều thẻ nên null (trừ khối 1 thẻ).

### 12.3 Cài đặt game theo game

| Game | Nội dung (Learn) | Khoá MemoX có sẵn | Ghi chú |
|---|---|---|---|
| Review | "Show": Ảnh + chữ / Chỉ ảnh / Chỉ chữ | — | Phụ thuộc Q-B1 (ảnh) |
| Match | "Show" (3 lựa chọn) + công tắc "hiện ảnh ở phía tiếng mẹ đẻ" (mặc định bật) | — | Phụ thuộc Q-B1; app chưa có ngôn ngữ mẹ đẻ → Q-B6 |
| Guess | "Show" (3 lựa chọn) | — | Q-B1 |
| Recall | "Show" + **giới hạn giờ** (giây, mặc định 10; + không trần, − không dưới 1) | `game.recall.timer_seconds` | Q-B6 chốt: theo APK, ≥ 1; `0` đã lưu đọc thành 10 (§13.5) |
| Fill | "Show" + **phân biệt hoa thường** (ô chọn) + **dấu tách đáp án** (phẩy, chấm phẩy) | `game.fill.case_sensitive` (mới, theo ngôn ngữ), `game.fill.separators`; `game.fill.case_mode` cũ chỉ còn đọc để chuyển | Q-B6 chốt: bật/tắt theo ngôn ngữ, `auto` đọc thành theo ngôn ngữ (§13.5) |

Mọi hộp thoại: lựa chọn đang lưu được chọn sẵn khi mở; Huỷ không lưu gì.

### 12.4 Tiến độ (giống nhau ở 5 game)

**APK:** `x = (int)(100 × S / N)`. N = số từ của tập game đang chạy (BR-WSEL-011). S = tổng `State.getGameLearningProgress` của các từ đó, với `getGamesSize() / getActualGameSize()` là phép **chia nguyên** (EVD-LSEQ-052), nên mỗi từ góp 0 hoặc 1: góp 1 khi đã có LAST hoặc đã qua đủ số game đang bật. Thanh cập nhật ở `onBeforeShow`, không cập nhật sau câu trả lời cuối của một game. Bản trước của mục này chép nhầm thành phép chia có phần lẻ `min(1, g(c)/G)`; đã sửa 2026-11-18.

**MemoX** (chủ dự án 2026-11-18, công thức chuẩn ở [`study-progress-test-scenarios.md`](study-progress-test-scenarios.md) §2): `x = floor(100 × |learned| / |queue|)`. `learned` là các thẻ đã qua game bật cuối (`steps` cuối của snapshot) **trong phiên này**, lưu trong snapshot v4; mẫu số là `queue` ở mọi game, kể cả Review. Lệch APK (S): phiên mới luôn từ 0 %; mẫu số cả cửa sổ; hiện 100 % trong 600 ms trước màn kết thúc. "Tôi quên" bỏ thẻ khỏi `learned`.

### 12.5 Đọc tự động: mặc định bật và giới hạn trình duyệt (Q-A2)

- Mặc định `speech.auto_read = true` (đổi `fallback` ở `features/preferences/domain/preferences.ts:109`); giá trị đã lưu của tài khoản được giữ. Không cần migration.
- **Lệch bắt buộc:** trình duyệt chặn `speechSynthesis.speak` khi trang chưa có lần chạm/bấm nào của người dùng (sau khi tải lại trang hoặc mở thẳng đường dẫn tới màn học; đi vào màn học bằng một lần bấm trong app thì đã có). Cách gần APK nhất: lượt đọc tự động bị chặn thì **bỏ qua lặng lẽ** (không toast, không hỏi, không đọc bù sau đó); game không chờ lượt đọc đó (đã được coi là "đọc xong" như luật §3). Từ lần chạm đầu trở đi mọi lượt đọc chạy như APK. Không thêm màn "chạm để bắt đầu" vì APK không có.
- Menu ⋮ → Đọc tự động và Cài đặt → Phát âm cùng sửa một khoá.

### 12.6 Acceptance criteria của khung

- **AC-F1** Ở cả 5 game của Học mới, thanh trên có ← · tên game · nút cỡ chữ · nút tốc độ đọc (chỉ khi đọc được ngôn ngữ từ vựng) · ⋮; không còn nút "Thẻ này", "n / N" và thanh các bước.
- **AC-F2** ⋮ có đúng các mục theo §12.2 cho từng game (Match không có Ẩn từ; Đọc tự động chỉ khi đọc được), theo thứ tự Ẩn từ · Đọc tự động · Sao chép từ · Cài đặt game · Trợ giúp.
- **AC-F3** Ẩn từ đổi `is_excluded` của thẻ hiện tại theo cả hai chiều, lưu ngay, mục hiện trạng thái đúng lần mở sau; thẻ vẫn ở trong phiên.
- **AC-F4** Sao chép từ ghi đúng định dạng §12.2 vào clipboard và hiện toast; không có thẻ hiện tại thì không làm gì.
- **AC-F5** Cài đặt game `disabled` ở Review, Match, Guess. Ở Recall: hộp thoại giới hạn giờ (giá trị đang lưu, + không trần, − dừng ở 1); ở Fill: ô phân biệt hoa thường theo ngôn ngữ đáp án và hai dấu tách. Huỷ không đổi gì; OK lưu và làm mới game; đồng hồ Recall dừng khi mở.
- **AC-F12** Giá trị cũ: `game.recall.timer_seconds = 0` đọc thành 10; `game.fill.case_mode` cũ không còn được đọc (Q-C1, chủ dự án 2026-11-17): ngôn ngữ chưa có giá trị riêng thì chỉ tiếng Đức phân biệt, với cả `auto`, `sensitive`, `insensitive` đã lưu. Đây là thay đổi hành vi với người đã chọn `sensitive`/`insensitive`; unit test phải có ba trường hợp đó.
- **AC-F6** Trợ giúp hiện mô tả của game đang chạy, một nút OK; Recall dừng đồng hồ khi mở.
- **AC-F7** Hàng tiến độ hiện thanh và "x%" theo §12.4 và `study-progress-test-scenarios.md` §2; x tăng đúng khi một thẻ qua game bật cuối, đứng yên ở các game trước (unit test: cắt phần lẻ, rỗng = 0, mở lại giữ x, "Tôi quên" bớt x).
- **AC-F8** Tài khoản chưa lưu `speech.auto_read` thì đọc tự động bật; tài khoản đã lưu `false` vẫn tắt. Lượt đọc bị trình duyệt chặn không làm hỏng luồng game và không hiện lỗi.
- **AC-F9** ← đóng màn học ngay ở mọi game, không hỏi.
- **AC-F11** (sửa theo QĐ1) Lần đầu tài khoản thấy nút tốc độ đọc (không trùng lần hiện hướng dẫn vuốt của Review), hiện gợi ý trỏ vào nút; chạm/phím bất kỳ thì tắt; lần sau không hiện (Q-B3).
- **AC-F10** 360 px: thanh trên không tràn với tên game dài nhất và chữ Hàn; mọi nút ≥ 44 px, có `aria-label`; axe sạch.

### 12.7 Traceability của khung

| AC | Rule | Tầng / file | Test |
|---|---|---|---|
| F1, F9, F10 | BR-GSES-020/021 | `features/study/ui/study-session-frame.tsx`, `components/new-learning-session-view.tsx`, i18n | component test khung; e2e `study-layout`, `a11y-learner`, `visual-study` |
| F2, F3 | BR-GSES-020/021, BR-SRS-044 | khung + đường ghi `is_excluded` hiện có (repository thẻ) | component test theo game; e2e `card-menu.spec.ts` (viết lại) |
| F4 | BR-GSES-024 | hàm thuần `copyCardText` (domain study) | unit |
| F5 | BR-GSET-002/003/008/009/013, BR-GSES-022 | `ui/study-game-menu.tsx`, `ui/study-game-settings-dialog.tsx` (mới) | component test; e2e Recall tạm dừng |
| F12 | BR-GSET-008/013 | `features/preferences/domain/{preferences,game-preference-values}.ts`, chấm Fill ở `features/study/domain` | unit chuyển đổi |
| F11 | BR-GSES-027(a), QĐ1 | `ui/speech-rate-hint.tsx`, `hooks/use-first-run-hint.ts`, `preferences.ts` (`game.speech_rate_hint_seen`) | component test: cờ tài khoản, cờ `localStorage`, cả hai chưa có |
| F6 | BR-GSES-021/022 | hộp thoại trợ giúp, i18n `study.help.*` | component test |
| F7 | BR-GSES-034 | domain `gameLearningPercent`, đọc `card_completed_games` khi mở phiên | unit; e2e |
| F8 | BR-GSES-023, BR-GSCR-005 | `features/preferences/domain/preferences.ts:109`, `shared/hooks/use-auto-read` | unit (fallback, giá trị đã lưu; speak bị chặn) |

### 12.8 Câu hỏi mới của khung (khuyến nghị giống APK nhất)

**Đã trả lời 2026-11-17:** Q-B4 theo khuyến nghị (làm sau Học mới), Q-B5 theo khuyến nghị (tạm ở góc trên phải ô từ vựng), Q-B6 theo khuyến nghị kèm luật chuyển giá trị đã lưu. Luật: BUSINESS_RULES §2.4, §2.5, §3.4, §3.5; AC và phân việc: §13. Nội dung câu hỏi giữ lại dưới đây để tra.

- **Q-B4. Các chế độ Ôn tập** (Ôn tập, Ôn sớm, Kiểm tra, Một game) đang dùng chung menu "Thẻ này" (§2.4). APK dùng **cùng** `game_menu` cho Repeat/Check/Simple (BR-GSES-021: dispatch giống hệt), nhưng hàng tiến độ của chúng khác (thanh trượt theo thẻ, "n / N", trạng thái hộp; BR-GSES-034). Khuyến nghị: áp thanh trên và menu ⋮ của §12.1–12.3 cho cả chế độ Ôn tập, giữ hàng tiến độ riêng của chúng theo APK; làm sau Học mới.
- **Q-B5. Vị trí bút chì ở Guess/Recall/Fill.** Bỏ "Sửa thẻ" khỏi menu làm việc sửa thẻ chuyển lên thân thẻ (APK: `showEditButton="true"` trong `game_guessit.xml`, `game_recallit.xml`, `game_typeit.xml`). Khuyến nghị: làm theo APK; SA/BA đặc tả vị trí từng game khi tới đặc tả thân game; trong lúc chờ, đặt ở góc trên phải ô từ vựng như Review.
- **Q-B6. Cài đặt game lệch giá trị:** Recall app cho 0 = tắt đồng hồ, APK không xuống dưới 1; Fill app có `auto` theo ngôn ngữ, APK chỉ bật/tắt phân biệt hoa thường; Match có công tắc ảnh phía tiếng mẹ đẻ mà app chưa có ảnh/ngôn ngữ mẹ đẻ. Khuyến nghị: hộp thoại theo APK (Recall − dừng ở 1; Fill một ô chọn, bỏ `auto`; Match có công tắc khi có ảnh). Đổi giá trị đã lưu (`0`, `auto`) cần luật chuyển đổi: `0` → 10 (mặc định APK), `auto` → theo ngôn ngữ như hiện nay rồi lưu thành bật/tắt. Cần chủ dự án quyết vì đổi hành vi đang có.

## 13. Quyết định 2026-11-17 (đợt 2 của đặc tả): Q-B4, Q-B5, Q-B6, QĐ1..QĐ4

Chủ dự án trả lời 2026-11-17. Luật đã ghi vào `docs/product/business-rules.md` (§2.3, §2.4, §2.5, §3.1, §3.4, §3.5), mỗi ý đánh dấu **L**/**S** và "chưa cài đặt". Cảnh báo đa tab (QĐ3) có file riêng: [`session-multitab.md`](session-multitab.md). Q-B4 chỉ ghi luật, **chưa giao việc** (làm sau Học mới).

Quy ước file: mỗi file vẫn một chủ như §10. File đánh dấu **(trùng)** đã có trong danh sách đợt 1 của **cùng** chủ, nên chỉ là thêm phạm vi cho phiên đó, không có hai chủ. File không đánh dấu là file mới với chủ đó.

### 13.1 QĐ1 — Cờ "đã xem hướng dẫn" theo tài khoản (**S**, thay thế)

- **AC-D1** Given tài khoản chưa có `game.review.swipe_hint_seen` và máy chưa có cờ `localStorage`, When Review hiện lần đầu, Then ghi `game.review.swipe_hint_seen = true` vào `user_preferences` và cờ `localStorage` **trước** khi vẽ lớp phủ (AC-R23).
- **AC-D2** Given máy 1 đã xem (tài khoản đã ghi), When máy 2 của cùng tài khoản mở Review sau khi đồng bộ về, Then không hiện lớp phủ.
- **AC-D3** Given `localStorage` của máy đã có cờ nhưng tài khoản chưa (máy dùng app trước QĐ1), Then không hiện lớp phủ (một nguồn đã xem là đủ).
- **AC-D4** Given đọc `localStorage` ném lỗi (chế độ riêng tư), Then chỉ dựa vào tài khoản; Given đọc preference lỗi, Then coi như đã xem, không chặn học.
- **AC-D5** Như AC-D1..D4 cho gợi ý nút giọng đọc với `game.speech_rate_hint_seen` (AC-F11).

Phân việc:
- **BE: đã có** (nhánh `-be` @b7d8da58): `features/preferences/domain/preferences.ts` có `game.review.swipe_hint_seen`, `game.speech_rate_hint_seen` (boolean, `fallback: false`), test ở `data/preferences-repository.test.ts`. Không còn việc BE cho QĐ1. Không đổi schema.
- **UI:** `apps/web/src/features/study/hooks/use-first-run-hint.ts` + `.test.ts` (mới; đọc preference qua `@/features/preferences` và `localStorage` trong try/catch, trả `{ show, markSeen }`); `ui/review-swipe-hint.tsx` **(trùng)**, `ui/speech-rate-hint.tsx` **(trùng)** dùng hook này.
- **Test:** unit hook (4 trường hợp AC-D1..D4); unit `preferences.test.ts` (fallback); e2e Tester: `localRows` của `user_preferences` có dòng sau lần đầu, mở trang mới cùng tài khoản không thấy lớp phủ.

### 13.2 QĐ2 — Màn rộng: **bị bác** (**S**)

Chủ dự án bác 2026-11-17 sau khi xem ảnh ("Xấu quá, để dọc như cũ"), lý do thẩm mỹ. Ở mọi độ rộng hai ô xếp dọc như AC-R13; không dùng bố cục xoay ngang của APK (`layout-land/game_reviewit_item.xml`). Lệch APK có chủ ý, **S**. Không có việc code; AC-D6..D8 bỏ. UI không đổi `study-panels.tsx` / `review-pager.tsx` cho mục này (nếu đã làm theo bản trước thì gỡ). Tester: một ảnh ở khung 1280 px (sáng) kiểm hai ô vẫn xếp dọc (ô từ vựng ở trên, cùng `left`, khoảng cách 6 px), không phải ảnh `md`/1440 của bản trước.

### 13.3 QĐ3 — Hai tab / hai máy

Xem [`session-multitab.md`](session-multitab.md) (AC-M1..M14, traceability, phân việc BE/UI/Tester, câu hỏi M1..M4).

### 13.4 QĐ4 — Toast Hoàn tác khi Ẩn từ (**S**, bổ sung)

- **AC-D9** Given thẻ chưa bị loại, When chọn ⋮ → Ẩn từ, Then `is_excluded = true`, toast "Đã loại khỏi ôn tập" có nút **Hoàn tác**.
- **AC-D10** When bấm Hoàn tác (kể cả khi game đã sang thẻ khác), Then `is_excluded` của **đúng thẻ đó** trở lại giá trị trước, mục Ẩn từ lần mở sau hiện đúng trạng thái; không hiện thêm toast có nút.
- **AC-D11** Given thẻ đang bị loại, When chọn Ẩn từ, Then `is_excluded = false`, toast "Đã đưa lại vào ôn tập" có Hoàn tác (đảo lại).
- **AC-D12** Ghi lỗi thì toast lỗi, không có nút Hoàn tác. Nút Hoàn tác ≥ 44 px, đọc được bằng trình đọc màn hình, toast không che thanh trên (360 px).

Phân việc:
- **UI:** `apps/web/src/features/study/hooks/use-card-actions.ts` **(trùng)** + test (mới `use-card-actions.test.ts`): toast của `useToast` với `actionProps`; Hoàn tác gọi `ProgressMaintenanceRepository.setExcluded([cardId], giá trị trước)` (có sẵn trong `@/features/srs`); `l10n/messages/study.ts` **(trùng)**: `study.card.excluded`, `study.card.included`, `study.card.undo`.
- **BE:** không có (đường ghi có sẵn).
- **Test:** hook test (bật, tắt, hoàn tác, lỗi); e2e Tester: `card-menu.spec.ts` đọc `localRows` của `card_progress.is_excluded` trước/sau Hoàn tác.

### 13.5 Q-B6 — Cài đặt game theo APK (**L**; đổi hành vi của người đang dùng)

Luật: BUSINESS_RULES §2.5 (*Cài đặt game*, *Chuyển giá trị đã lưu*), §3.4, §3.5. AC của hộp thoại trong game và của chuyển đổi: **AC-F5**, **AC-F12** (§12.6); phân việc BE/UI đã ở §10 (`game-preference-values.ts`, `preferences.ts`, `fillCaseSensitive`, `ui/study-game-settings-dialog.tsx`, `ui/game-settings-section.tsx`). Mục này chỉ thêm AC cho màn Cài đặt → Game và cho việc báo thay đổi hành vi.

**Thay đổi hành vi của người đang dùng:** ai đã tắt đồng hồ Recall (`0`) sẽ có lại đếm ngược 10 giây ở phiên mở sau; lựa chọn "Tự động" của Fill biến mất khỏi Cài đặt (cách chấm của người dùng `auto` không đổi). Không có migration: chuyển đổi làm lúc **đọc**; dòng đã lưu chỉ đổi khi người học lưu giá trị mới.

- **AC-D13** Cài đặt → Game: giới hạn giờ của Recall chỉnh bằng − / + từng 1 giây, − tắt (`disabled`) ở 1, + không trần; giá trị đang lưu (sau chuyển đổi) hiện sẵn; không còn lựa chọn "Tắt". Cùng khoá với hộp thoại Cài đặt game của Recall.
- **AC-D14** Cài đặt → Game: một ô chọn "Phân biệt chữ hoa/thường" cho mỗi ngôn ngữ có trong các bộ thẻ của người học (`select-speech-languages.sql` có sẵn), trạng thái theo `fillCaseSensitive`; đổi một ô chỉ ghi giá trị của ngôn ngữ đó vào `game.fill.case_sensitive`. Không còn lựa chọn ba giá trị.
- **AC-D15** Recall luôn có đồng hồ ở Học mới và mọi chế độ ôn (`recallTimerSeconds` không còn `null`).
- **AC-D16** 360 px: hàng − / + và danh sách ô chọn không tràn với tên ngôn ngữ dài; nút ≥ 44 px, có nhãn; axe sạch (sáng, tối).

Phân việc thêm (ngoài §10):
- **BE:** phần lớn **đã có** (nhánh `-be` @b7d8da58): `game.fill.case_sensitive` + `isCaseSensitiveByLanguage`, đọc `0` thành 10 (`readRecallTimerSeconds`, validator ≥ 1), `fillCaseSensitive` đặt ở `domain/fill-answer.ts` (không phải `game-options.ts`) kèm test, `gameOptions` nhận `fillCaseByLanguage`. **Còn thiếu (nhỏ):** `GameOptions.recallTimerSeconds` vẫn kiểu `number | null` với chú thích "null = no countdown"; đổi thành `number` và sửa test (AC-D15). Không bắt buộc cho hành vi vì validator đã chặn 0. **Còn thiếu (Q-C1):** bỏ `legacyMode`/`legacyCaseMode` khỏi `fillCaseSensitive` và `gameOptions` (§13.9).
- **UI:** `hooks/use-game-options.ts` **đã có** (BE truyền `fillCaseByLanguage` ở b7d8da58; ngôn ngữ do `fill-answer` nhận lúc chấm). Còn: `app/dev/redesign-lab/settings-lab.tsx` (fixture theo khoá mới); `ui/recall-game.tsx` chỉ chỗ đang xử lý `null` = không đồng hồ (sau khi BE đổi kiểu).
- **Test:** unit `game-options.test.ts` (không còn `null`; chữ hoa/thường theo ngôn ngữ); component test `game-settings-section.test.tsx` (stepper dừng ở 1, ô chọn theo ngôn ngữ, ghi đúng khoá); e2e Tester: tài khoản có `game.recall.timer_seconds = 0` thấy đồng hồ 10 giây.

### 13.6 Q-B5 — Bút chì trên thẻ ở Review, Guess, Recall, Fill (**L**)

- **AC-D18** Ở Học mới, Guess, Recall và Fill có nút bút chì ở góc trên phải ô từ vựng đang hiện (Guess: ô câu hỏi; Recall, Fill: ô của thẻ), ≥ 44 px, `aria-label` "Sửa thẻ"; Match không có. Menu ⋮ không có mục Sửa (AC-F2).
- **AC-D19** Bấm bút chì mở hộp thoại sửa thẻ hiện có; game tạm dừng (Recall dừng đồng hồ, Guess/Fill không nhận phím); đóng thì chạy tiếp.
- **AC-D20** Lưu thì chữ mới hiện ngay ở câu đang hỏi (Guess: cả lựa chọn có chữ của thẻ đó), câu không bị chấm, tiến độ của thẻ không đổi. Review: lưu thì tính thẻ (AC-R14).
- **AC-D21** Các chế độ Ôn tập giữ menu "Thẻ này" (có Sửa) cho tới Q-B4.

Phân việc:
- **UI:** `apps/web/src/features/study/ui/study-panels.tsx` **(trùng)** (nút bút chì trong ô dùng chung, prop `onEdit` tuỳ chọn); `ui/guess-game.tsx`, `ui/recall-game.tsx`, `ui/fill-game.tsx` + test (truyền `onEdit`, tạm dừng khi mở; ngoài phạm vi "thân game" của đợt 1 nhưng chỉ đụng chỗ nút này); `hooks/use-card-edit.tsx` nếu cần trạng thái mở; `components/new-learning-session-view.tsx` **(trùng)**. Không đụng `ui/study-card-menu.tsx` (Ôn tập còn dùng).
- **BE:** không có (đường sửa thẻ `data/card-text-edit.ts` có sẵn).
- **Test:** component test từng game (có nút, mở hộp thoại, Recall dừng đồng hồ, chữ mới hiện); e2e Tester: `card-menu.spec.ts` viết lại cho bút chì.

### 13.7 Q-B4 — Ôn tập dùng khung của APK (**L**, chưa giao)

Luật ở BUSINESS_RULES §2.4. Khi giao: thanh trên và menu ⋮ dùng lại `study-session-frame.tsx` / `study-game-menu.tsx` của Học mới, hàng tiến độ riêng ("n / N" và trạng thái hộp) trong `ui/study-mode-frame.tsx`; SA/BA viết AC chi tiết lúc đó.

### 13.8 Traceability

| AC | Luật | Tầng / file | Test |
|---|---|---|---|
| D1..D5 | BR §2.5 (QĐ1), §3.1, BR-GSES-027 | `preferences.ts`; `hooks/use-first-run-hint.ts`; `ui/review-swipe-hint.tsx`, `ui/speech-rate-hint.tsx` | unit hook, unit preferences; e2e lần đầu + trang thứ hai |
| (D6..D8 bỏ) | BR §3.1 (QĐ2 bị bác, **S**) | không đổi code | ảnh 1280 px: hai ô dọc |
| M1..M14 | BR §2.3 (QĐ3) | xem `session-multitab.md` §6 | xem `session-multitab.md` §6 |
| D9..D12 | BR §2.5 (QĐ4), BR-SRS-044 | `hooks/use-card-actions.ts`, i18n | hook test; e2e `card-menu.spec.ts` |
| D13..D16 (+ F5, F12) | BR §2.5, §3.4, §3.5 (Q-B6), BR-GSET-008, BR-GSET-013, BR-TYPE-006 | `domain/game-options.ts`, `hooks/use-game-options.ts`, `ui/game-settings-section.tsx` (+ file của §10) | unit `game-options`; component Cài đặt; e2e đồng hồ |
| D18..D21 | BR §2.5 (Q-B5), BR-REVW-013 | `ui/study-panels.tsx`, `ui/guess-game.tsx`, `ui/recall-game.tsx`, `ui/fill-game.tsx` | component test từng game; e2e |

### 13.9 Câu hỏi đã trả lời (chủ dự án 2026-11-17)

- **Q-C1. Fill: `sensitive`/`insensitive` đã lưu: BỎ**, theo mặc định Lexilize (khác khuyến nghị "giữ"). Ngôn ngữ chưa có giá trị riêng thì chỉ tiếng Đức phân biệt. Thay đổi hành vi với người đang dùng; ghi ở BUSINESS_RULES §2.5, §3.5 và AC-F12. **Việc BE còn lại:** b7d8da58 đang cài `legacyMode` (`fillCaseSensitive(lang, byLanguage, legacyMode)`, `gameOptions` truyền `legacyCaseMode`): bỏ tham số này và bỏ đọc `game.fill.case_mode` khi chấm; sửa test `fill-answer.test.ts`, `game-options.test.ts` (thêm ca `sensitive` cũ → tiếng Anh không phân biệt, `insensitive` cũ → tiếng Đức phân biệt).
- **Q-C2. Recall: một giá trị chung** cho mọi chế độ (lệch Lexilize, **S**). Không có việc.
- Đa tab: M1..M4 đã trả lời, xem [`session-multitab.md`](session-multitab.md) §8.

## 14. Máy không đọc được ngôn ngữ, giọng đọc lỗi (SA/BA 2026-11-17, đề xuất, chưa cài đặt)

Nguồn: báo cáo của Tester. `speech.auto_read` nay mặc định bật (Q-A2), nên trên máy không có giọng cho ngôn ngữ của từ vựng (Chromium headless, nhiều máy thật), lượt đọc tự động làm hiện hộp thoại "Không đọc được <ngôn ngữ>". Hộp thoại che màn học, và e2e phải gắn stub `speechSynthesis` vào `openSignedIn`. Luật: BUSINESS_RULES, mục "Máy không đọc được ngôn ngữ, hoặc giọng đọc lỗi" (cạnh mục Đọc tự động).

### 14.1 APK làm gì

| Tình huống | Đường tự động (game tự đọc) | Nút loa (người học bấm) | Nguồn |
|---|---|---|---|
| Engine **không đọc được** ngôn ngữ | Host gọi `presenter.onSpeakLanguageNotSupported` thay cho lượt đọc. Không đọc, **không có thông báo**. Game đi tiếp (Guess, Recall, Fill, Match chuyển ngay khi `moveNextState = NONE`; Review không làm gì). | Nút loa **không hiện** (Guess: loa trên ô câu hỏi chỉ hiện khi engine đọc được; dòng thẻ ở màn bộ thẻ cũng vậy). Nút tốc độ đọc và mục "Đọc tự động" của ⋮ cũng ẩn (`isVisibleTTSMenuItem`). | BR-TTSE-034; FEAT-GAME-GUESSIT rules:203, usecases:350, tests:137; FEAT-GAME-REVIEWIT evidence:767; FEAT-CATEGORY-SCREEN rules:101; FEAT-GAME-SESSION rules:406 |
| Đọc được nhưng **giọng báo lỗi** (`onSpeakError`) | Màn có focus thì mở hộp thoại **chọn giọng** cho ngôn ngữ TTS của màn, **mỗi lần** lỗi (không gộp). Game không xử lý lỗi; engine phát tín hiệu skip/error để vòng chơi không kẹt. | Như đường tự động. | BR-TTSE-025, BR-TTSE-034, FEAT-TTS-SETTINGS rules:317 |
| Tắt "Đọc tự động" | `onSpeakMuted`: không đọc, game đi tiếp. | Nút loa luôn đọc; nếu engine bỏ qua (`onSpeakSkipped`) thì toast "đọc từ đang tắt" **chỉ** cho lượt bấm nút. | BR-TTSE-034 |
| Tự phát / Player | Ngôn ngữ không đọc được: bỏ qua cả lượt đọc lẫn khoảng chờ. | — | BR-TTSE-034 (TtsPlayer), FEAT-PLAYER rules:94 |

Kết luận: APK **không bao giờ** báo khi máy không có giọng; nó ẩn mọi điều khiển giọng đọc và đi tiếp. Hộp thoại chỉ xuất hiện khi một giọng đang có bị lỗi.

### 14.2 App hiện làm gì (đối chiếu code @8ee46fed)

- `shared/lib/speech.ts:106` `speak`:
  - khi danh sách giọng **không rỗng** mà không có giọng nào cùng ngôn ngữ thì báo `noVoice`, nhưng vẫn gọi `speechSynthesis.speak`;
  - `onerror` khác `canceled`/`interrupted`/`not-allowed` thì báo `error`;
  - hàm không phân biệt đường tự động với nút loa.
- `app/shell/speech-problem-dialog.tsx`: hiện hộp thoại cho mỗi cặp (loại, ngôn ngữ), mỗi cặp một lần trong một lần mở app, có nút "Mở cài đặt giọng đọc".
- `shared/hooks/use-auto-read.ts` (`useAutoRead`, `useReadAloud`): gọi `speak` mỗi khi `auto_read` bật, **không** kiểm ngôn ngữ có đọc được không.
- `features/study/ui/study-panels.tsx:131` `SpeakButton`: hiện khi trình duyệt có `speechSynthesis` (`speakFace`), **không** theo ngôn ngữ.
- `features/study/hooks/use-speech-controls.ts:49` `canRead`: đã có phép đo đúng (có giọng cùng ngôn ngữ gốc), nhưng chỉ dùng cho nút tốc độ đọc và mục Đọc tự động.
- Trên Chromium headless, danh sách giọng rỗng nên `noVoice` không bắn. Lượt đọc vẫn chạy rồi lỗi (`synthesis-failed`), báo `error`, và hộp thoại hiện ở lượt đọc tự động đầu tiên.

Lệch APK:
- (1) Đường tự động vẫn đọc và gây hộp thoại khi máy không đọc được ngôn ngữ.
- (2) Nút loa hiện ở ngôn ngữ không đọc được.
- (3) Hộp thoại lỗi chỉ hiện một lần mỗi ngôn ngữ, APK hiện mỗi lần lỗi. **Đổi theo APK** (Q-AU1, chủ dự án 2026-11-18): hiện mỗi lần lỗi.

### 14.3 Acceptance criteria

- **AC-S1** Given `auto_read` bật và máy không có giọng cho ngôn ngữ của từ vựng (gồm danh sách giọng rỗng), When game tới lúc đọc (bảng "Đọc to từ vựng", §3), Then không gọi `speechSynthesis.speak`, không hiện hộp thoại hay toast, và game đi tiếp như khi đọc xong (Guess/Fill vẫn giữ khoảng báo đúng tối thiểu; Match mở khoá ngay sau cặp đúng).
- **AC-S2** Given AC-S1, Then nút loa trên thẻ học (Review, Guess, Recall, Fill) không hiện, cùng với nút tốc độ đọc và mục Đọc tự động (AC-F1, AC-F2 đã có).
- **AC-S3** Given giọng của ngôn ngữ nạp muộn (sự kiện `voiceschanged`), When danh sách giọng có ngôn ngữ đó, Then nút loa hiện và lượt đọc tự động kế tiếp được đọc. Không đọc bù lượt đã bỏ qua.
- **AC-S4** Given ngôn ngữ đọc được, When lượt đọc (tự động hoặc nút loa) lỗi do giọng (không phải `canceled`/`interrupted`/`not-allowed`), Then hộp thoại "Không đọc được <ngôn ngữ>" hiện (nếu trang đang có focus), và game đã đi tiếp, không chờ hộp thoại. Lỗi kế tiếp (thẻ sau, cùng ngôn ngữ) sau khi đã đóng hộp thoại thì hộp thoại hiện lại; lỗi trong lúc hộp thoại đang mở thì không mở thêm hộp thoại thứ hai. Áp cả cho Tự phát. (sửa theo Q-AU1, chủ dự án 2026-11-18; trước đó: một lần mỗi ngôn ngữ, Q-D1)
- **AC-S5** Lượt đọc bị trình duyệt chặn khi chưa có lần chạm (`not-allowed`, §12.5) vẫn lặng lẽ như AC-F8.
- **AC-S6** E2E: không cần stub `speechSynthesis` toàn cục để màn học chạy. Spec nào cần kiểm việc đọc thì tự gắn stub có giọng.

### 14.4 Traceability và phân việc

| AC | Luật | File | Test |
|---|---|---|---|
| S1, S3, S5 | BR mục "Máy không đọc được", BR-TTSE-034 | `shared/lib/speech.ts` (BE); `shared/hooks/use-auto-read.ts` (UI) | unit `speech.test.ts` (hàm đo); `use-auto-read` test: không giọng → `speak` không được gọi, `then` vẫn chạy sau `minMs` |
| S2, S3 | BR-TTSE-034, GuessIt tests:137 | `features/study/ui/study-panels.tsx` `SpeakButton`; hook mới `shared/hooks/use-can-speak.ts` (UI) | component test: không giọng → không có nút; `voiceschanged` → có nút |
| S4 | BR-TTSE-025 (**L**, Q-AU1) | `app/shell/speech-problem-dialog.tsx` (bỏ khử trùng theo ngôn ngữ; W-10) | `speech-problem-dialog.test.tsx`: hai lỗi liên tiếp sau khi đóng → hai lần hiện; lỗi khi đang mở → một hộp thoại; trang không có focus → không hiện |
| S6 | — | `e2e/support.ts` (Tester, chủ của file) | spec học chạy không stub; một spec có stub lỗi kiểm AC-S4 |

- **BE** (`shared/lib/speech.ts` + `.test.ts`):
  - thêm `canSpeakLanguage(lang: string): boolean`, cùng phép đo với `use-speech-controls.ts:49`: có `speechSynthesis` và có giọng cùng ngôn ngữ gốc; danh sách rỗng thì `false`;
  - thêm `onVoicesChanged(listener): () => void` bọc sự kiện `voiceschanged`;
  - `speak` giữ nguyên hợp đồng và cách báo `noVoice`/`error`. Đường tự động và nút loa đã lọc trước bằng `canSpeakLanguage`, nên `noVoice` chỉ còn là lưới an toàn.
  - Không đụng `hooks/`, `ui/`, `app/`.
- **UI**:
  - `shared/hooks/use-auto-read.ts` + test: `useAutoRead`, `useReadAloud` bỏ qua lượt đọc khi `!canSpeakLanguage(lang)`, coi như đọc xong (vẫn tôn trọng `minMs`).
  - `shared/hooks/use-can-speak.ts` (mới) + test: trả `canSpeakLanguage(lang)` và đánh giá lại theo `onVoicesChanged`.
  - `features/study/ui/study-panels.tsx`: `SpeakButton` ẩn khi `!useCanSpeak(lang)`.
  - `features/study/hooks/use-speech-controls.ts`: dùng helper chung thay cho phép đo riêng.
  - Không đụng `shared/lib/speech.ts`, `e2e/**`.
- **Tester**: bỏ stub toàn cục trong `openSignedIn` khi UI/BE xong; giữ stub có giọng dưới dạng tuỳ chọn của từng spec; thêm spec AC-S1 (không stub → không hộp thoại, game đi tiếp) và AC-S4 (stub giọng lỗi → hộp thoại mỗi lần lỗi, Q-AU1).

### 14.5 Câu hỏi cho chủ dự án (khuyến nghị kèm theo)

- **Q-D1. Hộp thoại lỗi giọng: mỗi lần lỗi (như APK) hay một lần mỗi ngôn ngữ trong một lần mở app (như app hiện nay)?** Khuyến nghị: **giữ một lần mỗi ngôn ngữ** (**S**). Trên web lỗi giọng thường lặp ở mọi thẻ; hiện mỗi lần thì mỗi thẻ bị chặn một lần, trong khi APK chỉ mở hộp thoại khi màn có focus và lỗi trên Android hiếm hơn. **✅ Đã chốt (Q-AU1, 2026-11-18): như APK, mỗi lần lỗi.**
- **Q-D2. Áp luật "không đọc được thì bỏ qua lặng lẽ" cho Tự phát?** Khuyến nghị: **có**. Player của APK cũng bỏ qua cả lượt đọc lẫn khoảng chờ khi ngôn ngữ không đọc được. Phần việc nằm ở `features/autoplay` (UI) và sẽ giao riêng sau khi chủ dự án đồng ý. **✅ Đã chốt (Q-AU5, 2026-11-18), kèm đính chính:** Player của APK bỏ qua lượt đọc nhưng **vẫn chờ đủ hai khoảng** (BR-PLYR-008). Không có giọng: lặng lẽ, giữ khoảng chờ. Giọng lỗi: hộp thoại mỗi lần lỗi như các game. Xem `study-modes-open-questions.md` Q-AU5.

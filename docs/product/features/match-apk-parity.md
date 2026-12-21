# Ghép đôi (Match): đối chiếu với APK Lexilize

SA/BA, 2026-11-17. Trạng thái: **ĐẶC TẢ ĐÃ CHỐT, CHƯA CÀI ĐẶT** (Q-E1, Q-E2 đã trả lời 2026-11-17, §6).

Nguồn yêu cầu là báo cáo của chủ dự án, nguyên văn: "Match mode: cần điều tra lại action khi chọn đúng, chọn sai, cùng với thời điểm đọc đã đúng chưa? Hiện lúc trả lời đúng, chưa đúng lắm với apk. Lúc hiển thị success thì chờ đọc xong mới hiển thị success. Rồi ô success không mất đi".

Luật tóm tắt nằm ở `docs/product/business-rules.md` §3.2 và dòng Match của bảng "Đọc to từ vựng" (§3).

Nguồn APK đã đọc:
- `FEAT-GAME-PAIRIT/rules.yaml` BR-PAIR-001..017;
- mã dịch ngược: `game/learn/controls/togglebutton/ToggleCustomButton.java` (119–140, trạng thái vẽ), `controls/PairItButtons.java` (241–275, `setInvisible`), `view/GameView.java:63` (`setVisibilityView`), `view/PairItView.java` (97–98);
- drawable: `edit_word_frame`, `edit_word_pressed_background`, `edit_word_right_background`, `edit_word_wrong_background`.

## 1. APK, từng bước

| # | Tình huống | APK làm gì | Nguồn |
|---|---|---|---|
| P1 | Chạm ô chưa chọn | Ô sang trạng thái **đang chọn** (`ANY_PRESSED`: nền `fill.neutral`, viền 2 dp). Ô đang chọn khác của **cùng cột** bị bỏ chọn. Chấm chỉ khi cả hai cột đều có ô đang chọn. Phản hồi chạy ngay lúc **chạm xuống**, không chờ nhấc tay. | BR-PAIR-005, BR-PAIR-009 |
| P2 | Chạm lại chính ô đang chọn | Bỏ chọn, không chấm. | BR-PAIR-005 |
| P3 | Chạm ô khác cùng cột khi cột kia đã có ô | Ô mới thay ô cũ và được **chấm ngay**. | BR-PAIR-005 |
| P4 | Thứ tự chọn | Không quan trọng: chọn cột nào trước cũng được. | BR-PAIR-005/006 |
| P5 | Chấm | So **id thẻ** của hai ô; hai thẻ trùng chữ vẫn là hai cặp khác nhau. Câu trả lời được ghi **trước** mọi phản hồi trên giao diện, tính cho thẻ của ô ở cột từ vựng. | BR-PAIR-006, BR-PAIR-007 |
| P6 | **Ghép đúng: màu** | Hai ô sang **đúng** (`RIGHT_PRESSED`: nền `fill.success`, viền 1,5 dp `colorToggleButtonRightPressedBackground`) **ngay khi chạm**, trước khi đọc. | BR-PAIR-010, ToggleCustomButton:135 |
| P7 | **Ghép đúng: đọc và khoá** | Đọc từ vựng của thẻ ngay sau khi tô màu. Nếu có đọc và "sang tiếp khi đọc xong" bật (mặc định) thì **khoá mọi ô** tới khi đọc xong (`onSpeakDone`/`onSpeakSkipped`, hoặc màn quay lại foreground). | BR-PAIR-011 |
| P8 | **Ghép đúng: ẩn ô** | Đọc xong thì `moveNext`: mở khoá, rồi hai ô **ẩn đi** (`INVISIBLE`). Ô ẩn **vẫn giữ chỗ** nên không ô nào dịch, và bị tắt luôn. Ẩn **ngay, không có animation** (chỉ `view.post` → `setVisibility(4)`). Ô ẩn vẫn giữ màu "đúng" cho tới khối sau. | BR-PAIR-010, BR-PAIR-011, PairItButtons:241, GameView:63 |
| P9 | Không đọc (Đọc tự động tắt `onSpeakMuted`, ngôn ngữ không đọc được `onSpeakLanguageNotSupported`, hoặc "sang tiếp khi đọc xong" tắt) | `moveNext` chạy **ngay**: hai ô ẩn liền sau khi chạm, bàn không bị khoá. | BR-PAIR-011, BR-TTSE-034 |
| P10 | Đọc lỗi | Game không xử lý lỗi; engine phát tín hiệu skip để vòng chơi không kẹt. | BR-PAIR-011, BR-TTSE-034 |
| P11 | **Ghép sai** | Hai ô đang chọn sang **sai** (`WRONG_PRESSED`: nền `fill.error`, viền 1,5 dp). **Mọi** ô của khối bị khoá 700 ms. Không đọc, không rung. Hết 700 ms: bỏ chọn cả hai ô, mở khoá. Không có hàng đợi, không bỏ cặp; mỗi lần sai được ghi lại một câu trả lời. | BR-PAIR-008, BR-PAIR-009, BR-PAIR-013 |
| P12 | Hết khối | Khi số cặp đã ghép bằng số cặp của khối thì dựng **ngay** khối kế (xáo mới, các ô hiện lại, không có animation). Hết khối cuối thì sang game kế (Học mới) hoặc hỏi "học tiếp / dừng" (chế độ ôn). | BR-PAIR-012 |
| P13 | Khối ít hơn 5 cặp | Hàng thừa ẩn (`INVISIBLE`), giữ chỗ. Khối 1 cặp: hai ô luôn là một cặp. | BR-PAIR-001, BR-PAIR-010 |
| P14 | Điều khiển khác | Không có nút quên, bút chì hay nút loa trên ô. Menu không có Ẩn từ. Sao chép chỉ chạy khi khối có đúng 1 cặp. | BR-PAIR-013, BR-PAIR-017 |

## 2. App hiện tại (`apps/web/src/features/study/ui/match-game.tsx` @959afdf1)

Cùng component dùng cho Học mới (`components/study-mode-factory.tsx:87`) và các chế độ ôn (`features/review/components/review-games-view.tsx:41–57`).

| # | App làm gì | file:line | So với APK |
|---|---|---|---|
| A1 | Chọn / bỏ chọn trong cột; đủ hai cột thì chấm. | `match-game.tsx:80–87` | Giống P1–P4 (phản hồi lúc nhả chuột/nhấc tay vì dùng `onClick`: lệch nhỏ, chấp nhận). |
| A2 | Ghép đúng: giữ hai ô ở trạng thái **đang chọn** (`bg-accent`, vòng `selected`) trong lúc đọc. | `:95–97`, `:123` | **Lệch P6.** Ô chưa sang "đúng" lúc chạm. |
| A3 | Màu "đúng" (`bg-success-soft`, vòng success, dấu ✓) chỉ hiện khi thẻ đã vào `matchedIds`. `matchedIds` chỉ đổi sau `onPair`, mà `onPair` chỉ được gọi khi đọc xong (`readThen(..., () => onPair(..., true))`). | `:99–103`, `:107`, `:125` | **Lệch P6:** đúng như chủ dự án báo, "chờ đọc xong mới hiện success". |
| A4 | Ô đã ghép **vẫn hiện**, chữ mờ, nền thành công, có ✓ và nhãn ẩn "Đã ghép", ở trạng thái `disabled`. | `:116`, `:125`, `:143–144` | **Lệch P8:** đúng như báo, "ô success không mất đi". |
| A5 | Câu trả lời đúng được ghi (`onPair(true)`) **sau** khi đọc xong. Rời màn giữa lúc đọc thì cặp chưa được ghi. | `:99–103` | **Lệch P5** (APK ghi trước). Sửa theo Q-E1 (§6). |
| A6 | Khoá cả bàn trong lúc đọc (`reading`). | `:70`, `:81`, `:116` | Giống P7. |
| A7 | Không đọc (tắt hoặc không có giọng): `readThen` gọi `then` ngay. | `shared/hooks/use-auto-read.ts` (`useReadAloud`) | Giống P9 về thời điểm, nhưng vẫn mang lệch A3/A4. |
| A8 | Ghép sai: bỏ chọn ngay; hai ô tô `bg-destructive-soft` và vòng destructive trong 700 ms; cả bàn khoá; ghi câu trả lời sai ngay; không đọc. | `:89–93`, `:74–78`, `:124` | Giống P11 về nghiệp vụ. Khác hình thức: APK giữ hai ô ở trạng thái "sai" rồi mới bỏ chọn, app bỏ chọn ngay nhưng vẫn tô "sai", nên nhìn như nhau. |
| A9 | Hết khối: khối kế remount (key = vị trí khối), xáo mới. | `study-mode-factory.tsx:87–89` | Giống P12. |
| A10 | Hàng thừa của khối ngắn để trống (lưới 5 hàng). | `:156–161` | Giống P13. |
| A11 | Có vùng `role=status` báo "Sai" cho trình đọc màn hình. | `:163–165` | Bổ sung a11y, giữ. |

## 3. Đặc tả mới (theo APK)

Luật đầy đủ ở BUSINESS_RULES §3.2. Phần thay đổi so với app hiện tại:

1. Ghép đúng thì hai ô sang trạng thái **đúng** ngay khi chạm (nền và viền màu thành công, theo token `success` của theme). Không còn bước "đang chọn" trong lúc đọc.
2. Khoá cả bàn tới khi đọc xong; không đọc thì không khoá.
3. Đọc xong (hoặc không đọc) thì hai ô **ẩn đi**:
   - mờ dần khoảng **150 ms** rồi `invisible`, giữ chỗ trong lưới (Q-E2, chủ dự án 2026-11-17, **S**: APK ẩn ngay không hiệu ứng);
   - bật `prefers-reduced-motion` thì ẩn ngay, không mờ dần;
   - ô ẩn ra khỏi cây trợ năng và không focus được; trong lúc mờ dần ô đã `disabled`.
   - **Ghi câu trả lời đúng ngay lúc chạm** (Q-E1, chủ dự án 2026-11-17, như APK), không chờ đọc xong. Khối đang hiện được giữ tới khi đọc xong và mờ dần xong, kể cả khi cặp đó là cặp cuối và phiên đã chuyển sang khối hoặc game kế.
4. Bỏ dấu ✓ và nhãn "Đã ghép" trên ô, vì ô đã ẩn.
5. Mở lại phiên với `results.match` có sẵn: ô của thẻ đã ghép **ẩn**, không hiện "đúng".
6. Focus (lệch bắt buộc, APK không có bàn phím): ô đang focus bị ẩn thì focus chuyển sang ô còn hiện **đầu tiên** của cùng cột; cột hết ô thì sang ô đầu tiên còn hiện của cột kia. Hết khối thì focus về ô đầu của cột từ vựng ở khối mới.
7. Trình đọc màn hình (lệch bắt buộc): vùng `role=status` báo "Đúng" khi ghép đúng, "Sai" khi ghép sai.
8. Ghép sai giữ như hiện tại.

## 4. Acceptance criteria

- **AC-P1** Given hai ô của cùng một thẻ, When chạm ô thứ hai, Then **ngay trong khung hình đó** hai ô có trạng thái "đúng" (class màu success; `aria-pressed` vẫn true). Không có lúc nào hai ô ở trạng thái "đang chọn" sau lần chạm thứ hai.
- **AC-P2** Given AC-P1 và Đọc tự động bật, máy đọc được ngôn ngữ, Then từ vựng được đọc; trong lúc đọc mọi ô đều `disabled`; khi lượt đọc kết thúc (xong, lỗi hay hết giờ chờ của `speech.ts`), hai ô mờ dần khoảng 150 ms (ngay nếu giảm chuyển động) rồi có `invisible` (vẫn chiếm chỗ: các ô khác giữ nguyên `top`/`left`), ra khỏi cây trợ năng, và bàn mở khoá.
- **AC-P3** Given Đọc tự động tắt, hoặc ngôn ngữ không đọc được, When ghép đúng, Then hai ô ẩn ngay; bàn không bị khoá quá một khung hình.
- **AC-P4** Given ghép sai, Then hai ô ở trạng thái "sai", mọi ô `disabled` trong 700 ms, không đọc; sau 700 ms không còn ô nào được chọn và bàn mở khoá. Một câu trả lời sai được ghi cho thẻ của ô ở cột từ vựng.
- **AC-P5** Chạm lại ô đang chọn thì bỏ chọn, không chấm. Chạm ô khác cùng cột thì thay ô cũ; nếu cột kia đã có ô thì chấm ngay.
- **AC-P6** Cặp cuối của khối ẩn đi thì khối kế hiện ngay, xáo mới; khối cuối thì sang game kế. Lượt đọc của cặp cuối được đọc hết trước khi đổi khối (không bị cắt khi remount).
- **AC-P7** Mở lại phiên giữa khối: các thẻ trong `results.match` ẩn, phần còn lại chơi tiếp.
- **AC-P8** Focus không bị mất khi ô đang focus bị ẩn (theo §3 mục 6); `role=status` báo "Đúng"/"Sai".
- **AC-P9** (Q-E1) Câu trả lời đúng được ghi (`onPair(cardId, true)`) **ngay trong lần chạm thứ hai**, trước khi đọc. Rời màn giữa lúc đọc thì mở lại phiên thấy cặp đó đã ghép (ẩn). Cặp cuối của khối: transition sang khối hoặc game kế được lưu ngay, nhưng khối cũ vẫn hiện tới khi đọc xong và mờ dần xong, rồi mới đổi (lượt đọc không bị cắt).
- **AC-P12** (Q-E2) Có giảm chuyển động thì ô ẩn ngay; không có thì `opacity` chuyển trong khoảng 150 ms trước khi `invisible`.
- **AC-P10** 360 px: ô ẩn không làm lưới co lại; axe sạch (sáng, tối).
- **AC-P11** Ôn tập (`review-games-view.tsx`) có cùng hành vi (AC-P1..P8).

## 5. Traceability và phân việc

| AC | Luật | File | Test |
|---|---|---|---|
| P1..P5, P8, P10 | BR §3.2, BR-PAIR-005..011 | `features/study/ui/match-game.tsx` (UI) | `match-game.test.tsx`: trạng thái đúng ngay khi chạm; `invisible` sau khi đọc xong (giả `speak` có `finished` điều khiển được); không đọc thì ẩn ngay; sai thì khoá 700 ms; focus chuyển; status |
| P6 | BR-PAIR-012 | `match-game.tsx`, có thể `components/study-mode-factory.tsx` (UI) | component test: cặp cuối, `onPair` (hoặc báo hết khối) chỉ sau khi đọc xong |
| P7 | §2.3 | `match-game.tsx` (`matchedIds` → ẩn) | component test |
| P9 | Q-E1 (ghi ngay) | `match-game.tsx` (gọi `onPair` lúc chạm); `components/study-mode-factory.tsx` / `new-learning-session-view.tsx` và `features/review/components/review-games-view.tsx` (giữ khối cũ tới khi `MatchGame` báo xong) | component test: `onPair` gọi trước khi `finished` resolve; khối cũ còn hiện tới khi đọc xong |
| P12 | Q-E2 | `match-game.tsx` (`motion-safe:transition-opacity`, khoảng 150 ms) | component test: giảm chuyển động thì ẩn ngay |
| P11 | — | không đổi file riêng (dùng chung component) | e2e chế độ ôn |
| e2e | — | Tester: `e2e/study-loop.spec.ts` hoặc spec Match riêng; `a11y-learner.spec.ts` | stub giọng có `finished` trễ: kiểm màu "đúng" trước khi đọc xong, ô `invisible` sau đó; không stub: ẩn ngay |

- **BE:** không có việc: `answerMatch` (`domain/new-learning-session.ts:133`) đã nhận từng lần ghép. Việc giữ khối cũ tới khi đọc xong (Q-E1) nằm ở UI.
- **UI:** `match-game.tsx` và test của nó; `study-mode-factory.tsx` / `new-learning-session-view.tsx` và `features/review/components/review-games-view.tsx` để không remount khối giữa lúc đọc (Q-E1: `MatchGame` cần một callback kiểu `onSettled` báo đã đọc xong và mờ dần xong). Chuỗi `study.match.right` (vi + en) trong `l10n/messages/study.ts`. Không đụng `shared/hooks/use-auto-read.ts`.
- **Tester:** e2e như bảng trên. Kiểm trên ảnh 360 px: lúc vừa chạm (màu đúng), sau khi đọc (ô trống giữ chỗ), ghép sai (màu sai).

## 6. Quyết định của chủ dự án (2026-11-17)

- **Q-E1:** ghi câu trả lời đúng **ngay lúc chạm**, như APK (AC-P9).
- **Q-E2:** **mờ dần ngắn khoảng 150 ms** khi cặp đúng biến mất, lệch APK, nhãn **S**; bật giảm chuyển động thì ẩn ngay (AC-P12).

# Đoán (Guess): hướng hỏi, ghép cặp và đối chiếu APK Lexilize

SA/BA, 2026-11-17, trên `main` @1784bcb9.

Hai câu nói của chủ dự án, nguyên văn:
- "Điều tra phần guess mode xem phần hiển thị term, meaning đã match nhau chưa?"
- "Ý là ở đoán này thì nghĩa là đáp án chứ không phải term là đáp án".

**Quyết định của chủ dự án (2026-11-17):** Đoán hỏi bằng **từ vựng** (mặt trước), các lựa chọn là **nghĩa** (mặt sau). Chỉ đổi Đoán; Nhớ lại, Điền, Xem lại, Ghép đôi giữ nguyên. Luật: `docs/product/business-rules.md` §3 (bảng hiện/hỏi, đính chính) và §3.3. **Chưa cài đặt.**

## 1. Kiểm lại phân tích APK về hướng hỏi

Kết luận trước (BR §3, đoạn "Lexilize tạo cặp ngôn ngữ…"): Lexilize tạo cặp bằng `i1(understandable, learning)` nên ô nguồn là tiếng mẹ đẻ, do đó Guess và Recall hỏi bằng tiếng mẹ đẻ.

Đọc lại mã dịch ngược:
- `GameBasePresenter.getSourceWord(record) = record.getWord(getLanguagePair().getLanguage(FIRST))`; `getCheckingWord` dùng ô SECOND (`GameBasePresenter.java:288–298, 438–448`). Guess hỏi `getSourceWord`, lựa chọn là `getCheckingWord` (`GuessItPresenter.java:158–170`).
- `getLanguagePair()` (`GameBasePresenter.java:360–362`) **không** trả cặp của bộ như đã lưu. Nó chép danh sách ngôn ngữ đã chuẩn hoá (id nhỏ trước) rồi gọi `m.J(this.langDirection)`, tức **ghi đè** cờ chiều (`p180z2/m.java:40–42, 146–148`).
- `langDirection` đọc ở `setActive` (`GameBasePresenter.java:534–538`) từ `LanguagePreferencesSource.getLanguageDirection()`: đây là chiều đang hiện của cặp hiện tại ở màn chính (khoá `LangDirection`, BR-LANG-011). Cờ bị đảo khi cặp có ngôn ngữ chủ đề.
- `LangDirection` được ghi khi:
  - nạp bộ mẫu: lưu `i1(native, learning)`, nên tiếng mẹ đẻ hiện trước;
  - người học tạo bộ: lưu theo thứ tự hai ngôn ngữ đã chọn;
  - người học bấm nút **đổi chiều** ở màn chính hoặc ở màn bộ thẻ (BR-LANG-022 (b), (d), (g), (h)).

**Kết luận:**
- Kết luận trước **đúng cho chiều mặc định** sau khi nạp bộ mẫu: Guess hỏi tiếng mẹ đẻ, chọn ngôn ngữ đang học.
- Nhưng suy luận **sai ở chỗ coi đó là luật cố định**. Trong APK, hướng hỏi theo chiều hiện tại của cặp, và người học **đảo được** bằng một nút. Đảo chiều thì mọi game cùng đảo, nên Guess với Recall luôn hỏi **cùng một** ngôn ngữ.
- **Nhớ lại có cùng lỗi suy luận**: RecallIt cũng dùng `getSourceWord`/`getCheckingWord` của cùng `GameBasePresenter` (BR-RCLL-005). Chủ dự án không đổi Nhớ lại, nên Nhớ lại vẫn hỏi nghĩa.
- Quyết định mới vì vậy là **lệch APK, nhãn S**: MemoX không có nút đổi chiều và cố định Guess hỏi từ vựng, Recall hỏi nghĩa. APK không bao giờ cho hai game này hỏi ngược chiều nhau. Đã ghi đính chính vào BR §3. Không có hệ quả cho game khác.

## 2. Ghép cặp hiện tại (trước khi đổi hướng): khớp

| Bước | Code | Kết quả |
|---|---|---|
| Dựng thẻ của phiên | `features/study/data/learning-session.ts:167`: `front` = mặt `first`, `back` = mặt `second`. Chế độ ôn dùng cùng hàm (`features/review/data/review-session.ts:71`). | Đúng |
| Câu hỏi | `components/guess-question.tsx:27` `prompt={card.back}` | Đúng theo luật cũ |
| Lựa chọn đúng | `guess-question.tsx:21` (`card.front.text`), `:29` `correctCardId={card.cardId}`; chấm theo id (`ui/guess-game.tsx:60`) | Đúng |
| Lựa chọn sai | `components/study-mode-factory.tsx:158` `answerPoolOf` (`front.text` của hàng đợi); dự phòng `data/guess-extras.ts` + `select-guess-extras-of-decks.sql` (`side = 'first'` lúc kiểm; **đã đổi sang `side = 'second'`** ở nhánh `-be` @9022c483 theo hướng hỏi mới) | Đúng: không lẫn nghĩa |
| Ngôn ngữ, chiều chữ, font | `guess-question.tsx:30–31`; `guess-game.tsx:119` (`lang`, `dir`, `useCardFontStyle(answerLang)`) | Đúng |
| Chế độ ôn | `features/review/components/review-games-view.tsx:52,70`, `review-screen.tsx:78`: cùng component, pool và extras | Đúng |

**Kiểm trên trình duyệt (360 px):**
- **Học mới:** lab `/ui-kit/redesign/learn?step=guess`, có và không có `&korean=true`. Kết quả 8/8 câu: đáp án đúng là từ vựng của chính thẻ; mọi lựa chọn có `lang` của từ vựng; không lựa chọn nào là nghĩa; bấm đúng báo "Đúng rồi", bấm sai báo "Chưa đúng, thẻ này sẽ được hỏi lại".
- **Ôn tập (Kiểm tra → Đoán):** spec Playwright tạm với `openSignedIn`, chạy xong đã xoá. Bộ 6 thẻ, 3 thẻ đã thuộc. Kết quả 3/3 câu; hai lựa chọn sai lấy từ thẻ chưa thuộc của bộ (luật R2).
- Ảnh: `docs/work/reviews/guess-shots/` (`learn-en-right.png`, `learn-en-wrong.png`, `learn-ko-right.png`, `learn-ko-wrong.png`, `check-right.png`, `check-wrong.png`). Ảnh `check-wrong.png` chụp giữa lúc chuyển màu.
- Trình duyệt headless không có giọng đọc, nên ảnh không có nút loa (đúng luật ẩn loa khi không đọc được).

Lệch UI khác ngoài chuyện hướng hỏi, thấy trên ảnh: khi chọn sai, app tô xanh luôn đáp án đúng rồi sang câu kế (G1).

## 3. Lệch app ↔ APK (FEAT-GAME-GUESSIT), tính cả hướng mới

| # | Điểm | APK | App hiện tại | Sau khi đổi hướng |
|---|---|---|---|---|
| G0 | Hướng hỏi | Theo chiều hiện tại của cặp, người học đảo được; Guess cùng hướng với Recall (§1) | Hỏi nghĩa, chọn từ vựng | Hỏi từ vựng, chọn nghĩa. **S** (chủ dự án) |
| G1 | **Chọn sai** | Câu **ở lại**, chỉ ô bị chọn tô đỏ, khoá 700 ms rồi trả lại, **không lộ đáp án**; chọn tiếp tới khi đúng; thẻ vào hàng đợi làm lại một lần (BR-GUES-005, 007, 009) | Tô đỏ ô chọn **và tô xanh đáp án**, 700 ms rồi **sang câu kế** (`guess-game.tsx:63,92`; `domain/new-learning-session.ts:149`) | Không đổi theo hướng mới. Q-F1 |
| G2 | Nút loa ô câu hỏi | Câu hỏi ở ngôn ngữ đang học thì loa **hiện**, đọc câu hỏi; câu hỏi ở tiếng mẹ đẻ thì **ẩn** (BR-GUES-016) | Loa trên ô nghĩa đọc **đáp án đúng**, bấm được trước khi chọn, nên lộ đáp án (`guess-game.tsx:81`) | Loa đọc **chính câu hỏi** (từ vựng): khớp APK và hết lộ đáp án |
| G3 | Nguồn lựa chọn sai | Chỉ thẻ trong phiên (BR-GUES-001) | Thêm từ cùng bộ (R2, `guess-extras.ts`), **S**, chưa xác nhận từ 2026-11-06 | Đổi sang **mặt sau** (`side = 'second'`). Q-F3 |
| G4 | Lựa chọn trùng chữ | Không loại (BR-GUES-003) | Loại theo `duplicateKey` (`guess-options.ts:30–38`), **S** | Loại theo **nghĩa**. Giữ S: nghĩa trùng nhau thường gặp hơn từ trùng |
| G5 | Đúng mà không đọc | Sang câu kế ngay (BR-GUES-010) | Chờ ít nhất 700 ms, **S** | Giữ |
| G6 | Nội dung ô câu hỏi | Chữ, phiên âm, ví dụ, giống, ảnh (BR-GUES-015) | Chữ, phiên âm, ví dụ của mặt sau | Chữ, phiên âm, ví dụ của **mặt trước**, cỡ chữ thẻ của từ vựng (`StudyFace role="word"`) |
| G7 | Nội dung lựa chọn | Chỉ chữ (và giống) | Chỉ chữ | Chỉ chữ của nghĩa. Nghĩa dài hơn từ, nên cần kiểm cắt dòng (AC-G6) |
| G8 | Phím 1–5 | Không có | Có | Giữ (bổ sung web) |
| G9 | Nút "Tôi quên từ này" ở Ôn tập/Kiểm tra/Một game | Có (BR-GUES-012, 013) | Không có ở mọi game của chế độ ôn | Ngoài phạm vi Đoán; Lead xếp cùng Q-B4 |

## 4. Đọc to và nút loa (hướng mới)

Theo APK khi câu hỏi ở ngôn ngữ đang học:
- **Không đọc khi vào câu.** Guess của APK chỉ đọc sau lần chọn đúng (BR-GUES-010).
- **Chọn đúng thì đọc từ vựng** (`getLearningLanguage`, BR-GUES-010), giờ chính là câu hỏi. Sang câu kế khi đọc xong, không sớm hơn khoảng báo đúng. Giữ dòng Guess trong bảng "Đọc to từ vựng".
- **Nút loa ở ô câu hỏi** đọc từ vựng, chỉ hiện khi máy đọc được ngôn ngữ đó (BR-GUES-016, BR mục Phát âm). Bấm được trước khi chọn: đọc câu hỏi không lộ đáp án.
- Lựa chọn (nghĩa) không có loa.

## 5. Acceptance criteria

- **AC-G1** Câu hỏi là mặt trước của thẻ X (chữ, phiên âm, ví dụ); `lang`/`dir` và cỡ chữ theo ngôn ngữ của từ vựng.
- **AC-G2** Lựa chọn là mặt sau: đúng một lựa chọn là nghĩa của X (`correctCardId = X`); các lựa chọn khác là nghĩa của thẻ khác trong phiên, thiếu thì lấy mặt sau của thẻ cùng bộ (R2); không lựa chọn nào là từ vựng. `lang`/`dir`/cỡ chữ theo ngôn ngữ của nghĩa.
- **AC-G3** Không có hai lựa chọn trùng nghĩa (sau `duplicateKey`); không có lựa chọn sai trùng nghĩa với đáp án.
- **AC-G4** Chọn đúng: ô đó xanh, đọc từ vựng (khi đọc tự động bật và máy đọc được), sang câu kế khi đọc xong, không sớm hơn 700 ms. Chọn sai: theo Q-F1.
- **AC-G5** Nút loa ở ô câu hỏi đọc từ vựng của X, hiện trước khi chọn, ẩn khi máy không đọc được; không đọc khi vào câu.
- **AC-G6** 360 px: nghĩa dài (vd. "phong trào chống lại việc bãi bỏ quốc giáo ở Anh thế kỷ 19") không tràn ngang; bị cắt theo hàng thì đủ chữ trong tên của nút (trình đọc màn hình) và `title`; phím 1–5 vẫn đúng thứ tự.
- **AC-G7** Sửa thẻ (bút chì) thì câu hỏi và lựa chọn của X hiện chữ mới ngay, câu không bị chấm.
- **AC-G8** Học mới và mọi chế độ ôn (Ôn tập, Ôn sớm, Kiểm tra, Một game) cùng hành vi.
- **AC-G9** Nhớ lại, Điền, Xem lại, Ghép đôi không đổi hướng.

## 6. Traceability và phân việc

| AC | Luật | File | Test |
|---|---|---|---|
| G1, G2, G7 | BR §3, §3.3 | UI: `features/study/components/guess-question.tsx` (`prompt = card.front`, đáp án `card.back.text`, `answerLang/Dir = card.back`), `components/study-mode-factory.tsx` `answerPoolOf` (đổi sang `back.text`; Match dùng chỗ khác nên không ảnh hưởng, kiểm `rg -n answerPoolOf`) | `guess-question.test.tsx` (mới hoặc sửa); `study-mode-factory` test nếu có |
| G2, G3 | BR §3.3 (R2) | BE: `data/sql/select-guess-extras-of-decks.sql` (`side = 'second'`), `data/guess-extras.ts` (chú thích), `infrastructure/powersync/packaged-sql.test.ts` | `guess-extras` test: trả mặt sau, bỏ chữ rỗng |
| G3 | §3.3 | `domain/guess-options.ts`: không đổi thuật toán, chỉ chú thích "answers" = nghĩa | `guess-options.test.ts` giữ |
| G4, G5 | §3, BR-GUES-010, 016 | UI: `ui/guess-game.tsx`: `prompt` vẽ bằng `StudyFace role="word"`; `SpeakButton` đọc `prompt.text` (`lang` = câu hỏi); lựa chọn dùng `useCardFontStyle(answerLang)` với ngôn ngữ nghĩa; `readThen` khi đúng đọc **câu hỏi** (không phải `correctOption.text`) | `guess-game.test.tsx`: loa đọc câu hỏi; đúng thì đọc từ vựng; sai thì không đọc |
| G6 | REDESIGN_SPEC, AGENTS (chữ trên thẻ) | `ui/guess-game.tsx` (cắt dòng, `title`, tên nút) | ảnh 360 px; component test tên nút đủ chữ |
| G8 | — | `features/review/components/review-games-view.tsx` (dùng chung `answerPoolOf`, không đổi gì riêng) | e2e chế độ ôn |
| G9 | — | không đổi file của Nhớ lại/Điền/Xem lại/Ghép đôi | test hiện có giữ xanh |

- **UI:** `guess-question.tsx`, `study-mode-factory.tsx` (`answerPoolOf`), `guess-game.tsx`, cùng test của chúng. `review-games-view.tsx` chỉ kiểm, không cần sửa nếu `answerPoolOf` đổi chung. Lab `app/dev/redesign-lab/learn-lab.tsx` không cần đổi fixture. Nếu chuỗi `study.guess.options` hay nhãn trợ năng nhắc "từ" thì sửa `l10n/messages/study.ts`.
- **BE:** `select-guess-extras-of-decks.sql` + `guess-extras.ts` + test, và `packaged-sql.test.ts`.
- **Tester:**
  - e2e có Đoán: `study-loop.spec.ts`, `review-modes.spec.ts`, `auto-read.spec.ts` (Đoán đọc từ vựng khi đúng), `card-font.spec.ts`, `a11y-learner.spec.ts`, `visual-study*.spec.ts`. Rà bằng `rg -n "Đoán|guess" apps/web/e2e`; mọi chỗ bấm lựa chọn theo **từ vựng** phải đổi sang **nghĩa**.
  - Kiểm thêm: nghĩa dài ở 360 px; chế độ Kiểm tra với bộ ít thẻ (lấy nghĩa dự phòng).
- **SA/BA:** sau khi có code, sửa BR §3.3 và đổi trạng thái thành đã cài đặt.

## 7. Quyết định của chủ dự án (2026-11-17)

- **Q-F1:** chọn sai thì ở lại câu tới khi chọn đúng, không lộ đáp án, như APK. Đặc tả ở §8.
- **Q-F3:** giữ lựa chọn dự phòng lấy từ cùng bộ (R2, **S**). Nay lấy **nghĩa** (mặt sau).
- **Q-F4:** không đọc khi vào câu, như APK.
- Câu Q-F5 đã bỏ: chủ dự án chỉ nói về Đoán; Nhớ lại giữ nguyên, không đụng tới.

## 8. Đặc tả Q-F1: chọn sai ở lại câu (để BE và UI làm ngay)

Nguồn APK: BR-GUES-003, 005, 006, 007, 008, 009, 018; `GuessItPresenter.translateSelected` và các bản ghi đè của Repeat, Check, Simple.

### 8.1 Từng bước

| Bước | APK | MemoX (sẽ làm) |
|---|---|---|
| Chạm một lựa chọn | Chấm ngay (so thẻ, BR-GUES-003) | Như APK |
| **Sai: hiển thị** | Chỉ ô vừa chạm sang `WRONG_PRESSED`; mọi ô bị tắt; sau 700 ms ô đó về `NORMAL` và mọi ô bật lại. **Không** tô đáp án. Câu hỏi và các lựa chọn giữ nguyên (BR-GUES-005 (3), BR-GUES-009) | Như APK: ô vừa chọn tô màu lỗi (nền `destructive-soft`, vòng destructive, biểu tượng ✕ thay số); **không** ô nào tô xanh; cả bàn `disabled` và phím 1–5 tắt trong **700 ms**; hết 700 ms thì ô đó trở về bình thường (lại hiện số) và mọi ô chọn được, kể cả ô vừa sai |
| Khoá 700 ms | Có, nhưng APK không chặn thật lần chạm trong lúc khoá (BR-GUES-018) | Khoá **thật** (lệch nhỏ, **S**: tránh chấm hai lần do chạm nhầm) |
| Sai: đọc | Không | Không |
| **Sai: ghi (Học mới)** | Mỗi lần chạm sai: `updateStatisticRecord(record, false)`, thống kê ngày `setAnswer(false)` (BR-GUES-005 (2)); thẻ vào hàng đợi làm lại nếu chưa có (BR-GUES-007) | Mỗi lần sai: **một câu trả lời sai** vào thống kê ngày (`recordLearnAnswer`, qua `transition.answer`). Lần sai đầu của thẻ trong game: kết quả game = "sai" (`withResult` chỉ giữ kết quả đầu); thẻ vào `replayQueue` nếu chưa có (lượt đầu). Không qua game, không lên hộp |
| **Đúng sau khi đã sai (Học mới, lượt đầu)** | `updateStatisticRecord(record, true)`: game được ghi vào tiến độ của thẻ (BR-GUES-005 (2), BR-SRS-042); `setAnswer(true)`; ô xanh, đọc, sang câu kế. Thẻ **vẫn ở hàng đợi** (BR-GUES-007), nên được hỏi lại | Một câu trả lời **đúng** vào thống kê ngày; `passedCardId = X` (ghi `card_completed_games` của Đoán, đủ game thì lên hộp 1, §2); kết quả game hiển thị vẫn "sai"; X **vẫn trong `replayQueue`**; `position + 1` |
| Lượt làm lại | Thẻ được rút khỏi đầu hàng đợi; sai thì đẩy lại về **cuối**; đúng thì xong (BR-GUES-008) | Thẻ đang hỏi là đầu `replayQueue`. Sai thì ở lại câu như trên (một câu sai vào thống kê ngày). Đúng: bỏ đầu hàng đợi; **nếu trên màn này đã sai** thì thêm X vào cuối; hàng đợi rỗng thì xong game. `passedCardId = X` (đã qua thì là no-op) |
| **Ôn tập: lần sai đầu** | `wasAdded` = false: handler của chế độ áp đủ tác động sai (hộp, Check, Simple); thống kê ngày `setAnswerRepeat(false)`; rồi đẩy vào hàng đợi, `wasAdded` = true (BR-GUES-006) | `recordReviewAnswer(outcome: 'wrong')` như hiện nay: hộp, check mark, thống kê ngày theo chế độ |
| Ôn tập: các lần sai sau và lần đúng cuối trên cùng màn | `wasAdded` = true: handler bỏ qua hộp/attempt; thống kê ngày vẫn ghi mỗi lần chạm (BR-GUES-006 (3)(4)) | **Chỉ** ghi thống kê ngày (đúng hoặc sai), không đổi hộp, không đặt check mark: hàm mới `recordReviewRetry` (§8.2). Sau lần đúng thì sang câu kế (`onAdvance(1)`) |
| Ôn tập: hàng đợi làm lại | Có (thẻ đã sai được hỏi lại sau lượt đầu, vẫn không đổi hộp) | **Không có**, như hiện nay (`review-games-view.tsx:63`). Lệch **S** đã có từ trước, giữ |
| Đúng ngay lần đầu | Ô xanh, đọc, sang câu kế (BR-GUES-010) | Như hiện nay: ô xanh, đọc, sang câu kế khi đọc xong, không sớm hơn 700 ms (**S**) |
| Rời màn rồi mở lại giữa câu (Học mới) | APK dựng lại vòng, không lưu | Snapshot giữ `results` và `replayQueue` đã ghi. Câu được hỏi lại với lựa chọn rút mới; cờ "đã sai trên màn này" mất (chấp nhận: lượt đầu thẻ đã ở hàng đợi; lượt làm lại có thể mất một lần đẩy về cuối) |

Tóm lại, Học mới khác Ôn tập ở ba chỗ:
- Học mới tính "qua game" khi chọn đúng, kể cả sau khi đã sai. Ôn tập chỉ lần sai đầu đổi hộp, các lần sau không đổi.
- Học mới có lượt làm lại; Ôn tập không có.
- Học mới ghi thống kê ngày qua `recordLearnAnswer`, Ôn tập qua `StudyDayRepository.recordAnswer` theo luật của chế độ.

### 8.2 Hàm phải đổi và chữ ký đề xuất

**BE: `apps/web/src/features/study/domain/new-learning-session.ts`**

```ts
/** Guess: one tap on an option (Q-F1). `hadWrong`: this question already had a wrong tap on screen (UI state, reset per question). */
export function answerGuess(state: NewLearningState, outcome: 'correct' | 'wrong', hadWrong: boolean): SessionTransition
```

(Chữ ký theo đề xuất của BE; tương đương bản `{ correct, wrongBefore }` trước đó. `hadWrong` chỉ được đọc khi đúng ở lượt làm lại, §8.4 (c).)

- `assertStep(state, ['guess'])`; X = `requireCurrentCard(state)`.
- Sai:
  - `withResult(state, X, 'wrong')`, chỉ ghi nếu chưa có kết quả;
  - lượt đầu: thêm X vào `replayQueue` nếu chưa có; lượt làm lại: không đổi;
  - `position` không đổi; `passedCardId = null`; `finished = false`; `answer = { cardId: X, correct: false }`.
- Đúng, lượt đầu:
  - `withResult(state, X, 'correct')` (không ghi đè "sai" đã có); `replayQueue` giữ nguyên;
  - gọi `afterFirstPassMove({ ...next, position: position + 1 }, X)`;
  - `answer = { cardId: X, correct: true }`.
- Đúng, lượt làm lại:
  - bỏ phần tử đầu; nếu `hadWrong` thì nối X vào cuối;
  - hàng đợi rỗng thì `completeStep(next, X)`, không thì giữ `replaying`;
  - `passedCardId = X`; `answer = { cardId: X, correct: true }`.
- `answerQuestion` chỉ còn cho `recall` và `fill` (`assertStep(state, ['recall', 'fill'])`).
- Test: `new-learning-session.test.ts`
  - sai rồi sai: `replayQueue` một lần, `position` không đổi, hai `answer` sai;
  - sai rồi đúng: `passedCardId = X`, X vẫn trong hàng đợi, kết quả "sai";
  - làm lại: sai rồi đúng thì X về cuối; đúng ngay thì X ra khỏi hàng đợi;
  - thẻ cuối và hàng đợi rỗng thì sang game kế.
- Không đổi Zod snapshot v3 (`results`, `replayQueue`, `position`, `replaying` đã đủ).

**BE: `apps/web/src/features/review/data/review-session.ts`**

```ts
/** A further tap on the same Guess question after its first wrong answer (Q-F1): day statistics only, no box, no check mark. */
export async function recordReviewRetry(database: SqlDatabase, retry: Omit<ReviewAnswer, 'outcome'> & { correct: boolean }): Promise<void>
```

- Trong một `writeTransaction`: đọc ngôn ngữ của thẻ (`selectCardBoxAndLanguages`), rồi gọi `StudyDayRepository.recordAnswer` với `kind` theo `dayStatsRule(mode, selection, game)`, `correct`, và `status = dayCardStatus({ before: position, after: position, correct, countsAsRepeat })` (hộp không đổi).
- Không gọi `ReviewRepository.recordAnswer`.
- Export qua `features/review/index.ts` nếu màn cần.
- Test: `review-session.test.ts`: retry không đổi `card_progress`, không thêm `card_check_marks`, có thêm một dòng thống kê ngày.

**UI: `apps/web/src/features/study/ui/guess-game.tsx` + test**

```ts
onWrong: (chosenCardId: string) => void          // gọi ngay mỗi lần chọn sai
onRight: (hadWrong: boolean) => void          // gọi khi đọc xong và đủ 700 ms
```

Thay cho `onAnswer`:
- Trạng thái trong component: `wrongId` (ô đang tô lỗi trong lúc khoá) và `hadWrong`.
- Không tô xanh đáp án khi sai.
- `useOnceCallback` chỉ còn chặn lần chọn **đúng**: lần chọn sai được gọi lại sau khi mở khoá.
- `role=status`: "Chưa đúng, chọn lại" (chuỗi mới `study.guess.tryAgain`, vi + en, trong `l10n/messages/study.ts`).

**UI: `components/guess-question.tsx`, `components/study-mode-factory.tsx`**
- Truyền `onWrong`/`onRight`.
- Input `guess` của factory đổi thành `{ pool, extraAnswers, onWrong, onRight }`.

**UI: `components/new-learning-session-view.tsx`**
- `onWrong` gọi `answerGuess(state, 'wrong', true)` rồi lưu transition (đi qua writer như mọi câu trả lời).
- `onRight(hadWrong)` gọi `answerGuess(state, 'correct', hadWrong)`.

**UI: `features/review/components/review-games-view.tsx`, `screens/review-screen.tsx`**
- `onWrong`:
  - lần sai đầu của câu thì gọi `onAnswer(X, 'wrong')`, **không** `onAdvance`;
  - các lần sau gọi `recordReviewRetry(correct: false)`.
- `onRight(hadWrong)`:
  - `hadWrong` thì `recordReviewRetry(correct: true)`;
  - không thì `onAnswer(X, 'correct')`;
  - sau đó `onAdvance(1)`.
- Đếm "nhớ / quên" của màn kết thúc ôn: thẻ đã sai tính "quên" một lần, như hiện nay.

**Tester**
- e2e Học mới và Kiểm tra:
  - chọn sai: chỉ ô đó đỏ, không ô nào xanh, câu hỏi còn nguyên, sau 700 ms chọn lại được;
  - chọn đúng thì sang câu kế;
  - Học mới: thẻ được hỏi lại ở cuối lượt;
  - đọc `localRows`: Học mới có `card_completed_games` của Đoán sau lần đúng; Kiểm tra có hộp và check mark chỉ đổi một lần.
- Thống kê ngày: số câu sai bằng số lần chọn sai.
- Đổi các spec đang mong "sai thì sang câu kế": `study-loop`, `review-modes`, `auto-read`, `a11y-learner`, `visual-study*`.

### 8.3 Acceptance criteria của Q-F1

- **AC-G10** Chọn sai: chỉ ô đó tô lỗi; không ô nào tô đúng; câu hỏi và thứ tự lựa chọn không đổi; mọi ô `disabled` và phím 1–5 tắt trong 700 ms; sau đó ô trở về bình thường và chọn lại được.
- **AC-G11** Học mới: k lần chọn sai rồi một lần chọn đúng trên một câu thì thống kê ngày có k câu sai và 1 câu đúng; kết quả game của thẻ là "sai"; thẻ qua game Đoán; thẻ ở hàng đợi làm lại đúng một lần và được hỏi lại sau lượt đầu.
- **AC-G12** Học mới, lượt làm lại: sai rồi đúng thì thẻ về cuối hàng đợi; đúng ngay thì ra khỏi hàng đợi; hàng đợi rỗng thì sang game kế.
- **AC-G13** Ôn tập (mọi chế độ): lần sai đầu đổi hộp/check mark đúng một lần như một câu sai hiện nay; các lần chạm sau trên cùng câu chỉ thêm thống kê ngày; chọn đúng sau khi đã sai không đưa thẻ lên hộp; sau đó sang câu kế, không có lượt làm lại.
- **AC-G14** Chọn đúng (lần đầu hay sau khi sai): ô xanh, đọc từ vựng theo AC-G4, sang câu kế; không đọc khi vào câu và không đọc khi chọn sai.

### 8.4 Trả lời câu hỏi của BE (2026-11-18, đối chiếu APK)

Nguồn: BR-GUES-005..008; FEAT-SRS-BOX-ANSWER BR-SRS-009, BR-SRS-012, BR-SRS-042; `session-state.ts:97` và migration `study_session_state_v2.sql:111–124`.

**(a) Chọn sai ở Học mới.**
- Đồng ý với BE:
  - ở lại câu;
  - chỉ lần sai đầu của thẻ trong game ghi `results.guess = 'wrong'` (`withResult` vốn giữ kết quả đầu);
  - thẻ vào `replayQueue` một lần.
- Khác BE ở **số lần đếm**. APK gọi `updateStatisticRecord(record, false)` và `setAnswer(false)` ở **mỗi** lần chạm sai (BR-GUES-005 (2)). Phần tiến độ không đổi vì câu sai không thêm game (BR-SRS-042), nhưng thống kê ngày đếm **mỗi** lần sai.
- Đặc tả giữ như APK: mỗi lần sai trả `answer = { cardId, correct: false }`, writer ghi một câu sai vào thống kê ngày. Không có tác động SRS nào khác.
- Nếu nhóm muốn chỉ đếm lần sai đầu thì đó là lệch **S**, chỉ ảnh hưởng thống kê ngày; Lead quyết.

**(b) Chọn đúng sau khi đã sai, Học mới, lượt đầu: đề xuất của BE lệch APK.**
- APK: lần chạm đúng gọi `updateStatisticRecord(record, true)`. Đây là `State.setResult`: khi game Đoán chưa có trong tiến độ, câu đúng **thêm game** vào tiến độ (BR-SRS-042). Học mới không có guard "đã sai trong lượt" (BR-SRS-012: guard vắng mặt ở mọi game Learn). Vì vậy thẻ **qua game Đoán ngay lần chọn đúng đó**, kể cả khi trước đó đã sai. Đủ game thì lên hộp 1 (BR-SRS-009).
- Thẻ vẫn nằm trong hàng đợi (BR-GUES-007), nên được hỏi lại ở lượt làm lại. Lần đó không ghi gì thêm cho tiến độ, vì game đã có.
- Đặc tả giữ như APK: `passedCardId = X` (ghi `card_completed_games`); `answer = { cardId: X, correct: true }` (một câu đúng vào thống kê ngày); `results.guess` vẫn là `'wrong'`; X vẫn trong `replayQueue`; `position + 1`.
- Đề xuất của BE ("không tính qua, không đếm đúng, qua ở lượt làm lại") là lệch **S**. Cái giá: thẻ phải đúng thêm một lần mới qua game, và nếu người học rời phiên trước lượt làm lại thì thẻ chưa qua Đoán. Khuyến nghị **theo APK**.

**(c) Lượt làm lại.**
- **Sai trong lượt làm lại: có**, thẻ bị đẩy về **cuối** hàng đợi (BR-GUES-008: "a replayed record answered wrong is pushed again to the TAIL"). Trên màn vẫn ở lại câu đó tới khi chọn đúng. Chọn đúng thì sang thẻ kế ở đầu hàng đợi, và thẻ vừa sai gặp lại sau. Nếu chỉ còn chính nó thì gặp lại ngay ở câu kế.
- **Cách nhận biết "câu này đã sai": dùng Cách 1** (tham số `hadWrong`, trạng thái của UI, reset khi sang câu, không vào snapshot).
  - Cách 2 (suy từ `results.guess`) sai ở lượt làm lại: lượt đầu đã ghi `'wrong'` nên lúc nào cũng thấy "đã sai".
  - Cách đẩy X về cuối hàng đợi ngay khi chạm sai (để không cần cờ) **không làm được**: X đang là đầu hàng đợi (`currentCardOf`), nên thêm vào cuối sẽ tạo bản trùng. Zod (`session-state.ts:97`) và validator SQL (`study_session_state_v2.sql:124`) đều chặn `replayQueue` có thẻ trùng.
  - Cái giá của Cách 1: mở lại phiên giữa câu ở lượt làm lại thì mất một lần đẩy về cuối. Chấp nhận, **S**.
- Ở lượt đầu, `hadWrong` không cần cho domain: lần sai đầu đã đưa X vào hàng đợi.
- **Chữ ký: xác nhận `answerGuess(state, outcome: 'correct' | 'wrong', hadWrong: boolean): SessionTransition`.** §8.2 đã đổi theo.

**Không có hàm chung `guessAttempt` (đã bỏ khi làm `answerInRound`).** BE từng đề xuất một bảng chung cho Học mới và Ôn tập. Khi đặc tả làm lại ở Ôn tập (`review-replay-apk-parity.md` §3.5) có `answerInRound`, nhánh `review` của bảng nằm trọn trong đó (`record: 'full' | 'day_only' | 'none'`, `stay`), còn nhánh `learn` chỉ là "mỗi chạm ghi như nó là, đúng thì rời câu" (`answerGuess` lo kết quả game, hàng đợi, `passedCardId`). Giữ một bản luật nên hàm bị gỡ; UI Học mới dùng `answerGuess`, UI Ôn tập dùng `answerInRound` với `stay = (outcome === 'wrong')`.

**Chế độ Ôn tập trong APK: xử lý chọn sai và có làm lại không.**
- Chọn sai: ở lại câu, giống Học mới (BR-GUES-006 (7)). Lần sai đầu (`wasAdded` = false) áp đủ tác động "sai" của chế độ. Các lần sau trên cùng câu và lần đúng cuối bị guard chặn phần hộp, attempt, check mark (BR-SRS-012), chỉ còn thống kê ngày (`setAnswerRepeat`, ở mọi lần chạm).
- **APK CÓ làm lại thẻ ở Ôn tập.** Trình tự `moveNext` giống nhau ở mọi host (BR-GUES-008): thẻ đã sai được hỏi lại sau lượt đầu, sai nữa thì về cuối hàng đợi, cho tới khi hàng đợi rỗng.
  - Lần hỏi lại không đổi hộp (guard `wasAdded`), chỉ thêm thống kê ngày.
  - Thanh tiến độ của chế độ ôn đứng ở S/S trong suốt các lần hỏi lại (BR-GUES-014).
  - Hàng đợi được xoá mỗi khi dựng lại tập (vòng mới).
- App hiện **không** có làm lại ở Ôn tập, ở mọi game (`review-games-view.tsx:63`).
- Đưa làm lại vào Ôn tập là **thay đổi lớn**: phiên dài hơn, tiến độ và màn kết thúc đổi, snapshot của phiên ôn (`repeat-session-state.ts`, v1) cần hàng đợi. Theo APK nó áp cho Đoán, Nhớ lại và Điền, không chỉ Đoán. Lead trình chủ dự án quyết.
- Trong lúc chờ, đặc tả Q-F1 cho Ôn tập giữ **không làm lại** (**S**, như hiện nay).

**Hướng của BE cho Ôn tập so với APK.**
- "Sai lần đầu thì ghi sai (đổi hộp), ở lại tới khi đúng": **khớp APK**.
- "Chọn đúng thì sang câu kế, không ghi thêm": khớp phần hộp (guard chặn), nhưng **khác** phần thống kê ngày, vì APK đếm mọi lần chạm. Đặc tả giữ `recordReviewRetry` để đếm như APK. Bỏ `recordReviewRetry` (không đếm các lần sau) là lệch **S** chỉ về thống kê ngày; Lead quyết.
- "Không làm lại": **lệch APK** (xem trên).

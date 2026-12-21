# Làm lại thẻ sai ở các chế độ ôn (Ôn tập, Ôn sớm, Kiểm tra, Một game): đặc tả theo APK

SA/BA, 2026-11-18. Trạng thái: **ĐẶC TẢ, CHƯA CÀI ĐẶT**.

**Quyết định của chủ dự án (2026-11-18, qua Lead): "Làm theo APK luôn".** Các chế độ ôn có lượt làm lại như APK cho Đoán, Nhớ lại và Điền. Việc này gộp vào cùng đợt và merge cùng Q-F1 của Đoán (`guess-apk-parity.md` §8).

Lead chốt theo APK hai điểm:
- thống kê ngày đếm **mọi** lần trả lời;
- ở Học mới, chọn đúng sau khi đã sai thì thẻ qua game ngay.

Nguồn APK:
- Đoán: BR-GUES-006, 007, 008, 014.
- Nhớ lại: BR-RCLL-001, 007, 008, 009, 010.
- Điền: BR-TYPE-013, 016, 018.
- Hộp: BR-SRS-012 (cờ `wasAdded`).
- Ghép đôi: BR-PAIR-013 (không có hàng đợi).

Luật tóm tắt nằm ở `docs/product/business-rules.md` §4 ("Làm lại thẻ sai ở các chế độ ôn") và §3.3, §3.4, §3.5.

## 1. Hiện trạng app (đối chiếu code `main` @16cf42dc)

- Phiên ôn chạy hoàn toàn trong state React của `features/review/screens/review-screen.tsx`: `phase.queue`, `position`, `hold`, `score`. Mỗi câu trả lời gọi ngay `recordReviewAnswer` (hộp, check mark, thống kê ngày) rồi `onAdvance(1)` (`components/review-games-view.tsx:61–65`).
- **Không có hàng đợi làm lại** ở mọi game. Điền: gõ sai rồi "Thử lại" ghi sai và **sang thẻ kế**. APK giữ thẻ đó lại.
- **Snapshot ôn tập v1** (`features/study/domain/repeat-session-state.ts`, validator SQL `is_valid_repeat_state_v1`, migration `20261104101000`) **không được code nào dùng**. `rg createRepeatState|parseRepeatState apps/web/src` chỉ thấy chính file đó và test. Phiên ôn **không** resume: rời màn là mất vị trí; tiến độ thật đã ghi từng câu.

## 2. APK làm gì (chung cho Đoán, Nhớ lại, Điền ở Repeat, Check, Simple)

- **Hàng đợi sai** (`WrongRecords`):
  - FIFO; `push` chỉ thêm khi thẻ chưa có trong hàng đợi, và luôn ghi id thẻ vào bảng "đã từng sai" (`wasAdded`);
  - `pop` lấy đầu hàng đợi **trước** khi hiện thẻ;
  - `clear` chạy mỗi khi dựng lại tập (vào chế độ, "Bắt đầu vòng mới").
- **Thứ tự:** hỏi hết tập theo thứ tự (lượt đầu), rồi hỏi các thẻ trong hàng đợi theo thứ tự đã sai, mỗi lần một thẻ. Thẻ sai ở lượt làm lại được đẩy về **cuối**. Phiên chỉ kết thúc khi đã hỏi hết tập **và** hàng đợi rỗng (BR-GUES-008, BR-RCLL-008, BR-TYPE-016).
- **Ghi gì:** mỗi câu trả lời gọi handler của chế độ với `wasAdded` đọc **trước** `push`.
  - `wasAdded` = false (lần trả lời đầu, hoặc các lần đúng trước khi từng sai): áp đủ tác động của chế độ (hộp, check mark, trạng thái).
  - `wasAdded` = true (mọi lần sau khi thẻ đã sai một lần trong tập): handler **bỏ qua** hộp, attempt, timer, check mark (BR-SRS-012).
  - Thống kê ngày (`setAnswerRepeat`, Simple `setAnswer`) ghi ở **mọi** lần trả lời.
  - Ngoại lệ: "Hiện đáp án" rồi "Thử lại" ở Điền **không** ghi thống kê ngày (BR-TYPE-018).
- **Tiến độ:** lượt đầu, thanh và chữ "n / S" chạy từ 1 tới S. Ở **mọi** lần làm lại, thanh đứng ở cuối và chữ hiện **"S / S"** (BR-GUES-014, BR-RCLL-010).
- **Ghép đôi:** không có hàng đợi, không làm lại (BR-PAIR-013).

### Theo từng game

| Game | Sai thì | Lần sau trên cùng màn | Làm lại |
|---|---|---|---|
| **Đoán** | **ở lại câu**, ô sai đỏ 700 ms rồi chọn lại (Q-F1); thẻ vào hàng đợi | các lần sai sau: chỉ thống kê ngày; đúng: chỉ thống kê ngày, sang câu kế | có |
| **Nhớ lại** | "Quên" hoặc hết giờ: ghi sai, thẻ vào hàng đợi, **sang thẻ kế** (BR-RCLL-007, 008) | không có | có. Thẻ được rút trước khi hiện, nên "Nhớ" ở lượt làm lại không phải gỡ gì; "Quên" lại thì đẩy về cuối |
| **Điền** | Gõ sai → **Thử lại**: ghi sai, thẻ vào hàng đợi, **ở lại thẻ đó** và gõ lại (BR-TYPE-013). Gõ sai → **Tôi đúng**: ghi đúng (theo `wasAdded`), sang thẻ kế. **Hiện đáp án** → Thử lại: ghi sai **không** kèm thống kê ngày, thẻ vào hàng đợi, hỏi lại **ngay** chính thẻ đó (BR-TYPE-013, 018) | gõ đúng sau khi đã sai: chỉ thống kê ngày, sang thẻ kế | có |
| **Ghép đôi** | như hiện nay | — | **không** |

## 3. Đặc tả MemoX

### 3.1 Thứ tự hỏi và kết thúc

1. Lượt đầu: `queue` theo thứ tự hiện có (`orderReviewQueue`).
2. Thẻ trả lời sai lần đầu trong vòng (Đoán: chạm sai; Nhớ lại: Quên hoặc hết giờ; Điền: Thử lại sau khi sai, hoặc Hiện đáp án rồi Thử lại) vào cuối **hàng đợi làm lại**, nếu chưa có.
3. Hết lượt đầu thì hỏi lần lượt các thẻ trong hàng đợi. Thẻ được rút khỏi đầu hàng đợi khi bắt đầu hỏi. Sai lần nữa thì về **cuối**.
4. Vòng kết thúc khi đã hỏi hết `queue` **và** hàng đợi rỗng. Sau đó là màn kết thúc như hiện nay.
5. Các chế độ áp dụng: **Ôn tập, Ôn sớm, Kiểm tra, Một game** (cả ba kiểu Leitner, Đơn giản, Blitz). APK dùng chung cơ chế cho Repeat (gồm ôn sớm), Check và Simple.
6. Game áp dụng: **Đoán, Nhớ lại, Điền**. **Không** áp cho Ghép đôi (giữ như hiện nay, như APK).
7. "Bắt đầu vòng mới" xoá hàng đợi và bảng "đã từng sai".

### 3.2 Ghi gì

| Tình huống | Hộp, check mark, trạng thái thẻ | Thống kê ngày | Hàm |
|---|---|---|---|
| Lần trả lời **đầu tiên** của thẻ trong vòng | theo chế độ, như hiện nay | có | `recordReviewAnswer(outcome)` |
| Mọi lần trả lời sau khi thẻ **đã từng sai** trong vòng (cùng màn hoặc ở lượt làm lại), đúng hay sai | **không đổi** | có (đúng/sai theo câu trả lời) | `recordReviewRetry({ correct })` (`guess-apk-parity.md` §8.2) |
| Điền: Hiện đáp án rồi Thử lại, lần đầu | theo chế độ (sai) | **không** (BR-TYPE-018) | `recordReviewAnswer('wrong', { countDay: false })` |
| Điền: Hiện đáp án rồi Thử lại, khi đã từng sai | không đổi | không | không gọi gì |

"Lần trả lời đầu tiên" và "đã từng sai" tính theo **vòng** (bảng `everWrong` trong state của vòng, §3.5), không theo màn.

Có một trường hợp chỉ có ở Điền: thẻ trả lời **đúng** lần đầu thì không bao giờ vào hàng đợi. Lần ghi đầu đó là đầy đủ, như hiện nay.

### 3.3 Tiến độ và màn kết thúc

- Thanh trên của chế độ ôn ("Kiểm tra · Đoán 2/3"):
  - lượt đầu hiện `position + 1 / N`;
  - **lượt làm lại hiện `N / N`**, thanh tiến độ ở (N − 1)/N, không đầy: APK đặt thanh = `RECORD_ID / S` với RECORD_ID = S − 1 (BR-GUES-014, BR-RCLL-010; sửa 2026-11-18, bản trước ghi "thanh đầy").
  - Không thêm chữ "làm lại" (APK không có; Q-R1 đã chốt, §5).
- Màn kết thúc ("Đã nhớ" / "Đã quên"): mỗi thẻ đếm **một lần theo câu trả lời đầu tiên** của nó trong vòng. Các lần làm lại không cộng thêm. Tổng nhớ + quên = N.
  - Hiện nay `score` cộng ở mọi `onAnswer` (`review-screen.tsx:192`), cần đổi.

### 3.4 Snapshot

- Không đổi snapshot. Snapshot ôn tập v1 không được dùng (§1); phiên ôn không resume. Thêm hàng đợi vào state React của màn là đủ.
- **Không** lên v2, **không** migration, **không** đổi `is_valid_repeat_state_v1`, **không** đổi fixture parity.
- Ghi chú cho sau này (không làm ở đợt này): nếu muốn phiên ôn resume được thì phải lên **v2**. Lý do: v1 có `superRefine` chặt, thêm trường bắt buộc sẽ phá dòng cũ. v2 thêm `replayQueue: uuid[]` (khác nhau, thuộc `queue`), `replaying: boolean`, `everWrong: uuid[]`; thêm hàm SQL `is_valid_repeat_state_v2` vào `is_valid_study_session_state`; thêm ca vào `__fixtures__/repeat-state-*-cases.json` để kiểm parity Zod ↔ SQL. Dòng v1 cũ mở ra thì bắt đầu lại vòng, giống cách v2 → v3 của Học mới.

### 3.5 Hàm và file

**BE: domain thuần mới `apps/web/src/features/review/domain/review-round.ts` + `.test.ts`** (feature `review` chưa có `domain/`; tạo mới, không import React):

```ts
export interface ReviewRoundState {
  queue: readonly string[]          // lượt đầu
  position: number                  // chỉ số lượt đầu; = queue.length khi đang làm lại
  replayQueue: readonly string[]    // FIFO, không trùng
  current: string | null            // thẻ đang hỏi (lượt làm lại: đã rút khỏi replayQueue)
  everWrong: ReadonlySet<string>    // thẻ đã từng sai trong vòng (wasAdded)
  firstOutcome: Readonly<Record<string, 'correct' | 'wrong'>>   // cho màn kết thúc
}

export type ReviewAnswerKind = 'correct' | 'wrong'
/** stay: the card stays on screen (Guess wrong tap, Fill "Try again"); otherwise the round moves on. */
export interface ReviewAttempt { cardId: string; outcome: ReviewAnswerKind; stay: boolean; countDay?: boolean }

export function startReviewRound(queue: readonly string[]): ReviewRoundState
export function answerInRound(state: ReviewRoundState, attempt: ReviewAttempt): {
  state: ReviewRoundState
  record: 'full' | 'day_only' | 'none'   // full = recordReviewAnswer, day_only = recordReviewRetry, none = Fill reveal again
  finished: boolean
}
export function roundProgress(state: ReviewRoundState): { shown: number; total: number }  // n/N, N/N khi làm lại
export function roundScore(state: ReviewRoundState): { remembered: number; forgot: number }
```

Luật của `answerInRound` cho thẻ X = `state.current`:
- `record`:
  - `'full'` nếu X chưa có trong `everWrong`;
  - ngược lại `'day_only'`;
  - riêng `countDay === false` mà X đã từng sai thì `'none'`.
- Ghi `firstOutcome[X]` nếu chưa có.
- Sai: thêm X vào `everWrong`. Nếu X không ở trong `replayQueue` thì nối vào cuối; ở lượt làm lại X đã được rút ra nên được nối lại về cuối.
- `stay` = true: giữ `current = X`, `finished = false`.
- `stay` = false: sang thẻ kế, theo thứ tự:
  - còn lượt đầu thì `position + 1`, `current = queue[position + 1]`;
  - hết lượt đầu thì rút đầu `replayQueue` làm `current`;
  - hàng đợi rỗng thì `finished = true`.
- Ghép đôi không đi qua hàm này (block riêng, như hiện nay).
- Test:
  - lượt đầu rồi làm lại theo thứ tự đã sai;
  - sai ở lượt làm lại thì về cuối;
  - `record` đúng ở mỗi lần (full, day_only, none);
  - `stay` giữ thẻ;
  - `roundProgress` hiện N/N khi làm lại;
  - `roundScore` theo lần đầu, tổng = N;
  - vòng mới xoá hết.

**BE:**
- `features/review/data/review-session.ts`: `recordReviewRetry` (đã đặc tả ở `guess-apk-parity.md` §8.2). `recordReviewAnswer` nhận thêm `countDay?: boolean` (mặc định true; false thì bỏ bước `StudyDayRepository.recordAnswer`). Test cho cả hai.
- `features/study/domain/fill-answer.ts`: `fillOutcome(resolution, 'review')` giữ `'wrong'` cho `typed_wrong_then_retry` và `revealed`. Thêm `fillStays(resolution): boolean` (true cho hai trường hợp đó) để màn biết ở lại. Test.
- `features/study/domain/guess-attempt.ts` (`guessAttempt`, §8.4 của file Đoán): Ôn tập dùng `answerInRound` với `stay = (outcome === 'wrong')`; `guessAttempt` chỉ còn cho Học mới hoặc bỏ. Hai phiên thống nhất khi code.

**UI:**
- `features/review/screens/review-screen.tsx`: thay `position`/`score` bằng `useReducer` trên `ReviewRoundState`. `answer(attempt)`:
  - `record === 'full'` thì gọi `recordReviewAnswer`;
  - `'day_only'` thì `recordReviewRetry`;
  - `'none'` thì không gọi gì.
  - Thanh trên dùng `roundProgress`; màn kết thúc dùng `roundScore`. Giữ cơ chế `hold` của Ghép đôi.
- `features/review/components/review-games-view.tsx`: nhận `current` thay cho `queue[position]`. `answer` truyền `stay`:
  - Đoán: sai thì `stay` = true;
  - Nhớ lại: luôn `stay` = false;
  - Điền: theo `fillStays`.
  - `questionKey` thêm số lần hỏi (`attempt`), để Điền (và Đoán ở lượt làm lại) dựng lại ô khi ở lại hoặc khi cùng thẻ quay lại ngay.
- `features/study/ui/fill-game.tsx`: không đổi hành vi bên trong; màn quyết định ở lại bằng cách remount.
- Chuỗi: không cần chuỗi mới.

**Tester:**
- e2e `review-modes.spec.ts` (mở rộng):
  - Kiểm tra → Đoán: 3 thẻ, sai thẻ 1 thì thẻ 1 được hỏi lại sau thẻ 3, thanh hiện "3/3";
  - Nhớ lại: "Quên" rồi gặp lại;
  - Điền: Thử lại giữ thẻ;
  - màn kết thúc đếm theo lần đầu;
  - `localRows`: hộp và check mark đổi đúng một lần mỗi thẻ; thống kê ngày cộng mỗi lần trả lời.
- Ghép đôi ở Ôn tập không đổi.

### 3.6 Acceptance criteria

- **AC-RR1** Ở Ôn tập, Ôn sớm, Kiểm tra, Một game với Đoán, Nhớ lại hoặc Điền: thẻ sai lần đầu được hỏi lại sau khi hết lượt đầu, theo thứ tự đã sai; vòng chỉ kết thúc khi hàng đợi rỗng.
- **AC-RR2** Thẻ sai ở lượt làm lại được hỏi lại sau các thẻ còn trong hàng đợi.
- **AC-RR3** Hộp, check mark và trạng thái của thẻ chỉ đổi ở lần trả lời đầu tiên của thẻ trong vòng. Mọi lần trả lời sau khi đã từng sai chỉ thêm thống kê ngày.
- **AC-RR4** Thống kê ngày cộng mỗi lần trả lời, trừ "Hiện đáp án → Thử lại" ở Điền.
- **AC-RR5** Đoán: sai thì ở lại câu (Q-F1). Nhớ lại: sai thì sang thẻ kế. Điền: Thử lại giữ thẻ trên màn (ô nhập trống, gõ lại); Hiện đáp án rồi Thử lại cũng giữ thẻ.
- **AC-RR6** Thanh trên: lượt đầu "n / N"; lượt làm lại "N / N" và thanh đầy.
- **AC-RR7** Màn kết thúc: nhớ + quên = N, mỗi thẻ tính theo câu trả lời đầu tiên.
- **AC-RR8** Ghép đôi ở các chế độ ôn không đổi (không làm lại).
- **AC-RR9** "Bắt đầu vòng mới" bắt đầu với hàng đợi rỗng và bảng "đã từng sai" rỗng.
- **AC-RR10** Không đổi snapshot hay migration; Học mới không đổi ngoài phần Q-F1 của Đoán.

## 4. Lệch còn lại (ngoài phạm vi, ghi để Lead xếp việc)

- **Điền ở Học mới:**
  - APK: gõ sai rồi Thử lại thì **giữ thẻ trên màn** (BR-TYPE-013). App: thẻ vào hàng đợi rồi **sang thẻ kế** (`fillOutcome` → `replay_unrecorded`).
  - APK: Hiện đáp án rồi Thử lại thì hỏi lại **ngay** chính thẻ đó.
  - Chủ dự án chưa nói về Học mới, nên chưa đổi. Nếu muốn giống APK thì dùng chung `fillStays`.
- **Nút "Tôi quên từ này"** ở các chế độ ôn (BR-SRS-018, BR-GUES-012, BR-RCLL-012, BR-TYPE-020): app chưa có ở mọi game.

## 5. Quyết định

- **Q-R1 (chốt 2026-11-18, theo APK):** ở lượt làm lại, thanh trên giữ "N / N" và thanh đầy, **không** thêm nhãn "Làm lại".

Hai lệch ở §4 đã ghi vào backlog: `docs/plans/wbs.md`, mục "Việc tồn đọng chờ Lead xếp lịch" dưới §4.

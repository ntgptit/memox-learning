# Thanh tiến độ của phiên học: công thức chuẩn và kịch bản test

> **Đổi công thức (chủ dự án 2026-11-18, sau bản cài đặt dưới đây):** thanh chạy ở **mọi game**, không chỉ game cuối: x = `floor(100 × (G_xong × N + D) / (G × N))` (BUSINESS_RULES §2.5). Các con số "x" trong bảng của tài liệu này viết theo công thức cũ "chỉ game cuối"; số đúng hiện hành nằm trong `game-progress.test.ts` (cùng mã kịch bản P-…). Hành vi trong game cuối (Q-P1, Q3, Q5, Q6) không đổi.

> **Trạng thái:** **đã cài đặt** 2026-11-18, nhánh Lead `ccr-0e1463c6-ftz9xj` @b796e753 (PR #376); gate PASS, `pnpm test:db` ok (theo Lead). Chủ dự án đã chốt Q1..Q6 và Q-P1..Q-P4. Cột "Trạng thái" của các bảng dưới đây ghi trạng thái **trước khi sửa** (🐞 = test đã đỏ ở @dfa802f1, là bằng chứng của bug); nay mọi kịch bản có test đều xanh, trừ phần e2e ở §8.
> **Phạm vi:**
> - Thanh "x%" của Học mới (5 game), hộp thoại "Tiếp tục phiên học?" và ô "Tiếp tục" ở trang chủ.
> - Bộ đếm "n / N" của các chế độ ôn (Ôn tập, Ôn sớm, Kiểm tra, Một game); phần này không đổi.
>
> **Nguồn:**
> - Luật: `business-rules.md` §2.5 "Tiến độ", `review-apk-parity.md` §12.4 (đã sửa theo file này), `review-replay-apk-parity.md` §3.3.
> - APK: FEAT-GAME-LEARN-SEQUENCE (EVD-LSEQ-022/023/052), FEAT-GAME-SESSION BR-GSES-034, FEAT-GAME-GUESSIT BR-GUES-014, BR-WSEL-004/011.
> - Code: đối chiếu tại `origin/main` @dfa802f1.

## 1. Quyết định của chủ dự án (2026-11-18)

| Câu | Quyết định | So với APK |
|---|---|---|
| Q1 | Chia nguyên như APK: một thẻ chỉ góp vào % khi đã qua **game bật cuối**. Thanh đứng ở 0 suốt các game trước và chỉ tăng ở game cuối. | L |
| Q2 | Mẫu số là cả cửa sổ (`queue`) ở mọi game, kể cả Review. | S (APK dùng tập của game, BR-WSEL-011) |
| Q3 | "Tôi quên" làm % giảm ngay. | L (APK xoá tiến độ game của từ) |
| Q4 | Phiên mới **luôn bắt đầu từ 0 %**. Chỉ tính những gì làm trong phiên đó, kể cả sau "Bắt đầu lại" hay khi phiên cũ bị bỏ. | S (APK tính cả tiến độ cũ của từ) |
| Q5 | Hiện 100 % trước khi sang màn kết thúc. | S (APK không cập nhật sau câu cuối) |
| Q6 | Hộp thoại "Tiếp tục phiên học?" và ô trang chủ hiện cùng % với thanh. | S (APK không có) |
| Q-P1 | Đã chốt theo APK (chủ dự án qua Lead, 2026-11-18; đối chiếu ở §7): thẻ sai rồi đúng ở lượt đầu tính là đã qua ngay lúc đúng; thanh có thể đứng 100 % suốt lượt làm lại. | L |
| Q-P2 | 100 % hiện 600 ms. | S |
| Q-P3 | Khi phiên xong, thanh **luôn** hiện 100 %, kể cả khi có thẻ bị "Tôi quên". | S |
| Q-P4 | Đồng ý snapshot v4 (§2.1). | — |

## 2. Công thức chuẩn

```
x = floor(100 × |learned ∩ queue| / |queue|)      (queue rỗng → 0)
```

- **`queue`:** các thẻ của cửa sổ. Mẫu số như nhau ở mọi game và không đổi suốt phiên.
- **Game cuối (`lastStep`):** phần tử cuối của `state.steps`, tức game bật có thứ tự cao nhất theo thứ tự cố định Review → Match → Guess → Recall → Fill (APK: game "LAST" là game bật có id cao nhất, BR-WSEL-004).
  - Bật đủ 5 game, hay bất kỳ bộ nào có Fill: game cuối là **Fill**.
  - Tắt Fill: game cuối là Recall; tắt cả Recall thì Guess; và cứ thế.
  - Chỉ bật Review: game cuối là Review.
  - `steps` lấy từ snapshot lúc mở phiên. Đổi cài đặt game khi phiên đang mở không đổi game cuối của phiên đó.
- **`learned`:** tập các thẻ đã **qua game cuối trong phiên này**. Lưu trong snapshot, xem §2.1.
  - Thêm một thẻ khi một transition ở `lastStep` có `passedCardId` là thẻ đó. "Qua game" vẫn theo luật cũ:
    - Review: rời trang thẻ, hoặc lưu sau khi sửa thẻ.
    - Match: ghép đúng.
    - Guess: chạm đúng, kể cả sau khi chạm sai.
    - Recall, Fill: trả lời đúng, ở lượt đầu hoặc lượt làm lại.
  - Thêm một thẻ đã có trong tập thì không đổi gì.
  - Bớt một thẻ khi "Tôi quên" ở Fill (`forgetFill`) trúng thẻ đó (Q3). Nếu thẻ chưa có trong `learned` thì % không đổi.
  - Các game trước game cuối không bao giờ đổi `learned`, nên % đứng ở 0 suốt các game đó.
- **Thẻ đã qua 4 game ở phiên trước:**
  - **Có** góp vào %, nhưng chỉ khi nó qua game cuối **trong phiên này**.
  - Lúc mở phiên mới, `learned = ∅`, nên % = 0 (Q4) dù `card_completed_games` của thẻ đã có 4 hay cả 5 game.
  - `card_completed_games` vẫn là nguồn để lên Box 1 (WBS 3.2) nhưng **không còn dùng để tính %**.
- **Làm tròn:** cắt phần lẻ, chỉ dùng số nguyên. N = 3 cho 0, 33, 66, 100. N = 7 cho 0, 14, 28, 42, 57, 71, 85, 100.
- **0 %:** lúc mở mọi phiên mới; suốt các game trước game cuối; khi mọi thẻ đã tính đều bị "Tôi quên".
- **100 %:** khi `learned ⊇ queue`. Có thể xảy ra **trước** khi phiên xong, khi còn lượt làm lại của thẻ đã qua (Q-P1, như APK). Khi phiên xong (`finished`), thanh luôn hiện 100 % trong 600 ms, kể cả khi `learned` thiếu thẻ vì "Tôi quên" (Q-P3, §2.2).
- **Đơn điệu:** x chỉ giảm khi "Tôi quên" trúng một thẻ đã có trong `learned`. Mở lại phiên, chuyển game, chuyển tab, đổi cài đặt, sửa hay ẩn thẻ đều không đổi x. Riêng lúc phiên xong, thanh được ép lên 100 (Q-P3); hàm domain `sessionLearningPercent` vẫn trả giá trị thật, việc ép 100 do màn làm.
- **Trần:** x ≤ 100, vì `learned ∩ queue ⊆ queue`.

### 2.1 Mốc 0 % và mở lại phiên: snapshot v4

Mở lại giữa phiên phải về đúng % lúc thoát, còn phiên mới (kể cả sau "Bắt đầu lại", hay khi phiên cũ bị bỏ) phải về 0. Vì vậy mốc của phiên phải gắn với **phiên**, không gắn với thẻ. Snapshot v3 không đủ để dựng lại `learned`:
- `results[step][card]` chỉ giữ kết quả **đầu tiên**, nên một thẻ "sai rồi đúng" ở game cuối vẫn ghi `wrong` dù đã qua.
- Thẻ đã qua vẫn có thể nằm trong `replayQueue`: Guess chạm sai rồi đúng, hay Fill "Thử lại" rồi đúng.
- "Tôi quên" không để lại dấu.

**Đề xuất (SA, cần BE thực hiện): snapshot v4** = v3 + `learned: uuid[]`.
- **Ràng buộc:** các thẻ khác nhau, đều thuộc `queue`. Nếu `currentStep` chưa phải game cuối thì `learned` phải rỗng.
- **Phía client:** Zod `newLearningStateV4Schema`, kèm `NEW_LEARNING_STATE_VERSION = 4`.
- **Phía server:** migration mới `public.is_valid_new_learning_state_v4()`; ràng buộc của `study_sessions` nhận v4. Không sửa migration v3.
- **Bộ case dùng chung:** `__fixtures__/new-learning-state-v4-cases.json`, kiểm parity theo `docs/runbooks/powersync-setup.md` §5, rồi chạy `pnpm test:db`.
- **Phiên v3 còn mở lúc cập nhật app:** client đọc v3 rồi nâng lên v4 với `learned` lấy cận dưới: các thẻ có `results[lastStep][c] = 'correct'` (luôn rỗng nếu chưa tới game cuối).
  - % có thể thấp hơn thực tế một chút cho đúng những phiên đang ở game cuối lúc cập nhật.
  - Sau đó % chỉ tăng.
  - Server vẫn nhận v3 cho các dòng cũ, như đang làm với v1/v2.
- **Phương án đã cân nhắc và không chọn:** so `card_completed_games.created_at` của game cuối với thời điểm bắt đầu phiên.
  - Lệch giờ giữa hai thiết bị cùng mở một phiên làm sai kết quả.
  - Thẻ đã có dòng game cuối từ trước thì qua lại không ghi dòng mới (ghi là idempotent), nên không bao giờ được tính.
  - Hộp thoại tiếp tục và ô trang chủ (Q6) phải đọc DB thay vì chỉ đọc snapshot.

Khi có v4, mọi chỗ tính % chỉ cần snapshot (`sessionLearningPercent(state)`, hàm domain thuần): thanh, hộp thoại tiếp tục, ô trang chủ và màn kết thúc (F7). Màn không cần `completedGames` nữa; `loadCompletedGames` có thể bỏ nếu không còn nơi nào dùng.

### 2.2 Hiện 100 % (Q5)

Khi transition có `finished = true`:
1. Khung game vẫn mở; thanh và nhãn hiện **100 %**, kể cả khi `learned` thiếu thẻ vì "Tôi quên" (Q-P3). Màn kết thúc vẫn đếm đúng `|learned|` thẻ đã học (F7).
2. Vùng game không nhận thao tác: đặt `inert` (hoặc tương đương) trên vùng thẻ và nút trả lời, và không chạy transition nào nữa.
3. Nút ← vẫn dùng được: thoát ngay, câu cuối đã lưu.
4. Menu ⋮ tắt.
5. Màn kết thúc hiện khi **cả ba** điều kiện đã xong:
   - đủ **600 ms** kể từ lúc hiện 100 %;
   - lần lưu cuối đã xong (như hiện nay, lưu lỗi vẫn sang màn kết thúc);
   - nếu là Match, cặp cuối đã đọc xong (Q-E1).

   600 ms đủ cho hiệu ứng tô thanh (300 ms) chạy xong rồi đứng yên khoảng 300 ms. Khi bật giảm chuyển động, thanh không có hiệu ứng nhưng vẫn chờ 600 ms.
6. Trình đọc màn hình: thanh là `progressbar` có `aria-valuenow = 100`. Không thêm thông báo riêng, vì màn kết thúc đã có tiêu đề.

Chủ dự án chốt 600 ms (Q-P2).

## 3. Điều tra: lệch và bug so với công thức chuẩn

| # | Tầng | Hiện tại (code @dfa802f1) | Phải thành |
|---|---|---|---|
| F1 | UI | Review tính % trên `reviewPages` (`new-learning-session-view.tsx:156`), 4 game kia tính trên `queue` (`:214`). | Mọi game dùng `queue` (Q2). Với công thức mới, lỗi chỉ còn thấy khi Review là game cuối. |
| F2 | UI | "Tôi quên" xoá game của thẻ trong DB (`review-repository.ts:187`), nhưng `completedGames` trên màn không bớt (`learn-screen.tsx:179-191`). | `forgetFill` bỏ thẻ khỏi `learned` trong snapshot (Q3). |
| F3 | Domain | `gameLearningPercent` (`game-progress.ts:9-23`) cộng phần lẻ g(c)/G từ `card_completed_games`, nên thanh tăng ở mọi game và phiên mới không bắt đầu từ 0. | `sessionLearningPercent(state)` theo §2: chia nguyên, chỉ tính trong phiên (Q1, Q4). |
| F4 | Domain/UI | Hộp thoại tiếp tục và ô trang chủ hiện "x/N thẻ" theo vị trí trong game đang chạy (`session-state.ts:138-141`, `resumable-session.ts:76-79`, chuỗi `resume.description`, `home.next.resume.progress`). | Hiện cùng x % (Q6). |
| F5 | UI | Câu cuối chuyển thẳng sang màn kết thúc (`learn-screen.tsx:192-201`); không bao giờ thấy 100 %, trừ khi Match là game cuối và đang giữ cặp cuối để đọc. | §2.2 (Q5). |
| F6 | Tài liệu | `review-replay-apk-parity.md:79` ghi "thanh đầy". | **Đã sửa** trong commit này: thanh ở (N − 1)/N, như APK. |
| F7 | UI | Màn kết thúc ghi "N thẻ mới đã học" với N = `queue.length` (`learn-screen.tsx:194`), tính cả thẻ vừa "Tôi quên". | N = `|learned|`. |
| F8 | Tài liệu | BR §2.5 và `review-apk-parity.md` §12.4 chép nhầm công thức APK thành phép chia có phần lẻ. | **Đã sửa** trong commit này. |

## 4. Kịch bản Học mới

Cột "% sau từng bước" ghi giá trị thấy trên màn sau mỗi thao tác, cách nhau bằng "→". "100 ⏸" nghĩa là hiện 100 % trong 600 ms (§2.2) rồi sang màn kết thúc.

Cấu hình (thẻ đều mới trong phiên, trừ khi ghi khác):

| Tên | Thẻ | Game bật | Game cuối | Mỗi thẻ xong |
|---|---|---|---|---|
| **A** | 5 | đủ 5 game | Fill | +20 |
| **B** | 5 | chỉ Review | Review | +20 |
| **C** | 5 | Review, Match | Match | +20 |
| **G** | 5 | Review, Match, Guess | Guess | +20 |
| **R** | 5 | Review, Match, Guess, Recall (tắt Fill) | Recall | +20 |

Cấp test:
- **D**: unit domain (`*.test.ts`).
- **H**: hook hoặc screen (`*.test.tsx`, `renderWithIntl`).
- **C**: component.
- **E**: e2e, viết khi chủ dự án bật lại e2e.

Trạng thái so với code @dfa802f1:
- ✅: code đã đúng.
- 🐞: code sai; test sẽ đỏ.

### 4.1 Bắt đầu và game cuối

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-S01 | A | Mở phiên | 0 | §2 | D + H | ✅ |
| P-S02 | A, thẻ 1 và 2 đã qua Review..Recall ở phiên trước (bỏ dở) | Mở phiên mới | **0** (Q4). Hiện tại 32 | Q4, §2 | D + H | 🐞 F3 |
| P-S03 | A, phiên cũ ở Fill với 3 thẻ đã xong (60) | Trang bộ thẻ → "Bắt đầu lại" | Phiên mới: **0**. Thẻ đã qua game nào vẫn giữ trong `card_completed_games`, nhưng không tính | Q4, BR §2.3 | H + E | 🐞 F3 |
| P-S04 | A, phiên cũ có thẻ bị xoá ở nơi khác | Mở lại | Phiên cũ bị bỏ, cửa sổ mới: **0** | Q4, `learning-session.ts:55-56` | H | 🐞 F3 |
| P-S05 | A | Đi hết Review, Match, Guess, Recall, trả lời đúng hết | 0 suốt 4 game (kể cả lúc chuyển game) | Q1 | D + C | 🐞 F3 (hiện tại tăng 4 % mỗi lần qua) |
| P-S06 | A, xong Recall (0) | Fill: đúng thẻ 1..5 | 20 → 40 → 60 → 80 → 100 ⏸ | Q1, Q5 | D + C | 🐞 F3, F5 |
| P-S07 | R (tắt Fill) | Đi Review..Guess, rồi Recall: "Nhớ" thẻ 1..5 | 0 … 0 → 20 → 40 → 60 → 80 → 100 ⏸ | §2 game cuối | D | 🐞 F3, F5 |
| P-S08 | G | Guess: đúng 5 thẻ | 20 → … → 100 ⏸ | §2 | D | 🐞 F3, F5 |
| P-S09 | C | Match: ghép đúng 5 cặp | 20 → 40 → 60 → 80 → 100 (giữ cặp cuối để đọc, tối thiểu 600 ms) → kết thúc | §2, Q-E1 | D + C | 🐞 F3 |
| P-S10 | B | Vuốt qua trang 1..5 rồi tới trang cuối | 20 → 40 → 60 → 80 → 100 ⏸ | §2, BR-REVW-004 | D + C | 🐞 F3, F5 |
| P-S11 | N = 1, A | Đi hết | 0 suốt 4 game → Fill đúng → 100 ⏸ | §2 | D | 🐞 F3, F5 |
| P-S12 | N = 3, A | Fill đúng 3 thẻ | 33 → 66 → 100 ⏸ | §2 làm tròn | D | 🐞 F3 |
| P-S13 | Bộ có 30 thẻ mới, giới hạn cửa sổ W = 10, A | Fill đúng thẻ 1 | 10: mẫu số là 10, không phải 30 | §2 | D | ✅ (mẫu số) / 🐞 F3 |
| P-S14 | `queue` rỗng (không xảy ra trong app, chỉ kiểm hàm) | Tính % | 0, không lỗi chia cho 0 | §2 | D | ✅ |
| P-S15 | A, đang ở Guess; trong Cài đặt tắt Fill | Thoát rồi mở lại phiên | Game cuối vẫn là Fill (theo `steps` của snapshot); % vẫn 0 | §2 game cuối | D + H | ✅ |
| P-S16 | A, thẻ 1 đã có dòng Fill trong `card_completed_games` từ trước nhưng vẫn ở Box 0 | Fill đúng thẻ 1 | 0 → 20 (tính vì thẻ qua Fill trong phiên này, dù ghi xuống DB không thêm dòng mới) | §2.1 | D | 🐞 F3 |

### 4.2 Review (khi Review là game cuối, B)

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-R01 | B | Lật thẻ trang 1 nhiều lần, không chuyển trang | 0 | A5 (chỉ thẻ vừa rời được tính) | C | ✅ |
| P-R02 | B | Tới trang 3, lùi về 2 | 20 → 40 → 60 (thẻ 3 vừa rời được tính) | BR-REVW-004 | D | 🐞 F3 |
| P-R03 | B | Tới 3, lùi 2, tới 3 | 20 → 40 → 60 → 60 | BR-REVW-016 | D | 🐞 F3 |
| P-R04 | B, ở trang 2 | Sửa thẻ, lưu | 20 → 40 | AC-R14 | D + C | 🐞 F3 |
| P-R05 | B, ở trang cuối | Vuốt lùi về trang 5 trước khi trang cuối dừng hẳn | Không đổi | `new-learning-session-view.tsx:179-183` | C | ✅ |
| P-R06 | B, N = 10, đã xem 7 trang (70) | Thoát, mở lại | **70**. Hiện tại 8 % vì tính trên trang Review, mẫu số 5 | Q2 | D + H | 🐞 F1, F3 |
| P-R07 | A | Xem Review | 0 suốt Review (không phải game cuối) | Q1 | D | 🐞 F3 |

### 4.3 Match

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-M01 | C, xong Review (0) | Ghép sai thẻ 1, rồi đúng | 0 → 0 → 20 | `answerMatch` | D | 🐞 F3 |
| P-M02 | N = 7, Review + Match | Khối 1 (5 cặp), rồi khối 2 (2 cặp) | 14 → 28 → 42 → 57 → 71 → 85 → 100 (giữ cặp cuối) | `MATCH_BLOCK_SIZE`, §2 | D | 🐞 F3 |
| P-M03 | C, giữa khối, 2 cặp đúng (40) | Thoát, mở lại | 40; khối hiện lại, 2 thẻ vẫn đã ghép | §2.1 | H + E | 🐞 F3 (hiện tại đúng % nhưng theo công thức cũ) |
| P-M04 | A | Ghép Match | 0 suốt Match | Q1 | D | 🐞 F3 |

### 4.4 Guess (khi Guess là game cuối, G)

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-G01 | G, ở Guess | Câu 1: sai, sai, đúng | 0 → 0 → 20 | Q-F1 | D | 🐞 F3 |
| P-G02 | Như P-G01, rồi đúng câu 2..5 | Thẻ 1 còn trong hàng làm lại, nên phiên chưa xong | 20 → 40 → 60 → 80 → **100**, rồi lượt làm lại hỏi lại thẻ 1 → đúng → ⏸ kết thúc | §2 (100 khi mọi thẻ đã qua game cuối), Q5 | D + C | 🐞 F3, F5 |
| P-G03 | Như P-G02, lượt làm lại thẻ 1 | Sai rồi đúng | 100 → 100 → 100 ⏸ | §2 (thêm lại không đổi) | D | 🐞 F3 |
| P-G04 | G, câu 1 đã chạm sai (0) | Thoát, mở lại, chạm đúng | 0 → 0 → 20 (`hadWrong` mất, không ảnh hưởng %) | §2.1 | D + H | 🐞 F3 |

> **P-G02: 100 % trước khi phiên xong.** Mọi thẻ đã qua game cuối, nhưng thẻ 1 còn phải hỏi lại một lần vì đã sai ở lượt đầu. Thẻ "qua" ở lần chạm đúng; lượt làm lại chỉ để luyện thêm. Thanh đứng ở 100 % suốt lượt làm lại, còn ⏸ (600 ms, không nhận thao tác) chỉ chạy khi `finished`. Guess và Fill ("Thử lại" rồi đúng) gặp trường hợp này. Recall thì không, vì thẻ sai ở Recall chưa qua game. APK làm đúng như vậy (§7, Q-P1).

### 4.5 Recall (khi Recall là game cuối, R)

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-L01 | R, ở Recall | Thẻ 1 "Quên" | 0 | `answerQuestion` | D | ✅ |
| P-L02 | R, ở Recall | Thẻ 1 hết giờ, bấm "Tiếp" | 0 (hết giờ = sai) | `recall-game.tsx` | C | ✅ |
| P-L03 | R; thẻ 1 "Quên", thẻ 2..5 "Nhớ" | Lượt làm lại thẻ 1: "Quên", rồi "Nhớ" | 0 → 20 → 40 → 60 → 80 → 80 → 100 ⏸ | `questionMove` | D | 🐞 F3, F5 |
| P-L04 | R, thẻ 1 đang hiện đáp án | ⋮ → Trợ giúp, đóng | Không đổi; đồng hồ dừng | AC-F6 | C | ✅ |
| P-L05 | A | Recall | 0 suốt Recall | Q1 | D | 🐞 F3 |

### 4.6 Fill (A, game cuối mặc định)

Điều kiện đầu chung: A, đã xong Recall, % = 0.

| Id | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|
| P-F01 | Gõ đúng 5 thẻ | 20 → 40 → 60 → 80 → 100 ⏸ | §2, Q5 | D + C | 🐞 F3, F5 |
| P-F02 | Thẻ 1: sai, "Thử lại", đúng | 0 → 0 → 20; thẻ 1 vào hàng làm lại (luyện thêm) | BR-TYPE-013 | D | 🐞 F3 |
| P-F03 | Thẻ 1: "Hiện đáp án", "Thử lại", đúng | 0 → 0 → 20 | BR-TYPE-018 | D | 🐞 F3 |
| P-F04 | Thẻ 1: gõ sai, "Tôi đúng" | 0 → 20 | rightConfirm | C | 🐞 F3 |
| P-F05 | Thẻ 1: "Tôi quên" ở lượt đầu (thẻ chưa có trong `learned`) | 0 → 0; thẻ 1 về Box 0, rời phiên | Q3, BR-TYPE-020 | D | ✅ (% không đổi) |
| P-F06 | Đúng thẻ 2, 3 (40); thẻ 1 "Thử lại" rồi đúng (60, thẻ 1 còn trong hàng làm lại); đúng thẻ 4, 5 (100); lượt làm lại thẻ 1: "Tôi quên" | 40 → 60 → 80 → 100 → **80** → phiên xong: ⏸ **100** (Q-P3) → màn kết thúc ghi 4 thẻ đã học | Q3, Q-P3, F7 | D + C | 🐞 F2, F3, F5, F7 |
| P-F07 | Như P-F06, thoát ngay sau "Tôi quên" rồi mở lại | 80 trước và sau khi mở lại | §2.1, Q3 | H + E | 🐞 F2 |
| P-F08 | Như P-F05, xong cả phiên | Màn kết thúc ghi 4 thẻ đã học (không phải 5) | F7 | C | 🐞 F7 |
| P-F09 | Thẻ 1 "Tôi quên" ở lượt làm lại (thẻ chưa từng đúng) | Không đổi | Q3 | D | ✅ |

> **P-F06: phiên xong khi có thẻ "Tôi quên".** Trong lúc học, thanh hiện giá trị thật (80). Khi phiên xong, ⏸ hiện **100 %** trong 600 ms (Q-P3, chủ dự án 2026-11-18), rồi màn kết thúc ghi số thẻ thật sự đã học (4, F7). Lexilize không có bước này: thanh của nó không cập nhật sau câu cuối (BR-LSEQ-012).

### 4.7 Lượt làm lại, chuyển game

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-X01 | A | Qua từng game | % lúc mở mỗi game: Review 0, Match 0, Guess 0, Recall 0, Fill 0 | Q1 | D + C | 🐞 F3 |
| P-X02 | A, Fill: thẻ 1, 3 sai rồi "Thử lại" rồi đúng; thẻ 2, 4, 5 đúng | Hết lượt đầu, vào lượt làm lại | 20 → 40 → 60 → 80 → 100 ở lượt đầu; lượt làm lại thẻ 1, 3: 100 → 100 ⏸ | §2, Q-P1 | D | 🐞 F3 |
| P-X03 | R; Recall: thẻ 1, 3 "Quên", thẻ khác "Nhớ" | Lượt làm lại: thẻ 1 "Nhớ", thẻ 3 "Quên", thẻ 3 "Nhớ" | 0 → 20 → 20 → 40 → 60 → 80 → 80 → 100 ⏸ | `questionMove` | D | 🐞 F3 |

### 4.8 Tạm dừng, thoát, mở lại

| Id | Điều kiện đầu | Thao tác | % sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-Z01 | A, Fill, 2 thẻ xong (40) | Thoát (←), mở lại, "Tiếp tục" | 40 → 40 | §2.1 | D (v4 parse) + H + E | 🐞 F3 |
| P-Z02 | A, đang ở Guess (0) | Thoát, mở lại | 0 → 0 | §2.1 | H | 🐞 F3 (hiện tại > 0) |
| P-Z03 | A, Fill lượt làm lại, `learned` = 4 thẻ (80) | Thoát, mở lại | 80; vẫn ở lượt làm lại | §2.1 | D + H | 🐞 F3 |
| P-Z04 | C, giữa khối Match | Xem P-M03 | | | | |
| P-Z05 | A, Fill câu cuối, đang gõ (80) | Thoát, mở lại | 80; câu hiện lại cùng chữ đã gõ | `pending` | H + E | 🐞 F3 |
| P-Z06 | A, Fill (40); trong Cài đặt tắt Match | Mở lại phiên | 40 (`steps` của snapshot không đổi) | §2 | D + H | 🐞 F3 |
| P-Z07 | A, Fill (40); sửa chữ thẻ 2 ở trang bộ thẻ | Mở lại | 40 | BR §2.5 "Sửa thẻ" | H | 🐞 F3 |
| P-Z08 | A, Fill (40); "Ẩn từ" thẻ 2 (đã tính) qua ⋮ | Tiếp tục học; thoát rồi mở lại | 40 → 40; thẻ 2 vẫn trong phiên, trong mẫu số và trong `learned` | AC-F3 | H | 🐞 F3 |
| P-Z09 | A, Fill (40); xoá thẻ 2 ở nơi khác | Mở lại | Phiên cũ bị bỏ, phiên mới 0 (Q4) | P-S04 | H | 🐞 F3 |
| P-Z10 | A, Fill (40) ở tab 1 | Mở cùng phạm vi ở tab 2 | Tab 2: hộp thoại "đang học ở nơi khác", không vẽ %. "Học ở đây": nạp snapshot, 40 | session-multitab §4 | H | 🐞 F3 |
| P-Z11 | A, Fill (40); thiết bị khác lưu phiên với `learned` = 3 thẻ | "Học tiếp với bản mới" | 60 (theo snapshot mới) | AC-M9..M11 | H | 🐞 F3 |
| P-Z12 | A, Fill (40) | ⋮ → Cài đặt game, OK | 40 → 40 | AC-F5 | C | 🐞 F3 |
| P-Z13 | Phiên v3 đang mở ở Fill: `results.fill` = {1: correct, 2: wrong (đã qua ở lượt làm lại), 3: correct} | Cập nhật app, mở lại | Nâng lên v4 với `learned` = {1, 3} → 40 (cận dưới; thực tế đã xong 3 thẻ). Học tiếp thì % chỉ tăng | §2.1 | D | 🐞 (chưa có v4) |
| P-Z14 | Phiên v3 đang mở ở Guess | Cập nhật app, mở lại | `learned` = ∅ → 0 | §2.1 | D | 🐞 (chưa có v4) |
| P-Z15 | Snapshot v4 có `learned` chứa thẻ ngoài `queue`, trùng thẻ, hoặc khác rỗng khi chưa tới game cuối | Zod và SQL validate | Bị từ chối ở cả hai phía; bộ case dùng chung | §2.1 | D + `pnpm test:db` | 🐞 (chưa có v4) |

### 4.9 Kết thúc (Q5)

| Id | Điều kiện đầu | Thao tác | Kỳ vọng | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-E01 | A, Fill thẻ cuối | Gõ đúng | Thanh 100, vùng game `inert`, sau 600 ms (và sau khi lưu xong) mới tới màn kết thúc | §2.2 | C (fake timers) | 🐞 F5 |
| P-E02 | Như P-E01, trong 600 ms | Chạm vào nút trả lời, gõ phím Enter | Không có transition nào, không ghi gì thêm | §2.2 | C | 🐞 F5 |
| P-E03 | Như P-E01, trong 600 ms | Bấm ← | Thoát ngay về nơi mở phiên; câu cuối đã lưu; phiên đã xong (không còn để tiếp tục) | §2.2 | H | 🐞 F5 |
| P-E04 | Như P-E01, lần lưu cuối chậm 2 s | — | Thanh 100 trong 2 s, rồi mới tới màn kết thúc | §2.2 | C | 🐞 F5 |
| P-E05 | C, cặp Match cuối, đọc cặp mất 1,5 s | — | Màn kết thúc sau khi đọc xong (1,5 s > 600 ms) | §2.2, Q-E1 | C | 🐞 F5 |
| P-E06 | Bật giảm chuyển động | Như P-E01 | Không có hiệu ứng tô thanh; vẫn chờ 600 ms | §2.2 | C | 🐞 F5 |
| P-E07 | Mọi chuỗi thao tác | Sau mỗi transition | 0 ≤ x ≤ 100; x chỉ giảm khi "Tôi quên" trúng thẻ đã tính; x = 0 khi `currentStep` chưa phải game cuối | §2 | D (property test, chuỗi ngẫu nhiên) | 🐞 F3 |
| P-E08 | A, xong phiên không quên | Màn kết thúc | "5 thẻ mới đã học" = `|learned|` | F7 | C | ✅ (hiện bằng `queue.length`, cùng số) |

### 4.10 Hộp thoại "Tiếp tục phiên học?" và ô trang chủ (Q6)

| Id | Điều kiện đầu | Thao tác | Kỳ vọng | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-Q01 | A, Fill, `learned` = 2 thẻ | Mở trang bộ thẻ → bấm học | Hộp thoại: "…ở bước Điền, đã xong 40 %" (đúng số của thanh lúc thoát) | Q6 | C (`session-resume-dialog.test.tsx`) + D | 🐞 F4 |
| P-Q02 | A, đang ở Guess | Như trên | "…ở bước Đoán, đã xong 0 %" | Q6, Q1 | C + D | 🐞 F4 |
| P-Q03 | Như P-Q01 | Mở trang chủ | Ô "Tiếp tục" hiện thanh 40 % và nhãn "40 %" | Q6 | C (`home-view`) + D (`home-plan`) | 🐞 F4 |
| P-Q04 | Như P-Q01 | Bấm "Tiếp tục" trong hộp thoại | Thanh của màn học 40, bằng hộp thoại | Q6, §2.1 | H + E | 🐞 F4 |

## 5. Kịch bản các chế độ ôn (không đổi)

Thanh của chế độ ôn không có "%": tiêu đề hiện "n / N" và phần đầy của thanh là (n − 1)/N (BR-GUES-014).

| Id | Điều kiện đầu | Thao tác | "n / N" (thanh %) sau từng bước | Nguồn | Cấp | Trạng thái |
|---|---|---|---|---|---|---|
| P-V01 | Ôn tập, Guess, 4 thẻ | Đúng cả 4 | 1/4 (0) → 2/4 (25) → 3/4 (50) → 4/4 (75) → kết thúc | BR-GUES-014 | D + C | ✅ |
| P-V02 | Ôn tập, Guess, 4 thẻ | Thẻ 2 sai rồi các thẻ đúng | 1/4 → 2/4 → 2/4 → 3/4 → 4/4 → lượt làm lại: **4/4** (75) → kết thúc | BR-GUES-014, `review-replay-apk-parity.md` §3.3 | D + C | ✅ |
| P-V03 | Kiểm tra, Recall, 3 thẻ | Thẻ 1 "Quên"; lượt làm lại "Quên" rồi "Nhớ" | 1/3 → 2/3 → 3/3 → 3/3 → 3/3 → kết thúc | BR-RCLL-010 | D | ✅ |
| P-V04 | Ôn tập, Fill, 3 thẻ | Thẻ 1 "Thử lại" | 1/3 → 1/3 → (đúng) 2/3 | `answerInRound` `stay` | D | ✅ |
| P-V05 | Ôn tập, Guess, 3 thẻ | Thẻ 2 "Tôi quên" | 1/3 → 2/3 → 3/3 | `forgetInRound` | D | ✅ |
| P-V06 | Ôn tập, Match, 7 thẻ | Hết khối 1, rồi khối 2 | 1/7 suốt khối 1 → 6/7 → kết thúc | `review-screen.tsx:297` | C | ✅ |
| P-V07 | Ôn tập, Match | Ghép sai rồi đúng | Bộ đếm không đổi khi ghép sai | Q-CL1 | C | ✅ |
| P-V08 | Ôn tập, Guess, 10 thẻ, đã trả lời 4 | Đóng app, mở lại | Vòng mới với các thẻ còn đến hạn; chế độ ôn không có snapshot để tiếp tục | thiết kế hiện tại | H + E | ✅ |
| P-V09 | Ôn sớm, Một game | Như P-V01..V04 | Cùng bộ đếm | `review-round.ts` dùng chung | D | ✅ |

Tổng cộng **83 kịch bản**: 74 của Học mới (gồm 4 của hộp thoại tiếp tục và ô trang chủ) và 9 của chế độ ôn. 63 dòng 🐞 sẽ đỏ trước khi sửa (gồm 3 dòng còn chờ snapshot v4). 20 dòng ✅ phải xanh cả trước và sau khi sửa. P-Z04 chỉ trỏ sang P-M03.

## 6. Task theo vai trò

Thứ tự:
1. Tester viết test, những test đỏ là bằng chứng của bug.
2. BE làm domain và data, gồm snapshot v4.
3. UI nối vào màn.
4. Tester chạy lại.

Mỗi file chỉ một vai trò sửa. Nếu vai trò khác cần đổi một file không phải của mình thì nhắn Lead.

| Task | Vai trò | Nội dung | File sở hữu | Kịch bản |
|---|---|---|---|---|
| T-PG1 | **Tester** | Viết test domain theo §4 và §5, trước khi sửa. Một test chạy cả cửa sổ: từ `createNewLearningState` tới `finished`, kiểm % sau từng transition. P-E07 là property test. | `study/domain/game-progress.test.ts` (đổi sang `sessionLearningPercent`), `study/domain/new-learning-session.test.ts`, `study/domain/session-state.test.ts`, `review/domain/review-round.test.ts` | P-S*, P-R*, P-M*, P-G*, P-L*, P-F*, P-X*, P-Z01..Z03, Z13..Z15, P-E07, P-V01..V05, V09 |
| T-PG2 | **Tester** | Viết test màn: thanh và nhãn %, `aria-valuenow`, 600 ms với fake timers, `inert`, ←, hộp thoại tiếp tục, ô trang chủ, màn kết thúc | `study/screens/learn-screen.test.tsx`, `study/ui/session-resume-dialog.test.tsx`, `study/data/resumable-session.test.ts`, `home/domain/home-plan.test.ts`, test của `home-view` (tạo mới nếu chưa có) | P-S01..S04, P-R04..R06, P-M03, P-G02, P-F04, F06..F08, P-Z*, P-E01..E06, E08, P-Q* |
| T-PG3 | **BE** | Snapshot v4: Zod `newLearningStateV4Schema` với `learned` và các ràng buộc §2.1; đọc v3 rồi nâng lên v4 (cận dưới); repository ghi version 4; migration mới `is_valid_new_learning_state_v4` và ràng buộc nhận v4; bộ case dùng chung; parity; `pnpm test:db` | `study/domain/session-state.ts`, `study/domain/__fixtures__/new-learning-state-v4-cases.json`, `study/data/study-session-repository.ts`, `supabase/migrations/<ts>_study_session_state_v4.sql`, `supabase/tests/*` liên quan | P-Z13..Z15, P-Z01, Z03 |
| T-PG4 | **BE** | Domain: transition giữ `learned` (thêm khi `passedCardId` ở `lastStep`; `forgetFill` bỏ thẻ); hàm `sessionLearningPercent(state)` thay `gameLearningPercent`; `currentStepProgress` trả % cho hộp thoại tiếp tục và ô trang chủ | `study/domain/new-learning-session.ts`, `study/domain/game-progress.ts`, `study/data/resumable-session.ts`, `home/domain/home-plan.ts` | F2, F3, F4 |
| T-PG5 | **UI** | Màn học: thanh lấy `sessionLearningPercent(state)` ở mọi game (bỏ `pageIds` và `completedGames`); bỏ state `completedGames` và `loadCompletedGames` nếu không còn ai dùng (`learning-session.ts` thuộc BE: nhắn BE); khi `finished` ép thanh lên 100 % trong 600 ms theo §2.2 (Q-P2, Q-P3); màn kết thúc đếm `|learned|` | `study/components/new-learning-session-view.tsx`, `study/screens/learn-screen.tsx`, `app/dev/redesign-lab/learn-lab.tsx` | F1, F5, F7 |
| T-PG6 | **UI** | Hộp thoại tiếp tục và ô trang chủ hiện %: đổi chuỗi `resume.description` ("đã xong {percent} %") và `home.next.resume.progress` ở cả `vi` và `en`; đổi props `doneCards/totalCards` thành `percent` | `study/ui/session-resume-dialog.tsx`, `study/hooks/use-resumable-session.ts`, `home/ui/home-view.tsx`, `l10n/messages/study.ts`, `app/dev/redesign-lab/{home-lab,study-tools-lab}.tsx` | F4 |
| T-PG7 | **SA/BA** | Theo dõi: đánh dấu "đã cài đặt" ở BR §2.5 khi T-PG3..6 xong; cập nhật WBS (MD và YAML) nếu có task tương ứng; đối chiếu kết quả test với §4 | `docs/**` | — |

`study/data/learning-session.ts` (`loadCompletedGames`) do BE sở hữu. UI bỏ chỗ dùng, BE bỏ hàm và câu SQL `selectCompletedGamesOfCards` nếu không còn nơi nào khác dùng (kiểm bằng `rg -nw selectCompletedGamesOfCards apps/web/src`).

## 7. Q-P1: APK làm thế nào (đối chiếu 2026-11-18)

### 7.1 Kết quả đối chiếu

**1. Thẻ sai rồi đúng ở lượt đầu được tính là đã qua game ngay lúc đúng, không phải chờ lượt làm lại.**
- `State.setResult` chỉ ghi khi từ chưa có game đó. Câu trả lời đúng thêm game kế tiếp vào tiến độ của từ, và thêm cả LAST nếu kế tiếp là LAST; câu trả lời sai không thêm gì.
  - Nguồn: BR-SRS-042, EVD-SRSBOX-096 (`State.java` `setResult` 684–705).
- **Guess:** mỗi lần chạm, kể cả chạm sai, đều gọi `updateStatisticRecord(record, correct)`. Lần chạm đúng đầu tiên trên màn đó ghi game và chuyển câu, nên thẻ sai rồi đúng nhận LAST ngay khi Guess là game cuối. Thẻ vẫn bị đẩy vào hàng làm lại vì lần chạm sai.
  - Nguồn: BR-GUES-005, EVD-GUES-005 (`GuessItPresenter.java:178`).
- **Fill:**
  - Gõ sai rồi "Thử lại" không ghi gì; gõ đúng sau đó tính như đúng ngay lần đầu (có bước của bậc), rồi thẻ vẫn được hỏi lại.
  - "Trợ giúp" rồi "Thử lại" ghi là sai.
  - Nguồn: BR-TYPE-017.
- **Recall:** sai không ghi game; thẻ chỉ qua khi đúng ở lượt làm lại.
  - Nguồn: BR-SRS-042.
- **Khi game cuối ghi xong:** từ có trạng thái HAVE_LEARNED và chuyển ngay sang Box 1 tại câu trả lời đó.
  - Nguồn: BR-LSEQ-004.

**2. Thanh trong lượt làm lại ở phần các từ đã có LAST, không phải (N−1)/N.**
- Thanh của Learn = `(int)(100 × S / N)`, mỗi từ góp 0 hoặc 1. Thanh chỉ làm mới ở `onBeforeShow`, tức mỗi lần chuẩn bị câu, kể cả câu của lượt làm lại.
  - Nguồn: BR-LSEQ-012; EVD-LSEQ-022 (`GameActivity.java` `getGameLearningProgress` 416–427); EVD-LSEQ-052 (`State.java` 405–415); EVD-LSEQ-023 (`onBeforeShow`).
- (N−1)/N là bộ đếm của các chế độ ôn (BR-GUES-014). Màn Learn bỏ qua RECORD_ID/ALL_WORDS và chỉ vẽ thanh này.

**3. Có: APK lên 100 % trước khi phiên xong.**
- Ví dụ: Guess là game cuối, thẻ 1 sai rồi đúng, các thẻ khác đúng. Hết lượt đầu, mọi từ đã có LAST, nên câu làm lại của thẻ 1 hiện với thanh 100 %.
- Ngược lại, không có lượt làm lại thì APK **không bao giờ** hiện 100 %: thanh không làm mới sau câu trả lời cuối (BR-LSEQ-012), mà hiện thẳng hộp thoại "học tiếp".

### 7.2 Đề xuất

Làm theo APK; §2 và các kịch bản P-G02, P-G03, P-X02, P-F02, P-F03, P-F06 đã viết theo cách này:
- Một thẻ vào `learned` ở lần đúng đầu tiên của game cuối, kể cả khi trước đó đã sai trên cùng màn (Guess chạm sai, Fill gõ sai rồi "Thử lại").
- Không vào khi Fill "Trợ giúp" rồi "Thử lại", hay khi Recall sai.
- Thanh có thể đứng 100 % suốt lượt làm lại.

Hai chỗ lệch so với APK, đều có lý do:
- App vẽ lại thanh ngay sau mỗi transition, APK chờ câu kế tiếp. Kết quả nhìn thấy chỉ khác ở câu cuối, và chỗ đó đã có quyết định Q5/Q-P3 (ép 100 % trong 600 ms).
- Mẫu số là cả cửa sổ (Q2).

**Đã chốt theo APK như trên** (chủ dự án qua Lead, 2026-11-18). Code hiện tại đã ghi "qua game" đúng thời điểm này (`answerGuess`, `answerQuestion` với `passedCardId`), nên không cần thêm luật mới; chỉ cần BE giữ `learned` theo `passedCardId` của game cuối (T-PG4).

Q-P1..Q-P4 đều đã chốt (§1). Không còn câu hỏi mở.

## 8. Để e2e khi bật lại

E2E đang tắt (chủ dự án 2026-11-17). Các kịch bản dưới đây đã có test ở cấp domain hoặc màn. Phần cần trình duyệt thật thì viết spec khi bật lại e2e, và thêm spec đó vào `apps/web/e2e/affected.json`.

| Kịch bản | Đã có test | Phần còn để e2e |
|---|---|---|
| P-R04 | Domain: `game-progress.test.ts` "P-R04" (lưu sửa thẻ ở trang 2 → 20 rồi 40) | Trên màn thật: Review là game duy nhất được bật; mở hộp thoại sửa thẻ từ nút bút chì, lưu, rồi đọc nhãn "40%" và `aria-valuenow` |
| P-R06 | Domain: `game-progress.test.ts` "P-R06" (cửa sổ 10 thẻ, xem 7 trang → 70; mở lại vẫn 70) | Trên màn thật: thoát bằng ←, mở lại từ trang bộ thẻ qua hộp thoại "Tiếp tục phiên học?" (hộp thoại ghi 70 %), rồi kiểm thanh 70 % và trang Review đúng chỗ |
| Các ô có cấp **E** ở §4 | Domain và màn, theo cột "Cấp" | Đủ 5 game với 5 thẻ; mở lại giữa Review và giữa khối Match; "Tôi quên" rồi mở lại; Ôn tập có lượt làm lại |


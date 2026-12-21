# Phiên Học mới mở ở nhiều nơi: cảnh báo đa tab và hai máy (QĐ3)

Trạng thái: **ĐÃ CÀI ĐẶT trên `main`, chưa có e2e** (đối chiếu 2026-11-18: `shared/lib/exclusive-lock.ts`, `features/study/domain/session-origin.ts`, `data/study-session-repository.ts` `watchStamp`, `hooks/use-learn-lock.ts`, `hooks/use-session-watch.ts`, `ui/session-elsewhere-dialog.tsx`, nối vào `screens/learn-screen.tsx`; vitest của các file đó qua; chưa kiểm ảnh 360 px và e2e hai tab, e2e đang tắt). Phần "CHƯA CÀI ĐẶT" và "chưa có mục nào" ở §7 là ghi chú lịch sử (SA/BA, 2026-11-17). Chủ dự án quyết 2026-11-17 (QĐ3 trong [`review-improvements.md`](../../archive/work/reviews/review-improvements.md) §3): hai máy hoặc hai tab cùng phiên thì **bản ghi sau thắng**, mở lại thì **dựng lại từ dữ liệu đã đồng bộ**, và **làm luôn cảnh báo đa tab trong đợt này**. Nội dung cảnh báo, lựa chọn và phạm vi hai máy dưới đây do SA/BA đề xuất và chủ dự án đã xác nhận 2026-11-17 (§8). Luật tóm tắt: `docs/product/business-rules.md` §2.3.

Lexilize không lưu phiên nên không có tình huống này; mọi luật ở đây là **S**.

## 1. Hiện trạng (đối chiếu code, 2026-11-17)

- Snapshot là một dòng `study_sessions` (schema baseline: `revision bigint`, `status`, `state jsonb`). `StudySessionRepository.save` (`apps/web/src/features/study/data/study-session-repository.ts:131`) đọc `revision` **từ database của máy** rồi ghi `revision + 1` trong một `writeTransaction`.
- **Hai tab cùng trình duyệt** dùng chung một database PowerSync của origin. Tab nào lưu sau thì dòng mang snapshot của tab đó: bản ghi sau thắng đã đúng. Nhưng mỗi tab giữ trạng thái game trong bộ nhớ và không biết tab kia đã lưu, nên hai tab ghi đè nhau ở mỗi lượt và người học thấy hai tiến độ khác nhau.
- **Hai máy:** server (`save_study_session`, migration `20261104100300_study_session_rpc.sql`) chỉ nhận bản có `revision` **lớn hơn hẳn** bản đang lưu; bằng hoặc nhỏ hơn thì trả `stale`, connector coi là đã xử lý và máy nhận bản của server ở lần đồng bộ sau (`supabase-connector.ts:187`). Hệ quả:
  - Máy lưu sau đã đọc bản đồng bộ của máy kia: `revision` lớn hơn, bản sau thắng.
  - Hai máy cùng lưu từ một `revision` (cả hai offline, hoặc lưu gần như cùng lúc): **bản lên server trước** thắng ở `revision` đó; bản của máy kia bị bỏ, máy đó nhận bản server. Lần lưu kế của máy thua đọc `revision` mới rồi cộng 1, nên lại ghi đè. Đây là sai khác nhỏ so với "bản ghi sau thắng"; chấp nhận được vì tiến độ thật chỉ cộng thêm. Cảnh báo hai máy ở §4.2 bắt được cả trường hợp này.
- `updated_at` do trigger `set_updated_at` của server đặt, nên bản đồng bộ về của chính lần lưu của máy này cũng đổi `updated_at`. **Không** dùng `updated_at` để phân biệt "mình ghi" và "nơi khác ghi".
- Tiến độ thật (`card_completed_games`, `card_progress`, `study_day_cards`) chỉ cộng thêm và có bảo vệ ghi cũ ở server (§2.1 của BUSINESS_RULES), nên ghi đè snapshot không làm mất thẻ đã qua game.
- App đã dùng Web Locks (PowerSync giữ khoá đồng bộ; `infrastructure/powersync/describe-web-locks.ts` ghi các khoá vào log).

## 2. Chọn API trình duyệt

| Việc | API | Lý do | Baseline |
|---|---|---|---|
| Biết phiên đang mở ở tab khác, và nhường | **Web Locks** (`navigator.locks.request(name, { ifAvailable: true }, cb)`; `{ steal: true }` để lấy) | Khoá tự nhả khi tab đóng, crash hay bị trình duyệt bỏ (discard), nên không có "tab ma" như cách ghi nhịp tim vào `localStorage`. `steal` làm promise của tab đang giữ bị từ chối (`AbortError`), nên tab cũ biết ngay mà không cần kênh riêng. Một API cho cả phát hiện lẫn nhường. | Widely available (Chrome 69, Firefox 96, Safari 15.4; Baseline 2022) |
| Báo cho tab kia | không cần thêm | `steal` đã báo. **BroadcastChannel** (Widely available, Baseline 2022) chỉ cần nếu sau này muốn tab cũ hiện tên thiết bị hay thời điểm; không dùng ở đợt này để bớt code. | — |
| Biết máy khác vừa lưu | `watchAll` của PowerSync (`infrastructure/powersync/sql-statement.ts:121`) trên dòng `study_sessions` của phiên | Dữ liệu đồng bộ đã về database của máy; không cần API trình duyệt. | — |

Không dùng: sự kiện `storage` + nhịp tim (tab ma khi crash, phải tự hết hạn), `SharedWorker` (Android Chrome không có), `visibilitychange` để nhả khoá (người học chuyển tab rồi quay lại phải học tiếp được).

Trình duyệt không có `navigator.locks` (ngoài Baseline hoặc trang không chạy trên HTTPS): không cảnh báo đa tab, hành vi như hiện nay; phần hai máy vẫn chạy.

**modern-web-guidance:** đã tra bằng CLI ghim (`modern-web-guidance@1.0.0`, `--skill-version 2026_11_09-5bcc021b`) với các truy vấn "broadcast channel tabs", "web locks multiple tabs", "cross tab communication", "page visibility lifecycle", "cross-document messaging storage event". Không có guide nào cho Web Locks hay BroadcastChannel (kết quả gần nhất: `tabs`, `efficient-background-processing`, `detect-initial-visibility-state`, không liên quan). Mức Baseline trong bảng lấy theo hiểu biết hiện có (Safari 15.4 phát hành 03/2022); BE kiểm lại trên MDN hoặc `web-features` trước khi code và ghi vào báo cáo.

## 3. Khái niệm

- **Phạm vi phiên:** `deckId`, hoặc gốc của một cặp ngôn ngữ (snapshot v3, BUSINESS_RULES §2.3). Mỗi phạm vi có nhiều nhất một phiên dở.
- **Khoá học:** Web Lock tên `studybloom.learn.<userId>.<khoá phạm vi>`, với khoá phạm vi là `deck:<deckId>` hoặc `root:<firstLanguageId>:<secondLanguageId>`. Khoá theo phạm vi, không theo id phiên, để hai tab không cùng **tạo** hai phiên mới cho một phạm vi. Có `userId` để hai tài khoản trên một trình duyệt không chặn nhau.
- **Tab giữ khoá:** tab duy nhất được ghi snapshot và tiến độ của phạm vi đó.
- **Dấu của tab:** `{ revision, state }` của lần lưu hoặc lần đọc gần nhất của chính tab. Dùng để biết một thay đổi của dòng là của tab này hay từ nơi khác.

## 4. Hành vi

### 4.1 Cùng trình duyệt

1. Mở màn Học mới của một phạm vi: tab xin khoá học với `ifAvailable`. **Chưa** đọc hay tạo phiên, chưa vẽ game, chưa đọc tiếng, chưa giữ màn hình sáng trước khi có kết quả.
2. Được khoá: chạy như hiện nay (tìm phiên dở, hỏi tiếp tục, …).
3. Không được khoá (tab khác đang giữ): hiện hộp thoại **"Phiên học này đang mở ở tab khác"**, lời giải thích một câu ("Học ở tab này thì tab kia sẽ dừng. Tiến độ đã lưu không mất."), hai nút: **Học ở tab này** (nút chính) và **Quay lại**. Hộp thoại không đóng bằng chạm ngoài; Esc = Quay lại.
   - *Học ở tab này:* xin khoá với `steal`, rồi làm bước 2 (đọc snapshot từ database của máy).
   - *Quay lại:* rời màn học như ← (BUSINESS_RULES §2.5).
4. Tab đang giữ khoá bị lấy (promise của khoá bị từ chối):
   - dừng ngay: huỷ lượt đọc, dừng đồng hồ Recall, bỏ thao tác đang dở (câu trả lời chưa xong không được tính, như ←), nhả Wake Lock, đóng hộp thoại đang mở của game (sửa thẻ: thay đổi chưa lưu bị bỏ);
   - **không ghi gì nữa**: mọi lượt lưu bắt đầu sau lúc mất khoá bị bỏ; transaction đã bắt đầu thì chạy xong (nguyên tử, không ghi nửa chừng);
   - hiện lớp chặn trên màn học **"Phiên học này đã chuyển sang tab khác"** với **Học ở tab này** (lấy lại khoá bằng `steal`, đọc lại snapshot từ database, dựng lại như mở lại phiên: Review ở trang đầu, §3.1) và **Thoát**.
5. Lấy lại phiên mà tab kia đã kết thúc phiên hoặc đã "Bắt đầu lại" (dòng `completed` hoặc bị xoá): chạy luồng mở bình thường (không có phiên dở thì bắt đầu cửa sổ mới / hỏi như hiện nay), không báo lỗi.
6. Tab ẩn không nhả khoá. Tab đóng, tải lại, crash hay bị bỏ thì khoá tự nhả; tải lại chính tab đang giữ thì tab đó xin lại được ngay.
7. Hai phạm vi khác nhau (một bộ và gốc chứa bộ đó) không chặn nhau: tiến độ thật chỉ cộng thêm.

### 4.2 Hai máy (qua dữ liệu đồng bộ)

1. Tab giữ khoá theo dõi dòng `study_sessions` của phiên đang chơi (`revision`, `status`, `state`).
2. Mỗi lần dòng đổi, so với dấu của tab:
   - `revision` lớn hơn, **hoặc** cùng `revision` mà snapshot khác (so theo giá trị đã parse, không so chuỗi JSON vì `jsonb` đổi thứ tự khoá): thay đổi từ máy khác;
   - `status = completed` mà tab chưa kết thúc: máy khác đã xong phiên;
   - dòng biến mất: máy khác đã "Bắt đầu lại";
   - còn lại (bản đồng bộ của chính lần lưu của tab, `revision` nhỏ hơn): bỏ qua.
3. Thay đổi từ máy khác: dừng game như §4.1 bước 4 (không ghi), hiện hộp thoại **"Phiên học này vừa được học tiếp trên thiết bị khác"** với **Dùng tiến độ mới** (nút chính: dựng lại từ snapshot vừa về) và **Tiếp tục ở đây** (giữ trạng thái đang hiện; dấu của tab cập nhật theo dòng mới, lần lưu kế ghi `revision` mới + 1 nên ghi đè, đúng "bản ghi sau thắng").
4. Máy khác đã xong phiên hoặc đã bắt đầu lại: hộp thoại một nút **"Phiên học này đã kết thúc trên thiết bị khác"** → **Đóng** (rời màn như ←). Tiến độ thật đã đồng bộ.
5. Giới hạn: chỉ phát hiện khi có mạng và bản đồng bộ đã về; offline thì không báo, và khi có mạng lại thì luật ở §1 quyết định bản nào ở lại. Không báo khi người học chưa mở màn học (mở lại thì dựng lại từ dữ liệu đã đồng bộ, như §2.3).

### 4.3 Tương tác với snapshot và "bản ghi sau thắng"

- Không đổi cấu trúc snapshot v3, không đổi `revision`, không migration, không đổi publication, `powersync/sync-rules.yaml` hay `schema.ts`.
- Snapshot vẫn chỉ để tiếp tục; quyết định lên hộp vẫn ở `card_completed_games` (BUSINESS_RULES §2.3, AGENTS "Dữ liệu").
- "Dựng lại" = cùng đường với mở lại phiên: đọc snapshot + `completedGames` (đợt 1, `OpenedLearningSession`) từ database, áp `skipFinishedReview`, Review ở trang đầu.
- Khoá chỉ chặn **ghi** từ tab không giữ khoá trong màn Học mới; các màn khác (sửa thẻ ở trang bộ thẻ, thống kê) không đổi.

## 5. Acceptance criteria

- **AC-M1** Given tab A đang ở màn Học mới của bộ X, When tab B (cùng trình duyệt, cùng tài khoản) mở Học mới của bộ X, Then B hiện hộp thoại "đang mở ở tab khác" với hai nút, B chưa vẽ game, chưa ghi `study_sessions`, chưa đọc tiếng.
- **AC-M2** Given AC-M1, When B chọn "Học ở tab này", Then A dừng (không đọc, đồng hồ Recall dừng) và hiện lớp chặn "đã chuyển sang tab khác"; B dựng phiên từ snapshot trong database (cùng `revision` mà A lưu cuối); sau đó chỉ B làm tăng `revision`.
- **AC-M3** Given A đã mất khoá, When một thao tác của A đang dở kết thúc (vd. hết khoảng chờ sau câu đúng), Then không có lượt ghi `study_sessions`, `card_completed_games` hay `study_day_cards` nào từ A.
- **AC-M4** Given AC-M1, When B chọn "Quay lại" (hoặc Esc), Then B rời màn học; A không bị ảnh hưởng.
- **AC-M5** Given A hiện lớp chặn, When A chọn "Học ở tab này", Then A lấy lại khoá, dựng lại từ database (Review ở trang đầu), và B hiện lớp chặn.
- **AC-M6** Given tab đang giữ khoá bị đóng hoặc tải lại, When tab khác mở Học mới của cùng phạm vi, Then không có cảnh báo.
- **AC-M7** Given A học bộ X và B học bộ Y (hoặc tài khoản khác), Then không tab nào cảnh báo.
- **AC-M8** Given trình duyệt không có `navigator.locks`, Then màn học chạy như hiện nay, không lỗi, không cảnh báo đa tab.
- **AC-M9** Given máy 1 đang ở màn học của phiên P với dấu `revision = n`, When bản đồng bộ về có `revision > n`, hoặc `revision = n` với snapshot khác, Then máy 1 dừng game và hiện hộp thoại "vừa được học tiếp trên thiết bị khác" với hai nút.
- **AC-M10** Given AC-M9, When chọn "Dùng tiến độ mới", Then game dựng lại từ snapshot vừa về; When chọn "Tiếp tục ở đây", Then game chạy tiếp từ trạng thái đang hiện và lần lưu kế ghi `revision` = (revision của dòng) + 1.
- **AC-M11** Given máy 1 đang ở màn học, When bản đồng bộ cho thấy phiên đã `completed` hoặc dòng bị xoá, Then hiện hộp thoại một nút "đã kết thúc trên thiết bị khác", Đóng thì rời màn học.
- **AC-M12** Bản đồng bộ của chính lần lưu của máy (cùng `revision`, cùng snapshot, `updated_at` khác) không làm hiện cảnh báo.
- **AC-M13** Hộp thoại và lớp chặn: 360 px không tràn, nút ≥ 44 px, focus vào nút chính khi mở, trình đọc màn hình đọc tiêu đề và lời giải thích, axe sạch (sáng, tối); chuỗi qua `useT()` (vi + en).
- **AC-M14** Ghi log `info` một lần mỗi lần mất khoá và mỗi lần phát hiện thay đổi từ máy khác (không có nội dung thẻ, không có id thẻ), để đo tần suất.

## 6. Traceability

| AC | Luật | Tầng / file | Test |
|---|---|---|---|
| M1, M4, M6, M7, M8 | BR §2.3 "Hai tab" | `shared/lib/exclusive-lock.ts` (mới); `features/study/hooks/use-learn-lock.ts` (mới); `screens/learn-screen.tsx` | unit `exclusive-lock.test.ts` (LockManager giả: được, không được, không hỗ trợ); `use-learn-lock.test.ts`; e2e hai trang cùng context |
| M2, M3, M5 | BR §2.3 | `use-learn-lock.ts` (mất khoá → `lost`); `learn-screen.tsx` chặn ghi; `data/session-writer.ts` nhận cờ "còn quyền ghi" | unit writer: không ghi khi `canWrite() === false`; component test màn học; e2e |
| M9, M10, M12 | BR §2.3 "Hai máy" | `domain/session-origin.ts` (mới, hàm thuần `classifySessionChange`); `data/sql/select-study-session-stamp.sql` + `statements.ts`; `data/study-session-repository.ts` (`watchStamp`) | unit domain (lớn hơn, bằng mà khác, bằng mà giống khác thứ tự khoá, nhỏ hơn); `packaged-sql.test.ts`; repository test với `watchAll` |
| M11 | BR §2.3 | như trên (`completed`, mất dòng) | unit domain; component test |
| M13 | REDESIGN_SPEC, AGENTS a11y | `ui/session-elsewhere-dialog.tsx` (mới), i18n `study.elsewhere.*` | component test; axe trong `a11y-learner.spec.ts` |
| M14 | `docs/runbooks/client-logging.md` | `use-learn-lock.ts`, `learn-screen.tsx` | unit (logger giả) |

## 7. Phân việc (đợt bổ sung, sau đợt 1)

Không trùng file với danh sách đợt 1 ở `review-apk-parity.md` §10, trừ các file ghi **(trùng)**: những file này vẫn thuộc đúng chủ của đợt 1 (cùng phiên), nên không có hai chủ cho một file; chỉ cần làm sau phần việc đợt 1 trên file đó.

**BE Developer** (kiểm nhánh `-be` @b7d8da58 ngày 2026-11-17: **chưa có** mục nào dưới đây)

Sửa:
- `apps/web/src/shared/lib/exclusive-lock.ts` + `.test.ts` (mới): bọc Web Locks. `acquireExclusiveLock(name, { steal?: boolean }): Promise<ExclusiveLock | null>` (`null` = đang bị tab khác giữ); `ExclusiveLock = { lost: Promise<void>; release(): void }`; không có `navigator.locks` thì trả khoá giả luôn được (AC-M8). Không import React.
- `apps/web/src/features/study/domain/session-origin.ts` + `.test.ts` (mới): `classifySessionChange(own: { revision: number; state: NewLearningState }, observed: { revision: number; status: StudySessionStatus; state: NewLearningState } | null): 'own' | 'foreign' | 'finished'` theo §4.2 bước 2; so snapshot theo giá trị.
- `apps/web/src/features/study/data/sql/select-study-session-stamp.sql` (mới: `revision, status, state` theo id) + `data/statements.ts`.
- `apps/web/src/features/study/data/study-session-repository.ts` + `.test.ts` (không có trong đợt 1): `watchStamp(sessionId, signal)` qua `watchAll`, parse bằng Zod snapshot hiện có.
- `apps/web/src/features/study/data/session-writer.ts` + `.test.ts` **(trùng, BE đợt 1)**: nhận `canWrite: () => boolean`; `false` thì bỏ lượt ghi (không ném lỗi, log `info` một lần).
- `apps/web/src/features/study/index.ts` nếu cần export.

Không đụng: `features/study/{ui,components,screens,hooks}/**`, `l10n/**`, `e2e/**`, `docs/**`, `supabase/**`, `powersync/**`, `infrastructure/powersync/schema.ts`, Zod `session-state.ts`.

Kiểm chứng: typecheck, lint, vitest các test trên, `infrastructure/powersync/packaged-sql.test.ts`.

**UI Developer**

Sửa:
- `apps/web/src/features/study/hooks/use-learn-lock.ts` + `.test.ts` (mới): xin khoá theo phạm vi trước khi mở phiên; trạng thái `pending | held | busy | lost | unsupported`; `takeOver()` (steal), `release()` khi rời màn.
- `apps/web/src/features/study/ui/session-elsewhere-dialog.tsx` + `.test.tsx` (mới): một component, ba biến thể (`busy`: tab khác; `lost`: đã chuyển tab; `foreign`/`finished`: máy khác), `open`/`onOpenChange` do màn giữ, dùng `AlertDialog` official.
- `apps/web/src/features/study/screens/learn-screen.tsx` + `.test.tsx` **(trùng, UI đợt 1)**: chờ khoá trước khi mở phiên; `lost`/`foreign` thì dừng game (huỷ đọc, dừng Recall, nhả Wake Lock) và truyền `canWrite` cho writer; theo dõi `watchStamp`; "Dùng tiến độ mới" đi lại đường mở phiên.
- `apps/web/src/l10n/messages/study.ts` **(trùng, UI đợt 1)**: `study.elsewhere.*` (vi + en).
- `docs/ui-redesign/inventory/component-mapping.yaml`: mục cho hộp thoại mới.

Không đụng: `features/study/{domain,data}/**`, `shared/lib/**`, `features/preferences/**`, `shared/ui/primitives/**`, `e2e/**`, `supabase/**`, `powersync/**`, `docs/product/business-rules.md`.

Kiểm chứng: typecheck, lint, vitest cạnh file, validator `ui_inventory`, ảnh 360 px (sáng, tối) của ba biến thể hộp thoại.

**Tester (đợt 2)**

`apps/web/e2e/study-multitab.spec.ts` (mới) + `affected.json`: hai `page` trong **cùng** `BrowserContext` (cùng origin, cùng database) cho AC-M1..M7; AC-M9..M12 bằng `localSql` ghi dòng `study_sessions` với `revision` lớn hơn như bản đồng bộ về. Thêm hộp thoại vào `a11y-learner.spec.ts`. Không sửa `src/`.

## 8. Quyết định của chủ dự án (2026-11-17)

- **M1. Tab mở sau: hỏi người học** (theo khuyến nghị): hộp thoại §4.1 bước 3, nút chính "Học ở tab này".
- **M2. Phần hai máy: làm ngay** trong đợt này (§4.2).
- **M3. Hộp thoại hai máy: hai nút**, nút chính **"Dùng tiến độ mới"**, nút phụ **"Tiếp tục ở đây"** (§4.2 bước 3).
- **M4. Không áp cho chế độ Ôn tập** (chủ dự án không trả lời; theo khuyến nghị). Xem lại khi làm Q-B4.

## 9. File đã đọc

`supabase/migrations/20261104100300_study_session_rpc.sql` (1–30, 160–230); `apps/web/src/features/study/data/study-session-repository.ts`; `features/study/domain/session-revision.ts`; `features/study/data/sql/update-study-session-state.sql`, `select-study-session-version.sql`; `infrastructure/powersync/sql-statement.ts` (`watchAll`), `describe-web-locks.ts`, `supabase-connector.ts` (stale); `docs/architecture/database/schema-baseline-22-tables.sql` (`study_sessions`); `powersync/sync-rules.yaml` (`study_sessions`); `docs/product/business-rules.md` §2.3.

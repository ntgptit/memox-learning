# Sửa lỗi thông báo và push sau review chéo (M40): kế hoạch triển khai

> **Cho agent thực hiện:** làm bằng `superpowers:executing-plans` trong phiên (luật repo: không subagent nếu chủ dự án chưa đồng ý). Mỗi bước có ô `- [ ]`. WP và trạng thái ở mục M40 của [`wbs.md`](wbs.md).

**Mục tiêu:** sửa mọi lỗi đã thống nhất sau hai vòng review chéo (review ngoài 22 mục, phản biện, đối chiếu code ở `main` @ `647d0fee`, 2026-12-18) mà không dựng lại hệ thống thông báo.

**Kiến trúc:** giữ ba kênh hiện có (hộp thư qua PowerSync, push qua Edge Function `push`, nhắc ôn local). Sửa theo bốn trục: (1) một chỗ duy nhất giữ vòng đời đăng ký push theo phiên đăng nhập; (2) mọi mark của hộp thư mang mốc `seen` là `updated_at` (giờ server) của bản người dùng đã thấy, client và server cùng so theo mốc đó, không so theo giờ máy; (3) mark đang chờ tải lên đọc lại từ hàng đợi `ps_crud` của database đang mở, nên tự gắn với tài khoản và sống qua reload; (4) bấm push trên web chuyển ý định điều hướng cho router của SPA.

**Công nghệ:** React 19 + Vitest (web), PostgreSQL routine + `pnpm test:db`, Deno test của Edge Function, Service Worker (`public/push-sw.js`), Capacitor push và local notifications.

**Nguồn:** kết luận thống nhất ghi ở bảng "Kết luận" dưới đây; nghiệp vụ ở [`notifications.md`](../product/features/notifications.md) (N5, NTF-05, NTF-06, NTF-10), [`support-chat.md`](../product/features/support-chat.md) (SUP-09, SUP-10), [`business-rules.md`](../product/business-rules.md) §6 (nhắc ôn), runbook [`push-notifications.md`](../runbooks/push-notifications.md).

## Kết luận đã thống nhất (đầu vào của kế hoạch)

| ID | Lỗi | Ưu tiên | WP |
|---|---|---|---|
| BUG-01 | Đăng xuất không gỡ push; `disable()` gọi RPC trước khi gỡ token trên máy; `useSupportPush` gọi `enable()` sau khi unmount | P1 | 40.1 |
| BUG-06 | Đăng ký push chỉ chạy khi mở chat; không tự phục hồi khi token/subscription đổi | P2 | 40.1 |
| BUG-07 | `serviceWorker.ready` có thể chờ mãi | P3 | 40.1 |
| BUG-08 | Đã cấp quyền mà RPC đăng ký lỗi thì không còn nút thử lại | P3 | 40.1 |
| BUG-12 | iOS native bị coi là có push (sẽ treo sau `cap sync` vì `AppDelegate` thiếu callback) | P3 | 40.1 |
| BUG-13 | `register()` native không có timeout | P3 | 40.1 |
| BUG-02 | Mark của hộp thư (Zustand) dùng chung giữa các tài khoản | P1 | 40.2 |
| BUG-05 | Mark `read` và `read_all` đánh dấu cả bản gộp hoặc dòng người dùng chưa thấy (server và client) | P2 | 40.2 |
| BUG-11 | Mark offline mất khi reload (bảng `insertOnly`, không đọc lại được) | P2 | 40.2 |
| BUG-18 | Giờ máy sai làm sai badge và "đọc tất cả" | P3 | 40.2 |
| BUG-04 | Màn chat không còn gọi `useReadSupportReplies` (regression của sổ lỗi `2026-11-25-support-reply-notification-stays-unread`) | P2 | 40.3 |
| BUG-19 | Mục hết hạn vẫn "cần xử lý" tới job dọn hằng ngày | P2 | 40.3 |
| BUG-17 | Edge Function xoá thiết bị với mọi HTTP 400 của FCM | P2 | 40.4 |
| BUG-21 | Thiếu cấu hình FCM thì cả Web Push ngừng (503) | P3 | 40.4 |
| BUG-22 | Trigger push có URL production cố định làm dự phòng | P3 | 40.4 |
| BUG-09 | Bấm push làm tải lại tab đang dùng | P3 | 40.5 |
| SW-NEW | `WindowClient.navigate()` reject với cửa sổ không do SW điều khiển, không có dự phòng mở cửa sổ | P2 | 40.5 |
| BUG-15 | (b) lịch nhắc đã huỷ vẫn nằm trong `scheduledAt`, bị tính là "lần báo trước"; (a) replanner cũ còn chạy sau khi đổi tài khoản | P2 / P3 | 40.6 |
| BUG-03 | Phản hồi hỗ trợ gộp vào dòng chưa đọc thì không push lại | Chờ chủ dự án | 40.7 |

**Không làm (đã thống nhất):** BUG-10, BUG-14, BUG-20 (không phải lỗi); BUG-16 (push "cố gắng hết sức" có chủ đích, không dựng Delivery Outbox); APNs; refactor toàn hệ thống thông báo; đích mở cho `wallet.premium_expiring` (chưa có màn Gia hạn).

## Ràng buộc chung

- Không comment trong `apps/web/src` (SC49). SQL của client là file `.sql` nạp qua `defineStatement`.
- Routine: sửa `supabase/schemas/<schema>/functions/<miền>/<tên>.sql` và thêm migration mới `supabase/migrations/<14 số>_<động từ>_<đối tượng>.sql`; không sửa migration đã áp. Giữ chữ ký RPC cũ (tham số mới chỉ là khoá JSON mới), client cũ vẫn chạy.
- Trước khi sửa mỗi khu vực: `PYTHONPATH=tools/defect-log python3 -m defect_log consult <đường dẫn>`, làm theo `prevention`, ghi ID đã áp vào commit message.
- Mỗi lỗi một mục sổ lỗi `docs/defects/2026-12-18-<slug>.yaml` trong cùng commit với bản sửa (`found_by: review`), `check --generated`, `generate`. Slug ghi ở từng task.
- Đổi state hay hành động của màn thì sửa `docs/screens/*.yaml` trước code (skill `screen-registry`).
- Hằng số thời gian: gỡ push khi đăng xuất tối đa `3_000` ms (theo runbook); chờ Service Worker `10_000` ms; chờ token native `10_000` ms.
- Kiểm trong lúc sửa: `typecheck`, `lint`, vitest cạnh file; `pnpm test:db` chỉ khi task đụng SQL. Một lần trước merge: `pnpm gate` (vùng web, db, edge).
- Hành vi trên Android/iOS và PowerSync Cloud thật chỉ ghi "đã kiểm" khi có lượt chạy thật; test giả không đủ để ghi VERIFIED.

## Trọng tâm review

1. Đăng xuất khi mất mạng: token trên máy vẫn phải bị gỡ, đăng xuất không bị chặn quá 3 giây, không có lần đăng ký nào chạy sau đó cho tài khoản cũ.
2. Đổi tài khoản không reload (Capacitor giữ runtime JS): không mark, badge hay lịch nhắc nào của A còn ảnh hưởng B.
3. Mark tạo lúc offline rồi reload vẫn còn hiệu lực trên giao diện tới khi server xác nhận, và không bao giờ đánh dấu bản gộp mới hơn bản đã thấy.
4. Bản ghi cũ trên server (mark không có `seen`, do client chưa cập nhật gửi lên) vẫn được áp như trước.
5. Bấm push khi tab đang mở một màn khác không tải lại trang; khi không có cửa sổ nào thì mở cửa sổ mới đúng đường dẫn.

---

## WP 40.1 — Vòng đời đăng ký push (BUG-01, 06, 07, 08, 12, 13)

### Task 1: Nền tảng native chỉ là Android, `register()` có hạn chờ

**Files:**
- Modify: `apps/web/src/infrastructure/capacitor/push-notifications.ts`
- Test: `apps/web/src/infrastructure/capacitor/push-notifications.test.ts` (tạo mới)

**Interfaces:**
- Produces: `createNativePush(plugin, platform, options?: { tokenTimeoutMs?: number }): NativePushApi`; `NATIVE_TOKEN_TIMEOUT_MS = 10_000`.

- [ ] **Step 1: Viết test hỏng**
  - `is unavailable on ios until APNs is supported`: `createNativePush(fakePlugin, 'ios').available === false`.
  - `rejects register when the plugin never answers`: plugin không phát sự kiện, `tokenTimeoutMs: 50` → `register()` reject; mọi listener đã `remove()`.
  - `registers listeners before calling the plugin`: thứ tự gọi ghi lại là `addListener`, `addListener`, rồi `register`.
- [ ] **Step 2:** `pnpm --filter @memox/web exec vitest run src/infrastructure/capacitor/push-notifications.test.ts` → FAIL.
- [ ] **Step 3:** `platform !== 'android'` thì trả `UNAVAILABLE`. Trong `register()`, `await Promise.all(handles)` trước khi gọi `plugin.register()`, rồi đua với timeout; cả ba nhánh đều gọi `cleanup()`.
- [ ] **Step 4:** chạy lại → PASS.
- [ ] **Step 5:** sổ lỗi `native-push-on-ios-and-without-timeout`; commit `fix(push): only android has native push, token wait is bounded`.

### Task 2: Gỡ đăng ký luôn gỡ trên máy trước; Service Worker có hạn chờ

**Files:**
- Modify: `apps/web/src/infrastructure/push/push-registration.ts:46-55`, `apps/web/src/infrastructure/push/web-push.ts:52-63`
- Test: `apps/web/src/infrastructure/push/push-registration.test.ts`, `apps/web/src/infrastructure/push/web-push.test.ts` (tạo nếu chưa có)

**Interfaces:**
- Produces: `PushRegistration.disable(): Promise<void>` giữ nguyên chữ ký; `createWebPush(env, options?: { readyTimeoutMs?: number })`; `SERVICE_WORKER_READY_TIMEOUT_MS = 10_000`.

- [ ] **Step 1: Viết test hỏng**
  - `unregisters the native token even when the server call fails`: rpc reject → `native.unregister` được gọi 1 lần, `disable()` vẫn reject với lỗi của rpc.
  - `web subscribe fails when no service worker becomes ready`: `ready` là promise không bao giờ xong, `readyTimeoutMs: 50` → `subscribe()` reject.
- [ ] **Step 2:** chạy hai file test → FAIL.
- [ ] **Step 3:** native: lấy token, `try { rpc } finally { await native.unregister() }`. Web: `ready` đua với timeout ở cả `subscribe` và `unsubscribe`.
- [ ] **Step 4:** chạy lại → PASS.
- [ ] **Step 5:** sổ lỗi `push-disable-skips-device-unregister-when-offline`; commit.

### Task 3: Một chỗ giữ vòng đời push theo phiên đăng nhập

**Files:**
- Create: `apps/web/src/app/shell/push-device-sync.tsx` (component không vẽ gì, như `review-reminders.tsx`), `apps/web/src/app/shell/push-device-sync.test.tsx`
- Modify: `apps/web/src/app/providers/sync-provider.tsx:95-111` (gỡ push trước `stopSync`), nơi gắn `ReviewReminders` (gắn thêm `PushDeviceSync` cạnh nó), `apps/web/public/push-sw.js` (sự kiện `pushsubscriptionchange`)
- Modify: `docs/runbooks/push-notifications.md:42` (ghi đúng nơi gỡ khi đăng xuất)

**Interfaces:**
- Consumes: `pushRegistration` (Task 2), `appLifecycle.onActiveChange`.
- Produces: `PushDeviceSync({ userId: string | null })`; `disablePushWithin(registration: PushRegistration, ms: number): Promise<void>` (không bao giờ reject, ghi `log.warn` khi lỗi hay hết giờ); `SIGN_OUT_PUSH_TIMEOUT_MS = 3_000`. Service Worker gửi `{ type: 'push-subscription-changed' }` tới mọi client.

- [ ] **Step 1: Viết test hỏng**
  - `re-registers on sign-in when permission is already granted`: `state()` → `granted` ⇒ `enable` gọi 1 lần với userId hiện tại; `prompt` ⇒ không gọi.
  - `re-registers when the app comes to the foreground`: phát `active = true` ⇒ `enable` gọi thêm 1 lần.
  - `re-registers when the service worker reports a changed subscription`.
  - `does not register after the user changed`: `state()` treo, đổi `userId` rồi cho `state()` xong ⇒ `enable` không gọi.
  - Trong test của `sync-provider` (hoặc test của `disablePushWithin`): `sign-out waits at most 3 s for push removal and continues on failure`: `disable` treo ⇒ `service.signOut` vẫn được gọi sau 3 000 ms (fake timers); `disable` reject ⇒ vẫn đăng xuất.
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** cài đặt. `signOut` gọi `disablePushWithin` khi còn phiên Supabase (RPC cần đăng nhập), trước `stopSync`. SW: `self.addEventListener('pushsubscriptionchange', …)` gửi message qua `clients.matchAll({ type: 'window' })`.
- [ ] **Step 4:** chạy → PASS.
- [ ] **Step 5:** sổ lỗi `sign-out-keeps-push-device-of-previous-account` (ghi kèm việc runbook lệch code), `push-registration-only-refreshed-in-support-chat`; commit.

### Task 4: Nút bật push của màn chat chỉ hỏi quyền và thử lại

**Files:**
- Modify: `docs/screens/screen-states.yaml` (`ST-C-SUPPORT-CHAT-PUSH-OFFER`: trigger thêm "đã cấp quyền nhưng đăng ký với server lỗi"), `docs/screens/actions.yaml` (`ACT-C-SUPPORT-CHAT-PUSH-ENABLE`: thử lại khi lỗi)
- Modify: `apps/web/src/features/support/hooks/use-support-push.ts`, `apps/web/src/features/support/screens/support-chat-screen.tsx:84`
- Test: `apps/web/src/features/support/hooks/use-support-push.test.tsx`, `apps/web/src/features/support/screens/support-chat-screen.test.tsx`

**Interfaces:**
- Produces: `SupportPush = { state, failed, enable }` giữ nguyên; `state` không còn bị ép thành `'unavailable'` khi đăng ký lỗi.

- [ ] **Step 1: Viết test hỏng**
  - `does not register after unmount`: unmount trước khi `state()` xong ⇒ `enable` không gọi.
  - `offers a retry when permission is granted but registering failed`: `state()` → `granted`, `enable` reject ⇒ `{ state: 'granted', failed: true }`; màn chat hiện offer với chữ `support.push.failed`.
- [ ] **Step 2:** chạy → FAIL.
- [ ] **Step 3:** hook lúc mount chỉ đọc `state()` (đăng ký tự động đã chuyển sang Task 3) và kiểm `cancelled` trước mọi bước tiếp theo; màn hiện offer khi `state === 'prompt' || failed`.
- [ ] **Step 4:** PASS; `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate` qua.
- [ ] **Step 5:** sổ lỗi `support-push-offer-has-no-retry-after-register-error`; commit.

## WP 40.2 — Trạng thái đọc của hộp thư (BUG-02, 05, 11, 18)

### Task 5: Test database của client giả lập đúng bảng `insertOnly`

**Files:**
- Modify: `apps/web/tests/local-schema.ts` (bảng `insertOnly` thành view có trigger `INSTEAD OF INSERT` ghi vào `ps_crud`, như PowerSync), tạo bảng `ps_crud (id INTEGER PRIMARY KEY AUTOINCREMENT, tx_id INTEGER, data TEXT)`
- Modify: test đang đọc thẳng bảng insert-only: `features/notifications/data/inbox-repository.test.ts:61`, `features/notifications/hooks/use-inbox.test.tsx:84,95` và mọi chỗ `rg -n "FROM (client_logs|support_marks|notification_marks)" apps/web/src apps/web/tests` tìm ra

**Interfaces:**
- Produces: helper `pendingCrud(database, table): Array<{ op: string; id: string; data: Record<string, unknown> }>` trong `apps/web/tests/` cho test đọc hàng đợi.

- [ ] **Step 1:** tạo `apps/web/tests/local-schema.test.ts` với test `insert-only tables keep nothing locally and queue a PUT`: insert vào `notification_marks` ⇒ `SELECT COUNT(*) FROM notification_marks` = 0, `ps_crud` có 1 dòng `{"op":"PUT","type":"notification_marks","id":…,"data":{…}}`.
- [ ] **Step 2:** chạy → FAIL. **Step 3:** cài đặt, sửa các test cũ sang `pendingCrud`. **Step 4:** chạy mọi test bị ảnh hưởng (`vitest related tests/local-schema.ts`) → PASS.
- [ ] **Step 5:** sổ lỗi `test-database-reads-back-insert-only-tables` (lỗi độ trung thực của test, lý do BUG-11 lọt); commit `test(powersync): local schema queues insert-only rows like PowerSync`.

### Task 6: Mark mang mốc `seen`; server chỉ đánh dấu bản đã thấy

**Files:**
- Modify: `supabase/schemas/public/functions/notifications/fc_notifications_apply_marks.sql`; Create migration `supabase/migrations/<ts>_alter_fc_notifications_apply_marks_seen.sql`
- Modify: `apps/web/src/infrastructure/powersync/schema-content.ts:62` (thêm cột `seen: column.text`), `apps/web/src/infrastructure/powersync/upload-plan.ts:58-62` (`mark: { op, id, at, seen }`)
- Test: `supabase/tests/sql/notification-marks.test.sql`, `apps/web/src/infrastructure/powersync/upload-plan.test.ts`

**Interfaces:**
- Produces: phần tử mark của `fc_notifications_apply_marks(p_marks jsonb)` có thêm khoá tuỳ chọn `seen` (ISO 8601, `updated_at` của server). Quy tắc: `v_seen := least(coalesce(seen, v_at), now())`. `read`: `… and updated_at <= v_seen`. `read_all`: `… and updated_at <= v_seen`. `opened`: `last_opened_at = greatest(cũ, v_seen)`. Thiếu `seen` thì dùng `v_at` như cũ.

- [ ] **Step 1: Viết test SQL hỏng**
  - `read` với `seen` = `updated_at` cũ, sau đó gộp làm `updated_at` mới hơn ⇒ dòng vẫn `read_at is null`.
  - `read_all` với `seen` = mốc trước một dòng mới ⇒ dòng mới vẫn chưa đọc, dòng cũ đã đọc.
  - `read` không có `seen` ⇒ hành vi như trước (giữ các assert cũ).
  - Test của `upload-plan`: `seen` được chuyển lên.
- [ ] **Step 2:** `pnpm test:db` → FAIL. **Step 3:** cài đặt. **Step 4:** `pnpm test:db` và vitest `upload-plan.test.ts` → PASS.
- [ ] **Step 5:** sổ lỗi `notification-read-mark-covers-unseen-merged-version`; commit.

### Task 7: Client so theo `seen`, mark gắn với database đang mở

**Files:**
- Create: `apps/web/src/features/notifications/data/sql/select-pending-notification-marks.sql` (đọc `ps_crud` có `json_extract(data, '$.type') = 'notification_marks'`, trả `op`, `notification_id`, `seen`)
- Modify: `features/notifications/data/sql/insert-notification-mark.sql` (thêm `?5 seen`), `data/statements.ts`, `data/inbox-repository.ts`, `domain/inbox.ts`, `stores/inbox-marks-store.ts`, `hooks/use-inbox.ts`
- Test: `domain/inbox.test.ts`, `data/inbox-repository.test.ts`, `hooks/use-inbox.test.tsx`

**Interfaces:**
- Produces:
  - `LocalMarks = { readSeen: ReadonlyMap<string, number>; readAllSeen: number | null; openedSeen: number | null }` (mốc là `updated_at` của server, ms).
  - `toInboxItems(rows, marks, now: Date)`: `read` khi `read_at !== null` hoặc `updatedAt <= readSeen.get(id)` hoặc (`!waiting` và `updatedAt <= readAllSeen`).
  - `readInbox(database)` trả thêm `pending: LocalMarks` dựng từ `ps_crud`; `useInbox` gộp `pending` với store bằng `max` theo từng khoá.
  - `NotificationMark` thêm `seen: Date | null`: `read` lấy `item.updatedAt`; `read_all` và `opened` lấy `updatedAt` lớn nhất của các mục đang hiển thị (không có mục nào thì `null`).
  - Store có `owner: string | null` và `resetFor(userId: string | null)`; `useInbox()` giữ chữ ký, tự đọc `userId` qua `useAuth()` (`@/features/auth`) và gọi `resetFor` khi khác `owner`.
- [ ] **Step 1: Viết test hỏng**
  - `a merged version newer than the read mark is unread again` (`count: 2`, `readSeen` = bản cũ ⇒ `read: false`, badge 1).
  - `read all does not cover a row the person never saw`.
  - `a device clock ahead does not hide new rows`: mark lấy từ `updatedAt` của server, không từ `new Date()`.
  - `pending marks survive a reload`: ghi mark, tạo `useInbox` mới trên cùng database (store đã reset) ⇒ mục vẫn đã đọc.
  - `marks of the previous account are dropped`: đổi `userId` ⇒ store rỗng; database mới không có `ps_crud` của A.
- [ ] **Step 2:** chạy → FAIL. **Step 3:** cài đặt; `useLiveRead` theo dõi thêm bảng `ps_crud` nếu PowerSync phát sự kiện thay đổi cho bảng này (xem Step 6). **Step 4:** PASS.
- [ ] **Step 5:** sổ lỗi `inbox-marks-shared-between-accounts`, `offline-inbox-marks-lost-on-reload`, `device-clock-skews-inbox-marks`; commit.
- [ ] **Step 6: Kiểm trên PowerSync thật** (không dùng test giả): `pnpm check:serve`, script Playwright ngắn trong scratchpad: đăng nhập tài khoản thử, tắt mạng (`context.setOffline(true)`), bấm đọc một mục, reload, xác nhận mục vẫn đã đọc và `SELECT data FROM ps_crud` có đúng dạng mà file `.sql` đọc. Ghi kết quả vào commit. Nếu `ps_crud` không đúng dạng hoặc không phát sự kiện thay đổi: dừng, báo chủ dự án, không ghi xong WP 40.2.

## WP 40.3 — Hộp thư và chat hỗ trợ (BUG-04, 19)

### Task 8: Màn chat đánh dấu đã đọc thông báo `support.reply`

**Files:**
- Modify: `apps/web/src/features/support/screens/support-chat-screen.tsx` (gọi `useReadSupportReplies()`)
- Test: `apps/web/src/features/support/screens/support-chat-screen.test.tsx`

- [ ] **Step 1:** test hỏng `opening the chat reads its support.reply notifications` ở mức **màn** (không phải hook): render màn với một dòng `support.reply` chưa đọc ⇒ `ps_crud` (helper của Task 5) có mark `read` cho dòng đó.
- [ ] **Step 2:** FAIL. **Step 3:** thêm lời gọi hook. **Step 4:** PASS.
- [ ] **Step 5:** sổ lỗi `support-chat-stopped-reading-reply-notifications` (`similar`: màn nào khác hiển thị nội dung một thông báo; `prevention`: test ở mức màn); cập nhật `regression.verified` của mục 2026-11-25 không cần (giữ nguyên lịch sử), mục mới tham chiếu nó; commit.

### Task 9: Mục hết hạn không còn "cần xử lý" trên máy

**Files:**
- Modify: `apps/web/src/features/notifications/domain/inbox.ts` (`waiting` = `actionable && resolved_at === null && (expires_at === null || expiresAt > now)`)
- Modify: `hooks/use-inbox.ts` (truyền `now` từ `useMinuteClock`)
- Test: `domain/inbox.test.ts`

- [ ] **Step 1:** test hỏng `an expired invitation is not waiting` (`expires_at` 1 phút trước `now` ⇒ `waiting: false`, nằm ở nhóm `unread`). **Step 2:** FAIL. **Step 3–4:** cài đặt, PASS.
- [ ] **Step 5:** sổ lỗi `expired-notification-still-waiting-until-purge`; commit.

## WP 40.4 — Edge Function `push` và trigger (BUG-17, 21, 22)

### Task 10: Chỉ xoá thiết bị khi FCM nói token không còn

**Files:**
- Modify: `supabase/functions/push/core/fcm.ts:58-61`
- Test: `supabase/functions/push/core/push.test.ts`

**Interfaces:**
- Produces: `send()` trả `'gone'` khi HTTP 404, hoặc body có `error.details[].errorCode === 'UNREGISTERED'`, hoặc HTTP 400 `INVALID_ARGUMENT` mà `fieldViolations[].field === 'message.token'`; mọi 400 khác `throw` (thiết bị giữ lại, `failed + 1`).
- [ ] **Step 1:** test hỏng cho 3 trường hợp: 400 lỗi payload ⇒ throw; 400 token sai ⇒ `gone`; 404 ⇒ `gone`. **Step 2:** FAIL. **Step 3–4:** cài đặt, PASS (lệnh test của vùng edge trong `scripts/gate.mjs`).
- [ ] **Step 5:** sổ lỗi `fcm-any-400-deletes-push-device`; commit.

### Task 11: Mỗi kênh push cấu hình độc lập; trigger không có URL dự phòng

**Files:**
- Modify: `supabase/functions/push/core/config.ts:38-54`, `core/handler.ts` (bỏ qua thiết bị của kênh chưa cấu hình, ghi `push.channel_not_configured`), `index.ts`
- Modify: `supabase/schemas/private/functions/notifications/fc_notifications_push_trigger.sql:19-21`; Create migration `<ts>_update_fc_notifications_push_trigger_url.sql`
- Test: `supabase/functions/push/core/push.test.ts`, test SQL của trigger (hoặc thêm vào `notification-marks.test.sql` nếu chưa có file riêng)

**Interfaces:**
- Produces: `PushConfig = { webhookSecret; vapid: VapidConfig | null; fcm: ServiceAccount | null }`; `readConfig` chỉ ném lỗi khi thiếu `PUSH_WEBHOOK_SECRET`, cả hai kênh cùng thiếu, hoặc giá trị có mặt mà sai dạng.
- [ ] **Step 1:** test hỏng: chỉ có VAPID ⇒ đọc cấu hình được, thiết bị web được gửi, thiết bị FCM bị bỏ qua (không xoá); SQL: Vault có `push_webhook_secret` mà không có `push_function_url` ⇒ không có dòng nào trong `net.http_request_queue`.
- [ ] **Step 2:** FAIL. **Step 3–4:** cài đặt, PASS. Cập nhật runbook: `push_function_url` thành bắt buộc.
- [ ] **Step 5:** sổ lỗi `push-config-couples-fcm-and-web-push`, `push-trigger-falls-back-to-production-url`; commit.

## WP 40.5 — Bấm push trên web (BUG-09, SW-NEW)

### Task 12: Service Worker chuyển ý định điều hướng cho router

**Files:**
- Modify: `apps/web/public/push-sw.js:24-34`
- Create: `apps/web/src/app/routing/web-push-navigation.ts`, `web-push-navigation.test.ts`; gắn cạnh `followPushTaps` (`app/routing/native-navigation.ts`)
- Test: `apps/web/tests/push-sw.test.ts` (tạo mới; Vitest chỉ quét `src/` và `tests/`): đọc `public/push-sw.js` bằng `fs`, chạy trong `vm` với `self` và `clients` giả. Test đọc file bằng `fs` nên thêm vào danh sách `ALWAYS` của `scripts/unit-affected.mjs`

**Interfaces:**
- Produces: SW gửi `{ type: 'push-navigate', url }` tới cửa sổ đang điều khiển; `followWebPushClicks(router: Pick<AnyRouter, 'navigate'>, container?: Pick<ServiceWorkerContainer, 'addEventListener' | 'removeEventListener'>): Unsubscribe` (chỉ nhận `url` bắt đầu bằng `/`).
- [ ] **Step 1: Viết test hỏng**
  - SW: có cửa sổ được điều khiển ⇒ `postMessage` + `focus`, không gọi `navigate`.
  - SW: chỉ có cửa sổ không được điều khiển, hoặc không có cửa sổ nào ⇒ `openWindow(url)` được gọi 1 lần.
  - App: message `push-navigate` ⇒ `router.navigate({ to: url })`; url ngoài app ⇒ bỏ qua.
- [ ] **Step 2:** FAIL. **Step 3–4:** cài đặt, PASS. Kiểm tay bằng Playwright ngắn trên `check:serve` (gửi `notificationclick` giả qua `registration.showNotification` + DevTools nếu được; không được thì ghi "chưa kiểm trên trình duyệt").
- [ ] **Step 5:** sổ lỗi `push-click-reloads-or-drops-uncontrolled-window`; commit.

## WP 40.6 — Lịch nhắc ôn (BUG-15)

### Task 13: Huỷ lịch thì xoá mốc tương lai; replanner cũ dừng khi đổi tài khoản

**Files:**
- Modify: `apps/web/src/features/srs/data/reminder-replanner.ts` (`cancel` gọi `deviceState.recordScheduled([], now)` sau khi huỷ; thêm `dispose()`), `reminder-lifecycle.ts:71-73` (cleanup gọi `replanner.dispose()`)
- Test: `reminder-replanner.test.ts`, `reminder-lifecycle.test.ts`, `reminder-device-state.test.ts`

**Interfaces:**
- Produces: `ReminderReplanner.dispose(): void`; sau `dispose`, công việc đang xếp hàng không gọi `replaceReminders`, `cancelReminders` hay `recordScheduled`.
- [ ] **Step 1: Viết test hỏng**
  - `a cancelled instant is never taken as the last notification`: lên lịch 9:30 lúc 9:00, mở app 9:10 (cancel), xuống nền 9:40 ⇒ `lastNotifiedAt(9:40) === null` và kế hoạch có thông báo cho thẻ đến hạn 9:15.
  - `an instant that passed while in the background still counts`: lên lịch 9:30, mở app 9:45 ⇒ `lastNotifiedAt` = 9:30.
  - `a disposed replanner never touches the schedule`: replan của A treo ở `readSetting`, `dispose()`, cho `readSetting` xong ⇒ `replaceReminders` không gọi; lịch của B không đổi.
- [ ] **Step 2:** FAIL. **Step 3–4:** cài đặt, PASS.
- [ ] **Step 5:** sổ lỗi `cancelled-reminder-counted-as-last-notification`, `stale-reminder-replanner-after-account-switch`; commit. Ghi "chưa kiểm trên Android/iOS".

## WP 40.7 — Push cho phản hồi gộp (BUG-03)

**Chủ dự án chọn B, N = 10 phút (2026-12-18).** Đã làm: migration `20261218130000_add_notifications_merge_push_trigger.sql`, test ở `supabase/tests/sql/notification-push-trigger.test.sql` (mục 3, 4).

Chủ dự án chọn một trong:
- **A.** Giữ như hiện tại (một push cho tới khi người dùng đọc), ghi rõ vào SUP-09 và runbook. Không đổi code.
- **B.** Push lại khi gộp, tối đa một lần mỗi `N` phút cho mỗi cuộc: thêm trigger `AFTER UPDATE OF count` gọi cùng hàm push, với điều kiện `new.count > old.count` và `old.updated_at < now() - N`.
- **C.** Push lại mọi lần gộp: như B nhưng không giới hạn thời gian.

Sau khi chốt: một task theo mẫu Task 11 (test SQL hỏng → migration → `test:db`), sổ lỗi `merged-support-reply-not-pushed` nếu chọn B hoặc C.

## WP 40.8 — Kiểm chứng và đóng mốc

- [ ] Merge `main` mới nhất, `pnpm gate` (vùng web, db, edge, registry), ghi thời gian và kết quả thật.
- [ ] Cập nhật `docs/product/features/notifications.md` (mark mang `seen`, NTF-05/06), `support-chat.md` (SUP-09 theo quyết định 40.7), `docs/runbooks/push-notifications.md`, mục M40 của `wbs.md`.
- [ ] Danh sách kiểm trên máy thật giao chủ dự án (không ghi PASS khi chưa chạy): Android đăng xuất khi mất mạng rồi gửi phản hồi hỗ trợ; Android đổi tài khoản và lịch nhắc; Web/PWA bấm push khi tab đang mở màn khác; áp migration và deploy Edge Function `push` lên production; đặt `push_function_url` vào Vault.

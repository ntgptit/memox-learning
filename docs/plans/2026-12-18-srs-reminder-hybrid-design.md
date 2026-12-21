# Thiết kế: nhắc ôn SRS lai (máy + server) và lịch sử trong Inbox

Ngày: 2026-12-18. Trạng thái: **hướng kiến trúc đã duyệt** ở commit `7d7b04a` (chủ dự án 2026-12-18); bản này cập nhật theo 10 điểm review cùng ngày, chờ duyệt trước khi triển khai. Chưa có code.
Nguồn yêu cầu: "Requirement — Tích hợp nhắc ôn SRS vào lịch sử thông báo" (SRH-01..SRH-10, TC01..TC22) và hai lần chủ dự án chốt trong phiên:

- Lần 1: chọn phương án C, server biết lịch trước; phương án A (máy ghi bù) làm dự phòng cho máy offline. Nhắc ôn phải tới người học kể cả khi app đóng hẳn nhiều ngày.
- Lần 2, Q1: **engine nhắc ôn TypeScript dùng chung**. `reminderPlan()` thành module thuần, chạy ở cả client lẫn Edge Function. Server tự tính từ dữ liệu đã đồng bộ, không chờ client gửi lịch. Lưu `next_reminder_at` và múi giờ IANA. Cùng input thì cho cùng kết quả, kể cả khi đổi giờ mùa hè (DST).
- Lần 2, Q2: **Activity TTL**. Mở app không bao giờ xoá lịch trên server. Hoạt động thật đặt `active_until` (đề xuất 5 phút) và có throttle. Đến hạn mà người học đang hoạt động thì hoãn tới khi TTL hết. Máy native không huỷ toàn bộ lịch khi lên foreground. Thà dư một lần nhắc ở race hiếm còn hơn mất các lần nhắc sau.

Tài liệu này thay quy định NTF-13 (`notifications.md`: Inbox không ghi từng lần nhắc của hệ điều hành) và phần nhắc ôn ở `business-rules.md` §6 ("web/PWA không có nhắc ôn", "mở app thì huỷ hết"). Hai file đó sửa ở WP 41.0 của WBS.

Quy ước trạng thái kiểm chứng dùng trong tài liệu:

- **Tài liệu**: đọc từ tài liệu chính thức hoặc mã nguồn plugin, chưa chạy thật.
- **Mock**: có test tự động với API giả.
- **Thiết bị**: chạy trên máy thật.

Hiện chưa có mục nào ở mức **Thiết bị**. Không mục nào được ghi "hỗ trợ" khi chưa ở mức này.

---

## 1. Hiện trạng (đọc ở `fef03e7`)

| Phần | Hiện có | Nguồn |
|---|---|---|
| Luật lập lịch | `reminderPlan()`: khung giờ (1–4), giãn cách 5 hoặc 60 phút theo hộp nhỏ nhất, tối đa 48 mốc, không quá lần mở app cuối + 22 ngày, bỏ thẻ đến hạn trong vòng 1 phút sau mốc trước. Dùng **giờ cục bộ của máy** (`getHours`, `new Date(y, m, d, h, min)`) | `features/srs/domain/reminder-plan.ts` |
| Dữ liệu vào | Thẻ hộp 1..7 chưa loại trừ, gom theo deck gốc; thời điểm đến hạn = `last_answered_at + review_interval_ms` | `features/srs/data/sql/select-reminder-due-cards.sql`, `domain/card-state.ts` |
| Lập lịch máy | Capacitor Local Notifications 8.3.1: id 7 100 000.., `allowWhileIdle: true`, `isExactNotification: false` (Android dùng `setAndAllowWhileIdle`) | `infrastructure/capacitor/local-notifications.ts`, plugin `LocalNotificationManager.kt:357-371` |
| Vòng đời | Mở app thì ghi lần mở và huỷ hết; xuống nền thì lập lại; nguồn đổi khi đang ở nền thì lập lại. Mọi thao tác chạy qua một hàng đợi cho mỗi máy; `dispose()` huỷ lịch (PR #915, #917) | `reminder-lifecycle.ts`, `reminder-replanner.ts` |
| Web/PWA | Không có nhắc ôn (`available = false`) | `app/shell/review-reminders.tsx` |
| Inbox | Bảng `notifications`, tạo qua `fc_notifications_create_notification`; giữ tin đã đọc 30 ngày, **tối đa 200 tin mỗi người** | `fc_notifications_purge_notifications` |
| Push | Trigger insert/merge gọi Edge Function `push`, hiện chỉ cho `support.reply`; gửi tới mọi máy của người nhận (FCM + Web Push, `TTL` Web Push 24 giờ) | `private.fc_notifications_push_trigger`, `functions/push/index.ts:27` |
| Server | Không có múi giờ, không có thời điểm hoạt động của người học | — |

## 2. Khả thi theo nền tảng

### 2.1 Android (Capacitor, nhắc cục bộ)

| Tình huống | Hành vi dự kiến | Mức kiểm chứng |
|---|---|---|
| Đóng app thông thường (vuốt khỏi Recents) | Alarm do AlarmManager giữ nên vẫn phát | Tài liệu |
| OS kill tiến trình (thiếu bộ nhớ) | Alarm vẫn phát. Không cần JS chạy, vì plugin dựng thông báo từ dữ liệu đã lưu | Tài liệu + mã plugin |
| Force Stop (Cài đặt → Buộc dừng) | **Mất hết lịch.** Android 15: "the system also cancels all pending intents". Bản cũ hơn cũng không phát alarm của app ở trạng thái stopped. Lịch có lại khi người học mở app: plugin nhận `BOOT_COMPLETED` lúc mở lại trên Android 15, và app tự lập lại lịch khi mở | Tài liệu |
| Khởi động lại máy | Hệ điều hành xoá alarm khi tắt máy. Plugin có `LocalNotificationRestoreReceiver` (BOOT_COMPLETED, LOCKED_BOOT_COMPLETED, QUICKBOOT_POWERON) để lập lại | Mã plugin |
| Tắt nguồn lâu | Không phát lúc máy tắt. Khi bật, receiver lập lại; mốc đã qua có thể phát bù, **chưa rõ** | Tài liệu, chưa rõ phần phát bù |
| Doze | Alarm `setAndAllowWhileIdle` vẫn phát nhưng có thể trễ. Android 12+ không chính xác tới mức "trong vòng 1 giờ" khi không có tiết kiệm pin | Tài liệu |
| Battery Saver / hãng tối ưu pin | Có thể trễ thêm; một số hãng chặn mạnh hơn. Không cam kết giờ chính xác | Tài liệu |
| Thu hồi quyền thông báo | Thông báo không hiện; `checkPermissions` trả `denied`. **Không ghi Delivered** | Mã app |
| Offline | Nhắc cục bộ không cần mạng. Dữ liệu từ máy khác chưa về nên có thể nhắc dư (mục 6) | Tài liệu |
| Giới hạn 48 mốc / 22 ngày | 48 mốc mỗi máy. Mỗi lần mở app hay dữ liệu đổi thì lập lại, nên 48 chỉ chặn khi app không mở trong thời gian dài. Không mở app 22 ngày thì hết nhắc (luật chủ ý, BR-SREM) | Mock (unit test hiện có) |

### 2.2 iOS (Capacitor, nhắc cục bộ)

| Tình huống | Hành vi dự kiến | Mức kiểm chứng |
|---|---|---|
| Đóng app, OS kill, khởi động lại | `UNUserNotificationCenter` giữ lịch, vẫn phát | Tài liệu |
| Vuốt tắt app | Vẫn phát (khác Force Stop của Android) | Tài liệu |
| Giới hạn số lịch chờ | Thường được nói là 64; **chưa kiểm chứng** vì trang của Apple không đọc được trong phiên. 48 < 64 nên vẫn an toàn nếu số đó đúng | Chưa kiểm chứng |
| Tắt quyền | Không hiện; không ghi Delivered | Mã app |
| Thông báo khi app ở foreground | Theo `presentationOptions` của plugin | Chưa kiểm chứng |

**Xác nhận đã phát (Delivered) trên native.** Khi app đóng, không có callback nào báo thông báo đã hiện. Bằng chứng chỉ có ba loại:

1. `localNotificationReceived`: chỉ khi app đang chạy.
2. Người học bấm vào thông báo (`localNotificationActionPerformed`).
3. Lúc mở app, `getDeliveredNotifications()` còn thấy thông báo trong khay. Nếu người học đã vuốt bỏ thì không thấy.

Vì vậy Inbox ghi **Due** (server), còn **Delivered** chỉ ghi khi có một trong ba bằng chứng trên.

### 2.3 Web / PWA (Web Push từ server)

| Nền tảng | Điều kiện | Mức kiểm chứng |
|---|---|---|
| Chrome/Edge desktop, Android | Service Worker `push-sw.js` nhận `push` khi trang đóng. Trình duyệt phải đang chạy (desktop) hoặc dịch vụ push của hệ điều hành còn sống (Android) | Tài liệu; luồng `support.reply` đã chạy trên production nhưng **chưa thử với nhắc ôn** |
| iOS/iPadOS | Từ 16.4, **chỉ app đã thêm vào Màn hình chính**. Xin quyền phải từ một thao tác của người học | Tài liệu (WebKit) |
| Máy tắt nguồn / offline | Dịch vụ push giữ tin tối đa `TTL` (hiện 24 giờ) rồi bỏ. Inbox vẫn ghi vì server ghi độc lập | Tài liệu |
| Không cấp quyền / không đăng ký push | Không có push; Inbox vẫn có bản ghi Due | — |

Web không dùng `setTimeout`/`setInterval` để nhắc. Toàn bộ lịch nằm ở server.

## 3. Thiết kế

### 3.1 Tổng quan

```
             ┌──────────── engine dùng chung (TS thuần) ────────────┐
             │ reminderPlan(input, timeZone) → mốc nhắc + nội dung  │
             └───────────────▲─────────────────────────▲────────────┘
   máy native                │                         │      server
   PowerSync SQLite ──► lập Local Notifications   pg_cron 1 phút ─► Edge Function srs-reminders
   (offline-first)           │                         │   (chỉ khi có việc: claim lô, tính, ghi Inbox, gửi Web Push theo lô)
   chuỗi hoạt động ──► fc_srs_touch_activity ──► srs_reminder_schedules.active_until
```

- **Server** là nơi duy nhất **ghi lịch sử Due** vào Inbox, theo lịch nó tự tính. Server chỉ gửi Web Push (`web_push`), không bao giờ gửi FCM cho nhắc ôn.
- **Máy native** tiếp tục tự lập Local Notifications từ dữ liệu cục bộ (chạy offline). Máy chỉ gửi bằng chứng Delivered/Opened, và chỉ ghi bù một sự kiện khi server không có sự kiện tương ứng (dự phòng A).

### 3.2 Engine dùng chung

- Tách `reminder-plan.ts` thành package `packages/srs-reminder` (TS thuần, không phụ thuộc). Theo mẫu có sẵn `packages/ebook-templates`. Web import qua workspace; `apps/web/src/features/srs/domain` giữ một lớp re-export mỏng.
- Thêm tham số `timeZone: string` (IANA). Mọi phép tính giờ trong ngày đi qua helper `zoned.ts` dựng trên `Intl.DateTimeFormat`:
  - `zonedMinuteOfDay(instant, zone)`
  - `zonedLocalToInstant(y, m, d, h, min, zone)`, áp quy tắc "compatible" giống `new Date(y, m, d, h, min)` của JS: giờ rơi vào khoảng nhảy tới (spring forward) thì dịch lên; giờ lặp (fall back) thì lấy lần đầu.
  - Client truyền `Intl.DateTimeFormat().resolvedOptions().timeZone`.
- **Kiểm tương đương:** test chạy engine cũ (giờ máy, đặt `process.env.TZ`) và engine mới (truyền `timeZone`) trên cùng bộ input, cho các múi `Asia/Ho_Chi_Minh`, `Asia/Seoul`, `America/New_York`, `Europe/Berlin` (hai ngày đổi giờ), `Australia/Lord_Howe` (DST 30 phút). Hai engine phải ra cùng mốc.
- **Edge Function (Deno) dùng engine thế nào.** Rủi ro chính: chưa biết bản đóng gói khi deploy có nhận file nằm ngoài `supabase/functions/` không. **Spike bắt buộc** ở WP đầu:
  - Phương án 1: import map trong `deno.json` trỏ `../../../packages/srs-reminder/src/index.ts`, rồi `deno check` và deploy thử lên **project nhánh / local**, không lên production.
  - Phương án 2, nếu 1 không được: script chép package vào thư mục của function, kèm test so byte để bản chép không lệch.
  - **Kết quả spike (WP 41.1, 2026-12-18): chọn phương án 2.** Phương án 1 phụ thuộc bộ đóng gói lúc deploy, không kiểm được ở đây (không có Supabase CLI hay project nhánh); phương án 2 chỉ dùng file nằm trong thư mục function nên chạy với mọi cách deploy (CLI, MCP). `node scripts/sync-srs-reminder-engine.mjs` chép `packages/srs-reminder/src/*.ts` vào `supabase/functions/srs-reminders/core/engine/`; `core/engine-copy.test.ts` (vitest của edge) đỏ khi bản chép lệch. Bản chép đã qua `deno check` và chạy trên Deno 2.9.9.

### 3.3 Server: dữ liệu và luồng

**Bảng `srs_reminder_schedules`** (một dòng mỗi người học; chỉ server ghi; không đồng bộ xuống máy):

| Cột | Ý nghĩa |
|---|---|
| `user_id` pk → `auth.users` on delete cascade | Chủ |
| `time_zone text` | Múi IANA máy gửi qua `fc_srs_touch_activity` |
| `next_reminder_at timestamptz null` | Mốc kế tiếp server đã tính; null là không có |
| `needs_recompute boolean` | Đầu vào đã đổi, cần tính lại |
| `input_version bigint` | Tăng mỗi lần trigger đánh dấu (chống race, mục 3.3.3) |
| `lease_id uuid null`, `leased_until timestamptz null` | Lượt xử lý đang giữ dòng |
| `active_until timestamptz null` | Người học đang hoạt động tới lúc này (TTL 5 phút) |
| `last_active_at timestamptz null` | Lần hoạt động cuối; mốc tính 22 ngày |
| `last_reminded_at timestamptz null` | Giờ phát của lần nhắc gần nhất (`lastNotifiedAt` của engine) |
| `updated_at timestamptz` | |

Index một phần: `(next_reminder_at) where next_reminder_at is not null` và `(user_id) where needs_recompute`. Hàm dispatcher chỉ đọc hai index này, không quét `card_progress`.

#### 3.3.1 Đánh dấu cần tính lại

Trigger **mức câu lệnh** (transition table) trên `card_progress`, `srs_boxes`, `user_preferences` (chỉ key `reminder.*`), và trên `decks`/`cards` khi đổi cây deck hoặc xoá thẻ:

```
insert … on conflict (user_id) do update
  set needs_recompute = true, input_version = input_version + 1
  where not s.needs_recompute or s.lease_id is not null
```

Đã đánh dấu mà không có lượt nào đang xử lý thì không ghi gì thêm, nên một phiên học nhiều câu trả lời chỉ ghi một lần. Đang có lượt xử lý thì luôn tăng `input_version`, để lượt đó biết kết quả của nó đã cũ.

#### 3.3.2 Dispatcher và Edge Function

- `pg_cron` mỗi phút chạy `fc_srs_dispatch_reminders()` (SQL). Hàm đếm qua index số dòng có việc: đến hạn, cần tính lại, TTL đã hết, không bị giữ. Bằng 0 thì dừng; lớn hơn 0 thì gọi **một** `net.http_post` tới Edge Function `srs-reminders`.
- Lời gọi Edge cho nhắc ôn **tối đa 1 lần mỗi phút** (≤ 43 200 lần/tháng), bất kể bao nhiêu người.
- Mỗi lần gọi, function lặp theo lô: claim → tính → apply → gửi Web Push. Lặp tới khi hết việc hoặc hết **ngân sách thời gian 60 s**; việc còn lại để phút sau. Cỡ lô và ngân sách là hằng số trong code, chọn sau benchmark (WP 41.1). Trước khi benchmark, bản thiết kế **không** cam kết con số người mỗi lần gọi.
- Web Push của nhắc ôn do `srs-reminders` gửi thẳng, ngay trong lần gọi đó. Trigger push của `notifications` **không** xử lý kind `srs.review_reminder` (danh sách kind của trigger giữ `support.reply`), nên mỗi tin nhắc không sinh thêm lời gọi Edge.
- Claim trả kèm thiết bị `web_push` của từng người. Không có thiết bị nào thì không gửi gì.

#### 3.3.3 Claim, apply và chống race

1. `fc_srs_claim_reminder_batch(p_limit)` (chỉ `service_role`):
   - chọn dòng `(needs_recompute or next_reminder_at <= now())`, `(active_until is null or active_until <= now())`, `(leased_until is null or leased_until < now())`
   - thứ tự `coalesce(next_reminder_at, updated_at)` tăng dần; `for update skip locked limit p_limit`
   - đặt `lease_id = gen_random_uuid()`, `leased_until = now() + 3 phút` (lớn hơn ngân sách 60 s và giới hạn 150 s của gói Free)
   - trả `lease_id`, `claimed_version = input_version` và đầu vào engine:
     - thời điểm đến hạn theo deck gốc, cùng logic `select-reminder-due-cards.sql`
     - cài đặt `reminder.*`, `time_zone`, `last_active_at`, `last_reminded_at`
     - `review_interval_ms` nhỏ nhất
2. Edge chạy engine với `now` lúc xử lý.
3. `fc_srs_apply_reminder_result(...)`, mỗi người một transaction, `select … for update` dòng lịch:
   - `lease_id` khác lease của lượt này → bỏ cả kết quả (`stale_lease`). Đây là worker cũ trả muộn sau khi lease hết và lượt khác đã claim lại.
   - `input_version` khác `claimed_version` → bỏ kết quả, chỉ xoá lease, **giữ** `needs_recompute = true` (`stale_input`). Dữ liệu đã đổi trong lúc tính, nên phút sau tính lại. Kết quả cũ không bao giờ xoá được yêu cầu tính lại mới.
   - Trùng cả hai → ghi tin nhắc nếu có (mục 3.5), đặt `last_reminded_at`, `next_reminder_at`, `needs_recompute = false`, xoá lease.
4. Gửi Web Push sau khi apply đã commit. Worker chết giữa hai bước thì tin vẫn có trong Inbox, chỉ mất push của lần đó; log ghi lại. Không dựng outbox (yêu cầu gốc).

Test bắt buộc (SQL): dữ liệu đổi giữa claim và apply; lease hết và lượt khác claim lại rồi worker cũ apply muộn; hai lượt claim cùng lúc.

#### 3.3.4 Backlog, scheduler ngừng, nhiều người cùng đến hạn

- **Không phát mốc đã qua:**
  - engine luôn chạy với `now` thật và không bao giờ trả mốc trước `now`
  - mỗi lần apply ghi **tối đa một** tin cho mỗi người
- **Bỏ lỡ lâu** (`next_reminder_at < now() − 30 phút`: scheduler ngừng, backlog, project tạm dừng):
  - không phát mốc cũ, chỉ tính lại từ `now`
  - nếu engine ra một mốc ngay lúc này, mốc đó dời thêm một độ trễ xác định theo `user_id`, rải trong 0–15 phút
  - kết quả: sau khi hệ thống chạy lại, mỗi người nhận nhiều nhất một nhắc, và tải dàn trong 15 phút chứ không dồn vào một phút
- **Nhiều người cùng đến hạn** (ví dụ đầu khung 08:00): claim theo thứ tự mốc cũ nhất trước, theo lô, trong ngân sách 60 s; phần còn lại sang phút sau. Nhắc có thể trễ vài phút, nhỏ hơn độ lệch của alarm Android (tới 1 giờ). Log ghi số dòng tồn mỗi lượt.
- **Hoãn vì TTL:** hết TTL thì tính lại từ `now`. Các mốc bị hoãn không được phát bù, nên nhiều nhất một nhắc (Q-D).

#### 3.3.5 Activity TTL

RPC `fc_srs_touch_activity(p_time_zone text)`:

- Người nhận lấy từ `auth.uid()`.
- Chỉ ghi khi `active_until is null or active_until < now() + 3 phút`, tức lần ghi trước đã cũ hơn 2 phút. Gọi lại sớm hơn thì không ghi gì: chặn trùng phía server khi nhiều tab hay nhiều máy cùng gọi.
- Khi ghi: `active_until = now() + 5 phút`, `last_active_at = now()`, đổi `time_zone` nếu khác.

Phía client (`useActivityTouch` trong `app/shell`):

- Chỉ gọi khi có tương tác thật: `pointerdown`, `keydown`, trả lời thẻ, và app chuyển sang hiện (`visibilitychange` → visible). Không gọi theo nhịp.
- Throttle 2 phút **dùng chung giữa các tab** bằng một khoá `localStorage` theo `user_id`.
- Offline thì bỏ qua: không queue, không retry.

### 3.4 Máy native

Giữ nguyên hàng đợi theo máy và `dispose()` của PR #915/#917. Thay đổi:

1. **Không huỷ toàn bộ lịch khi lên foreground.**
   - Máy giữ `localActiveUntil = lần tương tác cuối + 5 phút`.
   - Engine chạy với `now = max(now, localActiveUntil)`.
   - Lập lại khi: mở app; tương tác làm `localActiveUntil` vượt mốc sớm nhất đã lập (throttle 2 phút); nguồn dữ liệu đổi (sau phiên học, đổi hộp, đổi cài đặt; debounce); xuống nền.
   - App bị kill giữa phiên thì lịch đã có sẵn, mốc sớm nhất không trước lần tương tác cuối + 5 phút.
2. **Cùng đầu vào với server:** `lastNotifiedAt` = giờ phát muộn nhất trong hai nguồn sau:
   - tin `srs.review_reminder` mới nhất của chủ tài khoản đã đồng bộ về máy
   - lần phát cục bộ gần nhất

   Máy và server cùng dữ liệu thì ra cùng `triggerDueAt` (mục 3.5).
3. **Ghi chủ sở hữu:**
   - `reminder-device-state` lưu `{ownerId, slots:[{nativeId, slotAt, triggerDueAt}]}` mỗi lần lập.
   - `extra` của thông báo cũng mang `ownerId`, `slotAt`, `triggerDueAt`.
4. **Bằng chứng**, khi bấm hoặc khi mở app:
   - Đọc `getDeliveredNotifications()`, chỉ lấy id trong dải 7 100 000.. có `ownerId` trùng người đang đăng nhập.
   - Mỗi bằng chứng là một dòng vào bảng PowerSync chỉ-chèn `srs_reminder_receipts_queue` `{owner_id, trigger_due_at, slot_at, kind, at}`, đi qua `upload-plan.ts` tới `fc_srs_record_reminder_receipt`.
   - Bằng chứng mang `ownerId` khác người đang đăng nhập thì bỏ (SRH-05, TC12).
   - Quyền thông báo bị tắt: không có thông báo trong khay, nên không có Delivered (TC22).
5. **Logout** giữ nguyên: `dispose()` huỷ lịch chỉ trên máy này, gỡ đăng ký push của máy này, không đụng `srs_reminder_schedules` hay Inbox.

**Web:**

- Web Push của nhắc mang URL `/study?reminder=<notification_id>`. App mở từ URL đó thì gửi bằng chứng Opened theo `notification_id`. RPC chỉ nhận khi tin thuộc người đang đăng nhập; khác người thì bỏ, không báo lỗi.
- Web **không có Delivered**: Service Worker không có phiên đăng nhập để gọi RPC an toàn. Đây là giới hạn đã biết.

### 3.5 Inbox, khoá sự kiện, chống trùng

**Kind `srs.review_reminder`** trong `fc_notifications_get_kind_info`: category `study` (bản đầu ghi `system`, đổi khi code WP 41.2, xem mục 11.5), `counts_badge = true`, `actionable = false`, `mergeable = false`, `mandatory = false`. Inbox hiện như tin thường: tiêu đề và số thẻ, chưa đọc/đã đọc (Q-C). Không hiện trạng thái kỹ thuật cho người học.

**Payload:** `{trigger_due_at, slot_at, total, decks:[{id,name,count}], source: 'server'|'device'}`.

- `trigger_due_at`: thời điểm đến hạn (epoch ms, cắt về ms) của thẻ đã khởi động lần nhắc trong vòng lặp của engine.
- `slot_at`: giờ phát.

Engine trả thêm `triggerDueAt` cho mỗi mốc.

**Khoá sự kiện:** `dedupe_key = 'srs-reminder:' || trigger_due_at_ms`.

- Cùng dữ liệu thì máy và server ra cùng khoá, dù giờ phát khác nhau (TTL, khung giờ, `now` khác nhau).
- Index duy nhất `(recipient_id, dedupe_key) where kind = 'srs.review_reminder'` (index hiện có chỉ áp cho tin chưa đọc). Insert dùng `on conflict do nothing`.

**Gắn bằng chứng của máy vào sự kiện**, theo luật xác định, không dùng cửa sổ thời gian:

1. Có tin cùng `dedupe_key` → gắn vào tin đó.
2. Không có → tìm tin `E` của người đó thoả `E.trigger_due_at ≤ d.trigger_due_at < E.slot_at + 1 phút`. Nghĩa là thẻ khởi động lần nhắc của máy đã được `E` bao phủ theo đúng luật của engine: `E` đếm mọi thẻ đến hạn trước `E.slot_at`, và engine không khởi động lần nhắc mới bằng thẻ đến hạn trong vòng 1 phút sau lần phát trước.
   - Hai tin liên tiếp của cùng một nguồn có khoảng `[trigger, slot + 1 phút)` không giao nhau, vì engine chỉ khởi động lần sau bằng thẻ đến hạn từ `slot trước + 1 phút`. Giãn cách 5 phút hay 60 phút đều vậy.
   - Khi tin từ hai nguồn khác nhau giao nhau, chọn tin có `trigger_due_at` lớn nhất rồi `slot_at` lớn nhất: luôn một kết quả.
3. Không khớp → sự kiện riêng: tạo tin với khoá của máy, `source = 'device'` (dự phòng A), rồi gắn bằng chứng.

Hệ quả có chủ ý:

- Khi máy và server thấy dữ liệu khác nhau (máy offline, hoãn TTL do hoạt động trên máy khác), Inbox có thể có hai tin cho hai lần phát thật. Không bao giờ gắn bằng chứng vào tin không bao phủ thẻ khởi động của nó.
- Chủ dự án chấp nhận "thà dư một lần nhắc".

**Bằng chứng:**

- Bảng `srs_reminder_receipts(notification_id → notifications on delete cascade, kind in ('delivered','opened'), first_at)`, pk `(notification_id, kind)`. Ghi lại cùng sự kiện thì không tạo dòng mới (TC05, TC16).
- Chỉ server ghi, không đồng bộ xuống máy (Q-C).
- Bằng chứng Opened (bấm thông báo hệ điều hành) còn đánh dấu đã đọc tin mà nó gắn vào, kể cả khi bằng chứng đã có (TC04); Delivered không đổi trạng thái đọc. Máy native không biết id của tin trong Inbox, nên việc đánh dấu làm ở server (migration `20261218150000`).
- `fc_srs_record_reminder_receipt` từ chối khi:
  - `owner_id <> auth.uid()`
  - kind ngoài tập cho phép
  - `at` ở tương lai quá 5 phút hoặc cũ hơn 30 ngày
  - `trigger_due_at` hay `slot_at` không hợp lệ

**Không push cho tin `source = 'device'`:** trigger push chặn theo kind trước mọi lời gọi HTTP. Kind `srs.review_reminder` không nằm trong danh sách, nên tin bù từ máy không bao giờ đi tới `net.http_post`. Test SQL kiểm `net.http_request_queue` không tăng khi chèn cả hai loại tin.

**Web Push TTL theo kind** (`push/core/messages.ts` thành bảng kind → `{title, body, url, ttlSeconds, topic?}`):

- `support.reply` giữ 24 giờ.
- `srs.review_reminder`: **30 phút**, kèm header `Topic: srs-reminder`, để máy offline lâu chỉ nhận lần nhắc mới nhất thay vì một loạt.

**Bấm tin trong Inbox:** mở `/study` (route luôn tồn tại); đã ôn hết thì màn ôn hiện trạng thái trống có sẵn (TC17); đánh dấu đã đọc theo luồng M40.

### 3.6 Lịch đã huỷ hay bị thay

Server chỉ ghi khi tới mốc và tính lại ngay lúc đó. Lịch tương lai bị thay hay huỷ vì cài đặt đổi, đã ôn hết, hay logout thì không bao giờ thành bản ghi (TC01, TC02, TC10). Máy chỉ gửi bằng chứng của thông báo **đã nằm trong khay** hoặc **đã được bấm**.

### 3.7 Lưu giữ (retention)

- `fc_notifications_purge_notifications` (cron hằng đêm có sẵn):
  - **tin nhắc ôn:** giữ 30 tin mới nhất mỗi người, đọc hay chưa đọc đều tính
  - **giới hạn 200 tin chung chỉ đếm các kind khác**: `fc_notifications_trim_notifications` loại `srs.review_reminder` khỏi phép đếm và phép xoá, nên tin nhắc không bao giờ đẩy tin nghiệp vụ ra
  - hạn 30 ngày cho tin đã đọc áp cho mọi kind như cũ
- Receipt xoá theo tin qua `on delete cascade`.
- Dòng `srs_reminder_schedules` xoá theo tài khoản (`on delete cascade`).

## 4. Business rules đề xuất (thay NTF-13 và một phần §6)

1. BR-SREM-H01: Nhắc ôn là của tài khoản. Server tính lịch theo múi giờ đã lưu và ghi một tin `srs.review_reminder` vào Inbox khi tới mốc, không cần app mở.
2. BR-SREM-H02: Đến mốc mà người học đang hoạt động (TTL 5 phút, chỉ gia hạn bằng tương tác thật) thì hoãn. Hết TTL thì tính lại từ lúc đó: nhiều nhất một nhắc, không phát bù mốc đã hoãn; đã ôn hết thì không nhắc.
3. BR-SREM-H03: Web/PWA nhận nhắc qua Web Push từ server (TTL 30 phút). Native nhận qua Local Notifications của chính máy, và server không gửi FCM nhắc ôn.
4. BR-SREM-H04: Một lần nhắc logic (khoá `trigger_due_at`) chỉ có một tin trong Inbox. Delivered/Opened chỉ ghi khi có bằng chứng, chỉ lưu nội bộ, không hiện cho người học.
5. BR-SREM-H05: Mở app không xoá lịch. Logout chỉ huỷ lịch và đăng ký push của máy đó.
6. BR-SREM-H06: Máy offline có thể nhắc dựa trên dữ liệu cũ. Khi online, bằng chứng của nó gắn vào tin có nội dung đã đếm thẻ khởi động, hoặc tạo tin bù nếu không có.
7. BR-SREM-H07: Scheduler ngừng hay tồn việc thì không phát các mốc đã qua; mỗi người nhiều nhất một nhắc khi chạy lại, rải trong 15 phút.
8. BR-SREM-H08: Inbox giữ 30 tin nhắc mới nhất mỗi người, tách khỏi giới hạn 200 tin của thông báo nghiệp vụ.
9. Giữ nguyên: khung giờ, giãn cách, 48 mốc, 22 ngày (tính từ lần hoạt động cuối mà server biết), bấm vào mở `/study`.

## 5. Thay đổi database

Migration mới (không sửa migration đã áp), kèm file `schemas/` và test SQL:

- bảng `srs_reminder_schedules`, `srs_reminder_receipts`:
  - bật RLS, không có policy cho `authenticated`
  - chỉ ghi qua RPC `security definer`
- trigger statement-level đánh dấu tính lại (mục 3.3.1)
- RPC:
  - cho `authenticated`: `fc_srs_touch_activity`, `fc_srs_record_reminder_receipt`
  - chỉ `service_role`: `fc_srs_claim_reminder_batch`, `fc_srs_apply_reminder_result`
  - nội bộ: `fc_srs_dispatch_reminders`
- kind mới trong `fc_notifications_get_kind_info`; index duy nhất dedupe của kind này
- `fc_notifications_purge_notifications`, `fc_notifications_trim_notifications`: retention tách theo mục 3.7
- `cron.schedule('srs-reminders', '* * * * *', 'select public.fc_srs_dispatch_reminders()')`, với secret Vault `srs_reminders_function_url` và `srs_reminders_webhook_secret`. Chủ dự án tạo secret, như `push_function_url`.
- Edge Function mới `srs-reminders` (`verify_jwt = false`, xác thực bằng secret). `push/core/messages.ts`: TTL và topic theo kind. Lõi gửi Web Push dùng chung giữa hai function.
- PowerSync:
  - bảng client chỉ-chèn `srs_reminder_receipts_queue` (`insertOnly`)
  - route trong `upload-plan.ts`
  - `count-pending-uploads.sql` loại bảng này giống `notification_marks`
  - không đổi `sync-config.yaml`: tin nhắc đi theo `user_notifications` có sẵn

## 6. Kịch bản lỗi

| # | Kịch bản | Hành vi |
|---|---|---|
| F1 | Cron chạy chồng hoặc Edge timeout giữa chừng | `skip locked` + lease 3 phút; apply kiểm `lease_id` |
| F2 | Worker cũ trả kết quả sau khi lease hết và lượt khác đã claim | `stale_lease`, bỏ cả kết quả |
| F3 | Dữ liệu đổi trong lúc Edge đang tính | `input_version` tăng → `stale_input`, giữ `needs_recompute`, phút sau tính lại |
| F4 | Edge Function lỗi kéo dài / scheduler ngừng / project tạm dừng | Không có nhắc web, Inbox không ghi; lịch native vẫn chạy. Khi chạy lại: BR-H07 (không phát bù, mỗi người ≤ 1 nhắc, rải 15 phút) |
| F5 | Nhiều người cùng đến hạn | Lô theo thứ tự mốc cũ nhất, ngân sách 60 s; phần dư sang phút sau |
| F6 | Worker chết sau khi ghi tin, trước khi push | Tin còn trong Inbox, mất push lần đó; có log |
| F7 | Học trên máy A; máy B (native) offline | B có thể nhắc dư từ dữ liệu cũ. Server không ghi vì đã hết thẻ. B online: lập lại lịch; bằng chứng của B tạo tin bù `source = device` (BR-H06) |
| F8 | Học trên máy A; máy B online | Server dời mốc nhờ trigger; PowerSync về B làm B lập lại lịch. Cửa sổ dư bằng độ trễ đồng bộ |
| F9 | App native crash hoặc bị kill khi foreground | Lịch có sẵn, mốc sớm nhất ≥ tương tác cuối + 5 phút |
| F10 | Force Stop trên Android | Mất lịch cục bộ tới khi mở lại (giới hạn nền tảng). Inbox vẫn ghi theo server |
| F11 | Khởi động lại máy | Receiver của plugin lập lại lịch; chưa kiểm trên máy thật |
| F12 | Tắt quyền thông báo | Inbox có tin Due; không có Delivered (TC22) |
| F13 | Đổi múi giờ | Máy gửi múi mới qua `touch_activity`, server tính lại |
| F14 | Offline, logout còn bằng chứng chưa gửi | `disconnectAndClear` xoá hàng đợi; mất bằng chứng của lần đó, tin Due trên server còn (TC20) |
| F15 | A logout, B login, callback cũ của A tới | `ownerId` khác B → bỏ (TC12). Web: `notification_id` của A → RPC bỏ |
| F16 | Hai máy gửi cùng một bằng chứng | Khoá và pk receipt chặn (TC15) |
| F17 | Tin nhắc lấn tin nghiệp vụ | Không thể: retention tách (mục 3.7) |
| F18 | Push và local trên cùng máy | Native không có đăng ký `web_push`; server không gửi FCM cho kind này; tin bù không đi tới HTTP |
| F19 | Máy offline nhiều giờ, có PWA | Topic `srs-reminder` + TTL 30 phút: chỉ nhận lần nhắc mới nhất còn hạn |
| F20 | Nhiều tab cùng mở | Throttle `localStorage` chung + server bỏ ghi trong 2 phút |
| F21 | Hai engine lệch (client cũ, server mới) | Cùng package. Lệch thì khoá khác nhau, nhiều nhất một tin dư; không gắn bằng chứng sai |

## 7. Chi phí vận hành

### 7.1 Gói Free hiện tại (đo ngày 2026-12-18)

Số đo trên project (truy vấn chỉ đọc):

- database 216 MB / 500 MB
- 7 tài khoản; `card_progress` 6 969 dòng (1,7 MB); `notifications` 17 dòng
- 4 cron job, 99 lượt trong 24 giờ qua, 0 lỗi: `pg_cron` và `pg_net` chạy được trên gói này

Hạn mức gói Free (trang giá và trang giới hạn của Supabase):

- 500 000 lần gọi Edge Function/tháng
- 2 s CPU và 150 s thời gian thực mỗi lần gọi; 256 MB RAM
- 500 MB database; CPU dùng chung, 500 MB RAM; 5 GB egress
- tạm dừng sau 1 tuần không hoạt động

**Lời gọi Edge Function.** Chủ dự án chỉ ra bản trước tính thiếu (2026-12-18). Nếu mỗi tin nhắc đi qua trigger push như `support.reply`, 5 000 người × 3 nhắc/ngày ≈ **450 000 lần/tháng**, gần hết hạn mức. Thiết kế này tránh hẳn đường đó:

| Nguồn gọi | Thiết kế cũ (gọi theo từng tin) | Thiết kế này |
|---|---|---|
| Scheduler nhắc ôn | ≤ 43 200/tháng | ≤ 43 200/tháng, chỉ phút có việc |
| Push cho từng tin nhắc | 450 000/tháng ở 5 000 người | **0**: gửi trong lần gọi của scheduler |
| Người không có Web Push | vẫn gọi | không gửi gì |
| Tin bù từ máy | có thể gọi | không bao giờ (chặn trước HTTP) |
| `push` cho `support.reply`, `media`, `admin-users`, `class-invite`, `exam-coach` | không đổi | không đổi |

Trần lời gọi cho nhắc ôn là 43 200/tháng (~9% hạn mức Free) ở mọi quy mô. Lượng việc lớn hơn thì kéo dài thời gian mỗi lần gọi (giới hạn 60 s), không tăng số lần gọi.

**CPU và thời gian.**

- **Chưa benchmark** nên không cam kết số người mỗi lần gọi. CPU 2 s không tính thời gian chờ I/O (truy vấn DB, gửi HTTP), nhưng engine và mã hoá Web Push (ECDH + AES-GCM mỗi tin) tốn CPU.
- WP 41.1 đo hai thứ trên Deno local:
  - CPU của engine theo số thẻ (500, 2 000, 10 000)
  - CPU mỗi lần mã hoá Web Push
- Từ đó chọn cỡ lô với biên an toàn 50%. Vượt CPU thì worker bị dừng, lease hết và phút sau làm lại (F1, F6).
- **Kết quả đo WP 41.1 (2026-12-18), Deno 2.9.9 trong container phát triển (không phải máy chủ Edge của Supabase):**
  - engine, mỗi người: 1,1 ms (500 thẻ), 1,7 ms (2 000 thẻ), 5,3 ms (10 000 thẻ); trung bình 50 lần chạy sau 5 lần làm nóng
  - mã hoá + ký VAPID một tin Web Push (`npm:web-push@3.6.7`, `generateRequestDetails`, TTL 1 800, topic): 2,3 ms; trung bình 300 lần
  - Deno và Node cho cùng kết quả trên cùng đầu vào (48 mốc, so cả `at` và `triggerDueAt`)
- **Chọn:** function cộng dồn thời gian tính đồng bộ (engine + mã hoá) đo bằng `performance.now()` và dừng nhận lô mới khi vượt **800 ms** (40% của 2 s CPU); lô 25 người. Với số đo trên, 800 ms ≈ 200 người có 2 000 thẻ và một thiết bị Web Push. CPU thật trên Edge đo lại ở WP 41.8.

**Dung lượng database.** Đây là giới hạn thật của gói Free:

- mỗi tin nhắc ~1 KB gồm index, **ước tính, chưa đo**; giữ 30 tin mỗi người ≈ 30 KB
- `srs_reminder_schedules` ~200 B mỗi người; receipts ≤ 2 dòng mỗi tin
- 1 000 người ≈ 30 MB: vừa; 5 000 người ≈ 150 MB: vừa nhưng sát (còn ~284 MB); 10 000 người ≈ 300 MB: vượt, cần gói Pro (8 GB)
- WP 41.8 đo kích thước thật của một tin và index sau khi có dữ liệu

**Ghi DB:**

- `touch_activity` ≤ 1 lần/2 phút mỗi người đang thao tác
- trigger đánh dấu chỉ ghi khi chuyển từ sạch sang bẩn, hoặc khi đang có lượt xử lý
- WP 41.2 đo bằng `EXPLAIN ANALYZE` trên đường ghi `card_progress` trước và sau khi thêm trigger

**Tạm dừng project:** xem F4. Trang giá không nói cron có được tính là hoạt động không: **chưa rõ**.

Kết luận: gói Free chạy được tới khoảng vài nghìn người hoạt động, giới hạn bởi dung lượng DB. Từ khoảng 10 000 người cần gói Pro, cũng vì dung lượng DB chứ không phải vì lời gọi Edge.

### 7.2 Ở quy mô lớn hơn (gói Pro, ước tính)

| Hạng mục | 1 000 người | 10 000 | 100 000 |
|---|---|---|---|
| Lời gọi Edge cho nhắc ôn/tháng | ≤ 43 200 | ≤ 43 200 | ≤ 43 200 (mỗi lần dài hơn; có thể cần rải theo `user_id` thành 2–4 lời gọi mỗi phút sau benchmark) |
| Lần tính lại/ngày | ~5 000 | ~50 000 | ~500 000 |
| `touch_activity`/ngày | ~10 000 | ~100 000 | ~1 triệu |
| Tin nhắc mới/ngày (3/người) | ~3 000 | ~30 000 | ~300 000 |
| Dòng tin nhắc tối đa (30/người) | ≤ 30k | ≤ 300k | ≤ 3M |
| Web Push/ngày (người có PWA) | ≤ 3 000 | ≤ 30 000 | ≤ 300 000 |

Chi phí đồng bộ PowerSync của tin nhắc **chưa ước tính được**, vì phụ thuộc gói PowerSync. Rollback: tắt cron job; máy native vẫn nhắc cục bộ như trước.

## 8. Độ phức tạp và rủi ro

WBS theo phase: mục M41 của [`wbs.md`](wbs.md). Rủi ro cao nhất:

1. Đóng gói engine dùng chung cho Deno (spike WP 41.1)
2. Trigger trên `card_progress`, đường ghi bận nhất (đo ở WP 41.2)
3. Tương đương DST giữa hai engine (WP 41.1)
4. CPU của Edge trên gói Free (benchmark WP 41.1, chọn cỡ lô)

## 9. Ma trận kiểm thử

Mức: **SQL** = `pnpm test:db` trên PostgreSQL thật; **Unit** = Vitest/Deno với API giả; **Thiết bị** = chủ dự án chạy trên máy thật theo checklist (WP 41.9).

| Nhóm | Ca | Mức |
|---|---|---|
| Ghi lịch sử | TC01 lịch ngày mai chưa vào Inbox; TC02, TC10 huỷ trước giờ không ghi; TC03 một tin khi tới mốc | SQL + Unit |
| Chống trùng | TC05 callback lặp; TC06 replan cùng mốc; TC15 hai máy một sự kiện; TC16 timeout rồi retry; khoá `trigger_due_at` giống nhau khi máy và server cùng dữ liệu; hai mốc cách 5 phút ra hai khoá; luật gắn bằng chứng (khớp khoá, khớp vùng nội dung, không khớp thì tạo tin bù, không gắn sai) | SQL + Unit |
| Race scheduler | dữ liệu đổi giữa claim và apply (`stale_input`, giữ `needs_recompute`); lease hết, worker cũ apply muộn (`stale_lease`); hai claim đồng thời; trigger tăng `input_version` khi đang có lease | SQL |
| Backlog | `next_reminder_at` cũ hơn 30 phút không phát bù, rải 0–15 phút theo `user_id`; nhiều người cùng đến hạn xử lý theo lô; hết TTL chỉ một nhắc | SQL + Unit |
| Activity TTL | ghi lần hai trong 2 phút không đổi dòng; nhiều tab dùng chung throttle; offline không queue; idle không gọi | SQL + Unit |
| Push | TC18 chèn tin nhắc (cả `server` và `device`) không tạo `net.http_request_queue`; `srs-reminders` chỉ gửi `web_push`, không gửi khi không có thiết bị; TTL 30 phút + topic cho nhắc, 24 giờ cho `support.reply` | SQL + Unit Edge |
| Retention | 31 tin nhắc → còn 30; 200 tin nghiệp vụ + 30 tin nhắc → không xoá tin nghiệp vụ; xoá tin thì xoá receipt | SQL |
| Đổi tài khoản | TC11, TC12 bằng chứng của A khi B đăng nhập bị bỏ (native `ownerId`, web `notification_id`); TC19 logout khi `ensureChannel` đang chờ (giữ test #917) | Unit |
| Offline | TC07 offline rồi online gửi bằng chứng; TC08 restart không mất hàng đợi; TC20 logout offline mất bằng chứng chưa gửi, không gửi bằng phiên khác | Unit + SQL |
| Đa thiết bị | TC13 Android ghi, Web đọc; TC14 Web đánh dấu đọc, Android thấy | SQL + **Thiết bị** |
| Engine | tương đương DST 5 múi; `triggerDueAt`; benchmark CPU | Unit |
| Native | TC21 nhắc khi đóng thường, OS kill, Force Stop, khởi động lại, Doze, Battery Saver; TC22 thu hồi quyền; TC04 bấm mở màn ôn và đánh dấu đọc | **Thiết bị** (+ Unit cho phần logic) |
| Web/PWA | push khi trang đóng trên Chrome Android, Chrome/Edge desktop, iOS 16.4+ Màn hình chính; TC17 bấm khi đã ôn hết | **Thiết bị** (+ Unit) |

E2E đang tắt nên không dùng làm điều kiện xong việc. Ca chỉ có ở mức **Thiết bị** không ghi "đạt" cho tới khi chủ dự án chạy.

## 10. Quyết định đã chốt

| Ngày | Quyết định |
|---|---|
| 2026-12-18 | Phương án C (server biết lịch) + A (máy ghi bù khi offline) |
| 2026-12-18 | Engine TypeScript dùng chung; server tính độc lập; Activity TTL; không xoá lịch server khi mở app |
| 2026-12-18 | Cron SQL mỗi phút, chỉ gọi Edge khi có việc; giữ 30 tin nhắc mới nhất mỗi người, tách khỏi retention nghiệp vụ |
| 2026-12-18 | Q-A đồng ý 2 bảng server, 1 bảng client chỉ-chèn, 1 cron. Q-C Delivered/Opened chỉ lưu nội bộ. Q-D TTL 5 phút, throttle 2 phút, chỉ gia hạn khi tương tác thật, không heartbeat, không queue offline, chặn trùng nhiều tab, không phát bù mốc đã hoãn |
| 2026-12-18 | Review 10 điểm: tính đủ lời gọi Edge và gửi push theo lô trong scheduler; benchmark trước khi cam kết CPU; chống race bằng `input_version` + `lease_id`; khớp bằng chứng theo khoá `trigger_due_at` và vùng nội dung, không dùng cửa sổ ±60 phút; chặn push tin bù trước HTTP; TTL Web Push theo kind (nhắc 30 phút, hỗ trợ 24 giờ); retention tách; chính sách backlog; mở rộng ma trận test |

## 11. Bổ sung khi chốt triển khai (chủ dự án 2026-12-18, "GO IMPLEMENTATION", baseline `ac611fa7`)

Chủ dự án duyệt kiến trúc mục 1–10 và thêm phần dưới vào Core M41. Không mở thêm vòng review thiết kế.

### 11.1 EXT-01 + EXT-02: intent của thông báo khi khởi động nguội (WP 41.4, 41.5)

- **Một buffer nhỏ** `notification-intent-buffer` dùng chung cho ba nguồn bấm thông báo:
  - Local Notification (`localNotificationActionPerformed`)
  - native remote push (`pushNotificationActionPerformed`)
  - Web Push (tin `push-navigate` của Service Worker và URL mở cửa sổ mới)
- **Listener đăng ký sớm** trong `main.tsx`, trước khi render. Plugin Capacitor giữ sự kiện bấm của lần khởi động nguội tới khi có listener.
- **Intent chỉ có metadata tối thiểu:**
  - `{kind, destination, ownerId?, notificationId?, triggerDueAt?, slotAt?, receivedAt}`
  - không có token, nội dung thẻ hay URL tuỳ ý
  - `destination` phải thuộc danh sách cho phép: `/study`, `/help/chat`
- **Lưu và thời hạn:**
  - lưu trong RAM và `sessionStorage`; trạng thái `PENDING`, `PROCESSING`, `COMPLETED`
  - `PROCESSING` và `retryCount` chỉ ở RAM; runtime mới khôi phục intent còn hạn thành `PENDING`
  - TTL 10 phút tính từ `receivedAt`, không gia hạn qua reload
  - mất phiên hay đi qua OAuth redirect trong cùng tab không làm mất intent, khi `sessionStorage` còn dùng được
- **Chỉ xử lý khi sẵn sàng:**
  - phiên cục bộ đã khôi phục, router sẵn sàng, SQLite cục bộ đã mở
  - không chờ đồng bộ mạng
- **Cách xử lý một intent:**
  - claim đồng bộ trước khi điều hướng, để không chạy hai lần dưới StrictMode hay khi re-render
  - chỉ xoá khi xử lý xong hoặc intent không hợp lệ
  - retry tối đa 3 lần
  - `ownerId` khác người đang đăng nhập thì bỏ intent và không ghi bằng chứng
- **Màn `/study` khi đến từ thông báo:** phân biệt "chưa đồng bộ lần đầu" với "thật sự không còn thẻ". Không còn thẻ thì hiện trạng thái hoàn thành có sẵn; chưa có dữ liệu thì hiện trạng thái tải, không redirect onboarding.

### 11.2 EXT-03a: đối chiếu lịch cục bộ (WP 41.5)

- Mọi lần tính lại lịch native chạy engine dùng chung trên SQLite cục bộ của PowerSync, gồm cả thay đổi offline chưa upload. Không dùng revision của server để xoá thẳng lịch cục bộ.
- Tính lại khi dữ liệu liên quan đổi (`card_progress`, `srs_boxes`, cài đặt nhắc, cây deck, tin nhắc đã đồng bộ), có debounce. Bảng hàng đợi bằng chứng không nằm trong nguồn theo dõi, nên ghi bằng chứng không gây vòng lặp lập lịch.
- Mọi thao tác đi qua hàng đợi theo máy của #915/#917, nên tác vụ của tài khoản cũ không sửa được lịch của tài khoản mới.
- Không dùng Background Runner hay Silent Push.

### 11.3 EXT-04: độ tin cậy alarm Android (WP 41.5, kiểm ở 41.9)

- Giữ `isExactNotification: false`, `allowWhileIdle: true`. Không xin `SCHEDULE_EXACT_ALARM` hay `USE_EXACT_ALARM`.
- **Gộp ở tầng lập lịch, không bỏ mốc** (sửa 2026-12-18 khi code WP 41.5; bản trước bỏ mốc cách nhau dưới 10 phút, như vậy là đổi luật giãn cách 5/60 phút mà chủ dự án giữ nguyên):
  - lịch native giữ đúng mọi mốc engine trả, giãn cách 5/60 phút không đổi
  - mỗi lần lập lịch hay mở app, máy gỡ khỏi khay các nhắc ôn **cũ hơn** của cùng chủ tài khoản (`removeDeliveredNotifications`), chỉ để lại tin mới nhất; tin mới nhất đếm mọi thẻ đến hạn trước nó, nên không mất thông tin
  - Doze dồn nhiều alarm khi app đang đóng thì vẫn có thể hiện vài banner liền nhau: việc này **chưa** giải quyết, ghi là giới hạn đã biết
- Cách này chỉ giảm số banner trùng nội dung còn trong khay. Nó **không** giải quyết việc hệ điều hành trì hoãn alarm; độ trễ do hệ điều hành vẫn còn.
- Kiểm trên máy thật (41.9):
  - Merged Manifest bản release, `BOOT_COMPLETED` và restore receiver
  - lịch sau reboot; Doze, Battery Saver; OS kill, Force Stop
  - quyền thông báo bị thu hồi, channel bị tắt
  - alarm trễ vượt khung giờ, nhiều alarm dồn sau Doze

### 11.4 P2, không chặn Core M41

WP 41.10 (chẩn đoán thông báo, bản tối giản), 41.11 (spike đối chiếu nền, **hoãn** tới khi có nhu cầu thật), 41.12 (Declarative Web Push, **hoãn**), 41.13 (nhiều cài đặt trên một tài khoản, **hoãn** phần quản trị nâng cao). Chi tiết ở M41 của [`wbs.md`](wbs.md).

### 11.5 Library-first (chủ dự án 2026-12-18, trong lúc code)

Chỉ tự viết phần làm nên nghiệp vụ (luật SRS, khi nào nhắc, Activity TTL, đồng bộ theo tài khoản, tích hợp Inbox, điều hướng, luật offline và đổi tài khoản). Hạ tầng phổ biến dùng thư viện hay dịch vụ có sẵn. Áp vào M41:

| Phần | Quyết định | Lý do |
|---|---|---|
| Múi giờ, DST, giờ trùng/không tồn tại | `@date-fns/tz` (`TZDate`), thay phần tự tính offset trong `zoned.ts` (commit `0d3151c`) | Cùng hệ `date-fns` app đang dùng, MIT, nhỏ, chạy trên Vite, Capacitor và Deno (`npm:` trong import map). Test parity 6 múi giờ giữ nguyên và qua. Không chọn `@js-temporal/polyfill` vì nặng hơn nhiều cho cùng nhu cầu |
| Nhắc cục bộ | Giữ `@capacitor/local-notifications` | Không viết scheduler Kotlin/Swift hay service nền khi máy thật chưa chứng minh plugin không đáp ứng |
| Web Push | Giữ `web-push` (npm) và hạ tầng VAPID, FCM của function `push`; `srs-reminders` dùng lại `push/core` (kiểm endpoint, bearer, TTL theo kind) | Không tự viết giao thức hay mã hoá push |
| OneSignal, Firebase Messaging | **OneSignal bị loại** (chủ dự án 2026-12-18, AGENTS.md mục "Dependency và chi phí"): không dùng SaaS thông báo tính phí theo MAU, thiết bị hay số tin (cả Pusher Beams, Airship, AWS SNS). Giữ FCM qua plugin push hiện có và Web Push VAPID; không đổi sang `@capacitor-firebase/messaging` khi chưa có nhu cầu thật | Stack hiện tại đáp ứng đủ nhu cầu nhắc ôn mà không phát sinh chi phí định kỳ mới. Phần "thẻ nào đến hạn, khi nào nhắc" vẫn là của app |
| Hàng đợi (Supabase Queues, PGMQ) | **Không dùng**; giữ lease trên `srs_reminder_schedules` | Việc ở đây là trạng thái theo người học (mốc kế tiếp, cần tính lại, phiên bản đầu vào), không phải hàng đợi tin nhắn. PGMQ sẽ là cơ chế thứ hai cho cùng việc: vẫn cần bảng lịch, thêm việc đẩy tin vào queue và dọn queue. Lease + `for update skip locked` + `input_version` đã có test cho race, lease hết hạn và hai lượt claim cùng lúc |
| Cron | Supabase Cron (`pg_cron`) có sẵn | — |
| Đồng bộ offline | PowerSync | — |

Quyết định phát sinh khi code WP 41.2 (ghi lại, không đổi nghiệp vụ):

- **Category của `srs.review_reminder` là `study`**, không phải `system` như bản thiết kế: hộp thư không có nhóm `system`; thêm nhóm phải đổi ràng buộc và danh sách nhóm của app. Nhắc ôn là nội dung học, đã có `study.streak_risk` cùng nhóm. Người học tắt nhóm "Học tập" thì Inbox không ghi tin nhắc và web không nhận push (NTF-09); nhắc cục bộ trên app vẫn theo công tắc nhắc ôn riêng.
- **Hàng đợi bằng chứng mang thêm `total` và `decks`** (không bắt buộc): khi bằng chứng không khớp tin nào (mục 3.5, bước 3), tin do máy ghi bù có đủ số thẻ để hiện như tin của server.
- **RPC bằng chứng trả trạng thái thay vì báo lỗi** với giá trị không dùng được (`ignored_owner`, `ignored_invalid`, `duplicate`…): bằng chứng đi qua hàng đợi tải lên của PowerSync, một lỗi vĩnh viễn sẽ bị coi là từ chối thay đổi.
- **Đo đường ghi `card_progress`** (PostgreSQL 16 cục bộ, 2 000 thẻ, 300 câu lệnh mỗi phép): 1 dòng mỗi câu 0,3–1,3 ms với trigger, 1,2 ms không trigger (dao động do thứ tự chạy lớn hơn phần trigger thêm); 50 dòng mỗi câu 2,86 ms với trigger, 2,45 ms không trigger. Trigger mức câu lệnh thêm dưới 0,5 ms mỗi câu ghi.


### 11.6 Quyết định khi viết code 41.4–41.5 (agent, ghi lại để chủ dự án soát)

- **Opened:** một đường duy nhất qua `notification-intent-buffer`. Bấm Local Notification, native push và Web Push đều đẩy intent; bộ xử lý ghi Opened (khi `ownerId` khớp tài khoản đang đăng nhập), rồi mới điều hướng. Intent của tài khoản khác bị bỏ. Lý do: tránh ghi trùng Opened từ hai chỗ (`/study?reminder=` và listener).
- **Opened native lấy `total` và `decks` từ mốc đã lưu trên máy** (`reminder-device-state`), vì `extra` của Local Notification chỉ mang `ownerId`, `slotAt`, `triggerDueAt` dạng chuỗi.
- **Web không có Delivered:** Service Worker không ghi được vào PowerSync, và trình duyệt không cho đọc khay. Chỉ có Opened trên web.
- **Khi app đang mở, thay đổi nguồn lập lịch được gộp 30 s** rồi lập lại một lần, tránh lập lại sau mỗi câu trả lời. Khi app ở nền thì lập lại ngay.
- **Tương tác khi app mở** ghi lượt mở tối đa 2 phút một lần (cùng nhịp throttle server). Lịch chỉ lập lại khi mốc chờ sớm nhất rơi vào trước `now + 5 phút`.
- **Đồng hồ máy lùi:** `lastVisitAt` nằm sau `now` được kẹp về `now` khi tính `localActiveUntil`, và được coi là cũ khi throttle (sổ lỗi `2026-12-18-reminder-visit-clock-rewind`).
- **Home chờ lần đồng bộ đầu** (`hasSynced`) khi chưa có bộ thẻ nào, để người dùng mới đăng nhập không thấy trạng thái rỗng giả.

### 11.7 Sửa theo review PR #918 (chủ dự án 2026-12-18, HEAD `b4a4ca8`)

- **Không gửi trước mốc (M41-05):** bỏ dung sai 60 s của `plan.ts`; server chỉ ghi khi `slot ≤ now`, nên nhắc có thể trễ tối đa khoảng một chu kỳ cron. `fc_srs_apply_reminder_result` chỉ chừa 5 s cho lệch đồng hồ giữa Edge Function và DB (migration `20261218150100`).
- **Ngân sách theo từng người (M41-04):** handler kiểm ngân sách 60 s và ngân sách CPU trước mỗi người trong lô. Người chưa tới được nhả lease ngay bằng `fc_srs_release_reminder_lease` (chỉ service role, chỉ nhả lease của chính lượt chạy; migration `20261218150200`). Mỗi lần gửi Web Push có timeout `min(10 s, thời gian còn lại)`.
- **Thử lại Web Push (M41-03):** thử lại đúng một lần với 429, 5xx hay lỗi mạng/timeout, chờ theo `Retry-After` (mặc định 1 s) khi không quá 2 s và còn ngân sách. 404/410 vẫn xoá thiết bị; 4xx khác không thử lại. Không có outbox, không thêm dependency (`web-push` có sẵn tuỳ chọn `timeout`).
- **Bộ xử lý intent (M41-01, M41-02):** kiểm `active()` sau khi ghi receipt; runner đã dừng thì nhả intent về PENDING, không điều hướng. Ghi receipt lỗi vẫn mở màn ôn; tiến độ `{recorded, opened}` giữ trong RAM nên lần thử lại chỉ ghi receipt, không điều hướng lần hai.
- **Đã soát, giữ nguyên:**
  - Bấm nhắc native khi offline: receipt Opened nằm bền trong hàng đợi SQLite, tin chuyển sang đã đọc khi máy online và tải lên (máy không biết id của tin trong Inbox để đánh dấu tại chỗ).
  - Subscription đã claim trước khi người dùng đăng xuất: cửa sổ tối đa bằng một lượt chạy (≤ 60 s + một lần gửi). Thiết bị đã huỷ đăng ký thì push service trả 404/410 và thiết bị bị xoá. Rủi ro P3, chưa thêm truy vấn theo từng người khi chưa có hậu quả đo được.

### 11.8 Lượt sửa cuối theo review PR #918 (chủ dự án 2026-12-18, HEAD `f8a7df2d`)

Chủ dự án chốt: sửa M41-06 và M41-07 rồi dừng mở rộng phạm vi Core M41; phần còn lại kiểm ở WP 41.9 (thiết bị thật, checklist [`runbooks/srs-reminder-devices.md`](../runbooks/srs-reminder-devices.md)).

- **Bàn giao intent khi runner dừng (M41-06):** buffer có thêm `handOver(id)`: trả intent về PENDING, hoàn lại lần thử, đánh thức runner đang sống. `release(id)` (lỗi) giữ nguyên, không đánh thức, nên lần thử lại vẫn chờ 2 s. Tiến độ `{recorded, opened}` dùng chung giữa các runner trong cùng trang (một `Map` ở `NotificationIntentRunner`), nên runner mới (StrictMode, thay database khi khôi phục phiên) không ghi receipt lần hai; runner của tài khoản khác bỏ intent mang `ownerId` khác và xoá tiến độ của nó.
- **Ngân sách theo từng thiết bị (M41-07):** một lần gửi chỉ bắt đầu khi còn ít nhất 1 s (`REMINDER_PUSH_MIN_TIME_MS`); timeout là `min(10 s, thời gian còn lại)`, không ép tối thiểu. Kiểm lại trước lần thử thứ hai sau `Retry-After`. Thiết bị không kịp gửi đếm vào `skippedDevices`; `budgetSpent` bật khi có thiết bị bị bỏ, lần thử lại bị bỏ vì hết giờ, hay ngân sách lượt chạy hết; các người còn lại trong lô được nhả lease thay vì ghi tin nhắc không kịp push. Còn dưới 1 s thì không claim.
- **Giới hạn công khai (best effort, không có outbox):** tin nhắc đã ghi vào Inbox mà thiết bị bị bỏ vì hết giờ thì **không** được gửi Web Push lại; người học vẫn thấy tin trong Inbox, và nhắc cục bộ trên máy native không phụ thuộc đường này. Theo dõi bằng `skippedDevices` trong log `srs_reminders.done`.
- **Sau review tại `d4641de8e` (P3, M41-08..10):**
  - M41-08: runner dừng trong lúc chờ một lần điều hướng rồi lần đó lỗi thì cũng `handOver`, không `release`.
  - M41-09: tiến độ dùng chung được dọn khi buffer không còn giữ intent (hết lượt thử, hết hạn 10 phút), qua `buffer.has(id)` ở đầu và cuối mỗi lượt drain.
  - M41-10, giữ nguyên có chủ đích: `budgetSpent` nghĩa là **lượt chạy đã phải dừng hay bỏ việc vì hết ngân sách** (thiết bị bị bỏ, lần thử lại bị bỏ, người chưa tới được nhả lease, không claim nữa), không phải "đã dùng hết 60 s". Lượt gửi cuối dùng hết thời gian mà không bỏ việc gì thì `budgetSpent = false` là đúng.


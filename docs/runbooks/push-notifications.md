# Push khi app đóng (FCM và Web Push)

Trạng thái: hạ tầng đã có (chủ dự án duyệt 2026-11-26). Trên Supabase production (2026-11-26): migration `push_devices` đã áp và function `push` đã deploy (`verify_jwt` tắt, đủ 5 secret: gọi không kèm khóa trả 401, không phải 503); trigger gọi function đã có (migration `20261126020000`); **còn thiếu secret trong Vault** ("Việc của chủ dự án" bước 2).
Đặc tả: [`notifications.md`](../product/features/notifications.md) N8.

## Luồng

1. Người học bật push trên thiết bị: app xin quyền, lấy token FCM (app Android) hoặc đăng ký Web Push (trình duyệt, PWA) và gọi `fc_notifications_register_push_device`. Bản ghi ở bảng `push_devices` (chỉ server đọc; RLS bật, không có policy).
2. Một bản ghi mới vào `notifications` kích hoạt trigger trong database, gọi Edge Function `push` qua `pg_net`. Một sự kiện được gộp vào dòng chưa đọc (tăng `count`) cũng gọi function, nhưng chỉ khi lần cập nhật trước của dòng đó (`updated_at` cũ) cách ít nhất 10 phút (trigger `trg_notifications__after_merge_push`, M40 BUG-03): một loạt trả lời liền nhau cho một push, trả lời sau 10 phút yên lặng cho push tiếp.
3. Function chỉ push các loại trong `supabase/functions/push/core/messages.ts` (hiện: `support.reply`), với **nội dung cố định**, không kèm chữ của thông báo (SUP-10). Thiết bị mà dịch vụ push báo đã hết hạn thì bị xoá.

## Secret của Edge Function

| Secret | Giá trị |
|---|---|
| `FCM_SERVICE_ACCOUNT_JSON` | toàn bộ file khóa service account của Firebase (Project settings → Service accounts) |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | từ `npx web-push generate-vapid-keys` |
| `VAPID_SUBJECT` | `mailto:…` hoặc `https://…`: địa chỉ liên hệ gửi kèm mỗi lần push; đổi được sau, khóa giữ nguyên |
| `PUSH_WEBHOOK_SECRET` | chuỗi ngẫu nhiên dài (ví dụ `openssl rand -hex 32`); khớp với header của webhook ở dưới |

Biến công khai của web: `VITE_VAPID_PUBLIC_KEY=<VAPID public key>` trong `apps/web/.env.local`. Thiếu biến này thì Web Push tự tắt (app Android không cần).

## Việc của chủ dự án (một lần)

1. Chạy migration `20261126010000_create_push_devices.sql` và deploy function: `supabase functions deploy push` (cấu hình `verify_jwt = false` đã nằm trong `supabase/config.toml`). Secret của function: `PUSH_WEBHOOK_SECRET` và ít nhất một kênh: `FCM_SERVICE_ACCOUNT_JSON` (Android) và/hoặc đủ ba `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (web). Từ M40 kênh thiếu cấu hình chỉ bị bỏ qua (log `push.channel_not_configured`, thiết bị được giữ), kênh còn lại vẫn gửi; thiếu một trong ba biến VAPID hay thiếu cả hai kênh thì function trả 503 `not_configured`.
2. **Webhook nằm trong database, không cần tạo ở Dashboard** (2026-11-26): trigger `trg_notifications__after_insert_push` (`private.fc_notifications_push_trigger`, migration `20261126020000`) gọi function `push` qua `pg_net` khi có thông báo loại được push. Chỉ cần đặt secret vào Vault, **cùng giá trị** với `PUSH_WEBHOOK_SECRET` của function, ở SQL Editor:
   ```sql
   select vault.create_secret('<PUSH_WEBHOOK_SECRET>', 'push_webhook_secret');
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/push', 'push_function_url');
   ```
   Chưa có đủ **hai** secret trong Vault thì trigger không gửi gì (không làm hỏng việc tạo thông báo). Từ M40 (migration `20261218120000_alter_fc_notifications_push_trigger_url.sql`) `push_function_url` là bắt buộc, không còn URL production dự phòng: **tạo secret này trước khi áp migration đó**, nếu không push dừng. Kiểm: `select name from vault.secrets where name in ('push_webhook_secret', 'push_function_url')` phải ra hai dòng. Đổi secret: `select vault.update_secret(id, '<mới>') from vault.secrets where name = 'push_webhook_secret'` rồi đặt lại `PUSH_WEBHOOK_SECRET` của function. TTL của Web Push theo loại tin nằm ở `webPushDelivery` (`functions/push/core/messages.ts`): `support.reply` 24 giờ, `srs.review_reminder` 30 phút với `Topic: srs-reminder`. Thêm loại được push: sửa `PUSH_MESSAGES` của function **và** mảng loại trong trigger (cả hai trigger chèn và gộp dùng chung hàm `private.fc_notifications_push_trigger`).
3. Đặt `google-services.json` ở `apps/web/android/app/` (đã có) và build lại app Android.

## Nhắc ôn từ server (M41, function `srs-reminders`)

Thiết kế: [`docs/plans/2026-12-18-srs-reminder-hybrid-design.md`](../plans/2026-12-18-srs-reminder-hybrid-design.md) §3.3. Mỗi phút `pg_cron` chạy `public.fc_srs_dispatch_reminders()`; chỉ khi có lịch đến hạn hay cần tính lại nó mới gọi function `srs-reminders` **một lần** qua `pg_net`. Function lấy lô (25 người, lease 3 phút), chạy engine dùng chung (`packages/srs-reminder`), ghi tin `srs.review_reminder` vào Inbox rồi gửi Web Push (TTL 30 phút, `Topic: srs-reminder`). Tin nhắc **không** đi qua trigger push của Inbox.

Thứ tự triển khai (việc của chủ dự án; agent không áp migration hay deploy production khi chưa được duyệt):

1. Đặt secret của function (giá trị ngẫu nhiên mới, không dùng lại `PUSH_WEBHOOK_SECRET`): `supabase secrets set SRS_REMINDERS_WEBHOOK_SECRET=<giá trị>`. Web Push dùng lại `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` của function `push`; thiếu thì tin vẫn vào Inbox, chỉ không có push (log `srs_reminders.web_push_not_configured`).
2. Deploy function: `supabase functions deploy srs-reminders` (cấu hình `verify_jwt = false` và import map đã có trong `supabase/config.toml`). Function import `../push/core/*`, nên bản deploy phải mang theo thư mục `push/core` (CLI tự gom import tương đối).
3. Tạo hai secret trong Vault, **cùng giá trị** với secret của function:
   ```sql
   select vault.create_secret('<SRS_REMINDERS_WEBHOOK_SECRET>', 'srs_reminders_webhook_secret');
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/srs-reminders', 'srs_reminders_function_url');
   ```
   Chưa đủ hai secret thì dispatcher không gọi gì (trả `false`), lịch vẫn được đánh dấu và giữ nguyên.
4. Áp các migration `20261218140000` → `20261218140400` (bảng, routine, kind và retention, trigger đánh dấu, job cron `dispatch-srs-reminders`), rồi `20261218150000` (bằng chứng Opened đánh dấu tin đã đọc), `20261218150100` (không nhận mốc nhắc ở tương lai), `20261218150200` (`fc_srs_release_reminder_lease`).
5. Kiểm: `select jobname, schedule from cron.job where jobname = 'dispatch-srs-reminders'`; sau khi có người học hoạt động, `select count(*) filter (where needs_recompute), count(*) filter (where next_reminder_at is not null) from public.srs_reminder_schedules`; log function `srs_reminders.done` (`claimed`, `applied`, `stale`, `reminders`, `sent`, `failed`, `skippedDevices`, `released`, `budgetSpent`). `skippedDevices > 0` là thiết bị không kịp gửi Web Push vì hết ngân sách 60 s (tin vẫn nằm trong Inbox, không gửi lại). `budgetSpent = true` nghĩa là lượt chạy đã phải dừng hay bỏ việc vì hết ngân sách, không chỉ là đã chạy gần 60 s. `budgetSpent = true` nhiều phút liền nghĩa là tồn việc: xem số dòng có `next_reminder_at < now()`.

Rollback (từ nhẹ tới nặng):

- Dừng gửi ngay, giữ dữ liệu: `select cron.unschedule('dispatch-srs-reminders');` (hoặc xoá secret `srs_reminders_function_url` trong Vault). Inbox và nhắc cục bộ trên máy không bị ảnh hưởng.
- Gỡ hẳn: unschedule job; `drop trigger` 12 trigger `trg_*__after_*_srs_reminder`; `drop function` các `fc_srs_*`; `drop table public.srs_reminder_receipts, public.srs_reminder_schedules`; xoá index `idx_notifications__recipient_id_dedupe_key_srs_reminder`; khôi phục thân `fc_notifications_get_kind_info`, `fc_notifications_trim_notifications`, `fc_notifications_purge_notifications` từ migration trước `20261218140200`; `supabase functions delete srs-reminders`. Tin `srs.review_reminder` đã có trong Inbox có thể giữ (chỉ là lịch sử) hoặc xoá theo kind.

## Kiểm tra thủ công

Sau khi có nút bật push và một thiết bị đã đăng ký: chèn một thông báo `support.reply` cho tài khoản đó, thiết bị nhận "Đội hỗ trợ đã trả lời bạn"; bấm vào mở `/help/chat`. Log của function: Dashboard → Edge Functions → `push` → Logs (`push.done` có `sent`, `removed`, `failed`).

## Còn thiếu

- **Chat hỗ trợ:** nút "Bật thông báo" nằm ở màn chat (`features/support/ui/support-chat-view.tsx`, hook `use-support-push.ts`): hiện khi quyền chưa được hỏi, hoặc đã cho phép mà đăng ký với server lỗi (bấm để thử lại); bấm thông báo mở `/help/chat` (`notification-view.ts`, `use-open-notification.ts`).
- **Bấm Web Push (M40):** `public/push-sw.js` gửi `{type: 'push-navigate', url}` tới cửa sổ đang được Service Worker điều khiển rồi focus nó; router của app chuyển trang (`app/routing/web-push-navigation.ts`, không tải lại trang). Không có cửa sổ như vậy thì mở cửa sổ mới ở đường dẫn đó.
- **Tự đăng ký lại (M40):** `app/shell/push-device-sync.tsx` (logic ở `infrastructure/push/push-device-sync.ts`) đăng ký lại thiết bị khi đăng nhập, khi app lên foreground hoặc tab hiện lại, và khi Service Worker báo subscription đổi (`pushsubscriptionchange`); chỉ khi quyền đã là `granted`, không bao giờ tự hỏi quyền.
- Cài đặt nhóm thông báo chưa ảnh hưởng tới push (N8: chọn loại được push, liên kết cài đặt nhóm là quyết định riêng).
- iOS (APNs) vẫn hoãn: `createNativePush` chỉ bật trên Android (M40).
- Đăng xuất gỡ đăng ký thiết bị trước khi xoá dữ liệu trên máy và huỷ phiên (`app/providers/sync-provider.tsx`, `disablePushWithin`, tối đa 3 giây, lỗi không chặn đăng xuất). Trên Android token luôn được gỡ trên máy kể cả khi RPC lỗi (mất mạng); dòng còn lại trên server bị xoá khi FCM trả 404 ở lần gửi sau. Đăng ký lại cùng token chuyển chủ sở hữu thiết bị có chủ đích (điện thoại đổi người dùng).

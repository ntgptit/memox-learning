# Nghiệm thu nhắc ôn SRS trên thiết bị thật (WP 41.9)

Checklist cho chủ dự án sau khi bật server (WP 41.7). Thiết kế: [`docs/plans/2026-12-18-srs-reminder-hybrid-design.md`](../plans/2026-12-18-srs-reminder-hybrid-design.md) (§9 ma trận kiểm thử, §11.7–11.8 sửa theo review). Cách bật và theo dõi server: [`push-notifications.md`](push-notifications.md), mục "Nhắc ôn từ server".

## Điều kiện trước

- WP 41.7 đã xong: migration `20261218140000` → `20261218150200` đã áp, Vault và secret của function đã đặt, `srs-reminders` đã deploy, job `dispatch-srs-reminders` đang chạy.
- Bản app trên máy được build từ commit đã gộp PR #918 (Android: APK mới; PWA: bản Cloudflare mới tại `https://memoxlearning.com`, tải lại hai lần để Service Worker mới nhận).
- Hai tài khoản thử A và B; một bộ thẻ có thẻ sẽ đến hạn trong vài phút (học thẻ mới rồi chờ mốc đầu).
- Ghi lại cho mỗi dòng: máy, phiên bản hệ điều hành, bản app (commit), giờ, kết quả ĐẠT, KHÔNG ĐẠT hoặc BỎ (kèm lý do), ảnh màn hình khi KHÔNG ĐẠT.

## Truy vấn kiểm (SQL editor, chỉ đọc)

```sql
-- Tin nhắc và trạng thái đọc của một người
select id, created_at, read_at, dedupe_key from public.notifications
where recipient_id = '<user-id>' and kind = 'srs.review_reminder' order by created_at desc limit 10;

-- Bằng chứng từ máy (Delivered/Opened)
select r.notification_id, r.kind, r.first_at from public.srs_reminder_receipts r
join public.notifications n on n.id = r.notification_id
where n.recipient_id = '<user-id>' order by r.first_at desc limit 10;

-- Lịch server của người đó
select next_reminder_at, last_reminded_at, needs_recompute, leased_until from public.srs_reminder_schedules where user_id = '<user-id>';
```

Log function: Dashboard → Edge Functions → `srs-reminders` → Logs, dòng `srs_reminders.done`.

## Android (APK)

| # | Kịch bản | Kỳ vọng | TC |
|---|---|---|---|
| A1 | App đóng thường (vuốt khỏi danh sách gần đây), chờ tới mốc | Có thông báo trong khay đúng hoặc sau mốc (không trước); Inbox có đúng một tin. Receipt `delivered` chỉ bắt buộc khi thông báo **còn trong khay** lúc mở app; đã vuốt bỏ thì app không có bằng chứng, thiếu `delivered` là đúng | TC21, TC03 |
| A2 | Hệ điều hành kill app (Developer options → giới hạn tiến trình nền, hoặc mở nhiều app nặng) | Như A1 | TC21 |
| A3 | Force Stop trong Cài đặt ứng dụng | Android huỷ báo thức của app: **không** có thông báo cục bộ là hành vi của hệ điều hành; tin vẫn có trong Inbox từ server | TC21 |
| A4 | Khởi động lại máy trước mốc, không mở app | Có thông báo sau khi máy lên (receiver `BOOT_COMPLETED` của plugin) | TC21 |
| A5 | Doze (`adb shell dumpsys deviceidle force-idle`) và Battery Saver | Thông báo có thể trễ (báo thức không chính xác), không mất; ghi độ trễ đo được | TC21 |
| A6 | Thu hồi quyền thông báo rồi chờ tới mốc | Không có thông báo trong khay, không có receipt `delivered`; Inbox vẫn có tin | TC22, F12 |
| A7 | Bấm thông báo khi app đã đóng | Mở màn ôn `/study`; tin trong Inbox chuyển đã đọc (online: sau vài giây; offline: sau khi có mạng và tải lên); có receipt `opened` | TC04 |
| A8 | Bấm thông báo ngay khi app đang khôi phục phiên (mở lạnh, mạng chậm) | Màn ôn mở đúng một lần, không đứng ở trang chủ; một receipt `opened` | M41-06 |
| A9 | Đã ôn hết thẻ rồi mới bấm thông báo | Màn ôn hiện trạng thái trống có sẵn | TC17 |
| A10 | A đăng xuất, B đăng nhập trên cùng máy, rồi bấm thông báo cũ của A | Không mở dữ liệu của A; không có receipt nào ghi cho B | TC11, TC12 |

## iOS

Push native trên iOS còn hoãn (APNs, M40); chỉ kiểm nhắc cục bộ nếu bản iOS đã build được, nếu chưa ghi BỎ.

| # | Kịch bản | Kỳ vọng | TC |
|---|---|---|---|
| I1 | App đóng, chờ tới mốc | Có thông báo cục bộ; Inbox có một tin | TC21 |
| I2 | Khởi động lại máy trước mốc | Có thông báo sau khi máy lên | TC21 |
| I3 | Thu hồi quyền thông báo | Không có thông báo, không có `delivered`; Inbox có tin | TC22 |

## PWA (Web Push)

| # | Kịch bản | Kỳ vọng | TC |
|---|---|---|---|
| W1 | Chrome Android, đã cài PWA, đóng hết tab | Có Web Push không trước mốc. Cron chạy mỗi phút nên server thường ghi tin trong khoảng một phút sau mốc; thời gian push service và trình duyệt giao tin **không** nằm trong cam kết này: ghi độ trễ đo được (mốc → tin trong Inbox → push hiện) | §9 Web/PWA |
| W2 | Chrome và Edge desktop, đóng tab, trình duyệt vẫn chạy | Như W1 | §9 Web/PWA |
| W3 | iOS 16.4+, PWA thêm vào Màn hình chính | Như W1 | §9 Web/PWA |
| W4 | Bấm Web Push khi có cửa sổ app đang mở | Cửa sổ đó chuyển tới `/study`, không tải lại trang; tin chuyển đã đọc | TC04 |
| W5 | Bấm Web Push khi không có cửa sổ nào | Mở cửa sổ mới ở `/study`; tin chuyển đã đọc | TC04 |

## Đa thiết bị và tài khoản

| # | Kịch bản | Kỳ vọng | TC |
|---|---|---|---|
| D1 | Android nhận nhắc, mở Inbox trên web | Web thấy cùng một tin (không trùng) | TC13 |
| D2 | Đánh dấu đã đọc trên web | Android thấy đã đọc sau đồng bộ | TC14 |
| D3 | Cùng tài khoản trên Android và PWA, cùng mốc | Inbox chỉ có một tin cho mốc đó | TC15 |
| D4 | Đăng xuất trên máy khi đang offline | Bằng chứng chưa gửi bị bỏ, không gửi bằng phiên khác; tin Due trên server còn | TC20 |
| D5 | Học trên Web (có thao tác thật) tới sau mốc, rồi đóng tab hoặc tắt trình duyệt đột ngột; điện thoại đang đóng app | Trong lúc còn hoạt động (Activity TTL 5 phút sau thao tác cuối) server không gửi nhắc; sau khi TTL hết, lượt cron kế tiếp gửi nhắc nếu còn thẻ đến hạn (kiểm `srs_reminder_schedules.next_reminder_at` và Inbox). Ghi khoảng thời gian từ lúc đóng tới lúc có tin | SRH Activity TTL |

## Ghi kết quả

Ghi bảng kết quả vào WBS WP 41.9 (`docs/plans/wbs.md`) kèm ngày và commit. Dòng KHÔNG ĐẠT: ghi sổ lỗi (`defect-log`, `found_by: user`) trước khi sửa.

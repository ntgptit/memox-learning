# Nhật ký từ thiết bị (`client_logs`)

App ghi log về chính nó (đổi pha đồng bộ có vấn đề, lỗi JS chưa bắt, kết nối PowerSync lỗi, online/offline) và gửi lên Supabase để xem một lỗi thấy trên điện thoại mà không cần cắm cáp. Log đi qua **hàng đợi tải lên của PowerSync** (bền: nằm trong IndexedDB, còn sau khi tải lại trang hoặc mất mạng) nhưng bảng này **không được đồng bộ xuống**: không nằm trong publication hay sync rules, ở client là bảng chỉ-chèn (`insertOnly`).

## Luồng

1. `createLogger(...)` → sink do `installDeviceLogging` (`apps/web/src/shared/logging/device-logging.ts`) cài, mức `info` trở lên. Cùng chỗ đó ghi lỗi JS chưa bắt, promise bị từ chối và sự kiện online/offline qua logger. Console giữ ngưỡng cũ (bản production chỉ in `warn` trở lên).
2. `infrastructure/logging/device-log.ts` ghi mỗi bản ghi (đã `redact()`) vào bảng cục bộ `client_logs` của PowerSync, tối đa 50 dòng mỗi giao dịch. Khi chưa có database (chưa đăng nhập) bản ghi chờ trong bộ nhớ, tối đa 200; `DeviceLogAttach` gắn database vào lúc nó mở và gỡ khi đăng xuất.
3. PowerSync tải lên cùng hàng đợi với dữ liệu học. `SupabaseConnector.uploadData` gom các dòng `client_logs` của một giao dịch và gọi RPC `fc_admin_submit_client_logs` (tối đa 100 dòng mỗi lần; RPC gán `owner_id`, bỏ qua id đã có). Chỉ chạy khi PowerSync đang kết nối.
4. **Log không bao giờ được chặn dữ liệu học trong hàng đợi:** server đã trả lời bằng bất kỳ mã lỗi nào (dữ liệu sai 22xxx/23xxx, giới hạn tốc độ `54000`, thiếu hàm...) thì lô bị bỏ; chỉ khi không có trả lời (mất mạng) hoặc lỗi token (`PGRST30x`, `42501`) mới thử lại, đúng như dữ liệu học.
5. Ba chỗ phải giữ để log không làm hỏng giao diện: `count-pending-uploads.sql` loại `client_logs` khỏi số "thay đổi chờ đồng bộ" (chip trạng thái, cảnh báo đăng xuất); chip **không** dựa vào cờ `status.uploading` của PowerSync (bật mỗi khi một lô log đi lên, sẽ làm chip chớp "đang đồng bộ"), chỉ dựa vào tải xuống và số thay đổi chờ của người học; và dòng log `sync phase=...` chỉ ghi khi vào hoặc rời trạng thái có vấn đề (offline, lỗi, đang kết nối), để việc nhảy `syncing`/`synced` không sinh thêm log.

Giới hạn: log chỉ rời máy khi PowerSync kết nối được (cũng là lúc dữ liệu học được đồng bộ), nên nếu chính PowerSync không kết nối được thì log nằm trong hàng đợi trên máy chứ chưa tới server. Đăng xuất chủ động xoá hàng đợi, kể cả log chưa gửi. Log lúc chưa đăng nhập chỉ nằm trong bộ nhớ nên mất nếu tải lại trang trước khi đăng nhập.

## Log lỗi đồng bộ

Ba dòng log trả lời "đồng bộ đang hỏng vì gì":

| Logger · message | Khi nào | `details` |
|---|---|---|
| `sync-indicator` · `sync connection failed` | Mỗi lần PowerSync không mở hoặc không giữ được kết nối | Exception đầy đủ + 4 dòng chẩn đoán |
| `sync-indicator` · `sync failed while connected` | Upload hoặc download lỗi trên kết nối đang mở; một lần cho mỗi exception khác nhau | Như trên |
| `sync-upload` · `upload rejected permanently table=… op=… id=…` | Server từ chối vĩnh viễn một thay đổi (ràng buộc, RLS) và connector bỏ nó khỏi hàng đợi | Exception của server (tên, message, mã SQLSTATE/PostgREST); không có nội dung dòng |

Exception lấy từ `downloadError`/`uploadError` của PowerSync (`errorDetail` của `SyncSnapshot`). Trình duyệt chỉ báo một request hỏng là `Failed to fetch`, nên `createSyncDiagnostics` (`infrastructure/powersync/sync-diagnostics.ts`) thêm những gì thiết bị biết lúc đó:

```
TypeError: Failed to fetch
  at Bn.fetch (sync-runtime-DpzNHwUQ.js:103:3594)
  …
probe: powersync=unreachable (TypeError: Failed to fetch) 4ms · supabase=reachable 180ms
token: expires in 3598s
network: online=true type=4g rtt=100ms downlink=1.5Mbps saveData=false
page: visibility=visible age=5400s
```

- `probe`: một request `no-cors` không kèm credential tới `/probes/liveness` của PowerSync và `/auth/v1/health` của Supabase, hết giờ sau 5 giây. `reachable` = server có trả lời HTTP (mã nào cũng tính, vì trả lời là opaque); `unreachable` = request không tới nơi (DNS, mạng chặn, không có internet thật); `timeout` = không trả lời trong 5 giây. Thăm dò tối đa 30 giây một lần; trong khoảng đó dòng lặp lại kết quả cũ kèm `(12s ago)`.
- `token`: `expires in Ns`, `expired Ns ago`, `none (signed out)`; không bao giờ ghi token.
- `network`: `navigator.onLine` và ước lượng của trình duyệt (chỉ Chrome/Android có `type`, `rtt`, `downlink`).
- `page`: trang đang hiện hay ở nền, và đã mở bao lâu (trang vừa quay lại từ nền hay hỏng request đầu).

Cách đọc: cả hai `unreachable` → thiết bị không có internet dù `online=true`; chỉ `powersync` hỏng → instance PowerSync hoặc mạng chặn host đó; cả hai `reachable` mà vẫn lỗi → nhìn dòng đầu (`status=401` là token, `status=5xx` là server) và `token`. Kiểm tra: `e2e/device-log.spec.ts`.

Trang admin chỉ hiện dòng đầu của `details` (tên và message của exception) trong danh sách; phần còn lại mở tại chỗ bằng "Xem chi tiết" (chỉ có khi `details` nhiều hơn một dòng). Kiểm tra: `e2e/admin.spec.ts`.

## Log đồng bộ thành công

Khi đồng bộ hoàn tất (phase `synced`), `sync-indicator` ghi một dòng `info` `sync succeeded: n/m tables up to date`. `details` liệt kê **mọi bảng của app** theo thứ tự trong `schema.ts` (`REPORTED_TABLES`: mọi bảng trừ `client_logs`), mỗi bảng một dòng:

```
19/21 tables up to date
rows on device · ↑ uploaded since the last report · wait: still queued · rej: refused by the server
✓ decks                   185 ↑3
✗ card_progress             7 ↑14 wait 2
✗ study_sessions          229 ↑3 rej 1
refused: study_sessions 23514
```

- **✓** khi bảng không còn thay đổi chờ trong hàng đợi và server không từ chối thay đổi nào của nó kể từ lần báo trước; **✗** khi ngược lại.
- **Số dòng trên máy** đếm dòng server đã đồng bộ xuống (`ps_oplog`, `count-downloaded-rows-by-table.sql`). Một checkpoint của PowerSync áp cho mọi bảng cùng lúc, nên tải xuống thành công là thành công cho tất cả; cái khác nhau giữa các bảng là phần tải lên.
- **`↑` và `rej`** là số thay đổi connector đã tải lên được và bị từ chối hẳn kể từ báo cáo trước (`upload-tally.ts`). Chỉ đếm khi cả giao dịch đã xong, nên giao dịch PowerSync thử lại chỉ tính một lần. **`wait`** là số thay đổi còn trong `ps_crud` (`count-pending-uploads-by-table.sql`).
- **Khi nào ghi** (`app/shell/sync-success-log.ts`): lần đồng bộ thành công đầu tiên của trang; lần đầu sau một sự cố (offline, lỗi, đang kết nối, kể cả khi trang được hiện lại sau khi ẩn); còn lại tối đa một lần mỗi 5 phút và chỉ khi đã có tải lên. Ghi mỗi lần `synced` thì một buổi học sinh hàng trăm dòng.
- Mức `info`, nên trang admin chỉ hiện khi chọn mức "Tất cả". Dòng đầu của `details` là số bảng đã đồng bộ, nên lúc thu gọn vẫn đọc được.
- Ở khung 320 px, một dòng có thể xuống dòng khi bảng có số dòng 5 chữ số kèm cả `↑` lẫn `wait`.

## Bảng

| Cột | Ý nghĩa |
|---|---|
| `id` | Client tự sinh (UUID), nên gửi lại một lô không tạo dòng trùng |
| `owner_id` | Luôn là `auth.uid()` do RPC gán, payload không giả mạo được; xoá user thì xoá log (`on delete cascade`) |
| `device_id` | UUID ngẫu nhiên theo từng lần cài, lưu ở thiết bị; gom log của một điện thoại |
| `session_id` | UUID theo mỗi lần mở trang/app |
| `occurred_at` / `received_at` | Giờ máy khách / giờ server (giờ máy khách có thể sai, dùng `received_at` để sắp xếp tin cậy) |
| `level` | `info`, `warn`, `error` (không gửi `debug`) |
| `logger`, `message`, `details` | Tên logger, nội dung, exception đầy đủ (≤ 64 / 1000 / 4000 ký tự). `details` nhiều dòng, do `describeErrorDetail` (`shared/logging/describe-error.ts`) tạo: `Tên: message [status=… code=…]`, các dòng `caused by: …` (tối đa 5), rồi tối đa 5 frame đầu của stack (URL script rút còn tên file). Chỉ đọc các trường đó của lỗi, không serialize cả object (lỗi PostgREST có `details` chứa dòng bị từ chối) |
| `context` | JSON nhỏ (≤ 2 KB): `os`, `browser` (tên rút từ user agent; không gửi cả chuỗi user agent), `online`, `installedApp` (chạy PWA), `path` (không kèm query); `source` (M39, WBS 39.1): `env` (`production`, `preview`, `local` — hiện `vite.config.ts` đọc `VERCEL_ENV`, rơi về `local` trên Cloudflare Workers cho tới khi nối biến build Cloudflare), `automated` (`navigator.webdriver` hoặc bản build e2e), `run` (id lượt đo của `verify:screen`); `repeat` khi cùng một dòng `warn`/`error` lặp lại (ghi lần 1–5 rồi các lũy thừa của 10) |
| `app_version` | 7 ký tự đầu của commit build (`VERCEL_GIT_COMMIT_SHA` trong `vite.config.ts`; rơi về `dev` khi chạy local hoặc khi chưa đặt biến tương ứng trên Cloudflare Builds) |

## Quyền và giới hạn

- Bảng bật RLS **không có policy**, và `anon`/`authenticated` bị thu hết quyền: client không đọc, sửa, xoá hay `insert` trực tiếp. Chỉ có RPC `fc_admin_submit_client_logs(entries jsonb)` (tên cũ `submit_client_logs`, xem `docs/backend-migration/routine-mapping.csv`) (`security definer`, `authenticated`): 1 đến 100 dòng mỗi lần, trả về số dòng mới.
- Mỗi người tối đa 1000 dòng trong 10 phút (trigger `guard_client_logs_rate`, SQLSTATE `54000`); vượt thì cả lô bị từ chối nguyên khối.
- `redact()` (`shared/logging/redact.ts`) che JWT, e-mail, `Bearer ...` và tham số `token`/`code`/`password`/`apikey` trước khi ghi vào hàng đợi. Quy ước chung của logger vẫn áp dụng: không đưa token, mật khẩu, e-mail hay nội dung thẻ vào message.
- Tắt gửi log: đặt `VITE_REMOTE_LOGS=off` lúc build (khi đó log chỉ ra console, như thường lệ).

## Bớt nhiễu và gom vấn đề (M39)

- Lúc ghi (`shared/logging/log-noise.ts`): ResizeObserver, chuyển cảnh bị huỷ và lỗi mạng lúc máy offline hạ xuống `info`; một dòng `warn`/`error` lặp lại chỉ ghi lần 1–5 rồi 10, 100, 1000… kèm `context.repeat`.
- Lúc đọc: `fc_admin_get_client_log_fingerprint` che chuỗi trong nháy, UUID, hex, số rồi băm `logger · message · dòng đầu details`; bảng `client_log_issues` giữ trạng thái phân loại (mở, đã nhận, đã sửa kèm phiên bản, bỏ qua) theo dấu vân tay. Màn **Vấn đề** `/admin/logs/issues` (quyền `logs.view`) gom theo dấu vân tay, mặc định 7 ngày, chỉ log của người thật; vấn đề đã sửa mà xuất hiện lại ở phiên bản sau hiện là "tái phát".
- Đo khởi động (WBS 39.7): mỗi lần mở app ghi một dòng `info` logger `startup`, message `startup marks`, mỗi mốc một dòng `<mốc> <ms|->` (auth-ready, database-open, account-initialized, permissions-answered, sync-connected).
- Phân loại hằng ngày: [`log-triage.md`](log-triage.md).

## Lưu trữ

`purge_client_logs(keep interval default '30 days')` xoá log cũ, không gọi được từ client. Migration tự lên lịch `pg_cron` (03:17 UTC hằng ngày) nếu extension đã bật (Supabase: Database → Extensions → `pg_cron`); chưa bật thì gọi tay hoặc bật rồi chạy lại phần `cron.schedule`.

## Admin

Admin là user có `"role": "admin"` trong `app_metadata` của Supabase Auth (chỉ ghi được bằng service role hoặc dashboard, user không tự sửa; `user_metadata` không được tin). Claim vào token ở lần đăng nhập hoặc làm mới token kế tiếp. Hàm `public.is_admin()` đọc claim đó; policy `client_logs_admin_select` (migration `20261109130000_admin_role_client_logs_read.sql`) cho admin `select` toàn bộ `client_logs`, còn người dùng thường vẫn đọc được 0 dòng. Không ai, kể cả admin, sửa hoặc xoá được qua API.

Cấp hoặc thu hồi:

```sql
update auth.users set raw_app_meta_data = raw_app_meta_data || '{"role": "admin"}' where id = '<user id>';
update auth.users set raw_app_meta_data = raw_app_meta_data - 'role' where id = '<user id>';
```

Admin hiện tại: `<email-chủ-dự-án>` (đặt 2026-11-09). Truy vấn mẫu (SQL Editor của Supabase hoặc service role; trang admin có thể dùng chính các câu này qua API):

```sql
-- Lỗi và cảnh báo gần đây của mọi người
select received_at, owner_id, device_id, app_version, level, logger, message, details, context
from public.client_logs
where level in ('warn', 'error') and received_at > now() - interval '1 day'
order by received_at desc
limit 200;

-- Dòng thời gian của một điện thoại
select occurred_at, level, logger, message, details, context
from public.client_logs
where device_id = '<device uuid>'
order by occurred_at;

-- Những thiết bị báo "offline" khi trình duyệt vẫn online (PWA hiện "Ngoại tuyến" sai)
select device_id, count(*) as lines, max(received_at) as last_seen
from public.client_logs
where message like 'sync phase=offline%' and message like '%browserOnline=true%'
group by device_id
order by last_seen desc;
```

## Trang admin

### Nhật ký lỗi theo người dùng (chủ dự án chọn 2026-11-12, phương án B)

Trang `/admin/logs` đi từ người dùng, vì admin thường cần trả lời một người cụ thể:

1. **Màn danh sách người dùng:** ô tìm theo email, bộ chọn mức độ (Cảnh báo và lỗi · Tất cả · Chỉ lỗi) và khoảng thời gian (1 giờ · 24 giờ · 7 ngày · 30 ngày). Mỗi dòng là một tài khoản có log khớp bộ lọc: email, số dòng log, các loại máy đã gửi log, lần gần nhất. Sắp theo lần gần nhất, mới trước. Bấm một dòng để vào màn 2.
2. **Màn log của một người** (`/admin/logs?owner=<uuid>`, quay lại bằng "← Mọi người dùng" hoặc nút Back): email làm tiêu đề, dòng "N <mức độ> · <khoảng thời gian>", chip lọc theo loại máy của người đó (Tất cả + một chip mỗi loại máy), rồi danh sách log như trước (dòng đầu của exception, "Xem chi tiết"). Thẻ log không lặp email; bấm "Bản …" để lọc theo bản build.

**Loại máy** = hệ điều hành · cách mở: "Android · App" (PWA đã cài), "Android · Chrome", "Windows · Edge", "iPhone · App"… Client ghi `os` và `browser` vào `context` của mỗi log (`describeDevice` trong `infrastructure/logging/`); server ghép khoá `os|app` hoặc `os|<browser>` (`public.client_log_device`). PWA và tab Chrome trên cùng điện thoại dùng chung `device_id` (chung bộ nhớ origin), nên chip đi theo loại máy chứ không theo `device_id`. Log ghi trước khi có `os` (trước bản `f227c05`, 2026-11-12) chỉ còn biết app hay trình duyệt, nên hiện là "App" hoặc "Trình duyệt"; hệ điều hành hoặc trình duyệt mà luật nhận diện không biết hiện là "Khác".

"Tải lại" nằm cuối hàng tiêu đề "Nhật ký thiết bị" (màn 1) và cuối hàng "← Mọi người dùng" (màn 2). Mức độ, khoảng thời gian và từ khoá tìm giữ nguyên khi đi qua lại giữa hai màn. Chip thiết bị chỉ hiện khi người đó có từ hai loại máy. Code: `features/admin/components/client-log-accounts-panel.tsx` (màn 1), `client-logs-panel.tsx` (màn 2), route `routes/_admin/admin/logs.tsx`. E2E: `e2e/admin.spec.ts`, `e2e/a11y-admin.spec.ts`.

**Dữ liệu:** hai RPC chỉ admin gọi được (`security definer`, kiểm `is_admin()`, `42501` với người khác): `admin_client_log_accounts` (màn 1, gom theo tài khoản, kèm email từ `auth.users`) và `admin_list_client_logs` (màn 2). Trang không còn `select` thẳng bảng `client_logs`. Test: `supabase/tests/admin-client-logs.sql`.

### Ghi chú cũ


Site quản trị, cách vào và cách thêm trang: [`admin-site.md`](admin-site.md). Với log: dùng `is_admin()` làm điều kiện cho mọi policy dành cho admin, không mở `select` cho người dùng thường. Còn có thể làm: bộ lọc theo `logger` và `app_version`, và view tổng hợp (số lỗi theo bản build). Xoá tài khoản (đã chốt là việc của admin, PROJECT_BRIEF D5) cần RPC `security definer` riêng có kiểm tra `is_admin()`.

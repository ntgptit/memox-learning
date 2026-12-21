# Monitoring log thiết bị (M39): thiết kế

Ngày: 2026-12-18. Trạng thái: chủ dự án duyệt 2026-12-18. Kế hoạch: [`2026-12-18-device-log-monitoring-plan.md`](2026-12-18-device-log-monitoring-plan.md). WBS: mục M39 của [`wbs.md`](wbs.md).

## 1. Mục đích và lý do

Dự án đang phát triển, không có đội tester. Log từ thiết bị (`public.client_logs`, xem [`runbooks/client-logging.md`](../runbooks/client-logging.md)) là nguồn duy nhất cho biết app hỏng ở đâu khi chạy thật: trên điện thoại của chủ dự án, trong các lượt kiểm tự động của agent, và ở production. Mục tiêu của M39 là biến bảng log thành **công cụ phát hiện lỗi hằng ngày**: biết lỗi nào mới, lỗi nào tái phát, lỗi đến từ đâu, và có người (phiên Claude theo lịch) đọc mỗi ngày thay cho tester.

Chủ dự án chốt (2026-12-18): **không bỏ log của bản dev**; không gửi log lên thì không monitoring được.

## 2. Hiện trạng (đo 2026-12-18, 14 ngày)

| Nguồn | Dòng | "Thiết bị" | Ghi chú |
|---|---|---|---|
| Bản production (`app_version` là commit) | 5.505 (31%) | 199 | |
| Bản `dev`, Windows/Chrome | 11.034 | 688, một tài khoản | Lượt chạy tự động (Playwright, `verify:screen`, `verify:site`): mỗi lượt một hồ sơ trình duyệt mới nên mỗi lượt là một `device_id` |
| Bản `dev`, Android | 1.034 | 3 | Chủ dự án dùng thử trên điện thoại |

Vấn đề không phải số dòng mà là: (1) không biết dòng đến từ người hay máy, local hay preview hay production; (2) trang admin xem theo dòng và theo người dùng, không gom theo lỗi, nên phải viết SQL tay mới thấy nhóm nào nhiều; (3) một lỗi lặp trong vòng (ví dụ `story-media-cache` ~7 dòng mỗi phiên) đè lên lỗi hiếm; (4) không ai đọc log định kỳ, và lượt kiểm tự động không đỏ khi app ghi `warn`/`error`.

Lỗi đã thấy cần sửa sau khi có công cụ (mục 6): mở trang chậm 3–4 s trước khi gọi được server; mỗi `usePermission` tự gọi RPC riêng; `UNIQUE constraint failed: ps_data__exam_results.id` (production, 8 dòng, 7 phiên); `exam-media` không gọi được Edge Function (production 12-11). Hai lỗi đã sửa ở nhánh `claude/affectionate-hypatia-1fgwg4`: `Non-Error rejection` và đọc quyền bỏ kết quả về muộn (sổ lỗi `2026-12-18-*`).

## 3. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Mỗi dòng log biết nguồn: môi trường build (`production`, `preview`, `local`) và có phải lượt tự động không; dòng của lượt tự động mang mã lượt chạy.
- Admin xem log theo **vấn đề** (một dấu vân tay = một lỗi): số lần, số phiên, số người, lần đầu, lần cuối, bản build, xu hướng 7 ngày, cờ **mới** và **tái phát**; đánh dấu trạng thái và gắn mã sổ lỗi.
- Lỗi lặp trong một phiên không làm ngập bảng nhưng vẫn được đếm; lỗi vô hại đã biết hạ mức chứ không mất.
- Lượt kiểm tự động (`verify:screen`, `verify:site`, lượt đêm) đỏ khi trang ghi log `warn`/`error` không nằm trong danh sách cho phép.
- Một phiên Claude chạy mỗi sáng đọc danh sách vấn đề mới/tái phát, ghi sổ lỗi, báo chủ dự án.

**Không làm**
- Dịch vụ ngoài (Sentry…), cảnh báo qua e-mail hay Slack.
- Đổi đường tải log (vẫn qua hàng đợi PowerSync và `fc_admin_submit_client_logs`), đổi thời hạn giữ log (30 ngày).
- Phiên trực tự sửa code hay mở PR: chỉ phân loại và báo.

**Phản mục tiêu** (làm xong mà dính một điều dưới đây là hỏng)
- Log chặn hoặc làm chậm hàng đợi dữ liệu học, hay làm tăng số "thay đổi chờ".
- Bớt nhiễu làm mất dấu một lỗi thật (dòng bị gộp vẫn phải được đếm).
- Log hay bản vân tay chứa token, e-mail, nội dung thẻ (luật `redact()` giữ nguyên).
- Gom sai: hai lỗi khác nhau thành một vấn đề, hoặc một lỗi tách thành hàng trăm vấn đề vì id, số đo trong chuỗi.

## 4. Ràng buộc

- Luật repo: không comment trong `apps/web/src`; SQL đóng gói; routine tên `fc_<miền>_<hành động>_<đối tượng>`, không sửa migration đã áp; RPC admin `security definer` kiểm quyền và ghi audit (`fc_admin_write_audit`); đăng ký màn, state, hành động vào sổ đăng ký trước khi viết code; `client_logs` không đồng bộ xuống (không đổi `sync-config.yaml`).
- Cột `context` (jsonb, ≤ 2 KB) đã có; thêm khoá trong `context` không cần đổi bảng.
- Lượng log: khoảng 17.500 dòng/14 ngày, giữ 30 ngày; gom trên server lúc đọc chạy được trên bảng cỡ này.
- Phiên trực chạy trên hạ tầng scheduled task của Claude, cần connector Supabase; tạo scheduled task là việc chủ dự án xác nhận.

## 5. Các hướng đã cân nhắc

| Hướng | Cách làm | Được | Mất |
|---|---|---|---|
| **A. Gom trên server lúc đọc** (chọn) | Hàm SQL tính dấu vân tay từ `logger`, `message`, dòng đầu `details`; RPC admin gom theo vân tay; bảng nhỏ giữ trạng thái vấn đề | Không đổi đường gửi log; đổi luật gom là áp lại cho cả log cũ; dữ liệu ở Supabase | Truy vấn nặng dần theo cỡ bảng (đã có xoá sau 30 ngày) |
| B. Client tính vân tay, trigger ghi bảng `issues` | Client gửi kèm vân tay; trigger cộng dồn | Đọc nhanh | Đổi luật gom thì log cũ không theo; sửa cả client lẫn trigger; lệ thuộc bản app cũ |
| C. Dịch vụ ngoài | SDK gửi lỗi ra ngoài | Có sẵn nhiều tính năng | Phí, phụ thuộc mới, dữ liệu rời Supabase, trùng hệ log đang có |

Chủ dự án giao chọn hướng tốt nhất (2026-12-18): **A**, kèm phiên trực hằng ngày.

## 6. Thiết kế

### 6.1 Nguồn của mỗi dòng log (client)

- `context.env`: `production` | `preview` | `local`, lấy lúc build từ `VERCEL_ENV` (không có → `local`), định nghĩa cạnh `__APP_VERSION__` trong `apps/web/vite.config.ts`.
- `context.automated`: `true` khi `navigator.webdriver === true` hoặc bản build `VITE_E2E=1`.
- `context.run`: mã lượt chạy, chỉ có ở lượt tự động. Các script chạy trình duyệt (`verify-screen.mjs`, `verify-site.mjs`, Playwright e2e khi bật lại) đặt `window.__STUDYBLOOM_LOG_RUN__` bằng `page.addInitScript` với dạng `<script>:<nhánh>:<thời điểm>`; `device-logging` đọc một lần lúc cài.
- Không đổi bảng, không đổi RPC gửi log.

### 6.2 Gom thành vấn đề (server, hướng A)

- `fc_admin_get_client_log_fingerprint(logger, message, details)` (immutable): `logger` + `message` + dòng đầu của `details`, mỗi phần chuẩn hoá: UUID → `<id>`, chuỗi hex ≥ 7 ký tự → `<hex>`, số → `<n>`, phần trong dấu nháy → `<s>`; trả `md5` của chuỗi đã chuẩn hoá kèm bản chuẩn hoá để hiển thị. Có test SQL cho các ca: hai phiên học khác id cùng một vấn đề; hai thông báo khác nhau không gộp.
- Bảng `client_log_issues` chỉ giữ trạng thái: `fingerprint` (khoá), `status` (`open` | `acknowledged` | `resolved` | `ignored`), `note`, `defect_id`, `resolved_at`, `resolved_in_version`, `updated_by`, `updated_at`. RLS bật, không policy; chỉ ghi qua RPC. Vấn đề chưa có dòng trạng thái là `open`.
- Phần gom nằm ở hàm nội bộ `fc_admin_aggregate_client_log_issues(...)` (thu quyền `authenticated`, chỉ `postgres` và hàm bọc gọi được) để phiên trực (6.6) đọc được qua SQL mà không cần JWT admin; RPC dưới đây bọc nó và kiểm `is_admin()`.
- `fc_admin_list_client_log_issues(p_since, p_envs, p_automated, p_min_level)`: mỗi vấn đề một dòng: mẫu `message`/`details` gần nhất, mức cao nhất, số dòng, số phiên, số người, số thiết bị, lần đầu, lần cuối, danh sách bản build, số dòng theo ngày trong 7 ngày, `is_new` (lần đầu thấy nằm trong khoảng lọc), `is_regressed` (trạng thái `resolved` mà có dòng sau `resolved_at`), trạng thái.
- `fc_admin_set_client_log_issue_status(p_fingerprint, p_status, p_note, p_defect_id)`: kiểm `is_admin()`, ghi audit.
- Log bị xoá sau 30 ngày nhưng dòng trạng thái ở lại, nên "tái phát" vẫn nhận ra được.

### 6.3 Trang admin: tab "Vấn đề"

- Trong `/admin/logs` (SCR-A-LOGS) thêm chế độ xem "Vấn đề" cạnh "Người dùng"; đăng ký state và hành động vào sổ đăng ký trước khi viết code.
- Mặc định: 7 ngày, mức cảnh báo và lỗi, mọi môi trường, **không** gồm lượt tự động (`automated = false`); lượt tự động xem bằng một bộ lọc riêng.
- Thứ tự: tái phát, mới, rồi theo số phiên. Số phiên là thước đo chính vì giới hạn lặp (6.4) làm số dòng thấp hơn thực tế; số dòng chỉ để tham khảo. Mỗi dòng: mức, mẫu lỗi đã chuẩn hoá, số phiên/người, sparkline 7 ngày, bản build, nhãn môi trường, trạng thái. Bấm vào thì mở danh sách dòng log của vấn đề (dùng lại danh sách log hiện có, lọc theo vân tay).
- Hành động: đánh dấu đã biết, đã sửa (kèm bản build), bỏ qua; gắn mã sổ lỗi.

### 6.4 Bớt nhiễu lúc ghi (client)

- **Giới hạn lặp trong phiên:** cùng một khoá (`logger` + `message` + dòng đầu `details`; khoá này chỉ dùng trên máy, không cần trùng vân tay của server) chỉ ghi 5 dòng đầu; sau đó ghi một dòng `info` ở lần thứ 10, 100, 1000 với `repeat=<n>` trong `context`, để server vẫn đếm được.
- **Lỗi vô hại đã biết hạ xuống `info`:** `ResizeObserver loop…`; `InvalidStateError` của view transition bị huỷ (trang ẩn, đổi cỡ khung nhìn). Danh sách nằm ở một file, có test.
- **Lỗi mạng khi thiết bị offline** (`navigator.onLine === false`): lỗi đồng bộ, `FunctionsFetchError`, `Failed to fetch` hạ xuống `info`.
- Không đụng hàng đợi PowerSync; chỉ đổi quyết định ghi hay không, ghi mức nào.

### 6.5 Lượt kiểm tự động dùng log làm tín hiệu

- `verify:screen`/`verify:site` đang bắt console error; mở rộng: dòng console mức `warning`/`error` có dạng log của app (`[<logger>] <message>`) làm dòng đo đỏ, trừ mẫu trong danh sách cho phép (file riêng, mỗi mẫu có lý do).
- Lượt đêm (`nightly.yml`) đã chạy `verify:site --loop yes`, nên tự hưởng luật mới.

### 6.6 Phiên trực hằng ngày

- Quy trình viết thành runbook `docs/runbooks/log-triage.md`: đọc `fc_admin_list_client_log_issues` cho 24 giờ qua; với vấn đề mới hoặc tái phát (bỏ lượt tự động trừ khi cùng lỗi lặp ở nhiều lượt): đọc vài dòng mẫu, tra `defect_log consult`/`search`, phân loại (lỗi app, nhiễu, môi trường), ghi sổ lỗi mục `OPEN` hoặc cập nhật mục có sẵn, đặt trạng thái vấn đề `acknowledged` kèm mã sổ lỗi; cuối cùng gửi báo cáo ngắn cho chủ dự án (thông báo đẩy).
- Scheduled task tạo phiên mới mỗi lần chạy, lúc 08:xx giờ Việt Nam, connector Supabase; prompt chỉ trỏ tới runbook. Phiên đọc dữ liệu bằng `execute_sql` gọi hàm nội bộ ở 6.2 và đặt trạng thái bằng câu `insert … on conflict` trên `client_log_issues` ghi trong runbook. Mục sổ lỗi commit lên nhánh `triage/<YYYY-MM-DD>` và đẩy lên; chủ dự án (hoặc phiên Lead) gộp. Không sửa code, không merge. Không có vấn đề mới thì không tạo nhánh, chỉ báo "không có gì mới".
- Tạo scheduled task cần chủ dự án xác nhận lúc làm WP đó.

### 6.7 Sửa các lỗi đã thấy (sau khi có công cụ)

- **Đo khởi động:** ghi một dòng `info` mỗi phiên với mốc thời gian (phiên auth sẵn, SQLite mở, `initialize_my_account` xong, câu trả lời quyền đầu tiên, PowerSync kết nối); đọc qua tab Vấn đề/SQL rồi mới quyết cách sửa (WP riêng sau khi có số đo).
- **Quyền dùng chung:** một request đang bay cho mỗi người, dùng chung giữa mọi `usePermission`/`useMyPermissions`/`useTeachingAccess` (kho cấp module + `useSyncExternalStore`, theo mẫu `shared/hooks/use-online-status.ts`).
- **`UNIQUE constraint failed: ps_data__exam_results.id`:** điều tra theo `systematic-debugging`, test tái hiện trước khi sửa.
- **`exam-media` không gọi được Edge Function:** xem lại sau khi có nhãn nguồn; còn ở production thì điều tra.

## 7. Để người làm quyết

- Cách chuẩn hoá chi tiết (regex) miễn qua các test ca ở 6.2.
- Tên khoá trong `context` và tên biến `window` của mã lượt chạy.
- Ngưỡng 5 dòng/phiên và các mốc 10/100/1000 có thể chỉnh khi đo thấy chưa hợp.
- Bố cục tab Vấn đề theo `DESIGN.md` và skill `ui`.
- Có thêm index biểu thức cho `context->>'env'` hay không: chỉ thêm khi `EXPLAIN` trên dữ liệu thật cho thấy cần.

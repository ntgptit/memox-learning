# Monitoring log thiết bị (M39): kế hoạch triển khai

> **Cho agent thực hiện:** làm bằng `superpowers:executing-plans` trong phiên (luật repo: không subagent nếu chủ dự án chưa đồng ý). Mỗi bước có ô `- [ ]`. WP và trạng thái ở mục M39 của [`wbs.md`](wbs.md).

**Mục tiêu:** biến `client_logs` thành công cụ phát hiện lỗi hằng ngày: biết nguồn của từng dòng, xem theo vấn đề, bớt nhiễu, lượt kiểm tự động đỏ khi app ghi cảnh báo, và một phiên trực mỗi sáng.

**Kiến trúc:** client thêm `env`, `automated`, `run` vào `context` và giới hạn lặp trước khi xếp hàng; server gom theo dấu vân tay bằng SQL lúc đọc (hướng A), bảng `client_log_issues` chỉ giữ trạng thái; trang `/admin/logs` thêm chế độ "Vấn đề"; script đo màn đỏ khi có log `warn`/`error`; scheduled task chạy runbook phân loại.

**Công nghệ:** React 19 + Vitest (web), PostgreSQL routine + `pnpm test:db`, script Node của `scripts/`, scheduled task của Claude.

**Thiết kế:** [`2026-12-18-device-log-monitoring.md`](2026-12-18-device-log-monitoring.md) (đọc cùng kế hoạch này).

## Ràng buộc chung

- Không comment trong `apps/web/src` (SC49); SQL client nằm trong file `.sql` nạp qua `defineStatement`.
- Routine: `supabase/schemas/public/functions/admin/<tên>.sql` + migration mới `supabase/migrations/<14 số>_<động từ>_<đối tượng>.sql`; không sửa migration đã áp; `security definer`, `set search_path to ''`, `comment on function` theo mẫu `fc_admin_list_client_logs.sql`.
- Quyền đọc và ghi trạng thái vấn đề: `fc_accounts_check_permission('logs.view')` (chưa có quyền `logs.manage`; quyết định trong kế hoạch, ghi audit cho mọi lần ghi). Sai quyền: SQLSTATE `42501`.
- `client_logs` không đồng bộ xuống: không đổi `powersync/sync-config.yaml`, `schema.ts`.
- Đăng ký màn, state, hành động vào `docs/screens/*.yaml` trước khi viết code giao diện (skill `screen-registry`).
- Ngưỡng: 5 dòng mỗi khoá mỗi phiên, rồi một dòng ở lần 10, 100, 1000 (`context.repeat`); xu hướng 7 ngày; giữ log 30 ngày (không đổi).
- Kiểm chứng trước commit: `typecheck`, `lint`, vitest cạnh file; một lần trước merge: `pnpm gate` (diff có `supabase/` thì vùng db chạy `test:db`).

## Trọng tâm review

1. Lỗi có id hay số đo trong chuỗi (`Study session <uuid> is already completed`, `timed out after 30000ms`) phải gộp một vấn đề; hai thông báo khác chữ không gộp.
2. Dòng cũ chưa có `env`/`automated` (trước 39.1) vẫn hiện: `env` suy từ `app_version` (`dev` → `local`, còn lại `production`), `automated` coi là `false`.
3. Giới hạn lặp không nuốt lỗi khác khoá, và đếm lại từ đầu ở phiên mới (tải lại trang).
4. Vấn đề đã `resolved` rồi xuất hiện lại sau `resolved_at` phải bật `is_regressed`, kể cả khi các dòng cũ đã bị xoá sau 30 ngày.
5. Lượt đo màn không đỏ vì log `info` hay vì mẫu trong danh sách cho phép; đỏ với `warn`/`error` của app.

---

### 39.1 Nguồn của mỗi dòng log

**File:** tạo `apps/web/src/infrastructure/logging/log-source.ts` + `.test.ts`; sửa `apps/web/vite.config.ts` (define `__APP_ENV__`), `apps/web/src/globals.d.ts`, `apps/web/src/infrastructure/logging/device-log.ts` (+ test).

**Giao diện:** `export type LogEnv = 'production' | 'preview' | 'local'`; `export type LogSource = Readonly<{ env: LogEnv; automated: boolean; run?: string }>`; `export function readLogSource(input: { buildEnv: string | undefined; webdriver: boolean; e2eBuild: boolean; run: unknown }): LogSource`. Biến cửa sổ của mã lượt chạy: `window.__STUDYBLOOM_LOG_RUN__` (chuỗi). `context` của mỗi dòng thêm `env`, `automated`, và `run` khi có.

- [ ] Test `log-source.test.ts`: `buildEnv 'production'` → `env 'production'`; `'preview'` → `'preview'`; `undefined` hoặc chuỗi lạ → `'local'`; `webdriver true` hoặc `e2eBuild true` → `automated true`; `run` chỉ giữ khi `automated` và là chuỗi dài 1–120, ngược lại bỏ.
- [ ] Test trong `device-log.test.ts`: `context` của dòng ghi có `env` và `automated`; với `navigator.webdriver = true` và `window.__STUDYBLOOM_LOG_RUN__ = 'verify-site:main:1'` thì có `run`.
- [ ] Chạy hai test, thấy đỏ.
- [ ] Viết `readLogSource`; `vite.config.ts` define `__APP_ENV__: JSON.stringify(process.env.VERCEL_ENV ?? 'local')`; `device-log.ts` tính nguồn một lần (lười, như `deviceKind`) và trải vào `context`.
- [ ] Test xanh; `typecheck`, `lint`; commit `feat(logging): tag device logs with build env and automated runs`.

### 39.2 Gom thành vấn đề trên server

**File:** tạo `supabase/migrations/<ts>_create_client_log_issues.sql` (bảng chỉ khai trong migration, như `client_logs` ở `20261120100600_create_admin_tables.sql`; `schemas/` chỉ giữ routine); routine ở `supabase/schemas/public/functions/admin/`: `fc_admin_get_client_log_fingerprint.sql`, `fc_admin_aggregate_client_log_issues.sql`, `fc_admin_list_client_log_issues.sql`, `fc_admin_set_client_log_issue_status.sql`; test `supabase/tests/sql/client-log-issues.test.sql`; dòng mới trong `docs/backend-migration/routine-mapping.csv` nếu test `rpc-names` đòi.

**Giao diện:**
- Bảng `public.client_log_issues(fingerprint text primary key, status text not null default 'open' check (status in ('open','acknowledged','resolved','ignored')), note text, defect_id text, resolved_at timestamptz, resolved_in_version text, updated_by uuid references auth.users on delete set null, updated_at timestamptz not null default now())`; RLS bật, không policy, thu quyền `anon`, `authenticated`.
- `fc_admin_get_client_log_fingerprint(p_logger text, p_message text, p_details text) returns table(fingerprint text, pattern text)`, `immutable`: `pattern = logger || ' · ' || norm(message) || ' · ' || norm(dòng đầu details)`, `norm` thay UUID → `<id>`, chuỗi hex ≥ 7 → `<hex>`, số → `<n>`, phần trong nháy đơn/kép → `<s>`; `fingerprint = md5(pattern)`.
- `fc_admin_aggregate_client_log_issues(p_from timestamptz, p_envs text[] default null, p_automated boolean default false, p_levels text[] default array['warn','error'])` returns `table(fingerprint text, pattern text, logger text, level text, sample_message text, sample_details text, lines bigint, sessions bigint, owners bigint, devices bigint, first_seen timestamptz, last_seen timestamptz, app_versions text[], envs text[], daily bigint[], is_new boolean, is_regressed boolean, status text, defect_id text, note text)`; thu quyền `authenticated` (chỉ `postgres` và hàm bọc). `env` của dòng = `context->>'env'`, thiếu thì suy từ `app_version`; `automated` thiếu = `false`; `p_automated null` = mọi dòng. `first_seen` tính trên mọi dòng còn giữ của vân tay; `daily` 7 phần tử, ngày cũ trước; `is_regressed` = `status 'resolved'` và `last_seen > resolved_at`. Thứ tự: `is_regressed desc, is_new desc, sessions desc, last_seen desc`.
- `fc_admin_list_client_log_issues(...)`: cùng tham số và cột, kiểm `logs.view`, gọi hàm gom.
- `fc_admin_set_client_log_issue_status(p_fingerprint text, p_status text, p_note text default null, p_defect_id text default null, p_resolved_in_version text default null) returns void`: kiểm `logs.view`; `p_status` ngoài danh sách → `22023`; upsert; `resolved` đặt `resolved_at = now()`, trạng thái khác xoá `resolved_at`; `fc_admin_write_audit('client_log_issue.set_status', 'client_log_issue', p_fingerprint, before, after)`.

- [ ] Viết `client-log-issues.test.sql` (mẫu `admin-client-logs.test.sql`), khẳng định: hai dòng `Study session <uuid khác nhau> is already completed` cùng vân tay; `sync connection failed` khác `sync failed while connected`; dòng cũ `app_version 'dev'` không có `env` đếm vào `local`, dòng `{"automated":true}` bị loại khi `p_automated false`; `daily` dài 7; `is_new` đúng theo `p_from`; đặt `resolved` rồi chèn dòng mới → `is_regressed`; người không có `logs.view` gọi `list`/`set` → `42501`; `authenticated` gọi thẳng hàm gom → `42501`; trạng thái lạ → `22023`; có dòng audit.
- [ ] `pnpm test:db` thấy đỏ (hàm chưa có).
- [ ] Viết bảng, bốn routine và migration (migration chép nguyên văn file `schemas/`).
- [ ] `pnpm test:db` xanh; commit `feat(db): group device logs into issues with a status table`.

### 39.3 Chế độ "Vấn đề" ở `/admin/logs`

**File:** đăng ký trước: `docs/screens/*.yaml` (state và hành động mới của `SCR-A-LOGS`: xem theo vấn đề, lọc nguồn, đặt trạng thái), `docs/screens/route-samples.yaml` (mẫu đo), fixture admin của e2e build trả RPC mới; rồi `apps/web/src/features/admin/data/client-log-issues.ts` (+ test, Zod), `domain/client-log-issue-filter.ts` (+ test), `hooks/use-client-log-issues.ts`, `ui/log-issues-view.tsx`, `ui/log-issue-status-dialog.tsx`, sửa `screens/logs-screen.tsx` và route `routes/_admin/admin/logs.tsx` (search param `view=issues`); chuỗi ở `l10n/messages/admin-system.ts` (`vi`, `en`, `ko`).

**Giao diện:** `listClientLogIssues(client, filter: { from: string; envs: LogEnv[] | null; automated: boolean | null; levels: ('warn'|'error'|'info')[] }): Promise<ClientLogIssue[]>`; `setClientLogIssueStatus(client, input: { fingerprint: string; status: IssueStatus; note?: string; defectId?: string; resolvedInVersion?: string }): Promise<void>`. Bấm một vấn đề mở danh sách log hiện có lọc theo vân tay: thêm tham số `p_fingerprint text default null` vào `fc_admin_list_client_logs` bằng migration mới (giữ chữ ký cũ chạy được) và test SQL đi kèm.

- [ ] Đăng ký sổ màn (`ui_inventory validate` xanh).
- [ ] Test đỏ: `client-log-issues.test.ts` (parse đúng hàng của RPC, gửi đúng tên tham số), `client-log-issue-filter.test.ts` (mặc định 7 ngày, `automated false`, `warn`+`error`), `logs-screen.test.tsx` (chuyển sang "Vấn đề" hiện danh sách; vấn đề tái phát đứng đầu; hộp thoại đặt trạng thái gọi RPC).
- [ ] Viết code theo skill `ui` và `DESIGN.md` (điều khiển từ `components/ui`).
- [ ] Test xanh; `pnpm verify:site --route /admin/logs --final yes`; commit `feat(admin): issues view of device logs`.

### 39.4 Bớt nhiễu lúc ghi

**File:** tạo `apps/web/src/shared/logging/log-noise.ts` + `.test.ts`; sửa `apps/web/src/infrastructure/logging/device-log.ts` (+ test).

**Giao diện:** `export function quietLevel(record: LogRecord, online: boolean): LogLevel` (hạ `warn`/`error` xuống `info` cho mẫu vô hại và lỗi mạng khi offline); `export function createRepeatGate(): (key: string) => { write: boolean; repeat?: number }` (ghi lần 1–5, rồi lần 10, 100, 1000… kèm `repeat`). Khoá = `logger + message + dòng đầu details`.

- [ ] Test đỏ: `quietLevel` hạ `ResizeObserver loop completed with undelivered notifications.`, `ResizeObserver loop limit exceeded`, `InvalidStateError: Transition was aborted…` xuống `info`, giữ `TypeError: Cannot read properties of undefined`; khi `online false` hạ `TypeError: Failed to fetch`, `FunctionsFetchError…`, `sync failed while connected`, giữ nguyên khi `online true`. `createRepeatGate`: 12 lần cùng khoá → ghi ở 1–5 và 10 (`repeat 10`); khoá khác không bị ảnh hưởng; gate mới (phiên mới) đếm lại. `device-log.test.ts`: 12 lỗi giống nhau → 6 dòng, dòng cuối có `context.repeat = 10`.
- [ ] Viết code; sink áp `quietLevel` trước, rồi gate (gate chỉ áp cho `warn`/`error`).
- [ ] Test xanh; commit `feat(logging): cap repeated device logs and quiet known noise`.

### 39.5 Lượt kiểm tự động dùng log

**File:** sửa `scripts/verify-screen.mjs` (chỗ `page.on('console'…)` quanh dòng 692–701 và `addInitScript` khi mở trang), `scripts/verify-site.mjs`; tạo `scripts/verify-screen-app-logs.mjs` + `.test.mjs`, `scripts/app-log-allow.mjs` (danh sách cho phép, mỗi mục `{ pattern, reason }`); cập nhật `docs/runbooks/verify-screen.md`.

**Giao diện:** `export function appLogFailures(messages: { type: string; text: string }[], allow: { pattern: RegExp; reason: string }[]): string[]` trả các dòng `[<logger>] <message>` mức `warning`/`error` không khớp mẫu cho phép. Mỗi trang mở với `window.__STUDYBLOOM_LOG_RUN__ = '<script>:<nhánh git>:<epoch ms>'`.

- [ ] Test đỏ `verify-screen-app-logs.test.mjs`: `warning` `[exam-read] reading the result failed` → một lỗi; `info`/`log` → không; mẫu trong danh sách cho phép → không; dòng console không có dạng `[logger]` → không (console error đã có cột riêng).
- [ ] Viết code; thêm cột `app-log` vào bảng kết quả và điều kiện đỏ của dòng đo.
- [ ] `pnpm test:scripts` xanh; chạy `pnpm verify:site --route /study --final yes` để thấy cột mới; mẫu nào đỏ thật thì ghi sổ lỗi, chỉ cho vào danh sách cho phép khi có lý do; commit `feat(verify): fail screens that log app warnings`.

### 39.6 Phiên trực hằng ngày

**File:** tạo `docs/runbooks/log-triage.md`; cập nhật `docs/runbooks/client-logging.md` (nguồn log, vấn đề, liên kết runbook).

- [ ] Runbook: câu `select * from public.fc_admin_aggregate_client_log_issues(now() - interval '1 day', null, false)` qua `execute_sql`; chọn `is_new or is_regressed`; với mỗi vấn đề: đọc 3 dòng mẫu, `defect_log consult/search`, phân loại; ghi sổ lỗi `OPEN` (hoặc cập nhật mục có sẵn); câu `insert … on conflict` đặt `acknowledged` kèm `defect_id`; lượt tự động chỉ xét khi cùng vân tay ở ≥ 3 lượt (`run` khác nhau); commit lên `triage/<YYYY-MM-DD>` và đẩy; báo cáo (số vấn đề mới, tái phát, mã sổ lỗi). Không có gì mới: không tạo nhánh, báo "không có gì mới".
- [ ] Chạy tay runbook một lần trên dữ liệu thật trong phiên này, sửa runbook theo chỗ vướng.
- [ ] Hỏi chủ dự án xác nhận rồi tạo scheduled task (phiên mới mỗi lần, connector Supabase, giờ Việt Nam 08:xx theo luật chọn phút của công cụ, thông báo đẩy); prompt: "Làm theo docs/runbooks/log-triage.md trên nhánh main của ntgptit/study-bloom".
- [ ] Commit `docs(runbooks): daily device-log triage`.

### 39.7 Đo khởi động

**File:** sửa `apps/web/src/infrastructure/powersync/sync-lifecycle.ts` (+ test) và chỗ nạp quyền đầu tiên; tạo `apps/web/src/shared/logging/startup-marks.ts` + `.test.ts`.

**Giao diện:** `export function markStartup(name: 'auth-ready' | 'database-open' | 'account-initialized' | 'permissions-answered' | 'sync-connected'): void`; `export function reportStartup(log: Logger): void` ghi một dòng `info` `startup marks` một lần mỗi phiên, `details` mỗi dòng `<mốc> <ms từ lúc mở trang>`, khi đủ mốc hoặc sau 30 s.

- [ ] Test đỏ: ghi đúng một lần; thiếu mốc sau 30 s vẫn ghi, mốc thiếu là `-`; thời gian lấy từ `performance.now()`.
- [ ] Viết code, gắn mốc ở các chỗ trên.
- [ ] Test xanh; commit. Sau khi deploy và có ≥ 20 phiên, đọc số đo và mở WP sửa theo mốc chậm nhất (ghi vào M39).

### 39.8 Một request quyền dùng chung

**File:** tạo `apps/web/src/features/auth/data/my-permissions-store.ts` + `.test.ts`; sửa `use-my-permissions.ts`, `features/classes/hooks/use-teaching-access.ts` (+ test).

**Giao diện:** `export function readSharedPermissions(client, userId): Promise<readonly string[]>` trả cùng một promise cho mọi lời gọi đến khi nó xong; `invalidateSharedPermissions(userId)` khi đăng xuất. Tương tự `readSharedCapabilities`.

- [ ] Test đỏ: 10 hook `usePermission` cùng lúc gọi RPC một lần; đổi người dùng thì gọi lại; lỗi không bị giữ (lần sau gọi lại).
- [ ] Viết code; giữ hành vi `followRequest` và hint.
- [ ] Test xanh; commit `perf(auth): share one permission request across hooks`.

### 39.9 `UNIQUE constraint failed: ps_data__exam_results.id`

- [ ] Theo `systematic-debugging`: tìm đường ghi `exam_results` cục bộ (`features/exams/data`), tái hiện bằng test trước khi sửa; ghi sổ lỗi cùng bản sửa.

### 39.10 `exam-media` không gọi được Edge Function

- [ ] Sau 39.1–39.3 đã chạy 3 ngày: đọc vấn đề của `exam-media` theo `env`. Còn ở `production` thì điều tra theo `systematic-debugging`; chỉ còn ở `local` thì đóng là môi trường dev (Edge Function không chạy local), ghi sổ lỗi `NOT_A_BUG`.

## Lệch so với kế hoạch khi làm (2026-12-18)

- 39.3: màn Vấn đề là route riêng `/admin/logs/issues` (SCR-A-LOG-ISSUES), có liên kết từ `/admin/logs`, thay vì `view=issues` trên cùng màn: hai bảng khác cột, khác bộ lọc, gộp làm màn cũ vượt cỡ file. Chưa làm lọc log theo vân tay (`p_fingerprint`).
- 39.2: hàm gom `fc_admin_aggregate_client_log_issues` thu quyền khỏi mọi role; chỉ RPC đọc (có kiểm `logs.view`) gọi nó.
- 39.6, 39.7, 39.10 còn phần cần dữ liệu production (sau khi áp migration và deploy).

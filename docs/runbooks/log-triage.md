# Phân loại log thiết bị hằng ngày

Một phiên agent mỗi sáng đọc log thiết bị của 24 giờ qua, chọn các vấn đề mới hoặc tái phát, ghi sổ lỗi cho chúng và đặt trạng thái trên server. Thiết kế: [`docs/plans/2026-12-18-device-log-monitoring.md`](../plans/2026-12-18-device-log-monitoring.md). Nguồn log và giới hạn: [`client-logging.md`](client-logging.md). Người xem bằng mắt dùng trang `/admin/logs/issues` (SCR-A-LOG-ISSUES), cùng dữ liệu.

## Vấn đề là gì

Mỗi dòng `warn`/`error` của `client_logs` có một **vân tay**: `logger · message · dòng đầu details`, trong đó UUID → `<id>`, chuỗi hex có chữ số dài từ 7 ký tự → `<hex>`, số → `<n>`, phần trong nháy → `<s>` (`fc_admin_get_client_log_fingerprint`). Các dòng cùng vân tay là một vấn đề. Trạng thái của vấn đề nằm ở `client_log_issues` (`open` mặc định, `acknowledged`, `resolved`, `ignored`), đổi qua `fc_admin_set_client_log_issue_status` (có audit) hoặc trang admin.

- **Mới** (`is_new`): dòng đầu tiên còn giữ của vân tay rơi vào khoảng đang xem.
- **Tái phát** (`is_regressed`): vấn đề `resolved` có dòng nhận sau `resolved_at`.
- **Nguồn**: `context.env` (`production`, `preview`, `local`; dòng cũ không có thì suy từ `app_version`: `dev` là `local`, còn lại `production`) và `context.automated` (Playwright, `navigator.webdriver`, hoặc bản build e2e). Lượt kiểm tự động mang `context.run` (`<script>:<nhánh>:<epoch ms>`).

## Các bước

1. Đọc vấn đề của người dùng thật trong 24 giờ, qua MCP Supabase `execute_sql` (chạy với quyền `postgres`, nên gọi thẳng hàm gom):

   ```sql
   select fingerprint, logger, level, sample_message, split_part(coalesce(sample_details, ''), E'\n', 1) as detail,
     lines, sessions, owners, devices, first_seen, last_seen, app_versions, envs, daily, is_new, is_regressed, status, defect_id
   from public.fc_admin_aggregate_client_log_issues(now() - interval '1 day', null, false)
   where is_new or is_regressed or (status = 'open' and sessions >= 3);
   ```

   Rồi lượt tự động, chỉ xét vấn đề có ở ít nhất 3 lượt khác nhau (một lượt lỗi một lần thường là dữ liệu thử):

   ```sql
   with issues as (select * from public.fc_admin_aggregate_client_log_issues(now() - interval '1 day', null, true))
   select i.fingerprint, i.logger, i.sample_message, i.lines, count(distinct l.context ->> 'run') as runs
   from issues i
   join public.client_logs l on l.received_at >= now() - interval '1 day' and l.context ->> 'automated' = 'true'
   cross join lateral public.fc_admin_get_client_log_fingerprint(l.logger, l.message, l.details) f
   where f.fingerprint = i.fingerprint and (i.is_new or i.is_regressed or i.status = 'open')
   group by 1, 2, 3, 4
   having count(distinct l.context ->> 'run') >= 3;
   ```

2. Không có dòng nào: báo "không có gì mới", không tạo nhánh, dừng.
3. Với mỗi vấn đề, đọc 3 dòng mẫu (không chép `owner_id`, e-mail hay nội dung thẻ vào báo cáo):

   ```sql
   select l.received_at, l.app_version, l.context ->> 'path' as path, l.context ->> 'env' as env, l.message, l.details
   from public.client_logs l
   cross join lateral public.fc_admin_get_client_log_fingerprint(l.logger, l.message, l.details) f
   where f.fingerprint = '<fingerprint>' and l.received_at >= now() - interval '7 days'
   order by l.received_at desc limit 3;
   ```

4. Tra sổ lỗi: `PYTHONPATH=tools/defect-log python3 -m defect_log search "<logger hoặc message>"` và `consult <file của logger>` (tìm logger bằng `rg -n "createLogger\('<logger>'\)" apps/web/src`).
   - Đã có mục `OPEN` cho nó: thêm bằng chứng mới vào `detection` của mục đó, không tạo mục thứ hai.
   - Đã có mục `FIXED` mà vấn đề tái phát: tạo mục mới `OPEN`, `similar` trỏ về mục cũ, nêu bản đã sửa và bản còn lỗi.
   - Chưa có: `new <slug>`, điền `OPEN`, `found_by: agent`, `symptom` và `detection` gồm vân tay, số phiên, số máy, phiên bản, `daily`, 1–3 dòng mẫu đã bỏ thông tin cá nhân.
   - Nhiễu đã biết (mạng chập chờn, tiện ích trình duyệt): không ghi sổ, đặt `ignored` kèm `note` lý do; nếu đáng hạ mức ngay trên máy thì ghi việc thêm mẫu vào `apps/web/src/shared/logging/log-noise.ts`.
5. `check --generated`, `generate`; commit lên nhánh `triage/<YYYY-MM-DD>` và đẩy (không merge, không mở PR nếu chủ dự án chưa yêu cầu).
6. Đặt trạng thái cho từng vấn đề đã xét (cùng câu mà RPC chạy; `execute_sql` không có `auth.uid()`, nên ghi thẳng và audit bằng tay):

   ```sql
   insert into public.client_log_issues (fingerprint, status, defect_id, note, updated_at)
   values ('<fingerprint>', 'acknowledged', '<mã sổ lỗi>', 'triage <YYYY-MM-DD>', now())
   on conflict (fingerprint) do update set status = excluded.status, defect_id = excluded.defect_id, note = excluded.note, resolved_at = null, updated_at = now();
   insert into public.admin_audit_logs (actor_id, action, target_type, target_id, after, reason)
   values (null, 'client_log_issue.set_status', 'client_log_issue', '<fingerprint>', jsonb_build_object('status', 'acknowledged', 'defect_id', '<mã sổ lỗi>'), 'daily log triage');
   ```

   Khi một bản sửa đã lên production, phiên sửa (hoặc chủ dự án trên trang admin) đặt `resolved` kèm phiên bản; dòng mới sau đó làm vấn đề hiện lại là tái phát.
7. Báo cáo: số vấn đề mới, tái phát, đã bỏ qua; mỗi vấn đề một dòng `logger · mẫu · số phiên · mã sổ lỗi`; nhánh đã đẩy.

## Lịch

Phiên chạy theo scheduled task của chủ dự án (phiên mới mỗi lần, có connector Supabase), lời nhắc: "Làm theo docs/runbooks/log-triage.md trên nhánh main của ntgptit/memox-learning". Chỉ chủ dự án tạo, sửa hay tắt task này.

# P5: mô hình quyền — kế hoạch thực hiện

> **Thực thi:** inline (superpowers:executing-plans), tuần tự, không subagent. Lead duyệt thiết kế 2026-12-12; Q1–Q7 tạm theo đề xuất (chỉ ảnh hưởng 5c).
>
> **Trạng thái 2026-12-12:** 5a-1 và 5a-2 xong trên `p5/permissions` (một PR cho 5a). Khác plan (Agent chọn): ma trận dò mọi hàm `public` tự động (không đọc danh sách cố định), ghi SQLSTATE chính xác; `PERMISSION_MATRIX=record-new` thêm ô cho routine mới khi gộp `main`; probe và ảnh chụp ở `supabase/tests/sql/support/`; Edge Function `media`, `admin-users` không đổi vì vẫn gọi cùng tên hàm SQL (`fc_media_assert_media_actor`, `fc_accounts_check_admin_invite`), nay các hàm đó hỏi quyền theo actor; `rpc-signatures.json` thêm tên mới ở 5b khi client gọi.

**Goal:** Mọi cổng quyền trên server kiểm một quyền theo thao tác; vai trò hệ thống giữ đúng hành vi hôm nay; super admin tạo vai trò tuỳ chỉnh từ các quyền có sẵn.

**Architecture:** Hai bảng `permissions`, `role_permissions` (seed khoá cứng cho 4 vai trò hệ thống), hàm `fc_accounts_check_permission` và bản actor; 5a đổi cổng từng routine theo phụ lục, chứng minh bằng ma trận dò quyền so với ảnh chụp sinh trên code cũ; 5b đổi client sang danh sách quyền; 5c thêm vai trò tuỳ chỉnh.

**Spec:** [`2026-12-12-admin-permissions-design.md`](2026-12-12-admin-permissions-design.md), phụ lục [`2026-12-12-admin-permissions-inventory.md`](2026-12-12-admin-permissions-inventory.md).

## Global Constraints

- Migration chỉ thêm; routine một file ở `supabase/schemas/`; tên `fc_accounts_*`; `rpc-signatures.json` thêm tên mới, không đụng `routine-mapping.csv`.
- Hàm kiểm cũ giữ tên, chữ ký và ruột (v1).
- Không đổi PowerSync. Không áp production (chủ dự án áp theo thứ tự 5a-1 → 5a-2 → 5c).
- Ma trận sau 5a trùng ảnh chụp từng ô; bộ test SQL hiện có xanh không sửa câu khẳng định.
- Không comment trong `apps/web/src`; giao diện theo `DESIGN.md`, skill `ui`. e2e đang tắt.

## Review Focus

1. Routine chỉ cấp cho `service_role` (actor tường minh: `fc_media_assert_media_actor`, `fc_accounts_check_admin_invite`…): gọi dưới `authenticated` luôn bị `42501` do thiếu quyền EXECUTE, nên phép dò phải chạy chúng dưới `service_role` với từng actor.
2. Routine báo lỗi dữ liệu trước quyền (`assert_exam_writable`: `22023` cho editor, `42501` cho người khác): ảnh chụp giữ khác biệt đó.
3. Tài khoản đã vô hiệu hoá còn `admin`: hôm nay cổng không xét vô hiệu hoá; 5a giữ nguyên (không âm thầm siết).
4. `super_admin` luôn kèm `admin` (trigger): seed vẫn cấp đủ cho `super_admin` để không phụ thuộc trigger.
5. Policy `realtime.messages`: dò bằng `select` kênh hỗ trợ dưới từng tài khoản.

---

### PR 5a-1 (không đổi hành vi)
1. **Ảnh chụp trước:** viết `supabase/tests/sql/permission-matrix.test.sql` ở chế độ "ghi" (một biến `t.mode`) và `fixtures/permission-routines.txt` (mọi routine của phụ lục + policy); chạy trên `main`, lưu `fixtures/permission-matrix.expected`; commit riêng ("ảnh chụp trên code cũ").
2. Chuyển test sang chế độ "so": đọc ảnh chụp, so từng ô. Xanh trên code cũ.
3. TDD: test seed `role_permissions` = bảng §5 (đỏ) → migration tạo bảng, seed, RLS, quyền (xanh).
4. TDD: test `fc_accounts_check_permission`, `assert_permission`, `check_actor_permission`, `list_my_permissions` cho 7 tài khoản (đỏ) → hàm (xanh).
5. `scripts/check-permission-gates.mjs` + test ở chế độ báo (in danh sách, không đỏ).
6. `pnpm test:db`, `pnpm test:scripts`, gate; báo Lead.

### PR 5a-2 (không đổi hành vi)
1. Mỗi miền một migration + file `schemas/`: thay cổng theo cột "quyền mới" của phụ lục (accounts, admin, ads, content, exams, media, organizations, questions, stories, support, wallet, và reference nếu P3 đã gộp). Sau mỗi miền: ma trận phải trùng ảnh chụp.
2. Policy: một migration `alter policy` cho 5 policy.
3. Edge Function `media`, `admin-users`: gọi bản actor; test vitest của function cập nhật tên RPC.
4. Bật guard tĩnh ở chế độ đỏ; `rpc-names.test.ts` theo số routine mới.
5. Đo `explain analyze` một RPC nóng trước/sau; gate; báo Lead.

### PR 5b (client, không đổi hành vi)
> **Trạng thái 2026-12-12:** xong trên `p5/client-permissions`. Agent chọn: trang Danh mục trong menu dùng `catalogue.manage` (không phải `catalogue.view`) để editor vẫn không thấy, như trước; liên kết "Site quản trị" ở site học dùng `dashboard.view` (như trước chỉ admin, super admin thấy; editor vẫn vào bằng địa chỉ); bảng quyền trang Vai trò liệt kê 28 quyền (thay 9 nhóm cũ) đọc cùng lượt với danh sách vai trò.
1. Sổ màn hình: không thêm màn; sửa `ACT-A-SHELL-NAV` (lọc theo quyền).
2. `features/auth`: `useMyPermissions`, `usePermission` (đọc `fc_accounts_list_my_permissions`, bản nhớ như `useMyRoles`).
3. `admin-nav.ts`: `AdminNavPage.permission` thay `roles`; test: mỗi vai trò hệ thống thấy đúng danh sách trang hôm nay.
4. Đổi 5 chỗ `useIsAdmin`, 2 chỗ `useIsSuperAdmin` sang quyền của màn; `role-permissions.ts` đọc từ DB.
5. Unit test; `verify:site --site admin --final yes`; gate; báo Lead.

### PR 5c (vai trò tuỳ chỉnh)
1. Luật trước: `admin-platform.md` ADM-ROLE-07.. (theo câu trả lời Q1–Q7); sổ màn hình (hộp tạo/sửa vai trò, chọn quyền, xoá vai trò).
2. TDD SQL: `fc_accounts_save_role`, `fc_accounts_set_role_permissions`, `fc_accounts_delete_role`, `fc_accounts_grant_role` mở cho vai trò tuỳ chỉnh với luật §6.3 (super only, không trao quyền mình không có, không tự gán, không xoá vai trò đang có người giữ, audit).
3. Giao diện trang Vai trò và quyền; chi tiết người dùng gán vai trò tuỳ chỉnh.
4. verify:site; gate; báo Lead.

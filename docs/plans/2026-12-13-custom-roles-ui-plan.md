# 5c-2: giao diện vai trò tuỳ chỉnh, kế hoạch

> Thực hiện bằng `superpowers:executing-plans` (làm trong phiên, CLAUDE.md mục "Subagent và agent team"). Bước dùng ô `- [ ]`.

**Mục tiêu:** người có `roles.manage` tạo, sửa, xoá, gán vai trò tuỳ chỉnh trên site quản trị; giao diện chỉ mời làm điều server cho phép.

**Kiến trúc:** luật "giữ mọi quyền quản trị" viết một lần thành hàm thuần ở `features/accounts/domain/role-cover.ts`, dùng cho trang Vai trò, form và trang người dùng; dữ liệu lấy từ `listRoles` (đã có, kèm bộ quyền) và `useMyPermissions`. Form ở hai route riêng.

**Công nghệ:** React 19, TanStack Router, shadcn (`components/ui`), Vitest + Testing Library.

**Đặc tả:** [`2026-12-12-admin-permissions-design.md`](2026-12-12-admin-permissions-design.md) §13 (luật server), §14 (giao diện).

## Ràng buộc chung
- "Quyền quản trị" = mọi quyền trừ `teach.personal`.
- Tên 1–64 ký tự sau khi bỏ khoảng trắng hai đầu; mô tả ≤ 500; ít nhất một quyền.
- RPC: `fc_accounts_save_role(p_code, p_name, p_description, p_permissions) → text`, `fc_accounts_delete_role(p_code) → integer`; lỗi `23505` tên trùng, `42501` thiếu quyền, `23514`/`22023` luật.
- Không comment trong `apps/web/src`; chuỗi qua `useT()` (vi và en); điều khiển từ `components/ui`; xoá luôn qua `ConfirmDialog`.
- e2e đang tắt.

## Điểm soát (Review Focus)
1. Danh sách vai trò hay quyền của tôi chưa tải xong: không nút nào bật sai, thẻ quyền hiện khung tải (Task 3, test "while roles load").
2. Vai trò tuỳ chỉnh trùng tên khác hoa thường: lỗi `23505` hiện ở ô tên, form giữ nguyên dữ liệu (Task 4).
3. Mở `/admin/roles/<mã hệ thống>/edit` hoặc mã không tồn tại: thông báo, không có form (Task 4).
4. Tài khoản giữ vai trò tuỳ chỉnh có quyền người xem không có: mọi thao tác tài khoản tắt kèm lý do (Task 5).
5. Xoá vai trò đang chọn: trang quay về vai trò mặc định, không đứng ở mã đã xoá (Task 3).

---

### Task 1: luật bao phủ và form (domain)

**Files:** tạo `apps/web/src/features/accounts/domain/role-cover.ts`, `role-cover.test.ts`, `role-form.ts`, `role-form.test.ts`.

**Produces:**
- `isAdminPermission(code: string): boolean`
- `coversPermissions(mine: readonly string[], permissions: readonly string[]): boolean` (mọi quyền quản trị trong `permissions` có trong `mine`)
- `coversAccount(mine: readonly string[], roles: readonly string[], permissionsOf: (role: string) => readonly string[]): boolean`
- `assignablePermissions(mine: readonly string[]): { module: string; permissions: PermissionCode[] }[]` (thứ tự `PERMISSION_CODES`, bỏ `teach.personal`, bỏ quyền không giữ, bỏ nhóm rỗng)
- `RoleDraft { name: string; description: string; permissions: readonly string[] }`; `validateRoleDraft(draft): { name?: 'required' | 'tooLong'; description?: 'tooLong'; permissions?: 'required' }`

- [ ] Test: `coversPermissions(['users.view'], ['users.view', 'teach.personal'])` true; `coversPermissions(['users.view'], ['premium.grant'])` false; `coversAccount` false khi một vai trò có quyền thiếu; `assignablePermissions(['users.view','teach.personal','taxonomy.manage'])` là `[{module:'users',…['users.view']},{module:'taxonomy',…}]` theo thứ tự `PERMISSION_CODES`; `validateRoleDraft` với tên `'  '`, 65 ký tự, mô tả 501, bộ quyền rỗng.
- [ ] Chạy `pnpm --filter @memox/web exec vitest run src/features/accounts/domain/role-cover.test.ts src/features/accounts/domain/role-form.test.ts`: FAIL (chưa có module).
- [ ] Viết hai file; chạy lại: PASS. Commit.

### Task 2: data

**Files:** sửa `features/accounts/data/role-admin.ts`, `role-admin.test.ts`; `docs/backend-migration/rpc-signatures.json` (+2 routine, `count` 403), `src/infrastructure/supabase/rpc-names.test.ts` (401 → 403).

**Produces:** `saveRole(client, code: string | null, draft: RoleDraft): Promise<string>`; `deleteRole(client, code: string): Promise<number>`.

- [ ] Test: `saveRole` gọi `fc_accounts_save_role` với `{p_code, p_name, p_description, p_permissions}` và trả mã; ném lỗi của RPC; `deleteRole` gọi `fc_accounts_delete_role` và trả số. FAIL → viết → PASS; `rpc-names.test.ts` PASS. Commit.

### Task 3: trang Vai trò

**Files:** sửa `screens/roles-screen.tsx`, `ui/roles-view.tsx`, `screens/roles-screen.test.tsx`, `l10n/messages/admin-system.ts`; sổ lỗi `docs/defects/2026-12-13-roles-permissions-card-empty-while-loading.yaml`.

**Consumes:** Task 1 `coversPermissions`; Task 2 `deleteRole`.

- [ ] Test (RED): khi `listRoles` chưa xong, thẻ quyền không có chữ "Chưa có quyền nào được liệt kê" mà có trạng thái tải; có `roles.manage` thì có nút "Tạo vai trò" (link `/admin/roles/new`); vai trò tuỳ chỉnh được chọn và bao phủ thì có "Sửa" (link `/admin/roles/$code/edit`) và "Xoá"; không bao phủ thì không có hai nút mà có ghi chú; hộp gán vai trò không liệt kê vai trò không bao phủ, nút "Thu hồi" của vai trò đó tắt; xoá: hộp xác nhận nêu số người giữ, xác nhận gọi `deleteRole`, chọn lại vai trò mặc định.
- [ ] Viết; PASS; ghi sổ lỗi (`new`, `check --generated`, `generate`). Commit.

### Task 4: form vai trò

**Files:** tạo `routes/_admin/admin/roles.new.tsx`, `roles.$code.edit.tsx`, `features/accounts/screens/role-form-screen.tsx` (+ `.test.tsx`), `features/accounts/ui/role-form-view.tsx`; sửa i18n.

**Consumes:** Task 1 `assignablePermissions`, `validateRoleDraft`, `coversPermissions`; Task 2 `saveRole`.

**Produces:** `RoleFormScreen({ code }: { code: string | null })`.

- [ ] Test (RED): tạo: điền tên, chọn quyền, Lưu → `saveRole(null, …)` rồi điều hướng `/admin/roles?role=<mã>`; tên rỗng báo ở ô tên, không gọi RPC; `23505` báo ở ô tên; sửa vai trò tuỳ chỉnh: form điền sẵn; mã hệ thống / mã lạ / vai trò không bao phủ / không có `roles.manage`: thông báo và link về trang Vai trò, không có nút Lưu.
- [ ] Viết; `VITE_E2E=1 vite build` sinh route tree; PASS. Commit.

### Task 5: trang người dùng

**Files:** sửa `domain/user-filter.ts` (+test: `whyNotManageable` nhận tham số `covered: boolean`, trả `'stronger'`), `screens/user-detail-screen.tsx`, `ui/user-detail-view.tsx`, `ui/users-view.tsx` (`AccountRoles` nhận `names?: ReadonlyMap<string, string>`), `screens/users-screen.tsx`, test các màn, i18n.

- [ ] Test (RED): tài khoản giữ vai trò có quyền người xem thiếu → mọi thao tác tắt với lý do "stronger"; mục Vai trò liệt kê vai trò tuỳ chỉnh theo tên, nút của vai trò không bao phủ tắt kèm lý do; chip hiện tên vai trò thay cho `custom_…`.
- [ ] Viết; PASS. Commit.

### Task 6: sổ màn hình, fixture, đo, tài liệu

- [ ] `docs/screens/screens.yaml`: màn `SCR-A-ROLE-FORM` (hai route), hành động mới trên `SCR-A-ROLES`, `SCR-A-USER`; `route-samples.yaml` mẫu hai route; `scripts/admin-rpc-fixture.mjs`: một vai trò tuỳ chỉnh mẫu, `fc_accounts_save_role`, `fc_accounts_delete_role`; `ui_inventory validate` và `routes --check` sạch.
- [ ] `pnpm verify:site --route /admin/roles --final yes`, hai route form, `/admin/users/$userId`; mở ảnh 360/1440.
- [ ] Cập nhật `docs/plans/admin-wbs.md`, ADM-ROLE-07 (giao diện), `docs/plans/wbs.md` nếu P5 đổi trạng thái.
- [ ] `pnpm gate --base origin/main`; commit, push, PR, hỏi merge (RPC đã có trên production).

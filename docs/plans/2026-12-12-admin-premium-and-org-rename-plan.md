# P2: đổi tên trung tâm, xoá gói Premium, cấp và thu hồi Premium — kế hoạch thực hiện

> Thực thi inline bằng `superpowers:executing-plans` trong một phiên (Lead giao, 2026-12-12). Đã xong mọi bước; gộp `main` qua PR #789 (daef7d82), việc sau review ở nhánh `p2/follow-ups`.

**Goal:** Đưa ba việc admin đang làm bằng SQL (đổi tên trung tâm, xoá gói Premium chưa có lượt mua, cấp/thu hồi Premium) lên site quản trị, có kiểm quyền ở server và lịch sử thao tác.

**Architecture:** Bốn RPC `security definer` mới (miền `organizations`, `wallet`) theo mẫu `fc_wallet_adjust_coins` / `fc_organizations_set_org_status`; một bảng sổ chỉ-ghi-thêm `premium_adjustments` cho idempotent theo `request_id`. Phía web thêm hàm gọi RPC ở `data/`, kiểm hợp lệ ở `domain/`, hộp thoại ở `ui/`, nối ở `screens/` của `features/organizations` và `features/wallet`.

**Tech Stack:** PostgreSQL (plpgsql, test SQL thuần qua `pnpm test:db`), React 19 + shadcn (`components/ui`), Vitest.

**Spec:** [`2026-12-12-admin-premium-and-org-rename-design.md`](2026-12-12-admin-premium-and-org-rename-design.md) (§5 là đặc tả); ràng buộc chung: [`2026-12-12-admin-catalogue-roadmap.md`](2026-12-12-admin-catalogue-roadmap.md) §5.

## Global Constraints

- Migration chỉ thêm, sau migration mới nhất của `main` (đổi từ 160000… sang 190000… khi gộp PR #788, vì main đã dùng 20261212160000–180000); một mối quan tâm mỗi file; định nghĩa routine ở `supabase/schemas/public/functions/<miền>/<tên>.sql` giống hệt thân trong migration, có `comment on function` đủ 7 khoá.
- Mỗi RPC ghi: kiểm quyền ở đầu, `fc_admin_write_audit` trong cùng transaction (ADM-AUD-03).
- Bảng mới: RLS bật, không policy, `revoke all ... from public, anon, authenticated`; không đồng bộ xuống máy (không đụng `sync-config.yaml`, `schema.ts`).
- Tên trung tâm 1–120 ký tự sau `btrim`; lý do 1–300; `request_id` 1–100; số ngày cấp 1–3650.
- Mã lỗi: quyền `42501`; dữ liệu sai `22023`; không tồn tại tài khoản `23503`; gói có lượt mua `23503`; trạng thái không cho phép `23514`.
- Web: chỉ `components/ui` + `shared/ui`; chuỗi qua `useT()` có đủ `vi` và `en` (`l10n/messages/admin-system.ts`); không comment trong `apps/web/src`; không giá trị tuỳ ý, hex, màu Tailwind có sẵn.
- Routine mới thêm vào `docs/backend-migration/rpc-signatures.json` (cùng `count`, và số đếm trong `rpc-names.test.ts`), vì `rpc-names.test.ts` đối chiếu tên app gọi với file đó.
- Không áp migration lên production; không e2e (đang tắt).

## Review Focus

1. **Cấp Premium gửi lại cùng `request_id`** sau khi một thao tác khác đã đổi hạn: phải trả trạng thái hiện tại, không cộng thêm. Test ở Task 2 (cấp rồi thu hồi rồi gửi lại yêu cầu cấp cũ → vẫn không Premium).
2. **Cùng `request_id` dùng lại cho một tài khoản khác**: được áp (unique theo `(user_id, request_id)`). Test ở Task 2.
3. **Cấp N ngày khi Premium đã hết hạn**: hạn mới tính từ bây giờ, không từ hạn cũ. Test ở Task 2 và hàm `premiumUntilAfterGrant` ở Task 7.
4. **Đổi tên với khoảng trắng hai đầu hoặc chỉ khoảng trắng**: lưu bản đã `btrim`; chỉ khoảng trắng bị từ chối `22023`; tên giống tên cũ sau `btrim` thì không ghi lịch sử. Test ở Task 4 và `checkOrgName` ở Task 5.
5. **Thu hồi Premium đã mua bằng coin**: số dư ví không đổi, lượt mua vẫn nằm trong sổ. Test ở Task 2.

---

### Task 1: Luật và sổ đăng ký màn hình

**Files:**
- Modify: `docs/product/features/coins.md` (§1 "Ngoài phạm vi", COIN-22, COIN-36, mục mới §3.7 "Super admin cấp và thu hồi Premium" COIN-50..COIN-56, §4 bảng quyền, §5 bảng dữ liệu, §6 RPC, §9)
- Modify: `docs/product/features/edu-platform.md` (hiệu trưởng đổi tên trung tâm khi đang hoạt động)
- Modify: `docs/product/features/admin-platform.md` (admin đổi tên mọi trung tâm, kể cả đang đình chỉ)
- Modify: `docs/screens/screens.yaml`, `docs/screens/actions.yaml`, `docs/screens/screen-states.yaml` (+ `docs/_generated/screen-registry.md` sinh lại)

- [x] Sửa luật theo thiết kế §5 (mã luật mới không trùng mã cũ; tra bằng `rg -n 'COIN-5' docs/product/features/coins.md`).
- [x] Đăng ký (skill `screen-registry`): màn hộp thoại `SCR-A-ORG-RENAME` (parent `SCR-A-ORG`), `SCR-A-COIN-PLAN-DELETE` (parent `SCR-A-COIN-PLANS`), `SCR-A-USER-PREMIUM-GRANT`, `SCR-A-USER-PREMIUM-REVOKE` (parent `SCR-A-USER`), cùng mẫu `SCR-A-USER-DEACTIVATE` (lifecycle `PLANNED` tới khi có code); hành động `ACT-A-ORG-RENAME`, `ACT-A-COIN-PLANS-DELETE`, `ACT-A-USER-PREMIUM-GRANT`, `ACT-A-USER-PREMIUM-REVOKE` trên màn cha và `-CONFIRM` / `-CANCEL` trên mỗi hộp thoại; state `OPEN`, `VALIDATION` (rename, grant, revoke), `SUBMITTING`, `REFUSED` theo mẫu `ST-A-USER-DEACTIVATE-*`. Sửa `state_na.domain` của `SCR-A-COIN-PLANS` ("Plans are never deleted") cho đúng luật mới.
- [x] Chạy `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate` (lệnh đúng theo skill) và `generate`; xanh.
- [x] Commit `docs(p2): luật đổi tên trung tâm, xoá gói, cấp/thu hồi Premium; đăng ký màn`.

### Task 2: Bảng `premium_adjustments`, `fc_wallet_grant_premium`, `fc_wallet_revoke_premium`

**Files:**
- Create: `supabase/migrations/20261212190000_create_premium_adjustments_table.sql`
- Create: `supabase/migrations/20261212190100_create_fc_wallet_grant_premium.sql`, `supabase/migrations/20261212190200_create_fc_wallet_revoke_premium.sql`
- Create: `supabase/schemas/public/functions/wallet/fc_wallet_grant_premium.sql`, `.../fc_wallet_revoke_premium.sql`
- Test: `supabase/tests/sql/premium-grants.test.sql`
- Modify: `docs/backend-migration/rpc-signatures.json`, `apps/web/src/infrastructure/supabase/rpc-names.test.ts` (số đếm)

**Interfaces:**
- Produces: `public.fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text) returns table(balance integer, premium_until timestamptz, is_lifetime boolean, is_premium boolean)`; `public.fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text)` cùng kiểu trả về. Audit `premium.granted` / `premium.revoked`, `target_type = 'user'`, before/after `{premium_until, is_lifetime}`, có lý do.

- [x] **Test đỏ** (`premium-grants.test.sql`, mẫu `coin-wallet.test.sql`; người dùng `...d1` super admin, `...d2` admin, `...d3` học viên, `...d4` học viên mua gói): (1) học viên, admin thường, super admin cho chính mình → `42501`; đọc thẳng `premium_adjustments` → `42501`; (2) lý do rỗng/301 ký tự, `request_id` rỗng, cả `p_days` lẫn `p_lifetime`, không cái nào, `p_days` 0/3651 → `22023`; tài khoản lạ → `23503`; không ghi dòng nào; (3) cấp 30 ngày cho người chưa có Premium → `premium_until` ≈ now + 30×24h, `is_premium`; cấp tiếp 10 ngày → cộng từ hạn cũ (= +40×24h); gửi lại `request_id` đầu → không đổi; cùng `request_id` cho `...d4` vẫn áp; (4) Premium đã hết hạn (đặt `premium_until = now() - 1 day` bằng `update` dưới quyền postgres) → cấp 5 ngày tính từ now; (5) cấp trọn đời → `is_lifetime`; cấp tiếp (ngày hay trọn đời) → `23514`; (6) thu hồi: `...d4` mua gói bằng coin rồi bị thu hồi → `is_premium = false`, số dư không đổi, lượt mua còn; thu hồi khi không Premium → `23514`; gửi lại `request_id` của lượt cấp cũ sau thu hồi → vẫn không Premium; (7) mỗi thao tác áp đúng một dòng `premium_adjustments` và một dòng audit (`fc_admin_list_audit_logs(p_action => 'premium.granted')`); (8) sửa/xoá dòng sổ → `23514`.
- [x] Chạy `pnpm test:db` → đỏ ở `premium-grants` (hàm chưa có).
- [x] Migration bảng: cột như thiết kế §5.3 (`kind` check `grant`/`revoke`; check `days` 1..3650 hoặc null, và `kind = 'revoke'` ⇒ `days is null`; `reason` 1..300; `request_id` 1..100), `premium_adjustments_user_id_request_id_key`, `idx_premium_adjustments__user_id_id`, FK `premium_adjustments_user_id_fkey` cascade, trigger chặn sửa/xoá/truncate dùng lại `private.fc_wallet_guard_coin_append_only_trigger` / `..._truncate_trigger` (đã cho xoá khi tài khoản bị xoá), RLS bật, `revoke all`, `comment on table/column`.
- [x] Hai hàm theo §5.3: thứ tự kiểm như `fc_wallet_adjust_coins`. Khoá: `insert into coin_wallets (user_id) ... on conflict do nothing` rồi `select ... for update` ví, rồi `select ... for update` dòng `premium_entitlements` (nếu có). Agent chọn: khoá ví trước như `fc_wallet_adjust_coins` để mọi thao tác Premium của một người (mua, cấp, thu hồi) xếp hàng trên cùng một dòng, cùng thứ tự ví → quyền Premium, không deadlock; dòng `premium_entitlements` chỉ được tạo lúc ghi (`insert ... on conflict (user_id) do update` như lượt mua) vì check `is_lifetime or premium_until is not null` không cho dòng trống. Trùng `request_id` → trả `fc_wallet_get_premium_state`.
- [x] Thêm hai chữ ký vào `rpc-signatures.json` (+`count`), sửa số trong `rpc-names.test.ts`.
- [x] `pnpm test:db` → xanh; `pnpm --filter @memox/web exec vitest run src/infrastructure/supabase/rpc-names.test.ts` → xanh.
- [x] Commit `feat(wallet): super admin cấp và thu hồi Premium (bảng premium_adjustments, 2 RPC)`.

### Task 3: `fc_wallet_delete_coin_plan`

**Files:**
- Create: `supabase/migrations/20261212190300_alter_fc_wallet_guard_coin_plans_trigger.sql`, `supabase/migrations/20261212190400_create_fc_wallet_delete_coin_plan.sql`
- Modify: `supabase/schemas/private/functions/wallet/fc_wallet_guard_coin_plans_trigger.sql`
- Create: `supabase/schemas/public/functions/wallet/fc_wallet_delete_coin_plan.sql`
- Test: `supabase/tests/sql/coin-plan-delete.test.sql`

**Interfaces:**
- Produces: `public.fc_wallet_delete_coin_plan(p_plan uuid) returns void`; audit `coin_plan.deleted`, `target_type = 'coin_plan'`, before = `{code, name, price_coins, duration_days, is_active, sort_order}`, after null.

- [x] **Test đỏ**: học viên → `42501`; admin xoá gói lạ → `22023`; gói có lượt mua → `23503` và gói còn; gói chưa mua → biến mất, đúng một dòng audit `coin_plan.deleted`; `delete from coin_plans` trực tiếp (postgres) với gói có lượt mua vẫn bị chặn; kiểm khoá: hàm chứa `for update` trên `coin_plans` (đọc `pg_get_functiondef` có `for update`) — chen nhau thật không chạy được trong một phiên test.
- [x] `pnpm test:db` → đỏ.
- [x] Agent chọn (thiết kế không nhắc): trigger `coin_plans_guard` hôm nay chặn mọi `DELETE`. Đổi thành chỉ chặn khi gói có lượt mua (`exists (select 1 from coin_plan_purchases where plan_id = old.id)`, `23514`, giữ thông điệp cũ), còn chặn đổi `code` như cũ. Tương thích v1: v1 không xoá gói.
- [x] Hàm: `fc_accounts_check_admin()` → `42501`; `select ... for update`; không thấy → `22023`; có lượt mua → `23503`; `delete`; audit. Thêm chữ ký vào `rpc-signatures.json`.
- [x] `pnpm test:db` xanh (cả `coin-wallet` cũ). Commit `feat(wallet): xoá gói Premium chưa có lượt mua`.

### Task 4: `fc_organizations_rename_organization`

**Files:**
- Create: `supabase/migrations/20261212190500_create_fc_organizations_rename_organization.sql`, `supabase/schemas/public/functions/organizations/fc_organizations_rename_organization.sql`
- Test: `supabase/tests/sql/org-rename.test.sql`

**Interfaces:**
- Produces: `public.fc_organizations_rename_organization(p_org uuid, p_name text) returns void`; audit `org.renamed`, `target_type = 'organization'`, before `{name}`, after `{name}`.

- [x] **Test đỏ**: admin đổi tên trung tâm hoạt động và trung tâm đình chỉ → được, tên lưu đã `btrim`, mỗi lần một dòng audit; hiệu trưởng trung tâm hoạt động → được; hiệu trưởng trung tâm đình chỉ → `23514`; giáo viên cùng trung tâm, hiệu trưởng trung tâm khác, người ngoài → `42501`; tên `'   '`, 121 ký tự, null → `22023`; trung tâm lạ (admin) → `22023`; tên không đổi → không thêm audit.
- [x] `pnpm test:db` → đỏ.
- [x] Hàm: khoá `organizations` `for update`; nếu admin thì bỏ qua kiểm hiệu trưởng; không phải admin: `fc_organizations_get_org_role(p_org) = 'owner'` hoặc `42501` (kiểm quyền trước kiểm tồn tại để người ngoài không dò được id: người ngoài gọi id lạ → `42501`), rồi `fc_organizations_assert_org_active`. Thêm chữ ký vào `rpc-signatures.json`.
- [x] `pnpm test:db` xanh. Commit `feat(organizations): đổi tên trung tâm (admin, hiệu trưởng)`.

### Task 5: Web — đổi tên trung tâm

**Files:**
- Create: `apps/web/src/features/organizations/domain/org-name.ts` (+ `.test.ts`), `apps/web/src/features/organizations/ui/org-rename-dialog.tsx`
- Modify: `features/organizations/data/org-admin.ts` (+ test), `screens/organization-screen.tsx` (+ test), `ui/organization-view.tsx`, `l10n/messages/admin-system.ts`

**Interfaces:**
- Produces: `ORG_NAME_MAX = 120`; `checkOrgName(draft: string, current: string): { ok: true; name: string } | { ok: false; problem: 'required' | 'too_long' | 'unchanged' }`; `renameOrganization(client, orgId: string, name: string): Promise<void>`.

- [x] Test đỏ `org-name.test.ts`: rỗng/khoảng trắng → `required`; 121 ký tự → `too_long`; `'  Cũ  '` với current `'Cũ'` → `unchanged`; `' Mới '` → `{ok, name: 'Mới'}`.
- [x] Test đỏ `organization-screen.test.tsx`: mục menu "Đổi tên" mở hộp thoại có tên cũ; nút lưu tắt khi chưa đổi; lưu gọi `fc_organizations_rename_organization` với `{p_org, p_name}` đã trim, toast thành công, đọc lại; lỗi `42501` → toast `admin.users.failed.forbidden`, `22023` → toast `admin.orgs.rename.invalid`, hộp thoại giữ nguyên.
- [x] Code: mục `DropdownMenuItem` "Đổi tên" đầu menu (bật cả khi đình chỉ); hộp thoại `Dialog` + `Field`/`Input` theo mẫu `coin-adjust-dialog.tsx`; chuỗi `admin.orgs.rename.*` vi+en.
- [x] `vitest run` các file trên, `typecheck`, `lint` xanh. Đổi `SCR-A-ORG-RENAME` sang `EXISTING`, thêm `impl`/`tests`. Commit.

### Task 6: Web — xoá gói Premium

**Files:**
- Modify: `features/wallet/data/coin-admin.ts` (+ test), `ui/coin-plans-view.tsx`, `screens/coin-plans-screen.tsx` (+ test), `l10n/messages/admin-system.ts`
- Create: `features/wallet/ui/coin-plan-delete-dialog.tsx`

**Interfaces:**
- Produces: `deleteCoinPlan(client, planId: string): Promise<void>`; `CoinPlansViewProps.onDelete: (plan: AdminCoinPlan) => void`.

- [x] Test đỏ: nút "Xoá" chỉ ở gói `purchaseCount === 0`; bấm mở `ConfirmDialog` (tiêu đề có tên gói); xác nhận gọi `fc_wallet_delete_coin_plan` `{p_plan}`, toast `admin.premium.deleted`, đọc lại; `23503` → toast `admin.premium.failed.hasPurchases`; khác → `admin.premium.deleteFailed`.
- [x] Code; `vitest`, `typecheck`, `lint` xanh; registry `EXISTING`. Commit.

### Task 7: Web — cấp và thu hồi Premium

**Files:**
- Create: `features/wallet/domain/premium-grant.ts` (+ `.test.ts`), `features/wallet/ui/premium-grant-dialog.tsx`, `features/wallet/ui/premium-revoke-dialog.tsx`
- Modify: `features/wallet/data/coin-admin.ts` (+ test), `ui/user-coins-view.tsx`, `screens/user-coins-section.tsx` (+ test), `l10n/messages/admin-system.ts`

**Interfaces:**
- Produces: `PREMIUM_GRANT_MAX_DAYS = 3650`; `PremiumGrantDraft = { mode: 'days' | 'lifetime'; days: string; reason: string }`; `checkPremiumGrant(draft): { ok: true; days: number | null; lifetime: boolean; reason: string } | { ok: false; problems: readonly PremiumGrantProblem[] }` với `PremiumGrantProblem = 'days_required' | 'days_invalid' | 'days_too_large' | 'reason_required' | 'reason_too_long'`; `premiumUntilAfterGrant(wallet: AdminWallet, days: number, now: Date): Date` (`max(now, premiumUntil) + days × 24h`); `grantPremium(client, {userId, days, lifetime, reason, requestId}): Promise<AdminWallet>`, `revokePremium(client, {userId, reason, requestId}): Promise<AdminWallet>`; `UserCoinsViewProps.onGrantPremium()`, `onRevokePremium()`.

- [x] Test đỏ domain: các problem trên; `premiumUntilAfterGrant` với hạn còn (cộng từ hạn) và hạn đã qua (cộng từ now).
- [x] Test đỏ section: `canAdjust` → có "Cấp Premium"; "Thu hồi Premium" chỉ khi `isPremium`; `canAdjust=false` → không nút nào; cấp 30 ngày gọi `fc_wallet_grant_premium` `{p_user, p_days: 30, p_lifetime: false, p_reason, p_request_id}`; trọn đời gửi `p_days: null, p_lifetime: true`; hộp thoại cấp hiện hạn mới; đang trọn đời thì hộp thoại cấp không mở được (nút tắt); thu hồi cần lý do, gọi `fc_wallet_revoke_premium`; `42501` → `admin.coins.failed.forbidden`, `23514` → `admin.premium.grant.failed.state`.
- [x] Code; `vitest`, `typecheck`, `lint`; registry `EXISTING`. Commit.

### Task 8: Kế hoạch và kiểm chứng cuối

- [x] `docs/plans/admin-wbs.md`: dòng P2 → ✅ kèm ghi chú (migration chưa áp production), thêm nhật ký 2026-12-12.
- [x] Tự review theo checklist `requesting-code-review` (ghi rõ là tự review).
- [x] `git fetch origin main && git merge origin/main`; `pnpm gate` một lần; `pnpm check:serve` nền; `pnpm -s verify:screen`/`verify:site --route <r> --final yes` cho `/admin/organizations/$orgId`, `/admin/premium`, `/admin/users/$userId`, đo hộp thoại bằng `--click` nếu runbook cho phép.
- [x] Báo Lead.

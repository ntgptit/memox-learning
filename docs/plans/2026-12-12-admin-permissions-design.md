# Thiết kế P5: mô hình quyền (vai trò ghép từ quyền)

Dự án P5 của [lộ trình danh mục dùng chung](2026-12-12-admin-catalogue-roadmap.md) (§7 P5, quyết định P5 ở §3). Chỉ thiết kế và kế hoạch; **chưa viết code sản phẩm**, Lead duyệt rồi mới làm. Bảng kê đầy đủ mọi chỗ kiểm quyền: [`2026-12-12-admin-permissions-inventory.md`](2026-12-12-admin-permissions-inventory.md). Chỗ ghi "Agent chọn" là đề xuất của agent; câu hỏi nghiệp vụ mới ở §11.

## 1. Vì sao

Quyền hôm nay viết cứng theo tên vai trò: 11 hàm kiểm (`fc_accounts_check_admin`, `…_check_super_admin`, `…_check_content_editor`, `…_check_teacher`…) đọc `user_roles` theo mã `admin`, `super_admin`, `editor`, `teacher`. Muốn có một vai trò mới (ví dụ "biên tập truyện" chỉ sửa truyện, hay "hỗ trợ" chỉ trả lời chat) phải sửa SQL ở hàng chục routine. Chủ dự án muốn admin tạo vai trò mới bằng cách ghép các quyền có sẵn.

## 2. Quyết định của chủ dự án (2026-12-12, lộ trình §3)

1. Quyền chi tiết **theo thao tác trên module**, khoảng 20–30 quyền.
2. **Chỉ quyền toàn hệ thống.** Vai trò theo phạm vi (hiệu trưởng, giáo viên của trung tâm, giáo viên của lớp) giữ cơ chế `org_members`, `class_members`.
3. **Bộ quyền của vai trò hệ thống khoá cứng bằng migration**; admin chỉ ghép quyền cho vai trò mới.

Đã có từ lộ trình: bảo toàn ADM-ROLE-01..05 (chỉ super admin động tới `admin`; không thu hồi admin cuối cùng; `super_admin` không gán qua API); RPC mới của P1–P4 chỉ gọi hàm kiểm quyền có sẵn để P5 chuyển một chỗ.

## 3. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Mỗi chỗ kiểm quyền trên server (RPC, policy RLS, Edge Function) kiểm **một quyền** theo thao tác, không kiểm tên vai trò.
- Vai trò hệ thống (`super_admin`, `admin`, `editor`, `teacher`) có bộ quyền cố định trong migration, **cho đúng kết quả như hôm nay** ở mọi RPC và policy.
- Super admin tạo vai trò tuỳ chỉnh, chọn quyền cho nó, gán cho người dùng; menu admin và các nút trên màn theo quyền, không theo tên vai trò.

**Không làm**
- Quyền theo phạm vi trung tâm, lớp (giữ `org_members`, `class_members`, `fc_accounts_get_my_capabilities` cho phạm vi).
- Quyền theo dòng dữ liệu (ví dụ chỉ sửa truyện của mình).
- Lưu cấu trúc menu trong DB (E6).
- Đổi tên hay bỏ hàm kiểm cũ (v1 có thể gọi, §9).

**Phản mục tiêu**
- **Khi chưa ai đổi gì, có người được làm điều hôm nay không được làm, hoặc mất điều hôm nay làm được** (ở bất kỳ RPC, policy hay Edge Function nào).
- Người giữ vai trò tuỳ chỉnh tự mở rộng quyền: tạo hay sửa vai trò, gán vai trò chứa quyền mình không có, hay giữ quyền chỉ dành cho super admin.
- Sửa được bộ quyền của vai trò hệ thống từ giao diện hay RPC.
- Một chỗ kiểm quyền còn đọc tên vai trò sau 5a (ngoài các chỗ "giữ vai trò" có lý do ở phụ lục).

## 4. Hiện trạng (đối chiếu `main` 213389bfd)

- **108 routine** gọi thẳng một hàm kiểm vai trò hoặc đọc `user_roles` (phụ lục). Qua các hàm trợ giúp có kiểm vai trò thêm khoảng 37 routine: `fc_content_assert_curated_author` (9), `fc_exams_assert_exam_writable` → `fc_exams_assert_exam_authoring` (14 + 6), `fc_media_assert_media_actor` (6), `fc_classes_check_create_class` (1), `fc_media_check_actor_upload_personal` (2).
- **5 policy RLS**: `client_logs_admin_select`, `roles_admin_select`, `user_roles_select`, hai policy `support_channels__*__agent` trên `realtime.messages`.
- **2 Edge Function**: `media` (vai trò của actor qua `fc_media_*`), `admin-users` (`fc_accounts_check_admin_invite`).
- **Client**: menu admin lọc theo tên vai trò (`admin-nav.ts`, `useAdminAccess`), `useIsAdmin` ở 5 màn, `useIsSuperAdmin` ở 2 màn, bảng quyền mô tả viết cứng (`role-permissions.ts`), danh sách vai trò cố định (`user-filter.ts`).
- Ma trận vai trò → hành vi hôm nay chỉ có 4 hàng phân biệt: `check_admin` (admin, super admin), `check_super_admin`, `check_content_editor` (admin, super admin, editor), `check_teacher`. Trigger `fc_accounts_guard_super_admin_implies_admin_trigger` bảo đảm ai có `super_admin` cũng có `admin`.

## 5. Danh mục quyền (35) và bộ quyền của vai trò hệ thống

28 quyền của 5a-1; bốn quyền tách theo Q7 (§12) ở migration `20261213170000`–`20261213170400`: mỗi vai trò nhận quyền mới đúng khi giữ quyền gốc.

| Quyền | Việc | super_admin | admin | editor | teacher |
|---|---|---|---|---|---|
| `dashboard.view` | Tổng quan | ✓ | ✓ | | |
| `audit.view` | Lịch sử thao tác | ✓ | ✓ | | |
| `logs.view` | Nhật ký lỗi thiết bị | ✓ | ✓ | | |
| `settings.manage` | Cấu hình hệ thống | ✓ | ✓ | | |
| `catalogue.view` | Đọc trang Danh mục | ✓ | ✓ | ✓ | |
| `catalogue.manage` | Sửa danh mục, quy tắc media | ✓ | ✓ | | |
| `users.view` | Danh sách, chi tiết người dùng, vai trò | ✓ | ✓ | | |
| `users.edit` | Sửa hồ sơ | ✓ | ✓ | | |
| `users.deactivate` | Vô hiệu hoá, kích hoạt lại | ✓ | ✓ | | |
| `users.delete` | Xoá vĩnh viễn | ✓ | ✓ | | |
| `users.invite` | Mời, gửi e-mail đặt lại mật khẩu | ✓ | ✓ | | |
| `roles.assign` | Gán, thu hồi vai trò không phải `admin` | ✓ | ✓ | | |
| `roles.manage` | Tạo, sửa, xoá vai trò tuỳ chỉnh (5c; admin có từ Q1, §12–§13) | ✓ | ✓ | | |
| `admins.manage` | Gán, thu hồi `admin`; quản lý tài khoản đang giữ `admin` | ✓ | | | |
| `orgs.manage` | Trung tâm | ✓ | ✓ | | |
| `support.answer` | Hộp thư hỗ trợ | ✓ | ✓ | | |
| `taxonomy.manage` | Phân loại, nguồn | ✓ | ✓ | ✓ | |
| `media.manage` | Thư viện media hệ thống | ✓ | ✓ | ✓ | |
| `media.view_personal` | Mở ảnh đại diện của tài khoản khác (nhánh admin của `fc_media_resolve_asset` chỉ mở `purpose = avatar`) | ✓ | ✓ | | |
| `stories.edit` | Soạn, xuất bản truyện | ✓ | ✓ | ✓ | |
| `stories.moderate` | Kiểm duyệt bình luận truyện | ✓ | ✓ | | |
| `curated.manage` | Bộ thẻ mẫu | ✓ | ✓ | | |
| `exams.edit` | Soạn đề hệ thống, câu hỏi | ✓ | ✓ | ✓ | |
| `exams.publish` | Xuất bản, gỡ đề | ✓ | ✓ | | |
| `exams.delete` | Xoá, khôi phục đề | ✓ | ✓ | | |
| `exams.reports.view` | Báo cáo đề | ✓ | ✓ | | |
| `exams.templates.manage` | Template nhóm câu | ✓ | ✓ | | |
| `exams.catalogue.manage` | Kỳ thi, hình thức, khung đề | ✓ | ✓ | | |
| `plans.manage` | Gói Premium | ✓ | ✓ | | |
| `wallet.view` | Xem ví, sổ coin của người dùng | ✓ | ✓ | | |
| `wallet.coins.adjust` | Nạp/trừ coin | ✓ | | | |
| `premium.grant` | Cấp/thu hồi Premium | ✓ | | | |
| `ads.manage` | Vị trí quảng cáo | ✓ | ✓ | | |
| `ads.accounts.manage` | Mã nhà quảng cáo, đơn vị quảng cáo | ✓ | | | |
| `teach.personal` | Lớp, đề, media cá nhân của giáo viên | | | | ✓ |

- Cột `super_admin` = `check_admin` ∪ `check_super_admin`; cột `admin` = `check_admin`; cột `editor` = `check_content_editor` trừ admin; `teacher` = `check_teacher`. Vì vậy mỗi quyền thay một lần gọi hàm cũ được cấp cho **đúng** các vai trò mà hàm cũ cho qua.
- `super_admin` không có `teach.personal` (hôm nay `check_teacher` chỉ xét `teacher`).
- **Quyền chỉ super admin** (cờ `super_only` trên bảng quyền): `admins.manage`, `wallet.coins.adjust`, `premium.grant`, `ads.accounts.manage` (`roles.manage` ra khỏi danh sách theo Q1, §13). Q3 (§12): đưa được vào vai trò tuỳ chỉnh, nhưng người tạo hay sửa vai trò chỉ đưa vào quyền mình đang giữ.
- Chỗ **giữ kiểm theo vai trò** vì không phải quyền thao tác (phụ lục): trigger "super admin kéo theo admin". Ẩn quảng cáo (`fc_ads_get_ad_config`, Q4) chuyển sang theo quyền ở 5c (§13). `fc_accounts_get_user`, `fc_accounts_list_users` đọc `super_admin` để đánh dấu dòng, không phải cổng.

## 6. Thiết kế DB

### 6.1 Bảng
- `permissions(code text pk, module text, super_only boolean, description text)`: danh mục cố định, chỉ migration thêm. Check mã `^[a-z]+(\.[a-z_]+)+$`.
- `role_permissions(role_code text fk roles on delete cascade, permission_code text fk permissions, pk (role_code, permission_code))`.
- `roles` giữ nguyên; vai trò tuỳ chỉnh là `is_system = false`.
- RLS bật, không policy ghi; đọc qua RPC. Không đồng bộ xuống máy (không đụng PowerSync).

### 6.2 Hàm
- `fc_accounts_check_permission(p_permission text) returns boolean` (`stable`, `security definer`): `exists (user_roles ur join role_permissions rp using role_code where ur.user_id = auth.uid() and rp.permission_code = p_permission)`. Một lần đọc qua chỉ mục `user_roles(user_id)` và khoá chính `role_permissions`.
- `fc_accounts_assert_permission(p_permission text)`: `42501` khi thiếu, cùng thông điệp chung.
- `fc_accounts_check_actor_permission(p_actor uuid, p_permission text)`: cho Edge Function (actor tường minh), thay `fc_media_check_actor_editor`, `fc_accounts_check_admin_invite`.
- `fc_accounts_list_my_permissions() returns text[]`: cho client (menu, nút).
- **Hàm cũ giữ tên và chữ ký** (v1, §9). Ở 5a chúng vẫn đọc `user_roles` theo tên vai trò như hôm nay; không routine nào của MemoX còn gọi chúng làm cổng sau 5a (guard §7.3).

### 6.3 Chống tự mở rộng quyền (5c; thay bằng §12–§13)
- Tạo, sửa, xoá vai trò tuỳ chỉnh và bộ quyền của nó: cần `roles.manage` (chỉ super admin, Q1).
- RPC sửa bộ quyền từ chối vai trò `is_system` (`23514`) và quyền `super_only` (`42501`).
- Gán vai trò: cần `roles.assign`; vai trò có quyền mà người gán không có → `42501` (Q2); vai trò chứa `admins.manage` theo luật `admin` hiện nay.
- Không tự gán, tự thu hồi cho mình (ADM-ROLE-03 mở rộng); không thu hồi được người giữ `admins.manage` cuối cùng.
- Xoá vai trò tuỳ chỉnh đang có người giữ: từ chối (`23503`, Q6).
- Mọi thao tác ghi `admin_audit_logs` cùng transaction.

## 7. Chứng minh "không rộng hơn, không hẹp hơn" (test)

### 7.1 Ma trận dò quyền (probe), bắt buộc ở 5a
- Một test SQL `supabase/tests/sql/permission-matrix.test.sql` dựng 7 tài khoản: không vai trò, `teacher`, `editor`, `editor + teacher`, `admin`, `super_admin` (kéo theo `admin`), và tài khoản đã vô hiệu hoá có `admin`.
- Với **mỗi routine trong phụ lục** (đọc danh sách từ một file cố định `supabase/tests/sql/fixtures/permission-routines.txt`), test gọi routine với mọi tham số `null` dưới từng tài khoản (`set local role authenticated`, `request.jwt.claim.sub`), trong `savepoint`, và ghi kết quả là `denied` (SQLSTATE `42501`) hay `passed` (mọi mã khác, kể cả `22023`).
- Kết quả so với **ảnh chụp** `supabase/tests/sql/fixtures/permission-matrix.expected` sinh **trên `main` trước 5a** (bước đầu của 5a-1, commit riêng, chưa đổi routine nào). Sau 5a ma trận phải **trùng từng ô**.
- Cùng test dò 5 policy: `select` trên `client_logs`, `roles`, `user_roles` (đếm dòng thấy được), và `realtime.messages` cho kênh hỗ trợ.
- Edge Function: test của function (`supabase/functions/*/core`, vitest) giữ nguyên; hàm SQL actor (`fc_accounts_check_actor_permission`) có ca riêng trong ma trận (actor tường minh).
- Lý do chọn cách này (Agent chọn): mọi RPC kiểm quyền ở đầu (luật P1–P4, phản mục tiêu lộ trình), nên gọi với `null` phân biệt được "bị chặn" và "qua cổng" mà không cần dữ liệu thật cho từng routine. Routine nào kiểm dữ liệu trước quyền (ví dụ `assert_exam_writable` báo `22023` cho editor khi đề không có) thì ảnh chụp ghi đúng như vậy và 5a phải giữ.

### 7.2 Bộ test hiện có
- 83 file `supabase/tests/sql/` đã kiểm quyền theo luồng (ai được, ai không) phải xanh nguyên, không sửa câu khẳng định.

### 7.3 Guard tĩnh
- Script `scripts/check-permission-gates.mjs` (chạy trong `pnpm test:scripts`): trong `supabase/schemas/`, ngoài danh sách "giữ vai trò" của phụ lục, không routine nào gọi `fc_accounts_check_admin|super_admin|content_editor|teacher`, `fc_accounts_assert_admin_role|content_editor` hay đọc `user_roles.role_code`. Đỏ thì chỉ đúng file:dòng.
- Bảng cấp quyền của vai trò hệ thống: test SQL khẳng định `role_permissions` của 4 vai trò hệ thống bằng đúng bảng §5 (không thiếu, không thừa).

## 8. Chia PR

| PR | Nội dung | Đổi hành vi |
|---|---|---|
| **5a-1** | Bảng `permissions`, `role_permissions` + seed §5; hàm `check/assert/check_actor_permission`, `list_my_permissions`; test ma trận + **ảnh chụp sinh trên code cũ**; guard tĩnh ở chế độ báo (chưa đỏ) | Không |
| **5a-2** | Đổi cổng của mọi routine trong phụ lục sang quyền mới (một migration mỗi miền: accounts, admin, content, exams, media, organizations, stories, support, wallet, ads, questions, reference), 5 policy, hai Edge Function; guard tĩnh bật đỏ; ma trận trùng ảnh chụp | Không (ma trận chứng minh) |
| **5b** | Client: `fc_accounts_list_my_permissions` thay `useMyRoles` ở menu admin (`AdminNavPage.permission` thay `roles`), `useAdminAccess`, `usePermission` thay `useIsAdmin`/`useIsSuperAdmin` ở 7 màn; bảng quyền ở trang Vai trò đọc từ DB | Không (cùng ma trận) |
| **5c** | Vai trò tuỳ chỉnh: RPC `fc_accounts_save_role`, `fc_accounts_set_role_permissions`, `fc_accounts_delete_role`; trang Vai trò và quyền thêm tạo, sửa, xoá vai trò và chọn quyền; gán vai trò tuỳ chỉnh ở chi tiết người dùng; luật §6.3 | Có (chỉ khi super admin tạo vai trò) |

5a-1 và 5a-2 có thể là một PR nếu Reviewer muốn xem cùng ảnh chụp; ảnh chụp vẫn phải là commit riêng sinh trên code cũ.

## 9. Tương thích v1 (DB dùng chung)

- v1 gọi cùng tên RPC (`docs/backend-migration/rpc-signatures.json` sinh từ kiểu của v1). 5a-2 đổi ruột, giữ tên, chữ ký và mã lỗi; ma trận chứng minh kết quả trùng, nên v1 không thấy khác.
- `roles`, `user_roles` giữ nguyên cấu trúc; v1 đọc được như cũ. Hai bảng mới v1 không biết, không ảnh hưởng.
- Hàm kiểm cũ (`fc_accounts_check_admin`…) giữ nguyên tên và ruột (đọc vai trò) vì v1 có thể gọi trực tiếp (`fc_accounts_check_super_admin` là RPC công khai). Agent chọn: không đổi ruột chúng sang quyền, để v1 giữ đúng nghĩa "có vai trò admin".
- Sau 5c, người giữ vai trò tuỳ chỉnh dùng v1: server cho theo quyền (đúng), nhưng màn v1 lọc theo tên vai trò có thể ẩn chức năng. Chấp nhận; ghi trong báo cáo.

## 10. Rủi ro và rollback

- **Một routine bị bỏ sót** khi chuyển: guard tĩnh và ma trận đều bắt (routine trong danh sách mà không đổi thì guard đỏ; đổi sai quyền thì ma trận lệch).
- **Hiệu năng**: mỗi cổng thêm một `join` nhỏ; `role_permissions` vài chục dòng. Đo `explain analyze` một RPC nóng (`fc_media_assert_media_actor`) trước và sau.
- **Rollback 5a-2**: migration ngược đặt lại ruột cũ từng routine (file `schemas/` của commit trước); bảng mới để nguyên. Rollback 5a-1: drop hai bảng và bốn hàm. Rollback 5c: drop ba RPC; vai trò tuỳ chỉnh đã tạo phải thu hồi trước.

## 11. Câu hỏi nghiệp vụ mới (Lead hỏi chủ dự án; agent chưa chờ)

| # | Câu hỏi | Agent đề xuất |
|---|---|---|
| Q1 | Ai tạo, sửa vai trò tuỳ chỉnh: chỉ super admin, hay cả admin? | Chỉ super admin (`roles.manage`): admin thường không rộng quyền hơn hôm nay |
| Q2 | Admin gán được vai trò chứa quyền mà chính mình không có không? | Không |
| Q3 | Quyền chỉ super admin (nạp coin, Premium, quản lý admin, mã quảng cáo, tạo vai trò) có được đưa vào vai trò tuỳ chỉnh không? | Không, khoá cứng |
| Q4 | Ẩn quảng cáo với nhân viên: giữ theo vai trò hệ thống (admin, super admin, editor), hay mọi người có ít nhất một quyền quản trị? | Mọi người có ít nhất một quyền quản trị (vai trò tuỳ chỉnh cũng là nhân viên); ở 5a giữ như cũ |
| Q5 | Người giữ vai trò tuỳ chỉnh vào site quản trị và chỉ thấy trang mình có quyền (như editor hôm nay)? | Có |
| Q6 | Xoá vai trò tuỳ chỉnh đang có người giữ: chặn hay thu hồi luôn? | Chặn, phải thu hồi trước |
| Q7 | Danh mục 28 quyền ở §5 có đúng độ chi tiết mong muốn không (ví dụ tách `users.manage` thành vô hiệu hoá / xoá)? | Giữ 28; tách sau bằng migration nếu cần |

## 12. Chủ dự án chốt (2026-12-12, hỏi qua popup sau khi 5b lên production)

Thay cho cột "Agent đề xuất" ở §11 và các dòng §3–§5 trái với nó (quyền `super_only` không vào vai trò tuỳ chỉnh, `roles.manage` chỉ super admin, xoá vai trò đang có người giữ bị chặn).

| # | Chốt |
|---|---|
| Q1 | Cả admin tạo, sửa, xoá được vai trò tuỳ chỉnh (không còn chỉ super admin) |
| Q1 × Q3 | Người tạo hay sửa vai trò chỉ đưa vào đó những quyền chính mình có; vì vậy chỉ super admin đưa được bốn quyền của super admin |
| Q2 | Không gán được vai trò chứa quyền mà người gán không có (`42501`) |
| Q3 | Bốn quyền của super admin (`wallet.adjust` sau khi tách, `admins.manage`, `ads.accounts.manage`, `roles.manage`) được phép nằm trong vai trò tuỳ chỉnh, theo luật Q1 × Q3 |
| Q4 | Ẩn quảng cáo với mọi người có ít nhất một quyền quản trị, kể cả người giữ vai trò tuỳ chỉnh |
| Q5 | Người giữ vai trò tuỳ chỉnh vào site quản trị, chỉ thấy trang mình có quyền |
| Q6 | Xoá vai trò tuỳ chỉnh đang có người giữ: thu hồi luôn khỏi mọi người giữ, sau hộp xác nhận |
| Q7 | Tách ngay, trước 5c: `users.manage` → `users.edit`, `users.deactivate`, `users.delete`, `users.invite`; `exams.publish` → `exams.publish`, `exams.delete`, `exams.reports.view`; `wallet.adjust` → `wallet.coins.adjust`, `premium.grant`; `exams.templates.manage` → `exams.templates.manage`, `exams.catalogue.manage` (kỳ thi, hình thức, khung đề). Tên cụ thể chốt lại ở plan nếu đối chiếu routine thấy cần |
| Admin bị vô hiệu hoá | Tài khoản đã vô hiệu hoá mất mọi quyền (hàm kiểm quyền trả false); vai trò giữ nguyên, mở lại tài khoản thì có lại quyền |
| Lối vào site quản trị | Hiện khi có ít nhất một trang admin được xem (không chỉ `dashboard.view`), mở vào trang đầu tiên có quyền; sửa cho `editor` |
| Tab Trò chơi (P3b) | Giữ chỉ xem |

Thứ tự làm: lối vào cho editor → admin bị vô hiệu hoá mất quyền → tách quyền (Q7) → 5c. Mỗi phần một PR; migration lên production hỏi chủ dự án từng lần.

## 13. 5c: chủ dự án chốt thêm (2026-12-13, popup) và luật thi hành

| # | Chốt |
|---|---|
| Vai trò mạnh | Sửa, xoá, gán, thu hồi một vai trò đều cần người làm giữ **mọi** quyền của vai trò đó (cùng luật Q2); thiếu thì chỉ xem |
| Tài khoản mạnh | Sửa hồ sơ, vô hiệu hoá, kích hoạt lại, xoá, gửi đặt lại mật khẩu một tài khoản cần người làm giữ mọi quyền quản trị mà tài khoản đó giữ (`42501`); luật "tài khoản giữ `admin` cần `admins.manage`" vẫn giữ |
| `teach.personal` | Không vào vai trò tuỳ chỉnh. "Quyền quản trị" = mọi quyền trừ `teach.personal`; dùng cho luật "giữ mọi quyền" ở trên (nên admin vẫn gán, thu hồi Giáo viên và thao tác trên tài khoản giáo viên như hôm nay) và cho Q4 |
| Mã vai trò | Máy sinh `custom_` + 8 ký tự hex, cố định; người dùng nhập tên (1–64, không trùng tên vai trò khác, không phân biệt hoa thường) và mô tả (≤ 500) |
| Chia PR | 5c-1: DB (RPC, luật, ẩn quảng cáo theo quyền) và test SQL; 5c-2: giao diện, merge sau khi 5c-1 lên production |

Luật thi hành (thay §6.3):
- `fc_accounts_save_role(p_code, p_name, p_description, p_permissions)`: một RPC cho tạo (`p_code` null) và sửa tên, mô tả, bộ quyền (thay cặp `save_role` + `set_role_permissions` ở §8: một lần ghi, một dòng audit). Cần `roles.manage`; vai trò hệ thống `23514`; mã quyền lạ `22023`; bộ quyền rỗng `22023`; có `teach.personal` `23514`; quyền người làm không giữ `42501`, cả với bộ quyền cũ khi sửa.
- `fc_accounts_delete_role(p_code)`: cần `roles.manage` và giữ mọi quyền của vai trò; thu hồi khỏi mọi người giữ rồi xoá, trả số người bị thu hồi; một dòng audit kèm danh sách người giữ.
- `fc_accounts_grant_role`, `_revoke_role` (và `_grant_role_by_email` qua `grant_role`): thêm luật giữ mọi quyền quản trị của vai trò. Với vai trò hệ thống luật này không đổi kết quả (admin giữ mọi quyền quản trị của editor; teacher chỉ có `teach.personal`; `admin` đã cần `admins.manage`).
- Không thêm luật "không tự gán, tự thu hồi" cho vai trò tuỳ chỉnh: người làm đã giữ mọi quyền của vai trò, nên tự gán không thêm quyền nào.
- Q4: `fc_ads_get_ad_config` ẩn quảng cáo khi tài khoản giữ ít nhất một quyền quản trị (qua `user_roles` × `role_permissions`), thay danh sách tên vai trò; ra khỏi `KEEP_ROLE`.
- `fc_accounts_list_roles`: vai trò tuỳ chỉnh xếp sau vai trò hệ thống theo tên.
- Q1 thi hành: `roles.manage` thôi là `super_only` và được cấp cho vai trò `admin` (migration `20261213180100`); bốn quyền còn lại của super admin vẫn `super_only` (chỉ đánh dấu quyền mà trong các vai trò hệ thống chỉ `super_admin` giữ; vai trò tuỳ chỉnh giữ được theo Q3).
- Mã vai trò cho phép chữ số (`roles_code_check` thành `^[a-z][a-z0-9_]{1,31}$`) để chứa mã máy sinh; tên vai trò duy nhất không phân biệt hoa thường bằng chỉ mục `roles_lower_name_key` (cả kiểm trong RPC để báo `23505` rõ ràng).
- Gán, thu hồi chỉ xét vai trò được gán (giữ mọi quyền quản trị của vai trò), không xét các vai trò khác mà tài khoản đích đang giữ; luật "tài khoản mạnh" chỉ áp cho thao tác trên tài khoản (`fc_accounts_assert_manage_account`).
- Audit: `role.created`, `role.updated` (trước/sau: tên, mô tả, bộ quyền; lưu lại cùng nội dung thì không ghi), `role.deleted` (kèm danh sách người giữ); `target_type = 'role'`, `target_id` là mã vai trò.

## 14. 5c-2: giao diện vai trò tuỳ chỉnh (thiết kế, 2026-12-13)

Mục đích: người có `roles.manage` tạo, sửa, xoá vai trò tuỳ chỉnh trên site quản trị và gán được chúng; giao diện chỉ mời làm điều server (5c-1, §13) cho phép, để không ai bấm rồi mới nhận lỗi `42501`. Quyền thật vẫn do server quyết.

Không làm: đổi mã vai trò; sửa vai trò hệ thống; gán `teach.personal` qua vai trò tuỳ chỉnh; trang riêng cho người giữ vai trò (bảng người giữ hiện có đủ).

Cách làm đã chọn (chủ dự án, popup 2026-12-13): **form ở trang riêng**, `/admin/roles/new` và `/admin/roles/$code/edit`. Phương án sheet trên trang Vai trò bị loại vì form 34 ô chọn dài, nằm trong lớp nổi và không mở lại được bằng link.

### 14.1 Form vai trò (`/admin/roles/new`, `/admin/roles/$code/edit`)
- Trường: tên (bắt buộc, 1–64 sau khi bỏ khoảng trắng hai đầu), mô tả (≤ 500), ô chọn quyền nhóm theo phân hệ (`module` của mã quyền, thứ tự `PERMISSION_CODES`), ít nhất một quyền. Danh sách chỉ gồm quyền người xem đang giữ, trừ `teach.personal`.
- Lưu gọi `fc_accounts_save_role`; xong về `/admin/roles?role=<mã>` kèm toast. Lỗi: `23505` báo ở ô tên ("Tên này đã có vai trò khác dùng"), `42501` báo không đủ quyền, còn lại báo lỗi chung trên form.
- Sửa vai trò hệ thống, vai trò không tồn tại, hay vai trò có quyền người xem không giữ: không hiện form, hiện thông báo và link về trang Vai trò.
- Người không có `roles.manage` vào thẳng URL: thông báo không đủ quyền (cùng kiểu các trang admin theo quyền khác).

### 14.2 Trang Vai trò
- Đầu trang: "Gán vai trò" giữ là nút chính; thêm "Tạo vai trò" (outline, chỉ khi có `roles.manage`).
- Thẻ quyền của vai trò đang chọn: vai trò tuỳ chỉnh hiện mô tả của nó; có "Sửa" (link tới form) và "Xoá" khi người xem có `roles.manage` và giữ mọi quyền quản trị của vai trò; nếu thiếu quyền thì một dòng ghi chú thay cho hai nút.
- Xoá: `ConfirmDialog` nêu số người đang giữ ("N người đang giữ vai trò này sẽ mất nó"); xong chọn lại vai trò mặc định, toast.
- Vai trò gán được (hộp "Gán vai trò") và nút "Thu hồi" chỉ bật khi người xem giữ mọi quyền quản trị của vai trò (cùng luật server), thêm vào luật `admin`/`super_admin` hiện có.
- Lỗi đang có (ghi sổ lỗi): khi danh sách vai trò còn đang tải, thẻ quyền hiện "Chưa có quyền nào được liệt kê"; sửa thành khung tải.

### 14.3 Trang người dùng
- Mục Vai trò liệt kê `admin`, `editor`, `teacher` như hôm nay rồi các vai trò tuỳ chỉnh (theo tên); nút Cấp/Thu hồi tắt kèm dòng lý do khi người xem không giữ mọi quyền quản trị của vai trò.
- Lý do chặn mới cho mọi thao tác trên tài khoản: tài khoản giữ quyền quản trị mà người xem không có (`stronger`), cạnh `self`, `superAdmin`, `adminHolder`.
- Chip vai trò (chi tiết và danh sách người dùng) hiện tên vai trò tuỳ chỉnh, không hiện mã `custom_…`.

### 14.4 Phần builder tự quyết
- Tính "giữ mọi quyền quản trị" ở client từ `fc_accounts_list_role_permissions` (đã có) và `useMyPermissions`, một hàm thuần trong `domain/`; server không cần RPC mới.
- Sổ đăng ký màn hình: hai màn mới cho form (tạo, sửa), hành động mới trên màn Vai trò và Người dùng; mẫu dữ liệu cho fixture `verify:screen`.
- Kiểm chứng: unit test cho hàm luật và màn; `verify:site` cho `/admin/roles`, hai route form và `/admin/users/$userId`; gate.

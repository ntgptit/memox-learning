# Site quản trị

Cùng một app (`apps/web`) có hai "site" tách bạch về giao diện: **site học** (cây route `_app`, năm khu Trang chủ / Bộ thẻ / Luyện thi / Tiến độ / Giảng dạy, sổ khu ở `app/shell/nav-registry.ts`) và **site quản trị** (cây route `_admin`, `AdminLayout` với menu riêng gồm 6 nhóm theo việc: Tổng quan · Người dùng và tổ chức · Học liệu · Khảo thí · Kinh doanh · Hệ thống, và lối "Về trang học"; sidebar gập theo nhóm trên desktop, sheet trên điện thoại; trang nào cũng có URL riêng). Hai site không dùng chung menu hay layout, chỉ dùng chung phiên đăng nhập, bộ UI và theme. Không có app thứ hai, nên không có deploy hay cấu hình thứ hai.

## Ai là admin

Vai trò nằm trong bảng, không còn ở `app_metadata` (WBS 7.2, [`admin-platform.md`](../product/features/admin-platform.md) ADM-ROLE-*): `public.roles` (danh mục: `admin`, `editor`) và `public.user_roles` (ai giữ vai trò nào). Client không ghi được hai bảng này; vai trò đổi qua RPC `admin_grant_role` / `admin_revoke_role` (admin gọi được cho vai trò thường như `editor`; riêng vai trò `admin` chỉ super admin gán hoặc thu hồi). `public.is_admin()` đọc `user_roles` nên mọi policy RLS cũ (vd. `client_logs_admin_select`) dùng nó không đổi. Giao diện đọc vai trò qua RPC `my_roles()` (`useMyRoles`, nhớ kết quả lần trước trên thiết bị để vào nhanh và dùng được khi mất mạng); đó chỉ là gợi ý ẩn/hiện, quyền thật do RLS quyết định. Vai trò mới có hiệu lực ở lần tải lại kế tiếp. Vai trò `teacher` (nền tảng giáo dục, [`edu-platform.md`](../product/features/edu-platform.md) E15, E21) cấp và thu hồi như `editor`; nó chỉ cho tạo lớp và đề cá nhân, không cho vào site quản trị.

**Super admin.** Là một vai trò trong bảng `roles` (`super_admin`), không phải một tài khoản hay bảng riêng. Tài khoản giữ nó cũng giữ `admin`; chỉ nó gán/thu hồi vai trò `admin` và vô hiệu hoá hoặc xoá tài khoản admin khác (WBS 7.4); vai trò của nó và chính tài khoản nó không bị đổi qua giao diện hay RPC. Cấp bằng SQL Editor (không có đường nào từ client):

```sql
select public.grant_super_admin('<email-chủ-dự-án>');   -- cấp super_admin + admin cho tài khoản có e-mail này
select public.admin_grant_role('<user id>', 'editor');       -- chạy được khi đăng nhập là admin (qua API)
-- Từ SQL Editor (không có người dùng đăng nhập), cấp thẳng một vai trò thường:
insert into public.user_roles (user_id, role_code) values ('<user id>', 'editor') on conflict do nothing;
```

Migration `super_admin_role` cấp sẵn vai trò cho `<email-chủ-dự-án>` nếu tài khoản đã tồn tại lúc áp migration (nếu chưa, chạy `grant_super_admin` sau khi tài khoản đăng ký). Bảng `app_owner` và hàm `set_app_owner`/`is_app_owner` đã bị bỏ.

Migration `admin_roles` đã chép mọi tài khoản có `app_metadata.role = 'admin'` vào `user_roles`; claim cũ không còn được tin.

## Vào site nào sau khi đăng nhập

Mọi đường vào app đều tới `/` (đăng nhập xong, link trong e-mail, mở app đã cài), nơi `HomeRedirect` chọn site:

| Người dùng | Kết quả |
|---|---|
| Chưa đăng nhập | `/login?next=/`, rồi quay lại `/` |
| Người học (không phải admin) | `/study` (Trang chủ; chủ dự án 2026-11-14, trước đó `/decks`) |
| Admin đã ghi nhớ `client` / `admin` | `/study` / `/admin`, không hỏi |
| Admin chưa chọn (hoặc chọn "hỏi mỗi lần") | Hộp thoại "Bạn muốn vào trang nào?" với ô "Ghi nhớ lựa chọn này" |

Chọn mà không tick "ghi nhớ" thì lần sau hỏi lại; Escape tính là trang học và không ghi nhớ. Lựa chọn lưu ở `user_metadata.default_site` (`client` | `admin` | `ask`) của tài khoản, qua `AuthService.setUserData`, nên đi theo tài khoản trên mọi thiết bị mà không cần migration. Admin đổi lại ở **Cài đặt → Tài khoản → Quản trị → Trang mặc định khi đăng nhập**, cùng chỗ có công tắc "Chế độ quản trị" để sang `/admin`. Đường dẫn sâu (`next=/decks/…`) không bị chặn bởi hộp thoại.

## Trang quản trị hiện có

| Trang | Route | Nguồn dữ liệu (chỉ admin gọi được, trừ Học liệu: admin và editor) |
|---|---|---|
| Người dùng | `/admin/users`, `/admin/users/$userId` | RPC `admin_list_users`, `admin_get_user`; hành động qua `admin_deactivate_user`, `admin_reactivate_user`, `admin_delete_user`, `admin_grant_role`, `admin_revoke_role` |
| Tổng quan | `/admin` | RPC `admin_dashboard_stats` (chỉ số liệu tổng hợp, kèm thời điểm tính; gồm hàng đợi việc của admin: lỗi thiết bị, câu hỏi chờ duyệt, đề nháp, tài khoản vô hiệu hoá, ADM-ANA-05) |
| Học liệu (bốn trang, mỗi trang một URL từ 2026-11-25) | `/admin/content/decks` (Bộ thẻ mẫu, chỉ admin), `/admin/content/tags`, `/admin/content/sources`, `/admin/content/media`, `/admin/content/decks/$deckId`; `/admin/content` chuyển tới trang đầu tiên vai trò được xem | RPC `editor_*_curated_*` (bộ thẻ mẫu: bảng `curated_decks`, `curated_cards`, `curated_deck_tags`), `editor_*_content_tags`, `editor_*_content_sources`, `editor_*_media` (admin và editor; bảng `content_tags`, `content_sources`, `media_assets`; tệp ở bucket riêng tư `content-media`; mọi thay đổi có audit) |
| Đề thi (gồm cấu trúc đề) | `/admin/exams`, `/admin/exams/$examId` (soạn đề), `/admin/exams/$examId/review` (xem lại kèm đáp án, `?version=` cho một phiên bản đã xuất bản, TPK-EXM-04), `/admin/exams/$examId/trials` (lượt thử của chính mình và nút thi thử; làm bài, kết quả, xem lại ở `/admin/exams/$examId/trials/$attemptId[/result|/review]`, dùng lại màn của site học, TPK-TRY-01..04), `/admin/exams/blueprints/$blueprintId` | Đề (WBS 9.4): RPC `editor_list_exams`, `editor_get_exam`, `editor_save_exam`, `editor_save_exam_items`, `editor_preview_exam`, `editor_get_exam_version`, `editor_list_question_groups`, `editor_publish_exam`/`editor_unpublish_exam`/`editor_delete_exam` (chỉ admin), `editor_reopen_exam`; lượt thử: `editor_start_trial`, `editor_list_trials` (admin và editor) rồi các RPC `exam_*` của người học. Cấu trúc: RPC `editor_*` về format, blueprint, phần thi, thang điểm (bảng `exam_formats`, `exam_blueprints`, `exam_blueprint_sections`, `exam_scoring_scales`, `exam_scoring_bands`; mỗi format tối đa một blueprint hoạt động; mọi thay đổi có audit) |
| Ngân hàng câu hỏi | `/admin/questions`, `/admin/questions/groups/$groupId` | RPC `editor_*` về nhóm câu hỏi và câu hỏi (bảng `question_groups`, `questions`, `question_options`, `question_answer_keys`, `question_tags`; đáp án ở bảng riêng, chỉ RPC biên soạn đọc; duyệt, ngừng dùng và mở lại chỉ admin; mọi thay đổi có audit) |
| Nhật ký lỗi | `/admin/logs` | bảng `client_logs` (policy `client_logs_admin_select`); lọc theo mức, thời gian, thiết bị, bản app, tài khoản |
| Cấu hình | `/admin/settings` | RPC `admin_list_settings`, `admin_set_setting` (bảng `app_settings`; giá trị công khai người học đọc qua `get_public_settings`) |
| Lịch sử thao tác | `/admin/audit` | RPC `admin_list_audit_logs` (bảng `admin_audit_logs` chỉ-thêm, không client nào đọc/ghi trực tiếp) |

**Xoá tài khoản (ADM-USR-03/04).** *Xoá mềm* = vô hiệu hoá: tài khoản bị chặn đăng nhập (`auth.users.banned_until`), phiên bị xoá, dữ liệu giữ nguyên, kích hoạt lại được. Token đã cấp còn dùng được đến khi hết hạn nhưng không làm mới được. *Xoá cứng* = xoá vật lý `auth.users` và mọi dữ liệu theo cascade, không khôi phục: phải gõ lại e-mail, nhập lý do, và tài khoản phải đã vô hiệu hoá trước. Audit ghi trước khi xoá (e-mail che một phần, không khoá ngoại) nên còn lại sau đó. Tài khoản đang giữ vai trò admin chỉ super admin vô hiệu hoá/xoá được; super admin và chính mình không bao giờ là đích. Các hàm này là `SECURITY DEFINER` kiểm `is_admin()` nên không cần service role hay Edge Function.

**Hồ sơ và vai trò (2026-11-22).** Migration `20261118231237_user_profiles.sql` thêm `native_language_id`, `learning_goal` vào `user_profiles` (đã có từ `edu_classes`), `get_my_profile` trả thêm hai khoá, `save_my_profile`, `admin_update_user_profile`, `admin_record_password_reset`, và đổi `admin_list_users` / `admin_get_user` (thêm tên hiển thị, hồ sơ, sắp xếp, khoảng ngày tạo). `20261118231247_admin_role_directory.sql` thêm `admin_list_roles`, `admin_list_role_holders`, `admin_grant_role_by_email`. Test: `supabase/tests/user-profiles.sql`, `admin-role-directory.sql`. Trang `/admin/roles` ở menu nhóm Tổng quan. Luật: `admin-platform.md` ADM-USR-05..07, ADM-ROLE-06.

**Ảnh đại diện và mời người dùng (2026-11-22).** `20261118231326_user_avatars.sql` (không gian `avatar` của `media`, bảng `user_avatars`, `my_avatar`/`set_my_avatar`/`remove_my_avatar`, `admin_get_user_avatar`, dọn ảnh khi xoá cứng) và `20261118231330_admin_invite.sql` (`service_admin_invite_check`/`_record`, chỉ `service_role`). Edge Function mới `supabase/functions/admin-users/` (logic ở `core/`, test Node; `index.ts` cần Deno). **Triển khai:** áp migration (`supabase db push`), rồi `supabase secrets set ADMIN_USERS_ALLOWED_ORIGINS=https://<domain app> INVITE_REDIRECT_URL=https://<domain app>/auth/callback`, `supabase functions deploy admin-users` và `supabase functions deploy media` (bản `media` mới nhận `space: "avatar"`; giữ `verify_jwt` bật cho cả hai). Redirect URL của lời mời phải nằm trong Redirect URLs của Supabase Auth (`supabase-auth-setup.md`). Đã áp 4 migration và deploy hai function lên dự án thật; còn đặt hai secret của `admin-users` và thử R2 thật.

## Thêm một trang quản trị

1. Thêm route trong `apps/web/src/routes/_admin/admin/` (vd. `users.tsx` cho `/admin/users`); chạy `pnpm --filter @memox/web exec vite build` để sinh lại route tree rồi commit `routeTree.gen.ts`.
2. Thêm trang vào registry `features/admin/domain/admin-nav.ts` (đường dẫn, vai trò cần, nhóm trong sáu nhóm), biểu tượng và nhãn trong `admin-layout.tsx` (và chuỗi vi/en trong `l10n/messages/admin-system.ts`). Test `nav-routes.contract.test.ts` đỏ khi một route trang dưới `_admin` không thuộc trang nào của menu.
3. Code của trang nằm trong `features/admin/`. `AdminLayout` đã kiểm vai trò admin cho mọi trang con, không cần kiểm lại từng trang.
4. Mọi dữ liệu mới phải có policy RLS dùng `public.is_admin()`; thêm spec vào `e2e/admin.spec.ts` và `e2e/a11y-admin.spec.ts`.

Code của site quản trị được tách chunk theo route và nhỏ (khoảng 8 KB), người học thường không tải nó trừ khi service worker tải trước (nó có nằm trong danh sách precache, chi phí không đáng kể). Nếu sau này site quản trị lớn lên, cân nhắc loại nó khỏi precache (`globIgnores` của workbox) hoặc tách `apps/admin`.

## Thư viện media (WBS 8.2)

Tệp nằm ở Cloudflare R2 (không còn ở Supabase Storage). Trình duyệt chỉ nói chuyện với Edge Function `media` và với URL R2 ký sẵn một lần do function cấp; DB (`media_assets`, `media_uploads`, `media_cleanup_tasks`, `media_type_rules`) giữ metadata, quyền, giấy phép và trạng thái; hàm `service_media_*` chỉ `service_role` gọi được, nhận người thao tác đã xác thực và kiểm lại vai trò. Màn hình chỉ đọc qua `editor_list_media()` và `editor_media_rules()` (loại tệp và giới hạn). Tải lên: xin URL (function kiểm vai trò, loại, dung lượng) → PUT lên R2 → `complete-upload` (function đối chiếu dung lượng, loại và nội dung rồi mới đăng ký). Xuất bản sao chép tệp sang bucket công khai (CDN); media không kiểm giấy phép vì chỉ chứa tài nguyên công khai. Chỉ xoá được bản nháp. Thiết kế đầy đủ, thiết lập Cloudflare, rollback và danh sách kiểm chứng còn BLOCKED: [`media-r2.md`](media-r2.md).

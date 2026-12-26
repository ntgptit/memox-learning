# MemoX — WBS: Nâng cấp xác nhận email và thông báo bảo mật Auth

Kế hoạch triển khai trọn bộ nâng cấp cho hệ thống email xác nhận (Supabase Auth) và trải nghiệm xác nhận tài khoản trong MemoX, tiếp nối bộ 6 mẫu HTML cơ bản đã hợp nhất ở PR #57 (`3bb3523`).

- **Tài liệu liên quan:** [`docs/runbooks/supabase-auth-setup.md`](../runbooks/supabase-auth-setup.md), [`docs/runbooks/class-invite.md`](../runbooks/class-invite.md), [`docs/runbooks/production.md`](../runbooks/production.md), [`DESIGN.md`](../../DESIGN.md).
- **Trạng thái:** ⬜ chưa làm, 🔶 làm một phần, ✅ xong kèm code và test trong repo, `BLOCKED` chờ thao tác ngoài repo (Dashboard/SMTP/PAT của chủ dự án).

## 1. Mục tiêu

1. **Xác nhận được xuyên thiết bị và không bị hỏng bởi bộ lọc quét link:** hỗ trợ `token_hash` + `type` (`verifyOtp`) trên `/auth/callback` và nhập mã OTP 6 chữ số ngay trên màn "Kiểm tra email" của `/register`, đồng thời giữ tương thích ngược hoàn toàn với PKCE (`code`), fragment `type=invite` và Deep Link Capacitor.
2. **Không để người học bị kẹt khi chưa nhận thư:** thêm nút gửi lại email xác nhận kèm đếm ngược 60 giây trên cả màn `/register` (sau khi tạo tài khoản) và màn `/login` (khi gặp lỗi `email_not_confirmed`).
3. **Đa ngôn ngữ và đúng ngữ cảnh MemoX:** email tự chọn `vi` / `en` / `ko` theo `user_metadata.locale`; thư mời vào lớp (`class-invite`) hiển thị rõ tên giáo viên và tên lớp học.
4. **Thông báo bảo mật & tự động đồng bộ:** thêm 3 mẫu Security Notifications (`password_changed`, `email_changed`, `identity_linked`) chuẩn nhận diện MemoX và script đồng bộ tự động từ `supabase/config.toml` + `supabase/templates/` lên Supabase Management API.

## 2. Danh sách Work Package (WBS)

| ID | Nhóm | Task | Tầng | Cỡ | Phụ thuộc | Người làm | Trạng thái |
|---|---|---|---|---|---|---|---|
| `AEM-01` | Nền mẫu email | Bộ 6 mẫu email xác nhận HTML chuẩn nhận diện MemoX (`confirmation`, `recovery`, `invite`, `email_change`, `magic_link`, `reauthentication`), cấu hình `supabase/config.toml` và validator `scripts/check-email-templates.mjs` | Templates / Scripts | M | — | Agent | ✅ PR #57 (`3bb3523`) |
| `AEM-02` | Xuyên thiết bị & chống prefetch | Hỗ trợ `token_hash` + `type` (`verifyOtp`) trên `/auth/callback` (giữ nguyên guard chống ghi đè phiên cho `invite`) + hiển thị mã OTP 6 chữ số (`{{ .Token }}`) trong `confirmation.html` và ô nhập mã xác nhận ngay trên màn `SCR-S-REGISTER` | Web (`features/auth`) + Templates | M | `AEM-01` | Agent | ✅ `auth-search.ts`, `auth-service.ts`, `use-auth-callback.ts`, `use-sign-up-form.ts`, `sign-up-view.tsx`, `confirmation.html` + unit test |
| `AEM-03` | Gửi lại email xác nhận | Thêm `AuthService.resendSignUpConfirmation`, nút gửi lại kèm đếm ngược 60 giây và phản hồi trạng thái trên `SCR-S-REGISTER` (`ST-S-REGISTER-CHECK-EMAIL`) và `SCR-S-LOGIN` (`ST-S-LOGIN-EMAIL-UNCONFIRMED`), đăng ký screen registry và đủ chuỗi `vi`/`en`/`ko` | Web (`features/auth`, `l10n`) + Screen Registry | M | — | Agent | ✅ `use-sign-up-form.ts`, `use-sign-in-form.ts`, `sign-up-view.tsx`, `sign-in-view.tsx`, `l10n/messages/auth.ts`, `docs/screens/*.yaml` + unit test |
| `AEM-04` | Đa ngôn ngữ email (`vi`/`en`/`ko`) | Gửi `options.data.locale` khi đăng ký (`auth.signUp`), đồng bộ `user_metadata.locale` khi đổi ngôn ngữ giao diện ở Cài đặt (`appearance-screen.tsx`), nâng cấp toàn bộ mẫu email dùng nhánh Go template an toàn theo `$lang` (`vi` mặc định, `en`, `ko`) | Web (`auth`, `settings`) + Templates + Scripts | M | `AEM-01` | Agent | ✅ `auth-service.ts`, `use-sign-up-form.ts`, `appearance-screen.tsx`, `supabase/templates/*.html`, `supabase/config.toml` + Go template check & unit test |
| `AEM-05` | Cá nhân hoá thư mời lớp | `supabase/functions/class-invite` đọc tên lớp (`public.classes.name`) và tên giáo viên (`public.user_profiles.display_name`) truyền vào `inviteUserByEmail(..., { redirectTo, data: { invite_kind: 'class', class_name, teacher_name } })`; `invite.html` hiển thị rõ tên giáo viên và tên lớp (fallback lời mời chung cho `admin-users`) | Edge Function (`class-invite`) + Templates | S | `AEM-04` | Agent | ✅ `supabase/functions/class-invite/{index.ts,core/service.ts}`, `invite.html` + `class-invite.test.ts` (19/19) |
| `AEM-06` | Thông báo bảo mật | Tạo 3 mẫu Security Notifications đa ngôn ngữ chuẩn MemoX (`password_changed.html`, `email_changed.html`, `identity_linked.html`), cấu hình `[auth.email.notification.*]` trong `supabase/config.toml` và mở rộng `scripts/check-email-templates.mjs` | Templates + `config.toml` + Scripts | S | `AEM-04` | Agent | ✅ `password_changed.html`, `email_changed.html`, `identity_linked.html`, `config.toml`, `check-email-templates.mjs` + test |
| `AEM-07` | Đồng bộ tự động lên Supabase hosted | Tạo `scripts/sync-supabase-email-templates.mjs` (+ unit test) đọc `supabase/config.toml` & `supabase/templates/*.html`, kiểm hợp lệ rồi dựng payload/gửi `PATCH /v1/projects/{ref}/config/auth` (hỗ trợ `--dry-run`), cập nhật [`supabase-auth-setup.md`](../runbooks/supabase-auth-setup.md) | Scripts + Docs | S | `AEM-01`, `AEM-06` | Agent | ✅ `scripts/sync-supabase-email-templates.mjs`, `.test.mjs`, `--dry-run` (21 trường cấu hình), `supabase-auth-setup.md` |
| `AEM-08` | Vận hành production | Gắn SMTP riêng + DNS SPF/DKIM/DMARC (xác minh gửi tới `@naver.com`), thêm Redirect URL `com.memox.learning://app/auth/callback**` trong Supabase Dashboard, chạy `node scripts/sync-supabase-email-templates.mjs --project-ref zrzibcjffwozemjlmdcp` với `SUPABASE_ACCESS_TOKEN` của chủ dự án | Ops / Supabase Dashboard | S | `AEM-07` | Chủ dự án | `BLOCKED` (chờ quyền Dashboard, SMTP và PAT của chủ dự án) |

## 3. Tiêu chí xong (DoD)

- Mọi trạng thái và hành động mới trên `SCR-S-LOGIN`, `SCR-S-REGISTER`, `SCR-S-AUTH-CALLBACK` được đăng ký trong `docs/screens/*.yaml`, sinh lại `docs/_generated/screen-registry.md` và `ui_inventory validate` đạt 0 lỗi, 0 cảnh báo.
- Toàn bộ chuỗi hiển thị web có đủ `vi`, `en`, `ko` trong `apps/web/src/l10n/messages/auth.ts` (`messages.test.ts` qua); không có comment trong `apps/web/src` (SC49); không có vi phạm `check-ui.mjs` hay `check-structure.mjs`.
- `AuthService`, `useAuthCallback`, `SignUpView`, `SignInView`, `AppearanceScreen`, `class-invite`, `check-email-templates` và `sync-supabase-email-templates` đều có unit test tự động cho cả luồng thành công, lỗi và biên (kể cả bảo vệ không ghi đè phiên đang đăng nhập với lời mời).
- Toàn bộ 9 mẫu HTML trong `supabase/templates/` (6 Auth + 3 Security Notifications) vượt qua `node scripts/check-email-templates.mjs`, giữ dung lượng an toàn dưới ngưỡng cắt của Gmail và tương thích Go `html/template`.

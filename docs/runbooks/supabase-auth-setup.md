# Supabase Auth: cấu hình cho đăng nhập email + mật khẩu

Quyết định: PROJECT_BRIEF D5 (Q3). Code: `apps/web/src/features/auth/`.

## 1. Cài đặt trong Supabase Dashboard

Project `studybloom` (`zrzibcjffwozemjlmdcp`):

1. **Authentication → Sign In / Providers → Email**: bật *Email*, bật **Confirm email**. Khi tắt, đăng ký trả session ngay và app vào thẳng `next`, không có màn "kiểm tra email".
2. **Authentication → URL Configuration** (URL bản deploy: xem [`cloudflare-setup.md`](cloudflare-setup.md) §3 và `wrangler.jsonc`):
   - *Site URL*: `https://memoxlearning.com` (production trên Cloudflare Workers Static Assets, cập nhật 2026-12-26; dev: `http://localhost:5173`).
   - *Redirect URLs*: thêm mọi origin chạy app, kèm đường dẫn callback:
     - `https://memoxlearning.com/auth/callback**`
     - `https://www.memoxlearning.com/auth/callback**`
     - `https://memox-learning.vercel.app/auth/callback**` (bản Vercel cũ, đã tạm dừng từ 2026-12-26)
     - `http://localhost:5173/**` (dev) và `http://localhost:4173/auth/callback**` (`vite preview`)
     - `com.memox.learning://app/auth/callback**`: app Android/iOS (Capacitor). Link trong email mở thẳng app qua scheme này ([`capacitor-setup.md`](capacitor-setup.md) §Deep link). Đã thêm vào project.
   Thiếu mục này thì Supabase bỏ `emailRedirectTo` và gửi link về Site URL, nên `/auth/callback` không nhận được `code`.
3. **Mật khẩu & OTP**: mật khẩu tối thiểu `8` ký tự (khớp `PASSWORD_MIN_LENGTH` trong `auth-forms.ts`), OTP `6` chữ số (`mailer_otp_length = 6`, hạn `3600` giây). Có thể bật *Leaked password protection*; app hiện lỗi `weak_password` thành "Mật khẩu quá yếu hoặc từng bị lộ".
4. **SMTP**: đã cấu hình Custom SMTP bằng **Resend** (`smtp.resend.com:465`, `MemoX <no-reply@mail.memoxlearning.com>`, `smtp_max_frequency = 60`, DKIM/SPF Verified trên Cloudflare, region Tokyo `ap-northeast-1`, đã xác minh 2026-12-26 gửi nhận thực tế qua `@hotmail.com`).

## 2. Luồng

| Use case | App gọi | Link email về | Sau đó |
|---|---|---|---|
| Đăng ký | `auth.signUp` + `emailRedirectTo=/auth/callback?next=<next>` + `data.locale` | `/auth/callback?code=…&next=…`, `/auth/callback?token_hash=…&type=signup`, hoặc nhập mã 6 chữ số (`verifyOtp`) trên màn "Kiểm tra email" | `exchangeCodeForSession` / `verifyOtp` → `next`; gửi lại bằng `auth.resend({ type: 'signup' })` |
| Quên mật khẩu | `auth.resetPasswordForEmail` + `redirectTo=/auth/callback?next=/reset-password` | `/auth/callback?code=…` hoặc `/auth/callback?token_hash=…&type=recovery` | `/reset-password` (session khôi phục) → `auth.updateUser({ password })` → `/` |
| Đổi mật khẩu (Cài đặt) | `auth.signInWithPassword` với mật khẩu hiện tại, rồi `auth.updateUser({ password })` | | Giữ đăng nhập; sai mật khẩu hiện tại → "Mật khẩu hiện tại không đúng" |
| Link hỏng / hết hạn / mở ở trình duyệt khác | | | `/login?error=callback` kèm thông báo (đăng ký mới có thể nhập mã 6 chữ số trong thư trên mọi thiết bị) |

PKCE lưu `code_verifier` trong localStorage của trình duyệt đã gửi yêu cầu, nên liên kết PKCE cần mở cùng trình duyệt; nếu mở email trên thiết bị khác khi đăng ký, người học có thể nhập mã xác nhận 6 chữ số ngay trên màn "Kiểm tra email" (hoặc dùng đường dẫn `/auth/callback?token_hash=…&type=…`).

## 3. Kiểm tra tay (chưa có e2e gọi Supabase thật)

1. `pnpm dev`, mở `/register`, đăng ký bằng email thật → thấy "Kiểm tra email của bạn" kèm ô nhập mã 6 chữ số và nút "Gửi lại email xác nhận".
2. Mở link trong email (cùng trình duyệt) hoặc nhập mã 6 chữ số (mọi thiết bị) → về `/`, thấy "Đang đăng nhập bằng …".
3. Đăng xuất → về `/login`. Đăng nhập lại bằng mật khẩu (nếu email chưa xác nhận sẽ thấy nút gửi lại ngay trong thông báo).
4. `/forgot-password` → nhận email → link → `/reset-password` → đổi mật khẩu → toast "Đã đổi mật khẩu".
5. Đăng ký lại bằng email đã có tài khoản → form báo "Email này đã được đăng ký.", không hiện "Kiểm tra email". Supabase không gửi thư trong trường hợp này (log ghi `user_repeated_signup`, không có `mail.send`).
6. Kiểm thư đi qua SMTP nào: đọc log Auth (MCP Supabase `query_logs`, hoặc Dashboard → Logs → Auth), lọc `source = 'auth_logs'` và `JSONExtractString(event_message, 'event') = 'mail.send'`. Trường `mail_from` phải là địa chỉ của domain mình; `noreply@mail.app.supabase.io` nghĩa là SMTP riêng chưa có hiệu lực. Thư thử gửi tới cả một địa chỉ ngoài Gmail (ví dụ @naver.com): 2026-12-16 thư từ SMTP mặc định vẫn tới Gmail trong 79 giây nhưng không tới @naver.com, nên chỉ thử Gmail thì không thấy lỗi.

## 4. Mẫu email xác nhận và thông báo bảo mật (`supabase/templates/`)

Toàn bộ 9 mẫu email đa ngôn ngữ (`vi` mặc định, `en`, `ko` theo `user_metadata.locale`) của MemoX nằm trong `supabase/templates/` và đã được gắn trong `supabase/config.toml` cho môi trường local (`supabase stop && supabase start`). Kiểm tra tính hợp lệ bằng `node scripts/check-email-templates.mjs` (chạy trong `pnpm test:scripts`).

| Mục trong Dashboard (*Authentication → Emails → Templates*) | Loại | File nguồn | Dùng cho chức năng |
|---|---|---|---|
| **Confirm signup** | Auth | `supabase/templates/confirmation.html` | Đăng ký mới (`/register` → `auth.signUp`), kèm liên kết và mã OTP 6 chữ số (`{{ .Token }}`) |
| **Reset password** | Auth | `supabase/templates/recovery.html` | Quên mật khẩu (`/forgot-password` → `resetPasswordForEmail`) |
| **Invite user** | Auth | `supabase/templates/invite.html` | Mời tài khoản quản trị (`admin-users`) và mời học viên vào lớp (`class-invite`, hiển thị tên giáo viên & tên lớp từ `.Data`) |
| **Change email address** | Auth | `supabase/templates/email_change.html` | Xác nhận đổi địa chỉ email đăng nhập |
| **Magic link** | Auth | `supabase/templates/magic_link.html` | Đăng nhập bằng liên kết một lần |
| **Confirm reauthentication** | Auth | `supabase/templates/reauthentication.html` | Mã OTP xác thực lại cho thao tác bảo mật |
| **Password changed** | Security | `supabase/templates/password_changed.html` | Thông báo khi mật khẩu tài khoản thay đổi |
| **Email address changed** | Security | `supabase/templates/email_changed.html` | Thông báo khi email đăng nhập thay đổi (`{{ .OldEmail }}` → `{{ .Email }}`) |
| **Identity linked** | Security | `supabase/templates/identity_linked.html` | Thông báo khi liên kết thêm phương thức đăng nhập (`{{ .Provider }}`) |

**Đồng bộ lên Supabase hosted (chủ dự án thực hiện):**
1. Kiểm tra trước không gọi mạng: `node scripts/sync-supabase-email-templates.mjs --dry-run`
2. Đẩy toàn bộ 9 mẫu (tiêu đề, nội dung HTML và bật 3 thông báo bảo mật) qua Management API:
   `SUPABASE_ACCESS_TOKEN=<pat> node scripts/sync-supabase-email-templates.mjs --project-ref zrzibcjffwozemjlmdcp`
3. Hoặc dán thủ công từng mục vào **Dashboard → Authentication → Emails → Templates** theo `supabase/config.toml` và `supabase/templates/*.html`.



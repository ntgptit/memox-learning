# Supabase Auth: cấu hình cho đăng nhập email + mật khẩu

Quyết định: PROJECT_BRIEF D5 (Q3). Code: `apps/web/src/features/auth/`.

## 1. Cài đặt trong Supabase Dashboard

Project `studybloom` (`zrzibcjffwozemjlmdcp`):

1. **Authentication → Sign In / Providers → Email**: bật *Email*, bật **Confirm email**. Khi tắt, đăng ký trả session ngay và app vào thẳng `next`, không có màn "kiểm tra email".
2. **Authentication → URL Configuration** (URL của bản deploy Vercel: xem [`vercel-setup.md`](vercel-setup.md) §4):
   - *Site URL*: địa chỉ chính của app (dev: `http://localhost:5173`; production: `https://memox-learning.vercel.app`, domain Vercel vì chưa mua tên miền; đổi khi có tên miền riêng, WBS 6.4).
   - *Redirect URLs*: thêm mọi origin chạy app, kèm đường dẫn callback:
     - `http://localhost:5173/auth/callback**`
     - `http://localhost:4173/auth/callback**` (`vite preview`)
     - `https://memox-learning.vercel.app/auth/callback**` (production trên Vercel; thêm tên miền riêng khi có).
     - `com.memox.learning://app/auth/callback**`: app Android/iOS (Capacitor). Link trong email mở thẳng app qua scheme này ([`capacitor-setup.md`](capacitor-setup.md) §Deep link). **Chưa thêm** vào project (cần chủ dự án làm trong Dashboard); thiếu thì link email của app về Site URL trên web.
   Thiếu mục này thì Supabase bỏ `emailRedirectTo` và gửi link về Site URL, nên `/auth/callback` không nhận được `code`.
3. **Mật khẩu**: tối thiểu 8 ký tự, khớp `PASSWORD_MIN_LENGTH` trong `auth-forms.ts`. Có thể bật *Leaked password protection*; app hiện lỗi `weak_password` thành "Mật khẩu quá yếu hoặc từng bị lộ".
4. **SMTP**: SMTP mặc định của Supabase chỉ gửi được vài email mỗi giờ và chỉ tới thành viên trong team. Trước khi cho người dùng thật đăng ký, cấu hình SMTP riêng (*Authentication → Emails → SMTP Settings*).

## 2. Luồng

| Use case | App gọi | Link email về | Sau đó |
|---|---|---|---|
| Đăng ký | `auth.signUp` + `emailRedirectTo=/auth/callback?next=<next>` | `/auth/callback?code=…&next=…` | `exchangeCodeForSession` → `next` |
| Quên mật khẩu | `auth.resetPasswordForEmail` + `redirectTo=/auth/callback?next=/reset-password` | như trên | `/reset-password` (session khôi phục) → `auth.updateUser({ password })` → `/` |
| Đổi mật khẩu (Cài đặt) | `auth.signInWithPassword` với mật khẩu hiện tại, rồi `auth.updateUser({ password })` | | Giữ đăng nhập; sai mật khẩu hiện tại → "Mật khẩu hiện tại không đúng" |
| Link hỏng / hết hạn / mở ở trình duyệt khác | | | `/login?error=callback` kèm thông báo |

PKCE lưu `code_verifier` trong localStorage của trình duyệt đã gửi yêu cầu, nên link phải mở trên cùng trình duyệt đó. Mở chỗ khác sẽ rơi vào dòng cuối của bảng.

## 3. Kiểm tra tay (chưa có e2e gọi Supabase thật)

1. `pnpm dev`, mở `/register`, đăng ký bằng email thật → thấy "Kiểm tra email của bạn".
2. Mở link trong email (cùng trình duyệt) → về `/`, thấy "Đang đăng nhập bằng …".
3. Đăng xuất → về `/login`. Đăng nhập lại bằng mật khẩu.
4. `/forgot-password` → nhận email → link → `/reset-password` → đổi mật khẩu → toast "Đã đổi mật khẩu".
5. Đăng ký lại bằng email đã có tài khoản → form báo "Email này đã được đăng ký.", không hiện "Kiểm tra email". Supabase không gửi thư trong trường hợp này (log ghi `user_repeated_signup`, không có `mail.send`).
6. Kiểm thư đi qua SMTP nào: đọc log Auth (MCP Supabase `query_logs`, hoặc Dashboard → Logs → Auth), lọc `source = 'auth_logs'` và `JSONExtractString(event_message, 'event') = 'mail.send'`. Trường `mail_from` phải là địa chỉ của domain mình; `noreply@mail.app.supabase.io` nghĩa là SMTP riêng chưa có hiệu lực. Thư thử gửi tới cả một địa chỉ ngoài Gmail (ví dụ @naver.com): 2026-12-16 thư từ SMTP mặc định vẫn tới Gmail trong 79 giây nhưng không tới @naver.com, nên chỉ thử Gmail thì không thấy lỗi.

## 4. Mẫu email xác nhận (`supabase/templates/`)

Toàn bộ mẫu email xác nhận của MemoX nằm trong `supabase/templates/` và đã được gắn trong `supabase/config.toml` cho môi trường local (`supabase stop && supabase start`). Kiểm tra tính hợp lệ của biến Go template và quy ước giao diện bằng `node scripts/check-email-templates.mjs` (chạy trong `pnpm test:scripts`).

| Mục trong Dashboard (*Authentication → Emails → Templates*) | File nguồn | Tiêu đề (*Subject*) | Dùng cho chức năng |
|---|---|---|---|
| **Confirm signup** | `supabase/templates/confirmation.html` | `Xác nhận email đăng ký MemoX` | Đăng ký mới (`/register` → `auth.signUp`) |
| **Reset password** | `supabase/templates/recovery.html` | `Đặt lại mật khẩu MemoX` | Quên mật khẩu (`/forgot-password` → `resetPasswordForEmail`) |
| **Invite user** | `supabase/templates/invite.html` | `Bạn được mời tham gia MemoX` | Mời tài khoản quản trị (`admin-users`) và mời học viên vào lớp (`class-invite`) |
| **Change email address** | `supabase/templates/email_change.html` | `Xác nhận đổi địa chỉ email MemoX` | Xác nhận đổi địa chỉ email đăng nhập |
| **Magic link** | `supabase/templates/magic_link.html` | `Liên kết đăng nhập MemoX` | Đăng nhập bằng liên kết một lần |
| **Confirm reauthentication** | `supabase/templates/reauthentication.html` | `{{ .Token }} là mã xác thực MemoX của bạn` | Mã OTP xác thực lại cho thao tác bảo mật |

**Áp lên Supabase hosted (chủ dự án thực hiện):** vào **Dashboard → Authentication → Emails → Templates**, chọn lần lượt từng mục trong bảng trên, nhập đúng **Subject** và dán toàn bộ nội dung HTML của file tương ứng vào ô **Message (Body)** rồi bấm **Save** (hoặc đẩy bằng Supabase CLI khi liên kết project). Mọi mẫu đều giữ nguyên `{{ .ConfirmationURL }}` (khớp luồng PKCE và fragment `type=invite` của `/auth/callback`) hoặc `{{ .Token }}` cho xác thực lại.


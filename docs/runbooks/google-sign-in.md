# Đăng nhập bằng Google: cấu hình và kiểm tay

Thiết kế: [`2026-12-17-google-sign-in-design.md`](../product/features/2026-12-17-google-sign-in-design.md). Code đã có trong app và Edge Function `media`; các bước dưới đây là việc của chủ dự án (cần quyền Google Cloud và Supabase). Không đặt client secret vào repo hay biến `VITE_*`.

## 1. Google Cloud

1. [OAuth consent screen](https://console.cloud.google.com/apis/credentials/consent) (Google Cloud Console → APIs & Services): loại External, tên app MemoX, email hỗ trợ, phạm vi mặc định (`openid`, `email`, `profile`). Đưa app sang Production khi cho mọi người dùng.
2. [Credentials](https://console.cloud.google.com/apis/credentials) → Create credentials → OAuth client ID → Web application.
   - Authorized JavaScript origins: `https://memox-learning.vercel.app` (production, [`production.md`](production.md)) và `http://localhost:5173` khi cần thử local.
   - Authorized redirect URIs: `https://zrzibcjffwozemjlmdcp.supabase.co/auth/v1/callback`.
3. Giữ Client ID và Client secret cho bước 2.

## 2. Supabase (project `zrzibcjffwozemjlmdcp`, dùng chung với StudyBloom v1)

1. [Authentication → Sign In / Providers](https://supabase.com/dashboard/project/zrzibcjffwozemjlmdcp/auth/providers) → Google: bật, dán Client ID và Client secret.
2. [Authentication → URL Configuration](https://supabase.com/dashboard/project/zrzibcjffwozemjlmdcp/auth/url-configuration) → Redirect URLs: `https://memox-learning.vercel.app/auth/callback**` (domain production từ 2026-12-21; đã có, đo 2026-12-22, sổ lỗi `2026-12-22-google-sign-in-returns-to-old-domain`; domain cũ `https://study-bloom-mu.vercel.app` không còn trong danh sách); thêm mẫu preview Vercel `https://*-<team>.vercel.app/auth/callback` và `http://localhost:5173/auth/callback`. Thiếu dòng này thì Google đăng nhập xong sẽ quay về Site URL thay vì `/auth/callback`.
3. Giữ nguyên "Confirm email" đang bật (cùng trang Sign In / Providers, mục Email): tự liên kết tài khoản cũ chỉ an toàn khi email đã xác nhận.
4. Áp migration `20261217130000_create_provider_profile_routines.sql` và deploy lại Edge Function `media` (action mới `import-provider-avatar`): **đã làm 2026-12-17** (xem Trạng thái).
5. Bật provider ảnh hưởng cả StudyBloom v1 (chỉ thêm một cách đăng nhập, không đổi dữ liệu).

Local (`supabase start`): đặt `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET` trong môi trường, đổi `enabled = true` ở `[auth.external.google]` của `supabase/config.toml` trên máy (không commit).

## 3. Kiểm tay sau khi cấu hình

| # | Kịch bản | Mong đợi |
|---|---|---|
| 1 | Tài khoản email + mật khẩu có sẵn (đã xác nhận), chưa đặt tên và ảnh, bấm "Tiếp tục với Google" cùng email | Vào đúng tài khoản cũ (bộ thẻ, tiến độ còn nguyên); tên và ảnh Google xuất hiện sau vài giây |
| 2 | Tài khoản có sẵn đã tự đặt tên và ảnh | Tên và ảnh giữ nguyên |
| 3 | Email Google chưa từng đăng ký | Tài khoản mới, có tên và ảnh Google |
| 4 | Tài khoản bị khoá (`fc_accounts_deactivate_user`) | Bị từ chối, quay về `/login` với thông báo liên kết không hợp lệ |
| 5 | Bấm Google rồi huỷ trên trang Google | Quay về `/login` với thông báo liên kết không hợp lệ |
| 6 | Tài khoản email **chưa xác nhận** trùng email Google | Ghi kết quả thật vào đây. Nếu dữ liệu của tài khoản chưa xác nhận bị gắn vào người đăng nhập Google mà Supabase không xoá mật khẩu cũ thì báo agent: cần chặn |
| 7 | Đăng nhập Google ngay sau một lần deploy (trình duyệt còn bản PWA cũ), rồi mở lại app | Ảnh có ở lần mở app kế tiếp: `select count(*) from public.user_avatars where user_id = '<id>'` trả 1, Cài đặt → Tài khoản hiện ảnh. Sổ lỗi `2026-12-17-google-avatar-not-imported-callback-on-stale-pwa-build` |

Ảnh hiện ở Cài đặt → Tài khoản và trang /menu (nút tài khoản trên thanh trên cùng chỉ hiện chữ cái đầu). Việc nhập ảnh chạy mỗi lần app mở với phiên Google, không chỉ ở /auth/callback. Ảnh không hiện ở kịch bản 1, 3 hoặc 7: xem [log của function `media`](https://supabase.com/dashboard/project/zrzibcjffwozemjlmdcp/functions/media/logs) (`media.provider_avatar_unreachable`, `media.provider_avatar_refused`) và log thiết bị `auth-callback` ở trang Nhật ký lỗi của admin.

## Trạng thái

- Code, test SQL (`supabase/tests/sql/provider-profile.test.sql`), test function (`core/provider-avatar.test.ts`), test web (`features/auth`): xong trên nhánh, chạy với R2 và Google giả.
- 2026-12-17, trên project thật (trước khi merge PR, theo yêu cầu chủ dự án): áp migration `20261217130000` (version ghi đúng tên file trong `supabase_migrations.schema_migrations`; đọc lại quyền: hai hàm `_service` chỉ `service_role`, `fc_accounts_fill_my_profile_from_provider` cho `authenticated`); deploy `media` version 21 (`verify_jwt` bật) từ nhánh `claude/epic-volta-atag7p`, bản trước (v20) giống hệt `main`; tải lại bản đã deploy, 14 file khớp repo (chỉ khác dòng trống cuối `r2-storage.ts`). Gọi thử không có phiên: 401 `unauthenticated` từ handler (function khởi động, cấu hình đủ).
- Bước 1, bước 2 mục 1–2 và bảng kiểm tay: **chưa chạy** (chờ chủ dự án cấu hình). Mục 10 của bảng BLOCKED trong [`media-r2.md`](media-r2.md).

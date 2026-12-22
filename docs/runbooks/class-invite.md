# Mời học viên vào lớp bằng e-mail

Edge Function `class-invite` (`supabase/functions/class-invite/`) và phần cơ sở dữ liệu của nó
(`supabase/migrations/20261125020000_create_class_email_invites.sql`). Nghiệp vụ: `docs/product/features/edu-platform.md` E14, E20, E37, §5.4, AC-14, AC-26.
Mã lớp và link mời không đi qua đây và không tính hạn mức.

## Luồng

1. Giáo viên gọi function (POST, `{action: "invite", classId, email}`, JWT của họ). Function xác minh JWT với Auth, tra xem địa chỉ có tài khoản chưa.
2. `fc_classes_take_invite_quota` (chỉ service role): kiểm người gọi dạy lớp đó, lớp chưa lưu trữ, trung tâm không bị đình chỉ, rồi lấy một chỗ của hạn mức. Hết hạn mức thì dừng, chưa gửi gì.
3. Địa chỉ **có tài khoản**: không gửi thư, tạo lời mời chờ gắn `invitee_user_id`; học viên thấy trong app (`fc_classes_list_my_class_invites`) và bấm nhận (`fc_classes_accept_class_invite`).
   Địa chỉ **chưa có tài khoản**: `inviteUserByEmail`, rồi tạo lời mời chờ giữ `email_hash`; khi người đó đã xác nhận e-mail và mở danh sách lời mời thì lời mời được gắn vào tài khoản.
4. Gửi thư lỗi thì trả lại chỗ của hạn mức (E37). Giáo viên luôn nhận cùng một câu trả lời `{status: "sent"}` ở cả hai trường hợp.

Lời mời hết hạn sau 14 ngày; giáo viên thu hồi bằng `fc_classes_revoke_class_invite` như link.

## Hạn mức (admin đổi ở `app_settings`, có hiệu lực ngay, không cần deploy)

| Khoá | Mặc định | Ý nghĩa |
|---|---|---|
| `limits.class_invites_per_teacher_day` | 50 | mỗi giáo viên mỗi ngày (UTC), mọi lớp và trung tâm; `0` tắt tính năng |
| `limits.class_invites_system_day` | 2000 | cả hệ thống mỗi ngày (con số tạm, chưa chốt với chủ dự án) |
| `limits.class_invite_resend_hours` | 24 | cùng một địa chỉ, cùng một lớp, gửi lại sau chừng này giờ |

Hạn mức mỗi giáo viên lấy bằng một câu `insert … on conflict do update … where sent < limit`, nên hai yêu cầu đồng thời ở chỗ cuối không cùng qua (`scripts/test-db.sh` có kiểm tra đua nhau). Hạn mức tổng cộng dồn dưới một khoá advisory.

## Việc của chủ dự án trước khi dùng thật (agent không làm)

- Deploy: `supabase functions deploy class-invite --project-ref zrzibcjffwozemjlmdcp` (đã deploy bản đầu ngày 2026-12-22, `deno check` qua).
- Link trong thư mời về `/auth/callback` với phiên trong fragment (`type=invite`); app mở phiên rồi đưa tới `/reset-password` để đặt mật khẩu, và từ chối khi máy đang đăng nhập.
- Secret: `CLASS_INVITE_ALLOWED_ORIGINS` (các origin của app, không `*`); `INVITE_REDIRECT_URL` đã có cho `admin-users` (dùng chung).
- SMTP riêng trong cấu hình Auth: SMTP mặc định của Supabase gửi rất ít thư mỗi giờ (spec §5.4). Chưa có SMTP thì chỉ lời mời cho tài khoản đã có chạy tốt.
- Kiểm hành vi `inviteUserByEmail` với e-mail đã đăng ký trên project thật (tiêu chí chấp nhận của `WBS-EDU-BE-027`; code xử lý cả hai kiểu trả lời: lỗi 422/"already registered" thì coi như có tài khoản).
- Áp migration lên project (cần chủ dự án đồng ý).

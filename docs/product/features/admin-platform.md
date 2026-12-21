# MemoX — Nghiệp vụ nền tảng Admin

> **Trạng thái: đã duyệt (chủ dự án, 2026-11-11).** Luật còn ghi **⚠** là điểm chưa chốt, cần xác nhận trước khi làm. Kế hoạch triển khai: [`wbs.md`](../../plans/wbs.md) mốc **M7..M10**. Miền Khảo thí TOPIK có tài liệu riêng: [`topik-exam-domain.md`](topik-exam-domain.md).

Tài liệu mô tả Admin cần quản lý những gì và theo luật nào. Không mô tả cách code; cách thêm trang admin nằm ở [`infrastructure/admin-site.md`](../../runbooks/admin-site.md).

---

## 1. Mục tiêu và phạm vi

Mở rộng Admin từ một trang xem nhật ký lỗi thành **nền tảng quản lý học tập và thi thử** cho người vận hành, biên tập viên và người chấm.

**Chốt phạm vi:** làm ngay **Phase 1 – Admin Foundation** (M7). Đồng thời viết tài liệu kiến trúc dữ liệu TOPIK trước khi có bất kỳ bảng TOPIK nào. Chưa tạo bảng TOPIK khi chưa bắt đầu làm chức năng thi thử.

**Không nằm trong phạm vi:** ứng dụng admin tách riêng (Next.js hoặc backend riêng), người chấm (human grading), Community Review, đề TOPIK chính thức khi chưa có quyền sử dụng, đổi cơ chế flashcard/SRS.

**Phạm vi TOPIK (chốt 2026-11-09):** TOPIK I và II Listening/Reading nằm trong phạm vi, chấm tự động bằng đáp án chuẩn. TOPIK II Writing để dành giai đoạn sau; AI chấm Writing là **OPEN / DEFERRED**; người chấm thủ công và Community Review ngoài phạm vi hiện tại (bảng đầy đủ ở [`topik-exam-domain.md`](topik-exam-domain.md) §4.5). **Ưu tiên trước mắt:** Admin Foundation → ngân hàng câu hỏi → tạo đề thi → chấm trắc nghiệm tự động.

## 2. Hiện trạng đã xác minh trong repo

| Đã có | Chưa có |
|---|---|
| Site `/admin` riêng (`_admin` + `AdminLayout`), cùng app `apps/web` | Quản lý người dùng, vai trò ngoài `admin` |
| `public.is_admin()` đọc `app_metadata.role`, dùng trong RLS | Dashboard, thống kê tổng hợp |
| Trang "Nhật ký lỗi" (`client_logs`): lọc theo mức, thời gian, thiết bị | Audit log thao tác admin |
| Chuyển site học ↔ quản trị, trang mặc định sau đăng nhập | Bộ thẻ mẫu, media, phân loại học liệu |
| | Toàn bộ miền TOPIK (câu hỏi, đề, bài làm, chấm) |

Các mục "chưa có" là chức năng **mới**, không phải mở rộng trang đã làm.

## 3. Cấu trúc Admin: 6 nhóm

Menu của site quản trị, theo đúng thứ tự hiện ra. Nguồn trong code: `apps/web/src/features/admin/domain/admin-nav.ts`.

| Nhóm | Trang (theo thứ tự) | Quyền xem |
|---|---|---|
| Tổng quan | Tổng quan | admin |
| Người dùng và tổ chức | Người dùng, Vai trò và quyền, Trung tâm, Hỗ trợ | admin |
| Học liệu | Bộ thẻ mẫu, Phân loại, Nguồn, Media, Truyện, Bình luận truyện | admin; editor thấy Phân loại, Nguồn, Media, Truyện |
| Khảo thí | Đề thi, Template nhóm câu, Kỳ thi và hình thức, Khung đề và thang điểm | admin; editor thấy Đề thi, Kỳ thi và hình thức, Khung đề và thang điểm (hai trang sau chỉ xem; TPK-BPR-02, TPK-BPR-05) |
| Kinh doanh | Gói Premium | admin |
| Hệ thống | Danh mục, Cấu hình, Nhật ký lỗi, Lịch sử thao tác | admin |

"admin" gồm cả super admin.

**ADM-NAV-01.** Menu chỉ hiện module đã triển khai và người dùng có quyền; không hiện mục "sắp có".
**ADM-NAV-02.** Mỗi module có quyền riêng (§4); ẩn mục ở giao diện chỉ là tiện lợi, quyền thật do RLS/RPC quyết định (như hiện nay).
**ADM-NAV-03 (menu thu gọn, chủ dự án 2026-12-12).** Nhóm có từ hai trang hiện được với người xem có hàng tiêu đề (icon, tên nhóm) bấm để mở hoặc thu gọn. Nhóm chỉ có một trang hiện được thì trang đó là mục cấp đầu mang icon của nhóm, không có tiêu đề nhóm. Lúc vào site chỉ nhóm của trang đang xem mở; đi tới một trang thuộc nhóm đang thu gọn thì nhóm đó mở, các nhóm khác giữ nguyên. Trạng thái mở không lưu giữa các lần tải trang. Mục trong nhóm không có icon.

## 4. Vai trò và quyền

| Vai trò | Làm được | Phase |
|---|---|---|
| `super_admin` | Là một vai trò trong bảng `roles` (không hardcode tài khoản). Có mọi quyền của `admin` và là **duy nhất** gán/thu hồi vai trò `admin`, vô hiệu hoá/xoá tài khoản admin. Chỉ cấp bằng SQL (`grant_super_admin`), không qua giao diện | có sẵn |
| `admin` | Toàn bộ site quản trị: soạn và duyệt học liệu/đề, gán/thu hồi vai trò (ở trang Người dùng), xem audit log, cấu hình | có sẵn |
| `editor` (biên tập viên) | Soạn học liệu, câu hỏi, đề ở dạng bản nháp; không xuất bản, không đổi quyền, không xem user | 2 |

**ADM-ROLE-01.** Gán và thu hồi vai trò làm ở trang Người dùng, qua RPC được bảo vệ. Mọi `admin` gán/thu hồi được vai trò thường (vd. `editor`); riêng vai trò **`admin` chỉ `super_admin` gán hoặc thu hồi** (chốt 2026-11-10, cả giao diện lẫn RPC). Vai trò `super_admin` không gán/thu hồi qua API. Mọi lần đổi ghi audit log (ADM-AUD-01).
**ADM-ROLE-02 (đã chốt 2026-11-09: dùng bảng roles).** Vai trò lưu trong bảng, không lưu ở `app_metadata`. Một tài khoản có thể giữ nhiều vai trò.
- `roles`: danh mục vai trò. Cột: `code` (khoá, vd. `admin`, `editor`), `name`, `description`, `is_system` (vai trò hệ thống không xoá/đổi mã được), `created_at`.
- `user_roles`: gán vai trò. Cột: `user_id`, `role_code`, `granted_by`, `granted_at`; khoá chính (`user_id`, `role_code`).
- Chỉ đọc/ghi qua RLS dùng hàm kiểm quyền và RPC; người học không đọc được. Ghi `user_roles` chỉ qua RPC gán/thu hồi (ADM-ROLE-01), cùng transaction với audit log.
- `public.is_admin()` đọc từ `user_roles` thay vì JWT. Chuyển tiếp: migration chép các tài khoản có `app_metadata.role = 'admin'` vào `user_roles` rồi mới đổi hàm; sau đó `app_metadata.role` không còn được tin. Việc xoá claim cũ ghi ở `infrastructure/admin-site.md`.
- Seed: hai vai trò hệ thống `admin`, `editor`. Không có `grader` vì không có người chấm (chốt 2026-11-09); bảng `roles` cho phép thêm vai trò sau này mà không đổi cấu trúc.
**ADM-ROLE-03.** Không thu hồi được vai trò `admin` cuối cùng của hệ thống, và admin không tự thu hồi quyền của chính mình.
**ADM-ROLE-05 (vai trò `super_admin`, chốt 2026-11-10, thay cơ chế "tài khoản chủ").** Không còn bảng hay tài khoản được đặt riêng: tài khoản tối cao là tài khoản **giữ vai trò `super_admin`** trong bảng `user_roles`. Tài khoản super admin hiện tại là `<email-chủ-dự-án>` (migration `20261110180000_super_admin_role.sql` cấp vai trò cho tài khoản này nếu đã tồn tại; sau đó dùng `select public.grant_super_admin('<e-mail>')` trong SQL Editor).
- **Super admin có mọi quyền của `admin`** (soạn/duyệt học liệu, người dùng, nhật ký, cấu hình, lịch sử thao tác): `is_admin()` và `is_content_editor()` tính cả `super_admin`, và một trigger luôn giữ kèm dòng `admin` cho tài khoản super admin (cấp `super_admin` thì tự có `admin`; không xoá được dòng `admin` của nó khi tài khoản còn). Ngoài ra chỉ nó gán/thu hồi vai trò `admin` và vô hiệu hoá/xoá cứng tài khoản đang giữ `admin` (ADM-USR-03/04). Admin thường không động tới tài khoản admin khác.
- Không ai đổi được super admin qua giao diện hay RPC: không gán/thu hồi `super_admin`, tài khoản super admin không là đích của vô hiệu hoá/xoá, vai trò `admin` của nó không bị thu hồi; không ai tự vô hiệu hoá/xoá mình.
- Quyền này nằm trong RPC phía server (`is_super_admin()`), không ở giao diện.
**ADM-ROLE-06 (trang Vai trò và quyền, 2026-11-22).** `/admin/roles` (admin và super admin): mỗi vai trò một thẻ (mô tả, số người giữ, các quyền nó mang), rồi danh sách người giữ vai trò đang chọn kèm nút thu hồi, và "Gán vai trò" theo e-mail. Bảng quyền là phần mô tả chỉ để xem (`domain/role-permissions.ts`, đối chiếu bảng ở §4); quyền thật vẫn do RLS và RPC quyết định. RPC `admin_list_roles`, `admin_list_role_holders`, `admin_grant_role_by_email`; việc gán/thu hồi vẫn đi qua `admin_grant_role` / `admin_revoke_role` nên giữ nguyên mọi luật ADM-ROLE-01..05 và audit. Nút thu hồi và vai trò gán được chỉ hiện đúng với người xem (`admin` chỉ super admin, `super_admin` không bao giờ).
**ADM-ROLE-07 (vai trò tuỳ chỉnh, P5 5c, chốt 2026-12-12 và 2026-12-13).** Người có `roles.manage` (admin, super admin, hoặc vai trò tuỳ chỉnh mang quyền này) tạo vai trò bằng cách đặt tên (1–64 ký tự, không trùng tên vai trò khác bất kể hoa thường), mô tả (≤ 500) và ghép quyền; mã vai trò do server sinh (`custom_` + 8 ký tự hex), không đổi. Thiết kế: [`docs/plans/2026-12-12-admin-permissions-design.md`](../../plans/2026-12-12-admin-permissions-design.md) §12–§13.
- "Quyền quản trị" là mọi quyền trừ `teach.personal`; `teach.personal` không vào vai trò tuỳ chỉnh.
- Chỉ đưa vào vai trò những quyền người làm đang giữ. Sửa, xoá, gán, thu hồi một vai trò cần giữ mọi quyền quản trị của vai trò đó (`42501`); vai trò hệ thống không xoá (`23514`).
- Quyền của hai vai trò hệ thống `editor` và `teacher` sửa được trên trang Vai trò (chủ dự án chốt 2026-12-15), cùng luật bao phủ ở trên; tên, mô tả, mã giữ nguyên; `teacher` luôn giữ `teach.personal` (EDU-ROLE-01) và `teach.personal` không vào vai trò nào khác. `super_admin` và `admin` chỉ đổi bằng migration (`23514`), để không ai tự khoá mình khỏi site quản trị.
- Thao tác trên một tài khoản (sửa hồ sơ, vô hiệu hoá, kích hoạt lại, xoá, mời, gửi đặt lại mật khẩu) cần giữ mọi quyền quản trị mà tài khoản đó giữ (`42501`), thêm vào luật ADM-ROLE-05.
- Xoá vai trò đang có người giữ: thu hồi khỏi mọi người giữ, sau hộp xác nhận; audit ghi danh sách người giữ.
- Ai giữ ít nhất một quyền quản trị (kể cả qua vai trò tuỳ chỉnh) không thấy quảng cáo; giáo viên vẫn thấy.
- Giao diện (5c-2, thiết kế §14): form tạo/sửa ở trang riêng (`/admin/roles/new`, `/admin/roles/$code/edit`) chỉ liệt kê quyền người làm đang giữ; trang Vai trò có Tạo, Sửa, Xoá (Biên tập viên, Giáo viên: Sửa quyền, không Xoá); Gán vai trò chọn người dùng bằng ô tìm theo tên hoặc e-mail (gợi ý khi gõ), không gõ tay e-mail; trang người dùng liệt kê vai trò tuỳ chỉnh theo tên. Nút nào server sẽ từ chối theo các luật trên thì tắt kèm lý do, không để bấm rồi mới báo lỗi.
- RPC `fc_accounts_save_role`, `fc_accounts_delete_role`; test `supabase/tests/sql/custom-roles.test.sql`.
**ADM-ROLE-04.** Service role không bao giờ có trong frontend. Việc cần quyền cao (vô hiệu hoá hoặc xoá tài khoản, đọc `auth.users`) chạy trong RPC `SECURITY DEFINER` có kiểm `is_admin()` hoặc Edge Function.

## 5. Vận hành và người dùng (Phase 1)

### 5.1 Người dùng
**ADM-USR-01.** Danh sách người dùng: e-mail, ngày tạo, lần đăng nhập gần nhất, trạng thái (hoạt động / đã vô hiệu hoá / chưa xác nhận), vai trò. Có tìm kiếm theo e-mail, lọc theo trạng thái và vai trò, phân trang phía server. (2026-11-26) Danh sách là **bảng dữ liệu chung** của site quản trị (`shared/ui/data-table`): phân trang theo số trang và cỡ trang 20/50/100 với tổng thật từ server, sắp xếp theo tiêu đề cột, ẩn/hiện cột, trạng thái nằm trên địa chỉ; mỗi dòng có thao tác xem (popup), sửa hồ sơ và xoá (cùng luật ADM-USR-04/05, ADM-ROLE-05: khoá kèm lý do cho chính mình, super admin và tài khoản `admin` khi người xem không phải super admin). Lịch sử thao tác (ADM-AUD-04) dùng cùng bảng, chỉ có thao tác xem vì bảng chỉ-thêm.
**ADM-USR-02.** Trang chi tiết người dùng chỉ hiện **thông tin tài khoản và số liệu tổng hợp** (số bộ thẻ, số thẻ, số phiên học, lần học gần nhất). Không hiện tên bộ thẻ hay nội dung thẻ.
**ADM-USR-03 (xoá mềm = vô hiệu hoá, đã chốt 2026-11-09).** Admin vô hiệu hoá tài khoản (deactivated account):
- Người dùng không đăng nhập được và phiên hiện có bị thu hồi; dữ liệu (bộ thẻ, thẻ, tiến độ) **giữ nguyên**.
- Có thể **kích hoạt lại**; sau đó dùng lại bình thường với dữ liệu cũ.
- Cần lý do, có `SbConfirmDialog`, ghi audit log. Không tự vô hiệu hoá chính mình; không vô hiệu hoá được super admin. Với tài khoản đang có vai trò `admin`: chỉ `super_admin` làm được (ADM-ROLE-05).
- Tài khoản vô hiệu hoá vẫn hiện trong danh sách với trạng thái riêng và không tính vào số người học hoạt động (ADM-ANA-01).
- Tài khoản vô hiệu hoá **không giữ quyền nào** (chủ dự án chốt 2026-12-12, thiết kế P5 §12): mọi cổng quyền của RPC, RLS và Edge Function trả "không có quyền", kể cả khi phiên cũ chưa hết hạn; vai trò giữ nguyên nên kích hoạt lại thì có lại quyền.

**ADM-USR-04 (xoá cứng = xoá vật lý, đã chốt 2026-11-09).** Admin xoá hẳn tài khoản và toàn bộ dữ liệu của người đó khỏi database (người dùng Auth và các bảng liên quan), **không khôi phục được**.
- Xác nhận hai bước: gõ lại đúng e-mail của tài khoản, cùng lý do bắt buộc.
- **Không bắt buộc vô hiệu hoá trước** (chủ dự án chốt 2026-11-11): xoá cứng được cả tài khoản đang hoạt động; bước dừng là xác nhận hai bước ở trên.
- Tài khoản đang giữ vai trò `admin` chỉ `super_admin` xoá cứng được (ADM-ROLE-05); admin thường không xoá được. Không ai tự xoá mình, và super admin không bị xoá qua giao diện.
- Audit log ghi **trước/cùng transaction** và phải sống sau khi tài khoản mất: lưu `user_id` đích và e-mail đã che một phần, không có khoá ngoại cascade tới tài khoản bị xoá. Không ghi nội dung thẻ.
- Việc xoá `auth.users` cần quyền cao, chạy trong Edge Function/RPC phía server, không ở frontend (ADM-ROLE-04). Thiết bị còn dữ liệu cục bộ PowerSync của tài khoản đó sẽ bị dọn ở lần đồng bộ/đăng nhập kế tiếp.

**ADM-USR-05 (hồ sơ người học, 2026-11-22).** Mỗi tài khoản có hồ sơ nhỏ trong `user_profiles`: tên hiển thị (bắt buộc khi đã có hồ sơ, 1–60 ký tự, là tên lớp học đang dùng), ngôn ngữ mẹ đẻ (một dòng `languages` loại `language`), mục tiêu học (`exam`, `travel`, `work`, `study`, `hobby`; hai trường sau không bắt buộc). Chỉ ở server, không đồng bộ xuống máy: người học đọc/ghi ở Cài đặt → Tài khoản → Hồ sơ (cần mạng) qua `get_my_profile` và `save_my_profile`. Hồ sơ không phải nội dung học nên không đổi ADM-PRV-01. Admin thấy hồ sơ ở danh sách (tìm theo tên cũng được) và trang chi tiết, sửa được qua `admin_update_user_profile` (cùng luật đích như vô hiệu hoá, ADM-ROLE-05; ghi audit `user.profile_updated` kèm trước/sau, sửa không đổi gì thì không ghi).
**ADM-USR-06 (đặt lại mật khẩu, 2026-11-22).** Admin gửi e-mail đặt lại mật khẩu cho một tài khoản từ trang chi tiết. Không cần service role: `admin_record_password_reset` kiểm quyền đích (như trên, và từ chối tài khoản đã vô hiệu hoá), ghi audit `user.password_reset_requested` rồi trả e-mail; trình duyệt của admin gọi `resetPasswordForEmail` công khai của Auth. Mật khẩu cũ vẫn dùng được cho tới khi người dùng đặt mật khẩu mới. Audit ghi lúc yêu cầu, không chứng minh e-mail đã tới nơi.
**ADM-USR-07 (danh sách, 2026-11-22).** `admin_list_users` nhận thêm sắp xếp (`created_desc` mặc định, `created_asc`, `last_sign_in_desc|asc`, `email_asc`, `name_asc`) và khoảng ngày tạo (UTC, đầu mút `from` gồm, `to` không gồm; giao diện nhận ngày gồm cả hai đầu).
**ADM-USR-08 (ảnh đại diện, 2026-11-22).** Một ảnh mỗi tài khoản, qua Edge Function `media` ở không gian thứ ba `avatar` (bên cạnh `system`, `personal`): bất kỳ tài khoản đăng nhập nào tải được, chỉ ảnh PNG/JPEG/WebP tối đa 1 MiB (trình duyệt cắt vuông, thu về 256 px WebP trước khi gửi), nằm ở bucket riêng tư, không bao giờ xuất bản, không tính hạn mức media của giáo viên. Tải lên chỉ thành ảnh đại diện khi gọi `set_my_avatar` (thay ảnh cũ: xoá asset, object R2 xếp vào hàng xoá); ảnh không được gắn bị bộ dọn xoá sau một giờ. Chỉ chủ tài khoản và admin (ở trang chi tiết, `admin_get_user_avatar`) đọc được, bằng URL ký 5 phút; chưa hiện cho người khác (kể cả bạn cùng lớp). Xoá cứng tài khoản dọn ảnh trước (`purge_avatar_media`).
**ADM-USR-09 (mời người dùng, 2026-11-22).** Nút "Mời người dùng" ở danh sách: **chỉ `admin` và `super_admin`** (kiểm trong DB bằng `service_admin_invite_check`, không tin gì từ trình duyệt; editor, giáo viên, người học bị từ chối 403). Gửi qua Edge Function `admin-users` (giữ service role, gọi `auth.admin.inviteUserByEmail`); tối đa 30 lời mời mỗi admin mỗi giờ (429); e-mail đã có tài khoản là 409; mỗi lời mời ghi audit `user.invited` (e-mail che một phần). Người nhận đặt mật khẩu qua liên kết trong e-mail.
**ADM-USR-10 (cấp và thu hồi Premium, 2026-12-12).** Super admin cấp N ngày hoặc trọn đời, và thu hồi Premium của một tài khoản ở khối "Coin và Premium" của trang chi tiết; luật ở `coins.md` §3.7 (COIN-60..66): bắt buộc lý do, không làm cho chính mình, cùng mã yêu cầu không áp hai lần, thu hồi không hoàn coin, không thông báo người học; ghi sổ `premium_adjustments` và audit `premium.granted` / `premium.revoked`.
**ADM-ORG-01 (đổi tên trung tâm, 2026-12-12).** Admin đổi tên mọi trung tâm, kể cả trung tâm đang đình chỉ, từ trang chi tiết trung tâm (`fc_organizations_rename_organization`): tên 1–120 ký tự sau khi cắt khoảng trắng hai đầu; tên không đổi thì không ghi gì; mỗi lần đổi ghi audit `org.renamed` kèm tên cũ/mới. Hiệu trưởng cũng đổi được qua cùng RPC (`edu-platform.md` ORG-05), giao diện của hiệu trưởng làm khi có khu hiệu trưởng.
**Chưa làm:** thao tác hàng loạt trên danh sách (huỷ/xoá nhiều tài khoản cần luật riêng); ảnh đại diện chưa hiện cho người khác.

### 5.2 Quyền riêng tư dữ liệu người học
**ADM-PRV-01.** Mặc định admin **không** đọc được bộ thẻ, thẻ, tiến độ hay bài làm riêng tư của người dùng. Chỉ có số liệu tổng hợp (ADM-ANA-01).
**ADM-PRV-02.** Hỗ trợ cần xem dữ liệu cá nhân là một quyền riêng (`support_read`), cấp có thời hạn, kèm lý do, mỗi lần xem ghi audit. ⚠ Không làm ở Phase 1; chỉ chốt nguyên tắc.
**ADM-PRV-03.** Client log đã có chịu cùng nguyên tắc: không có token, mật khẩu, e-mail hay nội dung thẻ trong message (AGENTS.md).

### 5.3 Dashboard và Learning Analytics
**ADM-ANA-01.** Số liệu chỉ ở dạng tổng hợp, tính phía server qua RPC: số tài khoản (tổng, mới 7/30 ngày), người học hoạt động theo ngày/tuần, số bộ thẻ, số thẻ tạo mới, số phiên học theo ngày, xu hướng 30 ngày.
**ADM-ANA-02.** Dashboard cũng hiện tình trạng vận hành: số lỗi `error`/`warn` gần đây từ `client_logs`, số thay đổi bị bỏ trong hàng đợi upload nếu có.
**ADM-ANA-03.** Số liệu thi thử chỉ xuất hiện khi module Khảo thí có dữ liệu; **tách hẳn khỏi thống kê SRS** (không cộng, không dùng chung bảng).
**ADM-ANA-04.** Mỗi số liệu ghi thời điểm tính (cache được tối đa vài phút); không tính thời gian thực trên bảng lớn.
**ADM-ANA-05.** (chủ dự án chọn hướng "hàng đợi", 2026-11-14) Trang Tổng quan dẫn bằng **việc đang chờ admin**, mỗi dòng là một liên kết tới trang xử lý: lỗi thiết bị 24 giờ (hoặc cảnh báo khi không có lỗi) → Nhật ký lỗi; câu hỏi `review` → Ngân hàng câu hỏi lọc sẵn `?status=review`; đề `draft` → Đề thi; tài khoản vô hiệu hoá → Người dùng. Thứ tự cố định theo mức khẩn; dòng bằng 0 không hiện, hàng đợi rỗng thì nói "Không có việc cần xử lý". Chỉ đếm **nội dung hệ thống** (câu hỏi và đề không thuộc giáo viên hay trung tâm nào), cùng phạm vi với các danh sách `editor_*` mà dòng dẫn tới. Hai số mới (`questions_in_review`, `exams_draft`) nằm trong `admin_dashboard_stats`. Sau hàng đợi là người học (số hoạt động 7 ngày, biểu đồ 30 ngày chuyển giữa người học và phiên học), rồi bộ thẻ, thẻ, phiên học. Điện thoại một cột theo thứ tự đó; từ `md` hàng đợi và người học đứng cạnh nhau. ✅ Đã cài đặt: `features/admin/screens/dashboard-screen.tsx`, `domain/dashboard-queue.ts`, migration `20261114210000_admin_dashboard_queue.sql`.

### 5.4 Audit log
**ADM-AUD-01.** Ghi các hành động có hậu quả: đổi vai trò, khoá/mở khoá/xoá tài khoản, tạo/sửa/xuất bản/ngừng xuất bản/xoá nội dung, đổi cấu hình, xem dữ liệu cá nhân (khi có).
**ADM-AUD-02.** Mỗi bản ghi: ai (user id), làm gì (mã hành động), đối tượng (loại + id), thời điểm, giá trị trước/sau cho thay đổi cấu hình/quyền, lý do nếu có.
**ADM-AUD-03.** Bảng chỉ-thêm: không ai sửa hay xoá, kể cả admin. Bản ghi được ghi **cùng transaction** với hành động (trong RPC), không do client tự gửi, để không có hành động thiếu dấu vết.
**ADM-AUD-04.** Trang xem có lọc theo người làm, loại hành động, đối tượng, khoảng thời gian; chỉ `admin` xem.
**ADM-AUD-05.** Audit log và client log là hai thứ khác nhau: client log là lỗi từ thiết bị, audit log là việc của người quản trị.

### 5.5 Nhật ký lỗi thiết bị (đã có)
Giữ nguyên, bổ sung ở Phase 1: lọc theo phiên bản app và theo tài khoản (hiện có mức, thời gian, thiết bị).

### 5.6 Cấu hình hệ thống (P2)
**ADM-CFG-01.** Cờ tính năng và tham số công khai (vd. bật/tắt module thi thử cho người học). Mỗi khoá có kiểu, giá trị mặc định, mô tả; admin sửa giá trị, mô tả và giá trị mặc định qua RPC, ghi audit (mô tả và mặc định: P3, chủ dự án 2026-12-12).
**ADM-CFG-02.** Giá trị công khai người học đọc được; giá trị nội bộ chỉ admin đọc. Không lưu bí mật (khoá API) trong bảng cấu hình.
**ADM-CFG-03 (chủ dự án 2026-12-12).** Danh sách khoá và cờ `is_public` chỉ đổi bằng migration: giao diện không thêm, xoá khoá hay đổi `is_public`.

### 5.7 Danh mục dùng chung (P3, chủ dự án 2026-12-12)
Thiết kế: [`2026-12-12-admin-catalogue-page-design.md`](../../plans/2026-12-12-admin-catalogue-page-design.md).

**ADM-CAT-01.** Trang Danh mục (nhóm Hệ thống) có tab Ngôn ngữ, Từ loại, Giống; P3b thêm Trò chơi học và Quy tắc media. Ngôn ngữ: thêm, sửa thuộc tính, ngừng dùng, chọn giống ngữ pháp của ngôn ngữ. Từ loại, giống: thêm, sửa viết tắt và nhãn, ngừng dùng.
**ADM-CAT-02.** Chỉ admin ghi (RPC kiểm `fc_accounts_check_admin`, ghi lịch sử thao tác cùng transaction). Editor đọc được danh mục qua RPC nhưng không có mục menu ở P3.
**ADM-CAT-03.** Ngôn ngữ, từ loại, giống không xoá cứng, chỉ ngừng dùng (`is_active = false`): một máy offline có thể đang giữ thẻ trỏ tới dòng đó. Ngừng dùng chỉ ẩn dòng khỏi ô chọn mới ([`business-rules.md`](../business-rules.md) §6c). Bỏ một giống khỏi ngôn ngữ bị từ chối khi thẻ của ngôn ngữ đó (mặt thẻ ứng với ngôn ngữ) còn dùng giống đó.
**ADM-CAT-04.** Id mới cấp từ 1000 trở lên; dải 1–999 để dành cho dữ liệu seed. Mã (`code`) không đổi sau khi tạo.
**ADM-CAT-05.** Từ loại và giống mới bắt buộc có nhãn tiếng Việt và tiếng Anh; app hiện nhãn theo ngôn ngữ giao diện, dòng cũ chưa có nhãn dùng chuỗi dự phòng theo mã.
**ADM-CAT-06 (quy tắc media).** Admin sửa giới hạn dung lượng (1 byte đến 500 MiB) của một loại MIME; thêm loại MIME mới chỉ với định dạng kiểm nội dung mà Edge Function `media` đã có (`core/sniff.ts`), và loại MIME phải là một loại đúng của định dạng đó, phần trước dấu `/` khớp loại tệp (`document` là `application/pdf`): bảng cố định định dạng → MIME ở ràng buộc `media_type_rules_mime_matches_format` (migration `20261212220000`), ví dụ `wav` nhận `audio/wav`, `audio/x-wav`, `audio/wave`, `audio/vnd.wave`. Loại trình duyệt chạy như trang hay chương trình (`text/html`, `image/svg+xml`, `application/javascript`…) không bao giờ thêm được, kể cả khi ghi tay vào bảng; Edge Function `media` từ chối lại lần nữa khi cấp vé, khi hoàn tất và trước khi chép sang bucket công khai. Đuôi tệp cũng phải là đuôi của định dạng đó, vì tệp công khai tên `<id>.<đuôi>`: bảng cố định định dạng → đuôi ở ràng buộc `media_type_rules_extension_matches_format` (`png`; `jpg`, `jpeg`; `webp`; `mp3`; `wav`; `ogg`, `oga`; `mp4`, `m4a`; `webm`, `weba`; `pdf`), nên ảnh PNG không lưu được dưới đuôi `html`, `js` hay `exe`; Edge Function `media` từ chối quy tắc có đuôi lệch khi hoàn tất. Xoá loại chưa có tệp hay lượt tải nào dùng (hỏi xác nhận). Đổi loại, đuôi hay định dạng của MIME đã có thì không được. Giới hạn mới áp cho mọi lượt tải chưa hoàn tất, kể cả lượt đang tải dở (giới hạn được kiểm cả lúc cấp vé lẫn lúc hoàn tất); tệp đã có giữ nguyên.
**ADM-CAT-07 (trò chơi học).** Tab Trò chơi chỉ xem (mã, tên, thứ tự, số lượt dùng). Lead chọn 2026-12-12, chờ chủ dự án: chủ dự án đã chốt "chỉ sửa thứ tự", nhưng áp `sort_order` sẽ đổi ngay hộp chọn game của Ôn tập lúc deploy và đổi thứ tự của v1 (dữ liệu dùng chung); phương án cho sửa thứ tự (B: áp ở hộp chọn Ôn tập; C: thêm migration đưa `sort_order` về thứ tự hộp chọn hiện tại) để lại cho chủ dự án. Thứ tự học mới luôn theo business-rules §2.1, không theo `sort_order`.

## 6. Nội dung học tập (Phase 2)

| Đối tượng | Chức năng | Ưu tiên |
|---|---|---|
| Bộ thẻ mẫu (Curated deck) | Tạo, sửa, nhập CSV/Excel, xuất bản | P1 |
| Danh mục / Tag | TOPIK I/II, cấp độ, chủ đề, kỹ năng | P1 |
| Media (audio, ảnh, tài liệu) | Tải lên, quản lý, gắn vào nội dung | P1 |
| Nguồn / Giấy phép | Nguồn, tác giả, quyền sử dụng | P1 |
| Từ vựng / Ngữ pháp có cấu trúc | Phân loại theo trình độ | P2 |

**ADM-CNT-01 (đăng ký và duyệt, đã chốt 2026-11-10).** Mọi tài khoản có vai trò `admin` đều có quyền biên soạn: đăng ký (soạn) bộ thẻ mẫu và duyệt (xuất bản) chúng; một admin được tự duyệt bản mình soạn. Nội dung mẫu đi qua **Draft → Review → Published → Archived**; chỉ `Published` người học thấy được. Vai trò `editor` soạn được bản nháp, không xuất bản (**từ 2026-11-19 bộ thẻ mẫu chỉ còn admin soạn và duyệt**; editor vẫn làm tag, nguồn, media). Super admin không có thêm quyền biên soạn: nó chỉ tối cao ở **quản lý tài khoản** (ADM-ROLE-05). Chốt 2026-11-14 (chưa cài đặt): thêm hai việc chỉ super admin làm được, là nạp/trừ coin ([`coins.md`](coins.md) COIN-10) và sửa mã nhà quảng cáo, mã đơn vị quảng cáo ([`ADS.md`](ads.md) ADV-15).
**ADM-CNT-02 (người học sao chép bộ mẫu, đã chốt 2026-11-10).** Người học vào tính năng "Bộ thẻ mẫu" ở **site học (client)**, xem các bộ đã `Published` và **sao chép (clone)** một bộ thành bộ thẻ của riêng mình. Bản sao là dữ liệu cá nhân độc lập (bộ thẻ, thẻ, tiến độ SRS của riêng họ); lưu `nguồn + phiên bản` để có thể báo "có bản mới" (không tự cập nhật). Sửa, ẩn hay xoá bộ mẫu của admin **không bao giờ** đổi hay xoá bản sao hay tiến độ SRS của người học. Sao chép làm phía server (RPC) vào các bảng của chính người học, rồi đồng bộ xuống thiết bị như mọi bộ thẻ khác.
**ADM-CNT-06 (bộ thẻ mẫu theo cây, chủ dự án chốt 2026-11-19).** Bộ mẫu là một cây như bộ thẻ của người học: bộ cha/bộ con nhiều cấp, mỗi bộ chứa thẻ hoặc bộ con. Chỉ bộ gốc có vòng đời (ADM-CNT-01); cả cây đi theo trạng thái và phiên bản của gốc, xuất bản gốc là xuất bản cả cây. Người học sao chép cả cây (ADM-CNT-02). Chi tiết: [`business-rules.md`](../business-rules.md) §6e.
**ADM-CNT-03.** Nhập CSV/Excel dùng lại định dạng đã có ([`ui/EXCEL-HIERARCHY-FORMAT.md`](excel-hierarchy-format.md)); có bước xem trước và báo lỗi từng dòng trước khi ghi.
**ADM-CNT-04 (đã đổi, chủ dự án chốt).** Mọi tài nguyên là nội dung công khai nên **không kiểm giấy phép khi xuất bản**, cho cả bộ thẻ mẫu lẫn media. Bộ thẻ mẫu vẫn ghi nguồn; media không còn chọn nguồn khi tải lên.
**ADM-CNT-05 (chuyển sang Cloudflare R2).** Media (ảnh, âm thanh, PDF, video) lưu ở Cloudflare R2: bucket riêng cho bản nháp (chỉ admin/editor, qua URL ký ngắn hạn) và bucket công khai (domain riêng + CDN) cho tệp đã xuất bản. Trình duyệt không giữ khoá R2; Edge Function `media` xác thực người gọi, kiểm vai trò bằng DB, đối chiếu loại/dung lượng/nội dung sau tải lên rồi mới đăng ký. Giới hạn loại tệp và dung lượng nằm ở một bảng cấu hình (ảnh 5 MB, âm thanh 20 MB, PDF 10 MB, video 100 MB); admin sửa ở trang Danh mục → Quy tắc media (ADM-CAT-06), mỗi thay đổi ghi lịch sử thao tác. Chi tiết, thiết lập và bảo đảm: [`infrastructure/media-r2.md`](../../runbooks/media-r2.md).
**ADM-LIC-01 (bỏ làm cổng xuất bản, chủ dự án chốt).** Trường `giấy phép` ∈ {tự biên soạn, có giấy phép (kèm tài liệu), chưa rõ} của nguồn nội dung chỉ còn là thông tin tham khảo; `Chưa rõ` **không** còn chặn xuất bản bộ thẻ mẫu hay media (migration `20261111010000_curated_deck_publish_without_licence.sql`). Riêng đề TOPIK chính thức: xem [`topik-exam-domain.md`](topik-exam-domain.md) §6 (chưa xét lại ở đợt này).

## 7. Khảo thí TOPIK (Phase 3)

Chi tiết trong [`topik-exam-domain.md`](topik-exam-domain.md). Phạm vi hiện tại là Listening/Reading; Writing để dành (§4.5). Ba quyết định cần chốt ngay vì ảnh hưởng lớn nhất tới khả năng mở rộng:

1. **Exam Blueprint có phiên bản** (số câu, thời gian, thang điểm không hardcode).
2. **Question Group** hỗ trợ nhiều câu hỏi dùng chung bài đọc/audio.
3. **Published Exam bất biến**: bài đã nộp luôn tham chiếu đúng phiên bản đề đã làm.

## 8. Kiến trúc áp dụng

- Tiếp tục dùng site admin trong `apps/web`; chưa tách app. Cân nhắc loại khỏi precache khi site lớn (đã ghi ở `admin-site.md`).
- Dữ liệu admin đọc/ghi qua **Supabase** (RLS + RPC + Edge Function), **không qua PowerSync**. Lý do: đáp án đề, rubric, bài làm của thí sinh khác và dữ liệu quản trị không được đồng bộ xuống mọi thiết bị.
- Khi sau này có chức năng thi thử cho người học, chỉ phần người học cần (đề đã xuất bản không kèm đáp án, bài làm của chính mình) mới được cân nhắc đồng bộ, theo quyết định riêng.
- Mọi bảng mới có RLS dùng `public.is_admin()` (hoặc hàm kiểm vai trò mới); mọi hàm mới `revoke ... from public` rồi grant tường minh; migration mới, không sửa migration đã áp.

## 9. Câu hỏi mở

| ID | Câu hỏi | Ảnh hưởng |
|---|---|---|
| A1 | ~~Lưu vai trò ở đâu~~ **Đã chốt 2026-11-09: bảng `roles` + `user_roles`** (ADM-ROLE-02) | WP 7.2 |
| A2 | ~~Xoá tài khoản~~ **Đã chốt 2026-11-09: hai loại, xoá mềm (vô hiệu hoá) và xoá cứng (vật lý)** (ADM-USR-03/04); **2026-11-11: xoá cứng không bắt buộc vô hiệu hoá trước** | WP 7.4 |
| A3 | Có cần quyền `support_read` ở Phase nào (ADM-PRV-02)? | sau M7 |
| A4 | ~~Bộ thẻ mẫu: sao chép hay đăng ký nội dung~~ **Đã chốt 2026-11-10: người học sao chép (clone) bộ mẫu ở client** (ADM-CNT-02) | M8 |
| A5 | ~~Ai duyệt~~ **Đã chốt 2026-11-10: mọi `admin` soạn và duyệt, được tự duyệt** (ADM-CNT-01); super admin chỉ tối cao ở quản lý tài khoản | M8 |
| A6 | ~~Có quyền sử dụng đề TOPIK chính thức không~~ **Đã chốt 2026-11-11: chỉ ngân hàng câu hỏi tự biên soạn**, không nhập đề chính thức của NIIED (TPK-LIC-02) | M9 |
| A7 | ~~Thông tin quy định TOPIK (PBT/IBT, cải tổ) cần đối chiếu lại với nguồn chính thức của NIIED trước khi chốt blueprint đầu tiên~~ **Đã chốt 2026-11-11 (chủ dự án): mọi đề là đề tự tạo theo dạng TOPIK, không cần đối chiếu với NIIED; admin tự nhập giá trị blueprint** | M9 |

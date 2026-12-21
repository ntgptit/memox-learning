# Đăng nhập bằng Google: thiết kế (2026-12-17)

Thêm cách đăng nhập bằng Google bên cạnh email + mật khẩu (D5 của [`project-brief.md`](../project-brief.md) ghi "OAuth để sau"; chủ dự án mở lại ngày 2026-12-17).

## 1. Mục đích

Người dùng bấm "Tiếp tục với Google" là vào app, khỏi nhớ mật khẩu. Người **đã đăng ký bằng email** trước đó vào đúng tài khoản cũ, giữ nguyên dữ liệu học. Tên hiển thị và ảnh đại diện lấy từ Google nếu người dùng chưa có.

**Thành công là:** người dùng cũ bấm Google, vào app và thấy bộ thẻ, tiến độ, lớp của mình. Người dùng mới bấm Google, vào app với tên và ảnh Google.

**Không làm (ngoài phạm vi):**
- Không làm cho app mobile (Capacitor). Mobile cần deep link riêng nên làm sau (đề xuất của agent, chủ dự án không phản đối).
- Không thêm Apple, Facebook hay magic link.
- Không có màn "liên kết / huỷ liên kết Google" trong Cài đặt.
- Không gộp hai tài khoản khác email (email Google khác email đã đăng ký thì là tài khoản mới, theo luật của Supabase).
- Không cập nhật lại tên hay ảnh ở các lần đăng nhập sau nếu người dùng đã có.

**Thất bại dù chạy được:**
- Người dùng cũ đăng nhập Google nhưng vào một tài khoản trống.
- Ảnh hay tên người dùng đã tự đặt bị Google ghi đè.
- Client gửi được một URL tuỳ ý để server tải về.
- Lỗi khi lấy ảnh chặn việc vào app.

## 2. Luật

| Mã | Luật |
|---|---|
| GSI-01 | Đăng nhập Google dùng `signInWithOAuth({ provider: 'google' })` với `redirectTo` = `/auth/callback?next=…` có sẵn (PKCE, `exchangeCodeForSession`). `next` chỉ nhận đường dẫn cùng site như hiện nay (`safeRedirectPath`). |
| GSI-02 | Gộp tài khoản theo cơ chế tự liên kết của Supabase Auth: cùng email đã xác nhận thì identity Google gắn vào cùng `auth.users`. App không tự gộp. |
| GSI-03 | **Chỉ điền chỗ trống** (chủ dự án chốt 2026-12-17). Tên: chỉ ghi khi người dùng chưa có dòng `user_profiles`. Ảnh: chỉ ghi khi chưa có dòng `user_avatars`. Có rồi thì không làm gì. |
| GSI-04 | Tên và URL ảnh **do server đọc** từ `auth.identities` (provider `google`) của chính người gọi. Client không gửi tên hay URL. |
| GSI-05 | Ảnh lưu ở R2 như ảnh người dùng tự tải lên (`media_assets.purpose = 'avatar'`, ≤ 1 MiB, qua `sniff.ts`). Không lưu URL Google làm ảnh đại diện. |
| GSI-06 | Lấy tên và ảnh là việc nền sau khi vào app. Lỗi chỉ ghi log (`createLogger`, không ghi URL ảnh hay email vào message), không báo người dùng, không chặn điều hướng. Lần đăng nhập Google sau sẽ thử lại (vì vẫn còn "chỗ trống"). |
| GSI-07 | Huỷ hoặc lỗi ở bước Google quay về `/auth/callback` thất bại, dùng state có sẵn `auth.notice.callbackFailed` trên màn đăng nhập. |
| GSI-08 | Tài khoản bị khoá (`deactivated_accounts`) đăng nhập bằng Google bị xử lý giống đăng nhập bằng mật khẩu. |

## 3. Cách làm (đã chọn)

**Phương án đã chọn, A: Edge Function `media` tự tải ảnh Google.** Function thêm action `import-provider-avatar`: xác thực người gọi, đọc URL ảnh Google từ `auth.identities` bằng service role, tải ảnh, kiểm nội dung, ghi lên R2, gắn làm ảnh nếu còn trống.

**Phương án đã loại:**
- **B. Trình duyệt tải ảnh rồi tải lên như khi người dùng tự chọn file.** Dùng lại được nhiều code, nhưng phụ thuộc CORS của `googleusercontent.com` và client phải tự cầm URL. Chủ dự án chọn A.
- **Lưu thẳng URL Google.** Trái luật media (tệp phải ở R2), ảnh hỏng khi Google đổi URL, và không qua bước kiểm nội dung.

### 3.1 Web (`apps/web/src/features/auth`)
- `AuthService.signInWithGoogle(next)` gọi `signInWithOAuth` với `redirectTo: authCallbackUrl(origin, next)`.
- Nút "Tiếp tục với Google" trên màn đăng nhập và màn đăng ký. Dùng component có sẵn trong `components/ui`; vị trí và hình thức theo `DESIGN.md` và skill `ui`. Logo Google dùng đúng mẫu nhận diện của Google.
- Sau khi `exchangeCode` thành công, nếu `session.user.identities` có provider `google`, chạy nền hai lệnh: RPC điền tên và action `import-provider-avatar`. Lệnh chạy một lần cho mỗi lần callback, không chờ xong mới điều hướng. Người dùng chỉ dùng email không gọi gì thêm.
- Chuỗi giao diện mới qua `useT()` (vi, en).

### 3.2 Database
- RPC `public.fc_accounts_fill_my_profile_from_provider()` (`SECURITY DEFINER`, `search_path = ''`, chỉ `authenticated`). Hàm đọc `identity_data->>'full_name'` (hoặc `name`) của identity `google` thuộc `auth.uid()`, chuẩn hoá theo luật của `user_profiles.display_name` (trim, 1–60 ký tự, cắt nếu dài), rồi `insert … on conflict (user_id) do nothing`. Không có tên Google hợp lệ thì không làm gì. Trả về tên hiện tại.
- Hàm cho Edge Function đọc URL ảnh Google của một user (`service_role`), đặt tên theo `supabase-routine-conventions`.
- Đăng ký tên mới ở `rpc-names.ts` và `routine-mapping.csv`; test SQL ở `supabase/tests/sql/`: điền khi trống, không ghi đè khi đã có, không có identity Google, tên rỗng hoặc quá dài, người gọi không đăng nhập.

### 3.3 Edge Function `media`
- Action `import-provider-avatar` (không có tham số). Các bước:
  1. Xác thực người gọi.
  2. Đã có `user_avatars` thì trả `{ status: 'kept' }`.
  3. Đọc URL ảnh từ identity Google. Không có thì trả `{ status: 'none' }`.
  4. Chỉ chấp nhận `https://` và host kết thúc bằng `.googleusercontent.com`; đổi hậu tố cỡ sang ảnh vuông 256 px (`=s256-c`).
  5. Tải ảnh có timeout và giới hạn 1 MiB (dừng đọc khi vượt), kiểm bằng `sniff.ts`, ghi lên R2 qua phương thức `put` mới của `ObjectStorage` (thêm vào `r2-storage.ts` và bộ giả `memory-storage.ts`).
  6. Đăng ký asset `purpose = 'avatar'` và gắn vào `user_avatars` chỉ khi vẫn còn trống. Nếu trong lúc đó người dùng đã tự đặt ảnh thì bỏ asset vừa tạo (`fc_media_drop_avatar_asset`) và trả `kept`.
- Test với R2 và `fetch` giả: host lạ, http, ảnh quá lớn, không phải ảnh, đã có ảnh, không có identity, chạy hai lần đồng thời. Phần chạy thật trên Cloudflare ghi BLOCKED ở `docs/runbooks/media-r2.md`.

### 3.4 Tài liệu và sổ
- `project-brief.md` D5: thêm Google, ghi ngày chủ dự án chốt. `business-rules.md`: thêm luật GSI-02, GSI-03.
- Sổ đăng ký màn: hành động "Tiếp tục với Google" trên màn đăng nhập và đăng ký, đăng ký trước khi viết code.
- Runbook `docs/runbooks/google-sign-in.md`: các bước chủ dự án làm (tạo OAuth client trên Google Cloud, Authorized redirect URI `https://zrzibcjffwozemjlmdcp.supabase.co/auth/v1/callback`, bật provider Google trong Supabase, thêm URL web và preview Vercel vào Redirect URLs), và `[auth.external.google]` trong `supabase/config.toml` cho local (secret qua `env(...)`).
- WBS: thêm WP hoặc cập nhật WP auth theo skill `wbs-update`.

## 4. Ràng buộc
- Không có secret nào ở web hay `VITE_*`. Client secret Google chỉ nằm ở Supabase dashboard hoặc biến môi trường local.
- Bật provider trên Supabase thật là việc của chủ dự án. Agent kiểm được ở local (`supabase start`) hoặc bằng test giả. Kiểm trên Google thật ghi "chưa chạy" cho tới khi chủ dự án cấu hình xong.
- Project Supabase dùng chung với StudyBloom v1: bật provider Google cũng ảnh hưởng v1 (chỉ thêm một cách đăng nhập, không đổi dữ liệu).
- E2E đang tắt; kiểm giao diện bằng `verify:screen` và `verify:site` cho route `/sign-in` và `/sign-up`.

## 5. Để lại cho người làm
- Vị trí và kiểu nút theo `DESIGN.md`.
- Tên chính xác của routine phía service và cách đăng ký asset (dùng lại `service_media_*` có sẵn hay thêm hàm riêng), miễn giữ GSI-03 đến GSI-05.
- Chia commit và thứ tự (đề xuất: DB → Edge Function → web → tài liệu).
- Kiểm lại trên local: tài khoản email **chưa xác nhận** cùng email với Google thì Supabase xử lý ra sao. Ghi kết quả vào runbook; nếu dữ liệu cũ có thể bị gắn vào người khác thì dừng và báo chủ dự án.

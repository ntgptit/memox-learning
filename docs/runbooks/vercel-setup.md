# Vercel: bản demo và preview của apps/web (TẠM DỪNG từ 2026-12-26)

> **Trạng thái:** Chủ dự án đã **tạm dừng** project Vercel và chuyển toàn bộ hosting production sang **Cloudflare Workers Static Assets** (`https://memoxlearning.com`) từ ngày 2026-12-26. Tài liệu vận hành hiện hành: [`cloudflare-setup.md`](cloudflare-setup.md). Phần bên dưới giữ lại để tra lịch sử.

Quyết định cũ: hosting trên Vercel (2026-11-06 → 2026-12-26). WBS 6.8 (môi trường demo) và 6.3 (CD). Team: `giapnt1994-2858`. Cấu hình build nằm trong [`vercel.json`](../../vercel.json) ở gốc repo, nên project không cần chỉnh Build Settings trên dashboard.

## Trạng thái (lịch sử 2026-12-21)

Repo đã chuyển sang `ntgptit/memox-learning`. Project cũ trên Vercel là `memox-learning` (id `prj_kJ2B9L1vw5q21oCi8UkshtrnOAtF`), tạo ngày 2026-12-21 trong team `giapnt1994-2858`, liên kết với `ntgptit/memox-learning`, Production Branch `main`. Cấu hình build lấy từ `vercel.json`; bốn biến `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_POWERSYNC_URL`, `VITE_VAPID_PUBLIC_KEY` (mọi giá trị public, giống `apps/web/.env.local`) đã nhập cho Production và Preview. Mức bảo vệ để mặc định của team (`all_except_custom_domains`), xem mục 3. Project cũ `study-bloom` (`prj_sMAK5HBNeKnY6WmEy4GsJvSDpA4p`, nối với `ntgptit/study-bloom`) không còn là nguồn deploy của repo này.

Bản production đầu của `memox-learning` build khi commit này vào `main`. Hook `.claude/hooks/vercel-preview-deploy.py` cho deploy preview của project và repo này từ 2026-12-22; production vẫn chỉ qua push lên `main`. Từ 2026-12-26, project Vercel này đã được tạm dừng để chuyển sang Cloudflare.

## 1. Import project (làm một lần)

1. Vercel → **Add New → Project** → chọn repo `ntgptit/memox-learning`.
2. **Root Directory:** để trống (gốc repo). Build chạy từ gốc vì là pnpm workspace; `vercel.json` đã đặt `installCommand`, `buildCommand` và `outputDirectory` (`apps/web/dist`).
3. **Framework Preset:** Other (`vercel.json` có `"framework": null`).
4. **Production Branch:** `main`. Chỉ `main` được deploy tự động (chủ dự án, 2026-11-10): `vercel.json` đặt `git.deploymentEnabled` là `"**": false` và `"main": true` (cú pháp minimatch; `**` để khớp cả tên nhánh có `/` như `chore/…`; nhánh khớp nhiều luật mà có một luật `true` thì vẫn deploy). Lý do: gói miễn phí giới hạn 100 lượt deploy trong 24 giờ, mỗi lần push lên nhánh bất kỳ đều tạo một lượt (kể cả lượt bị "Ignored Build Step" huỷ), và ngày 2026-11-10 hạn mức cạn nên hai commit merge vào `main` bị Vercel từ chối ("Deployment rate limited — retry in 24 hours"), production đứng ở bản cũ. Không có bản preview cho nhánh hay PR: xem thử bằng `pnpm dev` hoặc build local; gate merge chạy ở local. Commit bị từ chối không tự deploy lại: bấm **Redeploy** bản mới nhất của `main` trên dashboard, hoặc push một commit mới lên `main`.
5. `vercel.json` phải có trên `main` thì bản production mới build được; trước đó chỉ có preview của nhánh chứa nó.

Lưu ý: thư mục `apk/` còn khoảng 64 MB (2.326 file) sau bước 26.14 của M26 (gỡ APK, `jadx-full/`, `.archify/`, cơ sở dữ liệu đóng gói, `arp-trial/`; ảnh cũ trong `docs/` cũng gỡ), nên bước clone nhẹ hơn trước nhiều. Bản đầy đủ ở nhánh `backup/main-2026-12-12`.

## 2. Biến môi trường (Production và Preview)

| Tên | Giá trị |
|---|---|
| `VITE_SUPABASE_URL` | `https://zrzibcjffwozemjlmdcp.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Dashboard → Project Settings → API Keys → **Publishable key** (`sb_publishable_…`) |
| `VITE_POWERSYNC_URL` | URL instance PowerSync trong `apps/web/.env.example` |

Mọi biến `VITE_*` nằm trong bundle gửi cho trình duyệt. **Không bao giờ** đặt `service_role` hay khoá bí mật vào đây. Hiện cả Production và Preview trỏ vào project Supabase dev; môi trường production thật tách riêng ở WBS 6.4.

## 3. Deployment Protection

Project `memox-learning` được tạo với mức mặc định của team: **`all_except_custom_domains`**. Mọi URL `*.vercel.app`, **kể cả domain production**, bắt đăng nhập Vercel; chỉ domain riêng của bạn là công khai. Người xem demo không có tài khoản Vercel sẽ bị chặn. Chọn một trong ba:

- Settings → Deployment Protection → **Standard Protection**: domain production công khai, preview vẫn cần đăng nhập Vercel. Đơn giản nhất cho demo.
- Gắn một **domain riêng** vào project (công khai theo mức hiện tại).
- Giữ nguyên và dùng **Shareable Link** của Vercel cho từng URL cần cho người ngoài xem.

Đổi mức bảo vệ là quyết định của chủ dự án; tài liệu này không tự đổi.

## 4. Supabase Auth cho các URL của Vercel

Làm thêm vào [`supabase-auth-setup.md`](supabase-auth-setup.md) §1, sau khi biết domain production (xem *Domains* của project):

- **Site URL:** `https://<domain-production>`.
- **Redirect URLs**, thêm:
  - `https://<domain-production>/auth/callback**`
  - `https://memox-learning-*-giapnt1994-2858.vercel.app/auth/callback**` cho các bản preview (kiểm tra lại dạng URL thật của lần deploy đầu tiên).
- Bật **Confirm email**; cấu hình SMTP riêng trước khi mời người ngoài đăng ký (SMTP mặc định chỉ gửi vài thư mỗi giờ).

Node: project dùng Node 26.x theo mặc định vì `engines.node` của repo là `>=22`. Nếu build lệch với máy dev (Node 22), đặt Node 22.x ở Settings → Build and Deployment.

**Đổi project hoặc domain Vercel** thì làm lại mục này trong cùng ngày; code không cần đổi vì app gửi origin đang mở. Kiểm không cần đăng nhập: gọi `/auth/v1/authorize?provider=google&redirect_to=https://<domain>/auth/callback`, lấy `state` trong URL Google trả về, rồi gọi `/auth/v1/callback?error=access_denied&state=<state>`. Header `location` phải về `https://<domain>/auth/callback`; về domain khác nghĩa là domain chưa có trong Redirect URLs (Supabase rơi về Site URL).

Các chỗ khác giữ origin của app: secret `MEDIA_ALLOWED_ORIGINS`, `ADMIN_USERS_ALLOWED_ORIGINS`, `CLASS_INVITE_ALLOWED_ORIGINS`, `EXAM_COACH_ALLOWED_ORIGINS`, `INVITE_REDIRECT_URL` của Edge Function, và CORS của bucket R2 nháp ([`media-r2.md`](media-r2.md)).

## 5. Kiểm tra sau lần deploy đầu

1. Mở URL: thấy `/login` (không phải trang trắng hay "Ứng dụng chưa được cấu hình…"; thông báo này nghĩa là thiếu biến `VITE_*`).
2. Tải thẳng `/decks` hoặc `/stats` (deep link): vào được app, không 404.
3. Đăng ký bằng email thật → mở thư → link về đúng `/auth/callback` → vào `/decks`.
4. Tạo bộ thẻ, thêm thẻ, học một lượt; mở tab ẩn danh khác, đăng nhập cùng tài khoản: thấy cùng dữ liệu (WBS 3.10).
5. DevTools → Application: có service worker và `manifest.webmanifest`; tắt mạng rồi tải lại vẫn mở được (WBS 6.1).

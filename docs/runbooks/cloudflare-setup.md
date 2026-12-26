# Cloudflare Workers: hosting production của apps/web

Quyết định: chuyển hosting web/PWA từ Vercel sang **Cloudflare Workers Static Assets** từ ngày 2026-12-26 (chủ dự án chốt, tạm dừng bản Vercel cũ; xem [`vercel-setup.md`](vercel-setup.md) cho lịch sử). Domain chính: **`https://memoxlearning.com`** (và `https://www.memoxlearning.com`), đăng ký và quản lý DNS trực tiếp trên Cloudflare Registrar.

## 1. Cấu hình trong repo

- [`wrangler.jsonc`](../../wrangler.jsonc):
  - Worker name: `memox-learning`
  - Static SPA assets: `directory: "./apps/web/dist"`, `not_found_handling: "single-page-application"` (mọi đường dẫn client-side trả `index.html`, không 404).
  - Custom domains: `memoxlearning.com`, `www.memoxlearning.com` (`custom_domain: true`).
  - Observability: bật `logs` (`invocation_logs`, `persist`).
- [`apps/web/public/_headers`](../../apps/web/public/_headers): đặt `Cache-Control` bất biến 1 năm cho `/assets/*` và `/workbox-*.js`, `no-cache` cho `/sw.js`, `/manifest.webmanifest`, `/index.html`.
- [`apps/web/.env.local`](../../apps/web/.env.local): chứa sẵn 4 biến public (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_POWERSYNC_URL`, `VITE_VAPID_PUBLIC_KEY`). Không bao giờ đặt `service_role` hay khoá bí mật vào file này hoặc bất kỳ biến `VITE_*` nào.

## 2. Cấu hình Cloudflare Builds (Dashboard → Workers & Pages → `memox-learning`)

| Mục | Giá trị |
|---|---|
| Repository | `ntgptit/memox-learning` |
| Production branch | `main` |
| Build command | `pnpm run build` (hoặc `pnpm --filter @memox/web build`) |
| Deploy command | `npx wrangler deploy` |
| Custom domains | `memoxlearning.com`, `www.memoxlearning.com` (Cloudflare tự cấp DNS + SSL) |
| Cloudflare Access | Tắt (công khai cho người học) |

Chạy thử cục bộ trước khi deploy: `pnpm cf:dev` (`pnpm build && wrangler dev`), kiểm cấu hình không đẩy lên server: `pnpm exec wrangler deploy --dry-run`.

## 3. Liên kết với Supabase, Google Sign-In và R2

Khi thêm hoặc đổi domain trên Cloudflare, phải cập nhật đồng bộ trong cùng ngày:

1. **Supabase Auth** ([`supabase-auth-setup.md`](supabase-auth-setup.md)):
   - *Site URL*: `https://memoxlearning.com`
   - *Redirect URLs*: `https://memoxlearning.com/auth/callback**`, `https://www.memoxlearning.com/auth/callback**`, `com.memox.learning://app/auth/callback**`, `http://localhost:5173/**`, `http://localhost:4173/auth/callback**`.
2. **Edge Function Secrets** (`zrzibcjffwozemjlmdcp`):
   - `INVITE_REDIRECT_URL=https://memoxlearning.com/auth/callback`
   - `MEDIA_ALLOWED_ORIGINS`, `ADMIN_USERS_ALLOWED_ORIGINS`, `CLASS_INVITE_ALLOWED_ORIGINS` (và `EXAM_COACH_ALLOWED_ORIGINS` nếu đặt riêng): chứa `https://memoxlearning.com`, `https://www.memoxlearning.com`, origin local và Capacitor (`https://localhost`, `capacitor://localhost`).
3. **Cloudflare R2 CORS** ([`media-r2.md`](media-r2.md)): bucket `studybloom-media-draft` cho phép `PUT`/`GET` từ `https://memoxlearning.com` và `https://www.memoxlearning.com`.
4. **Google Cloud OAuth** ([`google-sign-in.md`](google-sign-in.md)): thêm `https://memoxlearning.com` vào *Authorized JavaScript origins* nếu dùng Google Sign-In.

## 4. Kiểm tra sau khi deploy

1. Mở `https://memoxlearning.com` → thấy `/login`, không 404 hay trang trắng.
2. Tải thẳng `/decks` hoặc `/stats` (deep link SPA) → vào được app.
3. Đăng ký / xác nhận email → link về `https://memoxlearning.com/auth/callback` → vào app.
4. DevTools → Application: có `sw.js` và `manifest.webmanifest`, tắt mạng tải lại vẫn mở được.
5. Kiểm tra trạng thái deploy trong Cloudflare Dashboard → **Workers & Pages → `memox-learning` → Deployments** (trạng thái `Ready`, `0 Errors`).

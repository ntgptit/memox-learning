# Đăng nhập bằng Google: kế hoạch triển khai

> **Cách làm:** theo `superpowers:executing-plans`, làm tuần tự trong phiên (CLAUDE.md không dùng `subagent-driven-development`). Mỗi bước có ô `- [ ]` để đánh dấu.

**Mục tiêu:** nút "Tiếp tục với Google" trên `/login` và `/register`. Người đã đăng ký bằng email vào đúng tài khoản cũ. Tên và ảnh Google chỉ điền khi người dùng chưa có.

**Kiến trúc:** OAuth đi qua `/auth/callback` (PKCE) có sẵn. Sau khi đổi code lấy session, web chạy nền hai việc: RPC điền tên (đọc `auth.identities` ở server), và action `import-provider-avatar` của Edge Function `media`. Action này tự đọc URL ảnh qua routine service, tải ảnh, đưa qua đường upload avatar có sẵn (begin upload → ghi R2 → `completeUpload` với sniff) rồi gắn ảnh nếu còn trống.

**Công nghệ:** Supabase Auth (`signInWithOAuth`), PostgreSQL plpgsql, Edge Function TypeScript (`core/`, vitest), React 19 + TanStack Router, shadcn.

**Đặc tả:** [`docs/product/features/2026-12-17-google-sign-in-design.md`](../product/features/2026-12-17-google-sign-in-design.md) (mã luật GSI-01 … GSI-08).

## Ràng buộc chung

- Chỉ điền chỗ trống: tên khi chưa có dòng `user_profiles`, ảnh khi chưa có dòng `user_avatars` (GSI-03).
- Client không gửi tên hay URL ảnh; server đọc từ `auth.identities` với `provider = 'google'` (GSI-04).
- Ảnh: `https://`, host kết thúc bằng `.googleusercontent.com`, cỡ `=s256-c`, ≤ 1 048 576 byte, qua `sniff.ts`, `purpose = 'avatar'` (GSI-05).
- Lỗi khi lấy tên và ảnh chỉ ghi log; không chặn điều hướng; không đưa URL hay email vào message log (GSI-06).
- Tên hiển thị: trim, 1–60 ký tự (ràng buộc `user_profiles_display_name_check`).
- Không comment trong `apps/web/src` (ADR 0010). Chuỗi giao diện qua `useT()`, đủ vi, en, ko (file `l10n/messages/auth.ts` có ba ngôn ngữ).
- Không secret ở web hay `VITE_*`. Không sửa migration đã áp.
- E2E đang tắt: không viết spec e2e.
- Trước khi sửa từng khu vực: `PYTHONPATH=tools/defect-log python3 -m defect_log consult <đường dẫn>` và áp `prevention`.

## Điểm cần soát

Các trường hợp đặc tả ngụ ý mà dễ lọt; test của từng trường hợp nằm ở task ghi bên cạnh:

1. Mở hai tab callback cùng lúc: chỉ một ảnh được gắn, asset thừa bị bỏ (Task 1: test `attach` lần hai trả `false` và asset bị xoá; Task 2: test chạy đồng thời).
2. Ảnh không có `Content-Length` hoặc khai sai mà thật ra > 1 MiB: dừng đọc ở 1 MiB + 1 byte (Task 2: `refuses a body over 1 MiB without content-length`).
3. URL ảnh chuyển hướng sang host khác: không đi theo (`redirect: 'error'`) (Task 2: `does not follow redirects`).
4. Tên Google toàn khoảng trắng, dài hơn 60 ký tự, hoặc thiếu `full_name` nhưng có `name` (Task 1).
5. Callback từ link email (không có identity Google) không gọi gì thêm (Task 3: `does not sync for an email-only user`).

---

### Task 1: Routine phía database

**Files:**
- Modify: `supabase/tests/sql/support/stub-supabase.sql`. Thêm `auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text not null, provider_id text not null, identity_data jsonb not null default '{}'::jsonb)`, giống các cột Supabase có.
- Create: `supabase/schemas/public/functions/accounts/fc_accounts_fill_my_profile_from_provider.sql`
- Create: `supabase/schemas/public/functions/accounts/fc_accounts_get_provider_avatar_service.sql`
- Create: `supabase/schemas/public/functions/accounts/fc_accounts_attach_provider_avatar_service.sql`
- Create: `supabase/migrations/20261217130000_create_provider_profile_routines.sql` (nội dung = ba file trên)
- Test: `supabase/tests/sql/provider-profile.test.sql` (theo khuôn `user-avatars.test.sql`)
- Có thể phải sửa: `supabase/tests/sql/support/permission-matrix.expected`, nếu `pnpm test:db` báo routine mới chưa có trong ma trận quyền.

**Interfaces:**
- Produces:
  - `public.fc_accounts_fill_my_profile_from_provider() returns jsonb`: trả `{"display_name": text|null, "filled": boolean}`. Dùng `authenticated`, `SECURITY DEFINER`, `search_path = ''`, gọi `fc_accounts_assert_signed_in()`.
  - `public.fc_accounts_get_provider_avatar_service(p_actor uuid) returns text`: chỉ `service_role`. Trả `identity_data->>'avatar_url'` (nếu không có thì `picture`) của identity Google; trả `null` khi user đã có `user_avatars` hoặc không có identity hay URL.
  - `public.fc_accounts_attach_provider_avatar_service(p_actor uuid, p_asset uuid) returns boolean`: chỉ `service_role`. Asset phải thuộc `p_actor` và có `purpose = 'avatar'`, nếu không thì lỗi `42501`. Chèn `user_avatars` với `on conflict (user_id) do nothing`. Chèn được thì trả `true`. Đã có ảnh thì gọi `public.fc_media_drop_avatar_asset(p_asset)` rồi trả `false`.
  - Mỗi routine có `comment on function` theo `supabase-routine-conventions` (domain `accounts`).

- [ ] **Bước 1: Viết test thất bại** `provider-profile.test.sql`. Người dùng mẫu: `…f2` (có identity Google `{"full_name":"  Nguyễn Văn A  ","avatar_url":"https://lh3.googleusercontent.com/a/x=s96-c"}`), `…f3` (chỉ có identity `email`), `…f4` (identity Google `{"name":"<61 ký tự 'x'>"}`), `…f5` (identity Google `{"full_name":"   "}`).

```sql
-- as authenticated f2
assert (public.fc_accounts_fill_my_profile_from_provider()->>'filled')::boolean, 'filled when empty';
assert (select display_name from public.user_profiles where user_id = f2) = 'Nguyễn Văn A', 'trimmed';
perform public.fc_accounts_set_my_display_name('Tên tự đặt');
assert not (public.fc_accounts_fill_my_profile_from_provider()->>'filled')::boolean, 'not overwritten';
assert (select display_name from public.user_profiles where user_id = f2) = 'Tên tự đặt';
-- f3: filled false, no row.   f4: filled, char_length = 60.   f5: filled false, no row.
-- anon: expect_error(... , '42501')
-- as service_role
assert public.fc_accounts_get_provider_avatar_service(f2) = 'https://lh3.googleusercontent.com/a/x=s96-c';
assert public.fc_accounts_get_provider_avatar_service(f3) is null;
-- f2 uploads avatar asset A1 (begin/complete upload, như user-avatars.test.sql mục 1)
assert public.fc_accounts_attach_provider_avatar_service(f2, A1), 'attached';
assert public.fc_accounts_get_provider_avatar_service(f2) is null, 'none once a picture exists';
-- f2 uploads A2; attach returns false; A2 no longer in media_assets; user_avatars still A1
-- attach asset of f3 to f2 -> expect_error 42501
-- authenticated cannot execute the two _service routines -> 42501
```

- [ ] **Bước 2:** Chạy `pnpm test:db`. Kết quả mong đợi: FAIL ở `provider-profile.test.sql` vì hàm chưa có.
- [ ] **Bước 3:** Viết ba routine và migration. Tên lấy từ `coalesce(nullif(btrim(identity_data->>'full_name'), ''), nullif(btrim(identity_data->>'name'), ''))`, cắt `left(…, 60)` rồi `btrim` lại. Chèn bằng `insert … on conflict (user_id) do nothing`; `filled` = có dòng được chèn.
- [ ] **Bước 4:** Chạy `pnpm test:db`. Kết quả mong đợi: PASS, kể cả ma trận quyền.
- [ ] **Bước 5:** Commit `feat(db): provider profile routines for Google sign-in`.

### Task 2: Edge Function `media`, action `import-provider-avatar`

**Files:**
- Modify: `supabase/functions/media/core/storage.ts`. Thêm `put(bucket: Bucket, key: string, bytes: Uint8Array, contentType: string): Promise<void>` vào `ObjectStorage`.
- Modify: `supabase/functions/media/core/r2-storage.ts`. Cài `put` bằng `PUT` có ký SigV4 qua `send`, body = bytes, header `content-type`.
- Modify: `supabase/functions/media/core/testing/memory-storage.ts`. Đổi `put` có sẵn (đang đồng bộ, dùng cho test) để thoả interface, hoặc thêm `putObject`. Chọn cách nào ít sửa test cũ nhất.
- Modify: `supabase/functions/media/core/database.ts` (+ `testing/fake-database.ts`). Thêm `providerAvatarUrl(actor: string): Promise<string | null>` và `attachProviderAvatar(actor: string, assetId: string): Promise<boolean>`.
- Create: `supabase/functions/media/core/provider-avatar.ts`
- Modify: `supabase/functions/media/core/service.ts`. Expose `importProviderAvatar`; deps thêm `fetch: typeof fetch`.
- Modify: `supabase/functions/media/core/handler.ts`. Thêm `case 'import-provider-avatar': return service.importProviderAvatar(who)`.
- Modify: `supabase/functions/media/index.ts`. Truyền `fetch`.
- Test: `supabase/functions/media/core/provider-avatar.test.ts`, thêm case vào `handler.test.ts` và `r2-storage.test.ts`.

**Interfaces:**
- Consumes: hai routine `_service` của Task 1.
- Produces:
  - `providerAvatarSource(raw: string): URL | null` (export từ `provider-avatar.ts`). Trả `null` nếu không phải `https:` hoặc host không kết thúc bằng `.googleusercontent.com`. Bỏ hậu tố `=s<số>(-c)?` ở cuối path nếu có, rồi gắn `=s256-c`.
  - `service.importProviderAvatar(actor: string): Promise<{ status: 'attached' | 'kept' | 'none' }>`
  - Action HTTP `{"action":"import-provider-avatar"}` trả JSON như trên.

- [ ] **Bước 1: Viết test thất bại** trong `provider-avatar.test.ts`, dùng `MemoryStorage`, `fake-database` và một `fetch` giả:
  - `providerAvatarSource('https://lh3.googleusercontent.com/a/x=s96-c')?.href` là `'https://lh3.googleusercontent.com/a/x=s256-c'`; `http://…`, `https://evil.example/a`, `https://googleusercontent.com.evil.io/a` đều trả `null`.
  - `returns none when the database has no URL`: `fetch` không bị gọi.
  - `attaches a sniffed PNG`: trả `{status:'attached'}`, R2 có object ở `finalKey`, `attachProviderAvatar` được gọi với asset id mới.
  - `returns kept when the attach loses the race`: `attachProviderAvatar` trả `false`, kết quả `{status:'kept'}`.
  - `refuses a body over 1 MiB without content-length`: stream 1 048 577 byte, kết quả `{status:'none'}`, không có `beginUpload`.
  - `does not follow redirects`: `fetch` được gọi với `redirect: 'error'` và có `signal`.
  - `returns none and logs when Google answers 404 or times out`: `logger.warn('media.provider_avatar_unreachable', { status })`, không có URL trong fields.
  - `rejects a non-image body`: bytes HTML, `completeUpload` từ chối và lỗi `rejected` được ném lên (đúng hành vi của đường upload có sẵn).
  - `handler.test.ts`: không có token thì 401; action trả đúng JSON.
- [ ] **Bước 2:** Chạy `pnpm --filter @memox/edge-functions exec vitest run functions/media/core/provider-avatar.test.ts` (kiểm đường dẫn workspace bằng `rg --files supabase/functions -g package.json`). Kết quả mong đợi: FAIL.
- [ ] **Bước 3:** Cài `importProviderAvatar` theo thứ tự:
  1. `db.providerAvatarUrl`. Nếu `null` thì trả `none`.
  2. `providerAvatarSource`. Nếu `null` thì log warn rồi trả `none`.
  3. `fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000) })`. Không `ok` thì trả `none`.
  4. Đọc stream, dừng khi vượt 1 048 576 byte.
  5. `mimeType` lấy từ header `content-type`, bỏ phần tham số.
  6. `db.beginUpload(actor, { id: newId(), mimeType, size, name: 'google-avatar', ttlSeconds, space: 'avatar' })`.
  7. `storage.put('draft', ticket.uploadKey, bytes, mimeType)`.
  8. `completeUpload(actor, id)`.
  9. `db.attachProviderAvatar` cho ra `attached` hoặc `kept`.
- [ ] **Bước 4:** Chạy lại test của bước 2 và `r2-storage.test.ts`, `handler.test.ts`. Kết quả mong đợi: PASS. Chạy thêm `deno check supabase/functions/media/index.ts` nếu máy có Deno; không có thì ghi "chưa chạy".
- [ ] **Bước 5:** Ghi vào `docs/runbooks/media-r2.md`: action mới; phần ghi R2 thật và tải ảnh Google thật là BLOCKED cho tới khi deploy.
- [ ] **Bước 6:** Commit `feat(media): import the Google profile picture into the avatar space`.

### Task 3: Web: nút Google, đồng bộ sau callback

**Files:**
- Modify: `docs/screens/actions.yaml`. Thêm `ACT-S-LOGIN-GOOGLE` (screen `SCR-S-LOGIN`, action `Continue with Google`, expected `Redirect to Google; back through /auth/callback to ?next or /`, priority `secondary`, kind `navigation`) và `ACT-S-REGISTER-GOOGLE` (tương tự, cho `SCR-S-REGISTER`). Làm **trước** khi viết code, theo skill `screen-registry`, rồi chạy `generate`.
- Modify: `apps/web/src/features/auth/data/auth-service.ts` (+ `auth-service.test.ts`)
- Modify: `apps/web/src/features/auth/hooks/use-auth-callback.ts` (+ `use-auth-callback.test.tsx`)
- Create: `apps/web/src/features/auth/hooks/use-google-sign-in.ts` (+ test)
- Create: `apps/web/src/features/auth/ui/google-sign-in-button.tsx` (+ test). Dựng bằng `Button` trong `components/ui` và logo Google dạng SVG đúng mẫu nhận diện; bố cục theo `DESIGN.md` và skill `ui`.
- Modify: `apps/web/src/features/auth/ui/sign-in-view.tsx`, `sign-up-view.tsx` (+ test), `screens/sign-in-screen.tsx`, `screens/sign-up-screen.tsx`
- Modify: `apps/web/src/l10n/messages/auth.ts`. Thêm khoá `auth.google.continue`, `auth.google.redirecting`, `auth.google.divider` cho vi, en, ko.

**Interfaces:**
- Consumes: RPC `fc_accounts_fill_my_profile_from_provider` (Task 1); action `import-provider-avatar` (Task 2).
- Produces:
  - `AuthService.signInWithGoogle(next: string | undefined): Promise<void>`: gọi `signInWithOAuth({ provider: 'google', options: { redirectTo: authCallbackUrl(this.origin, safeRedirectPath(next)) } })`; lỗi thì ném.
  - `AuthService.syncProviderProfile(): Promise<void>`: lấy user qua `auth.getUser()`; không có identity `provider === 'google'` thì dừng. Có thì gọi song song `rpc('fc_accounts_fill_my_profile_from_provider')` và `functions.invoke('media', { body: { action: 'import-provider-avatar' } })`. Bất kỳ lỗi nào cũng ném ra cho người gọi.
  - `useGoogleSignIn(next): { start: () => void; pending: boolean; unavailable: boolean }`
  - `GoogleSignInButtonProps { pending: boolean; disabled: boolean; onClick: () => void }`

- [ ] **Bước 1: Viết test thất bại**
  - `auth-service.test.ts`: `signInWithGoogle('/decks')` gọi `signInWithOAuth` với `redirectTo` bằng `authCallbackUrl(origin, '/decks')`; `signInWithGoogle('https://evil')` cho `redirectTo` về `/`. `does not sync for an email-only user`: identities `[{provider:'email'}]` thì không gọi `rpc` hay `invoke`. Với identity Google thì gọi cả hai.
  - `use-auth-callback.test.tsx`: exchange thành công thì gọi `syncProviderProfile` đúng một lần và state vẫn là `done` dù `syncProviderProfile` reject; lỗi được log qua `createLogger('auth-callback')` với message cố định `provider profile sync failed`.
  - `sign-in-view.test.tsx` và `sign-up-view.test.tsx`: có nút tên `auth.google.continue`; khi `pending` thì nút bị disabled và hiện `auth.google.redirecting`.
- [ ] **Bước 2:** Chạy `pnpm --filter @memox/web exec vitest run src/features/auth`. Kết quả mong đợi: FAIL.
- [ ] **Bước 3:** Cài theo Interfaces. Trong `useAuthCallback`, sau `exchangeCode` thành công gọi `void service.syncProviderProfile().catch((error) => log.warn('provider profile sync failed', error))`; không chờ kết quả. `useGoogleSignIn` lỗi thì đặt `unavailable` để view hiện `auth.notice.unavailable` có sẵn.
- [ ] **Bước 4:** Chạy test của bước 2, rồi `pnpm --filter @memox/web run typecheck` và `run lint`. Kết quả mong đợi: PASS.
- [ ] **Bước 5:** Chụp và đo: `pnpm verify:site --route /login --final yes` và `--route /register`. Kết quả mong đợi: không tràn ngang, axe sạch, ở 360 và 1440 px, sáng và tối.
- [ ] **Bước 6:** Commit `feat(auth): continue with Google on sign-in and sign-up`.

### Task 4: Cấu hình, runbook, tài liệu

**Files:**
- Modify: `supabase/config.toml`. Thêm `[auth.external.google]` với `enabled = false`, `client_id = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID)"`, `secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET)"`, `skip_nonce_check = false`.
- Create: `docs/runbooks/google-sign-in.md`. Các bước chủ dự án làm:
  - Tạo OAuth client trên Google Cloud, Authorized redirect URI `https://zrzibcjffwozemjlmdcp.supabase.co/auth/v1/callback`.
  - Bật provider Google trong Supabase.
  - Thêm Redirect URLs: domain production, mẫu preview Vercel, `http://localhost:5173/auth/callback`.
  - Deploy lại function `media`.
  - Checklist kiểm tay: tài khoản email cũ, tài khoản mới, người đã có ảnh, tài khoản bị khoá. Tài khoản bị khoá phải bị từ chối, vì GSI-08 dựa vào `auth.users.banned_until` mà `fc_accounts_deactivate_user` đặt; Supabase Auth chặn mọi cách đăng nhập của user bị ban, nên không cần code riêng.
  - Ghi kết quả kiểm local cho trường hợp email chưa xác nhận trùng email Google.
- Modify: `docs/product/project-brief.md`. Ở D5 thêm Google, ghi "chủ dự án chốt 2026-12-17", link tới bản thiết kế.
- Modify: `docs/product/business-rules.md`. Thêm GSI-02 và GSI-03 ở mục tài khoản.
- Modify: WBS (`docs/plans/wbs.md`, `docs/implementation/wbs/`) theo skill `wbs-update`. Đánh `PARTIAL` cho tới khi chủ dự án kiểm trên Google thật.

- [ ] **Bước 1:** Viết các file trên.
- [ ] **Bước 2:** Chạy `node scripts/check-structure.mjs` và validator của `wbs-update`. Kết quả mong đợi: OK.
- [ ] **Bước 3:** Commit `docs(auth): Google sign-in runbook and decision D5`.

### Kiểm chứng trước khi gộp

- [ ] Merge `origin/main` mới nhất, chạy `pnpm gate` (diff gồm vùng db, edge, web, registry). Ghi kết quả thật từng bước. E2E ghi "đang tắt". Đăng nhập Google thật ghi "chưa chạy" cho tới khi chủ dự án cấu hình xong.
- [ ] Tự review theo checklist của `superpowers:requesting-code-review` và ghi rõ là tự review.

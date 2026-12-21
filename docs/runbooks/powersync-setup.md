# Supabase + PowerSync setup

Project Supabase: `studybloom` (ref `zrzibcjffwozemjlmdcp`, `ap-southeast-1`).

App Android/iOS (Capacitor) dùng SQLite native qua `@powersync/capacitor` thay WA-SQLite, cùng schema và connector: [`capacitor-setup.md`](capacitor-setup.md).

## 1. Database (đã làm)

Migrations trong `supabase/migrations/` đã được áp lên project (2026-11-04), theo thứ tự:

| File | Nội dung |
|---|---|
| `20261104100000_baseline_schema.sql` | 22 bảng baseline, giữ nguyên DDL gốc |
| `20261104100100_rls_policies.sql` | RLS theo `owner_id`; bảng tham chiếu chỉ đọc; `study_sessions` chỉ ghi qua RPC |
| `20261104100200_updated_at_triggers.sql` | Trigger `updated_at` cho 16 bảng |
| `20261104100300_study_session_rpc.sql` | `save_study_session` + validate snapshot v1 |
| `20261104100400_powersync_publication.sql` | Publication `powersync` (21 bảng, trừ `deleted_rows`) |
| `20261104100500_account_bootstrap.sql` | Trigger `on_auth_user_created` → `initialize_account()`: 1 nhóm + 9 hộp, `study_settings`, `study_game_settings`; RPC `initialize_my_account()` để sửa lại (chạy lại nhiều lần không tạo trùng) |
| `20261104100600_srs_write_rules.sql` | Client chỉ sửa được khoảng ôn và hành động khi sai của hộp (quyền theo cột); giới hạn khoảng ôn theo `position`; `window_size` ∈ {5, 10, 15, 20} |
| `20261104100700_fix_initialize_account.sql` | Sửa lỗi tên biến trùng tên cột (42702) của migration 100500; lỗi này làm mọi lượt đăng ký thất bại |
| `20261104100800_study_session_state_v2.sql` | Snapshot New Learning v2 (`steps`, `replayQueue`, `replaying`); `save_study_session` nhận v1 và v2 |
| `20261104100900_card_progress_stale_write_guard.sql` | Trigger chặn ghi `card_progress` cũ: `attempt_count`/`success_count` không được giảm, trừ "đặt lại thống kê" (cả hai về 0 và về hộp 0); lỗi `23514` |
| `20261104101000_repeat_session_state_v1.sql` | Snapshot phiên Ôn tập (`study_mode = 'repeat'`, v1); `save_study_session` nhận thêm chế độ này |

Dữ liệu tham chiếu (5 ngôn ngữ, 9 giống, 2 dòng giống của tiếng Ả Rập, 11 từ loại, 5 `study_games`) đến từ migration `20261212150000_seed_reference_catalogues.sql`, chép đúng các dòng của production ngày 2026-12-12 (`on conflict do nothing`, nên production không đổi). File `supabase/seed.sql` đã xoá. Từ P3 của [lộ trình danh mục](../plans/2026-12-12-admin-catalogue-roadmap.md) admin quản lý các bảng này ở trang Danh mục.

Supabase lưu lịch sử migration với version theo thời điểm áp, nên khác prefix tên file trong repo. Khi dùng Supabase CLI sau này, đồng bộ lại bằng `supabase migration repair`.

**Đối chiếu ngày 2026-11-11** (chỉ đọc; so bảng và hàm mà từng file trên `main` tạo với DB thật, chưa so thân hàm):

- Mọi bảng và hàm của 30 migration trên `main` đều có trên DB. Phần "thiếu" đều do migration sau xoá đúng thiết kế: `app_owner`, `is_app_owner`, `set_app_owner` (xoá ở `20261110180000_super_admin_role`), 4 hàm media trên Storage (xoá ở `20261111000000_media_r2`).
- Lịch sử `supabase_migrations.schema_migrations` **thiếu** 12 migration M7/M8 từ `20261110100000_admin_roles` đến `20261110210000_curated_clone`: đối tượng có trên DB nhưng không có dòng lịch sử (đã áp bằng cách khác). `deck_cards_or_subdecks` có dòng nhưng 0 câu lệnh.
- DB đã áp `question_bank` (WBS 9.3) từ nhánh chưa merge `ccr-cd898b5c-mabg0k` (commit `db07560f`, file `20261110230000_question_bank.sql`); `main` chưa có file này.
- ~~Không chạy `supabase db push`~~ **Đã đồng bộ lịch sử ngày 2026-11-11** (36 dòng khớp 36 file, bản cũ sao lưu ở `supabase_migrations.schema_migrations_backup_20261111`); `question_bank` đã vào `main` (PR #219). Quy trình áp migration từ nay: [`production.md`](production.md) §1.

### Đã kiểm chứng trên database

- Cấu trúc: 22 bảng, 22/22 bật RLS, 22 policy, 21 bảng trong publication, 16 trigger `updated_at`.
- Hành vi (2 user giả, chạy trong khối tự rollback, 23 kịch bản): user chỉ thấy dữ liệu của mình; không ghi được bảng tham chiếu; không insert thẳng vào `study_sessions`; RPC trả `applied` / `stale` / `completed` đúng quy tắc revision; snapshot sai cấu trúc bị từ chối (`22023`); user khác không ghi đè được session (`42501`); `anon` không đọc/ghi được gì.
- Khởi tạo tài khoản và quyền ghi SRS (2 user giả, khối tự rollback, 2026-11-04): đăng ký tạo đúng 9 hộp (0, 1, 2, 3, 7, 14, 30, 90 ngày, 100), settings và 5 game settings; gọi lại 2 lần không tạo trùng; được sửa khoảng ôn / hành động khi sai / window size; đổi `position` hay `progress_percent`, thêm/xoá hộp, xoá nhóm đều bị từ chối (`42501`); khoảng ôn 1 giây, 241 ngày, khoảng ôn cho hộp 0 và window size 7 bị từ chối (`23514`); user khác không sửa được; `anon` không gọi được RPC.
- Validator parity: New Learning v1 25/25, v2 39/39; Ôn tập v1 26/26 (2026-11-04) dùng chung giữa Zod và SQL cho cùng kết quả (xem mục 5).
- Chặn ghi `card_progress` cũ (1 user giả, khối tự rollback, 2026-11-04): lên hộp rồi ôn tiếp được; upload cũ (hạ bộ đếm) bị từ chối `23514`; gửi lại cùng giá trị được; bộ đếm 0 ngoài hộp 0 bị từ chối; đặt lại thống kê và đổi `is_excluded` được.
- Advisor: chỉ còn 2 cảnh báo có chủ đích (`deleted_rows` không policy; `save_study_session` là SECURITY DEFINER cho `authenticated`) và 28 FK chưa có index (INFO, xem PROJECT_BRIEF).

## 2. Replication role (đã làm, 2026-11-05)

PowerSync tạo role riêng khi kết nối bằng **Connect with Supabase** (OAuth vào tài khoản Supabase): role `powersync_<id>` có `LOGIN REPLICATION BYPASSRLS` và quyền `SELECT` trên các bảng trong publication. Không cần tạo role bằng tay.

- Lúc kết nối, PowerSync cũng thêm `public.deleted_rows` và `supabase_migrations.schema_migrations` vào publication `powersync`. Hai bảng này không nằm trong Sync Streams nên không xuống client; migration `20261104100400` vẫn chỉ khai báo 21 bảng cần đồng bộ.
- ⚠ Wizard "Connect with Supabase" tạo role bằng `CREATE ROLE … PASSWORD E'…'` qua Management API, nên **mật khẩu bị ghi nguyên văn vào log Postgres**. (SQL chạy trong SQL Editor của dashboard thì được che thành `{REDACTED}`.)
- **Quyết định (2026-11-05):** môi trường Development tạm chấp nhận điều này, vì log chỉ giữ ngắn hạn và chỉ người có quyền vào project mới xem được. **Production (WBS 6.4) không dùng wizard:** tạo role bằng tay trong SQL Editor (lệnh bên dưới), rồi nhập host, user, mật khẩu vào PowerSync → Database Connection. Khi cần đổi mật khẩu thì `alter role` chạy riêng một lệnh trong SQL Editor, rồi sửa kết nối (✏️) và Test connection; không xoá và tạo lại kết nối bằng wizard.
- Lịch sử: role `powersync_role` tạo tay đã xoá; lần kết nối đầu bằng wizard tạo `powersync_dfc1ca9853b2cd68e8c0351b`, đổi mật khẩu lệch với PowerSync nên mất kết nối; kết nối lại bằng wizard tạo `powersync_8cd873f981cb9a010b651367` (đang dùng). Role `powersync_dfc1…` không còn dùng, cần thu hồi quyền rồi `drop role`.

Cách làm tay (khi không dùng tích hợp Supabase), chạy trong SQL Editor, mật khẩu không commit:

```sql
create role powersync_role with replication bypassrls login password '<mật khẩu mạnh>';
grant select on all tables in schema public to powersync_role;
alter default privileges in schema public grant select on tables to powersync_role;
```

## 3. PowerSync Cloud instance (đã làm, 2026-11-05)

- Instance: `studybloom / Development`, URL `https://6aec974cb0047aeb6df9d826.powersync.journeyapps.com` (đặt ở `VITE_POWERSYNC_URL`; không phải bí mật).
- **Database connection:** `db.zrzibcjffwozemjlmdcp.supabase.co:5432`, database `postgres`, role `powersync_8cd873f981cb9a010b651367` do wizard tạo (mục 2).
- **Client Auth:** Supabase Auth (cấu hình đăng nhập: [`supabase-auth-setup.md`](supabase-auth-setup.md)). Project dùng khoá ký JWT mới (ES256), JWKS: `https://zrzibcjffwozemjlmdcp.supabase.co/auth/v1/.well-known/jwks.json`.
  - **JWT Audience phải có `authenticated`** (Client Auth → JWT Audience → Add). Token Supabase luôn mang `aud = authenticated`; thiếu giá trị này PowerSync trả 401 `PSYNC_S2105 Unexpected "aud" claim value`, app hiện lỗi đồng bộ và không tải được dữ liệu tham chiếu (danh sách ngôn ngữ). Tick "Use Supabase Auth" không thay được bước này khi dùng JWKS URI. Gặp 2026-11-06.
- **Sync Streams:** nội dung `powersync/sync-config.yaml` (edition 3), deploy ngày 2026-11-05, đang Active.
- Kiểm chứng (2026-11-05, sau khi kết nối lại): slot `powersync_6aec974cb0047aeb6df9d826_1_a1aa` (`pgoutput`) `active`, walsender của role mới đang chạy; dashboard Health "All clear". Slot không active thì giữ WAL lại (đo được ~64 MB sau ~10 phút mất kết nối), nên khi PowerSync báo lỗi kết nối phải sửa sớm.

Sau khi sửa `powersync/sync-config.yaml`: dán vào dashboard → Sync Streams → Validate → Deploy.

**Thêm bảng vào đồng bộ** (lần đầu: migration `20261112020000_exam_offline_sync`, docs/architecture/offline-sync.md): migration `alter publication powersync add table …` và **cấp `SELECT` cho role replication** (role của PowerSync chỉ được cấp trên các bảng có trong publication lúc kết nối; thiếu quyền thì PowerSync không đọc được bảng mới). Migration cấp theo vòng lặp trên mọi role `powersync%` có `REPLICATION`, không ghi tên role. Thứ tự: áp migration → deploy sync rules → phát hành bản app có `schema.ts` mới. Kiểm sync rules trước khi dán: cài tạm `@powersync/service-sync-rules` trong một thư mục ngoài repo và gọi `SqlSyncRules.validate(yaml, { defaultSchema: 'public', throwOnError: false })` (Node 22 cần cờ `--js-explicit-resource-management`).

## 4. Client

- Schema SQLite: `apps/web/src/infrastructure/powersync/schema.ts` (test `schema-parity.test.ts` bảo đảm khớp publication và sync rules).
- Connector: `apps/web/src/infrastructure/powersync/supabase-connector.ts`. `study_sessions` upload qua RPC; bảng tham chiếu không bao giờ upload; lỗi vĩnh viễn (`22xxx`, `23xxx`, `42501`) bị bỏ để hàng đợi không kẹt, lỗi mạng thì PowerSync thử lại.
- Khởi tạo: `apps/web/src/infrastructure/powersync/database.ts`; vòng đời theo phiên đăng nhập: `sync-lifecycle.ts`, gắn vào app bằng `apps/web/src/app/providers/sync-provider.tsx` (`AppSyncProvider`, `useAppSync`; `usePowerSync()` của `@powersync/react` dùng được bên dưới khi DB đã mở).
- Vòng đời:
  - Đăng nhập → mở DB `studybloom.sqlite` → nếu DB đang chứa dữ liệu của tài khoản khác thì `disconnectAndClear()` trước → `initialize_my_account()` (bỏ qua nếu lỗi mạng) → `connect()` (không chờ; offline vẫn dùng được dữ liệu cục bộ).
  - Phiên kết thúc mà không bấm đăng xuất (hết hạn, đăng xuất ở tab khác): chỉ đóng DB, giữ dữ liệu và hàng đợi upload.
  - Bấm đăng xuất: nếu còn thay đổi chưa lên server thì hỏi lại; sau đó `disconnectAndClear()`, rồi `auth.signOut()`.
  - Chủ dữ liệu trên máy ghi ở localStorage `studybloom.localDatabaseOwner`.
- SDK PowerSync được tải bằng `import()` (`sync-runtime.ts`) chỉ khi có người đăng nhập, để bundle đầu nhỏ hơn 500 kB.
- Vite: `optimizeDeps.exclude: ['@powersync/web']`, `worker.format: 'es'`. Build sinh `worker-*.js` và các file `wa-sqlite*.wasm`.

## 5. Validator parity

Snapshot `study_sessions.state` được validate ở hai nơi: Zod (`apps/web/src/features/study/domain/session-state.ts`) và SQL (`public.is_valid_new_learning_state_v3`; v1 và v2 còn giữ cho các dòng cũ). Khi sửa một bên:

1. Thêm case vào file case tương ứng trong `apps/web/src/features/study/domain/__fixtures__/` (`new-learning-state-v3-cases.json`, `new-learning-state-v4-cases.json`, `repeat-state-v1-cases.json`).
2. `pnpm test` (phía Zod).
3. `pnpm test:db` chạy mọi bộ case trên PostgreSQL cục bộ (mọi migration áp vào một cluster tạm) và fail khi SQL lệch Zod. Trên database thật: `node scripts/session-state-parity-sql.mjs [snapshot]` (`new-learning-v1`, `new-learning-v2`, `new-learning-v3` mặc định, `repeat-v1`) rồi chạy query in ra. Kết quả phải là `matching = total`, `mismatches = '-'`.

Đổi cấu trúc snapshot thì tăng version (v4) ở cả hai bên; không sửa version cũ tại chỗ. v3 (2026-11-11, migration `20261111020000_study_session_state_v3.sql`) thêm phạm vi gốc: `deckId` rỗng kèm `languagePair`.

## Tự phục hồi khi kết nối đồng bộ kẹt

Trên PWA Android đã quan sát một trang chạy nhiều giờ rơi vào vòng lặp `connecting` → `network error` / `Failed to fetch` / `timed out after 30000ms` kéo dài hàng giờ và không tự hồi phục, trong khi một trang mới mở trên cùng điện thoại, cùng mạng, đồng bộ xong khoảng 5 giây (server, Postgres và dữ liệu đều khỏe). Nguyên nhân chính đã tìm thấy (mục "Trang ở nền nhả quyền đồng bộ" bên dưới); bộ theo dõi vẫn giữ làm lưới an toàn (`app/providers/sync-watchdog.tsx`, logic thuần `infrastructure/powersync/sync-watchdog.ts`):

- Đếm các lần kết nối thất bại liên tiếp khi trình duyệt báo online (một lần thất bại = một chuỗi snapshot lỗi, đếm một lần; phase `synced` đặt lại về 0; thay đổi bị server từ chối không tính).
- Sau **3 lần**: `StartedSync.reconnect()` ngắt kết nối rồi kết nối lại (dữ liệu và hàng đợi tải lên trên máy giữ nguyên).
- Sau **6 lần** (kết nối lại không giúp): thông báo không chặn "Đồng bộ đang gặp sự cố" có nút **Tải lại**; biến mất khi đã `synced`. Không bao giờ tự tải lại trang, vì có thể đang trả lời thẻ.
- Mỗi hành động ghi một dòng `warn` (`sync keeps failing; reconnecting`, `sync still failing after a reconnect; suggesting a reload`) để xem ở trang admin xem kết nối lại có cứu được không.

Chỉnh ngưỡng: tham số của `createSyncWatchdog` (`reconnectAfter`, `suggestReloadAfter`).

## Trang ở nền nhả quyền đồng bộ (2026-11-12)

Nguyên nhân của vòng lặp "kẹt" ở mục trên, tìm thấy qua log của thiết bị (`client_logs`, 2026-11-11): Android Chrome không có `SharedWorker`, nên PowerSync (`TabLocalStreamingSyncImplementation`) chỉ cho **một trang** của origin đồng bộ. Đó là trang giữ Web Lock `streaming-sync-sync-studybloom.sqlite` (upload thì giữ `streaming-sync-crud-…`). Các trang khác chờ khoá và chỉ chép trạng thái của trang kia qua `BroadcastChannel`. Khi người dùng mở cả PWA lẫn tab Chrome, hoặc một trang cũ còn sống ở nền:

- trang ở nền bị Android cắt mạng, lặp `TypeError: network error`; trang đang dùng chép lại lỗi đó;
- hoặc trang ở nền bị đóng băng mà vẫn giữ khoá; trang đang dùng chờ mãi (log thấy 40 phút `phase=offline`, `lastSyncedAt` đứng yên, `pending` tăng dần, khoá `streaming-sync-sync` vừa trong `held` vừa trong `pending`).

Cách xử lý (`startSync` trong `infrastructure/powersync/sync-lifecycle.ts`, `visibility: browserPageVisibility()` trong `app/providers/sync-provider.tsx`): khi `document.visibilityState` chuyển sang `hidden`, trang gọi `disconnect()` để nhả khoá; khi hiện lại thì `connect()`. Trang mở ra ở trạng thái ẩn chỉ kết nối khi được hiện. `reconnect()` của watchdog gọi trong lúc ẩn chỉ ngắt, không kết nối lại. Dữ liệu vẫn ghi xuống máy khi ở nền và lên server khi một trang đang hiện đồng bộ.

Log: `connecting PowerSync (start | page shown | reconnect)`, `page hidden; disconnecting PowerSync to release the sync lock`. Kiểm tra: `sync-lifecycle.test.ts`, `e2e/device-log.spec.ts` (ẩn trang thì không còn khoá `streaming-sync-*`, hiện lại thì lấy lại).

# MemoX — Project Brief

Ứng dụng Flashcard + Spaced Repetition System (SRS) cho Web/PWA, Android và iOS từ một React codebase.
Tên app: **MemoX** (chủ dự án chốt 2026-12-10, thay StudyBloom vì tên cũ mang ý hoa; [ADR 0007](../architecture/decisions/0007-remove-flower-motif.md)). Khẩu hiệu cũ "Grow what you know." bỏ cùng tên cũ. Định danh kỹ thuật giữ nguyên có chủ đích (`studybloom`, `@memox/*`, `com.studybloom`, project Supabase và PowerSync, repo, domain Vercel, khoá lưu trên máy); danh sách ở ADR 0007.

Tài liệu này ghi lại các quyết định đã được chủ dự án chốt. Đây là nguồn sự thật cho các agent làm việc tiếp.

## Tech stack (V1)

| Thành phần | Công nghệ |
|---|---|
| Framework | React 19 |
| Build tool | Vite 8 |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS v4 |
| UI components | shadcn/ui + Base UI |
| Icons | Lucide React |
| Animation | Motion |
| Routing | TanStack Router |
| UI state | Zustand (chỉ transient UI state) |
| Forms / validation | React Hook Form + Zod |
| Localization | react-intl |
| Date & time | date-fns |
| Local database | PowerSync + SQLite |
| Cloud database | Supabase PostgreSQL (authoritative) |
| Auth | Supabase Auth |
| Backend | Supabase PostgREST + RPC + Edge Functions |
| Storage | Cloudflare R2 (media học liệu, qua Edge Function `media`); Supabase Storage không còn dùng cho media |
| Mobile | Capacitor 8 |
| Web/PWA | vite-plugin-pwa + Workbox |
| Testing | Vitest + React Testing Library + Playwright |
| Package manager | pnpm |
| Hosting | Cloudflare Workers Static Assets (`https://memoxlearning.com`, [`docs/runbooks/cloudflare-setup.md`](../runbooks/cloudflare-setup.md); Vercel tạm dừng từ 2026-12-26; production: [`docs/runbooks/production.md`](../runbooks/production.md)) |
| CI/CD | GitHub Actions: `ci.yml` chạy tay (`workflow_dispatch`), `nightly.yml` chạy mỗi đêm (`pnpm gate --all` và đo toàn site); điều kiện merge là bước kiểm ở local (`AGENTS.md`, mục "Merge và CI") |

Không dùng trong V1: Flutter, Next.js, Redux, ORM, TanStack Query, Spring Boot.

## Cấu trúc dự án

```
apps/web/src/
  app/        data/ layout/ providers/ router.ts
  routes/
  features/<feature>/  domain/ data/ stores/ hooks/ ui/ screens/ index.ts
  shared/     ui/ hooks/ stores/ styles/ lib/
  infrastructure/  powersync/ supabase/ capacitor/
  l10n/
  main.tsx
apps/web/tests/ e2e/ supabase/ powersync/ android/ ios/ docs/
```

- `domain/`: business rules thuần TypeScript, không phụ thuộc framework.
- `data/`: repositories, SQL queries, truy cập PowerSync.
- `stores/`: Zustand, chỉ transient UI state.
- `hooks/`: nối UI với data/domain.
- `shared/ui/`: shared components và design tokens.

## Dữ liệu

- Schema hiện hành: bảng ở `supabase/migrations/`, routine ở `supabase/schemas/`; trạng thái áp lên production ở [`docs/runbooks/production.md`](../runbooks/production.md). [`schema-baseline-22-tables.sql`](../architecture/database/schema-baseline-22-tables.sql) là ảnh chụp đầu dự án (22 bảng), không còn là nguồn.
- UI đọc/ghi dữ liệu nghiệp vụ qua PowerSync SQLite, đồng bộ theo tài khoản.
- `study_sessions` lưu trạng thái Resume (JSON snapshot có version, `revision` cho optimistic concurrency). Snapshot **không** quyết định việc lên box.
- `card_progress` + `card_completed_games` là nguồn tiến độ SRS.
- New Learning: Box 0 → Review → Match → Guess → Recall → Fill → Box 1.

## Hạ tầng

| Thành phần | Giá trị |
|---|---|
| Supabase project | `studybloom` · ref `zrzibcjffwozemjlmdcp` · region `ap-southeast-1` (Singapore) · Postgres 17 · org "giapnt's Org" (Free) |
| API URL | `https://zrzibcjffwozemjlmdcp.supabase.co` |
| Biến môi trường | `apps/web/.env.local` (có commit, chỉ giá trị public: URL Supabase, publishable key, URL PowerSync); secret không bao giờ nằm trong `VITE_*` |
| Trạng thái DB | Production; lịch sử migration và lần đồng bộ gần nhất: [`docs/runbooks/production.md`](../runbooks/production.md) mục 1. Lần dựng đầu (2026-11-04): [`docs/runbooks/powersync-setup.md`](../runbooks/powersync-setup.md) |
| PowerSync | Instance Cloud `studybloom / Development` (`https://6aec974cb0047aeb6df9d826.powersync.journeyapps.com`), Sync Streams edition 3 từ `powersync/sync-config.yaml` đang Active, replication chạy (2026-11-05). App đã kết nối (`apps/web/src/infrastructure/powersync/`) |

## UI

- Design System thống nhất; không hardcode màu, spacing, radius theo từng màn hình; không lạm dụng hoạ tiết hoa lá hay animation trang trí; từ 2026-12-10 không dùng mô-típ hoa ([ADR 0007](../architecture/decisions/0007-remove-flower-motif.md)).
- Đa nền tảng ngang hàng: web desktop/tablet, PWA, Android và iOS (Capacitor) từ một codebase. Bố cục thích ứng theo bề rộng: điện thoại dùng điều hướng dưới và safe area; tablet/desktop dùng điều hướng phù hợp màn rộng. Hỗ trợ cả cảm ứng lẫn bàn phím/chuột trên mọi nền tảng.
- Accessibility: contrast, focus state, screen reader, reduced motion.
- Điều khiển ở `components/ui` (shadcn); vật thể và khối dùng chung nhiều feature ở `shared/ui`, viết mới trong M24 (`DESIGN.md`, [ADR 0006](../architecture/decisions/0006-shadcn-presentation-layer.md)). Các widget `Sb*` cũ đã gỡ.

## Trình tự triển khai

1. ~~Duyệt visual direction~~ — đã chốt **C′: Editorial Garden + bo góc Botanical Calm** (2026-11-04). (Bản mockup `visual-directions.html` đã xoá; hướng này sau đó được thay bằng theme shadcn, xem ADR 0008.)
2. ~~Viết `docs/archive/design.md` và design tokens~~ — [`docs/archive/design.md`](../archive/design.md), `theme.css` (đã thay bằng `apps/web/src/index.css`). 
3. ~~Scaffold dự án + shared components~~ — Vite 8, React 19, TS strict, Tailwind v4, shadcn/ui (Base UI), TanStack Router, react-intl, Vitest. Đã có SbDeckCard, SbStudyGameShell, SbStudyProgress, SbSrsBoxIndicator, SbSessionResumeBanner/Dialog, SbSyncStatusIndicator. Chưa có: SbCardEditor (cần data layer và form). Cập nhật 2026-11-12: form thẻ nằm ở `features/cards/components/card-editor.tsx`, không thành widget dùng chung; SbSrsBoxIndicator đã xoá vì không màn nào dùng. (M24 gỡ toàn bộ `Sb*`; vật thể dùng chung nay ở `shared/ui`.)
4. Kiểm chứng PowerSync offline sync và Session Resume. Kế hoạch chi tiết các bước tiếp theo: [`wbs.md`](../plans/wbs.md).
   - ~~4a. Migration, RLS, RPC, sync rules, client schema, connector, domain + repository Session Resume~~ (2026-11-04).
   - 4b. Tạo PowerSync instance, gắn PowerSync + đăng nhập vào app, kịch bản Playwright offline/online/2 thiết bị.
5. Triển khai màn hình nghiệp vụ.

## Quyết định đã ghi nhận

| ID | Quyết định | Trạng thái |
|---|---|---|
| D1 | **Revision của `study_sessions`:** client tự tăng `revision` mỗi lần lưu (offline-first). Server (`save_study_session`) chỉ nhận snapshot có revision **lớn hơn hẳn** bản đang lưu, trong một câu lệnh nguyên tử; bằng hoặc nhỏ hơn → `stale` (retry không gây hại); session đã `completed` không mở lại. Hai thiết bị cùng sửa thì bản có nhiều bước lưu hơn thắng; snapshot thua chỉ mất vị trí resume, không mất tiến độ SRS. Khác cách đọc chữ "atomic increment" trong comment baseline (server tự tăng): server tự tăng không dùng được khi client lưu nhiều lần lúc offline trước khi đồng bộ. | **Chốt theo hành vi hiện tại (QĐ-5, 2026-12-12).** Code hiện tại (2026-12-12, commit `378b0f24`) làm đúng cột Quyết định. Client cộng 1 vào `revision` mỗi lần lưu, trong transaction cục bộ (`nextLocalRevision`, `apps/web/src/features/study/domain/session-revision.ts:12`; gọi ở `features/study/data/study-session-repository.ts:125` và `:141`). Server `fc_study_save_study_session` (`supabase/schemas/public/functions/study/fc_study_save_study_session.sql:37–46`, migration `20261120102800_create_study_functions.sql`) ghi bằng một lệnh `insert … on conflict … where revision < revision mới và status <> 'completed'`; không ghi được thì trả `completed` hoặc `stale` (`:56–59`), và connector coi cả hai là đã xử lý (`apps/web/src/infrastructure/powersync/supabase-connector.ts:206–209`, `isSnapshotWriteOutcome` ở `apps/web/src/shared/lib/snapshot-write-outcome.ts:3–5` nhận `applied`, `stale`, `completed`). Test khoá: `study-session-repository.test.ts` (revision tăng mỗi lần lưu), `supabase-connector.test.ts` (`stale` không làm lỗi hàng đợi tải lên). `session-revision.test.ts` khoá `decideSnapshotWrite`, bản TypeScript của luật server mà không code sản phẩm nào gọi. Không test SQL nào khoá luật phía server. |
| D2 | `deleted_rows`: giữ bảng theo baseline nhưng chưa thêm trigger ghi; PowerSync tự đồng bộ thao tác DELETE. | Đang đúng như đề xuất: không migration hay routine nào ghi `deleted_rows` (kiểm 2026-12-12) |
| D3 | Snapshot chỉ chấp nhận `study_mode = 'new_learning'`, version 1. Mode khác bị từ chối cho đến khi có schema. | Hết hiệu lực: server có validator `new_learning` v1–v4 và `repeat` v1 (`supabase/schemas/public/functions/study/fc_study_validate_*`) |
| D4 | Lên Box 0 → 1 chỉ dựa trên `card_progress` + `card_completed_games` (đủ 5 game); không dựa vào snapshot (`features/study/domain/new-learning-promotion.ts`). | Theo baseline |
| D5 | Đăng nhập (Q3): **email + mật khẩu, có email xác nhận**, use case giống StoryNest: đăng nhập, đăng ký → màn "kiểm tra email" (không có nút gửi lại email xác nhận), quên mật khẩu → "đã gửi" + gửi lại sau 60 giây, đặt lại mật khẩu từ link, đăng xuất, đổi mật khẩu trong Cài đặt (nhập lại mật khẩu hiện tại). Xoá tài khoản chỉ admin làm, ở trang admin sau; app người dùng không có (chủ dự án chốt 2026-11-06). Link trong email đi qua `/auth/callback` (PKCE, `exchangeCodeForSession`) rồi tới `next`; chỉ theo đường dẫn cùng site. Đăng nhập bằng Google thêm ngày 2026-12-17 (chủ dự án chốt; web trước, mobile sau; tên và ảnh Google chỉ điền khi tài khoản chưa có): [`2026-12-17-google-sign-in-design.md`](features/2026-12-17-google-sign-in-design.md). Magic link và provider khác để sau. Code: `apps/web/src/features/auth/`. | Chủ dự án chốt 2026-11-05 |
| D6 | **Định hướng: giải pháp quản lý giáo dục.** Ngoài người học cá nhân, app phục vụ giáo viên (soạn đề, tạo lớp, giao và chia sẻ đề) và trung tâm (hiệu trưởng thêm giáo viên, theo dõi lớp và điểm). Mỗi người có không gian cá nhân; một tài khoản học được ở nhiều trung tâm; vai trò trung tâm và lớp tính theo phạm vi, không nằm trong `user_roles`. Nền móng, schema, quyền và thứ tự làm: [`edu-platform.md`](features/edu-platform.md). | Chủ dự án chốt 2026-11-13 (E1–E38); thiết kế chi tiết chờ duyệt |

## Câu hỏi mở

1. ~~Bộ box SRS mặc định~~ → [`business-rules.md`](business-rules.md) §1.1 (9 hộp; 1, 2, 3, 7, 14, 30, 90 ngày; sai thì về hộp 1).
2. ~~Tiêu chí qua từng game, reset `card_completed_games`~~ → BUSINESS_RULES §2, §3 và bảng §1.6.
3. ~~ID và code của `study_games`~~ → giữ 1–5 = review, match, guess, recall, fill (trùng thứ tự trong bản phân tích).
4. **Index cho 28 foreign key** (Supabase advisor, mức INFO): thêm khi có dữ liệu thật, vì đây là thay đổi so với baseline.
5. **Các điểm R1–R6** trong BUSINESS_RULES §7: R1, R3, R5, R6 đã chốt theo hành vi hiện tại (QĐ-5, 2026-12-12), xem cột "Hành vi hiện tại" của §7. Phần đề xuất của R3 (tuỳ chọn "bỏ qua dấu") và R5 (ghi chú trong schema) chưa có trong code, còn chờ chủ dự án.

## Tài liệu tham khảo bên ngoài

`apk/lexilize/` chứa bản phân tích hành vi ứng dụng Lexilize 5.1.23 (mã dịch ngược `jadx-src`, đặc tả, `reconstruction/`). File APK, `jadx-full/`, `.archify/`, cơ sở dữ liệu đóng gói và `arp-trial/` đã gỡ khỏi `main` (bước 26.14 của M26); bản đầy đủ ở nhánh `backup/main-2026-12-12`. Chỉ dùng để rút luật nghiệp vụ, viết lại bằng lời của mình trong `business-rules.md`; không sao chép code, chuỗi giao diện hay tài nguyên vào MemoX. Nên đọc từ `analysis-rerun/dac-ta-nghiep-vu/` (đặc tả tổng hợp) trước, sau đó mới tới `reconstruction/feature-packets/` (chi tiết đã audit).

Repo là pnpm workspace: app chính ở `apps/web` (Web/PWA, sau này bọc Capacitor). Site quản trị nằm chung app này (`routes/_admin`, [`docs/runbooks/admin-site.md`](../runbooks/admin-site.md)). `supabase/`, `powersync/`, `docs/`, `scripts/` dùng chung ở gốc.

# Truyện theo bản ngôn ngữ, WP 6: phát hành bản đọc lên R2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tài liệu của mỗi (chương, ngôn ngữ) đang chờ được tải lên bucket riêng tư trên R2 theo mã băm rồi ghi nhận; người đọc đã đăng nhập xin được URL ký ngắn hạn để tải; object không còn dòng nào trỏ tới được dọn.

**Architecture:** Edge Function `media` là cổng R2 duy nhất, nên thêm hai action (`publish-story-editions`, `story-edition-urls`) và mở rộng `cleanup`; logic nằm ở một service riêng trong `core/` với cổng database và storage giả được. Postgres chỉ thêm hàm gọi phát hành theo cron (mẫu `fc_srs_dispatch_reminders`) và hàm liệt kê mã băm không còn dùng. Thứ tự "tải lên trước, ghi nhận sau" và phép so-rồi-ghi của WP 1 làm cho chạy lặp, chạy chồng hay chết giữa chừng đều vô hại.

**Tech Stack:** TypeScript thuần trong `supabase/functions/media/core` (vitest, workspace `@memox/edge-functions`), Web Crypto và `CompressionStream` (có ở Deno và Node), PostgreSQL 17, pg_cron + pg_net + Vault, test SQL qua `scripts/test-db.sh` trong WSL.

**Spec:** [`docs/product/features/stories-editions.md`](../product/features/stories-editions.md) (ED14–ED17, §5.2 "Thân ở R2", §6, §6.1, AC-ED13). Nhánh xếp chồng lên `feat/stories-editions-server` (PR #63) vì dùng ba RPC của WP 1.

## Global Constraints

- Bucket riêng tư (chủ dự án chốt 2026-12-26: "Bucket để riêng tư với URL ký"). Khoá object `v1/<sha256 hex>.json`; nội dung là đúng chuỗi `body` Postgres trả ra, UTF-8, nén gzip, `Content-Type: application/json; charset=utf-8`, `Content-Encoding: gzip`.
- Không thêm function, không thêm bộ khoá R2, không thêm dependency. Khoá R2 và service-role chỉ ở trong `media`.
- Test của R2 là giả (`MemoryStorage`); phần cần Cloudflare thật ghi BLOCKED ở `docs/runbooks/media-r2.md`, không ghi PASS.
- Hạn mức đã tra 2026-12-26: Edge Function 2 giây CPU mỗi worker, 150 giây mỗi lượt, 256 MB, 500.000 lượt gọi mỗi tháng (gói Free); R2 10 GB, 1 triệu thao tác loại A và 10 triệu loại B mỗi tháng, tải xuống không tính phí. Một lượt phát hành vì vậy dừng ở 4 MB tài liệu hoặc 40 giây.
- `media` bật `verify_jwt`: lời gọi từ cron phải mang một JWT của project ở `Authorization` và secret dùng chung ở `x-cleanup-secret` (cùng secret với `cleanup`, không thêm cơ chế thứ hai).
- Thiếu bucket hay thiếu secret không được làm hỏng các action đang chạy của `media` (`cleanup` vẫn trả 200).
- Migration chỉ thêm, dấu thời gian `202612261015xx`; mỗi routine một file cùng tên ở `supabase/schemas/public/functions/stories/`, `comment on function` đủ 7 khoá.
- Không áp gì lên production, không triển khai function, không đụng Cloudflare trong WP này.

## Review Focus

1. Bucket chưa được tạo hoặc R2 sập giữa lượt: không dòng nào được ghi nhận, `cleanup` của media vẫn chạy xong.
2. Chương bị sửa giữa lúc lấy hàng chờ và lúc ghi nhận: object cũ đã lên R2 nhưng dòng không được ghi nhận; lượt sau phát hành bản mới.
3. Một dòng lỗi mãi ở đầu hàng chờ: không được làm lượt chạy lặp vô hạn; các dòng khác trong lô vẫn được phát hành.
4. Người đọc hỏi chương nháp, chương lạ, ngôn ngữ chưa phát hành: không có URL cho thứ họ không được đọc; token không hợp lệ thì 401 và không gọi database.
5. Chuỗi có chữ ngoài ASCII: mã băm tính trên byte UTF-8 trước khi nén; object giải nén ra đúng chuỗi gốc.
6. Lượt dọn: không xoá object còn được `content_hash` hoặc `published_hash` trỏ tới, không xoá object mới hơn một ngày, không đụng khoá không đúng mẫu `v1/<băm>.json`.

---

### Task 1: Bucket bản đọc trong lớp storage và cấu hình

**Files:**
- Modify: `supabase/functions/media/core/storage.ts`, `core/r2-storage.ts`, `core/config.ts`, `core/testing/memory-storage.ts`
- Test: `core/r2-storage.test.ts`, `core/config.test.ts`

**Interfaces:**
- Produces: `type Bucket = 'draft' | 'public' | 'editions'`; `interface PutOptions { contentEncoding?: string; cacheControl?: string }`; `ObjectStorage.putObject(bucket, key, bytes, contentType, options?: PutOptions)`; `MediaConfig.editionsBucket` (biến `R2_BUCKET_STORY_EDITIONS`, mặc định `memox-story-editions`); `StoredBlob.contentEncoding: string | null` trong `MemoryStorage`.

- [ ] **Step 1:** Test: `putObject('editions', 'v1/x.json', bytes, 'application/json; charset=utf-8', { contentEncoding: 'gzip', cacheControl: 'private, max-age=31536000, immutable' })` gửi một `PUT` tới `…/memox-story-editions/v1/x.json` với ba header đó và `X-Amz-SignedHeaders` có `cache-control;content-encoding;content-type;host`; không có `options` thì chữ ký như cũ. `readConfig` trả `editionsBucket` mặc định và theo biến môi trường.
- [ ] **Step 2:** Run: `pnpm --filter @memox/edge-functions exec vitest run media/core/r2-storage.test.ts media/core/config.test.ts`. Expected: FAIL (bucket và tham số chưa có).
- [ ] **Step 3:** Cài đặt; `index.ts` truyền `editions: config.editionsBucket`.
- [ ] **Step 4:** Chạy lại. Expected: PASS. `pnpm --filter @memox/edge-functions run typecheck`. Commit.

### Task 2: Service phát hành, cấp URL và dọn

**Files:**
- Create: `core/story-edition-database.ts`, `core/story-editions.ts`, `core/testing/fake-story-edition-database.ts`
- Test: `core/story-edition-database.test.ts`, `core/story-editions.test.ts`

**Interfaces:**
- Consumes: `ObjectStorage` của Task 1; RPC của WP 1.
- Produces:
  - `interface WaitingEdition { chapterId: string; languageId: number; contentHash: string; byteSize: number; body: string }`, `interface EditionKey { chapterId: string; languageId: number; hash: string; byteSize: number }`
  - `interface StoryEditionDatabase { unpublished(limit: number): Promise<WaitingEdition[]>; markPublished(chapterId: string, languageId: number, contentHash: string): Promise<boolean>; keys(token: string, chapterIds: readonly string[], languageId: number): Promise<EditionKey[]>; unreferencedHashes(hashes: readonly string[]): Promise<string[]> }`
  - `createStoryEditionDatabase(service: RpcClient, asUser: (token: string) => RpcClient): StoryEditionDatabase` — `keys` gọi `fc_stories_list_chapter_edition_keys` bằng client của người gọi, ba hàm còn lại bằng client service-role (`fc_stories_list_unpublished_chapter_editions`, `fc_stories_mark_chapter_edition_published`, `fc_stories_list_unreferenced_edition_hashes`).
  - `createStoryEditionService(deps: { db: StoryEditionDatabase; storage: ObjectStorage; isEditor(actor: string): Promise<boolean>; config: Pick<MediaConfig, 'readTtlSeconds'>; logger: Logger; now: () => Date })` trả `{ publish(actor: string | null): Promise<PublishReport>; urls(token: string, chapterIds: readonly string[], languageId: number): Promise<{ editions: EditionUrl[] }>; deleteOrphans(): Promise<number | null> }`
  - `interface PublishReport { published: number; superseded: number; failed: number; drained: boolean }`; `interface EditionUrl { chapterId: string; languageId: number; hash: string; byteSize: number; url: string; expiresAt: string }`
  - Hằng số: `EDITION_PUBLISH_BATCH_SIZE = 10`, `EDITION_PUBLISH_BYTE_BUDGET = 4 * 1024 * 1024`, `EDITION_PUBLISH_WALL_BUDGET_MS = 40_000`, `EDITION_ORPHAN_AGE_MS = 24 * 60 * 60 * 1000`, `EDITION_SWEEP_LIST_LIMIT = 20_000`, `EDITION_HASH_CHUNK = 1000`; `editionKey(hash) = 'v1/' + hash + '.json'`.

Luật của `publish`: `actor` khác `null` mà không phải editor thì `forbidden`. Lặp: hết ngân sách thì dừng; lô rỗng thì `drained = true`; lô chỉ còn dòng đã thử trong lượt này thì dừng. Mỗi dòng: SHA-256 của `body` khác `contentHash` thì lỗi; nén gzip; `putObject`; `markPublished` trả `true` là `published`, `false` là `superseded`. Lỗi của một dòng được ghi log (`story_editions.publish_failed`, không ghi chữ của chương) và không chặn dòng sau.

- [ ] **Step 1:** Test của cổng database: mỗi hàm gọi đúng tên RPC, đúng tham số, đúng client; `keys` dùng client của token. Test của service, mỗi dòng Review Focus 1–3, 5, 6 một ca, cộng: phát hành hai dòng rồi `drained`; object giải nén ra đúng `body` và mang đúng ba header; học viên gọi `publish` bị `forbidden`; `urls` trả URL ký của bucket `editions` cho đúng các khoá database trả, hạn theo `readTtlSeconds`; ngân sách byte dừng lượt giữa chừng với `drained = false`.
- [ ] **Step 2:** Run: `pnpm --filter @memox/edge-functions exec vitest run media/core/story-edition`. Expected: FAIL (module chưa có).
- [ ] **Step 3:** Cài đặt.
- [ ] **Step 4:** Chạy lại. Expected: PASS. Commit.

### Task 3: Action của handler và nối dây

**Files:**
- Modify: `core/handler.ts`, `index.ts`
- Test: `core/handler.test.ts`

**Interfaces:**
- Consumes: service của Task 2.
- Produces: `HandlerDeps.editions`; action `publish-story-editions` (secret ở `x-cleanup-secret`, hoặc editor đã đăng nhập) trả `PublishReport`; action `story-edition-urls` với body `{ chapterIds: string[1..200], languageId: integer 1..32767 }` trả `{ editions: EditionUrl[] }`; `cleanup` trả thêm `storyEditionOrphansDeleted: number | null`.

- [ ] **Step 1:** Test: `publish-story-editions` với secret đúng chạy không cần người dùng; secret sai rơi về đường đăng nhập (401 khi không có token, 403 với học viên); `story-edition-urls` không token là 401 và không gọi database, `chapterIds` rỗng, 201 id, id không phải UUID, `languageId` không phải số nguyên dương là 400, hợp lệ thì trả URL; `cleanup` trả 200 kèm `storyEditionOrphansDeleted`, và vẫn 200 với `null` khi bucket bản đọc lỗi.
- [ ] **Step 2:** Run: `pnpm --filter @memox/edge-functions exec vitest run media/core/handler.test.ts`. Expected: FAIL.
- [ ] **Step 3:** Cài đặt; `index.ts` tạo `asUser` (client mang `Authorization: Bearer <token của người gọi>`) và service.
- [ ] **Step 4:** Run: `pnpm --filter @memox/edge-functions run check`. Expected: PASS. Commit.

### Task 4: Hàm gọi phát hành theo cron và hàm liệt kê mã băm không còn dùng

**Files:**
- Create: `supabase/migrations/20261226101500_create_fc_stories_list_unreferenced_edition_hashes.sql`, `…101510_create_fc_stories_dispatch_edition_publish.sql`, `…101520_schedule_story_edition_publish_cron_job.sql`
- Create: hai file routine ở `supabase/schemas/public/functions/stories/`
- Modify: `supabase/tests/sql/story-editions.test.sql`, `supabase/tests/sql/support/permission-matrix.expected`, `docs/backend-migration/rpc-signatures.json` (`count` 462), `apps/web/src/infrastructure/supabase/rpc-names.test.ts` (462)

**Interfaces:**
- `public.fc_stories_list_unreferenced_edition_hashes(p_hashes text[]) returns setof text` — chỉ `service_role`; quá 1000 phần tử thì `22023`; trả các mã không là `content_hash` hay `published_hash` của dòng nào.
- `public.fc_stories_dispatch_edition_publish() returns boolean` — không cấp cho ai (cron chạy bằng chủ sở hữu); `false` và không gọi gì khi không có dòng chờ hoặc thiếu một trong ba secret của Vault `story_editions_publish_url`, `story_editions_publish_secret`, `story_editions_publish_jwt`; có đủ thì một lời `net.http_post` tới URL đó với header `Authorization: Bearer <jwt>`, `x-cleanup-secret: <secret>`, body `{"action": "publish-story-editions"}`, `timeout_milliseconds := 60000`.
- Lịch `dispatch-story-edition-publish`, mỗi phút, chỉ khi có `pg_cron`.

- [ ] **Step 1:** Thêm vào `story-editions.test.sql` (Vault và pg_net giả như `srs-reminders.test.sql`): không dòng chờ thì `false`, 0 yêu cầu; có dòng chờ mà thiếu secret thì `false`, 0 yêu cầu; đủ ba secret thì `true`, đúng một yêu cầu với URL, hai header và body trên; mã băm đang là `content_hash`, đang là `published_hash` không bị trả, mã lạ được trả; 1001 mã thì `22023`; `authenticated` không gọi được hai hàm.
- [ ] **Step 2:** Run trong WSL: `bash scripts/test-db.sh`. Expected: FAIL ở `story-editions` (hàm chưa có).
- [ ] **Step 3:** Viết ba migration và hai file routine. Run: `PERMISSION_MATRIX=record-new bash scripts/test-db.sh`, soát diff của ma trận quyền, sửa dòng đầu khối mới cho có mã commit, rồi chạy lại không có biến đó. Expected: `test-db: ok`.
- [ ] **Step 4:** `pnpm --filter @memox/web exec vitest run src/infrastructure/supabase`. Expected: PASS. Commit.

### Task 5: Tài liệu, kiểm chứng, PR

- [ ] `stories-editions.md`: ED16 ghi quyết định của chủ dự án; §6.1 theo đúng tên trường, ngân sách một lượt, ba secret của Vault; §5.3 dòng R2 với số đã tra; §12 bỏ điểm đã chốt.
- [ ] `docs/runbooks/media-r2.md`: mục "Bản đọc của truyện" (bucket, CORS `GET`, quyền token, biến môi trường, ba secret Vault, thứ tự triển khai, cách theo dõi hàng chờ, cách dừng) và các dòng BLOCKED mới.
- [ ] WBS 42.6 theo kết quả thật; sổ lỗi nếu bắt được lỗi.
- [ ] `pnpm gate --keep-going` (vùng edge, db, web), test database trong WSL, tự review cả nhánh theo checklist của `requesting-code-review`, push, mở PR xếp chồng lên `feat/stories-editions-server` (không merge).

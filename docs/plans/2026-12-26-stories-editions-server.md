# Truyện theo bản ngôn ngữ, WP 1: server mở rộng — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Server giữ một bản đọc cho mỗi (chương đang hiển thị, ngôn ngữ đang hiển thị) trong `story_chapter_editions`, luôn khớp với phần soạn, và sẵn sàng để đồng bộ theo (truyện, ngôn ngữ).

**Architecture:** Bảng theo đoạn (`story_paragraphs`, `story_paragraph_translations`) vẫn là nguồn sự thật. Một hàm thuần dựng tài liệu JSON của một (chương, ngôn ngữ); một hàm dựng ghi bảng đọc và chỉ ghi dòng có băm đổi; trigger trên `story_chapters.is_visible` và hai lời gọi trong RPC lưu giữ cho bảng đọc khớp; một hàm kiểm trả về mọi chỗ lệch. App chưa đổi hành vi ở WP này.

**Tech Stack:** PostgreSQL 17 (Supabase), plpgsql, PowerSync Sync Streams, test SQL thuần qua `scripts/test-db.sh` (chạy trong WSL Ubuntu-24.04), Vitest cho test đối chiếu schema.

**Spec:** [`docs/product/features/stories-editions.md`](../product/features/stories-editions.md) (§5, §6, §7, AC-ED01…AC-ED03).

## Global Constraints

- Migration chỉ thêm, tên `<14 số>_<động từ>_<đối tượng>.sql`, dấu thời gian sau `20261224110000` (dùng `202612261000xx`); mỗi file một việc.
- Mỗi routine có file cùng tên ở `supabase/schemas/{public,private}/functions/stories/`, nội dung trùng thân hàm sau khi áp mọi migration (`scripts/check-schema-routines.mjs`), kèm `comment on function` đủ 7 khoá.
- Tên routine: `fc_stories_<get|rebuild|validate>_…`; trigger function kết thúc bằng `_trigger`, nằm ở `private`.
- Bảng mới: `revoke all … from public, anon, authenticated` trước, RLS bật, policy `<bảng>__<thao tác>__<ai>`, `created_at`, `updated_at`, comment, thêm vào publication `powersync` và vòng grant cho role `powersync_%` trong cùng migration.
- Bảng được đồng bộ đổi thì sửa cùng lúc migration, `powersync/sync-config.yaml` (chọn cột rõ ràng) và `apps/web/src/infrastructure/powersync/schema-stories.ts`.
- Ghi bảng đọc chỉ khi nội dung đổi (`where … is distinct from`), bài học `2026-12-23-chapter-save-rewrites-every-paragraph`.
- Không comment trong `apps/web/src`. Không sửa migration đã áp. Không áp gì lên production và không triển khai sync config trong WP này.
- Hành vi hiện tại giữ nguyên: ngôn ngữ dịch mới thêm vẫn hiển thị ngay (`status = 'published'` ghi rõ trong `fc_stories_save_story`); nút nháp/xuất bản theo ngôn ngữ thuộc WP 4.

## Review Focus

1. Chương hiển thị nhưng chưa có đoạn nào: phải có bản đọc với `blocks: []`, hàm kiểm không báo thiếu.
2. Ngôn ngữ dịch có trong danh sách nhưng chương chưa dịch đoạn nào: bản đọc vẫn có, mọi khối chữ mang `src: true`, `translated = 0`.
3. Bản dịch đã xoá mềm (`deleted_at`) hoặc đoạn đã xoá mềm: không được lọt vào tài liệu.
4. Đổi ngôn ngữ văn bản của truyện: bản gốc đổi `language_id`, dòng cũ bị xoá, từ đánh dấu đổi `language_id` theo.
5. Một người lưu chương trong lúc người khác đổi danh sách ngôn ngữ của truyện đó: sau khi cả hai xong, bản đọc của chương phải đúng chữ mới ở mọi ngôn ngữ mới.
6. Gọi trực tiếp bảng đọc bằng tài khoản thường khi chương vừa bị ẩn: không thấy dòng nào (dòng đã bị xoá, RLS vẫn chặn theo `is_visible`).

Mỗi dòng trên có một kịch bản trong `supabase/tests/sql/story-editions.test.sql` (Task 2–4); dòng 5 cần hai phiên nên nằm ở `scripts/test-db.sh` (Task 3).

---

### Task 1: Cột mới của phần soạn

**Files:**
- Create: `supabase/migrations/20261226100000_add_story_translation_languages_edition_columns.sql`
- Create: `supabase/migrations/20261226100100_add_story_chapters_title_translations.sql`
- Create: `supabase/migrations/20261226100200_add_story_glossary_terms_language_id.sql`
- Create: `supabase/migrations/20261226100300_alter_fc_stories_match_chapter_terms_language.sql`
- Modify: `supabase/schemas/private/functions/stories/fc_stories_match_chapter_terms.sql`
- Test: `supabase/tests/sql/story-editions.test.sql`

**Interfaces:**
- Produces: `story_translation_languages.title text null` (1–200 ký tự sau `btrim`), `.description text null` (≤ 4000), `.status text not null default 'draft'` kiểm `draft|published`, dòng đang có = `published`; `story_chapters.title_translations jsonb not null default '{}'` (kiểm là object); `story_glossary_terms.language_id smallint not null` (FK `languages`, index `idx_story_glossary_terms__language_id`), dòng đang có lấy `stories.text_language_id`.

- [ ] **Step 1:** Viết phần đầu của test: tạo truyện (ngôn ngữ văn bản 5, ngôn ngữ dịch 900, 901), kiểm `status` của ngôn ngữ vừa thêm là `published` và cột mới tồn tại với mặc định đúng. Chạy `test-db.sh`, phải đỏ vì thiếu cột.
- [ ] **Step 2:** Viết ba migration cột. `fc_stories_match_chapter_terms` chèn `language_id` = ngôn ngữ văn bản của truyện.
- [ ] **Step 3:** Chạy lại (xanh ở Task 2, khi `fc_stories_save_story` ghi `published`).

### Task 2: Bảng đọc, hàm dựng tài liệu, hàm dựng, hàm kiểm

**Files:**
- Create: `supabase/migrations/20261226100400_create_story_chapter_editions_table.sql`
- Create: `supabase/migrations/20261226100500_create_fc_stories_get_chapter_edition_document.sql`
- Create: `supabase/migrations/20261226100600_create_fc_stories_rebuild_chapter_editions.sql`
- Create: `supabase/migrations/20261226100700_create_fc_stories_rebuild_story_editions.sql`
- Create: `supabase/migrations/20261226100800_create_fc_stories_validate_chapter_editions.sql`
- Create: bốn file cùng tên routine ở `supabase/schemas/private/functions/stories/`
- Test: `supabase/tests/sql/story-editions.test.sql`

**Interfaces:**
- `public.story_chapter_editions(chapter_id uuid, language_id smallint, story_id uuid, document jsonb, content_hash text, created_at, updated_at)`, PK `(chapter_id, language_id)`, index `idx_story_chapter_editions__story_id_language_id`, policy `story_chapter_editions__select__visible`.
- `private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint) returns jsonb` — STABLE, định dạng v1 của spec §5.2; khoá rỗng bị bỏ (`jsonb_strip_nulls`), `marks` rỗng bị bỏ.
- `private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid) returns integer` — số dòng đã ghi hoặc xoá.
- `private.fc_stories_rebuild_story_editions(p_story_id uuid) returns integer`.
- `private.fc_stories_validate_chapter_editions(p_story_id uuid default null) returns table (chapter_id uuid, language_id smallint, problem text)` — `problem` ∈ `missing`, `extra`, `stale`.

- [ ] **Step 1:** Test: gọi thẳng hàm dựng tài liệu trên một chương có heading, text có marks, text chưa dịch, ảnh có chú thích, divider, một đoạn đã xoá mềm, một bản dịch đã xoá mềm; so với JSON mong đợi của bản gốc và bản dịch (`n`, `src`, `translated`, `total`). Chạy, đỏ.
- [ ] **Step 2:** Viết bảng và bốn hàm. Chạy, xanh.

### Task 3: Gắn vào các đường ghi

**Files:**
- Create: `supabase/migrations/20261226100900_create_fc_stories_rebuild_chapter_editions_trigger.sql` (hàm trigger + `trg_story_chapters__after_insert_editions`, `trg_story_chapters__after_update_editions`)
- Create: `supabase/migrations/20261226101000_alter_fc_stories_save_chapter_content_editions.sql`
- Create: `supabase/migrations/20261226101050_alter_fc_stories_set_chapter_status_story_lock.sql`
- Create: `supabase/migrations/20261226101200_alter_story_glossary_terms_language_id_not_null.sql` (sau khi mọi hàm chèn đã ghi `language_id`)
- Modify: `scripts/test-db.sh` (ca hai phiên `edition_race`)
- Create: `supabase/migrations/20261226101100_alter_fc_stories_save_story_editions.sql`
- Create/Modify: file tương ứng ở `supabase/schemas/`
- Test: `supabase/tests/sql/story-editions.test.sql`

**Interfaces:**
- Consumes: `private.fc_stories_rebuild_chapter_editions`, `private.fc_stories_rebuild_story_editions`.
- `fc_stories_save_chapter_content`: chữ ký giữ nguyên; cuối hàm dựng lại chương; từ đánh dấu tay mang `language_id` của ngôn ngữ văn bản.
- Khoá (spec ED4): `fc_stories_save_chapter_content` và `fc_stories_set_chapter_status` lấy `FOR SHARE` trên dòng truyện trước `FOR UPDATE OF c` trên dòng chương; `fc_stories_save_story` đã giữ `FOR UPDATE` trên dòng truyện.
- `fc_stories_save_story`: chữ ký giữ nguyên; ngôn ngữ mới ghi `status = 'published'`; danh sách ngôn ngữ hoặc ngôn ngữ văn bản đổi thì dựng lại cả truyện; ngôn ngữ văn bản đổi thì `story_glossary_terms.language_id` đổi theo.

- [ ] **Step 1:** Test theo kịch bản, sau mỗi bước `t.expect_valid()` (hàm kiểm trả 0 dòng) và `t.expect_rows(n)`: chương nháp → 0 dòng; xuất bản truyện và chương → 3 dòng (gốc + 2 ngôn ngữ); lưu lại không đổi → không `ctid` nào đổi (AC-ED02); sửa một bản dịch 900 → chỉ dòng 900 đổi; sửa chữ gốc → cả ba đổi; bỏ ngôn ngữ 901 → còn 2; đổi ngôn ngữ văn bản → dòng gốc đổi id; ẩn chương, ẩn truyện, xoá chương, xoá truyện → 0 dòng (AC-ED03); hiện lại → dựng lại; `publish_draft_chapters` → dựng cho mọi chương. Chạy, đỏ.
- [ ] **Step 2:** Viết trigger và hai migration `alter`. Chạy, xanh.
- [ ] **Step 3:** Ca hai phiên ở cuối `scripts/test-db.sh`: phiên 1 lưu chương rồi giữ giao dịch 2 giây, phiên 2 thêm ngôn ngữ 901 cho truyện đó. Mong đợi: phiên 2 chờ ít nhất 1 giây và cả ba bản đọc của chương đúng (`3 exact, 0 wrong`). Chạy khi chưa có khoá: đỏ (`0 exact, 3 wrong`). Thêm khoá ở hai hàm ghi chương, chạy lại, xanh.

### Task 4: RPC đọc online và dựng dữ liệu đang có

**Files:**
- Create: `supabase/migrations/20261226101300_create_fc_stories_get_chapter_edition.sql`
- Create: `supabase/schemas/public/functions/stories/fc_stories_get_chapter_edition.sql`
- Create: `supabase/migrations/20261226101400_backfill_story_chapter_editions.sql`
- Modify: `docs/backend-migration/rpc-signatures.json` (`count` 459), `apps/web/src/infrastructure/supabase/rpc-names.test.ts` (459), `supabase/tests/sql/support/permission-matrix.expected` (ghi bằng `PERMISSION_MATRIX=record-new`)
- Test: `supabase/tests/sql/story-editions.test.sql`

**Interfaces:**
- `public.fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint) returns jsonb` → `{chapter_id, story_id, language_id, document, updated_at}`; chưa đăng nhập `42501`; chương không có bản đọc `22023 'unknown chapter'`; ngôn ngữ không có thì trả bản gốc.

- [ ] **Step 1:** Test: người đọc thường gọi RPC (đúng ngôn ngữ, ngôn ngữ lạ → bản gốc, chương nháp → `22023`, chưa đăng nhập → `42501`), `select` thẳng bảng chỉ thấy dòng của chương hiển thị, không ghi được. Chạy, đỏ.
- [ ] **Step 2:** Viết RPC và migration backfill (vòng lặp theo chương hiển thị, `set statement_timeout` nâng lên trong migration). Chạy `PERMISSION_MATRIX=record-new`, soát diff của ma trận quyền, chạy lại bình thường, xanh.

### Task 5: Đồng bộ và schema máy

**Files:**
- Modify: `powersync/sync-config.yaml` (cột danh mục; luồng `story_reading`; `language_id` của từ đánh dấu)
- Modify: `apps/web/src/infrastructure/powersync/schema-stories.ts`, `schema.ts` (bảng `story_chapter_editions`, cột mới)
- Modify: `apps/web/src/infrastructure/powersync/sync-stream-names.ts` (`STORY_READING_STREAM = 'story_reading'`), `sync-stream-names.contract.test.ts`, `schema-parity.contract.test.ts` (13 bảng truyện, 72 bảng; test mới: `story_reading` lọc theo cả `story_id` và `language_id`)

- [ ] **Step 1:** Sửa hai test đối chiếu trước, chạy `pnpm --filter @memox/web exec vitest run src/infrastructure/powersync`, đỏ.
- [ ] **Step 2:** Sửa sync config, schema, tên luồng. Chạy lại, xanh; `typecheck`, `lint`.
- [ ] **Step 3:** Kiểm cú pháp sync config bằng bộ phân tích của PowerSync nếu chạy được offline; không thì ghi "chưa kiểm, chủ dự án bấm Validate ở dashboard".

### Task 6: Tài liệu, kế hoạch, kiểm chứng, PR

- [ ] Căn `stories-editions.md` theo tên routine và phạm vi WP đã chốt; thêm con trỏ ở `stories.md`; `docs/architecture/offline-sync.md` nếu có đếm bảng.
- [ ] WBS: mốc M42 ở `docs/plans/wbs.md` và YAML ở `docs/implementation/wbs/` (skill `wbs-update`), WP 42.1 theo kết quả thật.
- [ ] `pnpm install`, `pnpm gate` (vùng db + web), tự review diff, commit, push, mở PR (không merge).
- [ ] Hỏi chủ dự án trước khi áp migration lên production; sau khi áp chạy `select * from private.fc_stories_validate_chapter_editions()` (0 dòng) và đo dung lượng thật.

# 0009 — Lưu minh hoạ người dùng chọn (`illustration_key`)

- Trạng thái: Accepted (2026-12-10). Reviewer `session_01RqMnKcLZsxaWReEjwppQRg` đạt có điều kiện; Lead quyết thay mặt chủ dự án; điều kiện C1–C7 đã đưa vào bản này. Cụ thể hoá [0008](0008-default-illustration-set.md) mục 3 và **sửa phạm vi mục 4** của 0008: 0008 cho "các RPC lưu lớp và truyện nhận thêm tham số"; 0009 thay bằng hai RPC đặt hình riêng, không đổi chữ ký RPC lưu (mục 3 dưới đây). Kế hoạch: WP 24.N5 trong [`docs/plans/wbs.md`](../../plans/wbs.md) §24.

## Bối cảnh

0008 chốt: người dùng chọn một trong 30 minh hoạ cho bộ thẻ, giáo viên cho lớp, người soạn cho truyện; chưa chọn thì hiện hình suy ra cố định từ `id`; ảnh tải lên của truyện thắng hình chọn. Cách lưu để lại cho 24.N5. Ba bảng ghi theo ba đường khác nhau:

| Bảng | Ai ghi, ghi qua đâu | Đồng bộ xuống máy |
|---|---|---|
| `decks` (`supabase/migrations/20261120100300_create_decks_tables.sql:45-64`) | Chủ bộ thẻ, ghi SQLite cục bộ rồi PowerSync tải lên bằng PostgREST upsert/update (`apps/web/src/infrastructure/powersync/upload-plan.ts:20`, nhánh "Everything else"), RLS `decks_owner_all` (`20261120103200_add_decks_triggers_and_policies.sql:10`) | Có: stream `user_decks` (`powersync/sync-config.yaml:24-27`), `schema.ts:44-60` |
| `classes` (`20261120101100_create_classes_tables.sql:39-53`) | Giáo viên, chỉ qua RPC `SECURITY DEFINER`: `fc_classes_create_class`, `fc_classes_update_class` (kiểm quyền bằng `fc_classes_get_class_for_write(p_class, 'manage')`); bảng không có policy ghi cho `authenticated` | Không: lớp đọc qua RPC (`fc_classes_get_teacher_payload`, `fc_classes_list_my_classes`) |
| `stories` (`20261206100000_create_stories_tables.sql:4-25`) | Người soạn (content editor), chỉ qua RPC `fc_stories_save_story`; `authenticated` chỉ có `SELECT` (`:153-154`) và policy `stories__select__published` (`:156-157`) | Có: stream `global_story_catalogue` (`sync-config.yaml:110-116`), `schema-stories.ts:5-16` |

Hàm chọn hình theo id đã có ở 24.N4: `resolveIllustrationKey(key, seed)` trong `apps/web/src/shared/lib/illustration-key.ts` trả khoá đã chọn nếu là số nguyên 1…30, ngược lại `illustrationKeyOf(id)`; `CoverIllustration` gọi hàm này (`shared/ui/illustration/cover-illustration.tsx:33`).

## Quyết định

### 1. Cột

Mỗi bảng `decks`, `classes`, `stories` thêm:

```sql
alter table public.<bảng> add column illustration_key smallint;
alter table public.<bảng> add constraint <bảng>_illustration_key_range_check check (illustration_key between 1 and 30);
comment on column public.<bảng>.illustration_key is 'Minh hoạ người dùng chọn trong bộ 30 hình (ADR 0008, 0009); null = hình suy ra từ id trên máy.';
```

- `null` nghĩa là **mặc định**: chưa chọn, hoặc người dùng chọn lại "Mặc định". Mọi dòng có sẵn giữ `null`, nên không cần backfill, và hình của chúng không đổi so với hôm nay (vẫn suy từ `id`).
- Không `default`, không `not null`: lưu số theo id trên server sẽ đóng băng thuật toán băm của client vào dữ liệu, và mất phân biệt "chưa chọn" với "đã chọn".
- `smallint` 2 byte, khớp `text_language_id` cùng kiểu. CHECK cứng 1…30 vì khoá ổn định, không dùng lại (0008 mục 1); thêm hình sau này = migration nới CHECK.
- **Không index:** không truy vấn nào lọc, sắp hay nối theo cột này; chỉ đọc kèm dòng.
- Khoá: `add column` không default là sửa metadata, không ghi lại bảng. `add constraint ... check` quét bảng dưới khoá `ACCESS EXCLUSIVE`; cả cột đều `null` và ba bảng nhỏ nên quét nhanh. Không dùng `not valid` + `validate` vì không có lợi gì ở cỡ này.

### 2. Bộ thẻ: ghi qua PowerSync, không RPC

`decks` đã ghi cục bộ rồi tải lên bằng PostgREST theo RLS `decks_owner_all`, nên chỉ cần cột mới đi theo đường đó: `features/catalogue/data/sql/insert-deck.sql` và `update-deck.sql` thêm `illustration_key`; câu đọc bộ thẻ cấp bìa thêm cột (mục 4). RLS hiện có (`owner_id = auth.uid()` cho mọi thao tác) đã giới hạn đúng người ghi; không thêm policy. Thêm RPC riêng cho bộ thẻ sẽ là đường ghi thứ hai cho cùng một bảng đồng bộ, phá luật "ghi cục bộ trước" và chạy không được khi offline.

Upsert của PostgREST chỉ ghi cột có trong `opData`, nên một client cũ (hoặc app v1 dùng chung DB) không biết cột này sẽ không xoá khoá đã chọn.

### 3. Lớp và truyện: RPC đặt riêng, không sửa chữ ký RPC lưu

Thêm hai RPC mới, theo mẫu `fc_classes_set_class_show_student_list` và `fc_stories_set_story_decks` đã có:

| RPC | Quyền | Ghi | Trả |
|---|---|---|---|
| `fc_classes_set_class_illustration(p_class uuid, p_illustration_key smallint)` | `fc_classes_get_class_for_write(p_class, 'manage')`, như `fc_classes_update_class` (lớp đã lưu trữ, tổ chức ngừng hoạt động bị chặn ở đó) | `classes.illustration_key`, `updated_at = now()` | `fc_classes_get_teacher_payload(lớp)` (cùng kiểu với `create`/`update`, client dùng lại `teachingClassSchema`) |
| `fc_stories_set_story_illustration(p_story_id uuid, p_illustration_key smallint)` | `fc_accounts_assert_content_editor()`, truyện tồn tại và `deleted_at is null` (lỗi `22023` như `fc_stories_save_story`) | `stories.illustration_key`, audit `content.story_updated` qua `fc_admin_write_audit` | `void` |

- `p_illustration_key = null` đặt lại về mặc định. Ngoài 1…30 thì CHECK của bảng từ chối (`23514`); không kiểm lặp trong hàm.
- Cả hai `SECURITY DEFINER`, `set search_path to ''`, `revoke all ... from public, anon, authenticated; grant execute ... to authenticated`, `comment on function` đủ khối metadata (`domain`, `primary_entity`, `purpose`, `reads`, `writes`, `access`, `sync_impact`: `none` cho lớp, `global_story_catalogue` cho truyện). File định nghĩa ở `supabase/schemas/public/functions/{classes,stories}/`, thêm hai tên vào `docs/backend-migration/rpc-signatures.json` (danh sách routine mà `rpc-names.test.ts` đối chiếu, số đếm trong test tăng theo). `routine-mapping.csv` chỉ ghi tên cũ → mới nên không thêm dòng (hàm mới không có tên cũ).
- Form tạo: gọi RPC lưu như hiện nay (`fc_classes_create_class`, hoặc `fc_stories_save_story` với `p_id` null), nhận `id`, rồi gọi RPC đặt hình nếu người dùng đã chọn khác "Mặc định". Form sửa: gọi RPC đặt hình khi giá trị đổi.
- **Lần đặt hình lỗi không chặn và không được tạo trùng:** sau khi RPC lưu đã trả `id`, form chuyển sang chế độ sửa với `id` đó (bấm Lưu lần nữa là sửa, không tạo mới) và báo nhẹ "chưa lưu được hình"; mục vẫn hiện hình theo `id`. Không thêm RPC bọc thứ ba. Có test (Hệ quả, C7 iii).

**Phương án đã loại: thêm tham số `p_illustration_key` vào `fc_classes_create_class`, `fc_classes_update_class`, `fc_stories_save_story`.** Ưu điểm duy nhất là một lần gọi, nguyên tử. Nhược: phải `drop function` chữ ký cũ rồi tạo chữ ký mới (luật không alias), nên giữa lúc áp migration và lúc app mới lên, mọi lần lưu lớp/truyện của app đang chạy (và của v1 nếu v1 gọi các hàm này) hỏng với `PGRST202`; nếu cho tham số `default null` để giữ tương thích thì client cũ lưu tên lớp sẽ âm thầm xoá hình đã chọn. Rủi ro của phương án chọn: hai lần gọi không nguyên tử. Lần đặt hình lỗi thì lớp/truyện vẫn đúng, chỉ mang hình mặc định; form báo lỗi và người dùng chọn lại. Chấp nhận được vì hình không phải dữ liệu nghiệp vụ.

### 4. Đọc ra

| Nơi | Sửa |
|---|---|
| `fc_classes_get_teacher_payload` (`schemas/public/functions/classes/fc_classes_get_teacher_payload.sql:5-16`) | thêm `'illustration_key', p_class.illustration_key`; phủ luôn `create`, `update`, `get_class`, `list_my_teaching_classes` vì đều gọi hàm này |
| `fc_classes_list_my_classes` (`fc_classes_list_my_classes.sql:5-6`, lớp của người học) | thêm `'illustration_key', c.illustration_key` |
| `fc_stories_list_stories_editor` (`fc_stories_list_stories_editor.sql:23-24`) | thêm `'illustration_key', p.illustration_key` |
| `fc_stories_get_story_editor` | không sửa: đã trả `to_jsonb(v_story)` nên có cột mới |
| `fc_organizations_get_org` (`fc_organizations_get_org.sql:25`) | không sửa SQL: lớp của tổ chức đi qua `fc_classes_get_teacher_payload` nên có khoá; **sửa Zod lớp ở `features/classes/data/org-rpc.ts`** |
| `fc_classes_list_my_class_invites` (`:11`), `fc_classes_list_my_assignments` (`:8`), `fc_classes_join_class_by_code`, `fc_classes_join_class_by_token` | **cố ý không thêm**: không màn nào vẽ hình lớp ở những chỗ đó (lời mời, bài được giao, kết quả vào lớp chỉ hiện tên) |
| Stream `global_story_catalogue` | thêm cột (mục 5) |

Mỗi hàm sửa bằng `create or replace` trong migration mới, cùng sửa file ở `schemas/`; chữ ký không đổi nên không cần drop.

Phía client:

| Nơi | Sửa |
|---|---|
| SQL cục bộ của bộ thẻ: `features/catalogue/data/sql/select-deck.sql`, `select-decks-of-level.sql`, `select-decks-of-branch.sql`, và câu của home cấp `DeckCover` (`features/home/ui/home-learning-blocks.tsx:126` đang truyền `illustration={{ seed: deck.id }}`) | thêm `illustration_key`, model mang `illustrationKey`, màn truyền `illustration={{ key, seed: id }}` |
| `StoryBook` ở `home-learning-blocks.tsx:160` (chưa truyền `illustration`), `stories-hero.tsx:21`, `story-page-view.tsx:61`, `story-shelf.tsx` (mới truyền `seed`) | truyền thêm `key` đọc từ `stories.illustration_key` của catalogue |
| Bộ thẻ clone từ bộ mẫu (`fc_content_clone_curated_deck.sql:24`) | không sửa: `curated_decks` không có cột, bộ clone mang `null` (hình theo `id` mới) |

### 5. Publication, sync-config, schema.ts

- **Publication:** không sửa. `powersync` khai theo bảng, không theo danh sách cột (`20261120104400_create_powersync_publication.sql:4`, `20261206110100_alter_powersync_publication_stories.sql:4`), nên cột mới của `decks` và `stories` tự vào luồng nhân bản. Quyền `SELECT` của vai `powersync_*` là theo bảng (`20261207160000_add_powersync_select_grants.sql`), cũng không cần thêm. `classes` không thuộc publication và không vào.
- **`sync-config.yaml`:** thêm `illustration_key` vào câu chọn cột rõ của `user_decks` (`:27`) và `global_story_catalogue` (`:113`).
- **`schema.ts`:** `decks` thêm `illustration_key: column.integer` (`schema.ts:44-60`); `stories` thêm như vậy ở `schema-stories.ts:5-16`. `schema-parity.contract.test.ts` kiểm cột của sync-config khớp `schema.ts`.

### 6. Client đọc khoá

- Kiểu dữ liệu của tầng `data/` thêm `illustrationKey: number | null`; Zod của payload lớp (`class-rpc.ts`, `org-rpc.ts`) và truyện (`story-editor-rpc.ts`) thêm `illustration_key: z.number().int().min(1).max(30).nullish().catch(null)`: thiếu trường (server chưa có migration) hay giá trị lạ đều thành `null`, không làm hỏng cả payload, khớp `resolveIllustrationKey` (`illustration-key.ts:28-30`).
- Bộ thẻ con có cột và ô chọn như bộ gốc; **không kế thừa hình của cha**: `null` thì theo `id` của chính nó.
- Giao diện truyền khoá cho `CoverIllustration`/`DeckCover`/`StoryBook` kèm `id` làm `seed`; `resolveIllustrationKey` của 24.N4 giữ nguyên, nên `null` hay giá trị lạ đều về hình theo `id`. Truyện: ảnh tải lên (`cover_asset_id`) thắng, rồi tới khoá, rồi tới `id`.
- Ô chọn hình (PHA 2): một component dùng chung ở `shared/ui`, lưới 30 hình + ô "Mặc định" (giá trị `null`, hiện hình theo `id` của mục đang sửa; khi tạo mới chưa có `id` thì hiện hình theo `id` sẽ dùng nếu tầng `data/` sinh sẵn, không thì ô "Mặc định" vẽ hình trung tính).

### 7. Thứ tự triển khai (việc của chủ dự án) và cổng merge

1. Áp migration lên Supabase.
2. Triển khai `sync-config.yaml` lên PowerSync (câu chọn cột tham chiếu cột mới nên phải sau bước 1).
3. Merge và deploy app.

**Luật:** Lead chỉ merge hay deploy pha app sau khi kiểm migration đã có trên Supabase thật (`list_migrations`) và chủ dự án xác nhận sync-config đã deploy.

Vì sao, theo connector đang chạy (`SupabaseConnector`, `infrastructure/powersync/database.ts:55`, `sync-provider.tsx:29`):

- **Bộ thẻ:** app mới tải lên `illustration_key` khi server chưa có cột thì PostgREST trả `PGRST204`. Connector chỉ coi `22xxx`, `23xxx`, `42501` là lỗi vĩnh viễn (`isPermanentUploadError`, `upload-plan.ts:121-124`); `PGRST204` là lỗi tạm nên bị ném lại (`supabase-connector.ts:126-127`) và PowerSync thử lại mãi. **Toàn bộ hàng đợi tải lên (thẻ, tiến độ, phiên học) bị chặn** tới khi migration được áp. Không mất dữ liệu, nhưng máy không đẩy được gì lên. (`isPermanentPostgrestError` trong `upload-rejection.ts` và `change-writer.ts` không được nối vào connector này.)
- **Lớp và truyện:** RPC đặt hình chưa có thì PostgREST trả `PGRST202`, bật `StaleBuildNotice` (`infrastructure/supabase/stale-build.ts:1-9`) bảo người dùng tải lại; tải lại không giúp vì lỗi nằm ở server.
- WP này **không** thêm ngoại lệ cho `PGRST204` vào connector.

## Hệ quả

- **Test:**
  - `supabase/tests/sql/illustration-key.test.sql` (mới): CHECK nhận 1, 30, `null`, từ chối 0 và 31 trên cả ba bảng; `fc_classes_set_class_illustration` đặt và đặt lại `null`, từ chối giáo viên không có quyền manage (`42501`, C7 iv) và lớp đã lưu trữ (`23514`), payload trả có `illustration_key`; `fc_stories_set_story_illustration` từ chối người không phải content editor, truyện đã xoá, có ghi audit, **đặt được cho truyện đã xuất bản** (C7 v); `fc_classes_list_my_classes`, `fc_stories_list_stories_editor`, `fc_organizations_get_org` trả khoá; RLS `decks`: chủ cập nhật được, người khác không thấy dòng.
  - `upload-plan.test.ts`: PATCH `decks` chỉ có `illustration_key` (số, và `null`) thành `update` đúng một cột (C7 i).
  - Bộ thẻ đồng bộ xuống có cột: `schema-parity.contract.test.ts` (cột của `user_decks` khớp `schema.ts`) và test của repository đọc `illustration_key` (C7 v).
  - Zod (C7 ii, vi): payload lớp ở `class-rpc.ts` và `org-rpc.ts`, payload truyện: thiếu trường, `null`, 0, 31, số lẻ đều ra `null`; 1…30 giữ nguyên.
  - Form tạo (C7 iii): lần đặt hình lỗi sau khi tạo thành công thì form chuyển sang sửa, bấm Lưu lần nữa gọi RPC sửa, không gọi RPC tạo lần hai.
  - `rpc-names.test.ts` (hai tên mới có trong `rpc-signatures.json`), `schema-parity.contract.test.ts`, `packaged-sql.test.ts` (câu SQL cục bộ biên dịch với schema mới).
  - Vitest cạnh file: ánh xạ dòng → model ở `data/` (`null`, số, thiếu trường), Zod của payload lớp/truyện, component ô chọn hình.
  - `pnpm test:db` chạy toàn bộ migration trên PostgreSQL thật.
- **Rollback** (theo 0008 Hệ quả): migration chỉ thêm cột `null` và hàm mới, không phá dữ liệu.
  1. Bỏ đọc/ghi cột trong app (revert commit client), deploy.
  2. Bỏ `illustration_key` khỏi `sync-config.yaml`, triển khai lên PowerSync.
  3. Migration mới: `create or replace` ba hàm đọc về bản cũ, `drop function` hai RPC đặt hình, `alter table ... drop column illustration_key` trên ba bảng (mất các lựa chọn đã lưu; ghi rõ trong đầu file).
  Thiếu bước 1–2 mà xoá cột thì PowerSync lỗi câu chọn cột, và máy còn chạy app ghi cột sẽ bị **chặn hàng đợi tải lên** (`PGRST204` là lỗi tạm, mục 7) cho tới khi cập nhật app; thay đổi không bị bỏ.
- **Đã chốt khi review:**
  1. Luật "truyện đã xuất bản phải có bìa" (`fc_stories_save_story.sql:21-23`, `fc_stories_set_story_status.sql:25`) giữ nguyên; đổi là việc của chủ dự án. Người học **vẫn thấy** hình chọn của truyện: khi URL bìa chưa có (offline, lỗi ký), `image` là `undefined` (`stories-model.ts:79`, `story-page-model.ts:62`) và `StoryBook` vẽ `CoverIllustration` (`story-book.tsx:84-86`). Vì vậy cột truyện cần đồng bộ ngay.
  2. Bộ thẻ con được chọn hình; không kế thừa của cha (mục 6).

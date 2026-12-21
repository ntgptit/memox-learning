# Truyện đa ngôn ngữ (M25): kế hoạch triển khai

> Thực thi bằng `superpowers:executing-plans`, trong phiên, không dùng subagent (luật repo). Bước dùng checkbox (`- [ ]`).

**Mục tiêu:** một truyện có nhiều ngôn ngữ dịch trên cùng một nguyên tác. Người đọc thấy bản dịch, nghĩa từ và thêm từ theo ngôn ngữ giao diện. Người soạn dịch theo từng ngôn ngữ và nhập, xuất một chương bằng bảng tính.

**Kiến trúc:**
- Server giữ danh sách ngôn ngữ dịch (`story_translation_languages`), bản dịch theo cặp (đoạn, ngôn ngữ) và nghĩa của từ trong `meanings jsonb`.
- Đường đọc của người học (SQL cục bộ và `fc_stories_get_chapter`) nhận **một** ngôn ngữ và trả về đúng hình dạng M21, nên phần vẽ của màn đọc không đổi.
- Trình soạn giữ mọi ngôn ngữ trong state và gửi đi trong một lần Lưu.
- Nhập, xuất chương là hàm thuần chạy trên state của trình soạn.

**Công nghệ:** Supabase PostgreSQL (plpgsql, `pnpm test:db`), PowerSync Sync Streams, React 19, TanStack Router, shadcn, Vitest (repository chạy trên `node:sqlite`), `TableFormat` cùng `infrastructure/spreadsheet`.

**Đặc tả:** [`stories-multilingual.md`](../product/features/stories-multilingual.md) (đề xuất 2026-12-11, chờ duyệt). Nền: [`stories.md`](../product/features/stories.md). WBS: [`wbs.md`](wbs.md) mục 25.

## Ràng buộc chung

**Luật và giá trị cố định**

- Theo luật ML1–ML8 và STY-70–STY-89 của đặc tả.
- Các giá trị:
  - `stories.max_translation_languages` đọc bằng `public.fc_stories_get_limit('stories.max_translation_languages', 3)`; phía client thêm `maxTranslationLanguages: 3` vào `DEFAULT_LIMITS`.
  - Nghĩa dài 1–500 ký tự sau `btrim`.
  - Bản dịch dài không quá `stories.max_paragraph_chars` (5000).
  - File nhập có không quá `DEFAULT_LIMITS.maxBlocks` (400) dòng dữ liệu.
- Khoá của `translations` và `meanings` là id ngôn ngữ ở dạng chuỗi (ví dụ `"900"`); giá trị đã cắt khoảng trắng hai đầu, không có chuỗi rỗng.

**Database**

- Mỗi migration làm một việc, tên `<14 số>_<động từ>_<đối tượng>.sql`, đặt sau `20261210100700`.
- Sửa routine nào thì sửa file `supabase/schemas/...` của routine đó trong cùng thay đổi với migration.
- Bảng mới phải có:
  - `revoke all ... from public, anon, authenticated` trước `grant`;
  - RLS và policy có tên;
  - index cho mỗi FK;
  - `comment on`;
  - bảng nằm trong publication `powersync`, và vai trò `powersync_*` được quyền đọc (chép vòng lặp của `20261207160000_add_powersync_select_grants.sql`).
- RPC đổi chữ ký: `drop function` chữ ký cũ rồi `create` chữ ký mới (không giữ alias). `comment on function` theo skill `supabase-routine-conventions`. Cập nhật tay `docs/backend-migration/rpc-signatures.json`.
- Đổi cột đồng bộ theo kiểu mở rộng rồi thu hẹp (đặc tả §7): `stories.translation_language_id` và `story_glossary_terms.meaning` chỉ được xoá ở Nhiệm vụ 8.

**Web**

- Không comment trong `apps/web/src` (ADR 0010).
- Chuỗi hiển thị qua `useT()`, đặt trong `l10n/messages/stories.ts`, có đủ `vi` và `en`.
- Điều khiển chỉ dùng component trong `components/ui`; hộp xác nhận dùng `ConfirmDialog` (`shared/ui`), trong stories qua `StoryConfirmDialog` có sẵn.
- Màn đã có không phải là mẫu bố cục (skill `ui`).

**Quy trình**

- Trước mỗi nhiệm vụ, chạy `PYTHONPATH=tools/defect-log python3 -m defect_log consult <thư mục của nhiệm vụ>` và làm theo các mục `prevention` hiện ra.
- Nhiệm vụ có màn: đăng ký vào sổ màn **trước** khi viết code (skill `screen-registry`).
- E2E đang tắt.
- Lần kiểm chứng toàn bộ (`pnpm gate`) chỉ chạy ở Nhiệm vụ 7.

## Review Focus (đầu vào dễ vỡ; test nằm ở nhiệm vụ ghi kèm)

1. **Ngôn ngữ đọc chưa tính xong** khi chi tiết truyện chưa về, ở màn đọc và trang truyện. Không được vẽ tạm "chương không có bản dịch" hay "chưa có từ" rồi nháy ra nội dung (mẫu lỗi `transient-state-as-stable`). `useLiveRead` giữ dữ liệu của khoá cũ tới khi lần đọc mới xong, nên hook phải chờ, không đọc với ngôn ngữ tạm. Test: `use-chapter-blocks.test.tsx`, `use-story-words.test.tsx` (NV 3).
2. **Tab soạn cũ gửi khoá `translation` hoặc `meaning` trong lúc triển khai.** Server phải từ chối bằng 22023, không được hiểu thành "bỏ bản dịch". Test: `story-languages.test.sql` (NV 1, NV 2).
3. **Mã giao diện so với `languages.code`.** Chỉ so phần trước dấu `-`, không phân biệt hoa thường: `en` khớp `en-US` và `EN`; `vi` không khớp `vie` hay `xx-test`. Test: `story-languages.test.ts` (NV 3).
4. **Từ đã mất hết nghĩa sau khi bỏ ngôn ngữ.** Trình soạn phải báo lỗi rõ và chặn Lưu, không để server trả lỗi chung. Test: `story-editing.test.ts` (NV 5).
5. **File xuất từ Excel hay Google Sheets.** Tiêu đề viết hoa, có khoảng trắng hoặc BOM; có dòng trống ở cuối; có cột lạ. Tất cả phải đọc đúng và cột lạ được nêu trong tóm tắt. Test: `chapter-sheet.test.ts` (NV 6).

---

### Nhiệm vụ 1: DB — ngôn ngữ dịch của truyện, bản dịch theo ngôn ngữ (WBS 25.1)

**Files:**
- Create (migrations):
  - `20261212100000_create_story_translation_languages_table.sql`
  - `20261212100100_backfill_story_translation_languages.sql`
  - `20261212100200_add_story_paragraph_translation_language_id.sql`
  - `20261212100300_drop_stories_translation_language_checks.sql`
  - `20261212100400_create_fc_stories_delete_translation_language.sql`
  - `20261212100500_alter_fc_stories_save_story_languages.sql`
  - `20261212100600_alter_fc_stories_get_story_editor_languages.sql`
  - `20261212100700_alter_fc_stories_set_story_decks_languages.sql`
  - `20261212100800_alter_fc_stories_find_deck_cards_language.sql`
  - `20261212100900_alter_fc_stories_match_chapter_terms_story_languages.sql`
  - `20261212101000_alter_fc_stories_save_chapter_content_translations.sql`
  - `20261212101100_alter_fc_stories_get_chapter_editor_translations.sql`
  - `20261212101200_alter_fc_stories_get_chapter_language.sql`
- Create: `supabase/schemas/private/functions/stories/fc_stories_delete_translation_language.sql`; `supabase/tests/sql/story-languages.test.sql`.
- Modify: file `supabase/schemas/...` của 8 routine trên; `docs/backend-migration/rpc-signatures.json` (`fc_stories_save_story`, `fc_stories_get_chapter`).
- Modify test (gọi `fc_stories_save_story` với `p_translation_language_ids`; payload dùng `translations`): `stories.test.sql`, `story-decks.test.sql`, `story-likes.test.sql`, `story-moderation.test.sql`, `story-notifications.test.sql`, `story-comments.test.sql`, `illustration-key.test.sql`, `story-table-grants.test.sql` (thêm bảng mới).

**Interfaces (Produces):**

```sql
public.fc_stories_save_story(p_id uuid, p_title text, p_description text, p_cover_asset_id uuid, p_text_language_id smallint,
  p_translation_language_ids smallint[], p_level_tag_id uuid, p_is_learnable boolean, p_is_completed boolean, p_tag_ids uuid[]) returns uuid
private.fc_stories_delete_translation_language(p_story_id uuid, p_language_id smallint) returns void
public.fc_stories_get_chapter(p_id uuid, p_language_id smallint default null) returns jsonb   -- hình dạng như M21
```

- `fc_stories_get_story_editor`: thêm `story.translation_language_ids` (mảng, theo `position`); mỗi phần tử của `decks[]` và `deck_options[]` có thêm `language_id`.
- `fc_stories_find_deck_cards`: mỗi thẻ có thêm `language_id`.
- `fc_stories_save_chapter_content`: khối chữ nhận `translations: {"<id>": text}`.
- `fc_stories_get_chapter_editor`: thêm `translation_languages: [{id, code, name}]` (theo `position`; `name` là `languages.name`, như `listLanguages` của admin); mỗi khối có `translations`.

- [ ] **Bước 1: Viết test đỏ `story-languages.test.sql`.**

  Mỗi file test chạy trong transaction riêng và tự tạo schema `t`, nên file này tự định nghĩa:
  - `t.expect_error` và `t.as_user` (chép từ `stories.test.sql`);
  - `t.save_block(translations text)`: lưu chương `ch1` gồm một khối chữ `학교에 가다` mang `translations` đã cho (NV 2 thêm `t.save_terms`).

  Dữ liệu mẫu:
  - ngôn ngữ thử 900–903, mã `xx-test`, `xy-test`, `xz-test`, `xw-test`;
  - bộ thẻ đã xuất bản (chép cách tạo bộ của `story-decks.test.sql`): A `5→900` có `학교` = `trường`; B `5→901` có `학교` = `school` và `가다` = `to go`; C `5→902` có `학교`.

  Các khẳng định, theo đúng thứ tự kịch bản:

  ```sql
  -- 1. STY-70, STY-71: truyện học được, lưu với [900, 901]
  assert (select array_agg(language_id order by "position") from public.story_translation_languages where story_id = v_story) = array[900, 901]::smallint[];
  assert (public.fc_stories_get_story_editor(v_story) -> 'story' -> 'translation_language_ids') = '[900, 901]'::jsonb;
  select t.expect_error($q$ ... p_translation_language_ids => '{}', p_is_learnable => true ... $q$, '23514');          -- học được mà không có ngôn ngữ
  select t.expect_error($q$ ... p_translation_language_ids => array[5]::smallint[] ... $q$, '23514');                  -- trùng ngôn ngữ văn bản
  select t.expect_error($q$ ... array[900, 900]::smallint[] ... $q$, '22023');                                         -- lặp
  select t.expect_error($q$ ... array[900, null]::smallint[] ... $q$, '22023');
  select t.expect_error($q$ ... array[900, 901, 902, 903]::smallint[] ... $q$, '23514');                               -- quá 3
  select t.expect_error($q$ ... array[999]::smallint[] ... $q$, '23503');                                              -- ngôn ngữ không có
  -- 2. STY-77
  assert (select array_agg((o ->> 'language_id')::int order by (o ->> 'language_id')::int) from jsonb_array_elements(public.fc_stories_get_story_editor(v_story) -> 'deck_options') o) = array[900, 901];
  select public.fc_stories_set_story_decks(v_story, array['<bộ A>', '<bộ B>']::uuid[]);                               -- được, A gắn trước
  select t.expect_error($q$ select public.fc_stories_set_story_decks('<truyện>', array['<bộ C>']::uuid[]) $q$, '23514');
  assert (select bool_and((c ->> 'language_id') is not null) from jsonb_array_elements(public.fc_stories_find_deck_cards(v_story, '학교')) c);
  -- 3. STY-73: bản dịch theo ngôn ngữ, đọc theo ngôn ngữ
  r := t.save_block('{"900": "a", "901": "b"}');
  assert public.fc_stories_get_chapter_editor(v_chapter) -> 'blocks' -> 0 -> 'translations' = '{"900": "a", "901": "b"}';
  assert public.fc_stories_get_chapter_editor(v_chapter) -> 'translation_languages' = '[{"id": 900, "code": "xx-test", "name": "<tên 900>"}, {"id": 901, "code": "xy-test", "name": "<tên 901>"}]';
  assert public.fc_stories_get_chapter(v_chapter, 901::smallint) -> 'paragraphs' -> 0 ->> 'translation' = 'b';
  assert public.fc_stories_get_chapter(v_chapter) -> 'paragraphs' -> 0 ->> 'translation' = 'a';                       -- null → ngôn ngữ chính
  assert public.fc_stories_get_chapter(v_chapter, 902::smallint) -> 'paragraphs' -> 0 ->> 'translation' = 'a';         -- ngoài truyện → ngôn ngữ chính
  r := t.save_block('{"900": "a"}');               -- thiếu khoá 901 = bỏ bản dịch 901
  assert (select deleted_at from public.story_paragraph_translations where language_id = 901) is not null;
  r := t.save_block('{"900": "a", "901": "b"}');   -- dịch lại để dùng ở mục 4
  select t.expect_error($q$ select t.save_block('{"902": "c"}') $q$, '22023');                                         -- không phải ngôn ngữ của truyện
  select t.expect_error($q$ <khối mang khoá cũ "translation": "x"> $q$, '22023');
  -- 4. STY-72: bỏ 901 (đang có bản dịch 901 và bộ 5→901)
  select public.fc_stories_save_story(v_story, ..., array[900]::smallint[], ...);
  assert (select count(*) from public.story_paragraph_translations where language_id = 901 and deleted_at is null) = 0;
  assert (select count(*) from public.story_paragraph_translations where language_id = 900 and deleted_at is null) = 1;
  assert not exists (select 1 from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id where sd.story_id = v_story and d.second_language_id = 901);
  assert exists (select 1 from public.admin_audit_logs where action = 'content.story_updated' and target_id = v_story::text
    and before -> 'translation_language_ids' = '[900, 901]' and after -> 'translation_language_ids' = '[900]');        -- created_at trùng nhau trong một transaction, không sắp theo nó
  select t.expect_error($q$ ... learnable, array[]::smallint[] ... $q$, '23514');                                      -- bỏ ngôn ngữ cuối
  ```

  Audit gọi `public.fc_admin_write_audit(action, 'story', id, p_before, p_after)`; bảng `admin_audit_logs` có cột `before`, `after`.

- [ ] **Bước 2: Sửa các file test M21 sang chữ ký và payload mới.**
  - Trong lời gọi `fc_stories_save_story` theo vị trí, tham số thứ 6 `900::smallint` đổi thành `array[900]::smallint[]`; `null` giữ nguyên.
  - Khoá `translation` của khối đổi thành `translations`, ví dụ trong `t.save_terms` của `stories.test.sql`: `"translations": {"900": "Mặt trời mọc."}`.
  - Thêm `story_translation_languages` vào `story-table-grants.test.sql`.

- [ ] **Bước 3: Chạy `pnpm test:db`.** Kết quả mong đợi: FAIL, file story đầu tiên báo hàm hoặc chữ ký không tồn tại.

- [ ] **Bước 4: Viết các migration schema (100000–100300).**
  - **Bảng `story_translation_languages`:**
    - PK `story_translation_languages_pkey (story_id, language_id)`; unique `story_translation_languages_story_id_position_key`; check `story_translation_languages_position_check` (`"position" >= 1`).
    - FK `story_id` → `stories` on delete cascade; FK `language_id` → `languages`; index `idx_story_translation_languages__language_id`.
    - Policy `story_translation_languages__select__published`, chép điều kiện của `story_tags__select__published`.
    - Thêm vào publication và cấp quyền cho vai trò `powersync_*`.
  - **Backfill:** `insert ... select id, translation_language_id, 1 from stories where translation_language_id is not null`.
  - **`story_paragraph_translations`:**
    - Thêm `language_id` và điền từ `stories` qua `story_chapters`.
    - Xoá dòng của truyện không có ngôn ngữ dịch; `raise notice` số dòng đã xoá.
    - Đặt `not null`; thêm FK `story_paragraph_translations_language_id_fkey` và index `idx_story_paragraph_translations__language_id`.
    - Đổi PK sang `(paragraph_id, language_id)`.
    - Đầu file ghi kế hoạch rollback.
  - **Ràng buộc cũ:** drop `stories_translation_language_check` và `stories_learnable_translation_check`; `comment on column stories.translation_language_id` ghi "không còn ghi; xoá ở WBS 25.8".

- [ ] **Bước 5: Viết các migration routine (100400–101200).** Mỗi routine một file; sửa luôn file `schemas/` tương ứng.
  - **`fc_stories_save_story`:**
    - Kiểm STY-70 theo thứ tự: null hoặc lặp → 22023; ngôn ngữ không có → 23503; trùng ngôn ngữ văn bản, quá giới hạn, truyện học được mà danh sách rỗng → 23514.
    - Gọi `private.fc_stories_delete_translation_language` cho từng ngôn ngữ bị bỏ.
    - Ghi lại danh sách: `delete` ngôn ngữ bị bỏ, `upsert` `position` = vị trí trong mảng. Để tránh trùng `(story_id, position)` khi đổi chỗ, trước tiên đặt `position = position + 1000` cho các dòng cũ.
    - Nếu có ngôn ngữ bị bỏ thì khớp lại mọi chương bằng `private.fc_stories_match_chapter_terms`.
    - Audit ghi `translation_language_ids` trước và sau.
  - **`private.fc_stories_delete_translation_language`:** xoá mềm bản dịch của ngôn ngữ đó trong các chương của truyện; `delete from story_decks` với các bộ có `second_language_id` là ngôn ngữ đó.
  - **`fc_stories_set_story_decks`, `fc_stories_get_story_editor` (`deck_options`), `fc_stories_match_chapter_terms`:** điều kiện cặp ngôn ngữ đổi thành `d.second_language_id in (select language_id from story_translation_languages where story_id = ...)`. `match_chapter_terms` chỉ đổi điều kiện chọn bộ và bỏ điều kiện `translation_language_id is not null`; phần nghĩa để Nhiệm vụ 2.
  - **`fc_stories_save_chapter_content`:**
    - Khoá cũ `translation` → 22023.
    - `translations` phải là object; khoá phải là ngôn ngữ của truyện, nếu không → 22023.
    - Mỗi giá trị khác rỗng thì upsert như hiện có (`do update ... deleted_at = null` khi chữ khác hoặc dòng đã xoá mềm), chỉ đổi khoá xung đột thành `(paragraph_id, language_id)`.
    - Xoá mềm mọi bản dịch của chương không có trong gói: so theo cặp (đoạn, ngôn ngữ) thay cho mảng `v_translated`.
  - **`fc_stories_get_chapter`:** `drop function public.fc_stories_get_chapter(uuid)` rồi tạo bản mới. `v_language := coalesce(p_language_id nếu thuộc truyện, ngôn ngữ ở position 1)`; join bản dịch theo `t.language_id = v_language`.

- [ ] **Bước 6: Chạy `pnpm test:db`.** Kết quả mong đợi: PASS (mọi file in `ok`), gồm `foreign-key-indexes`, `powersync-grants`, `story-table-grants`.

- [ ] **Bước 7: Kiểm chuyển dữ liệu trên DB tạm (không commit).** Viết script ở scratchpad, dựa trên `scripts/test-db.sh`:
  1. Áp các migration có tên nhỏ hơn `20261212100000`.
  2. Chèn dữ liệu kiểu M21: truyện A học được, `translation_language_id = 900`, có bản dịch và từ đánh dấu; truyện B là truyện thường, không có ngôn ngữ dịch, có bản dịch và một từ thủ công.
  3. Áp các migration M25.
  4. Kiểm: A có một dòng ngôn ngữ ở vị trí 1; bản dịch của A có `language_id = 900`; bản dịch của B đã bị xoá và notice in đúng số dòng; PK mới có hiệu lực.

  Ghi kết quả vào commit message.

- [ ] **Bước 8: Commit.** `feat(stories): ngôn ngữ dịch của truyện và bản dịch theo ngôn ngữ (WBS 25.1)`.

### Nhiệm vụ 2: DB — nghĩa từ theo ngôn ngữ, khớp theo ngôn ngữ (WBS 25.2)

**Files:**
- Create (migrations):
  - `20261212110000_add_story_glossary_term_meanings.sql`
  - `20261212110100_alter_fc_stories_match_chapter_terms_meanings.sql`
  - `20261212110200_alter_fc_stories_save_chapter_content_meanings.sql`
  - `20261212110300_alter_fc_stories_get_chapter_editor_meanings.sql`
  - `20261212110400_alter_fc_stories_get_chapter_meanings.sql`
  - `20261212110500_alter_fc_stories_delete_translation_language_meanings.sql`
- Modify: file `schemas/` của 5 routine; `story-languages.test.sql`; `stories.test.sql` (các lời gọi `t.save_terms` gửi `meanings: {"900": …}` thay `meaning`); `story-decks.test.sql` (khẳng định `meanings ->> '900'`).

**Interfaces (Produces):**
- Từ thủ công trong payload: `meanings: {"<id>": text}`. Ít nhất một nghĩa khác rỗng; mỗi nghĩa 1–500 ký tự; khoá thuộc ngôn ngữ của truyện.
- `fc_stories_get_chapter_editor`: `terms[].meanings`, `deck_terms[].meanings`.
- `fc_stories_get_chapter`: `terms[].meaning` là nghĩa ở ngôn ngữ đọc. Từ không có nghĩa ở ngôn ngữ đó thì không trả về.

- [ ] **Bước 1: Thêm khẳng định đỏ vào `story-languages.test.sql`.**

  Thêm helper `t.save_terms(terms text)`: lưu chương `ch1` gồm khối `학교에 가다` (bản dịch `{"900": "a", "901": "b"}`, không có từ thủ công) và khối `나무 바다` mang danh sách từ đã cho. Từ thủ công nằm ở khối thứ hai, vì từ thủ công trùng khoảng sẽ thắng từ khớp bộ thẻ (STY-57).

  Mục 3b chèn trước mục 4 của NV 1; mục 4 thêm khẳng định về nghĩa.

  ```sql
  -- 3b. STY-78: khớp gộp mọi bộ (truyện đang có [900, 901], A gắn trước B)
  r := t.save_terms('[{"id": "<m1>", "start": 0, "length": 2, "meanings": {"900": " cây ", "901": "tree"}}, {"id": "<m2>", "start": 3, "length": 2, "meanings": {"901": "sea"}}]');
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null) = '{"900": "trường", "901": "school"}';   -- 학교(에)
  assert (select card_id from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null) = '<thẻ 학교 của A>';
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 4 and deleted_at is null) = '{"901": "to go"}';                      -- 가다
  -- STY-76
  assert (select meanings from public.story_glossary_terms where id = '<m1>') = '{"900": "cây", "901": "tree"}';
  select t.expect_error($q$ select t.save_terms('[{... "meanings": {}}]') $q$, '22023');
  select t.expect_error($q$ select t.save_terms('[{... "meanings": {"900": "  "}}]') $q$, '22023');
  select t.expect_error($q$ select t.save_terms('[{... "meanings": {"902": "x"}}]') $q$, '22023');
  select t.expect_error($q$ select t.save_terms('[{... "meaning": "x"}]') $q$, '22023');                                -- khoá cũ
  select t.expect_error($q$ select t.save_terms('[{... "meanings": {"900": "<501 ký tự>"}}]') $q$, '22023');
  -- STY-79
  assert jsonb_array_length(public.fc_stories_get_chapter(v_chapter, 900::smallint) -> 'paragraphs' -> 0 -> 'terms') = 1;  -- 가다 không có nghĩa 900
  assert jsonb_array_length(public.fc_stories_get_chapter(v_chapter, 901::smallint) -> 'paragraphs' -> 0 -> 'terms') = 2;
  assert public.fc_stories_get_chapter(v_chapter, 901::smallint) -> 'paragraphs' -> 0 -> 'terms' -> 0 ->> 'meaning' = 'school';
  -- 4 (thêm). STY-72 phần nghĩa, sau khi bỏ 901
  assert (select meanings from public.story_glossary_terms where source = 'deck' and start_offset = 0 and deleted_at is null) = '{"900": "trường"}';
  assert not exists (select 1 from public.story_glossary_terms where source = 'deck' and start_offset = 4 and deleted_at is null);  -- 가다 không còn bộ nào
  assert (select meanings from public.story_glossary_terms where id = '<m1>') = '{"900": "cây"}';
  assert (select needs_review and meanings = '{}' from public.story_glossary_terms where id = '<m2>');
  ```

- [ ] **Bước 2: Chạy `pnpm test:db`.** Kết quả mong đợi: FAIL ở `story-languages` (cột `meanings` không có).

- [ ] **Bước 3: Viết migration cột `meanings` (110000).**
  - Thêm `meanings jsonb not null default '{}'::jsonb` và check `story_glossary_terms_meanings_check` (`jsonb_typeof(meanings) = 'object'`).
  - Điền `meanings = jsonb_build_object(s.translation_language_id::text, g.meaning)` cho truyện có ngôn ngữ dịch.
  - Truyện không có ngôn ngữ dịch: từ thủ công nhận `needs_review = true`; từ khớp bộ thẻ bị xoá mềm.
  - `alter column meaning drop not null`; `comment` ghi "không còn ghi; xoá ở WBS 25.8".

- [ ] **Bước 4: Viết lại `private.fc_stories_match_chapter_terms`.**

  Bước tạo `v_cards` không suy ra được từ chữ ký hàm, nên ghi rõ:

  ```sql
  with f as (
    select private.fc_stories_get_term_key(cc.first_text) as key, d.second_language_id as language_id, cc.id as card_id,
           left(btrim(cc.second_text), 500) as meaning, sd."position" as deck_position, cc."position" as card_position
    from public.story_decks sd join public.curated_decks d on d.id = sd.curated_deck_id join public.curated_cards cc on cc.deck_id = d.id
      join public.story_translation_languages l on l.story_id = sd.story_id and l.language_id = d.second_language_id
    where sd.story_id = v_story.id and d.status = 'published' and d.first_language_id = v_story.text_language_id
  ), firsts as (
    select distinct on (key, language_id) * from f where key is not null and key !~ '\s'
    order by key, language_id, deck_position, card_position
  )
  select jsonb_object_agg(key, jsonb_build_object('card_id', card_id, 'meanings', meanings)) into v_cards
  from (select key, (array_agg(card_id order by deck_position, card_position))[1] as card_id,
               jsonb_object_agg(language_id::text, meaning) as meanings
        from firsts group by key) k;
  ```

  - Vòng quét từ và phần tách tiểu từ giữ nguyên, nhưng tra `v_cards -> v_key ->> 'card_id'`.
  - Mỗi phần tử của `v_matches` mang thêm `meanings` (lấy từ `v_cards`).
  - Từ khớp bộ thẻ đã có: `meanings` lấy từ phần tử `v_matches` cùng định danh; phiên âm và loại từ lấy từ thẻ `card_id` như cũ; chỉ cập nhật khi khác. Định danh của từ vẫn là (đoạn, khoảng, `card_id`), nên trạng thái "đã tắt" được giữ (AC-ST09).
  - Điều kiện `v_story.is_learnable` giữ nguyên.

- [ ] **Bước 5: Viết bốn routine còn lại.**
  - `save_chapter_content`: kiểm `meanings` theo Interfaces; ghi `meanings`, không ghi `meaning`.
  - `get_chapter_editor`: trả `meanings` cho cả `terms` và `deck_terms`.
  - `get_chapter`: lọc `g.meanings ? v_language::text`; trả `'meaning', g.meanings ->> v_language::text`.
  - `delete_translation_language`: `meanings = meanings - p_language_id::text` cho mọi từ của truyện; từ thủ công còn `'{}'` thì đặt `needs_review = true`.

- [ ] **Bước 6: Chạy `pnpm test:db`.** Kết quả mong đợi: PASS. Chạy lại script kiểm chuyển dữ liệu của NV 1, thêm khẳng định cho `meanings`.

- [ ] **Bước 7: Commit.** `feat(stories): nghĩa từ và khớp bộ thẻ theo ngôn ngữ (WBS 25.2)`.

### Nhiệm vụ 3: Đồng bộ và phía người học (WBS 25.3)

**Files:**
- Modify:
  - `powersync/sync-config.yaml` (stream `global_story_catalogue`, `story_content`)
  - `apps/web/src/infrastructure/powersync/schema-stories.ts`, và `schema.ts` nếu bảng được liệt kê ở đó
  - `scripts/stories-seed.mjs`
- Modify (`apps/web/src/features/stories/`):
  - `data/sql/select-chapter-paragraphs.sql`, `select-chapter-terms.sql`, `select-story-terms.sql`, `select-story.sql`, `select-story-catalogue.sql`, `select-story-languages.sql`
  - `data/statements.ts`, `data/story-repository.ts`, `data/story-word-cards.ts`, `data/story-rpc.ts`
  - `domain/story-catalogue.ts`, `domain/story-words.ts`
  - `hooks/use-chapter-blocks.ts`, `hooks/use-story-words.ts`
  - `screens/story-reader-screen.tsx`, `screens/story-page-model.ts`, `screens/story-screen.tsx`
- Create:
  - `data/sql/select-story-translation-languages.sql`
  - `domain/story-languages.ts` cùng `domain/story-languages.test.ts`
  - `hooks/use-chapter-blocks.test.tsx`, `hooks/use-story-words.test.tsx`
- Test sửa: `story-repository.test.ts`, `story-word-cards.test.ts`, `story-rpc.test.ts`, `story-catalogue.test.ts`, `story-words.test.ts`, `story-page-model.test.ts`, `continue-reading.test.ts` (seed bảng `stories` có cột cũ).

**Interfaces (Produces):**

```ts
export interface TranslationLanguage { id: number; code: string }
export function readingLanguageOf(languages: readonly TranslationLanguage[], uiLocale: string): TranslationLanguage | null
export type ReadingLanguage = { status: 'pending' } | { status: 'ready'; id: number | null }
// story-words.ts
export function wordPairOf(story: { isLearnable: boolean; textLanguageId: number }, reading: TranslationLanguage | null): WordPair | null
// story-repository.ts
StoryDetail.translationLanguages: TranslationLanguage[]   // theo position; StorySummary bỏ translationLanguageId
export async function readLocalParagraphs(database: Reader, chapterId: string, languageId: number | null): Promise<ParagraphRow[]>
// story-word-cards.ts
export async function readStoryWords(database: Reader, storyId: string, languageId: number | null): Promise<StoryWord[]>
// story-rpc.ts
export async function fetchChapterParagraphs(client: SupabaseClient, chapterId: string, languageId: number | null): Promise<ParagraphRow[]>
// hooks
export function useChapterBlocks(chapterId: string, language: ReadingLanguage): ChapterBlocks
export function useStoryWords(storyId: string, language: ReadingLanguage): LiveRead<StoryWord[]>
// hai hook: khi language là pending thì truyền database = null cho useLiveRead (không đọc, trả loading)
```

SQL cục bộ:
- Bản dịch: `LEFT JOIN story_paragraph_translations t ON t.paragraph_id = p.id AND t.language_id = ?2`.
- Nghĩa: `json_extract(t.meanings, '$."' || ?2 || '"') AS meaning`, kèm điều kiện cùng biểu thức đó `IS NOT NULL`.
- Ngôn ngữ của truyện: `SELECT CAST(l.language_id AS INTEGER) AS id, g.code FROM story_translation_languages l JOIN languages g ON g.id = CAST(l.language_id AS TEXT) WHERE l.story_id = ?1 ORDER BY l.position`.
- `select-story-languages.sql`: vế `s.translation_language_id` đổi thành `l.id IN (SELECT t.language_id FROM story_translation_languages t)`.
- `STORY_TABLES` thêm `story_translation_languages`, để thêm hay bỏ ngôn ngữ thì chi tiết truyện đọc lại.

Đồng bộ:
- `stories` bỏ cột `translation_language_id`.
- `story_translation_languages`: `story_id || ':' || language_id AS id, story_id, language_id, position`, cùng điều kiện truyện đã xuất bản như `story_tags`.
- Bản dịch: `paragraph_id || ':' || language_id AS id, paragraph_id, language_id, chapter_id, body, updated_at`.
- Từ: `meanings` thay `meaning`.

- [ ] **Bước 1: Viết test đỏ.**
  - **`story-languages.test.ts`:**
    - `readingLanguageOf([{id: 7, code: 'vi'}, {id: 2, code: 'en-US'}], 'en')` trả `{id: 2, code: 'en-US'}`.
    - Danh sách `[{id: 7, code: 'vi'}]` với `'en'` trả `{id: 7, code: 'vi'}` (ngôn ngữ chính).
    - `code: 'EN'` khớp `'en'`; locale `'en-GB'` khớp `en`.
    - `[{id: 3, code: 'vie'}, {id: 7, code: 'vi-x'}]` với `'vi'` trả `{id: 7, …}`: so phần trước `-`, nên `vie` không khớp.
    - `[]` trả `null`.
  - **`story-repository.test.ts`:**
    - Seed đoạn P1 có bản dịch 900 và 901, cùng một từ có `meanings = '{"900":"a"}'`; đoạn P2 chỉ có bản dịch 900.
    - `readLocalParagraphs(db, chapter, 901)`: P1 có `translation` của 901 và không có từ nào; P2 có `translation` null (AC-ML03).
    - `readLocalParagraphs(db, chapter, 900)` có từ với `meaning = 'a'`.
    - `readLocalParagraphs(db, chapter, null)` không có bản dịch và không có từ.
    - `readStory` trả `translationLanguages` theo `position` dù dòng position 2 được chèn trước.
  - **`story-word-cards.test.ts`:** `readStoryWords(db, story, 901)` chỉ gồm từ có nghĩa 901.
  - **`story-rpc.test.ts`:** `fetchChapterParagraphs(client, 'c1', 901)` gọi `rpc('fc_stories_get_chapter', { p_id: 'c1', p_language_id: 901 })`.
  - **`use-chapter-blocks.test.tsx`** (mock `useLiveRead`, `useOnlineStatus`, `getSupabaseClient`):
    - Với `{status: 'pending'}`: trả `{status: 'loading'}`, `useLiveRead` nhận `database = null`, không gọi server.
    - Với `{status: 'ready', id: 901}`: khoá của `useLiveRead` chứa `901`; lần gọi server (chương chưa có trên máy) mang `901`.
    - Đổi sang `id: 900` thì đọc lại.
  - **`use-story-words.test.tsx`:** với `{status: 'pending'}` thì `useLiveRead` nhận `database = null`; với `{status: 'ready', id: 901}` thì khoá chứa `901`.
  - **`story-page-model.test.ts`:** truyện học được có `[vi, en]`, locale `'en'` → `wordPair.secondLanguageId` là id của `en`.

- [ ] **Bước 2: Chạy test.** `pnpm --filter @memox/web exec vitest run src/features/stories src/infrastructure/powersync`. Kết quả mong đợi: FAIL (thiếu export, sai số tham số).

- [ ] **Bước 3: Sửa sync config, schema client, các câu SQL, repository, rpc, domain, hook, màn theo Interfaces.**
  - `story-reader-screen.tsx` tính `reading = readingLanguageOf(detail.translationLanguages, useIntl().locale)` (`useIntl` của `react-intl`). Truyền cho `useChapterBlocks` giá trị `{status: 'pending'}` khi `detail` chưa `ready`, sau đó `{status: 'ready', id: reading?.id ?? null}`.
  - `translationLang` lấy từ `reading?.code`; `pair = wordPairOf(story.story, reading)`.
  - `story-screen.tsx` tính ngôn ngữ đọc theo cùng cách cho `useStoryWords`. `StoryPageSource` thêm `uiLocale: string`, và `buildStoryPageModel` gọi `wordPairOf(story, readingLanguageOf(detail.translationLanguages, uiLocale))`.
  - Sửa `scripts/stories-seed.mjs` cho khớp các bảng mới: dòng ngôn ngữ ở vị trí 1, bản dịch có `paragraph_id` và `language_id`, từ có `meanings`.

- [ ] **Bước 4: Chạy lại test.** Dùng lệnh của Bước 2, rồi `pnpm --filter @memox/web run typecheck`, `run lint`, `pnpm test:scripts`. Kết quả mong đợi: PASS; `schema-parity.test.ts` và `packaged-sql.test.ts` có trong lần chạy và đều xanh.

- [ ] **Bước 5: Commit.** `feat(stories): người học đọc bản dịch và nghĩa theo ngôn ngữ giao diện (WBS 25.3)`.

### Nhiệm vụ 4: Admin truyện — danh sách ngôn ngữ dịch, bộ thẻ theo ngôn ngữ (WBS 25.4)

**Files:**
- Modify (sổ màn): `docs/screens/screens.yaml`, `actions.yaml`, và `screen-states.yaml` nếu cần. Đăng ký:
  - `SCR-A-STORY-REMOVE-LANGUAGE` (dialog, parent `SCR-A-STORY`);
  - `ACT-A-STORY-LANGUAGE-ADD`, `ACT-A-STORY-LANGUAGE-REMOVE`, `ACT-A-STORY-REMOVE-LANGUAGE-CONFIRM`;
  - cập nhật `impl` của `SCR-A-STORY`.
- Modify (`apps/web/src/features/stories/`):
  - `data/story-editor-rpc.ts`, `data/story-deck-rpc.ts`
  - `domain/story-languages.ts`, `domain/story-editing.ts` (`DEFAULT_LIMITS.maxTranslationLanguages`)
  - `ui/admin-story-info-form.tsx`, `ui/admin-story-decks.tsx`
  - `hooks/use-admin-story.ts` hoặc `hooks/use-story-commands.ts` (nơi đang lưu)
  - `screens/admin-story-screen.tsx`, `screens/admin-stories-screen.tsx`
- Modify khác: `l10n/messages/stories.ts`, `scripts/admin-stories-fixture.mjs`.
- Test: `story-editor-rpc.test.ts`, `story-deck-rpc.test.ts`, `story-languages.test.ts`, `admin-story-screen.test.tsx`.

**Interfaces (Produces):**

```ts
StoryDraft.translationLanguageIds: number[]            // thay translationLanguageId
LinkedDeck.languageId: number; DeckCard.languageId: number   // story-deck-rpc.ts; NV 5 dùng DeckCard.languageId
export function removedLanguageIds(saved: readonly number[], next: readonly number[]): number[]
```

Khoá chuỗi mới (đủ `vi` và `en`):
- `admin.stories.field.translationLanguages`, `admin.stories.field.translationPrimary`, `admin.stories.field.translationAdd`, `admin.stories.field.translationRemove` (`{language}`), `admin.stories.field.translationRequired`;
- `admin.stories.removeLanguages.title`, `admin.stories.removeLanguages.description` (`{languages}`), `admin.stories.removeLanguages.confirm`.

Bỏ `admin.stories.field.translationLanguage`.

- [ ] **Bước 1: Đăng ký vào sổ màn.** Chạy `export PYTHONPATH=tools/ui-inventory && python3 -m ui_inventory registry && python3 -m ui_inventory registry --check && python3 -m ui_inventory validate`, rồi `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report`.

- [ ] **Bước 2: Viết test đỏ.**
  - `removedLanguageIds([7, 2], [7])` trả `[2]`; `removedLanguageIds([7], [7, 2])` trả `[]`.
  - `saveStory` gửi `p_translation_language_ids: [7, 2]`.
  - `getEditorStory` ánh xạ `translation_language_ids`.
  - `storyDecksOf` ánh xạ `language_id` của `decks` và `deck_options` thành `languageId`; `findDeckCards` ánh xạ `language_id` của từng thẻ.
  - **`admin-story-screen.test.tsx`:**
    - Thêm "English" thì hàng mới nằm sau "Tiếng Việt" và "Tiếng Việt" mang nhãn chính.
    - Bỏ "English" (ngôn ngữ đã lưu) rồi bấm Lưu thì hộp xác nhận nêu "English". Huỷ thì không gọi `saveStory`; Đồng ý thì gọi với `[7]`.
    - Bỏ một ngôn ngữ vừa thêm, chưa lưu, rồi Lưu thì không có hộp xác nhận.
    - Đủ 3 ngôn ngữ thì không còn ô "Thêm".
    - Bật "học được" khi danh sách trống rồi bấm Lưu: ô ngôn ngữ dịch hiện lời nhắc `translationRequired`, không gọi `saveStory`. Server vẫn kiểm (STY-70); đây chỉ để người soạn thấy lý do thay cho lỗi chung `admin.stories.error.rule`.

- [ ] **Bước 3: Chạy test.** `pnpm --filter @memox/web exec vitest run src/features/stories`. Kết quả mong đợi: FAIL.

- [ ] **Bước 4: Cài đặt.**
  - Danh sách ngôn ngữ: mỗi hàng có tên, nhãn "chính" ở hàng đầu, và nút bỏ có `aria-label`. Ô `Select` "Thêm ngôn ngữ dịch" liệt kê các ngôn ngữ trừ ngôn ngữ văn bản và các ngôn ngữ đã chọn; ẩn khi đủ `maxTranslationLanguages`.
  - Lưu: nếu `removedLanguageIds(saved, draft)` không rỗng thì mở `StoryConfirmDialog` (`destructive`, có sẵn ở `ui/admin-story-dialogs.tsx`), rồi mới lưu.
  - Lời nhắc "cần ít nhất một ngôn ngữ dịch" theo cách `titleMissing` đang làm: state ở `admin-story-screen.tsx`, truyền xuống form.
  - Bộ thẻ gắn kèm và bộ có thể gắn: hiện tên ngôn ngữ mặt sau.
  - `admin-stories-screen.tsx`: truyện mới có `translationLanguageIds: []`.
  - Sửa `scripts/admin-stories-fixture.mjs` theo hình dạng RPC mới.

- [ ] **Bước 5: Chạy lại.** Dùng lệnh của Bước 3, rồi `run typecheck`, `run lint`, `node scripts/unused-messages.mjs`, `pnpm test:scripts`. Kết quả mong đợi: PASS, không còn khoá thừa.

- [ ] **Bước 6: Commit.** `feat(stories): admin chọn nhiều ngôn ngữ dịch cho truyện (WBS 25.4)`.

### Nhiệm vụ 5: Trình soạn chương theo ngôn ngữ, hỏi khi rời trang (WBS 25.5)

**Files:**
- Modify (sổ màn): đăng ký `ACT-A-STORY-CHAPTER-LANGUAGE`, `SCR-A-STORY-CHAPTER-UNSAVED` (dialog), `ACT-A-STORY-CHAPTER-UNSAVED-STAY`, `ACT-A-STORY-CHAPTER-UNSAVED-LEAVE`; sửa mô tả `SCR-A-STORY-TERM` (một ô nghĩa cho mỗi ngôn ngữ).
- Modify (`apps/web/src/features/stories/`):
  - `domain/story-editor-blocks.ts`, `domain/story-glossary.ts`, `domain/story-editing.ts`, `domain/story-languages.ts`
  - `data/story-editor-rpc.ts`, `data/story-deck-rpc.ts`
  - `hooks/use-chapter-editor.ts`, `hooks/use-glossary-term-form.ts`
  - `ui/admin-chapter-view.tsx`, `ui/chapter-block-editor.tsx`, `ui/chapter-block-terms.tsx`, `ui/glossary-term-dialog.tsx`
  - `screens/admin-chapter-screen.tsx`
- Modify khác: `l10n/messages/stories.ts`, `scripts/admin-stories-fixture.mjs`.
- Test: `story-editor-blocks.test.ts`, `story-editing.test.ts`, `story-editor-rpc.test.ts`, `use-glossary-term-form.test.ts`, `glossary-term-editor.contract.test.tsx`, `admin-chapter-screen.test.tsx`.

**Interfaces (Produces):**

```ts
type EditorBlock = { id: string; kind: TextKind; markup: string; translations: Readonly<Record<string, string>>; terms: EditorTerm[] } | ...
EditorTerm.meanings: Readonly<Record<string, string>>   // thay meaning
DeckMatch.meanings: Readonly<Record<string, string>>    // thay meaning
export interface EditorLanguage extends TranslationLanguage { name: string }   // story-languages.ts
EditorChapterContent.translationLanguages: EditorLanguage[]; EditorChapterContent.translationsOf: Record<string, Record<string, string>>
export function toEditorBlocks(blocks: readonly StoryBlock[], termsOf?: Readonly<Record<string, readonly EditorTerm[]>>, translationsOf?: Readonly<Record<string, Readonly<Record<string, string>>>>): EditorBlock[]
export function fromEditorBlocks(blocks: readonly EditorBlock[], languageId: number | null): StoryBlock[]   // xem trước một ngôn ngữ
export function translationProgress(blocks: readonly EditorBlock[], languageId: number): { translated: number; total: number }
export function blocksToPayload(blocks: readonly EditorBlock[]): Record<string, unknown>[]   // chỉ gửi bản dịch, nghĩa khác rỗng
export function languageProblems(blocks: readonly EditorBlock[], limits?: StoryLimits): BlockProblem[]
//   BlockProblem thêm { code: 'translation_too_long'; blockId: string; languageId: number; max: number } | { code: 'term_without_meaning'; blockId: string; termId: string }
//   blockProblems không còn kiểm bản dịch
export async function saveChapterContent(client: SupabaseClient, chapterId: string, blocks: readonly EditorBlock[]): Promise<{ blocks: number; words: number }>
// useChapterBlocks (trình soạn) trả thêm: languageId: number | null, setLanguageId(id: number): void, replaceBlocks(next: EditorBlock[]): void
```

Khoá chuỗi (đủ `vi` và `en`):
- mới: `admin.stories.chapter.translationLanguage`, `admin.stories.problem.term_without_meaning`, `admin.stories.term.meaningsHint`, `admin.stories.chapter.unsaved.title`, `admin.stories.chapter.unsaved.description`, `admin.stories.chapter.unsaved.stay`, `admin.stories.chapter.unsaved.leave`;
- sửa: `admin.stories.problem.translation_too_long` nhận thêm `{language}`, vì lỗi có thể nằm ở ngôn ngữ đang không chọn.

- [ ] **Bước 1: Đăng ký vào sổ màn.** Lệnh như NV 4, Bước 1.

- [ ] **Bước 2: Viết test đỏ.**
  - **Domain:**
    - `fromEditorBlocks(blocks, 901)` lấy bản dịch 901, và chỉ giữ từ có nghĩa 901, `meaning` là nghĩa 901.
    - `translationProgress(blocks, 901)` đếm riêng ngôn ngữ 901.
    - `blocksToPayload` bỏ bản dịch và nghĩa rỗng, cắt khoảng trắng hai đầu, gửi `translations` và `meanings`.
    - `languageProblems`: bản dịch 5001 ký tự ở 901 trả `{code: 'translation_too_long', languageId: 901}`; từ có `meanings = {}` trả `term_without_meaning`.
  - **Data:** `getEditorChapter` ánh xạ `translation_languages`, `translations`, `terms[].meanings`, `deck_terms[].meanings`.
  - **Form:** `canSubmit` sai khi mọi nghĩa rỗng, đúng khi có một nghĩa; `takeCard({..., languageId: 901})` điền `meanings['901']`.
  - **`admin-chapter-screen.test.tsx`:**
    - Truyện 2 ngôn ngữ có ô "Ngôn ngữ dịch". Gõ bản dịch ở 901, chuyển sang 900, chuyển lại 901 thì chữ vẫn còn. Lưu gửi cả hai ngôn ngữ.
    - Truyện 1 ngôn ngữ không có ô chọn.
    - Mock `useLeaveGuard`: sau khi sửa thì nó được gọi với `dirty = true`; khi `blocked: true` thì hộp rời trang hiện.

- [ ] **Bước 3: Chạy test.** `pnpm --filter @memox/web exec vitest run src/features/stories`. Kết quả mong đợi: FAIL.

- [ ] **Bước 4: Cài đặt theo Interfaces và đặc tả.**
  - **STY-81:** ô chọn chỉ hiện khi có từ 2 ngôn ngữ, mặc định ngôn ngữ chính. Nhãn ô bản dịch có tên ngôn ngữ.
  - **STY-82:** hộp đánh dấu từ có một `Textarea` cho mỗi ngôn ngữ, mô tả "cần ít nhất một nghĩa".
  - **Danh sách từ, khớp bộ thẻ:** hiện nghĩa ở ngôn ngữ đang chọn.
  - **Lỗi:** `problems` là `blockProblems(...)` nối với `languageProblems(...)`; nút Lưu tắt khi còn lỗi, như hiện nay. Hàm `wording` của màn truyền tên ngôn ngữ cho `translation_too_long`.
  - **STY-83:** `admin-chapter-screen.tsx` dùng `useLeaveGuard(() => editor.dirty)` (như `deck-form-screen.tsx`) cùng `StoryConfirmDialog` (ở lại, rời trang).
  - Sửa `scripts/admin-stories-fixture.mjs`.

- [ ] **Bước 5: Chạy lại.** Dùng lệnh của Bước 3, rồi `run typecheck`, `run lint`, `node scripts/unused-messages.mjs`, `pnpm test:scripts`. Kết quả mong đợi: PASS.

- [ ] **Bước 6: Commit.** `feat(stories): trình soạn chương dịch theo từng ngôn ngữ, hỏi khi rời trang (WBS 25.5)`.

### Nhiệm vụ 6: Xuất và nhập một chương bằng bảng tính (WBS 25.6)

**Files:**
- Modify (sổ màn): đăng ký `SCR-A-STORY-CHAPTER-IMPORT` (dialog, hai state: danh sách lỗi và tóm tắt), `ACT-A-STORY-CHAPTER-EXPORT`, `ACT-A-STORY-CHAPTER-IMPORT`, `ACT-A-STORY-CHAPTER-IMPORT-APPLY`, `ACT-A-STORY-CHAPTER-IMPORT-CANCEL`.
- Create:
  - `apps/web/src/features/stories/domain/chapter-sheet.ts` cùng `chapter-sheet.test.ts`
  - `apps/web/src/features/stories/hooks/use-chapter-sheet.ts`
  - `apps/web/src/features/stories/ui/chapter-sheet-dialog.tsx`
  - `apps/web/src/shared/lib/download-file.ts` cùng `download-file.test.ts`
- Modify:
  - `ui/admin-chapter-view.tsx`, `screens/admin-chapter-screen.tsx`, `hooks/use-chapter-editor.ts` (`replaceBlocks` đã có từ NV 5)
  - `l10n/messages/stories.ts`
  - Refactor, commit riêng: `features/import/data/download-deck-excel.ts`, `features/decks/hooks/export-deck-csv.ts` chuyển sang `downloadFile`.

**Interfaces (Produces):**

```ts
export function downloadFile(content: BlobPart, fileName: string, type: string): void          // shared/lib/download-file.ts
export function chapterSheetRows(blocks: readonly EditorBlock[], languages: readonly TranslationLanguage[]): string[][]
export function chapterSheetFileName(chapterTitle: string): string                               // ký tự \ / : * ? " < > | thành '-', rỗng thành 'chapter', đuôi .xlsx
export type ChapterSheetError =
  | { code: 'no_rows' | 'too_many_rows' | 'missing_text_column' }
  | { code: 'unknown_kind' | 'duplicate_id' | 'empty_text' | 'text_too_long' | 'image_not_found' | 'image_kind_mismatch'; row: number }
  | { code: 'translation_too_long'; row: number; language: string }
export interface ChapterSheetSummary { kept: number; added: number; removed: number; languages: string[]; ignoredColumns: string[] }
export type ChapterSheetRead = { ok: true; blocks: EditorBlock[]; summary: ChapterSheetSummary } | { ok: false; errors: ChapterSheetError[] }
export function readChapterSheet(rows: readonly (readonly string[])[], current: readonly EditorBlock[], languages: readonly TranslationLanguage[], limits: StoryLimits, newId: () => string): ChapterSheetRead
```

Theo luật bảng tính của `apps/web/src/AGENTS.md`: đọc bằng `readTable`, ghi bằng `writeTable` (`shared/lib/table-format.ts`); đọc và ghi file chỉ qua `infrastructure/spreadsheet`.

- **Xuất:** `chapterSheetRows` dựng một `TableWriter<string, EditorBlock>` lúc chạy (cột `id`, `kind`, `text`, rồi mã ngôn ngữ theo thứ tự truyện; nhãn cột là chính tên cột) và gọi `writeTable`. Màn ghi file bằng `writeWorkbook(rows, sheetName)` rồi `downloadFile(buffer, chapterSheetFileName(title), <MIME xlsx>)`.
- **Đọc:** số dòng báo lỗi là số dòng trong file, tiêu đề là dòng 1.
  - Dòng tiêu đề cho `ColumnMap`: bỏ BOM, `trim`, so không phân biệt hoa thường; tiêu đề không phải `id`, `kind`, `text` hay mã ngôn ngữ của truyện thì vào `ignoredColumns`.
  - Bỏ dòng trống (mọi ô rỗng sau `trim`) **trước** khi gọi `readTable`, vì `readTable` tính cả dòng trống vào `maxRows`. Giữ số dòng gốc của từng dòng còn lại.
  - `TableFormat<string>` dựng lúc chạy: `fields` gồm `id`, `kind`, `text` và các mã ngôn ngữ; `required: ['text']` (để `readTable` báo thiếu cột); `maxLength` của cột ngôn ngữ là `limits.maxParagraphChars`; `maxRows` là `limits.maxBlocks`.
  - Lỗi của `readTable`: `noRows` thành `no_rows`, `tooManyRows` thành `too_many_rows`, `missingColumn` thành `missing_text_column`.
  - `missing` (text rỗng) chỉ là lỗi với dòng chữ; dòng ảnh và đường kẻ có `text` trống.
  - Nguyên văn được kiểm độ dài sau khi qua `parseMarkup`. Khối đổi chữ dùng `withMarkup` để dời từ (STY-88). Đổi loại dùng `changeKind`.

Khoá chuỗi (đủ `vi` và `en`), nhóm `admin.stories.sheet.*`: `export`, `import`, `title`, `summary` (`{kept}`, `{added}`, `{removed}`), `languages`, `ignoredColumns`, `apply`, `readFailed`, `moreErrors` (`{count}`), và `error.<code>` cho từng mã của `ChapterSheetError` (`{row}`, `{language}`).

- [ ] **Bước 1: Đăng ký vào sổ màn.** Lệnh như NV 4, Bước 1.

- [ ] **Bước 2: Viết test đỏ `chapter-sheet.test.ts`.**
  - **Xuất:** tiêu đề `['id', 'kind', 'text', 'vi', 'en']`; khối `**a** b` xuất ra đúng `'**a** b'`; dòng ảnh và dòng đường kẻ có `text` là `''`.
  - **Vòng tròn (AC-ML09):** `readChapterSheet(chapterSheetRows(blocks, langs), blocks, langs, DEFAULT_LIMITS, newId)` có `ok: true`, `blocks` bằng đầu vào (giữ cả từ), và tóm tắt `{kept: blocks.length, added: 0, removed: 0}`.
  - **STY-86:** dòng không có `id` và dòng có `id` lạ đều thành khối với id do `newId()` sinh; khối không có trong file làm `removed` tăng 1; dòng `kind = divider` với `id` của khối chữ thì khối mất chữ, bản dịch và từ.
  - **STY-87:** file không có cột `en` thì giữ bản dịch `en`; có cột `en` mà ô trống thì bỏ bản dịch `en`.
  - **STY-88:** đổi chữ ở đầu đoạn thì từ phía sau dời theo; từ chạm chỗ đổi có `needsReview: true`.
  - **STY-89** (mỗi lỗi một test, kết quả `ok: false`, không có `blocks`):
    - `kind = 'poem'` ở dòng 3 trả `{code: 'unknown_kind', row: 3}`;
    - `id` lặp;
    - `text` rỗng;
    - 5001 ký tự sau khi bỏ `**` trả `text_too_long`;
    - bản dịch 5001 ký tự trả `{code: 'translation_too_long', language: 'en'}`;
    - dòng ảnh với `id` lạ trả `image_not_found`;
    - `id` của khối ảnh đi với `kind = text` trả `image_kind_mismatch`;
    - 401 dòng trả `too_many_rows`;
    - không có cột `text` trả `missing_text_column`.
  - **Review Focus 5:**
    - tiêu đề `'\uFEFF ID '`, `' Text '`, `'VI'` được nhận;
    - 3 dòng trống ở cuối bị bỏ và không tính vào số khối;
    - cột `note` nằm trong `ignoredColumns`.
  - **Tên file:** `chapterSheetFileName('Chương 1: Đi/về')` trả `'Chương 1- Đi-về.xlsx'`.
  - **`download-file.test.ts`** (jsdom, mock `URL.createObjectURL`): tạo một liên kết có `download` là `fileName`, bấm, rồi thu hồi URL.

- [ ] **Bước 3: Chạy test.** `pnpm --filter @memox/web exec vitest run src/features/stories/domain/chapter-sheet.test.ts src/shared/lib/download-file.test.ts`. Kết quả mong đợi: FAIL.

- [ ] **Bước 4: Cài đặt `chapter-sheet.ts` và `download-file.ts`.** Chạy lại lệnh của Bước 3; kết quả mong đợi: PASS.

- [ ] **Bước 5: Viết test đỏ cho màn.** Trong `admin-chapter-screen.test.tsx`, mock `readImportRows` của `@/infrastructure/spreadsheet/read-table-file`:
  - File hợp lệ: hiện tóm tắt "giữ 2, thêm 1, bỏ 0". Bấm "Nạp vào trình soạn" thì khối mới có trên trình soạn và nút Lưu bật.
  - File có lỗi: danh sách hiện "Dòng 3" và trình soạn không đổi.
  - `readImportRows` ném lỗi (file hỏng): hiện `readFailed`, trình soạn không đổi.
  - Bấm Xuất: `writeWorkbook` được gọi với các dòng của `chapterSheetRows`.

- [ ] **Bước 6: Cài đặt `use-chapter-sheet.ts`, `chapter-sheet-dialog.tsx` và hai nút trên `admin-chapter-view.tsx`.**
  - Đọc file bằng `useTableFile` (`infrastructure/spreadsheet/use-table-file.ts`, bọc `readImportRows`); file không đọc được thì hiện `readFailed` và trình soạn không đổi.
  - Ghi file bằng `writeWorkbook` cùng `downloadFile`.
  - Hộp lỗi hiện tối đa 20 lỗi, kèm dòng `moreErrors`.

- [ ] **Bước 7: Chạy lại.** `pnpm --filter @memox/web exec vitest run src/features/stories src/shared/lib`, rồi `run typecheck`, `run lint`. Kết quả mong đợi: PASS. **Commit:** `feat(stories): xuất và nhập một chương bằng bảng tính (WBS 25.6)`.

- [ ] **Bước 8: Refactor (commit riêng).** Chuyển `download-deck-excel.ts` và `export-deck-csv.ts` sang `downloadFile`. Chạy lại test của hai file đó (`vitest run src/features/import src/features/decks`). **Commit:** `refactor: dùng chung downloadFile cho các nút tải file`.

### Nhiệm vụ 7: Kiểm chứng trước merge, chụp màn, đóng tài liệu (WBS 25.7)

**Files:**
- Modify:
  - `docs/product/features/stories.md` (gộp STY-70–STY-89 vào các mục 4, 6, 8; ghi "thay bởi" ở các luật cũ; thêm nhật ký quyết định I59 trở đi cho các lựa chọn khi cài đặt)
  - `docs/product/features/stories-multilingual.md` (trạng thái "đã cài đặt", trỏ về `stories.md`)
  - `docs/plans/wbs.md`

- [ ] **Bước 1: Chụp và đo màn.** Merge `origin/main` mới nhất, chạy `pnpm check:serve` (nền), rồi `pnpm verify:screen` cho `/admin/stories/$storyId`, `/admin/stories/$storyId/chapters/$chapterId`, `/stories/$storyId` và `/stories/$storyId/chapters/$chapterId` ở 360 và 1440, sáng và tối (runbook `docs/runbooks/verify-screen.md`). Kết quả mong đợi: không tràn ngang, axe sạch.

- [ ] **Bước 2: Kiểm sót mẫu cũ (mẫu lỗi `partial-rollout`).**

  ```bash
  rg -n "translation_language_id|translationLanguageId|p_translation_language_id\b" apps/web/src scripts powersync
  ```

  Kết quả mong đợi: 0 dòng. Tiếp theo:

  ```bash
  rg -n "'translation'|\.meaning\b" apps/web/src/features/stories --glob '!*.test.*'
  ```

  Mỗi dòng còn lại phải là hình dạng đọc một ngôn ngữ (`ParagraphRow`, `GlossaryTerm`).

- [ ] **Bước 3: Chạy `pnpm gate`.** Kết quả mong đợi: PASS ở các vùng web, db, scripts, tools:ui-inventory. Ghi lại thời gian và các bước gate đã bỏ.

- [ ] **Bước 4: Cập nhật tài liệu.** Cập nhật `stories.md`, đặc tả và `wbs.md` (skill `wbs-update`): 25.1–25.7 đặt ✅ hoặc 🔶 kèm ghi chú. Chạy `node scripts/check-structure.mjs`. **Commit:** `docs(stories): đóng M25 đa ngôn ngữ`.

### Nhiệm vụ 8: Thu hẹp — xoá hai cột cũ (WBS 25.8, chờ chủ dự án deploy sync config)

**Files:**
- Create: `supabase/migrations/<timestamp>_drop_stories_translation_language_id.sql`, `supabase/migrations/<timestamp>_drop_story_glossary_term_meaning.sql`.
- Test: `story-languages.test.sql`.

- [ ] **Bước 1: Viết test đỏ.**

  ```sql
  assert not exists (select 1 from information_schema.columns where table_name = 'stories' and column_name = 'translation_language_id');
  assert not exists (select 1 from information_schema.columns where table_name = 'story_glossary_terms' and column_name = 'meaning');
  ```

  Chạy `pnpm test:db`; kết quả mong đợi: FAIL.

- [ ] **Bước 2: Viết hai migration.** Đầu mỗi file ghi kế hoạch rollback: thêm lại cột rỗng, rồi điền từ `story_translation_languages` (vị trí 1) hoặc từ `meanings`. Chạy `pnpm test:db`; kết quả mong đợi: PASS.

- [ ] **Bước 3: Commit.** `feat(stories): xoá cột ngôn ngữ dịch đơn và nghĩa đơn (WBS 25.8)`. Mở PR riêng, chỉ merge khi chủ dự án xác nhận sync config M25 đã chạy trên production.

## Triển khai (việc của chủ dự án; đặc tả §7)

1. **Trước khi áp migration**, đếm dữ liệu sẽ bị xoá hoặc chuyển sang "cần kiểm lại":

   ```sql
   select count(*) as translations_without_language
     from public.story_paragraph_translations t
     join public.story_chapters c on c.id = t.chapter_id
     join public.stories s on s.id = c.story_id
    where s.translation_language_id is null;
   select g.source, count(*) as terms_without_language
     from public.story_glossary_terms g
     join public.story_chapters c on c.id = g.chapter_id
     join public.stories s on s.id = c.story_id
    where s.translation_language_id is null and g.deleted_at is null
    group by g.source;
   ```

2. **Áp các migration của NV 1 và NV 2**, rồi deploy `powersync/sync-config.yaml` của NV 3. Ngay sau đó merge nhánh web (NV 1–7).
3. **Báo người soạn** không sửa truyện từ bước 2 tới khi bản web mới chạy.
4. **Sau khi sync config mới đã chạy**, merge và áp NV 8.

Nếu M21 chưa lên production khi M25 xong: áp M21 và M25 liền nhau, có thể gộp cả NV 8 vào cùng lần áp.

## Thứ tự và phụ thuộc

```
NV 1 → NV 2 → NV 3
NV 1 → NV 4
NV 2 + NV 4 → NV 5 → NV 6
NV 3 + NV 6 → NV 7
NV 7 + chủ dự án deploy sync config → NV 8
```

Làm tuần tự theo số. NV 3 và NV 4 không phụ thuộc nhau nên đổi thứ tự được.

## Truy vết tiêu chí chấp nhận

| Tiêu chí | Bằng chứng |
|---|---|
| AC-ML01 | Kiểm chuyển dữ liệu (NV 1 Bước 7, NV 2 Bước 6); các test M21 sửa ở NV 1 Bước 2 vẫn xanh; `admin-chapter-screen.test.tsx` (truyện một ngôn ngữ không có ô chọn) |
| AC-ML02 | `story-languages.test.ts`, `story-page-model.test.ts` |
| AC-ML03 | `story-repository.test.ts` (đoạn P2) |
| AC-ML04 | `story-repository.test.ts`, `story-word-cards.test.ts`, `story-languages.test.sql` mục 3b |
| AC-ML05 | `story-page-model.test.ts` (cặp `ko → en`), `story-word-cards.test.ts` (nghĩa theo ngôn ngữ) |
| AC-ML06 | `story-languages.test.sql` mục 4, `admin-story-screen.test.tsx` |
| AC-ML07 | `story-languages.test.sql` mục 1, 4 |
| AC-ML08 | `story-languages.test.sql` mục 2, 3b |
| AC-ML09 | `chapter-sheet.test.ts` (vòng tròn) |
| AC-ML10 | `chapter-sheet.test.ts`, `admin-chapter-screen.test.tsx` |
| AC-ML11 | `story-repository.test.ts` (đọc trên máy theo ngôn ngữ), `use-chapter-blocks.test.tsx` (đổi ngôn ngữ thì đọc lại) |

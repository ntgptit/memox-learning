# P3a: trang Danh mục (ngôn ngữ, từ loại, giống) — kế hoạch thực hiện

> **Thực thi:** inline trong phiên (superpowers:executing-plans), làm tuần tự, không subagent. Bước dùng checkbox (`- [ ]`).

**Goal:** Admin thêm, sửa, ngừng dùng ngôn ngữ, từ loại, giống (kể cả nhãn vi/en và giống của từng ngôn ngữ) trên trang `/admin/catalogue`; app đọc nhãn từ DB và ẩn dòng ngừng dùng khỏi ô chọn mới.

**Architecture:** Migration thêm cột (`is_active`, `label_vi`, `label_en`) và RPC miền `reference` (kiểm admin, audit cùng transaction). Cột mới đi qua PowerSync (sync config + `schema.ts`). Client: hàm thuần chọn nhãn và lọc dòng ngừng dùng trong `features/languages/domain`; trang admin mới trong `features/admin` gọi RPC.

**Tech Stack:** PostgreSQL (Supabase), PowerSync, React 19, TanStack Router, shadcn (`components/ui`), Vitest.

**Spec:** [`2026-12-12-admin-catalogue-page-design.md`](2026-12-12-admin-catalogue-page-design.md) (phần 3a; 3b có plan riêng khi tới lượt).

## Global Constraints

- Migration chỉ thêm; routine một file ở `supabase/schemas/public/functions/reference/`, tạo trong migration cùng tên.
- RPC ghi: `security definer`, `set search_path to ''`, `fc_accounts_check_admin()` đầu tiên (`42501`), `fc_admin_write_audit` cùng transaction, không đổi gì thì không audit.
- Mã lỗi: sai dữ liệu / không tìm thấy `22023`, mã trùng `23505`, đang được dùng `23503`, không quyền `42501`.
- Id mới ≥ 1000, ≤ 32767; khoá bảng `share row exclusive` trước khi tính `max(id)`.
- Cột mới có mặc định (`is_active true`, nhãn `''`), tương thích v1.
- `rpc-signatures.json` có tên mới (cập nhật `count` và `rpc-names.test.ts`); **không** thêm vào `routine-mapping.csv`.
- Không SQL trong TypeScript; không comment trong `apps/web/src`; chỉ `components/ui`; chuỗi qua `useT()` đủ `vi`, `en`; không `[...]`, hex, màu Tailwind có sẵn.
- e2e đang tắt.

## Review Focus

1. Hai admin thêm cùng lúc → id không trùng (khoá bảng; test: hai lần thêm liên tiếp ra 1000, 1001).
2. Bỏ một giống khỏi ngôn ngữ trong khi thẻ của ngôn ngữ đó còn dùng → `23503`, danh sách không đổi (Task 3).
3. Máy chưa đồng bộ cột nhãn (nhãn rỗng) → vẫn hiện chuỗi i18n theo mã, không hiện mã trần (Task 5).
4. Thẻ đang mang từ loại / giống đã ngừng dùng → ô chọn vẫn hiện và giữ giá trị đó (Task 5).
5. Tên bản địa dài, chữ phải sang trái (العربية) ở 360 px → không tràn ngang (Task 8, `verify:screen`).

---

### Task 1: Luật và sổ đăng ký

**Files:**
- Modify: `docs/product/features/admin-platform.md` (thêm mục "Danh mục dùng chung", ADM-CAT-01..05)
- Modify: `docs/product/business-rules.md` (gần BR-LANG-027: nhãn từ DB, nghĩa của ngừng dùng)
- Modify: `supabase/schemas/README.md` (domain `reference`)
- Modify: `docs/screens/objects.yaml`, `screens.yaml`, `screen-states.yaml`, `actions.yaml`, `route-samples.yaml`; sinh lại `docs/_generated/screen-registry.md`
- Lô QA nếu `tools/` đòi (đọc skill `screen-registry`)

- [ ] Viết ADM-CAT-01 (phạm vi 3 danh mục, 3b thêm 2), -02 (chỉ admin ghi; editor đọc RPC, không có mục menu), -03 (không xoá cứng, `is_active` chỉ lọc ô chọn), -04 (id ≥ 1000, mã không đổi sau khi tạo), -05 (nhãn vi/en bắt buộc khi thêm, dự phòng i18n).
- [ ] Đăng ký `SCR-A-CATALOGUE` (route `/admin/catalogue`, roles `[admin]`), state (loading, error, offline, ready, saving), hộp thoại (sửa ngôn ngữ, giống của ngôn ngữ, sửa từ loại/giống), hành động (đổi tab, thêm, sửa, lưu, đặt giống), mục menu trong shell.
- [ ] Chạy `ui_inventory validate` và `check-structure`: OK.
- [ ] Commit `docs: luật và sổ đăng ký trang Danh mục (P3a)`.

### Task 2: Cột mới và nhãn (DB, TDD)

**Files:**
- Create: `supabase/migrations/20261212212000_add_reference_catalogue_admin_columns.sql`
- Create: `supabase/tests/sql/reference-catalogue-admin.test.sql`

- [ ] Viết test: mọi dòng seed của `parts_of_speech`, `genders` có `label_vi`, `label_en` đúng chuỗi `card.partOfSpeech.*`, `card.gender.*` (vi, en) và `is_active = true`; `languages.is_active` mặc định true; chèn kiểu v1 (không nêu cột mới) vẫn chạy; nhãn > 60 ký tự bị check từ chối.
- [ ] `pnpm test:db` đỏ (cột chưa có).
- [ ] Migration: `add column` + check độ dài + `update … set label_* = … where label_* = ''` theo mã; ghi chú publication không đổi, rollback.
- [ ] `pnpm test:db` xanh; commit.

### Task 3: RPC miền `reference` (DB, TDD)

**Files:**
- Create: `supabase/schemas/public/functions/reference/fc_reference_list_catalogue.sql`, `fc_reference_save_language.sql`, `fc_reference_set_language_genders.sql`, `fc_reference_save_part_of_speech.sql`, `fc_reference_save_gender.sql`
- Create: `supabase/migrations/20261212212100_create_fc_reference_catalogue_admin.sql` (cùng nội dung)
- Modify: `supabase/tests/sql/reference-catalogue-admin.test.sql`
- Modify: `docs/backend-migration/rpc-signatures.json`, `apps/web/src/infrastructure/supabase/rpc-names.test.ts` (số đếm)

**Interfaces (Produces):**
- `fc_reference_list_catalogue() returns jsonb`: `{languages: [{id, code, name, native_name, iso639_1, iso639_3, locale, text_direction, kind, sort_group, importance, is_active, gender_ids: int[], usage: int}], parts_of_speech: [{id, code, abbreviation, label_vi, label_en, is_active, usage}], genders: [...cùng dạng]}`. Admin hoặc editor (`fc_accounts_check_admin()` hoặc `fc_accounts_assert_content_editor()`).
- `fc_reference_save_language(p_id smallint, p_code text, p_name text, p_native_name text, p_iso639_1 text, p_iso639_3 text, p_locale text, p_text_direction text, p_kind text, p_sort_group smallint, p_importance smallint, p_is_active boolean) returns smallint`
- `fc_reference_set_language_genders(p_language smallint, p_genders smallint[]) returns void`
- `fc_reference_save_part_of_speech(p_id smallint, p_code text, p_abbreviation text, p_label_vi text, p_label_en text, p_is_active boolean) returns smallint`
- `fc_reference_save_gender(...)` cùng chữ ký với từ loại.
- Audit: `reference.language_created|language_updated|language_genders_changed|part_of_speech_created|part_of_speech_updated|gender_created|gender_updated`, `target_type` `language|part_of_speech|gender`.

- [ ] Test (đỏ trước): người học và editor gọi RPC ghi → `42501`; editor đọc list được; thêm ngôn ngữ → id 1000, thêm tiếp → 1001; mã trùng `23505`; mã sai, tên rỗng, `text_direction` lạ → `22023`; sửa không đổi gì → không audit; sửa có đổi → đúng một audit có before/after; `p_code` khác mã cũ khi sửa → `22023`; đặt giống: thẻ tiếng Ả Rập (bộ thẻ first_language = ar) có `card_side_genders` feminine ở mặt first → bỏ feminine khỏi ar → `23503`, danh sách giữ nguyên; bỏ giống chưa dùng → được, một audit; giống không tồn tại `22023`; từ loại, giống: nhãn rỗng `22023`, viết tắt > 12 `22023`; `usage` đếm đúng.
- [ ] Viết các routine; usage của ngôn ngữ = số bộ thẻ + bộ thẻ mẫu + hồ sơ + truyện trỏ tới; của từ loại = thẻ + thẻ mẫu + từ chú giải; của giống = `card_side_genders`.
- [ ] Giống đang dùng: `exists (card_side_genders csg join card_sides cs on cs.id = csg.card_side_id join cards c on c.id = cs.card_id join decks d on d.id = c.deck_id where csg.gender_id = g and ((cs.side = 'first' and d.first_language_id = l) or (cs.side = 'second' and d.second_language_id = l)))` (kiểm giá trị thật của `card_sides.side` trước).
- [ ] `pnpm test:db` xanh; thêm tên vào `rpc-signatures.json`; `vitest run rpc-names.test.ts` xanh; commit.

### Task 4: Đồng bộ cột mới và câu SQL phía client

**Files:**
- Modify: `powersync/sync-config.yaml` (stream `global_reference`)
- Modify: `apps/web/src/infrastructure/powersync/schema.ts`
- Modify: `apps/web/src/features/languages/data/sql/select-languages.sql`, `select-parts-of-speech.sql`, `select-language-genders.sql`, `features/languages/data/statements.ts`

**Interfaces (Produces):** `LanguageRow` thêm `is_active: number`; `CatalogueNamedRow` thêm `label_vi: string | null`, `label_en: string | null`, `is_active: number | null` (null khi máy chưa có cột mới đồng bộ xuống: PowerSync trả null).

- [ ] Sửa ba file; `vitest run src/infrastructure/powersync` (schema-parity, packaged-sql) xanh; typecheck; commit.

### Task 5: Nhãn từ DB và lọc dòng ngừng dùng ở ô chọn

**Files:**
- Create: `apps/web/src/features/languages/domain/catalogue-label.ts` + `.test.ts`
- Create: `apps/web/src/features/languages/domain/active-choices.ts` + `.test.ts`
- Delete/move: `features/cards/screens/catalogue-names.ts` (gọi hàm mới)
- Modify: `features/cards/screens/card-editor-screen.tsx`, `features/stories/hooks/use-parts-of-speech.ts`, `features/stories/ui/glossary-term-dialog.tsx` (hoặc screen), các ô chọn ngôn ngữ: `features/decks/screens/deck-form-screen.tsx`, `features/import/screens/use-import-page.ts`, `features/settings/screens/account-screen.tsx`, ô ngôn ngữ của truyện admin

**Interfaces (Produces):**
- `catalogueLabel(kind: 'partOfSpeech' | 'gender', row: {code: string; abbreviation: string; label_vi?: string | null; label_en?: string | null}, locale: AppLocale, t: Translate): string` — nhãn của locale nếu khác rỗng → chuỗi i18n theo mã → viết tắt → mã.
- `activeChoices<T extends {id: number | string; is_active?: number | boolean | null}>(rows: readonly T[], keep: ReadonlySet<string>): T[]` — giữ dòng `is_active` khác 0/false (null coi là đang dùng) hoặc có id trong `keep`.

- [ ] Test `catalogueLabel`: label_vi 'Động từ X' ở vi → 'Động từ X'; en rỗng → `t('card.partOfSpeech.verb')`; mã lạ không nhãn → viết tắt; viết tắt rỗng → mã. Test `activeChoices`: ẩn dòng 0, giữ dòng 0 có trong keep, giữ dòng null.
- [ ] Đỏ → viết → xanh.
- [ ] Nối vào màn: thẻ (từ loại hiện tại và giống đã chọn ở hai mặt vào `keep`), từ chú giải (từ loại hiện tại), bộ thẻ (ngôn ngữ đang chọn khi sửa), nhập, hồ sơ (ngôn ngữ mẹ đẻ hiện tại), truyện (ngôn ngữ hiện tại). Chạy test có sẵn của từng màn đã sửa.
- [ ] typecheck, lint; commit.

### Task 6: Dữ liệu và luật form của trang Danh mục

**Files:**
- Create: `apps/web/src/features/admin/data/catalogue-admin.ts` + `.test.ts`
- Create: `apps/web/src/features/admin/domain/catalogue-form.ts` + `.test.ts`
- Create: `apps/web/src/features/admin/hooks/use-catalogue.ts`

**Interfaces (Produces):**
- Kiểu `CatalogueLanguage`, `CatalogueEntry` (từ loại/giống), `Catalogue = {languages, partsOfSpeech, genders}` (camelCase).
- `loadCatalogue(client): Promise<Catalogue>`, `saveLanguage(client, draft: LanguageDraft): Promise<number>`, `setLanguageGenders(client, languageId: number, genderIds: number[]): Promise<void>`, `saveEntry(client, kind: 'partOfSpeech' | 'gender', draft: EntryDraft): Promise<number>`.
- `validateLanguageDraft(draft): LanguageFieldError[]`, `validateEntryDraft(draft): EntryFieldError[]` với cùng giới hạn như RPC (mã, độ dài, iso).
- `catalogueErrorKey(error): 'duplicate' | 'inUse' | 'forbidden' | 'invalid' | 'failed'` theo SQLSTATE.
- `useCatalogue(): {state: {status: 'loading'|'error'|'ready', catalogue?}, reload}` theo `useServerRead`.

- [ ] Test đỏ → viết → xanh (map RPC giả, validate từng giới hạn, map mã lỗi); commit.

### Task 7: Giao diện trang Danh mục và mục menu

**Files:**
- Create: `apps/web/src/routes/_admin/admin/catalogue.tsx` (search `tab`)
- Create: `apps/web/src/features/admin/screens/catalogue-screen.tsx` + `.test.tsx`
- Create: `apps/web/src/features/admin/ui/catalogue-view.tsx`, `catalogue-language-table.tsx`, `catalogue-entry-table.tsx`, `catalogue-language-dialog.tsx`, `catalogue-genders-dialog.tsx`, `catalogue-entry-dialog.tsx`
- Modify: `features/admin/domain/admin-nav.ts` (+ test): trang `catalogue`, path `/catalogue`, `ADMINS`, nhóm `system`, đầu nhóm
- Modify: `app/admin/admin-frame.tsx` nếu cần nhãn, `l10n/messages/admin-system.ts` (`admin.nav.catalogue`, `admin.catalogue.*`)
- Sinh lại `apps/web/src/app/routeTree.gen.ts` (`VITE_E2E=1 vite build`)

- [ ] Nạp skill `ui`, đọc `DESIGN.md`, `shadcn-rules.md`, các component sẽ dùng (`tabs`, `table`, `dialog`, `field`, `input`, `select`, `switch`, `checkbox`, `badge`) và một trang admin có bảng + hộp thoại làm mẫu dữ liệu.
- [ ] Test màn (đỏ trước): hiện ba tab; đổi tab đổi search; thêm từ loại gọi `saveEntry` với đúng draft rồi nạp lại; mã trùng → toast trùng; giống đang dùng không bỏ chọn được; lỗi tải → Alert có nút thử lại.
- [ ] Viết UI; test xanh; typecheck, lint (check-ui, check-structure); commit.

### Task 8: Kế hoạch, kiểm chứng, báo cáo

- [ ] `docs/plans/admin-wbs.md`: dòng P3 (3a xong, 3b chờ) và nhật ký.
- [ ] `git fetch origin main && git merge origin/main`; giải xung đột (P2 có thể đụng `rpc-signatures.json`, `admin-platform.md`, `admin-wbs.md`).
- [ ] `pnpm gate` một lần; `pnpm check:serve` nền; `pnpm -s verify:screen --route /admin/catalogue --final yes` (thêm dòng `route-samples.yaml`), mở ảnh 360/1440 sáng/tối, đo hộp thoại bằng `--click` nếu được.
- [ ] Tự review (checklist của `requesting-code-review`, ghi rõ là tự review); báo Lead.

# P3b: Danh mục (Trò chơi, Quy tắc media) và mô tả khoá Cấu hình — kế hoạch thực hiện

> **Thực thi:** inline trong phiên (superpowers:executing-plans), tuần tự, không subagent. Bước dùng checkbox (`- [ ]`).

**Goal:** Admin xem trò chơi học, sửa giới hạn và thêm/xoá quy tắc media, sửa mô tả và giá trị mặc định của khoá cấu hình; mọi thao tác qua RPC kiểm admin, ghi lịch sử cùng transaction.

**Architecture:** Hai RPC media (`fc_media_save_media_rule`, `fc_media_delete_media_rule`), một RPC cấu hình (`fc_admin_set_setting_details`), và bản mới của `fc_reference_list_catalogue` trả thêm `study_games`, `media_rules` (kèm số tệp dùng). Web thêm hai tab vào trang Danh mục có sẵn và một hộp thoại trên trang Cấu hình. Không đổi bảng đồng bộ (không đụng PowerSync).

**Tech Stack:** PostgreSQL, React 19, TanStack Router, shadcn, Vitest.

**Spec:** [`2026-12-12-admin-catalogue-page-design.md`](2026-12-12-admin-catalogue-page-design.md) §4.4, §5.2 (phần 3b), §6.3; plan 3a: [`2026-12-12-admin-catalogue-page-plan.md`](2026-12-12-admin-catalogue-page-plan.md).

## Global Constraints

- Như plan 3a: migration chỉ thêm (mốc `2026121221xxxx`), routine một file ở `supabase/schemas/`, kiểm `fc_accounts_check_admin()` đầu tiên (`42501`), audit cùng transaction, không đổi thì không audit; mã lỗi `22023` / `23505` / `23503` / `42501`.
- `rpc-signatures.json` thêm tên mới, không đụng `routine-mapping.csv`.
- Định dạng kiểm nội dung (`sniff_format`) chỉ là 9 giá trị của `supabase/functions/media/core/sniff.ts` (check có sẵn). Loại phải khớp định dạng: `png/jpeg/webp → image`, `mp3/wav/ogg → audio`, `mp4/webm → audio | video`, `pdf → document`.
- Giới hạn tệp 1 byte – 500 MiB (524288000). MIME `^[a-z]+/[a-z0-9.+-]{1,60}$`; đuôi theo check có sẵn `^[a-z0-9]{2,5}$`.
- Sửa quy tắc đang có: chỉ đổi `max_bytes`. Xoá: chỉ khi `media_assets` và `media_uploads` không có dòng dùng MIME đó, hỏi `ConfirmDialog`.
- Cấu hình: chỉ `description` (0–300) và `default_value` (đúng `value_type`); không đụng `value`, `is_public`, không thêm/xoá khoá.
- Tab Trò chơi: theo quyết định của Lead (tin 2026-12-12); chưa có thì **chỉ xem** (Agent chọn A).
- Không comment trong `apps/web/src`; chỉ `components/ui`; chuỗi qua `useT()` (vi, en). e2e đang tắt.

## Review Focus

1. Thêm MIME có định dạng không khớp loại (pdf cho ảnh) → `22023` (Task 2).
2. Xoá quy tắc khi một lượt tải đang mở dùng MIME đó (`media_uploads` pending) → `23503` (Task 2).
3. Đổi giới hạn nhỏ hơn tệp đã có → vẫn cho (giới hạn chỉ áp lần tải sau); test ghi rõ (Task 2).
4. Giá trị mặc định sai kiểu (`"20"` cho khoá number) → `22023`, mô tả > 300 → `22023` (Task 3).
5. Bảng quy tắc ở 360 px với MIME dài (`application/vnd.openxmlformats…` không có, nhưng `audio/mpeg`) không tràn ngang (Task 5, `verify:site`).

---

### Task 1: Luật và sổ đăng ký
- `AGENTS.md` dòng Media: "Đổi giới hạn tệp = migration" → "admin đổi trên trang Danh mục → Quy tắc media; định dạng kiểm nội dung mới cần code `sniff.ts` và migration".
- `admin-platform.md`: ADM-CNT-05 (giới hạn sửa trên trang Danh mục, audit), ADM-CFG-01 (mô tả, mặc định sửa được), thêm ADM-CFG-03 (`is_public` và danh sách khoá chỉ đổi bằng migration), ADM-CAT-06 (quy tắc media), ADM-CAT-07 (trò chơi).
- `docs/runbooks/media-r2.md:26`: giới hạn đổi trên trang Danh mục.
- Sổ: state/hành động tab Trò chơi và Quy tắc media trên `SCR-A-CATALOGUE`; `SCR-A-CATALOGUE-MEDIA-RULE-DIALOG`, `SCR-A-CATALOGUE-MEDIA-RULE-DELETE` (ConfirmDialog), `SCR-A-SETTINGS-DETAILS-DIALOG`; lô QA; `ui_inventory validate`, `qa_artifacts validate`.

### Task 2: RPC media và danh mục mở rộng (DB, TDD)
**Interfaces (Produces):**
- `fc_media_save_media_rule(p_mime text, p_kind text, p_extension text, p_max_bytes bigint, p_sniff_format text) returns void`: có MIME → chỉ đổi `max_bytes` (các trường khác phải bằng giá trị cũ, khác thì `22023`); chưa có → thêm. Audit `media.rule_created` / `media.rule_updated`, `target_type` `media_rule`, `target_id` MIME.
- `fc_media_delete_media_rule(p_mime text) returns void`: khoá dòng (`for no key update`… xoá cần `for update`), từ chối `23503` khi còn tệp hay lượt tải; audit `media.rule_deleted`.
- `fc_reference_list_catalogue()` bản mới (migration `create or replace`): thêm `study_games: [{id, code, sort_order, usage}]` (usage = `card_completed_games` + `study_game_settings`… chỉ `card_completed_games`), `media_rules: [{mime_type, kind, extension, max_bytes, sniff_format, usage}]` (usage = `media_assets` + `media_uploads`).
- Test: `supabase/tests/sql/media-rule-admin.test.sql` (quyền, thêm hợp lệ, định dạng lệch loại, MIME sai, giới hạn 0 / quá 500 MiB, sửa đổi loại → `22023`, sửa giới hạn có audit, sửa không đổi không audit, xoá khi có asset / upload → `23503`, xoá được khi không ai dùng); mở rộng `reference-catalogue-admin.test.sql` cho hai khoá mới.

### Task 3: RPC mô tả khoá cấu hình (DB, TDD)
- `fc_admin_set_setting_details(p_key text, p_description text, p_default_value jsonb) returns void`; audit `setting.details_changed` với trước/sau `{description, default_value}`.
- Test thêm vào `admin-settings.test.sql`: người học `42501`; khoá lạ `22023`; mặc định sai kiểu `22023`; mô tả 301 ký tự `22023`; đổi được, `value` và `is_public` giữ nguyên; lặp lại không audit.

### Task 4: Dữ liệu và luật form (web, TDD)
- `features/admin/domain/catalogue.ts`: kiểu `CatalogueStudyGame`, `CatalogueMediaRule`, `MediaRuleInput`; `Catalogue` thêm `studyGames`, `mediaRules`; `CATALOGUE_TABS` thêm `games`, `media`.
- `features/admin/domain/media-rule-draft.ts` + test: `SNIFF_FORMATS_BY_KIND`, `checkMediaRuleDraft` (MIME, đuôi, loại↔định dạng, MB → byte, 1 byte–500 MiB), `formatBytes`.
- `features/admin/data/catalogue-admin.ts` (+ test): map hai khoá mới, `saveMediaRule`, `deleteMediaRule`.
- `features/admin/domain/setting-details.ts` + test: `checkSettingDetails(type, description, defaultDraft)`; `data/settings-admin.ts`: `setSettingDetails`.

### Task 5: Giao diện, fixture, đo màn
- Tab Trò chơi (`ui/catalogue-games.tsx`), tab Quy tắc media (`ui/catalogue-media-rules.tsx`), `ui/catalogue-media-rule-dialog.tsx`, xoá bằng `ConfirmDialog` của `shared/ui`.
- Trang Cấu hình: nút "Sửa mô tả" mỗi khoá, `ui/setting-details-dialog.tsx`.
- Test màn (đỏ trước): thêm quy tắc gửi đúng input; định dạng lọc theo loại; xoá chỉ hiện khi usage 0 và hỏi xác nhận; sửa mô tả gửi đúng.
- Fixture `scripts/admin-rpc-fixture.mjs`, `route-samples.yaml` (tab và hộp thoại), `verify:site --route /admin/catalogue --final yes` và `/admin/settings`.

### Task 6: Kế hoạch, gate, báo cáo
- `admin-wbs.md` P3 và nhật ký; gộp `origin/main`; `pnpm gate` một lần; tự review; báo Lead.

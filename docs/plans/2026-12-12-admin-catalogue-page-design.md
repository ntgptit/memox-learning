# Thiết kế P3: trang Danh mục dùng chung

Dự án P3 của [lộ trình danh mục dùng chung](2026-12-12-admin-catalogue-roadmap.md) (§7 P3). Mẫu: P1 ([`2026-12-12-admin-nav-and-reference-seed-design.md`](2026-12-12-admin-nav-and-reference-seed-design.md)), P2 (`2026-12-12-admin-premium-and-org-rename-design.md`, nhánh `p2/premium-and-org-rename`). Chỗ ghi "Agent chọn" là quyết định của agent theo luật repo; Lead hoặc chủ dự án sửa được.

## 1. Vì sao

Năm danh mục dùng chung chỉ đổi được bằng SQL trên DB thật: ngôn ngữ, từ loại, giống ngữ pháp, trò chơi học, quy tắc media. Nhãn từ loại và giống còn nằm trong chuỗi i18n, nên thêm một từ loại phải sửa code. Trang Cấu hình chỉ sửa được giá trị, không sửa được mô tả khoá. P3 đưa các việc này lên site quản trị, có kiểm quyền ở server và lịch sử thao tác.

## 2. Quyết định của chủ dự án (2026-12-12, qua hộp hỏi, Lead chuyển)

1. **Nhãn từ loại và giống: cột theo ngôn ngữ** (`label_vi`, `label_en`, có mặc định để tương thích v1). Client đọc nhãn từ DB; mã cũ vẫn có chuỗi dự phòng.
2. **Trò chơi học: không bật/tắt toàn hệ thống, chỉ sửa thứ tự.** Không thêm hay xoá trò.
3. **Quyền sửa trang Danh mục: chỉ admin.** Editor chỉ xem (nếu editor thấy trang thì chỉ xem).
4. **`is_public` của khoá cấu hình: không ai đổi trên giao diện, giữ bằng migration.** Trang Cấu hình chỉ thêm sửa mô tả và giá trị mặc định (lộ trình §7 P3 có ghi); không thêm, không xoá khoá.

Đã có từ lộ trình (§3 mục 4): thêm dòng mới chỉ ở chỗ app dùng được ngay; dòng đang được dùng chỉ ngừng dùng, không xoá cứng; RPC mới chỉ gọi hàm kiểm quyền có sẵn.

## 3. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Admin thêm, sửa, ngừng dùng ngôn ngữ; chọn giống ngữ pháp của từng ngôn ngữ.
- Admin thêm, sửa, ngừng dùng từ loại và giống, kể cả nhãn tiếng Việt và tiếng Anh; app hiện nhãn đó.
- Admin sắp lại thứ tự trò chơi học.
- Admin sửa giới hạn dung lượng của quy tắc media, thêm loại MIME với định dạng Edge Function đã kiểm được, xoá quy tắc chưa có tệp nào dùng.
- Admin sửa mô tả và giá trị mặc định của khoá cấu hình.

**Không làm**
- Bật/tắt trò chơi toàn hệ thống; thêm, xoá trò chơi.
- Thêm, xoá khoá cấu hình; đổi `is_public`.
- Màn cho editor sửa danh mục.
- Định dạng media mới (`sniff_format` mới cần code Edge Function).
- Xoá cứng ngôn ngữ, từ loại, giống (xem §4.2).

**Phản mục tiêu**
- Admin tạo được dòng mà app không dùng được (một MIME có `sniff_format` lệch loại tệp, một ngôn ngữ thiếu trường app cần).
- Xoá được dòng đang có dữ liệu trỏ tới; bỏ được giống khỏi một ngôn ngữ trong khi thẻ của ngôn ngữ đó đang dùng giống đó (thẻ đó sẽ không lưu lại được, `card.gender_not_allowed`).
- Thao tác ghi không qua RPC, hoặc không ghi `admin_audit_logs` cùng transaction (ADM-AUD-03).
- Id mới của ngôn ngữ, từ loại, giống rơi vào dải id của seed production.
- Một thiết bị offline đang giữ thẻ trỏ tới một từ loại hay giống không tải lên được nữa.
- Editor hay người học gọi được RPC ghi.

## 4. Các phương án đã cân nhắc

### 4.1 Nhãn theo ngôn ngữ (chủ dự án chọn (a))
- (a) **Hai cột `label_vi`, `label_en` text, mặc định `''`.** Đã chọn: đơn giản, PowerSync đồng bộ thẳng, v1 không biết cột mới vẫn chạy. Thêm ngôn ngữ giao diện thì thêm cột.
- (b) Một cột `labels jsonb`: linh hoạt hơn, nhưng PowerSync chuyển thành chuỗi JSON, mọi câu SQL phía client phải `json_extract`.

### 4.2 Ngừng dùng thay cho xoá ở ba bảng đồng bộ (Agent chọn)
- (a) **Không xoá cứng ngôn ngữ, từ loại, giống; chỉ `is_active = false`.** Đã chọn. Lý do: thẻ ghi trên máy rồi mới tải lên. Một từ loại mới tạo có thể đã được gắn vào thẻ trên một máy offline mà server chưa thấy; xoá nó thì lượt tải lên đó lỗi khoá ngoại và kẹt hàng đợi. Dòng tạo nhầm thì sửa nhãn hoặc ngừng dùng.
- (b) Xoá khi server chưa thấy dòng nào trỏ tới: không an toàn vì lý do trên.
- Quy tắc media không đồng bộ xuống máy và tệp chỉ được đăng ký ở server, nên **được xoá** khi `media_assets` và `media_uploads` không có dòng nào trỏ tới.

### 4.3 `is_active` nghĩa là gì phía client (Agent chọn)
- **Chỉ là bộ lọc của các ô chọn đọc từ PowerSync.** Dòng ngừng dùng không hiện khi chọn mới (tạo và sửa bộ thẻ, nhập, ngôn ngữ mẹ đẻ, từ loại và giống trên thẻ, từ loại của từ chú giải), nhưng vẫn hiện và vẫn giữ được khi bản ghi đang mang giá trị đó.
- Ô chọn ngôn ngữ phía admin (truyện, bộ thẻ mẫu) đọc bảng `languages` thẳng qua PostgREST (`listLanguages`); thêm cột `is_active` vào câu đó làm trang lỗi khi web lên trước migration (sổ lỗi `2026-12-01-admin-exams-deleted-filter-and-status`). Agent chọn: không lọc ở hai ô đó trong P3; làm sau khi migration đã áp production.
- Server **không** từ chối ghi theo `is_active`: thẻ và bộ thẻ ghi qua hàng đợi tải lên của PowerSync, từ chối ở server làm kẹt hàng đợi của máy offline.
- v1 không đọc `is_active`: v1 vẫn hiện dòng ngừng dùng. Chấp nhận được (dữ liệu không hỏng).

### 4.4 Thứ tự trò chơi (Agent chọn, cần Lead xác nhận)
Đối chiếu code 2026-12-12: client **không đọc** `study_games.sort_order`. Thứ tự học cố định trong code (`features/study/domain/new-learning-flow.ts`: `review → match → guess → recall → fill`, business-rules §3), danh sách game của Ôn tập cũng cố định (`features/srs/domain/review-game.ts`). Snapshot phiên học (`study_sessions.state`) và thanh tiến độ dựa vào chỉ số bước.
- (a) **Thứ tự hiển thị:** `sort_order` quyết định thứ tự các trò trong danh sách chọn game của Ôn tập và trong Cài đặt → Game; thứ tự học mới giữ nguyên theo business-rules. App dùng được ngay, không đụng snapshot. **Agent chọn (a)**, làm ở phần 3b.
- (b) Thứ tự học mới theo `sort_order`: đổi luật học (§3 business-rules), phải đổi snapshot v4 và tiến độ; phiên đang dở có thể hỏng khi admin đổi thứ tự. Loại.
- (c) Tab Trò chơi chỉ xem: trái quyết định 2 của chủ dự án.
- **Lead đồng ý (a) ngày 2026-12-12** và báo chủ dự án; chủ dự án muốn khác thì Lead nhắn trước khi làm phần 3b.
- **Đối chiếu thêm khi làm 3b (2026-12-12):** Cài đặt → Game là danh sách bước của Học mới (thứ tự chơi thật), nên không áp `sort_order` ở đó; hộp chọn game của Ôn tập đang cố định recall, guess, match, fill trong khi seed production là review 1, match 2, guess 3, recall 4, fill 5, nên áp `sort_order` đổi ngay màn đã duyệt lúc deploy; `study_games` dùng chung với v1. **Lead chọn (A') 2026-12-12, chờ chủ dự án:** tab Trò chơi chỉ xem (mã, tên, thứ tự, số lượt dùng), không RPC ghi. Phương án B (sửa thứ tự, áp ở hộp chọn Ôn tập) và C (B cộng migration đưa `sort_order` về thứ tự hộp chọn hiện tại) để lại cho chủ dự án. Tab dựng sao cho thêm nút sắp thứ tự về sau là thay đổi cộng thêm.

### 4.5 Cấp id mới (Agent chọn)
`languages.id`, `parts_of_speech.id`, `genders.id` là `smallint` không mặc định. Id seed production hiện là 1–11. **Id mới cấp từ 1000 trở lên** (`max(id) + 1` trong dải `>= 1000`, tối đa 32767), dải 1–999 để dành cho seed. RPC khoá bảng `share row exclusive` trong transaction để hai admin thêm cùng lúc không trùng id (thao tác hiếm, khoá ngắn; đọc không bị chặn).

### 4.6 Một PR hay hai (Agent chọn)
Hai PR theo thứ tự:
- **3a** (nhánh `p3/catalogue-page`): DB của ngôn ngữ, từ loại, giống; đồng bộ; client đọc nhãn và lọc dòng ngừng dùng; trang Danh mục với tab Ngôn ngữ, Từ loại, Giống; mục menu.
- **3b** (nhánh `p3b/catalogue-media`, tạo từ 3a): tab Trò chơi, tab Quy tắc media, sửa mô tả và mặc định trên trang Cấu hình; luật media trong `AGENTS.md`, ADM-CNT-05.

## 5. Thiết kế dữ liệu

### 5.1 Cột mới (một migration)
- `languages.is_active boolean not null default true`.
- `parts_of_speech` và `genders`: `is_active boolean not null default true`, `label_vi text not null default ''`, `label_en text not null default ''`, check độ dài nhãn ≤ 60.
- Cùng migration điền nhãn cho 11 từ loại và 9 giống đang có, lấy đúng chữ của `card.partOfSpeech.*`, `card.gender.*` (`vi`, `en`). Chỉ điền khi nhãn đang rỗng.
- **Publication** `powersync` khai báo theo bảng, không danh sách cột: thêm cột không phải sửa publication (ghi rõ trong migration).
- `powersync/sync-config.yaml` (stream `global_reference`): thêm cột mới vào ba câu `SELECT`. `schema.ts`: thêm cột (`is_active` là `integer` 0/1; nhãn `text`). `schema-parity.test.ts` kiểm.
- **Triển khai sync config lên PowerSync là việc của chủ dự án**, phải làm cùng lúc áp migration lên production. Sync config mới chạy trước migration thì PowerSync báo lỗi cột; migration chạy trước sync config thì app cũ vẫn chạy, chỉ chưa có nhãn.

### 5.2 RPC (domain mới `reference`, thêm vào `supabase/schemas/README.md`)
Mọi RPC ghi: `security definer`, `search_path ''`, kiểm `fc_accounts_check_admin()` đầu tiên (`42501`), ghi `fc_admin_write_audit` cùng transaction, không ghi gì khi không có thay đổi.

| RPC | Việc |
|---|---|
| `fc_reference_list_catalogue()` returns jsonb | Admin hoặc editor (`fc_accounts_check_admin()` hoặc `fc_accounts_assert_content_editor`). Trả cả ba danh mục, kể cả dòng ngừng dùng, kèm số lượt dùng (bộ thẻ, hồ sơ, truyện cho ngôn ngữ; thẻ cho từ loại, giống) và giống của từng ngôn ngữ. |
| `fc_reference_save_language(p_id smallint, p_code, p_name, p_native_name, p_iso639_1, p_iso639_3, p_locale, p_text_direction, p_kind, p_sort_group, p_importance, p_is_active)` returns smallint | `p_id` null: thêm (cấp id §4.5); có: sửa. `code` không đổi được sau khi tạo (app và v1 so theo mã; agent chọn). Kiểm: `code` `^[a-z][a-z0-9_-]{1,15}$` duy nhất, `name`, `native_name` 1–60 ký tự, `iso639_1` 2 chữ thường hoặc rỗng, `iso639_3` 3 chữ thường hoặc rỗng, `text_direction`, `kind` theo check có sẵn. Audit `reference.language_created` / `reference.language_updated`. |
| `fc_reference_set_language_genders(p_language smallint, p_genders smallint[])` | Đặt đủ danh sách giống của ngôn ngữ. Giống bị bỏ mà thẻ của ngôn ngữ đó còn dùng (mặt thẻ của bộ thẻ có ngôn ngữ ở đúng mặt đó) thì từ chối `23503`, không đổi gì. Giống không tồn tại: `22023`. Audit `reference.language_genders_changed` kèm trước/sau. |
| `fc_reference_save_part_of_speech(p_id, p_code, p_abbreviation, p_label_vi, p_label_en, p_is_active)` | Như ngôn ngữ: `code` `^[a-z][a-z0-9_]{1,31}$`, không đổi sau khi tạo; viết tắt 1–12 ký tự; nhãn 1–60 ký tự (bắt buộc cả hai, để mọi ngôn ngữ giao diện có chữ). Audit `reference.part_of_speech_created` / `_updated`. |
| `fc_reference_save_gender(...)` | Như từ loại. Audit `reference.gender_created` / `_updated`. |

Mã lỗi: dữ liệu sai `22023`, mã trùng `23505`, đang được dùng `23503`, không có quyền `42501`, không tìm thấy `22023` (như RPC admin có sẵn).

Phần 3b (thiết kế ở đây, làm ở PR sau):
| RPC | Việc |
|---|---|
| `fc_reference_set_study_game_order(p_codes text[])` | Mảng phải đúng đủ mã của `study_games`, không trùng (`22023`). Đặt `sort_order` = vị trí 1..n. Audit `reference.study_game_order_changed`. |
| `fc_media_save_media_rule(p_mime, p_kind, p_extension, p_max_bytes, p_sniff_format)` | Thêm hoặc sửa theo `mime_type`. Sửa: chỉ đổi `max_bytes` (đổi loại hay đuôi của MIME đang có tệp làm lệch tệp cũ; agent chọn). Thêm: `sniff_format` thuộc 9 định dạng của `sniff.ts` (check có sẵn) **và** khớp loại: `png/jpeg/webp → image`, `mp3/wav/ogg → audio`, `mp4/webm → audio | video`, `pdf → document`. MIME `^[a-z]+/[a-z0-9.+-]{1,60}$`. `max_bytes` 1 byte – 500 MiB. Audit `media.rule_created` / `media.rule_updated`. |
| `fc_media_delete_media_rule(p_mime)` | Khoá dòng, từ chối `23503` khi `media_assets` hay `media_uploads` có dòng dùng MIME đó. Audit `media.rule_deleted`. |
| `fc_admin_set_setting_details(p_key, p_description, p_default_value)` | Mô tả 0–300 ký tự (check có sẵn), mặc định đúng `value_type`. Không đụng `value`, `is_public`. Audit `setting.details_changed`. |

### 5.3 Test SQL (`supabase/tests/sql/reference-catalogue-admin.test.sql`, 3b thêm `media-rule-admin.test.sql` và mở rộng `admin-settings.test.sql`)
- Quyền: người học, editor gọi RPC ghi → `42501`; editor đọc được danh sách.
- Thêm ngôn ngữ, từ loại, giống: id ≥ 1000, hai lần thêm liên tiếp ra id liền nhau; mã trùng `23505`; dữ liệu sai `22023`.
- Sửa không đổi gì thì không có dòng audit; có thay đổi thì đúng một dòng, có trước/sau.
- Bỏ giống đang được thẻ dùng → `23503`, danh sách giống không đổi; bỏ giống chưa ai dùng → được.
- Nhãn được điền cho mọi dòng seed (khớp chuỗi i18n), cột mới có mặc định (chèn kiểu v1, không nêu cột mới, vẫn chạy).

## 6. Thiết kế client

### 6.1 Đọc nhãn và lọc dòng ngừng dùng (`features/languages`, `features/cards`, `features/stories`, `features/decks`, `features/settings`, `features/import`)
- `select-parts-of-speech.sql`, `select-language-genders.sql` trả thêm `label_vi`, `label_en`, `is_active`; `select-languages.sql` trả thêm `is_active`.
- `catalogue-names.ts` (đổi thành hàm thuần ở `features/languages/domain`): nhãn = cột của ngôn ngữ giao diện nếu khác rỗng → chuỗi i18n theo mã (dự phòng khi máy chưa đồng bộ cột mới) → viết tắt → mã. Test cạnh file.
- Hàm thuần `activeChoices(rows, keepIds)` giữ dòng đang dùng hoặc đang được chọn; dùng ở các ô chọn liệt kê ở §4.3.
- Từ chú giải của truyện vẫn hiện viết tắt (đúng thiết kế hiện tại), chỉ lọc dòng ngừng dùng.
- Ô chọn ngôn ngữ của truyện và bộ thẻ mẫu (admin): chưa lọc, xem §4.3.

### 6.2 Trang Danh mục (`/admin/catalogue`, nhóm Hệ thống, đứng đầu nhóm)
- Chỉ admin thấy trong menu (`roles: ADMINS`); editor không có mục menu (quyết định 3: editor chỉ xem, nên agent chọn không mở trang cho editor ở P3; RPC đọc vẫn cho editor để P5 mở được mà không sửa server).
- Một route, tab bằng `Tabs` của `components/ui`, tab đang chọn ở search param `tab` (`languages`, `parts-of-speech`, `genders`; 3b thêm `games`, `media`). Tải một lần qua `fc_reference_list_catalogue`, nạp lại sau mỗi lần lưu.
- **Tab Ngôn ngữ:** bảng (mã, tên, tên bản địa, hướng chữ, giống, số lượt dùng, trạng thái). Nút "Thêm ngôn ngữ". Mỗi dòng có "Sửa" (hộp thoại sửa thuộc tính và trạng thái; mã chỉ đọc khi sửa) và "Giống" (hộp thoại chọn giống bằng checkbox; giống đang dùng không bỏ chọn được, ghi số thẻ đang dùng).
- **Tab Từ loại, tab Giống:** cùng một khối bảng (mã, viết tắt, nhãn vi, nhãn en, số thẻ dùng, trạng thái), nút "Thêm", "Sửa" mở hộp thoại.
- Ngừng dùng là công tắc trong hộp thoại sửa, không phải nút riêng: không mất dữ liệu, bật lại được, nên không cần `ConfirmDialog` (AGENTS.md chỉ đòi cho hành động mất dữ liệu).
- State: đang tải, lỗi, offline, sẵn sàng, rỗng (không có ngôn ngữ nào: chỉ xảy ra trên DB trống), đang lưu, lỗi lưu (toast theo mã: trùng mã, đang được dùng, không có quyền, lỗi chung).
- Chữ qua `useT()`, khoá `admin.catalogue.*` ở `l10n/messages/admin-system.ts`, đủ `vi`, `en`.
- Code theo `features/admin`: `data/catalogue-admin.ts` (gọi RPC, map dữ liệu), `domain/catalogue-*.ts` (kiểm form, thuần), `hooks/use-catalogue.ts`, `ui/catalogue-*.tsx` (chỉ vẽ), `screens/catalogue-screen.tsx`. Mỗi file ≤ 300 dòng.

### 6.3 Phần 3b
- **Tab Trò chơi:** danh sách năm trò theo `sort_order`, nút lên/xuống ở mỗi dòng, nút "Lưu thứ tự" (tắt khi chưa đổi). Client: danh sách chọn game của Ôn tập và Cài đặt → Game sắp theo `sort_order` đã đồng bộ (`study_games` có sẵn trong PowerSync), thứ tự học mới không đổi.
- **Tab Quy tắc media:** bảng (MIME, loại, đuôi, giới hạn, định dạng kiểm, số tệp); "Thêm quy tắc" (hộp thoại: MIME, loại, đuôi, định dạng kiểm lọc theo loại, giới hạn MB); "Sửa giới hạn"; "Xoá" (chỉ khi chưa có tệp, hỏi `ConfirmDialog`).
- **Trang Cấu hình:** mỗi khoá thêm nút "Sửa mô tả" mở hộp thoại (mô tả, giá trị mặc định theo kiểu). Không có chỗ đổi `is_public`.

## 7. Luật và sổ đăng ký (sửa trước code)
- `docs/product/features/admin-platform.md`: thêm mục Danh mục dùng chung (ADM-CAT-01..05: phạm vi, ai sửa, ngừng dùng thay xoá, cấp id, nhãn theo ngôn ngữ); 3b sửa ADM-CNT-05 (giới hạn sửa trên trang Danh mục, ghi audit) và ADM-CFG-01 (mô tả, mặc định sửa được; `is_public` chỉ migration).
- `docs/product/business-rules.md`: ghi nhãn từ loại/giống đọc từ DB và nghĩa của "ngừng dùng" ở ô chọn (gần BR-LANG-027).
- `AGENTS.md` (3b): đổi "Đổi giới hạn tệp = migration sửa `media_type_rules`" thành "sửa trên trang Danh mục → Quy tắc media; định dạng mới cần code `sniff.ts` và migration".
- `docs/screens/*.yaml`: màn `SCR-A-CATALOGUE`, state, hành động (thêm, sửa, đặt giống, đổi tab; 3b: sắp thứ tự, thêm/sửa/xoá quy tắc, sửa mô tả khoá), mục menu, dòng `route-samples.yaml`; lô QA (`qa_artifacts validate`).
- `docs/plans/admin-wbs.md`: dòng P3 và nhật ký.

## 8. Ràng buộc
- Migration chỉ thêm. Mỗi routine một file `schemas/public/functions/<domain>/`, cùng migration tạo.
- `rpc-names.ts` và `docs/backend-migration/rpc-signatures.json` có tên mới. **Không** thêm vào `docs/backend-migration/routine-mapping.csv` (file đó map tên cũ → mới; Lead 2026-12-12, khác §5 của lộ trình).
- Không SQL trong TypeScript; câu client mới ở `features/*/data/sql/`.
- Không comment trong `apps/web/src`. Chỉ `components/ui`; không giá trị tuỳ ý, hex, màu Tailwind có sẵn.
- e2e đang tắt.

## 9. Để lại cho người làm
- Tên hàm, kiểu dữ liệu, tên khoá i18n cụ thể.
- Bố cục bảng trên điện thoại (thẻ hay bảng cuộn) theo skill `ui` và các trang admin có sẵn.
- Cách đếm "lượt dùng" của ngôn ngữ (gộp hay tách bộ thẻ, hồ sơ, truyện) miễn là đủ để admin biết vì sao không xoá được.

## 10. Rủi ro và rollback
- **Sync config lệch migration** (§5.1): chủ dự án áp migration trước, sync config sau. Rollback cột: migration mới `drop column` sau khi sync config bỏ cột.
- **v1 hiện dòng ngừng dùng:** chấp nhận; ghi trong báo cáo.
- **Máy chưa đồng bộ cột nhãn:** client dự phòng chuỗi i18n theo mã, nên chữ không mất.
- Rollback RPC: `drop function` trong migration mới; trang admin gỡ khỏi menu.

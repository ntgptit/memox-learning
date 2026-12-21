# Lộ trình: admin quản lý mọi dữ liệu dùng chung, và menu admin mới

Chủ dự án mở 2026-12-12. Tài liệu này là lộ trình tổng của năm dự án P1–P5. Thiết kế chi tiết viết lần lượt khi tới lượt từng dự án; P1 ở [`2026-12-12-admin-nav-and-reference-seed-design.md`](2026-12-12-admin-nav-and-reference-seed-design.md).

## 1. Vì sao

Nhiều đối tượng trong database không có màn admin, nên muốn thêm hay sửa phải chạy SQL trên DB thật. Chủ dự án muốn admin tự quản lý được các đối tượng dùng chung đó, không phải viết SQL. Site quản trị cũng đã lớn: 17 trang trong 6 nhóm, không icon, không thu gọn được. Lộ trình này thêm khoảng 8 trang, nên menu phải sắp lại.

## 2. Hiện trạng (đã đối chiếu code ngày 2026-12-12)

Cách đối chiếu: lấy 96 bảng `public.*` trong `supabase/migrations`, gom mọi RPC mà `apps/web/src` gọi, rồi xem RPC nào ghi vào bảng nào. Web chỉ gọi thẳng một bảng là `.from('languages')`, và chỉ để đọc.

| Đối tượng | Hiện trạng | Dữ liệu đang được đưa vào bằng |
|---|---|---|
| `languages` | web chỉ đọc | migration seed chỉ có tiếng Hàn (`20261120101600`); en, vi, ja, ar chỉ có trong `supabase/seed.sql` |
| `genders`, `language_genders`, `parts_of_speech`, `study_games` | không có | **chỉ `supabase/seed.sql`** (seed dev, không phải migration). Production lấy từ "seed pipeline riêng" (`docs/runbooks/powersync-setup.md:25`) |
| `roles` | chỉ liệt kê | migration seed; quyền viết cứng theo mã vai trò, khoảng 150 lần gọi hàm kiểm quyền trong 71 migration |
| `exam_types`, `exam_formats`, `exam_blueprints`, `exam_blueprint_sections`, `exam_scoring_scales`, `exam_scoring_bands` | chỉ đọc | migration seed |
| `exam_blueprint_groups` (template nhóm câu) | sửa chữ ※, nhãn, lưu thành mẫu mới | số câu, dải câu, thứ tự chỉ sửa bằng SQL (Q19b của `features/2026-11-23-exam-creation-from-templates.md`) |
| `media_type_rules` | chỉ đọc | migration (AGENTS.md: "đổi giới hạn tệp = migration") |
| `app_settings` | sửa giá trị khoá có sẵn | khoá mới thêm bằng migration `seed_*_settings` |
| `coin_plans` | tạo, sửa, ngừng bán | không xoá được |
| `premium_entitlements` | không có | chỉ có khi người học mua gói (`fc_wallet_buy_coin_plan`); COIN-36 bù bằng nạp coin |
| `organizations` | tạo, đổi trạng thái, thành viên, chuyển chủ | không đổi tên được |
| `ad_accounts`, `ad_placements`, `ad_units` | không có màn; RPC `fc_ads_save_*` đã có | WBS 12.6, M12 tạm hoãn |

Không thuộc phạm vi vì không phải việc của admin: dữ liệu người học tạo (bộ thẻ, thẻ, tiến độ, phiên học), lớp học (giáo viên quản lý), bảng hệ thống tự sinh (`client_logs`, `admin_audit_logs`, `coin_transactions`, `notifications`…).

## 3. Quyết định của chủ dự án (2026-12-12, qua hộp hỏi)

1. **Phạm vi C:** admin quản lý cả dữ liệu thiếu màn, cả các mục trước đây đã chốt "chỉ SQL" (mở lại Q19b), lẫn danh mục gắn với code.
2. **Quảng cáo để ngoài đợt này:** M12 vẫn tạm hoãn; trang Quảng cáo (WBS 12.6) không nằm trong lộ trình.
3. **Vai trò: mô hình quyền đầy đủ.** Admin tạo vai trò mới bằng cách ghép các quyền có sẵn; các hàm kiểm quyền trong DB chuyển sang kiểm theo quyền.
4. **Danh mục gắn với code: thêm mới chỉ khi code dùng được.** Admin sửa mọi thuộc tính (nhãn, thứ tự, bật/tắt, giới hạn, mô tả). Thêm dòng mới chỉ ở chỗ app dùng được ngay: từ loại, giống (nhãn chuyển vào DB), quy tắc media với định dạng đã có bộ kiểm nội dung. Trò chơi học và khoá cấu hình không thêm hay xoá được. Dòng đang được dùng thì chỉ cho ngừng dùng, không xoá cứng.
5. **Premium:** super admin cấp và thu hồi được (đổi COIN-36 và mục "không làm" của `coins.md`).
6. **Menu:** nhóm thu gọn được, có icon; các danh mục nhỏ gộp vào một trang Danh mục có tab.
7. **Thứ tự:** P1 → P2 → P3 → P4 → P5 (mô hình quyền làm cuối).
8. **Cách lập kế hoạch:** viết lộ trình này, rồi thiết kế và lên plan chi tiết lần lượt từng dự án.
9. **Nơi lưu:** `docs/plans/`, không dùng `docs/superpowers/`.

**Câu hỏi brainstorm của P3–P5, chủ dự án trả lời 2026-12-12 (qua hộp hỏi, Lead chuyển):**

- **P3** (thiết kế: [`2026-12-12-admin-catalogue-page-design.md`](2026-12-12-admin-catalogue-page-design.md)):
  1. Nhãn từ loại và giống lưu bằng cột theo ngôn ngữ (`label_vi`, `label_en`, có mặc định để tương thích v1); client đọc nhãn từ DB, mã cũ vẫn có chuỗi dự phòng.
  2. Trò chơi học: không bật/tắt toàn hệ thống, chỉ sửa thứ tự; không thêm hay xoá trò.
  3. Quyền sửa trang Danh mục: chỉ admin; editor chỉ xem.
  4. `is_public` của khoá cấu hình: không ai đổi trên giao diện, giữ bằng migration. Trang Cấu hình chỉ thêm sửa mô tả và giá trị mặc định, không thêm hay xoá khoá.
- **P4:**
  1. Đề nháp giữ phiên bản khung đề cũ; đề mới dùng phiên bản mới nhất.
  2. Hình thức `active = false` chỉ chặn tạo đề mới; đề đã có và lượt thi chạy bình thường.
  3. Editor chỉ xem hai trang của P4.
- **P5:**
  1. Quyền chi tiết theo thao tác trên module (ví dụ `content.view`, `content.edit`, `content.publish`, `users.manage`, `wallet.adjust`), khoảng 20–30 quyền.
  2. Chỉ quyền toàn hệ thống; vai trò trung tâm và lớp giữ cơ chế `org_members`, `class_members`.
  3. Bộ quyền của vai trò hệ thống khoá cứng bằng migration; admin chỉ ghép quyền cho vai trò mới.

## 4. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Mọi đối tượng dùng chung trong bảng ở §2 (trừ quảng cáo) đều thêm, sửa, ngừng dùng hoặc xoá được trên site quản trị, theo đúng giới hạn ở §3 mục 4.
- Một môi trường mới (Supabase branch, DB test) dựng chỉ từ migration là có đủ dữ liệu tham chiếu tối thiểu.
- Menu admin tìm được trang trong hai lần bấm, kể cả khi đủ khoảng 25 trang.

**Không làm**
- Trang Quảng cáo, mọi việc còn lại của M12.
- Cho admin đọc dữ liệu riêng tư của người học (ADM-PRV-01 giữ nguyên).
- Lưu cấu trúc menu trong DB (E6 của `edu-platform.md`).

**Phản mục tiêu** (làm xong mà dính một trong các điều sau thì coi như hỏng)
- Admin tạo được dòng mà app không dùng được, hoặc xoá được dòng đang có dữ liệu trỏ tới.
- Có thao tác ghi không qua RPC, hoặc không ghi lịch sử thao tác cùng transaction (ADM-AUD-03).
- Mô hình quyền mới làm rộng quyền của bất kỳ ai so với hôm nay khi chưa có admin nào đổi gì (P5).
- Sửa khung đề hay template làm đổi một đề đã xuất bản (TPK-BPR-02, Exam Version bất biến).

## 5. Ràng buộc chung cho mọi dự án

- Đăng ký đối tượng, màn, state, hành động trong `docs/screens/*.yaml` **trước khi viết code**, cùng thay đổi.
- Migration chỉ thêm, không sửa file đã áp. Routine tên `fc_<miền>_<hành động>_<đối tượng>`, routine app gọi ghi vào `docs/backend-migration/rpc-signatures.json` và số đếm của `rpc-names.test.ts` (`routine-mapping.csv` chỉ map tên cũ → mới, không ghi routine mới; sửa 2026-12-12 sau review P2).
- Mỗi RPC ghi: kiểm quyền ở đầu, ghi `admin_audit_logs` trong cùng transaction, có test SQL ở `supabase/tests/sql/`.
- Bảng được đồng bộ (`languages`, `genders`, `language_genders`, `parts_of_speech`, `study_games`, `exam_formats`, `exam_scoring_scales`, `exam_scoring_bands`…): đổi cột thì sửa cùng lúc publication (migration), `powersync/sync-config.yaml` và `apps/web/src/infrastructure/powersync/schema.ts`. **Triển khai sync config lên PowerSync là việc của chủ dự án**; plan của dự án đó phải có bước báo.
- DB dùng chung với StudyBloom v1 (project `zrzibcjffwozemjlmdcp`): thêm cột phải tương thích với v1 (cột mới có mặc định, không đổi nghĩa cột cũ).
- Giao diện theo `DESIGN.md` và skill `ui`; chỉ dùng component trong `components/ui`; chuỗi qua `useT()`; không comment trong `apps/web/src`.
- Trước khi sửa một khu vực: `python3 -m defect_log consult <đường dẫn>`.
- Kiểm chứng theo bảng "Kiểm chứng" của `AGENTS.md`; e2e đang tắt.
- ADM-NAV-01: menu chỉ hiện trang đã làm xong, không có mục "sắp có".

## 6. Các phương án đã cân nhắc

**Phạm vi.** A: chỉ làm phần thiếu thật và menu. B: A cộng mở lại các mục đã chốt. C: B cộng danh mục gắn với code. Chủ dự án chọn **C**.

**Thứ tự.** Làm mô hình quyền trước thì trang mới dùng quyền mới ngay từ đầu, nhưng mọi việc khác phải chờ dự án lớn và rủi ro nhất. Làm quyền cuối thì có kết quả sớm, đổi lại khoảng 30 chỗ kiểm quyền mới phải chuyển ở P5. Chủ dự án chọn **làm quyền cuối**. Để giảm việc chuyển ở P5, mọi RPC mới của P1–P4 chỉ gọi các hàm kiểm quyền hiện có (`fc_accounts_check_admin`, `fc_accounts_assert_content_editor`, `fc_accounts_check_super_admin`…), không tự đọc `user_roles`.

**Menu.** (1) Nhóm thu gọn, mỗi trang một mục: khoảng 25 mục. (2) Nhóm thu gọn, cộng một trang Danh mục có tab cho các danh mục nhỏ: khoảng 19 mục. (3) Menu ngắn cấp module, tab trong trang: thêm một lần bấm, tab dài trên điện thoại. Chủ dự án chọn **(2)**.

## 7. Năm dự án

### P1. Menu mới và migration seed dữ liệu tham chiếu (nhỏ)

Thiết kế chi tiết: [`2026-12-12-admin-nav-and-reference-seed-design.md`](2026-12-12-admin-nav-and-reference-seed-design.md).

- **UI:** nhóm thu gọn, icon theo nhóm, nhóm chỉ có một trang thì hiện thành mục cấp đầu. Chưa có trang Danh mục: theo ADM-NAV-01, trang này vào menu cùng tab đầu tiên ở P3.
- **DB:** migration seed `languages` (en, vi, ja, ar), `genders`, `language_genders`, `parts_of_speech`, `study_games`, đối chiếu với production trước.
- **Luật:** sửa `admin-platform.md` §3 (cấu trúc 4 nhóm 8 module đã cũ) và thêm luật menu thu gọn.
- **Phụ thuộc:** không làm song song với NV 9 phần A của [`2026-12-12-audit-remediation.md`](2026-12-12-audit-remediation.md) (WBS 26.13). Việc đó đòi 0 pixel khác so với `main` ở mọi route quản trị, mà menu mới đổi khung của mọi trang. Thứ tự nào cũng được, miễn việc làm sau gộp `main` mới nhất trước khi bắt đầu.

### P2. Việc lẻ: trung tâm, gói Premium, cấp và thu hồi Premium (vừa)

- **Đổi tên trung tâm:** RPC mới, ghi audit; nút trên trang chi tiết trung tâm (`SCR-A-ORG…`).
- **Xoá gói Premium:** chỉ xoá cứng khi chưa có `coin_plan_purchases` trỏ tới; còn lượt mua thì chỉ ngừng bán như hôm nay.
- **Cấp và thu hồi Premium (super admin):** RPC kiểm `fc_accounts_check_super_admin`, bắt buộc lý do, audit kèm trước/sau; khối "Coin và Premium" ở chi tiết người dùng có thêm hai thao tác.
- **Luật phải sửa trước:** `coins.md` (COIN-36, §1 "không làm": thu hồi Premium, quà tặng), `admin-platform.md` (đổi tên trung tâm), `edu-platform.md` nếu hiệu trưởng cũng được đổi tên.
- **Câu hỏi để brainstorm khi tới lượt:**
  - Ai đổi tên trung tâm: chỉ admin, hay cả chủ trung tâm?
  - Cấp Premium: cộng số ngày vào hạn hiện có hay đặt hạn mới; có cấp trọn đời không?
  - Thu hồi Premium mà người học đã mua bằng coin: có hoàn coin không; thu hồi toàn bộ hay rút ngắn?
  - Người học có nhận thông báo khi được cấp hoặc bị thu hồi không?

### P3. Danh mục dùng chung (lớn)

- **Trang mới:** "Danh mục" trong nhóm Hệ thống, có tab: Ngôn ngữ, Từ loại, Giống, Trò chơi học, Quy tắc media. Thêm phần sửa mô tả khoá trên trang Cấu hình có sẵn.
- **Ngôn ngữ:**
  - Thêm, sửa, ngừng dùng; chọn giống ngữ pháp của từng ngôn ngữ (`language_genders`).
  - Cần thêm cột trạng thái (ví dụ `is_active`), vì ngôn ngữ đang được bộ thẻ, hồ sơ, truyện trỏ tới thì không xoá được.
  - `id` là `smallint` không có giá trị mặc định: RPC phải cấp id mới, và không được đụng dải id của "seed pipeline" production.
- **Từ loại, Giống:** nhãn đang là chuỗi i18n theo mã (`card.partOfSpeech.*`, `card.gender.*`). Chuyển nhãn theo ngôn ngữ giao diện (vi, en) vào DB, client đọc nhãn từ DB, mã cũ vẫn có chuỗi dự phòng. Thêm mới được; đang có thẻ dùng thì chỉ ngừng dùng.
- **Trò chơi học:** chỉ sửa thuộc tính (thứ tự, và bật/tắt toàn hệ thống nếu brainstorm chốt có). Không thêm hay xoá, vì mỗi trò là code (`review`, `match`, `guess`, `recall`, `fill`).
- **Quy tắc media:** sửa giới hạn dung lượng; thêm loại MIME chỉ với `sniff_format` mà Edge Function `media` đã kiểm được (`supabase/functions/media/core/sniff.ts`); xoá khi chưa có tệp nào dùng. Thay luật "đổi giới hạn = migration" trong `AGENTS.md` và ADM-CNT-05.
- **Khoá cấu hình:** sửa mô tả, giá trị mặc định; không thêm hay xoá khoá. Đổi `is_public` có đụng bảo mật (ADM-CFG-02) hay không thì brainstorm quyết.
- **Đồng bộ:** đổi cột của năm bảng được đồng bộ (bộ ba migration, sync config, `schema.ts`); chủ dự án triển khai sync config.
- **Câu hỏi để brainstorm khi tới lượt:**
  - Nhãn từ loại và giống lưu thế nào (cột theo ngôn ngữ hay một cột JSON)?
  - Có bật/tắt trò chơi toàn hệ thống không, và nếu có thì ảnh hưởng gì tới `study_game_settings` của người học?
  - Ai được sửa: chỉ admin, hay cả editor?
  - Đổi `is_public` của khoá cấu hình: ai được làm?

### P4. Danh mục đề thi (lớn)

- **Trang mới** trong nhóm Khảo thí: "Kỳ thi và hình thức" (`exam_types`, `exam_formats`) và "Khung đề và thang điểm" (`exam_blueprints`, `exam_blueprint_sections`, `exam_scoring_scales`, `exam_scoring_bands`).
- **Sửa cấu trúc template nhóm câu** (số câu, dải câu, thứ tự, cờ) trên trang "Template nhóm câu" có sẵn. Mở lại Q19 và Q19b.
- **Luật khoá:** khung đề hay template đang được đề dùng thì không sửa được, chỉ tạo phiên bản mới (TPK-BPR-02). Tổng số câu các nhóm phải khớp `question_count` của phần thi; các dải câu liền nhau, không chồng, không hở (đã có trong test seed).
- **Lưu ý khi viết migration:** id khung đề trên DB thật khác id trong migration seed (`exam-creation-from-templates.md:213`), nên tìm theo (mã hình thức, hình thức, kỹ năng), không viết cứng id.
- **WBS lệch code:** `admin-wbs.md` 9.2 ghi "Format, Blueprint, Scoring Scale có phiên bản… admin UI ✅", nhưng ngày 2026-12-12 `apps/web/src` không còn màn hay RPC ghi nào cho các bảng này (có thể đã mất khi chuyển sang DB v1). P4 bắt đầu bằng việc tra lịch sử git để tìm màn cũ (`git log --all -S "blueprint" -- apps/web`), dùng lại luật và test nếu còn, rồi sửa trạng thái 9.2.
- **Đồng bộ:** `exam_formats` và thang điểm được đồng bộ, đổi cột thì sửa bộ ba như P3.
- **Luật phải sửa:** `topik-exam-domain.md` (TPK-PRN-01, TPK-BPR-*), `exam-creation-from-templates.md` §9.6–9.7.
- **Câu hỏi để brainstorm khi tới lượt:**
  - Phiên bản khung đề mới tự áp cho đề nháp đang dùng bản cũ, hay đề nháp giữ bản cũ?
  - Hình thức ở trạng thái `active = false` thì ẩn với ai?
  - Editor có quyền gì ở các trang này?

### P5. Mô hình quyền (rất lớn, bảo mật)

- **Điểm tựa có sẵn:** `edu-platform.md` E6 và `fc_accounts_get_my_capabilities` đã có khái niệm "quyền" (capability) theo phạm vi, với "ánh xạ vai trò → quyền nằm trong một hàm SQL". Hướng rẻ nhất: chuyển ánh xạ đó sang bảng (quyền, quyền của vai trò), để admin tạo vai trò mới bằng cách ghép quyền có sẵn.
- **DB:**
  - Bảng quyền (danh sách cố định theo code) và bảng gán quyền cho vai trò.
  - `roles` cho thêm và sửa vai trò không phải hệ thống (`is_system = false`).
  - Các hàm `fc_accounts_check_*` và `fc_accounts_assert_*` đổi ruột sang kiểm theo quyền; các policy RLS dùng các hàm đó đi theo.
  - Bảo toàn ADM-ROLE-01..05: chỉ super admin động tới `admin`; không thu hồi admin cuối cùng; `super_admin` không gán qua API.
- **UI:** trang "Vai trò và quyền" thành trang tạo, sửa vai trò, chọn quyền. Menu admin lọc theo quyền thay vì theo tên vai trò (`admin-nav.ts` đang lọc theo `roles`).
- **Kiểm chứng bắt buộc:** test SQL chứng minh mỗi vai trò hệ thống có **đúng** bộ quyền như trước khi chuyển (phản mục tiêu ở §4), chạy trên toàn bộ RPC và policy.
- **Câu hỏi để brainstorm khi tới lượt:**
  - Danh sách quyền chi tiết tới mức nào (theo trang, hay theo thao tác: xem, sửa, xuất bản)?
  - Quyền theo phạm vi (trung tâm, lớp) có vào cùng mô hình không, hay chỉ quyền toàn hệ thống?
  - Vai trò hệ thống có được sửa bộ quyền không?

## 8. Menu đích sau P4

```
◧ Tổng quan
▾ Người dùng và tổ chức
    Người dùng · Vai trò và quyền · Trung tâm · Hỗ trợ
▸ Học liệu
    Bộ thẻ mẫu · Truyện · Bình luận truyện · Phân loại · Nguồn · Media
▸ Khảo thí
    Đề thi · Template nhóm câu · Kỳ thi và hình thức (P4) · Khung đề và thang điểm (P4)
◧ Gói Premium            (nhóm Kinh doanh chỉ có một trang nên hiện thành mục cấp đầu)
▸ Hệ thống
    Danh mục (P3, tab: Ngôn ngữ | Từ loại | Giống | Trò chơi | Quy tắc media) · Cấu hình · Nhật ký lỗi · Lịch sử thao tác
```

## 9. Theo dõi

Mỗi dự án khi bắt đầu thêm một mục vào [`admin-wbs.md`](admin-wbs.md), cập nhật trạng thái khi xong (skill `wbs-update`). Dự án nào phát hiện thêm đối tượng thiếu màn thì ghi vào §2 của tài liệu này.

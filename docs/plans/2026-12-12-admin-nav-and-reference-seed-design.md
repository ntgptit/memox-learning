# Thiết kế P1: menu admin thu gọn và migration seed dữ liệu tham chiếu

Dự án đầu của lộ trình [`2026-12-12-admin-catalogue-roadmap.md`](2026-12-12-admin-catalogue-roadmap.md). Chủ dự án chốt hướng ngày 2026-12-12; các chỗ ghi "agent chọn" là quyết định của agent, chủ dự án sửa được khi duyệt.

## 1. Vì sao

- **Menu:** site quản trị có 17 trang trong 6 nhóm, không icon, mọi nhóm luôn mở. P3 và P4 thêm 3 mục menu nữa (một trang Danh mục, hai trang khảo thí). Menu cần thu gọn được trước khi thêm.
- **Seed:** năm bảng tham chiếu chỉ có dữ liệu trong `supabase/seed.sql`, file seed dev không phải migration: `languages` (en, vi, ja, ar; migration chỉ seed `ko`), `genders`, `language_genders`, `parts_of_speech`, `study_games`. Môi trường dựng chỉ từ migration (Supabase branch, DB của `pnpm test:db`) thì thiếu các dòng này. P3 sẽ cho admin quản lý chúng, nên cần một mốc dữ liệu chung trước.

## 2. Phạm vi

**Làm**
1. Menu bên của site quản trị: nhóm thu gọn được, icon theo nhóm, nhóm chỉ có một trang thì hiện thành mục cấp đầu, sắp lại thứ tự trang trong nhóm Người dùng và tổ chức.
2. Một migration seed năm bảng trên, khớp với dữ liệu production.
3. Sửa luật và sổ đăng ký đi kèm.

**Không làm**
- Chưa thêm trang Danh mục. Theo ADM-NAV-01 menu không có mục "sắp có", nên trang này vào cùng tab đầu tiên ở P3.
- Không đổi quyền xem trang (`roles` của từng trang giữ nguyên).
- Không đổi cột hay sync config (không đụng PowerSync).

## 3. Các phương án

**Menu** (chủ dự án chọn qua hộp hỏi 2026-12-12)
- (1) Nhóm thu gọn, mỗi trang một mục: sau P4 khoảng 25 mục.
- (2) **Nhóm thu gọn, cộng một trang Danh mục có tab:** khoảng 19 mục. **Đã chọn.**
- (3) Menu ngắn cấp module, tab trong trang: thêm một lần bấm, tab dài trên điện thoại.

**Seed** (agent chọn)
- (a) **Migration chèn dữ liệu, `on conflict do nothing`, theo đúng id và mã của production.** Đã chọn: môi trường mới giống production, production không đổi gì.
- (b) Giữ `seed.sql` và "seed pipeline" riêng. Loại vì không phủ Supabase branch hay DB test, và P3 không có nguồn dữ liệu chung.
- (c) Migration theo id tạm của `seed.sql`. Loại vì id tạm có thể lệch production (`seed.sql` dòng 1–4 tự ghi "IDs here are provisional"); `card_side_genders` và thẻ trỏ theo id.

## 4. Thiết kế menu

### 4.1 Cấu trúc

Thứ tự nhóm giữ nguyên: Tổng quan, Người dùng và tổ chức, Học liệu, Khảo thí, Kinh doanh, Hệ thống. Thứ tự trang trong nhóm:

| Nhóm | Trang (theo thứ tự) | Icon nhóm (lucide, agent chọn) |
|---|---|---|
| Tổng quan | Tổng quan | `LayoutDashboard` |
| Người dùng và tổ chức | Người dùng, Vai trò và quyền, Trung tâm, Hỗ trợ (Hỗ trợ chuyển xuống cuối) | `Users` |
| Học liệu | Bộ thẻ mẫu, Phân loại, Nguồn, Media, Truyện, Bình luận truyện (giữ nguyên) | `BookOpen` |
| Khảo thí | Đề thi, Template nhóm câu | `ClipboardList` |
| Kinh doanh | Gói Premium | `Coins` |
| Hệ thống | Cấu hình, Nhật ký lỗi, Lịch sử thao tác | `Settings` |

### 4.2 Hành vi

- **Nhóm có từ hai trang hiện được với người xem:** có hàng tiêu đề nhóm (icon, tên nhóm, mũi tên). Bấm vào tiêu đề để mở hoặc thu gọn nhóm. Hàng tiêu đề là nút có `aria-expanded`.
- **Nhóm chỉ có một trang hiện được** (Tổng quan, Kinh doanh với admin; Khảo thí với editor): không có tiêu đề nhóm. Trang hiện thành mục cấp đầu, mang icon của nhóm và tên của trang. Thay cho luật hiện tại "ẩn tiêu đề khi tên nhóm trùng tên trang" (`admin-frame.tsx`).
- **Mở sẵn:** lúc vào site, chỉ nhóm chứa trang đang xem mở. Khi đi tới trang thuộc một nhóm đang thu gọn (bằng link ở trang Tổng quan, nút Back hay gõ địa chỉ), nhóm đó tự mở; các nhóm khác giữ nguyên trạng thái người dùng đã đặt.
- **Không lưu trạng thái mở** giữa các lần tải trang (agent chọn: menu ngắn, nhóm hiện tại luôn mở, không cần thêm khoá `localStorage` hay preference).
- **Mục trong nhóm không có icon.** Icon chỉ ở tiêu đề nhóm và mục cấp đầu (agent chọn: 17 icon cho 17 trang làm menu rối mà không giúp tìm nhanh hơn). Trang đang xem vẫn đánh dấu như hiện nay (`isActive`).
- **Trên điện thoại:** sheet của `Sidebar` dùng cùng nội dung, nên nhóm cũng thu gọn được. Mở sheet thì nhóm của trang đang xem đang mở.
- **Chữ:** dùng lại `admin.nav.group.*` và `admin.nav.*`. Chuỗi `admin.nav.toggleGroup` ("Mở hoặc thu gọn nhóm {group}") có sẵn mà chưa chỗ nào dùng: làm tên đọc cho nút tiêu đề nếu cần (người dựng chọn theo kiểm axe).
- **Phác thảo** (admin, đang ở trang Người dùng):

```
◧ Tổng quan
▾ 👥 Người dùng và tổ chức
     Người dùng        ← đang xem
     Vai trò và quyền
     Trung tâm
     Hỗ trợ
▸ 📖 Học liệu
▸ 📋 Khảo thí
◧ Gói Premium
▸ ⚙ Hệ thống
─────────────
← Về site học
```

### 4.3 Code

- `features/admin/domain/admin-nav.ts` (TypeScript thuần):
  - sắp lại thứ tự `ADMIN_NAV_PAGES`;
  - thêm hàm chia trang hiện được thành các "khối menu": một mục cấp đầu hoặc một nhóm có danh sách trang;
  - thêm hàm cho biết nhóm của trang đang xem.
  - Test cạnh file: admin, super admin, editor (Khảo thí còn một trang thì thành mục cấp đầu), đường dẫn lạ (không nhóm nào mở).
- `app/admin/admin-frame.tsx`:
  - ánh xạ nhóm → icon (UI, cạnh `GROUP_LABEL`);
  - nhóm dùng `Collapsible`, `CollapsibleTrigger`, `CollapsibleContent` của `components/ui/collapsible.tsx` lồng với `SidebarGroup`;
  - trạng thái mở là state của component, có nhóm của trang hiện tại được buộc mở khi `pathname` đổi.
  - Cách ghép cụ thể theo skill `ui` và `docs/architecture/shadcn-rules.md`.
- `admin-frame.test.tsx`: thêm ca nhóm hiện tại mở, nhóm khác thu gọn, bấm tiêu đề thì mở hoặc thu gọn, đi tới trang của nhóm đang thu gọn thì nhóm mở.
- Không đổi `admin-layout.tsx` (vẫn truyền danh sách trang hiện được).

### 4.4 Luật và sổ đăng ký (sửa trước khi viết code)

- `docs/product/features/admin-platform.md`:
  - §3: thay bảng "4 nhóm, 8 module" bằng 6 nhóm và trang hiện có;
  - thêm **ADM-NAV-03**: hành vi ở §4.2 của tài liệu này.
- `docs/screens/actions.yaml`:
  - `ACT-A-SHELL-NAV`: sửa `expected` (đang ghi "overview/content/system");
  - thêm hành động mở hoặc thu gọn nhóm cho `SCR-A-SHELL` (`kind: navigation`, `priority: secondary`).
- `docs/screens/screen-states.yaml`:
  - `ST-A-SHELL-EDITOR`: ghi Đề thi là mục cấp đầu;
  - `ST-A-SHELL-PHONE-DRAWER`: ghi nhóm thu gọn.
- Chạy `ui_inventory` theo skill `screen-registry` để sinh lại `docs/_generated/screen-registry.md`.

## 5. Thiết kế migration seed

### 5.1 Đối chiếu production trước (bắt buộc)

- Chạy truy vấn **chỉ đọc** trên project thật, `select` toàn bộ năm bảng (`languages`, `genders`, `language_genders`, `parts_of_speech`, `study_games`).
- **Hỏi chủ dự án trước khi chạy:** đây là thao tác trên DB dùng chung với v1; hoặc chủ dự án tự chạy rồi dán kết quả.
- Kết quả quyết định nội dung migration:
  - production có dòng nào thì migration chèn **đúng các dòng đó** (đủ cột, đúng id), để môi trường mới giống production;
  - dòng có trong `seed.sql` mà production không có thì **không** chèn, và báo chủ dự án.
- Không lấy được dữ liệu production thì dừng phần seed, giữ phần menu, và báo blocker.

### 5.2 Migration

- **Tên:** `supabase/migrations/<timestamp>_seed_reference_catalogues.sql`, timestamp sau migration mới nhất. Tên và vị trí theo skill `database-conventions`.
- **Cách chèn:**
  - mỗi bảng một câu `insert … on conflict do nothing`, không có cột đích, để bỏ qua cả trùng khoá chính lẫn trùng `code`;
  - production không đổi gì;
  - DB mới có đủ dữ liệu.
- **`language_genders` chèn theo mã, không theo id:** `select l.id, g.id from languages l join genders g … where (l.code, g.code) in (…)`. Như vậy migration đúng cả khi id ngôn ngữ ở một môi trường khác production.
- **Không** đổi schema, publication hay sync config.
- **`seed.sql`:** xoá các khối đã chuyển vào migration, để không còn hai nguồn cho cùng dữ liệu. Phần nào chưa chuyển (dòng production không có) thì giữ lại, và sửa lời đầu file cho đúng.
- **`docs/runbooks/powersync-setup.md:25`:** sửa câu "dữ liệu tham chiếu production đến từ seed pipeline riêng" cho khớp.
- **Áp lên production:** chỉ khi chủ dự án đồng ý. Trên production migration không chèn gì, nhưng phải có trong lịch sử migration. Làm theo [`docs/runbooks/production.md`](../runbooks/production.md), gồm cả `migration-history --check` sau khi áp.

### 5.3 Test

- Thêm test SQL ở `supabase/tests/sql/` (tên theo skill `database-conventions`), chạy trên DB chỉ dựng từ migration. Test kiểm:
  - đủ số dòng từng bảng;
  - các mã bắt buộc có mặt: năm trò chơi `review`, `match`, `guess`, `recall`, `fill` (code của `features/study` dựa vào); các mã từ loại và giống mà `card.partOfSpeech.*`, `card.gender.*` có chuỗi;
  - tiếng Ả Rập có đúng hai giống.
- Kiểm chạy migration hai lần không lỗi và không đổi số dòng (`on conflict do nothing`).
- **Bỏ ngỏ cho người dựng:** test có đặt cùng file với test tham chiếu hiện có hay không.

## 6. Thứ tự và phụ thuộc

- **Không làm song song** với NV 9 phần A của [`2026-12-12-audit-remediation.md`](2026-12-12-audit-remediation.md) (WBS 26.13, ngày 2026-12-12 chưa bắt đầu). Việc đó đổi gốc của 17 trang quản trị và so 0 pixel với `main`; menu mới đổi khung của mọi trang.
  - Thứ tự nào cũng được, miễn việc làm sau gộp `main` mới nhất trước khi bắt đầu.
  - P1 gộp trước thì phép so của NV 9 lấy `main` đã có menu mới làm gốc, vẫn đúng.
  - NV 9 đang chạy thì P1 chờ.
- Phần seed không đụng giao diện, làm lúc nào cũng được.
- Thứ tự trong P1:
  1. luật và sổ đăng ký;
  2. domain và test;
  3. khung menu;
  4. đối chiếu production;
  5. migration và test SQL;
  6. kiểm chứng.

## 7. Kiểm chứng

- **Trong lúc sửa:**
  - `pnpm --filter @memox/web run typecheck`, `run lint`;
  - vitest cho `admin-nav.test.ts`, `admin-frame.test.tsx`;
  - `python3 -m defect_log consult apps/web/src/app/admin apps/web/src/features/admin supabase/seed.sql`.
- **Trước merge:** `pnpm gate`. Diff đụng `apps/web/`, `supabase/migrations`, `docs/screens/*.yaml`, nên gate chạy vùng web, db và tools:ui-inventory.
- **Đo màn:**
  - `pnpm verify:screen --route /admin` và một trang trong nhóm (`/admin/users`), 360/1440 px, sáng và tối;
  - mở sheet trên điện thoại để chụp nhóm thu gọn;
  - đăng nhập editor để thấy Đề thi thành mục cấp đầu.
- **e2e đang tắt:** ghi "e2e đang tắt" trong báo cáo.

## 8. Để người dựng tự quyết

- Cách ghép `Collapsible` với `SidebarGroup`, kiểu mũi tên, chuyển động (theo skill `ui`, DESIGN.md).
- Tên hàm và kiểu dữ liệu mới trong `admin-nav.ts`.
- Tên file test SQL và timestamp migration.

## 9. Rủi ro

- **Dữ liệu production lệch nhiều so với `seed.sql`** (ví dụ hàng trăm ngôn ngữ): migration dài hơn nhưng cách làm không đổi. Có dòng production mà code không hiểu (mã từ loại lạ) thì ghi vào phạm vi P3, không sửa ở P1.
- **Kế hoạch rà soát đổi `admin-frame.tsx` cùng lúc:** kiểm `git log` của file trước khi bắt đầu; gộp `main` mới nhất trước khi sửa.

# P1: menu admin thu gọn và migration seed dữ liệu tham chiếu — Implementation Plan

> **For agentic workers:** dùng `superpowers:executing-plans` (CLAUDE.md: không dùng `subagent-driven-development`). Bước ghi bằng `- [ ]`.

**Goal:** Menu bên của site quản trị thu gọn được theo nhóm; một DB dựng chỉ từ migration có đủ năm bảng tham chiếu như production.

**Architecture:**
- `features/admin/domain/admin-nav.ts` (TypeScript thuần) quyết định thứ tự trang và chia trang hiện được thành "khối menu": một mục cấp đầu, hoặc một nhóm có trang.
- `app/admin/admin-frame.tsx` vẽ khối bằng `Sidebar` và `Collapsible` của `components/ui`, giữ trạng thái mở trong component.
- Một migration `seed_*` chép dữ liệu production của năm bảng bằng `insert … on conflict do nothing`.

**Tech Stack:** React 19, TanStack Router, shadcn (Base UI) `sidebar` + `collapsible`, lucide-react, Vitest + Testing Library; PostgreSQL migration + test SQL thuần (`scripts/test-db.sh`); Supabase MCP (chỉ đọc).

**Spec:** [`2026-12-12-admin-nav-and-reference-seed-design.md`](2026-12-12-admin-nav-and-reference-seed-design.md) (chủ dự án duyệt 2026-12-12). Lộ trình: [`2026-12-12-admin-catalogue-roadmap.md`](2026-12-12-admin-catalogue-roadmap.md).

## Global Constraints

- Không làm song song với WBS 26.13 (NV 9 phần A của `2026-12-12-audit-remediation.md`). Trước Task 2: `git fetch origin main && git merge origin/main`, và `git log origin/main --oneline -- apps/web/src/app/admin/admin-frame.tsx` không có commit của 26.13 đang dở trên nhánh khác (hỏi chủ dự án nếu 26.13 đang chạy).
- Sổ đăng ký sửa **trước** code (Task 1 trước Task 2, 3).
- Không comment trong `apps/web/src` (ADR 0010, `pnpm lint` SC49). Chuỗi hiển thị qua `useT()`; dùng lại khoá có sẵn, không thêm chuỗi mới.
- Điều khiển chỉ từ `components/ui` (`sidebar.tsx`, `collapsible.tsx`); làm theo skill `ui` và `docs/architecture/shadcn-rules.md`.
- `domain/` không import React, `components/ui`, `shared/ui`.
- Migration chỉ thêm; tên `<14 số>_seed_<đối tượng>.sql`, dòng đầu là comment nói mục đích. Không đổi schema, publication, `powersync/sync-config.yaml`, `schema.ts`.
- Đọc production **chỉ bằng `SELECT`** qua Supabase MCP (`execute_sql`, project `zrzibcjffwozemjlmdcp`; chủ dự án đồng ý 2026-12-12). Không `apply_migration` lên production trong plan này. Áp lên production là việc riêng, cần chủ dự án đồng ý, theo `docs/runbooks/production.md`.
- Sổ lỗi đã áp:
  - `2026-11-25-nav-rework-routes-not-screenshotted`: đổi khung dùng chung thì đo mọi route admin;
  - `2026-11-25-nav-destinations-missing-from-menus`: đo menu có cuộn ở 1366 × 768 với vai trò nhiều mục nhất.
- e2e đang tắt: không chạy, không viết spec e2e; báo cáo ghi "e2e đang tắt".

## Review Focus

Mỗi dòng dưới đây có test riêng, nằm trong task sở hữu phần code đó.

1. **Đi tới trang thuộc nhóm đang thu gọn** (link ở Tổng quan, nút Back): nhóm đó tự mở, nhóm người dùng đã mở vẫn mở. Test ở Task 3 (`opens the group of a page reached while collapsed`).
2. **Đường dẫn không thuộc trang nào** (`/admin/content`, route lạ): không nhóm nào bị buộc mở, menu vẫn vẽ, không lỗi. Test ở Task 2 (`navBlocks` không phụ thuộc đường dẫn) và Task 3 (`opens no group on a path outside the menu`).
3. **Editor:** nhóm Khảo thí chỉ còn Đề thi thì thành mục cấp đầu; nhóm Học liệu có 4 trang vẫn thu gọn được. Test ở Task 2 và Task 3.
4. **Test SQL cũ chèn ngôn ngữ với id cứng** (`(1,'en')`, `(2,'vi')` với `on conflict (id) do nothing`; `(900,'xx-test')`; `(900,'test-noun')`): sau migration không được vỡ vì trùng `code` hay trùng id. Kiểm ở Task 4 bước 6.
5. **Migration chạy hai lần**, hoặc chạy trên DB đã có dữ liệu (production): không lỗi, không đổi số dòng. Kiểm hình dạng file ở Task 4 bước 5: chỉ có `insert … on conflict do nothing`, không câu lệnh nào khác.

---

### Task 1: Luật và sổ đăng ký

**Files:**
- Modify: `docs/product/features/admin-platform.md` (§3 dòng 31–45)
- Modify: `docs/screens/actions.yaml` (`ACT-A-SHELL-NAV` dòng 2354–2359; thêm mục sau `ACT-A-SHELL-LEARNER`)
- Modify: `docs/screens/screen-states.yaml` (`ST-A-SHELL-EDITOR`, `ST-A-SHELL-PHONE-DRAWER`; thêm `ST-A-SHELL-GROUPS` sau `ST-A-SHELL-PHONE-DRAWER`)
- Regenerate: `docs/_generated/screen-registry.md`, `docs/_generated/qa/`

**Interfaces:** Produces: ID `ACT-A-SHELL-GROUP`, `ST-A-SHELL-GROUPS` (Task 3 nêu trong test và báo cáo).

- [ ] **Bước 1: `admin-platform.md` §3.** Đổi tiêu đề thành "Cấu trúc Admin: 6 nhóm" và thay bảng bằng bảng nhóm → trang của thiết kế §4.1 (cột Nhóm, Trang, Quyền xem: admin/editor như `admin-nav.ts`). Giữ ADM-NAV-01, 02. Thêm sau ADM-NAV-02:

  > **ADM-NAV-03 (menu thu gọn, chủ dự án 2026-12-12).** Nhóm có từ hai trang hiện được với người xem có hàng tiêu đề (icon, tên nhóm) bấm để mở hoặc thu gọn. Nhóm chỉ có một trang hiện được thì trang đó là mục cấp đầu mang icon của nhóm, không có tiêu đề nhóm. Lúc vào site chỉ nhóm của trang đang xem mở; đi tới một trang thuộc nhóm đang thu gọn thì nhóm đó mở, các nhóm khác giữ nguyên. Trạng thái mở không lưu giữa các lần tải trang. Mục trong nhóm không có icon.

- [ ] **Bước 2: `actions.yaml`.**
  - `ACT-A-SHELL-NAV.expected` đổi thành: `Grouped menu: a group with one visible page is a top-level item, every other group collapses and the current page's group is open; the sidebar from md, the bar's drawer on a phone`.
  - Thêm mục:

  ```yaml
  - id: ACT-A-SHELL-GROUP
    screen: SCR-A-SHELL
    action: Expand or collapse a menu group
    expected: The group heading (aria-expanded) shows or hides its pages; reaching a page of a collapsed group opens it
    priority: secondary
    kind: navigation
  ```

- [ ] **Bước 3: `screen-states.yaml`.**
  - `ST-A-SHELL-EDITOR.expected`: `Menu shows the library group (tags, sources, media, stories) and Exams as a top-level item (not the curated decks nor the group templates); other admin URLs redirect to first allowed page`.
  - `ST-A-SHELL-PHONE-DRAWER.expected`: thay `the pages under their groups` bằng `the pages under their collapsible groups (the current page's group open)`.
  - Thêm mục:

  ```yaml
  - id: ST-A-SHELL-GROUPS
    screen: SCR-A-SHELL
    category: interaction
    state: Menu groups
    trigger: Any admin page
    expected: Only the current page's group is open on load; a group heading toggles its pages; a group with one visible page has no heading and shows that page as a top-level item
    verify: unit
  ```

- [ ] **Bước 4: Sinh lại và kiểm.**

  ```bash
  export PYTHONPATH=tools/ui-inventory
  python3 -m ui_inventory registry && python3 -m ui_inventory registry --check   # "up to date"
  python3 -m ui_inventory validate                                              # không thêm lỗi so với trước (chạy một lần trước bước 1 để có số gốc)
  python3 -m ui_inventory routes --site all --check                             # exit 0
  PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report
  ```

- [ ] **Bước 5: Commit** `docs(admin): luật menu thu gọn ADM-NAV-03 và sổ đăng ký khung admin`, gồm YAML và bản sinh.

### Task 2: Thứ tự trang và khối menu (domain)

**Files:**
- Modify: `apps/web/src/features/admin/domain/admin-nav.ts`
- Modify: `apps/web/src/features/admin/index.ts` (export thêm)
- Test: `apps/web/src/features/admin/domain/admin-nav.test.ts`

**Interfaces:**
- Consumes: `AdminNavPage`, `AdminNavGroup`, `visibleNavPages` (có sẵn).
- Produces (export qua `@/features/admin`):

  ```ts
  export type AdminNavBlock =
    | { kind: 'page'; group: AdminNavGroup; page: AdminNavPage }
    | { kind: 'group'; group: AdminNavGroup; pages: AdminNavPage[] }
  export function navBlocks(pages: readonly AdminNavPage[]): AdminNavBlock[]
  ```

- [ ] **Bước 1: Sửa test cho thứ tự mới và viết test `navBlocks` (đỏ).**
  - `ALL` thành `['dashboard', 'users', 'roles', 'organizations', 'support', 'curated', 'tags', 'sources', 'media', 'stories', 'storyComments', 'exams', 'templates', 'premium', 'settings', 'logs', 'audit']`.
  - Thêm `describe('navBlocks')`:
    - `it('makes one-page groups top-level items and keeps the others as groups, in menu order, for an admin')`: `navBlocks(visibleNavPages(['admin'])).map(b => b.kind === 'page' ? \`page:${b.page.id}\` : \`group:${b.group}:${b.pages.map(p => p.id).join(',')}\`)` bằng `['page:dashboard', 'group:people:users,roles,organizations,support', 'group:library:curated,tags,sources,media,stories,storyComments', 'group:exams:exams,templates', 'page:premium', 'group:system:settings,logs,audit']`;
    - `it('turns the editor’s exams group into a top-level item')`: với `['editor']` bằng `['group:library:tags,sources,media,stories', 'page:exams']`;
    - `it('returns no block for no page')`: `navBlocks([])` bằng `[]`.

- [ ] **Bước 2:** `pnpm --filter @memox/web exec vitest run src/features/admin/domain/admin-nav.test.ts`. Mong đợi: FAIL (thứ tự cũ; `navBlocks` chưa có).

- [ ] **Bước 3: Code.**
  - Trong `ADMIN_NAV_PAGES`, chuyển mục `support` xuống sau `organizations`.
  - Thêm `navBlocks(pages)`: giữ thứ tự xuất hiện của nhóm trong `pages`; nhóm có đúng một trang thì là `{ kind: 'page' }`.
  - Export `navBlocks`, `type AdminNavBlock` ở `index.ts`.

- [ ] **Bước 4:** chạy lại lệnh bước 2. Mong đợi: PASS (cả các test `pageOfPath` cũ).

- [ ] **Bước 5:** `pnpm --filter @memox/web run typecheck && pnpm --filter @memox/web run lint`. Mong đợi: không lỗi.

- [ ] **Bước 6: Commit** `feat(admin): chia menu thành khối, nhóm một trang thành mục cấp đầu`.

### Task 3: Menu thu gọn trong `AdminFrame`

**Files:**
- Modify: `apps/web/src/app/admin/admin-frame.tsx`
- Test: `apps/web/src/app/admin/admin-frame.test.tsx`

**Interfaces:**
- Consumes: `navBlocks`, `AdminNavBlock`, `pageOfPath`, `SITE_HOME` từ `@/features/admin`.
- Produces: không gì mới; `AdminFrame({ pages, children })` giữ nguyên chữ ký.

- [ ] **Bước 1: Test đỏ.**
  - Đổi `openAt(path, staticData?, Page?, roles = ['admin'])`: truyền `visibleNavPages(roles)` và **trả về `router`**.
  - Thêm `describe('AdminFrame menu groups (ST-A-SHELL-GROUPS, ACT-A-SHELL-GROUP)')`, nhãn tiếng Việt như `renderWithIntl` cho ra:
    - `opens only the current page’s group`: ở `/admin/users`, nút `Người dùng và tổ chức` có `aria-expanded="true"`, nút `Học liệu` có `aria-expanded="false"`, không có link `Bộ thẻ mẫu`;
    - `shows one-page groups as top-level links without a heading`: có link `Tổng quan` và `Gói Premium`, không có nút `Tổng quan` hay `Kinh doanh`;
    - `toggles a group from its heading`: bấm `Học liệu` thì có link `Bộ thẻ mẫu`; bấm `Người dùng và tổ chức` thì không còn link `Vai trò và quyền`;
    - `opens the group of a page reached while collapsed`: ở `/admin/users`, bấm mở `Hệ thống`, rồi `router.navigate({ to: '/admin/content/tags' })` (route trang con tạo cho path đó). Sau đó `Học liệu` mở, `Hệ thống` vẫn mở, link `Phân loại` có thuộc tính `data-active` (`SidebarMenuButton` đặt `data-active` khi `isActive`, `sidebar.tsx:525`);
    - `opens no group on a path outside the menu`: ở `/admin/nope`, mọi nút nhóm `aria-expanded="false"`;
    - `gives an editor Exams as a top-level item`: roles `['editor']` ở `/admin/content/tags`, có link `Đề thi`, không có nút `Khảo thí`.

  Ghi chú cho test thứ tư: `openAt` chỉ tạo một route trang, nên cần thêm route thứ hai cho path đích, hoặc cho `openAt` nhận danh sách path.

- [ ] **Bước 2:** `pnpm --filter @memox/web exec vitest run src/app/admin/admin-frame.test.tsx`. Mong đợi: FAIL ở các test mới; ba test thanh tiêu đề cũ vẫn PASS.

- [ ] **Bước 3: Code `admin-frame.tsx`.**
  - Thêm `GROUP_ICON: Readonly<Record<AdminNavGroup, LucideIcon>>` = `overview: LayoutDashboardIcon`, `people: UsersIcon`, `library: BookOpenIcon`, `exams: ClipboardListIcon`, `billing: CoinsIcon`, `system: SettingsIcon`. Icon có `aria-hidden="true"`.
  - Bỏ `groupsOf` và luật "ẩn tiêu đề khi tên nhóm trùng tên trang"; vẽ theo `navBlocks(pages)`:
    - khối `page`: `SidebarMenuItem` với icon nhóm và tên trang;
    - khối `group`: `Collapsible` bọc `SidebarGroup`; tiêu đề là `CollapsibleTrigger` (icon, tên nhóm, mũi tên xoay theo trạng thái); `CollapsibleContent` chứa `SidebarMenu` các trang, không icon.
  - **Trạng thái:** `open: ReadonlySet<AdminNavGroup>`, khởi tạo bằng nhóm của `pageOfPath(pathname)`. Khi `pathname` đổi sang trang thuộc nhóm chưa mở thì thêm nhóm đó; theo mẫu "lưu giá trị trước" trong lúc render, không dùng `useEffect` (skill `vercel-react-best-practices`).
  - Tên đọc của tiêu đề: tên nhóm là chữ của nút. Chỉ thêm `admin.nav.toggleGroup` nếu axe đòi.

- [ ] **Bước 4:** chạy lại lệnh bước 2. Mong đợi: PASS hết.

- [ ] **Bước 5:** `pnpm --filter @memox/web run typecheck && pnpm --filter @memox/web run lint` và `pnpm --filter @memox/web exec vitest run src/app/admin src/features/admin`. Mong đợi: không lỗi.

- [ ] **Bước 6: Đo mọi route admin** (sổ lỗi `2026-11-25-nav-rework-routes-not-screenshotted`).
  - Chạy nền `pnpm check:serve`, rồi:

  ```bash
  export PYTHONPATH=tools/ui-inventory
  mkdir -p .verify-screen && python3 -m ui_inventory routes --site admin > .verify-screen/admin.txt
  pnpm verify:screen --routes-file .verify-screen/admin.txt --final yes
  ```

  - Mong đợi: `SITE SUMMARY` mọi route `clean`.
  - Route đỏ: so với `main` cùng lệnh. Lỗi do P1 thì sửa; lỗi có sẵn trên `main` thì ghi vào báo cáo, không sửa trong P1.
  - Mở xem ảnh 360 và 1440 (sáng, tối) của `/admin` và `/admin/users`.
  - Thêm `pnpm verify:screen --route /admin/users --signed-in yes --admin yes --rpc admin --click "Mở menu quản trị"` để chụp sheet trên điện thoại.

- [ ] **Bước 7: Đo cuộn menu ở 1366 × 768** (sổ lỗi `2026-11-25-nav-destinations-missing-from-menus`).
  - Viết script Playwright ngắn trong scratchpad. Đăng nhập như `scripts/verify-screen.mjs`: dùng export `fakeSession(Date.now(), true)`, và chặn RPC `fc_accounts_list_my_roles` trả `['admin']` cùng `RPC_FIXTURES.admin`.
  - Mở `http://localhost:4173/admin/content/decks` (nhóm lớn nhất, 6 trang).
  - Đo `[data-slot="sidebar-content"]`: in `scrollHeight` và `clientHeight`.
  - Mong đợi: `scrollHeight <= clientHeight` khi chỉ nhóm hiện tại mở. In thêm số đo khi mở cả 5 nhóm, để ghi vào báo cáo; con số này không phải điều kiện đạt.

- [ ] **Bước 8: Commit** `feat(admin): menu bên thu gọn theo nhóm, icon nhóm (ADM-NAV-03)`.

### Task 4: Migration seed năm bảng tham chiếu

**Files:**
- Create: `supabase/migrations/<timestamp>_seed_reference_catalogues.sql`. `<timestamp>` 14 số, lớn hơn file mới nhất lúc làm (ngày 2026-12-12 là `20261212120100`).
- Create: `supabase/tests/sql/reference-catalogues.test.sql`
- Modify: `supabase/seed.sql`, `docs/runbooks/powersync-setup.md:25`
- Modify (chỉ khi bước 6 đỏ): các test SQL ở Review Focus 4 và `scripts/test-db.sh:103-105`

**Interfaces:** Produces: DB chỉ từ migration có các mã mà code dùng:
- `study_games.code` ∈ {`review`, `match`, `guess`, `recall`, `fill`};
- 11 mã `parts_of_speech` và 9 mã `genders` có chuỗi `card.partOfSpeech.*` / `card.gender.*` (`verb`, `noun`, `adjective`, `adverb`, `pronoun`, `preposition`, `conjunction`, `interjection`, `article`, `prefix`, `suffix`; `masculine`, `feminine`, `neuter`, `plural`, `common`, `masculine_plural`, `feminine_plural`, `neuter_plural`, `common_plural`).

- [ ] **Bước 1: Đọc production (chỉ `SELECT`).** Qua Supabase MCP `execute_sql`, project `zrzibcjffwozemjlmdcp`:

  ```sql
  select * from public.languages order by id;
  select * from public.genders order by id;
  select l.code as language_code, g.code as gender_code from public.language_genders lg
    join public.languages l on l.id = lg.language_id join public.genders g on g.id = lg.gender_id order by 1, 2;
  select * from public.parts_of_speech order by id;
  select * from public.study_games order by id;
  ```

  - Lưu kết quả vào scratchpad (không commit).
  - So với `seed.sql`, ghi bảng lệch (id, mã, cột) vào báo cáo.
  - **Dừng phần seed và báo chủ dự án** nếu production thiếu một trong 5 mã trò chơi, hoặc một mã từ loại hay giống ở Interfaces. Code đang dựa vào các mã đó, và việc sửa thuộc P3.

- [ ] **Bước 2: Viết `reference-catalogues.test.sql` (đỏ trên DB chỉ từ migration).**
  - Dạng của `content-taxonomy.test.sql`: `begin;`, khối `do $$ … $$`, `raise exception` khi sai, `rollback;`, `select 'reference-catalogues: ok' as result;`.
  - Kiểm:
    - số dòng từng bảng **bằng đúng số dòng production** ở bước 1;
    - mọi mã ở Interfaces có mặt;
    - `language_genders` của mã ngôn ngữ `ar` đúng tập giống production.
  - Chạy lại migration hai lần thì không thử được trong runner: test chạy trên bản sao DB đã áp migration, và không đọc được file. Điều kiện này kiểm bằng hình dạng file ở bước 5 (Review Focus 5).

- [ ] **Bước 3:** `pnpm test:db`. Mong đợi: FAIL ở `reference-catalogues`.

- [ ] **Bước 4: Viết migration.**
  - Dòng 1: `-- Seeds the reference catalogues (languages, genders, language_genders, parts_of_speech, study_games) with the production rows, so a database built from migrations alone matches production; existing rows are kept.`
  - Mỗi bảng một `insert into public.<bảng> (<mọi cột>) values … on conflict do nothing;`, đúng id và giá trị production.
  - `language_genders`: `insert into public.language_genders (language_id, gender_id) select l.id, g.id from (values ('ar','masculine'), …) as v(language_code, gender_code) join public.languages l on l.code = v.language_code join public.genders g on g.code = v.gender_code on conflict do nothing;`, với các cặp lấy từ bước 1.
  - Không có `drop` hay `alter`, nên không cần ghi kế hoạch rollback.

- [ ] **Bước 5:** `pnpm test:db`. Mong đợi: `reference-catalogues: ok`.
  - Kiểm hình dạng file (Review Focus 5): `rg -c "^insert into" <file>` bằng `rg -c "on conflict do nothing;" <file>` (đều là 5), và `rg -in "^(update|delete|alter|drop|create)" <file>` không ra dòng nào.
  - Trên production, migration không chèn gì vì mọi dòng đã có.

- [ ] **Bước 6: Test cũ** (Review Focus 4). Trong cùng lượt `pnpm test:db`, mọi test khác phải qua.
  - Test chèn `(1,'en')` / `(2,'vi')` đỏ vì trùng `code` (production dùng id khác): đổi `on conflict (id) do nothing` thành `on conflict do nothing` ở file đó và ở `scripts/test-db.sh:105`.
  - Test chèn id `900`–`902` đỏ: chọn id ngoài dải production.
  - Ghi từng file đã sửa vào báo cáo.

- [ ] **Bước 7: Một nguồn dữ liệu.**
  - Xoá khỏi `supabase/seed.sql` các khối đã nằm trong migration.
  - Dòng chỉ có trong `seed.sql` mà production không có: giữ lại khối đó và sửa lời đầu file ("dev-only rows that production does not have"); nếu không còn khối nào thì xoá cả file và kiểm `supabase/config.toml` (`[db.seed]`) không trỏ tới file mất.
  - `powersync-setup.md:25` đổi thành: dữ liệu tham chiếu đến từ migration `…_seed_reference_catalogues.sql` (chép production 2026-12-12); từ P3 admin quản lý ở trang Danh mục.

- [ ] **Bước 8:** `node scripts/check-structure.mjs` (tên migration M1, M2) và `pnpm test:db`. Mong đợi: OK.

- [ ] **Bước 9: Commit** `feat(db): migration seed năm bảng tham chiếu theo production`.

### Task 5: Trước merge

**Files:** Modify: `docs/plans/admin-wbs.md`, `docs/plans/wbs.md` (nếu skill `wbs-update` đòi). Sổ lỗi nếu có lỗi bắt được trong lúc làm.

- [ ] **Bước 1:** `git fetch origin main && git merge origin/main`. Xung đột ở `admin-frame.tsx` thì giữ cả hai ý và chạy lại Task 3 bước 4–7.
- [ ] **Bước 2: `pnpm gate`.** Diff đụng `apps/web/`, `supabase/migrations`, `supabase/tests`, `docs/screens/*.yaml`, nên chạy vùng web, db, tools:ui-inventory. Mong đợi: mọi bước qua. Hỏng thì sửa, rồi chạy lại riêng bước hỏng.
- [ ] **Bước 3: WBS.** Theo skill `wbs-update`, thêm vào `admin-wbs.md` một mục cho lộ trình 2026-12-12 (P1–P5, trỏ tới lộ trình). P1 là `✅` nếu Task 1–4 và gate đều qua; nếu phần seed bị dừng ở Task 4 bước 1 thì là `🔶` kèm lý do.
- [ ] **Bước 4: Sổ lỗi.** Mỗi lỗi bắt được trong lúc làm (test đỏ ngoài dự tính, gate đỏ) ghi một mục: `new`, `check --generated`, `generate`.
- [ ] **Bước 5: Commit, push** nhánh làm việc.
- [ ] **Bước 6: Báo cáo**, gồm:
  - loại diff;
  - lệnh đã chạy với kết quả thật;
  - ID sổ đăng ký đã sửa (`ACT-A-SHELL-NAV`, `ACT-A-SHELL-GROUP`, `ST-A-SHELL-EDITOR`, `ST-A-SHELL-PHONE-DRAWER`, `ST-A-SHELL-GROUPS`);
  - sổ lỗi đã áp (Global Constraints);
  - bảng lệch production và `seed.sql`;
  - số đo cuộn menu;
  - "e2e đang tắt";
  - "chưa áp migration lên production", và hỏi chủ dự án có áp không.

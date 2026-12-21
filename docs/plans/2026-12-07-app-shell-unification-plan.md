# App shell thống nhất: kế hoạch triển khai

> Thực thi bằng `superpowers:executing-plans` trong phiên (không subagent: luật repo). Bước dùng checkbox.

**Mục tiêu:** cả site học và site quản trị render trong một `AppShell` qua một `AppFrame`; admin điện thoại dùng drawer `MobileNav` của Astryx; lề trang do khung đặt bằng `contentPadding`.
**Kiến trúc:** `AppFrame` chọn khổ một lần (`useFormFactor('shell')`), dựng `<AppShell>` với `sideNav`/`topNav`; client điện thoại truyền `mobileNav={false}` và vẽ `TabBar`; `AdminShell` chỉ đổi dữ liệu rồi gọi `AppFrame` ở mọi khổ.
**Công nghệ:** React 19, Astryx 0.7.17 (`AppShell`, `SideNav`, `TopNav`, `MobileNav`), Vitest, `verify:screen`.
**Đặc tả:** [`2026-12-07-app-shell-unification-design.md`](2026-12-07-app-shell-unification-design.md) (được duyệt 2026-12-07, kèm D1: chấp nhận skip link của `AppShell`).

## Ràng buộc chung

- Bố cục chỉ dùng component/prop Astryx; chụp/đo chỉ ở 360 và 1440 px; E2E đang tắt.
- Thanh tab 5 mục và hàng thương hiệu chỉ ở Trang chủ điện thoại giữ nguyên; `immersive` và `focusFrame` giữ hành vi.
- Cuộn: điện thoại cuộn theo cửa sổ như hôm nay (`height="auto"`), desktop như hôm nay (`fill`, cuộn trong `main`).
- Lề: 16 px điện thoại (`contentPadding={4}`), 32 px desktop (`contentPadding={8}`); màn không tự đệm gốc.
- `#main-content` là đích của CSS (`behaviour.css` `:has([data-fill-page])`) và của test: giữ id này trên phần tử `main` thật.

## Điều chưa chắc (Nhiệm vụ 1 phải trả lời bằng số đo, không bằng giả định)

1. `AppShell` có đặt `id="main-content"` không, hay phải truyền cách khác.
2. Với `height="auto"`, `TabBar` sticky cuối `main` có dính đáy khi cuộn không.
3. Drawer admin có mang `header` và `footer` của `SideNav` không.
4. Breakpoint `md` của theme `studybloom` có đúng 768 px không.
5. Cạnh `TopNav` có thẳng cạnh nội dung (1440) sau khi bỏ wrapper tay không.

## Review Focus (đầu vào dễ vỡ, mỗi dòng có test ở nhiệm vụ nêu)

- Admin điện thoại: Esc đóng drawer và trả focus về nút ☰ (NV 2).
- Client điện thoại: không có nút ☰, chỉ một `nav` chính (NV 2).
- Màn `immersive` điện thoại: không thanh tab, không thanh trên (NV 2).
- Desktop `focusFrame`: không sidebar/thanh trên, vẫn một `main` (NV 2, test cũ giữ).
- Tài khoản không có email (không `account`): khung vẫn dựng (NV 2).

---

### Nhiệm vụ 1: Thăm dò bằng số đo (không commit mã thử)

**Files:** script ngoài repo `/tmp/claude-0/s/989608692977/scratchpad/probe-shell.mjs`; không sửa mã sản phẩm.

- [ ] **Bước 1:** đọc mã nguồn của `AppShell` (`node_modules/@astryxdesign/core`) trả lời câu 1, 3, 4 (id của `main`, nội dung drawer, `widthBreakpoints.md` của theme `studybloom`).
- [ ] **Bước 2:** sửa tạm `app-frame.tsx` trên nhánh làm việc (không commit) để dựng `AppShell` cho khổ điện thoại, build e2e, đo bằng Playwright ở 360: vị trí `TabBar` sau khi cuộn (câu 2), cạnh `TopNav` ở 1440 (câu 5).
- [ ] **Bước 3:** ghi kết quả vào phần "Kết quả thăm dò" cuối file này, sửa các giả định sai trước khi sang NV 2.

### Nhiệm vụ 2: Khung thống nhất (TDD)

**Files:** sửa `apps/web/src/shared/ui/app/app-frame.tsx`; sửa `app-frame.test.tsx`, `app-frame.contract.test.ts`.

**Interfaces:**
- Consumes: `AppNavItem`, `AppNavSection`, `TabBar`, `useFormFactor('shell')`.
- Produces: `AppFrame(props: AppFrameProps)` với props **không đổi** (`tabs`, `sections`, `items`, `title`, `trail`, `siteSwitch`, `account`, `headerAction`, `phoneHeaderEnd`, `hasPhoneHeader`, `immersive`, `focusFrame`); quy tắc mới: điện thoại có thanh tab khi `tabs ?? items(không desktopOnly)` khác rỗng, ngược lại dùng drawer.

- [ ] **Bước 1:** viết các test đỏ trong `app-frame.test.tsx`: `admin phone (no tabs) has a menu toggle that opens the groups and Escape returns focus to it`; `client phone (tabs) has the tab bar and no menu toggle`; `immersive phone renders neither tab bar nor top bar`; giữ test desktop/focusFrame hiện có. Sửa `app-frame.contract.test.ts`: hai phép khẳng định `paddingInline` thành `contentPadding={…}` trên `<AppShell`; phép cấm màn tự đệm giữ nguyên.
- [ ] **Bước 2:** chạy `pnpm --filter @memox/web exec vitest run src/shared/ui/app` → test mới đỏ.
- [ ] **Bước 3:** viết lại `AppFrame` thành một `<AppShell variant="section" height={desktop ? 'fill' : 'auto'} contentPadding={desktop ? 8 : 4} …>`; `Phone` và `Desktop` cũ trở thành hai hàm nhỏ dựng slot (`sideNav`, `topNav`) chứ không còn hai khung. Giữ `focusFrame` desktop trả `main` trần. Cột trang `VStack maxWidth={1280}` căn giữa trong `children`. Client điện thoại: `mobileNav={false}`, `TabBar` cuối `children`.
- [ ] **Bước 4:** chạy lại test của thư mục → xanh; `pnpm --filter @memox/web run typecheck` và `run lint` → qua.
- [ ] **Bước 5:** commit `feat(shell): one AppShell for the learner and admin sites`.

### Nhiệm vụ 3: Thu nhỏ `AdminShell`

**Files:** sửa `apps/web/src/features/admin/ui/admin-shell.tsx`; test admin liên quan (`rg -l AdminShell apps/web/src --glob '*.test.*'`).

**Interfaces:** `AdminShell(props: AdminShellProps)` giữ nguyên props; trong thân: `groupsOf`, `itemOf`, gọi `AppFrame` ở **mọi** khổ (không `Phone`, `PhoneMenu`, `Dialog`).

- [ ] **Bước 1:** sửa test của admin cho hành vi điện thoại mới (menu qua drawer của khung), chạy → đỏ.
- [ ] **Bước 2:** xoá `Phone`, `PhoneMenu`, import `Dialog/Layout/DialogHeader/Divider/Bars3Icon/ArrowLeftIcon` không còn dùng; `immersive` chuyển xuống `AppFrame`; mục "về site học" và tài khoản vào `siteSwitch`/`account` để drawer mang theo (nếu Thăm dò câu 3 cho thấy drawer không mang `header`/`footer` thì dùng `mobileNav={{ content }}`).
- [ ] **Bước 3:** test admin xanh, typecheck, lint; commit `refactor(admin): AdminShell hands the phone to the shared frame`.

### Nhiệm vụ 4: Sổ màn hình, tài liệu

**Files:** `docs/screens/screens.yaml`, `screen-states.yaml`, `actions.yaml` (SCR-C-SHELL, SCR-A-SHELL: state drawer admin điện thoại, hành động mở/đóng), `docs/_generated/screen-registry.md`, `docs/architecture/design-system.md` (mục Shell và Mobile).

- [ ] **Bước 1:** sửa YAML; `export PYTHONPATH=tools/ui-inventory && python3 -m ui_inventory registry`, `registry --check` ("up to date"), `validate` (không thêm lỗi so với nền 41).
- [ ] **Bước 2:** cập nhật design-system.md theo khung mới (một `AppShell`, `contentPadding`, drawer admin); commit `docs(shell): register the unified shell`.

### Nhiệm vụ 5: Kiểm chứng bằng ảnh và số đo

- [ ] **Bước 1:** `node scripts/e2e-build.mjs`; `vite preview --outDir dist-e2e --port 4173`.
- [ ] **Bước 2:** `verify:screen` 15 route client (`/study,/decks,/stats,/stats/streak,/search,/exams,/exams/history,/settings,/menu,/import,/notifications,/stories,/curated,/help,/help/chat`) + 3 admin (`/admin,/admin/stories,/admin/exams` với `--admin yes`), 360 và 1440 sáng; so với bảng nền: không tràn ngang mới (nền: chỉ `/decks` 360), axe không tăng (nền: `/stats` 1, `/stats/streak` 2, `/help/chat` 1).
- [ ] **Bước 3:** mở ảnh Trang chủ, Thi thử, `/admin/stories` ở 360 và 1440; đo lề bằng điểm ảnh: 16 px (360), 32 px (1440), `TopNav` thẳng cạnh nội dung; script Playwright: ở 360 admin mở ☰ thấy 16 trang và công tắc site, Esc trả focus.
- [ ] **Bước 4:** `unslop` scan `apps/web/src/shared/ui/app` và `features/admin/ui`: 0 kết quả.

### Nhiệm vụ 6: Cổng trước merge

- [ ] **Bước 1:** `pnpm gate` một lần (diff `apps/web` + docs); lỗi thì sửa rồi chạy lại riêng phần hỏng. Gate từng bị kill do bộ nhớ; nếu lại bị kill thì `--jobs 1` và báo rõ.
- [ ] **Bước 2:** ghi sổ lỗi nếu bắt được lỗi trong lúc làm (`defect_log new`, `check --generated`, `generate`); đẩy nhánh; báo cáo ghi diff thuộc loại nào, bước đã chạy, bước chưa chạy.

## Kết quả thăm dò

Đọc mã `@astryxdesign/core` 0.7.17 (`AppShell.js`, `useAppShellMainId.js`), 2026-12-07:

1. `main` mang `role="main"` và `id="astryx-app-shell-main"` (shell ngoài cùng đầu tiên), **không** nhận id tuỳ ý. Ruling: bỏ `id="main-content"` ở khung, đổi selector `behaviour.css` từ `#main-content` sang `[role='main']`; test đổi sang khẳng định đúng một `main`.
2. `breakpoint` mặc định `md` = 768 px (`DEFAULT_WIDTH_BREAKPOINTS`); nhỏ hơn thì sideNav không vẽ inline (`showSideNavInline = hasSideNav && !isBelowBreakpoint`). Với `mobileNav={false}` không có drawer và không có nút ☰, đúng cho client điện thoại.
3. Drawer (khi mobileNav mặc định, có `topNav`): `TopNav` dựng thanh điện thoại + nút ☰, drawer mang `sideNav` (`SideNavRenderContext = drawer-content`), nên header/footer của SideNav đi theo drawer.
4. `contentPadding` đệm vào chính phần tử `main`; `height="auto"` làm `main` không cuộn riêng (cửa sổ cuộn), thanh trên dính (`headerSticky`).
5. Còn phải đo trên trình duyệt (NV 5): TabBar cuối `children` dính đáy ở 360, `:has(> [role='main'] [data-fill-page])` trên `/help/chat`, cạnh TopNav so với cột nội dung ở 1440.

### Rulings và kết quả thực thi (2026-12-07)

- Id: `main` của AppShell giữ id `astryx-app-shell-main`; cột trang bên trong giữ `id="main-content"` nên CSS `data-fill-page` và guard không đổi.
- `contentPadding` chỉ dùng cho điện thoại có tab (16 px). Desktop giữ `paddingInline` trên cột trang: `contentPadding` đệm cả bốn cạnh và đẩy `TopNav` xuống 32 px; `TopNav` nằm trong cột trang (không ở slot `topNav`) để thanh trên cùng nằm cạnh sidebar như thiết kế đã duyệt.
- `TabBar` nằm ngoài `AppShell` (anh em trong `VStack minHeight=100dvh`): `contentPadding` sẽ thụt nó 16 px hai bên.
- Admin điện thoại: bỏ slot `topNav` (nó làm drawer mất hàng thương hiệu và công tắc site); thanh của `AppShell` kiểu `topbar` vẽ sideNav (thương hiệu + công tắc site + nút ☰), drawer mang cả sideNav.
- Chuỗi `admin.shell.openMenu` và `admin.nav.learner` bỏ (nút ☰ và công tắc site do Astryx vẽ).
- Đo (360/1440 sáng): 15 route học và 3 route admin không tràn ngang, axe y hệt nền (`/stats` 1, `/stats/streak` 2, `/help/chat` 1), "25 glyph hệ thống" là của máy (trang `/login` ngoài khung cũng 25). `/help/chat` 360: ô soạn tin y hệt khung cũ. Drawer admin 360: 16 trang, công tắc site, tài khoản; Esc đóng và trả focus về nút ☰.
- Còn lệch: ranh giới 48rem của app so với 768px của Astryx khi cỡ chữ gốc khác 16 px.

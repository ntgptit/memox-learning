# Thiết kế: app shell thống nhất giữa site học và site quản trị (Astryx)

Ngày: 2026-12-07. Phạm vi: **Application Shell** (`SCR-C-SHELL`, `SCR-A-SHELL`). Mode: **C, Existing Evolution** (nhận diện, theme, sổ điều hướng giữ nguyên). Trạng thái: **chờ chủ dự án duyệt**; chưa có dòng code nào.

Nhãn nguồn: **[Astryx]** hướng dẫn chính thức (CLI bản 0.7.17) · **[Dự án]** quyết định của chủ dự án · **[Gợi ý]** đề xuất của mình, chủ dự án sửa được.

## 1. Mục đích

Hai site dùng một khung duy nhất dựng từ `AppShell` của Astryx, thay vì hai khung điện thoại khác nhau và một lớp tự vẽ đè lên Astryx.

Hiện trạng (đã đọc mã và chụp ở 360/1440 px):

| | Site học | Site quản trị |
|---|---|---|
| Desktop | `AppFrame` → `AppShell` + `SideNav` + `TopNav` | `AdminShell` → **cùng `AppFrame`** |
| Điện thoại | `Phone` riêng: header thương hiệu ở Trang chủ, `TabBar` 5 mục tự vẽ | `Phone` riêng trong `admin-shell.tsx`: nút ☰, **hộp thoại** `Dialog` tự dựng menu, lề tự đặt |
| Lề trang | đặt tay bằng `VStack padding…` trong khung (bản sửa 2026-12-07, `f5ffb5ec`) | `paddingInline={4}` riêng ở khung điện thoại |

Lý do mã tự vẽ: ghi chú cũ "Astryx không có drawer / điều hướng dưới". Với Astryx 0.7.17 điều đó chỉ còn đúng cho điều hướng dưới: **[Astryx]** `AppShell` có `contentPadding`, `topNav`, `sideNav`, `mobileNav`; dưới breakpoint nó tự chuyển `sideNav` vào drawer `MobileNav` và `topNav` thành thanh gọn có nút mở.

## 2. Mục tiêu, không-mục-tiêu, điều phải tránh

**Mục tiêu**
- Mọi trang của cả hai site render trong **một** `AppShell`, qua **một** component khung (`AppFrame`).
- Cùng một mô hình dữ liệu điều hướng (`AppNavSection[]`) cho `SideNav` (desktop) và drawer (điện thoại).
- Admin điện thoại dùng drawer `MobileNav` của Astryx; bỏ `Dialog`/`PhoneMenu` tự viết.
- Lề trang do khung đặt một lần bằng `contentPadding`, không bằng padding tay.

**Không-mục-tiêu**
- Không đổi theme, token, màu, phông, sổ điều hướng (`nav-registry.ts`, `admin-nav.ts`), route, nội dung màn.
- Không đổi khung đăng nhập (`auth-page`), 404, khung `focusFrame` của làm bài thi trên desktop.
- Không sửa lỗi tràn ngang của `/decks` ở 360 px (lỗi riêng, có từ trước).

**Điều phải tránh**
- Hai nguồn lề (khung và màn) cùng đặt: đã gây lỗi `2026-12-07-app-frame-lost-page-gutter`.
- Hai hệ điều hướng chồng nhau trên điện thoại client (drawer cộng thanh tab).
- Mất bất kỳ trang admin nào ở 360 px, hay mất thanh tab của client.

## 3. Ràng buộc kế thừa (`INHERITED`, không hỏi lại)

- **[Dự án]** Thanh tab điện thoại 5 mục cho mọi vai trò (chủ dự án 2026-11-25). Astryx không có thanh tab dưới, nên `TabBar` tự vẽ **giữ nguyên**.
- **[Dự án]** Hàng thương hiệu (logo, chuông, tài khoản) chỉ ở Trang chủ điện thoại; trang khác bắt đầu bằng tiêu đề của chính nó (2026-11-28).
- **[Dự án]** Màn học (`immersive`) chiếm cả màn hình điện thoại, không thanh tab; làm bài thi desktop (`focusFrame`) ẩn sidebar và thanh trên.
- **[Dự án]** Kiểm quyền admin ở một chỗ (`admin-layout.tsx`); quyền thật do RLS. Công tắc site học/admin ở hàng thương hiệu của sidebar.
- **[Dự án]** Bố cục chỉ dùng component và prop Astryx, không CSS tuỳ biến; chụp/đo chỉ ở 360 và 1440 px.
- **[Dự án]** E2E đang tắt: kiểm bằng `verify:screen`, unit và script đo.
- **[Astryx]** `AppShell` là khung ngoài cùng, không lồng; nó tự render skip link và `<main>`; không thêm cái thứ hai.

## 4. Các hướng đã cân nhắc

| | Mô tả | Đánh đổi |
|---|---|---|
| **1. Một `AppShell`, một cây nav** (chọn, chủ dự án 2026-12-07) | Desktop `SideNav`; điện thoại admin dùng drawer tự sinh; điện thoại client giữ `TabBar` | Thống nhất cấu trúc và dữ liệu, bỏ mã tự vẽ của admin; client và admin vẫn khác nhau ở *kiểu* điều hướng điện thoại (có chủ ý: admin có 16 trang, không nhét vào 5 tab) |
| 2. Bỏ thanh tab, client cũng chỉ dùng drawer | Giống hệt nhau | Trái quyết định 2026-11-25, mất lối vào nhanh |
| 3. Chỉ dọn lề và thanh trên | Giữ hai khung điện thoại | Không đạt mục tiêu "thống nhất" |

## 5. Thiết kế

### 5.1 Cấu trúc

```
AppFrame (một component, chọn khổ một lần bằng useFormFactor('shell'))
└─ AppShell  variant="section"  contentPadding={8 | 4}
   ├─ sideNav  = SideNav(sections, header = thương hiệu + công tắc site, footer = tài khoản)   // desktop; admin điện thoại: Astryx chuyển vào drawer
   ├─ topNav   = TopNav(trail/title, headerAction)                                              // desktop; admin điện thoại: thanh gọn + nút ☰ tự sinh
   ├─ mobileNav= client điện thoại: false (thanh tab đã là điều hướng) · admin điện thoại: mặc định
   └─ children = cột trang (maxWidth 1280) [+ TabBar ở client điện thoại]
```

`AdminShell` thu thành bộ chuyển dữ liệu: `AdminNavLink[]` → `AppNavSection[]` → `AppFrame`. Xoá `Phone`, `PhoneMenu`, `Dialog` trong `admin-shell.tsx`.

### 5.2 Hợp đồng responsive

| Vùng | 360 px (dưới `md` = 48rem) | 1440 px (từ `md`) |
|---|---|---|
| Điều hướng chính | client: `TabBar` 5 mục; admin: ☰ mở drawer `MobileNav` | `SideNav` 288 px, gập được |
| Thanh trên | client: không (chỉ hàng thương hiệu ở Trang chủ); admin: thanh gọn có ☰ và tên trang | `TopNav`: breadcrumb trái, chuông/tìm kiếm phải (client) |
| Lề trang | `contentPadding={4}` (16 px) | `contentPadding={8}` (32 px) |
| Cột nội dung | toàn bề rộng | tối đa 1280 px, căn giữa |
| Màn học (`immersive`) | không thanh tab, không thanh trên | như thường; `focusFrame` bỏ cả sidebar |

### 5.3 Điều phải xác minh bằng thử nghiệm ngắn trên trình duyệt thật (đầu kế hoạch, trước khi viết thật)

1. `TabBar` đặt thế nào với `AppShell`: `height="auto"` + `position: sticky` cuối `<main>`, hay `fill` + vùng cuộn riêng. Chọn cái giữ thanh tab dính đáy khi cuộn, đúng ở trạng thái bàn phím mở (`interactive-widget=resizes-content`).
2. Drawer của admin điện thoại có mang theo `header` (công tắc site) và `footer` (tài khoản) của `SideNav` hay không; nếu không thì dùng `mobileNav={{ content }}`.
3. Breakpoint `md` của Astryx theo theme `studybloom` có đúng 768 px = `DESKTOP_QUERY` (48rem) không; lệch thì chỉnh `mobileNav.breakpoint` hoặc `defaultIsMobile`, không để hai breakpoint khác nhau.
4. `contentPadding` cộng với `TopNav` bọc trong cột 1280: cạnh thanh trên có thẳng cạnh nội dung không (hôm nay đang đạt bằng wrapper tay).

### 5.4 Đăng ký sổ màn hình

Trước khi viết code: cập nhật `SCR-C-SHELL`, `SCR-A-SHELL` (state "drawer admin điện thoại", hành động mở/đóng drawer) trong `docs/screens/*.yaml`, `registry`, `registry --check`, `validate`.

## 6. Quyết định

| # | Quyết định | Loại | Chi tiết |
|---|---|---|---|
| D1 | `AppShell` tự render một skip link (chữ hiển thị chưa kiểm, đọc ở bước thử nghiệm) và Astryx cấm thêm cái thứ hai; chủ dự án 2026-12-02 quyết "khung điện thoại không có skip link riêng của app" | **NEEDS_DECISION (của chủ dự án)** | Mặc định đề xuất [Gợi ý]: chấp nhận skip link của Astryx (a11y WCAG 2.4.1, không tốn mã); quyết định cũ nói về skip link *của app*, mà ta đang bỏ mã đó. Cần anh xác nhận |
| D2 | Client điện thoại tắt drawer tự sinh (`mobileNav={false}`) | Mình quyết [Gợi ý] | Tránh hai hệ điều hướng; tab "Menu" đã là lối vào các mục còn lại |
| D3 | `contentPadding` đổi theo khổ (4 điện thoại, 8 desktop) một chỗ ở khung | Mình quyết [Gợi ý] | Khớp 16/32 px đang có; khung được phép chọn khổ (`useFormFactor('shell')`) |
| D4 | Giữ cột 1280 px căn giữa và bọc `TopNav` cùng cột | Mình quyết [Gợi ý], `INHERITED` | Màn rộng hơn 1280 + sidebar không chụp (quy tắc 360/1440); đo bằng số nếu cần |

## 7. Tiêu chí chấp nhận (đo được)

1. `rg -n "AppShell" apps/web/src --glob '!*.test.*'` chỉ còn khung dùng chung; không `Dialog`/`PhoneMenu` trong `admin-shell.tsx`.
2. Lề nội dung (mép tiêu đề trang so với mép viewport): 16 px ở 360, 32 px so với sidebar ở 1440, cho Trang chủ, Bộ thẻ, Thống kê, Thi thử, `/admin`, `/admin/stories`, `/admin/exams`; cạnh `TopNav` thẳng cạnh nội dung ở 1440.
3. 360 px admin: mở ☰, thấy đủ 16 trang trong 6 nhóm, công tắc về site học và tài khoản; đóng bằng Esc, focus trả về nút ☰.
4. 360 px client: thanh tab 5 mục và huy hiệu thông báo như cũ; không nút ☰.
5. `verify:screen` ≥ 15 route client + 3 route admin ở 360/1440: không tràn ngang mới, vi phạm axe không tăng so với trước (đã có sẵn: `/stats`, `/stats/streak`, `/help/chat`).
6. `app-frame.contract.test.ts` cập nhật (`contentPadding` thay `paddingInline`) và vẫn đỏ với mã cũ; `app-frame.test.tsx` và test admin xanh.
7. `typecheck`, `lint` (+ structure), unit theo diff, `astryx doctor` xanh; `pnpm gate` một lần trước merge (diff `apps/web`).

## 8. Ảnh hưởng và hoàn tác

- File chính: `shared/ui/app/app-frame.tsx` (viết lại), `features/admin/ui/admin-shell.tsx` (thu nhỏ), `app/shell/app-layout.tsx`, `app/admin/admin-layout.tsx` (truyền dữ liệu), test hai khung, `docs/architecture/design-system.md` (mục Shell/Mobile), sổ màn hình.
- Rủi ro: mọi màn đều đi qua khung; khung điện thoại client đổi từ cột `VStack` sang `AppShell` (cuộn, bàn phím, safe area). Thử trước ở 5.3.
- Hoàn tác: một PR, revert nguyên khối; không đổi schema, route hay dữ liệu.

## 9. Việc của kế hoạch triển khai (bước sau, sau khi duyệt)

Thử nghiệm 5.3 → đăng ký sổ màn hình → viết lại `AppFrame` + test đỏ trước → thu `AdminShell` → chụp/đo 360 và 1440 trước-sau, client và admin → cập nhật tài liệu → `gate` → ghi sổ lỗi nếu bắt được lỗi.

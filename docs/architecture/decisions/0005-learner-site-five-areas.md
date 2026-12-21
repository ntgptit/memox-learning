# 0005 — Site học có năm khu: Học, Bộ thẻ, Luyện thi, Truyện, Lớp học

- Trạng thái: Đề xuất (2026-12-09). Chủ dự án đã chọn D1 đến D4 trong [`docs/plans/client-site-redesign.md`](../../plans/client-site-redesign.md) §2.2; ADR chuyển Accepted khi khung mới (WP 23.8, 23.9, 23.14) vào `main`.
- Thay quyết định điều hướng site học ngày 2026-11-25 ([`docs/archive/ui-redesign/explorations/navigation-client/DECISION.md`](../../archive/ui-redesign/explorations/navigation-client/DECISION.md), hướng M1 + D1).

## Bối cảnh

Quyết định 2026-11-25 chia site học thành năm khu Trang chủ, Bộ thẻ, Luyện thi, Tiến độ, Giảng dạy. Điện thoại có năm tab Trang chủ, Bộ thẻ, Luyện thi, Thông báo, Menu; máy tính có thanh bên liệt kê mọi trang. Từ đó app có thêm Truyện (M21, đặt trong khu Bộ thẻ, `stories.md` I15) và khu Lớp học của người học chỉ có ở Trang chủ. Hai trong năm tab (Thông báo, Menu) là tiện ích chứ không phải việc học, còn hai trụ cột học (Truyện, Lớp học) không có tab.

Gói concept "Tím hoa" (tên cũ, xem [0007](0007-remove-flower-motif.md)) ([`docs/process/ui-exemplars/client/routes.md`](../../process/ui-exemplars/client/routes.md)) vẽ lại site học quanh bốn trụ cột (thẻ học, tờ đề, bìa truyện, vé lớp) với năm khu giống nhau trên máy tính và điện thoại.

## Quyết định

1. **Năm khu**, giống nhau trên mọi khổ màn: **Học** `/study`, **Bộ thẻ** `/decks`, **Luyện thi** `/exams`, **Truyện** `/stories`, **Lớp học** `/classes` (route mới, màn `SCR-C-MY-CLASSES`). Người có quyền dạy có thêm khu **Giảng dạy** `/teach/*`. Tiến độ (`/stats`, `/stats/streak`) không còn là khu: vào từ thẻ chuỗi ngày ở trang Học và từ menu ảnh đại diện.
2. **Máy tính:** bỏ thanh bên. Thanh trên cao 64, nội dung ≤ 1200 px: logo, năm khu (+ Giảng dạy), ô tìm, chuông, ảnh đại diện. Ảnh đại diện mở menu: Tiến độ, Chuỗi ngày học, Giảng dạy*, Cài đặt, Trợ giúp, Trang quản trị**, Đăng xuất.
3. **Điện thoại:** thanh trên cao 52 (logo hoặc ← và tiêu đề; tìm, chuông, ảnh đại diện) và năm tab 64 ở đáy: Học, Bộ thẻ, Luyện thi, Truyện, Lớp học, giống nhau cho mọi vai trò. Thông báo vào chuông.
4. **Tôi:** trang `/menu` thành trang Tôi, mở từ ảnh đại diện (điện thoại) thay tab Menu; trên máy tính là menu thả của ảnh đại diện. Trang tiện ích (Tôi, Thông báo, Cài đặt, Trợ giúp, Tìm) không làm sáng tab nào.
5. Trang Form ẩn thanh tab trên điện thoại; trang Tập trung (phiên học, làm bài, xem lại, đọc chương, tự phát) không có thanh điều hướng.

Luật nghiệp vụ đi kèm: `business-rules.md` §6f (điều hướng, Đọc tiếp, bố cục trang Học), §6i (khu Lớp học); `stories.md` I58 (thay I15).

## Hệ quả

- `apps/web/src/app/shell/nav-registry.ts` vẫn là nguồn duy nhất của mọi menu: đổi `NAV_AREAS` (thêm `stories`, `classes`; bỏ khu Tiến độ), `PHONE_TABS` thành năm khu, bỏ `NAV_APP_PAGES` ở đáy thanh bên; route khai báo khu bằng `staticData.nav` như cũ. `nav-routes.contract.test.ts` sửa theo (WP 23.8, 23.9).
- `learner-nav.tsx`, `app-layout.tsx`, `menu-page.tsx`: thanh trên máy tính, thanh trên và tab điện thoại, menu ảnh đại diện, trang Tôi (WP 23.9). Route `/classes` và tab thứ năm ở WP 23.14. Ba PR khung (23.8, 23.9, 23.14) merge liền nhau (D15) để `main` không có khung nửa vời.
- Registry: `SCR-C-SHELL`, `SCR-C-MENU`, `SCR-C-HOME`, `SCR-C-STORIES` ghi trạng thái đích "Target M23"; `SCR-C-MY-CLASSES` là `PLANNED`. Tới khi khung mới vào `main`, `ui_inventory stale` có thể báo nghi vấn cho state khung mới; không sửa YAML theo nó.
- Site quản trị (`/admin/*`) giữ thanh bên và menu của nó; chỉ công tắc site của tài khoản quản trị chuyển thành mục "Trang quản trị" trong menu ảnh đại diện.
- Chức năng mới của site học thêm trang vào sổ khu, không thêm tab.

## Phương án đã loại

- **Giữ năm tab cũ** (Trang chủ, Bộ thẻ, Luyện thi, Thông báo, Menu) và thanh bên: Truyện và Lớp học vẫn nấp trong Bộ thẻ và Trang chủ; hai tab dành cho tiện ích; máy tính và điện thoại khác cấu trúc.
- **Tab Tôi thay Lớp học** (`PROMPT-brand-kit.md` §5, có mục Tiến độ trên thanh ngang): chủ dự án chọn lần đầu rồi viết lại ở D2 ("Phần khung và tab lấy theo router mới, năm khu có Lớp học, Tôi mở từ ảnh đại diện"). Lớp học là trụ cột học có vật thể riêng (vé lớp) nên đáng một tab; Tôi là tiện ích nên vào ảnh đại diện.
- **Sáu tab** (thêm Truyện mà giữ Thông báo hoặc Menu): vượt năm ô, nhãn tab 12 px không còn đủ chỗ ở 360 px.

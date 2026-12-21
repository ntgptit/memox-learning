# ADR-0002: Kiến trúc module phẳng theo nghiệp vụ và biên tầng nội bộ

- **Ngày:** 2026-12-01
- **Trạng thái:** Đã chốt (Accepted)
- **Liên quan:** ARC-01, ARC-02, [`docs/architecture/frontend.md`](../frontend.md)

## Bối cảnh

Trước đây:
1. `scripts/check-structure.mjs` đã kiểm soát hướng import giữa các khối chính (`I1`) và tách UI/logic (`U1–U4`), nhưng chưa khóa đủ ma trận phụ thuộc giữa các tầng bên trong cùng một feature (`domain`, `data`, `stores`, `hooks`, `ui`, `screens`).
2. `apps/web/src/features/admin/` gom tới 277 file thuộc nhiều nghiệp vụ độc lập (tài khoản & vai trò, tổ chức, ví & gói xu, thư viện media, nội dung & bộ thẻ mẫu, soạn đề thi) cùng với các helper kỹ thuật dùng chung (`useServerRead`, `useServerList`, `usePagedList`, `useTableUrlState`, `useTableFile`, `errorCode`). Điều này khiến `features/admin/` trở thành God Module và buộc nhiều module client/teacher (`classes`, `exams`, `curated`, `settings`) phải phụ thuộc ngược vào `features/admin/`.

## Phương án đã cân nhắc

1. **Tách hai cấp theo site** (`features/client/<x>`, `features/admin/<x>`): loại, vì Learner, Teacher và Admin cùng thao tác trên một đối tượng nghiệp vụ (đề thi, bộ thẻ mẫu, media, ví); tách theo site sẽ nhân đôi logic hoặc buộc site này import ngược site kia.
2. **Phẳng theo đối tượng nghiệp vụ** (chọn, chủ dự án chốt 2026-12-02): mỗi đối tượng một module, dùng chung cho mọi site; site nào thấy gì do `app/` và `routes/` quyết định.

## Quyết định

1. **Flat feature-first theo đối tượng nghiệp vụ, không tách 2 cấp `features/client/` và `features/admin/`:**
   - Learner site, Teacher site và Admin site cùng dùng chung các business module nằm phẳng dưới `apps/web/src/features/`: `accounts`, `organizations`, `wallet`, `media`, `content`, `exam-authoring`, `exams`, `classes`, `decks`, `cards`, `study`, `srs`, `curated`, `notifications`, `settings`, `auth`, `support`, v.v.
   - Site composition, routing, layout và kiểm soát truy cập khu vực nằm ở `apps/web/src/app/` và `apps/web/src/routes/`.
   - Giữ `ui/` và `screens/` phẳng trong mỗi feature; không tạo subfolder theo vai trò (`ui/learner/`, `ui/admin/`, …) khi chưa thực sự cần.

2. **Tách rõ trách nhiệm tầng `shared/`, `infrastructure/`, `features/auth/` và `features/admin/`:**
   - Các helper đọc dữ liệu gắn Supabase (`useServerRead`, `useServerList`) đặt ở `infrastructure/supabase/`.
   - Hook đọc bảng tính gắn spreadsheet parser (`useTableFile`) đặt ở `infrastructure/spreadsheet/`.
   - Các helper React/Router/error thuần kỹ thuật (`usePagedList`, `useTableUrlState`, `errorCode`) đặt ở `shared/hooks/` và `shared/errors/`.
   - Các primitive giao diện quản trị thuần trình bày (`admin-icons`, `admin-page-header`, `admin-page-parts`, `admin-states`, `admin-load-failed`) đặt ở `shared/ui/`.
   - Khái niệm vai trò người dùng hiện tại (`ADMIN_ROLE`, `SUPER_ADMIN_ROLE`, `my-roles-reader`, `useMyRoles`, `useIsAdmin`) đặt ở `features/auth/`.
   - `features/admin/` chỉ giữ phần lõi của site quản trị (shell, nav, default-site, `useAdminAccess`, dashboard, settings, audit & client logs) cho tầng `app/` và `routes/` ghép nối. Không giữ compatibility re-export cho các symbol đã di chuyển.

3. **Khóa ranh giới bằng máy kiểm tự động:**
   - **Luật `I2` (`scripts/check-structure.mjs`):** ma trận phụ thuộc nội bộ trong từng feature (`domain → domain`, cấm `infrastructure/` và package framework/DB; `data → domain/data`; `stores → domain/stores`; `hooks → domain/data/stores/hooks`; `ui` tiếp tục bị khóa bởi `U1`/`U4`; `screens → tất cả`).
   - **Luật `I3` (`scripts/check-structure.mjs` + `apps/web/src/architecture-guard.test.ts`):** cấm mọi business module (`features/<x>`, `x !== admin`) import từ `features/admin`.
   - Tiếp tục giữ `A1` (chỉ import feature khác qua barrel `index.ts`), `A2` (0 import cycle giữa các feature) và `oxlint` `import/no-cycle`.

## Hệ quả

- **Tích cực:** Mỗi nghiệp vụ có chủ sở hữu duy nhất, không nhân bản logic giữa Learner / Teacher / Admin, đồ thị phụ thuộc 0 vòng lặp và không có phụ thuộc ngược từ business module vào `features/admin/`.
- **Đánh đổi:** Khi cần chia sẻ một tiện ích mới giữa nhiều feature, phải chọn đúng tầng (`shared/` nếu thuần, `infrastructure/` nếu chạm adapter ngoài, `features/auth/` nếu là phiên/vai trò người dùng hiện tại) thay vì đặt tạm trong `features/admin/`.

## Kiểm chứng khi chốt (2026-12-02)

- Sáu helper không còn thuộc `features/admin/`: `useServerRead`, `useServerList` → `infrastructure/supabase/` (gọi `getSupabaseClient`); `useTableFile` → `infrastructure/spreadsheet/` (gọi `readImportRows`); `usePagedList`, `useTableUrlState` → `shared/hooks/` (chỉ React, TanStack Router và `shared/`); `errorCode` → `shared/errors/` (đọc SQLSTATE thuần, có test riêng). Không còn re-export ở chỗ cũ (kể cả `accounts/data/user-admin.ts`, `exam-authoring/domain/exam-authoring.ts`).
- `errorCode` riêng trong `features/auth/domain/auth-forms.ts` giữ nguyên: nó đọc mã lỗi Supabase Auth (`invalid_credentials`…), không phải SQLSTATE, và trả `undefined` theo luồng của form.
- Đồ thị phụ thuộc (file production, không tính test): import từ business module vào `features/admin` 15 → 0 (trước từ `classes`, `curated`, `exams`, `settings`); vòng giữa feature 0 → 0; import sâu giữa feature 0 → 0; `features/admin` 201 → 31 file production. `architecture-baseline.json` không đổi; `structure-baseline.json` chỉ co lại (U4: 8 → 4 mục do đổi chỗ).
- Guard: `I3` trong `scripts/check-structure.mjs` (test trong `scripts/check-structure.test.mjs`: barrel, đường sâu, đường tương đối, `export … from`, `import()`, import side-effect, tên gần giống `admin-tools`, `app/` và `routes/` được phép) và một ca trong `apps/web/src/architecture-guard.test.ts`.

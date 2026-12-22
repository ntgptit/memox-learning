# Quy ước lắp ghép bố cục (Composition Patterns — Tầng 3)

Tài liệu này mô tả hệ bề mặt (`SectionSurface`), mẫu section (`SectionHeading`, `BentoGrid`) và 4 khuôn bố cục (`Screen Blueprints`) trong `apps/web/src/shared/ui/` dùng chung cho toàn bộ site Học và Quản trị. Nguồn luật hình thức vẫn duy nhất tại [`DESIGN.md`](../../DESIGN.md).

## 1. Bảng phân tầng Z-Index của App Shell

Mọi `z-*` chỉ được đặt trong `shared/ui/` và `app/` (luật `SC27` cấm `z-*` trong `features/*/ui/*`):

| Bậc | Vai trò | Nơi áp dụng |
|---|---|---|
| `z-10` | Khay nổi đè mép dưới dải đầu trang (`-mt-*`) | `StagePageShell` (`data-slot="stage-page-tray"`) |
| `z-20` | Cột điều hướng dính / khung xem trước dính trong trang | `WorkbenchShell` (`nav`, `preview`) |
| `z-30` | Thanh điều hướng cố định của khung app | `TopBar`, `PhoneBar`, `TabBar`, `StickyBar`, header của `AdminFrame` |
| `z-50` | Lớp phủ cổng portal | `Dialog`, `Sheet`, `Popover`, `DropdownMenu`, `SelectContent`, `Toast` |

## 2. Hợp đồng bề mặt (`SectionSurface`)

Nhập từ `@/shared/ui` (`section-surface.tsx`). Gắn sẵn `data-slot="section-surface"` và `data-surface="<kind>"` để chặn lỗi lồng hộp trong hộp (Luật 4 `DESIGN.md`):

- `surface="raised"` (mặc định): Khối Bento nổi trên `--surface-tint` (`border border-border bg-surface-raised shadow-card-rest`). **Không lồng `raised` bên trong `raised`.**
- `surface="tray"`: Khay lệnh hoặc chỉ số nổi đè lên mép dưới dải `bg-stage` (`shadow-popover-elevated`).
- `surface="outlined"`: Khung viền nhẹ không bóng cho nhóm thông tin phụ trợ.
- `surface="plain"`: Không khung, không viền, `p-0` — đặt trực tiếp trên nền trang.
- `density`: `default` (`p-4 md:p-6`), `compact` (`p-3 md:p-4`), `flush` (`p-0`, dùng cho danh sách hàng hoặc lưới chia vách bên trong hộp).

## 3. Mẫu section dùng chung (`SectionHeading`, `BentoGrid`)

Nhập từ `@/shared/ui` (`section-patterns.tsx`):

- **`SectionHeading`**: Chuẩn hóa tiêu đề `h2` (`type-heading`), dòng mô tả tùy chọn (`type-meta`), khe `tools` (nút phụ gọn `size="sm"` qua `ActionGroup`) và khe `more` (`text-link`). Khoảng giữa 2 section lớn giữ tối thiểu `2×` khoảng trong nhóm (`gap-8 md:gap-10` so với `gap-4`).
- **`BentoGrid` + `BentoGridItem`**: Lưới nhiều cột luôn `items-stretch` (bằng mép đáy hàng, `card-row-bottom = 0`), hỗ trợ `stretchOddLast` cho khối lẻ cuối hàng (Luật 6), và gắn `@container min-w-0` cho từng ô con.

## 4. Bốn khuôn bố cục (`Screen Blueprints`)

Nhập từ `@/shared/ui` (`page-shells.tsx`). Mọi vùng thân trang và mọi pane đều mang `@container min-w-0`:

| Khuôn | Loại màn (`DESIGN.md`) | Dùng cho | Điểm neo & đặc tính |
|---|---|---|---|
| `StagePageShell` | Bắt đầu, Hub Danh sách | `/study`, `/decks`, các hub trụ cột | Nền `--surface-tint`, sương mờ, `[data-part="band"]` (`dark scheme-stage overflow-x-clip bg-stage`, sắc thái `default \| exam \| story \| class`), khay nổi `z-10`, thân `@container` |
| `FocusPageShell` | Tập trung | `/decks/$deckId/review`, phiên học, phòng thi | Vỏ `min-h-vvh bg-surface-tint`, `topBar` (`StickyBar`), `bottomBar`, bề rộng `narrow` (720px) / `standard` (960px) / `wide` (1440px) |
| `AdminPageShell` + `AdminPageHeader` | Vận hành CRUD | `/admin/users`, các trang bảng & biểu mẫu quản trị | Bọc `adminPageVariants` (`form`, `standard`, `wide`, `workbench`) + `@container min-w-0`, đầu trang `ph` chuẩn |
| `WorkbenchShell` | Split-Pane Studio | `/admin/exams/$examId` | Chia 2–3 pane bằng flex (`w-52 / flex-1 / w-90` ở `xl` cho laptop `1366px`, mở lên `w-60 / flex-1 / w-102` từ `2xl`), mỗi pane có `@container min-w-0` và cột dính `z-20` |

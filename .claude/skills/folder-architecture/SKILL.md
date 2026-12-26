---
name: folder-architecture
description: >-
  Cấu trúc thư mục, tên file, vị trí test, cỡ file, hướng import của apps/web/src. Dùng khi tạo, chuyển, đổi tên file/thư mục, thêm feature/route/component/hook/store, hoặc quyết định code thuộc đâu.
---

# Kiến trúc thư mục `apps/web/src`

Máy kiểm: `node scripts/check-structure.mjs` (chạy trong `pnpm lint` của `apps/web`, hoặc `pnpm check:structure` ở gốc). Luật dưới đây là luật máy kiểm; mã luật hiện trong thông báo lỗi.

## Bố cục

- `src/` chỉ có: `app`, `components` (chỉ `components/ui`: mã do CLI shadcn tạo), `features`, `infrastructure`, `l10n`, `routes`, `shared` và file gốc đã biết (`main.tsx`, `index.css`, `globals.d.ts`, `architecture-baseline.json`, `architecture-guard.test.ts`, `ui-guard.test.ts`). **S1**
- `features/<feature>/` chỉ có thư mục `domain`, `data`, `hooks`, `ui`, `screens`, `stores` **(F1)**; không có `components/` (thứ vẽ ở `ui/`, logic và provider ở `hooks/`); ở gốc feature chỉ có `index.ts`, `AGENTS.md`, `CLAUDE.md` và test cấp feature `<tên>.test.ts(x)` **(F2)**. Mỗi feature có `index.ts`, feature khác chỉ import qua đó **(F3)**.
- `shared/`: `errors, hooks, lib, logging, stores, styles, ui`. `infrastructure/`: `capacitor, errors, logging, powersync, push, spreadsheet, supabase`. `l10n/`: `messages/`. `app/`: `admin, auth, decks, dev, layout, providers, pwa, routing, shell`. Thư mục mới trong các nhánh này là một quyết định: sửa luật **H1** trong `scripts/check-structure.mjs` cùng thay đổi. **H1**

## Đặt tên

- Tên file và thư mục `kebab-case` (ngoại lệ: `routes/` theo TanStack Router, `*.d.ts`, `*.gen.ts`, `*.stylex.ts` (StyleX bắt buộc đuôi này cho `defineVars`), thư mục `__fixtures__`). **N1**
- `domain/` là TypeScript thuần: không file `.tsx`, không import `react`/`react-dom`. **D1**
- `apps/web/src` không chọn riêng một ebook: không `[data-book=…]` kèm giá trị trong CSS hay code (`[data-book]` trơn thì được); hình của một sách nằm ở `packages/ebook-templates`, nơi guard của bộ sách nhìn thấy ([ADR-0014](../../../docs/architecture/decisions/0014-ebook-series-conformance.md)). **BK1** (không nhận baseline: thêm đường dẫn vào `scripts/structure-baseline.json` không miễn được)

## Hướng import (không đi ngược)

`routes → app → features → shared / infrastructure / l10n`; `infrastructure → shared`; `shared → l10n`. Cấm: shared → features/app/routes/infrastructure; infrastructure → features/app/routes; features → app/routes; app → routes; l10n → mọi nơi khác. Chỉ tính file không phải test. **I1**
Trong một feature, tầng import theo ma trận: `domain → domain` (không `infrastructure/`, `@supabase/*`, `@powersync/*`, router; với `domain/` máy kiểm cả `import type`: gói cấm, `infrastructure/`, tầng khác cùng feature, sổ lỗi `2026-12-12-m24-review-domain-type-import`); `data → domain/data`; `stores → domain/stores`; `hooks → domain/data/stores/hooks`; `ui` theo U1/U4; `screens →` mọi tầng. **I2**
Business module (`features/<x>`, `x !== admin`) không import `features/admin` bằng bất kỳ đường nào (barrel, đường sâu, đường tương đối, re-export, `import()`); chỉ `app/` và `routes/` ghép site quản trị. **I3** ([ADR-0002](../../../docs/architecture/decisions/0002-flat-business-features-and-layer-boundaries.md))
Module phẳng theo đối tượng nghiệp vụ (`accounts`, `organizations`, `wallet`, `media`, `content`, `exam-authoring`, …), Learner/Teacher/Admin dùng chung; không tách theo site hay vai trò. Helper dùng chung chọn tầng theo trách nhiệm thật, không theo tên: gắn Supabase → `infrastructure/supabase/` (`useServerRead`, `useServerList`), gắn bộ đọc bảng tính → `infrastructure/spreadsheet/` (`useTableFile`), React/router thuần → `shared/hooks/` (`usePagedList`, `useTableUrlState`), đọc lỗi thuần → `shared/errors/` (`errorCode`), vai trò người dùng hiện tại → `features/auth/`. Không để re-export tương thích ở chỗ cũ. Di chuyển hay đổi tên file thì cập nhật cả các file liệt kê đường dẫn (`docs/screens/*.yaml`, `docs/defects/*.yaml`, evidence WBS, ledger) rồi chạy `ui_inventory validate` và `defect_log check --generated`, so số lỗi với nhánh gốc (sổ lỗi `2026-12-02-arc-02-split-left-stale-paths-and-reexports`).
Các guard cũ trong `architecture-guard.test.ts` (import sâu, vòng import, router trong feature học, thư viện bảng tính, Capacitor, SQL viết thẳng) vẫn chạy riêng.

## Test và cỡ file

- Test đặt cạnh file nó kiểm: `x.test.ts(x)` cạnh `x.ts(x)`. Test không có một đối tượng duy nhất đặt tên `<tên>.contract.test.ts` (hoặc `.integration.test.ts` khi chạy qua nhiều file). **T1**
- **Tách giao diện khỏi logic (chủ dự án, 2026-11-27).** `features/<x>/ui/` chỉ vẽ cái được đưa cho nó: không import giá trị từ `data/`, `infrastructure/`, router và query của TanStack (`@tanstack/react-router`, `router-core`, `history`, `react-query`, `query-core`; `@tanstack/react-table` thì được) hay `@supabase/*` (import `type` thì được); đọc/ghi dữ liệu, router, mutation, validate nằm ở `screens/` và `hooks/`. **U1**. Ngược lại `screens/`, `hooks/`, `domain/`, `data/` không import component giao diện (`@/components/ui`, `@/shared/ui`, `lucide-react`; `import type` thì được): giao diện chỉ vẽ ở `ui/`. **U2**. `@base-ui/react` chỉ được import trong `components/ui/`; nơi khác dùng component đã bọc. **SC2** Ghép lớp chỉ qua `cn` của `@/shared/lib/utils` (biết `type-*`, `text-scaled-*`), không import gói `cn` mà `shadcn add` ghi vào file mới. **SC4** Trong `ui/`, file `.ts` chỉ là `*-types.ts` hoặc file có import design system (bảng icon, hàm ánh xạ sang icon); hook `use-*` và hàm tính toán thuần không ở đây **(U3)**; `ui/` không import giá trị từ `hooks/` hay `screens/` (kiểu thì được), view nhận thứ nó cần qua props **(U4)**. Mô tả đầy đủ: `docs/architecture/frontend.md`. Vi phạm có trước ghi ở baseline (F1, U3, U4) và chỉ co lại. Cách sửa: hộp thoại/form thành hook (`use-<x>-form`) giữ state và luật + dialog mỏng nhận props; màn gọi hook rồi truyền xuống view.
- File nguồn tối đa **300 dòng logic** (không tính comment, câu `import`, dòng trống); không giới hạn test, `l10n/messages/**`, file sinh tự động và mã CLI trong `components/ui/` (luật SC4 của `docs/architecture/shadcn-rules.md`). Quá thì tách theo trách nhiệm. **L1**

## Tên file ngoài `src/` (database, PowerSync, scripts)

Cùng máy kiểm, xem skill `database-conventions` và `supabase-routine-conventions`: **M1/M2** migration `<14 chữ số>_<động từ>_<đối tượng>.sql`; **R1–R6** routine ở `supabase/schemas/<public|private>/<functions|procedures>/<miền>/<tên>.sql` (tên `fc_`/`sp_`, định nghĩa khớp tên file, có comment `domain:`); **T2** test SQL ở `supabase/tests/<database|sql>/<đối tượng>.test.sql`; **X1–X3** Edge Function `supabase/functions/<tên-kebab>/` có `index.ts`; **P1** `powersync/` chỉ có `sync-config.yaml`; **Q1** script trong `scripts/` kebab-case `.mjs|.sh|.py`. `supabase/cutover/` được miễn.

## Danh sách vi phạm cũ (baseline)

`scripts/structure-baseline.json` ghi các vi phạm T1/L1 đã có khi máy kiểm ra đời. Danh sách chỉ **co lại**:
- Vi phạm mới không có trong danh sách → lỗi. Không thêm vào baseline để cho qua; sửa nguyên nhân.
- File đã sửa xong mà còn trong danh sách → lỗi, chạy `node scripts/check-structure.mjs --shrink-baseline` rồi commit.
- `--list` xem mọi vi phạm hiện tại theo luật.

## Khi thêm hoặc đổi luật

Sửa `scripts/check-structure.mjs`, thêm ca thử vào `scripts/check-structure.test.mjs` (một ca vi phạm, một ca sạch), chạy `pnpm test:scripts`, rồi cập nhật skill này.

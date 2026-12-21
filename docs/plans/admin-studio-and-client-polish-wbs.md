# MemoX — WBS chi tiết: Tinh chỉnh Common/Client & Làm lại Khu Admin (`Admin Operations Studio`)

Kế hoạch phân rã công việc (Work Breakdown Structure) theo hai mũi song song xuất phát từ **`origin/main` (`17f8c37bf`)**:

1. **Mũi `Common` & `Client Site (_app)` (6 WPs):** Kế thừa 100% nền tảng giao diện đã hoàn thiện trên `origin/main` (M29–M38 đa ngôn ngữ `vi/en/ko`, `Exam Mastery OS`, `Ebooks Book 1–2`), chỉ cải tiến phẫu thuật vào 5 điểm còn hụt thực tế.
2. **Mũi `Admin Site (_admin)` (14 WPs):** Làm lại thực chất toàn bộ khung vận hành và các màn hình quản trị theo chuẩn **High-Density Operations Studio**, ưu tiên từ **Dashboard & công việc xử lý hàng ngày (Đợt 1)** → **Workbench sản xuất nội dung Đề TOPIK / Ebook / Media R2 (Đợt 2)** → **Tra cứu Users / Device Logs (Đợt 3)** → **Đồng bộ vỏ cấu hình ít dùng (Đợt 4)**.

- **Baseline xuất phát:** `origin/main` (`17f8c37bf`). Khi bắt đầu triển khai, tách nhánh sạch từ `origin/main`.
- **Nguồn đối chiếu:** [`DESIGN.md`](../../DESIGN.md), [`docs/architecture/shadcn-rules.md`](../architecture/shadcn-rules.md), [`docs/product/business-rules.md`](../product/business-rules.md), [`docs/product/features/ebooks/README.md`](../product/features/ebooks/README.md), [`docs/screens/README.md`](../screens/README.md).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng test/verify) · ⛔ chờ chủ dự án chốt.
- **Ưu tiên:** `P0` đường găng & vận hành hàng ngày · `P1` luồng học tập / sản xuất nội dung tần suất cao · `P2` tra cứu & hoàn thiện trải nghiệm · `P3` đồng bộ vỏ cấu hình ít dùng.
- **Cỡ tương đối:** `S` (≤ ½ ngày) · `M` (1–2 ngày) · `L` (3–5 ngày).

---

## 1. Phân vai Multi-Agent & Definition of Done (DoD) chung

### 1.1. Phân vai đề xuất

| Vai trò | Phạm vi sở hữu | Trách nhiệm chính |
|---|---|---|
| **Leader / Integrator** | `docs/plans/`, `docs/screens/*.yaml`, `DESIGN.md`, PR & merge | Chốt quyết định `D1`–`D5`, đăng ký Sổ màn hình trước khi code, chia nhánh/worktree sạch từ `origin/main`, chạy `pnpm gate` / `pnpm verify:site`, tổng hợp PR |
| **Backend & Data** | `supabase/migrations/`, `supabase/schemas/`, `supabase/tests/sql/`, `features/*/data/` | Mở rộng RPC đọc thuần `fc_admin_get_dashboard_stats` v2 (`ADM-101`), giữ chặt RLS/permission, cập nhật `rpc-signatures.json`, chạy `pnpm test:db` |
| **Frontend & UI Studio** | `apps/web/src/index.css`, `shared/ui/`, `app/shell/`, `app/admin/`, `features/*/{domain,hooks,ui,screens}`, `l10n/messages/` | Dựng giao diện 100% từ `components/ui` (shadcn + Base UI) và token CSS theo `DESIGN.md`, đủ 3 ngôn ngữ `vi/en/ko`, kiểm `check-ui.mjs` và `verify:site` |
| **Adversarial Reviewer** | Read-only trên diff từng đợt PR | Rà soát đối kháng quyền admin, race condition, mật độ UX, `verify:screen` ở `360×640` & `1440×900` (`md` & `xl`), trả verdict `MERGE_READY` / `NEEDS_FIX` |

### 1.2. DoD bắt buộc cho mọi WP
1. **Tra sổ lỗi trước khi sửa:** `PYTHONPATH=tools/defect-log python3 -m defect_log consult <file/thư mục>`, áp dụng `prevention` và ghi mã ID vào báo cáo.
2. **Đăng ký Sổ màn hình trước khi viết code:** Thêm/sửa màn, sheet, popover, state, action vào `docs/screens/*.yaml` (`PLANNED` → `EXISTING`), cập nhật `docs/screens/route-samples.yaml`, chạy `python3 -m ui_inventory registry && python3 -m ui_inventory validate`.
3. **Tuân thủ luật code `apps/web/src`:**
   - Không viết comment (`SC49`, ADR-0010); mỗi file ≤ 300 dòng logic (`check-structure.mjs`).
   - 100% điều khiển dùng `components/ui` (`@base-ui/react` với `render=`, cấm `asChild`, cấm màu/cỡ chữ trần, `check-ui.mjs`).
   - Nhóm ≥ 2 nút hành động đặt trong `ActionGroup` (`SC48`); hành động mất dữ liệu hỏi qua `ConfirmDialog`.
   - Mọi chuỗi hiển thị qua `useT()`, đủ 3 ngôn ngữ **`vi` + `en` + `ko`** (`messages.test.ts` + `unused-messages.mjs --check`).
4. **Kiểm chứng:**
   - Migration / RPC: `pnpm test:db` PASS.
   - Màn giao diện đổi: `pnpm verify:site --route <route> --final yes` sạch ở `360` & `1440` (Sáng/Tối) và `--phone-height 640 --text-size xl`. Sửa `index.css`, `components/ui` hoặc `shared/ui` thì quét toàn site ở cuối đợt.
   - Trước merge: `pnpm gate` PASS *(e2e Playwright đang tắt theo chính sách dự án; ghi rõ trong báo cáo)*.

---

## 2. Đường găng (Critical Path) & Phân làn chạy song song

```text
[LÀN ADMIN — LÀM LẠI THẬT THEO TẦN SUẤT SỬ DỤNG]
  Đợt 1 (P0 · Khung Studio, Dashboard & Việc nóng hàng ngày):
    ADM-100 (AdminFrame Studio + DESIGN.md) ──┬──► ADM-102 (/admin Dashboard Mới) ◄── ADM-101 (RPC Stats v2)
                                              ├──► ADM-103 (/admin/support 3-Pane + Device Logs)
                                              └──► ADM-104 (/admin/stories/comments & Báo lỗi Đề 1-Click)
                                                        │
  Đợt 2 (P1 · Nền Bảng Mật độ cao & Workbench Nội dung):▼
    ADM-201 (DataTable Compact + QuickSheet) ─┬──► ADM-202 (Ebook Chapter Split-Pane IDE)
                                              ├──► ADM-203 (TOPIK Exam 3-Col Workbench)
                                              ├──► ADM-204 (Media R2 Grid + Inline Audio + Batch)
                                              └──► ADM-205 (Curated Decks & Stories Split-Preview)
                                                        │
  Đợt 3 & 4 (P2/P3 · Users, Logs & Vỏ cấu hình):        ▼
    ADM-301 (Users Quick-Inspect Sheet)  +  ADM-302 (Logs 24h Spike Histogram)  ──►  ADM-401 (Vỏ Cấu hình)
                                                                                          │
[LÀN COMMON & CLIENT — CHẠY SONG SONG ĐỘC LẬP TỪ NGÀY 1]                                  ▼
    CMN-01 (Tokens 9 Hộp SRS + .scheme-sepia) ─┬─► CLT-02 (9-Box SRS Badge & BoxLadder) ──┼──► ADM-402 (Full Site Gate)
                                               └─► CLT-03 (Compact Ebook Bar + Sepia)   ──┤
    CLT-01 (5-Tab Nav + Khôi phục Lớp học) ───────────────────────────────────────────────┤
    CLT-04 (Fill OS IME VisualViewport)    ───────────────────────────────────────────────┤
    CLT-05 (Popover Sync & Kho Ngoại tuyến) ──────────────────────────────────────────────┘
```

**Khả năng chạy song song không xung đột:**
- Từ ngày 1 chạy song song 3 nhánh độc lập: `(1) ADM-100`, `(2) ADM-101`, `(3) CMN-01 / CLT-01`.
- Sau khi `ADM-100` và `ADM-201` hợp nhất, 4 Workbench (`ADM-202` `ebooks`, `ADM-203` `exams`, `ADM-204` `media`, `ADM-205` `content/stories`) nằm ở 4 feature tách biệt hoàn toàn, chạy song song được cả 4 nhánh.

---

## 3. Năm điểm cần chủ dự án chốt sớm (Kèm phương án mặc định)

| Mã | Quyết định cần chốt | Chặn WP | Phương án khuyến nghị mặc định | Trạng thái |
|---|---|---|---|---|
| **D1** | Cấu trúc 5 tab dưới (`TabBar`) điện thoại sau khi có `/ebooks` | `CLT-01` | Gom `Sách (/ebooks)` & `Truyện (/stories)` vào 1 tab **Đọc** (đầu trang có Segmented Switcher 1 chạm và nhớ tab chọn gần nhất) để **đưa `Lớp học (/classes)` quay lại vị trí tab thứ 5** trên điện thoại thay vì lọc bỏ như `PHONE_TAB_AREAS` hiện tại. Desktop `TopBar` giữ nguyên các mục. | ✅ |
| **D2** | Mở rộng payload đọc của RPC `fc_admin_get_dashboard_stats` | `ADM-101` | Giữ nguyên tên RPC, bổ sung các bộ đếm hệ thống (`comments_reported`, `exam_reports_open`, `ebooks_draft`, `media_draft`, `*_prev_7d` tính `%` delta, `exam_attempts_7d`, `ebook_reads_7d`, và `recent_items` 6 mục sửa gần nhất). Không đổi bảng hiện có, không đụng PowerSync. | ✅ |
| **D3** | Quy chuẩn bề rộng & mật độ mới cho loại màn `Vận hành (_admin)` trong `DESIGN.md` | `ADM-100` | Bổ sung 4 mức `measure` trong `adminPageVariants`: `form` (`720px`), `standard` (`1248px`), `wide` (`1440px` cho bảng dày + Quick-Inspect Sheet), `workbench` (`full-bleed` cho màn Split-Pane 2–3 cột cố định `calc(100dvh - 3rem)`). | ✅ |
| **D4** | Phạm vi áp dụng chế độ nền đọc giấy ấm `.scheme-sepia` | `CMN-01`, `CLT-03` | Chỉ áp dụng trong vùng đọc của **Sách (`/ebooks/*/chapters/*`)**, **Truyện (`/stories/*/chapters/*`)** và khung Preview Admin (lưu trong `user_preferences`), không tác động theme Sáng/Tối toàn app. | ✅ |
| **D5** | Phạm vi chỉnh sửa nhóm màn hình Cấu hình tần suất thấp (Đợt 4) | `ADM-401` | Chỉ đồng bộ vỏ khung `AdminFrame` mới và mật độ dòng compact `40px` cho `/admin/catalogue`, `/roles`, `/organizations`, `/content/tags|sources`, `/settings`, `/premium`; giữ nguyên toàn bộ logic form/dialog/RPC hiện tại. | ✅ |

---

## Tiến độ

- **2026-12-16, Wave 1 (nền không giao diện, nhánh `ntgptit/admin-studio-polish`):** D1–D5 đã chốt. `ADM-101` xong: migration `20261216220000_alter_fc_admin_get_dashboard_stats_v2.sql`, test `supabase/tests/sql/admin-dashboard-v2.test.sql`. Các WP 🔶 đã có phần domain/data/hook kèm unit test và mục `PLANNED` trong sổ màn; phần giao diện làm ở Wave 2:
  - `ADM-100`: `navTiers`, `navBadgeCount`, `adminBreadcrumbs` (`features/admin/domain/admin-nav.ts`), `useAdminNavBadges`.
  - `ADM-102`: `dashboardTriage`, `dashboardKpis`/`percentDelta`, `recentItems` trong `dashboard-reader.ts`.
  - `ADM-103`: `useSupportUserContext`. `ADM-104`: số đếm `commentsReported`/`examReportsOpen`.
  - `ADM-201`: `features/ebooks/domain/admin-ebook-table.ts`. `ADM-301`: `useTableRowNavigation`. `ADM-302`: `logsHistogram`.
  - `ADM-202`, `ADM-204`: chỉ có state `PLANNED` trong sổ màn.
  - `CLT-01`: `phoneTabAreas`, `phoneTabOf`, `useReadHub`. `CLT-02`: `srsBoxMaturity` (`@/features/srs`). `CLT-03`: `useReaderTheme`, khoá `reader.surface`. `CLT-04`: `useVisualViewportHeight`. `CLT-05`: `useSyncSummary`, `SCR-C-SYNC-POPOVER`.
- **2026-12-16, Wave 2A + Wave 2B (giao diện Client polish & Admin Operations Studio, nhánh `ntgptit/admin-studio-polish`):** Hoàn tất toàn bộ `CMN-01`, `CLT-01..05`, `ADM-100`, `ADM-102..104`, `ADM-201..205`, `ADM-301..302`, `ADM-401`; dọn sạch mọi mục tạm Wave 1 trong `scripts/orphan-exports-allow.mjs` và chuyển sổ màn `PLANNED → EXISTING`.
- **2026-12-16, Wave 4A + Wave 4B (khắc phục toàn bộ phát hiện review đối kháng Wave 3, nhánh `ntgptit/admin-studio-polish`):**
  - Wave 4A (`937eca9b2`): sửa hợp đồng sổ màn/QA, bổ sung `p_to` và RPC `fc_admin_get_client_logs_histogram`, sửa `page-variants` (`form` 1200px + `cn`), dashboard KPI delta, `useTableRowNavigation`, `useReaderTheme`, ref-count `--vvh`, `test:db` CRLF.
  - Wave 4B: sửa 3 contract test đỏ (`text-link`, `SrsMaturityBadge`, `fill-page`), nối biểu đồ 24h phía server (`fc_admin_get_client_logs_histogram` hỗ trợ `p_owner = null` cho `/admin/logs` + lọc URL `hour` cho `?owner=...`, hết tràn/chồng vùng chạm 360px, sao chép JSON có `try/catch`, hiển thị cả giờ xảy ra và giờ nhận), xếp gọn nút duyệt bình luận và focus DOM thật `J/K`, cách ly `.scheme-paper`/`.scheme-sepia` khỏi `.dark` và đồng bộ `surfaceSync` giữa Truyện & Ebook, Việt/Anh/Hàn hoá trạng thái/vai trò/mức log và gắn `?owner` ở ngữ cảnh hỗ trợ, gắn `ReadHubSwitcher` gọn vào stage & trạng thái rỗng/lỗi, sửa vòng đời audio + cache URL hết hạn ở Media R2, đổi preview chương Ebook sang `ToggleGroup` + `ConfirmDialog` khi tải lại xung đột, bỏ bộ lọc trạng thái trùng ở Ebooks/Exams/Users, hoàn thiện `CuratedCardList`, quick-reply composer, `DashboardTriageStrip`, badge sidebar thu gọn, reset popover Sync và nút nhóm đề. Đã qua `pnpm gate --base origin/main` và `verify:site --final yes` sạch 6/6 route trọng điểm (`/admin`, `/admin/logs`, `/admin/stories/comments`, `/admin/content/media`, `/ebooks`, `/stories`); còn quét hình học `--site all` trước khi merge *(e2e Playwright đang tắt)*.

---
## 4. Chi tiết Work Packages — Mũi 1: Làm lại Khu Admin (`ADM`)

### Giai đoạn A — Đợt 1 (`P0`): Khung Studio, Dashboard Điều hành & Triage Hàng ngày

| ID | Tên WP | Phụ thuộc | Cỡ | Prio | Sổ màn hình, File tác động & Tiêu chí nghiệm thu (AC / DoD) | TT |
|---|---|---|---|---|---|---|
| `ADM-100` | **Khung `AdminFrame` Studio: Collapsible Sidebar, Live Badges, Breadcrumbs & Header `48px`** | — *(D3)* | M | P0 | **Sổ màn & Luật:** Cập nhật 1 dòng mục *"Vận hành"* trong `DESIGN.md`; cập nhật `SCR-A-SHELL` trong `docs/screens/*.yaml` (thu gọn rail, breadcrumb, `+ Tạo nhanh`, tìm thực thể `Cmd+K`).<br>**File:** `shared/ui/page-variants.ts` (`measure: form \| standard \| wide \| workbench`, `density: compact`), `features/admin/domain/admin-nav.ts` (nhóm lại 3 tầng tần suất: *Điều hành hàng ngày*, *Sản xuất nội dung*, *Người dùng & Hệ thống*), `app/admin/admin-frame.tsx` (Sidebar thu gọn `Cmd+B` + badge số việc chờ; Header `48px` có Dynamic Breadcrumbs + nút `+ Tạo nhanh` + Role badge), `app/shell/admin-command-palette.tsx` (nhảy thẳng tìm user/mã đề/sách).<br>**Kiểm chứng:** `admin-frame.test.tsx`, `admin-nav.test.ts`, `check-structure.mjs`, `pnpm verify:site --route /admin --final yes` sạch ở `360` & `1440` (`md`/`xl`). | ✅ |
| `ADM-101` | **Backend: Mở rộng RPC `fc_admin_get_dashboard_stats` v2 (Đọc thuần)** | — *(D2)* | S | P0 | **DB/RPC:** Thêm migration mới và cập nhật `supabase/schemas/public/functions/admin/fc_admin_get_dashboard_stats.sql` (giữ quyền `dashboard.view` và toàn bộ khoá cũ; thêm `comments_reported`, `exam_reports_open`, `ebooks_draft`, `media_draft`, `learners_active_prev_7d`, `accounts_new_prev_7d`, `sessions_prev_7d`, `exam_attempts_7d`, `ebook_reads_7d`, và `recent_items` tối đa 6 mục Đề/Sách/Bộ thẻ mẫu/Truyện hệ thống sửa gần nhất).<br>**FE Data:** Cập nhật `features/admin/data/dashboard-reader.ts` (+ test) và `docs/backend-migration/rpc-signatures.json`.<br>**Kiểm chứng:** Test SQL mới trong `supabase/tests/sql/` kiểm quyền `42501` và lọc đúng nội dung hệ thống (`owner_user_id is null`); `pnpm test:db` PASS. | ✅ |
| `ADM-102` | **Làm lại toàn diện Trang `/admin` Dashboard (Operational Command Center)** | `ADM-100`, `ADM-101` | M | P0 | **Sổ màn:** Cập nhật `SCR-A-DASHBOARD` (`ST-A-DASHBOARD-*`, `ACT-A-DASHBOARD-*`) + cập nhật fixture `scripts/admin-content-fixture.mjs` và `docs/screens/route-samples.yaml`.<br>**File:** Chia gọn ≤ 300 dòng/file: `features/admin/domain/dashboard-queue.ts` (đủ 6 đầu việc nóng kể cả `questionsInReview`, `commentsReported`, `examReportsOpen`, `ebooksDraft`, `mediaDraft`), `features/admin/ui/dashboard-view.tsx`, `dashboard-triage-strip.tsx` (0 việc tồn đọng thu thành dải xanh gọn `44px`), `dashboard-kpi-grid.tsx` (4 KPI có `%` delta `tabular-nums`), `dashboard-chart.tsx` (biểu đồ đa chuỗi 14/30 ngày vẽ đủ *Học viên*, *Phiên học*, *Thẻ mới*), `dashboard-recent-panel.tsx` (*"Làm tiếp nội dung vừa chạm"*).<br>**Kiểm chứng:** `dashboard-screen.test.tsx`, `pnpm verify:site --route /admin --final yes` sạch đủ state `data`/`empty`/`error` ở `360×640` & `1440` (`md`/`xl`). | ✅ |
| `ADM-103` | **Làm lại `/admin/support` thành Helpdesk 3 Cột kèm User & Device Logs Inspector** | `ADM-100` | M | P0 | **Sổ màn:** Cập nhật `SCR-A-SUPPORT-INBOX` & `SCR-A-SUPPORT-CONVERSATION` (thêm state panel ngữ cảnh thiết bị/log và mẫu câu trả lời nhanh).<br>**File:** `features/support/ui/support-admin-view.tsx` (khung `workbench` 3 cột từ `xl+`: `Inbox lọc Chờ/Tất cả 300px` \| `Luồng Chat + chèn mẫu câu nhanh 1fr` \| `Cột Hồ sơ, Thiết bị, App Version & 5 dòng client_logs lỗi 24h của đúng học viên đó 300px`; dưới `xl` cột 3 mở bằng `Sheet`), tách `support-user-context-pane.tsx`.<br>**Kiểm chứng:** `support-admin-screen.test.tsx`, `pnpm verify:site --route /admin/support --final yes` sạch. | ✅ |
| `ADM-104` | **Duyệt 1-Click cho `/admin/stories/comments` & Hàng đợi Báo lỗi Câu hỏi TOPIK** | `ADM-100` | M | P0 | **Sổ màn:** Cập nhật `SCR-A-STORY-COMMENTS` và `SCR-A-EXAM-REPORT` (đưa nút duyệt nhanh ra ngoài dòng, giữ `ConfirmDialog` cho Xoá/Cấm).<br>**File:** `features/stories/ui/comment-moderation-view.tsx` (mở từ `form 720px` lên `standard 1248px`; hiện đoạn truyện gốc cạnh bình luận + lý do báo cáo; đặt `ActionGroup` **`Giữ` · `Ẩn` · `Xoá / Cấm`** ngay trên dòng kèm phím tắt `J/K`), và đồng bộ luồng lọc báo lỗi mở ở `features/exam-authoring/ui/exam-report-view.tsx`.<br>**Kiểm chứng:** `comment-moderation.contract.test.tsx`, `exam-report-screen.test.tsx`, `pnpm verify:site` trên cả 2 route sạch. | ✅ |

### Giai đoạn B — Đợt 2 (`P1`): Nền Bảng Mật độ cao & Split-Pane Workbenches Sản xuất Nội dung

| ID | Tên WP | Phụ thuộc | Cỡ | Prio | Sổ màn hình, File tác động & Tiêu chí nghiệm thu (AC / DoD) | TT |
|---|---|---|---|---|---|---|
| `ADM-201` | **Nâng cấp `DataTable` Compact (`40px`) + `QuickInspectSheet` & Chuẩn hoá `/admin/ebooks` sang `DataTable`** | `ADM-100` | M | P1 | **Sổ màn:** Cập nhật `SCR-A-TABLE-ROW-VIEW` (điều hướng dòng `‹ Trước / Tiếp ›` bằng `↑/↓` trong `Sheet`) và `SCR-A-EBOOKS` (tìm kiếm, lọc Series/Trạng thái, phân trang).<br>**File:** `shared/ui/data-table/data-table.tsx` (biến thể `density="compact"` cao `40px` hiện 18–22 dòng/màn laptop, highlight dòng đang chọn), `data-table-row-view.tsx`, viết lại `features/ebooks/ui/admin-ebooks-list-view.tsx` bỏ `<Table>` thô sang `DataTable` + `DataTableToolbar`.<br>**Kiểm chứng:** `data-table.test.tsx`, test `/admin/ebooks`, `pnpm verify:site --route /admin/ebooks --final yes` sạch. | ✅ |
| `ADM-202` | **Split-Pane IDE cho Soạn Chương Ebook (`/admin/ebooks/$ebookId/chapters/$chapterId`)** | `ADM-201` | M | P1 | **Sổ màn:** Cập nhật `SCR-A-EBOOK-CHAPTER` (state Tabs soạn Nguồn/Dịch/Media & Lỗi Zod song song Preview).<br>**File:** Cải tổ `features/ebooks/ui/admin-ebook-chapter-view.tsx` & `admin-ebook-chapter-preview.tsx` sang `workbench` 2 nửa ngang `calc(100dvh - 3rem)` từ `lg+`: **Trái** gom `Tabs` (`JSON Nguồn` · `JSON Bản dịch` · `Media R2 & Lỗi Zod`) + thanh trạng thái `candidate_hash`/`exerciseVersion` và nút Xuất bản ghim đầu; **Phải** ghim cố định Preview chuyển nhanh `360 / Desktop` và `Sáng / Tối / Sepia`.<br>**Kiểm chứng:** Test màn soạn chương Ebook, `pnpm verify:site` trên sample route chương Ebook sạch. | ✅ |
| `ADM-203` | **Workbench 3 Cột cho Ngân hàng & Soạn Đề TOPIK (`/admin/exams` & `/admin/exams/$examId`)** | `ADM-201` | L | P1 | **Sổ màn:** Cập nhật `SCR-A-EXAMS` (tab lọc trạng thái nhanh gồm *Có báo lỗi*) và `SCR-A-EXAM` (soạn inline cạnh khung xem trước).<br>**File:** `features/exam-authoring/ui/exams-view.tsx` (tab trạng thái + tiến độ câu đủ đáp án/media + nút `Thử đề` 1 chạm); `features/exams/ui/authoring-view.tsx` & `authoring-group-panel.tsx` (khung `workbench` 3 cột từ `xl+`: `Cây Nhóm câu & đèn kiểm lỗi 240px` \| `Form Lexical + Đáp án + Chọn Media inline 1fr` \| `Live Learner Preview 420px`, giảm bật tắt `Dialog` lồng nhau; dưới `xl` cột Preview thu vào tab/drawer).<br>**Kiểm chứng:** `authoring-view.test.tsx`, `authoring-group-flow.test.tsx`, `pnpm verify:site` cho `/admin/exams` và `/admin/exams/$examId` sạch. | ✅ |
| `ADM-204` | **Kho Media Cloudflare R2 Trực quan (`/admin/content/media`): Grid View + Inline Audio + Batch Dropzone** | `ADM-201` | M | P1 | **Sổ màn:** Cập nhật `SCR-A-CONTENT-MEDIA` & `SCR-A-MEDIA-UPLOAD` (state chuyển đổi `Bảng ↔ Lưới Thumbnail`, phát audio tại dòng, thanh Publish hàng loạt).<br>**File:** `features/media/ui/media-view.tsx`, tách `media-grid-view.tsx` (lưới thumbnail tỷ lệ cố định `CLS = 0` + badge trạng thái sử dụng) và `media-inline-audio.tsx` (nút `▶ / ⏸` nghe kiểm tra file `.mp3` ngay trên dòng), nâng cấp kéo-thả upload nhiều file tự gán `Module + Đối tượng` đang lọc (tôn trọng giới hạn 20 vé mở `EB12`).<br>**Kiểm chứng:** `media-screen.test.tsx`, `pnpm verify:site --route /admin/content/media --final yes` sạch. | ✅ |
| `ADM-205` | **Đồng bộ Split-Preview cho Bộ thẻ mẫu (`/admin/content/decks/$deckId`) & Truyện (`/admin/stories/$storyId`)** | `ADM-201` | M | P2 | **Sổ màn:** Cập nhật `SCR-A-CURATED-DECK` & `SCR-A-STORY-CHAPTER` (nếu bổ sung chế độ xem trước song song).<br>**File:** `features/content/ui/curated-deck-view.tsx` (mật độ danh sách thẻ gọn + thẻ xem trước `StudyCard` ghim bên phải từ `lg+` + bảng lỗi nhập CSV/Excel rõ dòng), `features/stories/screens/admin-chapter-screen.tsx` (soạn chương *Viết liền / Theo khối* cạnh khung xem trước trang đọc & từ chú giải ở `xl+`).<br>**Kiểm chứng:** Test của `curated-deck-screen` & `admin-chapter-screen`, `pnpm verify:site` trên 2 route sạch. | ✅ |

### Giai đoạn C — Đợt 3 & Đợt 4 (`P2`/`P3`): Users, Device Logs, Vỏ Cấu hình & Cổng Tổng

| ID | Tên WP | Phụ thuộc | Cỡ | Prio | Sổ màn hình, File tác động & Tiêu chí nghiệm thu (AC / DoD) | TT |
|---|---|---|---|---|---|---|
| `ADM-301` | **Làm lại `/admin/users` với Quick-Inspect User `Sheet` (`480px`)** | `ADM-201` | M | P2 | **Sổ màn:** Cập nhật `SCR-A-USERS` (chip lọc trạng thái nhanh + `Sheet` xem/thao tác nhanh trên dòng bên cạnh trang `/admin/users/$userId`).<br>**File:** `features/accounts/ui/users-view.tsx` & tách `user-quick-sheet.tsx` (bảng compact; bấm dòng mở `Sheet` `480px` hiện hồ sơ, role badges, lần đăng nhập cuối, lỗi thiết bị 24h, nút cấp/thu hồi role hoặc vô hiệu hoá có `ConfirmDialog`, duyệt nhanh bằng `↑/↓` không mất bộ lọc bảng).<br>**Kiểm chứng:** `users-screen.test.tsx`, `pnpm verify:site --route /admin/users --final yes` sạch. | ✅ |
| `ADM-302` | **Nâng cấp `/admin/logs` & `/admin/audit`: Biểu đồ 24h Error Spike + JSON Context Viewer** | `ADM-201` | M | P2 | **Sổ màn:** Cập nhật `SCR-A-LOGS` & `SCR-A-AUDIT` (dải biểu đồ lỗi 24h + nút chép JSON context).<br>**File:** `features/admin/ui/logs-view.tsx` (thêm dải **24h Error/Warning Histogram** cao `64px` nhận diện nhanh bản build phát sinh lỗi hàng loạt; lọc 1 chạm theo `appVersion`/`device`; hiển thị JSON context dễ đọc có nút `Sao chép JSON`), áp mật độ compact cho `features/admin/ui/audit-view.tsx`.<br>**Kiểm chứng:** `logs-screen.test.tsx`, `audit-screen.test.tsx`, `pnpm verify:site` cho `/admin/logs` & `/admin/audit` sạch. | ✅ |
| `ADM-401` | **Đồng bộ vỏ `AdminFrame` & Mật độ Compact cho Nhóm Trang Cấu hình Ít dùng** | `ADM-201` *(D5)* | S | P3 | **File:** Chỉ áp `adminPageVariants` compact và `DataTable` compact cho `/admin/catalogue`, `/admin/roles`, `/admin/organizations`, `/admin/content/tags`, `/admin/content/sources`, `/admin/settings`, `/admin/premium`. **Không viết lại logic form, dialog hay RPC.**<br>**Kiểm chứng:** `pnpm verify:site` sạch 100% trên cả 7 route cấu hình ở `360` & `1440` (Sáng/Tối). | ✅ |
| `ADM-402` | **Cổng Nghiệm thu Toàn Site & Regression Gate Trước Merge** | Mọi WP trên | M | P0 | **Kiểm chứng tổng thể sau khi gộp `origin/main` mới nhất:**<br>1. Sổ màn: `python3 -m ui_inventory registry --check && python3 -m ui_inventory validate && python3 -m ui_inventory routes --site all --check` *(ĐẠT sau Wave 4B)*.<br>2. Cổng code & DB: `pnpm gate --base origin/main` *(ĐẠT sau Wave 4B: `typecheck`, `lint` + `check-structure` + `check-ui` + `showcase-coverage` + `unused-messages`, 770 file unit test, `test:db`, `web-build`, `scripts`, `tools`, `registry`)*.<br>3. Cổng hình học: 6/6 route trọng điểm (`/admin`, `/admin/logs`, `/admin/stories/comments`, `/admin/content/media`, `/ebooks`, `/stories`) sạch với `verify:site --final yes`; còn chạy quét toàn site `--site all --final yes` trước khi merge *(e2e Playwright đang tắt)*. | 🔶 |

---

## 5. Chi tiết Work Packages — Mũi 2: Cải tiến Phẫu thuật `Common` & `Client Site` (`CMN` / `CLT`)

| ID | Tên WP | Phụ thuộc | Cỡ | Prio | Sổ màn hình, File tác động & Tiêu chí nghiệm thu (AC / DoD) | TT |
|---|---|---|---|---|---|---|
| `CMN-01` | **Tokens OKLCH 9 Hộp SRS (`--srs-box-0..8`), `.scheme-sepia` & Cập nhật `/dev` Showcase** | — *(D4)* | S | P0 | **File:** `apps/web/src/index.css` (9 cặp token `--srs-box-0..8` + `-foreground` cho `:root`/`.dark` đạt `≥ 4.5:1`; `.scheme-sepia` giấy ấm `#F6EFE2`/mực `#2B2118` phạm vi vùng đọc; khai báo trong `@theme inline`), dựng `shared/ui/objects/srs-maturity-badge.tsx` (kèm glyph SVG 9 nấc), thêm mẫu lên `/dev` (`app/dev/showcase-foundations.tsx`, `showcase-objects.tsx`).<br>**Kiểm chứng:** Mở rộng test `tokens-contrast` phủ 9 hộp & `.scheme-sepia`, `showcase-coverage.mjs` PASS, `check-ui.mjs` PASS. | ✅ |
| `CLT-01` | **Cân đối 5 Tab Mobile (Khôi phục `Lớp học`) & Giảm chật `TopBar` Desktop** | — *(D1)* | M | P1 | **Sổ màn:** Cập nhật `SCR-C-SHELL`, `SCR-C-EBOOKS`, `SCR-C-STORIES` cho thanh chuyển nhanh `Sách ↔ Truyện` và tab `Lớp học` trên điện thoại.<br>**File:** `app/shell/nav-map.ts` & `app/shell/learner-frame.tsx` (`PHONE_TAB_AREAS` đúng 5 tab: `Hôm nay`, `Bộ thẻ`, `Luyện thi`, `Đọc`, `Lớp học`; lưu tab đọc gần nhất và đặt Segmented Switcher 1 chạm đầu `/ebooks` & `/stories`; chống chật `TopBar` ở `md`–`lg` và cỡ chữ `xl`).<br>**Kiểm chứng:** `nav-map.test.ts`, `learner-frame.test.tsx`, `pnpm verify:site` trên `/study`, `/ebooks`, `/stories`, `/classes` sạch ở `360×640` & `1440` (`md`/`xl`). | ✅ |
| `CLT-02` | **Áp Phổ độ chín 9 Hộp SRS vào `BoxLadder`, Thanh đầu Màn Ôn & Chi tiết Bộ thẻ** | `CMN-01` | S | P1 | **File:** `features/study/ui/box-ladder.tsx` (dùng phổ màu & nhãn 9 hộp theo `position 0, 1..7, 100`, giữ `Motion` `layoutId` + `useReducedMotion`), màn Ôn tập SRS hiện huy hiệu hộp hiện tại & phản hồi thăng hộp khi đúng, cộng thanh phân bố 9 hộp gọn ở `/decks/$deckId`.<br>**Kiểm chứng:** `box-ladder.test.tsx`, `pnpm verify:site` trên `/decks/$deckId` và `/decks/$deckId/review` sạch, giữ `≤ 4` cỡ chữ điện thoại. | ✅ |
| `CLT-03` | **Thu gọn Header `EbookReaderView` thành Thanh Dính Mỏng & Bật Nền đọc Sepia cho Sách/Truyện** | `CMN-01` | M | P1 | **Sổ màn:** Cập nhật `SCR-C-EBOOK-READER` và `SCR-C-STORY-READER` (nền đọc `Sáng / Tối / Sepia` trong Popover `Aa`, thanh đọc gọn trên Ebook).<br>**File:** `features/ebooks/ui/ebook-reader-view.tsx` & `ebook-font-size-popover.tsx` (thay khối `<header>` dày nhiều `Select` bằng **Compact Sticky Reader Bar** đồng bộ `features/stories/ui/reader-bar.tsx`, gom chọn Trang/Chương/Dịch/Cỡ chữ/Sepia/Tải offline vào Popover/Sheet gọn), bổ sung công tắc `.scheme-sepia` vào `features/stories/ui/reader-settings-popover.tsx`.<br>**Kiểm chứng:** Test `ebook-reader-view` & `reader-view.test.tsx`, `pnpm verify:site` trên route đọc Sách & Truyện sạch ở `360×640` & `1440`. | ✅ |
| `CLT-04` | **Khoá `visualViewport` (`--vvh`) cho Màn `Fill` khi Mở Bàn phím Hệ thống (OS IME)** | — | S | P2 | **File:** Tạo `shared/hooks/use-visual-viewport-height.ts` (chỉ gắn listener `window.visualViewport` khi input text active và `HangulKeyboard` đang đóng, ghi biến `--vvh`), áp vào `features/study/ui/session-frame.tsx` & `fill-game.tsx` để giữ câu hỏi nghĩa + ô gõ (`≥ 16px`) + thanh `Kiểm tra` trọn trên bàn phím ảo iOS/Android.<br>**Kiểm chứng:** `use-visual-viewport-height.test.ts`, `fill-game.test.tsx`, `pnpm verify:site` trên `/decks/$deckId/learn` sạch. | ✅ |
| `CLT-05` | **Popover Trạng thái Đồng bộ PowerSync & Kho Gói Ngoại tuyến trên Khung Học** | — | S | P2 | **Sổ màn:** Đăng ký `SCR-C-SYNC-POPOVER` (cha `SCR-C-SHELL`) trong `docs/screens/*.yaml`.<br>**File:** `app/shell/use-frame-sync.ts` & `shared/ui/app/sync-status-popover.tsx` (chỉ báo tinh tế khi `offline`/`syncing`/`error`, tự ẩn khi `synced`; bấm mở `Popover` hiện số thay đổi đang chờ đẩy từ SQLite và số Đề thi/Sách đã tải ngoại tuyến trên máy).<br>**Kiểm chứng:** `sync-status-popover.test.tsx`, `learner-frame.test.tsx`, `pnpm verify:site --route /study --final yes` sạch. | ✅ |

---

## 6. Lộ trình Gom PR Triển khai Đề xuất

| PR | Gói WP | Giá trị giao ngay sau merge |
|---|---|---|
| **PR #1** | `ADM-100` + `ADM-101` + `ADM-102` | Lên sóng ngay **Khung `AdminFrame` Studio mới + Trang `/admin` Dashboard Điều hành** |
| **PR #2** *(song song PR #1)* | `CMN-01` + `CLT-01` + `CLT-02` + `CLT-03` | Khôi phục `Lớp học` trên 5 tab Mobile, phổ 9 Hộp SRS, thanh đọc Ebook gọn & chế độ giấy ấm Sepia |
| **PR #3** | `ADM-103` + `ADM-104` | Helpdesk 3 cột có Device Logs tại `/admin/support` + Duyệt bình luận & báo lỗi đề 1-Click |
| **PR #4** | `ADM-201` + `ADM-202` + `ADM-203` + `ADM-204` + `ADM-205` | `DataTable` compact + toàn bộ Split-Pane Workbenches (Ebook IDE, Đề TOPIK 3 cột, Media R2 Grid/Audio, Curated/Stories) |
| **PR #5** | `CLT-04` + `CLT-05` + `ADM-301` + `ADM-302` + `ADM-401` + `ADM-402` | Hoàn tất Users Quick-Sheet, Logs 24h Histogram, vỏ Cấu hình, IME Viewport, Sync Popover & Full Site Gate |

# Kiến trúc frontend (`apps/web/src`)

App web là React 19 + Vite + TanStack Router; giao diện vẽ bằng shadcn (điều khiển trong `components/ui`), thẻ HTML gốc và Tailwind với token ([`DESIGN.md`](../../DESIGN.md), [ADR-0006](decisions/0006-shadcn-presentation-layer.md)); dữ liệu đọc/ghi qua PowerSync (SQLite cục bộ) đồng bộ với Supabase ([`offline-sync.md`](offline-sync.md)). Tài liệu này là bản mô tả kiến trúc hiện hành; luật được máy kiểm `scripts/check-structure.mjs` (trong `pnpm lint`) và `src/architecture-guard.test.ts` giữ, chi tiết từng luật ở skill `.claude/skills/folder-architecture/SKILL.md`.

## Các khối

```
routes/            file route của TanStack Router; mỏng, chỉ khai báo route và nối tới app/ hoặc features/*/screens
components/ui/     component shadcn (nút, ô nhập, chọn, hộp thoại, menu, sheet, tab, bảng); không import từ features/
app/               vỏ ứng dụng: providers, shell (điều hướng), layout, auth, routing, pwa
features/<x>/      một khả năng nghiệp vụ phẳng (accounts, organizations, wallet, media, content, exam-authoring, exams, classes, decks, study…); Learner, Teacher và Admin dùng chung business module, không tách features/client/ hay features/admin/<subfeature>/
shared/            dùng chung nhiều feature: ui/, hooks/, lib/, stores/, styles/, logging/, errors/
infrastructure/    nối ra ngoài: supabase (kể cả useServerRead/useServerList), powersync, capacitor, push, spreadsheet (kể cả useTableFile), logging
l10n/              chuỗi hiển thị (vi là nguồn, en phải đủ khoá)
```

Hướng import đi một chiều: `routes → app → features → shared / infrastructure / l10n` (`infrastructure → shared`, `shared → l10n`). Feature khác chỉ import nhau qua `@/features/<x>` (file `index.ts`), không import sâu và không vòng. Các business module (`features/<x>`, `x !== admin`) **không được import `features/admin`** (luật `I3`, [ADR-0002](decisions/0002-flat-business-features-and-layer-boundaries.md)); chỉ `app/` và `routes/` ghép nối site quản trị.

## Bên trong một feature

Mỗi feature có tối đa sáu thư mục phẳng (`domain`, `data`, `stores`, `hooks`, `ui`, `screens` — giữ `ui/` và `screens/` phẳng, chưa tạo subfolder theo vai trò); ma trận phụ thuộc nội bộ do luật `I2`, `D1`, `U1–U4` của `scripts/check-structure.mjs` khóa:

| Thư mục | Việc | Được import (cùng feature) | Không được import |
|---|---|---|---|
| `domain/` | Luật nghiệp vụ, kiểu, hàm thuần | `domain/` | React, `data/`, `stores/`, `hooks/`, `ui/`, `screens/`, `infrastructure/`, `@supabase/*`, `@powersync/*`, mọi gói `@tanstack/*` (router, router core, query); cấm cả `import type` (I2 đọc cả kiểu ở hàng này) |
| `data/` | Đọc/ghi: repository, RPC, SQL đóng gói (`data/sql/*.sql`) | `domain/`, `data/` (+ `infrastructure/`) | `stores/`, `hooks/`, `ui/`, `screens/`, `components/ui`, `shared/ui` |
| `stores/` | Zustand cho trạng thái tạm của giao diện | `domain/`, `stores/` | `data/`, `hooks/`, `ui/`, `screens/` |
| `hooks/` | Logic có React: trạng thái, effect, form, truy vấn sống, mutation | `domain/`, `data/`, `stores/`, `hooks/` | `ui/`, `screens/`, `components/ui`, `shared/ui` |
| `ui/` | **Chỉ vẽ**: nhận props, vẽ bằng `components/ui`, `shared/ui`, thẻ gốc và Tailwind theo token, gọi lại handler | `domain/`, `stores/`, `ui/` | giá trị từ `data/`, `infrastructure/`, router và query của TanStack (`@tanstack/react-router`, `router-core`, `history`, `react-query`, `query-core`), Supabase, `hooks/`, `screens/` (liên kết trong app vẽ bằng `AppLink` của `shared/ui`, không import router trong `ui/`) |
| `screens/` | Nối một route: lấy dữ liệu bằng hook, đưa xuống `ui/` | mọi tầng của feature | `components/ui`, `shared/ui` |

Trong feature không có thư mục `components/` (chỉ có `src/components/ui` của shadcn): thứ gì vẽ thì ở `ui/`, logic hay provider ở `hooks/`, màn nối nhiều phần ở `screens/`. Một file trong `ui/` hoặc là component (`.tsx`), hoặc là `*-types.ts` (kiểu của props), hoặc là hook trình bày `use-*.ts` (dịch chuỗi, dựng href; không chạm `data/` hay router), hoặc là file phục vụ giao diện có import `components/ui`, `shared/ui` hay gói icon (bảng icon `*-icons.ts`, hàm ánh xạ sang icon). Hàm tính toán thuần, schema, model của danh sách nằm ở `domain/`. Cỡ file tối đa 300 dòng logic (không tính comment, câu `import`, dòng trống).

## Thêm một màn

1. Đăng ký vào sổ màn (`docs/screens/*.yaml`), sinh lại `screen-registry.md`.
2. Route trong `routes/…`; trang chỉ nối tới `features/<x>/screens/<màn>-screen.tsx`.
3. `screens/`: gọi hook (`hooks/`), đưa kết quả xuống view trong `ui/`. Không import `components/ui`, `shared/ui` ở đây.
4. `ui/`: dựng view theo `DESIGN.md` và skill `ui`: điều khiển từ `components/ui`, vật thể và khối dùng chung từ `shared/ui`, bố cục bằng thẻ gốc và Tailwind theo token, chuỗi qua `useT()`.
5. Logic mới đặt ở `domain/` (nếu thuần) hoặc `hooks/`; đọc/ghi ở `data/`. Test cạnh file.

## `shared/ui`

Vật thể và khối dùng chung nhiều feature (thẻ học, tờ đề, bìa truyện, vé lớp, thanh hộp ôn, khung màn, hộp thoại xác nhận…), dựng trên `components/ui` và Tailwind theo token; tên theo **vai trò**, không mang tên thư viện, không mang mô-típ hoa (`bloom`, `blossom`, `petal`; [ADR-0007](decisions/0007-remove-flower-motif.md)). Viết mới trong M24 ([ADR-0006](decisions/0006-shadcn-presentation-layer.md)). Không import từ `features/`.

## Âm thanh khi app bị ẩn

Chủ dự án chốt 2026-12-22: mỗi trình phát tệp âm thanh có một chính sách nền, chọn qua factory `createAudioBackgroundStrategy` (`shared/lib/audio-background.ts`) và nối vào React bằng hook `useAudioBackground` (`shared/hooks/use-audio-background.ts`).

| Chính sách | Khi app bị ẩn | Đang dùng ở |
|---|---|---|
| `keep-playing` (mặc định) | Phát tiếp | Ebook, nghe thử tệp ở trang quản trị |
| `pause-and-hold` | Gọi `hold()` của trình phát, không cho bắt đầu phát lúc đang ẩn | Khu thi (`ExamAudio` qua `useAudioHold`, luật TPK-CLI-58) |

- **Trình phát mới:** gọi `useAudioBackground({ hold })`, `hold` là cách riêng của trình phát đó để dừng và lưu trạng thái; kiểm `mayStart()` trước khi phát.
- **Đổi hành vi một chỗ:** truyền `policy`. Ebook nhận qua `useEbookAudio({ backgroundPolicy })`.
- **Chính sách mới:** thêm tên vào `AudioBackgroundPolicy` và một mục trong `STRATEGIES`; thiếu mục thì typecheck đỏ.
- Máy kiểm: `shared/hooks/audio-background.contract.test.ts` đỏ khi có `<audio>` hoặc `new Audio()` không qua hook; ngoại lệ ghi kèm lý do trong test. Giọng đọc của máy (`speechSynthesis`) chưa đi qua cơ chế này.

## Việc chưa xong (ghi để không quên)

- `scripts/structure-baseline.json` còn 5 mục, đều do M24 bước 0b: bốn file chỉ chứa kiểu trong `ui/` (U3: `exam-authoring/ui/new-exam-dialog.ts`, `exams/ui/exam-ui.ts`, `study/ui/session-resume-dialog.ts`, `study/ui/study-game-settings-dialog.ts`) và `notifications/domain/sync-notification.ts` đọc bảng ở `shared/ui/app/sync-status-meta.ts` (U2). Chúng tồn tại vì `hooks/`, `domain/` không đổi trong M24; màn mới ở bước 2 thay các file giữ chỗ này.
- I2 ngoài `domain/` (`data/`, `stores/`, `hooks/`) tạm thời chỉ đọc import giá trị, vì còn 4 chỗ `hooks/` → `ui/` bằng `import type`: `exam-authoring/hooks/use-exam-editor.ts:34`, `exams/hooks/use-exam-hub.ts:3`, `study/hooks/use-resumable-session.ts:6`, `study/hooks/use-session-controls.ts:12`. Cả 4 lấy kiểu từ đúng 4 file kiểu giữ chỗ U3 ở baseline trên; khi các kiểu đó dời khỏi `ui/` thì cho I2 đọc `import type` ở mọi hàng (bỏ test ghim "outside domain/ the matrix still reads value imports only" trong `scripts/check-structure.test.mjs`). Sổ lỗi `2026-12-12-m24-review-domain-type-import`.

Lịch sử các đợt audit kiến trúc trước đây ở [`docs/archive/architecture-audit.md`](../archive/architecture-audit.md); chỉ để tra, không phải nguồn của việc mới.

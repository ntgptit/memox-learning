# Rà soát dự án 2026-12-12: kết quả

Bản ghi của đợt rà soát toàn repo do chủ dự án yêu cầu ngày 2026-12-12. Kế hoạch khắc phục: [`2026-12-12-audit-remediation.md`](2026-12-12-audit-remediation.md). Log, ảnh và dữ liệu thô: [`docs/process/audit-2026-12-12/`](../process/audit-2026-12-12/README.md).

Cùng ngày, chủ dự án yêu cầu kết hợp với review chéo M24 (nhánh `review/m24-cross-review`). Phần đối chiếu nằm ở mục "Đối chiếu với review chéo M24" cuối file; thứ tự làm chung, quyết định đã chốt và cách chạy nằm ở [`2026-12-12-remediation-roadmap.md`](2026-12-12-remediation-roadmap.md).

- **Commit được rà:** `main` `71ca6458` (2026-12-12 14:10 KST). Phần soát lại để lập kế hoạch chạy trên `f08f58b8` (chỉ khác 3 file tài liệu).
- **Môi trường:** sandbox cloud 2 nhân, Node 22.23.5, pnpm 12.18.0, PostgreSQL 16, Chromium của Playwright 1.63.0.
- **Giới hạn của môi trường:** `cdn.sheetjs.com` bị chặn, nên `xlsx` được cài từ bản `@e965/xlsx@0.20.3` trên npm chỉ để chạy kiểm chứng (lockfile chỉ đổi mục `xlsx`, đã hoàn nguyên). Màn được đo bằng dữ liệu seed trong Chromium headless, không phải máy thật.

## Kết luận

Phần lõi kỹ thuật khỏe: mọi cổng kiểm của repo đều qua. Điểm yếu nằm ở vận hành và quy trình: lịch sử migration production lệch tên file, kiểm giao diện nằm ngoài gate nên `main` đỏ ở 2 màn, tài liệu nguồn sự thật lệch code, và 98% dung lượng repo không phải sản phẩm.

Sau khi đối chiếu với review chéo M24, câu "mọi cổng kiểm đều qua" phải đọc kèm một giới hạn: cổng kiểm qua không có nghĩa là hết lỗi. 20 trong 22 mục của review còn trên `main`, gồm 3 lỗi dữ liệu ở khu thi và 2 hộp thoại không dùng được trên điện thoại thấp; không cổng nào bắt các mục này. Đợt rà soát đã chụp đúng hai màn có lỗi của review (Tổng quan quản trị, màn đọc chương) mà không thấy lỗi (mục "Mỗi đợt bỏ lọt gì").

## Quy mô

| Hạng mục | Số đo |
|---|---|
| Repo | tạo 2026-11-04 (38 ngày); khoảng 3.750 commit trên `main` (`claude` 2.731, `ntgptit` 1.021); 743 PR đã merge; 107 nhánh trên remote |
| Web (`apps/web/src`) | 29 feature, 98 file route; 1.253 file nguồn (88.705 dòng); 569 file test (42.535 dòng trong `src`); 232 file SQL đóng gói |
| Backend | 232 migration (27.841 dòng); 103 bảng trên production, đều bật RLS; 459 routine (393 `SECURITY DEFINER`); 82 file test SQL; 4 Edge Function; 13 sync stream |
| Sổ đăng ký | 194 màn (183 `EXISTING`), 1.097 state, 691 hành động |
| Sổ lỗi | 415 mục từ 2026-11-24: 400 `FIXED`, 2 `OPEN`; do chủ dự án bắt 162 (39%) |
| Công cụ | `scripts/` 57 file (10.149 dòng) và 36 file test; `tools/` khoảng 10.600 dòng Python; 23 skill, 3 hook |

## Đã chạy

| Bước | Kết quả | Thời gian | Log |
|---|---|---|---|
| web typecheck | qua | 9,4 s | `runs/typecheck.txt` |
| web lint (oxlint và 5 máy kiểm) | qua | 5,4 s | `runs/lint.txt` |
| web unit | 569 file; 4.418 test qua, 1 expected fail | 312,7 s | `runs/test.txt` |
| web build và kiểm bundle | qua | 15,1 s | `runs/build.txt` |
| scripts | 530 test qua | 35,5 s | `runs/test-scripts.txt` |
| Edge Function (typecheck, lint, test) | 183 test qua | 3,1 s | `runs/edge-check.txt` |
| `test:db` | 232 migration, 80 test SQL, các ca đồng thời: qua | 19,0 s | `runs/test-db.txt` |
| tools | defect-log 76, qa-artifacts 19, ui-inventory 70 test qua | — | `runs/tool-*.txt` |
| `test:sp`, test của hook | qua | — | `runs/test-sp.txt`, `runs/hooks-test.txt` |
| `verify:screen` toàn site, `--loop yes` | 153 dòng: 149 sạch, 4 đỏ | 8 phút 03 s | `runs/vs-site.txt` |
| `verify:screen --final yes` cho 8 route | 6 sạch, 2 đỏ | — | `runs/vs-learner.txt`, `runs/vs-shots.txt` |
| Supabase (chỉ đọc) | `list_migrations`, `list_tables` | — | `data/server-migrations.json` |

Chạy thêm khi đối chiếu với review chéo M24, trên `f08f58b8` (code của `apps/web`, `scripts/`, `supabase/` giống `71ca6458`):

| Bước | Kết quả | Thời gian | Log |
|---|---|---|---|
| Bài thử đỏ của T3 (`docs/process/m24-cross-review/t3/*.test.ts`) với code `main` | 3/3 đỏ đúng như review mô tả: CODE-001, CODE-003, CODE-004 | 1,3 s | `runs/cross-check-t3-on-main.txt` |
| `verify:screen --final yes` toàn site | 153 dòng: 149 sạch, 4 đỏ, đúng 4 dòng của lượt `--loop`; 5 route có cảnh báo P7 ở 1440 | 19 phút 38 s | `runs/cross-check-site-final.txt` |
| `verify:screen` cho 7 route của UI-C-010 và UI-A-008, `--final yes` rồi `--widths 768,1024` | P7 chỉ còn là cảnh báo; số đo ở mục "Số đo mới trên `main`" | 1 phút 36 s; 1 phút 15 s | `runs/cross-check-p7-final.txt`, `runs/cross-check-p7-tablet.txt` |
| `verify:screen` ở 360×640: hộp Khoảng ôn (`--click`), wizard soạn nhóm câu (`?write=true`) | Hộp tràn khung nhìn ở cả hai; máy không báo lỗi vị trí nào | 5 s; 4 s | `runs/cross-check-dialog-640.txt`, `runs/cross-check-wizard-640.txt`, 2 ảnh `shots/cross-check_*` |
| `verify:screen --text-size xl --widths 360` cho 6 route | 0/6 sạch | 54 s | `runs/cross-check-xl-sample.txt` |
| `node scripts/check-structure.mjs` sau khi gộp nhánh review | OK, 5 mục baseline, không mục mới | — | — |

## Chưa chạy

- E2E (đang tắt theo `AGENTS.md`).
- `verify:screen` toàn site ở 360×640 và ở cỡ chữ Rất lớn. Review chéo đã chạy hai lượt này ở 1f133bae; trên `main` chỉ đo mẫu 6 route ở cỡ Rất lớn.
- Windows: UI-C-001, UI-C-002 được kiểm bằng đọc code và `pnpm test:scripts` trên Linux.
- PowerSync thật: CODE-002 được kiểm bằng đọc `sync-config.yaml` và trigger, như review.
- Máy thật, bản production trên Vercel, cấu hình PowerSync và Edge Function đang deploy.
- Supabase advisor.

## Điểm mạnh

- Ranh giới tầng do máy giữ: `architecture-baseline.json` có 0 import sâu, 0 vòng phụ thuộc, 0 dòng SQL rải rác; `structure-baseline.json` còn 5 ngoại lệ. Giới hạn, theo CODE-004 của review chéo: luật I2 không đọc `import type`, nên hai file `domain/` nhập kiểu từ `@supabase/supabase-js` và `@tanstack/react-router` mà máy vẫn báo sạch.
- Database: 103/103 bảng bật RLS; 459/459 routine đặt `SET search_path TO ''`; có `REVOKE` khỏi `PUBLIC, anon`; metadata `access:` trong comment của từng routine.
- Client và server được kiểm khớp: schema parity, validator snapshot Zod với SQL, 31 case chấm thi dùng chung. Giới hạn, theo CODE-002: phép kiểm khớp so tên bảng và cột của sync stream, không so điều kiện lọc dòng, nên hai bảng con của lượt thi vẫn mang dữ liệu lượt thử xuống máy mà test xanh.
- Không có secret trong file được track (quét mẫu khoá; chỉ thấy giá trị public và dữ liệu test).

## Vấn đề

### 1. Lịch sử migration production lệch repo

- Server 232 dòng, repo 232 file, tên khớp hết. 115 dòng mang `version` theo giờ áp qua MCP (file từ `20261127…` tới `20261212…`). Bảng đầy đủ: `data/migration-version-mismatches.md`.
- `docs/runbooks/production.md` §1 bước 2 yêu cầu sửa `version` ngay sau khi áp, nếu không `supabase db push` sẽ áp lại.
- Cùng nhóm rủi ro: một project Supabase vừa dev vừa production, gói Free. Production hiện chỉ có vài tài khoản (`study_settings` 3 dòng, `user_profiles` 1 dòng).

### 2. Kiểm giao diện nằm ngoài gate

- `pnpm gate --all` có 12 bước, không bước nào đo màn; vùng `verify-screen` của gate chỉ chạy test của script.
- `/study` đỏ ở 3 trong 7 dòng của danh sách sinh, gồm cả dòng mặc định `--seed library`: `dead space … between 149 px at band/hero2/txt` (ngưỡng 128 px) ở 1440, trên slide "thẻ đến hạn" và "thẻ mới". Sổ lỗi `2026-12-12-learn-hero-reserved-space-shows-as-gaps` ghi `--final /study` clean.
- `/decks/…d010` (`--seed tree --states data`) đỏ luật 4: `D groups 16 px apart, 12 px inside` ở 1440 (`deck-detail-view.tsx:153–154`).
- Khoảng trống ở hero trùng một hành vi đã đăng ký bị mất: `ST-C-HOME-NEXT-REVIEW` (`screen-states.yaml:452`) và `business-rules.md:612` ghi slide Ôn tập có tối đa 3 bộ gốc nhiều thẻ đến hạn nhất. Domain đã tính (`home-plan.ts:73`); `features/home/ui` không đọc `next.decks`.
- 473/1.097 state khai `verify: e2e` hoặc `e2e+visual`, trong khi e2e tắt từ 2026-11-17.
- Hai lượt đo nhỏ có ít nhất 35 kết nối tới PowerSync thật không bị `cutBackend` chặn (proxy của sandbox từ chối).

### 3. Vòng lặp giao diện

- 7 mốc (M17–M20, M22–M24) là làm lại giao diện trong 15 ngày. PR #585 (2026-11-27) xoá shadcn để sang Astryx; PR #750 (2026-12-11 UTC) gỡ Astryx về lại shadcn.
- Sổ lỗi: lớp `ui-regression` 127 mục; khu `home` 76 mục, 51 do chủ dự án bắt, 28 mục trong hai ngày 12-11 và 12-12.
- 8 màn chụp mới (ảnh ở `shots/`) nhất quán về token, chữ, vật thể. Chỗ yếu là desktop: `/exams` để trống nửa phải dải đầu và hàng dài 1200 px; `/study` dưới hero thưa.
- Probe `dead-space` chỉ đo khoảng trống dọc.
- Bốn loại màn của `DESIGN.md` chưa có khối bố cục trong `shared/ui`: gốc trang `max-w-312` 39 chỗ ở 24 file; gốc trang quản trị `max-w-300` 17 chỗ ở 16 file, 4 biến thể. `docs/process/ui-exemplars/list/` và `focus/` rỗng.

### 4. Tài liệu lệch code

| Chỗ | Đang ghi | Thực tế |
|---|---|---|
| `README.md:7` | design system là `docs/archive/design.md` | `DESIGN.md` |
| `README.md:9`, `AGENTS.md:5`, `docs/README.md:34`, `wbs.md:5`, `project-brief.md:60` | schema là baseline 22 bảng | 103 bảng; nguồn là `supabase/migrations/` và `supabase/schemas/` |
| `README.md:13` | pnpm 10 | pnpm 12.18.0 |
| `README.md:19` | `/ui-kit` | `/dev` |
| `README.md:27` | lint là oxlint | oxlint và 5 máy kiểm |
| `AGENTS.md:93` | RPC `submit_client_logs` | `fc_admin_submit_client_logs` |
| `project-brief.md:33–34` | Cloudflare Pages / Vercel; CI/CD GitHub Actions | Vercel là production; CI chỉ chạy tay |
| `project-brief.md:44` | `features/*/components/` | `ui/` |
| `project-brief.md:73–74` | "đã áp 8 migration"; "App chưa kết nối" PowerSync | 232 migration; đã kết nối |
| `project-brief.md:81`, `:87`, `:116` | component `Sb*`; admin là `apps/admin` | `shared/ui`; admin chung app |
| `project-brief.md:97–99`, `:110` | D1 chờ xác nhận; D2, D3 "đề xuất"; R1–R6 mở | D3 hết hiệu lực (validator v1–v4, `repeat` v1); R6 đã có trong code; D1, R1, R3, R5 còn mở |
| `frontend.md:46–49` | `ui/`, `screens/`, `shared/ui`, `app/shell` đã xoá | đã viết lại đủ |
| `offline-sync.md:147–148` | `components/trial-exam-providers.tsx`, `components/download-exam-dialog.tsx` | `hooks/trial-exam-providers.tsx`, `ui/exam-start-dialogs.tsx` |
| `wbs.md:11`, `:84–124` | DoD theo `design.md` ở 360/768/1280; khối "Kiến trúc thư mục đích" | mô tả đầu tháng 11 |
| `wbs.md:601`, `:816` | 24.0b, 24.3 chờ gộp `main` | đã gộp ở PR #750 |
| `wbs.md:349`, `:365` | hai mục cùng số 14 | — |
| `wbs.md:466` | link tới `../process/art-direction.md` | file không có trong repo |
| `production.md:9` | lịch sử 36 dòng | 232 dòng |
| `apps/web/.env.example` | không có `VITE_VAPID_PUBLIC_KEY` | `.env.local` có |

### 5. Dung lượng repo

- Được track: 42.538 file, 823 MB. Ảnh trong `docs/` 456 MB (3.256 file); `apk/` 321 MB (33.743 file); code sản phẩm khoảng 2%. GitHub báo repo 1,07 GB.
- `apk/`: `jadx-full` 138,9 MB (30.940 file), `base.apk` và các split 52,8 MB, `.archify` 37,9 MB, hai `bundled-databases` 19,6 MB, `arp-trial` 8,1 MB. Không công cụ hay test nào đọc các phần này.
- Ảnh: `docs/process/m24-2-shots` 167 MB, `docs/archive/ui-redesign` 151 MB, `docs/process/m24-home-review` 26 MB. 10 trường `ref` của sổ lỗi trỏ vào file ảnh.

### 6. Không có lưới tự động

- CI chỉ `workflow_dispatch`; e2e tắt (48 spec, 8.083 dòng, chưa chạy qua lần viết lại giao diện).
- API GitHub trả "Upgrade to GitHub Pro…" cho branch protection.

### 7. Dọn nhỏ

- 20/59 dependency không có import: `konva`, `react-konva`, `roughjs`, `shiki`, `react-resizable-panels`, `embla-carousel-react`, `input-otp`, `react-day-picker`, `@tanstack/react-table`, và 11 gói `@lexical/*` (`code`, `extension`, `headless`, `html`, `link`, `list`, `markdown`, `rich-text`, `selection`, `table`, `utils`).
- `xlsx` cài từ `cdn.sheetjs.com`: cài đặt phụ thuộc host này.
- `apps/web/index.html:12–13`: `theme-color` `#fbf9f3` và `#101419`; token hiện tại `#ffffff` (`index.css:53`) và `#121024` (`index.css:188`). `capacitor.config.ts:26`: `iconColor` `#171717`.
- Theme Android dùng `colorPrimary` mặc định của Capacitor (`#3F51B5`): repo không có `colors.xml`. Chưa kiểm trên máy thật.
- Tải lần đầu: 74 file JS, 1.833 kB (536 kB gzip); chunk chuỗi i18n 434 kB (103 kB gzip) gồm cả `vi`, `en` và chuỗi quản trị; CSS 280 kB (57,6 kB gzip); precache 382 mục, 8,2 MB, gồm chunk quản trị, `xlsx`, Lexical.
- Không có formatter: 5,1% dòng nguồn dài hơn 120 ký tự.
- Ba ảnh lạc ở gốc repo (`d1280.png`, `d1920.png`, `m390.png`, từ 2026-11-19); khối Astryx còn trong `.gitignore:33–37`; PR #709 mở từ 2026-12-08.
- `AGENTS.md` và `CLAUDE.md` nạp sẵn khoảng 30 KB; `DESIGN.md` 23 KB trong 65 dòng (dòng dài nhất 4.118 ký tự) dù tự đặt giới hạn 120 dòng.

## Đối chiếu với review chéo M24

Thêm chiều 2026-12-12. Nhánh `review/m24-cross-review` (826a1727) đã được gộp vào nhánh này. Kết quả của review: [`report.md`](../process/m24-cross-review/report.md), [`ledger.md`](../process/m24-cross-review/ledger.md), `findings/<id>.md`. Kế hoạch sửa của review: [`2026-12-12-m24-review-fixes-plan.md`](2026-12-12-m24-review-fixes-plan.md). Mọi kiểm tra dưới đây làm trên `main` f08f58b8.

Đã đọc của nhánh đó: giao thức, báo cáo, sổ đối chất, 22 file `findings/`, kế hoạch sửa, ba file `measure.md`, các file trả lời của T1–T3, ba bài thử của T3, `t1/local-browser.cjs`. 22 khối trong các file đợt gửi được so bằng máy: đều nằm nguyên văn trong `findings/`. Chưa mở: script đo và file JSON số đo của T1, T2, và 15 ảnh trong `shots/`. Đó là số đo và ảnh của 1f133bae; các mục liên quan được đọc lại hoặc đo lại trên `main`.

### Hai đợt soát

| | Rà soát (file này) | Review chéo M24 |
|---|---|---|
| Commit | `main` 71ca6458 | `rewrite/shadcn` 1f133bae (2026-12-11 20:48 KST), trước `main` 83 commit |
| Người soát | một phiên Claude, một lượt | Codex soát bằng 3 worker; Claude Code kiểm và phản bác từng mục; mục chỉ đóng khi hai bên đồng ý |
| Cách soát | chạy mọi cổng kiểm; đo 153 dòng route; đọc production (chỉ đọc); đếm repo | đo 153 dòng route ba lượt (`--final`, 360×640, cỡ Rất lớn); tự thao tác các luồng chính; đọc code ngoài giao diện, kèm test tái hiện |
| Không làm | mở hộp thoại; đo 360×640 và cỡ Rất lớn; so nhãn, số, thứ tự trên màn với đặc tả | typecheck, toàn bộ unit, gate; production; dung lượng, dependency, tài liệu |
| Kết quả | 7 nhóm vấn đề; 2 màn đỏ | 22 mục `ĐỒNG THUẬN – SỬA` (20 phải sửa, 2 nên sửa), không mục nào tranh chấp |

Giữa hai commit có các lần sửa hero trang Học, trang bộ thẻ (PR #751), truyện đa ngôn ngữ (M25), và việc thu probe `row-misalign` về chặn ở điện thoại. Danh sách 83 commit: `data/cross-check-base-to-main-commits.txt`.

### 22 mục của review, kiểm lại trên `main`

"Đọc code" là mở đúng file và dòng trên `main`. "Test" là chạy bài thử đỏ của T3 với code `main`. "Đo" là `verify:screen` trên bản build của `main`.

| ID | Mức | Trên `main` | Kiểm bằng | Thấy thêm khi đối chiếu |
|---|---|---|---|---|
| UI-C-001 | phải sửa | đã sửa (3ecea760c) | đọc code; `test:scripts` của đợt rà soát qua, gồm `spawn-command.test.mjs` | chưa chạy trên Windows |
| UI-C-002 | phải sửa | đã sửa (3ecea760c) | đọc code; đợt rà soát chạy `verify:screen` sau cài sạch mà không cần `NODE_PATH` | — |
| CODE-004 | phải sửa | còn | test: đỏ, máy trả `[]` thay vì I2 | kế hoạch ghi nhầm `app_metadata`; hàm đọc `user_metadata` |
| CODE-001 | phải sửa | còn | test: đỏ, 2 lượt `in_progress` | — |
| CODE-002 | phải sửa | còn | đọc `powersync/sync-config.yaml:59–61` và trigger | câu điền lại của kế hoạch sẽ bị trigger `exam_results_frozen` chặn; liên quan lịch sử migration (mục 1) |
| CODE-003 | phải sửa | còn | test: đỏ, hai bảng con bị tính là đã tải | — |
| UI-C-007 | phải sửa | còn | đo: hộp Khoảng ôn ở 360×640 tràn trên và dưới (ảnh `shots/cross-check_dialog-intervals_360x640-light.png`) | máy không báo; `alert-dialog.tsx:53` cùng mẫu |
| UI-A-001 | phải sửa | còn | đo: wizard ở 360×640, nút Trước dưới khung (ảnh `shots/cross-check_wizard-group_360x640-light.png`) | máy báo `clean` |
| UI-A-004 | nên sửa | còn | đọc code (`admin-frame.tsx:90`) | — |
| UI-C-010 | phải sửa | còn; máy chỉ cảnh báo | đo, bảng dưới | luật P7 từ 768 từng chờ chủ dự án, lộ trình chốt ở KH-2 (áp ở 1440); phần quy trình đã có sổ lỗi |
| UI-A-008 | phải sửa | còn; máy chỉ cảnh báo | đo, bảng dưới | như trên |
| UI-A-002 | phải sửa | còn | đọc code (`media-screen.tsx:86–87`) | — |
| UI-A-003 | phải sửa | còn | đọc code (`chapter-block-editor.tsx:78`, `chapter-block-terms.tsx:35`) | — |
| UI-A-007 | phải sửa | còn | đọc code và sổ đăng ký | thêm 3 màn sổ khai sai: `SCR-A-STORIES`, `SCR-A-STORY`, `SCR-A-STORY-CHAPTER` |
| UI-C-005 | phải sửa | còn | đọc code (`home-top-row.tsx:29`) | lệnh đo của kế hoạch dùng `--route /`, không phải màn có chip |
| UI-C-008 | phải sửa | còn | đọc code (`exam-result-view.tsx:52`) | — |
| UI-A-006 | phải sửa | còn | đọc code (`admin-chapter-view.tsx:46`) | gốc `max-w-200` là biến thể thứ năm của gốc trang quản trị (mục 3) |
| UI-C-003 | phải sửa | còn | đọc code; ảnh mẫu S16, S22 không có chữ "nấc" | D2: lộ trình chốt (a) |
| UI-C-004 | phải sửa | còn | đọc code; ảnh mẫu S33 có cả hai nút | D1: lộ trình chốt (a) |
| UI-C-006 | phải sửa | còn | đọc code (`l10n/messages/study.ts:254`, `:538`) | D3: lộ trình chốt (a) |
| UI-C-009 | nên sửa | còn | đọc chuỗi (`study.ts:445`, `:468`) | D4 đã có mặc định |
| UI-A-005 | phải sửa | còn | đọc code (`dashboard-queue.ts:22–24`); test đang khoá thứ tự sai | D5: lộ trình chốt (b) |

Kết quả: 2 mục đã sửa, 20 mục còn (18 phải sửa, 2 nên sửa). Bảng trạng thái trong kế hoạch của review khớp với `main`. Chín điểm cần sửa hoặc thêm vào kế hoạch đó nằm ở mục "Điểm bổ sung cho kế hoạch sửa review chéo" của [lộ trình](2026-12-12-remediation-roadmap.md).

### Số đo mới trên `main`

- **Đo toàn site, `--final yes`:** 149/153 dòng sạch. 4 dòng đỏ là 3 dòng `/study` (hở 149 px) và `/decks/…d010` (luật 4), trùng với lượt `--loop` của đợt rà soát. Ở 1f133bae review đo được 147/153, cả 6 dòng đỏ do P7.
- **P7 (`row-misalign`)**, độ lệch theo bề rộng; mọi ô đều là cảnh báo, không chặn:

| Route | 360 | 768 | 1024 | 1440 |
|---|---|---|---|---|
| `/study`, có lớp | — | 22 px (vé lớp) | — | — |
| `/classes` | — | — | — | — |
| `/teach/exams/…e7001` | — | 13 px | 13 px | 13 px |
| `/teach/exams/…e7001/trials/…e7201/review` | — | 13 px | 13 px | 13 px |
| `/admin/exams/…e8001` | — | — | 13 px | 13 px |
| `/admin/exams/…e8001/trials/…e7201/review` | — | — | — | 13 px |
| `/admin/stories/…b5001` | — | 26 px | 13 px | 13 px |

  Trong lượt toàn site, 5 route trên là mọi chỗ có cảnh báo P7 ở 1440.
- **768 px:** `/study` còn đỏ vì hai lỗi lưới ngoài P7: luật 4 (hai nhóm cách nhau 64 px trong khi bên trong cách 56 px) và khoảng cách không đều giữa các phần lặp ở dòng "Hôm nay học…" (8,5 và 190,3 px). `--final` không đo bề rộng này.
- **Cỡ chữ Rất lớn ở 360:** 6/6 route mẫu đỏ. `/decks` và `/admin/users` có cuộn ngang thật; phần còn lại gồm cả lỗi do thang lưới tính theo px.
- **Kết nối ra ngoài:** mỗi lượt đo vẫn có khoảng 20 kết nối tới PowerSync thật bị proxy của sandbox từ chối, như ở mục 2.

### Chỗ hai đợt gặp nhau

- **Máy đo báo sạch ở chỗ chưa đo.** Review gọi tên gốc này ở `report.md` mục 2.1; đợt rà soát thấy nó ở mục 2. Các dạng cụ thể: hộp thoại đang mở không có probe vị trí và không có công thức đo; hai màn đỏ trên `main` dù nhánh sửa chúng báo đã đo sạch; probe được bật chặn theo một lượt quét hẹp (đã có sổ lỗi `2026-12-11-guard-blocked-after-phone-only-scan`); 262 state `data` chưa có công thức; 473 state khai `verify: e2e`. State của hộp Khoảng ôn (`ST-C-SRS-INTERVALS-OPEN`) và của slide Ôn tập (`ST-C-HOME-NEXT-REVIEW`) đều khai `verify: e2e`.
- **Sổ đăng ký nói một đằng, màn làm một nẻo.** UI-A-007 (`state_na` khai sai) và hàng bộ thẻ bị mất ở hero (mục 2) là cùng một kiểu: `expected` trong sổ không có test nào giữ.
- **Kết nối lọt ra ngoài khi đo.** T1 phải cho Chromium chạy sau một proxy đóng (`t1/local-browser.cjs`); đợt rà soát đếm được kết nối tới PowerSync thật. Cùng một lỗ của `cutBackend`.
- **Ảnh trong repo.** D1, D2 của review là chỗ ảnh mẫu đã duyệt (S16, S22, S33) trái luật chữ của `DESIGN.md`. Chủ dự án nói trong phiên rà soát rằng ảnh trong dự án là ảnh cũ. Lộ trình chốt ở KH-3: câu chữ rõ ràng của `DESIGN.md` thắng ảnh mẫu, ảnh mẫu lệch thì thay bằng ảnh chụp mới từ màn đã sửa.

### Mỗi đợt bỏ lọt gì

Đợt rà soát bỏ lọt:

- Hai lỗi nằm ngay trong ảnh mình chụp: `shots/shots_group-4_admin_360-light-data.png` có "4 việc" và tin hỗ trợ xếp trước lỗi thiết bị (UI-A-005); `shots/shots_group-3_360-light-data.png` có cả trái tim trên thanh lẫn nút "Thích chương" (UI-C-004). Ảnh chỉ được xem về bố cục và token, không được so với đặc tả.
- Không mở hộp thoại nào và không đo điện thoại thấp, nên không thấy UI-C-007, UI-A-001.
- Không đọc đường ghi của khu thi (CODE-001, CODE-003) và coi hai máy kiểm là điểm mạnh mà không thử mẫu âm (CODE-002, CODE-004).

Review chéo bỏ lọt, dù thuộc phạm vi của nó:

- Slide Ôn tập của hero thiếu tối đa 3 hàng bộ thẻ mà `ST-C-HOME-NEXT-REVIEW` và `business-rules.md` §6f ghi. Ở 1f133bae `home-next.tsx` đã trả `bar: null` cho slide này.
- `theme-color` cũ ở `apps/web/index.html` (file không đổi giữa hai commit).
- Chỗ cùng gốc chưa quét hết: `alert-dialog.tsx` (UI-C-007) và ba màn của sổ đăng ký (UI-A-007).
- Hai hướng sửa đã chốt mà không đối chiếu ảnh mẫu (D1, D2); kế hoạch của review tự ghi điều này.

Không tính là bỏ lọt:

- Lịch sử migration, dung lượng, dependency, tài liệu, CI nằm ngoài phạm vi của review; giao thức còn cấm gọi Supabase thật.
- `/study` hở 149 px và luật 4 ở trang bộ thẻ xuất hiện sau 1f133bae.

### Cả hai chưa phủ

Cỡ chữ Rất lớn, bề rộng 768 và 1024, state không ai kiểm, PWA và máy thật: bảng "Chưa nằm trong kế hoạch nào" của [lộ trình](2026-12-12-remediation-roadmap.md). `ActionGroup` kẹt dạng xếp chồng (lỗi đã biết, phân tích ở nhánh `review/m24-r2-p8-check`) được đưa vào lộ trình ở bước 16. Nhánh `review/cross-review` có giao thức cho một lượt review chéo `main` ở 71ca6458; trên remote chưa có kết quả.

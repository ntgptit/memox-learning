# WBS: v0 chạy lại trên database mới, có skill + công cụ kiểm tra kiến trúc, và kiến trúc database theo v1

Ngày lập: 2026-11-22 · Sửa lần 5 cùng ngày. Trạng thái: **chờ chủ dự án duyệt; chưa có thay đổi mã nào trong repo.**

## 1. Mục tiêu và quyết định đã có

Công việc tách làm **ba phần** (chủ dự án chốt 2026-11-22):

| Phần | Nội dung | Theo kiến trúc nào |
|---|---|---|
| **1. Đổi tên hàm trong code** | Database đã đổi tên toàn bộ routine sang `fc_/sp_` (xong 2026-11-20). v0 gọi tên cũ nên chưa chạy được. Thay tên theo bảng mapping, kèm các bước kiểm tra. **Không dùng alias** | - |
| **2. Kiến trúc code** | Viết skill + công cụ kiểm tra cấu trúc thư mục, tên file, nơi đặt test, cỡ file. **Theo bố cục v0** ("v0 kiến trúc tốt nhưng chưa có validate"). Không di chuyển file cũ; vi phạm cũ nằm trong danh sách "đã có sẵn" và chỉ được ngắn đi | v0 |
| **3. Kiến trúc database** | Tên file migration, routine, test, Edge Function và cấu hình PowerSync **làm lại theo v1**, kèm skill và công cụ kiểm tra tên file DB | v1 |

Thứ tự: phần 1 trước (để chạy được app), rồi phần 2 và 3 (độc lập nhau; hai phần cùng nằm trong một công cụ `check-structure` với hai nhóm quy tắc).

Nguồn: repo `ntgptit/study-bloom-v1`: `docs/architecture/database/backend-migration.md`, `docs/backend-migration/routine-mapping.csv` (364 dòng, cột `old_name,new_name`), `supabase/`, `powersync/`, `src/shared/db/supabase/database.type.ts` (danh sách hàm sinh từ database thật), skill `database-conventions` và `supabase-routine-conventions`.

Cỡ việc theo `docs/plans/wbs.md`: **S** ≤ ½ ngày, **M** 1-2 ngày, **L** 3-5 ngày. Trạng thái: ✅ xong · 🔶 một phần · ⬜ chưa làm.

## 2. Số đo đã có (2026-11-22, chỉ đọc)

| Điều | Số đo |
|---|---|
| Database thật (truy vấn đọc danh mục hàm) | 0 tên cũ còn tồn tại (mẫu 8 tên); 312 hàm `fc_*` trong schema `public` |
| Hàm mà v0 gọi | 83 tên, **cả 83 đã đổi**; 0 tên nằm ngoài bảng mapping |
| Nơi nhắc tên cũ (đo chính xác ở 1.2) | **513 lần nhắc ở 94 file**: `apps/web/src` (code và test), `apps/web/e2e`, `apps/web/tests`, `supabase/functions` |
| Dạng xuất hiện | Xem bảng "Kết quả 1.2" ở phần 4 |
| Chỗ gọi `rpc(tên, ...)` với tên đi qua biến | 7 (`change-writer.ts`, `class-rpc.ts`, `user-admin.ts`, `exam-authoring.ts` x2, 2 Edge Function). Không có chỗ ghép chuỗi để tạo tên |
| Tên cũ trùng tên bảng | 0 |
| Thư mục DB của v0 | `supabase/migrations` 94 file nhắc tên cũ (tổng 101 migration), `supabase/tests` 54 (57 test), `supabase/rollbacks` 2, `scripts` 4, `docs` ~25 |
| DB bên v1 | 47 migration baseline, `supabase/schemas/<public\|private>/<functions\|procedures>/<miền>/<routine>.sql`, test SQL + pgTAP, Edge Function `admin-users` v5 và `media` v13 đã deploy; `powersync/sync-config.yaml` **chưa deploy** |
| Code v0 | 527/527 file nguồn kebab-case; thư mục con feature: domain 19, ui 16, data 16, screens 15, hooks 12, components 8, stores 2; 7 file test sai chỗ ở gốc feature; 53 file > 300 dòng |
| Công cụ v0 sẵn có | `architecture-guard.test.ts` + `architecture-baseline.json` (import sâu vào feature khác, vòng phụ thuộc, SQL rải rác: cả ba đang bằng 0); oxlint |
| Trước khi sửa | `typecheck` ✅ và `lint` ✅ sạch; test đầy đủ và build chưa chạy |

Rollback DB (không khuyến nghị): `supabase/cutover/02_adopt_v1_names.down.sql` của v1. Database không có sao lưu tự động (gói free); chủ dự án giữ bản `pg_dump`.

## 3. Luật làm việc (theo CLAUDE.md/AGENTS.md của v0)

- Trong lúc làm chạy `typecheck`, `lint` và test của file vừa sửa. **`pnpm gate` chạy một lần trước khi merge.** E2E đang tắt: không chạy.
- Không ghi "đã qua" cho phần chưa chạy. Không tạo PR nếu chưa được yêu cầu. Không deploy, không đổi secret. Chỉ Lead merge `main`.
- Kế hoạch này chỉ sửa **file trong repo**; không áp dụng migration nào lên database thật.

## 4. Phần 1: đổi tên hàm trong code (3-4 ngày, ước lượng chưa đo)

| WP | Việc | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| 1.1 | Chạy test đầy đủ và build v0 một lần để có số liệu gốc | - | S | Ghi số test, thời gian build |
| 1.2 | Lập danh sách mọi chỗ nhắc 364 tên cũ và phân loại (chỗ gọi hàm / ghi chú / test / e2e / tài liệu) | 1.1 | S | Không còn chỗ chưa phân loại |
| 1.3 | Đưa bảng mapping và `database.type.ts` vào v0 (chưa đổi mã) | 1.2 | S | Nội dung giống bản v1 (ghi commit nguồn) |
| 1.4 | Viết script thay tên: **mặc định chỉ in thay đổi, chưa ghi**; chỉ thay tên nằm trong dấu nháy và địa chỉ `rpc/<tên>`; có test cho script | 1.3 | S | Xem lại một mẫu thay đổi |
| 1.5 | Thay thật theo kết quả 1.2: `apps/web/src`, test, e2e, `apps/web/tests`, **3 file Edge Function**; sửa tay 9 chỗ và rà 7 hàm bọc gọi `rpc(tên, ...)` với tên đi qua biến | 1.4 | M | `rg` không còn tên cũ trong `apps/web` và `supabase/functions` (trừ ngoại lệ có lý do) |
| 1.6 | Chạy `typecheck`, `lint`, test các file đã đổi | 1.5 | S | Cả ba sạch |
| 1.7 | Kiểm tra tự động: mọi tên hàm trong code **có thật** trong `database.type.ts`; thử cố ý đổi sai một tên thì kiểm tra phải đỏ | 1.5 | S | Kiểm tra xanh; thử sai thì đỏ |
| 1.8 | So tên **tham số** (bảng mapping chỉ đổi tên hàm): so tên các tham số truyền vào mỗi lời gọi với danh sách tham số trong `database.type.ts` | 1.5 | S-M | 0 chỗ lệch, hoặc danh sách chỗ lệch kèm cách sửa |
| 1.9 | **Chủ dự án chạy thử app có đăng nhập** (danh sách ở phần 7) và báo lỗi; sửa lỗi phát sinh | 1.6-1.8 | S-M | Không còn lỗi "không tìm thấy hàm" trong console |

### Kết quả đã có (cập nhật 2026-11-22)

**1.1 ✅ Số liệu gốc của v0:** `typecheck` sạch, `lint` sạch, test **341 file / 3054 test qua** (148 giây), build thành công (11 giây). Có sẵn PostgreSQL 16 (`/usr/lib/postgresql/16/bin/initdb`), nên `pnpm test:db` ở phần 3 chạy được (giảm rủi ro R8).

**1.2 ✅ Phân loại 513 lần nhắc tên cũ (94 file):**

| Loại | Số chỗ | Cách xử lý |
|---|---|---|
| Chuỗi nguyên văn là tên hàm (`.rpc('x')`, hàm bọc, khai báo, kiểm tra trong test, bảng mock) | 314 (code 142, test 73, e2e 75, Edge Function 24) | Script thay tự động |
| Địa chỉ `rpc/<tên>` hoặc `rpc\/<tên>` trong regex của e2e | 27 | Script thay (quy tắc riêng) |
| Khóa của mock theo tên hàm (2 file fixture e2e) | 16 | Script thay theo mẫu `tên: (` |
| Danh sách tên trong một biểu thức (`support.ts:845`, `exam-fixture.ts:337`) | 9 | Sửa tay |
| Chữ trong thông báo lỗi hoặc tiêu đề test | 5 | Thay cho đúng (không ảnh hưởng chạy) |
| Ghi chú | 135 | Cập nhật cùng lúc để `rg` sạch |
| **Không được thay** | 7 | `notify` (3 chỗ: phương thức JavaScript trong `tests/live-sqlite-database.ts`) và `is_super_admin` dưới dạng **tên trường dữ liệu** (4 chỗ: `user-admin.ts`, hai record trong test và e2e). Chỉ lời gọi hàm `is_super_admin` (`user-admin.ts:132`, `support.ts:501`) mới được thay |

Bài học cho 1.4: **không thay chữ trần.** Script chỉ thay các dạng có điểm neo ở trên, danh sách ngoại lệ ghi sẵn (`notify`, trường `is_super_admin`), và **từ chối chạy** nếu gặp tên cũ ở dạng chưa phân loại.

**1.3 ✅ Dữ liệu trong v0:** `docs/backend-migration/routine-mapping.csv` (364 dòng, bản v1) và `docs/backend-migration/rpc-signatures.json` (312 hàm của schema `public` với tên tham số, sinh bởi `scripts/extract-rpc-signatures.mjs` từ `database.type.ts` của v1; khớp 312 hàm `fc_*` của database thật).

**1.4 ✅ Script thay tên** `scripts/rename-routines.mjs` (có 11 test, chạy trong `pnpm test:scripts`): mặc định chỉ in. Dry run trên v0: **503 chỗ thay trong 90 file** (chuỗi nguyên văn 346, ghi chú 100, địa chỉ `rpc/` 27, khóa mock 16, danh sách trong regex 7, chữ trong thông báo/tiêu đề test 6, regex trần 1), **giữ nguyên 10** (4 trường `is_super_admin`, 3 phương thức `notify`, 3 chỗ `notify` trong ghi chú), **từ chối 0**. Chưa file nào bị ghi.

**Kiểm tra bổ sung (2026-11-22, so với database sống, chỉ đọc):** tập tên hàm trong database (364: 312 `public` + 52 `private`) trùng hệt cột `new_name` của bảng mapping (mã băm giống nhau); không còn hàm nào ngoài quy ước `fc_/sp_`; tên hàm và tên tham số của 312 hàm `public` trùng hệt `rpc-signatures.json`.

**1.5 ✅ Đã thay thật:** 503 chỗ ở 90 file (`apps/web/src`, test, `apps/web/e2e`, `apps/web/tests`, 3 file Edge Function trong `supabase/functions`) bằng `scripts/rename-routines.mjs --write`; chạy lại thì 0 thay đổi (idempotent). Còn đúng 10 chỗ tên cũ được cố ý giữ (4 trường dữ liệu `is_super_admin`, 3 phương thức `notify`, 3 ghi chú nhắc `notify`; hai ghi chú về hàm `notify` của server được sửa tay thành `fc_notifications_create_notification`). Tên `save_card_progress` trong `change-writer.test.ts` không có trong bảng mapping: là tên giả trong test, không phải hàm thật.

**1.6 ✅** `typecheck` sạch (kể cả e2e), `lint` sạch, test của **159/341 file liên quan** (81 file đã đổi): 2004 test qua.

**1.7 ✅ Kiểm tra tự động** `apps/web/src/infrastructure/supabase/rpc-names.test.ts` (đã đăng ký trong `ALWAYS` của `scripts/unit-affected.mjs`): mọi tên `fc_/sp_` trong code, e2e và Edge Function **có thật** trong `rpc-signatures.json`; không còn tên cũ ở dạng lời gọi hay địa chỉ. **Đã thử sai cố ý trên mã thật** (đổi `fc_accounts_list_my_roles` thành `..._rolez`): test đỏ, hoàn lại thì xanh.

**1.8 ✅ So tên tham số:** 195 lời gọi có đối tượng tham số kề ngay sau tên (132 trong code, 63 trong test): **0 lệch** (không khóa lạ, không thiếu khóa bắt buộc); 73 lời gọi không cần tham số; 15 chỗ còn lại là ghi chú (JSDoc) không phải lời gọi. Kiểm tra này chạy bằng script tạm, chưa đưa vào repo.

Còn lại của phần 1: **1.9 (chủ dự án chạy thử có đăng nhập)**.

**1.9 ✅ Chạy thử app có đăng nhập:** chủ dự án báo (2026-11-22) chạy thử và **không có lỗi**. Người thực hiện chưa xem biên bản chi tiết theo danh sách ở phần 7; nếu sau này gặp lỗi gọi hàm thì xử lý như lỗi phát sinh.

**Phần 1 xong.** Phần 1 độc lập với phần 2 và 3, có thể gate + PR + merge riêng (xem câu hỏi mở).

## 5. Phần 2: kiến trúc code theo v0 (2-3 ngày, ước lượng chưa đo)

**Mục tiêu:** mã mới trong v0 luôn đúng quy ước, nhờ tài liệu (skill) nói rõ cái gì để ở đâu và công cụ báo đỏ ngay khi sai. Công cụ chỉ báo đỏ khi có vi phạm **mới** hoặc vi phạm cũ tăng; vi phạm cũ nằm trong danh sách "đã có sẵn".

**Trạng thái phần 2 (2026-11-22):** 2.1–2.7 ✅ (code xong, đã kiểm; chờ gate một lần trước merge). Công cụ `scripts/check-structure.mjs`, baseline 76 mục (T1 40, L1 36; T1 là 40 chứ không phải 43 vì test `.integration.test.ts` được miễn như `.contract.test.ts`), 10 test trong `scripts/check-structure.test.mjs`. Phần 1 đã merge (PR #435).

| WP | Việc | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| 2.1 | Ghi lại quy ước thật của v0: đọc `AGENTS.md` (mục Quy ước), `docs/architecture/architecture-audit.md`, `architecture-guard.test.ts`; đo hướng import giữa `app`, `routes`, `features`, `shared`, `infrastructure` | 1.9 | S | Bản nháp quy tắc kèm số vi phạm hiện có |
| 2.2 | **Chủ dự án duyệt** danh sách quy tắc (bên dưới) | 2.1 | S | Danh sách chốt |
| 2.3 | Viết skill `folder-architecture` cho v0 (`.claude/skills/folder-architecture/SKILL.md`), thêm một dòng vào bảng "Routing" của `CLAUDE.md` | 2.2 | S | Skill có sơ đồ thư mục, bảng đặt tên, hướng import, ví dụ đúng/sai |
| 2.4 | Viết công cụ `scripts/check-structure.mjs` + test, tận dụng bộ máy của v1 (báo lỗi theo mã quy tắc); lưu `scripts/structure-baseline.json` | 2.2 | M | Chạy trên v0 ra đúng số vi phạm đã đo |
| 2.5 | Nối vào `pnpm lint` và `pnpm gate` | 2.4 | S | Gate đỏ khi có vi phạm mới |
| 2.6 | Test chứng minh: thêm cố ý một vi phạm mới thì đỏ; sửa một vi phạm cũ thì danh sách ngắn đi | 2.4 | S | Test xanh |
| 2.7 | Cập nhật `CLAUDE.md`/`AGENTS.md`: cách chạy, cách rút ngắn danh sách ("khi sửa một file, đưa nó về đúng quy tắc") | 2.5 | S | Tài liệu khớp với công cụ |

**Quy tắc đề xuất (bố cục v0 đã chốt; danh sách cụ thể để duyệt ở 2.2):**

| Mã | Quy tắc |
|---|---|
| S1 | `src/` chỉ có các thư mục cấp cao đã biết (`app`, `routes`, `features`, `shared`, `infrastructure`, `l10n`) và vài file gốc |
| F1 | Feature nằm ở `features/<tên-kebab>/`, chỉ có thư mục con thuộc danh sách (`domain`, `data`, `hooks`, `components`, `ui`, `screens`, `stores`) |
| F2 | Gốc feature chỉ có `index.ts` (7 file test sai chỗ nằm trong danh sách "đã có sẵn") |
| N1 | Tên file viết kebab-case |
| T1 | Test đặt cạnh file nguồn nó kiểm tra |
| L1 | File không quá 300 dòng (53 file cũ nằm trong danh sách "đã có sẵn"; không tính file sinh tự động và primitive shadcn) |
| H1 | `shared/` chỉ có các thư mục đã biết; không import ngược từ `shared` lên `features` |
| I1 | Hướng import `app`/`routes` → `features` → `shared`/`infrastructure`; ba kiểm tra của `architecture-guard` vẫn giữ nguyên |

## 6. Phần 3: kiến trúc database theo v1 (4-8 ngày, ước lượng chưa đo)

**Mục tiêu:** tên file và cách tổ chức mọi thứ liên quan database trong v0 giống v1: migration `supabase/migrations/<14 chữ số>_<động từ>_<đối tượng>.sql`; routine `supabase/schemas/<public|private>/<functions|procedures>/<miền>/<routine>.sql` với tên hàm `fc_<miền>_<hành động>_<đối tượng>`; test pgTAP `supabase/tests/database/<đối tượng>.test.sql`; Edge Function `supabase/functions/<tên-kebab>/`; `powersync/` chỉ có `sync-config.yaml`. **Chỉ sửa file trong repo; không áp gì lên database; không deploy.**

**Trạng thái phần 3 (2026-11-22):** 3.1–3.9 ✅ ở mức code, chờ chủ dự án duyệt PR (3.9: `pnpm gate` và `pnpm test:db` xanh; số liệu trong PR). 3.10 là việc của chủ dự án. Khác với kế hoạch: `supabase/tests/sql/` giữ 57 test SQL thuần của v1 (không phải 57 test cũ của v0, v0 cũ đã bị thay); kiểm tra khớp snapshot/chấm thi giữ lại và đổi sang tên `fc_study_validate_*`/`fc_exams_*`; hai kiểm tra "migration từ chối chạy khi có dữ liệu" của v0 bỏ vì lịch sử 101 migration đã thay bằng 47 baseline; `schema-parity.test.ts` kiểm thêm cột của `sync-config.yaml` khớp schema client.

| WP | Việc | Phụ thuộc | Cỡ | Xong khi |
|---|---|---|---|---|
| 3.1 | So sánh thư mục DB của v0 và v1 (migrations 101 so với 47 baseline, `schemas/`, tests, Edge Function, `cutover/`, `powersync/`); xác nhận bản v1 trùng database thật (lịch sử đã thay bằng 47 baseline) | 1.6 | S | Bảng khác biệt được chủ dự án xem |
| 3.2 | Đưa skill `database-conventions` và `supabase-routine-conventions` của v1 vào v0; thêm vào bảng "Routing" của `CLAUDE.md` | 3.1 | S | Skill có trong `.claude/skills/` |
| 3.3 | **Thay `supabase/` bằng bản của v1:** `config.toml`, `schemas`, `migrations`, `tests`, `seed.sql`, `functions`, `cutover`; xóa 101 migration cũ và 57 test SQL cũ (mô tả schema đã thay đổi) | 3.1 | L | Thư mục khớp v1 |
| 3.4 | Edge Function: dùng bản v1 (đã deploy v5/v13); chỉnh vitest workspace `@memox/edge-functions`; sửa `scripts/test-db.sh`, hai script parity (`exam-grading-parity-sql.mjs`, `session-state-parity-sql.mjs`) | 3.3 | M | Test Edge Function xanh |
| 3.5 | PowerSync: đưa `powersync/sync-config.yaml` của v1 vào, bỏ `sync-rules.yaml`; chỉnh `schema-parity.test.ts` của v0 cho khớp; **không deploy** (việc của chủ dự án) | 3.3 | M | Test khớp giữa schema client và cấu hình đồng bộ xanh |
| 3.6 | Công cụ kiểm tra tên file DB (cùng `check-structure.mjs`, nhóm quy tắc thứ hai, lấy từ v1): M1/M2 migration, D1-D6 routine, T2 test pgTAP, X1-X3 Edge Function, P1 powersync, Q1 scripts; có test | 2.4, 3.3 | M | Công cụ đỏ khi migration/hàm/test mới sai tên |
| 3.7 | Chạy `pnpm test:db` (cần PostgreSQL 16 binaries; xác nhận có sẵn ở 1.1) | 3.4 | S | Xanh |
| 3.8 | Tài liệu: `AGENTS.md`/`CLAUDE.md` (tên `fc_/sp_`, không alias, cách thêm migration/hàm mới, DB nằm ở v0); ghi chú ánh xạ tên cũ → mới trong ~25 file docs thay vì sửa lịch sử; sao chép `docs/architecture/database/backend-migration.md` | 3.3 | S | `rg` không còn hướng dẫn dùng tên cũ |
| 3.9 | Cổng: `pnpm gate` một lần + `pnpm test:db`; PR mô tả kết quả | tất cả | S | Số liệu trong PR; Lead/chủ dự án quyết merge |
| 3.10 | **Việc của chủ dự án** (liệt kê để khỏi sót): quyết định v1 ngừng thay đổi DB; đối chiếu Edge Function đã deploy với repo; deploy `sync-config.yaml`; project Vercel và biến môi trường cho v0; Auth redirect URLs; bật leaked-password protection; xóa project Vercel cũ sau vài ngày ổn định | 3.3 | - | Chủ dự án xác nhận |

## 7. Danh sách chạy thử cho 1.9 (chủ dự án, có đăng nhập)

Học viên: đăng nhập; danh sách bộ thẻ hiện dữ liệu; mở một bộ, thêm thẻ; học một phiên mới, thoát giữa chừng rồi tiếp tục; ôn tập; thống kê; cài đặt (mọi nhóm); tìm kiếm; bộ thẻ mẫu và sao chép; lớp học (tham gia, giao bài); thi thử một đề. Quản trị: tổng quan; người dùng (tìm, chi tiết, vai trò, khóa/mở); vai trò; nhật ký (audit, thiết bị); cài đặt hệ thống; nội dung (thẻ, nguồn, media); bộ thẻ mẫu; đề thi; tổ chức; ví/coin. Mỗi dòng ghi kết quả; nếu lỗi thì chụp console.

## 8. Rủi ro

| # | Rủi ro | Cách giảm |
|---|---|---|
| R1 | Thay nhầm chỗ (tên cũ trùng từ khác) | 1.2 phân loại trước; chỉ thay tên trong dấu nháy và `rpc/`; đã kiểm tra 0 trùng tên bảng; 1.7 thử cố ý sai |
| R2 | Tên đúng nhưng tham số lệch | 1.8 so với danh sách tham số thật |
| R3 | Không còn test trình duyệt tự động (e2e tắt) | 1.9 chạy thử tay có đăng nhập |
| R4 | Database không có sao lưu tự động (gói free) | Chủ dự án giữ `pg_dump`; kế hoạch này **không áp gì lên database** |
| R5 | Thay `supabase/` làm mất lịch sử migration cũ của v0 | Lịch sử vẫn còn trong git; 3.1 xác nhận database thật đã dùng lịch sử mới (47 baseline) |
| R6 | `powersync/sync-config.yaml` của v1 chưa deploy, khác cấu hình đang chạy | 3.5 chỉ đổi file trong repo và test khớp; việc deploy do chủ dự án quyết ở 3.10 |
| R7 | Hai repo cùng chứa mã DB (v0 và v1) | 3.10: v1 ngừng thay đổi DB sau khi v0 nhận |
| R8 | `pnpm test:db` cần PostgreSQL 16 binaries, môi trường chưa xác nhận | Xác nhận ở 1.1; nếu thiếu thì 3.7 chờ môi trường |
| R9 | UI redesign của v0 còn 132/137 màn đang chờ duyệt | Ngoài phạm vi |

## 9. Câu hỏi còn mở

- ~~Q-quyền~~ **Đã xong (2026-11-22):** nhánh `refactor/adopt-v1-database` đã đẩy lên `ntgptit/study-bloom` theo sự cho phép của chủ dự án (chỉ đẩy nhánh, không PR, không merge).
- **Q-merge:** merge riêng phần 1 vào `main` của v0 trước (cần `pnpm gate` một lần ở máy có đủ lịch sử git, rồi PR và Lead quyết merge), hay gộp cả ba phần?
- ~~Q1~~ **Đã chốt (2026-11-22):** kiến trúc database làm lại theo v1, nên mã DB nằm ở v0 từ nay (cần xác nhận ở 3.10 rằng v1 ngừng thay đổi DB).
- ~~Q4~~ **Đã chốt (2026-11-22):** kiến trúc code theo v0.
- **Q3 (không chặn):** Vercel của v0 (`study-bloom`, đang tạm dừng) bật lại khi nào?
- **Q5:** v1 sau đó giữ làm tham chiếu hay lưu trữ?
- **Q6:** `powersync/` thay bằng `sync-config.yaml` của v1 (đề xuất, vì quy tắc P1 và để repo khớp bản v1) hay giữ `sync-rules.yaml`?

## 10. Không nằm trong phạm vi

Deploy; đổi secret hay quyền Supabase; áp migration lên database thật; thêm alias tên cũ; di chuyển file code cũ hàng loạt theo bố cục v1; Vite hóa v1; duyệt UI redesign; thêm tính năng mới.

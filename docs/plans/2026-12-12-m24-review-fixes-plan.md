# Sửa 22 mục của review chéo M24: kế hoạch triển khai

> Thực thi bằng `superpowers:executing-plans` trong phiên (không subagent: luật repo). Bước dùng checkbox.
>
> Dòng này được thêm khi gộp với đợt rà soát 2026-12-12 trên nhánh `plan/audit-remediation`; phần còn lại của file giữ nguyên như `review/m24-cross-review` ở 826a1727. Thứ tự chung với kế hoạch rà soát, bảng quyết định đã chốt (D1–D5 theo đề xuất của kế hoạch này, D6 đổi thành KH-1), cách chạy và 9 điểm bổ sung cho kế hoạch này (đã kiểm với `main` f08f58b8) nằm ở [`2026-12-12-remediation-roadmap.md`](2026-12-12-remediation-roadmap.md). Đọc mục "Điểm bổ sung cho kế hoạch sửa review chéo" ở đó trước khi làm NV 0, 2, 4, 6, 7, 9–11, 14, 15, 23.

**Mục tiêu:** sửa 22 mục `ĐỒNG THUẬN – SỬA` của review chéo M24, mỗi mục kèm test hoặc số đo chứng minh, và kèm mục sổ lỗi `found_by: review`.

**Kiến trúc:** sáu WP (A–F) theo vùng code, cộng một nhiệm vụ chuẩn bị. Mỗi WP một nhánh từ `origin/main` mới nhất và một PR.
- Sửa ở gốc trước, ở từng màn sau: `dialog.tsx` trước wizard soạn nhóm, biến thể `choice` trước màn thi.
- WP-A đến WP-E không chờ quyết định. WP-F có 5 mục chờ chủ dự án (mục "Quyết định").

**Công nghệ:**
- Web: React 19, shadcn (`components/ui`), Vitest.
- Server: PostgreSQL qua `pnpm test:db`, PowerSync sync streams.
- Đo: `verify:screen`, script Playwright ngắn. e2e đang tắt.

**Đặc tả:**
- Báo cáo [`docs/process/m24-cross-review/report.md`](../process/m24-cross-review/report.md).
- Nội dung chốt của từng mục: `docs/process/m24-cross-review/findings/<id>.md`. Sổ: `ledger.md`.
- Bài thử đỏ của T3: `t3/exam-concurrency.test.ts`, `t3/upload-tally.test.ts`.

**Base:** `origin/main` f08f58b8c, sau 1f133bae (base của review) 83 commit.
- Số dòng trong kế hoạch theo f08f58b8c. Số dòng trong `findings/` theo 1f133bae.
- Commit 12c576235 bỏ comment trong `apps/web/src` nên nhiều dòng đã dịch lên.

## Trạng thái 22 mục trên `origin/main`

| ID | WP | Trạng thái ở f08f58b8c | Chỗ sửa | Chờ |
|---|---|---|---|---|
| UI-C-001 | A | **Đã sửa** ở 3ecea760c (sổ lỗi `2026-12-12-gate-spawn-fails-on-windows`) | Chỉ kiểm lại | — |
| UI-C-002 | A | **Đã sửa** ở 3ecea760c (`requirePlaywright()`, cùng mục sổ lỗi) | Chỉ kiểm lại | — |
| CODE-004 | A | Còn | `scripts/check-structure.mjs:88,97,366`; `admin/domain/default-site.ts:1`; `home/domain/home-links.ts:1` | — |
| CODE-001 | B | Còn | `exams/data/exam-local-store.ts:158–182` | — |
| CODE-002 | B | Còn | `powersync/sync-config.yaml:60–61`; migration mới; trigger `fc_exams_guard_row_owner_trigger` | — |
| CODE-003 | B | Còn | `infrastructure/powersync/supabase-connector.ts:94–125` (`savedAttempts` :111–115) | — |
| UI-C-007 | C | Còn | `components/ui/dialog.tsx` (`DialogContent`) | — |
| UI-A-001 | C | Còn | `exams/ui/authoring-group-flow.tsx:175,180` | — |
| UI-A-004 | C | Còn | `app/admin/admin-frame.tsx:90` | — |
| UI-C-010 | D | Còn | `exams/ui/exam-question.tsx:145`; `components/ui/radio-group.tsx` (`choice`); `home/ui/home-learning-blocks.tsx:47–50`; `classes/ui/my-classes-view.tsx:102–105`; `shared/ui/objects/class-ticket.tsx` | — |
| UI-A-008 | D | Còn | `stories/ui/admin-story-info-form.tsx:145`; `content/ui/curated-deck-form-dialog.tsx:48,118` | — |
| UI-A-002 | E | Còn | `media/screens/media-screen.tsx:86–87` | — |
| UI-A-003 | E | Còn | `stories/ui/chapter-block-editor.tsx:78`; `stories/ui/chapter-block-terms.tsx:35` | — |
| UI-A-007 | E | Còn | `docs/screens/screens.yaml:1693,2699`; `exam-authoring/screens/group-templates-screen.tsx:41`; `stories/screens/admin-comment-moderation-screen.tsx:22` | — |
| UI-C-005 | F | Còn | `home/ui/home-top-row.tsx:29` | — |
| UI-C-008 | F | Còn | `exams/ui/exam-result-view.tsx:52` | — |
| UI-A-006 | F | Còn | `stories/ui/admin-chapter-view.tsx:46,150` | — |
| UI-C-003 | F | Còn | `shared/ui/objects/mastery-meter.tsx:9–12`; `decks/ui/deck-card-list.tsx:72`; `decks/ui/search-view.tsx` | **D2** |
| UI-C-004 | F | Còn | `stories/ui/reader-view.tsx:89,105` | **D1** |
| UI-C-006 | F | Còn | `study/screens/learn-complete.ts`; `l10n/messages/study.ts:254,538`; `business-rules.md:127` | **D3** |
| UI-C-009 | F | Còn | `l10n/messages/study.ts:445,468` | D4 (đã có mặc định) |
| UI-A-005 | F | Còn | `admin/domain/dashboard-queue.ts:22–24`; `dashboard-queue.test.ts`; nhãn `admin.dash.queueCount` | **D5** |

Đường dẫn của `apps/web/src/features/…` viết tắt từ tên feature.

## Quyết định cần chủ dự án

WP-A đến WP-E và ba mục của WP-F (UI-C-005, UI-C-008, UI-A-006) không chờ các quyết định này.

**Điều review bỏ lọt.** D1 và D2 là chỗ hướng sửa đã chốt trái với ảnh mẫu đã duyệt của site học. DESIGN.md:29 coi gói ảnh mẫu `docs/process/ui-exemplars/client/` là bắt buộc. Lúc đối chất, cả Codex lẫn Claude Code đều không đối chiếu hai mục này với ảnh mẫu. Hai chỗ lệch chỉ lộ ra khi lập kế hoạch này.

| # | Mục | Lựa chọn | Đề xuất |
|---|---|---|---|
| D1 | UI-C-004, hai nút thích chương | (a) Giữ trái tim trên thanh đọc (`rbar/icb-3`, thấy suốt luồng đọc), bỏ nút "Thích chương" cuối chương (`rlay/reader/endch/btn`). Sửa S33 (`screens/S33.html` và ảnh) cho khớp. (b) Giữ cả hai như S33, rút mục. | **(a).** DESIGN.md:15 là luật chung ("không có hai nút làm cùng một việc"). Hướng sửa đã chốt cũng đòi một điều khiển dùng được suốt luồng đọc. |
| D2 | UI-C-003, mức thuộc ở hàng thẻ | (a) Theo DESIGN.md:37: hàng thẻ ở `/decks/$id` và `/search` có thêm chữ "n nấc" nhìn thấy được. Sửa S16, S22 cho khớp. (b) Theo ảnh mẫu S16, S22: chỉ thanh, kèm `aria-label` "Mức thuộc n trên 5". Sửa DESIGN.md:37 và rút mục. | **(a).** DESIGN.md:37 viết rõ "cả thanh năm đoạn và chữ". Màn thống kê đã có chữ "n nấc". Ở 360 px, mỗi đoạn chỉ vài pixel. |
| D3 | UI-C-006, lời hẹn ở màn xong Học mới | (a) Đọc khoảng ôn đang lưu của hộp 1 rồi viết "sau {n} ngày" bằng `msToDays` như Cài đặt. (b) Bỏ số ngày, chỉ báo thẻ đã vào lịch ôn. | **(a).** Đúng dữ liệu, cùng cách hiện với Cài đặt. Dữ liệu `srs_boxes` có sẵn trên máy. |
| D4 | UI-C-009, động từ tiếng Anh | Mặc định: **"Continue"** cho `home.next.exam.action` và `home.next.exam.title` ("Continue {title}"). | Không chờ: mọi chỗ còn lại đã dùng "Continue" (`home.next.resume.action`, `home.exam.resume`, `exam.attempt.resume`, `exam.hub.resumeOther`). Chủ dự án muốn "Resume" thì nói. |
| D5 | UI-A-005, nhãn đếm của hàng đợi | (a) Đổi thành số nhóm việc ("{count} nhóm việc" / "{count, plural, one {# group} other {# groups}}"). (b) Bỏ con số. | **(b).** Mỗi dòng đã có số riêng. Bỏ số thì hết đọc nhầm và bớt một chuỗi. |
| D6 | Cách chạy | Gộp nhánh `review/m24-cross-review` (chỉ tài liệu) vào `main` trước, để sổ lỗi trỏ được tới `findings/` và kế hoạch này nằm trên `main`. Sau đó mỗi WP là một nhánh `fix/m24-review-<wp>` từ `origin/main` mới nhất, mỗi WP một PR, chạy trong phiên bằng `executing-plans`. | Như bên trái. Phiên Lead gộp, khi chủ dự án đồng ý. |

## Ràng buộc chung

- **Không gọi Supabase thật** (`zrzibcjffwozemjlmdcp` có người dùng thật).
  - Migration chỉ chạy trên Postgres cục bộ của `pnpm test:db`.
  - Áp migration lên project và triển khai `sync-config.yaml` lên PowerSync là việc của chủ dự án (AGENTS.md). Thứ tự: migration trước, sync-config sau.
- **Không subagent, không agent team.** Làm tuần tự trong phiên (CLAUDE.md).
- **TDD** cho logic: test đỏ trước, rồi sửa. Đổi thuần trình bày hay chuỗi i18n thì đo bằng `verify:screen` hoặc script Playwright, không ép test đơn vị.
- **Sổ lỗi**, trước khi sửa mỗi khu vực:
  - Chạy `PYTHONPATH=tools/defect-log python3 -m defect_log consult <file hoặc thư mục>` và làm theo `prevention`. Báo cáo nêu ID đã áp.
  - Mỗi mục sửa xong có một file `docs/defects/<ngày>-<slug>.yaml`:
    - `found_by: review`, ghi ID review và đường dẫn `findings/<id>.md`;
    - phân tích v2 (`why_chain` ≥ 3 bậc, `pattern`, `escape`, `regression`, `similar`);
    - chạy `check --generated` rồi `generate`.
  - UI-C-001 và UI-C-002 đã có mục, không ghi thêm.
- **Sổ đăng ký trước code** cho state, hộp thoại hay hành động mới (skill `screen-registry`): UI-A-002, UI-A-003, UI-A-007, và UI-C-004 nếu chọn D1(a).
- **Giao diện:**
  - Skill `ui`; điều khiển chỉ dùng `components/ui`.
  - Không dùng giá trị tuỳ ý `[...]` trong `features/`, `shared/`, `app/` (DESIGN.md:58).
  - Sửa ở `components/ui` thì thêm hoặc sửa một dòng trong `docs/architecture/shadcn-local-changes.md` (SC38), không comment trong code (ADR 0010).
  - Đọc bản upstream bằng skill `shadcn` trước khi đổi một component.
- **Thi thử:** trong `writeTransaction`, đọc và ghi chỉ qua executor của transaction (`features/exams/AGENTS.md`).
- **Kiểm chứng:**
  - Trong lúc sửa: typecheck, lint và Vitest của file đã đổi.
  - Trước PR của mỗi WP: merge `origin/main` mới nhất rồi chạy `pnpm gate` một lần.
  - Màn đã đổi: `pnpm verify:screen --route <r> --final yes`, server `pnpm check:serve` đang chạy.
  - Báo cáo ghi lệnh và kết quả thật. Phần chưa chạy ghi "chưa chạy".
- **Commit:** mỗi mục một commit `fix(<vùng>): … (<ID>)`, kèm mục sổ lỗi của nó. Thân commit kết thúc bằng dòng `Co-Authored-By` như mọi commit của agent.

## Review Focus (đầu vào dễ vỡ, mỗi dòng có test ở nhiệm vụ nêu)

- Hai tab bắt đầu cùng đề gần như cùng lúc: chỉ một lượt `in_progress`, hai lời gọi trả cùng ID (NV 3).
- Lượt thử của editor: hàng `exam_attempt_answers`, `exam_results` mang `trial = true` và không xuống máy, kể cả dữ liệu cũ đã điền lại (NV 4).
- RPC của lượt bị từ chối: mọi hàng CRUD của lượt đó tính vào bị từ chối, không tính vào đã tải (NV 5).
- `import type` từ gói cấm trong `domain/` thì I2 đỏ; ngoại lệ U1, U2, U4 vẫn xanh (NV 2).
- Hộp thoại ở 360×640 và cỡ chữ Rất lớn: tiêu đề và hàng nút trong khung, thân cuộn được (NV 6, 7).
- Điểm 0 thì không có cột, chỉ còn đường đáy (NV 17).
- Đọc quy tắc tệp lỗi khi bảng đọc được: báo cạnh Tải lên, Thử lại gọi `rules.reload` chứ không gọi `table.reload` (NV 12).
- Mất mạng ở Template nhóm câu và Duyệt bình luận: hiện state OFFLINE, không hiện state Error (NV 14).

---

### Nhiệm vụ 0: Chuẩn bị (sau khi chủ dự án chốt D6)

**Files:** `docs/plans/wbs.md` (mục M24, từ dòng 592), WBS YAML theo skill `wbs-update`.

- [ ] **Bước 1:** Lead gộp `review/m24-cross-review` vào `main` (chỉ tài liệu, theo bảng Kiểm chứng của AGENTS.md: không chạy gate).
- [ ] **Bước 2:** Thêm vào M24 một dòng "Sửa sau review chéo M24 (22 mục)", trạng thái `PARTIAL`, `notes` trỏ tới kế hoạch này. Chạy validator mà skill `wbs-update` nêu. Commit cùng WP-A.
- [ ] **Bước 3:** Mỗi WP: `git fetch origin`, rồi `git switch -c fix/m24-review-<wp> origin/main`.

### Nhiệm vụ 1 (WP-A): Kiểm lại UI-C-001, UI-C-002 trên `main`

**Files:** không sửa.

- [ ] **Bước 1:** Đọc `scripts/check-serve.mjs:57`, `scripts/e2e-build.mjs:121`, `scripts/check-production-bundle.mjs:41`: cả ba dùng `pathToFileURL(process.argv[1]).href`. Đọc `scripts/spawn-command.test.mjs:66–75`: test chặn mẫu `` `file://${process.argv[1]}` `` và `require('playwright')`. Đọc `scripts/verify-screen.mjs:692`: dùng `requirePlaywright()`.
- [ ] **Bước 2:** Trên Windows, chạy `node --test scripts/spawn-command.test.mjs scripts/check-serve.test.mjs scripts/check-production-bundle.test.mjs`. Chờ: qua.
- [ ] **Bước 3:** Chạy `pnpm check:serve`, chờ cổng 4173 lên. Không đặt `NODE_PATH`, chạy `pnpm verify:screen --route / --final yes`. Chờ: chạy tới bảng kết quả, không có lỗi `Cannot find module 'playwright'`. Dừng server.
- [ ] **Bước 4:** Ghi kết quả vào báo cáo của WP-A. Không commit, không mục sổ lỗi mới.

### Nhiệm vụ 2 (WP-A): CODE-004, I2 kiểm cả `import type`

**Files:** `scripts/check-structure.mjs` (`DOMAIN_FORBIDDEN_PACKAGE` :88, `valueImports` :97, I2 :366), `scripts/check-structure.test.mjs`, `apps/web/src/features/admin/domain/default-site.ts`, `apps/web/src/features/home/domain/home-links.ts` và nơi gọi hai file này nếu kiểu đổi.

- [ ] **Bước 1:** `consult scripts/check-structure.mjs`, `consult apps/web/src/features/admin/domain`, `consult apps/web/src/features/home/domain`.
- [ ] **Bước 2:** Test đỏ, theo mẫu test I2 có sẵn trong `check-structure.test.mjs`:
  - (i) một file `domain/` có `import type { User } from '@supabase/supabase-js'` phải ra vi phạm I2;
  - (ii) cùng dạng `import type` ở chỗ ngoại lệ U1, U2, U4 vẫn không vi phạm.
- [ ] **Bước 3:** `node --test scripts/check-structure.test.mjs`. Chờ: (i) đỏ, (ii) xanh.
- [ ] **Bước 4:** I2 dùng danh sách import có cả `import type`. `valueImports` giữ nguyên cho luật khác đang dùng nó. Giữ ngoại lệ U1, U2, U4.
- [ ] **Bước 5:** Chạy lại test. Chờ: xanh. `node scripts/check-structure.mjs` lúc này phải báo đúng hai vi phạm mới: `default-site.ts:1` và `home-links.ts:1`.
- [ ] **Bước 6:** Hai file domain khai kiểu cấu trúc của chính nó, chỉ gồm trường được đọc:
  - `default-site.ts` thay `User` bằng kiểu chỉ có phần `app_metadata` mà hàm đọc;
  - `home-links.ts` thay `LinkProps` bằng kiểu đích `{ to, params?, search? }` mà nơi gọi truyền vào `AppLink`.
  - Typecheck bảo đảm nơi gọi vẫn khớp.
- [ ] **Bước 7:** `node scripts/check-structure.mjs`. Chờ: không vi phạm mới. Chạy `pnpm --filter @memox/web run typecheck`, `run lint`, và Vitest của `admin/domain`, `home/domain`.
- [ ] **Bước 8:** Mục sổ lỗi `m24-review-domain-type-import` (CODE-004). Commit.
- [ ] **Bước 9 (trước PR WP-A):** merge `origin/main`, chạy `pnpm gate` (vùng scripts và web). Ghi kết quả.

### Nhiệm vụ 3 (WP-B): CODE-001, một lượt đang mở dù hai tab bắt đầu cùng lúc

**Files:** `apps/web/src/features/exams/data/exam-local-store.ts:158–182` (`startAttempt`), `apps/web/src/features/exams/data/exam-local-store.test.ts`.

- [ ] **Bước 1:** `consult apps/web/src/features/exams/data`. Đọc `apps/web/src/features/exams/AGENTS.md`.
- [ ] **Bước 2:** Chép test `keeps one open attempt when two tabs start together` từ `t3/exam-concurrency.test.ts` vào `exam-local-store.test.ts`.
  - Dùng `SqliteTestDatabase` và `localSchemaSql` như bản T3, đổi import về đường dẫn của repo.
  - Nếu `writeTransaction` của bộ giả không khoá ghi như PowerSync, test phải tái hiện được việc hai lời gọi xen nhau. Không được để test xanh chỉ vì chạy tuần tự.
- [ ] **Bước 3:** `pnpm --filter @memox/web exec vitest run src/features/exams/data/exam-local-store.test.ts`. Chờ: đỏ, có 2 lượt `in_progress`.
- [ ] **Bước 4:** `startAttempt` chạy trong `database.writeTransaction(async (tx) => …)`:
  - đọc lượt đang mở bằng `tx.getAll(sql.selectRunningExamAttempt.sql, …)` theo bộ khoá phạm vi hiện tại;
  - có lượt thì trả lượt đó, không có thì `tx.execute(sql.insertExamAttempt.sql, …)`;
  - không gọi `database.*` bên trong transaction.
- [ ] **Bước 5:** Chạy lại test và toàn bộ test trong `features/exams/data`. Chờ: xanh.
- [ ] **Bước 6:** Mục sổ lỗi `m24-review-exam-start-race` (CODE-001, TPK-PRC-04). Commit.

### Nhiệm vụ 4 (WP-B): CODE-002, lượt thử không xuống máy ở bảng con

**Files:**
- Migration mới `supabase/migrations/<YYYYMMDDHHMMSS>_add_exams_trial_to_attempt_children.sql`. Tên theo skill `database-conventions`.
- `supabase/schemas/private/functions/exams/fc_exams_guard_row_owner_trigger.sql`.
- `powersync/sync-config.yaml:60–61`.
- `supabase/tests/sql/exam-offline-sync.test.sql`.
- `apps/web/src/infrastructure/powersync/schema-parity.contract.test.ts`.

- [ ] **Bước 1:** Nạp skill `database-conventions`, `supabase-postgres-best-practices`, `supabase-routine-conventions`. `consult supabase/migrations`, `consult powersync`. Đọc `supabase/AGENTS.md`.
- [ ] **Bước 2:** Đọc trigger `exam_attempts_trial_guard`. Migration 20261120103900, dòng 12: `BEFORE INSERT OR UPDATE OF trial, version_id ON exam_attempts`. Xác định cờ `trial` của lượt có đổi được sau khi đã có hàng con không. Đổi được thì bước 5 chép thêm cờ xuống hàng con, hoặc chặn việc đổi. Ghi lựa chọn vào commit.
- [ ] **Bước 3:** Test SQL đỏ, thêm vào mục 6 của `exam-offline-sync.test.sql`:
  - hàng `exam_attempt_answers` và `exam_results` của lượt thử có `trial = true`;
  - hàng của lượt thật có `trial = false`;
  - sau khi chạy phần điền lại, hàng có sẵn từ trước mang đúng cờ của lượt cha.
- [ ] **Bước 4:** Test hợp đồng đỏ: thêm vào `schema-parity.contract.test.ts` (đã đọc `sync-config.yaml`) một test "mọi query của stream `user_exams` trên `exam_attempts`, `exam_attempt_answers`, `exam_results` có `trial = false`". Chờ: đỏ ở hai bảng con.
- [ ] **Bước 5:** Migration:
  - `ALTER TABLE` thêm `trial boolean NOT NULL DEFAULT false` vào hai bảng con;
  - `UPDATE … FROM public.exam_attempts a WHERE a.id = attempt_id AND a.trial` để điền lại;
  - `CREATE OR REPLACE` trigger function cho đặt cả `new.user_id` lẫn `new.trial` từ lượt cha (một câu `SELECT … INTO`), sửa luôn file khai báo ở `supabase/schemas/`;
  - dựng lại trigger `exam_attempt_answers_owner` với `UPDATE OF attempt_id, user_id, trial`;
  - kiểm publication không dùng danh sách cột, nếu dùng thì thêm cột.
- [ ] **Bước 6:** `sync-config.yaml:60–61`: thêm `AND trial = false` vào hai SELECT con. Không lọc bằng subquery theo ID lượt: mỗi dòng thành một bucket (`offline-sync.md:102`). Danh sách cột SELECT giữ nguyên nên `schema.ts` không đổi.
- [ ] **Bước 7:** `pnpm test:db` và `pnpm --filter @memox/web exec vitest run src/infrastructure/powersync`. Chờ: xanh.
- [ ] **Bước 8:** Mục sổ lỗi `m24-review-trial-children-synced` (CODE-002). Ghi tác động: thống kê điểm (`select-exam-score-history.sql`, `stats-reader.ts:42–52`, TPK-TRY-03). Hàng thử đã có trên máy tự rời máy khi bucket đổi.
- [ ] **Bước 9:** Commit. Ghi trong PR hai việc của chủ dự án: áp migration, rồi triển khai `sync-config.yaml`.

### Nhiệm vụ 5 (WP-B): CODE-003, đếm đã tải đúng khi RPC của lượt bị từ chối

**Files:** `apps/web/src/infrastructure/powersync/supabase-connector.ts:94–125`, `supabase-connector.test.ts`.

- [ ] **Bước 1:** `consult apps/web/src/infrastructure/powersync`. Đọc `docs/runbooks/client-logging.md:61`.
- [ ] **Bước 2:** Chép test `reports every exam row rejected when the shared RPC rejects the attempt` từ `t3/upload-tally.test.ts` vào `supabase-connector.test.ts`. Kỳ vọng: RPC gọi một lần, `tally.uploaded` rỗng, `tally.rejected` có `exam_attempts`, `exam_attempt_answers`, `exam_results`. Chạy. Chờ: đỏ.
- [ ] **Bước 3:** Lưu kết quả RPC theo ID lượt (`Map<attemptId, outcome>`). Với mỗi hàng CRUD của lượt đó, dùng lại đúng kết quả ấy, thay cho `outcome.uploaded` cố định ở :111–115.
- [ ] **Bước 4:** Chạy `supabase-connector.test.ts` và `upload-plan.test.ts`. Chờ: xanh.
- [ ] **Bước 5:** Mục sổ lỗi `m24-review-upload-tally-rejected-attempt` (CODE-003). Commit.
- [ ] **Bước 6 (trước PR WP-B):** merge `origin/main`, chạy `pnpm gate` (vùng web và db).

### Nhiệm vụ 6 (WP-C): UI-C-007, hộp thoại giới hạn theo `dvh`, thân cuộn

**Files:** `apps/web/src/components/ui/dialog.tsx`, `docs/architecture/shadcn-local-changes.md`, `apps/web/src/features/settings/ui/srs-intervals-dialog.tsx`, và các hộp thoại có thân dài tìm được ở bước 2.

- [ ] **Bước 1:** Nạp skill `ui` và `shadcn`. Xem bản upstream của `dialog`. `consult apps/web/src/components/ui/dialog.tsx`.
- [ ] **Bước 2:** `rg -l "DialogContent" apps/web/src`. Lập danh sách hộp thoại có thân có thể dài: biểu mẫu, danh sách, wizard.
- [ ] **Bước 3:** Tái hiện bằng script Playwright ngắn (ngoài repo, trong scratchpad). Mở hộp Khoảng ôn ở 360×640, cỡ chữ thường và Rất lớn. Kiểm: tiêu đề và nút Xong có nằm trong khung nhìn không. Chờ: nút Xong ra ngoài khung.
- [ ] **Bước 4:** Sửa `dialog.tsx`:
  - `DialogContent` thành cột flex (`flex flex-col`, giữ `gap-6`), `max-h-[calc(100dvh-2rem)]`, `overflow-y-auto` làm đường lui cho hộp thoại chưa có thân riêng;
  - thêm `DialogBody` (`min-h-0 flex-1 overflow-y-auto`) để tiêu đề và hàng nút đứng yên, chỉ thân cuộn;
  - thêm một dòng vào `shadcn-local-changes.md`.
- [ ] **Bước 5:** `srs-intervals-dialog.tsx` và các hộp thoại ở bước 2 bọc phần giữa bằng `DialogBody`.
- [ ] **Bước 6:** Chạy lại script ở bước 3. Chờ: tiêu đề và Xong trong khung, thân cuộn được. Chạy Vitest của các hộp thoại đã đổi, typecheck, lint.
- [ ] **Bước 7:** `verify:screen --final yes` ở các route mở sẵn hộp thoại có trong `route-samples.yaml`. Chụp 360 và 1440, sáng và tối, ba hộp thoại mẫu: Khoảng ôn, biểu mẫu bộ thẻ mẫu, wizard soạn nhóm.
- [ ] **Bước 8:** Mục sổ lỗi `m24-review-dialog-no-max-height` (UI-C-007). Commit.

### Nhiệm vụ 7 (WP-C): UI-A-001, wizard soạn nhóm câu co theo khung

**Files:** `apps/web/src/features/exams/ui/authoring-group-flow.tsx:175,180`.

- [ ] **Bước 1:** Phần giữa (`max-h-128` ở :180) thành `DialogBody`. Bỏ chiều cao cố định để nó co theo phần còn lại. Header, nút Thoát và footer nằm ngoài `DialogBody`.
- [ ] **Bước 2:** Script Playwright: wizard ở 360×640, cỡ thường và Rất lớn. Header, Thoát và footer trong khung. Phần giữa cuộn. Ở 1440, `sm:max-w-5xl` giữ nguyên.
- [ ] **Bước 3:** Vitest của wizard, typecheck, lint. Mục sổ lỗi `m24-review-group-wizard-fixed-height` (UI-A-001). Commit.

### Nhiệm vụ 8 (WP-C): UI-A-004, menu điện thoại đóng khi chọn trang

**Files:** `apps/web/src/app/admin/admin-frame.tsx:90`, `apps/web/src/app/admin/admin-frame.test.tsx`.

- [ ] **Bước 1:** Test đỏ trong `admin-frame.test.tsx`: khổ điện thoại, mở menu, bấm một liên kết. Chờ sheet đóng (không còn `role="dialog"` của sheet). Chạy. Chờ: đỏ.
- [ ] **Bước 2:** Trong phần tử con của `SidebarProvider`, lấy `setOpenMobile` từ `useSidebar()`. Gọi `setOpenMobile(false)` ở `onClick` của liên kết trong `SidebarMenuButton`. Không sửa `sidebar.tsx`.
- [ ] **Bước 3:** Chạy test. Chờ: xanh. Mục sổ lỗi `m24-review-admin-sheet-stays-open` (UI-A-004). Commit.
- [ ] **Bước 4 (trước PR WP-C):** merge `origin/main`, chạy `pnpm gate` (vùng web).

### Nhiệm vụ 9 (WP-D): UI-C-010, căn đỉnh trong ô lưới

**Files:** `apps/web/src/components/ui/radio-group.tsx` (biến thể `choice`), `apps/web/src/features/exams/ui/exam-question.tsx:145`, `apps/web/src/features/home/ui/home-learning-blocks.tsx:47–50`, `apps/web/src/features/classes/ui/my-classes-view.tsx:102–105`, `apps/web/src/shared/ui/objects/class-ticket.tsx`, `docs/architecture/shadcn-local-changes.md`.

- [ ] **Bước 1:** `consult` các file trên. `rg -n 'variant="choice"' apps/web/src`: ghi 6 chỗ dùng khác của biến thể.
- [ ] **Bước 2:** Đo trước, ở 6 route của mục, cả `--final yes` lẫn `--widths 768,1024`. Ghi số hàng P7 theo từng bề rộng:
  - `/teach/exams/…e7001`
  - `/teach/exams/…/trials/…e7201/review`
  - `/study`
  - `/classes`
  - `/admin/exams/…e8001`
  - `/admin/exams/…/trials/…e7201/review`
  Mẫu id lấy ở `route-samples.yaml`.
- [ ] **Bước 3:** Biến thể `choice` căn theo đỉnh (`items-start`). Chấm radio giữ ở giữa dòng đầu của nhãn: canh lề trên theo chiều cao dòng, nằm trong `components/ui` nên dùng được giá trị tuỳ ý. Giữ nhãn và màu trạng thái. Thêm một dòng vào `shadcn-local-changes.md`.
- [ ] **Bước 4:** Vé lớp giãn theo ô: thêm `h-full` cho `AppLink` (`home-learning-blocks.tsx:50`, `my-classes-view.tsx:105`) và cho gốc `ClassTicket`. Giữ `min-h-43.5`.
- [ ] **Bước 5:** Đo lại như bước 2. Chờ: 0 hàng P7 ở 6 route, ở mọi bề rộng. Đo thêm 6 chỗ dùng khác của `choice`: không đổi hình so với trước, ngoài việc căn đỉnh.
- [ ] **Bước 6:** Mục sổ lỗi `m24-review-grid-cell-center-align` (UI-C-010, cả phần quy trình: P7 bật chặn sau lượt chỉ quét 360). Commit.

### Nhiệm vụ 10 (WP-D): UI-A-008, ô tích phân loại căn dòng đầu

**Files:** `apps/web/src/features/stories/ui/admin-story-info-form.tsx:145`, `apps/web/src/features/content/ui/curated-deck-form-dialog.tsx:48,118`.

- [ ] **Bước 1:** Trong cả hai file, Field ngang đổi thành `Field orientation="horizontal"` > `Checkbox` + `FieldContent` > `FieldLabel`. `FieldContent` là con trực tiếp của Field, đúng điều kiện `items-start` của `field.tsx`. Giữ `htmlFor` và vùng chạm.
- [ ] **Bước 2:** Đo route thông tin truyện bằng `--final yes` và `--widths 768,1024`. Chờ: 0 hàng P7. Hộp thoại bộ thẻ mẫu đo bằng script Playwright: ô tích ngang dòng đầu của nhãn hai dòng.
- [ ] **Bước 3:** Vitest của hai biểu mẫu (bấm nhãn vẫn tích được). Mục sổ lỗi `m24-review-checkbox-label-center` (UI-A-008). Commit.

### Nhiệm vụ 11 (WP-D): Quét P7 sau sửa

- [ ] **Bước 1:** Theo runbook `verify-screen.md`, mục đổi chế độ probe: `rg -n 'data-slot' apps/web/src` để lấy các route vẽ lưới nhiều cột. Quét `--final yes` (800 và `--phone-height 640`) và `--widths 768,1024`. Ghi số hàng P7 theo bề rộng vào PR.
- [ ] **Bước 2:** Hàng P7 còn lại ngoài hai mục này thì ghi danh sách vào PR, không sửa trong WP này. P7 ở 768/1024/1440 hiện chỉ cảnh báo, đang chờ chủ dự án quyết có áp không.
- [ ] **Bước 3 (trước PR WP-D):** merge `origin/main`, chạy `pnpm gate` (vùng web).

### Nhiệm vụ 12 (WP-E): UI-A-002, lỗi đọc quy tắc tệp ở Media

**Files:** `docs/screens/screen-states.yaml` (thêm state sau `ST-A-CONTENT-MEDIA-ERROR` :4978), `apps/web/src/features/media/screens/media-screen.tsx:86–87`, view của Media, `media-screen.test.tsx`, chuỗi i18n VI/EN.

- [ ] **Bước 1:** Đăng ký state `ST-A-CONTENT-MEDIA-RULES-ERROR`:
  - trigger: đọc quy tắc tệp lỗi khi bảng đọc được;
  - expected: thông báo cạnh Tải lên kèm Thử lại đọc lại quy tắc; Tải lên tắt.
  Chạy lệnh kiểm của skill `screen-registry`.
- [ ] **Bước 2:** Test đỏ trong `media-screen.test.tsx`: quy tắc lỗi, bảng có dữ liệu → có thông báo và nút Thử lại; bấm thì gọi `rules.reload`, không gọi `table.reload`. Chạy. Chờ: đỏ.
- [ ] **Bước 3:** Màn truyền trạng thái lỗi của `rules` và `onRetryRules={rules.reload}` xuống view. View vẽ thông báo cạnh Tải lên. `onRetry={table.reload}` của bảng giữ nguyên.
- [ ] **Bước 4:** Test xanh, typecheck, lint. Mục sổ lỗi `m24-review-media-rules-error-hidden` (UI-A-002). Commit.

### Nhiệm vụ 13 (WP-E): UI-A-003, hỏi lại trước khi bỏ khối hoặc từ đánh dấu

**Files:** `docs/screens/screens.yaml` và `actions.yaml` (`ACT-A-STORY-CHAPTER-BLOCK-EDIT` :3666, `ACT-A-STORY-CHAPTER-TERM-EDIT` :3681), `apps/web/src/features/stories/ui/chapter-block-editor.tsx:78`, `chapter-block-terms.tsx:35`, test của hai file, chuỗi i18n.

- [ ] **Bước 1:** Đăng ký hai hộp thoại `kind: dialog`, `parent: SCR-A-STORY-CHAPTER`, theo mẫu `SCR-A-STORY-REMOVE-LANGUAGE` (screens.yaml:2495): bỏ khối, và bỏ đánh dấu từ. Sửa `expected` của hai hành động: "hỏi lại bằng ConfirmDialog trước khi bỏ". Chạy lệnh kiểm của skill.
- [ ] **Bước 2:** Test đỏ cho mỗi file: bấm Bỏ thì hộp hỏi lại hiện ra. Huỷ thì khối hay từ vẫn còn. Xác nhận thì `onRemove` được gọi đúng ID. Chạy. Chờ: đỏ.
- [ ] **Bước 3:** Nút Bỏ mở `StoryConfirmDialog` (`admin-story-dialogs.tsx`, bọc `ConfirmDialog`). Chỉ khi xác nhận mới gọi `onRemove(block.id)` hay `onRemove(term.id)`.
- [ ] **Bước 4:** Test xanh, typecheck, lint. Mục sổ lỗi `m24-review-chapter-remove-no-confirm` (UI-A-003). Commit.

### Nhiệm vụ 14 (WP-E): UI-A-007, state OFFLINE cho hai màn chỉ chạy online

**Files:** `docs/screens/screens.yaml:1693` (`SCR-A-GROUP-TEMPLATES`), `:2699` (`SCR-A-STORY-COMMENTS`), `docs/screens/screen-states.yaml`, `apps/web/src/features/exam-authoring/screens/group-templates-screen.tsx:41`, `exam-authoring/ui/group-templates-view.tsx`, `apps/web/src/features/stories/screens/admin-comment-moderation-screen.tsx:22`, `stories/ui/comment-moderation-view.tsx`, test màn của hai feature.

- [ ] **Bước 1:** Sổ đăng ký: bỏ `state_na.connectivity` ở hai màn. Thêm `ST-A-GROUP-TEMPLATES-OFFLINE` và `ST-A-STORY-COMMENTS-OFFLINE` theo mẫu `ST-A-USERS-OFFLINE` (screen-states.yaml:4425). Chạy lệnh kiểm của skill.
- [ ] **Bước 2:** Test đỏ cho mỗi màn: đọc lỗi khi `useOnlineStatus()` là `false` → thông báo cần kết nối và nút Thử lại, không phải thông báo lỗi. Chạy. Chờ: đỏ.
- [ ] **Bước 3:** Hai màn tính trạng thái như `dashboard-screen.tsx:14`: `state.status === 'error' ? (online ? 'error' : 'offline') : state.status`. View vẽ nhánh `offline`. Template bỏ mô tả `sr-only` trùng tiêu đề.
- [ ] **Bước 4:** Test xanh, typecheck, lint. Mục sổ lỗi `m24-review-online-only-no-offline-state` (UI-A-007, cả phần quy trình: `state_na` "online only" không được đối chiếu với các màn cùng loại). Commit.
- [ ] **Bước 5 (trước PR WP-E):** merge `origin/main`, chạy `pnpm gate`. Diff đụng `docs/screens/*.yaml` nên có vùng `tools:ui-inventory`.

### Nhiệm vụ 15 (WP-F): UI-C-005, chữ "Hôm nay" ẩn bằng `sr-only`

**Files:** `apps/web/src/features/home/ui/home-top-row.tsx:29`.

- [ ] **Bước 1:** Đổi `hidden md:inline` thành `sr-only md:not-sr-only`. Phần nhìn thấy giữ như S05 (`.hide-m`, S05.html:430).
- [ ] **Bước 2:** Test của `home-top-row` (thêm nếu chưa có): tên truy cập của chip có "Hôm nay". `verify:screen --route / --final yes`: 360 không đổi hình, 1440 như cũ. Mục sổ lỗi `m24-review-today-chip-hidden-name` (UI-C-005). Commit.

### Nhiệm vụ 16 (WP-F): UI-A-006, cột Soạn của chương tối đa 720 px

**Files:** `apps/web/src/features/stories/ui/admin-chapter-view.tsx:46,150`.

- [ ] **Bước 1:** `TabsContent value="write"` thêm `max-w-180` (720 px, DESIGN.md:27). Thẻ xem trước giữ bề rộng vùng đọc.
- [ ] **Bước 2:** `verify:screen --final yes` route soạn chương: ở 1440 cột Soạn rộng ≤ 720 px. Mục sổ lỗi `m24-review-chapter-write-too-wide` (UI-A-006). Commit.

### Nhiệm vụ 17 (WP-F): UI-C-008, cột điểm đúng tỉ lệ

**Files:** `apps/web/src/features/exams/ui/exam-result-view.tsx:52`, `exam-result-view.test.tsx`.

- [ ] **Bước 1:** Test đỏ với ba lượt 0, 50 %, 100 %. Chờ chiều cao 0 % (không vẽ cột, còn đường đáy), 50 %, 100 %. Chạy. Chờ: đỏ ở điểm 0, đang ra 4 %.
- [ ] **Bước 2:** Bỏ `Math.max(4, …)`. Điểm 0 thì không vẽ cột.
- [ ] **Bước 3:** Test xanh. Mục sổ lỗi `m24-review-score-bar-floor` (UI-C-008). Commit.

### Nhiệm vụ 18 (WP-F, chờ D2): UI-C-003, chữ "n nấc" ở hàng thẻ

**Files** (theo D2(a)):
- `apps/web/src/shared/ui/objects/mastery-meter.tsx`: thêm biến thể có chữ nhìn thấy được.
- `apps/web/src/features/decks/ui/deck-card-list.tsx:72` và `search-view.tsx`.
- Chuỗi i18n: dùng lại `stats.mastery.row` hoặc thêm khoá mới.
- `docs/process/ui-exemplars/client/screens/S16.html`, `S22.html` và ảnh.

- [ ] **Bước 1:** Test đỏ của `MasteryMeter`: biến thể có chữ thì render "3 nấc" thấy được; tên truy cập vẫn đủ.
- [ ] **Bước 2:** Thêm biến thể, hai danh sách dùng nó. `verify:screen` `/decks/…d002` và `/search?q=ne`, 360 và 1440. Chữ không đẩy hàng xuống dòng.
- [ ] **Bước 3:** Sửa S16, S22 cho khớp. Mục sổ lỗi `m24-review-mastery-text-missing` (UI-C-003). Commit.
- Theo D2(b): chỉ sửa DESIGN.md:37 (hàng thẻ chỉ có thanh, kèm tên truy cập), ghi mục `NOT_A_BUG` nêu lý do, không sửa code.

### Nhiệm vụ 19 (WP-F, chờ D1): UI-C-004, một điều khiển thích chương

**Files** (theo D1(a)): `apps/web/src/features/stories/ui/reader-view.tsx:105`, test của màn đọc, `docs/screens/actions.yaml` (`ACT-C-STORY-READER-LIKE` :3825), `docs/process/ui-exemplars/client/screens/S33.html` và ảnh.

- [ ] **Bước 1:** Sửa `expected` của `ACT-C-STORY-READER-LIKE` cho còn một chỗ: trái tim trên thanh đọc.
- [ ] **Bước 2:** Test đỏ: cuối chương chỉ có một nút có `aria-pressed` cho thích. Bỏ nút cuối chương ở :105, giữ trái tim ở :89. Test xanh.
- [ ] **Bước 3:** Sửa S33 (bỏ `rlay/reader/endch/btn`). `verify:screen` route đọc chương. Mục sổ lỗi `m24-review-two-like-buttons` (UI-C-004). Commit.

### Nhiệm vụ 20 (WP-F, chờ D3): UI-C-006, lời hẹn theo khoảng ôn của hộp 1

**Files** (theo D3(a)): `apps/web/src/features/study/screens/learn-complete.ts`, nơi nạp dữ liệu cho màn (đọc hộp 1 qua `SrsSettingsRepository` của `@/features/srs`), `l10n/messages/study.ts:254,538`, `docs/product/business-rules.md:127`, test của `learn-complete`.

- [ ] **Bước 1:** Test đỏ: hộp 1 lưu 129.600.000 ms. Chờ lời hẹn "sau 2 ngày" (`msToDays` làm tròn lên, như Cài đặt). Mặc định thì "sau 1 ngày".
- [ ] **Bước 2:** Chuỗi `study.complete.note` nhận `{days, number}` ở cả VI và EN, có dạng số nhiều ở EN. Màn truyền `msToDays(box1.reviewIntervalMs)`.
- [ ] **Bước 3:** Sửa `business-rules.md:127` thành "sau khoảng ôn của hộp 1 (mặc định 1 ngày)". Test xanh. Mục sổ lỗi `m24-review-learn-complete-fixed-day` (UI-C-006). Commit.
- Theo D3(b): chuỗi bỏ số ngày. Test khoá chuỗi không có số. Vẫn sửa business-rules.md:127.

### Nhiệm vụ 21 (WP-F, D4 đã có mặc định): UI-C-009, cùng một động từ tiếng Anh

**Files:** `apps/web/src/l10n/messages/study.ts:445,468`.

- [ ] **Bước 1:** `home.next.exam.action` đổi thành `'Continue'`, `home.next.exam.title` đổi thành `'Continue {title}'`. Kiểm test i18n (khoá đủ hai locale) và test nào khoá chữ "Resume" (`rg -n "Resume" apps/web/src`).
- [ ] **Bước 2:** Chụp `/study` và `/exams` tiếng Anh ở 1440. Mục sổ lỗi `m24-review-resume-continue-wording` (UI-C-009). Commit.

### Nhiệm vụ 22 (WP-F, chờ D5): UI-A-005, thứ tự hàng đợi Tổng quan

**Files:** `apps/web/src/features/admin/domain/dashboard-queue.ts:22–24`, `dashboard-queue.test.ts`, view Tổng quan (`dashboard-view.tsx`), chuỗi `admin.dash.queueCount` VI/EN.

- [ ] **Bước 1:** Sửa test đang khoá thứ tự sai ("puts the conversations waiting for an answer first"). Test mới theo support-chat.md:243:
  - có cả lỗi thiết bị lẫn tin chờ thì thứ tự là `deviceErrors`, `supportWaiting`, …;
  - chỉ có cảnh báo thiết bị thì `deviceWarnings`, `supportWaiting`, ….
  Chạy. Chờ: đỏ.
- [ ] **Bước 2:** Đẩy `supportWaiting` vào ngay sau nhánh thiết bị. Test xanh.
- [ ] **Bước 3:** Theo D5(b): bỏ con số khỏi tiêu đề hàng đợi, xoá khoá `admin.dash.queueCount` ở VI và EN, sửa test view nếu có. Theo D5(a): đổi chuỗi thành số nhóm việc.
- [ ] **Bước 4:** Mục sổ lỗi `m24-review-dashboard-queue-order` (UI-A-005). Commit.
- [ ] **Bước 5 (trước PR WP-F):** merge `origin/main`, chạy `pnpm gate` (vùng web).

### Nhiệm vụ 23: Kết thúc

- [ ] **Bước 1:** Cập nhật WBS theo skill `wbs-update`. Đủ 22 mục có code và test thì `VERIFIED_DONE`. Còn mục chờ quyết định hay mục bị rút thì `PARTIAL`, `notes` ghi ID còn lại.
- [ ] **Bước 2:** Mỗi PR ghi:
  - loại diff, lệnh đã chạy với kết quả thật;
  - ID sổ lỗi đã áp (`consult`) và mục sổ lỗi mới;
  - "e2e đang tắt".
- [ ] **Bước 3:** Phiên Lead gộp từng PR khi chủ dự án đồng ý. Gộp xong theo dõi bản deploy Vercel tới khi `READY`.
- [ ] **Bước 4:** Nhắc chủ dự án hai việc của CODE-002: áp migration, rồi triển khai `sync-config.yaml`.

# Khắc phục sau rà soát dự án 2026-12-12: kế hoạch triển khai

> Thực thi bằng `superpowers:executing-plans`, trong phiên, không dùng subagent (luật repo). Bước dùng checkbox (`- [ ]`).
>
> Trạng thái: **đã chốt theo uỷ quyền của chủ dự án ngày 2026-12-12**; quyết định cuối cùng nằm ở mục "Quyết định" của lộ trình (dẫn ở dưới). Chưa có thay đổi mã nào. Kế hoạch viết tay theo khuôn của [`2026-12-11-stories-multilingual.md`](2026-12-11-stories-multilingual.md) vì phiên rà soát không có skill `superpowers:*`.
>
> Thứ tự thực thi chung với kế hoạch sửa review chéo M24, chỗ hai kế hoạch đụng nhau, quyết định đã chốt và cách chạy: [`2026-12-12-remediation-roadmap.md`](2026-12-12-remediation-roadmap.md). Thứ tự ở lộ trình đó thay cho dòng "Thứ tự đề xuất" bên dưới.

**Mục tiêu:** đóng các điểm bất cập mà đợt rà soát 2026-12-12 tìm ra, theo từng bước nhỏ có kiểm chứng. Xong kế hoạch thì: `main` sạch theo chính máy đo của repo, lịch sử migration production khớp tên file, tài liệu nguồn sự thật khớp code, repo gọn lại, và bố cục desktop được sửa một lần ở tầng dùng chung thay vì từng màn.

**Nguồn:** rà soát trên `main` `71ca6458` (2026-12-12 14:10 KST). `main` lúc viết kế hoạch là `f08f58b8`, chỉ khác 3 file tài liệu. Mọi số ở mục "Số đo gốc" đo lại được bằng lệnh ghi kèm.

**Phạm vi:** 10 nhiệm vụ (NV), mỗi nhiệm vụ một nhánh và một PR. Không thêm migration, không sửa `powersync/`. Không đổi nghiệp vụ, trừ chỗ QĐ-2 chốt.

**Công nghệ:** như `AGENTS.md`; thêm Supabase MCP (chỉ đọc, trừ một bước ghi được duyệt ở NV 4).

## Số đo gốc

| Điều | Số đo ngày 2026-12-12 | Đo lại bằng |
|---|---|---|
| Cổng kiểm của repo | typecheck, lint, unit (569 file, 4.418 test, 1 expected fail), build, `test:db` (232 migration, 80 test SQL), scripts (530 test), edge (183 test), tools (165 test): đều qua | `pnpm gate --all` |
| Đo màn toàn site, preset `--loop` | 153 dòng (98 route + 55 công thức state): 149 sạch, 4 đỏ; 8 phút trên 2 nhân | lệnh ở NV 3 |
| Đo màn toàn site, preset `--final` (đo thêm khi gộp với review chéo, trên `f08f58b8`) | cùng 153 dòng: 149 sạch, cùng 4 dòng đỏ; 19 phút 38 giây trên 2 nhân; 5 route có cảnh báo P7 ở 1440 | lệnh ở NV 3 với `--final yes` |
| Lịch sử migration production | 232 dòng, đủ 232 tên; 115 dòng có `version` khác tên file (các file từ `20261127…` tới `20261212…`) | MCP `list_migrations` so với `ls supabase/migrations` |
| Dung lượng được track | 42.538 file, 823 MB: ảnh trong `docs/` 456 MB (3.256 file), `apk/` 321 MB (33.743 file), phần còn lại khoảng 46 MB | `du -sh --apparent-size apk docs` |
| Dependency của `apps/web` | 20/59 gói không có import nào | vòng `rg` ở NV 7 |
| Tải lần đầu | 74 file JS, 1.833 kB (536 kB gzip); chunk chuỗi i18n 434 kB (103 kB gzip, cả `vi` lẫn `en`); precache 382 mục, 8,2 MB | `pnpm --filter @memox/web build` |
| Sổ đăng ký | 473/1.097 state khai `verify: e2e` hoặc `e2e+visual`; e2e tắt từ 2026-11-17 | đếm `verify:` trong `docs/screens/screen-states.yaml` |
| Khung trang | gốc trang site học `max-w-312`: 39 chỗ ở 24 file, ít nhất 24 chuỗi lớp khác nhau; gốc trang quản trị `max-w-300`: 17 chỗ ở 16 file, 4 biến thể | `rg -c "max-w-312" apps/web/src/features apps/web/src/app -g '*.tsx' -g '!*.test.*'` |

## Quyết định cần chủ dự án

Mỗi quyết định chặn đúng nhiệm vụ ghi ở cột cuối; nhiệm vụ khác làm được ngay.

Bảng dưới là đề xuất lúc lập kế hoạch. Chủ dự án đã giao phiên rà soát tự quyết (2026-12-12); bản chốt nằm ở mục "Quyết định" của [lộ trình](2026-12-12-remediation-roadmap.md). Bản chốt khác đề xuất ở năm dòng: QĐ-4 (giữ nguyên `AGENTS.md:92`), QĐ-6 (nhánh backup thay cho bản lưu ngoài repo), QĐ-7 (ảnh bằng chứng được phép ở `docs/process/<đợt>/shots/`), QĐ-8 (không làm phần C trong lộ trình này), QĐ-9 (không chờ xem hạn mức phút). Các nhiệm vụ bên dưới đã sửa theo bản chốt.

| QĐ | Câu hỏi | Đề xuất | Chặn |
|---|---|---|---|
| QĐ-1 | Cho sửa cột `version` của 115 dòng lịch sử migration trên production (không đổi schema, có bảng sao lưu)? | Đồng ý, chạy qua MCP sau khi xem câu lệnh | NV 4 phần B |
| QĐ-2 | Slide "Ôn tập" và "Học mới" của hero trang Học: vẽ lại hàng bộ thẻ như sổ đăng ký ghi, hay bỏ luật đó và nhận khoảng trống là chủ ý? | (a) vẽ lại ở slide Ôn tập đúng như sổ; slide Học mới dùng cùng kiểu hàng | NV 2 |
| QĐ-3 | Đổi câu chữ `AGENTS.md` và skill `agent-team`: việc giao diện đo **mọi dòng** của route đã đổi bằng `pnpm verify:site --route` | Đồng ý | NV 3 bước 6 |
| QĐ-4 | Câu "Nguồn sự thật" về schema ở `AGENTS.md:5` và hai chỗ cũ ở dòng 92, 93 | Như NV 5 phần B | NV 5 phần B |
| QĐ-5 | Các câu hỏi sản phẩm mở từ tháng 11 (D1, R1, R3, R5) | Chốt theo hành vi code đang có | NV 5 phần C |
| QĐ-6 | Gỡ khỏi repo phần `apk/` không công cụ nào đọc (khoảng 257 MB, 31.400 file), sau khi chủ dự án lưu một bản ở nơi khác | Đồng ý | NV 8 phần A |
| QĐ-7 | Ảnh bằng chứng không commit nữa; gỡ 344 MB ảnh cũ ở ba thư mục; giữ `ui-exemplars/` | Đồng ý | NV 8 phần B |
| QĐ-8 | Sửa desktop bằng khung trang dùng chung theo bốn loại màn, làm thử từng loại trước khi nhân rộng | Đồng ý làm phần A và B; phần C chờ xem ảnh | NV 9 phần B, C |
| QĐ-9 | Bật một workflow chạy mỗi đêm trên GitHub Actions (CI hiện chỉ chạy tay theo quyết định cũ) | Đồng ý, sau khi xem hạn mức phút của gói | NV 10 |

## Ràng buộc chung

- Luật của `AGENTS.md`, `CLAUDE.md`, `DESIGN.md` giữ nguyên. E2E đang tắt: không chạy, không sửa spec.
- Mỗi nhiệm vụ một nhánh từ `main` mới nhất. Không merge vào `main` (chỉ phiên Lead, `AGENTS.md` mục "Merge và CI").
- Trước khi sửa một khu vực: `PYTHONPATH=tools/defect-log python3 -m defect_log consult <đường dẫn>`. Lỗi bắt được ghi sổ trong cùng thay đổi (NV 1, 2, 3, 4, 6, 8 đều có mục sổ lỗi). Mục sinh từ đợt rà soát ghi `--found-by review`, `detection` dẫn [`2026-12-12-audit-findings.md`](2026-12-12-audit-findings.md), cùng cách với 20 mục của review chéo M24.
- Việc giao diện theo skill `ui`. Chỉ dùng ảnh **chụp mới** bằng `verify:screen` (chủ dự án 2026-12-12: "Ảnh đang mở trong dự án thì đều toàn là ảnh cũ"); ảnh có sẵn trong repo không phải bằng chứng.
- Kiểm chứng theo bảng "Kiểm chứng" của `AGENTS.md` (loại diff ghi ở từng nhiệm vụ). Báo cáo ghi đã chạy gì với kết quả thật; bước chưa chạy ghi "chưa chạy".
- Production chỉ đọc. Bước ghi duy nhất là NV 4 phần B, chỉ làm theo lệnh chủ dự án trong phiên.
- Không thêm dependency. Script mới theo khuôn `scripts/<tên>.mjs` kèm `scripts/<tên>.test.mjs`.

## Thứ tự và phụ thuộc

| NV | Việc | Phụ thuộc | Cỡ | Loại diff |
|---|---|---|---|---|
| 1 | Trang bộ thẻ có bộ con: luật 4 ở desktop | — | S | `apps/web/` |
| 2 | Hero trang Học: slide Ôn tập, Học mới | QĐ-2 | M | `apps/web/`, có thể `docs/screens/` |
| 3 | Lệnh `verify:site` | NV 1, NV 2 để lượt toàn site xanh | M | `scripts/`, `package.json`, tài liệu |
| 4 | Lịch sử migration production | QĐ-1 cho phần B | S | `scripts/`, tài liệu, một bước ghi production |
| 5 | Tài liệu nguồn sự thật | QĐ-4, QĐ-5 cho phần B, C | M | `docs/`, `README.md`, `AGENTS.md` |
| 6 | `theme-color` và màu cũ | — | S | `apps/web/` |
| 7 | Dependency thừa, file lạc | — | S | `package.json`, lockfile |
| 8 | Dung lượng repo | QĐ-6, QĐ-7 | M | `apk/`, `docs/`, `scripts/` |
| 9 | Khung trang theo loại màn | QĐ-8 cho phần B, C; NV 3 | L | `apps/web/` |
| 10 | Lượt kiểm mỗi đêm | QĐ-9, NV 3 | S | `.github/` |

Thứ tự đề xuất khi chỉ xét riêng kế hoạch này: 1 → 2 → 3 → 6 → 7 → 4 → 5 → 8 → 9 → 10. NV 4, 5, 6, 7 không phụ thuộc nhau, làm xen được. Khi làm cùng kế hoạch sửa review chéo M24 thì theo bảng "Thứ tự chung" của [lộ trình](2026-12-12-remediation-roadmap.md): NV 4 lên sớm (trước khi migration của CODE-002 được áp), NV 5, 8, 9 lùi sau các WP của review vì cùng sửa một số file.

---

### Nhiệm vụ 1: Trang bộ thẻ có bộ con lệch luật 4 ở desktop

**Files:** sửa `apps/web/src/features/decks/ui/deck-detail-view.tsx` (dòng 153–154); mục sổ lỗi mới.

**Hiện trạng:** trong `DeckSubDecks`, `section` dùng `gap-4` (16 px giữa đầu mục và lưới), đầu mục dùng `gap-y-3` (12 px giữa tiêu đề và hàng lọc; hàng lọc xuống dòng từ `md` vì `md:basis-full` ở dòng 158). Máy đo báo `D groups 16 px apart, 12 px inside (rule 4)` ở 1440, sáng và tối. Trang `/decks` cùng kiểu lưới dùng `gap-8` (`deck-list-view.tsx:177`) và sạch.

- [ ] **Bước 1:** `PYTHONPATH=tools/defect-log python3 -m defect_log consult apps/web/src/features/decks/ui`, đọc `prevention` của các mục hiện ra.
- [ ] **Bước 2:** `pnpm check:serve` chạy nền. Tái hiện: `pnpm verify:screen --route /decks/00000000-0000-4000-8000-00000000d010 --signed-in yes --seed tree --states data --final yes` → mong đợi `RESULT: 2 problem(s)`. Giữ ảnh "trước".
- [ ] **Bước 3:** sửa nhỏ theo skill `ui`: khoảng giữa đầu mục và lưới từ `md` lên ít nhất 24 px (đề xuất `gap-4 md:gap-6` ở dòng 153). Không đổi điện thoại.
- [ ] **Bước 4:** chạy lại lệnh bước 2 → `RESULT: clean`. Chạy thêm `pnpm verify:screen --route /decks --signed-in yes --seed library --final yes` → clean. Mở ảnh "sau" ra xem.
- [ ] **Bước 5:** `pnpm --filter @memox/web run typecheck`, `run lint`, `exec vitest run src/features/decks/ui`.
- [ ] **Bước 6:** sổ lỗi: `python3 -m defect_log new deck-subdeck-head-rule-4-desktop --kind technical --found-by review --area decks`. Điều tra và ghi `escape` (vì sao lượt đo của các nhánh sửa trang bộ thẻ ngày 2026-12-12 không đo dòng `--seed tree --states data`). `check --generated`, `generate`.
- [ ] **Bước 7:** commit `fix(decks): giãn khoảng đầu mục bộ con theo luật 4 ở desktop`. Trước PR: `pnpm gate` (vùng web).

**Xong khi:** hai lệnh ở bước 4 sạch; mục sổ lỗi qua `check --generated`.

**Cùng màn:** NV 18 của kế hoạch review (UI-C-003) thêm chữ "n nấc" vào hàng thẻ của trang này (`deck-card-list.tsx`). Nhiệm vụ nào làm sau thì chạy lại lệnh ở bước 2.

### Nhiệm vụ 2: Hero trang Học thiếu hàng bộ thẻ ở slide Ôn tập (cần QĐ-2)

**Files:** sửa `apps/web/src/features/home/ui/home-next.tsx`, `home-view.test.tsx`; có thể `docs/product/business-rules.md` §6f và `docs/screens/screen-states.yaml` (tuỳ QĐ-2); mục sổ lỗi mới.

**Hiện trạng (đã kiểm trên code):**

- Máy đo: `/study` đỏ ở 3 trong 7 dòng của danh sách sinh, đều là dòng mà không slide nào có thanh tiến độ: `dead space … between 149 px at band/hero2/txt` (ngưỡng 128 px) trên slide "thẻ đến hạn" và "thẻ mới", ở 1440.
- Cơ chế: từ `xl`, cột chữ `self-stretch` (`home-next.tsx:134`) cao bằng cột vật thể `h-84` (dòng 190), khối nút dính đáy bằng `mt-auto` (dòng 149). Slide `review` và `learn` trả `bar: null` (dòng 39, 41), nên giữa dòng dẫn và hàng nút không có gì.
- Lệch đặc tả: `ST-C-HOME-NEXT-REVIEW` (`docs/screens/screen-states.yaml:452`) và `business-rules.md:612` ghi slide Ôn tập có "tối đa 3 bộ gốc nhiều thẻ đến hạn nhất, mỗi bộ một hàng (tên, thanh tỉ lệ so với bộ nhiều nhất, số)". Domain đã tính (`features/home/domain/home-plan.ts:73`, test `home-plan.test.ts:20`). `features/home/ui` không đọc `next.decks`. State này khai `verify: e2e` nên hiện không test nào giữ.
- Hai phần có tuổi khác nhau. Thiếu hàng bộ thẻ đã có từ 1f133bae, gốc của review chéo M24: `slideWords` trả `bar: null` cho `review` và `learn` ở cả hai commit, và review chéo không ghi mục này. Khoảng hở 149 px thì xuất hiện trong 83 commit sau đó: ở 1f133bae lượt `--final` toàn site của review chỉ đỏ 3 dòng, đều do P7 (`docs/process/m24-cross-review/t1/measure.md`), không dòng nào đỏ vì `dead-space`.
- Cùng màn với ba nhiệm vụ của kế hoạch review: NV 9 (vé lớp, `home-learning-blocks.tsx`), NV 15 (chip tiến độ, `home-top-row.tsx`), NV 21 (chuỗi `home.next.exam.*`). Khác file; mỗi nhiệm vụ đo lại đủ 7 dòng ở bước 3.

**QĐ-2, các phương án:**

| | Phương án | Hệ quả |
|---|---|---|
| a (đề xuất) | Vẽ lại 3 hàng bộ ở slide Ôn tập; slide Học mới dùng cùng kiểu hàng với bộ nhiều thẻ mới nhất | Đúng sổ đăng ký cho Ôn tập; Học mới phải sửa `business-rules.md:614` và `ST-C-HOME-NEXT-LEARN` trước khi code |
| b | Bỏ luật 3 hàng khỏi §6f và sổ; nhận khoảng trống là chủ ý, gắn `data-allow-space` kèm lý do | Không đổi giao diện; hero vẫn hở 149 px ở hai trạng thái hay gặp nhất |
| c | Chỉ vẽ lại ở slide Ôn tập; slide Học mới gắn `data-allow-space` | Không sửa luật; hai slide khác nhau |

**Chốt:** phương án a. Căn cứ: §6f mục 4, sổ đăng ký và ảnh mẫu S05b cùng ghi 3 hàng bộ thẻ ở slide Ôn tập; domain đã tính `decks` cho cả `review` lẫn `learn` (`home-plan.ts:73–74`). Điện thoại theo điều kiện ở bước 7.

- [ ] **Bước 1:** `defect_log consult apps/web/src/features/home`.
- [ ] **Bước 2:** nếu QĐ-2 đổi luật: sửa `business-rules.md` §6f và `screen-states.yaml` **trước** code, rồi `python3 -m ui_inventory registry`, `registry --check`, `validate`, `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report` (skill `screen-registry`).
- [ ] **Bước 3:** tái hiện đủ 7 dòng: `PYTHONPATH=tools/ui-inventory python3 -m ui_inventory routes --site client | rg '^/study ' > .verify-screen/study.txt`, rồi `pnpm verify:screen --routes-file .verify-screen/study.txt --final yes`. Ghi dòng nào đỏ.
- [ ] **Bước 4:** viết 5 dòng của skill `ui` (người dùng vào để làm gì, thứ to nhất, nút chính, thứ bỏ đi, desktop khác điện thoại ở đâu).
- [ ] **Bước 5 (test trước):** thêm test đỏ vào `home-view.test.tsx`: slide Ôn tập vẽ tối đa 3 hàng bộ lấy từ `next.decks` (tên, thanh, số). Chạy `pnpm --filter @memox/web exec vitest run src/features/home/ui` → đỏ.
- [ ] **Bước 6:** hiện thực trong `home-next.tsx`. Chỉ sửa `ui/`; không sửa `domain/`, `hooks/`. Giữ các `data-slide-anchor`.
- [ ] **Bước 7:** đo lại 7 dòng với `--final yes` → clean, gồm `dead-space` và `slide-steady`. Đo thêm điện thoại nhỏ: thêm `--phone-height 640` → `fold-budget` không đỏ. Nếu điện thoại vượt ngân sách thì chỉ vẽ hàng từ `xl` và ghi rõ trong báo cáo.
- [ ] **Bước 8:** typecheck, lint, test của `features/home`. Nếu test mới phủ `expected` của state thì đổi `verify` của state đó thành `unit` (lặp lại lệnh ở bước 2).
- [ ] **Bước 9:** sổ lỗi `--found-by review --area home`. Xét `recurrence_of`: `2026-12-11-home-hero-dead-space-under-short-slide` cho khoảng hở (cùng hiện tượng; probe `dead-space` đã chặn từ mục đó), và `2026-12-10-background-shell-components-lost-in-rewrite` cho hàng bộ thẻ bị mất nếu cùng pattern. `escape` phải trả lời: sổ lỗi `2026-12-12-learn-hero-reserved-space-shows-as-gaps` ghi `--final /study` clean, trong khi trên `main` chính dòng mặc định `--seed library` đỏ; nhánh đó đã đo bằng lệnh nào. `similar`: soát từng state `verify: e2e` của `SCR-C-HOME` so với giao diện, ghi kết quả từng state.
- [ ] **Bước 10:** commit, `pnpm gate`.

**Xong khi:** 7 dòng `/study` sạch ở `--final yes`; test mới xanh; sổ đăng ký và §6f nói cùng một điều với giao diện.

### Nhiệm vụ 3: Lệnh `verify:site` (đo mọi dòng của một route, hoặc cả site)

**Lý do:** `pnpm gate --all` có 12 bước, không bước nào đo màn; `verify:screen` chạy tay theo route. Hai màn ở NV 1, 2 đỏ trên `main` dù các nhánh sửa chúng báo đã đo sạch. Danh sách sinh từ sổ đăng ký có 7 dòng cho `/study`, 3 dòng đỏ, gồm cả dòng mặc định `--seed library`; trang bộ thẻ đỏ ở dòng `--seed tree --states data`. Lệnh đo thật của các nhánh đó chưa rõ (NV 1 bước 6 và NV 2 bước 9 điều tra); một lệnh đo đủ mọi dòng của route thì không phụ thuộc người chạy chọn seed nào. Cùng gốc với sổ lỗi `2026-12-11-home-variants-never-measured` (đo theo route, không theo state) và với nhóm "máy kiểm báo sạch ở chỗ chưa kiểm" của review chéo M24 (`report.md` mục 2.1).

**Phạm vi đo:** mặc định là `--route`, tức mọi dòng của đúng route đã đổi. Đo cả site chỉ khi sửa `components/ui`, `shared/ui`, token, hoặc trong lượt mỗi đêm của NV 10. Đây là luật phạm vi đã có ở `docs/runbooks/verify-screen.md:72` (sổ lỗi `2026-12-11-lead-full-site-scan-for-one-component-fix`); lệnh mới không nới nó.

**Files:** tạo `scripts/verify-site.mjs`, `scripts/verify-site.test.mjs`; sửa `package.json` gốc (script `verify:site`), `docs/runbooks/verify-screen.md` (mục "Đo toàn site"), `docs/runbooks/gate-performance.md` (số đo). Sau QĐ-3: `AGENTS.md` (mục "Lệnh"), `.claude/skills/agent-team/SKILL.md` (dòng 55).

**Hành vi:** `pnpm verify:site [--site client|admin|all] [--route <đường dẫn>] [--loop yes | --final yes]`

1. Sinh danh sách bằng `python3 -m ui_inventory routes --site <site>` (`PYTHONPATH=tools/ui-inventory`).
2. Có `--route` thì chỉ giữ các dòng có route đúng bằng giá trị đó, gồm mọi seed và mọi công thức state.
3. Ghi `.verify-screen/site.txt`. Có `check:serve` đang chạy thì dùng nó (`readCheckServe` của `browser-check.mjs`); không có thì `ensureE2eBuild` (`e2e-build.mjs`) và `startPreview` (`preview-server.mjs`), xong thì tắt.
4. Gọi `scripts/verify-screen.mjs --routes-file …` với các cờ còn lại; mã thoát theo `SITE SUMMARY`.

- [ ] **Bước 1 (test trước):** `scripts/verify-site.test.mjs` cho hai hàm thuần: chọn dòng theo route (`/study` không khớp `/study/today`; giữ dòng chú thích `#` ngoài kết quả) và đọc tham số. Thêm một test âm: `--route` không khớp dòng nào thì thoát khác 0, không báo sạch trên danh sách rỗng. `node --test scripts/verify-site.test.mjs` → đỏ.
- [ ] **Bước 2:** viết `scripts/verify-site.mjs`, tái sử dụng các hàm nêu trên, không chép lại logic. Test → xanh.
- [ ] **Bước 3:** thêm `"verify:site": "node scripts/verify-site.mjs"` vào `package.json` gốc.
- [ ] **Bước 4:** chạy `pnpm verify:site --route /study --final yes` (đủ 7 dòng) và `pnpm verify:site --loop yes` (153 dòng). Sau NV 1 và 2 cả hai phải thoát 0. Ghi thời gian vào `gate-performance.md`.
- [ ] **Bước 5:** request lọt ra ngoài. Hai lượt đo nhỏ ngày 2026-12-12 có ít nhất 35 kết nối tới `…powersync.journeyapps.com` không bị `cutBackend` chặn (proxy của sandbox từ chối chúng). Tìm nguồn (nghi worker đồng bộ nằm ngoài `context.route`). Nếu xác nhận: ghi sổ lỗi, chặn trong `scripts/browser-check.mjs` kèm test. Không đổi hành vi app. T1 của review chéo M24 đã chặn được bằng cách cho Chromium chạy sau một proxy đóng ở loopback (`docs/process/m24-cross-review/t1/local-browser.cjs`: `proxy.server` là `http://127.0.0.1:1`, `bypass` là `127.0.0.1,localhost`); xét dùng lại đúng cách đó ở chỗ `launch`.
- [ ] **Bước 6 (sau QĐ-3):** sửa `agent-team/SKILL.md:55` và `AGENTS.md` mục "Lệnh": việc giao diện đo bằng `pnpm verify:site --route <r> --final yes`. Cập nhật `docs/runbooks/verify-screen.md`.
- [ ] **Bước 7:** `pnpm test:scripts`; `pnpm gate` (diff có `package.json`: gate chạy typecheck, lint, build của web, edge, scripts).

**Xong khi:** hai lệnh ở bước 4 thoát 0 trên nhánh đã có NV 1, 2; `pnpm test:scripts` qua.

**Rollback:** revert một commit; không màn nào đổi.

### Nhiệm vụ 4: Lịch sử migration production khớp tên file

**Hiện trạng:** production có đủ 232 migration theo tên. 115 dòng mang `version` theo giờ áp qua MCP (ví dụ `add_decks_illustration_key`: server `20261211023701`, file `20261210100000`…). `docs/runbooks/production.md` §1 bước 2 ghi rõ phải sửa `version` ngay sau khi áp, nếu không `supabase db push` sẽ áp lại. Việc hằng ngày không hỏng vì chỉ áp qua MCP.

**Liên quan kế hoạch review:** CODE-002 (WP-B, NV 4 của kế hoạch đó) thêm một migration cho `exam_attempt_answers` và `exam_results`. Làm phần A trước khi migration đó được áp lên production; sau khi chủ dự án áp qua MCP, chạy `--check` để dòng mới không thành dòng lệch thứ 116.

**Phần A: script so lịch sử (không đụng production)**

**Files:** tạo `scripts/migration-history.mjs`, `scripts/migration-history.test.mjs`.

- [ ] **Bước 1 (test trước):** đầu vào là JSON đúng dạng `list_migrations` trả (`{"migrations":[{"version","name"}]}`) và thư mục `supabase/migrations`. Các ca: khớp hết; lệch version; tên chỉ có một bên; hai tên trùng nhau (hiện có `alter_fc_stories_save_chapter_content_translations` và `alter_fc_stories_get_chapter_editor_translations`, mỗi tên hai lần) ghép theo thứ tự; version đích đã tồn tại ở dòng khác thì từ chối.
- [ ] **Bước 2:** `--check <file.json>` thoát 1 khi có lệch và in bảng; `--sql <file.json>` in một transaction gồm các câu `update supabase_migrations.schema_migrations set version = '<file>' where version = '<server>' and name = '<tên>';`.
- [ ] **Bước 3:** `pnpm test:scripts`; commit `feat(scripts): so lịch sử migration của production với repo`.

**Phần B: sửa trên production (sau QĐ-1)**

- [ ] **Bước 4:** MCP `list_migrations`, lưu `/tmp/server-migrations.json` (không commit). `node scripts/migration-history.mjs --sql /tmp/server-migrations.json > /tmp/repair.sql`. Gửi chủ dự án số câu lệnh (ngày 2026-12-12 là 115) cùng 5 dòng đầu và 5 dòng cuối.
- [ ] **Bước 5:** khi chủ dự án đồng ý trong phiên, chạy một transaction: `create table supabase_migrations.schema_migrations_backup_<yyyymmdd> as table supabase_migrations.schema_migrations;` (lần đồng bộ 2026-11-11 dùng tên `schema_migrations_backup_20261111`) rồi nội dung `/tmp/repair.sql`.
- [ ] **Bước 6:** `list_migrations` lần nữa → `--check` thoát 0, số dòng vẫn bằng số file.
- [ ] **Bước 7:** sửa `docs/runbooks/production.md` §1: số liệu mới, thêm bước "sau mỗi lần áp qua MCP chạy `--check`". Sổ lỗi `--area database`; `escape`: bước sửa `version` của runbook không có máy nào nhắc.

**Không làm:** không `supabase db push`, không áp lại migration nào, không đổi schema.

**Rollback (chỉ khi chủ dự án duyệt):** trong một transaction, xoá mọi dòng của `supabase_migrations.schema_migrations` rồi chép lại từ bảng sao lưu vừa tạo ở bước 5.

**Cách khác:** `supabase migration repair` trên máy chủ dự án, như `supabase/cutover/03_repair_history.sh` đã làm ngày 2026-11-20.

### Nhiệm vụ 5: Tài liệu nguồn sự thật khớp code

**Phần A: sửa theo sự thật đo được (không cần duyệt câu chữ)**

| Chỗ | Đang ghi | Sửa thành |
|---|---|---|
| `README.md:7` | Design system là `docs/archive/design.md` | `DESIGN.md` ở gốc repo và skill `ui` |
| `README.md:9`, `docs/README.md:34`, `wbs.md:5` | Schema là baseline 22 bảng | Schema hiện hành là `supabase/migrations/` (232 file, 103 bảng) và `supabase/schemas/`; file baseline là ảnh chụp đầu dự án |
| `README.md:13` | pnpm 10 | theo `packageManager` của `package.json` (pnpm 12) |
| `README.md:19` | `/ui-kit` | `/dev` |
| `README.md:27` | lint là oxlint | oxlint cùng `check-structure`, `check-ui`, `showcase-coverage`, `unused-messages`, `orphan-exports` |
| `docs/README.md:10` | `process/` chỉ có `ui-exemplars/` | ghi đúng các thư mục đang có (viết lại sau NV 8 phần B) |
| `project-brief.md:33–34` | Hosting Cloudflare Pages / Vercel; CI/CD GitHub Actions | Vercel là production (`docs/runbooks/production.md`); CI chỉ chạy tay |
| `project-brief.md:44` | `features/<feature>/…/components/` | `ui/` (không còn `components/`) |
| `project-brief.md:60`, `:73`, `:74` | 22 bảng; "đã áp 8 migration"; "App chưa kết nối" PowerSync | bỏ số đếm cứng, trỏ `production.md`; app đã kết nối |
| `project-brief.md:81`, `:87`, `:116` | danh sách `Sb*`; Admin là `apps/admin` | vật thể ở `shared/ui` (M24); quản trị nằm chung app (`routes/_admin`) |
| `project-brief.md:98` (D2) | "Đề xuất" | đang đúng như đề xuất: không migration nào ghi `deleted_rows` |
| `project-brief.md:99` (D3) | chỉ nhận `new_learning` version 1 | hết hiệu lực: server có validator `new_learning` v1–v4 và `repeat` v1 |
| `frontend.md:46–49` | `ui/`, `screens/`, `shared/ui`, `app/shell` đã xoá, route trỏ màn giữ chỗ | bỏ câu đó; ghi 5 mục của `scripts/structure-baseline.json` vẫn còn |
| `offline-sync.md:147–148` | `components/trial-exam-providers.tsx`, `components/download-exam-dialog.tsx` | `features/exams/hooks/trial-exam-providers.tsx`, `features/exams/ui/exam-start-dialogs.tsx` (`ExamDownloadDialog`) |
| `wbs.md:11` | DoD: "UI đúng design.md ở 360/768/1280px" | theo `AGENTS.md` mục "Kiểm chứng" và `verify:screen` |
| `wbs.md:601`, `:816` | 24.0b và 24.3 còn ghi chờ chủ dự án duyệt gộp `main` | đã gộp `main` ở PR #750 (2026-12-11 UTC); ghi thêm ngày gộp vào dòng mốc M24 (`wbs.md:51`) |
| `wbs.md:84–124` | khối "Kiến trúc thư mục đích" mô tả đầu tháng 11 | một dòng trỏ `docs/architecture/frontend.md` |
| `wbs.md:466` | link tới `../process/art-direction.md` (thấy khi kiểm link lúc gộp lộ trình) | file không có trong repo: bỏ link, giữ chữ |
| `production.md:9`, `:31–32` | "36 dòng"; hai việc "Còn mở" kiểm ngày 2026-11-11 | số sau NV 4; kiểm lại bằng Supabase advisor (chỉ đọc), ghi ngày kiểm |

- [ ] **Bước 1:** sửa từng dòng trong bảng; trước mỗi dòng mở code để xác nhận lại (code có thể đã đổi từ ngày rà soát).
- [ ] **Bước 2:** `wbs.md` theo skill `wbs-update`. Hai mục cùng mang số 14 (`wbs.md:349`, `:365`): chỉ ghi chú, không đổi mã WP. NV 0 của kế hoạch review cũng thêm một dòng vào khối M24 của `wbs.md`, và NV 20 của nó sửa `business-rules.md:127`: làm NV 5 sau hai nhiệm vụ đó, trên `main` mới nhất.
- [ ] **Bước 3:** `node scripts/check-structure.mjs`. Diff có `docs/product/*.md` nên chạy `PYTHONPATH=tools/qa-artifacts python3 -m unittest discover -s tools/qa-artifacts/tests` (gate xếp các file này vào vùng `tools:qa-artifacts`).
- [ ] **Bước 4:** commit `docs: sửa tài liệu nguồn sự thật theo code hiện tại`.

**Phần B: câu chữ của `AGENTS.md` (sau QĐ-4)**

- [ ] `AGENTS.md:5`: nguồn sự thật của schema là `supabase/migrations/` và `supabase/schemas/`.
- [ ] `AGENTS.md:92`: "dùng chung với StudyBloom v1". Giữ nguyên (QĐ-4). Ghi câu hỏi "v1 còn dùng database này không" vào danh sách việc chờ chủ dự án; không chặn bước nào.
- [ ] `AGENTS.md:93`: `submit_client_logs` → `fc_admin_submit_client_logs` (tên mà `supabase-connector.ts` đang gọi).

**Phần C: câu hỏi sản phẩm còn mở (sau QĐ-5)**

- [ ] Với D1 (`project-brief.md:97`) và R1, R3, R5 (`business-rules.md` §7): đọc code, ghi "code đang làm gì" cạnh từng câu và đánh dấu chốt theo hành vi hiện tại (QĐ-5). Không đổi code. Chỗ code khác đề xuất cũ thì liệt kê cho chủ dự án. R6 (`replayQueue`) đã có trong `features/study/domain`, chỉ cần đánh dấu xong.

**Ngoài phạm vi của NV 5:** đường dẫn code trong các bản phân tích `docs/product/features/*-apk-parity.md` (viết tháng 11, trước M24); luật trong đó vẫn hiệu lực, đường dẫn thì không.

### Nhiệm vụ 6: `theme-color` và các màu của theme cũ

**Files:** sửa `apps/web/index.html` (dòng 12–13), `apps/web/src/shared/styles/tokens-contrast.contract.test.ts` (thêm một `describe`), `apps/web/capacitor.config.ts` (dòng 14, 23, 26), `apps/web/vite.config.ts` (chú thích ở dòng 14 và 55), `apps/web/.env.example`; mục sổ lỗi mới.

**Hiện trạng:** `theme-color` là `#fbf9f3` (sáng) và `#101419` (tối), màu của theme cũ. Token hiện tại: `--background` `#ffffff` (`index.css:53`) và `#121024` (`index.css:188`). `LocalNotifications.iconColor` là `#171717`, màu chính của theme trung tính cũ; màu chính hiện tại `#5b3fe4`. `.env.example` thiếu `VITE_VAPID_PUBLIC_KEY` mà `.env.local` có.

- [ ] **Bước 1 (test trước):** trong `tokens-contrast.contract.test.ts`, thêm khẳng định: `theme-color` sáng của `index.html` bằng `--background` của `:root`, tối bằng `--background` của `.dark` (dùng `tokensOf` có sẵn). File này đã đọc `fs` và đã nằm trong `ALWAYS`. Chạy `pnpm --filter @memox/web exec vitest run src/shared/styles/tokens-contrast.contract.test.ts` → đỏ.
- [ ] **Bước 2:** sửa `index.html` thành `#ffffff` và `#121024` → test xanh.
- [ ] **Bước 3:** `capacitor.config.ts`: `iconColor: '#5b3fe4'`, sửa chú thích (bỏ `SbAppShell` và "official theme"). `vite.config.ts`: sửa hai chú thích cũ (`/dev/theme-gallery`, `theme.css`). `.env.example`: thêm `VITE_VAPID_PUBLIC_KEY=` kèm ghi chú là khoá public.
- [ ] **Bước 4:** `rg -n -i "fbf9f3|101419|171717" apps/web --glob '!node_modules' --glob '!dist*'` → chỉ còn `--clay-cream` ở `index.css:137`.
- [ ] **Bước 5:** typecheck, lint, `pnpm test:scripts`. Sổ lỗi `--found-by review --area shell`, `similar.query` là lệnh ở bước 4.
- [ ] **Bước 6:** commit `fix(shell): theme-color và màu icon thông báo theo token hiện tại`; `pnpm gate`.

**Chưa kiểm được trong phiên:** màu thanh trạng thái trên máy thật; `colorPrimary` của theme Android đang lấy mặc định của Capacitor (`#3F51B5`) vì repo không có `colors.xml`. Ghi vào báo cáo, không sửa ở nhiệm vụ này.

### Nhiệm vụ 7: Dependency thừa và file lạc

**Files:** `apps/web/package.json`, `pnpm-lock.yaml`, `.gitignore` (dòng 33–37), ba file PNG ở gốc repo, `apps/web/tests/setup.ts` (dòng 16).

**Hiện trạng:** 20 gói không có import nào trong `apps/web/src`, `apps/web/tests`, `apps/web/e2e`, `scripts/`, `supabase/functions/`. Không gói nào là peer của `@lexical/react`; 7 gói `@lexical/*` vẫn được cài bắc cầu qua nó.

```bash
pnpm --filter @memox/web remove konva react-konva roughjs shiki react-resizable-panels \
  embla-carousel-react input-otp react-day-picker @tanstack/react-table \
  @lexical/code @lexical/extension @lexical/headless @lexical/html @lexical/link @lexical/list \
  @lexical/markdown @lexical/rich-text @lexical/selection @lexical/table @lexical/utils
```

- [ ] **Bước 1:** đo lại trước khi gỡ: với từng gói, `rg -l -F "'<gói>" apps/web/src apps/web/tests apps/web/e2e apps/web/vite.config.ts scripts supabase/functions` (lặp lại với nháy kép) → 0 file. Gói nào có import thì giữ.
- [ ] **Bước 2:** chạy lệnh trên; `pnpm install --frozen-lockfile` sạch.
- [ ] **Bước 3:** typecheck, lint, **toàn bộ** unit web một lần (`pnpm --filter @memox/web run test`: gỡ dependency đổi cách phân giải gói của trình soạn Lexical), build.
- [ ] **Bước 4:** `git rm d1280.png d1920.png m390.png` (thêm ngày 2026-11-19, không file hiệu lực nào trỏ tới). Xoá khối Astryx ở `.gitignore:33–37` (`apps/web/themes/` không còn).
- [ ] **Bước 5:** `apps/web/tests/setup.ts:16` nhắc `InputOTP` đã gỡ: bỏ thử dòng `elementFromPoint`, chạy test; còn cần thì giữ và sửa chú thích.
- [ ] **Bước 6:** `docs/architecture/shadcn-rules.md:176` nhắc `Resizable`: giữ (luật cho lần `shadcn add` sau).
- [ ] **Bước 7:** commit `chore(web): gỡ 20 dependency không dùng và file lạc`; `pnpm gate`.

**Máy kiểm (chốt theo uỷ quyền 2026-12-12, trước là tuỳ chọn):** `scripts/unused-deps.mjs` kèm test, nối vào `lint` của web như `orphan-exports.mjs`. Gói được dùng ngoài câu `import` (CSS, file cấu hình, plugin Capacitor) nằm trong danh sách cho phép, mỗi dòng kèm lý do. Làm trong cùng nhiệm vụ, sau khi đã gỡ 20 gói.

**Rollback:** revert commit; lockfile trở lại như cũ.

### Nhiệm vụ 8: Dung lượng repo

**Phần A: `apk/` (sau QĐ-6)**

Đây là ngoại lệ có chủ đích của câu "không sửa `apk/`" trong skill `wbs-update`.

| Gỡ khỏi `main` | Dung lượng | Ghi chú |
|---|---|---|
| `apk/lexilize/analysis-rerun/supplementary/jadx-full/` | 138,9 MB, 30.940 file | `resources/` từng dùng để kiểm lại parity (2026-11-26): nhánh backup ở bước 1 giữ bản đầy đủ |
| `apk/lexilize/base.apk`, `split_config.*.apk` | 52,8 MB | |
| `apk/lexilize/analysis-rerun/.archify/` | 37,9 MB, 437 file | |
| `apk/lexilize/analysis-rerun/supplementary/bundled-databases/`, `apk/lexilize/analysis/bundled-databases/` | 19,6 MB | |
| `apk/lexilize/arp-trial/` | 8,1 MB | |

Giữ: `reconstruction/` (các công cụ `arp-web`, `qa-artifacts` đọc), `analysis-rerun/dac-ta-nghiep-vu/`, `analysis-rerun/supplementary/jadx-src/` (`code_root` của `docs/qa/lexilize-parity/verification/`), `sha256.csv`, `package-info.txt`.

- [ ] **Bước 1:** tạo nhánh `backup/main-<yyyy-mm-dd>` ở commit `origin/main` ngay trước khi gộp PR của nhiệm vụ này, như hai nhánh `backup/main-2026-12-02` và `backup/main-2026-12-06` đang có (QĐ-6: không cần bản lưu ngoài repo). Ghi tên nhánh vào PR và vào mục "Ngoài `docs/`" của `docs/README.md`.
- [ ] **Bước 2:** với từng đường dẫn sẽ gỡ: `rg -n -F "<đường dẫn>" tools scripts apps/web/src supabase .github docs --glob '!docs/archive/**' --glob '!docs/defects/**'` → không còn tham chiếu máy đọc.
- [ ] **Bước 3:** `git rm -r` các mục trong bảng. Sửa `.rgignore`, `docs/README.md` (mục "Ngoài `docs/`"), `project-brief.md:114`, chú thích ở `.github/workflows/ci.yml` và `build-apk.yml`, dòng "~420 MB" của `docs/runbooks/vercel-setup.md`.
- [ ] **Bước 4:** `PYTHONPATH=tools/arp-web python3 -m unittest discover -s tools/arp-web/tests`; `node --test tools/arp-web/tests/*.test.js`; lệnh `arp_web validate` của skill `wbs-update`; `PYTHONPATH=tools/qa-artifacts python3 -m unittest discover -s tools/qa-artifacts/tests`; `pnpm test:scripts`.

**Phần B: ảnh bằng chứng (sau QĐ-7)**

| Thư mục | Ảnh | Giữ lại |
|---|---|---|
| `docs/process/m24-2-shots/` | 167 MB, 1.246 file | 235 file không phải ảnh (báo cáo `.md`) |
| `docs/archive/ui-redesign/` | 151 MB, 1.076 file | 256 file không phải ảnh |
| `docs/process/m24-home-review/` | 26 MB, 205 file | 18 file không phải ảnh |

Luật (QĐ-7): ảnh bằng chứng chỉ được nằm ở `docs/process/<đợt>/shots/`, trong thư mục có README ghi commit và ngày đo. Khi việc nó chứng minh đã gộp thì gỡ ảnh, giữ README và log. Bằng chứng chính vẫn là lệnh `verify:screen` cùng SHA; ảnh trước và sau của một bản sửa thì gửi chủ dự án trong phiên hoặc đính vào PR. Ảnh mẫu đã duyệt ở `docs/process/ui-exemplars/` và tài sản nhận diện không thuộc luật này.

Hai thư mục ảnh của ngày 2026-12-12 không nằm trong bảng trên: `docs/process/audit-2026-12-12/shots/` (73 ảnh, 8,4 MB, commit theo yêu cầu của chủ dự án) và `docs/process/m24-cross-review/shots/` (15 ảnh, 1,1 MB, theo giao thức review chéo). Cả hai hợp luật trên: nằm ở `…/shots/` và README có ghi commit. Gỡ ảnh sau khi 20 mục của review và NV 1, 2 đã gộp `main`: kế hoạch review còn dẫn `shots/` làm bằng chứng và `t3/*.test.ts` làm bài thử đỏ. Đã gỡ ngày 2026-12-12 ở lượt dọn cuối mốc M26 cùng ảnh của `docs/process/m26/shots/` (113 ảnh; giữ 2 ảnh của `26-08` mà hai mục sổ lỗi OPEN còn dẫn); xem ảnh tại commit `56c7ffd8`.

KH-3 của [lộ trình](2026-12-12-remediation-roadmap.md) đã chốt: gói `ui-exemplars/` giữ lại. Ảnh mẫu nào trái câu chữ của `DESIGN.md` thì thay bằng ảnh chụp mới từ màn đã sửa (D1, D2 của kế hoạch review), không gỡ ở nhiệm vụ này.

- [ ] **Bước 5:** sổ lỗi cho lời chủ dự án ngày 2026-12-12: `python3 -m defect_log new stale-shots-in-repo-read-as-current --kind technical --found-by user --area tooling`, `reported` ghi nguyên văn "Ảnh đang mở trong dự án thì đều toàn là ảnh cũ, có lẽ nên lấy được ảnh mới rồi mới đọc ảnh"; pattern dự kiến `evidence-misleading`.
- [ ] **Bước 6:** 10 trường `ref` của sổ lỗi đang trỏ vào file ảnh trong các thư mục trên (`defect_log check` đòi file có thật). Liệt kê bằng script nhỏ đọc YAML, đổi sang báo cáo `.md` cùng thư mục hoặc test tương ứng.
- [ ] **Bước 7:** `git rm` các file ảnh trong ba thư mục; giữ file `.md`.
- [ ] **Bước 8 (test trước):** làm sau WP-A của kế hoạch review (NV 2 của nó sửa I2 trong cùng hai file). Thêm luật G5 vào `scripts/check-structure.mjs` kèm test trong `check-structure.test.mjs`: ảnh raster dưới `docs/` chỉ được nằm ở `docs/process/ui-exemplars/` hoặc `docs/process/<đợt>/shots/`. Ảnh đang có ở thư mục khác đi vào `scripts/structure-baseline.json` (chỉ được ngắn đi, như các luật khác). Sửa `docs/README.md` (bản đồ thư mục và quy ước).
- [ ] **Bước 9:** `python3 -m defect_log check --generated`, `generate`, `stale`; `node scripts/check-structure.mjs`; `pnpm test:scripts`; `pnpm gate`.

**Rollback:** revert commit; mọi file vẫn nằm trong lịch sử git. Không viết lại lịch sử: clone nông của agent và của Vercel đã nhẹ đi ngay khi `main` không còn mang các file này.

### Nhiệm vụ 9: Khung trang theo bốn loại màn

**Lý do:** `DESIGN.md` định nghĩa bốn loại màn và luật 6 (desktop là bố cục riêng), nhưng `shared/ui` chưa có khối bố cục nào cho chúng. Mỗi màn tự viết gốc trang: site học có ít nhất 24 chuỗi lớp khác nhau ở 24 file, site quản trị chép cùng một gốc 17 lần ở 16 file. Sửa desktop vì thế là sửa từng màn. Skill `ui` đã ghi: một lời chê đúng cho nhiều màn thì sửa ở `shared/ui`. Hai thư mục ảnh mẫu `docs/process/ui-exemplars/list/` và `focus/` đang rỗng.

**Phần A: gốc trang dùng chung cho site quản trị (không đổi hình)**

**Files:** tạo `apps/web/src/shared/ui/page-variants.ts`; sửa `apps/web/src/shared/ui/index.ts` và 16 file của site quản trị có gốc `mx-auto flex w-full max-w-300 min-w-0 flex-col … px-4 … pb-12 md:px-8 … md:pb-16` (17 chỗ; `rg -l "max-w-300 min-w-0 flex-col" apps/web/src/features` liệt kê).

- Khuôn có sẵn: hằng lớp xuất từ `shared/ui` như `ROW_LIST` (`row-list-variants.ts`) và các `cva` ở `app/frame-variants.ts`.
- Bốn biến thể đo được: `gap-6 … pt-5 md:pt-9` (8 chỗ), `gap-6 … pt-4 md:pt-7` (5 chỗ, trang chi tiết), `gap-8 … pt-5 md:pt-9` (2 chỗ), `gap-10 … pt-5 md:pt-9` (2 chỗ).
- Phạm vi ảnh hưởng: 16 file, chuỗi lớp sinh ra không đổi. Rollback: revert một commit.
- Hai trong 16 file cũng được kế hoạch review sửa: `features/admin/ui/dashboard-view.tsx` (NV 22) và `features/exam-authoring/ui/group-templates-view.tsx` (NV 14). Làm phần A sau hai nhiệm vụ đó, để phép so 0 pixel ở bước 3 không lẫn thay đổi khác.
- `features/stories/ui/admin-chapter-view.tsx:46` dùng gốc `max-w-200`, không nằm trong 17 chỗ: đây là biến thể thứ năm của gốc trang quản trị. NV 16 của kế hoạch review giới hạn cột Soạn bên trong nó ở 720 px (UI-A-006); phần A không đổi gốc này.

- [ ] **Bước 1:** dựng bản `main` ở cổng 4174 và bản nhánh ở 4173.
- [ ] **Bước 2:** thêm `page-variants.ts`, xuất qua `@/shared/ui`, thay 17 chỗ.
- [ ] **Bước 3:** `pnpm verify:site --site admin --final yes --main http://localhost:4174` → 0 pixel khác ở mọi route quản trị.
- [ ] **Bước 4:** typecheck, lint, test của các feature đã chạm; `pnpm gate`.

**Phần B: soát desktop toàn site học (chỉ đọc, sau QĐ-8)**

- [ ] **Bước 5:** chụp mới mọi route site học ở 1440 (`pnpm verify:site --site client --final yes`), mở từng ảnh. Ảnh của phần này không commit: gửi chủ dự án trong phiên.
- [ ] **Bước 6:** lập bảng ở mục "Kết quả" cuối file: route, loại màn theo `DESIGN.md`, kết luận theo luật 6 (đạt, hàng bị kéo giãn, cột hay nửa dải bỏ trống), số đo kèm theo. Không sửa code ở phần này.
- [ ] **Bước 7:** đề xuất một màn làm mẫu cho loại Danh sách dạng hàng và một màn cho loại Tập trung; gửi chủ dự án chọn.

**Phần C: làm thử từng loại (sau khi chủ dự án chọn ở bước 7)**

Không thuộc lộ trình 2026-12-12 (QĐ-8): chủ dự án xem bảng của phần B rồi mới chọn màn làm mẫu. Hai bước dưới giữ lại để dùng khi đó.

- [ ] **Bước 8:** với mỗi màn được chọn: quy trình "Dựng hoặc redesign một màn" của skill `ui`; chủ dự án duyệt ảnh; ảnh đã duyệt vào `docs/process/ui-exemplars/<loại>/`; biến thể bố cục dùng lại được đưa vào `page-variants.ts`.
- [ ] **Bước 9:** nhân rộng là kế hoạch riêng, dùng task hàng loạt của sổ đăng ký (`docs/tasks/<id>.yaml`), lập sau khi phần C được duyệt.

**Chưa làm ở kế hoạch này:** máy đo mới cho "hàng kéo giãn". Chỉ thêm sau phần B, khi đã có phân bố số đo để đặt ngưỡng (cách đã dùng cho `dead-space`).

### Nhiệm vụ 10: Lượt kiểm mỗi đêm (sau QĐ-9)

**Lý do:** CI chỉ chạy tay; gói GitHub hiện tại không bật được branch protection; cổng trước merge chạy ở máy agent và do agent tự báo.

**Files:** tạo `.github/workflows/nightly.yml`.

- [ ] **Bước 1:** QĐ-9 đã chốt bật, không chờ chủ dự án xem hạn mức. Workflow đặt `timeout-minutes: 30` và bỏ qua khi `main` không có commit mới trong 24 giờ. Sau lượt chạy tay ở bước 3, báo thời lượng thật; ước lượng vượt 1.000 phút mỗi tháng thì giảm còn 3 đêm mỗi tuần. Ước lượng một lượt gồm cài đặt, `pnpm gate --all` và `pnpm verify:site --loop yes`: khoảng 15–20 phút nếu runner mạnh ngang sandbox 2 nhân của đợt rà soát (unit 313 s, đo toàn site 8 phút); số thật lấy ở lượt chạy tay của bước 3.
- [ ] **Bước 2:** workflow có `schedule` và `workflow_dispatch`; checkout thưa như job `check` của `ci.yml`; cài Chromium như job `e2e` của `ci.yml`; chạy `pnpm gate --all` rồi `pnpm verify:site --loop yes`; khi đỏ thì tải thư mục `.verify-screen/` lên làm artifact.
- [ ] **Bước 3:** chạy tay một lượt (`gh workflow run nightly.yml`). Điều chưa chắc, trả lời bằng lượt chạy này: runner có sẵn PostgreSQL cho `test:db` không; `cdn.sheetjs.com` có tải được không.
- [ ] **Bước 4:** ghi cách đọc kết quả vào `AGENTS.md` mục "Merge và CI", sửa câu "CI trên GitHub chỉ chạy tay" cho khớp (phiên Reviewer soát câu chữ).

**Xong khi:** một lượt chạy tay xanh và lịch đã bật.

---

## Để sau (không thuộc kế hoạch này)

| Việc | Vì sao chưa làm | Điều kiện mở |
|---|---|---|
| E2E | 473 state khai `verify: e2e` nhưng e2e đang tắt theo quyết định của chủ dự án; 48 spec chưa chạy qua lần viết lại giao diện | Chủ dự án chọn: chuyển state quan trọng sang test component, hoặc dựng lại một bộ smoke nhỏ |
| Tải lần đầu | Tách chuỗi i18n theo ngôn ngữ và bỏ code quản trị khỏi precache là thay đổi hành vi, cần đặc tả riêng | Khi chủ dự án muốn giảm 536 kB gzip và 8,2 MB precache |
| Formatter | Định dạng lại khoảng 1.800 file sẽ xung đột với các nhánh đang mở | Khi số nhánh đang mở thấp |
| Tách môi trường dev và production | Một project Supabase đang là cả hai (`production.md`) | Trước khi mời người dùng ngoài |
| Nhánh và PR cũ | 107 nhánh trên remote; PR #709 mở từ 2026-12-08 | Chủ dự án dọn trên GitHub |

Các việc mà cả kế hoạch này lẫn kế hoạch sửa review chéo đều chưa nhận (cỡ chữ Rất lớn, bề rộng 768 và 1024, `ActionGroup` kẹt xếp chồng): mục "Chưa nằm trong kế hoạch nào" của [lộ trình](2026-12-12-remediation-roadmap.md).

## Rủi ro

| Rủi ro | Giảm bằng |
|---|---|
| NV 2 làm hero cao lên, vượt ngân sách màn đầu trên điện thoại | Bước 7 của NV 2 đo `fold-budget` ở 360×640; vượt thì chỉ vẽ hàng từ `xl` |
| NV 4 ghi nhầm lịch sử migration | Bảng sao lưu trong cùng transaction; `--check` trước và sau; mệnh đề `where` khớp cả `version` lẫn `name` |
| NV 7 gỡ nhầm gói đang dùng gián tiếp | Chạy toàn bộ unit và build một lần; revert một commit |
| NV 8 làm hỏng công cụ đọc `apk/` hoặc sổ lỗi | Bước 2 và 4 (phần A), bước 6 và 9 (phần B) chạy đúng test của từng công cụ |
| NV 9 phần A đổi hình ngoài ý muốn | So pixel với bản `main` bằng `--main`, phải bằng 0 |

## Kết quả

Điền khi làm: mỗi nhiệm vụ một dòng gồm PR, lệnh đã chạy với kết quả thật, bước chưa chạy và lý do. Bảng soát desktop của NV 9 phần B cũng đặt ở đây.

### NV 9 phần B: soát desktop site học (bước 26.13)

Đo trên nhánh `m26/26-13-page-frame` ở commit `35e7c1a1` (= `main` `cdeb0023` cộng NV 9 phần A và bản sửa màn soạn chương; hai thay đổi đó chỉ chạm site quản trị), ngày 2026-12-12, bản build e2e (`VITE_E2E=1`) trên preview cổng 4173.

- `pnpm verify:site --site client --final yes --base http://localhost:4173`: 93/93 dòng sạch (62 route và 31 công thức state; 584,7 s, 4 nhân). Cảnh báo ở 1440, có sẵn, không sửa: P7 13 px ở hàng `radio-group-item` của `/teach/exams/…e7001` và `…/trials/…e7201/review`; khối lỗi ở state empty của 6 route học, thi, đọc (cảnh báo theo thiết kế của probe); số hộp có viền ở khung nhìn đầu.
- Ảnh: mỗi route một ảnh 1440 × 900, sáng, cỡ chữ thường, seed có dữ liệu, mở xem từng ảnh (61 route; `/no-such-page` là trang lỗi, bỏ). Ảnh không commit (QĐ-7).
- Số đo: một script Playwright ngắn (ngoài repo) mở từng route như `verify:screen` (cùng seed, fixture, phiên giả) ở 1440 × 900 và đo trong khung nhìn đầu, dưới thanh trên: **cột** là mép trái–phải của chữ và vật thể; **hàng dài nhất** là hàng (`li`, link, nút, hàng cài đặt, thẻ) rộng ≥ 400 px có khoảng trống liền lớn nhất, ghi "bề rộng / khoảng trống (tỉ lệ)"; **phủ** là phần ô 8 px của khung nhìn đầu có chữ, ảnh hay mặt có màu.
- Loại màn theo bảng "Bốn loại màn" của `DESIGN.md`; kết luận theo luật 6. "Đạt, theo dõi hàng": cột đã giới hạn bề rộng (luật 6 cho phép) nhưng hàng trong cột vẫn là hàng điện thoại có khoảng trống ≥ 60 %.

| Route | Màn | Loại | Kết luận | Cột (px) | Hàng dài nhất | Phủ | Ghi chú |
|---|---|---|---|---|---|---|---|
| `/login` | SCR-S-LOGIN | Vận hành | đạt | 56–1289 | 400 / 157 (39 %) | 58 % | hai nửa: giới thiệu 0–738, biểu mẫu 400 px (889–1289) |
| `/register` | SCR-S-REGISTER | Vận hành | đạt | 56–1289 | 400 / 168 (42 %) | 58 % | như /login |
| `/forgot-password` | SCR-S-FORGOT | Vận hành | đạt | 56–1289 | 400 / 156 (39 %) | 59 % | như /login |
| `/reset-password` | SCR-S-RESET | Vận hành | đạt | 56–1273 | 400 / 122 (30 %) | 55 % | như /login (trạng thái liên kết hết hạn) |
| `/menu` | SCR-C-MENU | Vận hành | đạt, theo dõi hàng | 334–1085 | 770 / 530 (69 %) | 39 % | cột đã giới hạn 770 |
| `/study` | SCR-C-HOME | Bắt đầu | nửa dải bỏ trống | 120–1320 | 632 / 255 (40 %) | 60 % | hàng "Bộ thẻ đang học": 3 bìa ở 120–830 trong lưới 4 cột, ô thứ tư trống 490 px (41 %); seed có 4 bộ |
| `/study/today` | SCR-C-TODAY | Danh sách | đạt, theo dõi hàng | 120–1375 | 781 / 615 (79 %) | 15 % | hai cột từ 1024: danh sách 781 + bảng tiến độ 362 |
| `/stats/streak` | SCR-C-STREAK | Vận hành | đạt | 364–1076 | 662 / 324 (49 %) | 29 % | cột 712, lịch và bảng số cùng mép |
| `/decks` | SCR-C-DECK-LIST | Danh sách | đạt | 120–1339 | – | 35 % | lưới 4 bìa 282 px đầy hàng; khối "Cả thư viện" 1200 là dải có nút, không phải hàng danh sách |
| `/decks/…00000000d002` | SCR-C-DECK-DETAIL | Danh sách | hàng bị kéo giãn | 120–1312 | 1102 / 990 (90 %) | 18 % | hàng thẻ chỉ có chữ bên trái và chip bên phải |
| `/decks/new` | SCR-C-DECK-CREATE | Vận hành | đạt | 224–1204 | 556 / 366 (66 %) | 19 % | biểu mẫu 556 + xem trước 380 |
| `/decks/…00000000d002/edit` | SCR-C-DECK-EDIT | Vận hành | đạt | 224–1261 | 556 / 355 (64 %) | 20 % | như /decks/new |
| `/decks/…00000000d002/cards/new` | SCR-C-CARD-NEW | Vận hành | đạt | 194–1152 | 460 / 198 (43 %) | 28 % | biểu mẫu 460 + xem trước thẻ |
| `/decks/…00000000d002/cards/…0000000c0002` | SCR-C-CARD-EDIT | Vận hành | đạt | 194–1235 | 460 / 198 (43 %) | 27 % | như thẻ mới |
| `/search?q=ne` | SCR-C-SEARCH | Danh sách | đạt | 304–1136 | 832 / 250 (30 %) | 6 % | cột 832; seed chỉ có 1 kết quả |
| `/decks/import` | SCR-C-IMPORT | Vận hành | đạt | 224–1195 | – | 18 % | vùng thả 556 + cột ghi chú 380 (cột phải chỉ có một ghi chú cao 68) |
| `/stats` | SCR-C-STATS | Vận hành | đạt | 120–1320 | 572 / 459 (80 %) | 8 % | hai cột từ 1024 ở phần dưới; seed 0 phút học nên biểu đồ rỗng |
| `/settings` | SCR-C-SETTINGS | Vận hành | đạt, theo dõi hàng | 334–1085 | 770 / 515 (67 %) | 42 % | cột đã giới hạn 770 |
| `/settings/learning` | SCR-C-SETTINGS-LEARNING | Vận hành | đạt, theo dõi hàng | 334–1068 | 770 / 656 (85 %) | 37 % | cột đã giới hạn 770 |
| `/settings/review` | SCR-C-SETTINGS-REVIEW | Vận hành | đạt, theo dõi hàng | 334–1084 | 770 / 491 (64 %) | 17 % | cột đã giới hạn 770 |
| `/settings/practice` | SCR-C-SETTINGS-PRACTICE | Vận hành | đạt, theo dõi hàng | 334–1085 | 770 / 551 (72 %) | 31 % | cột đã giới hạn 770 |
| `/settings/input` | SCR-C-SETTINGS-INPUT | Vận hành | đạt, theo dõi hàng | 334–1068 | 770 / 491 (64 %) | 14 % | cột đã giới hạn 770 |
| `/settings/audio` | SCR-C-SETTINGS-AUDIO | Vận hành | đạt, theo dõi hàng | 334–1074 | 770 / 582 (76 %) | 35 % | cột đã giới hạn 770 |
| `/settings/cards` | SCR-C-SETTINGS-CARDS | Vận hành | đạt | 334–1068 | 770 / 327 (42 %) | 20 % | cột 770 |
| `/settings/appearance` | SCR-C-SETTINGS-APPEARANCE | Vận hành | đạt | 334–1068 | 770 / 314 (41 %) | 22 % | cột 770, ba ô chủ đề đầy hàng |
| `/settings/notifications` | SCR-C-SETTINGS-NOTIFICATIONS | Vận hành | đạt, theo dõi hàng | 334–1101 | 770 / 465 (60 %) | 32 % | cột đã giới hạn 770 |
| `/decks/…00000000d001/learn` | SCR-C-LEARN | Tập trung | đạt | 489–952 | – | 25 % | thẻ 542 px giữa màn (455–997), khoảng trống là chủ ý |
| `/decks/learn` | SCR-C-LEARN | Tập trung | đạt | 497–943 | – | 3 % | trạng thái chưa chọn bộ: khối rỗng 446 px giữa màn |
| `/decks/…00000000d002/review` | SCR-C-REVIEW | Tập trung | đạt | 377–1014 | – | 17 % | chọn cách ôn: lưới 2 × 2 rộng 760 (340–1100) |
| `/decks/review` | SCR-C-REVIEW | Tập trung | đạt | 497–943 | – | 3 % | như /decks/learn |
| `/decks/…00000000d002/auto-play` | SCR-C-AUTOPLAY | Tập trung | đạt | 424–1016 | – | 24 % | thẻ 620 px giữa màn |
| `/settings/account` | SCR-C-SETTINGS-ACCOUNT | Vận hành | đạt, theo dõi hàng | 334–1084 | 770 / 473 (61 %) | 18 % | cột đã giới hạn 770 |
| `/curated` | SCR-C-CURATED-LIBRARY | Danh sách | đạt | 120–1320 | – | 23 % | lưới 4 bìa đầy hàng |
| `/curated/…0000000cd000` | SCR-C-CURATED-PREVIEW | Danh sách | hàng bị kéo giãn; nửa dải bỏ trống | 120–853 | 1200 / 1068 (89 %) | 13 % | hàng thẻ chỉ có chữ bên trái; dải đầu (bìa + chữ) dừng ở 853, 467 px bên phải trống (39 %) |
| `/exams` | SCR-C-EXAM-HUB | Bắt đầu | hàng bị kéo giãn | 120–1320 | 1200 / 884 (74 %) | 20 % | hàng đề chữ trái, trạng thái phải; hai thẻ loại đề đầy hàng |
| `/exams/open` | SCR-C-EXAM-OPEN | Danh sách | đạt | 288–1141 | – | 6 % | cột 864 |
| `/exams/formats/…0000000e0001` | SCR-C-EXAM-LIST | Danh sách | đạt, theo dõi hàng | 288–1152 | 864 / 548 (63 %) | 6 % | cột 864 |
| `/exams/…0000000e0100` | SCR-C-EXAM-DETAIL | Danh sách | đạt | 120–1175 | – | 20 % | dải đầu: tờ đề + chữ tới 1010, 310 px bên phải trống (26 %, dưới ngưỡng 1/3); lưới số 4 cột đầy |
| `/exams/history` | SCR-C-EXAM-HISTORY | Danh sách | đạt | 288–902 | – | 3 % | cột 864; seed không có lượt đã nộp (trạng thái rỗng) |
| `/exams/attempts/…0000000e0402/result` | SCR-C-EXAM-RESULT | Vận hành | đạt, theo dõi hàng | 288–1152 | 864 / 530 (61 %) | 12 % | cột 864 |
| `/exams/attempts/…0000000e0402/review` | SCR-C-EXAM-REVIEW | Tập trung | khác | 133–1303 | – | 46 % | vùng câu 840 px (120–960) cạnh bảng câu 320, vượt 640–800 của loại Tập trung |
| `/exams/attempts/…0000000e0400` | SCR-C-EXAM-ATTEMPT | Tập trung | khác | – | – | 27 % | như dòng trên: vùng câu 840 + bảng câu 320 |
| `/notifications` | SCR-C-NOTIFICATIONS | Danh sách | đạt, theo dõi hàng | 334–1095 | 772 / 525 (68 %) | 8 % | cột đã giới hạn 772 |
| `/stories` | SCR-C-STORIES | Danh sách | nửa dải bỏ trống | 120–1320 | – | 37 % | dải "Đọc tiếp": chữ và nút dừng ở 828, 492 px bên phải trống (41 %); lưới Khám phá 5 cột, hàng cuối 3/5 ô |
| `/stories/…000000000501` | SCR-C-STORY | Danh sách | hàng bị kéo giãn | 120–1320 | 1200 / 993 (83 %) | 17 % | hàng chương chữ trái, trạng thái phải |
| `/stories/…000000000501/chapters/…000000000501:3` | SCR-C-STORY-READER | Tập trung | đạt | 384–1115 | – | 7 % | cột đọc 672 px (384–1056) |
| `/help` | SCR-C-HELP | Vận hành | đạt, theo dõi hàng | 334–1084 | 770 / 596 (77 %) | 38 % | cột đã giới hạn 770 |
| `/help/chat` | SCR-C-SUPPORT-CHAT | Vận hành | đạt | 363–1076 | 712 / 462 (65 %) | 14 % | khung chat 712 |
| `/join/K7Q2M9XA` | SCR-C-JOIN-LINK | Vận hành | đạt | 464–958 | – | 4 % | khối mời 512 giữa màn |
| `/classes` | SCR-C-MY-CLASSES | Danh sách | hàng bị kéo giãn | 120–1309 | 1200 / 748 (62 %) | 29 % | hàng bài giao chữ trái, hạn và nút phải; vé lớp 2 cột đầy |
| `/classes/…0000000c1001` | SCR-C-MY-CLASS | Danh sách | hàng bị kéo giãn | 120–1320 | 1200 / 827 (69 %) | 11 % | hàng bài được giao chữ trái, trạng thái phải |
| `/teach/classes` | SCR-C-TEACH-CLASSES | Danh sách | đạt, theo dõi hàng | 264–1176 | 886 / 777 (88 %) | 25 % | cột đã giới hạn 912 |
| `/teach/classes/…0000000c2001` | SCR-C-TEACH-CLASS | Danh sách | đạt | 120–1309 | 572 / 406 (71 %) | 25 % | hai cột: bài giao 572 + học viên 572 |
| `/teach/classes/…0000000c2001/assignments/…0000000a3001` | SCR-C-ASSIGNMENT-RESULTS | Danh sách | đạt, theo dõi hàng | 120–1309 | 904 / 643 (71 %) | 9 % | danh sách 904 lệch trái trong khung 1200, 296 px bên phải trống (25 %) |
| `/teach/exams` | SCR-C-TEACH-EXAMS | Danh sách | đạt | 288–1152 | 864 / 496 (57 %) | 4 % | cột 864 |
| `/teach/exams/…0000000e7001` | SCR-C-TEACH-EXAM | Vận hành | đạt | 120–1309 | – | 25 % | hai cột: nhóm câu 288 + soạn 880 |
| `/teach/exams/…0000000e7001/review` | SCR-C-TEACH-EXAM-REVIEW | Vận hành | khác | 120–1245 | – | 38 % | vùng câu 840 cạnh cột "Cần xem lại" 320, cùng khuôn với màn làm bài |
| `/teach/exams/…0000000e7001/trials` | SCR-C-TEACH-TRIALS | Danh sách | đạt | 288–1152 | 864 / 400 (46 %) | 8 % | cột 864 |
| `/teach/exams/…0000000e7001/trials/…0000000e7202` | SCR-C-TEACH-TRIAL-ATTEMPT | Tập trung | khác | 120–1303 | – | 28 % | vùng câu 840 + bảng câu 320 |
| `/teach/exams/…0000000e7001/trials/…0000000e7201/result` | SCR-C-TEACH-TRIAL-RESULT | Vận hành | đạt, theo dõi hàng | 288–1152 | 864 / 566 (66 %) | 7 % | cột 864 |
| `/teach/exams/…0000000e7001/trials/…0000000e7201/review` | SCR-C-TEACH-TRIAL-REVIEW | Tập trung | khác | 120–1303 | – | 38 % | vùng câu 840 + bảng câu 320 |

**Tổng:** 61 route: đạt 31; đạt, theo dõi hàng 17; hàng bị kéo giãn 6 (một route kèm nửa dải bỏ trống); nửa dải bỏ trống 2 (`/study`, `/stories`); khác 5 (vùng câu 840 px ở năm màn làm bài, xem lại bài, duyệt đề).

**Đề xuất màn làm mẫu (chủ dự án chọn, phần C không làm ở lộ trình này):**

- Danh sách dạng hàng: `/decks/$deckId` (SCR-C-DECK-DETAIL). Khoảng trống trong hàng lớn nhất site (990 trên hàng 1102 px, 90 %), và cùng một khuôn hàng "chữ trái, chip hay trạng thái phải" với ba route khác bị kéo giãn (`/curated/$id` 89 %, `/stories/$id` 83 %, `/classes/$id` 69 %): mẫu dùng lại được ngay cho bốn màn. Đây cũng là màn người học mở nhiều nhất sau trang Học.
- Tập trung: `/exams/attempts/$attemptId` (SCR-C-EXAM-ATTEMPT). Vùng câu 840 px (120–960) cạnh bảng câu 320 px, vượt 640–800 px của loại Tập trung, và cùng khung với bốn màn khác (xem lại bài thi, lượt thử đề, xem lại lượt thử, duyệt đề). Các màn Tập trung của bộ thẻ (`learn` 542 px, `review` 760 px, `auto-play` 620 px, màn đọc 672 px) đều đạt.

**Đề xuất ngưỡng cho máy đo "hàng kéo giãn" (chưa thêm máy):** hàng rộng ≥ 1000 px có khoảng trống liền ≥ 60 % bề rộng. Ngưỡng này tách đúng 6 route ở trên (hàng 1102–1200, khoảng trống 62–90 %) khỏi 17 route "theo dõi" (hàng 700–912 trong cột đã giới hạn, 60–88 %) và các hàng đạt (≤ 57 %). "Nửa dải bỏ trống": một bên của cột 1200 px trống ≥ 1/3 trong khi bên kia có nội dung (`/study` 41 %, `/stories` 41 %, `/curated/$id` 39 %; dưới ngưỡng: `/exams/$id` 26 %, `/teach/classes/$id/assignments/$id` 25 %).

**Lệnh chụp lại:** `pnpm verify:site --site client --final yes` (ảnh 1440 sáng ở `.verify-screen/<route>/1440-light-data.png`, route không seed là `1440-light.png`). Lưu ý: dòng route và công thức state cùng route, cùng state ghi chung một tên ảnh, nên ảnh của `/settings/review` là hộp "Khoảng ôn" đang mở và ảnh của `/join/$code`, `/classes*`, `/teach/classes*` là trạng thái lỗi (`--expect-error`); chụp riêng các route đó bằng `pnpm verify:screen --route <route> <cờ của dòng> --final yes --out <thư mục>` (sổ lỗi `2026-12-12-verify-site-shot-name-collision`).

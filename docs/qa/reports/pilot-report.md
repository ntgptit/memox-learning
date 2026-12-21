# Pilot report — QBATCH-01, quản lý vòng đời bộ thẻ (Phase 3 + 4)

Ngày 2026-11-26, revision nguồn `0ef793d3`. Trạng thái: **READY_FOR_REVIEW — dừng ở quality gate, chờ chủ dự án**.

## 1. Vì sao chọn phạm vi này

MOD-DECK có đủ những gì một pilot cần thử: nhiều màn (route, form, sheet, dialog), một đối tượng có vòng đời và trạng thái
(trống ↔ có thẻ ↔ có bộ con; hiện ↔ ẩn), luật nhiều điều kiện (cây, phạm vi đếm), thao tác phá huỷ trên cả cây, cách ly
dữ liệu, offline và hai máy, và nối sang module khác (thẻ, phiên học, Home). Phạm vi chọn phần **quản lý** (tạo, bộ con, sửa,
chuyển, ngôn ngữ, ẩn/hiện, sao chép, đặt lại, xoá) để một lần review đọc hết được; phần **học và danh sách** (nút học, đếm,
lọc, sắp xếp, chọn nhiều, xuất/nhập) là QBATCH-02.

Màn chính: SCR-C-DECK-CREATE, SCR-C-DECK-EDIT, SCR-C-DECK-MENU, SCR-C-DECK-COPY. Có chạm: SCR-C-DECK-LIST, SCR-C-DECK-DETAIL,
SCR-C-DECK-LIST-DETAIL, SCR-C-SEARCH, SCR-C-CARD-NEW, SCR-C-HOME.

## 2. Tài liệu đã đọc (không mở implementation)

| File | Phạm vi | Cách |
|---|---|---|
| `docs/product/business-rules.md` | §1.1–1.3, §1.5–1.6, §2.1–2.4 (đầu), §6b toàn bộ, §6c, §6d, §6e (đầu); mục lục toàn file | đọc |
| `docs/product/project-brief.md` | toàn bộ | đọc |
| `docs/archive/ui-redesign/specs/scr-c-deck-list.md`, `scr-c-deck-detail.md` | toàn bộ | đọc |
| `docs/screens/screen-states.yaml`, `actions.yaml` | mọi dòng của SCR-C-DECK-CREATE/EDIT/MENU/COPY/EXPORT/RELEARN/LIST-DETAIL; danh sách id của DECK-LIST/DETAIL | đọc (script) |
| `docs/screens/screens.yaml`, `objects.yaml`, `sites.yaml` | trường cần của mọi dòng; đầy đủ các dòng deck | đọc (script); sites đọc hết |
| `docs/architecture/database/schema-baseline-22-tables.sql` | `CREATE TABLE public.decks` | đọc |
| `docs/plans/wbs.md` | mốc M0–M16, "Luồng màn hình"; WP 2.1–2.7, 5.5, 5.8, 5.11, 8.3, 8.5 | đọc các dòng tìm bằng `rg` |
| `docs/implementation/wbs/README.md`, `manifest.yaml`, `tasks/decks.yaml` | README dòng 1–80; capabilities; id/status/title/trace của 87 task deck; WBS-DECK-DBC-001 đầy đủ | đọc (script) |
| `AGENTS.md`, `CLAUDE.md`, `docs/README.md` | toàn bộ | đọc |
| Feature docs (`admin-platform`, `edu-platform`, `topik-*`, `notifications`, `support-chat`, `coins`, `ads`, `monetization`) | chỉ quét mã requirement | chỉ tìm kiếm |

Không mở: `apps/`, `supabase/`, test hiện có, migration, git diff. Các tên hàm/đường dẫn code xuất hiện trong
business-rules và spec **không** được mở (QISS-001).

## 3. Đối chiếu inventory (QA-109)

| Kiểm | Kết quả |
|---|---|
| File quản lý màn hình | `docs/screens/screens.yaml` (nguồn), state `screen-states.yaml`, action `actions.yaml`, đối tượng `objects.yaml`, site `sites.yaml`; bản đọc `docs/_generated/screen-registry.md` |
| File quản lý task | `docs/implementation/wbs/tasks/*.yaml` (16 capability, 713 task) + WP trong `docs/plans/wbs.md`, `admin-wbs.md`, `edu-wbs.md`, `reminder-wbs.md` |
| Màn trong sổ / trong phạm vi | 155 / 148 (route 88, dialog 41, sheet 8, view 7, layout 3, tab 3, toast 2, wizard 2, popover 1 — tính trên cả sổ) |
| Site trong phạm vi | SITE-CLIENT 93, SITE-ADMIN 46, SITE-PUBLIC 9 (trong phạm vi) |
| Đối tượng | 30 (29 có màn hoặc đang EXISTING; OBJ-PREMIUM PLANNED không màn) |
| Module QA | 14 |
| Màn có task nối trực tiếp | **0** — sổ màn hình không có trường task; task deck/card không nhắc SCR (QISS-003) |
| Màn không có nguồn chức năng | 106/148 (QISS-004) |
| Module không có task YAML | MOD-EXAM, MOD-ADMIN, MOD-CONTENT (QISS-027) |
| Đối tượng PLANNED nhưng màn đã có | OBJ-NOTIFICATION, OBJ-SUPPORT-CONVERSATION (QISS-017) |
| Task deck "đã có" theo luật nhưng NOT_STARTED | WBS-DECK-UI-027/028 chọn nhiều bộ (QISS-015, SUSPECTED) |
| Task mô tả UI đã bị thay | WBS-DECK-UI-003/007/008/009 (QISS-016) |
| Luật không có màn chịu trách nhiệm | OBJ-LANGUAGE-PAIR không có màn riêng — sổ ghi lý do (`no_screen_reason`), chấp nhận |
| Trạng thái task 713 | NOT_STARTED 302 · PARTIAL 280 · VERIFIED_DONE 63 · DEFERRED 55 · BLOCKED 10 · REUSE_EXISTING 3 |

## 4. Documentation audit của pilot (Phase 3)

28 issue (`issues/issues.yaml`): 16 thuộc trực tiếp phạm vi pilot, 12 là issue toàn cục phát hiện khi lập inventory.

| Loại | Số | Ví dụ quan trọng |
|---|---|---|
| DOC_CONFLICT | 6 | QISS-005 chuyển bộ = đổi cha tại chỗ (business-rules, wbs.md) **hay** sao chép rồi xoá, `parent_id` bất biến (WBS YAML); QISS-026 bộ con có được khác cặp ngôn ngữ của gốc; QISS-008 tạo xong đi đâu |
| DOC_AMBIGUOUS | 6 | QISS-010 bộ ẩn có tính khi nhắc ôn không (§1.3 nói có, spec nói "mọi số" đều bỏ); QISS-011 số trong hộp thoại xoá |
| DOC_INCOMPLETE | 5 | QISS-001 luật dẫn vào code; QISS-013 tạo bộ con dưới bộ ẩn; QISS-025 danh sách đích của sao chép |
| DOC_MISSING | 4 | QISS-002 không Use Case, không ID; QISS-004; QISS-018 ma trận quyền; QISS-023 NFR |
| REQUIREMENT_GAP | 2 | QISS-009 cùng một ngôn ngữ hai mặt; QISS-028 xung đột hai máy |
| TASK_TRACEABILITY_GAP | 2 | QISS-003, QISS-027 |
| TASK_STATUS_MISMATCH | 1 | QISS-015 (SUSPECTED) |
| DOC_OUTDATED | 1 | QISS-016 (SUSPECTED) |
| ENVIRONMENT_ISSUE | 1 | **QISS-021 (S1)**: không có môi trường, tài khoản và cách dựng dữ liệu SRS cho kiểm thử black-box |

Severity: S1 1 · S2 8 · S3 15 · S4 4. 22 issue cần chủ dự án quyết.

## 5. Sản phẩm pilot (Phase 4)

| Loại | File | Số |
|---|---|---|
| Requirement | `requirements/deck.yaml` | 42: DOCUMENTED 29, DERIVED 1, UNRESOLVED 12 |
| Scenario | `scenarios/deck.yaml` | 14 (gồm QTS-DECK-014 hành trình QJ-002) |
| Test case | `test-cases/deck/*.yaml` (7 file theo feature) | 50: READY_FOR_REVIEW 43, BLOCKED_BY_SPEC 7 |
| Test data | `test-data/deck.yaml` | TD-DECK-01..04 |
| Traceability, coverage | `docs/_generated/qa/traceability.md`, `coverage.md` | sinh |

Test case theo category: NEGATIVE 10, HAPPY_PATH 6, DATA_INTEGRITY 6, STATE_TRANSITION 5, UI_UX 4, VALIDATION 3, BOUNDARY 3,
RECOVERY 3, CONCURRENCY 2, INTEGRATION 2, SECURITY 2, PERSISTENCE 2, INTERRUPTION 1, REGRESSION 1.
Theo priority: P0 10, P1 14, P2 17, P3 9. Theo level: FUNCTIONAL 30, E2E 10, INTEGRATION 5, SECURITY 2, ACCESSIBILITY 2, VISUAL 1.

### Category coverage của pilot

| Category | Trạng thái | Lý do / test |
|---|---|---|
| HAPPY_PATH | COVERED | 001, 002, 009, 010, 012, 017, 031 |
| NEGATIVE | COVERED | 003, 004, 018, 019, 021, 028, 029, 032, 036 |
| BOUNDARY | COVERED (một phần BLOCKED) | 005; 006 và 033 BLOCKED_BY_SPEC (QISS-022, QISS-011) |
| VALIDATION | COVERED (một phần BLOCKED) | 002, 003; 008 và 024 BLOCKED (QISS-009, QISS-007) |
| STATE_TRANSITION | COVERED | 014, 015, 016, 022, 025 |
| PERMISSION | NOT_APPLICABLE | Bộ thẻ chỉ có một vai trò (người học, chủ sở hữu); truy cập chéo tài khoản kiểm ở SECURITY |
| DATA_INTEGRITY | COVERED | 007, 020, 023, 026, 027, 035 |
| INTEGRATION | COVERED (một phần BLOCKED) | 034 (phiên học), 030 BLOCKED (QISS-010) |
| CONCURRENCY | PARTIALLY | 011 (gửi hai lần); 044 hai máy BLOCKED (QISS-028) |
| INTERRUPTION | COVERED | 045 |
| RECOVERY | COVERED | 048, 049, 050 |
| PERSISTENCE | COVERED | 042, 043 (+ bước reload trong 001, 017, 025, 031) |
| REGRESSION | COVERED | 047 (hành trình) |
| UI_UX | COVERED | 037, 039 (+ 038, 046 ở ACCESSIBILITY) |
| SECURITY | COVERED (requirement DERIVED) | 040, 041 |
| COMPATIBILITY | PARTIALLY / BLOCKED_BY_SPEC | Viewport 360/1920 có trong environment của mọi test; danh sách trình duyệt chưa có (QISS-023) |

## 6. Coverage

- Requirement của pilot: COVERED 29/42 · BLOCKED_BY_SPEC 12 · NOT_COVERED 1 (QREQ-DECK-009 bộ mồ côi — cần điều khiển thời
  điểm đồng bộ, để QBATCH-16) · PARTIALLY 0.
- Màn chính: SCR-C-DECK-COPY **COVERED**; SCR-C-DECK-CREATE, SCR-C-DECK-EDIT **BLOCKED_BY_SPEC** (mọi state/action đã có test, còn
  requirement chờ quyết); SCR-C-DECK-MENU PARTIALLY (12/20 — các mục học, xuất, học lại, chọn thẻ thuộc QBATCH-02/03).
- Toàn dự án (mẫu số là toàn inventory): Screen Design Coverage 1/148; Task Traceability 18/658; Execution 0.

## 7. Tự review chất lượng (stranger test)

Đã đọc lại cả 50 test case với câu hỏi "một QA không biết code có chạy và tự chấm PASS/FAIL được không". Những điểm còn yếu,
**để chủ dự án xem**:

1. **Dữ liệu cần thời gian.** TD-DECK-01 có thẻ đến hạn và thẻ hộp 100; dựng bằng UI mất 1 ngày (đến hạn) và nhiều tháng (hộp
   100). Không có công cụ seed được duyệt → các test dùng TD-DECK-01 chỉ chạy được khi QISS-021 có lời giải.
2. **Expected dạng "hoặc".** Vài bước chấp nhận hai hành vi vì tài liệu dùng cả "ẩn" lẫn "tắt" (QTC-DECK-014 bước 1, 016 bước
   2, 028 bước 2, 050 bước 3). Vẫn PASS/FAIL được (cả hai đều không cho làm việc bị cấm), nhưng nếu chủ dự án muốn một hành vi
   thì sửa luật và test.
3. **Dựa vào nguồn A3.** 4 requirement DOCUMENTED chỉ có nguồn là sổ state/action (QREQ-DECK-021, 023, 038, 042); 12 requirement khác dùng sổ này kèm nguồn A1/A2. Sổ này do người làm giao diện
   ghi và có thể ghi theo code; chủ dự án xác nhận có chấp nhận A3 làm căn cứ expected hay không.
4. **Phụ thuộc batch khác.** Vài bước cần thêm/xoá thẻ (QBATCH-03) hay mở phiên học (QBATCH-04); chỉ dùng thao tác đơn giản nhất,
   kết quả của chúng không bị chấm ở đây.
5. **Bước kiểm thông báo chữ.** Không có câu chữ được duyệt cho thông báo (tiếng Việt/Anh), nên expected nói về **nội dung**
   (nêu tên bộ, số bộ con, số thẻ) chứ không so chuỗi.
6. Validator chỉ bắt lỗi hình thức (ID, liên kết, trường, cụm từ mơ hồ, clause); chất lượng nội dung vẫn cần người review.

## 8. Ước lượng toàn dự án

≈ **397 scenario, ≈ 1.317 test case** (±30 %), công thức và hiệu chỉnh ở `master-test-plan.md` §13; theo batch ở
`docs/_generated/qa/coverage.md`.

## 9. Cần chủ dự án quyết

**Về cách làm (chặn rollout):**
1. Duyệt phương pháp, template, WBS và mẫu test case pilot; có cần đổi gì trước khi làm 16 batch còn lại?
2. Định dạng: YAML trong `docs/qa/` + validator `tools/qa-artifacts` + bản sinh `docs/_generated/qa/` (thay cho CSV đề bài gợi ý) — đồng ý?
3. Có chấp nhận sổ state/action (A3) làm căn cứ expected khi business-rules im lặng?
4. Cách đặt ID: QA tự đặt `QREQ-*` (vì business-rules không có ID), hay chủ dự án muốn đánh số luật ngay trong business-rules (QISS-002)?
5. Môi trường test, tài khoản, và có cho phép một công cụ dựng dữ liệu SRS (ngoài UI) cho kiểm thử không (QISS-021)?

**Về nghiệp vụ của pilot (gỡ BLOCKED_BY_SPEC):** QISS-005 (chuyển bộ), QISS-026 (cặp của bộ con), QISS-008 (tạo xong đi đâu),
QISS-009 (cùng một ngôn ngữ), QISS-010 (bộ ẩn và nhắc ôn), QISS-011 (số trong hộp thoại xoá), QISS-012 (xoá bộ con xong đi
đâu), QISS-013 (bộ cha ẩn), QISS-014 (độ sâu cây), QISS-007 (đảo ngôn ngữ khi sửa), QISS-022 (cắt khoảng trắng), QISS-028
(xung đột hai máy), QISS-025 (đích sao chép), QISS-020 (chặn rời form).

### Sau quyết định 2026-11-26 (SRS và chế độ học theo Lexilize)

- Pilot: luật "bộ con ẩn bị bỏ khỏi mọi chế độ học" là lựa chọn S khác Lexilize (BR-WSEL-006) → tách khỏi QREQ-DECK-011 thành
  QREQ-DECK-043 (Học mới lấy cả thẻ của bộ con ẩn, theo Lexilize) và QREQ-DECK-044 (các chế độ khác và con số trên nút — đọc ARP ở
  QBATCH-04/05). QTC-DECK-026 viết lại theo đó. QISS-010: nhắc ôn tính cả bộ ẩn (L) — đã rõ; còn Home/Today.
- Cần chủ dự án quyết (ngoại lệ của §2a): **QISS-032** tiếp tục phiên bằng snapshot (thiết kế của project-brief) hay dựng lại
  cửa sổ như Lexilize; QISS-033 bảng đếm cuối phiên ôn có được giữ; QISS-035 dấu thanh tiếng Việt khi ARP không quyết; QISS-036 hai
  quirk của APK ở Ghép đôi; QISS-037 (d) lỗi giọng đọc ở Tự phát, (e) giá trị tốc độ đọc, (f) rung/lắc, bàn phím, lăn chuột.
- Theo Lexilize, không hỏi lại: QISS-029, 030 (khoảng ôn theo phút), 031 (loại thẻ từ danh sách xoá tiến độ game), 034 (lựa chọn
  sai của Đoán chỉ lấy từ phiên), 036 phần cách đếm.

## 10. Blocker

| Blocker | Chặn gì |
|---|---|
| QISS-021 môi trường + dữ liệu | Toàn bộ Phase 9 |
| Chưa duyệt pilot | Phase 5 (rollout) |
| QISS-002 không Use Case | QA-103; cột Use Case của ma trận để trống |
| 14 issue nghiệp vụ ở §9 | 7 test case + 3 bước |

## 11. Kiểm chứng đã chạy

- `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts validate` → 0 problem.
- `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report --check` → up to date.
- `PYTHONPATH=tools/qa-artifacts python3 -m unittest discover -s tools/qa-artifacts/tests` → 14 test OK.
- `node scripts/check-structure.mjs` → OK (74 vi phạm cũ trong baseline, không có vi phạm mới).
- Không chạy `pnpm gate`/e2e: diff chỉ gồm `docs/` và một công cụ Python độc lập (CLAUDE.md "Phân loại diff").

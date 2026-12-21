# Phương pháp QA của MemoX (QA-001 … QA-005)

Phạm vi: thiết kế và thực thi kiểm thử black-box theo đặc tả cho toàn bộ MemoX (site học, site quản trị, site công khai).
Bản này là **phiên bản 0.1 (pilot)**, chờ chủ dự án duyệt ở quality gate sau pilot.

## 1. Quy trình

```
Đọc tài liệu → trích requirement (QREQ) → thiết kế scenario/test case độc lập → review → đóng băng expected (baseline)
→ thực thi black-box → so với expected đã đóng băng → phân loại sai lệch → (được phép) điều tra nguyên nhân gốc
```

Cấm: đọc code → hiểu code làm gì → viết test xác nhận code làm đúng như vậy.

## 2. Nguồn được dùng và thẩm quyền

| Cấp | Loại nguồn | Ví dụ trong repo | Dùng để |
|---|---|---|---|
| A1 | Quyết định chủ dự án có ngày, luật nghiệp vụ | `docs/product/business-rules.md`, `project-brief.md` (bảng D1–D6), `docs/product/features/*.md`, ADR | Expected result |
| A2 | Đặc tả chức năng của màn | `docs/archive/ui-redesign/specs/scr-*.md` | Expected result, AC |
| A3 | Sổ đăng ký state/action (kỳ vọng ở cột `expected`) | `docs/screens/screen-states.yaml`, `actions.yaml` | Expected result **khi không mâu thuẫn A1/A2**; ghi rõ nguồn là A3 |
| B1 | Kế hoạch, acceptance của task | `docs/plans/*.md`, `docs/implementation/wbs/tasks/*.yaml` | Traceability task; acceptance của task dùng làm AC khi không mâu thuẫn A1 |
| C1 | Inventory sinh từ code | `screens.yaml` (cột `route_files`, `*_impl`, `tests`), `objects.yaml` (đầu file: "read from code") | **Chỉ để liệt kê phạm vi** (màn nào, đối tượng nào tồn tại). Không làm căn cứ expected |
| X | Code, test hiện có, migration, git diff | `apps/`, `supabase/`, `*.test.*`, `e2e/` | **Cấm** trong thiết kế (Phase 0–8). Chỉ mở ở Phase 10 khi chủ dự án cho phép |

Quy tắc khi đọc tài liệu cấp A/B mà gặp tên hàm, đường dẫn code hay tên test (business-rules.md chứa rất nhiều): chỉ lấy
**câu mô tả hành vi**; không mở file được nhắc, không dùng tên symbol làm expected. Đây là issue tài liệu QISS-001.

### 2a. SRS và chế độ học theo Lexilize thật (chủ dự án, 2026-11-26, bắt buộc; làm rõ cùng ngày)

Với **hệ hộp SRS** (hộp, đến hạn, chuyển hộp khi trả lời, cấu hình hộp, nhắc ôn, đặt lại / học lại / loại / ẩn) và **các chế độ học**
(Học mới với chuỗi 5 game và cửa sổ chọn thẻ; Ôn tập, Ôn sớm, Kiểm tra, Một game; Tự phát), **nghiệp vụ** phải đúng như
Lexilize 5.1.23 theo ARP đã audit: `apk/lexilize/analysis-rerun/dac-ta-nghiep-vu/` (DOC-042, đọc trước) và
`apk/lexilize/reconstruction/feature-packets/` (DOC-037). Lời chủ dự án: "làm khác UI thì không sao, vì khác nền tảng, nhưng các
thao tác của user về học tập thì phải đúng. Những cử chỉ của user hay các hiệu ứng trên màn hình cũng có thể bỏ qua. Nhưng nghiệp vụ
thì không được sót, các case sót nghiệp vụ, sai nghiệp vụ phải ghi chép lại cẩn thận."

| Loại luật (`nature`) | Ví dụ | Phải giống Lexilize? |
|---|---|---|
| BUSINESS | thẻ nào vào cửa sổ/vòng và theo thứ tự nào, khi nào qua game, một câu trả lời ghi gì (hộp, lượt, đúng, mốc hạn, tiến độ game, dấu vòng), hàng đợi làm lại, cách lấy lựa chọn, cách so đáp án, đặt lại / học lại / ẩn / loại, cấu hình hộp, điều kiện nhắc | **Có** — lệch là `MISSING` (MemoX không nói) hoặc `WRONG` (nói khác) |
| PRESENTATION | bố cục, màu, chữ, bảng tổng kết, phím tắt điều hướng | Không bắt buộc |
| GESTURE_EFFECT | vuốt, nhấn giữ, rung, lắc, hoạt ảnh, thời gian hoạt ảnh | Không bắt buộc |
| PLATFORM | khác do nền tảng: web thay Android, TTS của trình duyệt, nhiều tab, nhiều máy | Không bắt buộc, miễn không đổi kết quả nghiệp vụ |
| INTERNAL | cách lưu, giao dịch, cache | Không phải đối tượng test black-box |

- ARP lên cấp **A1** cho các chủ đề này. Câu **S** của business-rules về nghiệp vụ bị thay; câu S về UI/cử chỉ/hiệu ứng/nền tảng vẫn
  dùng được. Lệch nghiệp vụ: issue QISS-029 … QISS-040.
- Chỉ hỏi chủ dự án khi (1) ARP ghi luật là `unresolved`/chưa xác minh, hoặc (2) ARP mô tả hành vi rõ là lỗi của APK (quirk) —
  ví dụ QISS-035, QISS-036.
- Mã dịch ngược `jadx-*` (DOC-043) là code của app khác; dùng để **kiểm chính ARP** (chủ dự án 2026-11-26 yêu cầu 2 agent đối chiếu
  luật SRS + chế độ học với code Java, kết quả ở `lexilize-parity/verification/`). Không chép gì vào MemoX.

### 2b. Sổ đối chiếu Lexilize (không được sót luật)

`docs/qa/lexilize-parity/<feature>.yaml`: **mỗi luật ARP của 20 feature SRS/chế độ học một dòng** (360 dòng), sinh và làm mới bằng
`python3 -m qa_artifacts parity-sync`. Cột máy điền: `kind`, `arp_status`, `cited_in` (tài liệu MemoX nào nhắc mã luật — nhắc
chưa phải là nói giống), `marker` (L/S trên dòng business-rules). Cột người review điền: `nature` (bảng trên, `UNCLASSIFIED` khi chưa
xét), `parity` = `NOT_REVIEWED` · `MATCH` (cần `sb_reference`) · `MISSING` · `WRONG` · `ASK` (ba loại này cần issue) ·
`ACCEPTED_DIFFERENCE` (chỉ khi nature không phải BUSINESS) · `NOT_APPLICABLE`, `issues`, `note`, `reviewed`.
Validator chặn: dòng thiếu so với ARP, enum sai, lệch nghiệp vụ không có issue, batch QBATCH-04/05/07 `COMPLETED` khi còn dòng
`NOT_REVIEWED`. Bản đọc: `docs/_generated/qa/lexilize-parity.md` (kèm danh sách luật **chưa tài liệu nào của MemoX nhắc** = nghi sót).

Khi hai nguồn mâu thuẫn: không tự chọn. Ghi `DOC_CONFLICT`, đánh requirement `CONFLICTED`, test case liên quan `BLOCKED_BY_SPEC`,
trừ khi chính tài liệu ghi rõ việc thay thế (ví dụ "trước đây … giờ …" kèm ngày và người chốt): khi đó requirement theo
câu mới, vẫn ghi issue để dọn câu cũ, và test case ghi `spec_note`.

## 3. Phân loại requirement

| Loại | `kind` trong YAML | Được dùng để kết luận đúng/sai? |
|---|---|---|
| Documented Requirement | `DOCUMENTED` | Có |
| Derived Test Condition (hệ quả trực tiếp, một bước suy luận, của câu đã ghi) | `DERIVED` | Có, nếu `derivation` nêu câu gốc |
| Proposed Requirement (agent đề xuất, chưa duyệt) | `PROPOSED` | **Không** — test case `BLOCKED_BY_SPEC` |
| Unresolved Requirement (tài liệu im lặng/mơ hồ/mâu thuẫn) | `UNRESOLVED` | **Không** — test case `BLOCKED_BY_SPEC` |

## 4. Quy tắc đặt ID (QA-004)

ID của QA có tiền tố `Q` để không đụng ID sẵn có (`TC-CATM-*` của ARP Lexilize, `QB-*` của edu-platform, `ST-*` state, `ACT-*` action).
ID ổn định: không đánh số lại, không dùng lại; record bị bỏ giữ lại với trạng thái bỏ và lý do.

| Record | Mẫu | Ví dụ |
|---|---|---|
| Tài liệu nguồn | `DOC-NNN` | `DOC-002` |
| Module QA | `MOD-<CODE>` | `MOD-DECK` |
| Requirement | `QREQ-<MOD>-NNN` | `QREQ-DECK-013` |
| User journey | `QJ-NNN` | `QJ-002` |
| Scenario | `QTS-<MOD>-NNN` | `QTS-DECK-010` |
| Test case | `QTC-<MOD>-NNN` (đánh số liên tục trong module) | `QTC-DECK-031` |
| Bộ dữ liệu kiểm thử | `TD-<MOD>-NN` | `TD-DECK-01` |
| Issue tài liệu/yêu cầu/task | `QISS-NNN` | `QISS-007` |
| Defect sản phẩm (Phase 9+) | `QDEF-NNN` | `QDEF-001` |
| Batch | `QBATCH-NN[a-z]` | `QBATCH-01`, `QBATCH-07b` |
| Lần thực thi | `QEXE-<YYYYMMDD>-NN` | `QEXE-20261201-01` |

ID tham chiếu bên ngoài dùng nguyên: `SCR-*`, `ST-*`, `ACT-*`, `OBJ-*` (sổ màn hình), `WBS-*` (WBS YAML), `WP <n.n>` (`docs/plans/wbs.md`).

## 5. Taxonomy sai lệch, severity, trạng thái (QA-002)

Taxonomy 23 loại của đề bài (DOC_MISSING … UNKNOWN), mỗi issue có `primary` và `secondary` (danh sách). Validator chỉ nhận đúng
các giá trị đó. Quy tắc phân loại:

- Tài liệu rõ, hợp lệ, ứng dụng khác → `CODE_DEFECT` (`confidence: SUSPECTED` cho tới khi tái hiện ≥ 2 lần trên build ghi rõ).
- Tài liệu khác implementation → **không** mặc định tài liệu lỗi thời; `DOC_OUTDATED` chỉ khi chủ dự án xác nhận.
- Hành vi ngoài đặc tả → `UNDOCUMENTED_BEHAVIOR`, không mặc định là bug.
- Chưa quan sát → không được ghi `CODE_DEFECT`. Trong giai đoạn thiết kế, sai lệch giữa trạng thái task và tài liệu ghi
  `TASK_STATUS_MISMATCH` với `confidence: SUSPECTED`.

Severity: S0 Blocker · S1 Critical · S2 Major · S3 Minor · S4 Trivial. Priority P0..P3 quản lý riêng.

Trạng thái độc lập (validator kiểm giá trị):

| Trục | Giá trị |
|---|---|
| Specification Status | VERIFIED · INCOMPLETE · AMBIGUOUS · CONFLICTED · PROPOSED · NOT_APPLICABLE |
| Test Design Status | NOT_STARTED · DRAFT · BLOCKED_BY_SPEC · READY_FOR_REVIEW · REVIEWED · BASELINED |
| Test Execution Status | NOT_RUN · PASS · FAIL · BLOCKED · SKIPPED · NOT_APPLICABLE |
| Automation Status | NOT_EVALUATED · CANDIDATE · NOT_SUITABLE · PLANNED · IMPLEMENTED · VERIFIED · OUTDATED |
| Defect/Issue Status | REPORTED · TRIAGED · CONFIRMED · ASSIGNED · FIXED · READY_FOR_RETEST · VERIFIED · REOPENED · DEFERRED · REJECTED · CLOSED |
| Coverage | COVERED · PARTIALLY_COVERED · NOT_COVERED · BLOCKED_BY_SPEC · NOT_APPLICABLE |
| Batch | NOT_STARTED · IN_PROGRESS · BLOCKED · READY_FOR_REVIEW · REVIEWED · COMPLETED |

Trạng thái task phát triển (`VERIFIED_DONE`, `PARTIAL`…) chỉ được **đọc**, không bao giờ bị QA sửa.

## 6. Thiết kế test case

- Kỹ thuật: Equivalence Partitioning, Boundary Value, Decision Table (luật nhiều điều kiện, ví dụ cây bộ thẻ), State Transition
  (vòng đời: hiện ↔ ẩn, có thẻ ↔ có bộ con ↔ trống), Use Case/Scenario, Error Guessing, Risk-based, Pairwise (vai trò × trạng thái),
  Exploratory (charter riêng, Phase 9).
- 16 category của đề bài; mỗi feature có bảng `category_coverage` với COVERED / NOT_APPLICABLE / BLOCKED_BY_SPEC kèm lý do.
- Test level: `E2E` (nhiều màn, kết quả nghiệp vụ), `FUNCTIONAL` (một màn), `INTEGRATION` (giữa module/thiết bị), `VISUAL`,
  `ACCESSIBILITY`, `SECURITY`, `API` (chỉ theo contract đã tài liệu hoá; hiện chưa có), `PERFORMANCE` (chưa có ngưỡng).
- Bước test viết theo nhãn/vai trò người dùng thấy; không selector, không tên component, không message id.
- Một test case kiểm một ý chính, có thể nối nhiều requirement; không nhân bản test để tăng số coverage.
- Requirement chỉ `COVERED` khi các test case nối với nó **cùng nhau** kiểm mọi mệnh đề của nó (cột `clauses` trong requirement,
  mỗi clause phải có ít nhất một test case `covers_clauses`).

## 7. Batch quality gate và Definition of Done (QA-005)

Một batch chỉ `COMPLETED` khi mọi ô dưới đây đạt và có bằng chứng (lệnh validator, đường dẫn file):

1. Đã đọc đủ tài liệu nguồn của batch (liệt kê file + phạm vi dòng trong manifest batch, phân biệt "đọc" và "chỉ tìm").
2. Không mở implementation (tự khai trong manifest; reviewer kiểm lịch sử lệnh nếu cần).
3. Đối chiếu Screen Inventory, Task Inventory, Business Object, Business Rule, AC của batch.
4. Positive/negative/edge, role/permission, state, ảnh hưởng module khác đã phân tích (bảng `category_coverage`).
5. Mọi expected có `requirement_refs` tới QREQ `DOCUMENTED`/`DERIVED`, hoặc test case là `BLOCKED_BY_SPEC`.
6. `python3 -m qa_artifacts validate` sạch (ID duy nhất, liên kết hợp lệ, trường bắt buộc, trạng thái hợp lệ, clause được phủ).
7. Documentation gap đã ghi trong `issues/issues.yaml`; coverage, WBS, progress, checkpoint đã cập nhật.
8. **Chủ dự án đã review** (batch `REVIEWED` → `COMPLETED`). Agent không tự chuyển sang `COMPLETED`.

DoD của cả giai đoạn thiết kế: 13 điều của đề bài §21, đo bằng báo cáo sinh `docs/_generated/qa/coverage.md`.

## 8. Lưu trữ

| Loại | Nguồn (canonical, sửa tay) | Bản sinh (không sửa tay) |
|---|---|---|
| Tài liệu nguồn, module, hành trình | `docs/qa/inventory/*.yaml` | `docs/_generated/qa/inventory.md` |
| Requirement, scenario, test case | `docs/qa/requirements/<mod>.yaml`, `docs/qa/scenarios/<mod>.yaml`, `docs/qa/test-cases/<mod>/*.yaml` | `docs/_generated/qa/traceability.md`, `coverage.md` |
| Issue | `docs/qa/issues/issues.yaml` | trong `coverage.md` |
| Batch | `docs/qa/batches/batches.yaml` | trong `coverage.md` |
| Màn, state, action, đối tượng | **không chép**: đọc thẳng `docs/screens/*.yaml` | — |
| Task | **không chép**: đọc thẳng `docs/implementation/wbs/tasks/*.yaml` | — |

Sinh và kiểm: `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts validate` rồi `… report` (`--check` để kiểm bản sinh khớp).

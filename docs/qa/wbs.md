# QA WBS (QA-207)

Kế hoạch công việc QA, theo inventory thực tế (148 màn, 18 batch). Trạng thái ở đây là trạng thái **công việc QA**, không liên quan
trạng thái task phát triển. Batch chi tiết (màn, ước lượng, nguồn đã đọc): `batches/batches.yaml`; số thực tế: bản sinh
`docs/_generated/qa/coverage.md`.

| Trạng thái | Nghĩa |
|---|---|
| DONE | Có sản phẩm và đã kiểm (validator, test của tool) — vẫn chờ chủ dự án duyệt nếu ghi "chờ duyệt" |
| READY_FOR_REVIEW | Xong phần agent, chờ chủ dự án |
| NOT_STARTED / BLOCKED | |

## Phase 0 — Research & Governance

| ID | Việc | Sản phẩm | Trạng thái |
|---|---|---|---|
| QA-000 | Nghiên cứu 2 tài liệu tham khảo | `research.md` | DONE |
| QA-001 | Phương pháp QA | `methodology.md` §1–3, §6 | READY_FOR_REVIEW |
| QA-002 | Quy tắc phân loại lỗi | `methodology.md` §5, `tools/qa-artifacts/qa_artifacts/rules.py` | READY_FOR_REVIEW |
| QA-003 | Template | `templates/*.md` | READY_FOR_REVIEW |
| QA-004 | Quy tắc ID | `methodology.md` §4 (validator kiểm) | READY_FOR_REVIEW |
| QA-005 | DoD và quality gate | `methodology.md` §7 | READY_FOR_REVIEW |

## Phase 1 — Documentation Discovery

| ID | Việc | Sản phẩm | Trạng thái |
|---|---|---|---|
| QA-100 | Document Registry | `inventory/documents.yaml` (41 mục) | DONE |
| QA-101 | Screen Inventory | dùng thẳng `docs/screens/screens.yaml` (155; 148 trong phạm vi), không chép | DONE |
| QA-102 | Task Inventory | dùng thẳng `docs/implementation/wbs/tasks/*.yaml` (713) + WP của `docs/plans/*.md` | DONE |
| QA-103 | Use Case | **không có danh mục** (QISS-002) | BLOCKED |
| QA-104 | Business Rule | trích thành QREQ theo batch; pilot: `requirements/deck.yaml` (42) | IN_PROGRESS (1/17 batch) |
| QA-105 | Acceptance Criteria | AC chỉ có ở 19 spec màn, `acceptance` của task YAML, AC-* của edu-platform; trích theo batch | IN_PROGRESS |
| QA-106 | Business Object | `objects.yaml` (30) → `inventory/modules.yaml` (14 module) | DONE |
| QA-107 | Role và Permission | vai trò lấy từ `screens.yaml` `roles`; **không có ma trận quyền cho site học** (QISS-018) | PARTIAL |
| QA-108 | User Journey | `inventory/journeys.yaml` (14) | DONE |
| QA-109 | Đối chiếu inventory | `reports/pilot-report.md` §2, `issues/issues.yaml` | DONE |

## Phase 2 — Test Architecture & Planning

| ID | Việc | Sản phẩm | Trạng thái |
|---|---|---|---|
| QA-200 | Master Test Plan | `master-test-plan.md` | READY_FOR_REVIEW |
| QA-201 | Phạm vi theo module | `master-test-plan.md` §4 | READY_FOR_REVIEW |
| QA-202 | Dependency | `batches.yaml` `depends_on` | READY_FOR_REVIEW |
| QA-203 | Risk & priority | `modules.yaml` `risk`, `batches.yaml` `priority` | READY_FOR_REVIEW |
| QA-204 | Coverage matrix ban đầu | `docs/_generated/qa/traceability.md` | DONE |
| QA-205 | Ước lượng | `master-test-plan.md` §13 | READY_FOR_REVIEW |
| QA-206 | Chia batch | `batches/batches.yaml` (18) | READY_FOR_REVIEW |
| QA-207 | WBS chi tiết | file này | READY_FOR_REVIEW |
| QA-208 | Progress tracker | `progress.md`, `checkpoint.md` | DONE |

## Phase 3 — Documentation Quality Audit (theo batch)

| ID | Batch | Trạng thái |
|---|---|---|
| QA-301 | QBATCH-01 (pilot) | READY_FOR_REVIEW — 16 issue của batch + 12 issue toàn cục |
| QA-302 … QA-318 | QBATCH-02 … QBATCH-16 (thứ tự ở Phase 5) | NOT_STARTED |

## Phase 4 — Pilot

| ID | Việc | Trạng thái |
|---|---|---|
| QA-400 | QBATCH-01: 42 QREQ, 14 QTS, 50 QTC, test data, traceability, gap report, coverage, quality review | READY_FOR_REVIEW (`reports/pilot-report.md`) |
| QA-401 | Chủ dự án duyệt phương pháp, template, WBS, chất lượng test case | **Chờ** — quality gate dừng ở đây |

## Phase 5 — Batch Test Design (sau khi pilot được duyệt)

Thứ tự đề xuất (phụ thuộc + rủi ro): QBATCH-08 → 09 → 02 → 03 → 04 → 05 → 06 → 07 → 13 → 10 → 11a → 11b → 12 → 11c → 14 → 15.
Mỗi batch: QA-5NN-a trích requirement, -b audit tài liệu, -c scenario + test case, -d traceability + gate. Batch > 110 TC ước
lượng (10, 11b, 11c, 12) chia sub-batch khi bắt đầu.

| ID | Batch | Ước TC | Trạng thái |
|---|---|---|---|
| QA-508 | QBATCH-08 Auth | 55 | NOT_STARTED |
| QA-509 | QBATCH-09 Shell/sync/PWA | 24 | NOT_STARTED |
| QA-502 | QBATCH-02 Deck list & page | 101 | NOT_STARTED |
| QA-503 | QBATCH-03 Cards | 62 | NOT_STARTED |
| QA-504 | QBATCH-04 Learn new | 48 | NOT_STARTED |
| QA-505 | QBATCH-05 Review modes | 40 | NOT_STARTED |
| QA-506 | QBATCH-06 Progress | 45 | NOT_STARTED |
| QA-507 | QBATCH-07 Settings | 43 | NOT_STARTED |
| QA-513 | QBATCH-13 Admin system | 99 | NOT_STARTED |
| QA-510 | QBATCH-10 Content | 113 | NOT_STARTED |
| QA-511a | QBATCH-11a Exam taking | 107 | NOT_STARTED |
| QA-511b | QBATCH-11b Exam authoring (admin) | 177 | NOT_STARTED |
| QA-512 | QBATCH-12 Education | 130 | NOT_STARTED |
| QA-511c | QBATCH-11c Teacher exams | 116 | NOT_STARTED |
| QA-514 | QBATCH-14 Notifications | 20 | NOT_STARTED |
| QA-515 | QBATCH-15 Support chat | 45 | NOT_STARTED |

## Phase 6–11

| ID | Việc | Trạng thái |
|---|---|---|
| QA-600 | QBATCH-16 hành trình xuyên module + charter | NOT_STARTED |
| QA-700 | Global Quality Audit | NOT_STARTED |
| QA-800 | Baseline freeze (`baseline.md`) | NOT_STARTED |
| QA-900 | Thực thi black-box | BLOCKED (QISS-021; cần chủ dự án cho phép) |
| QA-1000 | Điều tra nguyên nhân gốc | NOT_STARTED (cần chủ dự án cho phép đọc code) |
| QA-1100 | Kế hoạch automation | NOT_STARTED (`automation-plan/README.md`) |

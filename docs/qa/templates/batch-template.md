# Template: Batch manifest

Nguồn: `docs/qa/batches/batches.yaml`, khoá `batches:`. Ứng với đề bài §14.

```yaml
- id: QBATCH-NN
  objective: <mục tiêu>
  modules: [MOD-...]
  screens: [SCR-...]
  objects: [OBJ-...]
  tasks: [WBS-...]
  requirements: [QREQ-...]           # để trống tới khi trích xong
  depends_on: [QBATCH-..]
  estimate: {scenarios: N, test_cases: N, method: "<công thức, methodology/master-test-plan §13>"}
  actual: {scenarios: N, test_cases: N}   # validator đếm lại và báo lệch
  sources_read: ["<file> (dòng a–b, đọc)", "<file> (chỉ tìm kiếm)"]
  implementation_read: false
  documentation_issues: [QISS-...]
  coverage_status: NOT_COVERED | PARTIALLY_COVERED | COVERED
  review_status: NOT_REVIEWED | READY_FOR_REVIEW | REVIEWED
  status: NOT_STARTED | IN_PROGRESS | BLOCKED | READY_FOR_REVIEW | REVIEWED | COMPLETED
  gate: {<mục 1..8 của methodology.md §7>: PASS | FAIL | N/A}
```

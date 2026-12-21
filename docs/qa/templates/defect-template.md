# Template: Issue / Defect

Nguồn: `docs/qa/issues/issues.yaml`, khoá `issues:`. Một danh sách cho cả issue tài liệu (QISS) và defect sản phẩm (QDEF).
Defect code đã `CONFIRMED` ở Phase 9–10 còn được ghi vào sổ lỗi của repo (`docs/defects/`, skill `defect-log`) cùng thay đổi.

```yaml
- id: QISS-NNN | QDEF-NNN
  title: <tóm tắt>
  primary: DOC_CONFLICT                # một trong 23 loại của methodology.md §5
  secondary: [TASK_TRACEABILITY_GAP]
  severity: S0 | S1 | S2 | S3 | S4
  priority: P0 | P1 | P2 | P3
  confidence: SUSPECTED | CONFIRMED
  requirements: [QREQ-...]
  screens: [SCR-...]
  objects: [OBJ-...]
  tasks: [WBS-...]
  test_cases: [QTC-...]
  environment: <chỉ với QDEF: URL, trình duyệt, viewport, mạng>
  build: <chỉ với QDEF: commit/bản deploy>
  preconditions: []
  steps_to_reproduce: []               # issue tài liệu: các trích dẫn cần đặt cạnh nhau
  expected: <hành vi đúng theo nguồn nào, hoặc "cần chủ dự án quyết">
  actual: <cái tài liệu/ứng dụng đang nói/làm>
  evidence: ["<file> §<mục> / dòng N: '<trích>'"]
  impact: <ảnh hưởng nghiệp vụ>
  scope: <phạm vi ảnh hưởng>
  root_cause: UNKNOWN | <đã xác minh>
  resolution: <đề xuất xử lý; PROPOSED nếu là đề xuất requirement>
  owner_decision_needed: true | false
  status: REPORTED
  retest: NOT_RUN
  regression_tests: [QTC-...]
```

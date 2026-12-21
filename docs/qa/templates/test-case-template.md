# Template: Test Case

Nguồn: `docs/qa/test-cases/<mod>/<feature>.yaml`, khoá `test_cases:`. Ứng với đề bài §9. **Không có Actual Result hay
Execution Status ở đây**: kết quả thực thi ghi ở `docs/qa/execution/` (template `execution-report-template.md`).

```yaml
- id: QTC-<MOD>-NNN
  scenario: QTS-<MOD>-NNN
  title: <Feature — hành động — kết quả>
  objective: <điều cần xác minh>
  module: MOD-<CODE>
  screens: [SCR-...]
  ui_objects: [ST-..., ACT-...]     # state/action trong sổ; UI object chưa có ID thì mô tả trong bước
  objects: [OBJ-...]
  use_cases: []
  rules: [QREQ-...]                 # requirement_refs: bắt buộc trừ khi design_status = BLOCKED_BY_SPEC
  covers_clauses: [QREQ-DECK-013.a] # clause của requirement mà test này kiểm (để tính COVERED)
  acceptance: []
  tasks: [WBS-...]
  category: HAPPY_PATH | NEGATIVE | BOUNDARY | VALIDATION | STATE_TRANSITION | PERMISSION | DATA_INTEGRITY | INTEGRATION
            | CONCURRENCY | INTERRUPTION | RECOVERY | PERSISTENCE | REGRESSION | UI_UX | SECURITY | COMPATIBILITY
  level: E2E | FUNCTIONAL | INTEGRATION | VISUAL | ACCESSIBILITY | SECURITY | API | PERFORMANCE
  priority: P0 | P1 | P2 | P3
  actor: learner
  preconditions: [...]
  test_data: [TD-<MOD>-NN, "<giá trị cụ thể>"]
  environment: [<viewport, trình duyệt, mạng, số thiết bị>]
  steps:
  - action: <thao tác người dùng thấy được>
    data: <dữ liệu nhập, nếu có>
    expected: <kết quả quan sát được, PASS/FAIL được>
    verify: UI | URL | RELOAD | SECOND_DEVICE | SECOND_ACCOUNT | NETWORK | A11Y_TREE | SCREENSHOT
  final_expected: <kết quả nghiệp vụ cuối>
  data_verification: [<dữ liệu cần thấy lại ở đâu>]
  cross_screen: [<màn khác phải phản ánh thay đổi>]
  side_effects: [<đối tượng khác bị ảnh hưởng>]
  postconditions: [...]
  cleanup: [...]
  automation_candidate: YES | NO | PARTIAL
  automation_status: NOT_EVALUATED
  spec_status: VERIFIED | ...
  spec_note: <khi requirement có issue liên quan, nêu QISS>
  design_status: DRAFT | BLOCKED_BY_SPEC | READY_FOR_REVIEW | ...
```

Tiêu chí review ("stranger test"): một QA không biết code, chỉ có tài liệu này và bộ dữ liệu `TD-*`, chạy được từ đầu tới cuối
và tự quyết PASS/FAIL ở từng bước mà không phải hỏi.

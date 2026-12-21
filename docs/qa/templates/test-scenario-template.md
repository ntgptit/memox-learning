# Template: Test Scenario

Nguồn: `docs/qa/scenarios/<mod>.yaml`, khoá `scenarios:`. Mỗi trường dưới đây ứng với một trường của đề bài §8; validator
(`tools/qa-artifacts`) bắt trường thiếu và ID sai.

```yaml
- id: QTS-<MOD>-NNN                 # Scenario ID, ổn định
  title: <tình huống nghiệp vụ>
  objective: <điều cần chứng minh, một câu>
  module: MOD-<CODE>
  feature: <tên feature trong module>
  screens: [SCR-...]                # phải có trong docs/screens/screens.yaml
  objects: [OBJ-...]                # phải có trong objects.yaml
  use_cases: []                     # MemoX chưa có danh mục Use Case (QISS-002); để [] hoặc UC Lexilize khi tài liệu nêu
  rules: [QREQ-<MOD>-NNN]           # Business Rule đã trích thành QREQ
  acceptance: []                    # AC của spec màn (vd. SCR-C-DECK-LIST#AC3) hoặc acceptance của task WBS
  tasks: [WBS-..., "WP 5.11"]       # WBS YAML phải tồn tại; WP của wbs.md ghi dạng chuỗi
  sources: ["docs/product/business-rules.md §6b 'Xoá'"]
  actor: learner                    # role trong sổ màn hình
  trigger: <điều kích hoạt>
  preconditions: [...]
  main_flow: [...]
  alternative_flows: [...]
  exception_flows: [...]
  expected_outcome: <kết quả nghiệp vụ>
  affected_objects: [OBJ-...]
  risk: HIGH | MEDIUM | LOW          # Impact × Likelihood, lý do ở risk_note
  risk_note: <vì sao>
  priority: P0 | P1 | P2 | P3
  test_cases: [QTC-<MOD>-NNN]
  spec_status: VERIFIED | INCOMPLETE | AMBIGUOUS | CONFLICTED | PROPOSED | NOT_APPLICABLE
  design_status: DRAFT | BLOCKED_BY_SPEC | READY_FOR_REVIEW | REVIEWED | BASELINED
```

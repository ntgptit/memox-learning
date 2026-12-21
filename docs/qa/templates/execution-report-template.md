# Template: Execution report (Phase 9)

Một lần thực thi một file: `docs/qa/execution/QEXE-<YYYYMMDD>-NN.yaml`. Không sửa expected của test case; kết quả nằm ở đây.

```yaml
id: QEXE-20261201-01
baseline: QA-BASELINE-<n>              # docs/qa/baseline.md
build: {commit: <sha>, url: <môi trường kiểm thử>, deployed_at: <thời điểm>}
environment: {browser: Chromium <ver>, viewports: [360x800, 1920x1080], network: online|offline-sim, devices: 1|2}
accounts: [<tài khoản kiểm thử riêng, không production>]
executor: <người/agent>
results:
- test_case: QTC-DECK-001
  status: PASS | FAIL | BLOCKED | SKIPPED | NOT_APPLICABLE
  step_failed: 3
  actual: <quan sát được>
  evidence: [docs/qa/execution/evidence/QEXE-20261201-01/QTC-DECK-001-step3.png]
  issue: QDEF-NNN
  notes: ""
summary: {executed: N, pass: N, fail: N, blocked: N, not_run: N, skipped: N}
```

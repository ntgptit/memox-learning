---
name: screen-registry
description: >-
  Sổ đăng ký màn hình (docs/screens/*.yaml): đăng ký hoặc sửa đối tượng, màn, state, hành động trước khi viết code; lệnh ui_inventory; task hàng loạt docs/tasks/<id>.yaml; khi registry --check báo lệch.
---

# Sổ đăng ký màn hình

> Chuyển từ AGENTS.md gốc, mục "Sổ đăng ký màn hình" (2026-12-08). Luật bắt buộc vẫn ở AGENTS.md.

[`docs/screens/*.yaml`](docs/screens/README.md) là nguồn duy nhất của danh mục site, đối tượng nghiệp vụ, màn, state và hành động; [`docs/_generated/screen-registry.md`](docs/_generated/screen-registry.md) là bản sinh, không sửa tay.

1. Thêm hoặc đổi một đối tượng (`objects.yaml`), màn (route, dialog, sheet, popover, toast, tab, view, wizard, layout; `screens.yaml`), state (`screen-states.yaml`) hay hành động (`actions.yaml`) thì đăng ký **trước khi viết code**, trong cùng thay đổi. State không áp dụng ghi `state_na` kèm lý do.
2. `export PYTHONPATH=tools/ui-inventory && python3 -m ui_inventory registry`, rồi `registry --check` (phải "up to date") và `validate` (phải 0 lỗi: `pnpm gate` chạy nó trên sổ thật ở vùng `registry` cho mọi diff đụng `apps/web/src`, `docs/screens`, task WBS, `docs/product` hay `tools/ui-inventory`; lỗi có sẵn trên `main` thì mở mục sổ lỗi, không coi là nền, sổ lỗi `2026-12-12-registry-validate-red-on-main-unseen`). Màn mới phải vào một lô QA của `docs/qa/batches/batches.yaml` cùng lượt: `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts validate` phải báo 0 problem (màn trong phạm vi chưa có lô làm gate đỏ, sổ lỗi `2026-12-12-new-story-screens-missing-from-qa-batch`, lặp ba lần). Sinh lại bản sinh QA vì nó cũng đếm màn, state và hành động của sổ: `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts report` (`docs/_generated/qa/`; test của qa-artifacts trong gate đỏ nếu bản sinh cũ, sổ lỗi `2026-12-11-registry-state-left-qa-coverage-stale`). Đổi state `data` thì chạy thêm `routes --check` (công thức đo, baseline `docs/screens/state-recipes-baseline.json`). Commit YAML cùng các bản sinh.
3. Đổi route, đổi tên, bỏ màn: sửa mục đã có (ID ổn định, không dùng lại); màn bị bỏ ghi `lifecycle: DEPRECATED` kèm `reason`, không xoá. `status` chỉ để đóng mục (`N/A`, `OUT_OF_SCOPE` kèm `reason`), không ghi tiến độ.
4. `python3 -m ui_inventory stale` chỉ báo nghi vấn (route/state mà code không còn): liệt kê cho chủ dự án xác nhận, không tự sửa YAML theo nó.
5. Báo cáo cuối nêu ID đã đăng ký hoặc sửa (`SCR-…`, `ST-…`, `ACT-…`, `OBJ-…`). Không áp dụng cho sửa chuỗi i18n hay sửa căn chỉnh không đổi state.

**Task hàng loạt theo danh sách màn:** chủ dự án đăng ký `docs/tasks/<id>.yaml` (sao chép `docs/tasks/_template.yaml`), chọn màn bằng bộ lọc trên sổ. Khi được giao một task: `python3 -m ui_inventory task expand docs/tasks/<id>.yaml`, làm đúng lô tiếp theo (`batch_size` màn) theo `instructions`, không tự thêm bớt màn; sau mỗi màn tự ghi `targets` (`SCR-ID: {status: DONE|SKIPPED|IN_PROGRESS, notes: "<đã làm gì, bằng chứng>"}`). Không ghi `DONE` khi chưa chạy kiểm chứng mà task yêu cầu; `SKIPPED` phải có lý do.

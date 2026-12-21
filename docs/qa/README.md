# QA — kiểm thử theo đặc tả (black-box, implementation-blind)

Hệ thống test scenario / test case độc lập với implementation cho MemoX: expected result chỉ lấy từ tài liệu, không bao
giờ từ code hay test hiện có. Bắt đầu đọc ở `checkpoint.md`.

| File / thư mục | Nội dung |
|---|---|
| `checkpoint.md` | Đang ở đâu, việc tiếp theo, đọc gì khi tiếp tục |
| `progress.md` | Nhật ký tiến độ |
| `wbs.md` | WBS của QA (Phase 0–11, QA-000 …) |
| `research.md` | Nghiên cứu 2 nguồn phương pháp E2E và quyết định áp dụng |
| `methodology.md` | Luật làm việc: nguồn được dùng, loại requirement, ID, taxonomy, trạng thái, gate, DoD |
| `master-test-plan.md` | Test plan tổng (15 mục), phạm vi, entry/exit, ước lượng |
| `baseline.md` | Baseline đã đóng băng (chưa có) |
| `templates/` | Template scenario, test case, defect, batch, execution report |
| `inventory/` | Registry tài liệu, module, hành trình (màn, state, action, đối tượng, task **không chép**: đọc thẳng sổ gốc) |
| `requirements/`, `scenarios/`, `test-cases/<mod>/`, `test-data/` | Nguồn của thiết kế test, theo module |
| `lexilize-parity/` | Sổ đối chiếu Lexilize: mỗi luật SRS/chế độ học của ARP một dòng (360), `verification/` = kết quả agent đối chiếu luật ARP với code Java của Lexilize |
| `issues/issues.yaml` | Issue tài liệu/yêu cầu/task và defect |
| `batches/batches.yaml` | Manifest 18 batch |
| `reports/` | Báo cáo (pilot) |
| `execution/` | Kết quả thực thi (Phase 9, chưa có) |
| `automation-plan/` | Kế hoạch automation (Phase 11, chưa có) |

Bản sinh (không sửa tay): `docs/_generated/qa/coverage.md`, `docs/_generated/qa/traceability.md`, `docs/_generated/qa/lexilize-parity.md`.

```bash
export PYTHONPATH=tools/qa-artifacts
python3 -m qa_artifacts validate        # ID, liên kết, trường bắt buộc, trạng thái, clause, màn chưa thuộc batch
python3 -m qa_artifacts report          # sinh lại docs/_generated/qa/*.md
python3 -m qa_artifacts report --check  # kiểm bản sinh khớp nguồn
python3 -m qa_artifacts stats
python3 -m qa_artifacts parity-sync     # thêm/làm mới dòng của lexilize-parity từ ARP (giữ cột review)
python3 -m unittest discover -s tools/qa-artifacts/tests
```

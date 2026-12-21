---
name: wbs-update
description: >-
  Cập nhật kế hoạch (docs/plans/wbs.md, docs/implementation/wbs/) khi một WP xong hoặc đẩy tiến; quy tắc trạng thái VERIFIED_DONE/PARTIAL và kiểm tra sau khi sửa YAML.
---

# Kế hoạch

Có hai bản kế hoạch, mỗi bản một vai trò:

- [`docs/plans/wbs.md`](../../../docs/plans/wbs.md): kế hoạch theo mốc (M0..M10, WP 0.x..10.x), thứ tự làm và trạng thái từng WP. Cập nhật khi một WP xong.
- [`docs/implementation/wbs/`](../../../docs/implementation/wbs/README.md): WBS YAML chia nhỏ theo capability. Đây là nguồn để biết task nào đã làm đến đâu. Mã `FEAT-`, `UC-`, `BR-`, `TC-` trong task là nhãn cố định từ bản phân tích nghiệp vụ trước đây (không còn trong repo), giữ nguyên.

Khi hoàn thành hoặc đẩy tiến một WP: cập nhật cả hai. Trong WBS YAML chỉ ghi `VERIFIED_DONE` khi mọi tiêu chí chấp nhận có code và test trong repo (kèm evidence `file` + `test`); phần làm dở là `PARTIAL` kèm `notes` nêu cái đã có và cái còn thiếu. SQL đóng gói trong `features/*/data/sql/` chưa được repository dùng thì chưa tính là xong. ID task cố định: không đánh số lại, không dùng lại; task bỏ khỏi kế hoạch ghi `DEFERRED` kèm `notes`.

Sau khi sửa YAML, kiểm các ID mà sổ màn hình và hồ sơ QA trích:

```bash
PYTHONPATH=tools/ui-inventory python3 -m ui_inventory validate
python3 -m unittest discover -s tools/qa-artifacts/tests
```

# Test baseline

**Chưa có baseline.** Baseline đầu tiên (QA-BASELINE-1) được đóng băng ở Phase 8, sau khi mọi batch được chủ dự án review và
Global Quality Audit xong.

Khi đóng băng, ghi: phiên bản baseline; git revision của tài liệu nguồn; danh sách requirement chưa giải quyết; coverage lúc
đóng băng (bản sinh `docs/_generated/qa/coverage.md` ở revision đó); danh sách test case sẵn sàng thực thi
(`design_status: BASELINED`).

Sau khi đóng băng, expected result chỉ đổi khi có nguồn requirement mới, kèm lý do, lịch sử thay đổi (bảng dưới) và phê duyệt
của chủ dự án; không bao giờ đổi theo hành vi runtime.

| Ngày | Baseline | Test case | Thay đổi | Nguồn mới | Người duyệt |
|---|---|---|---|---|---|

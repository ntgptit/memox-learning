# QA checkpoint (đọc đầu tiên khi tiếp tục)

Cập nhật: 2026-11-26. Revision tài liệu nguồn lúc làm: `0ef793d3`.

## Đang ở đâu

- **Phase:** 4 (pilot) xong phần agent; **dừng ở quality gate** chờ chủ dự án review phương pháp, template, WBS và chất lượng
  test case (`reports/pilot-report.md`).
- **Batch hiện tại:** QBATCH-01 (pilot) — `READY_FOR_REVIEW`. Gate mục 8 (owner review) chưa đạt nên chưa `COMPLETED`.
- **Không được làm tiếp** Phase 5 (rollout) trước khi pilot được duyệt.

## Đã xong

Phase 0, 1, 2 (chờ duyệt), Phase 3 cho QBATCH-01, pilot Phase 4. Danh sách sản phẩm: `README.md`.

## Bị chặn

| Việc | Lý do |
|---|---|
| QA-103 Use Case | Không có danh mục (QISS-002) |
| QA-900 thực thi | Không có môi trường/tài khoản/dữ liệu test (QISS-021); cần chủ dự án cho phép |
| 7 test case pilot | BLOCKED_BY_SPEC cả test: QTC-DECK-006 (QISS-022), 008 (QISS-009), 013 (QISS-013), 024 (QISS-007), 030 (QISS-010), 033 (QISS-011), 044 (QISS-028) |
| 3 bước trong test đang hoạt động | QTC-DECK-001 bước 6 (QISS-008), QTC-DECK-012 bước 5 (QISS-026), QTC-DECK-020 bước 5 (QISS-005) |

## Quyết định đã có

- **2026-11-26 (chủ dự án, bắt buộc):** SRS và các chế độ học (Học mới với 5 game, Ôn tập, Ôn sớm, Kiểm tra, Một game, Tự phát)
  phải theo Lexilize thật. Áp dụng: `methodology.md` §2a; ARP Lexilize (DOC-042, DOC-037) là nguồn A1 cho các chủ đề này; câu **S**
  của business-rules trong các chủ đề đó bị thay; danh sách lệch QISS-029 … QISS-038. QBATCH-04, 05, 07 thiết kế từ ARP.
- **2026-11-26 (làm rõ):** UI, cử chỉ, hiệu ứng được khác Lexilize; **nghiệp vụ học tập** thì không được sót, không được sai, và mọi
  chỗ sót/sai phải ghi lại. Áp dụng: `methodology.md` §2a (bảng `nature`), §2b (sổ `lexilize-parity/`, 360 dòng).
- **2026-11-26:** chủ dự án yêu cầu 2 agent Sonnet đối chiếu luật ARP (SRS + chế độ học) với code Java của Lexilize; kết quả ở
  `lexilize-parity/verification/` (đang chạy / xem `progress.md`).
- Các quyết định khác của chủ dự án cho QA: chưa có. (Định dạng YAML + validator, tiền tố ID `Q*`, vị trí `docs/qa/` là đề xuất của
  agent, nằm trong danh sách cần xác nhận ở `reports/pilot-report.md` §9.)

## Việc tiếp theo (khi chủ dự án duyệt)

1. Áp các sửa đổi chủ dự án yêu cầu cho template/phương pháp; chạy lại validator.
2. Chuyển QBATCH-01 `REVIEWED` → `COMPLETED` (chỉ khi chủ dự án nói đã duyệt).
3. Review sổ `lexilize-parity/` theo batch (177 luật chưa tài liệu MemoX nào nhắc = nghi sót; bản đọc `docs/_generated/qa/lexilize-parity.md`); luật ARP bị agent đánh CONTRADICTED/PARTIAL phải sửa ARP hoặc ghi chú trước khi dùng làm expected.
   Khi thiết kế QBATCH-04/05/07: đọc `apk/lexilize/analysis-rerun/dac-ta-nghiep-vu/` trước, rồi feature packet của từng game/chế độ; trích QREQ từ ARP (không chỉ từ business-rules).
4. Cập nhật requirement/test case theo các quyết định issue (QISS-005, 008, 009, 010, 011, 012, 013, 026, 028…): sửa `kind`
   của QREQ từ UNRESOLVED sang DOCUMENTED kèm nguồn mới, gỡ BLOCKED_BY_SPEC của test case tương ứng.
5. Bắt đầu QBATCH-08 (Auth) theo `wbs.md` Phase 5.

## Đọc gì khi tiếp tục

1. File này → `progress.md` → `wbs.md` → `batches/batches.yaml` (batch kế).
2. `methodology.md` (luật implementation-blind, nguồn được dùng, ID, gate).
3. Chạy `PYTHONPATH=tools/qa-artifacts python3 -m qa_artifacts validate` và `… report --check` trước khi sửa gì.
4. Tài liệu nguồn của batch kế (cột `sources` của module trong `inventory/modules.yaml`). **Không mở `apps/`, `supabase/`, test.**

## Phiên làm việc

Không mở subagent (CLAUDE.md). Mỗi batch làm tuần tự trong một phiên; nếu context sắp hết, ghi checkpoint trước.

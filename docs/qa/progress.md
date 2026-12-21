# QA progress

Cập nhật mỗi khi một batch hay một phase đổi trạng thái. Số liệu sống ở `docs/_generated/qa/coverage.md` (sinh từ YAML);
bảng này chỉ là nhật ký.

| Ngày | Phase / batch | Việc đã làm | Kiểm chứng | Trạng thái |
|---|---|---|---|---|
| 2026-11-26 | Phase 0 | research, methodology, 5 template, quy tắc ID, DoD | đọc lại; validator mã hoá enum và ID | READY_FOR_REVIEW |
| 2026-11-26 | Phase 1 | registry 41 tài liệu, 14 module, 14 hành trình, đối chiếu sổ màn hình ↔ task ↔ đối tượng | `python3 -m qa_artifacts validate` = 0 problem | DONE |
| 2026-11-26 | Phase 2 | master test plan, WBS, 18 batch (mọi màn trong phạm vi thuộc ≥ 1 batch, validator kiểm), ước lượng | validator | READY_FOR_REVIEW |
| 2026-11-26 | Phase 3 + 4 / QBATCH-01 | 42 QREQ, 14 QTS, 50 QTC (43 READY_FOR_REVIEW, 7 BLOCKED_BY_SPEC), 4 bộ test data, 28 issue | validator 0 problem; 14 test của tool qua; `report --check` up to date | READY_FOR_REVIEW — **dừng ở quality gate chờ chủ dự án** |
| 2026-11-26 | Quyết định chủ dự án | SRS + chế độ học theo Lexilize: methodology §2a, registry (DOC-037/042/043), 10 issue lệch QISS-029..038, QISS-010 giải một phần, pilot: QREQ-DECK-011.c tách thành QREQ-DECK-043 (Học mới lấy cả bộ con ẩn) + 044, QTC-DECK-026 viết lại | validator 0 problem; 14 test qua | DONE |
| 2026-11-26 | Làm rõ của chủ dự án | Phân loại nghiệp vụ / UI / cử chỉ / nền tảng (§2a); sổ đối chiếu 360 luật (`lexilize-parity/`, `parity-sync`); review 12 luật: 2 MATCH, 7 WRONG, 2 ASK, 1 ACCEPTED; 2 lỗi nghiệp vụ mới QISS-039 (học lại giữ tiến độ thẻ hộp 0), QISS-040 (ẩn/hiện bộ khởi động lại hạn ôn — S1); QTC-DECK-025 sửa theo BR-SRS-021; 2 agent Sonnet đối chiếu ARP ↔ Java | validator 0 problem; 19 test qua | DONE |
| 2026-11-26 | Đối chiếu ARP ↔ Java (2 agent Sonnet) | 360 luật: khớp 281, đúng một phần 6, không kiểm được bằng code 4, chưa kiểm 69, mâu thuẫn 0; 2 điểm kiểm tay lại (State.setResult, updateStatisticRecord); issue QISS-041 | validator 0 problem | DONE |
| 2026-11-26 | Kiểm lại 69 luật chưa kiểm (trong phiên Lead, chủ dự án yêu cầu) | 68 khớp code, 1 không kiểm được bằng code (BR-GSCR-010, androidx); tổng 360 luật: 349 khớp, 6 đúng một phần, 5 không kiểm được, 0 chưa kiểm, 0 mâu thuẫn; 2 lệch nghiệp vụ mới của StudyBloom: QISS-042 (chỉ tắt được Nhớ lại và Điền), QISS-043 (hết vòng chọn Dừng cũng xoá dấu vòng) | validator 0 problem; 19 test qua | DONE |

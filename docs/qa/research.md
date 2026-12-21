# Nghiên cứu phương pháp E2E (QA-000)

Ngày: 2026-11-26. Người làm: agent QA (phiên cloud). Mục đích: rút từ hai nguồn bên ngoài những gì áp được cho MemoX,
và ghi rõ chỗ nào quyết định khác nguồn.

## 1. Nguồn đã đọc và mức độ đọc

| Nguồn | Cách truy cập | Mức độ | Ghi chú trung thực |
|---|---|---|---|
| DeviQA, "How to build E2E test cases" — https://www.deviqa.com/blog/how-to-build-e2e-test-cases/ | WebFetch (2026-11-26) | Toàn bài, qua bản chuyển đổi markdown | Công cụ fetch trả **bản diễn giải có cấu trúc** từng mục (không trả nguyên văn vì bản quyền). Đã nhận đủ 8 mục + ví dụ test case "checkout with a discount code". Bài **không** có entry/exit criteria tường minh. |
| aqua cloud, "End-to-end testing template" — https://aqua-cloud.io/end-to-end-testing-template/ | WebFetch (2026-11-26) | Toàn bài, qua bản chuyển đổi markdown | Như trên: bản diễn giải đủ 12 thành phần và 15 mục template. Bài chỉ có **template test plan**; scenario, test case, defect, báo cáo thực thi là mục con trong plan. Một ngưỡng hiệu năng ở mục Exit criteria bị cắt trong nguồn. |

Không có blocker truy cập. Vì nhận qua bản diễn giải, không trích nguyên văn; mọi nội dung dưới đây là tóm tắt và quyết định
của dự án.

## 2. Tổng hợp theo chủ đề được yêu cầu

| Chủ đề | DeviQA | aqua cloud | Quyết định cho MemoX |
|---|---|---|---|
| Cấu trúc E2E Test Plan | 4 bước: Planning → Designing → Executing → Analyzing | 15 mục: Document control, Executive summary, Objectives, Scope, Environments, Approach, Focus areas, Design standards, Test data, Entry, Exit, Defect workflow, Tooling/CI, Reporting, Risks | `master-test-plan.md` dùng 15 mục của aqua làm khung, bỏ phần không có ở MemoX (Jira/Xray, SLA giờ, k6/ZAP) và thay bằng công cụ có sẵn của repo (YAML + validator, Playwright đang tắt). |
| Test Scenario | Hành trình người dùng thật, ưu tiên theo rủi ro, tần suất, tác động | "Core journeys" có business impact, failure cost, automation priority | Scenario = một mục tiêu nghiệp vụ, có Risk/Priority và traceability tới QREQ/SCR/OBJ/WBS (template §8 của yêu cầu). |
| Test Case | ID, title, module, priority, type, preconditions, test data, steps có điểm kiểm, expected, actual, pass/fail, postconditions, notes/edge risks; "stranger test" | Tên theo `Feature_Journey_Outcome`; độc lập, bắt đầu từ trạng thái biết trước, tự dọn | Giữ đủ trường của DeviQA + trường traceability của dự án. **Actual/Pass-Fail tách ra file thực thi** (yêu cầu §9), không nằm trong test case. Áp "stranger test" làm tiêu chí review: một QA không biết code chạy được. |
| Phạm vi | Chọn hành trình quan trọng, tránh test thứ vụn vặt (màu nút) | In-scope / out-of-scope xếp theo tác động, ghi known gaps | Phạm vi lấy từ inventory chính thức (`screens.yaml`, `objects.yaml`, WBS YAML), không chọn tay. Phần trang trí → visual checklist, không thành E2E riêng. |
| User journey | Mô phỏng luồng thật nhiều bước | Ví dụ checkout đi qua giỏ, thanh toán, email, lịch sử, tồn kho | `inventory/journeys.yaml`: hành trình xuyên module, kiểm cả tác động gián tiếp (màn khác, sau reload/đăng nhập lại). |
| Risk-based testing | Ưu tiên theo risk × impact × frequency | P0 full E2E, P1 happy path tự động, rủi ro thấp kiểm tay | Risk = Impact (mất dữ liệu / sai SRS / lộ dữ liệu = cao) × Likelihood (logic nhiều nhánh, đồng bộ offline). Priority P0..P3 suy từ risk, ghi trong scenario. |
| Test data | Không hardcode giá trị động, dùng dữ liệu kiểm soát, cô lập test | Seed bằng script/API, cleanup teardown, dữ liệu tổng hợp, bảng tài khoản theo vai trò | Mỗi batch khai báo bộ dữ liệu `TD-*` (tài khoản theo vai trò, cây bộ thẻ, trạng thái hộp). Chưa có cơ chế seed **được tài liệu hoá** cho kiểm thử black-box → issue QISS-021. |
| Positive / negative / edge | Bắt buộc cả ba, tránh trùng | — | 16 category của yêu cầu §6; mỗi feature đánh COVERED / NOT_APPLICABLE / BLOCKED_BY_SPEC kèm lý do. |
| Preconditions / expected / postconditions | Preconditions chính xác, expected đầy đủ, postconditions được kiểm | Mỗi test bắt đầu từ trạng thái biết trước, dọn sau khi chạy | Expected phải PASS/FAIL được; cấm "hoạt động bình thường". Postconditions + Cleanup là trường bắt buộc. |
| Traceability | — | Exit criteria: mọi execution nối với requirement | Ma trận sinh từ YAML nguồn (`tools/qa-artifacts`), không sửa tay. |
| Entry / exit criteria | Không có | Entry: build đã deploy, smoke qua, tích hợp với tới, dữ liệu đã seed, flag đúng. Exit: P0 pass, không defect nặng mở, ngưỡng hiệu năng, bảo mật | Tách hai cấp: **thiết kế** (batch quality gate, `methodology.md` §7) và **thực thi** (`master-test-plan.md` §10–11). Không tự đặt ngưỡng hiệu năng khi tài liệu chưa có. |
| Defect management | Ghi log, screenshot, lỗi; theo dõi flaky | Trường bắt buộc, bảng severity, triage | Taxonomy 23 loại của yêu cầu §10, Severity S0–S4 độc lập Priority, Confidence SUSPECTED/CONFIRMED. Lỗi code đã xác nhận còn ghi thêm vào sổ lỗi của repo (`docs/defects/`, skill `defect-log`) ở Phase 10. |
| Execution reporting | Báo xu hướng, không chỉ pass/fail | Dashboard pass rate, reliability, mean time to diagnose | Báo cáo tách Design coverage và Execution coverage; BLOCKED/NOT_RUN hiện riêng (yêu cầu §19). |
| Manual vs automation | Manual: khám phá, tính năng mới, UX; tự động: hồi quy, chạy thường xuyên | Smoke trên PR, P0/P1 khi merge, nightly | Phase 11. Hiện e2e của repo đang **tắt** (chủ dự án 2026-11-17): mọi test case mặc định `automation_status: NOT_EVALUATED`; chỉ đánh `CANDIDATE` khi bước kiểm hoàn toàn quan sát được trên UI. |
| Ổn định / flaky | Chờ thông minh, ghi thời điểm + môi trường khi lỗi | Retry có backoff, không sleep cố định | Ghi vào hướng dẫn thực thi (Phase 9); chưa áp dụng vì chưa viết automation. |
| Selector | data-test attributes | test id hoặc ARIA role | **Không suy selector** (yêu cầu §9). Bước test mô tả theo nhãn/vai trò người dùng thấy, khớp quy ước e2e của repo (role và nhãn). |

## 3. Điểm MemoX khác nguồn (có chủ đích)

1. **Implementation-blind.** Hai nguồn coi expected result lấy từ "yêu cầu" nhưng không cấm nhìn code. Dự án cấm hẳn trong giai
   đoạn thiết kế; inventory sinh từ code (`objects.yaml` ghi "read from code") chỉ dùng để **liệt kê phạm vi**, không làm căn cứ
   expected (xem `methodology.md` §2).
2. **Local-first.** Dữ liệu ở SQLite trên máy và đồng bộ qua PowerSync, nên "dữ liệu sau reload / đăng nhập lại / máy thứ hai"
   là một trục kiểm riêng (PERSISTENCE, INTEGRATION), không chỉ kiểm database server.
3. **Không có Jira/Xray.** Mọi record là YAML trong repo, ID ổn định, validator kiểm liên kết — giống cách repo quản lý màn
   hình (`tools/ui-inventory`) và sổ lỗi (`tools/defect-log`).
4. **Không thêm ngưỡng.** aqua đưa ví dụ p95 < 800 ms; MemoX chưa có yêu cầu hiệu năng đã duyệt ngoài vài số đo lịch
   sử trong WBS → ghi Documentation Gap, không đặt ngưỡng.

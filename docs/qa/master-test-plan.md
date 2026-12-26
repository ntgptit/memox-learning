# Master Test Plan — MemoX (QA-200 … QA-205)

Khung 15 mục theo aqua cloud, đã chỉnh cho MemoX (`research.md` §2–3). Phiên bản 0.1, lập 2026-11-26 trên revision
`0ef793d3`. **Chờ chủ dự án duyệt** cùng pilot.

## 1. Document control

| Mục | Giá trị |
|---|---|
| Chủ tài liệu | Chủ dự án MemoX (duyệt); agent QA (soạn) |
| Nguồn đã dùng | `inventory/documents.yaml` (41 mục, cột `read` ghi mức đã đọc) |
| Liên quan | `methodology.md`, `wbs.md`, `progress.md`, `checkpoint.md`, `issues/issues.yaml` |
| Lịch sử | 0.1 (2026-11-26): bản đầu, pilot QBATCH-01 |

## 2. Executive summary

- Phạm vi: **148 màn trong phạm vi** (155 trong sổ; trừ 7 màn DEPRECATED/OUT_OF_SCOPE/N/A), **29 đối tượng nghiệp vụ** đang có
  (30 trong sổ, OBJ-PREMIUM chưa có), **871 state + 502 action** đã đăng ký, **713 task** WBS YAML (658 không DEFERRED),
  **14 hành trình**, chia thành **18 batch**.
- Ước lượng toàn dự án: **≈ 400 scenario, ≈ 1.320 test case** (§13), sai số ±30 %.
- Pilot (QBATCH-01, quản lý vòng đời bộ thẻ): 42 requirement, 14 scenario, 50 test case; 28 issue tài liệu/yêu cầu/task.
- Rủi ro lớn nhất: (1) **không có môi trường kiểm thử và cách dựng dữ liệu SRS** cho black-box (QISS-021, S1) — chặn Phase 9;
  (2) đặc tả nhiều chỗ chỉ có ở sổ state/action (A3) hoặc dẫn vào code (QISS-001, QISS-004); (3) màn ↔ task không nối
  (QISS-003); (4) quy tắc đồng bộ khi hai máy xung đột chưa có (QISS-028).
- Go/no-go cho mỗi giai đoạn: chủ dự án.

## 3. Mục tiêu chất lượng

| Trục | Mục tiêu | Nguồn |
|---|---|---|
| Chức năng | Mọi requirement DOCUMENTED/DERIVED của phạm vi có test case phủ đủ clause | methodology §6 |
| Toàn vẹn dữ liệu | Xoá/sao chép/chuyển/đặt lại chỉ đụng đúng phạm vi đã xác nhận; một transaction | business-rules §6b, §1.6 |
| Bảo mật | Không tài khoản nào thấy hay mở được dữ liệu của tài khoản khác | DERIVED (QISS-018) |
| Offline/đồng bộ | Thao tác offline có hiệu lực ngay, máy thứ hai nhận đúng trạng thái | wbs.md M1, M2 |
| Accessibility | WCAG 2.1 AA, sáng + tối; bàn phím làm được mọi việc | AGENTS.md, specs §7 |
| Giao diện | 360 px không cuộn ngang; desktop 1920 px (kiểm co 1440/1280) | CLAUDE.md, redesign-spec §5b |
| Hiệu năng | **Chưa có ngưỡng đã duyệt** → BLOCKED_BY_SPEC | QISS-023 |

## 4. Phạm vi

**Trong phạm vi:** mọi màn `lifecycle: EXISTING` và không `OUT_OF_SCOPE`/`N/A` trong `docs/screens/screens.yaml`
(SITE-CLIENT, SITE-ADMIN, SITE-PUBLIC); mọi đối tượng của chúng; hành trình ở `inventory/journeys.yaml`.

| Module | Batch | Rủi ro | Ghi chú |
|---|---|---|---|
| MOD-AUTH | QBATCH-08 | HIGH | |
| MOD-SHELL | QBATCH-09 | HIGH | đồng bộ, thông báo trạng thái, PWA |
| MOD-DECK | QBATCH-01 (pilot), QBATCH-02 | HIGH | |
| MOD-CARD | QBATCH-03 | HIGH | |
| MOD-STUDY | QBATCH-04, QBATCH-05 | HIGH | SRS, snapshot |
| MOD-PROGRESS | QBATCH-06 | MEDIUM | |
| MOD-SETTINGS | QBATCH-07 | MEDIUM | |
| MOD-CONTENT | QBATCH-10 | MEDIUM | không có task YAML (QISS-027) |
| MOD-EXAM | QBATCH-11a/b/c | HIGH | không có task YAML (QISS-027) |
| MOD-EDU | QBATCH-12 | HIGH | vai trò theo phạm vi |
| MOD-ADMIN | QBATCH-13 | HIGH | không có task YAML (QISS-027) |
| MOD-NTF | QBATCH-14 | MEDIUM | đối tượng ghi PLANNED nhưng màn có (QISS-017) |
| MOD-SUP | QBATCH-15 | MEDIUM | như trên |
| Xuyên module | QBATCH-16 | HIGH | hành trình QJ-001/005/007/010, charter |

**Ngoài phạm vi (có lý do):** SITE-DEV (labs, OUT_OF_SCOPE trong sổ), SITE-ORG (PLANNED, chưa có màn), SITE-NATIVE (biến thể
nền tảng của SITE-CLIENT — hành vi riêng của native kiểm như state của màn SITE-CLIENT khi tài liệu có), MOD-PREM (coin, Premium,
quảng cáo "chưa cài đặt" theo business-rules §6g/§6h; thiết kế test khi chủ dự án lên lịch), 3 màn DEPRECATED.

**Known gaps:** không có Use Case catalogue (QISS-002); 106/148 màn không có nguồn chức năng (QISS-004); NFR (QISS-023).

## 5. Hệ thống được kiểm và môi trường

| Môi trường | Mục đích | Trạng thái |
|---|---|---|
| Test backend riêng (Supabase + PowerSync không phải production) | Phase 9 | **Chưa có** (QISS-021) |
| Bản build web chạy được (Cloudflare Workers) | Phase 9 | Production trên Cloudflare Workers (`https://memoxlearning.com`, [`runbooks/cloudflare-setup.md`](../runbooks/cloudflare-setup.md)); Vercel đã tạm dừng từ 2026-12-26 |
| Tài khoản kiểm thử theo vai trò: learner ×3 (QA-A, QA-B, QA-J), teacher, principal, editor, admin, super_admin | Phase 9 | Chưa tạo |
| Thiết bị: Chromium desktop 1920×1080; điện thoại 360×800 (giả lập + 1 máy thật Android) | Phase 9 | Có Chromium + Playwright trong container |

## 6. Cách tiếp cận

- Black-box theo đặc tả; expected đóng băng ở baseline trước khi chạy (methodology §1).
- Tầng: E2E (hành trình), FUNCTIONAL (một màn), INTEGRATION (giữa module/thiết bị), VISUAL, ACCESSIBILITY, SECURITY. API chỉ khi
  có contract được tài liệu hoá (hiện chưa có → không lập test API).
- Risk-based: P0 = mất dữ liệu, lộ dữ liệu, sai SRS, chặn luồng chính; P1 = chức năng chính sai; P2 = phụ; P3 = hiếm, có cách khác.

## 7. Trọng tâm

Toàn vẹn cây bộ thẻ và phạm vi đếm (một số mọi nơi); vòng đời thẻ trong SRS (hộp, đến hạn, ẩn, loại, đặt lại); snapshot
học dở; đồng bộ offline, hai tab, hai máy; cách ly dữ liệu giữa tài khoản và vai trò theo phạm vi (lớp, trung tâm); chấm thi
trên máy và điều kiện hiện đáp án; vòng đời xuất bản (bộ mẫu, đề); quyền admin và audit.

## 8. Chuẩn thiết kế test

Template ở `templates/`; tên test case `<Feature> — <hành động> — <kết quả>`; bước theo nhãn/vai trò người dùng thấy, không
selector; mỗi test bắt đầu từ bộ dữ liệu `TD-*` biết trước và tự dọn; tiêu chí "stranger test".

## 9. Dữ liệu kiểm thử

- Bộ dữ liệu khai báo theo module ở `test-data/<mod>.yaml` (pilot: `TD-DECK-01..04`), ghi cách dựng bằng UI.
- Trạng thái chỉ đạt được theo thời gian (thẻ đến hạn, hộp 100) cần công cụ dựng dữ liệu được chủ dự án duyệt — **chưa có**
  (QISS-021). Không dùng hook e2e của bản build (là một phần implementation, AGENTS.md "E2E có đăng nhập").
- Không dùng dữ liệu production; chỉ dữ liệu tổng hợp, không thông tin cá nhân thật.

## 10. Entry criteria

| Giai đoạn | Điều kiện vào |
|---|---|
| Thiết kế batch (Phase 5) | Pilot được chủ dự án duyệt; batch phụ thuộc đã `REVIEWED`; issue chặn của batch đã có câu trả lời hoặc được ghi BLOCKED |
| Baseline (Phase 8) | Mọi batch `REVIEWED`; Global audit (Phase 7) xong; validator sạch |
| Thực thi (Phase 9) | Baseline đã đóng băng; chủ dự án cho phép; môi trường + tài khoản + dữ liệu sẵn sàng (QISS-021 đã giải); bản build ghi commit |

## 11. Exit criteria

| Giai đoạn | Điều kiện ra |
|---|---|
| Thiết kế | DoD 13 điểm của đề bài (methodology §7) |
| Thực thi một vòng | 100 % test case P0 đã chạy; không defect S0/S1 mở mà không có quyết định của chủ dự án; mọi FAIL đã phân loại; BLOCKED có lý do |
| Nghiệm thu | Chủ dự án duyệt báo cáo thực thi; retest + regression của defect đã sửa đã chạy. Ngưỡng pass rate: **chờ chủ dự án đặt** |

## 12. Quy trình defect

Template `templates/defect-template.md`, taxonomy và severity ở `methodology.md` §5. Issue tài liệu/yêu cầu (QISS) và defect
sản phẩm (QDEF) cùng sổ `issues/issues.yaml`. Defect code đã CONFIRMED còn ghi vào sổ lỗi của repo (`docs/defects/`) ở Phase 10.
Triage: chủ dự án quyết các issue `owner_decision_needed: true`. QA không sửa code, tài liệu nghiệp vụ hay trạng thái task.

## 13. Công cụ và ước lượng

- `tools/qa-artifacts` (validate, report, stats; test trong `tools/qa-artifacts/tests`). Bản sinh: `docs/_generated/qa/`.
- Thực thi: trình duyệt + Playwright (script ngắn, không phải bộ e2e của repo đang tắt), ảnh chụp, ghi mạng.

**Phương pháp ước lượng (QA-205):** với mỗi batch, `test_cases ≈ states + 0,8 × actions` của các màn trong batch (sổ
`screen-states.yaml`, `actions.yaml`), `scenarios ≈ 0,3 × test_cases`; QBATCH-16 tính riêng (4 hành trình × ~9 + 9 charter).
Hiệu chỉnh trên pilot: công thức cho 47 test case trên 4 màn chính, thực tế 50 (+6 %), 14 scenario (công thức 14). Pilot cũng
phủ phần quản lý của 3 màn dùng chung với QBATCH-02, nên hệ số giữ 1,0 và báo sai số ±30 %: batch có nhiều luật không gắn
state (SRS, chấm thi) sẽ cao hơn, batch quản trị nhiều state chung (loading, error) sẽ thấp hơn.

| Batch | Màn | States | Actions | Ước TC | Ước scenario |
|---|---|---|---|---|---|
| Tổng 17 batch theo màn | 148 | 871 | 502 | 1.272 | 382 |
| QBATCH-16 | — | — | — | 45 | 15 |
| **Tổng** | | | | **≈ 1.317** | **≈ 397** |

Chi tiết từng batch: `docs/_generated/qa/coverage.md` mục Batches.

## 14. Báo cáo và chỉ số

Theo §19 của đề bài, sinh tự động ở `docs/_generated/qa/coverage.md`: mẫu số là toàn inventory; Design coverage và Execution
coverage tách riêng; BLOCKED, NOT_RUN hiện riêng; không công bố 100 % khi inventory chưa được chủ dự án xác nhận.

## 15. Rủi ro và giảm thiểu

| Rủi ro | Khả năng | Tác động | Giảm thiểu |
|---|---|---|---|
| Không có môi trường/dữ liệu test (QISS-021) | Cao | Chặn Phase 9 | Chủ dự án cấp backend test + quyết công cụ seed |
| Expected dựa vào sổ state/action (A3) sai vì sổ ghi theo code | Trung bình | Hợp thức hoá bug | Ghi nguồn A3 rõ trong requirement; chủ dự án duyệt pilot |
| Tài liệu đổi sau baseline | Cao (repo đổi hằng ngày) | Expected lệch | Baseline ghi revision; đổi expected phải có nguồn mới + phê duyệt |
| Khối lượng lớn vượt một phiên | Chắc chắn | Mất mạch | `checkpoint.md`, `progress.md`, validator |
| Batch quá lớn (11b, 12, 10 > 110 TC) | Trung bình | Khó review | Chia sub-batch khi bắt đầu (cập nhật `batches.yaml`) |
| Task YAML mô tả UI của Lexilize (QISS-016) | Cao | Task coverage vô nghĩa | Chỉ dùng task để truy vết; không lấy AC của task cũ |

# WBS: tạo đề từ template và soạn nhóm câu theo từng bước

Lập ngày 2026-11-23 từ biên bản [2026-11-23-exam-creation-from-templates.md](2026-11-23-exam-creation-from-templates.md) (§ trong cột "Nguồn" trỏ về file đó) và từ những gì đã có trên nhánh `ccr-4e6dea6d-902aoe`. Cập nhật cột Status khi làm; không đánh `DONE` khi chưa có bằng chứng.

**Status:** `DONE` đã làm và có kiểm chứng ghi ở cột cuối · `PARTIAL` làm dở hoặc chưa kiểm hết · `TODO` chưa làm, làm được ngay · `NEED-OWNER` chờ chủ dự án quyết hoặc chọn phương án · `DEFERRED` chủ dự án đã hoãn.

## A. Dữ liệu và server

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| A1 | Bảng `exam_types` (topik, jlpt, toeic, ielts, hsk), `exam_formats` thêm `type_id`, `level_code`, `level_name`; chỉ TOPIK bật | §11, §12 (Q1, Q2) | — | DONE | Migration `20261123100000..` áp lên project thật (§15); `pnpm test:db` xanh. Cột mới không đồng bộ PowerSync |
| A2 | Bảng template nhóm `exam_blueprint_groups` (nhãn, câu đầu, số câu, ※ khoá, cờ, CHECK) | §8, §12 | A1 | DONE | Như A1 |
| A3 | Seed TOPIK II Đọc 19 nhóm | §10.3 | A2 | DONE | Migration tự kiểm dải liền và tổng 50 câu; đã áp (§15) |
| A4 | Seed TOPIK II Nghe 20 nhóm | §13 | A2 | DONE | Chủ dự án duyệt từng nhóm; đã áp (§15) |
| A5 | Mã đề tự sinh; `fc_exams_create_exam` nhận `p_code` rỗng | Q5 | — | DONE | Chữ ký không đổi; đã áp |
| A6 | `fc_exams_list_template_frames`: danh sách kỳ thi / cấp / hình thức / kỹ năng cho dropdown | §14 | A1–A4 | DONE | Kiểm cục bộ (`pnpm test:db`); chưa gọi trên DB thật (cần phiên đăng nhập) |
| A7 | `fc_exams_apply_group_templates`: sinh nhóm và câu trống từ template; chạy hai lần không đổi | §14 (Q11) | A2, A3 | DONE | `exam-template-groups.test.sql`; đã áp |
| A8 | `question_groups.template_group_id` và khoá cấu trúc (※, kiểu lựa chọn, số cột, số câu cố định; không thêm / xoá / đổi chỗ nhóm) | §14 (Q12) | A7 | DONE | Như A7 |
| A9 | `fc_exams_get_authoring` trả cờ `template` của từng nhóm | §14 | A8 | DONE | Migration `20261123101700`, đã áp lên DB thật; test `exam-template-groups.test.sql` |
| A10 | Kiểm ở server: đủ trường bắt buộc của một câu mới được coi là hoàn tất (nội dung, 4 lựa chọn, đáp án) | Q23 | A8 | DONE | Hướng "khi xuất bản" (chủ dự án chọn): `fc_exams_check_exam` báo `prompt_missing`, `question_image_missing`, `passage_missing`; migration `20261123101800`, test `exam-template-groups.test.sql`, đã áp DB thật; giao diện hiện trong danh sách kiểm tra của đề |
| A11 | RPC quản lý template cho admin: sửa ※ / nhãn tại chỗ; đổi cờ, số câu, dải câu thì lưu thành template mới (tên khác bắt buộc), ngừng bản cũ cho đề mới; kiểm dải liền và tổng = `question_count` của blueprint; chỉ admin | §9.6, §9.7, §11 (Q19b, Q26, Q27) | A2 | DONE | Migration `20261123101900..102500`: danh sách quản lý, sửa ※/nhãn tại chỗ (nhóm chưa soạn của đề nháp đổi theo), lưu cấu trúc mới thành template mới tên khác, kiểm dải câu khi áp; test SQL xanh; đã áp DB thật |
| A12 | Đề cũ giữ nguyên, không liên kết template | Q10 | — | DONE | 10 đề hiện có không đổi (§15) |

## B. Luồng soạn nhóm theo từng bước (SCR-A-QUESTION-GROUP)

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| B1 | Domain `group-flow`: bước, trường còn thiếu, tóm tắt, dựng bản xem trước | Q17, Q20, Q23 | A9 | DONE | `group-flow.test.ts` (10 test xanh) |
| B2 | Hook lưu nháp từng bước, mở bước kế khi bước trước đủ và đã lưu; mở lại đúng bước chưa đủ | Q21 | B1 | DONE | `use-group-flow.ts`; typecheck, lint xanh |
| B3 | Mobile M1: popup toàn màn hình, một lối thoát (X), mọi cách thoát hỏi xác nhận, chạm ngoài / vuốt không đóng | Q22 | B2 | DONE | `group-flow-frame.tsx`; test xác nhận thoát (`group-flow-view.test.tsx`) |
| B4 | Desktop D1: popup lớn, chip bước, form trái, xem trước phải | Q22 (desktop để sau) | B2 | DONE | Chủ dự án chọn D1 cùng M1 |
| B5 | Xem trước như người học (QuestionView): hai phạm vi, hiện đáp án | Q21, Q24 | B2 | DONE | Truyền renderer qua `QuestionPreviewContext` (app → admin); site giáo viên ẩn xem trước |
| B6 | Dòng nhóm từ template trong danh sách đề (số câu, tiến độ, nút Soạn nhóm, nút bút mở hộp thoại nhóm cũ) | Q12 | B2 | DONE | `template-group-row.tsx` |
| B7 | Đăng ký sổ màn hình (state, action) | AGENTS.md | B3 | DONE | `ST-A-QUESTION-GROUP-FLOW-*`, `ACT-A-QUESTION-GROUP-FLOW-*`; `registry --check` khớp, không thêm lỗi `validate` |
| B8 | Kiểm trên trình duyệt với đề thật: 360 px, Full HD, co 1440 / 1280, axe sáng và tối, ảnh chụp | verification.md | B3, B4 | DONE | `real/verification.md`: 30 ca khung × nhóm × sáng/tối, axe sạch, tương tác gating/khoá/Esc xác nhận; chưa kiểm lưu thật qua RPC (cần phiên đăng nhập) |
| B9 | Nhóm Nghe: trường lời thoại (không bắt buộc), mốc bắt đầu âm thanh, ghép tệp theo nhóm trong luồng | §11 (Q4) | B2, C5 | DONE | Bước "Âm thanh" đầu luồng cho nhóm có lời thoại: tệp theo nhóm (`per_group`) hoặc mốc bắt đầu (`single`), lời thoại không bắt buộc; `group-flow.test.ts`; lab `group-flow` preset listen-1-3 |
| B10 | Dọn dẹp lab vòng thiết kế 1 (`question-group-*.tsx`) đang làm đỏ `ui-guard` và `design-token-guard` | — | — | DONE | Đã xóa lab vòng 1; `ui-guard` và `design-token-guard` xanh |

## C. Màn tạo đề (SCR-A-NEW-EXAM)

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| C1 | Chạy đủ quy trình thiết kế: Discovery, Brief, tra nguồn, 6 concept (3 mobile + 3 desktop), cổng chất lượng; chủ dự án chọn | CLAUDE.md "Quy tắc thiết kế" | A6 | DONE | Chủ dự án chấp nhận đề xuất M2 + D1 (2026-11-23); `explorations/new-exam-templates/DECISION.md` |
| C2 | Dropdown phân tầng kỳ thi → cấp → hình thức → kỹ năng (từ `fc_exams_list_template_frames`), bỏ hai `SegmentField` cũ | §1, §14 | C1 | DONE | `NewExamFlow`: cấp độ và kỹ năng từ `fc_exams_list_template_frames`, bước một giá trị tự ẩn; `exams.test.tsx`, `exam-templates.test.ts` |
| C3 | Bỏ ô mã; mã hiển thị ở màn thông tin, chỉ admin sửa | Q5 | C1 | DONE | Không còn ô mã trong luồng tạo; server sinh mã (`p_code` rỗng); mã vẫn hiện và sửa ở `ExamInfoDialog` (admin) |
| C4 | Ba lối thoát: hủy (có xác nhận), tạo đề trống, tạo đề rồi vào soạn nhóm | §1 | C1 | DONE | Ba lối ra: Hủy (hỏi khi đã nhập), Tạo đề trống, Tạo đề và soạn nhóm (`?write=true` mở nhóm đầu tiên cần soạn); `exams.test.tsx` |
| C5 | Bước âm thanh cuối cho đề Nghe: một tệp thì `single`, nhiều tệp thì thêm bước ghép tệp theo nhóm; bỏ qua được | §11 (Q4, Q31) | C1, B9 | DONE | Một tệp → `single` gắn vào đề; nhiều tệp → `per_group` + ghép nhóm; bỏ qua được; `exams.test.tsx`; tải tệp thật chưa kiểm |
| C6 | Đăng ký sổ màn hình cho các state mới (dropdown rỗng, đang tải template) | AGENTS.md | C1 | DONE | Đăng ký `ST-A-NEW-EXAM-FLOW-*` (7 state) và `ACT-A-NEW-EXAM-FLOW-*` (5 action); `registry --check` khớp |

## D. Màn quản lý template của admin

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| D1 | Quy trình thiết kế đủ (như C1) cho màn mới của site quản trị | §9.5, §9.7 | — | DONE | Chủ dự án chấp nhận đề xuất M1 + D1; `explorations/group-templates/DECISION.md` |
| D2 | Danh sách template theo kỳ thi / cấp / kỹ năng; xem nhóm, ※, cờ, số câu, dải | Q16, Q19b | A11, D1 | DONE | Route `/admin/exams/templates`, danh sách, thanh hình dạng, chọn khung; `group-templates-view.test.tsx`; liên kết ở danh sách đề chỉ admin thấy |
| D3 | Sửa ※ và nhãn tại chỗ; đổi cờ, số câu, dải câu thì "Lưu thành template mới" (tên khác); chỉ admin | Q19b, Q26, Q27 | A11 | DONE | Sửa nhãn/※ tại chỗ; đổi cấu trúc thì "Lưu thành template mới" có xác nhận và tên khác; gọi `fc_exams_update_group_template_text`, `fc_exams_save_group_template_as_new`; `group-templates-view.test.tsx` |
| D4 | Đăng ký sổ màn hình (screen, state, action) | AGENTS.md | D1 | DONE | Đăng ký `SCR-A-GROUP-TEMPLATES`, 9 state, 9 action, 4 mapping; `registry --check` khớp |

## E. Kiểm chứng, tài liệu, hoãn

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| E1 | `CLAUDE.md`: vùng chạm 44 px chỉ ở danh sách đóng của `touch-targets.md` | phiên này | — | DONE | Đã commit và push |
| E2 | Gate một lần trước merge: `pnpm gate` (e2e đang tắt), `pnpm test:db` khi đổi SQL | CLAUDE.md "Harness" | B8, B10 | DONE | `pnpm gate` một lần trên commit cuối: typecheck, lint, unit theo diff, build qua (e2e đang tắt); `pnpm test:db` ok. Gate bắt được `rpc-names.test` thiếu 7 routine mới trong `rpc-signatures.json`: đã thêm (312 → 319) |
| E3 | Cập nhật kế hoạch chung: WP **9.11** thêm vào `docs/plans/wbs.md` (mở rộng 9.10, TPK-AUT-01..04). WBS YAML ARP (`docs/implementation/wbs/`) không có task cho phần này: các task soạn đề trong `education.yaml` đã `DEFERRED` kèm ghi chú "thay bởi soạn đề trong đề" (9.10), và ARP là đặc tả Lexilize nên không thêm task | AGENTS.md | — | DONE | Tự điều tra 2026-11-23; cập nhật lại 9.11 khi các hạng mục A10, A11, B8, C, D xong |
| E4 | Giáo viên dùng cùng template và luồng (site giáo viên có renderer xem trước) | Q9 | B8, C2 | DEFERRED | Làm sau khi phát triển xong màn hình |
| E5 | Template TOPIK I Đọc và các đề Đọc / kỳ thi khác (JLPT, TOEIC, IELTS, HSK) | Q2, Q30 | A11 | DEFERRED | Chờ số liệu chính thức |
| E6 | Kỹ năng Nói, Viết | Q6 | — | DEFERRED | Chưa hỗ trợ |
| E7 | Thi máy tính | Q7 | — | DEFERRED | Giữ tắt tới khi có số liệu thi máy |

## F. Ghép ảnh hàng loạt (chủ dự án, 2026-11-23: "đề đọc cũng ghép ảnh sau như đề nghe"; làm cả hai đường: chọn ngay và ghép sau)

| ID | Hạng mục | Nguồn | Phụ thuộc | Status | Bằng chứng / ghi chú |
|---|---|---|---|---|---|
| F1 | Chọn ảnh ngay ở từng bước soạn (ảnh câu, ảnh lựa chọn) | phiên này | B2 | DONE | Có sẵn trong luồng soạn nhóm (`group-flow-fields.tsx`) |
| F2 | Logic ghép theo số trong tên tệp (`5.png` = Câu 5, `1-2.png` = Câu 1 lựa chọn 2), thêm/bỏ ảnh, gom theo câu | phiên này | — | DONE | `domain/image-match.ts`, `image-match.test.ts` (11 test) |
| F3 | Quy trình thiết kế: Discovery, Brief, nguồn Lucian, 6 hướng, dựng lại 3 hướng mobile khi vòng 1 bị chê, QUALITY, QA; chủ dự án chọn M3 + D1 | CLAUDE.md | F2 | DONE | `explorations/image-match/` |
| F4 | Màn "Ghép ảnh" thật: tải nhiều ảnh, ghép tự động, sửa tay (Select / sheet chọn bằng ảnh), thay ảnh đang có, áp từng câu một | F3 | F2 | DONE | `image-match-view.tsx`, `use-image-match.ts`, `image-match-screen.tsx`; `exams.test.tsx`; lab `exams-built?screen=images`, axe sạch |
| F5 | Lối vào: menu "Quản lý đề" → "Ghép ảnh", chỉ khi đề nháp có ô cần ảnh | F4 | — | DONE | `exam-screen.tsx`; test có và không có ô cần ảnh |
| F6 | Đăng ký sổ: `SCR-A-IMAGE-MATCH`, 7 state, 5 action, 4 mapping | AGENTS.md | F4 | DONE | `registry --check` khớp |
| F9 | Gộp ghép ảnh và ghép audio thành module "Ghép media", giao diện theo kỹ năng (đề Đọc: ảnh; đề Nghe: tab Âm thanh rồi Ảnh); công tắc kiểu audio (một tệp / mỗi nhóm một tệp); tên audio theo số câu đầu của nhóm; bước Âm thanh của Tạo đề giữ và dùng chung logic | chủ dự án 2026-11-24 | F4, C5 | DONE | `media-match-view.tsx`, `audio-match-body.tsx`, `media-match-screen.tsx`, `audio-match.ts`; `exams.test.tsx`, `audio-match.test.ts`, `exam-templates.test.ts`; lab `exams-built?screen=images&kind=...`, axe sạch |
| F10 | Kiểu audio thứ ba "từng câu" (cả đề / từng nhóm / từng câu): server (`per_question`, audio trên câu, kiểm `question_audio_missing`), người học phát audio của câu, Ghép media có công tắc ba nút, luồng soạn nhóm có ô audio từng câu | chủ dự án 2026-11-24 | F9 | DONE | Migration `20261123102600..103000` đã áp; `exam-template-groups.test.sql`, `exam-model.test.ts`, `exams.test.tsx`, `group-flow.test.ts`; lab `...kind=listening`, axe sạch; chưa phát thử trên thiết bị thật |
| F7 | Ghép ảnh bài đọc (`has_passage_image`) | DISCOVERY | — | DEFERRED | Chưa nhóm nào của TOPIK II bật cờ |
| F8 | Kiểm với tải ảnh và audio thật qua function media và áp lên server thật (kể cả đổi `audio_mode` bằng `updateExam`) | verification.md | F4 | TODO | Chưa kiểm: cần phiên đăng nhập và R2 |

## Thứ tự đề xuất

Đã làm theo thứ tự: B8/B10 → A10/A11 → C → B9 → D → E2. Còn lại chỉ là các mục hoãn (E4–E7) và việc kiểm với server thật (xem Ghi chú).

## Ghi chú còn mở

- Chưa kiểm với server thật qua giao diện: tải tệp âm thanh, tạo đề, sửa template (đã kiểm bằng unit test, SQL test và lab với dữ liệu giả).
- Chủ dự án chưa duyệt UX gate của `SCR-A-NEW-EXAM` và `SCR-A-GROUP-TEMPLATES` (`ux_gate.status: IN_REVIEW`).

## Tóm tắt trạng thái

| Status | Số hạng mục |
|---|---|
| DONE | 43 |
| PARTIAL | 0 |
| TODO | 1 |
| NEED-OWNER | 0 |
| DEFERRED | 5 |

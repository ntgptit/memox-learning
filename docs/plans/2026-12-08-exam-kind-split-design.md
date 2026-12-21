# Tách Đề thi và Đề luyện tập — đặc tả thiết kế

> Trạng thái: **đã duyệt** (chủ dự án, 2026-12-08). Yêu cầu của chủ dự án: "Phân tách rõ việc đề thi, nếu đề đăng lên là đề luyện tập thì mới là luyện tập, còn đề thi là đề thi, không được tồn tại 2 trạng thái này cho cùng 1 đề."

## 1. Hiện tại

Một đề đã xuất bản cho làm cả hai chế độ: người học chọn **Thi thử** (`mock`, có giờ, chấm điểm, cấp) hoặc **Luyện tập** (`practice`, từng phần, kiểm từng câu) trên cùng trang đề (TPK-CLI-10, TPK-PRC-01). Chế độ chỉ nằm trên lượt làm (`exam_attempts.mode`), bài giao của lớp (`class_assignments.mode`) và lượt thử của admin/giáo viên (`fc_exams_start_trial(p_mode)`). Đề (`exams`) không có loại.

## 2. Quyết định của chủ dự án (2026-12-08)

| # | Câu hỏi | Chốt |
|---|---|---|
| Q1 | Chọn loại đề lúc nào | Lúc tạo đề; đổi được khi đề **chưa xuất bản lần nào**; khoá sau lần xuất bản đầu |
| Q2 | Đề đang có | Tất cả thành **Đề thi** |
| Q3 | Lượt đã có, sai loại | Giữ làm lịch sử; lượt dở làm tiếp hoặc bỏ được; không mở lượt mới sai loại |
| Q4 | Người học thấy thế nào | Hai mục riêng: **Đề thi** và **Đề luyện tập**; trang đề chỉ có một hành động |
| Q5 | Bài giao cũ của lớp có chế độ khác loại đề | Vẫn làm được tới khi bài giao đóng (mở lượt mới theo chế độ của bài giao); chỉ bài giao **mới** phải khớp loại đề |

## 3. Luật nghiệp vụ mới (thay một phần TPK-CLI-10, TPK-PRC-01)

- **TPK-KIND-01.** Mỗi đề có đúng một loại: `test` (Đề thi) hoặc `practice` (Đề luyện tập). Không có đề hai loại.
- **TPK-KIND-02.** Đề thi chỉ mở lượt `mock` (cả đề hoặc một phần, như TPK-CLI-10 hiện nay). Đề luyện tập chỉ mở lượt `practice` (từng phần, kiểm từng câu, như TPK-PRC-01).
- **TPK-KIND-03.** Loại đề chọn khi tạo; sửa được tới khi đề xuất bản lần đầu; sau đó khoá, kể cả khi gỡ xuất bản rồi xuất bản lại.
- **TPK-KIND-04.** Bài giao của lớp và lượt thử của admin/giáo viên theo loại đề: không còn chọn chế độ.
- **TPK-KIND-05.** Lượt đã có trước thay đổi giữ nguyên trong lịch sử, kết quả, báo cáo. Lượt dở sai loại vẫn làm tiếp hoặc bỏ được; không mở lượt mới sai loại.
- Điểm cao nhất, biểu đồ tiến bộ, cấp ước tính vẫn chỉ tính lượt `mock` cả đề (không đổi), nên Đề luyện tập không bao giờ có cấp.

## 4. Dữ liệu (Supabase)

Một migration (`<ts>_add_exam_kind.sql`):

1. `alter table public.exams add column kind text not null default 'test' check (kind in ('test','practice'))`. Default `test` làm luôn Q2 (mọi đề cũ là Đề thi).
2. `fc_exams_create_exam(…, p_kind)`: nhận loại; `fc_exams_update_exam(…, p_kind)`: đổi loại chỉ khi đề chưa có phiên bản nào (`exam_versions` không trial), lỗi `23514` nếu đã có.
3. `fc_exams_build_snapshot_base`: `$.exam` thêm `kind`. Phiên bản cũ không có khoá này; client và server đọc thiếu = `test` (đúng Q2, và loại đã khoá nên snapshot luôn khớp `exams.kind`).
4. Chặn sai loại ở server (lượt **mới** mới bị chặn, Q3):
   - `fc_exams_save_attempt` (đường tải lên của người học): nhánh chưa có lượt kiểm `mode` khớp loại đề, sai thì `23514`; trừ lượt gắn bài giao mà `mode` của lượt bằng `mode` của bài giao (Q5).
   - `fc_exams_start_attempt`, `fc_exams_start_trial`: như trên.
   - `fc_classes_create_class_assignment`: `p_mode` phải khớp loại đề (giữ chữ ký để không vỡ client cũ; client mới truyền theo loại).
5. Các hàm danh sách/đọc trả thêm `kind`: `fc_exams_list_published_exams`, `fc_exams_list_exams_page` (admin), `fc_exams_get_authoring`, `fc_exams_get_overview`.
6. Test SQL ở `supabase/tests/sql/` (`pnpm test:db`): tạo đề hai loại; đổi loại trước/sau xuất bản; lượt mới sai loại bị chặn ở cả ba đường; lượt dở cũ sai loại vẫn lưu và nộp được; phiên bản cũ không có `kind` đọc là `test`.

**PowerSync:** không đổi `sync-config.yaml` (loại đi xuống trong `snapshot -> '$.exam'` đã đồng bộ). Không cần chủ dự án triển khai lại sync config.

## 5. Client

**Người học (`features/exams`):**
- `domain`: `ExamKind = 'test' | 'practice'`, đọc từ `exam.kind` của phiên bản (thiếu = `test`); một hàm `modeOfKind(kind)`.
- Hub và danh sách: tách hai mục **Đề thi** / **Đề luyện tập** (tab theo kiểu tab đang dùng ở hub, giữ `?tab=` trên URL); số đếm mỗi mục; trạng thái rỗng riêng.
- Trang đề: chỉ hành động của loại đề. Đề thi: "Thi thử cả đề" và "Thi phần …" (như hiện tại, bỏ "Luyện tập phần …"). Đề luyện tập: "Luyện tập phần …", không đồng hồ đếm ngược, không cấp, không ô điểm cao nhất.
- Lượt dở sai loại (Q3): vẫn hiện ở "Làm tiếp" và lịch sử, mở được, bỏ được.
- Trang chủ (`home-plan`), thẻ "Việc tiếp theo": không đổi logic, chỉ đọc theo lượt.

**Quản trị/giáo viên (`features/exam-authoring`):**
- Hộp thoại tạo đề: trường bắt buộc "Loại đề" (Đề thi / Đề luyện tập), mặc định không chọn sẵn để tránh tạo nhầm.
- Trang sửa đề: hiện loại; đổi được khi chưa xuất bản lần nào, sau đó hiện chỉ đọc kèm lý do.
- Danh sách đề admin: cột/nhãn loại, lọc theo loại.
- Thử đề: chỉ chế độ theo loại.

**Lớp (`features/classes`):** bước giao đề bỏ nút chọn chế độ; chế độ lấy theo loại đề, hiện thành nhãn. Danh sách đề để giao hiện nhãn loại.

**i18n:** các chuỗi mới vào `exams.ts`, `admin-content.ts`, `classes.ts` (vi + en). Không viết số câu, thời lượng, điểm vào chuỗi.

## 6. Tài liệu và sổ

- `docs/product/features/topik-exam-domain.md` (§4.4c), `topik-exam-client.md` (TPK-CLI-10, §4, bảng §8), `business-rules.md` nếu có mục thi: ghi TPK-KIND-01..05.
- Sổ màn hình: state/hành động mới hoặc đổi (tab hub, hành động trang đề, trường loại đề ở hộp tạo đề, bước giao đề); hành động cũ "chọn chế độ" ghi `lifecycle: DEPRECATED`.
- WBS: thêm/đẩy WP tương ứng qua `wbs-update`.

## 7. Kế hoạch thực thi (theo thứ tự, mỗi bước một commit)

1. Docs nghiệp vụ (TPK-KIND-*) + sổ màn hình.
2. Migration + routine + test SQL; `pnpm test:db`.
3. Domain/data client (kind trong payload Zod, local rows, backend chặn lượt sai loại trên máy) + unit test.
4. UI người học (hub, danh sách, trang đề) + test component; chụp 360/1920 sáng/tối.
5. UI admin (tạo/sửa đề, danh sách, thử đề) + UI lớp (giao đề) + test.
6. `pnpm gate` (vùng web + db), PR.

## 8. Rủi ro

- **Client cũ trên máy người học** (chưa cập nhật) vẫn có nút Luyện tập trên Đề thi: lượt mới sai loại bị `fc_exams_save_attempt` từ chối khi tải lên, lượt nằm lại trên máy. Chấp nhận: PWA tự cập nhật; app native cập nhật qua bản phát hành.
- **Đề đang được giao ở lớp với chế độ `practice`** trên một đề sẽ thành Đề thi: bài giao giữ nguyên và vẫn mở lượt mới theo chế độ của nó (Q5); chặn sai loại ở `fc_exams_save_attempt` bỏ qua lượt gắn `assignment_id` của bài giao tạo trước thay đổi (bài giao có `mode` khác loại đề).
- Đổi chữ ký RPC (`create_exam`, `update_exam`): cập nhật `rpc-names.ts` và `routine-mapping.csv` nếu tên đổi (dự kiến giữ tên, thêm tham số có default).

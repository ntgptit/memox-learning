# Sửa khối Readiness của Exam Hub — thiết kế

Ngày: 2026-12-18. Chủ dự án chốt phương án A (chọn format mục tiêu trong dialog, Hub hiện mục tiêu lưu gần nhất).

## Vì sao

Review luyện thi (2026-12-18) và phản biện đã kiểm trên commit `72547dbe` chỉ ra khối "Mục tiêu & độ sẵn sàng" trên `/exams` có thể báo sai năng lực:

| Lỗi | Hiện trạng | Đúng |
|---|---|---|
| BUG-01 | `exam-hub-screen.tsx` lấy `myBest` của từng đề, gán `submittedAt = now` | 3 lượt thi thử cả đề gần nhất theo `submittedAt` thật (`readiness.ts`, `RECENT_ATTEMPTS`) |
| BUG-02 | Ngưỡng cấp = `maxScore × level ÷ levelMax` | Ngưỡng từ `exam_scoring_bands` của thang điểm thật |
| BUG-07 | Format mục tiêu = format đầu tiên có mục tiêu; dialog nhận format cố định | Người học chọn format trong dialog |
| BUG-08 | `daysUntil` kẹp về 0 và tính theo ngày UTC; ngày đã qua hiện "hôm nay" | Phân biệt sắp tới / hôm nay / đã qua, theo ngày địa phương |
| BUG-09 | `weakGroups` luôn `[]`, phần "2 dạng bài" không bao giờ hiện | Tính từ kết quả thật của các lượt đang dùng |

## Mục tiêu / không làm

- Mục tiêu: năm lỗi trên, có test hồi quy ở domain và ở tầng dữ liệu (SQLite thật).
- Không làm: đổi schema, migration, `sync-config.yaml`; tinh gọn Hub; các lỗi khác của review (BUG-03…18).
- Không được: suy diễn ngưỡng hay điểm khi thiếu dữ liệu; trộn thang điểm; truy vấn N+1.

## Phương án

- **A (chọn):** Hub hiện mục tiêu có `updated_at` mới nhất; dialog thêm ô chọn format, lưu cho format nào thì format đó thành mục tiêu đang theo. Không đổi schema.
- B (loại): thanh chuyển format trên Hub. Thêm điều khiển trên Hub đang cần tinh gọn.
- Cột "format đang theo" mới (loại): cần migration + PowerSync trong khi `updated_at` đã đủ.

## Thiết kế

1. **Domain `readiness.ts`**
   - `examDayOf(examDate, todayKey)` → `{ kind: 'upcoming', days } | { kind: 'today' } | { kind: 'past' } | null`; `todayKey` là `yyyy-MM-dd` theo giờ máy, so hai ngày lịch nên không phụ thuộc múi giờ. Thay `daysUntil`.
   - `ExamReadiness.daysRemaining` đổi thành `examDay`. `recommendDailyMinutes` chỉ tăng độ gấp khi ngày thi sắp tới hoặc hôm nay.
   - `computeExamReadiness(target, attempts, bands, weakGroups, todayKey)`.
   - `activeExamTarget(targets, formatIds)`: mục tiêu `updatedAt` mới nhất thuộc format còn trên máy.
2. **Domain `local-readiness.ts` (mới, thuần)**
   - `readinessSelection(history, formats, formatId)`: lượt `mode = mock`, `skill = null`, đã có kết quả, cùng format; thang điểm (`scaleId` + `blueprintVersion`) của lượt mới nhất; giữ tối đa 3 lượt cùng thang.
   - `readinessWeakGroups(selected, snapshots)`: ghép `detail` của từng lượt với nhóm câu trong snapshot; gộp theo kỹ năng + `normalizeInstruction` (cùng khoá với Micro-Sprint, nên link "Luyện" mở đúng dạng). `pointsPerQuestion` = điểm trung bình của câu trong nhóm. Lượt mà đề đã xoá khỏi máy thì bỏ khỏi phần dạng bài, vẫn tính điểm.
3. **Dữ liệu:** `ExamBackend.readReadiness?(formatIds)` → `Record<formatId, { attempts, levelBands, weakGroups }>`, gọi một lần trong `readHub` (Hub chỉ hiện khi đủ dữ liệu, không nháy "chưa có điểm"; dùng chung cache của `readHub`). Bản cục bộ đọc `history()`, `formats()`, `bands()` một lần, nội dung tối đa 3 phiên bản khác nhau mỗi format. Backend server (thử đề của admin) không có hàm này: Hub coi là chưa có dữ liệu.
4. **Hub:** chọn format bằng `activeExamTarget`, không có mục tiêu thì format đầu tiên (giữ hành vi cũ). Readiness lấy từ kết quả `readHub` theo format của mục tiêu. `todayKey` từ `date-fns/format`.
5. **Dialog:** nhận danh sách format và mục tiêu; ô `Select` chọn format (chỉ hiện khi có từ 2 format); đổi format thì nạp mục tiêu sẵn có của format đó và các mức cấp của nó.
6. **Thẻ:** ngày thi đã qua hiện chuỗi mới `exam.readiness.examPast` (vi, en, ko).
7. **Sổ đăng ký:** thêm state ngày thi đã qua và hành động chọn format của `SCR-C-EXAM-TARGET`.

## Để người làm tự quyết

Tên hàm phụ, cách chia test. Thiếu thang điểm và không có `targetScore` thì `targetScore = null`, thẻ hiện như hiện nay ("chưa đủ dữ liệu" theo luồng sẵn có), không tự tính.

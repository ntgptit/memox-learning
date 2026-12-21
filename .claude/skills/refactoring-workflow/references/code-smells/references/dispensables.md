# Dispensables (thứ thừa: bỏ đi thì code sạch hơn)

Nguồn: <https://refactoring.guru/refactoring/smells/dispensables>. Cả nhóm có chung một bài học: ít code hơn, ít gánh nặng hơn.

## Comments
- **Dấu hiệu:** hàm đầy chú thích giải thích từng bước.
- **Vì sao:** chú thích thường được viết với ý tốt khi tác giả nhận ra code khó hiểu; nó như chất khử mùi che lên code có vấn đề. Chú thích tốt nhất là một cái tên tốt cho hàm hoặc kiểu.
- **Xử lý:** chú thích giải thích biểu thức phức tạp: Extract Variable; giải thích một đoạn code: Extract Method (tên hàm thường lấy từ chính câu chú thích); hàm đã tách mà vẫn cần chú thích: Rename Method; muốn khẳng định một điều kiện phải đúng: Introduce Assertion.
- **Trong repo này:** `apps/web/src` không có comment nào (SC49, [ADR 0010](../../../../../../docs/architecture/decisions/0010-no-comments-in-web-source.md)), kể cả comment giải thích **vì sao**. Lý do nghiệp vụ, ràng buộc ngoài, tham chiếu luật `BR-…`, mã sổ lỗi ghi ở sổ lỗi, `docs/` hoặc commit message; chỉ giữ comment có chức năng (danh sách `KEEP` của `scripts/strip-comments.mjs`). Nơi khác (`scripts/`, `tools/`, `supabase/`) giữ quy ước cũ: comment ít và có lý do.

## Duplicate Code
- **Dấu hiệu:** hai đoạn gần như giống hệt. Có cả loại tinh vi: nhìn khác nhưng làm cùng việc.
- **Vì sao:** nhiều người làm song song không biết nhau đã viết; hoặc cố ý copy-paste khi gấp.
- **Xử lý theo vị trí:**
  - Hai hàm cùng module: Extract Method.
  - Hai module cùng cấp: Extract Method ở cả hai rồi kéo phần chung lên (Pull Up Field/Method/Constructor Body); giống nhưng không giống hẳn: Form Template Method; làm cùng việc bằng hai thuật toán: chọn thuật toán tốt hơn rồi Substitute Algorithm.
  - Hai module không liên quan: tách phần chung thành module dùng chung (Extract Superclass; nếu khó thì Extract Class ở một bên và dùng bên kia).
  - Nhiều điều kiện cùng làm một việc: Consolidate Conditional Expression rồi Extract Method để đặt tên điều kiện; cùng đoạn code ở mọi nhánh: Consolidate Duplicate Conditional Fragments.
- **Khi bỏ qua:** hiếm khi, nếu gộp làm code khó hiểu hơn (hai thứ giống nhau về chữ nhưng khác nghĩa nghiệp vụ và sẽ tiến hoá khác nhau). Quy tắc Rule of Three: trùng lần hai thì chấp nhận, lần ba thì tách.
- **Trong repo:** tìm trước bằng `rg` trong `shared/` và feature cạnh bên; đừng viết helper thứ hai.

## Lazy Class
- **Dấu hiệu:** lớp/module làm quá ít, không xứng với chi phí hiểu và bảo trì nó.
- **Vì sao:** sau vài lần refactor nó co lại; hoặc được thiết kế cho tính năng tương lai chưa bao giờ tới.
- **Xử lý:** Inline Class; lớp con ít việc: Collapse Hierarchy.
- **Khi bỏ qua:** đôi khi giữ lại để làm rõ ý định cho phát triển sắp tới; hãy cân bằng giữa rõ ràng và đơn giản.

## Data Class
- **Dấu hiệu:** lớp chỉ có field và getter/setter thô; dữ liệu cho lớp khác dùng, không tự thao tác trên dữ liệu của mình.
- **Vì sao:** lớp mới có vài field công khai là bình thường; sức mạnh của đối tượng nằm ở hành vi đi kèm dữ liệu.
- **Xử lý:** field công khai: Encapsulate Field; tập hợp: Encapsulate Collection; xem code client để tìm đoạn nên thuộc về lớp dữ liệu rồi Move Method/Extract Method; khi lớp có hành vi, bỏ các getter/setter quá rộng bằng Remove Setting Method và Hide Method.
- **Trong TS:** `type` thuần trong `domain/` kèm các hàm thuần cùng module (`isDue(card, now)`) là hợp lệ và là kiểu chuẩn của repo. Smell chỉ khi hành vi về cùng dữ liệu rải khắp UI/repository/callback, mỗi nơi tự viết lại một phần.

## Dead Code
- **Dấu hiệu:** biến, tham số, field, hàm, lớp, file không còn được dùng; nhánh điều kiện không thể tới.
- **Vì sao:** yêu cầu đổi hoặc sửa lỗi xong nhưng không ai dọn bản cũ.
- **Xử lý:** xoá. IDE/typecheck/`lint` (oxlint) giúp tìm nhanh. Lớp thừa: Inline Class hoặc Collapse Hierarchy; tham số thừa: Remove Parameter.
- **Trong repo:** xác nhận bằng `rg -nw <tên>` (kể cả test, route, `affected.json`, `apps/web/e2e`, sổ đăng ký màn) trước khi xoá; thứ bị nghi nhưng thuộc đăng ký nghiệp vụ (route/màn/state trong YAML) chỉ **báo** cho chủ dự án, không tự gỡ.

## Speculative Generality
- **Dấu hiệu:** lớp, hàm, field, tham số không dùng, tồn tại "đề phòng".
- **Vì sao:** dự trù tính năng tương lai không bao giờ tới; kết quả là code khó hiểu và khó bảo trì.
- **Xử lý:** lớp trừu tượng không dùng: Collapse Hierarchy; uỷ quyền thừa: Inline Class; hàm không dùng: Inline Method; tham số không dùng: Remove Parameter; field không dùng: xoá.
- **Khi bỏ qua:** đang viết framework/thư viện mà người dùng ngoài cần chức năng đó; trước khi xoá, kiểm tra không phải test đang dùng để lấy thông tin nội bộ.
- **Trong repo:** nguyên tắc "không thêm abstraction/dependency khi chưa có nhu cầu rõ" của chủ dự án chính là luật chống smell này.

# Simplifying Conditional Expressions (đơn giản hoá điều kiện)

Nguồn: <https://refactoring.guru/refactoring/techniques/simplifying-conditional-expressions>. Điều kiện càng lúc càng rối khi logic nghiệp vụ lớn dần; nhóm này làm chúng phẳng và có tên.

## Decompose Conditional
- **Khi dùng:** `if/then/else` hay `switch` phức tạp; khi đọc nhánh `then` thì quên điều kiện, khi đọc `else` thì quên `then`.
- **Cách làm:** (1) Extract Method cho điều kiện thành hàm có tên (`isSalaryDay()`); (2) lặp lại cho nhánh `then` và `else`.
- **Lợi ích:** người bảo trì (kể cả bạn hai tháng sau) đọc thấy ý định. Áp dụng cả cho biểu thức điều kiện ngắn.

## Consolidate Conditional Expression
- **Khi dùng:** nhiều điều kiện dẫn tới cùng một kết quả/hành động; không rõ vì sao chúng tách rời.
- **Cách làm:** (1) bảo đảm các điều kiện **không có tác dụng phụ**; (2) gộp bằng `&&`/`||`: điều kiện lồng nhau nối bằng `and`, điều kiện liên tiếp nối bằng `or`; (3) Extract Method cho điều kiện gộp và đặt tên nói mục đích.

## Consolidate Duplicate Conditional Fragments
- **Khi dùng:** cùng một đoạn code ở mọi nhánh của điều kiện (thường do tiến hoá dần).
- **Cách làm:** đoạn ở đầu các nhánh thì dời lên trước điều kiện; ở cuối thì dời xuống sau; nằm giữa thì thử đưa về đầu hoặc cuối nếu không làm đổi kết quả phần sau; dài hơn một dòng thì Extract Method.

## Remove Control Flag
- **Khi dùng:** biến boolean làm cờ điều khiển nhiều biểu thức/vòng lặp. Đó là di sản của phong cách "một cửa vào, một cửa ra".
- **Cách làm:** (1) tìm chỗ gán cờ làm thoát vòng lặp/lần lặp; (2) thay bằng `break` (thoát vòng lặp), `continue` (qua lần lặp tiếp) hoặc `return` (trả kết quả thoát hàm); (3) xoá phần code và kiểm tra còn dính cờ.
- **Trong TS:** đôi khi `some`/`find`/`every` còn gọn hơn vòng lặp có cờ.

## Replace Nested Conditional with Guard Clauses
- **Khi dùng:** điều kiện lồng sâu, khó thấy luồng chính ("mũi tên" chỉ về bên phải).
- **Cách làm:** (1) bỏ tác dụng phụ trước nếu cần (Separate Query from Modifier); (2) cô lập các điều kiện dẫn tới ném lỗi hoặc trả giá trị ngay, đặt chúng lên đầu hàm; (3) sau khi test qua, xem có gộp các guard cùng kết quả bằng Consolidate Conditional Expression không.
- **Mục tiêu:** danh sách điều kiện "phẳng". Đây là luật phong cách của chủ dự án (guard clause, early return, hạn chế lồng).

## Replace Conditional with Polymorphism
- **Khi dùng:** điều kiện chọn hành động khác nhau theo lớp, giá trị field hoặc kết quả hàm của đối tượng. Lợi nhất khi cùng điều kiện lặp ở nhiều hàm. Theo nguyên tắc Tell-Don't-Ask và Open/Closed: thêm biến thể chỉ cần thêm lớp con.
- **Chuẩn bị:** cần cây phân cấp chứa các hành vi; chưa có thì dựng bằng Replace Type Code with Subclasses hoặc State/Strategy.
- **Cách làm:** (1) nếu điều kiện nằm trong hàm làm nhiều việc, Extract Method; (2) ở mỗi lớp con, ghi đè hàm và chép nhánh tương ứng vào; (3) xoá nhánh đó khỏi điều kiện; (4) lặp tới khi điều kiện rỗng, rồi xoá và đặt hàm abstract.
- **Trong TS:** thường chọn một trong hai: (a) bảng tra `Record<Kind, (input) => Output>`; (b) một `switch` duy nhất theo `kind` có kiểm tra đủ nhánh. Chỉ dùng cây lớp nếu đã có sẵn trong code. Cùng một switch lặp ở nhiều nơi là dấu hiệu đáng đổi; một switch đơn lẻ làm việc đơn giản thì để nguyên.

## Introduce Null Object
- **Khi dùng:** nhiều chỗ kiểm `null` vì hàm trả `null` thay cho đối tượng.
- **Cách làm:** (1) tạo lớp con làm null object; (2) cả hai có hàm `isNull()`; (3) nơi có thể trả `null` thì trả null object; (4) thay so sánh với `null` bằng `isNull()`; (5) nếu hàm gốc chạy trong điều kiện khi khác null, ghi đè ở lớp null với code của nhánh `else`, rồi xoá điều kiện; không ghi đè được thì tách hành động mặc định thành hàm của null object.
- **Lưu ý:** thêm một lớp. **Trong TS:** thường chỉ cần giá trị mặc định (`EMPTY_SETTINGS`) hoặc toán tử `??`/optional chaining; chỉ tạo "đối tượng rỗng" khi nó có hành vi mặc định cần dùng ở nhiều nơi.

## Introduce Assertion
- **Khi dùng:** code ngầm giả định điều kiện đúng (trạng thái đối tượng, giá trị tham số). Dấu hiệu: comment mô tả điều kiện để hàm chạy đúng.
- **Cách làm:** khi thấy giả định, thêm kiểm tra rõ ràng; không được đổi hành vi chương trình; đừng lạm dụng, chỉ kiểm điều kiện thật cần; nếu code vẫn chạy đúng khi assertion sai thì có thể bỏ nó.
- **Lợi ích:** dừng sớm trước khi dữ liệu hỏng, và là tài liệu sống.
- **Exception hay assertion:** nếu lỗi có thể do người dùng/hệ thống gây ra và xử lý được thì dùng exception/lỗi có tên; exception không tên không xử lý được thì tương đương assertion.
- **Trong repo:** kiểm biên bằng Zod ở ranh giới; bất biến nội bộ dùng kiểu (`never`, narrowing) trước, assert sau cùng. Không nuốt lỗi âm thầm.

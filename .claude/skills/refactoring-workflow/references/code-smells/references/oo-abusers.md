# Object-Orientation Abusers (dùng sai hoặc dùng lệch nguyên tắc OOP)

Nguồn: <https://refactoring.guru/refactoring/smells/oo-abusers>. Trong repo thiên về hàm và kiểu, nhóm này dịch ra là: switch rải rác, trạng thái chỉ đôi khi có nghĩa, kế thừa/kế thừa-bắt-chước chỉ để tái dùng code, hai thứ làm cùng việc với giao diện khác nhau.

## Switch Statements
- **Dấu hiệu:** `switch` phức tạp hoặc chuỗi `if` theo loại.
- **Vì sao:** cùng một switch hay bị lặp ở nhiều nơi; thêm một nhánh phải tìm và sửa mọi chỗ. Quy tắc ngón tay cái: thấy switch thì nghĩ tới đa hình.
- **Xử lý:** cô lập switch bằng Extract Method rồi Move Method vào đúng nơi; switch theo mã loại: Replace Type Code with Subclasses hoặc State/Strategy rồi Replace Conditional with Polymorphism; ít nhánh và đều gọi cùng một hàm với tham số khác nhau thì đa hình là thừa: Replace Parameter with Explicit Methods; một nhánh là `null`: Introduce Null Object.
- **Trong TS:** union phân biệt + một `switch` duy nhất có kiểm tra đủ nhánh (`never`), hoặc bảng tra `Record<Kind, Handler>`. Đó thường là đích tốt hơn lớp con.
- **Khi bỏ qua:** switch chỉ làm việc đơn giản; switch nằm trong factory chọn đối tượng cần tạo.

## Temporary Field
- **Dấu hiệu:** field chỉ có giá trị trong một số hoàn cảnh, ngoài ra rỗng. Người đọc mong thấy dữ liệu nhưng nó hầu như luôn trống.
- **Vì sao:** thuật toán nhiều đầu vào; thay vì khai báo nhiều tham số, tác giả đẩy dữ liệu vào field chỉ dùng trong thuật toán đó.
- **Xử lý:** dồn field tạm cùng code dùng chúng vào lớp riêng (Extract Class; tức tạo method object như Replace Method with Method Object); thay các kiểm tra "field có tồn tại không" bằng Introduce Null Object.
- **Trong repo:** state React chỉ có nghĩa trong một nhánh UI hoặc trường tuỳ chọn của object chỉ hợp lệ ở một `kind` là cùng họ; tách thành kiểu union theo `kind` thay vì nhiều trường optional.

## Refused Bequest
- **Dấu hiệu:** lớp con chỉ dùng một phần hàm/thuộc tính thừa kế; phần thừa bị bỏ không dùng hoặc ghi đè để ném lỗi.
- **Vì sao:** thừa kế chỉ vì muốn dùng lại code của lớp cha trong khi hai lớp khác bản chất.
- **Xử lý:** không hợp lý để thừa kế: Replace Inheritance with Delegation (giữ lớp cha làm thành phần). Hợp lý nhưng thừa thãi: bỏ phần không cần, hoặc Extract Superclass để lớp cha chỉ chứa phần cả hai cùng cần.
- **Trong repo:** ưu tiên composition; đừng "extends" chỉ để lấy hàm tiện ích.

## Alternative Classes with Different Interfaces
- **Dấu hiệu:** hai lớp/module làm cùng việc nhưng tên hàm khác nhau.
- **Vì sao:** người viết không biết đã có thứ tương đương.
- **Xử lý:** đưa về giao diện chung: Rename Method, Move Method, Add Parameter, Parameterize Method để chữ ký và cài đặt giống nhau; chỉ trùng một phần thì Extract Superclass (trong repo: tách phần chung thành module dùng chung). Sau đó thường xoá được một bên.
- **Khi bỏ qua:** hai bản nằm ở hai thư viện khác nhau mà bạn không kiểm soát. Cũng áp dụng khi tìm helper trong `shared/`: tìm trước (`rg`) rồi mới viết mới.

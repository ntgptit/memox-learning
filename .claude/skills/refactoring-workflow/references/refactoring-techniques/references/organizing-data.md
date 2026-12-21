# Organizing Data (tổ chức dữ liệu)

Nguồn: <https://refactoring.guru/refactoring/techniques/organizing-data>. Trong TS: nhiều kỹ thuật dưới đây dịch thành "kiểu nhỏ + hàm thuần", union literal, `readonly`.

## Self Encapsulate Field
- Truy cập field private qua getter/setter ngay trong lớp để dễ làm lazy init, validation hay ghi đè ở lớp con. Cách làm: tạo getter/setter (protected/public), thay mọi truy cập trực tiếp. **Trong repo: hầu như không áp dụng** (không dùng getter/setter trần, không kế thừa). Chỉ cần khi một đoạn mã dùng chung thật sự cần chặn qua một điểm.

## Replace Data Value with Object
- **Khi dùng:** một primitive (số, chuỗi) lớn dần, kéo theo dữ liệu và hành vi riêng. Là ca đặc biệt của Extract Class nhưng xuất phát từ một field.
- **Cách làm:** (1) nếu có truy cập trực tiếp trong module thì đóng gói trước; (2) tạo kiểu mới, chép field và getter vào, constructor nhận giá trị primitive; thường không có setter vì mỗi giá trị mới là một đối tượng mới; (3) đổi kiểu của field gốc sang kiểu mới; (4) getter gốc gọi getter của đối tượng; (5) setter tạo đối tượng mới.
- **Tiếp theo:** có thể Change Value to Reference cho đối tượng đại diện đối tượng thật (người dùng, đơn, tài liệu), nhưng không cho ngày, tiền, khoảng.

## Change Value to Reference
- **Khi dùng:** nhiều bản sao giống nhau của cùng một thực thể cần thành một đối tượng duy nhất (thực thể thật: user, order, product). Giá trị (ngày, số điện thoại, màu) thì để dạng value.
- **Cách làm:** (1) Replace Constructor with Factory Method cho lớp; (2) quyết định nơi giữ và cấp tham chiếu (kho/từ điển tĩnh); (3) tạo sẵn hay tạo theo yêu cầu; (4) đổi hàm factory trả về tham chiếu, xử lý lỗi khi hỏi thứ không tồn tại, có thể đổi tên để biểu thị chỉ trả thứ đã có.
- **Lưu ý:** tham chiếu khó cài hơn giá trị.

## Change Reference to Value
- **Khi dùng:** đối tượng tham chiếu nhỏ, hiếm đổi, không đáng quản lý vòng đời; giá trị bất biến dễ hơn nhất là với hệ thống phân tán/song song.
- **Cách làm:** (1) làm đối tượng bất biến (không setter, chỉ gán trong constructor; Remove Setting Method); (2) tạo hàm so sánh hai giá trị; (3) xem có bỏ được factory và để constructor công khai không.
- **Lưu ý:** nếu giá trị có thể đổi thì phải cập nhật mọi bản sao; lúc đó dùng tham chiếu.

## Replace Array with Object
- **Khi dùng:** mảng chứa nhiều loại dữ liệu như ô thư (vị trí 1 là tên, vị trí 14 là địa chỉ); ca đặc biệt của Replace Data Value with Object.
- **Cách làm:** (1) tạo kiểu chứa mảng (ban đầu công khai); (2) field giữ đối tượng ở lớp gốc; (3) tạo truy cập từng phần tử với tên rõ nghĩa và thay mọi chỗ dùng phần tử; (4) khi đủ, đóng mảng lại; (5) mỗi phần tử một field riêng, truy cập dùng field; (6) xoá mảng.
- **Trong TS:** thay bằng `type`/`interface` có tên trường; tuple có tên chỉ cho dữ liệu nhỏ ngắn.

## Duplicate Observed Data
- **Khi dùng:** dữ liệu miền nằm trong lớp giao diện; cần nhiều view cho cùng dữ liệu. Cách cổ điển dùng Observer, **không áp cho web mà mọi lớp bị tạo lại giữa các request**.
- **Cách làm (kinh điển):** ẩn truy cập trực tiếp dữ liệu trong lớp GUI; tạo lớp miền, chép field và accessor; dựng Observer (miền giữ danh sách quan sát, GUI đăng ký); setter miền gọi thông báo; setter GUI ghi thẳng vào miền (cẩn thận đệ quy vô hạn).
- **Trong repo:** nguyên tắc cốt lõi đáng giữ: **business logic không nằm trong component**; để ở `domain/` thuần, state UI tạm ở `stores/` (Zustand), dữ liệu đọc/ghi qua repository + PowerSync. Không tự cài Observer.

## Change Unidirectional Association to Bidirectional
- **Khi dùng:** client cần đi cả hai chiều giữa hai module. Nếu chiều ngược dễ tính thì tính, đừng lưu.
- **Cách làm:** (1) thêm field giữ chiều ngược; (2) chọn module "chủ": nó tạo/cập nhật liên kết ở cả hai phía; (3) ở module "phụ", tạo hàm tiện ích chỉ để thiết lập liên kết, đặt tên rõ để không bị dùng nhầm; (4) bổ sung hàm cũ của module chủ gọi hàm tiện ích của phía kia.
- **Lưu ý:** khó cài và bảo trì; làm hai module phụ thuộc nhau. Trong repo thường tránh (hai module cùng import nhau còn vi phạm `import/no-cycle`).

## Change Bidirectional Association to Unidirectional
- **Khi dùng:** hai chiều nhưng một phía không dùng; hai chiều khó duy trì, có thể gây rò bộ nhớ, và buộc hai module biết nhau.
- **Cách làm:** (1) bảo đảm không dùng chiều đó, hoặc lấy đối tượng bằng cách khác (truy vấn DB), hoặc truyền qua tham số; (2) thay chỗ dùng field bằng tham số hoặc lời gọi lấy đối tượng; (3) xoá code gán liên kết; (4) xoá field.

## Replace Magic Number with Symbolic Constant
- **Khi dùng:** con số/chuỗi có nghĩa mà không nói ra. Đổi giá trị cũng khó vì tìm-thay thế nhầm các số trùng giá trị khác nghĩa.
- **Cách làm:** (1) khai báo hằng số, gán giá trị; (2) tìm mọi chỗ dùng số; (3) với mỗi chỗ, kiểm tra nghĩa đúng với hằng đó mới thay.
- **Không phải số nào cũng "ma thuật":** số hiển nhiên (0, 1 làm chỉ số đầu, `* 2` của "gấp đôi") không cần đổi.
- **Thay thế khác:** số đếm phần tử thì dùng `length`; số mã hoá loại thì dùng các kỹ thuật Replace Type Code.
- **Trong repo:** theo luật "không viết số câu, thời lượng, điểm, ngưỡng vào code" của khu thi thử (dữ liệu từ DB/cấu hình); không hardcode màu, spacing (token). Đặt hằng ở `domain/` hoặc file cấu hình đúng chỗ.

## Encapsulate Field
- **Khi dùng:** field công khai. **Cách làm:** (1) getter/setter; (2) thay mọi truy cập; (3) rồi đặt private. Bước tiếp: xem nơi gọi getter có đoạn nên dời vào lớp.
- **Không dùng:** hiếm, khi hiệu năng buộc (ví dụ đối tượng toạ độ có hàng triệu thể hiện).
- **Trong TS:** thay bằng `readonly` ở kiểu; chỉ module sở hữu mới có thao tác đổi.

## Encapsulate Collection
- **Khi dùng:** lớp lộ collection qua getter/setter thô, client sửa nội dung mà lớp không biết.
- **Cách làm:** (1) tạo hàm thêm/xoá phần tử; (2) khởi tạo collection rỗng nếu chưa; (3) tìm nơi gọi setter, đổi thành dùng hàm thêm/xoá, hoặc đổi tên setter thành `replace…`; (4) tìm nơi gọi getter rồi sửa collection, đổi sang hàm mới; (5) getter trả bản chỉ-đọc/bản sao; (6) xem client có đoạn nên dời vào lớp.
- **Trong TS:** `ReadonlyArray<T>`, `ReadonlyMap`, trả bản sao khi cần; sửa theo kiểu bất biến.

## Replace Type Code with Class
- **Khi dùng:** field mã loại (A/E/U, 1/2) mà **giá trị không ảnh hưởng hành vi**. Vấn đề: setter không kiểm giá trị, IDE không kiểm kiểu.
- **Cách làm:** (1) tạo kiểu loại; (2) field mã private, gán chỉ trong constructor; (3) mỗi giá trị một hàm tĩnh tạo đối tượng; (4) đổi kiểu field trong lớp gốc; (5) thay các chỗ dùng giá trị mã bằng hàm tĩnh mới; (6) xoá hằng cũ.
- **Trong TS:** union literal (`'admin' | 'editor' | 'user'`) hoặc `as const` + `typeof`, thường đủ.

## Replace Type Code with Subclasses
- **Khi dùng:** mã loại **điều khiển hành vi** (nằm trong điều kiện `if/switch`) và không đổi sau khi tạo.
- **Cách làm:** (1) Self Encapsulate Field cho mã; (2) constructor lớp cha private, thêm hàm factory chọn lớp con theo mã; (3) mỗi giá trị một lớp con ghi đè getter; (4) xoá field mã khỏi lớp cha, getter thành abstract; (5) Push Down Method/Field vào từng lớp con; (6) Replace Conditional with Polymorphism.
- **Không dùng:** đã có cây kế thừa khác; giá trị mã đổi sau khi tạo. Khi đó dùng State/Strategy.
- **Trong TS:** union phân biệt theo `kind` + hàm theo `kind`.

## Replace Type Code with State/Strategy
- **Khi dùng:** mã loại ảnh hưởng hành vi nhưng không dùng được lớp con (đã có cây khác, hoặc giá trị đổi trong vòng đời). Strategy khi chọn thuật toán; State khi giá trị quyết định cả trạng thái của đối tượng.
- **Cách làm:** (1) Self Encapsulate Field; (2) lớp state trừu tượng với getter mã; (3) lớp con state cho mỗi giá trị; (4) hàm factory static tạo state theo mã (nơi duy nhất còn điều kiện); (5) đổi field trong lớp gốc sang state, setter gọi factory; (6) Push Down Method/Field; (7) Replace Conditional with Polymorphism.
- **Lưu ý:** trường hợp mã đơn giản thì sinh nhiều lớp thừa. Trong repo: bảng chuyển trạng thái dạng dữ liệu hoặc hàm `transition(state, event)`; chỉ lên mô hình lớp khi nhiều hành vi khác nhau theo trạng thái.

## Replace Subclass with Fields
- **Khi dùng:** các lớp con chỉ khác nhau ở những hàm trả hằng số.
- **Cách làm:** (1) Replace Constructor with Factory Method cho lớp con; (2) thay lời gọi constructor con bằng factory lớp cha; (3) khai báo field cho các giá trị hằng ở lớp cha; (4) constructor protected khởi tạo; (5) constructor con gọi lên và truyền giá trị; (6) hàm hằng ở lớp cha trả field, xoá ở lớp con; (7) Inline Method nếu constructor con còn việc; (8) xoá lớp con.
- **Trong TS:** thường là bảng cấu hình theo `kind` (`Record<Kind, Config>`).

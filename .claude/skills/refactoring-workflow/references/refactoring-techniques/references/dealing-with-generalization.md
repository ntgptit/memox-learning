# Dealing with Generalization (kế thừa và tổng quát hoá)

Nguồn: <https://refactoring.guru/refactoring/techniques/dealing-with-generalization>. Nhóm dành cho cây kế thừa. **Repo này thiên về hàm + composition, hầu như không có cây kế thừa**: đọc nhóm này để (a) nhận ra thiết kế sai khi gặp code theo kiểu lớp, (b) biết đích của "kéo lên/đẩy xuống" khi dịch sang module dùng chung. Đừng tạo cây kế thừa mới chỉ để áp kỹ thuật.

## Pull Up Field
- Hai lớp con có cùng field. Làm: (1) xác nhận dùng cùng mục đích; (2) đổi tên cho giống; (3) tạo field ở lớp cha (protected nếu trước đó private); (4) xoá khỏi lớp con; (5) cân nhắc Self Encapsulate Field.

## Pull Up Method
- Các lớp con có hàm làm việc giống nhau. Làm: (1) làm cho chúng giống hệt (hình thức, tham số); (2) chép lên lớp cha; hàm dùng field/hàm chỉ có ở lớp con thì Pull Up Field/Method hoặc khai báo abstract; (3) xoá ở lớp con; (4) xem chỗ gọi có thay lớp con bằng lớp cha được không.
- Cũng dùng khi lớp con ghi đè hàm cha nhưng thực chất làm cùng việc.

## Pull Up Constructor Body
- Constructor của các lớp con có phần lớn code giống nhau. Constructor không kế thừa được (Java) nên không dùng Pull Up Method. Làm: (1) tạo constructor ở lớp cha; (2) chuyển phần chung **ở đầu** constructor con sang cha (dồn phần chung lên đầu trước); (3) gọi constructor cha ở dòng đầu constructor con.

## Push Down Method
- Hành vi ở lớp cha chỉ một (vài) lớp con dùng; thường do tính năng dự định không thành hình hoặc sau khi tách bớt. Làm: khai báo ở lớp con, chép code từ cha, xoá khỏi cha, kiểm tra nơi gọi dùng đúng lớp con. Nếu cần ở vài lớp con (không phải tất cả) thì tạo lớp con trung gian để tránh lặp.

## Push Down Field
- Field chỉ vài lớp con dùng. Làm: khai báo ở các lớp con cần, xoá ở lớp cha. Đẩy xuống nhiều lớp con có thể gây lặp; chỉ làm khi mỗi lớp thật sự dùng khác nhau.

## Extract Subclass
- Lớp có tính năng chỉ dùng trong một số trường hợp. Làm: (1) tạo lớp con; (2) constructor nhận thêm tham số cần, gọi constructor cha; (3) thay lời gọi constructor cha bằng constructor lớp con khi cần tính năng đó; (4) Push Down Method/Field (bắt đầu từ hàm trước để field vẫn truy cập được); (5) xoá các field từng điều khiển việc chọn tính năng, thay các điều kiện bằng đa hình.
- **Hạn chế:** một đối tượng chỉ thuộc một lớp; khi cần phân loại theo hai tiêu chí độc lập (ví dụ chó theo kích cỡ và theo lông) kế thừa bế tắc: dùng composition (Replace Inheritance with Delegation).

## Extract Superclass
- Hai lớp có field/hàm chung. Làm: (1) tạo lớp cha abstract; (2) Pull Up Field (làm trước, vì cần cả field mà hàm dùng), Pull Up Method, Pull Up Constructor Body; (3) tìm nơi client dùng lớp con có thể thay bằng lớp cha (khai báo kiểu).
- **Không dùng:** lớp đã có lớp cha. **Trong repo:** đích tương đương là module/hàm dùng chung hoặc composition.

## Extract Interface
- Nhiều client cùng dùng một phần giao diện của lớp, hoặc hai lớp có phần giao diện giống. Làm: tạo interface rỗng; khai báo các thao tác chung; cho các lớp implement; đổi kiểu khai báo ở client sang interface. Interface chỉ tách phần giao diện chung, **không** giải quyết code trùng (khi đó Extract Class và uỷ quyền).
- **Trong TS:** `type`/`interface` hẹp tại nơi dùng (consumer-defined), `Pick<…>`; không tạo interface một cài đặt để "cho đủ bộ".

## Collapse Hierarchy
- Lớp con gần giống hệt lớp cha. Làm: (1) chọn xoá cái nào dễ hơn; (2) xoá con thì Pull Up Field/Method, xoá cha thì Push Down; (3) thay mọi chỗ dùng lớp bị xoá; (4) xoá lớp rỗng.
- **Cẩn thận:** có nhiều lớp con thì sau gộp, các lớp con còn lại kế thừa lớp đã gộp; có thể vi phạm Liskov (ví dụ gộp `Transport` vào `Car`).

## Form Template Method
- Các lớp con cài thuật toán gồm các bước giống nhau theo cùng thứ tự. Làm: (1) tách thuật toán thành các hàm nhỏ (Extract Method); (2) phần giống hệt kéo lên lớp cha (Pull Up Method); (3) bước khác nhau đổi tên cho nhất quán (Rename Method); (4) đưa chữ ký bước khác nhau lên cha dạng abstract, cài đặt ở lớp con; (5) kéo hàm chính của thuật toán lên cha.
- **Trong TS:** dạng hàm bậc cao nhận các bước làm tham số (`runFlow({ prepare, execute, finish })`), không cần cây kế thừa.

## Replace Inheritance with Delegation
- Lớp con chỉ dùng một phần hàm của cha, hoặc vi phạm Liskov (thừa kế chỉ để dùng lại code). Làm: (1) tạo field trong lớp con giữ đối tượng cha (ban đầu là `this`); (2) đổi hàm lớp con dùng đối tượng đó thay vì `this`; (3) hàm kế thừa mà client gọi thì tạo hàm chuyển tiếp ở lớp con; (4) bỏ khai báo kế thừa; (5) khởi tạo field bằng đối tượng mới.
- **Lợi ích:** không còn hàm thừa; có thể thay đối tượng được uỷ quyền (Strategy). **Nhược điểm:** nhiều hàm chuyển tiếp. **Đây là hướng mặc định của repo.**

## Replace Delegation with Inheritance
- Lớp có nhiều hàm chỉ chuyển tiếp sang một lớp khác (cho **tất cả** hàm công khai của lớp đó). Làm: (1) cho lớp thành lớp con của delegate; (2) field giữ delegate trỏ về `this`; (3) xoá từng hàm chuyển tiếp (đổi tên cho thống nhất trước nếu cần); (4) thay tham chiếu field delegate bằng `this`; (5) xoá field.
- **Không dùng:** chỉ uỷ quyền một phần hàm công khai (vi phạm Liskov) hoặc lớp đã có lớp cha. Hiếm khi hợp với repo.

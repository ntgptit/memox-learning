# Composing Methods (cách gọn hàm)

Nguồn: <https://refactoring.guru/refactoring/techniques/composing-methods>. Phần lớn lỗi nằm ở hàm quá dài; các kỹ thuật này tách, ghép và làm rõ nội dung hàm.

## Extract Method
- **Khi dùng:** một đoạn code gộp được thành một việc có tên.
- **Cách làm:** (1) tạo hàm mới, tên nói rõ mục đích; (2) chuyển đoạn code sang, thay chỗ cũ bằng lời gọi; (3) biến khai báo bên trong đoạn và chỉ dùng trong đoạn thì thành biến cục bộ của hàm mới; (4) biến khai báo trước đoạn mà đoạn dùng thì truyền qua tham số (hoặc loại biến đó bằng Replace Temp with Query); (5) biến bị đoạn code đổi giá trị mà phần sau còn dùng thì phải trả về.
- **Lợi ích:** dễ đọc, bớt trùng, tách phần độc lập nên khó sai (ví dụ sửa nhầm biến).
- **Là bước đệm** của nhiều kỹ thuật khác.

## Inline Method
- **Khi dùng:** thân hàm rõ hơn chính tên hàm, hoặc hàm chỉ chuyển tiếp sang hàm khác; nhiều hàm kiểu đó thành mớ rối.
- **Cách làm:** (1) chắc chắn không bị ghi đè ở lớp con; (2) thay mọi lời gọi bằng thân hàm; (3) xoá hàm.

## Extract Variable
- **Khi dùng:** biểu thức khó hiểu: điều kiện của `if`, biểu thức số học dài, dòng nhiều phần.
- **Cách làm:** (1) khai báo biến mới trước biểu thức, gán một phần biểu thức vào; (2) thay phần đó bằng biến; (3) lặp lại cho mọi phần phức tạp. Đặt tên nói rõ mục đích (`customerTaxValue`), có thể thay cả chú thích.
- **Lưu ý:** biến hoá thành nhiều biến hơn (đánh đổi chấp nhận được). Biểu thức `a() || b()` có đoản mạch; tách thành biến sẽ luôn gọi cả hai, có thể tốn hiệu năng nếu nặng. Nếu cùng biểu thức dùng ở nơi khác, đi tiếp tới Extract Method.

## Inline Temp
- **Khi dùng:** biến tạm chỉ gán kết quả một biểu thức đơn giản, tự nó không giúp gì; thường là bước chuẩn bị cho Replace Temp with Query hoặc Extract Method.
- **Cách làm:** thay mọi chỗ dùng biến bằng chính biểu thức, xoá khai báo và dòng gán.
- **Lưu ý:** biến tạm đôi khi dùng để cache kết quả tốn kém; đừng inline khi đó.

## Replace Temp with Query
- **Khi dùng:** lưu kết quả biểu thức vào biến cục bộ để dùng sau; muốn nhấc biểu thức đó thành hàm để mở đường cho Extract Method đoạn còn lại, hoặc biểu thức đó lặp ở nhiều hàm.
- **Cách làm:** (1) bảo đảm biến chỉ được gán đúng một lần (nếu không, Split Temporary Variable); (2) Extract Method cho biểu thức, hàm chỉ **trả giá trị, không đổi trạng thái** (nếu đổi, Separate Query from Modifier); (3) thay biến bằng lời gọi hàm.
- **Hiệu năng:** có thể gọi lại hàm nhiều lần, thường không đáng kể; nếu biến cache kết quả thật sự tốn kém thì dừng sau khi tách hàm.

## Split Temporary Variable
- **Khi dùng:** một biến cục bộ chứa nhiều giá trị trung gian khác nhau (trừ biến vòng lặp).
- **Cách làm:** (1) ở chỗ gán đầu tiên, đổi tên biến theo giá trị được gán; (2) dùng tên mới ở nơi dùng giá trị đó; (3) lặp cho các lần gán khác.
- **Lợi ích:** mỗi biến chỉ một việc, dễ đọc, và là bước chuẩn bị cho Extract Method.
- **Trong TS:** ưu tiên `const`, mỗi giá trị một `const`.

## Remove Assignments to Parameters
- **Khi dùng:** có gán giá trị mới cho tham số trong thân hàm.
- **Vì sao hại:** truyền theo tham chiếu thì giá trị đổi tràn ra ngoài (thường vô tình); gán nhiều lần làm người đọc không biết tham số chứa gì ở từng điểm.
- **Cách làm:** (1) tạo biến cục bộ, gán giá trị ban đầu của tham số; (2) thay mọi chỗ dùng tham số phía sau bằng biến đó.
- **Trong TS:** đừng gán lại tham số, cũng đừng mutate đối tượng/mảng truyền vào; tạo bản mới (`map`, spread) hoặc dùng `readonly`.

## Replace Method with Method Object
- **Khi dùng:** hàm dài với biến cục bộ chằng chịt nên không áp Extract Method được.
- **Cách làm:** (1) tạo lớp mới đặt tên theo mục đích hàm; (2) trường riêng giữ tham chiếu tới đối tượng gốc; (3) mỗi biến cục bộ thành một field; (4) constructor nhận mọi tham số và biến cục bộ; (5) khai báo hàm chính, chép code sang, thay biến cục bộ bằng field; (6) thân hàm gốc chỉ tạo đối tượng và gọi hàm chính. Sau đó mới tách thành các hàm nhỏ trong lớp mới.
- **Lưu ý:** thêm một lớp, tăng độ phức tạp tổng. **Trong TS:** thường thay bằng một hàm bao ngoài với các hàm lồng/hàm con chia sẻ closure, hoặc một object trạng thái cục bộ; chỉ làm khi thật sự không thể tách bằng cách thông thường.

## Substitute Algorithm
- **Khi dùng:** có cách đơn giản/hiệu quả hơn, hoặc đã có sẵn trong thư viện/framework, hoặc yêu cầu đổi nhiều tới mức thuật toán cũ không cứu được.
- **Cách làm:** (1) đơn giản hoá thuật toán cũ hết mức bằng Extract Method để ít phần cần thay; (2) viết thuật toán mới ở hàm mới và thế vào, chạy test; (3) kết quả khác thì quay về bản cũ để so sánh, tìm nguyên nhân (thường là lỗi ở bản mới); (4) xong thì xoá hẳn thuật toán cũ.

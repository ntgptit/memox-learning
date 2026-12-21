# Bloaters (cái gì đó phình quá cỡ)

Nguồn: <https://refactoring.guru/refactoring/smells/bloaters>. Bloater tích luỹ dần theo thời gian: thêm vào một thứ đang có thì luôn dễ hơn tạo thứ mới, nên không ai thấy lúc nó vượt ngưỡng.

## Long Method
- **Dấu hiệu:** hàm dài. Hơn khoảng 10 dòng thì bắt đầu đặt câu hỏi. Mỗi lần muốn chú thích một đoạn trong hàm là một tín hiệu.
- **Vì sao sinh ra:** chỉ thêm, không bao giờ bớt; thêm hai dòng vào hàm có sẵn dễ hơn đặt tên và tạo hàm mới.
- **Xử lý:** Extract Method (kể cả một dòng nếu cần giải thích). Biến cục bộ vướng víu: Replace Temp with Query, Introduce Parameter Object, Preserve Whole Object. Vẫn không tách được: Replace Method with Method Object. Điều kiện: Decompose Conditional. Vòng lặp: tách thân vòng lặp ra hàm.
- **Lợi ích:** hàm ngắn sống lâu nhất; hàm dài là chỗ ẩn của code trùng.
- **Hiệu năng:** thêm lời gọi hàm gần như không đáng kể; code rõ ràng mới giúp tìm ra tối ưu thật khi cần.

## Large Class
- **Dấu hiệu:** nhiều field, nhiều hàm, nhiều dòng. Trong repo: file vượt 300 dòng, component làm quá nhiều việc, hook giữ nhiều state không liên quan, repository ôm mọi truy vấn.
- **Vì sao:** mọi thứ bắt đầu nhỏ; nhét tính năng mới vào chỗ có sẵn tốn ít sức hơn tạo chỗ mới.
- **Xử lý:** Extract Class khi một phần hành vi tách thành thành phần riêng; Extract Subclass (trong repo: tách biến thể thành module/kiểu riêng) khi một phần hiếm dùng hoặc có nhiều cách cài; Extract Interface khi cần liệt kê rõ phần client được dùng; phần GUI ôm dữ liệu miền: tách dữ liệu ra module `domain/` (Duplicate Observed Data, chỉ khi thực sự cần đồng bộ hai bản).
- **Lợi ích:** đỡ phải nhớ nhiều thuộc tính, tránh trùng lặp.

## Primitive Obsession
- **Dấu hiệu:** dùng primitive thay cho đối tượng nhỏ (tiền tệ, khoảng giá trị, số điện thoại, mã vai trò); hằng số mã hoá thông tin (`ROLE_ADMIN = 1`); chuỗi hằng làm khoá cho mảng/đối tượng "giả" bản ghi.
- **Vì sao:** tạo field primitive dễ hơn tạo lớp; rồi thêm field nữa, thành khối cồng kềnh. Primitive còn bị dùng để "giả lập" kiểu: tập số/chuỗi cho phép được đặt tên bằng hằng số rồi rải khắp nơi.
- **Xử lý:** nhóm các primitive liên quan thành kiểu riêng và dời hành vi vào cùng chỗ (Replace Data Value with Object); primitive đi chung vào tham số hàm: Introduce Parameter Object / Preserve Whole Object; mã loại: Replace Type Code with Class / Subclasses / State-Strategy; mảng nhiều loại: Replace Array with Object.
- **Trong TS:** union literal (`'new' | 'learning'`), branded type cho id/đơn vị, `as const`, kiểu bản ghi có tên. Không cần lớp nếu kiểu + hàm thuần đủ.
- **Lợi ích:** linh hoạt hơn, dễ tìm code trùng, hết đoán "hằng số lạ này là gì".

## Long Parameter List
- **Dấu hiệu:** hơn 3–4 tham số.
- **Vì sao:** gộp nhiều thuật toán vào một hàm, tham số điều khiển chọn nhánh; hoặc để giảm phụ thuộc đã chuyển việc tạo đối tượng ra ngoài rồi truyền vào, làm hàm gọi phải biết quá nhiều.
- **Xử lý:** nếu đối số chỉ là kết quả lời gọi của đối tượng khác, để hàm tự hỏi (Replace Parameter with Method Call); nếu các giá trị đến từ cùng một đối tượng, truyền cả đối tượng (Preserve Whole Object); nếu đến từ nhiều nguồn, gói thành đối tượng tham số (Introduce Parameter Object).
- **Khi bỏ qua:** nếu bỏ tham số tạo ra phụ thuộc không mong muốn giữa hai module (ví dụ truyền cả đối tượng làm module A biết chi tiết module B).

## Data Clumps
- **Dấu hiệu:** cùng một nhóm biến (ví dụ tham số kết nối DB) lặp ở nhiều nơi.
- **Phép thử:** bỏ một giá trị trong nhóm; nếu các giá trị còn lại mất nghĩa thì nhóm đó là một đối tượng.
- **Xử lý:** field lặp: Extract Class; tham số lặp: Introduce Parameter Object; truyền rải từng giá trị đi tiếp: Preserve Whole Object. Rồi xem chỗ nào dùng các field đó để dời hành vi vào kiểu mới.
- **Khi bỏ qua:** truyền cả đối tượng thay vì giá trị có thể tạo phụ thuộc không mong muốn.

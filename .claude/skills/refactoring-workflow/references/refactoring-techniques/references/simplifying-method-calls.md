# Simplifying Method Calls (đơn giản hoá lời gọi hàm)

Nguồn: <https://refactoring.guru/refactoring/techniques/simplifying-method-calls>. Mục tiêu: giao diện hàm rõ ràng, ít tham số thừa, ít lộ ruột.

**Quy trình chung khi đổi chữ ký hàm công khai:** tạo hàm mới (sao chép hàm cũ với chữ ký mới) → để hàm cũ gọi hàm mới → chuyển dần người gọi → xoá hàm cũ (nếu là giao diện công khai thì đánh dấu deprecated). Kiểm lớp cha/lớp con có định nghĩa cùng hàm không. Trong repo: tìm người gọi bằng `rg -nw` và typecheck; RPC/DB xem ghi chú ở `SKILL.md`.

## Rename Method
- Tên không nói hàm làm gì (viết vội, hoặc chức năng đã lớn lên). Làm: tạo hàm tên mới, hàm cũ gọi sang, thay mọi tham chiếu, xoá cũ. Tên mới phản ánh việc hàm làm (`createOrder`, `renderCustomerInfo`).

## Add Parameter
- Hàm thiếu dữ liệu. Chọn giữa tham số mới và field mới: tham số hợp khi dữ liệu thay đổi thường xuyên hoặc thỉnh thoảng mới cần. **Cảnh báo:** thêm tham số dễ, bỏ khó, nên danh sách hay phình (Long Parameter List); nếu cần thêm tham số, xem dữ liệu có nên nằm ở chính module chủ thay vì truyền.

## Remove Parameter
- Tham số không dùng trong thân hàm. Mỗi tham số buộc người đọc phải hiểu nó; thêm "phòng khi cần sau" thường không bao giờ cần. Không dùng khi lớp cha/con cài đặt khác nhau và dùng tham số đó. Làm: theo quy trình chung (bản mới không có tham số).

## Separate Query from Modifier
- Hàm vừa trả giá trị vừa đổi trạng thái nhìn thấy được (field công khai, DB, file). Tách thành hai: một hàm truy vấn (gọi bao nhiêu lần cũng được), một hàm sửa đổi (Command Query Separation).
- **Cách làm:** (1) tạo hàm truy vấn trả giá trị hàm cũ trả; (2) hàm cũ chỉ trả kết quả của hàm truy vấn; (3) thay mọi lời gọi hàm cũ bằng lời gọi hàm sửa đổi **rồi** hàm truy vấn (giữ thứ tự để không đổi tác dụng khi dùng trong điều kiện); (4) bỏ phần trả giá trị khỏi hàm cũ.
- **Ngoại lệ chấp nhận được:** cần biết kết quả sau lệnh (số dòng bị xoá). Trong repo: hàm trong `domain/` là thuần (query); chỗ ghi nằm trong repository/transaction.

## Parameterize Method
- Nhiều hàm giống nhau chỉ khác giá trị/phép toán. Làm: (1) tạo hàm có tham số và đưa phần chung vào (Extract Method nếu chỉ phần nào đó giống); (2) thay giá trị khác biệt bằng tham số; (3) thay lời gọi cũ bằng lời gọi mới kèm tham số; (4) xoá hàm cũ.
- **Cảnh giác:** quá tay sinh hàm chung dài và rối; tham số bật/tắt chức năng sinh ra điều kiện lớn, khi đó dùng Replace Parameter with Explicit Methods.

## Replace Parameter with Explicit Methods
- Hàm chia thành nhiều phần, mỗi phần chạy theo giá trị tham số. Làm: tạo hàm riêng cho từng biến thể; hàm gốc gọi chúng theo tham số; thay lời gọi gốc bằng lời gọi biến thể; xoá hàm gốc khi hết người gọi. Dễ đọc hơn (`startEngine()` thay `setValue("engineEnabled", true)`).
- **Không dùng:** hàm ít đổi và hiếm khi thêm biến thể.

## Preserve Whole Object
- Lấy nhiều giá trị từ một đối tượng rồi truyền vào hàm. Truyền cả đối tượng: mã lấy dữ liệu nằm một chỗ (trong hàm), hàm cần thêm dữ liệu không phải sửa mọi người gọi.
- **Cách làm:** (1) tạo tham số cho đối tượng; (2) bỏ từng tham số cũ, thay bằng lời gọi lấy từ đối tượng, chạy test sau từng tham số; (3) xoá code lấy dữ liệu trước lời gọi.
- **Nhược điểm:** hàm kém linh hoạt (chỉ nhận đối tượng có giao diện đó) và có thể tạo phụ thuộc giữa module; trong TS, nhận kiểu hẹp (`Pick<…>`) để tránh phụ thuộc cả kiểu lớn.

## Replace Parameter with Method Call
- Tham số là kết quả của một truy vấn mà hàm tự gọi được. Làm: (1) bảo đảm code lấy giá trị không dùng tham số của hàm hiện tại; (2) nếu phức tạp hơn một lời gọi, Extract Method; (3) thay tham chiếu tham số bằng lời gọi lấy giá trị; (4) Remove Parameter.
- **Nhược điểm:** có thể cần tham số lại ngày mai.

## Introduce Parameter Object
- Nhiều hàm lặp cùng nhóm tham số. Làm: (1) tạo kiểu **bất biến** cho nhóm; (2) Add Parameter nhận đối tượng này, mọi nơi gọi truyền đối tượng; (3) bỏ từng tham số cũ, thay bằng field của đối tượng, test sau mỗi bước; (4) xem có dời hàm/hàm một phần vào kiểu mới (Move/Extract Method).
- **Cảnh báo:** nếu chỉ chuyển dữ liệu mà không có hành vi thì thành Data Class. **Trong TS:** `type FooParams = Readonly<{…}>` hoặc tham số đối tượng có tên (`{ a, b }`).

## Remove Setting Method
- Giá trị field chỉ đặt lúc tạo, không đổi. Làm: bảo đảm constructor nhận giá trị (thêm tham số nếu thiếu); tìm nơi gọi setter; nếu setter ngay sau constructor thì chuyển đối số vào lời gọi constructor; trong constructor dùng field trực tiếp; xoá setter. **Trong TS:** `readonly`.

## Hide Method
- Hàm không dùng ngoài lớp (hoặc chỉ trong cây kế thừa). Làm: tìm định kỳ hàm có thể ẩn (phân tích tĩnh, test bao phủ giúp); đặt phạm vi hẹp nhất có thể. **Trong TS:** không `export` thứ không cần; `index.ts` của feature chỉ xuất bề mặt cần thiết.

## Replace Constructor with Factory Method
- Constructor làm nhiều hơn gán field. Làm: (1) tạo hàm factory gọi constructor; (2) thay mọi lời gọi constructor bằng factory; (3) constructor private; (4) chuyển phần code không thuộc việc dựng đối tượng vào factory. Lợi: factory có tên rõ nghĩa, trả về lớp con hoặc đối tượng đã có (cần cho Change Value to Reference, Replace Type Code with Subclasses). **Trong TS:** hàm `createX(...)`.

## Replace Error Code with Exception
- Hàm trả mã đặc biệt để báo lỗi (tàn dư lập trình thủ tục). Làm, **mỗi lần một mã lỗi**: (1) bọc lời gọi trong `try/catch` thay vì kiểm mã; (2) trong hàm, ném exception thay vì trả mã; (3) cập nhật chữ ký/tài liệu về lỗi ném.
- **Cảnh báo:** đừng dùng exception để điều khiển luồng; chỉ báo lỗi hoặc tình huống nguy kịch. **Trong repo:** theo mẫu xử lý lỗi/`Result` đã có ở feature; không tự thêm mẫu mới. Không nuốt lỗi.

## Replace Exception with Test
- Ném/bắt exception ở nơi một điều kiện kiểm tra là đủ. Làm: (1) tạo điều kiện cho trường hợp biên đưa ra trước `try/catch`; (2) chuyển code trong `catch` vào điều kiện; (3) trong `catch` ném exception thường rồi chạy test; (4) không có exception nào còn bị ném thì bỏ `try/catch`. Exception dành cho bất thường thật sự, không thay thế kiểm tra.

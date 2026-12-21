# Behavioral patterns (giao tiếp và chia trách nhiệm)

Nguồn: <https://refactoring.guru/design-patterns/behavioral-patterns>. **Bốn cách nối bên gửi và bên nhận:** Chain of Responsibility (qua chuỗi, đến khi có bên xử lý), Command (nối một chiều), Mediator (bỏ kết nối trực tiếp, qua trung gian), Observer (bên nhận đăng ký/huỷ động).

## Chain of Responsibility
- **Ý định:** chuyển yêu cầu dọc một chuỗi bộ xử lý; mỗi bộ tự quyết xử lý hay chuyển tiếp.
- **Dùng khi:** nhiều loại yêu cầu xử lý khác nhau mà loại và thứ tự chưa biết trước; phải chạy vài bộ xử lý theo thứ tự nhất định; tập bộ xử lý và thứ tự đổi lúc chạy.
- **Cách làm:** (1) giao diện handler với hàm xử lý; (2) biến yêu cầu thành đối tượng truyền vào (linh hoạt nhất); (3) lớp handler cơ sở giữ tham chiếu handler kế (mặc định chuyển tiếp nếu còn); (4) handler cụ thể quyết định (a) có xử lý không, (b) có chuyển tiếp không; (5) client tự ráp chuỗi hoặc nhận chuỗi dựng sẵn. Client phải chịu được: chuỗi một mắt xích; yêu cầu dừng giữa chừng; yêu cầu tới cuối mà chưa được xử lý.
- **Ưu:** kiểm soát thứ tự; tách bên gọi và bên làm (SRP); thêm handler không sửa client (OCP). **Nhược:** có yêu cầu không ai xử lý.
- **Khác Decorator:** CoR handler độc lập và có thể dừng truyền; decorator mở rộng hành vi và không cắt luồng.
- **Trong repo:** mảng hàm `(ctx, next) => …` (middleware), pipeline xác thực/kiểm tra; ví dụ chuỗi quy tắc kiểm tra dữ liệu nhập.

## Command
- **Ý định:** biến một yêu cầu thành đối tượng độc lập chứa mọi thông tin về nó.
- **Dùng khi:** muốn tham số hoá đối tượng bằng thao tác (menu, nút); xếp hàng/lên lịch/chạy từ xa/serialize thao tác; cài thao tác có thể hoàn tác (undo/redo bằng ngăn xếp lệnh đã chạy kèm bản sao lưu trạng thái, hoặc thực hiện thao tác ngược để đỡ tốn RAM).
- **Cách làm:** (1) giao diện command với một hàm thực thi; (2) mỗi yêu cầu thành lớp command, giữ tham số và tham chiếu tới receiver; (3) bên gửi giữ command, chỉ nói chuyện qua giao diện; (4) bên gửi chạy command thay vì gọi receiver trực tiếp; (5) client khởi tạo theo thứ tự receiver → command → sender.
- **Ưu:** tách bên gọi khỏi bên làm; thêm command không sửa code cũ; undo/redo; hoãn thực thi; ghép nhiều lệnh đơn thành lệnh phức. **Nhược:** thêm một tầng giữa sender và receiver.
- **Khác Strategy:** Command biến thao tác bất kỳ thành đối tượng để hoãn/xếp hàng/lưu lịch sử; Strategy là các cách khác nhau làm cùng một việc. Memento đi cùng cho undo.
- **Trong repo:** đối tượng dữ liệu `{ type, payload }` + hàm xử lý (reducer-style); hàng đợi thay đổi chờ tải lên của PowerSync cùng tinh thần (thao tác được lưu rồi chạy sau). Không biến mọi lời gọi hàm thành command.

## Iterator
- **Ý định:** duyệt phần tử của tập hợp mà không lộ cấu trúc bên trong.
- **Dùng khi:** tập hợp có cấu trúc phức tạp muốn giấu; giảm lặp code duyệt; cần duyệt nhiều kiểu cấu trúc hoặc kiểu chưa biết trước.
- **Cách làm:** (1) giao diện iterator (ít nhất lấy phần tử kế); (2) giao diện collection có hàm tạo iterator; (3) iterator cụ thể gắn với một collection; (4) collection cài giao diện; (5) thay code duyệt trong client bằng iterator.
- **Ưu:** SRP, OCP; duyệt song song (mỗi iterator giữ trạng thái riêng), tạm dừng rồi tiếp tục. **Nhược:** thừa với tập hợp đơn giản; có thể kém hiệu quả hơn duyệt trực tiếp cấu trúc chuyên biệt.
- **Trong repo:** ngôn ngữ đã có sẵn (`Iterable`, `for…of`, generator `function*`); chỉ viết generator cho duyệt phức tạp như cây. Duyệt cây Composite đi kèm.

## Mediator
- **Ý định:** giảm phụ thuộc chằng chịt giữa các đối tượng bằng cách bắt chúng giao tiếp qua một đối tượng trung gian.
- **Dùng khi:** khó đổi một lớp vì dính chặt nhiều lớp khác; không tái dùng được thành phần vì phụ thuộc thành phần khác; đang tạo hàng đống lớp con chỉ để tái dùng hành vi cơ bản ở ngữ cảnh khác.
- **Cách làm:** (1) xác định nhóm lớp dính chặt cần độc lập hơn; (2) giao diện mediator (thường một hàm nhận thông báo từ thành phần); (3) mediator cụ thể giữ tham chiếu mọi thành phần; (4) thành phần giữ tham chiếu mediator (thường truyền ở constructor); (5) thành phần gọi hàm thông báo của mediator thay vì gọi nhau; mọi logic gọi thành phần khác dời vào mediator.
- **Ưu:** gom giao tiếp một chỗ (SRP); thêm mediator không sửa thành phần (OCP); giảm ghép nối; tái dùng thành phần. **Nhược:** mediator dễ thành God Object.
- **Khác Observer:** Mediator tập trung và bỏ phụ thuộc lẫn nhau; Observer lập kết nối một chiều, động; mediator hay cài bằng observer.
- **Trong repo:** hook/store điều phối trung tâm cho một màn nhiều thành phần (form nhiều ô phụ thuộc nhau); đừng dồn mọi thứ vào một store toàn app.

## Memento
- **Ý định:** lưu và khôi phục trạng thái cũ của đối tượng mà không lộ chi tiết cài đặt.
- **Dùng khi:** cần chụp trạng thái để quay lại (kể cả undo); đọc trực tiếp field/getter sẽ phá đóng gói (đối tượng tự tạo snapshot, bên ngoài không đọc được).
- **Cách làm:** (1) xác định originator; (2) lớp memento mirror các field cần lưu; **bất biến**, nhận dữ liệu một lần qua constructor; (3) giấu memento (lồng trong originator hoặc đưa giao diện rỗng ra ngoài); (4) originator có hàm tạo memento và hàm khôi phục từ memento; (5) caretaker (lệnh, lịch sử...) biết khi nào xin memento, lưu thế nào, khi nào khôi phục.
- **Ưu:** snapshot không phá đóng gói; caretaker giữ lịch sử, originator gọn hơn. **Nhược:** tốn RAM nếu tạo quá nhiều; caretaker phải theo dõi vòng đời để huỷ cái cũ; ngôn ngữ động (JS, Python, PHP) không bảo đảm snapshot không bị sửa.
- **Trong repo:** snapshot là dữ liệu thuần, bất biến (`Readonly`, đóng băng hoặc sao chép); ví dụ `study_sessions.state` lưu snapshot để resume phiên học (không quyết định SRS), nơi nào đổi cấu trúc snapshot phải sửa cả Zod và SQL. Đối tượng đơn giản thì Prototype/spread thay Memento được.

## Observer
- **Ý định:** cơ chế đăng ký: một đối tượng phát sự kiện, nhiều đối tượng nghe được thông báo.
- **Dùng khi:** đổi trạng thái đối tượng này có thể kéo theo đổi đối tượng khác mà tập đối tượng đó chưa biết trước hoặc thay đổi động; một số đối tượng chỉ cần theo dõi trong thời gian hạn chế.
- **Cách làm:** (1) tách logic thành phần cốt lõi độc lập (publisher) và phần phản ứng (subscriber); (2) giao diện subscriber (ít nhất một hàm); (3) giao diện publisher với hàm thêm/bỏ subscriber; (4) quyết định nơi giữ danh sách (cơ sở chung hoặc composition); (5) publisher cụ thể thông báo mỗi khi có chuyện quan trọng; (6) subscriber cài hàm cập nhật (nhận dữ liệu qua tham số hoặc tự lấy từ publisher); (7) client tạo subscriber và đăng ký.
- **Ưu:** OCP; lập quan hệ lúc chạy. **Nhược:** thứ tự thông báo không đảm bảo.
- **Trong repo:** state/context của React, `useSyncExternalStore`, watch của PowerSync, subscribe của Zustand; **nhớ huỷ đăng ký** khi unmount để tránh rò. Business logic không nằm trong callback; callback chỉ gọi hàm thuần ở `domain/`. Khi "mọi thứ phát cho mọi thứ", cân nhắc Mediator.

## State
- **Ý định:** đối tượng đổi hành vi khi trạng thái bên trong đổi, như thể đổi lớp.
- **Dùng khi:** hành vi phụ thuộc trạng thái, nhiều trạng thái, mã theo trạng thái đổi thường xuyên; lớp bị "ô nhiễm" bởi điều kiện lớn theo giá trị field; nhiều code trùng giữa các trạng thái/chuyển trạng thái của máy trạng thái viết bằng điều kiện.
- **Cách làm:** (1) chọn lớp context; (2) giao diện state, chỉ gồm hàm có hành vi phụ thuộc trạng thái; (3) mỗi trạng thái một lớp, chuyển code liên quan từ context vào; (4) context giữ tham chiếu state hiện tại và có hàm đổi; (5) thay điều kiện trong context bằng lời gọi hàm của state; (6) chuyển trạng thái bằng cách đặt đối tượng state mới (trong context hoặc trong các state).
- **Ưu:** SRP, OCP; context gọn, bỏ điều kiện máy trạng thái. **Nhược:** thừa nếu ít trạng thái hoặc hiếm đổi.
- **Trong repo:** union phân biệt (`{ status: 'idle' | 'loading' | 'error' | … }`) + hàm `transition(state, event)` hoặc reducer, kiểm tra đủ nhánh bằng `never`; chỉ lên mô hình nhiều đối tượng khi mỗi trạng thái có nhiều hành vi riêng. Là đích của Replace Type Code with State/Strategy. Mở rộng của Strategy (state biết nhau và tự chuyển).

## Strategy
- **Ý định:** định nghĩa họ thuật toán, tách mỗi cái ra riêng và cho hoán đổi được.
- **Dùng khi:** muốn dùng các biến thể của thuật toán và đổi lúc chạy; nhiều lớp giống nhau chỉ khác cách thực hiện một hành vi; cô lập nghiệp vụ khỏi chi tiết thuật toán; thay điều kiện lớn chọn biến thể thuật toán.
- **Cách làm:** (1) tìm thuật toán hay đổi (hay là điều kiện lớn chọn biến thể); (2) giao diện strategy chung; (3) mỗi thuật toán một lớp theo giao diện; (4) context giữ tham chiếu strategy và hàm đặt lại; (5) client gán strategy phù hợp cho context.
- **Ưu:** đổi thuật toán lúc chạy; cô lập chi tiết; composition thay kế thừa; OCP. **Nhược:** thừa nếu chỉ có vài thuật toán hiếm đổi; client phải biết khác biệt để chọn.
- **Ghi chú của sách:** ngôn ngữ có kiểu hàm thì cài bằng hàm ẩn danh, **không cần lớp**.
- **Trong repo:** truyền hàm (`sortBy: (a, b) => number`), bảng `Record<Mode, (input) => Output>`; áp dụng cho chế độ học/chấm điểm/lọc. Khác Template Method (kế thừa, đổi từng bước) và Command (biến thao tác thành đối tượng).

## Template Method
- **Ý định:** định nghĩa khung thuật toán ở lớp cha và cho lớp con ghi đè các bước cụ thể mà không đổi cấu trúc.
- **Dùng khi:** cho client mở rộng chỉ một số bước của thuật toán; nhiều lớp có thuật toán gần giống nhau, chỉ khác chút ít (kéo bước giống lên lớp cha để hết trùng).
- **Cách làm:** (1) phân tích thuật toán thành các bước, bước chung và bước riêng; (2) lớp cha abstract với hàm template và các hàm bước abstract (bước có thể có cài đặt mặc định); (3) cân nhắc thêm "hook" giữa các bước chính; (4) mỗi biến thể một lớp con cài các bước.
- **Ưu:** client chỉ ghi đè phần cần; kéo code trùng lên lớp cha. **Nhược:** khung cứng giới hạn client; có thể vi phạm Liskov nếu lớp con triệt tiêu bước mặc định; nhiều bước thì khó bảo trì.
- **Quan hệ:** Factory Method là Template Method chuyên biệt; Strategy dùng composition còn Template Method dùng kế thừa.
- **Trong repo:** hàm bậc cao nhận các bước làm tham số: `runFlow({ prepare, execute, finish })`; đây là hướng của Form Template Method trong `refactoring-techniques`.

## Visitor
- **Ý định:** tách thuật toán khỏi các đối tượng mà nó tác động lên.
- **Dùng khi:** cần thao tác trên mọi phần tử của cấu trúc phức tạp (cây) có nhiều loại phần tử; dọn hành vi phụ trợ khỏi lớp nghiệp vụ chính; hành vi chỉ có nghĩa ở một số lớp trong cây.
- **Cách làm:** (1) giao diện visitor với một hàm "visit" cho mỗi lớp phần tử; (2) giao diện element với hàm `accept(visitor)`; (3) mỗi phần tử cài `accept` chuyển tới hàm visit đúng loại của visitor (double dispatch); (4) mỗi hành vi mới là một visitor cụ thể; (5) client tạo visitor và truyền vào phần tử.
- **Ưu:** thêm hành vi mới mà không sửa các lớp phần tử (OCP); gom các phiên bản của một hành vi một chỗ (SRP); visitor tích luỹ thông tin khi duyệt. **Nhược:** thêm/xoá lớp phần tử phải cập nhật mọi visitor; visitor có thể thiếu quyền truy cập thành viên private.
- **Trong repo:** với union phân biệt, một hàm `switch (node.kind)` có kiểm tra đủ nhánh (`never`) **chính là** Visitor gọn; thêm kind mới thì compiler báo mọi nơi thiếu nhánh. Chọn hướng đó thay vì `accept`/`visit`.

# Structural patterns (ghép cấu trúc)

Nguồn: <https://refactoring.guru/design-patterns/structural-patterns>.

## Adapter
- **Ý định:** cho các đối tượng có giao diện không khớp làm việc với nhau.
- **Dùng khi:** muốn dùng một lớp có sẵn nhưng giao diện không khớp mã của mình (thư viện bên thứ ba, legacy); muốn tái dùng nhiều lớp con thiếu một chức năng chung không thêm vào lớp cha được (bọc vào adapter thay vì nhân bản code).
- **Cách làm:** (1) có ít nhất hai bên giao diện không khớp: service không sửa được và client; (2) khai báo giao diện client; (3) lớp adapter theo giao diện đó; (4) field giữ service (thường truyền qua constructor); (5) cài từng hàm của giao diện client, chuyển phần việc thật cho service, adapter chỉ đổi giao diện/định dạng dữ liệu; (6) client dùng adapter qua giao diện client.
- **Ưu:** tách code chuyển đổi khỏi nghiệp vụ (SRP); thêm adapter không sửa client (OCP). **Nhược:** thêm lớp/giao diện; đôi khi sửa luôn service dễ hơn.
- **Trong repo:** module bọc ở `infrastructure/` (spreadsheet, PowerSync, Supabase, media R2) đưa API thư viện về giao diện của app; `domain/` không import API thư viện.

## Bridge
- **Ý định:** tách một lớp lớn (hoặc cụm lớp liên quan) thành hai cây độc lập: trừu tượng và cài đặt.
- **Dùng khi:** lớp nguyên khối có nhiều biến thể của một chức năng (nhiều loại DB); cần mở rộng theo nhiều chiều độc lập (hình × màu); cần đổi cài đặt lúc chạy.
- **Cách làm:** (1) xác định các chiều trực giao (trừu tượng/nền tảng, miền/hạ tầng, giao diện/cài đặt); (2) định nghĩa thao tác client cần ở lớp trừu tượng; (3) giao diện cài đặt chung cho các nền tảng; (4) lớp cài đặt cụ thể; (5) trừu tượng giữ tham chiếu tới cài đặt và uỷ quyền; (6) biến thể mức cao thì mở rộng lớp trừu tượng; (7) client truyền cài đặt vào constructor của trừu tượng.
- **Ưu:** độc lập nền tảng; client chỉ thấy trừu tượng; OCP; SRP. **Nhược:** phức tạp thừa nếu áp vào lớp vốn gắn kết cao.
- **Khác Adapter:** Bridge thiết kế từ đầu; Adapter vá cái có sẵn.
- **Trong repo:** hàm/component nhận implementation làm tham số (ví dụ logic học độc lập nền tảng lưu trữ); không tạo hai cây lớp.

## Composite
- **Ý định:** ghép đối tượng thành cây và làm việc với cả cây như với một đối tượng đơn.
- **Dùng khi:** có cấu trúc dạng cây; muốn đối xử lá và nhánh đồng nhất.
- **Cách làm:** (1) mô hình cốt lõi biểu diễn được dạng cây (lá và container); (2) giao diện component với các hàm có nghĩa cho cả lá và container; (3) lớp lá; (4) lớp container giữ mảng con kiểu component, uỷ quyền phần lớn việc cho con; (5) hàm thêm/xoá con (đặt trong giao diện chung thì lá có hàm rỗng: vi phạm ISP nhưng client đồng nhất).
- **Ưu:** dùng đa hình và đệ quy thuận tiện; thêm loại phần tử không sửa code cũ. **Nhược:** khó có giao diện chung cho phần tử quá khác nhau, dễ khái quát hoá quá mức.
- **Phối hợp:** Builder dựng cây; Iterator duyệt; Visitor thao tác trên cả cây; Chain of Responsibility đi ngược lên gốc; Flyweight cho lá dùng chung; giống Decorator về cấu trúc (Decorator một con và thêm trách nhiệm).
- **Trong repo:** kiểu đệ quy (`type Node = { children: Node[] }`) + hàm đệ quy thuần trong `domain/`; component đệ quy cho cây. Ví dụ bản chất cây: bộ thẻ có bộ con.

## Decorator
- **Ý định:** gắn thêm hành vi cho đối tượng bằng cách bọc nó trong đối tượng bọc chứa hành vi đó.
- **Dùng khi:** cần thêm hành vi lúc chạy mà không phá code đang dùng đối tượng; không mở rộng bằng kế thừa được (lớp `final`, hoặc tổ hợp tính năng làm bùng nổ lớp con).
- **Cách làm:** (1) miền nghiệp vụ biểu diễn được như một thành phần chính cộng nhiều lớp tuỳ chọn; (2) giao diện component chung; (3) component cụ thể với hành vi gốc; (4) lớp decorator cơ sở giữ tham chiếu tới đối tượng được bọc (kiểu giao diện); (5) decorator cụ thể chạy hành vi của nó trước/sau lời gọi vào đối tượng bọc; (6) client tự tạo và xếp chồng.
- **Ưu:** mở rộng không tạo lớp con; thêm/bớt lúc chạy; kết hợp nhiều hành vi; SRP. **Nhược:** khó gỡ một lớp ở giữa chồng; kết quả phụ thuộc thứ tự lớp; cấu hình lớp ban đầu xấu.
- **Trong repo:** hàm bọc hàm (`withRetry(fn)`, `withLogging(fn)`), HOC, hook bọc hook, middleware. Kiểm tra thứ tự lồng. Phân biệt: Decorator đổi "vỏ", Strategy đổi "ruột".

## Facade
- **Ý định:** một giao diện đơn giản cho thư viện/framework hoặc hệ con phức tạp.
- **Dùng khi:** cần giao diện hạn chế nhưng đơn giản tới hệ con phức tạp; muốn chia hệ con thành tầng và chỉ cho nói chuyện qua facade.
- **Cách làm:** (1) xem có thể đưa giao diện đơn giản hơn không (client độc lập khỏi nhiều lớp của hệ con); (2) cài giao diện đó trong lớp facade chuyển lời gọi tới đối tượng hệ con, lo khởi tạo và vòng đời; (3) cho mọi client đi qua facade; (4) facade quá to thì tách facade tinh hơn.
- **Ưu:** cô lập code khỏi độ phức tạp hệ con. **Nhược:** facade có thể thành "god object" dính tới mọi lớp.
- **Khác Adapter** (Adapter sửa giao diện sẵn có của một đối tượng, Facade định nghĩa giao diện mới cho cả hệ con); **khác Mediator** (hệ con không biết facade).
- **Trong repo:** `index.ts` của feature là facade cho phần còn lại của app (luật: feature khác chỉ import qua `@/features/<x>`); hook tổng hợp nhiều nguồn dữ liệu. Tránh để nó phình thành god object, chia theo ngữ cảnh sử dụng.

## Flyweight
- **Ý định:** chứa nhiều đối tượng hơn trong RAM bằng cách chia sẻ phần trạng thái chung thay vì lưu trọn vẹn ở từng đối tượng.
- **Dùng khi:** **chỉ khi** chương trình phải xử lý số lượng đối tượng cực lớn gần cạn RAM và chúng có phần dữ liệu trùng. Lợi ích phụ thuộc mạnh vào ngữ cảnh.
- **Cách làm:** (1) tách field thành trạng thái nội tại (bất biến, trùng giữa nhiều đối tượng) và ngoại lai (riêng từng ngữ cảnh); (2) giữ phần nội tại trong lớp, chỉ gán trong constructor; (3) các hàm dùng phần ngoại lai nhận thêm tham số; (4) tuỳ chọn factory quản lý pool flyweight; (5) client lưu hoặc tính trạng thái ngoại lai.
- **Ưu:** tiết kiệm RAM khi có hàng loạt đối tượng giống nhau. **Nhược:** đổi RAM lấy CPU; code phức tạp, người mới khó hiểu vì sao tách thế.
- **Khác Singleton:** Flyweight có nhiều thể hiện bất biến theo trạng thái nội tại.
- **Trong repo:** hầu như không cần (danh sách dài đã có ảo hoá/phân trang); dữ liệu bất biến dùng chung qua hằng/bảng tra là đủ. Không áp khi chưa đo được vấn đề bộ nhớ.

## Proxy
- **Ý định:** một đối tượng thay thế/giữ chỗ cho đối tượng khác và kiểm soát truy cập, có thể làm việc trước/sau khi chuyển lời gọi.
- **Dạng thường gặp:** virtual (khởi tạo lười), protection (kiểm quyền), remote (đại diện dịch vụ ở xa), logging, caching, smart reference (giải phóng khi không ai dùng).
- **Cách làm:** (1) nếu chưa có giao diện dịch vụ thì tạo một giao diện để proxy và service thay thế được cho nhau; (2) lớp proxy giữ tham chiếu dịch vụ (thường tự tạo và quản lý vòng đời); (3) cài hàm proxy theo mục đích rồi uỷ quyền cho dịch vụ; (4) cân nhắc hàm tạo quyết định trả proxy hay dịch vụ thật; (5) cân nhắc khởi tạo lười.
- **Ưu:** kiểm soát dịch vụ mà client không biết; quản lý vòng đời; chạy được cả khi dịch vụ chưa sẵn sàng; OCP. **Nhược:** thêm lớp; phản hồi có thể chậm hơn.
- **Khác Adapter/Decorator:** Proxy giữ **cùng giao diện**.
- **Trong repo:** hàm bọc cùng chữ ký quanh một service (cache kết quả, log, kiểm quyền); quyền thật vẫn do RLS ở server, giao diện chỉ ẩn/hiện; không dùng proxy phía client như "bảo mật".

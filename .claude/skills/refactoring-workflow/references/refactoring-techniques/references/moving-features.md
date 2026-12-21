# Moving Features between Objects (dời chức năng giữa các module)

Nguồn: <https://refactoring.guru/refactoring/techniques/moving-features-between-objects>. Trong repo: "lớp/đối tượng" đọc là module/kiểu + hàm; tuân hướng import của `folder-architecture`.

## Move Method
- **Khi dùng:** hàm dùng nhiều ở module khác hơn module của nó; hoặc dời để giảm phụ thuộc của nơi gọi.
- **Cách làm:** (1) xem các thứ hàm dùng trong module cũ; thứ nào chỉ hàm này dùng thì dời theo, còn thứ khác cũng dùng thì cân nhắc dời cả những hàm kia; (2) kiểm hàm không bị khai báo ở lớp cha/lớp con (nếu có, cần đa hình ở nơi nhận); (3) khai báo hàm ở nơi nhận (có thể đổi tên cho hợp); (4) quyết định cách tham chiếu tới nơi nhận (đã có field/hàm trả về chưa); (5) biến hàm cũ thành lời gọi sang hàm mới; (6) nếu xoá hẳn được thì thay lời gọi cũ bằng lời gọi mới.

## Move Field
- **Khi dùng:** field dùng ở module khác nhiều hơn module của nó; hay xảy ra khi Extract Class. Quy tắc: để field cạnh các hàm dùng nó (hoặc cạnh phần lớn các hàm đó).
- **Cách làm:** (1) field công khai thì trước hết đóng gói (Encapsulate Field); (2) tạo field tương đương cùng cách truy cập ở nơi nhận; (3) quyết định cách tham chiếu tới nơi nhận; (4) thay mọi tham chiếu field cũ bằng truy cập ở nơi mới (nếu không private thì xử lý cả lớp cha/con); (5) xoá field cũ.

## Extract Class
- **Khi dùng:** một module làm việc của hai; dấu hiệu là Large Class/Divergent Change. Tuân Single Responsibility.
- **Cách làm:** (1) quyết định rõ cách chia trách nhiệm; (2) tạo module mới chứa phần đó; (3) lập liên hệ cũ→mới (tốt nhất một chiều); (4) dùng Move Field và Move Method cho từng phần; **bắt đầu từ phần private, dời ít một, chạy test sau mỗi lần**; (5) xong thì xem lại, đổi tên module cũ nếu đã đổi trách nhiệm, xem còn quan hệ hai chiều không; (6) quyết định mức lộ ra ngoài của module mới (ẩn hẳn hay công khai).
- **Lưu ý:** làm quá tay thì phải Inline Class.

## Inline Class
- **Khi dùng:** module gần như không làm gì và không có kế hoạch thêm việc.
- **Cách làm:** (1) ở nơi nhận, tạo các field/hàm công khai tương ứng, chuyển tiếp sang module nguồn; (2) thay mọi tham chiếu module nguồn bằng của nơi nhận; (3) chạy test, rồi Move Method/Move Field dời hết phần còn lại; (4) xoá module nguồn.

## Hide Delegate
- **Khi dùng:** client lấy đối tượng B từ A rồi gọi hàm của B (chuỗi gọi làm client phụ thuộc cấu trúc nội bộ).
- **Cách làm:** (1) với mỗi hàm của B client dùng, tạo hàm ở A chuyển tiếp sang B; (2) đổi client gọi hàm của A; (3) nếu client không còn cần B thì bỏ hàm lộ B khỏi A.
- **Lưu ý:** tạo quá nhiều hàm chuyển tiếp thì A thành Middle Man.

## Remove Middle Man
- **Khi dùng:** module có quá nhiều hàm chỉ chuyển tiếp; hoặc mỗi khi B thêm tính năng lại phải thêm hàm chuyển tiếp ở A.
- **Cách làm:** (1) tạo hàm truy cập đối tượng B từ A; (2) thay các lời gọi hàm chuyển tiếp bằng lời gọi trực tiếp sang B.

## Introduce Foreign Method
- **Khi dùng:** lớp tiện ích/thư viện thiếu hàm bạn cần và bạn không thêm vào được.
- **Cách làm:** (1) tạo hàm mới ở module client; (2) cho nó một tham số nhận đối tượng thư viện (nếu client có sẵn đối tượng thì không cần); (3) chuyển code liên quan vào, thay chỗ cũ bằng lời gọi; (4) đánh dấu hàm là "foreign method" bằng comment ngắn kèm gợi ý chuyển vào nơi đúng nếu có thể.
- **Lợi ích:** bỏ trùng lặp dù đặt hơi sai chỗ. Nếu dùng nhiều nơi, gói vào một wrapper.

## Introduce Local Extension
- **Khi dùng:** thiếu nhiều hàm ở thư viện, không sửa được.
- **Cách làm:** (1) tạo lớp mở rộng: lớp con của lớp tiện ích (dễ hơn nhưng có thể bị `final` chặn) hoặc wrapper (nhiều việc hơn: field giữ đối tượng gốc và các hàm chuyển tiếp); (2) constructor nhận tham số như lớp gốc, thêm constructor "chuyển đổi" chỉ nhận đối tượng gốc; (3) thêm hàm mới, dời foreign methods từ nơi khác vào; (4) thay chỗ dùng lớp gốc bằng lớp mở rộng.
- **Trong repo:** wrapper là một module nhỏ trong `shared/lib/` hoặc `infrastructure/…`, không kế thừa lớp thư viện.

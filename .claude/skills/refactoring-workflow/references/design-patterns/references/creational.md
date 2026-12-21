# Creational patterns (cách tạo đối tượng)

Nguồn: <https://refactoring.guru/design-patterns/creational-patterns>. Quan hệ chung: thường bắt đầu bằng Factory Method (đơn giản, tuỳ biến bằng kế thừa) rồi tiến tới Abstract Factory, Prototype hoặc Builder (linh hoạt hơn, phức tạp hơn) khi cần. Abstract Factory, Builder, Prototype đều có thể cài như Singleton.

## Factory Method
- **Ý định:** một hàm tạo đối tượng mà lớp con/người dùng quyết định loại cụ thể, mã dùng sản phẩm không biết lớp cụ thể.
- **Dùng khi:** chưa biết trước loại và phụ thuộc của đối tượng cần làm việc; muốn người dùng thư viện/framework mở rộng thành phần bên trong; muốn tái dùng đối tượng thay vì dựng lại (pool), vì constructor luôn trả đối tượng mới còn hàm thì có thể trả đối tượng có sẵn.
- **Cách làm:** (1) mọi sản phẩm theo cùng một giao diện; (2) thêm hàm factory vào lớp tạo, kiểu trả về là giao diện chung; (3) thay mọi chỗ gọi constructor sản phẩm trong lớp tạo bằng lời gọi factory (có thể tạm thêm tham số chọn loại); (4) tạo lớp con tạo cho từng loại sản phẩm và ghi đè factory; quá nhiều loại thì dùng lại tham số điều khiển; (5) factory gốc còn rỗng thì để abstract.
- **Ưu:** không dính chặt giữa nơi tạo và sản phẩm cụ thể; code tạo gom một chỗ (SRP); thêm sản phẩm không sửa code cũ (OCP). **Nhược:** nhiều lớp con nếu áp vào chỗ chưa có cây lớp tạo.
- **Trong repo:** `createX(kind, …)` kèm bảng tra `Record<Kind, Factory>`; lợi ích chính là một nơi duy nhất biết các loại cụ thể. Tương ứng kỹ thuật Replace Constructor with Factory Method.

## Abstract Factory
- **Ý định:** tạo cả **họ** đối tượng liên quan mà không nêu lớp cụ thể.
- **Dùng khi:** mã làm việc với nhiều họ sản phẩm liên quan và không muốn phụ thuộc lớp cụ thể; một lớp có nhiều factory method làm mờ trách nhiệm chính của nó.
- **Cách làm:** (1) lập ma trận loại sản phẩm × biến thể; (2) khai báo giao diện trừu tượng cho từng loại sản phẩm; (3) giao diện abstract factory với hàm tạo cho từng loại; (4) mỗi biến thể một factory cụ thể; (5) nơi khởi tạo chọn factory theo cấu hình/môi trường và truyền cho mọi nơi cần tạo sản phẩm; (6) thay các lời gọi constructor trực tiếp bằng hàm của factory.
- **Ưu:** sản phẩm từ một factory tương thích nhau; ít dính chặt; SRP; OCP. **Nhược:** nhiều interface và lớp mới.
- **Khác Builder:** Abstract Factory trả sản phẩm ngay, Builder cho chạy thêm bước dựng trước khi lấy. Có thể thay Facade khi chỉ cần giấu cách tạo.
- **Trong repo:** một object `{ makeA, makeB }` theo môi trường (thật/giả cho test, nền tảng) truyền vào; không tạo cây lớp.

## Builder
- **Ý định:** dựng đối tượng phức tạp từng bước, cùng một quy trình cho các biểu diễn khác nhau.
- **Dùng khi:** thoát "constructor kính viễn vọng" (nhiều tham số tuỳ chọn); cần nhiều biểu diễn của một sản phẩm với các bước giống nhau; dựng cây Composite hoặc đối tượng lồng nhau (bước có thể gọi đệ quy, sản phẩm chưa xong không bị lộ).
- **Cách làm:** (1) xác định các bước dựng chung; (2) khai báo trong giao diện builder; (3) mỗi biểu diễn một builder cụ thể; (4) hàm lấy kết quả (không đặt trong giao diện chung nếu các sản phẩm khác kiểu); (5) cân nhắc "director" đóng gói các công thức dựng; (6) client tạo builder và director, lấy kết quả từ director khi cùng giao diện, không thì từ builder.
- **Ưu:** dựng từng bước, hoãn bước, đệ quy; tái dùng code dựng; tách code dựng khỏi nghiệp vụ. **Nhược:** thêm nhiều lớp.
- **Trong repo:** options object có giá trị mặc định thường đủ thay Builder; fixture/test data dựng bằng hàm `buildX(overrides)`; chỉ viết builder đầy đủ khi dựng cấu trúc nhiều bước, có thứ tự.

## Prototype
- **Ý định:** sao chép đối tượng có sẵn mà không phụ thuộc lớp của nó.
- **Dùng khi:** mã không được phụ thuộc lớp cụ thể của thứ cần copy (đối tượng từ mã bên thứ ba); muốn bớt các lớp con chỉ khác cách khởi tạo (dùng bộ mẫu cấu hình sẵn rồi nhân bản).
- **Cách làm:** (1) giao diện prototype có hàm `clone`; (2) constructor nhận đối tượng cùng lớp để sao chép giá trị mọi field; (3) hàm `clone` thường một dòng gọi constructor đó, mỗi lớp con phải tự ghi đè; (4) tuỳ chọn: registry các prototype hay dùng (tra theo tiêu chí); (5) thay lời gọi constructor lớp con bằng registry/factory.
- **Ưu:** nhân bản không dính lớp cụ thể; bỏ code khởi tạo lặp; thay thế kế thừa cho preset cấu hình. **Nhược:** đối tượng có tham chiếu vòng rất khó sao chép.
- **Trong repo:** spread/`structuredClone`/hàm `withX(base, patch)` trên dữ liệu bất biến; có khi thay được Memento với đối tượng đơn giản.

## Singleton
- **Ý định:** bảo đảm một lớp chỉ có một thể hiện và có một điểm truy cập toàn cục.
- **Hai việc cùng lúc** (vi phạm SRP): kiểm soát số thể hiện (hợp với tài nguyên dùng chung như kết nối DB, file) và cung cấp truy cập toàn cục an toàn hơn biến global.
- **Cách làm:** (1) field static private giữ thể hiện; (2) hàm static công khai lấy thể hiện, khởi tạo lười; (3) constructor private; (4) thay mọi chỗ gọi constructor bằng hàm static.
- **Ưu:** chắc chắn một thể hiện; truy cập toàn cục; khởi tạo lười. **Nhược:** vi phạm SRP; che thiết kế tồi (thành phần biết quá nhiều về nhau); cần xử lý riêng khi đa luồng; khó unit test (khó mock, khó đổi trạng thái giữa các test).
- **Trong repo:** kết nối PowerSync **không** là singleton toàn cục: `createPowerSyncDatabase()` (`infrastructure/powersync/database.ts`) là hàm factory, và `app/providers/sync-provider.tsx` giữ một thể hiện rồi chia sẻ qua React context. Đây là mẫu nên noi theo cho tài nguyên "một thể hiện": tạo bằng factory, một nơi sở hữu vòng đời, truyền xuống bằng context/tham số thay vì `export const`. Module ES vẫn là singleton ngầm (mọi import cùng một thể hiện), nên chỉ đặt ở module cấp cao nhất những thứ không có trạng thái đổi được. Test `.ts` dùng chung module trong một worker (`isolate: false` ở `vite.config.ts`), nên state module-level dễ rò giữa các file test. Repo chưa có hook reset dùng chung (`tests/setup.ts` chỉ dọn DOM); cách đã có là `vi.resetModules()` trong test (`features/study/ui/review-pager.test.tsx`).

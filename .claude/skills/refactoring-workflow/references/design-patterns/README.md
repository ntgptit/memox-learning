> Tài liệu tham chiếu của skill `refactoring-workflow` (trước 2026-12-08 là skill `design-patterns` riêng).

# Design patterns

Nguồn: <https://refactoring.guru/design-patterns> (viết lại bằng lời của repo; xem URL từng nhóm ở file tham chiếu). Pattern là **bản thiết kế chung cho một vấn đề lặp lại**, không phải đoạn code chép được và không phải thuật toán có bước cố định. Nó cũng là ngôn ngữ chung: nói "đây là Adapter" thì cả nhóm hiểu ngay.

Làm cùng `refactoring-workflow`/`refactoring-techniques` (nhiều refactor kết thúc ở một pattern) và `codebase-design`/`improve-codebase-architecture` (thiết kế module). Chỉ đọc nhóm cần dùng:

| Nhóm | Mục đích | Pattern | Tệp |
|---|---|---|---|
| Creational | cách tạo đối tượng linh hoạt, dùng lại được | Factory Method, Abstract Factory, Builder, Prototype, Singleton | `references/creational.md` |
| Structural | ghép đối tượng/lớp thành cấu trúc lớn mà vẫn linh hoạt | Adapter, Bridge, Composite, Decorator, Facade, Flyweight, Proxy | `references/structural.md` |
| Behavioral | giao tiếp và chia trách nhiệm giữa các đối tượng | Chain of Responsibility, Command, Iterator, Mediator, Memento, Observer, State, Strategy, Template Method, Visitor | `references/behavioral.md` |

## Chọn pattern theo vấn đề

| Vấn đề | Cân nhắc | Trong repo thường là |
|---|---|---|
| Tạo đối tượng mà chưa biết loại cụ thể | Factory Method | hàm `createX(kind, …)` |
| Tạo cả họ đối tượng đi cùng nhau, không trộn | Abstract Factory | một object cấu hình/provider chứa các hàm tạo cùng biến thể |
| Đối tượng nhiều tham số tuỳ chọn, dựng từng bước | Builder | options object; builder chỉ khi dựng cây/chuỗi phức tạp |
| Sao chép đối tượng không phụ thuộc loại | Prototype | spread, `structuredClone`, hàm `clone` |
| Chỉ một thể hiện dùng chung | Singleton | factory + một nơi sở hữu (như PowerSync qua context), tránh `export const` có trạng thái; cẩn thận test (xem mục "Cảnh báo") |
| Dùng thứ có giao diện không khớp | Adapter | hàm/module bọc ở `infrastructure/` |
| Tách hai chiều biến thiên (trừu tượng × nền tảng) | Bridge | truyền implementation vào hàm/component |
| Cấu trúc cây, đối xử lá và nhánh như nhau | Composite | kiểu đệ quy + hàm đệ quy; component đệ quy (ví dụ cây bộ thẻ/bộ con) |
| Thêm hành vi cho đối tượng lúc chạy, xếp lớp | Decorator | hàm bọc hàm, HOC, hook bọc hook, middleware |
| Giao diện đơn giản cho hệ con phức tạp | Facade | `index.ts` của feature, hook tổng hợp |
| Vô số đối tượng nhỏ giống nhau tốn RAM | Flyweight | chia sẻ dữ liệu bất biến, `memo`, bảng tra |
| Đại diện/kiểm soát truy cập tới đối tượng khác | Proxy | lazy load, cache, kiểm quyền, log quanh một service |
| Xử lý yêu cầu qua chuỗi bước, mỗi bước tự quyết | Chain of Responsibility | pipeline/middleware |
| Biến thao tác thành đối tượng (xếp hàng, undo, ghi log) | Command | object `{type, payload}` + handler; hàng đợi upload |
| Duyệt tập hợp mà không lộ cấu trúc bên trong | Iterator | `Iterable`, generator, `for…of` |
| Nhiều thành phần dính chằng chịt | Mediator | store/hook điều phối trung tâm |
| Lưu và khôi phục trạng thái | Memento | snapshot bất biến (resume phiên học) |
| Một nơi phát, nhiều nơi nghe, tập nghe thay đổi | Observer | subscribe/event; `useSyncExternalStore`; watch của PowerSync; store Zustand |
| Hành vi đổi theo trạng thái | State | union phân biệt + reducer/`transition` |
| Nhiều biến thể của một thuật toán, đổi lúc chạy | Strategy | truyền hàm; bảng `Record<Kind, fn>` |
| Khung thuật toán cố định, vài bước tuỳ biến | Template Method | hàm bậc cao nhận các bước |
| Thêm thao tác cho nhiều loại phần tử mà không sửa lớp | Visitor | `switch` trên `kind` có kiểm tra đủ nhánh |

## Dịch từ OOP sang repo

Sách viết cho ngôn ngữ hướng lớp. Nguyên lý của pattern giữ nguyên, hình dạng đổi:

- Phần lớn pattern hành vi (Strategy, Command, Observer, Template Method, Chain of Responsibility, Iterator, Visitor) là **hàm bậc cao, closure, union, generator** trong TS. Không tạo interface + lớp cho từng biến thể khi một hàm đủ.
- Kế thừa hầu như không dùng; thay bằng composition (truyền hàm/đối tượng vào).
- Hook/component React có sẵn nhiều pattern: Composite (cây component), Decorator (HOC, hook bọc hook), Observer (state, context, `useSyncExternalStore`), Strategy (render props, prop hàm), Facade (hook tổng hợp), State (reducer).
- Pattern đặt đúng tầng: `domain/` thuần TS (State, Strategy, Command dạng dữ liệu, Composite); biên/hạ tầng (Adapter, Proxy, Facade, Factory) ở `infrastructure/` hoặc `data/`; không kéo React vào `domain/`.

## Cảnh báo: khi nào KHÔNG dùng pattern

Ba lời phê phán đáng nhớ và là luật làm việc ở repo này:

1. **Pattern thường là cái nạng cho ngôn ngữ thiếu trừu tượng.** Strategy trong JS/TS là một hàm; Command/Observer/Iterator cũng gần như có sẵn trong ngôn ngữ. Thấy cài một lớp + interface cho thứ một hàm làm được thì dừng.
2. **Đừng cài "theo đúng sách".** Điều chỉnh theo ngữ cảnh dự án; nguyên lý quan trọng hơn hình thức.
3. **Có cái búa thì mọi thứ thành cái đinh.** Học pattern xong rất dễ áp bừa. Mọi pattern đều thêm lớp/tầng; chỉ dùng khi vấn đề nó giải **đang hiện diện** (ví dụ cùng switch lặp ở 3 nơi, hai thư viện cần cùng một giao diện), không dùng cho vấn đề tưởng tượng.

Kèm hai luật của repo: không thêm pattern/abstraction/dependency khi stack hiện tại giải quyết được; code sau khi áp phải **đơn giản hơn** trước đó, dễ test hơn. Singleton đặc biệt dễ gây hại (trạng thái toàn cục, khó mock, `isolate: false` của test `.ts` chia sẻ module giữa các file): ưu tiên tạo bằng factory và truyền phụ thuộc vào (repo làm vậy với PowerSync), và tránh state module-level đổi được. Repo không có hook reset dùng chung (`tests/setup.ts` chỉ dọn DOM); nếu bắt buộc có state module-level thì test nạp lại module bằng `vi.resetModules()` (mẫu: `features/study/ui/review-pager.test.tsx`) hoặc module xuất một hàm reset chỉ test gọi.

Khi chọn pattern, nêu trade-off và lý do cụ thể trong báo cáo (vấn đề nào, phương án đơn giản hơn nào đã loại, phạm vi ảnh hưởng, cách rollback); đây là yêu cầu của chủ dự án khi thêm pattern mới.

## Các pattern dễ nhầm với nhau

- **Strategy / State / Bridge / Adapter** cùng cấu trúc (composition, uỷ quyền) nhưng khác ý đồ: Strategy = các cách khác nhau làm một việc, client chọn; State = hành vi đổi theo trạng thái, các state biết nhau và tự chuyển; Bridge = tách hai chiều biến thiên, thiết kế từ đầu; Adapter = vá giao diện không khớp của thứ đã có.
- **Adapter / Proxy / Decorator:** Adapter đổi giao diện; Proxy giữ giao diện, kiểm soát truy cập; Decorator giữ hoặc mở rộng giao diện, thêm hành vi.
- **Facade / Mediator:** Facade chỉ đơn giản hoá lối vào, hệ con không biết facade; Mediator tập trung giao tiếp giữa các thành phần, chúng chỉ biết mediator.
- **Chain of Responsibility / Command / Mediator / Observer:** bốn cách nối bên gửi và bên nhận: CoR đi tuần tự qua chuỗi; Command nối một chiều; Mediator bỏ kết nối trực tiếp; Observer cho nghe đăng ký động.
- **Composite / Decorator:** cùng đệ quy; Decorator chỉ một con và thêm trách nhiệm, Composite gộp kết quả của các con.
- **Factory Method / Template Method:** Factory Method là Template Method chuyên biệt cho việc tạo đối tượng.
- **Decorator / Strategy:** Decorator đổi "vỏ", Strategy đổi "ruột".

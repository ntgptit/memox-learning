> Tài liệu tham chiếu của skill `refactoring-workflow` (trước 2026-12-08 là skill `refactoring-techniques` riêng).

# Kỹ thuật refactoring

Nguồn: <https://refactoring.guru/refactoring/techniques> (viết lại bằng lời của repo; mỗi file tham chiếu ghi URL nhóm). Chọn kỹ thuật sau khi gọi tên smell (`code-smells`) và trước khi sửa phải xong các bước chuẩn bị ở `refactoring-workflow` (phạm vi, tra sổ lỗi, có test).

**Quy tắc chung mọi kỹ thuật:** làm từng bước nhỏ, chạy test cạnh file sau mỗi bước, không đổi hành vi, không trộn nhiều kỹ thuật trong một bước. Với hàm/API công khai đổi chữ ký: tạo bản mới, chuyển người gọi dần, rồi mới xoá bản cũ (hoặc đánh dấu deprecated nếu là giao diện công khai).

## Chọn kỹ thuật theo vấn đề

| Vấn đề | Kỹ thuật | Tệp tham chiếu |
|---|---|---|
| Hàm dài, đoạn code gộp được thành một việc | Extract Method | composing-methods |
| Biểu thức khó đọc | Extract Variable | composing-methods |
| Biến tạm cản trở tách hàm | Replace Temp with Query, Split Temporary Variable, Inline Temp | composing-methods |
| Hàm quá ngắn/chỉ chuyển tiếp | Inline Method | composing-methods |
| Biến tham số bị gán lại | Remove Assignments to Parameters | composing-methods |
| Hàm dài với biến cục bộ rối tới mức không tách được | Replace Method with Method Object | composing-methods |
| Muốn thay cả thuật toán | Substitute Algorithm | composing-methods |
| Hàm/field dùng nhiều ở module khác | Move Method, Move Field | moving-features |
| Một module làm việc của hai | Extract Class | moving-features |
| Module gần như trống | Inline Class | moving-features |
| Client phải đi qua chuỗi `a.b().c()` | Hide Delegate | moving-features |
| Quá nhiều hàm chỉ chuyển tiếp | Remove Middle Man | moving-features |
| Thư viện thiếu hàm, không sửa được | Introduce Foreign Method, Introduce Local Extension | moving-features |
| Primitive mang nhiều nghĩa | Replace Data Value with Object | organizing-data |
| Mảng chứa nhiều loại dữ liệu | Replace Array with Object | organizing-data |
| Số/chuỗi ma thuật | Replace Magic Number with Symbolic Constant | organizing-data |
| Field công khai, tập hợp bị sửa từ ngoài | Encapsulate Field, Encapsulate Collection | organizing-data |
| Mã loại bằng số/chuỗi | Replace Type Code with Class / Subclasses / State-Strategy, Replace Subclass with Fields | organizing-data |
| Khác biệt giá trị/tham chiếu của đối tượng | Change Value to Reference, Change Reference to Value | organizing-data |
| Liên kết hai chiều | Change Unidirectional ↔ Bidirectional Association | organizing-data |
| Dữ liệu miền kẹt trong lớp giao diện | Duplicate Observed Data | organizing-data |
| `if` phức tạp | Decompose Conditional, Consolidate Conditional Expression | simplifying-conditionals |
| `if` lồng nhau sâu | Replace Nested Conditional with Guard Clauses | simplifying-conditionals |
| Code lặp trong mọi nhánh | Consolidate Duplicate Conditional Fragments | simplifying-conditionals |
| Biến cờ điều khiển vòng lặp | Remove Control Flag | simplifying-conditionals |
| Điều kiện theo loại | Replace Conditional with Polymorphism | simplifying-conditionals |
| Kiểm tra `null` khắp nơi | Introduce Null Object | simplifying-conditionals |
| Giả định ngầm về trạng thái | Introduce Assertion | simplifying-conditionals |
| Tên hàm không nói được việc | Rename Method | simplifying-method-calls |
| Thiếu/thừa tham số | Add Parameter, Remove Parameter | simplifying-method-calls |
| Hàm vừa trả giá trị vừa đổi trạng thái | Separate Query from Modifier | simplifying-method-calls |
| Nhiều hàm giống nhau chỉ khác giá trị | Parameterize Method | simplifying-method-calls |
| Tham số điều khiển nhánh | Replace Parameter with Explicit Methods | simplifying-method-calls |
| Nhiều tham số lấy từ cùng đối tượng, tham số lặp nhóm | Preserve Whole Object, Introduce Parameter Object | simplifying-method-calls |
| Tham số có thể tự tính | Replace Parameter with Method Call | simplifying-method-calls |
| Setter/hàm lộ không cần | Remove Setting Method, Hide Method | simplifying-method-calls |
| Constructor phức tạp | Replace Constructor with Factory Method | simplifying-method-calls |
| Mã lỗi trả về / dùng exception thay `if` | Replace Error Code with Exception, Replace Exception with Test | simplifying-method-calls |
| Trùng giữa lớp con, kế thừa sai | Pull Up / Push Down, Extract Subclass/Superclass/Interface, Collapse Hierarchy, Form Template Method, Replace Inheritance ↔ Delegation | dealing-with-generalization |

## Dịch sang TypeScript/React/SQL của repo

Kho gốc viết cho OOP kiểu lớp. Repo này thiên về hàm thuần + kiểu union + composition; nên dịch trước khi áp. Không tạo lớp/cây kế thừa chỉ để "đúng sách".

| Gốc | Trong repo |
|---|---|
| Extract Method | tách hàm (cùng file nếu ngắn, sang file kề `domain/` nếu là nghiệp vụ); tách **hook** khi gói state/effect; tách **component** khi gói JSX. Cỡ file ≤ 300 dòng |
| Move Method/Field | chuyển hàm sang module sở hữu dữ liệu; qua `domain/` thuần nếu là luật nghiệp vụ; tôn trọng hướng import của `folder-architecture` |
| Extract Class / Inline Class | tách module/file hoặc kiểu + hàm đi kèm; chỉ dùng lớp thật khi stack đã có (ví dụ repository theo mẫu hiện có) |
| Introduce Parameter Object | một `type` options/param (readonly), không tạo lớp |
| Preserve Whole Object | truyền đối tượng thay vì giá trị rời, trừ khi tạo phụ thuộc không mong muốn giữa module |
| Replace Data Value with Object | `type` nhỏ + hàm thuần; branded type cho id/đơn vị khi cần |
| Replace Type Code with Class/Subclasses/State | union literal (`as const`) khi chỉ là giá trị; union phân biệt theo `kind` khi kèm dữ liệu/hành vi riêng |
| Replace Conditional with Polymorphism | bảng tra `Record<Kind, Handler>` hoặc một `switch` tập trung có kiểm tra đủ nhánh (`satisfies`, `assertNever`) |
| Introduce Null Object | giá trị mặc định/đối tượng "trống" (`EMPTY_…`), hoặc kiểu `Option` đơn giản; hạn chế `null` ngay từ biên dữ liệu |
| Encapsulate Field/Collection | thuộc tính `readonly`, `ReadonlyArray`; không lộ mảng nội bộ để sửa |
| Hide Method | không `export` thứ không ai ngoài module dùng |
| Replace Constructor with Factory | hàm `createX(...)` thay vì constructor phức tạp |
| Self Encapsulate Field, Pull Up/Push Down, Extract Superclass/Subclass | hầu như không áp dụng; dùng hàm chung + composition |
| Replace Error Code with Exception | theo mẫu lỗi của repo (Result/throw) đã có; không tự thêm mẫu mới |
| Decompose Conditional/Guard Clauses/Remove Control Flag | áp thẳng; repo ưu tiên guard clause, early return, tránh lồng sâu |
| Rename Method | đổi tên trên toàn repo bằng `rg -nw` + typecheck; với RPC/routine DB tên `fc_`/`sp_` xem `supabase-routine-conventions`, **không có alias tên cũ** và không sửa migration đã áp |

SQL/DB: Extract Method ≈ tách CTE/hàm SQL; Replace Magic Number ≈ cột/enum/bảng tra; Duplicate Code ≈ view hoặc hàm dùng chung. Mọi đổi DB tuân theo `database-conventions` và `supabase-postgres-best-practices`, không thuộc phạm vi "thuần refactor" nếu đổi schema/publication/sync rules.

Khi đích của refactor là một cấu trúc có tên (Strategy, State, Factory, Adapter, Composite...), đọc [`../design-patterns/README.md`](../design-patterns/README.md) để chọn dạng gọn nhất trong TS.

## Khi kỹ thuật không đáng áp

Mỗi file tham chiếu có mục "Lưu ý/khi không dùng". Thêm các trường hợp chung: kỹ thuật làm code **dài hơn hoặc nhiều tầng hơn** mà không giảm trùng/rối thì dừng; tối ưu hiệu năng cục bộ đã đo được thì để nguyên và ghi chú lý do; khung React/hạ tầng buộc cấu trúc thì theo khung.

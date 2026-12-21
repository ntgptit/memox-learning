> Tài liệu tham chiếu của skill `refactoring-workflow` (trước 2026-12-08 là skill `code-smells` riêng).

# Code smell

Smell = dấu hiệu bề mặt cho thấy thiết kế có thể có vấn đề. Nó **không phải lỗi** và không phải lệnh phải sửa: nó là câu hỏi "chỗ này có đáng dọn không?". Mỗi smell trong `references/` có mục "khi nào bỏ qua" (bảng tra nhanh dưới đây không có); đọc mục đó trước khi sửa.

Nguồn: <https://refactoring.guru/refactoring/smells> (viết lại bằng lời của repo). Chi tiết từng nhóm nằm ở `references/`; chỉ đọc nhóm cần cho việc đang làm. Chọn cách sửa ở skill `refactoring-techniques`; quy trình và ràng buộc repo ở `refactoring-workflow`.

## Tra nhanh

| Smell | Dấu hiệu một dòng | Thử trước | Nhóm |
|---|---|---|---|
| Long Method | hàm dài, phải chú thích từng đoạn (mốc tham khảo: hơn khoảng 10 dòng thì bắt đầu hỏi) | Extract Method | bloaters |
| Large Class | module/component/lớp ôm quá nhiều field, hàm, dòng | Extract Class | bloaters |
| Primitive Obsession | string/number thay cho kiểu nhỏ (tiền, khoảng, vai trò, mã trạng thái) | Replace Data Value with Object / union type | bloaters |
| Long Parameter List | hơn 3–4 tham số | Introduce Parameter Object, Preserve Whole Object | bloaters |
| Data Clumps | cùng một nhóm biến đi chung ở nhiều nơi | Extract Class / Introduce Parameter Object | bloaters |
| Switch Statements | `switch`/chuỗi `if` theo loại, lặp ở nhiều nơi | Replace Conditional with Polymorphism / bảng tra | oo-abusers |
| Temporary Field | field chỉ có giá trị trong vài tình huống | Extract Class (method object), Null Object | oo-abusers |
| Refused Bequest | lớp con chỉ dùng một phần của lớp cha | Replace Inheritance with Delegation | oo-abusers |
| Alternative Classes with Different Interfaces | hai thứ làm cùng việc nhưng khác tên hàm | Rename Method, Move Method | oo-abusers |
| Divergent Change | một module bị sửa vì nhiều lý do không liên quan | Extract Class | change-preventers |
| Shotgun Surgery | một thay đổi buộc sửa rải rác nhiều module | Move Method/Field, Inline Class | change-preventers |
| Parallel Inheritance Hierarchies | thêm lớp con ở cây này lại phải thêm ở cây kia | Move Method/Field | change-preventers |
| Comments | chú thích dày để giải thích code khó hiểu | Extract Variable/Method, Rename Method | dispensables |
| Duplicate Code | hai đoạn gần như giống nhau | Extract Method và các kỹ thuật kéo lên | dispensables |
| Lazy Class | thứ làm quá ít, không xứng chi phí duy trì | Inline Class | dispensables |
| Data Class | chỉ có field và getter/setter, hành vi nằm nơi khác | Encapsulate Field, Move Method | dispensables |
| Dead Code | biến/tham số/hàm/file không còn dùng | Xoá | dispensables |
| Speculative Generality | trừu tượng "để sau này", chưa ai dùng | Inline, Remove Parameter, Collapse Hierarchy | dispensables |
| Feature Envy | hàm dùng dữ liệu của đối tượng khác nhiều hơn của chính nó | Move Method | couplers |
| Inappropriate Intimacy | module này thò vào ruột module kia | Move Method/Field, Hide Delegate | couplers |
| Message Chains | `a.b().c().d()` | Hide Delegate | couplers |
| Middle Man | module chỉ chuyển tiếp lời gọi | Remove Middle Man | couplers |
| Incomplete Library Class | thư viện thiếu hàm cần mà không sửa được | Introduce Foreign Method / Local Extension | other |

## Cách dùng trong repo này

1. **Gọi tên smell cụ thể** trong báo cáo/PR (ví dụ "Feature Envy ở `x.ts:42`"), kèm bằng chứng (`file:dòng`); không viết "code hơi rối".
2. **Chọn smell có hại thật.** Hai smell trái chiều thường là cặp: Divergent Change (một nơi bị sửa vì nhiều lý do) ↔ Shotgun Surgery (một lý do phải sửa nhiều nơi); Message Chains ↔ Middle Man (che quá ít ↔ che quá đà). Sửa smell này không được tạo smell kia.
3. **Kiểm tra "khi nào bỏ qua"** trước khi động tay. Nhiều chỗ trông như smell nhưng có lý do (cạnh biên thư viện, mẫu thiết kế cố ý, hot path hiệu năng, ranh giới module do `check-structure` quy định).
4. **Không biến báo cáo smell thành lệnh refactor toàn repo.** Chỉ sửa smell nằm trong phạm vi việc đang làm; phần còn lại liệt kê cho chủ dự án.
5. Các ngưỡng số (10 dòng, 3–4 tham số) là mốc để bắt đầu đặt câu hỏi, không phải luật cứng. Luật cứng của repo là cỡ file ≤ 300 dòng và ranh giới import do máy kiểm.

## Ánh xạ sang TypeScript/React của repo

| Khái niệm gốc (hướng lớp) | Dịch sang repo |
|---|---|
| Class, lớp con, kế thừa | module/hàm thuần, kiểu union phân biệt (`kind`), composition; kế thừa hiếm khi là lựa chọn |
| Method | hàm; hook (`use…`); component con |
| Field/getter/setter | thuộc tính của kiểu `readonly`; trạng thái React; không cần getter/setter trần |
| Data Class | kiểu `type`/`interface` thuần trong `domain/` là bình thường; smell chỉ khi hành vi liên quan nằm rải rác ở nơi khác thay vì cạnh kiểu đó (hàm thuần cùng module) |
| Switch theo loại | bảng tra `Record<Kind, …>` hoặc `switch` tập trung một nơi có kiểm tra đủ nhánh (`satisfies`/`never`) |
| Large Class | file > 300 dòng, component nhiều trách nhiệm, hook ôm nhiều state không liên quan, repository ôm nhiều truy vấn |
| Observer cho GUI/domain | tách `domain/` thuần khỏi component; trạng thái UI tạm ở `stores/` |

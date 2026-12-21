# Couplers (ghép nối quá chặt, hoặc uỷ quyền quá tay)

Nguồn: <https://refactoring.guru/refactoring/smells/couplers> và <https://refactoring.guru/refactoring/smells/other>. Nhóm này nói về phụ thuộc giữa các module: quá chặt thì sửa một bên vỡ bên kia, che quá tay thì sinh ra lớp trung gian vô nghĩa.

## Feature Envy
- **Dấu hiệu:** hàm truy cập dữ liệu của đối tượng khác nhiều hơn dữ liệu của chính nó.
- **Vì sao:** thường sau khi dời field sang một lớp dữ liệu mà không dời theo hành vi.
- **Nguyên tắc:** thứ thay đổi cùng nhau thì để cùng nhau; dữ liệu và hàm dùng dữ liệu thường đổi cùng lúc.
- **Xử lý:** Move Method; chỉ một phần hàm dùng dữ liệu kia thì Extract Method rồi chuyển phần đó; hàm dùng nhiều nơi thì đặt vào nơi có nhiều dữ liệu nhất, hoặc tách rồi chia.
- **Khi bỏ qua:** hành vi cố ý để tách khỏi dữ liệu để thay đổi động được (Strategy, Visitor...). Trong repo: repository/mapper tách khỏi `domain/` là có chủ đích; Feature Envy chỉ đáng sửa khi **nghiệp vụ** nằm ở nơi dữ liệu không ở đó.

## Inappropriate Intimacy
- **Dấu hiệu:** một module dùng field và hàm nội bộ của module khác.
- **Vì sao:** các module dành quá nhiều thời gian bên nhau; module tốt biết về nhau càng ít càng tốt.
- **Xử lý:** Move Method/Move Field đưa phần cần về nơi dùng (nếu module đầu thật sự không cần chúng); hoặc Extract Class và Hide Delegate để làm mối quan hệ "chính thức"; phụ thuộc hai chiều: Change Bidirectional Association to Unidirectional; giữa con và cha: Replace Delegation with Inheritance (chỉ khi hợp lý).
- **Trong repo:** import xuyên feature vào `data/`, `components/`... là dạng chính của smell này; luật `import/no-cycle` và baseline kiến trúc đã chặn, hãy tuân theo `@/features/<x>` qua `index.ts`.

## Message Chains
- **Dấu hiệu:** `a.b().c().d()`; client phụ thuộc vào việc điều hướng qua cấu trúc nội bộ.
- **Xử lý:** Hide Delegate (thêm hàm ở đầu chuỗi chuyển tiếp xuống). Đôi khi nên hỏi vì sao cần đối tượng cuối: Extract Method cho phần dùng nó và Move Method lên đầu chuỗi.
- **Khi bỏ qua:** che quá tay làm khó thấy việc thực sự diễn ra ở đâu: đó là Middle Man. Truy cập thuộc tính kiểu dữ liệu thuần (`user.profile.name` trên đối tượng chỉ là dữ liệu) không phải smell nặng; chuỗi qua nhiều dịch vụ/đối tượng có hành vi mới là smell.

## Middle Man
- **Dấu hiệu:** lớp chỉ làm một việc là chuyển lời gọi sang lớp khác.
- **Vì sao:** hậu quả của việc xoá Message Chains quá hăng, hoặc hành vi thật dần dần dời đi hết.
- **Xử lý:** Remove Middle Man (client gọi thẳng nơi có việc thật).
- **Khi bỏ qua:** middle man tồn tại có lý do: tránh phụ thuộc giữa các lớp, hoặc là mẫu thiết kế cố ý (Proxy, Decorator, adapter ở biên hạ tầng). Trong repo lớp mỏng ở biên `infrastructure/` là có chủ đích.

## Incomplete Library Class
- **Dấu hiệu:** thư viện thiếu hàm bạn cần, nhưng sửa thư viện là bất khả thi (chỉ đọc).
- **Vì sao:** tác giả chưa làm hoặc từ chối làm.
- **Xử lý:** thêm vài hàm: Introduce Foreign Method (hàm ở phía client nhận đối tượng thư viện làm tham số); thêm nhiều: Introduce Local Extension (wrapper hoặc lớp con).
- **Lưu ý:** việc mở rộng thư viện có thể phát sinh việc nếu thư viện đổi. Trong repo: gói ở đúng nơi (`infrastructure/` cho bảng tính/PowerSync; `shared/lib/` cho tiện ích), và không đưa API thư viện vào `domain/`. Không sửa `shared/ui/primitives/` (bản official); thêm lớp bao ở `Sb*`/domain component.

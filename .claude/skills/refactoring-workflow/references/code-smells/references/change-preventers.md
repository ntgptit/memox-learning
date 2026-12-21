# Change Preventers (một thay đổi kéo theo nhiều thay đổi khác)

Nguồn: <https://refactoring.guru/refactoring/smells/change-preventers>. Sửa một chỗ buộc sửa nhiều chỗ khác, làm phát triển chậm và đắt.

## Divergent Change
- **Dấu hiệu:** bạn phải sửa nhiều hàm **không liên quan** trong cùng một module mỗi khi đổi một thứ. Ví dụ thêm một loại sản phẩm mà phải sửa hàm tìm, hiển thị và đặt hàng cùng lúc.
- **Là ngược của Shotgun Surgery:** Divergent Change = nhiều thay đổi khác nhau dồn vào một module; Shotgun Surgery = một thay đổi toả ra nhiều module.
- **Vì sao:** cấu trúc kém hoặc copy-paste.
- **Xử lý:** Extract Class để mỗi module chỉ có một lý do thay đổi; nếu các module có hành vi giống nhau thì gộp qua phần chung (Extract Superclass/Subclass; trong repo: module dùng chung hoặc composition).
- **Lợi ích:** tổ chức tốt hơn, ít trùng, dễ bảo trì.

## Shotgun Surgery
- **Dấu hiệu:** mỗi sửa đổi phải làm nhiều chỗ nhỏ ở nhiều module (ví dụ thêm một trạng thái phải sửa schema, hook, component, chuỗi i18n, bảng tra ở năm nơi rời rạc không có dây buộc).
- **Vì sao:** một trách nhiệm bị xẻ cho quá nhiều module (hay xảy ra sau khi áp dụng quá tay cách chữa Divergent Change).
- **Xử lý:** Move Method/Move Field gom hành vi về một module (tạo mới nếu chưa có chỗ hợp lý); module cũ trống rỗng thì Inline Class.
- **Trong repo:** luật "thứ thay đổi cùng nhau thì để cùng nơi" là chuẩn. Các điểm đăng ký bắt buộc của repo (sổ đăng ký màn, `rpc-names.ts`, `schema.ts` + sync rules + publication) là rải rác **có chủ đích** và có test/máy kiểm bảo vệ; đừng gộp chúng, chỉ tuân thủ.

## Parallel Inheritance Hierarchies
- **Dấu hiệu:** tạo lớp con cho lớp A thì buộc phải tạo lớp con cho lớp B.
- **Vì sao:** cây nhỏ thì ổn; thêm lớp dần dần thì sửa ngày càng khó.
- **Xử lý:** hai bước: cho thể hiện của cây này tham chiếu thể hiện của cây kia, rồi xoá cây được tham chiếu bằng Move Method/Move Field.
- **Khi bỏ qua:** đôi khi hai cây song song là cách tránh một mớ hỗn độn lớn hơn. Nếu nỗ lực gộp làm code xấu hơn thì hoàn tác toàn bộ và chấp nhận.
- **Trong TS:** hai union/bảng tra song song theo cùng `kind` là dạng của smell này; gom về một bản ghi cấu hình theo `kind`.

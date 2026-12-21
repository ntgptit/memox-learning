---
name: ui
description: "Mọi việc giao diện của MemoX (dựng, sửa, redesign, review màn, component, token, ảnh). Dùng khi sửa file trong ui/, screens/, shared/ui, components/ui, app/shell hoặc token trong index.css."
---

# Làm giao diện MemoX

Đọc `DESIGN.md`. Đó là luật; file này chỉ là cách làm.

## Sửa nhỏ (chữ, icon, lỗi lệch)

Sửa đúng chỗ, chụp trước và sau, xong. Bỏ qua phần dưới.

## Dựng hoặc redesign một màn

1. **Đọc việc, không đọc hình.** Từ nghiệp vụ, `docs/screens` và code, liệt kê dữ liệu, hành động, trạng thái. Không lấy bố cục hiện tại làm điểm xuất phát.
2. **Viết 5 dòng trước khi code:** người dùng vào để làm gì; thứ to nhất; nút chính duy nhất; những gì bỏ hoặc giấu đi; desktop khác điện thoại ở đâu.
3. **Mở ảnh mẫu cùng loại** trong `docs/process/ui-exemplars/`. Kế thừa tỷ lệ, nhịp và độ nổi; không chép nội dung. Nếu đang làm chính màn mẫu thì chủ dự án duyệt ảnh trước khi nó thành mẫu.
4. **Dựng với dữ liệu thật,** gồm tên dài và danh sách rỗng.
5. **Chụp 360 và 1440 px, sáng và tối, kèm `--grid-shots yes` (lưới 8 px / 32 px của `scripts/verify-screen-grid.mjs`); mở ảnh và ảnh `-grid.png` ra xem.** Thu ảnh còn khoảng 25%: thứ nổi nhất có đúng là dòng "thứ to nhất" không? Dùng lưới 8 px soát thẳng hàng mép trên và **mép dưới của các card/khối Bento đứng cạnh nhau trong lưới nhiều cột** (mọi card cùng hàng phải kéo đều chiều cao, không lệch mép dưới). Sau đó soát sáu luật. Trượt luật nào thì **sắp lại bố cục**, đừng thêm viền, bóng, màu hay ảnh để chữa.
6. **Chỉ dùng component trong `components/ui`** cho điều khiển (nút, ô nhập, chọn, hộp thoại, menu, sheet, tab, bảng); vật thể và khối dùng chung lấy từ `shared/ui`; bố cục là thẻ gốc cộng Tailwind với token (`DESIGN.md`, "Dựng bằng gì"). Viết code theo [`docs/architecture/shadcn-rules.md`](../../../docs/architecture/shadcn-rules.md) (đọc mục 0–4 trước dòng đầu). Chạy `node scripts/check-ui.mjs` (có trong `pnpm --filter @studybloom/web run lint`) và sửa hết lỗi trên file đã đổi.
7. **Báo cáo:** 5 dòng ở bước 2, ảnh, kết quả `check-ui`, và điểm yếu nhất còn lại. Không tự chấm điểm, không viết "đạt chuẩn".

## Review

Chỉ đọc. So với ảnh đích thì bóc màn thành thành phần (khung, khối, phần tử) và so từng thành phần trên cùng một lưới pixel: hai bên chụp cùng viewport, cùng `deviceScaleFactor`, cùng chế độ, font đã nạp, cắt 1:1, đo bằng số chứ không ước bằng mắt; không so với ảnh JPEG hay ảnh khác hệ pixel. Cách làm và ngưỡng: `docs/runbooks/screen-compare.md`.

Điều khiển tự dựng bằng thẻ gốc (`<button>`, `<input>`, `<select>`, `<dialog>`, `<table>`…) thay vì component trong `components/ui` là lỗi; giá trị tuỳ ý `[...]`, màu, cỡ, độ đậm chữ trần cũng vậy.

Nêu đủ mọi lỗi, nặng nhất trước, mỗi lỗi gồm: thành phần, thấy gì (kèm số đo), trái luật nào, sửa thế nào.

## Khi chủ dự án chê

Chủ dự án là dev backend, nói bằng cảm giác. Tự dịch, đừng hỏi thuật ngữ:

| Nghe thấy | Kiểm trước |
|---|---|
| Rối, không biết nhìn đâu | Luật 1, 5 |
| Trống, nhạt, giống demo | Luật 2, 5, thiếu mảng màu đặc |
| Đâu cũng là hộp | Luật 4 |
| Không biết bấm đâu | Luật 3 |
| Mobile kéo giãn | Luật 6 |
| Giống tạp chí, đồ chơi | Mục "Không giống" |

Một lời chê đúng cho nhiều màn thì sửa token, `components/ui`, `shared/ui` hoặc một dòng trong `DESIGN.md`. Không tạo skill, tài liệu hay danh sách luật mới.

## Tra cứu

Component có sẵn: `components/ui` của `apps/web/src`; cấu trúc và API của một component: `pnpm --filter @studybloom/web exec shadcn docs <tên>`. Chụp và đo: `pnpm verify:screen` ([`docs/runbooks/verify-screen.md`](../../../docs/runbooks/verify-screen.md)).

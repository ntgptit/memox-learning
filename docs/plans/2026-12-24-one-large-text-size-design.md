# Cỡ chữ giao diện: gộp Lớn và Rất lớn thành một mức Lớn 125% — thiết kế

Ngày: 2026-12-24. Chủ dự án hỏi "cỡ chữ Rất lớn=> check lại xem có thật sự cần thiết không? Hay chỉ cần vừa đủ?", xem ảnh cùng một màn ở 100, 114, 125 và 143%, rồi chọn "Gộp còn mức 125%".

## Vì sao đổi

- Mức Lớn (114%) cắt chữ nhiều hơn mức Rất lớn (143%): ở 360 px, 16 trạng thái của các màn trên menu, Lớn cắt 5 chỗ, Rất lớn cắt 1 chỗ. Luật ẩn hình trang trí (`large-type:`) chỉ bật ở Rất lớn, và máy đo chưa từng chạy mức Lớn (sổ lỗi `2026-12-24-large-text-level-unmeasured-cuts-titles`).
- 143% không giúp ai mà 125% không giúp: người cần chữ thật to phải tới 200% (WCAG 1.4.4), và zoom của trình duyệt đáp ứng mức đó.
- Trong dữ liệu production (chỉ đọc, 2026-12-24) chưa tài khoản nào lưu Lớn hay Rất lớn. Mẫu nhỏ: 9 tài khoản.

## Các hướng đã xét

| Hướng | Được | Mất |
|---|---|---|
| **Một mức Lớn 125% (chọn)** | Hết lỗi cắt tên; một mức chữ to để kiểm; màn đầu hiện nhiều hơn mức 143% | Ai cần to hơn 125% phải zoom trình duyệt; bản cài trên điện thoại chưa bật zoom trang |
| Giữ bốn mức, sửa Lớn | Không ai mất lựa chọn | Hai mức chữ to phải đo và giữ luật bố cục |
| Bỏ hẳn cỡ chữ trong app | Ít việc nhất | Bản cài trên điện thoại không còn cách nào phóng chữ |

## Hành vi

1. Cài đặt → Giao diện có ba mức: Nhỏ (85,7%), Mặc định (100%), Lớn (125%).
2. Ở mức Lớn, chữ to lên còn khoảng cách giữ nguyên (`--spacing: 4px`), và mọi luật `large-type:` có hiệu lực. Đây là cách mức Rất lớn đang làm.
3. Tài khoản hoặc máy đã lưu `xl` được đọc thành `lg`, cả ở lần vẽ đầu (`index.html`), nên không nháy về cỡ thường. Không sửa dữ liệu đã lưu: giá trị `xl` nằm yên tới khi người học chọn lại.
4. Cỡ chữ riêng của trình đọc truyện và sách không đổi.

## Máy đo

`--text-size` của `verify:screen` nhận `sm`, `md`, `lg`. Một test so danh sách này với `TEXT_SIZES` của app, nên thêm hay bỏ mức mà quên máy đo thì test đỏ. Luật dành cho `xl` của `fold-budget` và `row-misalign` (chỉ báo, không chặn) chuyển sang `lg`.

## Sửa kèm, tìm ra khi đo cỡ Lớn

- `StageNotice`: câu giải thích nhảy lên cạnh tiêu đề khi hình ẩn; giờ ba phần ghi rõ hàng (sổ lỗi `2026-12-24-notice-sentence-jumps-beside-title-when-picture-hides`).
- Thanh trên: mục cuối chồng lên ô tìm kiếm. Trang Đọc của main (PR 45) bớt một mục nên hết chồng; ở đây chỉ nới ô tìm kiếm 16 px cho chữ gợi ý tiếng Anh (đóng `2026-12-23-top-bar-last-tab-under-search-icon`).
- Trang Học dưới 1024 px, nhãn của form bộ thẻ, cột xem trước không focus được, khoảng cách của màn khởi động (`2026-12-24-large-text-squeezes-tray-labels-and-preview`).

Còn để: ở cỡ Lớn, một số tiêu đề và nhãn ngắn xuống hai dòng (site học và khu quản trị). Đó là chữ to chứ không phải hỏng, nên không thu cỡ chữ lại để tránh.

## Không làm

Không đổi lượt đo mỗi đêm (vẫn cỡ thường), không bật zoom trang trong bản cài, không gỡ bớt luật `large-type:` nào mà 125% có thể không cần.

## Quay lui

Hoàn tác PR. Bản cũ hiểu giá trị `lg`, nên không phải sửa dữ liệu.

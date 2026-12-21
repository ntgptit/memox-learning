# Kiểm thư mục ảnh: `art-check`

Runbook kỹ thuật cho ảnh raster trong `apps/web/public/` (mỗi bộ ảnh một thư mục, ví dụ `<thư mục ảnh>/`). Khi nào được dùng ảnh là luật của [`DESIGN.md`](../../DESIGN.md), mục "Nhận diện"; file này không chứa luật thẩm mỹ.

## Tệp và manifest

- WebP chất lượng khoảng 80; mỗi tệp ≤ 60 KB (nền đặc toàn màn ≤ 100 KB). Vượt thì giảm chi tiết, không đổi kích thước.
- Mỗi thư mục ảnh có `manifest.json`: kích thước, `maxKb`, `transparent`, `clear` (vùng phải trống, `[x0, y0, x1, y1]` theo tỷ lệ 0–1), `maxCoverage` (ảnh cắt rời), `pairOf` (bản tối của một ảnh sáng), `use`.

## Chạy

```bash
python tools/art-check/check_art.py apps/web/public/<thư mục ảnh> --sheet .verify-screen/art-sheet.png
```

Script kiểm tên, kích thước, dung lượng, alpha, vùng trống, độ phủ của ảnh cắt rời và độ trùng hình giữa cặp sáng/tối. Nó **không** thấy: hộp mờ trên nền tối, bố cục lật gương, lệch phong cách. Vì vậy mở tấm sheet và xem bằng mắt ba điều đó trước khi commit. Sheet đặt mỗi ảnh lên cả hai nền: chỉ chấm bản sáng trên nền sáng và bản tối trên nền tối.

Bước này chạy tay, không nằm trong `pnpm gate`.

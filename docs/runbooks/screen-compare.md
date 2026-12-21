# So màn với ảnh đích trên cùng pixel

Cách so một màn (hoặc một khối trong workbench) với ảnh đích: phiên dựng tự kiểm trước khi báo xong, Reviewer, WP soát. Luật hình thức ở [`DESIGN.md`](../../DESIGN.md); file này chỉ là cách so.

Chủ dự án chốt 2026-12-09: soát màn phải **bóc màn thành thành phần** và so từng thành phần **trên cùng một lưới pixel**. Nhìn cả màn bằng mắt, hay đặt cạnh nhau hai ảnh khác hệ pixel, không được tính là đã soát.

## Các bước (SP 1 đến SP 8)

1. **Hai bên dựng cùng điều kiện,** bằng cùng một script Playwright, chỉ khác URL: ảnh đích dựng lại từ nguồn gốc của nó (HTML concept, ví dụ `docs/process/ui-exemplars/client/screens/<ID>.html`), màn thật từ route trên server preview. Cùng viewport (360×800 hoặc 1440×900), `deviceScaleFactor: 2` cho cả hai cỡ, cùng `colorScheme`, `reducedMotion: 'reduce'`, cùng cỡ chữ giao diện, cùng vị trí cuộn. Chờ `document.fonts.ready`; `document.fonts.check('16px "Be Vietnam Pro"')` phải đúng ở cả hai bên, sai thì dừng (HTML concept nạp font qua CDN; không tải được thì dựng bản font cục bộ theo `docs/process/ui-exemplars/client/tools/README.md`). Lưu PNG.
2. **Không so với ảnh khác hệ pixel:** JPEG, ảnh đã thu nhỏ, ảnh chụp khác viewport hay khác `deviceScaleFactor`. Ảnh đích chỉ có dạng raster (ví dụ ảnh chụp từ điện thoại của chủ dự án) thì đổi về px CSS bằng đúng tỷ lệ điểm ảnh của máy chụp, ghi tỷ lệ đó và sai số ±1 px vào bảng.
3. **Bóc thành phần,** ba cấp: khung (thanh trên, thanh tab, vùng nội dung); khối (mỗi khối của khuôn trang, mỗi vật thể); phần tử trong khối (tiêu đề, dòng chữ, nút, chip, ô nhập, icon, ảnh, thanh tiến độ). Mỗi thành phần ghép một cặp ảnh đích và màn thật theo tên `data-part` ở hai bên (luật đặt tên ở mục dưới); không viết bộ chọn tay. Thành phần chỉ có ở một bên cũng là một dòng (thiếu hoặc thừa).
4. **Cắt và đặt cạnh nhau ở tỷ lệ 1:1:** mỗi bên chụp một ảnh cả trang (thanh cố định ẩn) và một ảnh khung nhìn đúng `deviceScaleFactor`, rồi cắt từng thành phần theo hộp đo được (thành phần trong thanh cố định cắt từ ảnh khung nhìn), ghép cạnh nhau, căn góc trên trái, không co giãn, nền kẻ lưới 8 px CSS. Ảnh ghép cả màn được thu nhỏ để xem, nhưng hai bên cùng một hệ số.
5. **Đo, không ước bằng mắt:** mỗi thành phần ghi x, y, rộng, cao (px CSS) ở hai bên và độ lệch; `getComputedStyle`: `font-family`, `font-size`, `font-weight`, `line-height`, `letter-spacing`, `color`, `background-color`, `border`, `border-radius`, `padding`, `gap`, `box-shadow`. Thuộc tính chữ đo trên phần tử vẽ chữ, không trên ô chứa (giá trị kế thừa của ô chứa không phải chữ thật); chữ nằm thẳng trong ô (concept viết nhãn tab trong `<a>`) thì đo hộp của nút chữ bằng `Range`. Kích thước đổi theo nội dung (chữ dài hơn, nhiều hàng hơn) ghi "do dữ liệu" và không tính lệch; khi đó so các thuộc tính không phụ thuộc nội dung (padding, gap, chiều cao hàng và nút, cỡ chữ, màu, bo).
6. **Ngưỡng:** khối lệch vị trí quá 8 px; trong khối, cỡ hoặc khoảng cách lệch quá 2 px, hoặc khác bất kỳ ở cỡ chữ, độ đậm, `line-height`, màu, bo góc, viền, bóng: mỗi chỗ một dòng lệch, kèm lý do (luật repo thắng ảnh đích, do dữ liệu) hoặc hướng sửa.
7. **Bảng lệch:** mỗi thành phần một dòng, kể cả dòng khớp. Mỗi dòng lệch có hướng xử lý (lý do luật repo, do dữ liệu, đo nhầm phần tử kèm lý do, hoặc việc sửa). Bảng đủ mọi thành phần ở 360 và 1440 chế độ sáng; chế độ tối so màu (nền, chữ, viền) của từng thành phần. Dòng lệch có cặp ảnh cắt; dòng khớp chỉ cần số đo. Liệt kê đủ, không giới hạn số lỗi, nặng nhất trước.
8. **Khối trong workbench** (vật thể, phần khung): màn thật thay bằng mục workbench, ảnh đích thay bằng chính khối đó trong HTML concept; vẫn làm đủ 1 đến 7.

Mẫu bảng:

| Thành phần | Cỡ | Ảnh đích (x, y, rộng, cao; chữ; màu) | Màn thật | Lệch | Kết luận |
|---|---|---|---|---|---|
| Thanh trên › nút Học | 360 | 16, 10, 64, 32; 14/600/20; `#5B3FE4` | 16, 12, 64, 32; 14/600/20; `#5B3FE4` | y +2 | khớp |
| Khối Việc tiếp theo › tiêu đề | 360 | 20, 120, 320, 28; 22/800/28 | 20, 132, 320, 28; 20/800/26 | y +12, cỡ −2, dòng −2 | lệch: sửa cỡ chữ về 22 |

## Luật đặt tên data-part

Concept (`docs/process/ui-exemplars/client/screens/*.html`) đã có `data-part` cho mọi khối và phần tử, do `tools/parts.py` gắn khi `build.py` sinh màn. Màn thật của M24 (24.2) đặt **đúng tên đó** lên phần tử tương ứng; bộ SP ghép theo tên, tên chỉ có ở một bên là một phát hiện.

- Xem tên: `rg -o 'data-part="[^"]+"' docs/process/ui-exemplars/client/screens/<ID>.html`. Tên là đường dẫn các khối có tên, nối bằng `/`: `dhead/stats/stat-2/b`.
- Phần tử nào ở màn thật đóng vai phần nào của concept thì mang tên đó, kể cả khi thẻ HTML hay cấu trúc lồng khác (concept `div.row`, màn thật `li`). Tên đặt trên phần tử vẽ hộp của phần đó (nền, viền, bo); chữ đặt trên phần tử mang chữ.
- Anh em trùng tên đánh số từ cái thứ hai (`row`, `row-2`, `row-3`), theo thứ tự hiện trên màn. Dữ liệu thật nhiều hàng hơn concept thì hàng thừa vẫn đặt tên tiếp (`row-4`): dòng "thừa ở màn thật" do dữ liệu ghi hướng "do dữ liệu".
- Phần concept có mà màn thật không vẽ (theo luật repo hay quyết định) thì không bịa phần tử: dòng "thiếu" ghi hướng kèm lý do. Phần màn thật có mà concept không có thì đặt tên mới theo cùng cách (đường dẫn khối cha + tên ngắn tiếng Anh, chữ thường, gạch ngang).
- Đặt `data-part` trong `screens/` và `ui/` của feature (thuộc tính thường, không ảnh hưởng hình); component của `components/ui` nhận qua prop truyền xuống phần tử gốc. Không dùng `data-part` để chọn trong CSS hay test hành vi (test dùng role và nhãn).
- Đổi `tools/parts.py` thì sinh lại `screens/` và chứng minh cùng pixel (chụp mọi file ở 360 và 1440 trước và sau, 0 ảnh khác), như lần gắn đầu (24.1t: 208/208 ảnh giống).

## Mẫu script (Playwright Node)

Bộ đo dùng chung: [`docs/process/ui-exemplars/client/tools/sp/`](../process/ui-exemplars/client/tools/sp/README.md) (`pnpm check:serve` chạy nền, rồi `node docs/process/ui-exemplars/client/tools/sp/run.mjs <ca> <360|1440> <light|dark> <out>`: đo hai bên theo `data-part`, chụp cả trang rồi cắt, phía concept lấy từ đệm, phân loại lệch, ảnh cắt cạnh nhau; thêm màn mới bằng một ca trong `specs.mjs`: route, seed, dữ liệu giả). Cần đo riêng thì viết theo mẫu dưới, chạy trong `apps/web` (có `@playwright/test`).

```js
// Cùng một hàm tạo context cho cả hai bên: chỉ khác URL (file:// cho HTML concept, http://localhost cho màn thật).
const contextFor = (browser, width, mode) => browser.newContext({
  viewport: { width, height: width <= 600 ? 800 : 900 },
  deviceScaleFactor: 2,
  colorScheme: mode, // 'light' | 'dark'
  reducedMotion: 'reduce',
  isMobile: width <= 600,
  hasTouch: width <= 600,
})

async function ready(page) {
  await page.evaluate(() => document.fonts.ready)
  const loaded = await page.evaluate(() => document.fonts.check('16px "Be Vietnam Pro"'))
  if (!loaded) throw new Error('Font chưa nạp: không so')
}

const PROPS = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'color',
  'background-color', 'border', 'border-radius', 'padding', 'gap', 'box-shadow']

// Số đo của một thành phần (px CSS, toạ độ theo trang) và các thuộc tính cần so.
const measure = (locator) => locator.evaluate((el, props) => {
  const box = el.getBoundingClientRect()
  const style = getComputedStyle(el)
  return {
    x: box.x, y: box.y + window.scrollY, width: box.width, height: box.height,
    style: Object.fromEntries(props.map((name) => [name, style.getPropertyValue(name)])),
  }
}, PROPS)

// Ảnh cắt 1:1: await locator.screenshot({ path, animations: 'disabled' })
```

Ghép ảnh cắt bằng Pillow mà không đổi cỡ: `Image.new` rộng bằng tổng hai ảnh, `paste` hai ảnh ở toạ độ nguyên.

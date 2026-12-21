---
name: tactile-clay-svg
description: >-
  Vẽ hoặc sửa minh hoạ SVG 3D chất liệu đất sét (không hoa, sao, lấp lánh) khi DESIGN.md cho phép dùng.
---

# Vẽ minh hoạ SVG 3D đất sét

Khi nào được dùng SVG 3D là luật của `DESIGN.md` (mục "Nhận diện"). Skill này chỉ là cách vẽ: vật liệu, hình học, chống lỗi và cách kiểm render.

Hạ tầng trong repo: bộ minh hoạ cũ đã xoá cùng tầng hiển thị ở M24 bước 0b; bộ mới dựng lại trong `shared/ui` dưới tên trung tính theo vai trò, không mang mô-típ hoa ([ADR-0007](../../../docs/architecture/decisions/0007-remove-flower-motif.md) mục 5). Đề xuất: thư mục `shared/ui/illustration/`, component `IllustrationSpot` (Loại A), `IllustrationEmblem` (Loại B), hàm `clayVariables`; tên chốt khi chủ dự án duyệt 24.N1. Giá trị biến và hình mẫu: `references/gold-anchors.md`.

**Không hoa, không sao, không lấp lánh** (chủ dự án chốt 2026-12-10, ADR-0007): không bông hoa, cánh hoa, sao, tia sáng nhiều cánh, chấm lấp lánh, kể cả làm chi tiết nhỏ. Đất sét tiết chế: ít khối, ít điểm nhấn.

## 1. Biến màu `--clay-*` (không hex cứng)

SVG chỉ đọc bộ biến `--clay-*` gắn theo theme đang chạy (giá trị cho từng theme × sáng/tối ở `references/gold-anchors.md`):

| Gradient / biến | Vai trò vật liệu |
|---|---|
| `url(#sb-clay-primary)` (`var(--clay-2)` → `var(--clay-1)`) | Đất sét chủ đạo, sáng lì từ trên xuống |
| `url(#sb-clay-primary-top)` (`var(--clay-3)` → `var(--clay-2)`) | Mặt trước sáng hơn khi cần tách hai mặt cùng tông |
| `url(#sb-clay-paper)` (`var(--clay-cream)` → `var(--clay-paper-2)`) | Vật liệu giấy (thẻ, trang, nhãn, mặt đồng hồ) |
| `url(#sb-clay-pop)` (`var(--clay-pop)` → `var(--clay-pop-deep)`) | Điểm nhấn vàng (vệt sáng, kẹp, chốt) |
| `url(#sb-clay-sub)` (`var(--clay-sub)` → `var(--clay-sub-deep)`) | Điểm nhấn phụ tương phản dịu |
| `url(#sb-clay-ok)` (`var(--clay-ok-light)` → `var(--clay-ok)`) | Xanh lá chỉ khi hình mang nghĩa đúng, đạt, hoàn thành |
| Màu đặc được dùng | `var(--clay-1)`, `var(--clay-cream)`, `var(--clay-sub-deep)`, `var(--clay-ok-deep)`, `var(--shadow-ink)`, `var(--clay-line)` |
| `#FFFFFF` | Chỉ cho vệt phản sáng (`opacity="0.22..0.75"`) và ký hiệu sắc nét trong khối (`✓`, `+`, vạch) |

### `<defs>` và trùng ID

1. Component gốc của bộ minh hoạ gắn bộ biến `--clay-*` lên thẻ `<svg>` và dùng `useId()` làm tiền tố cho `<defs>` cục bộ của mỗi SVG.
2. Không dùng ID gradient cố định toàn cục khi có nhiều `<Theme>` trong cùng DOM; luôn `useId()` hoặc tiền tố theo vùng theme.
3. Không `display: none` lên `<svg>` chứa `<defs>`; trên `<stop>` dùng `style={{ stopColor: 'var(--clay-...)' }}` để chạy ổn trên Chromium, WebKit và WebView Android/iOS.

## 2. Hình học

Chọn một trong hai khung theo cỡ hiển thị, rồi dựng ẩn dụ hình học cho chủ đề theo cùng ngữ pháp vật liệu.

### Loại A: hình lớn (`viewBox="0 0 140 120"`, hiển thị ~80–180 px, 10–16 phần tử)

Thứ tự vẽ từ dưới lên:

1. **Bóng tiếp đất** (`class="ground-shadow"`): một `<ellipse cx="70" cy="107" rx="38..48" ry="7..8" fill="var(--shadow-ink)" opacity="0.11"/>`.
2. **Khối chính** (có thể nghiêng `±2°..4°`): hình bo góc mềm (`rect` với `rx >= 18%` chiều cao, `circle`, `ellipse`, cung đơn giản). Độ dày 2.5D: một lớp đáy đặc 100% màu đậm hơn (`var(--clay-1)`, `var(--clay-ok-deep)`, `var(--clay-sub-deep)`) đặt dưới mặt trên `url(#sb-clay-*)`, dịch xuống `+5..7px` (khối lớn) hoặc `+2.5..3.5px` (khối tròn). Vệt sáng `#FFFFFF` (`opacity="0.22..0.36"`) ở mép trên trái.
3. **Lớp vật liệu phụ** (`class="float-card"`, tuỳ chủ đề): thường là giấy `url(#sb-clay-paper)` viền `stroke="var(--clay-line)" stroke-width="1.5"`, lệch tâm hoặc nghiêng ngược `±3°..6°`.
4. **Chi tiết kể chuyện** (`class="float-badge"`): tối đa 1–2 điểm nhấn (`pop` hoặc `sub`, ký hiệu tối giản như `✓`, `+`, vạch; không tia sáng, không sao) để hiểu ý trong một giây.

### Loại B: biểu tượng (`viewBox="0 0 36 36"`, hiển thị ~28–56 px, 4–6 phần tử)

- Toạ độ trong vùng `x: 4..32`, `y: 4..32`. Không bóng tiếp đất.
- Tối đa 3 vai trò vật liệu (ví dụ `primary` + giấy + đúng một màu nhấn `pop` hoặc `sub`).
- Bo góc rộng (`rx="4..6"` cho khối lớn, `rx="1.25..3"` cho chi tiết) để còn rõ ở `24 px`.

## 3. Chống lỗi

1. **Không quầng mờ quanh hình tròn:** không vẽ hình tròn bán trong suốt to hơn hoặc lệch bên dưới để giả bóng. Độ dày của hình tròn là hình tròn đặc (`opacity="1"`) màu đậm hơn, cùng `r`, dịch xuống `+2.5..3.5px`.
2. **Không bóng lòi ra ngoài:** bóng giữa hai lớp nằm trọn trong đường bao của vật bên dưới.
3. **Không** `<filter>`, `drop-shadow`, `<text>`, emoji, mặt hoạt hình, nét wireframe diện rộng, `<path>` cong nhiều điểm; không hoa, cánh hoa, sao, tia lấp lánh.
4. **Trợ năng:** hình đi cạnh tiêu đề có `aria-hidden="true"`; hình đứng riêng mang thông tin có `role="img" aria-label="..."`.
5. **Chuyển động:** nhóm tầng nổi vào `.float-card`, `.float-badge`, bóng vào `.ground-shadow`; chuyển động tắt khi `prefers-reduced-motion`.

## 4. Làm và kiểm

1. Đọc `references/gold-anchors.md` để lấy giá trị `--clay-*`, `<defs>` chuẩn và mật độ hình mẫu (mẫu là neo vật liệu, không phải danh sách chủ đề).
2. Vẽ theo Loại A hoặc B. Hình dùng ở từ hai nơi trở lên đặt trong thư mục minh hoạ của `apps/web/src/shared/ui/` (tên trung tính, xem đầu file).
3. Render thật trên Chromium (Playwright) ở sáng và tối của mỗi theme, chụp và mở ảnh xem:
   - không hình nào bị đen (`<defs>` nằm trong vùng có `--clay-*`);
   - không quầng mờ quanh hình tròn, không bóng lòi ra nền;
   - đặt cạnh các mẫu trong `references/gold-anchors.md` vẫn như cùng một bộ.
4. **Bộ nhiều hình (từ 6 hình trở lên): cổng mẫu.** Vẽ 6 hình đại diện trước, mỗi hình chụp phóng to (ít nhất 240 px) đặt cạnh A1–A4 trên cùng một tấm. Gửi tấm đó cho chủ dự án duyệt (phiên con gửi Lead). Chỉ vẽ phần còn lại khi đã duyệt. Không tự đặt khung khác Loại A hoặc B; cần cỡ khác thì co cùng khung (sổ lỗi `2026-12-10-illustration-set-off-skill-grammar`).

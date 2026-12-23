---
name: tactile-clay-svg
description: >-
  Vẽ hoặc sửa minh hoạ SVG của MemoX: hình lớn kiểu tĩnh vật, biểu tượng nhỏ đất sét (không hoa, sao, lấp lánh) khi DESIGN.md cho phép dùng.
---

# Vẽ minh hoạ SVG

Khi nào được dùng là luật của `DESIGN.md` (mục "Nhận diện"). Skill này chỉ là cách vẽ. Có hai loại, chọn theo cỡ hiển thị:

| | Dùng cho | Kiểu | Token |
|---|---|---|---|
| **Loại A** (khung 140×120) | Bộ 30 hình (`CoverIllustration`), hình "hoàn thành" (`Illustration`) | Tĩnh vật ([ADR 0012](../../../docs/architecture/decisions/0012-still-life-illustration-style.md)) | `--still-*` |
| **Loại B** (khung 36×36, 28–56 px) | Biểu tượng nhỏ như `daypart.tsx` | Đất sét tiết chế | `--clay-*` |

Cả hai loại: không hoa, không sao, không tia hay chấm lấp lánh (ADR-0007), không mặt hoạt hình, không `<filter>`, `<text>`, `<image>`, không màu viết trần.

## 1. Loại A: tĩnh vật

Khối vẽ ở `apps/web/src/shared/ui/illustration/still-life-parts.tsx`: `Face` (mảng), `Edge` (nét), `Disc` (elip), `Ring` (vòng), `Contact` (bóng tiếp đất). Hình mẫu là chính bộ hiện có: `cover-art-*.tsx`.

1. **Tỷ lệ của vật thật.** Xe đạp có khung kim cương và nan hoa; máy bay có cánh xuôi sau. Không phóng to đầu, không làm mập, không bo tròn mọi góc.
2. **Khối bằng hai mặt phẳng màu.** Ánh sáng từ trái: phần lớn vật dùng tông gốc, dải bên phải dùng tông `-deep` (hoặc `paper` → `paper-shade` → `paper-deep`). Không gradient, không vệt trắng phản sáng dày.
3. **Màu theo chất liệu:** `ink` (kim loại sơn, da, vải), `paper` (giấy, sứ, tường), `brass` (đồng, gỗ, bánh), `brick` (đất nung, da thuộc), `teal` (men, lá, vải bìa), `glass`. Mỗi hình 3–5 chất liệu, một chất liệu chiếm phần lớn.
4. **Chi tiết là thứ có trên vật thật** (khoá, đường may, vạch chia), nét 0,7–2,8. Nét mảnh hơn 1 chỉ để làm giàu cỡ lớn; bỏ nó đi hình vẫn phải nhận ra ở 48 px.
5. **Đứng trên mặt bàn:** `Contact` ở `cy` 104–107, đáy vật chạm bóng. Vật nằm hoặc bay (vé, bút, lá, máy bay) dùng một bản sao màu `shadow` lệch 3–5 px, `opacity` 0.13–0.14.
6. Vật nền sáng (`paper`) phải có mặt tối hoặc viền đủ rõ trên bìa trắng.

## 2. Loại B: biểu tượng đất sét

Toạ độ trong `4..32`, 4–6 phần tử, tối đa 3 vai trò vật liệu, bo rộng, không bóng tiếp đất. Độ dày của hình tròn là hình tròn đặc màu `-deep` dịch xuống 2.5–3.5 px, không quầng mờ. Gradient dùng `useId()` làm tiền tố id; `<stop>` đặt màu bằng `style`. Hình mẫu: `references/gold-anchors.md`.

## 3. Trợ năng

Hình đi cạnh tiêu đề có `aria-hidden="true"`; hình đứng riêng mang thông tin có `role="img"` và `aria-label`.

## 4. Làm và kiểm

1. Render thật trên Chromium ở `/dev`, sáng và tối. Xem ở ba chỗ: hình lớn (≥ 200 px), trên bìa bộ thẻ, và ô 48 px.
2. Chế độ tối: hình đặt thẳng trên nền tối vẫn thấy đủ dáng; hình trong `.scheme-paper` giữ màu sáng.
3. **Từ 6 hình mới trở lên: cổng mẫu.** Vẽ 6 hình đại diện, đặt cạnh hình đang dùng trên một tấm, gửi chủ dự án duyệt rồi mới vẽ tiếp.

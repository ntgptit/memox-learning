# Logo MemoX: vẽ lại 2026-12-12

Chủ dự án chọn hướng C ("Một nét từ M sang X") trong vòng 1, ngày 2026-12-12. Logo vẫn là chữ lồng MX khoét trong ô tím, hướng B đã chốt ngày 2026-12-10 ở 24.N1.

## Vì sao vẽ lại

Bản 2026-12-10 dựng X dựa vào chân phải thẳng đứng của M. Cách dựng đó để lại một khe tam giác hẹp giữa hai chữ. Ở 16 px khe bị bít và logo nhòe thành một cục. Nét chữ cũng mảnh (2,6/32) nên trông như gõ từ một font có sẵn.

## Ý tưởng

Chân phải của M không dựng thẳng mà chạy tiếp thành nét chéo của X. Chữ X chỉ còn thêm một nét cắt ngang. Toàn bộ dấu gồm một nét gấp khúc và một nét cắt.

## Vòng 1

[`round1/concepts.png`](round1/concepts.png) xếp cạnh nhau bản hiện tại và ba hướng:
- B: giữ ý cũ, nét dày hơn;
- C: hướng đã chọn;
- D: "Memo mũ x".

[`round1/pixels-16-32.png`](round1/pixels-16-32.png) render từng hướng ở đúng 16 và 32 px. Chỉ hướng C còn đọc ra MX ở 16 px.

## File

| File | Dùng cho |
|---|---|
| `apps/web/src/shared/ui/brand/assets/logo-mark.svg` | Dấu chính, nguồn của `LogoMark` (lưới 32, nét 3, ô bo 8) |
| `apps/web/src/shared/ui/brand/assets/favicon.svg` | Favicon: ô gần kín khung, chữ rộng hơn, nét 3,4 |
| `apps/web/src/shared/ui/brand/assets/app-glyph.svg` | Chữ trắng trên nền tím của icon app, cùng dáng favicon |
| `kit/memox-mark-*.svg`, `.png` | Dấu tím, tím chế độ tối, đen, trắng |
| `kit/memox-lockup-*.svg`, `.png` | Dấu và chữ "MemoX" trên nền sáng, nền tối, nền tím |
| `kit/board/slide-*.png` | Bảng trình bày: tóm tắt yêu cầu, logo, ngữ cảnh dùng (icon app, tab, web, hồ sơ, thẻ) |

Icon của app (favicon, PWA, iOS, Android, splash, ảnh chia sẻ) sinh từ ba SVG nguồn bằng `pnpm brand:icons`. Không sửa tay các PNG đó.

Chữ trong file lockup là chữ sống: Be Vietnam Pro 800, nhúng sẵn trong SVG. Trong app, chữ "MemoX" là HTML với lớp `type-logo`. Muốn dùng lockup ngoài app (in ấn, cửa hàng ứng dụng) thì phải chuyển chữ thành hình trước.

Bảng trình bày dựng lại bằng skill `logo-design` từ [`kit/presentation-spec.json`](kit/presentation-spec.json). Lệnh: `python .claude/skills/logo-design/scripts/presentation_board.py docs/process/logo-redesign/kit/presentation-spec.json -o <thư mục tạm>/board.html --png-dir docs/process/logo-redesign/kit/board`.

## Cách dùng

- **Khoảng trống:** quanh logo chừa ít nhất 1/4 cạnh ô tím.
- **Cỡ nhỏ nhất:**
  - dấu 16 px, dùng `favicon.svg` ở cỡ dưới 24 px;
  - dấu và chữ "MemoX" cao 20 px.
- **Màu:**

  | Vai trò | Màu |
  |---|---|
  | Ô | tím `#5B3FE4` (token `--logo`; chế độ tối `#9786FF`) |
  | Chữ "Memo" | màu chữ của trang |
  | Chữ "X" | màu logo |

  Trên nền tím, cả dấu và chữ đều trắng (`Logo tone="inverse"`).
- **Không làm:**
  - kéo méo, xoay;
  - đổi màu ngoài bảng trên;
  - thêm bóng, viền, gradient, 3D;
  - tách chữ X ra khỏi chân M;
  - gõ lại "MX" bằng font.
- **Nhãn hiệu:** chưa tra trùng. Chủ dự án tự làm trước khi phát hành.

## Chưa đổi

- Concept site học (`docs/process/ui-exemplars/client/`, `MX_PATH` trong `tools/kit.py` và các trang HTML đã sinh) vẫn vẽ dấu cũ. Đó là ảnh đích đã duyệt ở 24.N1; so màn với concept (SP) sẽ lệch ở ô logo.
- Ảnh cũ trong `docs/process/m24-n3-shots/` giữ nguyên làm lịch sử.

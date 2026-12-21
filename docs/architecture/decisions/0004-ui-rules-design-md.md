# 0004 — Luật giao diện chỉ ở DESIGN.md và skill `ui`

- Trạng thái: Bị thay bởi [0006](0006-shadcn-presentation-layer.md) (2026-12-10) về phần Astryx (mục 3, Hệ quả); luật giao diện vẫn chỉ ở `DESIGN.md` và skill `ui`. Trước đó: Accepted (chủ dự án, 2026-12-09), thay [0001](0001-astryx-ui.md).

## Bối cảnh

Kiểu Editorial Bento, giấy kem, serif, ảnh 3D ở khắp nơi (DES-01..04, 16 chuẩn Craft, M22) làm app giống tạp chí và đồ chơi, không giống app học. Luật nằm rải ở 13 skill và nhiều tài liệu, agent chép màn hiện có thay vì làm theo việc của người dùng.

## Quyết định

1. Bỏ DES-01..04, 16 chuẩn Craft, Editorial Bento, giấy kem, serif, bút dạ vàng, ảnh raster 3D đất sét, Academic Ink, Terracotta, Soft Expressive EdTech, Visual Baseline V1 của `/exams`. Giữ SVG 3D `BloomClay*`, chỉ dùng chọn lọc theo mục "Ảnh" của `DESIGN.md`. *Bị thay một phần bởi [0007](0007-remove-flower-motif.md) (2026-12-10): minh hoạ giữ, nhưng không hoa, sao, lấp lánh và đổi sang tên trung tính.*
2. Các màn hiện tại không phải mẫu: đọc để lấy dữ liệu, state, hành động; không chép bố cục.
3. Bỏ luật "chỉ component và prop Astryx" (2026-12-08). Astryx lo điều khiển và hành vi; Tailwind với token lo bố cục, chữ, mảng màu. *Sửa 2026-12-09 (chủ dự án):* màn mới dựng bằng component Astryx thay thẻ HTML gốc, kể cả bố cục; thẻ gốc chỉ là ngoại lệ có chú thích `astryx-exception` (`DESIGN.md`, mục "Dựng bằng gì").
4. Bỏ lệnh đóng băng quy trình thiết kế và bước "mọi màn bắt đầu từ `astryx build`/template".
5. Chỉ duyệt 4 màn mẫu (Bắt đầu, Danh sách, Tập trung, Vận hành); màn khác kế thừa màn mẫu cùng loại.
6. Luật giao diện chỉ ở `DESIGN.md` và `.claude/skills/ui/SKILL.md`. `tactile-clay-svg` chỉ là hướng dẫn kỹ thuật vẽ SVG.

## Hệ quả

- `DESIGN.md` thắng khối `ASTRYX` của CLI khi mâu thuẫn. `scripts/check-ui.mjs` (trong `pnpm lint`) chặn vi phạm mới; vi phạm cũ nằm trong baseline và chỉ được giảm.

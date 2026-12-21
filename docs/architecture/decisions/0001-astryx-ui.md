# 0001 — Giao diện dựng bằng Astryx theo quy trình chính thức

- Trạng thái: Bị thay bởi [0006](0006-shadcn-presentation-layer.md) (2026-12-10): Astryx đã bỏ khỏi app. Trước đó Superseded bởi [0004](0004-ui-rules-design-md.md) (2026-12-09). Astryx vẫn là thư viện component; quy trình `astryx build`/template, luật "chỉ component Astryx" và theme neutral không còn hiệu lực.

## Bối cảnh

StudyBloom cần một design system cho toàn bộ `apps/web` (site học, site quản trị, trang công khai), chạy tốt trên điện thoại 360 px và desktop, sáng và tối, chữ Việt và Hàn, và để agent AI viết đúng mà không phải tự nghĩ ra quy ước giao diện.

## Quyết định

1. Giao diện dùng **Astryx**: `@astryxdesign/core`, theme `@astryxdesign/theme-neutral`, `@astryxdesign/cli` cùng phiên bản và ghim chính xác trong `apps/web/package.json`; StyleX cho phần style riêng qua prop `xstyle`.
2. **Quy trình là quy trình chính thức của Astryx**: `astryx build` → `astryx template` → `astryx component` → `astryx doctor` → review "Is my code good?". Hướng dẫn cho agent là khối do `astryx init` ghi vào `apps/web/AGENTS.md` và `apps/web/CLAUDE.md`, làm mới bằng `astryx upgrade --apply` khi nâng phiên bản. Phần riêng của repo (sổ đăng ký màn, nghiệp vụ, ranh giới `ui/`, i18n, kiểm chứng) ở `docs/process/ui-development.md` (đã xoá 2026-12-09).
3. **Theme neutral mặc định của Astryx, không sửa gì** (chủ dự án, 2026-11-27: đưa mọi thứ về mặc định trước), nối vào app qua module do `astryx theme add neutral` sinh (`apps/web/src/astryx-themes.ts`). Muốn đổi theme thì làm bằng theme editor của Astryx và do chủ dự án duyệt; không ghi đè từng trang.
4. Icon qua `Icon` của Astryx, tên ngữ nghĩa trước, không có thì component của `@heroicons/react/24/outline`.

## Hệ quả

- Code mới không có `<div>`/`<span>` trần, `style={{…}}`, `className` dàn trang hay giá trị màu/px tuỳ ý; file cũ còn vi phạm được đếm ở `apps/web/src/shared/styles/astryx-raw-markup-baseline.json` và chỉ được giảm.
- `pnpm gate` chạy `pnpm astryx:check` (`astryx doctor --built dist`); `astryx doctor --built src` báo các chỗ dùng Astryx chưa tốt trong source, việc dọn dần, không được tăng thêm.
- Nâng Astryx: nâng mọi gói `@astryxdesign/*` cùng lúc, chạy `astryx upgrade --from <bản cũ> --apply`, `astryx doctor`, kiểm chứng như một thay đổi `apps/web`.

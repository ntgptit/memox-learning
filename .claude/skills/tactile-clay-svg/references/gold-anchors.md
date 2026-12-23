# Mẫu biểu tượng đất sét (Loại B)

Chỉ còn cho biểu tượng 36×36. Hình lớn 140×120 vẽ kiểu tĩnh vật (ADR 0012), mẫu là `apps/web/src/shared/ui/illustration/cover-art-*.tsx`. Giá trị `--clay-*` ở `apps/web/src/index.css`; gradient dựng như `apps/web/src/shared/ui/objects/daypart.tsx`. Tên `sb-clay-*` bên dưới là chỗ đặt id gradient của hình.

## Mẫu

```xml
<!-- B1: Luyện thi TOPIK -->
<svg viewBox="0 0 36 36" aria-hidden="true">
  <rect x="6" y="7" width="24" height="25" rx="6" fill="url(#sb-clay-primary)"/>
  <rect x="10" y="9" width="16" height="2" rx="1" fill="#FFFFFF" opacity="0.22"/>
  <rect x="11" y="4" width="14" height="6.5" rx="3.25" fill="url(#sb-clay-pop)"/>
  <rect x="11" y="16" width="14" height="3" rx="1.5" fill="var(--clay-cream)"/>
  <rect x="11" y="22" width="9.5" height="3" rx="1.5" fill="var(--clay-cream)" opacity="0.72"/>
</svg>

<!-- B2: Thư viện mẫu & Lớp học -->
<svg viewBox="0 0 36 36" aria-hidden="true">
  <rect x="5" y="11" width="26" height="19" rx="6" fill="url(#sb-clay-primary)"/>
  <rect x="8" y="7" width="20" height="16" rx="4.5" fill="url(#sb-clay-paper)" stroke="var(--clay-line)" stroke-width="1"/>
  <circle cx="27.5" cy="10.5" r="5.5" fill="url(#sb-clay-sub)"/>
  <circle cx="25.8" cy="8.8" r="1.5" fill="#FFFFFF" opacity="0.45"/>
</svg>

<!-- B3: Kỹ năng Nghe -->
<svg viewBox="0 0 36 36" aria-hidden="true">
  <path d="M9 20 V17 A9 9 0 0 1 27 17 V20" fill="none" stroke="var(--clay-1)" stroke-width="3.2" stroke-linecap="round"/>
  <rect x="5.5" y="18" width="6.5" height="11" rx="3.25" fill="url(#sb-clay-primary)"/>
  <rect x="24" y="18" width="6.5" height="11" rx="3.25" fill="url(#sb-clay-primary)"/>
  <circle cx="18" cy="24" r="4" fill="url(#sb-clay-pop)"/>
</svg>

<!-- B4: Truyện song ngữ -->
<svg viewBox="0 0 36 36" aria-hidden="true">
  <rect x="5" y="8" width="13.5" height="21" rx="4" fill="url(#sb-clay-primary)"/>
  <rect x="17.5" y="8" width="13.5" height="21" rx="4" fill="url(#sb-clay-paper)" stroke="var(--clay-line)" stroke-width="1"/>
  <rect x="21" y="14" width="6.5" height="3" rx="1.5" fill="url(#sb-clay-pop)"/>
  <rect x="21" y="20" width="6.5" height="2.5" rx="1.25" fill="var(--clay-1)" opacity="0.35"/>
</svg>
```

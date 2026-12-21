# Tactile Soft-Clay SVG — Token Table & Gold Anchors

Tất cả mẫu dưới đây đã được render kiểm chứng trên Chromium (0 quầng mờ, 0 bóng lòi biên, tự thích ứng 4 chế độ Light/Dark × Ink/Terracotta).

Ngày 2026-12-10 bỏ sao và tia khỏi A1, A2 (ADR-0007): A1 mất ngôi sao trang trí, huy hiệu của A2 đổi thành hạt tròn `pop`. Mọi phần còn lại của các mẫu là mẫu trọn vẹn: vật liệu, khung, độ dày, mật độ.

> **Lưu ý quan trọng:** Các mẫu này là **neo phong cách (style anchors)** về vật liệu, mật độ hình học, bán kính bo góc và độ dày 2.5D — **KHÔNG phải danh sách chủ đề khép kín**. Khi màn hình cần bất kỳ chủ đề mới nào (kính lúp, đám mây ngoại tuyến, ổ khoá, chuông, cúp, hộp quà, khiên, lịch, biểu đồ…), hãy tự sáng tạo bố cục mới theo đúng ngữ pháp ở `SKILL.md`.

## 1. Bảng giá trị Token `--clay-*` (2 Theme × 2 Mode)

| Biến CSS | `studybloom-ink` Light | `studybloom-ink` Dark | `studybloom-terracotta` Light | `studybloom-terracotta` Dark |
|---|---|---|---|---|
| `--clay-1` | `#284B82` | `#3E66AA` | `#B34D34` | `#B85B48` |
| `--clay-2` | `#587DB8` | `#76A2EC` | `#DC8067` | `#E4938E` |
| `--clay-3` | `#83A5DC` | `#A5C4F7` | `#F0B2A0` | `#F4BEBA` |
| `--clay-cream` | `#FBF9F3` | `#F3F0EA` | `#FBF9F3` | `#F3F0EA` |
| `--clay-paper-2` | `#EFE9DD` | `#DDD7CB` | `#EFE9DD` | `#DDD7CB` |
| `--clay-pop` | `#F4D24C` | `#FBDA83` | `#F4D24C` | `#FBDA83` |
| `--clay-pop-deep` | `#DDA81E` | `#D9A93B` | `#DDA81E` | `#D9A93B` |
| `--clay-sub` | `#E99C97` | `#EA9E99` | `#479871` | `#54AD82` |
| `--clay-sub-deep` | `#C46861` | `#BA615B` | `#226645` | `#2B7250` |
| `--clay-ok` | `#16653E` | `#3B9D6B` | `#16653E` | `#3B9D6B` |
| `--clay-ok-deep` | `#0F4B2D` | `#25704A` | `#0F4B2D` | `#25704A` |
| `--clay-ok-light` | `#3FA671` | `#72CFA0` | `#3FA671` | `#72CFA0` |
| `--clay-line` | `rgba(22,26,32,0.12)` | `rgba(255,255,255,0.14)` | `rgba(22,26,32,0.12)` | `rgba(255,255,255,0.14)` |
| `--shadow-ink` | `#16243D` | `#05080C` | `#3D1A12` | `#0B0605` |

## 2. Shared `<defs>` (ĐẶT BÊN TRONG vùng có khai báo `--clay-*`)

```xml
<svg width="0" height="0" aria-hidden="true" style="position:absolute;width:0;height:0;overflow:hidden;pointer-events:none;">
  <defs>
    <linearGradient id="sb-clay-primary" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-2)" />
      <stop offset="100%" style="stop-color:var(--clay-1)" />
    </linearGradient>
    <linearGradient id="sb-clay-primary-top" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-3)" />
      <stop offset="100%" style="stop-color:var(--clay-2)" />
    </linearGradient>
    <linearGradient id="sb-clay-paper" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-cream)" />
      <stop offset="100%" style="stop-color:var(--clay-paper-2)" />
    </linearGradient>
    <linearGradient id="sb-clay-pop" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-pop)" />
      <stop offset="100%" style="stop-color:var(--clay-pop-deep)" />
    </linearGradient>
    <linearGradient id="sb-clay-sub" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-sub)" />
      <stop offset="100%" style="stop-color:var(--clay-sub-deep)" />
    </linearGradient>
    <linearGradient id="sb-clay-ok" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0%" style="stop-color:var(--clay-ok-light)" />
      <stop offset="100%" style="stop-color:var(--clay-ok)" />
    </linearGradient>
  </defs>
</svg>
```

## 3. Gold Anchors — Loại A: Spot Illustration (`140×120`)

### A1. Ôn tập Flashcard (Review Hero)
```xml
<svg viewBox="0 0 140 120" aria-hidden="true">
  <ellipse class="ground-shadow" cx="70" cy="107" rx="46" ry="7.5" fill="var(--shadow-ink)" opacity="0.11"/>
  <g transform="rotate(-4 60 76)">
    <rect x="18" y="57" width="80" height="42" rx="15" fill="var(--clay-1)"/>
    <rect x="20" y="50" width="78" height="41" rx="14" fill="url(#sb-clay-primary)"/>
    <rect x="26" y="52.5" width="66" height="3.5" rx="1.75" fill="#FFFFFF" opacity="0.26"/>
    <rect x="42" y="54" width="52" height="17" rx="8" fill="var(--shadow-ink)" opacity="0.18"/>
  </g>
  <g class="float-card">
    <g transform="rotate(4 73 43)">
      <rect x="42" y="18" width="64" height="49" rx="13" fill="url(#sb-clay-paper)" stroke="var(--clay-line)" stroke-width="1.5"/>
      <rect x="49" y="21" width="50" height="2.5" rx="1.25" fill="#FFFFFF" opacity="0.75"/>
      <rect x="52" y="30" width="36" height="9" rx="4" fill="url(#sb-clay-pop)"/>
      <rect x="52" y="45" width="42" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.35"/>
      <rect x="52" y="54" width="26" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.22"/>
    </g>
  </g>
  <g class="float-badge">
    <circle cx="108" cy="40.5" r="14" fill="var(--clay-sub-deep)"/>
    <circle cx="108" cy="38" r="14" fill="url(#sb-clay-sub)"/>
    <circle cx="103.5" cy="33" r="3.8" fill="#FFFFFF" opacity="0.34"/>
    <path d="M102.5 38.5 L106.2 42 L113.8 34.5" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>
```

### A2. Học từ mới (Learn New Cards)
```xml
<svg viewBox="0 0 140 120" aria-hidden="true">
  <ellipse class="ground-shadow" cx="70" cy="107" rx="44" ry="7.5" fill="var(--shadow-ink)" opacity="0.11"/>
  <g transform="rotate(-2 70 72)">
    <rect x="20" y="54" width="100" height="44" rx="14" fill="var(--clay-1)"/>
    <rect x="22" y="48" width="96" height="42" rx="13" fill="url(#sb-clay-primary)"/>
    <rect x="28" y="50.5" width="84" height="3" rx="1.5" fill="#FFFFFF" opacity="0.22"/>
  </g>
  <g class="float-card">
    <rect x="30" y="34" width="38" height="48" rx="9" fill="url(#sb-clay-paper)" stroke="var(--clay-line)" stroke-width="1.4" transform="rotate(-6 49 58)"/>
    <rect x="72" y="34" width="38" height="48" rx="9" fill="url(#sb-clay-paper)" stroke="var(--clay-line)" stroke-width="1.4" transform="rotate(6 91 58)"/>
    <rect x="39" y="48" width="22" height="6" rx="3" fill="url(#sb-clay-pop)" transform="rotate(-6 50 51)"/>
    <rect x="79" y="48" width="22" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.32" transform="rotate(6 90 50)"/>
    <rect x="79" y="58" width="16" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.2" transform="rotate(6 87 60)"/>
  </g>
  <g class="float-badge">
    <circle cx="70" cy="26.5" r="9" fill="var(--clay-pop-deep)"/>
    <circle cx="70" cy="24" r="9" fill="url(#sb-clay-pop)"/>
    <circle cx="67" cy="21" r="2.4" fill="#FFFFFF" opacity="0.5"/>
  </g>
</svg>
```

### A3. Hoàn thành mục tiêu ngày (Today Done — Success)
```xml
<svg viewBox="0 0 140 120" aria-hidden="true">
  <ellipse class="ground-shadow" cx="70" cy="107" rx="40" ry="7.5" fill="var(--shadow-ink)" opacity="0.11"/>
  <rect x="36" y="84" width="68" height="17" rx="8.5" fill="var(--clay-1)"/>
  <rect x="42" y="79" width="56" height="15" rx="7.5" fill="url(#sb-clay-primary)"/>
  <rect x="48" y="81" width="44" height="2.5" rx="1.25" fill="#FFFFFF" opacity="0.25"/>
  <g class="float-card">
    <circle cx="70" cy="54.5" r="29" fill="var(--clay-ok-deep)"/>
    <circle cx="70" cy="51" r="29" fill="url(#sb-clay-ok)"/>
    <circle cx="70" cy="51" r="22.5" fill="none" stroke="#FFFFFF" stroke-width="1.5" opacity="0.25"/>
    <ellipse cx="59" cy="36" rx="8.5" ry="4.5" fill="#FFFFFF" opacity="0.28" transform="rotate(-32 59 36)"/>
    <path d="M57 52 L66 61 L84 42" fill="none" stroke="#FFFFFF" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <g class="float-badge">
    <circle cx="105" cy="30" r="8.5" fill="url(#sb-clay-pop)"/>
    <circle cx="102.5" cy="27.5" r="2.4" fill="#FFFFFF" opacity="0.5"/>
    <circle cx="33" cy="38" r="5" fill="url(#sb-clay-sub)"/>
  </g>
</svg>
```

### A4. Luyện thi TOPIK (Exam Prep)
```xml
<svg viewBox="0 0 140 120" aria-hidden="true">
  <ellipse class="ground-shadow" cx="70" cy="107" rx="42" ry="7.5" fill="var(--shadow-ink)" opacity="0.11"/>
  <g transform="rotate(-3 68 62)">
    <rect x="34" y="25" width="68" height="76" rx="15" fill="var(--clay-1)"/>
    <rect x="36" y="20" width="66" height="75" rx="14" fill="url(#sb-clay-primary)"/>
    <rect x="44" y="33" width="50" height="53" rx="9" fill="url(#sb-clay-paper)"/>
    <rect x="52" y="43" width="26" height="7" rx="3.5" fill="url(#sb-clay-pop)"/>
    <rect x="52" y="56" width="34" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.32"/>
    <rect x="52" y="66" width="24" height="5" rx="2.5" fill="var(--clay-1)" opacity="0.20"/>
    <rect x="52" y="13" width="34" height="14" rx="7" fill="url(#sb-clay-pop)"/>
    <rect x="58" y="15.5" width="22" height="3" rx="1.5" fill="#FFFFFF" opacity="0.45"/>
  </g>
  <g class="float-badge">
    <circle cx="103" cy="77.5" r="15.5" fill="var(--clay-sub-deep)"/>
    <circle cx="103" cy="75" r="15.5" fill="url(#sb-clay-sub)"/>
    <circle cx="103" cy="75" r="10.5" fill="var(--clay-cream)"/>
    <path d="M103 69 L103 75 L108 77.5" fill="none" stroke="var(--clay-1)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>
```

## 4. Gold Anchors — Loại B: Tile Emblem (`36×36`)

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

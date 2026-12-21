# Bỏ mô-típ hoa và đổi tên app (M24, WP 24.N0–N3)

Chủ dự án chốt 2026-12-10: bỏ hẳn mô-típ hoa khỏi app, từ logo tới logic hiển thị, làm một lần trong M24, trước khi dựng vật thể và màn. Bổ sung cùng ngày: tên app đổi từ StudyBloom thành **MemoX** (mục F). Quyết định và các mặc định thiết kế: [ADR 0007](../architecture/decisions/0007-remove-flower-motif.md). Kế hoạch WP: [`wbs.md`](wbs.md) §24.

Kiểm kê trên `rewrite/shadcn` `8ad01564` (Lead, 2026-12-10). Mẫu tìm:

```bash
rg -l --hidden -g '!.git/**' -P '(?i)(?<!study)(?<!study-)(?<!study_)(?<!study )bloom|blossom|petal|tím hoa|hoa nhớ|cánh hoa|hoa nở|(?<!chữ )(?<![\p{L}])hoa(?![\p{L}])|#ff6b8e' \
  -g '!docs/archive/**' -g '!docs/defects/**' -g '!docs/_generated/**' -g '!apk/**' .
```

Mẫu loại tên app (`StudyBloom`, `Study Bloom`, `study-bloom`) và id `studybloom-*`. `--hidden` thêm ở 24.N0: thiếu nó `rg` bỏ qua `.claude/`, `.agents/` (mục G). Kết quả còn khớp nhầm, đã loại bằng tay: "chữ hoa", "hoa thường", "hoa/thường", "viết hoa", "in hoa" (chữ in hoa); "hoa hồng" (tiền hoa hồng, `monetization.md`); tên người "Hoa" (`support-admin-live.test.ts`); từ "hoa" làm dữ liệu dịch (`card-search.test.ts`); "light bloom" (ánh sáng, `public/app-scene`). Khi sửa, chạy lại mẫu: mỗi kết quả còn lại phải thuộc mục "Không đổi" hoặc khớp nhầm ở trên.

## A. Tài liệu (24.N0)

| File | Chỗ dính hoa | Việc |
|---|---|---|
| `DESIGN.md` | Tên "Tím hoa"; màu hoa `#FF6B8E` (logo, vạch thẻ, chuỗi ngày); vạch hồng và thẻ hồng sau thẻ học; "hoa nhớ 5 cánh"; SVG `BloomClay*` | Theo ADR 0007; giữ ≤ 120 dòng |
| `docs/product/business-rules.md` | Khối "Hoa nhớ" của S37 (mục Màn Tiến độ, dòng ~436) và mọi chỗ "cánh hoa", "nở" nói về mức thuộc | Đổi sang "mức thuộc 5 nấc", giữ luật 20 %/nấc, chưa đủ một nấc tính 0 |
| `docs/product/features/stories.md` | I16: bìa truyện vẽ bằng `BloomDeckCover` | Đổi tên trung tính |
| `docs/product/project-brief.md` | Dòng 78 "không lạm dụng hoạ tiết hoa lá" | Đúng hướng; thêm "không mô-típ hoa" nếu cần, không đổi ý |
| `docs/screens/screens.yaml` | Not-found (BloomClay); test `shared/ui/bloom/…`; S37 impl | Đăng ký trước code (skill `screen-registry`) |
| `docs/screens/screen-states.yaml` | BloomClay ở not-found và trạng thái trống S05b; khối "Hoa nhớ" ở S37 | Như trên; giữ ID |
| `docs/architecture/decisions/0005-learner-site-five-areas.md`, `0006-shadcn-presentation-layer.md` | Tên gói concept "Tím hoa" | Ghi chú "tên cũ, xem ADR 0007"; không viết lại lịch sử |
| `docs/architecture/decisions/0004-ui-rules-design-md.md` | "Giữ SVG 3D `BloomClay*`" | Ghi "bị thay một phần bởi ADR 0007" |
| `docs/architecture/shadcn-rules.md` | Token `--blossom` trong bảng SC11; SC12 | Theo hai phương án màu hồng của ADR 0007 (tên theo vai trò, không "blossom") |
| `docs/architecture/frontend.md` | "hoa nhớ" trong danh sách vật thể | "mức thuộc" |
| `docs/README.md` | "khối nhận diện Tím hoa" | Tên trung tính |
| `.claude/skills/tactile-clay-svg/SKILL.md` | `BloomClay*`, hoa, sao, lấp lánh | Đổi tên trung tính; cấm hoa, sao, lấp lánh |
| `docs/process/ui-exemplars/client/README.md`, `tools/README.md` | Tên "Tím hoa", hoa | 24.N1 sửa cùng concept |
| `docs/plans/client-site-redesign.md` (27), `m23-open-issues.md` (9), `wbs.md` (13 ở các dòng M23 trở về trước) | Lịch sử M23 | Không sửa (lịch sử); `wbs.md` §24 trỏ tới kế hoạch này |

24.N0 đã sửa mọi file của bảng trên, trừ hai dòng giao 24.N1 và dòng lịch sử. Sau khi sửa, kết quả còn lại của mẫu trong các file đó chỉ là: khớp nhầm ở trên; lời của luật mới (cấm hoa, "không mô-típ hoa", tên token bị cấm `--blossom`, `--petal`, `bloom`, `blossom`, `petal`); tên cũ nhắc để trỏ việc đổi tên ("trước M24 là `BloomDeckCover`", "trước 2026-12-10 là "Hoa nhớ"", `BloomClay*`, "Tím hoa (tên cũ, xem ADR 0007)"); ADR 0007 và bản kiểm kê này.

## B. Concept (24.N1, chỉ trong `docs/process/ui-exemplars/`)

- `client/tools/kit.css` (7), `kit.py` (17), `s_auth.py` (2), `s_decks.py` (13), `s_exams.py` (1), `s_home.py` (2), `s_me.py` (5), `s_stories.py` (8), `s_study.py` (5), `gallery.py` (3), `ia.py` (2).
- `client/index.html` (9), `client/router.html` (7), `client/screens/*.html`: 104/104 file (sinh lại từ script), `client/shots/` (ảnh, dựng lại).
- `client/tools/sp/seeds.mjs` (7), `sp/specs.mjs` (13): dữ liệu giả và bộ chọn của SP (24.1t mục 5d đổi sang `data-part`).
- `start/target.html` (26) và ảnh `start/*.png`, `start/brand-kit.png`.

## C. Code (24.N2; ngoại lệ của ADR 0006 điều 4 chỉ cho các file domain/data ở đây)

| File | Việc |
|---|---|
| `shared/lib/memory-bloom.ts` (+ test) | → `mastery-level.ts` |
| `features/decks/domain/card-bloom.ts` (+ test) | → `card-mastery.ts` |
| `features/stats/domain/memory-bloom-counts.ts` (+ test) | → `mastery-counts.ts` (`bloomCounts`, `BloomCounts`, `byPetals` đổi tên) |
| `features/stats/data/stats-reader.ts` (+ test) | Trường `bloom` đổi theo |
| `l10n/messages/stats.ts` | `stats.bloom.*` (vi, en) → khoá và chuỗi "mức thuộc" |
| `l10n/messages/decks.ts` | `deck.cover.bloom` |
| `l10n/messages/study.ts` | `home.studying.bloom` (khoá; chuỗi đã trung tính) |
| `l10n/messages/settings.ts` | Nhãn `settings.appearance.appTheme.studybloom-bloom` "Tím hoa", "Violet Bloom" → tên trung tính (khoá theo id đã lưu, giữ) |
| `shared/lib/app-theme.ts`, `app-theme.test.ts`, `appearance-cache.test.ts`, `features/preferences/data/preferences-repository.test.ts` | Id `studybloom-bloom` giữ (dữ liệu đã lưu); chỉ sửa chú thích, tên mô tả "Tím hoa" |
| `shared/styles/behaviour.css` | Luật chết `.astryx-card[data-bloom-*]`, `[data-bloom-deck-row]` (dòng ~195, 614–798): xoá |
| `index.css`, `app/routing/placeholder-page.tsx` | Chú thích "Tím hoa" |
| `scripts/check-ui.test.mjs`, `scripts/workbench-select.test.mjs` | Dữ liệu test dùng `bloom/…`, `BloomClay`: đổi khi các script này được viết lại (24.1, 24.1t) |
| `scripts/check-ui.mjs` | Luật mới chặn `bloom`, `blossom`, `petal` trong chuỗi hiển thị và code mới (trừ định danh giữ nguyên ở mục F), kèm test |

## D. Ảnh trong `apps/web/public/` (24.N2, 24.N3)

Không thư mục ảnh nào dưới đây còn được code tham chiếu (tầng hiển thị cũ đã xoá ở 24.0b; kiểm bằng `rg -l "/<thư mục>/" apps/web/src apps/web/index.html apps/web/vite.config.ts`):

- Có hình hoa: `bloom-scene/` (hoa, cành, logo hoa), `auth-ink/` và `auth-scene/` (cánh hoa rơi), `brand-3d/`, `brand/`, `brand-shape/`, `auth-brand/` (logo cũ).
- Scene khác của giao diện cũ: `app-scene/`, `deck-ink/`, `deck-scene/`, `decks-scene/`, `home-scene/`, `shell-scene/`.
- 24.N2 xoá các thư mục không dùng (kiểm lại bằng build và `rg` trước khi xoá). `icons/`, `favicon.ico`, icon Android (`apps/web/android/app`) và iOS (`apps/web/ios/App`): 24.N3 sinh lại từ SVG gốc của logo.

## E. Không đổi

- DB, migration, `powersync/sync-config.yaml`, dữ liệu đã lưu (chỉ chứa tên app).
- Id bảng màu `studybloom-*` đã lưu (`studybloom-bloom`, `studybloom-ink`, `studybloom-terracotta`): giữ id, chỉ đổi nhãn hiển thị.
- Định danh kỹ thuật mang tên cũ (mục F, bảng "Giữ nguyên"). Tên app hiển thị đổi thành MemoX (mục F).
- `docs/archive/`, `docs/defects/` (lịch sử), `apk/`.

## F. Tên app: StudyBloom → MemoX (chủ dự án chốt 2026-12-10)

Kiểm kê bằng `rg -n "StudyBloom|Study Bloom" apps/web/src/l10n apps/web/index.html apps/web/vite.config.ts apps/web/capacitor.config.ts supabase/functions`, thêm `rg -n --hidden "StudyBloom" apps/web -g '!apps/web/src/l10n/**'` (bắt tên hiển thị native) và tài liệu đang hiệu lực. Luật: ADR 0007 mục 8, 9.

**Đổi (người dùng thấy)**

| Chỗ | Hiện tại | Ai làm |
|---|---|---|
| `apps/web/index.html` | `<title>StudyBloom</title>`; meta description "StudyBloom — flashcards và lặp lại ngắt quãng. Grow what you know." (bỏ khẩu hiệu) | 24.N2 |
| `apps/web/vite.config.ts` | Manifest PWA `name`, `short_name` (dòng 46–47); chú thích dòng 14 | 24.N2 |
| `apps/web/capacitor.config.ts` | `appName: 'StudyBloom'` | 24.N2 |
| `apps/web/android/app/src/main/res/values/strings.xml` | `app_name`, `title_activity_main` (Lead chưa liệt kê) | 24.N2 |
| `apps/web/ios/App/App/Info.plist` | `CFBundleDisplayName` (Lead chưa liệt kê) | 24.N2 |
| `l10n/messages/auth.ts` (4) | `auth.frame.brand`, `auth.frame.pillars` (vi, en) | 24.N2 |
| `l10n/messages/settings.ts` (8) | `settings.group.input.hint`, `settings.input.mode.auto.hint`, `settings.input.mode.custom`, `settings.reminders.denied` (vi, en) | 24.N2 |
| `l10n/messages/help.ts` (3) | `help.intro` (vi, en); chú thích đầu file | 24.N2 |
| `l10n/messages/shell.ts` (8) | `app.name`, `nav.home`, `pwa.offlineReady`, `pwa.installTitle` (vi, en) | 24.N2 |
| Test đọc tên app | `app/pwa/pwa-install-prompt.test.tsx`, `app/pwa/pwa-update-prompt.test.tsx`, `e2e/pwa.spec.ts` (e2e đang tắt) | 24.N2, cùng chuỗi |
| `supabase/functions/push/core/messages.ts`, `push.test.ts` | Tiêu đề thông báo `'StudyBloom'` | 24.N2 trên nhánh; deploy function sau khi M24 merge: chủ dự án |
| `apps/web/public/brand/manifest.json` | Mô tả "StudyBloom mark", "StudyBloom lettering" (thư mục logo cũ, mục D) | 24.N2 xoá cùng thư mục |
| Tài liệu đang hiệu lực: `README.md`, `DESIGN.md`, `docs/README.md`, `business-rules.md`, `project-brief.md` | Tên app, khẩu hiệu "Grow what you know." | 24.N0 (đã đổi) |
| Concept (`kit.py` biến `APP_NAME = "MemoX"`), logo, wordmark, icon, splash, ảnh chia sẻ | Tên và logo cũ | 24.N1, 24.N3 |
| Dashboard Supabase (tên người gửi, mẫu e-mail Auth), App Store và Google Play (khi phát hành), Vercel (tên hiển thị) | Tên cũ | Chủ dự án làm tay; báo cáo 24.N2 nhắc |

Tài liệu khác ngoài năm file trên (đặc tả trong `docs/product/features/`, `docs/runbooks/`, `docs/architecture/`) còn tên StudyBloom trong lời văn. Chủ dự án: mọi tài liệu đang hiệu lực đều đổi; 24.N2 đổi tên hiển thị trong `AGENTS.md`, `CLAUDE.md`, `docs/product/features/*`, `docs/runbooks/*`, `docs/architecture/*` và các tài liệu đang hiệu lực khác. Ngoại lệ: `docs/archive/`, `docs/defects/`, lịch sử M23 trong `docs/plans/`, định danh ở bảng "Giữ nguyên".

**Giữ nguyên (định danh kỹ thuật, có chủ đích; ADR 0007 mục 9)**

| Định danh | Vì sao giữ |
|---|---|
| `com.studybloom` (`capacitor.config.ts` `appId`, `android/app/build.gradle` `applicationId`) | Store coi là app khác, người dùng mất bản cài |
| Package `studybloom`, `@memox/web`, `@memox/edge-functions`; lệnh `pnpm --filter @memox/...`, `vercel.json` | Đổi kéo theo lockfile, CI, Vercel mà không đem lại gì cho người dùng |
| Khoá lưu trên máy `sb.*`, `studybloom.*`, `studybloom:*`; file SQLite `studybloom.sqlite`; Web Lock `studybloom.learn.*` | Đổi là mất cài đặt, bản nháp, dữ liệu offline chưa tải lên |
| Id bảng màu `studybloom-bloom`, `studybloom-ink`, `studybloom-terracotta` | Giá trị đã lưu trong `user_preferences` |
| Project Supabase `studybloom`, instance PowerSync, bucket R2 `studybloom-media-*`, repo `study-bloom`, domain Vercel; chú thích "Study Bloom" ở `powersync/sync-config.yaml` | Hạ tầng; `powersync/` không sửa trong M24 |
| Tên nội bộ không hiển thị: font `StudyBloom Keys` (`behaviour.css`, `public/fonts/sb-keys-LICENSE.txt`), chú thích code | Đề xuất của 24.N0 (Lead chưa liệt kê): người dùng không thấy, đổi dần khi viết lại file. `check-ui` của N2 miễn các định danh ở các dòng trên; dòng này N2 chọn đổi hay miễn |

## G. Bổ sung của 24.N0 (Lead bỏ sót)

| File | Chỗ dính hoa | Việc |
|---|---|---|
| `.agents/skills/tactile-clay-svg/SKILL.md` | File con trỏ: `description` và tiêu đề ghi "BloomClay". Mẫu cũ không có `--hidden` nên không thấy | Đã sửa ở 24.N0 (Lead giao thêm): `description` và tiêu đề khớp bản `.claude` |
| `docs/product/business-rules.md` | Trang con Hôm nay (S06, dòng ~627): "bảy ngày của tuần với hoa ở ngày đã học" | Đã sửa ở 24.N0: ngày đã học được đánh dấu, không vẽ hoa, cách đánh dấu chờ 24.N1 |
| `docs/product/business-rules.md` (S38, dòng ~618), `docs/screens/screen-states.yaml` (`ST-C-STREAK-LOADED`) | "ngày học tô hồng", "a study day pink": màu hồng, mẫu không bắt | Đã sửa ở 24.N0: màu chuỗi ngày, hồng hay không chờ 24.N1 (ADR 0007 mục 3) |
| `docs/screens/screens.yaml` (`SCR-D-EXAM-HUB-CONCEPTS`) | `tests` trỏ `shared/ui/bloom/bloom-hero-banner.test.tsx` (đã xoá ở 24.0b) | Đã sửa ở 24.N0: `tests: []` (màn `DEPRECATED`) |
| `docs/screens/screens.yaml` (`SCR-C-STATS`) | `impl` trỏ `stats/ui/memory-bloom-rows.tsx` (đã xoá ở 24.0b) | Đã sửa ở 24.N0: tên đề xuất `mastery-level-rows.tsx`, 24.2 dựng (đổi tên được nếu 24.2 chọn tên khác) |
| `docs/process/ui-exemplars/client/tools/kit.css` | Ngoài logo, vạch thẻ, chuỗi ngày, `--blossom` còn tô chấm chưa đọc (chuông, thông báo) và dấu đánh dấu câu ở lưới câu thi; `--petal` là nền phần chưa đầy | 24.N1 (ADR 0007 mục 3) |
| Khớp nhầm thêm | "in hoa" (`DESIGN.md`), "hoa/thường" (`business-rules.md`, `docs/plans/admin-wbs.md`, `tools/wbs-audit/prioritize.py`), "viết hoa" (`docs/implementation/wbs/tasks/education.yaml`), "phân biệt hoa thường" (`review-apk-parity.md`, `topik-exam-client.md`, `docs/plans/2026-11-29-shared-virtual-keyboard.md`, `.claude/skills/defect-log/SKILL.md`) | Không đổi |

# 0007 — Bỏ mô-típ hoa và đổi tên app

- Trạng thái: Accepted (chủ dự án, 2026-12-10; bổ sung cùng ngày: đổi tên app thành MemoX). Thay một phần [0004](0004-ui-rules-design-md.md) (giữ SVG `BloomClay*`) và phần nhận diện "Tím hoa" mà [0005](0005-learner-site-five-areas.md), [0006](0006-shadcn-presentation-layer.md) nhắc tới. Ngoại lệ có giới hạn của [0006](0006-shadcn-presentation-layer.md) điều 4. Kế hoạch: WP 24.N0 đến 24.N3 trong [`docs/plans/wbs.md`](../../plans/wbs.md) §24; kiểm kê từng file: [`2026-12-10-remove-flower-motif.md`](../../plans/2026-12-10-remove-flower-motif.md). Chất liệu đất sét của minh hoạ lớn (mục 5) bị thay bởi [0012](0012-still-life-illustration-style.md).
- Điều 2 bị thay ngày 2026-12-23 (chủ dự án): bỏ thang "mức thuộc 5 nấc", hiển thị thẳng 7 hộp ôn. Lý do: hai thang trên cùng một hàng thẻ gây nhầm, và hai màn quy đổi hộp ra nấc bằng hai công thức khác nhau. Luật hiện hành: [`business-rules.md`](../../product/business-rules.md) §5, "Hộp ôn của N thẻ". Các điều khác giữ nguyên.

## Bối cảnh

Concept site học của M23 (gói `docs/process/ui-exemplars/client/`, khi đó gọi là "Tím hoa") dựng nhận diện quanh một bông hoa năm cánh:

- logo là bông hoa; màu hồng `#FF6B8E` (token `--blossom`) cho logo, vạch thẻ, chuỗi ngày, chấm chưa đọc;
- "hoa nhớ" năm cánh đo mức thuộc của bộ thẻ, của thẻ và của cả thư viện (S15, S16, S37);
- minh hoạ SVG `BloomClay*` có hoa, sao, tia lấp lánh;
- bảng màu mặc định tên "Tím hoa" / "Violet Bloom";
- tên trong code: `memory-bloom`, `card-bloom`, `bloomCounts`, `petals`, khoá i18n `stats.bloom.*`;
- chính tên app "StudyBloom" và khẩu hiệu "Grow what you know." cũng mang ý hoa nở.

Chủ dự án chốt 2026-12-10: bỏ hẳn mô-típ hoa khỏi app, từ logo tới logic hiển thị, và đổi tên app; làm một lần trong M24, trước khi dựng vật thể và màn. Tầng hiển thị cũ đã xoá ở 24.0b, nên lúc này đổi tốn ít nhất: chưa có màn mới nào phải sửa lại.

## Quyết định

1. **Không còn hoa.** Logo, màu, token, vật thể, minh hoạ, chuỗi giao diện và tên trong code không dùng hình hoa, cánh hoa, chữ "hoa nhớ", "nở", `bloom`, `blossom`, `petal`. Trừ các định danh kỹ thuật giữ nguyên ở mục 9.
2. **Hoa nhớ thành "mức thuộc 5 nấc".** *(Đã bị thay 2026-12-23, xem đầu trang.)* Giữ luật cũ: mỗi nấc là 20 % tiến độ; chưa đủ một nấc thì tính 0 (1–19 % là 0 nấc, không khen sớm). Vẽ bằng thanh 5 đoạn hoặc vòng tiến độ, không hình cánh hoa. S37 "Hoa nhớ của N thẻ" đổi thành "Mức thuộc của N thẻ". *Chờ chủ dự án chọn ở 24.N1:* thanh 5 đoạn hay vòng tiến độ; chữ của từng hàng (thay "Nở đủ", "N cánh", "Chưa nở").
3. **Màu hồng: hai phương án trên cùng một bảng, không có mặc định.** *Chờ chủ dự án chọn ở 24.N1.*
   - (a) Giữ hồng làm màu nhấn phụ, chỉ cho chuỗi ngày và vạch thẻ. Token đặt tên theo vai trò, không dùng "blossom" (đề xuất: `--mark`, lớp `bg-mark`, `border-mark`; tên chốt ở N1).
   - (b) Bỏ hồng: chỉ còn tím, các màu trung tính và màu trụ cột.
   - Ở cả hai phương án, chỗ khác concept đang tô hồng (chấm chưa đọc, dấu đánh dấu câu thi, logo) chuyển sang màu khác do N1 đề xuất. Token `--petal` của concept (nền phần chưa đầy) đổi tên theo vai trò.
   - Màu trụ cột Tiến độ (hồng nhạt, `pillar-progress`) không phải màu hoa. Ở phương án (b) giữ hay đổi: *chờ chủ dự án chọn ở 24.N1*.
4. **Bảng màu "Tím hoa" đổi sang tên trung tính** (đề xuất: "Tím" / "Violet"). Id đã lưu `studybloom-bloom`, `studybloom-ink`, `studybloom-terracotta` giữ nguyên; chỉ đổi nhãn hiển thị. *Tên chốt ở 24.N1.*
5. **Minh hoạ SVG:** không hoa, không sao, không lấp lánh; chất liệu đất sét tiết chế. `BloomClay*` đổi sang tên trung tính theo vai trò (đề xuất: `Illustration`, thư mục `shared/ui/illustration/`; tên chốt ở 24.N1). Luật khi nào dùng vẫn ở `DESIGN.md`; cách vẽ ở skill `tactile-clay-svg`.
6. **Logo: ba hướng không hoa.** A chồng thẻ, B chữ lồng **MX**, C thẻ lật. Luật: rõ ở 16 px; chỉ một màu vẫn nhận ra; không 3D, không gradient. Mỗi hướng có dấu (mark) và wordmark "MemoX"; wordmark kiểm ở 16 px, ở cỡ chữ Rất lớn tại bề rộng 360, trên nền tím và nền tối. *Chờ chủ dự án chọn hướng ở 24.N1*; 24.N3 đưa vào app và sinh icon.
7. **Ngoại lệ của ADR 0006 điều 4.** Chỉ được sửa các file `domain/`, `data/` liệt kê ở mục C của bản kiểm kê (đổi tên `memory-bloom` → `mastery-level`, `card-bloom` → `card-mastery`, `memory-bloom-counts` → `mastery-counts`, trường `bloom` của `stats-reader`), kèm test, ở 24.N2. Không đổi hành vi. File `domain/`, `data/`, `hooks/`, `stores/` khác vẫn theo điều 4.
8. **Tên app là MemoX** (chủ dự án chốt 2026-12-10), thay StudyBloom; bỏ khẩu hiệu "Grow what you know.". Đổi mọi chỗ người dùng thấy:
   - `apps/web/index.html` (`<title>`, meta description); `apps/web/vite.config.ts` (`name`, `short_name` của manifest PWA); `apps/web/capacitor.config.ts` (`appName`); tên hiển thị native (`android/.../strings.xml` `app_name`, `title_activity_main`; `ios/App/App/Info.plist` tên hiển thị);
   - chuỗi i18n chứa StudyBloom (auth, settings, help, shell);
   - tiêu đề thông báo đẩy `supabase/functions/push/core/messages.ts` và test của nó (sửa trên nhánh; deploy function sau khi M24 merge là việc của chủ dự án);
   - tài liệu đang hiệu lực: `README.md`, `DESIGN.md`, `docs/README.md`, `business-rules.md`, `project-brief.md` (24.N0); mọi tài liệu đang hiệu lực còn lại (`AGENTS.md`, `CLAUDE.md`, `docs/product/features/*`, `docs/runbooks/*`, `docs/architecture/*`…) ở 24.N2, chỉ đổi tên hiển thị; concept, logo, wordmark, icon, splash, ảnh chia sẻ.
   - Không sửa `docs/archive/`, `docs/defects/`, lịch sử M23 trong `docs/plans/` và định danh ở mục 9.
   - Việc chủ dự án làm tay: tên người gửi và mẫu e-mail Auth trên dashboard Supabase; tên app trên App Store và Google Play khi phát hành; tên hiển thị trên Vercel.
9. **Giữ định danh kỹ thuật, có chủ đích.** Đổi các định danh này sẽ làm mất dữ liệu người dùng hoặc store coi là app khác:
   - appId / applicationId `com.studybloom`; tên package `studybloom`, `@memox/web`, `@memox/edge-functions`;
   - khoá lưu trên máy (`sb.*`, `studybloom.*`, `studybloom:*`), tên file SQLite cục bộ `studybloom.sqlite`, tên Web Lock `studybloom.learn.*`;
   - id bảng màu `studybloom-*` đã lưu; DB, migration, `powersync/`, dữ liệu đã lưu;
   - project Supabase, instance PowerSync, bucket R2 `studybloom-media-*`, tên repo, domain Vercel;
   - dấu sửa file shadcn `// studybloom:` (SC38 của `shadcn-rules.md`): là định danh để tìm chỗ sửa khi cập nhật bằng `--diff`, check-ui của 24.N2 miễn; đổi thì đổi cùng lúc mọi file, thành việc riêng;
   - tên nội bộ không hiển thị (font `StudyBloom Keys`, chú thích code): người dùng không thấy; đổi hay giữ do 24.N2 chọn.
   - Chủ dự án muốn đổi định danh nào thì làm thành việc riêng, có kế hoạch chuyển dữ liệu.

## Hệ quả

- 24.N1 sửa concept trong `docs/process/ui-exemplars/` theo mục 2 đến 6 và 8, dùng một biến `APP_NAME = "MemoX"` trong `kit.py` cho mọi chỗ cần tên, rồi dừng cho một lần duyệt ảnh. 24.1 không dựng token hồng hay `blossom`, không dựng vật thể tới khi N1 được duyệt.
- 24.N2 đổi tên code, khoá i18n và chuỗi vi, en (cả tên app); xoá CSS chết `data-bloom-*` và ảnh hoa trong `apps/web/public/`; `scripts/check-ui.mjs` thêm luật chặn `bloom`, `blossom`, `petal` trong chuỗi hiển thị và code mới (trừ định danh ở mục 9), kèm test. Báo cáo N2 liệt kê việc chủ dự án làm tay (mục 8).
- 24.N3 đưa logo và wordmark đã chọn vào `shared/ui/brand` và sinh favicon, PWA, iOS, Android, splash từ SVG gốc.
- Registry giữ ID màn và state; chỉ đổi mô tả (`SCR-S-NOT-FOUND`, `ST-S-NOT-FOUND-DEFAULT`, `ST-C-HOME-NEXT-START`, `SCR-C-STATS`, `ST-C-STATS-LOADED`, `ST-C-STATS-NO-CARDS`, `ST-C-STREAK-LOADED`, `SCR-D-EXAM-HUB-CONCEPTS`).
- ADR 0004, 0005, 0006 không viết lại; mỗi ADR có một ghi chú trỏ về đây. `docs/archive/`, `docs/defects/` và lịch sử M23 trong `docs/plans/` giữ nguyên chữ cũ, kể cả tên StudyBloom.

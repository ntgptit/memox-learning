# Ebook — Bách khoa Bài học & Cạm bẫy (Lessons Learned)

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Tổng hợp kinh nghiệm xương máu từ **83+ lỗi thực tế** trong quá trình thiết kế, xây dựng, số hóa và phát hành **7 cuốn sách** (Giáo trình Tiếng Hàn tổng hợp Tập 1–6 + TOPIK II 합격 레시피) trên repo gốc trước khi chuyển toàn bộ sang `memox-learning`.
>
> **Cách dùng:** Trước khi sửa code trong `packages/ebook-templates/`, `apps/web/src/features/ebooks/`, `supabase/` (miền ebook) hoặc bắt đầu số hóa sách mới, quét nhanh các nhóm liên quan bên dưới để không giẫm lại vết xe đổ.

---

## 1. Đồng bộ Offline, Bài làm & Tiến độ (Sync & Answer Integrity)

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Đáp án tự biến mất trước khi bấm Kiểm tra ở chế độ trực tuyến** | `2026-12-15-ebook-answer-vanishing-online-checkpoint` | Trạng thái tạm của PowerSync checkpoint ghi đè bản nháp đang chọn trong RAM. **Luật:** quản lý lớp phủ đáp án tách biệt rõ nháp cục bộ với bản đã chốt, không xóa trạng thái đang chọn khi checkpoint rỗng về. |
| **Ghi thẳng bảng `user_ebook_answers` bỏ qua luật RPC** | `2026-12-16-ebook-answers-writable-outside-rpc` | `authenticated` từng có quyền ghi trực tiếp bảng, bỏ qua kiểm id/giờ/thứ tự sự kiện. **Luật:** khóa `INSERT`/`UPDATE` trực tiếp trên `user_ebook_answers`; **100% ghi qua RPC `fc_ebooks_record_answer_event`**; so sánh UUID luôn không phân biệt hoa thường. |
| **Lần retry muộn đè lên sự kiện mới hơn từ máy khác / Đổi kiểu trả về RPC khi đang chạy** | `2026-12-16-ebook-answer-retry-undoes-later-event`, `2026-12-16-ebook-answer-rpc-return-type-cutover` | Không có bảng biên nhận sự kiện nên gói gửi lại ghi đè thao tác Làm lại sau đó; đổi kiểu trả về RPC làm kẹt hàng đợi web cũ. **Luật:** mỗi thao tác gắn `client_event_id` (UUID) lưu biên nhận trong `user_ebook_answer_events` (`accepted` / `conflict` / `duplicate`); khi nâng cấp RPC thì tạo hàm mới, giữ nguyên chữ ký hàm cũ trong giai đoạn chuyển đổi. |
| **Phiên bài tập (`exerciseVersion`) bị bỏ qua khi overlay hoặc Làm lại** | `2026-12-16-ebook-answer-overlay-and-reset-ignore-exercise-version`, `2026-12-16-ebook-answer-write-path-loses-or-misreports-events` | Phiên bản cũ che đáp án mới; Làm lại xóa cả phiên bản khác; lỗi quyền báo nhầm *"đã lưu tạm"*. **Luật:** mọi đọc/ghi/reset bắt buộc khóa theo `(chapter_id, block_id, item_id, exercise_version)`; phân biệt cứng lỗi vĩnh viễn (`22xxx`/`23xxx`/`42xxx`/`PGRST1xx`/`PGRST2xx`) với lỗi mạng tạm thời. |
| **Kiểm tra lỗi giữa chừng khóa cứng bài hoặc mở khóa câu server đã nhận** | `2026-12-16-ebook-check-failure-and-empty-items-lock-block`, `2026-12-16-ebook-check-partial-failure-unlocks-saved-items`, `2026-12-16-ebook-online-answer-lost-when-rpc-fails`, `2026-12-16-ebook-reset-fallback-skips-older-tombstone` | Lỗi mạng khi chấm nhiều câu làm mất câu chưa lưu hoặc hoàn lại cả câu server đã nhận; fallback reset bỏ qua tombstone cũ khiến đáp án cũ sống lại. **Luật:** lỗi nhiều mục trả đúng danh sách mục chưa lưu để chỉ hoàn lại phần đó; lỗi mạng ghi xuống SQLite hàng đợi; tombstone luôn ghi `deleted_at = client_event_at` và thắng bản ghi cũ tới muộn. |
| **Cuộn chạm đáy kẹt ở 96–97% & Hoàn thành chương bỏ qua bài tập** | `2026-12-16-ebook-scroll-bottom-stuck-below-100`, `2026-12-21-ebook-detail-ui-and-exercise-completion` | Khi các block cuối ngắn, vùng cuộn chạm đáy nhưng block cuối chưa qua ngưỡng giao cắt; ngoài ra tính hoàn thành chỉ theo cuộn đọc bỏ qua toàn bộ bài tập. **Luật:** chạm đáy vùng cuộn tự chốt 100% tiến độ đọc; với sách có bài tập chấm điểm, tính và hiển thị **tách biệt tiến độ đọc + tiến độ bài tập** (`split reading + exercise completion`). |

---

## 2. Danh mục Sách, Online-First vs Ngoại tuyến & Quyền truy cập

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Coi dòng `user_ebook_library` là "Đã tải ngoại tuyến 100%"** | `2026-12-16-ebook-library-row-treated-as-downloaded`, `2026-12-16-ebook-shelf-counts-library-row-as-downloaded`, `2026-12-16-ebook-merge-trusts-stale-device-coverage` | Chỉ có hàng thư viện (hoặc máy chỉ có revision/chương cũ trong khi online đã thêm chương/revision mới) nhưng UI vẫn gắn nhãn *"Đã tải ngoại tuyến 100%"*. **Luật:** chỉ báo "Đã tải ngoại tuyến" khi SQLite trên máy có đủ **mọi chương hiển thị ở đúng `published_revision_id` mới nhất** (và đủ chunk template tương thích). |
| **Lệch dữ liệu giữa API trực tuyến và SQLite mở nhầm chương đã ẩn** | `2026-12-16-ebook-merge-resumes-chapter-only-one-source-shows`, `2026-12-16-ebook-replay-and-start-targets-reopen-removed-chapter`, `2026-12-16-ebook-resume-cta-opens-hidden-chapter` | Hero kệ, trang Chi tiết, Home "Đọc tiếp"/"Đọc lại" và Command Palette mở chương đã gỡ khi hai nguồn chưa khớp. **Luật:** mục tiêu điều hướng ("Đọc tiếp", "Bắt đầu đọc") luôn lọc lại qua danh sách chương hiển thị hiện hành; nếu chương cũ bị ẩn thì lùi về chương hợp lệ gần nhất thay vì làm mất cả cuốn sách. |
| **Lộ liên kết bộ thẻ (`ebook_deck_links`) của ngôn ngữ đã ẩn** | `2026-12-16-ebook-deck-link-sync-leaks-across-books` | Sync Stream từng lọc ngôn ngữ theo *bất kỳ* sách nào thay vì đúng cuốn sở hữu liên kết. **Luật:** DB duy trì cột `ebook_deck_links.is_visible` qua trigger kiểm đồng thời sách + `access_mode` + ngôn ngữ dịch của **chính cuốn đó**; Sync chỉ lọc `WHERE is_visible = true`. |
| **Command Palette & Home "Đọc tiếp" bỏ sót sách trực tuyến** | `2026-12-16-command-palette-misses-online-ebooks-and-cards-bury-books`, `2026-12-16-home-reading-ignores-recency-and-online-ebooks`, `2026-12-16-dashboard-ebook-reads-delta-misleading` | Chỉ đọc SQLite nên mất sách đọc online-first; sắp cứng sách trước truyện thay vì theo `read_at`. **Luật:** hợp nhất nguồn online + offline theo thời gian `read_at` gần nhất và giữ bộ nhớ đệm ngắn hạn có TTL rõ ràng. |

---

## 3. Tiến hóa Schema, Tương thích Client cũ & Độ phủ Trường dữ liệu

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Thiếu cổng phiên bản tài liệu & làm sạch vỏ trang** | `2026-12-16-ebook-reader-has-no-document-version-gate`, `2026-12-16-ebook-page-shell-field-breaks-chapter`, `2026-12-17-ebook-item-groups-stripped-by-old-client` | `schemaVersion` mới, `side` lạ, `pageLabel > 40`, hay trường `groups` bị app cũ tước bỏ làm hỏng cả chương hoặc chấm bài thiếu đề/ảnh. **Luật:** `migrateEbookDocument(…, { tolerateUnknownBlocks: true })` làm sạch vỏ trang và đổi khối không hợp lệ thành `unsupported-block` giữ nguyên bài làm cũ; mọi trường làm thay đổi ngữ nghĩa chấm (`groups`, `ungraded`, `open`) được thiết kế để app cũ **không qua schema** (thành khối giữ chỗ), không bao giờ chấm sai. |
| **Trường có trong schema nhưng Renderer không vẽ (Silent Drop)** | `2026-12-17-ebook-write-hint-never-rendered`, `2026-12-17-ebook-write-sample-answer-never-rendered`, `2026-12-17-ebook-fill-choice-order-hint-never-rendered`, `2026-12-17-ebook-templates-fill-translation-leak-and-row-alignment` | Thêm trường vào Zod (`hint`, `sampleAnswer`, `minChars`, `maxChars`) nhưng quên nối vào JSX; bài điền khuyết/hộp phát âm bỏ qua cờ tắt dịch. **Luật:** khóa bằng `packages/ebook-templates/tests/text-field-reach.test.tsx` — mọi trường chữ trong schema phải hoặc hiện ra DOM, hoặc nằm trong danh sách miễn trừ tường minh. |
| **Dấu nhấn `__…__` / `**…**` lọt nguyên văn ra UI** | `2026-12-17-ebook-inline-emphasis-raw-markers-in-set-prompts`, `2026-12-17-ebook-inline-emphasis-raw-markers-in-table-cells` | Một số trường chữ (đề bộ bài tập, ô `cue-table`) quên đi qua `renderInlineEmphasis`, hoặc chuỗi nét trống `______` bị hiểu nhầm là gạch chân. **Luật:** khóa bằng `tests/inline-emphasis-guard.test.tsx` render mọi block kind với dấu nhấn ở **mọi** trường chữ; dấu chỉ kích hoạt khi hai bên không có thêm `_`/`*`. |
| **Tính nhầm câu không chấm vào mẫu số điểm & bật nút Kiểm tra sớm** | `2026-12-17-ebook-draft-answers-enable-check`, `2026-12-17-ebook-score-counts-unanswered-ungraded-items` | Câu khảo sát `ungraded`, chỗ trống `open`, ô `check`, câu `exercise-write` không có đáp án từng làm tăng mẫu số điểm (hiện `2/3` thay vì `2/2`) hoặc bật nút Kiểm tra ra `0/N`. **Luật:** Grading Guard Chain loại toàn bộ mục `autoGraded: false` khỏi mẫu số chấm điểm; bài viết chỉ bật Kiểm tra khi có `sampleAnswer` và câu mẫu đó đã nhập. |
| **Xuất bản bài dịch khi ngôn ngữ nguồn đang ẩn & Test cứng `templateVersion`** | `2026-12-17-ebook-translation-source-hidden-language-and-preview`, `2026-12-17-ebook-book1-u10-picture-fill-rejected-by-schema`, `2026-12-17-ebook-chapter-screen-test-hardcodes-template-version` | Người học mất đoạn nguồn của bài dịch nếu ngôn ngữ nguồn chưa publish; câu điền khuyết chỉ có ảnh bị schema bắt buộc `promptBefore`; test Studio gán cứng số `templateVersion` nên đỏ mỗi khi tăng phiên bản kit. **Luật:** `private.fc_ebooks_validate_translation_sources` chặn ở DB; `exercise-fill` nhận `promptBefore` **hoặc** `assetId`; test Studio đọc `templateVersion` động từ kit. |

---

## 4. Chống lộ Đáp án & Study-Guide Annotations (Thực chiến TOPIK II)

Tổng hợp từ 7 vòng phản biện Core Study-Guide và 5 Wave kiểm toán đối kháng trên 23 chương TOPIK II:

1. **Chủ sở hữu `page-note` trong bố cục 2 cột (`context.tsx`):**
   - Lỗi cực tinh vi từng xuất hiện qua 3 vòng liên tiếp: ưu tiên `lastMainBlockId` hay `lastExerciseBlockId` mù quáng khi gặp khối `right-col` làm cho lời giải của câu B mở ra khi người học mới kiểm câu A, hoặc một lời giải chung cho 2 câu mở lộ đáp án câu 19 khi người học mới kiểm câu 20.
   - **Luật cố định:** gom chủ sở hữu từ **mọi** endpoint bài tập và tài liệu (`materialBlockIds`) qua `evidenceLinks` kể cả khi đã có chủ theo vị trí; nếu nhiều chủ hoặc mâu thuẫn thì **khóa cả thân lời giải lẫn mọi chip** cho tới khi đủ tất cả chủ sở hữu đã kiểm (`checked === true`, đúng `exerciseVersion`, không `outdated`).
2. **Rò rỉ lời thoại khi `volume=null` và khi Offline:**
   - Đặt toàn văn lời thoại tiếng Hàn vào `listening-transcript.fallbackText` khiến chế độ dự phòng (`volume=null`) in thẳng kịch bản nghe ra trước khi làm bài.
   - Tương tự, `audioCue.transcriptFallback` lộ toàn văn kịch bản khi bấm nút nghe ở trạng thái mất mạng nếu kit không truyền `suppressTranscriptFallback`.
   - **Luật:** `listening-transcript.fallbackText` **luôn** là câu giữ chỗ an toàn; kit bắt buộc chặn `transcriptFallback` khi bài `after-check` chưa kiểm; mỗi Wave phải chạy ma trận **4 chế độ SSR** (`crafted`/`reading` × `volume`/`null`, offline, partial check).
3. **Rò rỉ qua nhiều trang (Partial Check) & Token đánh dấu thô:**
   - Khi 1 track nghe dùng cho 2 trang câu hỏi liên tiếp, đặt chung 1 khối lời thoại lớn làm kiểm câu trang 1 lộ luôn kịch bản trang 2 → **phải tách lời thoại theo từng trang**.
   - Để sót `@A`/`@B` và dấu phẩy dẫn chứng trong đoạn văn trang `after-check` làm lộ trước vị trí chứa đáp án → luôn kiểm tự động 0 token `@` / prime trên mọi trang `after-check`.
4. **Dàn ý câu viết luận (Q54) & Trạng thái thông điệp UI:**
   - Không đặt hộp dàn ý câu viết ở trang sau không có `studyGuideMode` (người học xem trước được dàn ý khi chưa làm).
   - Khi đáp án đã mở, ẩn ngay dòng nhắc *"Hoàn thành bài làm để xem đáp án"*; thông điệp phải nói rõ khi nào cần làm đủ câu của khối.

---

## 5. Media, Cloudflare R2, Audio & CORS

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Server tin danh sách `media_asset_ids` client gửi lên** | `2026-12-16-ebook-publish-trusts-media-list-over-document`, `2026-12-17-ebook-new-picture-fields-not-required-when-grading` | Client bỏ sót ảnh trong `assetIds[]` hoặc gửi danh sách không khớp `document_json`. **Luật:** RPC xuất bản đối chiếu trực tiếp 4 đường dẫn media cố định trên các khối không phải `custom` (`assetId`, `avatarAssetId`, `modelAssetId`, `assetIds[*]`) theo kiểm tập con (mọi UUID xuất hiện trong tài liệu đều phải nằm trong `media_asset_ids` đã publish); phía công cụ, `deploy-chapter.mjs` kiểm **đẳng thức hai chiều** với `extractMediaAssetIds(doc)` của kit để không gửi thừa lẫn thiếu asset nào. |
| **Cache ảnh theo tên slot giữ lại ảnh cũ sau khi sinh lại** | `2026-12-17-ebook-book3-deploy-asset-list-and-slot-cache` | Ghi nhớ slot → UUID mà không lưu hash nội dung hay trạng thái `published` nên tái sinh ảnh cùng tên slot không bao giờ tải bản mới lên R2, hoặc dừng giữa chừng để lại asset draft chưa publish. **Luật:** `deploy-chapter.mjs` ghi nguyên tử vào **`book-N-r2-cache.json`** (gắn `projectRef`, `sha256`, `assetId`, `published: boolean`, đồng bộ thêm cặp tệp tương thích ngược `book-N-r2-assets.json` + `book-N-r2-asset-hashes.json`); đổi byte nào là tải mới ngay, trùng `sha256` trên cùng project thì tự tái dùng UUID và vẫn publish nếu cờ `published` chưa `true`. |
| **Chiếm `trackKey` giữa các chương & Track thiếu file nguồn** | `2026-12-16-ebook-audio-track-key-taken-over-by-other-chapter`, `2026-12-17-ebook-book6-missing-track-kept-audio-button`, `2026-12-17-ebook-check-ignores-missing-replay-track` | Chương sau khai báo trùng `trackKey` cướp quyền của chương trước; track không có file MP3 vẫn để nút phát báo lỗi; bài `replayOf` thiếu track vẫn cho bấm Kiểm tra. **Luật:** `trackKey` trùng chuyển thành khe dùng chung (`chapter_id = NULL`, một chiều); track không có nguồn (`missingTracks`) bỏ `audioCue`; `replayOf` đi chung đường `unavailable_media` với khối đích. |
| **Audio nền vẫn chạy khi chuyển app & CORS khi test local** | `2026-12-21-exam-audio-plays-in-background` | Chuyển app/ẩn tab nhưng `<audio>` không tạm dừng; Edge Function `media` chỉ mở CORS cho domain production khiến kiểm local trên `localhost:4180` hỏng ảnh/audio. **Luật:** lắng nghe `visibilitychange` / lifecycle Capacitor để pause audio; `tools/ebook-pipeline/browser.mjs` có `bridgeFunctionsCors` tự bắc cầu CORS an toàn chỉ cho `localhost` trong Playwright. |
| **Sinh ảnh AI nối lại task hỏng & sai chi tiết ngữ cảnh bài tập** | `2026-12-17-ebook-art-gen-resumes-failed-musecloud-task`, `2026-12-17-ebook-book3-art-age-and-action-mismatch` | Script batch resume đúng task đã `failed` nên slot kẹt vĩnh viễn; ảnh nhân vật sai tuổi/hành động (nhân vật 21 tuổi vẽ thành trẻ em, trả thẻ không có máy quẹt, giường đơn vẽ thành ghế sofa làm hỏng câu nghe chọn tranh). **Luật:** chỉ resume task đang chạy/thành công, task hỏng phải tạo mới; mọi prompt tranh bài tập phải đối chiếu 1-1 chi tiết phân biệt đúng/sai của bản in. |

---

## 6. Giao diện, Biểu đồ, Lưới 8px, Tương phản & Mobile

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Bằng chứng duyệt UI giả (Sáng = Tối, SVG bị thu nhỏ mà không biết)** | `2026-12-18-ebook-grid-evidence-misleading-light-dark-svg`, `2026-12-18-ebook-topik-recipe-pilot-ui-rejected-not-grid-checked` | Script cũ áp `dark` trước khi app hydrate nên 24 cặp ảnh sáng/tối giống hệt nhau; CSS core `max-height` thu nhỏ biểu đồ nhưng probe chỉ kiểm chiều rộng. **Luật:** `grid-ebook.mjs` khóa theme bằng `MutationObserver`, xác nhận màu giấy Sáng ≠ Tối, đợi 3 mẫu hình học liên tiếp 350ms ổn định, đo `getScreenCTM()` cả trục X/Y (≥ 0.99), cỡ chữ SVG thật (≥ 12px) và đo từng pixel trên nền trang trí. |
| **5 bẫy kinh điển của Biểu đồ dữ liệu thật** | `2026-12-17-ebook-chart-category-translation-invisible`, `2026-12-17-ebook-chart-colours-repeat-and-match-chapter-accent`, `2026-12-17-ebook-chart-negative-horizontal-value-label-overlaps`, `2026-12-17-ebook-chart-sr-only-table-and-wide-bar-labels-overflow`, `2026-12-17-ebook-chart-value-labels-overlap-on-real-data`, `2026-12-18-ebook-chart-option-pie-legend-and-paper-clip` | 6 màu cho 8 series làm lát đầu/cuối dính màu; `.sr-only` làm tràn 26px ở 360px; nhãn cột ngang âm đè cột dương; nhãn line/bar-line chồng nhau; khung giấy cắt cuộn ngang biểu đồ. **Luật:** tối đa 8 series/lát khớp `CHART_PALETTE_SIZE`, khóa khoảng cách màu bằng `chart-palette.test.ts`, đặt nhãn qua `placeValueLabels` (tự bật bảng số nếu hết chỗ), cuộn ngang trong khung riêng. |
| **Lỗi bài nối, thẻ tư liệu, bảng nhóm và viền/tương phản** | `2026-12-17-ebook-match-*` (3 lỗi), `2026-12-17-ebook-artifact-variants-*`, `2026-12-17-ebook-centered-artifact-title-overflows-and-justified-korean`, `2026-12-17-ebook-ceremony-card-last-line-forced-closing`, `2026-12-17-ebook-table-check-cells-same-name-in-grouped-rows`, `2026-12-16-ebook-detail-stage-buttons-and-chapter-list-dark-contrast`, `2026-12-16-ebook-write-area-edge-unmeasured`, `2026-12-16-ebook-font-scale-blank-storage-shrinks-text`, `2026-12-18-ebook-topik-recipe-media-query-unscoped`, `2026-12-20-topik-exam-choice-left-border-flush` | Chữ dài tiếng Hàn giãn chữ xấu khi `text-justify`; thiệp cưới không có lời kết bị ép dòng cuối xuống sau địa điểm (`placement: 'opening'` giải quyết); `localStorage` cỡ chữ rỗng ép về `0.85`; bỏ `pl-0` làm viền trái dính sát `①`; `@media` trần làm đỏ guard CSS. **Luật:** không dùng `text-justify` cho tiếng Hàn; đo bài nối bằng `measure-match-rows.mjs`; mọi ô viết và nút Dark Stage phải đạt tương phản ≥ 3:1 / 4.5:1; mọi `@media` phải chứa scope `[data-book=...]`. |

---

## 7. Công cụ Kiểm định, Bằng chứng Giả & Build CI

| Bài học / Cạm bẫy | Mã lỗi lịch sử tham chiếu | Nguyên nhân gốc & Guard vĩnh viễn |
|---|---|---|
| **Ống `\| tail` che mã thoát lỗi & Kiểm live PASS với 0 ảnh** | `2026-12-17-ebook-book3-audio-step-failure-masked-by-pipe`, `2026-12-17-ebook-live-check-passed-with-zero-images`, `2026-12-17-ebook-book3-live-verify-claimed-reset-and-partial-5b` | Lệnh shell không bật `set -o pipefail` nên bước audio hỏng vẫn chạy tiếp; `verify-live.mjs` báo PASS khi đo ra 0 ảnh dù chương có `assetId`; `reset-progress` gọi `DELETE` bị RLS chặn nhưng không kiểm lỗi. **Luật:** mọi script shell bật `set -uo pipefail`; `verify-live.mjs` đối chiếu số ảnh với JSON nguồn; `reset-progress.mjs` dùng `UPDATE` và xác minh lại hàng DB thực tế. |
| **Đếm từ ghi chú / mẫu nhỏ thay vì đo từ dữ liệu thật** | `2026-12-17-ebook-book3-audit-count-from-notes-misfiled`, `2026-12-17-ebook-book3-owner-report-count-from-notes`, `2026-12-17-ebook-book3-plan-survey-from-samples`, `2026-12-17-ebook-book3-pilot-false-kit-limit-emphasis`, `2026-12-17-ebook-book3-vocab-check-assumed-per-unit-list` | Ghi nhầm "khoảng 10" khi thực tế là 127; kết luận sai rằng kit không hỗ trợ gạch chân; giả định sai cấu trúc chỉ mục từ vựng. **Luật:** mọi con số trong audit/báo cáo phải trích xuất bằng script trực tiếp từ dữ liệu hoặc đếm trên 100% trang quét, không ước lượng từ ghi chú cũ. |
| **Verifier / Reconciler lệch schema mới & Flaky dưới tải song song** | `2026-12-17-ebook-book3-checkers-false-results`, `2026-12-17-ebook-book3-checks-pass-on-partial-input`, `2026-12-17-ebook-book3-reconcile-script-reads-wrong-fields`, `2026-12-17-ebook-interaction-check-missed-new-schema-parts`, `2026-12-18-ebook-reader-screen-test-flaky-under-gate-load` | Cập nhật schema (S1–S9, `custom-blocks`) nhưng quên cập nhật CLI verifier và self-test fixtures. **Luật:** `tools/ebook-pipeline/` có bộ 4 bộ tự kiểm offline (`cover-id.test.mjs`, `selftest.mjs`, `fixtures/run-fixtures.mjs`, `reconcile-fixtures/run.mjs`) luôn chạy khi sửa schema hoặc pipeline. |
| **CI build APK checkout thưa bỏ sót `packages/ebook-templates/`** | `2026-12-21-apk-sparse-checkout` | Workflow build mobile dùng sparse-checkout chỉ lấy `apps/web`, thiếu workspace package `@memox/ebook-templates`. **Luật:** mọi workflow build/test phải bao gồm `packages/ebook-templates/`. |

---

## 8. Điều phối Multi-Agent, Token Budget & Luật 13

1. **Tóm tắt sai Luật 13 trong brief gây sửa hỏng dữ liệu đúng (`2026-12-17-ebook-lead-brief-misstated-rule-13`, `2026-12-17-ebook-book3-reviewer-misread-print-spelling`):**
   - Brief tóm tắt sai hoặc reviewer đọc nhầm trang quét (`거예요` → `거에요`) từng khiến worker sửa dữ liệu đúng thành sai.
   - **Luật:** dẫn nguyên văn Luật 13 vào mọi brief số hóa/review; khi reviewer báo lỗi chính tả bản in, tác giả bắt buộc phóng to ảnh scan gốc kiểm tra lại trước khi sửa.
2. **Vòng sửa–review kéo dài đốt cạn token (`2026-12-18-ebook-book456-rework-loop-burned-budget`):**
   - Review mặc định ở mức reasoning `medium` chỉ đọc lướt diff và dừng sớm sau 2–3 lỗi bề mặt, dẫn tới 7–8 vòng sửa dây dưa, hoặc gửi lệnh vào phiên đã đóng.
   - **Luật:** áp dụng cứng quy tắc **tối đa 2 vòng review** (Vòng 1 quét sâu một lượt bắt buộc `Inspection Log`, Vòng 2 chỉ xác minh `[BLOCKER]`, cấm fail vì `[NIT]`, dừng báo chủ dự án nếu Vòng 2 vẫn còn `[BLOCKER]`); dùng Codex `gpt-6.3-astra` mức **`high`** (không `xhigh` để tránh đụng trần 5 giờ), dự phòng Gemini 4 Helium `high` khi Codex hết hạn mức.

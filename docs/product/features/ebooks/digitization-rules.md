# Ebook — Quy tắc & Checklist Số hóa PDF → Dữ liệu

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Áp dụng cho mọi đợt số hóa chương sách thật từ PDF (giáo trình nhiều tập lẫn sách luyện thi) trước khi chạy Cổng 5A/5B và phát hành lên Supabase/R2. Xem thêm: [Sổ tay Thiết kế Sách](book-design-guide.md) · [Schema nội dung](content-schema.md) · [`tools/ebook-pipeline/README.md`](../../../../tools/ebook-pipeline/README.md).

---

## 1. Nguyên tắc nền tảng (Bất di bất dịch)

1. **EB8 — Tách bản quyền tuyệt đối ngoài git:**
   - **Không bao giờ** commit PDF gốc, trang scan JPG, file MP3, văn bản bản quyền, `books.json` thật, `admin-test.env`, hay JSON chương thật vào repo `memox-learning`.
   - Mọi dữ liệu sách thật đặt trong thư mục ngoài git `EBOOK_WORKSPACE` (xem cấu trúc tại [`tools/ebook-pipeline/README.md`](../../../../tools/ebook-pipeline/README.md)).
2. **Builder-First (tái tạo 100% bằng code, không sửa tay JSON sinh ra):**
   - Mỗi chương (`unit-XX`) phải có script `build/build.py` (hoặc module tách theo phần + `build.py` tổng) sinh ra đồng thời 3 tệp UTF-8 **không BOM**:
     - `unit-XX.document.json`
     - `unit-XX.vi.translations.json`
     - `unit-XX.audio-tracks.json`
   - Kèm tệp `ui-gaps.md` ghi **bảng đối soát đáp án 100% từng câu** (sách chính vs sách đáp án / phụ lục vs JSON), mọi sai khác/lỗi in giữ nguyên theo Luật 13 và mọi khoảng trống hiển thị (nếu có).
   - Khi sửa lỗi review: **luôn sửa `build.py` rồi chạy lại `python build.py`**, không vá tay vào `.document.json` để tránh mất bản sửa ở lần build sau.
3. **Đọc trực tiếp 100% trang quét, không đoán từ mẫu hay từ ghi chú:**
   - Trước khi thiết kế hoặc lập kế hoạch, đếm từ trang quét thật (không đếm từ ghi chú hay mẫu thử — xem `lessons-learned.md` §7).
   - Với **PDF bản số có lớp chữ (born-digital)** (ví dụ Tập 6): được dùng lớp chữ làm bản nháp tăng tốc, nhưng bắt buộc lập bảng ánh xạ font cho ký tự đặc biệt/số đóng khung (PUA) và **vẫn đối soát ảnh trang thật** để không bỏ sót gạch chân, chữ đậm, màu dẫn chứng, bảng gộp ô hay tranh minh họa.

---

## 2. Bộ 14 Luật nhập nội dung (Áp dụng cho mọi sách)

| Luật | Tên quy tắc | Chi tiết bắt buộc |
|---|---|---|
| **Luật 1** | **Nguyên văn trong `document.json`** | `document.json` chỉ chứa nguyên văn của sách: nội dung học (ví dụ tiếng Hàn) và lời giảng in sẵn (ví dụ tiếng Anh, đánh dấu theo Luật 14). Không lẫn tiếng Việt (trừ `sampleAnswer` khi có `responseLanguage: 'vi'`). Bản dịch đặt 100% ở `vi.translations.json`. |
| **Luật 2** | **Độc quyền đánh số của UI** | Không ghi số câu đầu dòng `(1) `, `1. `, `① `… trong `prompt`, `promptBefore`, `segments[0].text`, `leftItems[].label`, `groups[].prompt`, `hotspots[].label` hay bản dịch của chúng (`DUPLICATE_ITEM_INDEX`). Ngoại lệ: nhãn gắn chữ như `②단락`, huy hiệu phương án `ⓐ`/`ⓑ`/`ⓒ`, số đếm nội dung (`1시`, `2명`), hoặc ký hiệu số câu của đề thi khi kit tắt đánh số tự động. |
| **Luật 3** | **Không tách bài chung thành nhiều khối** | Một bài có nhiều đoạn con `(1)`, `(2)` dùng **1 khối có `groups`** (`exercise-match`, `exercise-fill`, `exercise-choice`). Một bài chung đề/track gồm nhiều dạng con khác nhau dùng **1 `exercise-set`**. Không lặp `audioCue` cho 2 khối và không gắn hậu tố `— (1)` / `— (2)` vào đề bài (`PROMPT_SUBPART_SUFFIX`, `AUDIO_TRACK_MULTI_BLOCK`). |
| **Luật 4** | **Định danh phân phạm vi & cấm dấu `:`** | `pageId`, `blockId`, `itemId`, `optionId`, `lineId`, `vocabId`, `cueId`, `blankId`, `partId`, `groupId`, `categoryId`, `seriesId` phải duy nhất trong phạm vi chương, **không chứa dấu `:`** và không tái dùng ID đã xóa. |
| **Luật 5** | **Đúng số trang & mặt trang** | `pageOrder` tăng liên tiếp `1..N`; `pageLabel` khớp nhãn in; `side` khớp chẵn (`left`) / lẻ (`right`); trang 1 phải là `chapter-opener` hoặc `exam-cover`. |
| **Luật 6** | **Audio một-một & `assetId: null` trong JSON nguồn** | Trên các khối Core (`exercise-*`, `dialogue`, `section-heading`, `cue-table`…) trong JSON nguồn chưa remap: `audioCue.assetId` là `null`, `trackKey` đúng `cdX-track-NN` (nhãn `CDX TRACK NN`) **hoặc** `track-NNN` (nhãn `Track NN` cho `001..099`, `Track 100`+ từ `100` trở lên, cấm `track-000`; `units.<unit>.tracks` trong `books.json` viết `{ from, to }` không cần `cd`), đặt trên đúng trang in trong `track-map.json`, `endMs ≤ dur_ms`. (Ngoại lệ schema: `data.audioCue` tuỳ chọn của `topik/topik-2-recipe:listening-transcript` **cấm** khoá `assetId` — phải bỏ hẳn trường này, không đặt `null`; và theo quy ước mục §3.2 bên dưới ta bỏ hẳn `data.audioCue` trên `listening-transcript`.) Khi một track trải nhiều khối/trang, chỉ hợp lệ khi mỗi cue có khoảng `[startMs, endMs]` **không chồng lấn** và `track-map.json` khai báo mảng `pages`. Nếu track không có file nguồn (`missingTracks` và không `audioPending`): **bỏ `audioCue`**, trình bày lời thoại thành văn bản để không hiện nút nghe hỏng. |
| **Luật 7** | **Nhấn mạnh & chỗ trống đúng cú pháp** | Dùng `**đậm**` và `__gạch chân__` đúng bản in; mọi chỗ trống trong đề điền/câu đọc dùng `({{blank}})` hoặc `({{blank:㉠}})`… — **cấm dùng `(   )` khoảng trắng thuần** (gây ngắt dòng lỗi trên mobile và mất hiển thị ô trống). |
| **Luật 8** | **Biến thể tư liệu & biểu đồ rõ ràng** | Mọi `artifact-card` bắt buộc khai báo tường minh `variant` (không dựa vào mặc định) và `fields[].value` không được rỗng (mẫu trống cho người học điền phải là `exercise-table`). Biểu đồ luôn là khối `chart` hoặc `options[].chart` (không cắt ảnh biểu đồ), bật `showValues: true` khi bản in có số liệu/tỷ lệ `%` trên cột/đường. |
| **Luật 9** | **Bảng `Ranking` chuẩn định dạng** | Mọi bảng xếp hạng kiểu TOPIK phải đặt `caption` bắt đầu bằng `"Ranking "` (khớp `/^Ranking\b/`), **không đặt `payload.badge`**, và **cột 0 chỉ chứa số thứ tự 2 chữ số** (`01`..`40`) để nằm gọn trong vòng tròn `28px` (chữ phân loại tách sang cột 1/2). |
| **Luật 10** | **Bài dịch & `translationSource`** | Bài yêu cầu dịch từ tiếng Việt sang tiếng Hàn dùng `exercise-write` có `surface: 'translation'` và `translationSource: { languageCode: 'vi' }`; đoạn nguồn đặt tại khoá `translationSource:<blockId>:<itemId>` trong tệp dịch VI. |
| **Luật 11** | **Phân biệt bài chấm điểm vs bài không chấm** | Câu khảo sát chọn tự do dùng `ungraded: true` (và **cấm** `correctOptionIds`); ô điền mở dùng `open: true` (và **cấm** `acceptedAnswers`, đặt câu mẫu vào `sampleAnswer`); bảng tự đánh dấu dùng ô `check` (`exclusiveGroup?`); dòng ví dụ ngữ cảnh trong `exercise-fill` gắn `isContext: true` và phải có `block.fallbackText` tiếng Hàn. |
| **Luật 12** | **Dịch đầy đủ, tự nhiên, đúng phạm vi khoá** | Mọi khoá dịch trong mọi lớp ngôn ngữ khai báo ở `translationLanguages` (ví dụ `en`, `vi`) phải qua `parseTranslationKey` và `checkTranslationKeyCoverage` (0 thiếu, 0 thừa, 0 rỗng), không lệch khoá giữa các lớp ngôn ngữ (`TRANSLATION_KEY_PARITY`, trừ khoá `translationSource:` gắn riêng ngôn ngữ nguồn). Hàng `cue-table` đã dịch theo ô (`cellId`) không đặt thêm `line:<rowId>` (`CUE_TABLE_ROW_AND_CELL_TRANSLATION`); `speaking-drill` không có `prompt` không bắt buộc khoá `prompt:<blockId>`. Mọi đề bài và câu hỏi có in chữ đều phải có lời dịch: `prompt:`, `groupPrompt:`, `partPrompt:`, và `itemPrompt:` hoặc `item:<itemId>` (`VI_MISSING_REQUIRED_KEY`); câu chỉ in ký hiệu, số hay chỗ trống (㉠, ①, `{{blank}}`) thì không cần. Với sách bật `forbidEvidenceHighlight: true` trong `books.json` (quy tắc D11), cấm đánh dấu `==...==` trong `dialogue`, `page-note`, `reading-passage` và `exercise-write.sampleAnswer` (`FORBIDDEN_EVIDENCE_MARKUP`). Không dịch ngược lại sang tiếng Hàn các tên mục cần giữ nguyên ngữ cảnh đề thi; các mục `section-heading` có `subtitle` và khối `custom` có tiêu đề phải cung cấp đủ khoá dịch (`block:<id>`, `custom:<id>:title`, `caption:<id>`). |
| **Luật 13** | **Nguyên tắc trung thực bản in (Chủ dự án chốt)** | **Đáp án chỉ chấp nhận đúng dạng in trên sách và sách đáp án.** Tuyệt đối không tự bịa thêm đáp án phụ ngoài sách, không tự ý sửa lỗi chính tả/dấu cách của bản in. Nếu bản in hoặc sách đáp án có lỗi in rõ ràng (ví dụ bảng đáp án nhanh ghi ④ nhưng đầu mục giải thích và nội dung phân tích ghi ①, hoặc lỗi chính tả trong câu hỏi): giữ nguyên văn bản in, chọn đáp án theo phần giải thích đúng nếu bảng nhanh in nhầm, và **ghi đầy đủ vị trí trang + nguyên văn + lý do vào `ui-gaps.md`**. |
| **Luật 14** | **Đánh dấu lời giảng** | Sách in lời giảng bằng thứ tiếng khác ngôn ngữ học thì mỗi bài có `explanation` ([`content-schema.md`](content-schema.md) mục 4.3). Sinh bằng `mark-explanations.mjs --write`, không gõ tay. Đoạn công cụ trả về "cần người soát": là nội dung học thì ghi khoá vào `<unit>.explanation-review.json` (`{ "learning": ["<khoá>"] }`), là lời giảng thì thêm vào `explanation.keys`. Bản dịch lời giảng giữ nguyên từ tiếng Hàn, chỗ trống và số đầu dòng của bản in (`EXPLANATION_*_LOST` chặn xuất bản). |

---

## 3. Luật Chống lộ Đáp án (Fail-Closed Anti-Spoiler — Bắt buộc cho Sách luyện thi)

Mọi lỗi lộ đáp án / lộ lời thoại trước khi người học bấm **Kiểm tra** đều là **`[BLOCKER]`** chặn xuất bản:

1. **`worked-example` vs `after-check`:**
   - Trang bài mẫu (`기출문제`): đặt `studyGuideMode: 'worked-example'`; được phép chứa dẫn chứng màu `==a/b/c:...==`, huy hiệu `@A/@B/@C`, `evidenceLinks` và `displayModelInGrid: true` (cho câu viết mẫu).
   - Trang tự luyện (`예상문제`, `실전모의고사`): bắt buộc đặt `studyGuideMode: 'after-check'`. **Tuyệt đối không đặt token `@A`/`@B`/`@C` hay dấu phẩy dẫn chứng nguyên văn** lộ ra ngoài đoạn văn trên trang `after-check` trước khi kiểm.
2. **Bảo vệ `listening-transcript` ở cả chế độ thường lẫn `volume=null` (Fallback Reading):**
   - Theo quy ước biên soạn cho trang `after-check`, khối `topik/topik-2-recipe:listening-transcript` **bỏ hẳn `data.audioCue`** (giữ `audioCue` duy nhất ở khối bài tập cha; lưu ý schema của `listening-transcript` cũng cấm trường `assetId` trong `data.audioCue`, và `trackKey` không tồn tại ngoài `data.audioCue`).
   - Trường **`payload.fallbackText`** của khối `custom` ngoài cùng **TUYỆT ĐỐI KHÔNG chứa nội dung lời thoại tiếng Hàn**: trong nhánh dự phòng không nạp volume (`volume=null`, `core/blocks/content/custom.tsx:60–64`), khi khối thuộc loại bộ sách khai `revealPolicy: 'after-check'` (`isAfterCheckBlock(block)`) và `!studyGuide.isProtectedBlockUnlocked(block.blockId)`, renderer hiển thị `studyGuide.hiddenHintForNote(block.blockId) || host.t('ebook.studyGuide.afterCheckHint')`, còn `payload.fallbackText` được in ra khi khối ở trạng thái mở khóa hoặc trên client cũ chưa có nhánh bảo vệ riêng. Vì vậy luôn đặt đúng chuỗi giữ chỗ an toàn làm lớp phòng thủ chiều sâu:
     `"듣기 대본은 정답을 확인한 후에 볼 수 있습니다."`
3. **Bảo vệ `audioCue.transcriptFallback` khi mất mạng (Offline SSR):**
   - Trong dữ liệu, `audioCue.transcriptFallback` vẫn giữ văn bản tiếng Hàn sạch (không markup) để phục vụ bài `worked-example` hoặc sau khi kiểm tra; phía kit, `core/blocks/audio-trigger.tsx` tự động ẩn `transcriptFallback` khi `studyGuide.mode === 'after-check'` và `!studyGuide.isBlockGuideVisible(ownerBlockId)` (với `exercise-blocks.tsx`, `exercise-choice.tsx` truyền `ownerBlockId={block.blockId}`).
4. **Tách lời thoại theo trang khi 1 track trải nhiều trang (Partial Check):**
   - Nếu một track audio dùng cho câu hỏi nằm rải rác trên 2 trang trở lên (ví dụ Track 19 cho Q1–2 ở tr.140 và Q3 ở tr.141), **phải tách khối `listening-transcript` tương ứng từng trang** và chỉ đặt phần lời thoại của các câu trên trang đó vào `transcriptFallback` của trang đó — tránh việc người học kiểm câu trang 1 làm lộ lời thoại của câu chưa làm ở trang 2.
5. **Chủ sở hữu lời giải (`해설`) & Dẫn chứng chung:**
   - Khi một hộp `해설` chung giải thích cho 2 câu trở lên, bắt buộc khai báo đủ `evidenceLinks` từ mọi câu/tài liệu liên quan về hộp đó để `StudyGuideContext` khóa cả thân hộp lẫn chip cho đến khi **tất cả** câu sở hữu đã được kiểm.
   - Với câu viết luận có khung dàn ý (như Q54), đặt dàn ý/lời giải **sau** khối bài tập trên cùng trang (không đặt ở trang riêng không có `studyGuideMode`), tránh cho người học mở dàn ý trước khi làm bài.

---

## 4. Dây chuyền Artwork 3 tầng & Kiểm soát Chất lượng (EB15)

1. **Tầng 1 (Khung trang, viền, bảng, biểu đồ, tai nghe, biển báo đơn giản):** dùng SVG + CSS trong `@memox/ebook-templates` — không sinh ảnh raster.
2. **Tầng 2 (Tranh minh họa, nhân vật, phương án chọn tranh bài nghe):**
   - Khai báo slot trong `art/<unit>-manifest.yaml` (hoặc manifest tập sách) tuân thủ đúng `slotGrammar` của sách (ví dụ `b4-u01-...`, `tr-c02-p047-q1-opt1`).
   - Tuân thủ **Style Bible + Cast Table** xuyên suốt bộ sách.
   - **Cấm tuyệt đối chữ viết, con số, logo, watermark trong ảnh** (ghi tường minh đuôi `NO TEXT, NO LETTERS, NO NUMBERS, NO WATERMARK` trong prompt).
   - **Độ chính xác ngữ nghĩa bài tập:** với câu nghe chọn tranh (4 phương án nhiễu), mô tả prompt phải đối chiếu từng chi tiết phân biệt đúng/sai trong bản in (ví dụ giường đơn vs ghế sofa, độ tuổi nhân vật, hành động chạm thẻ vs trả tiền mặt, giới tính nhân vật trong bài nối).
   - Hậu xử lý WebP (kích thước 2×, dung lượng mục tiêu ≤ 60–160 KB tùy khung), kiểm tự động bằng `tools/art-check/check_art.py` trước khi tải lên R2.
   - `deploy-chapter.mjs` quản lý cache ảnh theo **`sha256` nội dung file** (không chỉ theo tên slot) để tự tái dùng ảnh trùng giữa các tập và luôn tải lại khi ảnh được sinh mới.

---

## 5. Checklist Nghiệm thu 10 điểm trước Phát hành (`C1–C10`)

Mọi chương phải đạt đủ 10/10 mục trước khi báo hoàn thành:

- [ ] **C1 — Verifier Cổng 5A:** `node --experimental-strip-types tools/ebook-pipeline/verify-chapter.ts --book N --unit unit-XX --strict-warnings` (không `--skip-asset-check` trừ khi chưa có art; `gate-chapter.sh` mặc định bật `--strict-warnings`) trả `passed: true`, `errorCount: 0`, `warningCount: 0`.
- [ ] **C2 — Strict Schema & Migrator:** `node tools/ebook-pipeline/strict-schema-guard.mjs <unit>.document.json` trả `OK` (`safeParse = true`, `migrateEbookDocument` có `replacedBlocks = []`).
- [ ] **C3 — Đối soát Đáp án 100%:** mọi câu trắc nghiệm, điền khuyết, nối cặp, sắp xếp, bài viết mẫu khớp 100% với bản in chính và sách đáp án; có bảng đối soát đủ số câu + ghi chú Luật 13 trong `ui-gaps.md`. Với giáo trình có phụ lục từ vựng/văn hóa: chạy thêm `reconcile-appendix.ts` đạt `gapCount = 0`.
- [ ] **C4 — Bản dịch VI sạch & đủ:** 0 khoá thiếu, 0 khoá thừa, 0 giá trị rỗng; các tiêu đề phụ, caption bảng Ranking, nhãn biểu đồ, tiêu đề khối `custom` đều có bản dịch tự nhiên, đúng nghĩa ngữ cảnh. Sách có lời giảng in sẵn: 0 lỗi `EXPLANATION_*` của `verify-chapter.ts` (Luật 14).
- [ ] **C5 — Kiểm SSR Chống lộ Đáp án (bắt buộc cho sách có `after-check`):** render in-RAM trong cả 4 tổ hợp (`crafted` / `reading` × `volume` / `null`) với `showTranslation: true`, trạng thái chưa kiểm (`answers: {}`), kiểm từng phần (1 câu trên trang nhiều câu) và audio offline → **0 rò rỉ** đáp án, lời giải, lời thoại, `fallbackText` hay chip dẫn chứng.
- [ ] **C6 — Toàn vẹn Neo & Markup:** 0 neo dẫn chứng treo, 0 neo trùng, 0 ký tự markup thô (`**`, `__`, `==`, `[[`, `@A/@B/@C`) lọt ra văn bản đã render, 0 chuỗi `(   )` khoảng trắng thuần.
- [ ] **C7 — Audio & Track Map:** `track-map.json` khớp 100% `trackKey`, `label`, số trang in (`page` hoặc mảng `pages[]` nếu cắt đoạn nhiều trang), tên file MP3 an toàn (không path traversal) và `dur_ms` đo bằng `ffprobe` (sai số ≤ 50 ms); mỗi track gắn đúng 1 khối bài tập (hoặc các cue phân đoạn `[startMs, endMs]` **không chồng lấn** khi chia nhiều trang); các track thiếu file nguồn được khai báo tường minh.
- [ ] **C8 — Artwork & Manifest:** mọi `assetId` / `avatarAssetId` / `assetIds[]` khớp manifest hoặc cache R2; ảnh qua `art-check`, không có chữ, đúng chi tiết nhiễu của bài tập.
- [ ] **C9 — Cổng 5B trên bản dựng thật:** chạy `deploy-chapter.mjs --dry-run` → `deploy-chapter.mjs` → `upload-and-attach-audio.mjs` → `verify-live.mjs` (1440/768/360px, 0 ảnh vỡ, 0 tràn ngang, 0 chồng lấn) → `verify-interactions.mjs` (offline fallback, biên cue, chấm đúng/sai/mở/khảo sát, reset sạch) → `grid-ebook.mjs` (lưới 8px + Sáng/Tối + AA) → `capture-pages.mjs` + `compose-compare.py` đối chiếu trang quét.
- [ ] **C10 — Sạch Repo & Sạch Tài khoản Test:** `git status` trong `memox-learning` không chứa bất kỳ tệp bản quyền hay bản nháp ngoài git nào; `reset-progress.mjs --check` xác nhận tài khoản test sạch tiến độ và không còn dòng `user_ebook_answers` dư.

---

## 6. Quy trình Điều phối Multi-Agent theo Đợt (Wave) & Review Đối kháng

Kinh nghiệm thực tế từ số hóa trọn bộ 23 chương TOPIK II (289 trang, 506 câu, 68 track) và 6 tập Tiếng Hàn tổng hợp:

### 6.1. Chia Wave song song (Worker Số hóa)
- Nhóm 2–4 chương độc lập thành 1 Wave (tổng ~25–45 trang/worker để vừa cửa sổ ngữ cảnh mà không đọc lướt).
- Giao mỗi worker **đúng phạm vi thư mục** (`unit-XX` và `art/unit-XX-manifest.yaml` nếu có), tuyệt đối không cho 2 worker ghi cùng 1 tệp chia sẻ (`books.json`, `track-map.json`) — Lead chịu trách nhiệm cập nhật các tệp chia sẻ.
- **Yêu cầu bắt buộc trong brief cho Worker Số hóa:**
  - Đọc trực tiếp 100% ảnh scan trang chính và ảnh trang đáp án của các chương được giao.
  - Viết `build/build.py` sạch (UTF-8 no BOM), giữ nguyên luật 13 (không thêm đáp án phụ, không tự sửa lỗi in, ghi hết vào `ui-gaps.md`).
  - Tự chạy C1 (`verify-chapter.ts`), C2 (`strict-schema-guard.mjs`), C3, C4, C6 trước khi báo xong.
  - Không đụng bất kỳ tệp nào trong git repo `memox-learning`.

### 6.2. Review Đối kháng Độc lập (Tối đa 2 vòng — Cấm vòng lặp vô tận)
Sau mỗi Wave, mở một worker **chỉ đọc** khác hoàn toàn với worker số hóa (ưu tiên **Codex `gpt-6.3-astra` mức `high`** — **không** dùng `xhigh` để tránh cạn giới hạn 5 giờ gói Plus; nếu Codex hết hạn mức 5 giờ thì chuyển sang **Gemini 4 Helium mức `high`**):

- **Vòng 1 — Kiểm toán Toàn diện Một Lần (Exhaustive Single-Pass Audit):**
  - Bắt buộc xuất `Inspection Log` liệt kê đủ mọi tệp JSON/VI/audio/ui-gaps và mọi ảnh scan chính + ảnh đáp án đã đối chiếu trực quan.
  - Tự chạy lại C1 (`verify-chapter.ts`), C2 (`strict-schema-guard.mjs`), C5 (ma trận SSR chống lộ đáp án trong RAM cho cả `crafted`/`reading` × `volume`/`null` + kiểm từng phần + offline), C6 (anchor/markup/Ranking DOM).
  - Phân loại phát hiện nghiêm ngặt chỉ thành 2 mức: **`[BLOCKER]`** (lộ đáp án/transcript, sai đáp án so với bản in, lỗi schema/verifier, mất số liệu/nhãn in, hỏng hiển thị Ranking/biểu đồ, sai nội dung nhiễu ảnh art) và **`[NIT]`** (tinh chỉnh nhỏ không chặn phát hành). **Không bao giờ đánh `REQUEST_CHANGES` chỉ vì `[NIT]`.**
- **Vòng 2 — Chỉ Xác minh Bản sửa (Verification Only):**
  - Chỉ kiểm chứng lại các `[BLOCKER]` của Vòng 1 đã được sửa triệt để và không sinh ra `[BLOCKER]` hồi quy mới.
  - **Cấm tuyệt đối** đẻ thêm `[NIT]` hay mở rộng phạm vi sang chỗ chưa bàn ở Vòng 1.
  - **Điều kiện dừng cứng:** nếu sau Vòng 2 vẫn còn bất kỳ `[BLOCKER]` nào → **dừng vòng lặp tự động ngay lập tức** và trả về chủ dự án quyết định; không tự mở Vòng 3.

### 6.3. Checklist gọn trước khi gán việc cho Wave kế tiếp
1. Xác nhận 100% chương trong Wave trước đã `APPROVE` (0 `[BLOCKER]`) và báo cáo review đã lưu ngoài git.
2. Cập nhật bảng theo dõi tiến độ Wave (số trang, số câu, số track, số art slot, kết quả R1/R2).
3. Nếu một bài học lặp lại xuất hiện ở Wave trước (ví dụ quy tắc `Ranking` caption, `fallbackText` giữ chỗ, tách lời thoại theo trang), **đưa thẳng thành 1 dòng kiểm tự động hoặc quy tắc nổi bật ở đầu brief Wave sau** để lỗi đó không bao giờ lặp lại ở các chương còn lại.

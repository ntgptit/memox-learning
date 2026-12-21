# MemoX — WBS Tập 3 (Tiếng Hàn tổng hợp Trung cấp 3)

Kế hoạch triển khai trọn bộ **Giáo trình Tiếng Hàn tổng hợp dành cho người Việt Nam — Trung cấp 3** (`korean-general/book-3`) trên phân hệ Ebook. Tài liệu này chỉ mô tả cấu trúc và công việc. Nó không chứa văn bản, hình hay lời thoại của sách (luật EB8).

- **Nguồn:** `D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\Ebook GT Tieng Han Tong Hop - Trung Cap 3.pdf` (PDF scan, 338 trang ảnh 1095×1497). Ảnh trang đã trích ra thư mục số hoá cục bộ `scratch/pdf-book3/pNNN.jpg`, ngoài git.
- **Thư mục số hoá cục bộ** (`scratch/` trong tài liệu này): `%APPDATA%\orca\agy-sessions\615d70bbb88ffeaacc6775d777447b99\brain\9b8aac98-6c04-4ff8-8b2c-1687ba90e8a9\scratch`, ngoài git. Nơi này chứa ảnh trang, audio WMA và MP3, và công cụ số hoá, xuất bản của Tập 1–2 (`DIGITIZATION_SPEC_BOOK2.md`, `deploy-book2-chapter.mjs`, `ebook-audio/upload-and-attach-audio.mjs`). Đây là thư mục của một phiên agent, nên `VOL3-01` sao lưu audio nguồn và MP3 ra cạnh PDF trong `D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\`.
- **Kế thừa:** schema v1 và các mở rộng tương thích ngược của Tập 1–2, series `korean-general` (`src/series/korean-general/`), quy trình MuseCloud + `art-check`, script xuất bản chương và gắn audio của Tập 1–2. Tập 2 tái dùng 206 lượt ảnh của Tập 1. Tập 3 cũng sẽ tái dùng, nhưng phải kiểm giới tính và tên (bài học `WBS-EBK-VOL1-04`).
- **Priority** trong file này tính trong phạm vi Tập 3; ở `ebook-wbs.md` cả cụm `VOL3` là `P2` (nhân bản).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng) · ⛔ chờ chủ dự án chốt.

---

## 1. Khảo sát sơ bộ (2026-12-17)

### 1.1 Bố cục cuốn sách

| Phần | Trang in | Ghi chú |
|---|---|---|
| Lời tựa, lời chúc mừng, lời nói đầu, giới thiệu cấu trúc, mục lục, bảng "Các bài của giáo trình" | 1–16 | Không số hoá. Phần giới thiệu cấu trúc và bảng phạm vi theo bài (tr.14–15) dùng cho Macro Audit |
| 15 bài, mỗi bài 18 trang | 17–286 | Bài 01 tr.17 … Bài 15 tr.269 (bảng 1.3) |
| Trang bìa phụ lục | 287 | Không số hoá |
| Phụ lục: Nội dung phần nghe | 288–300 | Lời thoại xếp theo bài và số bài tập, **không ghi số track** (bảng ghép track dựa vào nhãn TRACK trong bài và thời lượng file) |
| Phụ lục: Đáp án | 302–314 | Theo bài và theo phần (말하기, 듣기, 읽기, 쓰기). Bài viết tự do không có đáp án |
| Phụ lục: Văn hoá | 316–323 | Bản tiếng Việt của phần 문화 trong từng bài |
| Phụ lục: Bảng từ mới | 324–335 | Từ mới kèm số trang |
| Trang trắng, bìa sau | 301, 315, 336 trắng; 337 bìa sau | Không số hoá |

Số file ảnh = số trang in + 1: file `p018.jpg` là tr.17. File `p339`–`p340` là trang của người chia sẻ bản scan, không thuộc sách, không số hoá.

### 1.2 Mẫu 18 trang của một bài (đã kiểm Bài 01, 05, 10, 15)

Mẫu khớp 14/15 bài (kiểm dải đầu trang của cả 15 bài). Bài 05 lệch: 기본 어휘 hai trang (tr.90–91), 기본 문법 tr.92–93, 말하기 tr.94–96, 듣기 chỉ hai trang (tr.97–98). Macro Audit ghi `pageKind` theo từng trang thật, không suy từ bảng này.

| Trang trong bài | Phần | Nội dung dạng |
|---|---|---|
| 1 | Mở bài | Ảnh chụp chủ đề, 2 câu hỏi khởi động, khung 학습목표 (과제 nói/nghe/đọc/viết, 어휘, 문법, 문화) viết bằng tiếng Việt |
| 2 | 기본 어휘 | Bảng từ theo nhóm chủ đề, mỗi ô có từ Hàn và nghĩa Việt; có trang dùng lưới ảnh (`vocab-grid` có ảnh) hoặc sơ đồ từ hình mạng nhện (`labeled-diagram`) |
| 3–4 | 기본 문법 | 3–4 điểm ngữ pháp: giải thích bằng tiếng Việt, khối câu ví dụ, mini hội thoại A/B |
| 5–7 | 말하기 | 1 알아봅시다: nối, hoàn thành hội thoại theo 〈보기〉, bảng thông tin (1)(2). 2 이야기해 봅시다: chọn mục, bảng kế hoạch, nói tự do |
| 8–10 | 듣기 | 1 알아봅시다: O/X, trắc nghiệm, mỗi bài một track. 2 들어 봅시다: tư liệu kèm câu hỏi, ô ghi chú/viết tự do |
| 11–13 | 읽기 | 1 알아봅시다: đoạn ngắn + O/X. 2 읽어 봅시다: tư liệu thực tế (thông báo kiểu trang web, tờ tuyển thành viên, nhật ký trên giấy note) + trắc nghiệm, câu hỏi mở |
| 14–16 | 쓰기 | 1 알아봅시다: dịch đoạn tiếng Việt sang tiếng Hàn, điền bảng thông tin, điền đoạn văn. 2 써 봅시다: viết tự do trên giấy kẻ dòng, có ảnh gợi ý |
| 17 | 문화 | Bài đọc văn hoá bằng tiếng Hàn kèm ảnh chụp, câu hỏi thảo luận. Chủ đề có bài so sánh Hàn–Việt (Bài 01), có bài chỉ nói về Hàn Quốc (Bài 05). Bản tiếng Việt ở phụ lục văn hoá |
| 18 | 새 단어 | Danh sách từ mới của bài |

### 1.3 Danh sách bài và cụm màu sách in

| Bài | Chủ đề | Trang | Cụm màu |
|---|---|---|---|
| 01 | 학교생활 | 17–34 | Hồng |
| 02 | 대인 관계 | 35–52 | Hồng |
| 03 | 건강 | 53–70 | Hồng |
| 04 | 쇼핑 | 71–88 | Hồng |
| 05 | 요리 | 89–106 | Hồng |
| 06 | 은행 | 107–124 | Xanh lá |
| 07 | 성격 | 125–142 | Xanh lá |
| 08 | 실수 | 143–160 | Xanh lá |
| 09 | 이사 | 161–178 | Xanh lá |
| 10 | 여행 | 179–196 | Xanh lá |
| 11 | 고민 | 197–214 | Cam |
| 12 | 인터넷 | 215–232 | Cam |
| 13 | 희망 | 233–250 | Cam |
| 14 | 영화와 드라마 | 251–268 | Cam |
| 15 | 예절과 규칙 | 269–286 | Cam |

### 1.4 Điểm khác Sơ cấp 1–2 (ảnh hưởng tới schema, kit và quy trình)

| # | Khác biệt | Hệ quả |
|---|---|---|
| D1 | Sách có nhiều văn bản tiếng Việt: mục tiêu, nghĩa từ, giải thích ngữ pháp, chú thích | Đưa vào lớp bản dịch `vi`, như `page-note` không `body` ở Tập 1–2. Guard `findUnexpectedLocalizedText` giữ nguyên |
| D2 | Bài **dịch Việt → Hàn** (쓰기 1): đề gốc là đoạn tiếng Việt | Tập 2 đã đưa lời dặn tiếng Việt ngắn của từng câu vào bản dịch `itemPrompt:<blockId>:<itemId>` (`DIGITIZATION_SPEC_BOOK2.md` §4.3). Bản dịch đó chỉ hiện khi người học bật dịch và chọn đúng tiếng Việt. Ở Tập 3, đoạn tiếng Việt chính là đề bài, nên phải luôn hiện. Đặt nó vào `document_json` thì guard ngôn ngữ chặn. Cần quyết định B3-C2 |
| D3 | Tư liệu thực tế: bảng thông báo kiểu cửa sổ trang web, tờ quảng cáo câu lạc bộ, nhật ký trên giấy note, blog, thẻ công thức nấu ăn, phiếu và bảng thông tin | `artifact-card` đã có `memo`, `letter`, `sms`, `ticket`, `notice`, `profile-form`, `blog-post` (`ARTIFACT_CARD_VARIANTS`). `variant` là trường mở (`content-schema.md` §3.1): giá trị lạ rơi về kiểu mặc định, nên biến thể mới (ví dụ `web-window`, `recipe`) là việc của kit (`VOL3-03`), không phải mở rộng schema. Macro Audit liệt kê biến thể nào thật sự mới |
| D4 | Ảnh chụp thật ở hầu hết các phần: mở bài, 기본 어휘 (Bài 05: 20 ảnh món ăn ở tr.90–91, 5 + 10 + 5), 말하기, 듣기, 읽기, đề viết, văn hoá | Thay toàn bộ bằng ảnh MuseCloud (EB8). Số slot ảnh mỗi bài nhiều hơn Sơ cấp |
| D5 | Tỷ lệ câu hỏi mở cao (nói và viết tự do, câu hỏi suy luận) | `exercise-write` với `sampleAnswer` khi phụ lục đáp án có câu trả lời. Bài viết hay nói tự do không có đáp án ở phụ lục (ví dụ Bài 01 tr.31–32): giữ `exercise-write` không `sampleAnswer`, người học tự đánh giá, Macro Audit đánh dấu từng bài là "không có đáp án gốc" để đối soát không tính là thiếu. Số mục chấm tự động mỗi bài ít hơn Sơ cấp |
| D6 | Bài có phần con (1)(2) dùng chung đề và track, bảng thông tin cột (1)(2) | Áp `content-schema.md` §3.2 ngay từ đầu: một khối có `groups`, không tách khối lặp đề và nút audio. Kết quả `WBS-EBK-VOL1-04` có thể mở rộng `groups` cho fill/choice |
| D9 | **Bài hỗn hợp dùng chung một đề:** một đề và một track có các câu con khác dạng (tr.98, bài 2 nghe: (1) điền, (2) chọn), hoặc một tư liệu có câu con xếp thứ tự 6 ảnh rồi viết (tr.100) | Schema hiện có `groups` chỉ cho `exercise-match`, token của `exercise-order` chỉ là chữ. Tách thành nhiều khối thì lặp đề và nút audio (trái §3.2). `VOL3-02`: kind chứa `exercise-set` mang đề chung, nút audio và các phần (mỗi phần là một dạng bài có sẵn); token ảnh cho `exercise-order` |
| D7 | Audio: trên máy không có bộ nghe Trung cấp 3: `…trung cap 3 (1).rar` chứa hai PDF (sách chính và sách bài tập `Bai Tap GT Tieng Han Tong Hop - Trung Cap 3.pdf`), không có file audio. Chủ dự án gửi thư mục Google Drive (2026-12-17): **66 track WMA** (`01 Track 1.wma` … `66 Track 66.wma`, 75,3 MB), đã tải về `scratch/ebook-audio/book3-src/` và kiểm đủ kích thước, header ASF | WMA không phát được trên trình duyệt, quy tắc media nhận `audio/mpeg`: đã chuyển sang MP3 (2026-12-17, `ffmpeg` 9.1: 44,1 kHz stereo 128 kbps như Tập 2, `scratch/ebook-audio/book3/tieng han tong hop 3/001…066.mp3`, 77,3 phút, thời lượng lệch ≤ 1,6 ms so với WMA, giải mã 0 lỗi). Macro Audit ghép số track với nhãn TRACK trong sách và lời thoại phụ lục |
| D8 | Phần 문화 có bản tiếng Việt chính thức ở phụ lục | Có thể dùng làm bản dịch `vi` của khối văn hoá (chỉ vào DB). Cần quyết định B3-C3 |

---

## 2. Điểm cần chủ dự án chốt

**Đã chốt (chủ dự án 2026-12-17, trong phiên lập kế hoạch Tập 3: "Duyệt đề xuất B3, push và mở PR"):** duyệt toàn bộ đề xuất B3-C1…C6 ở cột "Đề xuất" dưới đây. Quyền dùng bộ audio Drive theo cùng phạm vi B3-C6.

| # | Điểm cần chốt | Chặn WP | Đề xuất (đã duyệt) |
|---|---|---|---|
| B3-C1 | **Audio:** 66 track từ thư mục Drive chủ dự án gửi, đã chuyển MP3 theo yêu cầu của chủ dự án (2026-12-17). Quyền dùng theo B3-C6 | `VOL3-11` | Dùng bộ MP3 đã chuyển |
| B3-C2 | **Bài dịch Việt → Hàn:** (a) thêm trường tuỳ chọn `translationSource` cho `exercise-write`, đoạn tiếng Việt nằm ở lớp bản dịch (khoá `translationSource:<blockId>:<itemId>`), reader luôn hiện đoạn đó kể cả khi tắt dịch, guard ngôn ngữ giữ nguyên; (b) cho phép tiếng Việt trong `document_json` ở một trường có cờ, guard bỏ qua trường đó | `VOL3-02` | (a): giữ luật "nguyên văn chỉ tiếng Hàn", đúng kiến trúc tách bản dịch EB13, guard ngôn ngữ không có ngoại lệ. Đoạn nguồn là đề bài, không phải bản dịch tuỳ chọn: trường `translationSource` là object `{ languageCode }` ghi mã ngôn ngữ nguồn (`vi`), không chứa chữ tiếng Việt, reader đọc khoá từ bản dịch của đúng ngôn ngữ đó, bất kể người học chọn ngôn ngữ nào hay tắt dịch. Chi tiết kỹ thuật ở `VOL3-02` |
| B3-C3 | **Văn hoá:** dùng bản tiếng Việt ở phụ lục làm bản dịch `vi`, hay tự dịch như Tập 1–2 | `VOL3-06` | Dùng bản phụ lục (chính xác, đỡ công dịch); vẫn chỉ lưu trong DB. Phụ lục chỉ dịch bài đọc, không dịch câu hỏi thảo luận: câu hỏi tự dịch như Tập 1–2 |
| B3-C4 | **Màu:** giữ 3 cụm màu sách in (hồng / xanh lá / cam) như Option A của Tập 2, phân biệt tập bằng bìa và nhãn trình độ | `VOL3-03` | Giữ 3 cụm màu, kiểm WCAG AA |
| B3-C5 | **Sách bài tập Trung cấp 3** (PDF trong file RAR): ngoài phạm vi, hay làm giai đoạn sau | — | Ngoài phạm vi lần này |
| B3-C6 | **Quyền sử dụng** (C4 của Tập 1, `ebook-wbs.md`): giữ phạm vi đã chốt cho Tập 1–2: phát hành `public_authenticated` trên project Supabase hiện tại, là DB thử nghiệm (chủ dự án 2026-12-16). Phát hành cho người học thật (DB production) là cổng 5C, chủ dự án chốt riêng | Cổng 5A mục 6, cổng 5C | Giữ nguyên |

---

## 3. Work Packages

| ID | Tên công việc | Phụ thuộc | Cỡ | Priority | Đầu ra & tiêu chí nghiệm thu | Trạng thái |
|---|---|---|---|---|---|---|
| `WBS-EBK-VOL3-00` | Chốt đầu vào B3-C1…C6 | — | S | P0 (trong Tập 3) | Chủ dự án duyệt toàn bộ đề xuất ngày 2026-12-17 (mục 2) | ✅ |
| `WBS-EBK-VOL3-01` | **Macro Audit Trung cấp 3** và đặc tả số hoá | `VOL3-00` (B3-C2) | M | P0 | `docs/product/features/ebooks/thth-trung-cap-3-macro-audit.md` (chỉ cấu trúc): `pageKind` từng trang, danh mục dạng bài tập theo phần, đếm bài và mục chấm dự kiến, đánh dấu bài không có đáp án gốc, danh sách bài hỗn hợp (D9), danh mục tư liệu thực tế, danh sách slot ảnh. Bảng ghép track `track-map.json` (`file`, `trackKey`, `chapter`, `page`, `exercise`, `dur_ms` số nguyên dương đo bằng ffprobe; tên trường theo `upload-and-attach-audio.mjs`, script đọc `item.dur_ms` cho `p_duration_ms` của RPC gắn. RPC nhận `null`, nhưng kế hoạch này bắt buộc có thời lượng): lấy từ nhãn TRACK trong bài, đối chiếu thời lượng file và độ dài lời thoại phụ lục (phụ lục không ghi số track). Đặc tả số hoá `DIGITIZATION_SPEC_BOOK3.md` và verifier chương (cục bộ, ngoài git, như Tập 2) có mã lỗi máy kiểm cho cổng mục 4: `PROMPT_SUBPART_SUFFIX` (đề có hậu tố `— (n)`), `AUDIO_TRACK_MULTI_BLOCK` (một track gắn ở nhiều khối có đề; một `exercise-set` tính là một khối), `TRACK_MAP_MISMATCH` (track của chương lệch `track-map.json`); script đối soát phụ lục cho `VOL3-10` | ✅ 2026-12-17: tài liệu Macro Audit trong repo; ngoài git ở `scratch/ebook-book3/`: `macro-audit.md`, `track-map.json` (66/66, `dur_ms` ffprobe), `master-slot-registry.md`, `DIGITIZATION_SPEC_BOOK3.md`, `verify-chapter-b3.ts` (thêm `CUE_END_AFTER_TRACK`, `EXERCISE_SET_PART_AUDIO`, `EXERCISE_SET_PART_ASSET`, `ID_COLON`, `TRANSLATION_SOURCE_*`; bộ fixture `fixtures/` gồm một chương hợp lệ và một chương lỗi cho mỗi mã, chạy bằng `run-fixtures.mjs`, ca lỗi chỉ đạt khi báo đúng mã của mình và không có mã lạ: 14 ca đạt trên schema hiện tại, gồm khối `dialogue` mang cùng track với bài tập, và ca `TRANSLATION_SOURCE_UNSUPPORTED` sẽ bỏ khi `VOL3-02` gộp; `TRANSLATION_SOURCE_MISSING` trên khối `surface: 'translation'` và ca một `exercise-set` tính là một khối với `AUDIO_TRACK_MULTI_BLOCK` chỉ chạy được sau `VOL3-02`), `reconcile-appendix-b3.ts` (đọc chương qua schema; `reconcile-fixtures/`: 13 ca đạt, gồm câu hỏi văn hoá con chưa dịch, từ 기본 어휘 trong chỉ mục, mục nhiều trang, số mục 새 단어 lệch và số trang in sai có hay không có bản sửa), `make-unit-specs.py`. Hai mục DoD chuyển đi, chưa làm ở `VOL3-01`: đối chiếu thời lượng track với độ dài lời thoại phụ lục (ghép track hiện dựa vào nhãn TRACK in trong bài, 66/66; đối chiếu làm khi chép lời thoại ở `VOL3-06..09`, máy kiểm `CUE_END_AFTER_TRACK`); danh sách slot ảnh hiện là ước lượng theo bài và theo tiền tố (`master-slot-registry.md`), danh sách từng slot lập ở `VOL3-04` (slot dùng chung) và ở từng bài `VOL3-06..09` |
| `WBS-EBK-VOL3-02` | **Mở rộng schema tương thích ngược** | `VOL3-01` | M | P0 | Phạm vi: khoảng trống G1, G3, G4, G5, G6, G9 và D9 của Macro Audit (mục 8), giao thành ba PR: **A** = G1 + G6 + G9, **B** = G5 + G3, **C** = `exercise-set` (D9) + G4. G7 (phiếu Likert) và G10 (biểu đồ) để giai đoạn sau, không chặn Pilot. (1) Bài dịch Việt → Hàn theo B3-C2 (a): scope bản dịch mới `translationSource` trong `ids.ts` (`TranslationScope`, `TRANSLATION_SCOPES`, `parseTranslationKey` với khoá ghép `<blockId>:<itemId>` như `itemPrompt`) và `extractTranslationKeys`; `translationSource: { languageCode }` trên item, chỉ hợp lệ khi khối có `surface: 'translation'` (giá trị mới của trường đóng `surface`); khoá bắt buộc theo ngôn ngữ, chỉ ở `languageCode` của item (`extractRequiredTranslationKeys` hiện không phân biệt ngôn ngữ và chỉ bắt buộc `line:`, `vocab:`), thiếu thì là issue chặn mới `translation_source_missing` trong `chapter-validation.ts` (khoá thiếu hiện chỉ là warning); reader lấy đoạn nguồn từ bản dịch của ngôn ngữ đó, không theo ngôn ngữ đang chọn (`use-ebook-reader.ts` hiện chỉ đưa bản dịch của ngôn ngữ đang chọn) và kể cả khi tắt dịch; xuất bản bị chặn khi thiếu khoá ở ngôn ngữ nguồn, reader hiện khối báo thiếu đề thay vì đề trống nếu vẫn thiếu; client cũ: `minTemplateVersion` không chặn được (app cũ không có volume `book-3` nên `isTemplateOutdated` trả `false`, và zod bỏ trường lạ của item), nên dựa vào trường đóng: app cũ gặp `surface: 'translation'` thì khối không qua schema và migrator đổi thành khối giữ chỗ hiện `fallbackText` (`content-schema.md` §3.1); đổi đoạn nguồn giữa hai revision buộc tăng `exerciseVersion` (`diff-semantics.ts` hiện chỉ so `document`, nên phải đưa nội dung khoá nguồn vào phép so). Test: đổi ngôn ngữ, tắt dịch, thiếu khoá, đổi đoạn nguồn, schema cũ gặp khối dịch thành khối giữ chỗ. (2) Bài hỗn hợp D9: kind chứa mới `exercise-set`. Đề chung (`prompt`, `audioCue`, `assetId`) nằm trên khối; `parts[]` là các phần, mỗi phần có `partId` và payload của một kind bài tập có sẵn (fill, choice, order, write, match). Một `exerciseVersion` cho cả bộ. Cách này thay cho đề chung tách khối kiểu `stemId`: với `stemId`, app cũ thay khối đề chung bằng khối giữ chỗ nhưng vẫn chấm các khối con khi thiếu track, và đổi nghĩa đề chung không đổi fingerprint của câu con. Hành vi cần có test: (a) app cũ không biết kind này nên đổi cả bộ thành một khối giữ chỗ bằng `fallbackText`, không chấm, không ghi bài; (b) thiếu track của đề chung thì mọi item của mọi phần trả `unavailable_media`; (c) `diff-semantics` gồm đề chung trong fingerprint: đổi `audioCue`, `assetId` của đề chung, hoặc thứ tự hay kind của phần, buộc tăng `exerciseVersion`, cùng các luật hiện có cho item của từng phần; (d) nhãn phần (1)(2) theo thứ tự `parts`; phần chỉ có một item thì không hiện số item, phần nhiều item đánh số 1…n dưới nhãn phần; (e) `findDuplicateItemIndexIssues` và guard ngôn ngữ đi vào từng phần; (f) id của item là duy nhất trong cả bộ; (g) đề của từng phần có scope bản dịch riêng `partPrompt:<blockId>:<partId>`, vì `prompt:<blockId>` là của đề chung và mọi phần dùng chung `blockId`; `partId` duy nhất trong bộ. Khoá ghép dễ đụng nhau khi ID có dấu hai chấm (`ids.ts` cho phép: cặp `a:b`,`c` và `a`,`b:c` cùng ra `a:b:c`), nên schema chặn dấu hai chấm trong `blockId` của `exercise-set`, trong `partId` và trong mọi `itemId` của bộ, và cũng chặn như vậy cho `blockId`, `itemId` của item có `translationSource`; (h) trong `exercise-set`, schema chặn mọi `audioCue` ở phần và ở item của phần (mỗi cue sinh thêm một nút audio), chỉ đề chung mang nút audio; schema cũng từ chối `parts[].payload.assetId` (ảnh của đề thuộc đề chung; zod hiện bỏ trường này trong im lặng), còn `assetId` của item và token ảnh vẫn được dùng. Ca mẫu: cấu trúc tr.98 (một đề, một track, (1) điền, (2) chọn) và tr.100 ((1) xếp 6 ảnh, (2) viết). Token ảnh (`assetId` tuỳ chọn) cho `exercise-order`. (3) G5 (PR B): `groups` cho `exercise-choice` và `exercise-fill` theo hợp đồng của `exercise-match.groups` ((n) đoạn × ①②: tr.24, 27, 132, 276, 279 …), hoặc theo kết quả `VOL1-04` nếu xong trước. (4) G3 (PR B): segment chọn trong câu của `exercise-fill` (tr.78, 168). G6 (PR A): `exercise-choice.options[].assetIds` (tr.226) cùng token ảnh của `exercise-order`. G9 (PR A): `exercise-write.surface` thêm `email`, `letter-pad` (tr.48, 49, 224). G4 (PR C): nối ba cột (tr.57–59, 111–113), bằng `exercise-match.middleOptions` hoặc một `exercise-set` hai phần nối. Biến thể `artifact-card` mới thuộc `VOL3-03` (D3). Mỗi mở rộng có test schema, chấm, diff-semantics, renderer; cập nhật `content-schema.md`. Chương dùng trường mới xuất bản với `minTemplateVersion` tương ứng | ✅ 2026-12-17: PR A #893 (G1, G6, G9, bài dịch B3-C2), PR B #895 (G5 `groups` cho fill và choice, G3 ô chọn trong câu), PR C #896 (`exercise-set` D9, G4 bằng một `exercise-set` hai phần nối, không thêm `middleOptions`); mỗi PR qua vòng review đối kháng tới khi không còn phát hiện. Khác (d): câu trong phần nhiều câu đánh số `①`, `②` như câu trong nhóm, vì kit vẽ số dạng `(n)` sẽ trùng nhãn phần. Luật đầy đủ: `content-schema.md` §3.1, §3.2. Theo dõi: `:` trong `blankId`/`itemId` cũ của khối không phải `exercise-set` (sổ lỗi `2026-12-17-ebook-item-groups-stripped-by-old-client`) |
| `WBS-EBK-VOL3-03` | **Book 3 UI Kit** `src/volumes/korean-general/book-3/` | `VOL3-01`, `VOL3-02` | L | P1 | `manifest.ts` (`templateKey: korean-general/book-3`), `palette.css` 3 cụm màu đạt WCAG AA, tiêu đề phần (기본 어휘 … 문화), mục con có số (1 알아봅시다 / 2 …), trang mở bài có khung mục tiêu, các biến thể `artifact-card` mới mà Macro Audit liệt kê (D3). Fixture tự viết trên Dev Lab; chụp 360/1440 px sáng và tối bằng script Playwright ngắn trên route lab (`verify:screen`/`verify:site` từ chối route `/dev/...`, `verify-screen.md`), đo tràn ngang 0 px. Màn đọc thật của Tập 3 được kiểm live bằng script Playwright ở cổng 5B (mục 4, bước 9) | ✅ 2026-12-17: kit `korean-general/book-3` (3 cụm màu in hồng `#F04878` / xanh lá `#84CC54` / cam `#F09C18` làm nền banner với chữ tối, test tương phản AA ở 6 chế độ sáng/tối × cụm màu), 12 biến thể `artifact-card` của Macro Audit mục 5 vẽ ở core (`artifact-variants.tsx`, `artifact-parts.tsx`; luật: `content-schema.md` §3.1), fixture tự viết `fixtures/korean-general-book3-artifacts.ts` trên Dev Lab; tràn ngang 0 px ở 360/1440 px × sáng/tối × 3 cụm màu |
| `WBS-EBK-VOL3-04` | **Style Bible bổ sung, Cast Table Tập 3 và bìa** | `VOL3-01` | M | P1 | Cast Table: sinh viên đại học, người đi làm, bạn quốc tế; ghi rõ giới tính và tên để kiểm ảnh tái dùng. Bìa 5:7 "Trung cấp 3". Manifest batch `tools/ebook-art-gen/manifests/korean-general-book-3.yaml`. Luật tái dùng ảnh Tập 1–2: chỉ khi giới tính, độ tuổi, ngữ cảnh khớp câu chữ. Slot dùng chung (tiền tố `b3-web-*`, `b3-food-*`, `b3-bank-*`, `b3-people-*`, `b3-move-*` mà bài khác bài sở hữu dùng, `master-slot-registry.md` §3.1) sinh trong lô này, trước Pilot, vì thứ tự lô không theo bài sở hữu (Pilot Bài 01 cần `b3-web-*` của Bài 12; Bài 04 cần `b3-bank-*` của Bài 06; Bài 11, 14 cần `b3-people-*` của Bài 13) | ✅ 2026-12-17: `tools/ebook-art-gen/style-bible-book-3.md` (cùng chất liệu và luật không chữ của Tập 1, bảng màu 3 cụm in `#F04878` / `#84CC54` / `#F09C18`, Cast Table 8 người có tên và giới tính cố định: Thu, Khoa, Mai (Việt), Seoyeon, Dohyun, Jaeho (Hàn), Emma, Wei (bạn quốc tế)), manifest `korean-general-book-3.yaml` (anchor `b3-cast-master-sheet`, 8 chân dung `b3-cast-*`, bìa 5:7 `b3-cover-book-3`, 11 slot dùng chung `b3-web-*`, `b3-bank-*`, `b3-food-*`, `b3-people-*`, `b3-move-*` cho bài không sở hữu tiền tố), test manifest trong `tests/test_manifest.py`. Ảnh đã sinh bằng MuseCloud và qua `art-check`, nằm ngoài git (`scratch/ebook-book3/art/`), tải lên R2 ở `VOL3-05` (bìa) và Pilot (slot). Tư liệu thực tế (bảng tin web, thư, tờ rơi, thực đơn, phiếu...) do biến thể `artifact-card` của `VOL3-03` vẽ bằng HTML, nên không cần ảnh `b3-web-*` cho khung trình duyệt; chủ bài sở hữu thêm slot còn lại trong lô của mình |
| `WBS-EBK-VOL3-05` | Khởi tạo Tập 3 trên Supabase | `VOL3-03`, `VOL3-04` | S | P1 | Hàng `ebooks` (`template_key = korean-general/book-3`, series `korean-general`), bìa R2, 15 chương, khai báo `ebook_audio_tracks` theo danh sách track của Macro Audit | ✅ 2026-12-17: sách `korean-general-book-3` ở trạng thái `draft` (người học chưa thấy; Pilot `VOL3-06` chuyển sang `published` với 1 chương hiện), cùng series, ngôn ngữ nguồn, `fidelity_tier` và `access_mode` với Tập 1; ngôn ngữ dịch chép từ Tập 1 kèm trạng thái và vị trí. Bìa `b3-cover-book-3` tải lên R2 qua Edge Function `media` (`upload-url`, `complete-upload`, `publish-batch`) và gắn làm `cover_media_id`. 15 chương `draft` với tên tiếng Hàn và khoảng trang in (`17–34` … `269–286`). 66 slot `ebook_audio_tracks` (`cd1-track-01..66`, nhãn và chương theo `track-map.json`; số track mỗi chương khớp bảng ghép, chưa gắn file). Script `setup-book3.mjs` (ngoài git, `scratch/ebook-book3/`, đăng nhập bằng tài khoản admin test; chạy lại chỉ tạo phần còn thiếu, không ghi đè sách, chương, ngôn ngữ hay track đã có, nên không xoá sửa đổi làm trong Studio) ghi `book-3-db.json` (id sách, bìa, chương) và `book-3-r2-assets.json`. Kiểm bằng SQL: số chương, chương nháp, số track theo chương, track không có chương = 0, bìa `published` |
| `WBS-EBK-VOL3-06` | **Pilot Bài 01** (tr.17–34) và cổng nghiệm thu | `VOL3-05`; cả ba PR của `VOL3-02` (Bài 01 dùng G1 tr.30, G5 tr.24 và 27, `exercise-set` tr.27 Q2 và tr.29 2-Q2; tr.28 Q3 là chọn + OX, một `exercise-choice`); slot dùng chung của `VOL3-04` | L | P0 | Số hoá, ảnh, cổng 5A–5B (mục 4). Gắn và phát thử các track của Bài 01 trước khi chủ dự án duyệt, để thử đường audio sớm. Chép số trang của mọi mục bảng từ mới tr.324–335, theo thứ tự in, vào `vocab-index.json` (một lần cho cả tập, dùng cho đối soát từ mới). Cổng mở rộng: chủ dự án duyệt Bài 01 trên app cạnh bản gốc trước khi làm lô | ✅ 2026-12-17 (chủ dự án, trong phiên điều phối Pilot và các lô Tập 3: "Approve, start batches"): câu hỏi duyệt dẫn link chương trên site live (revision `6cf5ff0d`) và nêu rõ cổng là duyệt Bài 01 cạnh bản gốc; ảnh từng trang app ghép cạnh trang gốc có sẵn ở `gate/unit-01/compare/`. Câu hỏi không nêu các mục còn mở ở cuối ô này, nên chúng chưa được coi là đã chốt: chuyển sang báo cáo đóng `VOL3-12`. Trong lúc chờ, các lô theo cách làm của Bài 01, ghi thành luật ở mục 8 của `DIGITIZATION_SPEC_BOOK3.md` (thêm sau Pilot, ngoài git): giá trị trung tính tối thiểu khi schema bắt buộc mà trang không in, giữ chữ in kể cả chỗ nghi in sai, ghi block id vào `ui-gaps.md`; mỗi bài dựng lại được từ builder riêng, nên quyết định khác của chủ dự án áp lại cho cả 15 bài bằng cách sửa builder và xuất bản lại. Cổng 5A qua sau 4 vòng review đối kháng của hai phiên soát (vòng 4 chỉ còn NIT), rồi thêm vòng 5 khi review PR #900 so ảnh từng trang app với trang gốc: thêm huy hiệu ⓐⓑⓒ cho lựa chọn bằng chữ, số bước 1/2 của các đề mục, thẻ luyện nói tr.21 không lộ đáp án bài nối, bỏ nhãn và chú thích tự đặt ở tr.19–20, tr.32–33; bài nối có lựa chọn dài đè lên tên là lỗi của kit, sửa ở PR #901 cho cả ba tập. verifier chương 0 lỗi 0 cảnh báo, đối soát phụ lục 0 lệch, fixture verifier 18/18 và đối soát 13/13. `vocab-index.json` chép đủ 909 mục, 3 bản sửa số trang in sai. Cổng 5B trên DB thử nghiệm (chưa phải 5C): chương 1 xuất bản, sách chuyển sang `published` với đúng 1 chương hiện (14 chương còn ẩn), 9 ảnh lên R2, 4 track Bài 01 công khai và gắn; bản xuất bản lúc duyệt là revision `6cf5ff0d` (sau vòng 5); Bài 01 làm lại sau Pilot nên revision đang xuất bản nay là `2e7fcf80` (xem `VOL3-12`). Kiểm live trên site Vercel (đăng nhập tài khoản test): 9/9 ảnh tải được, tràn ngang 0 px ở 1440, 768 và 360, không dòng nối hay dòng O/X nào chồng chữ, không khối bị cắt, 0 khối lỗi hay fallback, 0 lỗi trang; 4/4 track phát từ 0 với thời lượng khớp `track-map.json` (cue Bài 01 phát cả track); ngắt mạng thì 4/4 nút hiện đúng lời thoại thay thế và thông báo ngoại tuyến; chấm thử một bài mỗi loại (chọn, nối, điền, bảng, viết, bộ bài): ở bốn loại có nút Kiểm tra, một lần trả lời đúng theo đáp án ra `correct` và một lần sai ra `incorrect`; bảng và viết tự lưu; rồi Làm lại xoá hết câu trả lời; tiến độ tài khoản test đặt lại bằng cập nhật hàng (vai trò người học không có quyền xoá hàng). Bằng chứng ngoài git ở `scratch/ebook-book3/gate/unit-01/` (`compare/` đặt từng trang app cạnh trang gốc, `reports/`). Còn mở cho chủ dự án (chuyển sang `VOL3-12`): nghĩa tiếng Việt của 반입 trong hộp 새 단어 giữ như bản in (nghi in sai), hai tiêu đề cột tự đặt ở tr.23 vì schema cần tiêu đề, câu ngữ cảnh tr.21 chưa hiện bản dịch (thiếu của kit), 28 chỗ kit chưa dựng đúng bản in (`scratch/ebook-book3/unit-01/ui-gaps.md`: không hiện số bài tập 1/2/3, số (1) thừa ở bài một câu, mất gạch chân và chữ đỏ, mẫu ngữ pháp bắt buộc theo schema, nhãn mặc định 〈Mẫu〉 ở hộp ví dụ…) |
| `WBS-EBK-VOL3-07` | Lô 1 (hồng): Bài 02–05 (tr.35–106) | `VOL3-06` | L | P1 | 4/4 bài qua cổng 5A–5B (mục 4) | ✅ 2026-12-17: 4/4 bài qua 5A–5B; mỗi bài qua vòng review đối kháng của hai phiên soát ở cổng 5A tới khi không còn phát hiện trên NIT (2–4 vòng mỗi bài; ảnh lệch tuổi, dân tộc hay khung được sinh lại và soát lại), rồi xuất bản, công khai và gắn track, kiểm 5B (kiểm live, chấm thử từng loại bài, ảnh app cạnh trang gốc ở `gate/<bài>/compare/`). Revision đang xuất bản: Bài 02 `a2e43400`, Bài 03 `0e51acec`, Bài 04 `bb0e13d0`, Bài 05 `846eb4f0`. Bài 05 dùng slot dùng chung `b3-food-table-setting` của `VOL3-04` |
| `WBS-EBK-VOL3-08` | Lô 2 (xanh lá): Bài 06–10 (tr.107–196) | `VOL3-06` | L | P1 | 5/5 bài qua cổng 5A–5B (mục 4) | ✅ 2026-12-17: 5/5 bài qua 5A–5B; mỗi bài qua vòng review đối kháng của hai phiên soát ở cổng 5A tới khi không còn phát hiện trên NIT (2–4 vòng mỗi bài; ảnh lệch tuổi, dân tộc hay khung được sinh lại và soát lại), rồi xuất bản, công khai và gắn track, kiểm 5B (kiểm live, chấm thử từng loại bài, ảnh app cạnh trang gốc ở `gate/<bài>/compare/`). Revision đang xuất bản: Bài 06 `5617df1c`, Bài 07 `60101d02`, Bài 08 `e6e7ee46`, Bài 09 `c01d6d82`, Bài 10 `421e566e` |
| `WBS-EBK-VOL3-09` | Lô 3 (cam): Bài 11–15 (tr.197–286) | `VOL3-06` | L | P1 | 5/5 bài qua cổng 5A–5B (mục 4) | ✅ 2026-12-17: 5/5 bài qua 5A–5B; mỗi bài qua vòng review đối kháng của hai phiên soát ở cổng 5A tới khi không còn phát hiện trên NIT (2–4 vòng mỗi bài; ảnh lệch tuổi, dân tộc hay khung được sinh lại và soát lại), rồi xuất bản, công khai và gắn track, kiểm 5B (kiểm live, chấm thử từng loại bài, ảnh app cạnh trang gốc ở `gate/<bài>/compare/`). Revision đang xuất bản: Bài 11 `3ef4e581`, Bài 12 `8f91d76c`, Bài 13 `eb21079f`, Bài 14 `33fbf327`, Bài 15 `d2cba37b`. Cùng lô, Bài 01 được làm lại theo luật 4 và 12 của spec (bản dịch đề từng câu, nhấn trong dòng) và xuất bản lại: revision `2e7fcf80` |
| `WBS-EBK-VOL3-10` | Đối soát phụ lục | `VOL3-07..09` | M | P1 | Mọi track có lời thoại từ phụ lục nghe; mọi bài có đáp án hoặc `sampleAnswer` từ phụ lục đáp án, trừ bài nằm trong danh sách "không có đáp án gốc" của Macro Audit; mọi khối văn hoá có bản dịch theo B3-C3 (đủ khoá `prompt:`, `itemPrompt:`, `partPrompt:` có chữ và mọi `line:`); từ mới khớp bảng từ mới: số mục hộp 새 단어 (`glossary-box`) của mỗi bài bằng số mục của bảng từ mới tr.324–335 có số trang là trang 새 단어 của bài (tr.34, 52, …, 286). Bảng từ mới là một chỉ mục chung xếp theo chữ cái, có cả từ của trang 기본 어휘 (`vocab-grid`, không so); mục mang nhiều số trang tính cho mọi bài có trang 새 단어 được ghi. Số trang của chỉ mục chép một lần vào `vocab-index.json` (ngoài git, chỉ số) ở Pilot `VOL3-06`: chép mọi mục theo thứ tự in (cột 1 rồi cột 2, tr.324 tới tr.335), kể cả mục không mang trang 새 단어, để vị trí mục trong `corrections` khớp chỉ mục in; chép đúng số in, số in sai ghi vào danh sách `corrections` (vị trí mục, số in, số đúng, trang làm bằng chứng) để script áp dụng; lỗi in đã biết: tr.328 hai mục in 6 thay cho 36, tr.330 một mục in 27 thay cho 270, script so với số mục `glossary-box` của chương. Báo cáo đếm lệch = 0 (`reconcile-appendix-b3.ts`) | ✅ 2026-12-17: `reconcile-appendix-b3.ts` chạy trên cả 15 bài: tổng số lệch 0 (lời thoại nghe, đáp án, bản dịch văn hoá, từ mới), 460 mục 새 단어 khớp chỉ mục, 20 mục chỉ mục in thiếu số trang 새 단어 được ghi và xác nhận trên trang quét (Bài 02: 16, Bài 10: 3, Bài 14: 1), `vocab-index.json` 909 mục với 5 bản sửa số trang in sai. Báo cáo ngoài git: `scratch/ebook-book3/gate/vol3-10-reconcile.json` |
| `WBS-EBK-VOL3-11` | Audio Tập 3: công cụ và gắn 66 track MP3 theo chương | `VOL3-05`, `VOL3-01` (bảng ghép track) | M | P1 | MP3 đã chuyển xong (mục 1.4, D7). Tạo `book3-audio-manifest.json` từ `track-map.json`. Sửa `upload-and-attach-audio.mjs`: thêm cấu hình book3, đường dẫn worktree truyền bằng tham số, cờ lọc theo chương (hiện script xử lý cả manifest hoặc đúng một file), checkpoint tách theo chương (hiện script đọc một lần rồi ghi đè cả `audio-upload-checkpoint.json` dùng chung, nên hai lô chạy song song có thể mất `assetId` hoặc tải trùng), kiểm `dur_ms` là số nguyên dương khớp file. Khi chưa tách checkpoint thì các lần chạy script audio phải tuần tự, kể cả khi ba lô chạy song song. Mỗi chương: tải lên ở dạng nháp trong cổng 5A; chỉ khi chương qua 5A mới `publish-batch` (công khai trên R2) và gắn track, rồi mới sang 5B. Phát thử từng track trên live. Bài 01 làm trong Pilot, các bài khác theo lô | ✅ 2026-12-17: 66/66 track công khai và gắn đúng chương (4–5 mỗi chương, khớp `track-map.json`), mỗi chương gắn ngay sau khi qua 5A bằng `upload-and-attach-audio-b3.mjs`; kiểm live toàn tập: 66/66 nút audio phát |
| `WBS-EBK-VOL3-12` | Kiểm chứng live toàn tập và đóng WBS | `VOL3-10`, `VOL3-11` | S | P1 | 15/15 bài: ảnh HTTP 200, 66/66 track phát được, tràn ngang 0 px ở 360/1440, 0 khối lỗi/fallback, đặt lại tiến độ tài khoản test; cập nhật bảng thống kê và `ebook-wbs.md`; báo cáo đóng gom cho chủ dự án chốt các mục còn mở của Pilot (`VOL3-06`) và chỗ kit chưa dựng đúng bản in của cả 15 bài (`scratch/ebook-book3/unit-NN/ui-gaps.md`, gộp theo loại, mỗi loại một hướng xử lý: sửa kit, ghi nhận, bỏ qua) | ✅ 2026-12-17: kiểm live 15/15 chương trên site Vercel (tài khoản test): 259 ảnh, 0 ảnh hỏng, 0 ảnh chưa tải sau 20 s; 66/66 track gắn và phát; tràn ngang 0 px ở 1440, 768 và 360; 0 khối lỗi hay fallback; 0 lỗi trang; chấm thử từng loại bài có trong chương qua ở cả 15 chương (đúng ra `correct`, sai ra `incorrect`, Làm lại xoá câu trả lời); tiến độ tài khoản test đặt lại (15 hàng chương, 1 hàng sách). Lần chạy đầu báo 8 ảnh hỏng ở chương 13 vì script tính ảnh đang tải là hỏng; script chờ ảnh tải xong rồi mới đo (sổ lỗi `2026-12-17-ebook-book3-checkers-false-results`), chạy lại cả tập: qua. Báo cáo đóng ở mục 7 |

### Đường găng

```text
VOL3-00 ──► VOL3-01 ──► VOL3-02 ──► VOL3-03 ──┐
                └──────► VOL3-04 ─────────────┴──► VOL3-05 ──► VOL3-06 (Pilot Bài 01, cổng duyệt)
                                                                  │
                                    ┌─────────────────────────────┼─────────────────────────────┐
                                    ▼                             ▼                             ▼
                                 VOL3-07                       VOL3-08                       VOL3-09
                                    └─────────────────────────────┼─────────────────────────────┘
                                                                  ▼
                                                     VOL3-10 ──┐
                                   VOL3-05 ──► VOL3-11 (audio) ─┴──► VOL3-12
```

`VOL3-11` chạy riêng sau `VOL3-05`, khi bảng ghép track của `VOL3-01` xong; track Bài 01 gắn ngay trong Pilot. `VOL3-12` chờ cả `VOL3-10` và `VOL3-11`.

Chạy song song được: `VOL3-04` (art) cùng `VOL3-02`/`VOL3-03` (schema, kit); ba lô `VOL3-07..09` sau khi Pilot đạt, mỗi lô một phiên số hoá riêng.

---

## 4. Cổng nghiệm thu mỗi chương

Theo ba cổng tuần tự của `production-pipeline.md` Bước 5 (Chặng 2b: mỗi chương chạy 5A và phần kiểm hiển thị của 5B, không tạo revision sửa đáp án giả), thêm các bước rút từ sổ lỗi `2026-12-17-ebook-match-subgroups-split-into-numbered-blocks` và `2026-12-17-ebook-match-rows-wider-than-picture-grid`.

Ảnh đối chiếu, contact sheet và báo cáo verifier của mỗi chương lưu ở `scratch/ebook-book3/gate/<bài>/`.

**Cổng 5A, trên bản nháp** (lưu nháp qua `fc_ebooks_save_chapter_draft`, xem trước qua Admin Preview, chưa xuất bản):

1. Schema hợp lệ. `findDuplicateItemIndexIssues` = 0. Guard ngôn ngữ nguồn = 0, không ngoại lệ (B3-C2 (a) để đoạn tiếng Việt ngoài `document_json`). Mọi khoá bản dịch bắt buộc có mặt, kể cả `translationSource:` ở ngôn ngữ nguồn.
2. Đề bài không mang hậu tố "— (n)". Bài có nhãn TRACK trong sách có đúng một nút audio; bài không có TRACK không có nút audio. Bài có phần con dùng `groups` theo §3.2; bài hỗn hợp dùng cách biểu diễn của `VOL3-02` (D9).
3. **Đối chiếu cấu trúc với trang gốc:** đặt ảnh app cạnh ảnh trang gốc cho từng trang có bài tập. So số trang, số đề bài, số nút audio, cách đánh số câu và số đoạn, thứ tự lựa chọn. Ảnh app là ảnh chụp từng trang (`[data-page-id]`, ẩn thanh dính) trên site, ghép cạnh ảnh quét vào `gate/<bài>/compare/`; review so từng cặp ảnh, không chỉ so dữ liệu. Mỗi chỗ khác phải được sửa trong tài liệu hoặc ghi vào `ui-gaps.md` của bài.
4. Kiểm độc lập đáp án từng câu với phụ lục đáp án; bài không có đáp án gốc khớp danh sách của Macro Audit. Không có `mediaAssetId` treo.
5. **Ảnh người:** ảnh đặt cạnh câu chữ nói về người có tên hoặc giới tính phải khớp hình gốc (giới tính, độ tuổi, vai).
6. `art-check` và duyệt contact sheet sáng/tối cho ảnh mới. Quyền phát hành theo B3-C6.
7. Audio, kiểm ngoài app vì track chưa gắn (RPC gắn chỉ nhận media đã công khai): track của chương khớp `track-map.json`. Cue có đủ `startMs` và `endMs`: verifier kiểm `endMs <= dur_ms` và cắt đoạn bằng `ffmpeg -ss/-to` trên MP3 cục bộ để nghe kiểm. Cue phát cả track (không có mốc, `content-schema.md`): nghe kiểm toàn file. Qua 5A thì công khai và gắn track của đúng chương đó (`VOL3-11`); nghe trong app và kiểm đường đọc thay thế khi thiếu mạng làm ở 5B.

**Luật thêm cho 5A từ các lô `VOL3-07..09`** (sổ lỗi `2026-12-17-ebook-book3-pilot-false-kit-limit-emphasis`, `…-reviewer-misread-print-spelling`, `…-art-age-and-action-mismatch`, `…-checkers-false-results`):

- Mục `ui-gaps.md` nói kit không vẽ hoặc không hỗ trợ một thứ phải dẫn file và hàm của renderer; review 5A kiểm khẳng định đó với code của kit.
- Phát hiện về chữ in (chính tả, dấu câu, lỗi in) được người số hoá đối chiếu lại trang quét phóng to trước khi đổi dữ liệu; mục lỗi in mới phải được phiên review thứ hai xác nhận trước khi bài qua 5A.
- Ảnh sinh lại qua lại bước 5 (ảnh người) và bước 6 như ảnh mới. Với mọi ảnh mới hoặc sinh lại, hai phiên review so với trang quét: tuổi và dân tộc của người, hành động, tràn khung, không chữ; alt, bản dịch và reuse-log tả ảnh đã sinh, không tả prompt.
- Khi kit thêm hoặc đổi một dạng khối, bộ fixture của verifier Tập 3 có thêm một ca hợp lệ và một ca lỗi cho dạng đó trước khi dữ liệu dùng nó.

**Cổng 5B, xuất bản trên DB thử nghiệm** (project Supabase hiện tại):

8. Xuất bản qua `fc_ebooks_publish_chapter_revision` (`candidate_hash`, idempotency key, `minTemplateVersion` đúng trường đã dùng).
9. Kiểm live trên chương Tập 3 bằng script Playwright đăng nhập tài khoản test (như bước kiểm live của Tập 2): ảnh HTTP 200, track phát được và đúng biên cue, đường đọc thay thế khi thiếu mạng, tràn ngang 0 px ở 360/1440, 0 lỗi trang, chấm thử một bài mỗi loại. Script kiểm live thoát lỗi khi một bước không đạt, kể cả bước đặt lại tiến độ; báo cáo 5B liệt kê từng ý của bước này kèm bằng chứng, ý chưa chạy ghi "chưa chạy". `verify:site` của route đọc ebook chỉ là kiểm hồi quy, vì mẫu của route đó là chương seed Tập 1 (`route-samples.yaml`), không phải Tập 3.

**Luật thêm cho 5B từ các lô `VOL3-07..09`** (sổ lỗi `2026-12-17-ebook-book3-deploy-asset-list-and-slot-cache`, `…-audio-step-failure-masked-by-pipe`, `…-checkers-false-results`):

- Script deploy nhớ ảnh đã tải theo hash nội dung, không theo tên slot, và gom mã ảnh ở mọi chỗ guard của server đọc (`assetId`, `avatarAssetId`, `modelAssetId`, phần tử của `assetIds`).
- Chuỗi lệnh cổng (deploy, audio, kiểm live, kiểm tương tác) chạy với `set -o pipefail` khi dùng ống để rút gọn output, và `export` biến môi trường (`EBOOK_REPO`, `FFPROBE`) cho cả chuỗi.
- Báo cáo chấm thử ghi loại bài nào được chấm, loại nào `absent` vì chương không có; `skipped` (có loại bài đó nhưng không có câu chấm được) là hỏng.

**Luật cho số liệu gửi chủ dự án** (sổ lỗi `2026-12-17-ebook-book3-owner-report-count-from-notes`): mọi số trong báo cáo hay câu hỏi gửi chủ dự án được đếm bằng script trên `unit-NN.document.json` hay DB, kèm lệnh hoặc báo cáo nguồn. Số đếm từ ghi chú `ui-gaps.md` chỉ dùng khi nói rõ đó là số mục trong ghi chú.

**Cổng 5C, phát hành cho người học thật:** chỉ sau khi 5A và 5B đạt cho cả tập, khi có DB production, chủ dự án chốt riêng (B3-C6).

---

## 5. Khối lượng (số đếm của Macro Audit, 2026-12-17)

Số đếm thật từ `WBS-EBK-VOL3-01` (`thth-trung-cap-3-macro-audit.md`), thay cho ước lượng theo Tập 2 (300 trang, 1.465 khối, 395 bài tập, 141 track).

| Chỉ số | Tập 3 | Nguồn |
|---|---|---|
| Trang nội dung | 270 (15 × 18; Bài 05 lệch mẫu nhưng vẫn 18 trang) + phụ lục 51 trang (nghe 13, đáp án 13, văn hoá 8, từ mới 12; trang chia phần, trang trắng và bìa sau 5: tr.287, 301, 315, 336, 337) | Đếm |
| Bài tập đánh số | **386** (말하기 75, 듣기 96, 읽기 87, 쓰기 83, 문화 45) | Đếm |
| Mục chấm tự động | ~190–210 bài có mục chấm; số mục chính xác do từng chương đếm | Ước lượng theo dạng bài |
| Bài dịch Việt → Hàn | 15 khối, 30 mục | Đếm |
| Bài hỗn hợp D9 (`exercise-set`) | khoảng 40 khối: 21 track nghe ở 12 bài, khoảng 18 câu đọc, 1 câu nói (tr.129); OX + chọn cùng kind (8 track) không cần bộ | Đếm |
| Khối | ~1.300–1.450 (khoảng 85–95 khối mỗi chương) | Ước lượng |
| Track audio | **66**, khớp 66/66 với nhãn TRACK trong sách (4–5 mỗi bài), 77,26 phút | Đếm, ffprobe |
| Slot ảnh | ~410 lượt; ~140 tái dùng Tập 1–2, **~270 slot mới** (gồm 15 ảnh mở bài; chưa tính bìa và Cast Table) | Ước lượng theo trang |
| Biến thể `artifact-card` mới cho kit | 12 | Đếm |

Số thực tế sau khi số hoá 15 bài (verifier chương, 2026-12-17, 15/15 bài 0 lỗi 0 cảnh báo): 270 trang; 1.187 khối; 415 khối bài tập (khác 386 bài in vì một bài in có thể tách thành nhiều khối hoặc gom vào một `exercise-set`); 590 mục chấm tự động; 66/66 track; 221 lượt slot ảnh theo bài (26 slot Tập 1, 5 slot Tập 2, 190 slot Tập 3); 482 mục 기본 어휘; 460 mục 새 단어.

---

## 6. Ràng buộc

- EB8: không đưa ảnh scan, văn bản, lời thoại, đáp án hay bản dịch của sách vào git. Fixture trong repo là nội dung tự viết.
- `AGENTS.md`: không comment trong `apps/web/src`, chuỗi qua `useT()`, đăng ký màn trước khi viết màn, e2e đang tắt. Chỉ phiên Lead merge vào `main`, khi chủ dự án đồng ý trong phiên hoặc một phiên Reviewer ĐẠT; phiên khác chỉ tạo PR.
- Mở rộng schema chỉ thêm trường tuỳ chọn, không đổi nghĩa trường cũ; chương dùng trường mới phải có cổng `minTemplateVersion`.

---

## 7. Báo cáo đóng Tập 3 (`VOL3-12`, 2026-12-17)

15/15 chương xuất bản và hiện trên DB thử nghiệm, sách `korean-general-book-3` ở trạng thái `published`. Cổng 5C (người học thật) chưa mở: chờ DB production và chủ dự án chốt (B3-C6).

### 7.1 Quyết định của chủ dự án về lỗi in và đáp án (2026-12-17)

Chủ dự án chốt trong phiên điều phối: "새 단어, đáp án chấm theo sách phải giữ như sách, còn lại thì fix theo đề xuất". Với đáp án, chủ dự án chọn "Bỏ hết, đúng chữ in"; với chính tả tiếng Hàn, chọn "Sửa cả c". Luật số hoá ghi thành rule 13 ở mục 8 của `DIGITIZATION_SPEC_BOOK3.md` (ngoài git). Số danh sách đáp án đếm bằng script trên 15 file `unit-NN.document.json` và trên các revision đã xuất bản trước quyết định; số chỗ sửa lấy từ ba báo cáo `scratch/ebook-book3/rule13-report-*.md`, liệt kê từng ô hay từng chuỗi trước và sau.

| # | Mục | Quyết định | Đã làm |
|---|---|---|---|
| 1 | Từ và nghĩa tiếng Việt trong hộp 새 단어, gồm các nghĩa nghi in sai (ví dụ nghĩa của một mục Bài 01) | Giữ như bản in | Không đổi; `ui-gaps.md` ghi "kept, rule 13" |
| 2 | Đáp án chấm | Chỉ nhận đúng chữ in của đáp án sách, kể cả chỗ đáp án in sai; khi chính đáp án in nhiều dạng (gạch chéo, ngoặc) thì nhận từng dạng in | Dò 213 danh sách `acceptedAnswers` với ảnh trang đáp án. Trước quyết định, 128 danh sách có hơn một dạng (đếm trên các revision đã xuất bản trước đó); 127 danh sách được cắt về dạng in, bỏ đuôi -해요 cạnh -습니다, dạng khác dấu cách và cách nói khác. Còn 2 danh sách hai dạng, cả hai do đáp án tự in hai dạng: một danh sách của Bài 04 (đã cắt, còn hai dạng in) và một của Bài 13 (không đổi). `sampleAnswer` và mọi chữ lấy từ đáp án giữ như in. Chữ trong bài mà một đáp án chép lại (dòng lời thoại, ô bảng) cũng giữ như in để khớp đáp án |
| 3 | Chính tả, giãn cách và dấu câu tiếng Hàn trong bài | Sửa khi dạng đúng rõ ràng theo 표준국어대사전 | 130 chỗ chính tả và giãn cách, 15 chỗ dấu câu. Giữ như in và liệt kê trong `ui-gaps.md`: chỗ giãn cách tuỳ nghĩa mà ngữ cảnh chưa rõ, từ ghép không chắc là mục từ, tên riêng, nhãn của trang web hay ứng dụng trong bài |
| 4 | Sai nội dung (Bài 06) | Sửa theo đề xuất | Số dư sổ thu chi tính lại cho đúng phép cộng, năm trên một biên lai sửa cho khớp ba biên lai còn lại, câu trả lời trong 〈보기〉 đổi từ phủ định sang khẳng định cho khớp câu đi sau |
| 5 | Chữ tiếng Việt in sẵn (phụ lục văn hoá, giải thích ngữ pháp, mục tiêu bài) | Giữ như bản in | Không đổi |
| 6 | Tên địa danh tiếng Việt ở Bài 10 (3 đề) | Giữ cách hiện tại | Không đổi |

Hệ quả có chủ ý của mục 2: người học viết dạng khác đáp án in (đuôi -해요 thay -습니다, khác dấu cách) bị chấm sai; vài ô có đáp án in khác chữ trong bảng hay bài đọc cùng trang (Bài 11, Bài 14), nên chép từ bảng cũng bị chấm sai.

Mỗi lô 5 bài qua review đối kháng của hai phiên soát, 4 vòng (Bài 06–10 thêm vòng 5 cho một chỗ sửa), tới khi không còn lỗi trên mức NIT; cả 15 bài được đọc lại toàn bộ chuỗi tiếng Hàn theo cùng một chuẩn giãn cách. Sau đó 15 chương xuất bản lại trên DB thử nghiệm và qua kiểm live và kiểm tương tác (cổng 5B). Revision đang xuất bản, thay revision ghi ở các hàng `VOL3-06..09`: Bài 01 `77a91106`, 02 `9767b92e`, 03 `8f0273fc`, 04 `d074580a`, 05 `c97864b8`, 06 `640aa7bd`, 07 `70dbb959`, 08 `16fe3733`, 09 `65f1503d`, 10 `987dd9ae`, 11 `edf36010`, 12 `cd0f8ba3`, 13 `7460f2bf`, 14 `abfeb907`, 15 `dd4e04cf`. Cả 15 chương ở trạng thái `published`, hiện với người học, 66/66 track vẫn gắn (truy vấn `ebook_chapters` và `ebook_audio_tracks` trên DB thử nghiệm). Kiểm live 15/15 chương qua. Kiểm tương tác lượt đầu qua 14/15: ở chương 14, script chỉ chờ track 59 phát 10 giây trong khi track còn đang tải. Lần chạy lại thứ nhất (trước khi sửa script) đã qua. Sau đó script được sửa để chờ tới 30 giây, và lần chạy lại thứ hai cũng qua. Log ở `scratch/ebook-book3/gate/r13/`.

Các mục còn mở của Pilot (`VOL3-06`): nghĩa tiếng Việt nghi in sai ở hộp 새 단어 nay giữ như bản in theo mục 1 ở trên; tiêu đề cột tự đặt thuộc nhóm "tiêu đề bảng bắt buộc" ở 7.2; câu ngữ cảnh tr.21 vẫn chưa hiện bản dịch: chữ gợi ý của câu có bản dịch qua `itemPrompt:`, nhưng chính dòng A (dòng ngữ cảnh của bài điền) không có, thuộc nhóm "dòng ngữ cảnh" ở 7.2.

### 7.2 Chỗ kit chưa dựng đúng bản in (gộp từ `ui-gaps.md` của 15 bài)

440 mục đánh số trong phần chính của `ui-gaps.md` trên 15 bài (479 mục đánh số trừ 39 mục ở các phần riêng như danh sách lỗi in; ngoài git, `scratch/ebook-book3/unit-NN/ui-gaps.md`). Số mục dưới đây đếm theo từ khoá nên là xấp xỉ. Cột "Hướng" là đề xuất, chưa phải quyết định: chủ dự án chốt từng loại trước khi mở WP sửa kit hay schema; chưa có WP nào cho các loại này.

| Loại | Mục / bài | Hướng |
|---|---|---|
| Tiêu đề bảng bắt buộc, ô góc và cột người học phải tự đặt chữ | 31 / 14 | Sửa schema: cho phép tiêu đề trống |
| Nhãn mặc định 〈Mẫu〉 ở hộp ví dụ, sách không in | 17 / 15 | Sửa kit: tắt được nhãn |
| Mẫu ngữ pháp bắt buộc nên phải tự đặt chip mẫu | 15 / 15 | Sửa schema: `pattern` tuỳ chọn |
| Số "(1)" thừa ở bài một câu | 14 / 12 | Sửa kit: không đánh số khi chỉ có một câu |
| Ô nhập ở bài nói | 13 / 13 | Sửa kit: biến thể bài nói không có ô nhập |
| Tư liệu (thẻ, bài đọc, ảnh) đứng trước đề, sách in đề trước | 13 / 12 | Ghi nhận, hoặc sửa kit cho đề đứng trên tư liệu |
| Bản dịch kit không hiện (`block:` của hộp ví dụ, hộp ngữ pháp, thẻ artifact) | 13 / 7 | Ghi nhận |
| Dòng ngữ cảnh của bài điền (dòng A, 〈보기〉) không hiện bản dịch: kit chỉ đọc `itemPrompt:`, không đọc `item:` cho dòng ngữ cảnh | khoảng 10 bài dùng dòng ngữ cảnh; 6 bài ghi rõ thiếu bản dịch (Bài 01 mục 15, Bài 14 mục 8…) | Sửa kit: hiện `item:` cho dòng ngữ cảnh |
| Không hiện số bài tập 1/2/3 | 12 / 12 | Sửa kit: trường số bài cho khối đề |
| Đề nhóm, đề phần, đề khối vẽ chữ trơn (mất gạch chân, chữ đậm) | 12 / 11 | Sửa kit: dùng `renderInlineEmphasis` cho các đề này |
| Đề nhóm bắt buộc nên phải tự đặt chữ | 7 / 6 | Sửa schema: nhóm không đề |
| Danh sách ô chọn thành bài viết (không tick được) | 6 / 6 | Ghi nhận (giai đoạn sau, cùng G7) |
| Ảnh vẽ khác bản in hoặc thay cho tư liệu không vẽ được chữ | 18 / 9 | Ghi nhận |
| Các chỗ riêng lẻ còn lại (thứ tự trường của thẻ, nhãn A/B, nhãn 학습목표…) | phần còn lại | Ghi nhận, xem `ui-gaps.md` của bài |

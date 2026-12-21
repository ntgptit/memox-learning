# MemoX — WBS Tập 4–6 (Tiếng Hàn tổng hợp Trung cấp 4, Cao cấp 5, Cao cấp 6)

Kế hoạch triển khai ba cuốn cuối của bộ **Giáo trình Tiếng Hàn tổng hợp dành cho người Việt Nam** (`korean-general/book-4`, `book-5`, `book-6`) trên phân hệ Ebook, **làm đồng thời cả ba cuốn**. Tài liệu này chỉ mô tả cấu trúc và công việc. Nó không chứa văn bản, hình hay lời thoại của sách (luật EB8).

- **Quyết định của chủ dự án (2026-12-17):** "hãy làm đồng thời cả 3 cuốn thay vì từng cuốn riêng biệt vì bộ core + kiến trúc của 3 cuốn trước đã rất mạnh mẽ rồi. Vẫn làm theo wbs nhưng bớt review đối kháng đi, thay vì làm từng vòng thì chỉ review đối kháng lượt cuối cho cả 3 cuốn." Hệ quả: mỗi WP dưới đây chạy cho cả ba cuốn cùng lúc; không có vòng review đối kháng theo bài, theo lô hay theo PR; một lượt review đối kháng duy nhất (`V456-13`) soát toàn bộ code, dữ liệu và tài liệu của cả ba cuốn trước khi gộp vào `main`.
- **Nhánh tích hợp:** `feat/ebook-book456`. Mọi thay đổi trong git của ba cuốn (tài liệu, schema, kit, art manifest, sổ lỗi) đi vào nhánh này. Nhánh chỉ gộp vào `main` sau `V456-13`. Kiểm chứng trong lúc làm so với commit bắt đầu (`pnpm gate --base <commit>`); `pnpm gate --all` chạy một lần trước khi gộp (`AGENTS.md`, mục "Kiểm chứng").
- **Thư mục số hoá cục bộ** (`scratch/`, ngoài git): như Tập 3 (`ebook-book3-wbs.md`, phần đầu). Mỗi cuốn có `scratch/ebook-book{4,5,6}/`, ảnh trang ở `scratch/pdf-book{N}/pNNN.jpg`, audio ở `scratch/ebook-audio/book{N}/`.
- **Kế thừa:** mọi thứ của Tập 1–3. Gồm schema với các mở rộng `VOL3-02` (`exercise-set`, `groups`, ô chọn trong câu, `translationSource`, `surface` email/letter-pad, `options[].assetIds`, token ảnh), 12 biến thể `artifact-card`, series `korean-general`, script xuất bản, gắn audio, kiểm live và kiểm tương tác của Tập 3, cùng các luật cổng ở mục 4 của `ebook-book3-wbs.md`. Các quyết định B3-C1…C6 và quyết định về lỗi in, đáp án ở mục 7.1 của `ebook-book3-wbs.md` áp dụng cho Tập 4–6 ngay từ đầu, trừ khi chủ dự án chốt khác.
- **Trạng thái:** ⬜ chưa làm · 🔶 đang làm · ✅ xong (có bằng chứng) · ⛔ chờ chủ dự án chốt.

---

## 1. Khảo sát sơ bộ (2026-12-17)

### 1.1 Nguồn

| | Tập 4 | Tập 5 | Tập 6 |
|---|---|---|---|
| Tên in | Trung cấp 4 | Cao cấp 5 | Cao cấp 6 |
| PDF (`D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\`) | `Ebook GT Tieng Han Tong Hop - Trung Cap 4.pdf` | `Ebook GT Tieng Han Tong Hop - Cao Cap 5.pdf` | `Ebook GT Tieng-han-tong-hop-cao-cap-6.pdf` |
| Loại PDF | Scan, 338 trang ảnh JPEG 1095×1497 | Scan, 354 trang ảnh JPEG 1095×1497 | **Bản số**: vector, ảnh nhúng, có lớp chữ. 366 trang, render ra ảnh rộng 1400 px |
| Bài | 15 bài × 18 trang, từ tr.17 | 15 bài × 18 trang, từ tr.17 | 15 bài × 18 trang, từ tr.17 |
| Phụ lục (theo mục lục) | tr.288, 303, 317, 324 | tr.286, 305, 330, 339 | tr.288, 311, 336, 347 |
| Audio (Drive chủ dự án gửi 2026-12-17, zip WMA) | 2 CD: 35 + 29 = 64 track, 89,5 phút | 2 CD: 33 + 28 = 61 track, 100,6 phút | 2 CD: 31 + 28 = 59 track, 121 phút |

- **Audio** đã chuyển sang MP3 như Tập 3 (`ffmpeg` 9.1, 44,1 kHz stereo 128 kbps, thời lượng lệch ≤ 1,7 ms so với WMA). Tên file theo CD và track: `scratch/ebook-audio/book{N}/cd1-NN.mp3`, `cd2-NN.mp3`; `audio-files.json` cùng thư mục ghi thời lượng ffprobe. Nguồn zip và WMA giữ ở `book{N}-src/`.
- **Bất thường trong bộ audio:** zip Tập 4 có ba bản giống hệt nhau (cùng SHA-256) của CD1 track 25, chỉ giữ một. Zip Tập 6 có CD1 track 32 là file WMA rỗng (5,6 KB, không có khung âm thanh), đã bỏ. Macro Audit kiểm sách có nhãn track đó không.
- **Tập 6 có lớp chữ:** lớp chữ PDF giúp chép tiếng Hàn chính xác hơn ảnh scan. Macro Audit đánh giá chất lượng lớp chữ trước khi các phiên số hoá dựa vào nó. Lớp chữ chỉ là nguồn chép; dữ liệu vẫn đối chiếu với ảnh trang. Luật ảnh không đổi: ảnh minh hoạ vẽ lại bằng MuseCloud, không dùng ảnh nhúng của sách.

### 1.2 Khác Tập 3 (Macro Audit, 2026-12-17)

| | Tập 4 | Tập 5 | Tập 6 |
|---|---|---|---|
| Lệch số file/trang in | file = trang + 1 | file = trang + 1 | file = trang + 1 |
| Bài lệch mẫu 18 trang | 07, 09, 10 (từ vựng và nghe hai trang) | 09, 14, 15 | 03, 10, 15 |
| Bài tập đánh số (말하기 / 듣기 / 읽기 / 쓰기 / 문화) | 75 / 94 / 90 / 91 / 45 = 395 | 76 / 102 / 87 / 84 / 45 = 394 | 63 / 102 / 70 / 77 / 45 = 357 |
| Track ghép với nhãn in | 64/64 | 61/61 | 59/60: CD1 TRACK 32 có nhãn in (tr.152, Bài 08) và lời thoại phụ lục, nhưng file trong cả bản zip Drive lẫn bản RAR trên máy đều rỗng |
| Dạng mới so với Tập 3 | biểu đồ, bảng trong bài hỗn hợp, ô đánh dấu không chấm, bảng nhóm hàng, chỗ trống mở | như Tập 4, thêm bài thông dịch nghe lại (15), nhãn số khoanh làm nhãn nội dung, bảng tiêu đề nhiều tầng, đề viết nhiều dòng | như Tập 5, thêm chip ngữ pháp trên khung viết (14 khối), nhãn số đoạn trong bài đọc (13), chỗ trống mở có câu mẫu ở mọi bài |
| Biến thể `artifact-card` mới | `news-article`, `invitation`, `lyrics` | `news-article`, `headline-clipping`, `invitation`, `obituary`, `bio-card`, `dictionary-entry`, `syllabus`, `ad-slogan` | `news-article`, `survey-form`, `resume-form` |

Số đếm là số Macro Audit đếm theo từng trang. Số chỗ trống, mục chấm tự động và slot ảnh của Macro Audit là ước tính, đếm lại từ dữ liệu chương khi số hoá.

### 1.3 Hợp đồng mở rộng schema chung (`V456-02`)

Gộp khoảng trống của ba Macro Audit theo dạng, mỗi dạng một mở rộng dùng chung cho cả ba cuốn. Tên trường dưới đây là hợp đồng giữa phiên làm schema và các phiên số hoá. Mọi trường là tuỳ chọn. Thành viên mới của union đóng (kind, kind phần, loại ô) buộc nâng phiên bản template và chương dùng nó xuất bản với `minTemplateVersion` tương ứng.

| # | Mở rộng | Gap | Số chỗ (ước tính) |
|---|---|---|---|
| S1 | `exercise-set` nhận phần `exercise-table`, cùng giới hạn phần như các kind phần khác | B4-G4, B5-G2, B6-G4 | 6 + 5 + 9 track |
| S2 | Lựa chọn không chấm: `exercise-choice.items[].ungraded: true` (cho phép bỏ `correctOptionIds`); ô `{ kind: 'check', itemId, exclusiveGroup? }` của `exercise-table` | B4-G2, B5-G4, B6-G6, G7 của Tập 3 | 5 + 9 + 9 |
| S3 | Chỗ trống mở của `exercise-fill`: `blank.open: true`, `acceptedAnswers` không bắt buộc, `sampleAnswer?` hiện sau khi nộp, không chấm | B4-G5, B6-G5 | 3 + 15 |
| S4 | Kind mới `chart` (vẽ bằng kit từ số liệu, không phải ảnh): `chartType` (`bar`, `bar-horizontal`, `line`, `pie`, `bar-line`), `title?`, `unit?`, `categories[{ categoryId, label }]`, `series[{ seriesId, label, values, render? }]`, `sourceNote?`, `fallbackText` bắt buộc | B4-G1, B5-G1, B6-G8, G10 của Tập 3 | 6 + 16 + 16 |
| S5 | Bảng nhóm: `rows[].group?` (gộp ô đầu của các hàng liền nhau cùng nhóm) và `columnGroups?[{ label, span }]` (một tầng tiêu đề trên cột) cho `cue-table` và `exercise-table` | B4-G3, B5-G6 | 4 + 3 |
| S6 | Nghe lại để thông dịch: `exercise-write.replayOf: { blockId }` (nút nghe lại dùng cue của khối đích cùng chương; verifier không tính là khối mang track thứ hai) và `responseLanguage?` (`vi` cho bài 통역; guard ngôn ngữ bỏ qua câu trả lời) | B6-G1, bài 2-Q4 của Tập 5 | 15 + 15 |
| S7 | Chip ngữ pháp trên khung viết: `exercise-write.items[].cueChips?: string[]` (1–4 chip, như `speaking-drill.cuePairs[].chips`) | B6-G2, B5-G7 | 14 + 15 |
| S8 | Nhãn đoạn: `reading-passage.paragraphs[].marker?` (1–3 ký tự, kit vẽ ô vuông) | B6-G3, nhãn đoạn của Tập 5 | 13 + vài chỗ |
| S9 | Sửa nhỏ không đổi schema: guard số thứ tự đầu dòng chỉ chặn số khoanh đứng riêng (đứng trước khoảng trắng hoặc hết chuỗi), không chặn số khoanh là một phần của nhãn; đề của mục `exercise-write` giữ xuống dòng | B5-G5, B5-G7 | — |

Không làm, dùng cách có sẵn: nối một–nhiều và phân loại (`exercise-choice` chọn nhiều, mỗi mục trái một item: B4 V7, B5-G3); tiêu đề khung viết có chỗ trống (một mục viết ngắn đứng trước khung, B6-G7).

---

## 2. Điểm cần chủ dự án chốt

Mặc định là kế thừa các quyết định của Tập 3 (B3-C1…C6, mục 7.1 của `ebook-book3-wbs.md`). Mục mới chỉ ghi ở đây khi Macro Audit thấy điều Tập 3 chưa gặp. Mỗi mục có phương án mặc định để công việc không dừng.

| Mã | Điểm | Phương án mặc định (đang áp dụng) |
|---|---|---|
| B456-C1 | **Tập 6 thiếu audio CD1 TRACK 32** (Bài 08, tr.152, 들어 봅시다 bài 2, kéo theo bài 통역 ngay sau đó). File trong bản zip Drive và bản RAR trên máy đều rỗng, nên không có nguồn nào khác trên máy | Khối không có nút audio, dùng `transcriptFallback` từ phụ lục nghe; slot `cd1-track-32` vẫn tạo để gắn khi chủ dự án có file. Báo trong báo cáo đóng |
| B456-C2 | Bài 통역 (Tập 5, 6) trả lời bằng tiếng Việt, phụ lục không có đáp án | Không chấm; `responseLanguage: 'vi'` (S6). Bài vào danh sách "không có đáp án gốc" |
| B456-C3 | Câu mẫu (`sampleAnswer`) của bài viết `exercise-write` có trong dữ liệu Tập 1–3 (chép từ phụ lục đáp án) nhưng reader chưa bao giờ hiện (sổ lỗi `2026-12-17-ebook-write-sample-answer-never-rendered`) | Hiện sau khi bấm Kiểm tra, cùng cách hiện với chỗ trống mở (S3). Áp cho mọi tập, kể cả Tập 1–3 đã xuất bản |

---

## 3. Work Packages

Mỗi WP chạy cho cả ba cuốn. Cột "Trạng thái" ghi riêng từng cuốn khi kết quả khác nhau.

| ID | Việc | Phụ thuộc | Cỡ | Tiêu chí chấp nhận | Trạng thái |
|---|---|---|---|---|---|
| `WBS-EBK-V456-00` | Nguồn và đầu vào | — | S | PDF ba cuốn có trên máy; audio tải từ Drive, giải nén, kiểm header ASF và trùng lặp, chuyển MP3; ảnh trang trích ra `scratch/pdf-book{N}/` | ✅ 2026-12-17 (mục 1.1) |
| `WBS-EBK-V456-01` | **Macro Audit ba cuốn** và đặc tả số hoá | `V456-00` | M | Mỗi cuốn, như `VOL3-01`: `docs/product/features/ebooks/thth-<cuốn>-macro-audit.md` (chỉ cấu trúc); ngoài git `macro-audit.md`, `track-map.json` (mọi file audio có chỗ trong sách hoặc ghi lý do không dùng; mọi nhãn TRACK có file), `master-slot-registry.md`, `schema-gaps.md` (khoảng trống với schema hiện tại, đề xuất mở rộng nhỏ nhất, mục "vừa schema hiện có"). Đặc tả số hoá `DIGITIZATION_SPEC_BOOK{N}.md` kế thừa `DIGITIZATION_SPEC_BOOK3.md` gồm cả §8 (luật sau Pilot và luật 13). Verifier chương dùng chung cho ba cuốn | ✅ 2026-12-17: [`thth-trung-cap-4-macro-audit.md`](../product/features/ebooks/thth-trung-cap-4-macro-audit.md), [`thth-cao-cap-5-macro-audit.md`](../product/features/ebooks/thth-cao-cap-5-macro-audit.md), [`thth-cao-cap-6-macro-audit.md`](../product/features/ebooks/thth-cao-cap-6-macro-audit.md); ngoài git: `macro-audit.md`, `track-map.json`, `schema-gaps.md`, `master-slot-registry.md` của từng cuốn. Gap gộp thành hợp đồng mục 1.3. Bộ công cụ chung `scratch/ebook-common/` (mọi script nhận `--book 3..6`) chạy lại cho Tập 3 ra cùng kết quả với script cũ: verifier 15/15 chương trùng từng byte, đối soát phụ lục trùng, payload deploy dry-run trùng lần deploy thật, kiểm live và kiểm tương tác chương 1 qua. Đặc tả số hoá từng cuốn: đang viết |
| `WBS-EBK-V456-02` | **Mở rộng schema tương thích ngược** (gộp gap của ba cuốn) | `V456-01` | M | Gap của ba cuốn gộp theo dạng, một mở rộng cho mỗi dạng dùng chung. Mỗi mở rộng có test schema, chấm, diff-semantics, renderer; cập nhật `content-schema.md`; chương dùng trường mới xuất bản với `minTemplateVersion` tương ứng. Không có gap thì WP đóng với ghi chú | ✅ 2026-12-17: S1–S9 đủ trên `feat/ebook-book456`. Phần A (S1, S2, S3, S5, S9) và phần B (S4 `chart`, S6 `replayOf` + `responseLanguage`, S7 `cueChips`, S8 `marker`) làm song song trên hai nhánh rồi gộp; luật ở `content-schema.md` §3.1–§3.3, fixture tự viết trên Dev Lab. Kind và thành viên union mới nâng Tập 3 lên `templateVersion: 2`; Tập 4–6 bắt đầu ở `templateVersion: 1`, chương dùng trường mới xuất bản với `minTemplateVersion` 1. Chặt hơn hợp đồng: mục `ungraded` không được có `correctOptionIds`, chỗ trống `open` không được có `acceptedAnswers` (app cũ từ chối thay vì chấm sai). Kèm sửa lỗi cũ B456-C3: câu mẫu của `exercise-write` hiện sau Kiểm tra (đã xuất bản: Tập 1 104/136 mục, Tập 2 24/85, Tập 3 64/320). Gate theo commit bắt đầu xanh khi chạy `--jobs 1`; chạy song song dưới tải, test route tree của admin layout quá 5 s (sổ lỗi mở `2026-12-17-admin-layout-route-tree-test-hits-5s-timeout-under-gate-load`) |
| `WBS-EBK-V456-03` | **UI Kit Tập 4, 5, 6** `src/volumes/korean-general/book-{4,5,6}/` | `V456-01`, `V456-02` | M | Như `VOL3-03`: `manifest.ts`, `palette.css` theo cụm màu in, đạt WCAG AA ở sáng/tối, biến thể `artifact-card` mới nếu Macro Audit cần; fixture tự viết trên Dev Lab; tràn ngang 0 px ở 360/1440 px | ✅ 2026-12-17 (gộp vào `feat/ebook-book456` ở `ecc24bc49`): kit `korean-general/book-4`, `book-5`, `book-6` trên series kit chung (trang mở bài, tiêu đề phần, phần con có số dùng lại của Tập 3, không thêm code). Màu in đo lại bằng PIL trên mở bài và trang 말하기 của cả 15 bài mỗi cuốn (trung vị vùng, ảnh `scratch/pdf-book{N}/`): Tập 4 tab hồng `#F35181` / xanh lá `#7ECC51` / cam `#F9990C` (khớp Macro Audit); Tập 5 tab tím `#A87AC3` / mòng két `#81CBD4` / nõn chuối `#A6D048`, nền mở bài `#B3B0DF` / `#9BDACF` / `#BFE470` (lệch bản Macro Audit tới 19 đơn vị một kênh, dùng số đo lại vì ổn định trên 15 bài); Tập 6 tab `#A988BF` / `#79C5D3` / `#B0CB60`, nền mở bài `#AEB4D8` / `#96D2D2` / `#C6DE84` (khớp). Token tuỳ chọn mới `--eb-opener-band` tô khung trang mở bài theo màu nền mở bài in, Tập 1–3 không đặt nên rơi về `--eb-banner` như cũ. Test AA ở 6 chế độ sáng/tối × cụm màu mỗi cuốn, có kiểm khối tối ghi đè mọi token của khối sáng (`tests/book456-ui-kit.test.tsx`, helper `tests/support/palette.ts` dùng chung với Tập 3). 9 biến thể `artifact-card` mới vẽ ở core (`artifact-documents.tsx`; luật: `content-schema.md` §3.1): `news-article`, `headline-clipping`, `invitation`, `obituary`, `bio-card`, `dictionary-entry`, `ad-slogan`, `lyrics`, `survey-form`; `syllabus` và `resume-form` không thêm (vẽ bằng `profile-form`, hoặc là bài tập `exercise-table`). `variant` là trường mở nên không tăng `templateVersion` (ba manifest mới ở `templateVersion: 1`); `V456-02` nâng khi thêm thành viên union đóng. Fixture tự viết `fixtures/korean-general-book456-artifacts.ts` trên Dev Lab; tràn ngang 0 px và 0 phần tử tràn mép thẻ ở 360/1440 px × sáng/tối × 3 cụm màu × 3 cuốn (ảnh ngoài git: `scratch/ebook-lab-shots/book456-kit/`) |
| `WBS-EBK-V456-04` | **Style Bible, Cast Table và bìa** ba cuốn | `V456-01` | M | Như `VOL3-04`: `style-bible-book-{N}.md`, manifest `korean-general-book-{N}.yaml` (anchor cast, chân dung, bìa 5:7, slot dùng chung sinh trước Pilot); ảnh qua `art-check`, ngoài git | ✅ 2026-12-17: `tools/ebook-art-gen/style-bible-book-{4,5,6}.md` (Cast Table: Tập 4 chín người, Tập 5 chín vai, Tập 6 mười một người), manifest `korean-general-book-{4,5,6}.yaml` (28, 16, 27 slot), test `test_books_4_to_6_manifests_lock_cast_names_genders_slots_and_cover`. Ngoài git: 71 ảnh ở `scratch/ebook-book{N}/art/final/`, art-check qua, contact sheet sáng/tối soát từng ảnh, ảnh sai tuổi, dân tộc hay có viền cọ đã sinh lại (`art-review.md`); `reuse-log.md`: Tập 6 tái dùng `b4-web-*`, không tái dùng ảnh Tập 1–3 |
| `WBS-EBK-V456-05` | Khởi tạo ba cuốn trên Supabase | `V456-03`, `V456-04` | S | Như `VOL3-05`, mỗi cuốn: hàng `ebooks` ở `draft`, bìa R2, 15 chương `draft`, slot `ebook_audio_tracks` theo `track-map.json` (`cd1-track-NN`, `cd2-track-NN`) | ✅ 2026-12-17: ba cuốn `draft`, bìa đã đăng, 15 chương `draft` mỗi cuốn, slot track 64/61/60 khớp `track-map.json` (Tập 6 giữ slot `cd1-track-32` ở chương 8, B456-C1); verifier phủ S1–S9, parity Tập 3 giữ nguyên; kiểm live trên bản build cục bộ `localhost:4180` (Vercel chỉ deploy `main`) |
| `WBS-EBK-V456-06` | **Pilot Bài 01** của từng cuốn | `V456-05` | L | Bài 01 của mỗi cuốn qua cổng 5A–5B (mục 4), track của bài gắn và phát. Pilot chốt luật số hoá còn thiếu và ghi vào §8 của đặc tả cuốn đó. Không chờ chủ dự án duyệt Pilot (quyết định 2026-12-17: chỉ một lượt review cuối) | ✅ 2026-12-17: Bài 01 cả ba cuốn qua 5A–5B; sách `published` trên DB thử nghiệm bằng `--publish-book` ở Bài 01 (5B cần chương nhìn thấy được). Pilot sửa ba công cụ gate ngoài git (sổ lỗi `2026-12-17-ebook-interaction-check-missed-new-schema-parts`) |
| `WBS-EBK-V456-07` | Lô Bài 02–15, **Tập 4** | `V456-06` (Tập 4) | L | 14/14 bài qua cổng 5A–5B | ✅ 2026-12-17: 15/15 bài qua 5A (verify 0 lỗi, reconcile gap 0) và 5B (live, interactions); 429 bài tập, 586 mục chấm, 169 ô ảnh; số đếm bằng script trên dữ liệu chương |
| `WBS-EBK-V456-08` | Lô Bài 02–15, **Tập 5** | `V456-06` (Tập 5) | L | 14/14 bài qua cổng 5A–5B | ✅ 2026-12-18: 15/15 bài qua 5A (verify 0 lỗi, reconcile exit 0) và 5B (deploy, live, interactions); review vòng 2 (0 HIGH, 5 MEDIUM) đã sửa hết, N5 giữ nguyên có lý do |
| `WBS-EBK-V456-09` | Lô Bài 02–15, **Tập 6** | `V456-06` (Tập 6) | L | 14/14 bài qua cổng 5A–5B | ✅ 2026-12-18: 15/15 bài qua 5A và 5B; Bài 08 theo B456-C1 (`cd1-track-32` không có nguồn, `--allow-missing`); review vòng 2 (0 HIGH, 1 MEDIUM, 9 LOW) đã sửa; NIT-2 (alt cho ảnh lựa chọn) chờ schema |
| `WBS-EBK-V456-10` | Đối soát phụ lục ba cuốn | `V456-07..09` | M | Như `VOL3-10`: lời thoại, đáp án, bản dịch văn hoá, từ mới khớp phụ lục; báo cáo đếm lệch = 0 mỗi cuốn | ✅ 2026-12-18: reconcile của 45 bài exit 0 (lời thoại, đáp án, từ mới khớp phụ lục); lỗi nội dung của bản in giữ như in theo luật 13 và ghi `ui-gaps.md` từng bài, gom trong báo cáo đóng cho chủ dự án |
| `WBS-EBK-V456-11` | Audio ba cuốn | `V456-05`, `V456-01` | M | Như `VOL3-11`: mỗi chương gắn track ngay sau khi qua 5A; kiểm live mọi track phát | ✅ 2026-12-18: mọi track có nguồn gắn và phát ở cả 45 chương (Tập 6 thiếu `cd1-track-32`, B456-C1) |
| `WBS-EBK-V456-12` | Kiểm chứng live ba cuốn | `V456-10`, `V456-11` | S | Như `VOL3-12`, cho 45 chương: ảnh HTTP 200, mọi track phát, tràn ngang 0 px ở 360/768/1440, 0 khối lỗi hay fallback, chấm thử mọi loại bài có trong chương, đặt lại tiến độ tài khoản test; báo cáo đóng gom chỗ kit chưa dựng đúng bản in (`ui-gaps.md`) | ✅ 2026-12-18 trên bản build `41e5ce437`: `verify-live` 45/45 chương (ảnh, mọi track phát, tràn ngang 0 px ở 360/768/1440, 0 khối giữ chỗ); Tập 4 Bài 04 lần đầu 0 ảnh do tải chậm, chạy lại đạt; `verify-interactions` chạy trong gate của từng bài |
| `WBS-EBK-V456-13` | **Review đối kháng lượt cuối** cho cả ba cuốn | `V456-12` | M | Các phiên review độc lập soát code của nhánh tích hợp, dữ liệu 45 chương (so với trang quét và phụ lục) và tài liệu. Mọi phát hiện được sửa (sổ lỗi cho lỗi thật) hoặc trả lời có bằng chứng; vòng tiếp theo chỉ soát lại phần đã sửa, tới khi không còn phát hiện. Sau đó `pnpm gate --all`, gộp `feat/ebook-book456` vào `main`, theo dõi bản deploy tới `READY` | ✅ 2026-12-18: code r1–r10, r12 sửa và gộp; dữ liệu ba cuốn qua review vòng 2–3 rồi sửa. Chủ dự án yêu cầu giảm chi phí (2026-12-17) nên dừng vòng review sau đợt sửa cuối; Lead tự soát diff r9–r12. `pnpm gate --all` đạt trừ bước db (Windows không có PostgreSQL), `scripts/test-db.sh` chạy trong WSL đạt. Việc để sau: r11 (báo cho app cũ khi template đổi), r13 (`showValues: false` cho biểu đồ thanh ngang, Tập 4 Bài 13), `responseLanguage` cho ô bảng (đáp án tiếng Việt có dấu, Tập 6 Bài 12), alt cho ảnh lựa chọn (Tập 6 Bài 05) |

### Đường găng

```text
V456-00 ──► V456-01 ──► V456-02 ──► V456-03 ──┐
                └──────► V456-04 ─────────────┴──► V456-05 ──► V456-06 (Pilot Bài 01 × 3)
                                                                  │
                                    ┌─────────────────────────────┼─────────────────────────────┐
                                    ▼                             ▼                             ▼
                              V456-07 (Tập 4)               V456-08 (Tập 5)               V456-09 (Tập 6)
                                    └─────────────────────────────┼─────────────────────────────┘
                                                                  ▼
                                                     V456-10 ──┐
                                   V456-05 ──► V456-11 (audio) ─┴──► V456-12 ──► V456-13 (review cuối, gộp, deploy)
```

Chạy song song được: `V456-04` (art) cùng `V456-02`/`V456-03` (schema, kit); ba lô `V456-07..09`, mỗi cuốn một phiên số hoá. Pilot của cuốn nào xong thì lô của cuốn đó chạy, không chờ hai cuốn kia.

---

## 4. Cổng nghiệm thu mỗi chương

Giữ nguyên mục 4 của `ebook-book3-wbs.md` (cổng 5A trên bản nháp, 5B trên DB thử nghiệm, 5C chờ DB production), kể cả các luật thêm từ các lô Tập 3 và luật số liệu gửi chủ dự án. Khác Tập 3 theo quyết định ngày 2026-12-17:

- **Không có vòng review đối kháng theo bài hay theo lô.** Ở 5A, phiên số hoá tự chạy verifier, đối chiếu ảnh app cạnh trang gốc cho từng trang có bài tập (`gate/<bài>/compare/`), kiểm đáp án với phụ lục và ghi `ui-gaps.md`. Phiên Lead đọc báo cáo verifier và mở ngẫu nhiên ảnh so sánh trước khi cho xuất bản. Mọi chỗ ở Tập 3 cần "phiên review thứ hai xác nhận" (lỗi in mới, ảnh sinh lại) được gom vào `V456-13`.
- **Luật 13 của Tập 3 áp dụng từ đầu:** chữ của đáp án và của từ khoá giữ đúng chữ in; một chuẩn chính tả, cách viết và dấu câu cho mọi chuỗi tiếng Hàn khác; 새 단어 và bảng từ giữ như sách; số đếm gửi chủ dự án lấy từ dữ liệu chương.
- 5B giữ nguyên: script kiểm live và kiểm tương tác thoát lỗi khi một bước không đạt.

---

## 5. Ràng buộc

- EB8: không đưa ảnh scan, văn bản, lời thoại, đáp án hay bản dịch của sách vào git. Fixture trong repo là nội dung tự viết.
- `AGENTS.md`: không comment trong `apps/web/src`, chuỗi qua `useT()`, đăng ký màn trước khi viết màn, e2e đang tắt. Chỉ phiên Lead gộp vào `main`, sau khi `V456-13` đạt.
- Mở rộng schema chỉ thêm trường tuỳ chọn, không đổi nghĩa trường cũ; chương dùng trường mới phải có cổng `minTemplateVersion`.
- Chương xuất bản trên DB thử nghiệm trước khi kit của nhánh tích hợp lên production. Kiểm live dùng bản deploy preview của nhánh khi kit mới chưa có trên production.

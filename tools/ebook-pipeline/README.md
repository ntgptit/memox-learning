# `tools/ebook-pipeline/` — Bộ CLI số hóa, kiểm định và triển khai Ebook

Bộ công cụ dùng chung cho mọi tập sách trên MemoX (giáo trình nhiều tập lẫn sách luyện thi). Quy trình nghiệp vụ và luật chi tiết nằm ở [`docs/product/features/ebooks/digitization-rules.md`](../../docs/product/features/ebooks/digitization-rules.md) và [`docs/product/features/ebooks/production-pipeline.md`](../../docs/product/features/ebooks/production-pipeline.md).

> **Nguyên tắc EB8 (tách bản quyền tuyệt đối):** Thư mục này **chỉ chứa mã công cụ và fixture giả lập**. Toàn bộ tệp sách thật (`books.json`, trang quét PDF, ảnh art, file MP3, `track-map.json`, bản số hóa `unit-XX/*.json`, cache UUID R2, đầu ra chụp màn hình/lưới và thông tin đăng nhập `admin-test.env`) **bắt buộc đặt trong một thư mục ngoài git** (`EBOOK_WORKSPACE`). Mọi lệnh đều có guard từ chối ghi/đọc dữ liệu sách từ bên trong repo git.

---

## 1. Cấu trúc thư mục ngoài git (`EBOOK_WORKSPACE`)

Sao chép [`books.example.json`](books.example.json) ra `<EBOOK_WORKSPACE>/books.json` rồi điền cấu hình thật sau bước Macro Audit. File mẫu định nghĩa sẵn:
- **Book 1** (`legacy: true`): tập cũ chỉ dùng tham chiếu cache ảnh dùng chung.
- **Book 2** (`sample-textbook-2`, `chapterCount: 2`): mẫu giáo trình nhiều tập.
- **Book 3** (`sample-exam-prep`, `chapterCount: 2`): mẫu sách luyện thi (TOPIK).

*(Các lệnh minh họa bên dưới dùng đúng **Book 2** và **Book 3** trong `books.example.json`; khi thêm sách thật như Book 7, thay số `--book` và `--unit` tương ứng.)*

```text
<EBOOK_WORKSPACE>/
├── books.json                      # Danh mục sách thật (ngoài git)
├── admin-test.env                  # ADMIN_TEST_EMAIL=... / ADMIN_TEST_PASSWORD=... (ngoài git)
└── <book.workDir>/
    ├── scans/                      # Trang quét JPG (p001.jpg, ...)
    ├── audio/                      # File MP3 nguồn
    ├── art/                        # Ảnh WebP + *-manifest.yaml
    ├── track-map.json              # Bảng ánh xạ trackKey -> file MP3 + dur_ms + page(s)
    ├── vocab-index.json            # Chỉ mục từ vựng phụ lục (nếu là giáo trình có 새 단어)
    ├── book-N-r2-cache.json        # Cache hợp nhất slotKey -> { assetId, sha256, projectRef, published }
    ├── book-N-r2-assets.json       # Bản tương thích ngược slotKey -> R2 UUID
    ├── book-N-r2-asset-hashes.json # Bản tương thích ngược slotKey -> sha256 file WebP
    └── unit-01/
        ├── build/build.py          # Script sinh dữ liệu nguồn (UTF-8 no BOM)
        ├── unit-01.document.json
        ├── unit-01.vi.translations.json
        ├── unit-01.audio-tracks.json
        └── ui-gaps.md              # Bảng đối soát đáp án + ghi nhận lỗi in (Luật 13)
```

### Biến môi trường

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `EBOOK_WORKSPACE` | Thư mục chứa `EBOOK_BOOKS_JSON` | Thư mục gốc ngoài git chứa `books.json`, `admin-test.env` và thư mục từng cuốn sách |
| `EBOOK_BOOKS_JSON` | `$EBOOK_WORKSPACE/books.json` | Ghi đè đường dẫn tệp cấu hình sách |
| `EBOOK_ADMIN_ENV` | `$EBOOK_WORKSPACE/admin-test.env` | Ghi đè tệp thông tin tài khoản Admin/Test dùng riêng (tài khoản sạch, không dùng tài khoản người học thật) |
| `EBOOK_SUPABASE_ENV` | `$EBOOK_REPO/apps/web/.env.local` | Ghi đè tệp `.env` Supabase khi chạy Staging vs Production |
| `EBOOK_TARGET_PROJECT` | `books.json` `supabaseProjectRef` | **Bắt buộc cho lệnh ghi DB/R2**: khóa chặt project ref Supabase mục tiêu (chặn ghi nhầm Staging ↔ Production) |
| `EBOOK_ALLOWED_ORIGINS` | `defaults.allowedOrigins` | Danh sách origin HTTPS tin cậy bổ sung được phép gửi thông tin đăng nhập Playwright |
| `EBOOK_REPO` | Gốc repo `memox-learning` hiện tại | Worktree chứa `packages/ebook-templates` và `apps/web/node_modules` |
| `EBOOK_BASE_URL` | `books.json` → `https://memox-learning.vercel.app` | Base URL dùng cho kiểm định live (`--base-url` ưu tiên cao nhất) |
| `SERVE_PORT` | `4180` | Cổng local của `serve-branch.sh` |
| `FFPROBE` | `ffprobe` (trong `PATH`) | Đường dẫn nhị phân `ffprobe` đo thời lượng MP3 |
| `EBOOK_NO_CORS_BRIDGE` | *(tắt)* | Đặt `1` nếu muốn tắt cầu nối CORS Edge Function khi kiểm trên `localhost` |

---

## 2. Danh mục lệnh chính

### Cổng 5A — Kiểm định cục bộ (không đụng DB/R2)

```bash
# Kiểm định toàn diện một chương (--strict-warnings chặn cả cảnh báo; gate-chapter.sh bật cờ này mặc định)
EBOOK_WORKSPACE=/path/to/workspace \
  node --experimental-strip-types tools/ebook-pipeline/verify-chapter.ts --book 3 --unit unit-01 --strict-warnings

# Kiểm chặt Zod + migrator (replacedBlocks = []) + custom-block volume/payload
node tools/ebook-pipeline/strict-schema-guard.mjs /path/to/workspace/sample-exam-prep/unit-01/unit-01.document.json

# Đánh dấu lời giảng (Luật 14): in thống kê và đoạn cần người soát; thêm --write để ghi `explanation` vào document.json.
# Chạy lại cho cùng kết quả. Mã thoát 1 khi còn đoạn chưa quyết. Tệp dịch <unit>.<lang>.translations.json phải nằm cạnh.
node --experimental-strip-types tools/ebook-pipeline/mark-explanations.mjs --write /path/to/workspace/sample-grammar/unit-01/unit-01.document.json

# Đối soát phụ lục giáo trình (track, đáp án, trang văn hóa, đối chiếu từ vựng phụ lục)
EBOOK_WORKSPACE=/path/to/workspace \
  node --experimental-strip-types tools/ebook-pipeline/reconcile-appendix.ts --book 2 unit-01
```

### Luồng A — Cài đặt sách lần đầu (Staging trước, Production sau)

> **Lưu ý về trạng thái hiển thị (SQL `fc_ebooks_set_chapter_visibility_trigger`):** `verify-live.mjs` chỉ kiểm các chương có `is_visible = true`, và trigger DB chỉ đặt `is_visible = true` khi cả chuỗi cha (`ebook_series` → `ebooks` → `ebook_chapters`) đều ở trạng thái `published`. Vì vậy hãy chạy trọn Luồng A trên **môi trường Staging tách biệt** trước (`EBOOK_SUPABASE_ENV` + `EBOOK_TARGET_PROJECT=<staging-ref>`), chỉ chuyển sang Production (Cổng 5C) sau khi Staging đạt 100%.

```bash
# 1. Tạo sách ở trạng thái DRAFT trên Staging (xác nhận ebook_series trên Staging đã published),
#    tải bìa R2, tạo ngôn ngữ dịch, danh sách chương và khe track audio (idempotent)
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/setup-book.mjs --book 3 --series-slug topik --dry-run
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/setup-book.mjs --book 3 --series-slug topik

# 2. Đẩy toàn bộ chương và gắn audio trên Staging (sách vẫn là draft trong lúc nạp đủ chương)
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 3 --unit unit-01 --dry-run
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 3 --unit unit-01
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 3 --unit unit-02
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/upload-and-attach-audio.mjs --book 3 --chapter 2 --steps check,upload,publish,attach

# 3. Công bố sách trên Staging để bật is_visible = true cho bước kiểm trình duyệt Cổng 5B
#    (mặc định chặn nếu chưa đủ book.chapterCount chương đã published; chỉ thêm --allow-partial-book khi test pilot 1 chương trên Staging)
EBOOK_WORKSPACE=/path/to/workspace EBOOK_SUPABASE_ENV=/path/to/staging.env EBOOK_TARGET_PROJECT=<staging-ref> \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 3 --publish-book

# 4. Chạy kiểm trình duyệt Cổng 5B trên Staging (verify-live.mjs, verify-interactions.mjs, grid-ebook.mjs, capture-pages.mjs)
# 5. Cổng 5C (Production): lặp lại bước 1 -> 2 -> 3 với EBOOK_TARGET_PROJECT=<prod-ref> sau khi Staging đạt 100%.
```

### Luồng B — Cập nhật chương đã xuất bản (Update Flow)

```bash
# 1. Dry-run hoàn toàn không ghi DB/R2/cache, sau đó đối chiếu với bản đang phát hành trên DB
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 3 --unit unit-01 --dry-run
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/compare-deploy-payload.mjs --book 3 --unit unit-01 --payload /path/to/workspace/sample-exam-prep/unit-01/deploy-dry-run.json

# 2. Chạy chuỗi cổng trọn gói (verify -> deploy -> audio -> live -> interactions);
#    dùng --expected-revision <uuid> khi gọi deploy-chapter.mjs lẻ để chặn ghi đè đồng thời
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  bash tools/ebook-pipeline/gate-chapter.sh --book 3 --chapters "1 2"
```

### Kiểm định trình duyệt thật, Lưới 8px & Đối chiếu bản in (cổng mặc định `4180`)

> **Luật chụp duyệt bắt buộc:** mọi ảnh duyệt và bộ đo tự động (`audit-lab.mjs`, `capture-pages.mjs`, `grid-ebook.mjs`, script chụp ngoài git) **phải chạy trên bản build production (`VITE_E2E=1 vite build --outDir dist-e2e` + `vite preview`)**, tuyệt đối không chạy trên `vite dev` (thứ tự ghép CSS chunk của `vite dev` khác bản build và từng che khuất lỗi ngang độ ưu tiên). Trước khi chụp hoặc đo, mọi script phải chờ màn chào `#launch` bị gỡ hoàn toàn (`!document.getElementById('launch')`) để ảnh đầu trang không bị che.

> **Đo bố cục KGIU không cần deploy:** `check-layout-fields.mjs --base-url <preview> --workspace <dir> --targets "beginner/unit-02,…" [--widths 1440,360]` nạp chương vào `/dev/ebook-lab` rồi đo từng trường bố cục của dữ liệu; các chi tiết theo bản in (cột người nói, chú thích bảng, Tip, bảng số, tranh nối…) nằm ở `print-detail-checks.mjs`, các trường K57–K69 (bong bóng, đầu cột, dòng thời gian, tiêu đề phụ lục…) ở `print-layout-checks.mjs`, các trường K70–K74 cùng hình trang theo bản in (nhãn có dịch, cột tranh, tranh cạnh khối, khung báo, mũi tên ↓, bảng so sánh, dấu ○ ×…) ở `print-page-checks.mjs`; bảng so sánh xếp thành thẻ ở màn hẹp được so từng thẻ với cột của bảng rộng ở `compare-card-checks.mjs`; chữ của câu hỏi (dấu câu dính ô trống, lời thoại 가/나 thẳng cột, nhãn chấm dưới đề ở màn hẹp, tên trên tranh), sơ đồ câu, bảng tình huống và những thứ phải vừa ở 360 px nằm ở `question-text-checks.mjs`; lời dịch của từng câu, nút bản dịch không hiện gì và lời dịch lặp chữ gốc nằm ở `translation-checks.mjs`, chạy cho cả tiếng Anh và tiếng Việt. Thêm `--mode reading` để đo Chế độ đọc (tràn ngang, tranh của mục, lời dịch); `check-visible-text.mjs` cũng nhận cờ này. Thêm luật CSS thuần cho KGIU thì thêm phép đo ở đây và thử bỏ luật để thấy nó đỏ.

```bash
# Dựng bản preview local khi nhánh chưa gộp main (tự bắc cầu CORS Edge Function trong Playwright;
# browser.mjs kiểm khớp project ref giữa build.json của preview và CLI trước khi đăng nhập)
EBOOK_WORKSPACE=/path/to/workspace SERVE_PORT=4180 bash tools/ebook-pipeline/serve-branch.sh build
EBOOK_WORKSPACE=/path/to/workspace SERVE_PORT=4180 bash tools/ebook-pipeline/serve-branch.sh start

# Kiểm hiển thị, ảnh, audio, tràn ngang & cắt chữ ở 1440 / 768 / 360 px (yêu cầu tài khoản test sạch, tự dọn trong finally)
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/verify-live.mjs --book 3 --chapters 2 --base-url http://localhost:4180

# Kiểm tương tác: audio offline (chống lộ transcript trên after-check), biên cue 2 phía, chấm & lưu đúng DB, dọn sạch trong finally
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/verify-interactions.mjs --book 3 --chapters 2 --base-url http://localhost:4180

# Đo lưới 8px, Sáng/Tối, SVG CTM (hỗ trợ nhãn xoay), scroll-frame, vùng chạm 44px, tương phản WCAG AA & tự dọn tiến độ
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/grid-ebook.mjs --book 3 --chapter 2 --base-url http://localhost:4180

# Luật dễ đọc (ô bảng bị bóp, bảng phải vuốt ngang, nút lệch chữ, khung ảnh so le...; định nghĩa ở reading-rules.mjs) chạy ở hai chỗ:
# grid-ebook.mjs đo trên chương thật; guard dưới đây đo mọi volume trên nội dung mẫu, không cần tài khoản, và nằm trong `pnpm gate` (bước ebook-layout)
node packages/ebook-templates/tests/layout/layout-check.mjs [--book korean-general/book-1] [--shots <thư mục>]

# Chụp từng trang app và ghép song song với bản quét gốc để đối chiếu trực quan
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/capture-pages.mjs --book 3 --chapters 2 --base-url http://localhost:4180
EBOOK_WORKSPACE=/path/to/workspace python tools/ebook-pipeline/compose-compare.py --book 3 unit-02

# Đo thẳng hàng & chống chồng lấn của bài nối (exercise-match) ở 5 bề rộng
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/measure-match-rows.mjs --book 2 --chapters 1 --base-url http://localhost:4180

# Chẩn đoán lỗi console / HTTP / media của một URL (tự dọn tiến độ sau khi đo)
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/probe-base-url.mjs --book 3 --chapters 2 --base-url http://localhost:4180

# Kiểm tra chỉ-đọc tài khoản test đã sạch tiến độ + đáp án hay chưa (không sửa dữ liệu)
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/reset-progress.mjs --book 3 --check

# Đặt lại tường minh tiến độ (và thêm --clear-answers nếu cần xóa đáp án tồn đọng trên tài khoản test)
EBOOK_WORKSPACE=/path/to/workspace EBOOK_TARGET_PROJECT=<project-ref> \
  node tools/ebook-pipeline/reset-progress.mjs --book 3 --clear-answers
```

---

## 3. Tự kiểm offline (không cần DB, mạng hay `books.json` thật)

Chạy toàn bộ các bộ tự kiểm trên một bản checkout sạch của `memox-learning` (cũng được gọi tự động bởi `pnpm gate` khi diff đụng `tools/ebook-pipeline/`):

```bash
node tools/ebook-pipeline/test-all.mjs
```

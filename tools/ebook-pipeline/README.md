# `tools/ebook-pipeline/` — Bộ CLI số hóa, kiểm định và triển khai Ebook

Bộ công cụ dùng chung cho mọi tập sách trên MemoX (giáo trình nhiều tập lẫn sách luyện thi). Quy trình nghiệp vụ và luật chi tiết nằm ở [`docs/product/features/ebooks/digitization-rules.md`](../../docs/product/features/ebooks/digitization-rules.md) và [`docs/product/features/ebooks/production-pipeline.md`](../../docs/product/features/ebooks/production-pipeline.md).

> **Nguyên tắc EB8 (tách bản quyền tuyệt đối):** Thư mục này **chỉ chứa mã công cụ và fixture giả lập**. Toàn bộ tệp sách thật (`books.json`, trang quét PDF, ảnh art, file MP3, `track-map.json`, bản số hóa `unit-XX/*.json`, cache UUID R2 và thông tin đăng nhập `admin-test.env`) **bắt buộc đặt trong một thư mục ngoài git** (`EBOOK_WORKSPACE`).

---

## 1. Cấu trúc thư mục ngoài git (`EBOOK_WORKSPACE`)

Sao chép [`books.example.json`](books.example.json) ra `<EBOOK_WORKSPACE>/books.json` rồi điền cấu hình thật sau bước Macro Audit:

```text
<EBOOK_WORKSPACE>/
├── books.json                      # Danh mục sách thật (ngoài git)
├── admin-test.env                  # ADMIN_TEST_EMAIL=... / ADMIN_TEST_PASSWORD=... (ngoài git)
└── <book.workDir>/
    ├── scans/                      # Trang quét JPG (p001.jpg, ...)
    ├── audio/                      # File MP3 nguồn
    ├── art/                        # Ảnh WebP + *-manifest.yaml
    ├── track-map.json              # Bảng ánh xạ trackKey -> file MP3 + dur_ms + page
    ├── vocab-index.json            # Chỉ mục từ vựng phụ lục (nếu là giáo trình có 새 단어)
    ├── book-N-r2-assets.json       # Cache slotKey -> R2 UUID
    ├── book-N-r2-asset-hashes.json # Cache slotKey -> sha256 file WebP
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
| `EBOOK_ADMIN_ENV` | `$EBOOK_WORKSPACE/admin-test.env` | Ghi đè tệp thông tin tài khoản Admin/Test |
| `EBOOK_REPO` | Gốc repo `memox-learning` hiện tại | Worktree chứa `packages/ebook-templates` và `apps/web/node_modules` |
| `EBOOK_BASE_URL` | `books.json` → `https://memox-learning.vercel.app` | Base URL dùng cho kiểm định live (`--base-url` ưu tiên cao nhất) |
| `FFPROBE` | `ffprobe` (trong `PATH`) | Đường dẫn nhị phân `ffprobe` đo thời lượng MP3 |
| `EBOOK_NO_CORS_BRIDGE` | *(tắt)* | Đặt `1` nếu muốn tắt cầu nối CORS Edge Function khi kiểm trên `localhost` |

---

## 2. Danh mục lệnh chính

### Cổng 5A — Kiểm định cục bộ (không đụng DB/R2)

```bash
# Kiểm định toàn diện một chương (schema, thuần ngôn ngữ, đánh số, track-map, slot art, dịch, chấm bài)
EBOOK_WORKSPACE=/path/to/workspace \
  node --experimental-strip-types tools/ebook-pipeline/verify-chapter.ts --book 7 --unit unit-01

# Kiểm chặt Zod + migrator (bắt buộc replacedBlocks = [])
node tools/ebook-pipeline/strict-schema-guard.mjs /path/to/unit-01.document.json

# Đối soát phụ lục giáo trình (track, đáp án, trang văn hóa, đối chiếu từ vựng phụ lục)
EBOOK_WORKSPACE=/path/to/workspace \
  node --experimental-strip-types tools/ebook-pipeline/reconcile-appendix.ts --book 3 unit-01
```

### Khởi tạo sách & Đẩy chương / Audio (Cổng 5B)

```bash
# 1. Tạo sách draft, tải bìa R2, tạo danh sách chương và khe track audio (idempotent)
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/setup-book.mjs --book 7 --series-slug topik --dry-run

# 2. Xem trước gói deploy chương (không ghi DB/R2) và so với bản đang phát hành
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/deploy-chapter.mjs --book 7 --unit unit-01 --min-template-version 3 --dry-run
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/compare-deploy-payload.mjs --book 7 --unit unit-01 --payload /path/to/deploy-dry-run.json

# 3. Tải, xuất bản và gắn audio theo từng chương (có checkpoint tiếp tục khi lỗi mạng)
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/upload-and-attach-audio.mjs --book 7 --chapter 7 --steps check,upload,publish,attach

# 4. Chuỗi cổng trọn gói (verify -> deploy -> audio -> live -> interactions)
EBOOK_WORKSPACE=/path/to/workspace \
  bash tools/ebook-pipeline/gate-chapter.sh --book 7 --chapters "1 2" --min-template-version 3
```

### Kiểm định trình duyệt thật, Lưới 8px & Đối chiếu bản in

```bash
# Dựng bản build local khi nhánh chưa gộp main (tự bắc cầu CORS Edge Function trong Playwright)
EBOOK_WORKSPACE=/path/to/workspace SERVE_PORT=4181 bash tools/ebook-pipeline/serve-branch.sh build
EBOOK_WORKSPACE=/path/to/workspace SERVE_PORT=4181 bash tools/ebook-pipeline/serve-branch.sh start

# Kiểm hiển thị, ảnh, audio, tràn ngang & cắt chữ ở 1440 / 768 / 360 px + tự reset tiến độ
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/verify-live.mjs --book 7 --chapters 7 --base-url http://localhost:4181

# Kiểm tương tác: audio offline fallback, biên cue, chấm đúng/sai/mở/khảo sát + kiểm sạch DB
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/verify-interactions.mjs --book 7 --chapters 7 --base-url http://localhost:4181

# Đo lưới 8px, Sáng/Tối, SVG CTM 1:1, vùng chạm 44px, tương phản WCAG AA (kể cả nền trang trí theo từng pixel)
EBOOK_WORKSPACE=/path/to/workspace \
  node tools/ebook-pipeline/grid-ebook.mjs --book 7 --chapter 7 --base http://localhost:4181

# Chụp từng trang app và ghép song song với bản quét gốc để đối chiếu trực quan
EBOOK_WORKSPACE=/path/to/workspace node tools/ebook-pipeline/capture-pages.mjs --book 7 --chapters 7 --base-url http://localhost:4181
EBOOK_WORKSPACE=/path/to/workspace python tools/ebook-pipeline/compose-compare.py --book 7 unit-07

# Đo thẳng hàng & chống chồng lấn của bài nối (exercise-match) ở 5 bề rộng
EBOOK_WORKSPACE=/path/to/workspace node tools/ebook-pipeline/measure-match-rows.mjs --book 3 --chapters 1

# Chẩn đoán lỗi console / HTTP / media của một URL và đặt lại tiến độ tài khoản test
EBOOK_WORKSPACE=/path/to/workspace node tools/ebook-pipeline/probe-base-url.mjs --book 7 --chapters 7 --base-url http://localhost:4181
EBOOK_WORKSPACE=/path/to/workspace node tools/ebook-pipeline/reset-progress.mjs --book 7 --check
```

---

## 3. Tự kiểm offline (không cần DB, mạng hay `books.json` thật)

Chạy toàn bộ bộ tự kiểm trên một bản checkout sạch của `memox-learning`:

```bash
node tools/ebook-pipeline/cover-id.test.mjs
node tools/ebook-pipeline/selftest.mjs
node tools/ebook-pipeline/fixtures/run-fixtures.mjs
node tools/ebook-pipeline/reconcile-fixtures/run.mjs
```

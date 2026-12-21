# MemoX — WBS Tập 2 (Tiếng Hàn tổng hợp Sơ cấp 2) & Đồng bộ UI Menu Sách

Kế hoạch và biên bản nghiệm thu triển khai trọn bộ **Giáo trình Tiếng Hàn tổng hợp — Sơ cấp 2** (`korean-general/book-2`, 15 bài, 300 trang nội dung + phụ lục nghe & đáp án) kết hợp hiện đại hóa toàn diện giao diện khu **Sách** (`/ebooks`, `/ebooks/$ebookId`) và tích hợp hệ sinh thái MemoX (Command Palette `Ctrl+K`, Trang chủ `/study`).

- **Mục tiêu & điều phối vai trò:**
  - **Leader:** điều phối Orca, chạy MuseCloud + duyệt mắt ảnh, upload R2 + xuất bản Supabase, kiểm chứng live, merge PR.
  - **UI Lead (`Gemini 4 Neon`):** toàn bộ UI/CSS/component cho Menu Sách mới và Book 2 UI Kit (`PR #877`, `PR #878`).
  - **Kiến trúc & Số hóa (`Claude Code Opus 5.5`):** Macro Audit, mở rộng tương thích ngược `schemaVersion: 1` (`PR #876`) và số hóa 15/15 bài.
  - **Minh họa (`MuseCloud`):** sinh ảnh WebP đất sét 2.5D đồng bộ 3 ảnh neo, kiểm qua `art-check` và duyệt contact sheet.
- **Luật bản quyền (EB8):** toàn bộ ảnh scan PDF, JSON nội dung sách và ảnh minh họa chỉ lưu cục bộ ngoài git và tải trực tiếp lên Cloudflare R2 / Supabase.
- **Định danh live:**
  - Series (`korean-general`): `7b682eed-81e4-447d-a435-87531db8fb8c`
  - Tập 2 (`korean-general-book-2`): `8b18b98c-5121-4731-afeb-88f13a8ce407` (cover R2 `9ef46a74-6fd3-4085-bac6-2ab090142632`)
  - Quyết định màu sắc: **Option A** — giữ chuẩn 3 cụm màu sách in (`primary` Cam Bài 01–05 / `secondary` Xanh ngọc Bài 06–10 / `tertiary` Tím oải hương Bài 11–15), phân biệt tập bằng bìa 2.5D xanh cốm `Sơ cấp 2` và nhãn trình độ.

---

## 1. Bảng tiến độ Work Packages

| ID | Tên công việc | Phụ trách | PR / Bằng chứng | Trạng thái |
|---|---|---|---|---|
| `WBS-B2-PREP-01` | Trích 362 trang ảnh scan cục bộ (ngoài git) & khởi tạo Tập 2 trên Supabase | Leader | `ebookId: 8b18b98c-5121-4731-afeb-88f13a8ce407`, `vi` (`language_id = 2`) | ✅ |
| `WBS-B2-ART-00` | Bìa 5:7 Tập 2 xanh cốm 2.5D (`600×840`), `art-check`, duyệt mắt & gắn R2 | Leader + MuseCloud | `9ef46a74-6fd3-4085-bac6-2ab090142632` | ✅ |
| `WBS-B2-ARCH-01` | Macro Audit toàn bộ 362 trang Tập 2 & chuẩn hóa đặc tả số hóa (`verify-chapter-b2.ts`) | Claude Opus 5.5 | 15 bài × 20 trang, `141` track CD1/CD2 | ✅ |
| `WBS-B2-ARCH-02` | Mở rộng tương thích ngược Schema v1 (`isContext`, `item.prompt`, `artifact-card` variants, alias `pronunciation-rule-box`) | Claude Opus 5.5 | [PR #876](https://github.com/ntgptit/study-bloom/pull/876) (`89/89` unit test, `pnpm gate` PASS) | ✅ |
| `WBS-B2-UI-02` | Book 2 UI Kit (`palette.css` 3 cụm màu WCAG AA, shared `korean-general` rule box, `isContext`/`item.prompt`, `sms`/`ticket`/`notice`/`profile-form`) | Gemini 4 Neon | [PR #877](https://github.com/ntgptit/study-bloom/pull/877) (`94/94` unit test, `8/8` gate, `verify:site` 1/1 clean) | ✅ |
| `WBS-B2-UI-01` | Hiện đại hóa `/ebooks` & `/ebooks/$ebookId` (Dark Stage Hero, Bento TOC, bộ lọc, tủ đã tải, chọn ngôn ngữ dịch) | Gemini 4 Neon | [PR #878](https://github.com/ntgptit/study-bloom/pull/878) (`verify:site` 1/1 clean trên `/ebooks` & detail) | ✅ |
| `WBS-B2-UI-03` | Tích hợp Sách vào Command Palette (`Ctrl+K`) và Trang chủ `/study` (thẻ Đọc tiếp) + cập nhật sổ đăng ký màn hình | Gemini 4 Neon | [PR #878](https://github.com/ntgptit/study-bloom/pull/878) (`verify:site` 7/7 clean trên `/study`, `registry validate` 0 lỗi) | ✅ |
| `WBS-B2-W1-01` | Pilot Bài 01 (`만남`, tr. 17–36) & Cổng nghiệm thu live trên Vercel | Opus 5.5 + MuseCloud + Leader | `rev 4582a440`, `57/57` ảnh live, `0px` tràn ngang (360/1440px), `0` fallback | ✅ |
| `WBS-B2-W1-02` | Lô 1 (`primary`, Cam): Bài 02–05 (tr. 37–116) — số hóa, ảnh MuseCloud & deploy | Opus 5.5 + MuseCloud + Leader | 4/4 bài đạt verifier `0/0`, duyệt mắt 100%, publish R2 & Supabase | ✅ |
| `WBS-B2-W2` | Lô 2 (`secondary`, Xanh ngọc): Bài 06–10 (tr. 117–216) — số hóa, ảnh MuseCloud & deploy | Opus 5.5 + MuseCloud + Leader | 5/5 bài đạt verifier `0/0`, duyệt mắt 100%, publish R2 & Supabase | ✅ |
| `WBS-B2-W3` | Lô 3 (`tertiary`, Tím): Bài 11–15 (tr. 217–316) — số hóa, ảnh MuseCloud & deploy | Opus 5.5 + MuseCloud + Leader | 5/5 bài đạt verifier `0/0`, duyệt mắt 100%, publish R2 & Supabase | ✅ |
| `WBS-B2-REL-01` | Kiểm chứng live toàn bộ 15/15 bài trên Vercel + reset tiến độ test về 0% | Leader | `788/788` thẻ `<img>` tải HTTP 200 (0 lỗi), `0px` tràn ngang 1440/360px, `0` unsupported/fallback/pageError | ✅ |
| `WBS-B2-REL-02` | Hoàn thiện tài liệu WBS chính thức & đồng bộ trạng thái `ebook-wbs.md` | Leader | PR hiện tại (`check-structure` PASS; e2e đang tắt) | ✅ |

---

## 2. Thống kê tổng hợp Tập 2 (15/15 bài đã xuất bản)

| Bài | Tiêu đề | Trang | Cụm màu | Khối | Bài tập | Khóa `vi` | Track audio | Ảnh mới R2 | Revision ID |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| 01 | 만남 | 17–36 | `primary` | 99 | 25 | 359 | 9 | 25 | `4582a440` |
| 02 | 약속 | 37–56 | `primary` | 93 | 26 | 341 | 10 | 25 | `19c73b9f` |
| 03 | 물건 사기 (2) | 57–76 | `primary` | 99 | 27 | 361 | 10 | 37 | `83bdea56` |
| 04 | 병원 | 77–96 | `primary` | 106 | 25 | 413 | 9 | 25 | `54293fb6` |
| 05 | 편지 | 97–116 | `primary` | 99 | 25 | 316 | 9 | 10 | `c6dada2b` |
| 06 | 교통 (2) | 117–136 | `secondary` | 105 | 28 | 418 | 9 | 22 | `f64c1f0f` |
| 07 | 전화 (2) | 137–156 | `secondary` | 96 | 29 | 337 | 11 | 19 | `90dd8707` |
| 08 | 영화 | 157–176 | `secondary` | 94 | 27 | 340 | 10 | 28 | `6f169bed` |
| 09 | 휴일 | 177–196 | `secondary` | 100 | 24 | 315 | 9 | 20 | `187794e3` |
| 10 | 외모 | 197–216 | `secondary` | 100 | 26 | 387 | 9 | 53 | `29ca326f` |
| 11 | 여행 | 217–236 | `tertiary` | 91 | 26 | 338 | 9 | 19 | `2ebb8b30` |
| 12 | 공공장소 | 237–256 | `tertiary` | 96 | 28 | 314 | 10 | 33 | `912777ff` |
| 13 | 도시 | 257–276 | `tertiary` | 94 | 24 | 327 | 9 | 15 | `4b3f77d8` |
| 14 | 계획 | 277–296 | `tertiary` | 99 | 28 | 326 | 9 | 32 | `e813e152` |
| 15 | 한국 생활 | 297–316 | `tertiary` | 94 | 27 | 341 | 9 | 19 | `92110d50` |
| **Tổng** | **15/15 bài** | **300 trang** | **3 cụm** | **1.465** | **395** | **5.233** | **141** | **382 (+1 bìa)** | **15/15 LIVE** |

- **Tái sử dụng tài nguyên liên tập:** Tập 2 tái sử dụng **206 lượt tham chiếu ảnh** trực tiếp từ kho 411 ảnh Tập 1 trên R2 mà không cần sinh lại.
- **Audio plug-and-play:** toàn bộ 141 track (`cd1-track-01..67`, `cd2-track-01..74`) đã khai báo đủ `trackKey` + lời thoại phụ lục, hiển thị toast cảnh báo khi chưa có MP3; khi chủ dự án có file chỉ cần ghép trong Admin Audio Track Manager là phát ngay không cần sửa code.

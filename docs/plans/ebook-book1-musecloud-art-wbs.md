# WBS sản xuất minh hoạ 2.5D bằng MuseCloud — Toàn bộ Tập 1 (*Tiếng Hàn tổng hợp Sơ cấp 1*)

Kế hoạch phân rã và kiểm soát việc bóc tách đối tượng từ PDF và sinh trọn bộ minh hoạ 2.5D chất liệu đất sét mờ (*matte-clay*) cho **Tiếng Hàn tổng hợp Sơ cấp 1 (`korean-general/book-1`)** bằng **MuseCloud Image Generation** (`tools/ebook-art-gen/generate_batch.py --backend musecloud`), đồng bộ 100% phong cách xuyên suốt từ Nhập môn Hangeul đến Bài 15.

- **Công cụ chuẩn:** [`tools/ebook-art-gen/musecloud_client.py`](../../tools/ebook-art-gen/musecloud_client.py), [`tools/ebook-art-gen/generate_batch.py`](../../tools/ebook-art-gen/generate_batch.py), [`tools/ebook-art-gen/style-bible.md`](../../tools/ebook-art-gen/style-bible.md), [`tools/art-check/check_art.py`](../../tools/art-check/check_art.py).
- **Nguồn sách kiểm kê:** `D:\Documents\Korean\Giáo trình\Tiếng Hàn tổng hợp\Ebook GT Tieng Han Tong Hop - So Cap 1.pdf` (378 trang scan; `pdf_idx = book_page + 1`).
- **Luật bản quyền (EB8):** Không bao giờ commit trang PDF, văn bản gốc hay ảnh WebP/PNG sinh ra vào git. Toàn bộ ảnh làm việc lưu cục bộ ở `.tmp/ebook-art/` hoặc `scratch/ebook-art/`, duyệt mắt qua `contact-sheet.png` rồi upload Cloudflare R2 qua luồng Media hệ thống (EB12).
- **Trạng thái:** ⬜ chưa làm · 🔶 đang chạy · ✅ xong (đã qua `art-check` & duyệt mắt `contact-sheet.png`).

---

## 1. Quy tắc neo phong cách bắt buộc (Bài học thực tế từ Bài 02)

MuseCloud xem `--ref-image` (`reference_images`, tối đa 3 ảnh) là **neo cả chất liệu lẫn chủ thể**. Nếu truyền ảnh có người vào lô vật thể/địa điểm không người, mô hình sẽ tự ghép nhân vật vào cảnh kiến trúc. Vì vậy mọi chương đều **bắt buộc chia làm tối đa 3 nhóm lô** theo đúng bộ ảnh neo chuẩn sau:

| Nhóm lô | Mục đích | `--ref-image` bắt buộc | Tỉ lệ ảnh (`aspect_ratio`) | Kích thước & trần dung lượng |
|---|---|---|---|---|
| **A. Vật thể đơn / từ vựng nền kem (`b1-obj-*`, `b1-food-*`, `b1-item-*`)** | Đồ vật, món ăn, vật dụng tách nền kem `#FFFDF9` | `b1-obj-desk.webp` + `b1-obj-backpack.webp` *(0 người)* | `1:1` | `512×512`, `≤ 85 KB` |
| **B. Địa điểm / kiến trúc / thời tiết / phương tiện (`b1-place-*`, `b1-weather-*`, `b1-trans-*`)** | Ngoại thất, nội thất, cảnh quan không người | `b1-place-hotel.webp` + `b1-place-lecture-hall.webp` *(0 người)* | `16:9` → crop `4:3` | `640×480`, `≤ 110 KB` |
| **C. Chân dung Cast, Nghề nghiệp & Cảnh hội thoại/văn hoá (`b1-cast-*`, `b1-occ-*`, `b1-act-*`, `b1-uXX-*`)** | Mọi cảnh có nhân vật học sinh/giáo viên/đồng nghiệp | `b1-cast-master-sheet.webp` *(cộng 1 cảnh đã duyệt cùng loại nếu cần)* | `1:1` (avatar) hoặc `16:9` (cảnh) | `512×512` (`≤ 90 KB`), `640×480` (`≤ 110 KB`), `800×500` (`≤ 130 KB`), `1024×576` (`≤ 150 KB`) |

**Thứ tự ưu tiên không sinh raster (tiết kiệm credit & nét hơn trên mọi màn):**
- Quốc kỳ → SVG thuần (`core/blocks/flags.tsx`).
- Thẻ sinh viên, danh thiếp, bài blog, bảng giờ, tờ lịch chữ, hoá đơn số → HTML/CSS (`artifact-card`, `cue-table`).
- Vở kẻ ngang gáy lò xo → CSS (`exercise-write` `surface: 'notebook'`).
- Ký tự Hangeul, mũi tên nét viết, nhãn `(1)(2)(3)` trên sơ đồ → SVG/HTML overlay (`labeled-diagram`, `hangeul-stroke-table`), **tuyệt đối cấm chữ/số/biển hiệu trong ảnh AI**.

---

## 2. Thư viện tài sản dùng chung toàn Tập 1 (Khử trùng lặp xuyên chương)

Trước khi viết manifest cho bất kỳ chương mới nào, luôn đối chiếu danh mục `slot_key` đã có để **tái sử dụng 100%** thay vì gen lại:

| Nhóm tiền tố | Nguồn sinh | Phạm vi tái sử dụng |
|---|---|---|
| `b1-cast-*` (12 nhân vật) | `WBS-ART-B1-01` | Dùng lại ở mọi chương Bài 01–15 (avatar hội thoại, bài đọc, thẻ hồ sơ) |
| `b1-occ-*` (10 nghề nghiệp) | `WBS-ART-B1-01` | Bài 01, Bài 10 (gia đình & nghề nghiệp), ôn tập |
| `b1-obj-*` (15 đồ vật lớp học) | `WBS-ART-B1-02` | Bài 02, Bài 03, Bài 07 (mua đồ), Bài 09 (đồ trong phòng) |
| `b1-place-*` (16 địa điểm) | `WBS-ART-B1-02` | Bài 02, Bài 03, Bài 05, Bài 06, Bài 09, Bài 15 (chỉ đường & giao thông) |
| `b1-act-*` (động từ sinh hoạt & sở thích) | `WBS-ART-B1-03`, `05`, `06`, `14` | Tái sử dụng chéo giữa sinh hoạt hằng ngày, cuối tuần, thời gian biểu và sở thích |
| `b1-food-*` (món ăn & đồ uống) | `WBS-ART-B1-07`, `08` | Tái sử dụng giữa mua sắm, nhà hàng, tiệc sinh nhật (Bài 13) |
| `b1-weather-*` / `b1-trans-*` | `WBS-ART-B1-11`, `15` | Dùng chung cho thời tiết 4 mùa, hẹn đi chơi và giao thông |

---

## 3. Phân rã Work Packages cho toàn bộ 16 cụm Tập 1

### Wave 0 — Đồng bộ nền tảng (Bài 01 & Bài 02)

| Mã WP | Chương / Phạm vi trang sách | Cụm màu | Đối tượng cần gen / đồng bộ | Số slot | Credit dự kiến (+15%) | Trạng thái |
|---|---|---|---|---:|---:|---|
| `WBS-ART-B1-01` | **Bài 01 — 소개** (tr. 31–50) — *Gen lại toàn bộ bằng MuseCloud để đồng bộ nét với Tập 1* | `primary` | 12 chân dung `b1-cast-*`, 10 nghề `b1-occ-*`, 10 cảnh `b1-u01-*` (duyệt mắt 32/32, `art-check` OK, đã upload R2 & xuất bản Bài 01 Rev 5) | 32 | 32 *(đã xong)* | ✅ |
| `WBS-ART-B1-02` | **Bài 02 — 학교** (tr. 51–70) | `primary` | 15 đồ vật `b1-obj-*`, 16 địa điểm `b1-place-*`, 10 cảnh & sơ đồ `b1-u02-*` (duyệt mắt 41/41, `art-check` OK, đã upload R2 & xuất bản Bài 02) | 41 | 41 *(đã xong)* | ✅ |

### Wave 1 — Cụm màu Cam `primary` (Nhập môn Hangeul & Bài 03–05)

| Mã WP | Chương / Phạm vi trang sách | Cụm màu | Đối tượng chính thực tế & Tái dùng | Số slot mới | Ảnh đã xuất bản R2 | Trạng thái |
|---|---|---|---|---:|---:|---|
| `WBS-ART-B1-00` | **Nhập môn Hangeul** (tr. 19–30) | `primary` | 23 từ vựng minh hoạ nền kem (`b1-food-*`, `b1-item-*`, `b1-obj-*`, `b1-trans-train`), sơ đồ khẩu hình không chữ, 3 cảnh Huấn dân chính âm & Hương; tái dùng 2 slot | 27 | 27 *(tổng dùng 29)* | ✅ |
| `WBS-ART-B1-03` | **Bài 03 — 일상생활** (tr. 71–90) | `primary` | 16 hành động `b1-act-*`, 3 đồ uống, 2 sở thích, máy tính/rạp nhỏ & 7 cảnh `b1-u03-*`; tái dùng 5 slot | 30 | 30 *(tổng dùng 35)* | ✅ |
| `WBS-ART-B1-04` | **Bài 04 — 날짜와 요일** (tr. 91–110) | `primary` | 7 vật dụng/tiền tệ không số, 4 địa điểm (sân bay, bãi biển, quán cà phê, tượng vua Sejong), 11 cảnh lễ hội/hoạt động; tái dùng 5 slot | 22 | 22 *(tổng dùng 27)* | ✅ |
| `WBS-ART-B1-05` | **Bài 05 — 하루 일과** (tr. 111–130) | `primary` | 3 đồ vật, 8 khung giờ trong ngày không số/không người, 18 cảnh sinh hoạt & đời sống sinh viên; tái dùng 14 slot | 29 | 29 *(tổng dùng 43)* | ✅ |

### Wave 2 — Cụm màu Xanh ngọc `secondary` (Bài 06–10)

| Mã WP | Chương / Phạm vi trang sách | Cụm màu | Đối tượng chính thực tế & Tái dùng | Số slot mới | Ảnh đã xuất bản R2 | Trạng thái |
|---|---|---|---|---:|---:|---|
| `WBS-ART-B1-06` | **Bài 06 — 주말** (tr. 131–150) | `secondary` | 4 đồ vật/thú cưng, 2 địa điểm (chợ truyền thống, nhà hàng buffet), 9 cảnh thể thao/dã ngoại/Red Devils; tái dùng 18 slot | 15 | 15 *(tổng dùng 33)* | ✅ |
| `WBS-ART-B1-07` | **Bài 07 — 물건 사기 (1)** (tr. 151–170) | `secondary` | 13 vật phẩm mua sắm/đồng xu không số, 2 địa điểm (siêu thị, chợ điện tử), 10 cảnh mua sắm & biểu cảm; tái dùng 21 slot | 25 | 25 *(tổng dùng 46)* | ✅ |
| `WBS-ART-B1-08` | **Bài 08 — 음식** (tr. 171–190) | `secondary` | 21 món ăn Hàn–Việt `b1-food-*` nền kem, 7 cảnh nhà hàng & mâm cơm gia đình; tái dùng 7 slot | 28 | 28 *(tổng dùng 35)* | ✅ |
| `WBS-ART-B1-09` | **Bài 09 — 집** (tr. 191–210) | `secondary` | 8 nội thất `b1-home-*`, 17 phòng ốc/nhà Hanok/Ondol/sơ đồ mặt bằng & bản đồ không chữ, 4 cảnh; tái dùng 2 slot | 29 | 29 *(tổng dùng 31)* | ✅ |
| `WBS-ART-B1-10` | **Bài 10 — 가족** (tr. 211–230) | `secondary` | 10 chân dung gia đình `b1-fam-*` phân biệt rõ gương mặt/độ tuổi, 8 nghề nghiệp mới `b1-occ-*`, 5 cảnh gia đình Hàn–Việt & đám cưới; tái dùng 8 slot | 23 | 23 *(tổng dùng 31)* | ✅ |

### Wave 3 — Cụm màu Xanh tím `tertiary` (Bài 11–15)

| Mã WP | Chương / Phạm vi trang sách | Cụm màu | Đối tượng chính thực tế & Tái dùng | Số slot mới | Ảnh đã xuất bản R2 | Trạng thái |
|---|---|---|---|---:|---:|---|
| `WBS-ART-B1-11` | **Bài 11 — 날씨** (tr. 231–250) | `tertiary` | 4 trang phục/ô, 13 cảnh 4 mùa & thời tiết không người `b1-weather-*`, 7 cảnh du lịch/Hồ Ba Bể/trượt tuyết | 24 | 24 *(tổng dùng 24)* | ✅ |
| `WBS-ART-B1-12` | **Bài 12 — 전화 (1)** (tr. 251–270) | `tertiary` | 5 thiết bị điện thoại/laptop màn hình trắng không số, 3 địa điểm (bảo tàng, đại sứ quán, phòng tranh), 12 cảnh gọi điện/nhắn tin; tái dùng 10 slot | 20 | 20 *(tổng dùng 30)* | ✅ |
| `WBS-ART-B1-13` | **Bài 13 — 생일** (tr. 271–290) | `tertiary` | 14 quà tặng `b1-gift-*` không chữ/số, 6 cảnh tiệc sinh nhật/Doljanchi/Doljabi/Hwangap; tái dùng 16 slot | 20 | 20 *(tổng dùng 36)* | ✅ |
| `WBS-ART-B1-14` | **Bài 14 — 취미** (tr. 291–310) | `tertiary` | 6 dụng cụ sở thích, 1 phòng karaoke, 15 cảnh thể thao/sở thích `b1-hobby-*`; tái dùng 22 slot | 22 | 22 *(tổng dùng 44)* | ✅ |
| `WBS-ART-B1-15` | **Bài 15 — 교통 (1)** (tr. 311–331) | `tertiary` | 10 phương tiện `b1-trans-*` (gồm xích lô, xe buýt, tàu điện ngầm, thẻ giao thông), 4 địa điểm/sơ đồ đường/Tháp Namsan, 10 cảnh (gồm xe ôm, Vũng Tàu, Jeju, T-money); tái dùng 21 slot | 24 | 24 *(tổng dùng 45)* | ✅ |

---

## 4. Tổng hợp thực tế sau khi hoàn tất toàn bộ Tập 1

| Hạng mục | Số liệu thực tế |
|---|---:|
| **Tổng số cụm / chương Tập 1** | **16/16 cụm** (Nhập môn Hangeul + Bài 01–15) — **100% hoàn tất** |
| **Tổng số ảnh WebP duy nhất đã sinh, duyệt mắt, qua `art-check` & xuất bản R2** | **411 ảnh** (`book-1-r2-assets.json`, khử trùng lặp xuyên 16 chương) |
| **Tỷ lệ ảnh đạt ngay không cần regen lỗi chữ/người thừa** | **> 99%** (áp dụng nghiêm ngặt quy tắc 3-neo + `--workers 2` + auto-retry 429) |
| **Luật bản quyền (EB8)** | **0 ảnh / 0 văn bản sách** trong git; 100% ảnh trên Cloudflare R2 (EB12) & JSON trên Supabase |

---

## 5. Quy trình chuẩn 5 bước & Cổng nghiệm thu (DoD) cho từng WP

Mỗi WP `WBS-ART-B1-XX` chỉ đánh dấu `✅` khi đi đủ 5 bước:

1. **Bóc trang PDF (cục bộ, không vào git):** Trích ảnh trang PDF vào `scratch/pdf-book1/`, rà từng trang liệt kê đủ đối tượng, tách rõ **tái sử dụng** vs **cần gen mới**.
2. **Khai báo manifest & kiểm tĩnh:** Thêm slot mới vào manifest chương (khớp quy ước `slot_key`, `cast_refs`, `pages_reused`, cấm từ khoá yêu cầu chữ/số trong prompt) và chạy `--backend dry-run` đạt 0 lỗi.
3. **Sinh ảnh bằng MuseCloud đúng nhóm neo:** Chạy tách riêng 3 lệnh (`objects` → neo đồ vật, `places` → neo kiến trúc 0 người, `scenes` → neo Cast Master Sheet) với `--backend musecloud --workers 3 --skip-existing`.
4. **Duyệt mắt contact sheet + `art-check`:**
   - Mở đủ `contact-sheet.png` sáng (`#FFFDF9`) & tối (`#1C1917`).
   - Kiểm 4 tiêu chí chặn: (a) 0 chữ/số/logo lọt ảnh, (b) không có người thừa ghép vào cảnh địa điểm/đồ vật, (c) khuôn mặt/trang phục Cast khớp `b1-cast-master-sheet.webp`, (d) đúng chất 2.5D matte-clay & ánh sáng ấm đồng nhất Tập 1.
   - Ảnh lỗi chỉ regen lại bằng `--only <slot_key>` rồi gom vào `unit-XX-upload-ready/` chạy `python tools/art-check/check_art.py` đạt `OK`.
5. **Upload R2 (EB12) & Mapping:** Upload lô WebP vào Media hệ thống theo ngữ cảnh `ebooks / <ebookId>` và lưu bảng ánh xạ `slot_key → media_asset_id` phục vụ ghép vào `document_json` khi số hoá nội dung chương đó.

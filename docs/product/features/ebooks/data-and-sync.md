# Ebook — Dữ liệu, PowerSync, R2 & Tiền đề nâng cấp Quản lý Media

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Xem trước: [Schema nội dung](content-schema.md) · Xem tiếp: [Dây chuyền sản xuất PDF](production-pipeline.md).

Mô hình bảng dưới đây là **đề xuất kiến trúc** (chưa phải migration; chi tiết cột, index, RLS và routine `fc_ebooks_*` / `fc_media_*` sẽ chốt theo `database-conventions` ở các WP nền DB tương ứng).

---

## 1. Mô hình bảng dữ liệu đề xuất (Có Revision bất biến — EB6)

### Nhóm A — Danh mục, Nháp & Bản phát hành bất biến (Admin / Content Editor)
- **`ebook_series`**: bộ sách (`id`, `slug`, `title`, `description`, `language_id`, `cover_media_id`, `status`, `sort_order`).
- **`ebooks`**: từng tập sách (`id`, `series_id`, `slug`, `title`, `level`, `template_key`, `fidelity_tier`, `source_language_id`, `cover_media_id`, `access_mode`, `status`, `published_at`).
- **`ebook_translation_languages`**: danh sách ngôn ngữ dịch khả dụng đã công bố của từng cuốn (`ebook_id`, `language_id`, `status`) — đồng bộ trong catalogue để client biết cuốn sách có bản dịch nào trước khi mở.
- **`ebook_deck_links`**: liên kết N:N theo từng ngôn ngữ dịch giữa tập sách và bộ thẻ mẫu (`ebook_id`, `translation_language_id`, `curated_deck_id`) — đồng bộ với [`stories-multilingual.md`](../stories-multilingual.md).
- **`ebook_chapters`**: siêu dữ liệu chương (`id`, `ebook_id`, `chapter_number`, `title`, `page_label_range`, `status`, `published_revision_id`, `published_at`, `estimated_size_bytes`) — nguồn sự thật duy nhất cho tiêu đề và số chương ở mục lục.
- **`ebook_chapter_drafts`** *(chỉ ở server, không đồng bộ PowerSync)*: bản nháp đang biên soạn của Admin (`chapter_id`, `schema_version`, `document_json`, `draft_translations_json`, `candidate_hash`, `updated_by`, `updated_at`) — chỉ vai trò soạn thảo được đọc/ghi qua RPC/RLS.
- **`ebook_chapter_revisions`** *(bất biến sau khi tạo)*: bản phát hành của chương (`id`, `chapter_id`, `ebook_id`, `revision_number`, `template_key`, `schema_version`, `min_template_version`, `document_json`, `media_asset_ids`, `content_hash`, `published_at`).
- **`ebook_chapter_translation_revisions`** *(bất biến theo revision)*: bản dịch của từng ngôn ngữ gắn chặt vào đúng `revision_id` (`id`, `revision_id`, `chapter_id`, `ebook_id`, `language_id`, `translations_json`).
- **`ebook_sheet_profiles`** *(tùy chọn Giai đoạn 2 — Mức 1)*: hồ sơ hình học riêng lưu qua DB có kiểm quyền (`id`, `revision_id`, `page_id`, `renderer_version`, `profile_json`, `checksum`) — tuyệt đối không đưa JSON hạn chế lên bucket media R2.

### Nhóm B — Dữ liệu người học (Offline-first theo tài khoản)
*(Mọi bảng khóa ghép hoặc bảng tiến độ dùng cột `id` dạng `text` xác định từ khóa tự nhiên — ví dụ `<user_id>:<ebook_id>` — để hai máy tạo đồng thời trỏ về cùng một bản ghi và khớp quy ước `powersync/sync-config.yaml`.)*

- **`user_ebook_library`**: sách trong thư viện cá nhân (`id`, `user_id`, `ebook_id`, `added_at`, `deleted_at`) — khóa duy nhất `(user_id, ebook_id)`, dùng tombstone `deleted_at` khi bỏ khỏi thư viện.
- **`user_ebook_book_progress`** và **`user_ebook_chapter_progress`**: tách hai cấp tiến độ như `Stories`:
  - Cấp sách (`id = <user_id>:<ebook_id>`): vị trí đọc gần nhất của cuốn (`chapter_id`, `page_id`, `block_id`, `read_at`).
  - Cấp chương (`id = <user_id>:<chapter_id>`): vị trí đọc gần nhất của chương (`revision_id`, `page_id`, `block_id`, `char_offset`, `block_position`, `read_at`) và tỷ lệ hoàn thành (`completion_pct`, tính theo quy tắc giữ giá trị lớn nhất / hợp nhất đã hoàn thành, tách rời với `read_at` gần nhất).
- **`user_ebook_answers`**: **trạng thái mới nhất** của một bài tập theo từng phiên bản bài (`id = <user_id>:<chapter_id>:<block_id>:<item_id>:<exercise_version>`, `user_id`, `ebook_id`, `chapter_id`, `revision_id`, `exercise_version`, `block_id`, `item_id`, `answer_json`, `is_checked`, `is_correct`, `client_event_at`, `deleted_at`, `client_event_id`) — không lưu lịch sử từng lần gõ; giữ `exercise_version` qua các lần sửa chính tả để không mất bài cũ, dùng `deleted_at` khi reset bài làm.
- **`user_ebook_bookmarks`** *(Chặng 4)*: đánh dấu trang/khối và ghi chú cá nhân.

---

## 2. Hợp đồng bảo mật PowerSync, Ngân sách & Hợp nhất ghi Offline (EB9, EB14)

### 2.1 Ma trận quyền & 3 luồng PowerSync (`powersync/sync-config.yaml`)
Tham số subscription PowerSync (`ebook_id`, `language_id`) do client gửi lên — vì vậy **thư viện cá nhân chỉ là lựa chọn tải về, không chứng minh quyền đọc**. Mọi nhánh của `ebook_catalogue` và `ebook_content` **bắt buộc dùng chung điều kiện hiển thị của toàn bộ các cấp cha liên quan** (tương tự `is_visible` và lọc theo cha của `Stories` trong `powersync/sync-config.yaml`):

- **Phạm vi baseline Chặng 2a:** baseline Chặng 2a **chỉ hỗ trợ `access_mode = 'public_authenticated'`** (mọi tài khoản đã đăng nhập); mọi giá trị `access_mode` khác bị từ chối mặc định trong cả Sync Stream lẫn RLS. Việc mở quyền theo lớp ngay ở Chặng 2a (nếu chủ dự án yêu cầu) là **yêu cầu thay đổi phạm vi phải duyệt trước khi khóa WBS Chặng 2a** (và bổ sung bảng quyền lọc theo `auth.user_id()`).
- **Quyền phía Admin & ghi dữ liệu người học (RPC + RLS):** đọc/ghi `ebook_chapter_drafts` và lệnh xuất bản chỉ cho vai trò soạn học liệu/admin; mọi RPC ghi tiến độ/bài làm lấy `user_id` từ phiên đăng nhập (`auth.uid()`), không tin `user_id` client gửi lên.
- **Luồng 1 — `ebook_catalogue` (tự đồng bộ nhẹ cho mọi tài khoản đăng nhập):**
  - Mọi nhánh (`ebook_series`, `ebooks`, `ebook_translation_languages`, `ebook_deck_links`, `ebook_chapters`) đều phải ràng buộc **đầy đủ trạng thái `published` và quyền `access_mode` của mọi cấp cha liên quan** (ví dụ gỡ xuất bản một `ebook_series` phải ẩn đồng thời sách, ngôn ngữ, `ebook_deck_links`, ảnh bìa và mục lục chương của bộ đó). `ebook_chapters` chỉ chiếu khi `published_revision_id IS NOT NULL` và không gồm `document_json`.
  - **`ebook_deck_links.is_visible` (chốt 2026-12-16):** cờ do DB duy trì, chỉ `true` khi **chính cuốn sách của liên kết** đang hiển thị, ở `access_mode = 'public_authenticated'`, và **chính cuốn đó** đang hiện ngôn ngữ `translation_language_id`. Trigger tính lại cờ khi ghi liên kết, khi sách đổi hiển thị hoặc `access_mode`, và khi ngôn ngữ dịch của sách được ghi hoặc xoá. Sync chỉ lọc `WHERE is_visible = true`; không lọc theo ngôn ngữ của sách khác (lỗi cũ: sách A ẩn ngôn ngữ X vẫn lộ liên kết X khi sách B hiện X).
- **Luồng 2 — `ebook_content` (chỉ đăng ký khi người dùng chủ động Tải về đọc ngoại tuyến):**
  - **Chính sách đọc trực tuyến mặc định (chủ dự án chốt 2026-12-15):** Kệ sách (`/ebooks`), trang chi tiết (`/ebooks/$ebookId`) và màn đọc chương (`/ebooks/$ebookId/chapters/$chapterId`) **mặc định đọc trực tuyến trực tiếp qua Supabase** (áp đủ bộ lọc hiển thị `status = 'published'`, `is_visible = true`, `access_mode = 'public_authenticated'`, `deleted_at IS NULL`). Việc mở đọc chương **tuyệt đối không tự động đăng ký (`streams.fetch`) luồng `ebook_content` về PowerSync**.
  - **Tải về / Gỡ tải ngoại tuyến rõ ràng:** Chỉ khi người dùng chủ động bấm **Tải về đọc ngoại tuyến** (tại trang chi tiết hoặc thanh tiêu đề trình đọc), client mới ghi `user_ebook_library` và gọi `streams.fetch(EBOOK_CONTENT_STREAM, { ebook_id }, EBOOK_LIBRARY_TTL_SECONDS)`. Khi bấm **Xóa bản tải về**, ứng dụng luôn mở `ConfirmDialog` xác nhận trước khi gắn `deleted_at` trên `user_ebook_library` và gọi `streams.evict(EBOOK_CONTENT_STREAM, { ebook_id })`. Khi mất mạng: sách đã tải mở đọc 100% từ PowerSync SQLite; sách chưa tải hiển thị trạng thái cần mạng kèm nút Thử lại và Quay lại.
  - **Chiếu nội dung chương (`ebook_chapter_revisions`):** giữ nguyên `id` thật của revision cùng `chapter_id`, nối bằng `ebook_chapters.published_revision_id = rev.id` (không đặt `chapter_id AS id` làm mất khóa revision thật) và ràng buộc trọn chuỗi `series.status = 'published' AND ebook.status = 'published' AND chapter.status = 'published'` + điều kiện quyền `access_mode` theo `auth.user_id()`.
  - **Chiếu bản dịch (`ebook_chapter_translation_revisions`):** bắt buộc thỏa mãn **đồng thời** chuỗi cha đã xuất bản + đúng `published_revision_id` + **ngôn ngữ `language_id` đang ở trạng thái `published` trong `ebook_translation_languages` của đúng cuốn `ebook_id`** (nếu gỡ một ngôn ngữ dịch khỏi danh mục, client gửi lại tham số `language_id` cũ lập tức không còn nhận được bản dịch đó).
  - **Vòng đời đăng ký & đổi ngôn ngữ:** bám đúng kiến trúc hiện có trong `apps/web/src/infrastructure/powersync/sync-streams.ts` (chỉ đăng ký `ebook_content` khi người dùng chủ động tải sách về thư viện ngoại tuyến với TTL dài và chủ động `evict` khi xóa bản tải về). Quy định rõ: khi cuốn sách chưa có bản dịch cho ngôn ngữ giao diện thì hiện thông báo thiếu bản dịch và vẫn đọc nguyên văn bình thường; khi đổi ngôn ngữ lúc offline thì hiển thị cảnh báo cần mạng để tải ngôn ngữ mới; khi xóa bản tải về thì giữ nguyên toàn bộ `user_ebook_answers` và tiến độ.
  - **Trạng thái nguồn dữ liệu khi đọc:** phân biệt rõ trạng thái *"Đã tải ngoại tuyến"* (`offline`, đang đọc từ bản PowerSync SQLite đã tải) với trạng thái *"Trực tuyến"* (`online`, đang đọc trực tiếp từ Supabase qua mạng, kèm nút tải nhanh về máy).
- **Luồng 3 — `user_ebook_data` (theo `auth.user_id()`):**
  - `user_ebook_library`, `user_ebook_book_progress`, `user_ebook_chapter_progress`, `user_ebook_answers` (tất cả đều lọc `user_id = auth.user_id()`).
- **Ma trận kiểm thử bảo mật bắt buộc trước Chặng 2a:** client tự truyền `ebook_id` chưa xuất bản / ngoài quyền; gỡ một `ebook_series` (kiểm tra mục lục, bìa, `ebook_deck_links` biến mất sạch); gỡ riêng một ngôn ngữ dịch rồi đăng ký lại bằng `language_id` cũ; tài khoản khác đọc/ghi bài làm; thu hồi quyền và kết nối lại sau khi offline. Ghi nhận rõ giới hạn thực tế: **không thu hồi tức thời bản đã đồng bộ trên máy khi đang mất mạng** (chỉ thu hồi khi kết nối lại).

### 2.2 Trần & Ngân sách PowerSync cần đo trên pilot
Theo tài liệu [Performance & Limits](https://docs.powersync.com/resources/performance-and-limits) và [Bucket Count](https://docs.powersync.com/sync/streams/bucket-count) của PowerSync (**đây là trần nền tảng, không phải ngân sách cho thiết bị yếu**):
- Trần kích thước dòng: **15 MB** cho cả dòng nguồn lẫn dòng sau biến đổi; mặc định **1.000 bucket** và **1.000 kết quả truy vấn tham số** (trước loại trùng) mỗi kết nối.
- **Bắt buộc đo ở Chặng 2a:** tổng byte UTF-8 của cả `document_json`, `translations_json` và **dòng sau biến đổi**, chi phí cập nhật 1 câu, thời gian parse JSON và RAM trên máy yếu để chốt ngưỡng nhập thấp hơn rất nhiều so với trần 15 MB. Nếu vượt ngưỡng sẽ chia nhỏ theo trang/nhóm khối có manifest kiểm đủ; tính tổng số bucket cộng gộp với mọi luồng hiện có của app và dùng cột chiếu `ebook_id` + cờ hiển thị do DB duy trì nếu truy vấn con quá tốn.

### 2.3 Hợp nhất ghi offline & Đồng bộ mã nguồn
- **Bài làm chỉ ghi qua RPC (chốt 2026-12-16):** `authenticated` không có quyền `INSERT`/`UPDATE` trực tiếp trên `user_ebook_answers`; mọi đường ghi (đọc trực tuyến và hàng đợi tải lên PowerSync) gọi `fc_ebooks_record_answer_event`. Mỗi lần chọn, kiểm tra hay làm lại sinh một `client_event_id` (UUID) lưu cùng dòng trong SQLite và gửi kèm mỗi lần thử lại. RPC trả `{ id, status }`: `accepted` khi dòng được ghi, `conflict` khi máy chủ giữ một sự kiện mới hơn, `duplicate` khi sự kiện này đã được nhận trước đó; cả ba đều là xong, client không ghi lại. Biên nhận nằm ở bảng `user_ebook_answer_events` (`user_id`, `answer_id`, `client_event_id`, khoá chính ba cột; bật RLS, không cấp cho `authenticated`/`anon`, không đồng bộ xuống máy): sự kiện gửi lại trả `duplicate` mà không đụng dòng, nên một lần gửi lại muộn không thể đè lên lần làm lại hay câu trả lời của máy khác ghi sau nó. Dòng lưu trên máy trước khi có `client_event_id` được tải lên với mã cố định `legacy:<client_event_at>:<answer|check|reset>`. Tombstone luôn có `deleted_at = client_event_at`, và giữ nguyên `revision_id`, `answer_json` đang lưu. Hàm cũ `fc_ebooks_upsert_answer` (trả `text` là id) vẫn giữ nguyên chữ ký và kiểu trả về cho bản web đang chạy trong lúc chuyển đổi; nó dùng chung logic ghi nhưng không có biên nhận. Thứ tự triển khai: migration lên DB trước, rồi bản web gọi hàm mới.
- **Phạm vi lỗi vĩnh viễn:** đường trực tuyến (`ebook-answer-rpc.ts`, `isPermanentPostgrestError`) coi `22xxx`, `23xxx`, `42xxx` và `PGRST1xx`/`PGRST2xx` là lỗi vĩnh viễn: báo lỗi, không lưu tạm vào máy. Hàng đợi PowerSync (`isPermanentUploadError`) chỉ bỏ dòng với `22xxx`, `23xxx` và `42501`; mọi lỗi khác (kể cả `42xxx` khác `42501`, `PGRST*`) được thử lại. Lỗi mạng hay lỗi tạm ở đường trực tuyến thì lưu vào máy để tải lên sau, và với lệnh nhiều mục thì chỉ các mục máy chủ chưa nhận. Khi lệnh nhiều mục dừng giữa chừng (lỗi vĩnh viễn ở mục `k`, hoặc lỗi mạng rồi ghi máy cũng lỗi), lỗi mang danh sách mục chưa lưu (`k..n-1`) và giao diện chỉ hoàn lại các mục đó; các mục máy chủ đã nhận giữ nguyên.
- **Khe audio dùng chung theo `trackKey` (một chiều):** `trackKey` là khoá cấp sách. Chương đầu tiên khai báo một key thì sở hữu khe đó (`chapter_id` của chương). Khi chương thứ hai khai báo cùng key, khe thành dùng chung (`chapter_id = NULL`) chứ không chuyển chủ; khe dùng chung không tự trở về chủ cũ kể cả khi chương kia bỏ key. Media gắn cho khe dùng chung áp cho mọi chương dùng key đó; client và sync lọc `chapter_id IS NULL OR chapter_id = <chương>`.
- Mọi thao tác ghi tiến độ và bài làm đi qua phân loại trong `apps/web/src/infrastructure/powersync/upload-plan.ts` và thực thi RPC hợp nhất trong `apps/web/src/infrastructure/powersync/supabase-connector.ts` (`fc_ebooks_upsert_library`, `fc_ebooks_upsert_book_progress`, `fc_ebooks_upsert_chapter_progress`, `fc_ebooks_record_answer_event`), kèm bộ giải mã `answer_json` an toàn và test retry khi mạng gián đoạn:
  - **Không dùng `updated_at` bị server ghi đè** (tương tự `stories.md` STY-17): dùng thời điểm sự kiện phía client (`read_at` / `client_event_at`) được **kẹp giờ tương lai về giờ server** để chống lệch đồng hồ.
  - **Thứ tự hòa xác định:** với cùng khóa dòng, bản ghi có `client_event_at`/`read_at` mới hơn thắng; khi bằng nhau thì ưu tiên theo thứ tự xác định (`deleted_at IS NOT NULL` thắng nếu cùng thời điểm reset/bỏ sách, sau đó theo `revision_id` lớn hơn, cuối cùng theo `client_event_id` so chuỗi ổn định; máy chủ so `client_event_at` ở độ chính xác mili giây, bằng nhau hoàn toàn thì sự kiện đã lưu giữ nguyên và sự kiện tới sau nhận `conflict`). Tombstone `deleted_at` có thời điểm mới hơn luôn thắng bản ghi cũ tới muộn; thao tác làm lại sau reset tạo `client_event_at` mới hơn `deleted_at` sẽ khôi phục dòng (`deleted_at = NULL`).
  - `completion_pct` của chương hợp nhất theo quy tắc **lấy giá trị lớn nhất / hợp các mục đã hoàn thành**, độc lập với `read_at` của vị trí đọc gần nhất.
- **Giới hạn tin cậy của điểm tự chấm:** vì bài tập chấm trên máy để học offline, điểm tự chấm khi nối vào `Lớp học` (Chặng 4) phục vụ mục đích theo dõi luyện tập/hoàn thành bài tập về nhà, **không thay thế cơ chế thi chống gian lận**.
- **Checklist parity theo `AGENTS.md`:** mọi thay đổi bảng đồng bộ phải cập nhật trong cùng WP: publication (migration), `powersync/sync-config.yaml` (chọn cột tường minh, không `SELECT *`), `apps/web/src/infrastructure/powersync/schema.ts`, `READ_ONLY_TABLES`, `upload-plan.ts`, `supabase-connector.ts`, `rpc-names.ts` và `apps/web/src/infrastructure/powersync/schema-parity.contract.test.ts` (bao gồm cập nhật assertion tổng số bảng, hiện là 56 bảng). Chủ dự án trực tiếp triển khai `sync-config.yaml` lên PowerSync Cloud.

### 2.4 Phạm vi Media Offline ở Chặng 2 (Chủ dự án chốt 2026-12-15 — EB9)
- **Chặng 2:** đồng bộ **toàn bộ nội dung JSON, bản dịch, tiến độ và bài làm offline** qua PowerSync; **hình minh họa và audio nạp trực tuyến từ R2 khi có mạng** (khớp hiện trạng `Stories` và `Exams`).
- **Hạng mục hạ tầng dùng chung (Chặng 4):** dựng **tầng cache media offline đa nền tảng** (Web Cache Storage + `@capacitor/filesystem` cho Android/iOS, hàng đợi tải/xóa dung lượng, custom domain + CORS `GET` trên R2) dùng chung cho cả **Ebook + Truyện + Luyện thi**.

---

## 3. Chính sách Cloudflare R2 trong phạm vi Ebook (EB11)

- **Giới hạn định dạng của Ebook:** trong phạm vi Ebook chỉ sử dụng **ảnh raster (PNG/WebP/JPEG)** và **audio (MP3/M4A/Opus…)** trên R2 (kho media chung của MemoX vẫn hỗ trợ PDF/video theo [`media-r2.md`](../../../runbooks/media-r2.md)). **Tuyệt đối không mở `image/svg+xml`** trên R2 (giữ nguyên luật chống XSS của `media_type_rules`). Mọi SVG trang trí/primitive nằm trong mã nguồn `@memox/ebook-templates`; sơ đồ tương tác dùng ảnh nền raster R2 + lớp nhãn tọa độ trong JSON.
- **Bảo vệ tài nguyên sách hạn chế quyền (Chủ dự án chốt 2026-12-15):** giữ mô hình bucket công khai `studybloom-media-public` với tên tệp UUID khó đoán theo `media-r2.md` (không sửa Edge Function `media` để cấp URL ký kiểm quyền; ghi nhận rõ ai đã biết URL công khai vẫn tải được). Khóa truy cập sách thực hiện ở **Sync Stream PowerSync + DB/RLS**.
- **Tải URL media phía client:** màn đọc Ebook phải tải URL theo từng trang, khử trùng ID và chia lô tối đa **200 ID/lần** gọi `read-urls` (không gọi lẻ từng ID như `use-media-urls.ts` hiện tại); màn Preview bản nháp trong Admin dùng cơ chế làm mới URL ký ngắn hạn riêng của luồng draft.

---

## 4. Tiền đề bắt buộc trước Chặng 2: Nâng cấp Quản lý Media hệ thống theo Module & Đối tượng (EB12)

> **Yêu cầu chủ dự án (2026-12-15):** Nâng cấp hệ thống quản lý media trước khi sản phẩm hóa Ebook lên Admin/DB/R2 (Chặng 2a).

### 4.1 Hiện trạng thực tế và vấn đề cần giải quyết
Đối chiếu `supabase/migrations/20261120100800_create_media_tables.sql`, `fc_media_list_media_page.sql`, `fc_media_begin_upload.sql`, `fc_media_guard_media_assets_{exam,story}_trigger.sql` và `apps/web/src/features/media/domain/media-table.ts`:
- Bảng `public.media_assets` hiện có các ràng buộc chặt về `owner_user_id`, `owner_org_id`, `purpose = 'avatar'`, `status` và RLS; danh sách `/admin/content/media` hiện chỉ liệt kê **tệp hệ thống** (`fc_media_list_media_page`) dưới dạng bảng phẳng với 2 bộ lọc (`kind`, `state`).
- Bảo vệ xóa/gỡ hiện tách rời qua hai trigger miền (`fc_media_guard_media_assets_exam_trigger`, `fc_media_guard_media_assets_story_trigger`), trong khi `curated_cards` hiện không có cột media trực tiếp.
- `fc_media_begin_upload` giới hạn **20 vé đang mở mỗi người**, và PostgreSQL + R2 **không có giao dịch chung** (`media-r2.md`).

### 4.2 Thiết kế nâng cấp (Giới hạn nghiêm ngặt cho Tệp hệ thống)

1. **Phạm vi áp dụng tuyệt đối — Chỉ cho tệp hệ thống:**
   - EB12 **chỉ áp dụng cho tệp hệ thống** (`owner_user_id IS NULL AND owner_org_id IS NULL AND purpose IS NULL`).
   - **Tuyệt đối loại trừ** media cá nhân của giáo viên, media tổ chức và ảnh đại diện (`purpose = 'avatar'`) khỏi backfill `shared`, chỉ báo dùng chung và thao tác xuất bản hàng loạt. **Không tái sử dụng cột `purpose` làm `module`.** Giữ nguyên quota, audit log, phân quyền vai trò và các hàm `fc_media_*` hiện hành trong `supabase/functions/media/core/database.ts`.
2. **Tách rạch ròi Ngữ cảnh tải lên (`upload_context`) khỏi Quan hệ tham chiếu sử dụng (`media_asset_usages` N:N):**
   - **Lớp 1 — Ngữ cảnh tải lên (`upload_context`):** lưu `module` (`'exams' | 'stories' | 'ebooks' | 'curated' | 'shared'`) cùng ngữ cảnh đối tượng nơi tải lên để phân nhóm và lọc trên UI Admin. Việc lọc và phân trang theo module/đối tượng phải chạy **phía SQL trước `LIMIT`** (không lọc ở client sau khi đã `LIMIT`). Khóa vật lý trên R2 vẫn giữ nguyên `<uuid>.<ext>`.
   - **Lớp 2 — Bảng tham chiếu sử dụng N:N (`media_asset_usages` có kiểm toàn vẹn hoặc bảng nối FK từng miền):** ghi nhận chính xác `(media_asset_id, domain, entity_type, entity_id, revision_id?, role, usage_state)` vì một ảnh có thể dùng ở nhiều chương hoặc vẫn còn cần cho một lượt thi của đề đã đóng. Quy định rõ cơ chế tự động cập nhật `media_asset_usages` mỗi khi sửa, xóa, gỡ xuất bản hoặc tái xuất bản ở `Stories` và `Exams` sau backfill; **chỉ được thay thế các trigger guard cũ của Exam/Story khi lớp bảo vệ mới bao phủ tương đương cả các lượt xem lại đề đã đóng** (`fc_exams_check_media_in_use`, `fc_stories_check_media_in_use`).
   - Với Ebook, danh sách tham chiếu được **tính tự động từ JSON đã xác thực + bìa sách** và cập nhật **trong cùng transaction lưu nháp/xuất bản**, phân biệt rõ 3 trạng thái tham chiếu (*revision đang xuất bản hiện hành*, *revision lịch sử còn cần media cho bài làm/review*, và *bản nháp* — tránh khóa vĩnh viễn tài nguyên chỉ vì một revision cũ đã bị thay thế). Bổ sung **trigger guard phía DB cho Ebook** thực hiện **cả hai**: chặn xóa/gỡ asset đang được dùng **và** khóa chống gỡ đồng thời trong lúc đang publish.
   - Kiểm quyền hiển thị tên đối tượng trong danh sách nơi sử dụng (usage) và phân biệt rõ **4 trạng thái** (không đánh đồng "chưa gắn" là "mồ côi"):
     1. *Chưa phân loại* (`upload_context` trống),
     2. *Chưa được dùng* (`usage = 0`),
     3. *Đang nằm trong bản nháp*,
     4. *Object mồ côi trên R2* (do `media_cleanup_tasks` xử lý).
   - Backfill dữ liệu hệ thống cũ có bước đối soát snapshot trước khi áp, ghi báo cáo các tệp chưa xác định nguồn (không giả định cột không tồn tại như `curated_cards`) và **không tự động xóa bất kỳ tệp nào**.
3. **Luồng tải lên & xuất bản hàng loạt gắn ứng viên bất biến, chịu lỗi giữa chừng (EB12):**
   - **Tải lên hàng loạt:** truyền ngữ cảnh (`module`, đối tượng) thông qua vé `media_uploads` hoặc phiên nhập có ID, kiểm lại quyền và đối tượng tại `complete-upload`. Client dùng hàng đợi tải có giới hạn concurrency (ví dụ ≤ 5–8 luồng, luôn dưới trần **20 vé mở/người** của `fc_media_begin_upload`), hỗ trợ retry từng tệp thất bại mà không tạo bản ghi trùng.
   - **Xuất bản hàng loạt gắn với bản ứng viên bất biến (tránh xung đột sửa nháp giữa chừng & không làm gián đoạn bản đang đọc):**
     - Mỗi lô xuất bản gắn chặt với một **bản chụp ứng viên bất biến (`candidate_hash` tính trên thân JSON + bản dịch + `schema_version`/`min_template_version` + manifest media)**, kèm **khóa idempotency** và **`expected_published_revision_id`** (con trỏ hiện tại trước khi xuất bản).
     - **Chỉ bản ứng viên nằm ở trạng thái nháp; `published_revision_id` hiện tại (nếu có) vẫn tiếp tục phục vụ người học bình thường** cho tới khoảnh khắc chốt thành công.
     - Trong pha xuất bản media: chỉ publish các asset trong manifest của bản ứng viên chưa ở trạng thái `published`, lưu tiến độ từng tệp để resume khi lỗi mạng/R2.
     - Trong pha chốt nguyên tử (DB transaction): khóa hàng chương và tập asset liên quan, **đối chiếu lại đúng `candidate_hash` và `expected_published_revision_id`** (nếu có editor khác vừa sửa chữ/đáp án làm lệch hash dù danh sách ảnh giữ nguyên → **dừng ngay và yêu cầu duyệt lại**, không công bố nhầm nội dung chưa duyệt), xác nhận toàn bộ asset bắt buộc đều hợp lệ và đã `published`, rồi tạo dòng `ebook_chapter_revisions` bất biến và chuyển `published_revision_id` trong cùng một transaction.
     - **Xử lý dọn dẹp khi lô thất bại / bị hủy:** với các asset *do chính lô này mới xuất bản* mà lô không chốt được, sau khi kiểm quyền sở hữu lô và xác nhận không có đối tượng nào khác đang dùng (`usage = 0`), phải **gỡ xuất bản qua luồng DB (`fc_media_unpublish_asset`) trước rồi mới xếp tác vụ dọn object trên R2 (`media_cleanup_tasks`)** (không chỉ đẩy task dọn object trong khi DB vẫn giữ `published`). **Tuyệt đối không gỡ tệp đã ở trạng thái `published` từ trước lô này hoặc đang được đối tượng khác sử dụng.**
4. **Kịch bản nghiệm thu EB12:**
   - **Trước Chặng 2a (nghiệm thu hạ tầng chung trên Stories/Exams):** lô > 20 tệp, lỗi giữa lô rồi chạy tiếp, hai editor thao tác đồng thời, gỡ rồi xuất bản lại.
   - **Ở Chặng 2a (nghiệm thu riêng cho Ebook sau khi có bảng chương/revision):** hai editor sửa chữ nhưng giữ nguyên danh sách ảnh trong lúc đang publish lô, lỗi ngay sau asset cuối cùng, gọi lại sau khi commit thành công nhưng client mất phản hồi (kiểm idempotency), và đảm bảo người học đang đọc bản cũ không bị gián đoạn.

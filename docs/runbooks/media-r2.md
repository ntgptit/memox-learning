# Media library trên Cloudflare R2 (WBS 8.2)

Ảnh, âm thanh, PDF và video của học liệu nằm ở Cloudflare R2, không còn ở Supabase Storage. PostgreSQL vẫn là nguồn sự thật về metadata, vai trò và trạng thái xuất bản. Trình duyệt không giữ khoá R2 lẫn service-role: mọi thao tác đi qua Edge Function `media`.

Mã: migration [`20261120100800_create_media_tables.sql`](../../supabase/migrations/20261120100800_create_media_tables.sql), [`20261120102400_create_media_functions.sql`](../../supabase/migrations/20261120102400_create_media_functions.sql) và [`20261120103700_add_media_triggers_and_policies.sql`](../../supabase/migrations/20261120103700_add_media_triggers_and_policies.sql), Edge Function [`supabase/functions/media/`](../../supabase/functions/media/), màn hình `apps/web/src/features/admin/components/content-media-panel.tsx` và `data/media-admin.ts`. Kịch bản rollback `supabase/rollbacks/` không còn trong repo sau khi gộp migration theo bố cục v1.

## Kiến trúc

```
Trình duyệt ──JWT──► Edge Function "media" ──service_media_* (service_role)──► PostgreSQL
     │                      │  (giữ khoá R2, kiểm role bằng DB)
     │ PUT (URL ký, 5 phút) └──S3 API──► R2: studybloom-media-draft (private)
     └────────────────────────────────────► R2: studybloom-media-public (domain riêng + CDN)
```

| Bucket | Chứa | Truy cập |
|---|---|---|
| `studybloom-media-draft` (private) | `uploads/<id>` (kiểm duyệt tạm), `<id>.<đuôi>` của mọi tệp (bản gốc, kể cả sau khi xuất bản) | chỉ editor, qua URL ký ngắn hạn do function cấp |
| `studybloom-media-public` | bản sao `<id>.<đuôi>` của mọi tệp đã xuất bản | domain riêng qua CDN Cloudflare, tên tệp là UUID |
| `memox-story-editions` (private) | `v1/<sha256>.json`: chữ của một chương truyện ở một ngôn ngữ (mục "Bản đọc của truyện") | người đọc đã đăng nhập, qua URL ký ngắn hạn do function cấp |

Giao diện chỉ ẩn/hiện; quyền thật do DB quyết định. Hàm `service_media_*` chỉ cấp cho `service_role`, nhận `p_actor` là người đã được function xác thực từ JWT (qua auth server) và kiểm lại vai trò (`admin`, `super_admin`, `editor`) trong `user_roles`. Không giá trị nào trình duyệt gửi (vai trò, kích thước, loại, trạng thái, kiểu phân phối) được tin.

## Quy tắc nghiệp vụ (giữ nguyên từ WBS 8.2)

- Chỉ xoá được bản nháp. Người học chỉ đọc tệp đã xuất bản. Mọi bước ghi audit log, kèm đúng người thao tác. Tệp không còn gắn nguồn (cột `source_id` đã bỏ).
- Giới hạn tập trung ở bảng `media_type_rules` (admin đổi giới hạn, thêm loại MIME với định dạng đã kiểm được, xoá loại chưa có tệp ở trang Danh mục → Quy tắc media; định dạng kiểm nội dung mới cần code `core/sniff.ts` và migration; function và màn hình đều đọc từ đây). Loại MIME bị ràng với định dạng: ràng buộc `media_type_rules_mime_matches_format` chỉ nhận một bảng cố định định dạng → MIME và phần trước `/` phải là loại tệp (ADM-CAT-06), nên `text/html`, `image/svg+xml` hay `application/javascript` không thành quy tắc được dù có chữ ký PNG. Đuôi tệp bị ràng với định dạng theo cách tương tự (ràng buộc `media_type_rules_extension_matches_format`, ví dụ `jpeg` nhận `jpg` và `jpeg`, `ogg` nhận `ogg` và `oga`), vì khoá công khai là `<id>.<đuôi>`; function giữ bảng đuôi ở `EXTENSIONS_BY_FORMAT` và `complete-upload` từ chối quy tắc có đuôi lệch. Function giữ cùng bảng ở `core/media-types.ts` (test so với migration) và từ chối loại ngoài bảng ở `upload-url`, ở `complete-upload` và trước khi chép sang bucket công khai, phòng khi DB thiếu ràng buộc. Giới hạn mới áp cho mọi lượt tải chưa hoàn tất, kể cả lượt đang tải dở (kiểm cả ở `upload-url` lẫn `complete-upload`). Giới hạn ban đầu: ảnh 5 MB (png, jpg, webp), âm thanh 20 MB (mp3, m4a, wav, ogg), PDF 10 MB, video 100 MB (mp4, webm).

**Quyết định của chủ dự án (đã chốt):** mọi tài nguyên trong thư viện media là tài nguyên công khai, nên **không kiểm giấy phép khi xuất bản media** (và cũng không kiểm cho bộ thẻ mẫu) và không có kiểu phân phối "chỉ thành viên": xuất bản một tệp là đưa nó ra bucket công khai sau CDN. (Trước đây nguồn có giấy phép `unknown` chặn xuất bản; quy tắc đó đã bỏ, cả cho bộ thẻ mẫu, và media không còn chọn nguồn khi tải lên.) Hệ quả: ai biết URL (UUID khó đoán) đều tải được tệp đã xuất bản, kể cả người chưa đăng nhập.

## Luồng

**Tải lên.** (1) `upload-url`: function kiểm vai trò, loại, kích thước khai báo theo giới hạn của loại đó, tối đa 20 vé mở mỗi người; DB tạo vé một-lần, id và key do server chọn (`uploads/<id>`); function trả URL PUT hết hạn sau 300 giây, có ký `Content-Type`. (2) Trình duyệt PUT thẳng lên R2. (3) `complete-upload`: function `HEAD` để lấy dung lượng và loại R2 lưu, đọc 4 KB đầu và nhận diện định dạng theo chữ ký nội dung (`core/sniff.ts`), chỉ sao chép sang key cuối `<id>.<đuôi>` nếu mọi thứ khớp, rồi DB đối chiếu lại (`service_media_complete_upload`) và tạo dòng `media_assets`. Sai một điều kiện (dung lượng khác khai báo, quá giới hạn, loại lưu khác vé, nội dung không đúng định dạng, nguồn bị lưu trữ) thì vé thành `failed`, không có asset, object bị xoá (không xoá được thì xếp hàng xoá).

**Xuất bản.** Function lập kế hoạch (`prepare`, không đổi gì) → sao chép sang bucket công khai (Cache-Control 1 giờ) → `commit` trong DB. Commit lỗi thì xoá bản sao công khai (không xoá được thì xếp hàng).

**Gỡ xuất bản và xoá.** DB đổi trước, nên ứng dụng ngừng cấp URL ngay. Những gì R2/CDN còn giữ xếp vào bảng `media_cleanup_tasks` (xoá object công khai, xoá object riêng, xoá cache CDN), function chạy ngay và nhắc lại cho đến khi xong. Xoá dòng trước: tệp còn câu hỏi dùng (khoá ngoại `media_id`) bị từ chối (`23503`) mà không đụng R2.

**Đọc nhiều tệp** (`read-urls`, WBS 9.5): nhận tối đa 200 `id`, trả `{ urls: { <id>: <URL công khai> } }` cho những tệp **đã xuất bản**; tệp nháp hoặc không tồn tại bị bỏ khỏi kết quả (không báo lỗi, không lộ là có bản nháp). Màn làm bài thi gọi một lần cho mọi tệp của lượt. Đã deploy lên dự án Supabase thật 2026-11-11 (phiên bản 8 của function; đọc lại và so từng file với repo). Tệp mà một phiên bản đề dùng không gỡ xuất bản được khi phiên bản đó đang mở hoặc có lượt làm (`23514`, migration `20261111080000`, cả qua function lẫn sửa thẳng bảng); phiên bản đã đóng mà không ai làm thì tệp gỡ được.

**Dọn dẹp** (`cleanup`): hết hạn vé chưa hoàn tất và xoá `uploads/<id>`, chạy lại các task còn mở, xoá object mồ côi (bucket công khai quá 10 phút không có xuất bản nào bảo chứng; `uploads/` và key cuối quá 1 giờ không có vé/asset). An toàn khi chạy lặp và chạy song song.

**Media riêng của giáo viên (WBS-EDU-BE-013, migration `20261114120000_edu_personal_media`).** `upload-url` nhận thêm `space: "personal"` (bỏ trống hoặc `"system"` là thư viện hệ thống như cũ; giá trị khác là 400). DB quyết định quyền: tải vào không gian riêng cần vai trò `teacher`, hoặc người đó đang sở hữu đề/nhóm câu hỏi (E30); chủ của vé là người gọi đã xác minh, không lấy từ trình duyệt. Tệp riêng không bao giờ xuất bản (`service_media_prepare_publish`/`commit_publish` trả 42501, ràng buộc `media_assets_personal_never_published`), nên chỉ nằm ở bucket nháp và đọc bằng URL ký ngắn hạn; `read-url`/`read-urls` chỉ cấp cho chủ (editor, giáo viên khác, học viên không thấy, như tệp không tồn tại). Chủ tự xoá tệp của mình (chỉ xếp hàng xoá object nháp); thư viện admin (`editor_list_media`) chỉ liệt kê tệp hệ thống, giáo viên liệt kê tệp của mình qua `my_list_media()`. Tệp riêng không ghi `admin_audit_logs`. Học viên đọc media của đề riêng đã xuất bản: BE-018.

**Ảnh đại diện (migration `20261118231326_user_avatars`).** `upload-url` nhận thêm `space: "avatar"`: mọi tài khoản đăng nhập, chỉ ảnh, tối đa 1 MiB, một dòng `media_assets` có `purpose = 'avatar'`, ở bucket nháp, không xuất bản, ngoài hạn mức. Chủ tài khoản và admin đọc bằng `read-url` (URL ký). Gắn ảnh vào tài khoản bằng RPC `set_my_avatar`; `cleanup` xoá ảnh không được gắn sau một giờ và chạy các tác vụ xoá object của ảnh bị thay hoặc gỡ.

**Hạn mức media riêng (WBS-EDU-BE-014, migration `20261114130000_edu_media_quota`).** Mỗi giáo viên một dòng `media_quota_usage` (tệp + lượt tải đang mở). Giới hạn là setting `limits.personal_media_bytes` (byte, admin đổi ở màn Cài đặt hệ thống, có hiệu lực ngay; giá trị đầu 500 MB). `upload-url` giữ chỗ bằng dung lượng khai báo qua một câu `update … where used_bytes + n <= limit` (hai lượt tải đồng thời không vượt được, `scripts/test-db.sh` kiểm bằng hai phiên); `complete-upload` đổi chỗ giữ thành tệp, lượt bị từ chối hoặc hết hạn trả lại, xoá tệp trừ đi. Vượt hạn mức: SQLSTATE 53100 → function trả 409 `quota_exceeded`. `cleanup` chạy thêm `service_media_reconcile_quota()` tính lại từ tệp và lượt đang mở, báo `quotaFixed`. Giáo viên đọc mức đã dùng qua `my_media_quota()`. Media hệ thống không có hạn mức; hạn mức trung tâm: 11.5.

## Bảo đảm và giới hạn (nói thẳng)

- R2 không ép `Content-Length` của URL ký. Vì vậy dung lượng được kiểm ở ba chỗ: lúc cấp URL (theo giới hạn của loại), sau khi tải (`HEAD`: phải đúng khai báo và không quá giới hạn), và object vi phạm bị xoá. Người cầm URL còn hiệu lực vẫn có thể ghi một object lớn hơn vào `uploads/<id>` trong tối đa 5 phút trước khi bị phát hiện và xoá; bù lại bằng quy tắc vòng đời bên dưới.
- Nhận diện theo nội dung chỉ xác nhận chữ ký của container (PNG, JPEG, WebP, WAV, OGG, MP3, MP4/M4A với brand cho phép, WebM, PDF). Không giải mã media, không quét mã độc hay script trong PDF.
- URL ký chỉ dùng đúng một object, một method, đúng `Content-Type`, hết hạn sau 300 giây; key do server tạo và tệp cuối không bao giờ là đích của URL ghi, nên không ghi đè được tệp đã duyệt.
- Tệp công khai nằm sau CDN: gỡ xuất bản xoá object và xoá cache CDN theo URL nếu có `CF_ZONE_ID` + `CF_API_TOKEN`. Không có hai biến này thì URL cũ có thể còn truy cập được tối đa 1 giờ (`max-age=3600`); function báo trong log và trả `cleanupPending`/cảnh báo khi purge lỗi.
- R2 và PostgreSQL không có giao dịch chung. Thứ tự tác động bảo đảm không bao giờ có asset trỏ vào object chưa được kiểm, không bao giờ có tệp công khai mà DB đã gỡ nhưng bị quên (task nhắc lại đến khi xong), và object mồ côi do lỗi giữa chừng được dọn.

## Thiết lập (cần quyền Cloudflare, làm một lần)

1. **Bucket:** tạo `studybloom-media-draft` và `studybloom-media-public` trong R2. Với `studybloom-media-public`, gắn **custom domain** (ví dụ `media.<tên miền>`) và bật cache; không dùng `r2.dev` cho production.
2. **API token R2** (S3 credentials) có quyền Object Read & Write chỉ trên hai bucket này.
3. **CORS** cho cả `studybloom-media-draft` (trình duyệt PUT thẳng lên) — thay origin bằng domain app:
   ```json
   [{ "AllowedOrigins": ["https://app.example.com"], "AllowedMethods": ["PUT", "GET"], "AllowedHeaders": ["content-type"], "MaxAgeSeconds": 600 }]
   ```
   Bucket công khai nếu cần phát cho `<audio>`/`<video>` từ app thì thêm `GET` cho origin đó.
4. **Vòng đời (Object lifecycle)** cho `studybloom-media-draft`: quy tắc xoá object có prefix `uploads/` sau 1 ngày (lưới an toàn cho object do URL ký bị lạm dụng, bổ sung cho `cleanup`) và huỷ multipart chưa xong sau 1 ngày.
5. **Secret của Edge Function** (không đặt trong repo, không đặt biến `VITE_*`):
   ```bash
   supabase secrets set R2_ACCOUNT_ID=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
     MEDIA_PUBLIC_BASE_URL=https://media.example.com \
     MEDIA_ALLOWED_ORIGINS=https://app.example.com \
     MEDIA_CLEANUP_SECRET=$(openssl rand -hex 32) \
     CF_ZONE_ID=... CF_API_TOKEN=...        # tuỳ chọn: xoá cache CDN ngay khi gỡ xuất bản
   # tuỳ chọn: R2_BUCKET_DRAFT, R2_BUCKET_PUBLIC (mặc định studybloom-media-draft / studybloom-media-public)
   ```
   `CF_API_TOKEN` chỉ cần quyền *Cache Purge* của zone chứa domain media. `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY` do nền tảng cấp.
6. **Header của domain media** (Cloudflare Transform Rule): `X-Content-Type-Options: nosniff`.
7. **Triển khai:** áp migration (`supabase db push`), rồi `supabase functions deploy media` (giữ `verify_jwt` bật). Migration từ chối chạy nếu `media_assets` còn dòng (xem Dữ liệu cũ).
8. **Lịch dọn dẹp** (ví dụ mỗi 15 phút), bằng pg_cron + pg_net hoặc scheduler bất kỳ gọi:
   ```bash
   curl -X POST "$SUPABASE_URL/functions/v1/media" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
     -H "x-cleanup-secret: $MEDIA_CLEANUP_SECRET" -H 'content-type: application/json' -d '{"action":"cleanup"}'
   ```
   Nếu chưa đặt lịch thì editor/admin vẫn chạy được `cleanup` thủ công; task xoá của lần gỡ xuất bản/xoá gần nhất vẫn chạy ngay khi thao tác.

## Trạng thái triển khai trên dự án Supabase (2026-11-10)

- Migration `20261111000000_media_r2` và `20261111010000_curated_deck_publish_without_licence` đã áp. Đã kiểm sau khi áp: `media_type_rules` có 10 dòng, có 17 hàm `service_media_*`, `authenticated` không gọi được hàm `service_*`, `media_assets.source_id` đã bỏ, hàm xuất bản bộ thẻ mẫu không còn chặn giấy phép `unknown`.
- Edge Function `media` đã deploy (version 1, `verify_jwt` bật). Gọi thử thì nhận 503 "not configured". Log `media.not_configured` báo **thiếu `MEDIA_PUBLIC_BASE_URL` và `MEDIA_ALLOWED_ORIGINS`**.
- Không bị báo thiếu: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. `MEDIA_CLEANUP_SECRET` hoặc chưa đặt, hoặc đã đặt và đủ 32 ký tự. `CF_ZONE_ID`/`CF_API_TOKEN` hoặc đặt đủ cả hai, hoặc không đặt cái nào. Chưa biết khoá R2 có đúng không: phải đặt xong hai biến trên thì function mới gọi tới R2.
- Đã tạo bucket `studybloom-media-draft` và `studybloom-media-public` (vị trí ENAM, chưa bật public access, chưa có CORS và lifecycle). Bucket cũ `study-bloom` không được dùng. Web app ở `https://study-bloom-mu.vercel.app`.

### Đổi domain production (2026-12-22 → 2026-12-26)

- 2026-12-22: App chuyển sang `https://memox-learning.vercel.app`. `MEDIA_ALLOWED_ORIGINS` đã có domain mới, domain cũ và hai origin của app native (preflight đo đúng).
- 2026-12-26: App chuyển hẳn sang **Cloudflare Workers Static Assets** (`https://memoxlearning.com`, `https://www.memoxlearning.com`; bản Vercel tạm dừng). Chủ dự án đã cập nhật `MEDIA_ALLOWED_ORIGINS` và CORS của bucket `studybloom-media-draft` cho cả hai origin mới. Các phép đo lịch sử bên dưới làm với domain cũ.

### Kiểm tra sau khi đặt secret (2026-11-11)

- Function nạp đủ cấu hình (hết 503). Preflight CORS từ `https://study-bloom-mu.vercel.app` trả 204 với đúng `access-control-allow-origin`. Gọi bằng khoá anon trả 401 `unauthenticated` (đúng thiết kế).
- `cleanup` bằng `x-cleanup-secret` trả 200: `expiredUploads 0`, `tasksDone 0`, `orphansDeleted` toàn 0, `cdnPurgeConfigured false`. Đường này `list` cả bucket công khai lẫn bucket nháp (`uploads/` và gốc) trên R2, nên **khoá R2 được R2 chấp nhận với cả hai bucket** (mục BLOCKED 1 và 9 chỉ mới chạm phần `list`, chưa kiểm chữ ký presign PUT, CORS thật, copy, CDN).
- Tải lên thật bằng curl với tài khoản editor tạm (đã xoá sau khi thử): `upload-url` → PUT thẳng lên R2 bằng URL ký (200) → `complete-upload` (200). Tệp `<uuid>.png` xuất hiện trong `studybloom-media-draft` (chủ dự án xác nhận trên Dashboard), `uploads/` trống. Sau đó `delete` xoá asset và cả ba tác vụ dọn R2 xong (`cleanupPending:false`). Đã kiểm chứng: BLOCKED 1 (chữ ký presign PUT) và 4 (`CopyObject` trong bucket nháp; chưa kiểm sang bucket công khai).
- Xuất bản và gỡ xuất bản với R2 thật (editor tạm, đã xoá): `publish` chép sang `studybloom-media-public` và trả URL dạng `https://pub-….r2.dev/<id>.png` (`MEDIA_PUBLIC_BASE_URL` đang là URL r2.dev). Tải về từ URL đó khớp từng byte với tệp gốc, `Content-Type: image/png`, `Cache-Control: public, max-age=3600`. `unpublish` rồi URL trả 404; `delete` xong, không còn tác vụ mở. Đã kiểm chứng thêm: BLOCKED 4 (copy sang bucket công khai, đặt đúng Content-Type và Cache-Control) và phần xoá của 5 (không có CDN purge).
- r2.dev chỉ để thử: Cloudflare giới hạn tốc độ, không có cache CDN. Production cần tên miền riêng, đổi `MEDIA_PUBLIC_BASE_URL` và đặt `CF_ZONE_ID`/`CF_API_TOKEN`.
- CORS và lifecycle của bucket nháp (2026-11-11): preflight tới R2 với origin `https://study-bloom-mu.vercel.app` cho PUT, header `content-type` trả 204 với đúng `Access-Control-Allow-Origin`; origin lạ bị 403. PUT có `Origin` như trình duyệt trả 200 kèm `Access-Control-Allow-Origin`, GET tệp thật cũng vậy. Rule lifecycle "Clean up the trash" chỉ áp cho `uploads/` (PUT vào `uploads/` có `x-amz-expiration`, khoảng 2 ngày); tệp thật `<id>.png` không có `x-amz-expiration`, tức không bị xoá tự động. Rule huỷ multipart chưa xong không kiểm được từ bên ngoài.
- Ca biên với R2 thật (2026-11-11, editor tạm, đã xoá cùng các vé thử):
  - BLOCKED 2: PUT với `Content-Type: image/jpeg` vào URL ký cho `image/png` → R2 trả 403 `SignatureDoesNotMatch`.
  - BLOCKED 3: PUT bằng URL ký sau 310 giây → 403 `ExpiredRequest`.
  - BLOCKED 6: tệp HTML 70 byte khai báo `image/png` → `complete-upload` trả 422 `content_mismatch`, không có asset, không còn tác vụ xoá treo.
  - BLOCKED 7: khai báo 70 byte, gửi 270 byte → 422 `size_mismatch`. Khai báo ảnh 6 MB (giới hạn 5 MB) và loại `text/html` bị từ chối ngay ở `upload-url` (422, `23514`). Từ migration `20261212220000` điều này không còn phụ thuộc vào việc bảng chưa có dòng `text/html`: ràng buộc của bảng chặn quy tắc đó, và function từ chối loại ngoài `core/media-types.ts` trước khi hỏi DB.
  - BLOCKED 8 (một phần): vé đã PUT nhưng không hoàn tất, sau 15 phút `cleanup` báo `expiredUploads: 3`, vé chuyển `failed: expired`, không còn tác vụ xoá treo. Chưa kiểm xoá object mồ côi không có vé (cần chờ 1 giờ hoặc ghi thẳng vào bucket).
- Chưa kiểm: CDN purge (cần tên miền riêng và `CF_ZONE_ID`/`CF_API_TOKEN`), `Range` cho video, xoá object mồ côi không có vé.
- Lưu ý: R2 trả `x-amz-expiration ... rule-id="Clean up the trash"` cho tệp trong bucket nháp: có lifecycle rule xoá object sau khoảng 2 ngày. Cần kiểm rule chỉ áp cho prefix `uploads/`, nếu không sẽ xoá cả tệp nháp thật.

## Dữ liệu cũ và rollback

Kiểm tra thực tế trên dự án Supabase ngày 2026-11-10 (chỉ đọc): `storage.objects` 0 dòng, `media_assets` 0 dòng, bucket `content-media` còn trống, ba bảng `questions`, `question_groups`, `question_options` có khoá ngoại `media_id → media_assets` (migration chỉ `ALTER`, không tạo lại bảng). Vì vậy chuyển trực tiếp.

- Migration chạy một lệnh kiểm đầu tiên: có dòng trong `media_assets` thì dừng với `55000`, không đổi gì (`scripts/test-db.sh` kiểm điều này). Nếu về sau có dữ liệu thật, phải chép tệp sang R2, đặt lại key và xây migration dữ liệu riêng trước khi áp.
- Migration không xoá bucket `content-media` của Supabase, chỉ bỏ policy của nó (bucket trở nên không ai đọc được). Xoá bucket là việc thủ công khi chắc chắn không cần.
- **Rollback:** `supabase/rollbacks/20261111000000_media_r2.down.sql` (đã xoá khỏi repo cùng thư mục `rollbacks/`, xem lịch sử git), chạy tay, chỉ khi thư viện trống và không có vé tải lên đang mở; rồi triển khai lại bản web trước. `pnpm test:db` áp rollback rồi chạy lại test của thiết kế cũ (`supabase/rollbacks/media-library.supabase-storage.test.sql`).

## Bản đọc của truyện (M42, WP 42.6)

Thiết kế: [`stories-editions.md`](../product/features/stories-editions.md), ED14–ED16 và §6.1. Chữ của mỗi chương theo từng ngôn ngữ là một object trong một bucket **riêng tư** thứ ba; database chỉ giữ mục lục (`story_chapter_editions`). Code: `supabase/functions/media/core/story-editions.ts`.

| | |
|---|---|
| Bucket | `memox-story-editions` (tên khác thì đặt `R2_BUCKET_STORY_EDITIONS`). Riêng tư: không custom domain, không `r2.dev`, **không đặt quy tắc vòng đời xoá object** (bucket nháp đang có một quy tắc như vậy; ở đây nó sẽ xoá bản đang phát hành) |
| Object | `v1/<sha256 của tài liệu>.json`, nén gzip, `Content-Type: application/json; charset=utf-8`, `Content-Encoding: gzip`, `Cache-Control: private, max-age=31536000, immutable` |
| `publish-story-editions` | cron (header `x-cleanup-secret`) hoặc editor đã đăng nhập. Một lượt lấy lô 10 dòng, dừng ở 4 MiB tài liệu hoặc 40 giây. Trả `{ published, superseded, failed, drained }` |
| `story-edition-urls` | người đọc đã đăng nhập; body `{ chapterIds: [1..200 UUID], languageId }`; trả `{ editions: [{ chapterId, languageId, hash, byteSize, url, expiresAt }] }`, URL `GET` ký hạn 300 giây |
| `cleanup` | thêm `storyEditionOrphansDeleted`: số object không còn dòng nào trỏ tới và cũ hơn một ngày đã xoá; `null` khi bucket này không hỏi được (phần còn lại của `cleanup` vẫn trả 200) |

### Thiết lập (chủ dự án, một lần, đúng thứ tự này)

Thứ tự có lý do: ba secret của Vault là công tắc. Có secret mà chưa có bucket hay chưa triển khai function thì mỗi phút tốn một lượt gọi thất bại.

1. **Bucket:** tạo `memox-story-editions`, để riêng tư.
2. **Token R2:** thêm bucket này vào quyền Object Read & Write của token mà `media` đang dùng.
3. **CORS** của bucket, cho các origin trong `MEDIA_ALLOWED_ORIGINS` (trình duyệt tải thẳng bằng URL ký):
   ```json
   [{ "AllowedOrigins": ["https://app.example.com"], "AllowedMethods": ["GET"], "MaxAgeSeconds": 600 }]
   ```
4. **Migration:** áp các migration của M42 (`20261226100000` tới `20261226101520`), rồi `select * from private.fc_stories_validate_chapter_editions()` phải trả 0 dòng. Lúc này mọi dòng mục lục đang chờ phát hành và cron chưa gọi gì (chưa có secret).
5. **Function:** `supabase functions deploy media` (giữ `verify_jwt` bật). `MEDIA_CLEANUP_SECRET` phải đã đặt (từ 32 ký tự): chưa đặt thì đường của cron bị tắt.
6. **Thử tay một lượt** trước khi bật cron:
   ```bash
   curl -X POST "$SUPABASE_URL/functions/v1/media" -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
     -H "x-cleanup-secret: $MEDIA_CLEANUP_SECRET" -H 'content-type: application/json' -d '{"action":"publish-story-editions"}'
   ```
   Mong đợi 200 với `published` lớn hơn 0 và `failed` bằng 0, và object `v1/….json` xuất hiện trong bucket.
7. **Ba secret của Vault** (SQL Editor), làm sau cùng. Từ lúc này cron tự gọi mỗi phút khi còn dòng chờ:
   ```sql
   select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/media', 'story_editions_publish_url');
   select vault.create_secret('<giá trị của MEDIA_CLEANUP_SECRET>', 'story_editions_publish_secret');
   select vault.create_secret('<một JWT của project mà cổng verify_jwt nhận, như khoá anon ở bước 6>', 'story_editions_publish_jwt');
   ```

Lần đầu (2026-12-26) có 1.388 tài liệu, 91,1 MB trước nén và 33,2 MB sau nén: mỗi lượt 4 MiB, mỗi phút một lượt, hàng chờ về 0 sau 22 lượt, 21 phút.

### Trạng thái trên Cloudflare (đọc qua API 2026-12-26, agent không sửa gì)

- Chủ dự án đã tạo bucket `memox-story-editions`: vị trí APAC, Standard, `r2.dev` tắt, không custom domain, không bucket lock; vòng đời chỉ có quy tắc mặc định huỷ multipart dở sau 7 ngày (không xoá object).
- CORS do chủ dự án đặt: `GET` từ `https://memoxlearning.com`, `https://www.memoxlearning.com`, `https://localhost`, `capacitor://localhost`, `http://localhost:5173`. R2 nhận cả origin `capacitor://`.
- Token R2 của `media` là Account API token `studybloom-r2-media` (Object Read & Write). Lúc đầu nó chỉ áp dụng cho hai bucket media, nên 15 lượt phát hành đầu (09:57–10:11 UTC) trả `failed: 10` và log ghi `story_editions.publish_failed` với `PUT was refused with 403`. Chủ dự án thêm `memox-story-editions` vào token (Edit, không Roll) khoảng 10:11 UTC; lượt 10:12 chạy được ngay, không phải đổi secret nào. Thêm bucket mới sau này thì nhớ bước này: API không cho agent đọc phạm vi token, chỉ lượt ghi đầu tiên mới cho thấy.

### Trạng thái triển khai trên Supabase (2026-12-26, chi tiết ở [`production.md`](production.md) §1)

| Bước | Trạng thái |
|---|---|
| 1. Bucket | xong (chủ dự án) |
| 2. Token R2 | xong 10:11 UTC (chủ dự án), xem dòng trên |
| 3. CORS | xong (chủ dự án) |
| 4. Migration | xong 09:20–09:28 UTC (agent, qua MCP): 21 migration, hàm kiểm trả 0 dòng, 1.388 dòng mục lục chờ phát hành |
| 5. Function | xong 09:35 UTC (agent, qua MCP): `media` bản 30, `verify_jwt` bật, 16 file khớp `main`. `MEDIA_CLEANUP_SECRET` do chủ dự án đặt cùng ngày; cron dùng được nó |
| 6. Thử tay | bỏ qua: chủ dự án đặt thẳng secret thứ ba, các lượt cron đầu đóng vai trò lượt thử |
| 7. Vault | xong: `story_editions_publish_url` và `story_editions_publish_jwt` (khoá anon) do agent tạo 09:38 UTC, `story_editions_publish_secret` do chủ dự án tạo 09:56 UTC |

Phát hành lần đầu, 10:12–10:33 UTC: 22 lượt cron, mỗi lượt 31 tới 83 bản, mọi lượt 200 với `failed: 0`, lượt cuối `drained: true`; lượt lâu nhất 32 giây. Sau đó hàng chờ 0, 1.388 dòng có `published_hash = content_hash`, hàm kiểm trả 0 dòng, `fc_stories_dispatch_edition_publish()` trả `false` và cron không gọi function nữa. Bucket: 1.388 object, 33.195.349 byte, lớn nhất 96.811 byte. Database vẫn 312 MB. Bằng chứng từng mục ở bảng BLOCKED 11, 14, 15, 16; mục 12, 13, 17 còn chờ (cần màn đọc của WP 42.2, một tài khoản học viên, và object mồ côi cũ hơn một ngày).

### Theo dõi và xử lý

- **Hàng chờ:** `select count(*) from public.story_chapter_editions where published_hash is distinct from content_hash;` phải về 0 vài phút sau mỗi lần sửa chương.
- **Cron có gọi không:** `select jobname, schedule, active from cron.job where jobname = 'dispatch-story-edition-publish';` và `select status_code, created from net._http_response order by created desc limit 5;`.
- **Hàng chờ không về 0:** xem log của function, sự kiện `story_editions.publish_failed` (có `chapterId`, `languageId`, `contentHash`, `message`; không có chữ của chương). Hàng chờ xếp cũ trước và mỗi lô 10 dòng, nên 10 dòng lỗi mãi ở đầu hàng sẽ chặn các dòng sau: phải sửa nguyên nhân, không để đó (hàng chờ kẹt tốn 1.440 lượt gọi mỗi ngày).
- **Dừng phát hành:** `select cron.unschedule('dispatch-story-edition-publish');`, hoặc xoá một trong ba secret của Vault. Người đọc vẫn đọc bản đã phát hành.
- **Một chương trả 404 từ R2** (object bị xoá ngoài ý muốn): đưa dòng đó về hàng chờ để phát hành lại, chỉ chạy khi chủ dự án đồng ý vì là lệnh ghi lên production:
  ```sql
  update public.story_chapter_editions set published_hash = null, published_byte_size = null, published_at = null where published_hash = '<băm>';
  ```
  Trong khoảng một phút tới lượt phát hành kế, chương đó ở ngôn ngữ đó vắng khỏi mục lục của máy đọc.

### Hạn mức (tra 2026-12-26)

| Dịch vụ, gói free | Hạn mức | Việc này dùng |
|---|---|---|
| Supabase Edge Function | 500.000 lượt gọi mỗi tháng; mỗi lượt 2 giây CPU, 150 giây, 256 MB | cron: nhiều nhất một lượt mỗi phút và chỉ khi có dòng chờ; người đọc: một lượt cho mỗi lô tối đa 200 chương chưa có trên máy |
| R2 | 10 GB lưu trữ; 1 triệu thao tác loại A và 10 triệu loại B mỗi tháng; tải xuống không tính phí | phát hành: một loại A mỗi tài liệu; đọc: một loại B mỗi chương một máy tải; dọn: một loại A cho mỗi 1.000 khoá liệt kê, một loại B cho mỗi object sắp xoá |

## Kiểm thử và bằng chứng

| Lớp | Lệnh | Phạm vi |
|---|---|---|
| PostgreSQL thật | `pnpm test:db` | quyền, giới hạn từng loại, vé, đối chiếu sau tải, xuất bản/gỡ/xoá, outbox, khoá ngoại, audit, từ chối migration khi có dữ liệu, rollback |
| Function (Node, vitest) | `pnpm --filter @memox/edge-functions test` | chữ ký SigV4 đúng vector của AWS, `R2Storage` (retry, lỗi trong body 200, phân trang), nhận diện nội dung, luồng tải lên/xuất bản/gỡ/xoá với lỗi từng bước và thử lại, quét mồ côi, handler (xác thực, CORS, kiểm đầu vào, không rò lỗi), URL hết hạn (mô phỏng R2 xác minh chữ ký), phát hành bản đọc của truyện (kiểm băm, gzip, ngân sách một lượt, dòng lỗi, chương bị sửa giữa chừng), URL ký của bản đọc, dọn bản đọc mồ côi |
| Function (Deno) | `deno check supabase/functions/media/index.ts` (cấu hình ở `deno.json`) | kiểm kiểu bản chạy thật |
| Web | `pnpm check`, `pnpm e2e` (spec `admin`, `a11y`) | luồng tải lên qua function với R2 giả |

Các test trên dùng R2 **giả** (bộ nhớ và `fetch` giả). Chúng chứng minh logic và cách ta ký/gọi API, không chứng minh R2 thật hành xử như vậy.

### BLOCKED: cần Cloudflare thật

Chưa có thông tin đăng nhập Cloudflare trong môi trường phát triển nên các mục sau **chưa kiểm chứng** (không đánh dấu PASS bằng mock). Chạy sau khi hoàn tất phần Thiết lập, với một tài khoản editor thật:

| # | Việc cần xác nhận | Kết quả |
|---|---|---|
| 1 | Chữ ký presign PUT/GET của ta được R2 chấp nhận (không `SignatureDoesNotMatch`) | BLOCKED |
| 2 | PUT từ trình duyệt qua CORS thành công; PUT với `Content-Type` khác bị R2 từ chối | BLOCKED |
| 3 | URL hết hạn sau 300 giây trả 403 | BLOCKED |
| 4 | `CopyObject` giữa hai bucket với `x-amz-metadata-directive: REPLACE` đặt đúng `Content-Type` và `Cache-Control` | BLOCKED |
| 5 | Tệp công khai tải được qua custom domain; gỡ xuất bản thì object biến mất và (có `CF_API_TOKEN`) cache CDN bị xoá | BLOCKED |
| 6 | Tải một tệp HTML đặt tên `.png` bị từ chối, object bị xoá | BLOCKED |
| 7 | Tải tệp lớn hơn khai báo bị từ chối và xoá; `Range` request phát được video | BLOCKED |
| 8 | `cleanup` xoá object mồ côi cũ và không đụng object đang dùng; quy tắc vòng đời `uploads/` hoạt động | BLOCKED |
| 9 | Hành vi `list-type=2` của R2 (phân trang, `LastModified`) khớp bộ phân tích | BLOCKED |
| 10 | `import-provider-avatar` (đăng nhập Google, [thiết kế](../product/features/2026-12-17-google-sign-in-design.md)): function tải ảnh Google thật (`lh3.googleusercontent.com`, `=s256-c`) rồi `putObject` bằng URL ký PUT lên bucket nháp; ảnh được gắn khi tài khoản chưa có ảnh. Test giả ở `core/provider-avatar.test.ts` | BLOCKED |
| 11 | Bản đọc của truyện: `putObject` với `Content-Encoding` và `Cache-Control` nằm trong chữ ký được R2 nhận; object lưu đúng ba header. Test giả ở `core/r2-storage.test.ts`, `core/story-editions.test.ts` | ĐÃ KIỂM 2026-12-26: R2 nhận 1.388 lượt PUT; liệt kê bucket qua API Cloudflare, cả 1.388 object có tên `v1/<64 hex>.json` và đúng ba header (`application/json; charset=utf-8`, `gzip`, `private, max-age=31536000, immutable`). Tải 4 object qua API, giải nén, in lại theo cách `jsonb::text` rồi băm SHA-256: cả 4 bằng tên object. Chữ ký PUT với ba header trùng chữ ký của `aws4fetch` trên cùng đầu vào |
| 12 | `GET` bằng URL ký của bucket bản đọc từ trình duyệt qua CORS: R2 trả `Content-Encoding: gzip`, trình duyệt giải nén, SHA-256 của chữ nhận được bằng `hash` | BLOCKED |
| 13 | `story-edition-urls` với JWT thật của một học viên: `fc_stories_list_chapter_edition_keys` chạy dưới danh nghĩa người đó (client của `index.ts` mang `Authorization` của người gọi); chương nháp không có URL; không token thì 401 | BLOCKED |
| 14 | Cron tới được function: `fc_stories_dispatch_edition_publish` qua `pg_net` và cổng `verify_jwt` bằng JWT trong Vault, `net._http_response` ghi 200 | ĐÃ KIỂM 2026-12-26: 37 lượt từ 09:57 tới 10:33 UTC đều 200 (15 lượt đầu `failed: 10` vì token R2, 22 lượt sau `failed: 0`); không lượt nào `timed_out` |
| 15 | Một lượt phát hành đầy (4 MiB tài liệu) nằm trong 2 giây CPU của worker (không lỗi 546), và `pg_net` chờ đủ 60 giây | ĐÃ KIỂM 2026-12-26: 22 lượt, 52 tới 83 bản mỗi lượt (lượt cuối 31), đều 200, không 546; lượt lâu nhất 32 giây theo `function_edge_logs`, `pg_net` nhận đủ thân trả lời của mọi lượt. Chưa có lượt nào vượt 5 giây mặc định của `pg_net` mà hỏng, nên phần "chờ đủ 60 giây" được kiểm tới 32 giây |
| 16 | Lần đầu: hàng chờ 1.388 dòng về 0, `private.fc_stories_validate_chapter_editions()` trả 0 dòng | ĐÃ KIỂM 2026-12-26: 10:34 UTC hàng chờ 0, 1.388 dòng đã phát hành (1.388 băm khác nhau), hàm kiểm trả 0 dòng, bucket có đúng 1.388 object |
| 17 | `cleanup` liệt kê bucket bản đọc, xoá object mồ côi cũ hơn một ngày và không đụng object đang dùng | BLOCKED |

## Mở rộng sau MVP

- **Tải lên nhiều phần (multipart)** cho tệp lớn hơn 100 MB: giao diện `ObjectStorage` chỉ cần thêm các hàm tạo/ký/hoàn tất multipart; vé và luồng `complete-upload` đã tách khỏi cách tải nên giữ nguyên; giới hạn nằm ở `media_type_rules`.
- Chuyển mã video, ảnh thu nhỏ, quét mã độc: chưa làm; chèn được ở bước `complete-upload` trước khi sao chép sang key cuối.

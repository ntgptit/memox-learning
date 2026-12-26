# MemoX — Truyện theo bản ngôn ngữ (đọc trọn vẹn bằng bất kỳ ngôn ngữ nào đã dịch)

> **Trạng thái: chủ dự án duyệt thiết kế 2026-12-26** ("Duyệt, làm theo đề xuất"), sau khi chọn hướng C cùng ngày: "Tao nghĩ nên đưa ra một solution triệt để kiến trúc được tối ưu" → "Được, chọn C, hãy thực hiện". Kế hoạch: [`docs/plans/wbs.md`](../../plans/wbs.md) mốc M42; WP 1 (42.1) ở [`2026-12-26-stories-editions-server.md`](../../plans/2026-12-26-stories-editions-server.md), WP 6 (42.6) ở [`2026-12-26-stories-editions-publisher.md`](../../plans/2026-12-26-stories-editions-publisher.md). Mở rộng [`stories.md`](stories.md) (M21) và [`stories-multilingual.md`](stories-multilingual.md) (M25): luật nào không nhắc ở đây thì giữ nguyên. Các điểm ghi "agent chọn" là đề xuất của tài liệu này. Mã màn chốt lúc đăng ký.
>
> **Sửa đổi 2026-12-26 (thân bản đọc sang R2):** chủ dự án xác nhận trần database là 500 MB và đồng ý chuyển thân bản đọc sang Cloudflare R2 ("Đồng ý hướng R2, sửa thiết kế rồi sửa PR #63"). Bản đầu của tài liệu này đặt thân bản đọc trong Postgres và đồng bộ qua PowerSync; bản đó chỉ tính dung lượng database, bỏ sót hai hạn mức của PowerSync (§5.3, sổ lỗi `2026-12-26-story-editions-design-ignored-sync-quotas`). Các mục đổi: §2, ED2, ED4, ED5, ED8, ED14–ED17, §4.3, §5.2, §5.3, §6, §7, §8.1, §9, §11–§13.

## 1. Mục đích

Một truyện đọc được **trọn vẹn** bằng bất kỳ ngôn ngữ nào đã có bản dịch: nội dung chương, tên truyện, mô tả, tên chương, kệ sách. Thêm ngôn ngữ thứ tư, thứ năm không làm app chậm, không làm database phình theo cấp số, và không ăn vào hạn mức đồng bộ dùng chung với dữ liệu học.

**Vì sao mô hình hiện tại (M25) không đủ** (đo trên production 2026-12-26):

| Giới hạn | Số đo |
|---|---|
| Mỗi đoạn là một dòng; bản dịch là dòng phụ | 235.684 đoạn, 160.946 bản dịch; bảng truyện chiếm 165 MB trong 311 MB database; thêm một ngôn ngữ cho sáu bộ ≈ +55 MB |
| Máy tải theo dòng, mọi ngôn ngữ | Thêm Lộc Đỉnh Ký vào thư viện = 37.494 dòng. Hai lỗi 2026-12-23 (`story-chapter-opens-in-20-seconds`, `chapter-save-rewrites-every-paragraph`) đều từ số dòng này |
| Bản dịch là hạng hai | Màn đọc luôn vẽ bản gốc; tên truyện, mô tả, tên chương chỉ một ngôn ngữ; ngôn ngữ dịch không có trạng thái nháp |

## 2. Khái niệm

- **Bản ngôn ngữ của truyện**: một cặp (truyện, ngôn ngữ) có tên, mô tả, trạng thái. Bản gốc (ngôn ngữ văn bản) cũng là một bản ngôn ngữ, luôn có.
- **Bản đọc của chương**: một cặp (chương, ngôn ngữ) chứa toàn bộ chương ở ngôn ngữ đó dưới dạng một tài liệu JSON. Đây là thứ duy nhất màn đọc cần, cả online lẫn offline. Bản đọc có hai nửa: **dòng mục lục** trong Postgres (mã băm, cỡ, trạng thái phát hành; đồng bộ xuống máy) và **thân** là tài liệu JSON nằm ở R2 (máy tải thẳng, không qua PowerSync).
- **Phần soạn** (bảng theo đoạn hiện có) là nguồn sự thật. **Phần đọc** (bản đọc của chương) là dữ liệu dẫn xuất, do server dựng lại mỗi khi phần soạn đổi. Ebook của app đã dùng đúng cách tách này (`ebook_chapter_revisions`, `ebook_chapter_translation_revisions`).
- **Phát hành** một bản đọc: đưa tài liệu của nó lên R2 rồi ghi mã băm đó vào dòng mục lục là "đã phát hành". Người đọc chỉ thấy mã băm đã phát hành. Đây là việc của máy chủ, người soạn không bấm gì (ED15).

## 3. Quyết định

| # | Quyết định |
|---|---|
| ED1 | **Tách phần soạn và phần đọc** (chủ dự án chọn hướng C). Phần soạn giữ nguyên bảng và RPC ở các đợt đầu; trình soạn và `tools/story-translate` không đổi cách lưu nội dung. |
| ED2 | **Bảng mục lục `story_chapter_editions`**, một dòng cho mỗi (chương, ngôn ngữ), mang mã băm và cỡ của tài liệu, **không mang chữ** (ED14). Dòng chỉ tồn tại khi chương đang hiển thị (`story_chapters.is_visible`) và ngôn ngữ đang hiển thị (ngôn ngữ văn bản, hoặc ngôn ngữ dịch `published`). |
| ED3 | **Tài liệu tự đủ** (agent chọn). Khối chưa dịch mang chữ gốc kèm cờ `src`, nên máy chỉ cần tải đúng ngôn ngữ đang đọc, và "đoạn chưa dịch thì hiện bản gốc" chạy được cả khi offline. |
| ED4 | **Một hàm dựng duy nhất** `private.fc_stories_rebuild_chapter_editions(p_chapter_id)`, là nơi duy nhất thêm, xoá dòng mục lục và ghi phần "cần có" của dòng (`content_hash`, `byte_size`); các cột `published_*` chỉ do hàm ghi nhận phát hành ghi (ED15). Mọi đường ghi đi qua nó (trigger theo `is_visible`, hai lời gọi trong RPC lưu); nó chỉ ghi dòng có nội dung đổi (bài học `chapter-save-rewrites-every-paragraph`). Hàm kiểm `private.fc_stories_validate_chapter_editions()` trả về mọi chỗ lệch giữa phần đọc và phần soạn. **Dòng truyện là khoá** của mọi thứ quyết định bản đọc: hàm ghi một chương lấy `FOR SHARE` trên dòng truyện rồi mới khoá dòng chương, hàm ghi cả truyện lấy `FOR UPDATE`; nhờ vậy lưu chương và đổi ngôn ngữ của cùng truyện chờ nhau, còn hai chương của cùng truyện vẫn lưu song song (sổ lỗi `2026-12-26-story-editions-stale-when-language-change-overlaps-chapter-save`). |
| ED5 | **Lưu là tự phát hành** (agent chọn): lưu một chương đã xuất bản thì dòng mục lục của chương đó đổi mã băm trong cùng transaction, và máy chủ tự phát hành tài liệu mới (ED15), thường trong vòng hai phút. Không thêm bước "xuất bản bản sửa" cho người soạn. |
| ED6 | **Tên theo ngôn ngữ ở danh mục** (agent chọn): `story_translation_languages` thêm `title`, `description`, `status`; `story_chapters` thêm `title_translations jsonb` (khoá là id ngôn ngữ dạng chuỗi, như `story_glossary_terms.meanings`). Thiếu tên ở một ngôn ngữ thì hiện tên gốc. |
| ED7 | **Mỗi ngôn ngữ dịch có trạng thái** `draft` hoặc `published` (theo mẫu `ebook_translation_languages.status`). Người đọc chỉ thấy ngôn ngữ `published`. Ngôn ngữ đang có của các truyện được chuyển thành `published`. Tới khi trang quản trị có nút nháp/xuất bản (WP 4), `fc_stories_save_story` vẫn ghi ngôn ngữ mới là `published` để hành vi không đổi. |
| ED8 | **Đồng bộ mục lục theo (truyện, ngôn ngữ)**: luồng mới `story_reading` mang dòng mục lục đã phát hành và từ đánh dấu, không mang chữ của chương. Máy chỉ nhận ngôn ngữ đang dùng. Luồng cũ `story_content` giữ tới đợt thu hẹp. |
| ED9 | **Chỗ đang đọc không đổi bảng, không đổi RPC** (agent chọn). `char_offset` vẫn tính trên chữ gốc (STY-16). Khối đã dịch mang `n` là độ dài chữ gốc; máy quy đổi theo tỉ lệ khi lưu và khi mở lại. Đổi ngôn ngữ giữa chừng vẫn ở đúng đoạn, lệch tối đa vài dòng trong đoạn. |
| ED10 | **Từ đánh dấu vẫn là dòng riêng**, thêm cột `language_id` (bản ngôn ngữ mà từ bám vào; hiện có = ngôn ngữ văn bản). Trình soạn chưa cho đánh dấu từ trên bản dịch ở đợt này (§10). |
| ED11 | **Lựa chọn đọc gồm ngôn ngữ chính và ngôn ngữ kèm (tuỳ ý)**, nhớ theo truyện trên máy; lựa chọn gần nhất nhớ theo tài khoản làm mặc định cho truyện khác (agent chọn). |
| ED12 | **Mặc định khi chưa chọn** (agent chọn, cần chủ dự án xác nhận, §12): truyện "học được" mở bản gốc; truyện thường mở bản ngôn ngữ trùng giao diện nếu có, không thì bản gốc. Sáu bộ Kim Dung chuyển thành truyện thường. |
| ED13 | **App tự nhận ngôn ngữ của máy ở lần mở đầu** (`navigator.languages` khớp `vi`, `en`, `ko`), chỉ khi người dùng chưa từng chọn ngôn ngữ giao diện. |
| ED14 | **Thân bản đọc nằm ở R2** (chủ dự án đồng ý 2026-12-26), không nằm trong Postgres và không đi qua PowerSync. Mỗi tài liệu là một object tên theo SHA-256 của chính nó, nên object không bao giờ bị ghi đè: máy giữ được vĩnh viễn theo mã băm và tự kiểm được toàn vẹn. Lý do là ba hạn mức của gói free (§5.3); R2 không tính phí tải xuống. |
| ED15 | **Phát hành không đồng bộ, người đọc luôn thấy một bản trọn vẹn.** Postgres không ghi được R2 trong transaction, nên dòng mục lục giữ hai mã băm: `content_hash` (tài liệu phần soạn cho ra lúc này) và `published_hash` (tài liệu đã nằm ở R2). Khi hai mã lệch nhau, dòng đang "chờ phát hành": cron mỗi phút gọi Edge Function `media`, function lấy tài liệu từ Postgres, tải lên R2, rồi ghi nhận bằng phép so-rồi-ghi. Người đọc chỉ dùng `published_hash`, nên luôn nhận bản trước hoặc bản mới, không bao giờ nhận bản dở. |
| ED16 | **Bucket riêng tư, đọc bằng URL ký** (chủ dự án chốt 2026-12-26: "Bucket để riêng tư với URL ký"). Tài liệu nằm ở một bucket riêng `memox-story-editions`; máy xin URL ký ngắn hạn qua một action của `media`, và quyền xin URL chính là quyền đọc dòng mục lục. Đã loại: bucket công khai sau CDN với tên khó đoán (cách media đã xuất bản đang làm), vì đây là toàn văn truyện; sau này đổi sang cách đó không phải đổi tên object. Đã loại: đặt chung bucket nháp của media, vì lượt dọn `cleanup` của media xoá mọi object không có asset bảo chứng. |
| ED17 | **Kho chương trên máy là một bảng chỉ-trên-máy** trong SQLite của PowerSync, khoá là mã băm (agent chọn). Màn đọc vẫn đọc từ SQLite như mọi dữ liệu khác, chạy giống nhau trên web và Capacitor, không thêm dependency. Chỉ có **một** đường đọc thân (R2 rồi kho trên máy); không có đường dự phòng đọc thân từ Postgres. Đã xét hàng đợi attachment của PowerSync: nó dành cho tệp nhị phân kèm hàng đợi tải lên, thừa so với nhu cầu chỉ tải xuống một tài liệu chữ. |

## 4. Luật nghiệp vụ

Mã STY-90 trở đi nối tiếp `stories-multilingual.md`.

### 4.1 Bản ngôn ngữ

- **STY-90.** Bản ngôn ngữ của một truyện gồm bản gốc và mọi ngôn ngữ dịch `published`. Người đọc chỉ thấy các bản này ở kệ sách, trang truyện và màn đọc.
- **STY-91** (thay STY-71 phần hiển thị). Ngôn ngữ dịch mới thêm ở trạng thái `draft`: trình soạn dùng được, người đọc không thấy. Chuyển `published` và chuyển lại `draft` là thao tác của người soạn, không xoá dữ liệu. Bỏ hẳn ngôn ngữ vẫn theo STY-72.
- **STY-92.** Tên và mô tả của truyện ở một ngôn ngữ dịch là tuỳ chọn (tên tối đa như tên truyện, mô tả tối đa như mô tả truyện). Tên chương ở một ngôn ngữ dịch là tuỳ chọn. Thiếu thì hiện tên gốc, mang thuộc tính `lang` của ngôn ngữ gốc.
- **STY-93.** Xuất bản một ngôn ngữ không đòi dịch đủ. Trang soạn hiện tỉ lệ đã dịch của cả truyện ở ngôn ngữ đó trước khi xuất bản.

### 4.2 Đọc

- **STY-94** (thay ML4, STY-74). Người đọc chọn **ngôn ngữ chính** trong các bản ngôn ngữ của truyện, và có thể chọn thêm một **ngôn ngữ kèm** khác ngôn ngữ chính. Menu ngôn ngữ có ở mọi truyện có từ hai bản ngôn ngữ, không phụ thuộc cờ "học được" (thay I25 phần màn đọc). Ngôn ngữ chính vẽ bằng cỡ chữ đọc; ngôn ngữ kèm vẽ dưới từng đoạn bằng chữ phụ (như bản dịch hiện nay). Song ngữ chạy cả hai chiều.
- **STY-95.** Thứ tự chọn mặc định cho một truyện: (1) lựa chọn đã lưu của truyện đó trên máy; (2) lựa chọn gần nhất của tài khoản, nếu truyện có đủ các ngôn ngữ đó; (3) theo ED12. Lựa chọn cũ "bật bản dịch" (I26) được đọc thành: chính = bản gốc, kèm = ngôn ngữ dịch đang dùng.
- **STY-96.** Ở chế độ một ngôn ngữ, đoạn chưa dịch hiện chữ gốc (thuộc tính `lang` của ngôn ngữ gốc). Chương chưa có đoạn nào được dịch ở ngôn ngữ chính thì có một dòng báo ở đầu chương: "Chương này chưa có bản <ngôn ngữ>, đang hiện bản gốc".
- **STY-97.** Tên truyện, mô tả, tên chương, mục lục, thanh trên và "Đọc tiếp" hiện theo ngôn ngữ chính của truyện đó. Kệ sách và tìm kiếm dùng tên theo ngôn ngữ chính; tìm kiếm khớp cả tên gốc.
- **STY-98** (thay STY-79 phần ngôn ngữ). **Ngôn ngữ trợ giúp** của một truyện là: ngôn ngữ kèm nếu có; không thì bản ngôn ngữ trùng giao diện và khác ngôn ngữ chính; không thì bản gốc khi ngôn ngữ chính không phải bản gốc; không thì ngôn ngữ dịch đầu tiên. Từ đánh dấu chỉ hiện trên bản ngôn ngữ mà nó bám vào, và chỉ khi có nghĩa ở ngôn ngữ trợ giúp. "Thêm vào bộ thẻ" dùng cặp (ngôn ngữ của bản đang đọc → ngôn ngữ trợ giúp).
- **STY-99** (giữ STY-51). Nút dịch ở từng đoạn hiện đoạn đó ở ngôn ngữ trợ giúp khi chưa bật ngôn ngữ kèm. Công tắc "Dịch từng đoạn" (I79) giữ nguyên. Nút chỉ hiện khi bản đọc ở ngôn ngữ trợ giúp đã có trên máy hoặc máy đang online (khi đó máy hỏi server một lần cho cả chương).
- **STY-100.** Bình luận, lượt thích, số người đọc, chỗ đang đọc và danh sách chương đã đọc dùng chung cho mọi bản ngôn ngữ (đều bám vào chương và đoạn của phần soạn).
- **STY-101.** Chữ của mỗi khối mang `lang` và `dir` của ngôn ngữ của nó (`languages.text_direction`), để tiếng Ả Rập và các ngôn ngữ viết từ phải sang hiển thị đúng.

### 4.3 Tải về máy

- **STY-102** (thay ML5). Truyện trong thư viện tải về máy **mọi chương** của: ngôn ngữ chính, ngôn ngữ kèm nếu có, và với truyện học được thì thêm ngôn ngữ trợ giúp (để nút dịch từng đoạn chạy offline). Việc tải chạy nền, đứt mạng thì nối lại; trang truyện hiện tiến độ ("đã tải 120/251 chương"). Đổi lựa chọn thì tải ngôn ngữ mới và bỏ ngôn ngữ không còn dùng.
- **STY-103.** Truyện không ở trong thư viện đọc online: máy xin đúng bản đọc của chương ở ngôn ngữ cần (và vài chương kế để lật trang không chờ), cùng định dạng với bản đã tải. Ngôn ngữ không hiển thị hoặc chưa phát hành thì nhận bản gốc.
- **STY-104.** Tài liệu tải về chỉ được dùng khi SHA-256 của nó khớp mã băm ở dòng mục lục. Không khớp thì bỏ, tải lại; vẫn không khớp thì báo lỗi tải chương, không hiện chữ sai.
- **STY-105.** Khi người soạn sửa một chương, máy nhận mã băm mới qua đồng bộ và tải tài liệu mới. Tới khi tải xong, máy vẫn hiện bản đang có. Tài liệu không còn dòng mục lục nào trên máy trỏ tới thì bị dọn.

## 5. Dữ liệu

### 5.1 Phần soạn (mở rộng, không chuyển dữ liệu cũ)

| Bảng | Thay đổi |
|---|---|
| `story_translation_languages` | Thêm `title text null`, `description text null`, `status text not null default 'draft'` (kiểm `draft`, `published`). Migration đặt `published` cho mọi dòng đang có. |
| `story_chapters` | Thêm `title_translations jsonb not null default '{}'`: khoá là id ngôn ngữ dạng chuỗi, giá trị là tên chương. Khoá phải thuộc ngôn ngữ dịch của truyện (kiểm trong RPC). |
| `story_glossary_terms` | Thêm `language_id smallint not null` (FK `languages`), chép từ `stories.text_language_id`. Đổi ngôn ngữ văn bản của truyện thì cột này đổi theo. |
| `stories` | Không đổi cấu trúc. Sáu bộ Kim Dung đặt `is_learnable = false` (ED12, sau khi chủ dự án xác nhận). |

### 5.2 Phần đọc (mới)

`story_chapter_editions`:

| Cột | Ghi chú |
|---|---|
| `chapter_id uuid` | FK `story_chapters`, xoá theo chương |
| `language_id smallint` | FK `languages` |
| `story_id uuid` | chép từ chương, để luồng đồng bộ lọc không cần nối bảng |
| `content_hash text` | SHA-256 (hex, 64 ký tự) của tài liệu mà phần soạn cho ra lúc này; hàm dựng so băm để bỏ qua dòng không đổi; không đồng bộ xuống máy |
| `byte_size integer` | số byte UTF-8 của tài liệu đó, chưa nén; không đồng bộ xuống máy |
| `published_hash text null` | mã băm của tài liệu đã nằm ở R2 và đang phát cho người đọc; `null` khi chưa phát hành lần nào |
| `published_byte_size integer null` | cỡ của tài liệu đã phát hành (để hiện tiến độ tải và dung lượng) |
| `published_at timestamptz null` | lúc ghi nhận phát hành |
| `created_at`, `updated_at timestamptz` | |

Khoá chính `(chapter_id, language_id)`. Ba cột `published_*` cùng `null` hoặc cùng có giá trị. Dòng có `published_hash` khác `content_hash` là dòng **chờ phát hành** (có index riêng phần cho hàng chờ này). Bảng chỉ có dòng của chương đang hiển thị và ngôn ngữ đang hiển thị, nên bản thân bảng là bộ lọc; RLS (chỉ đọc cho `authenticated`, theo `story_chapters.is_visible`) là lớp khoá thứ hai. Thêm, xoá dòng và ghi `content_hash`, `byte_size` chỉ qua hàm dựng; ghi `published_*` chỉ qua hàm ghi nhận phát hành. Id đồng bộ: `chapter_id:language_id`; máy chỉ nhận dòng đã phát hành.

**Thân ở R2 (ED14, ED16):** bucket riêng tư `memox-story-editions`, khoá `v1/<published_hash>.json`. Nội dung là đúng chuỗi `document::text` mà Postgres trả ra (UTF-8), nén gzip, kèm `Content-Type: application/json; charset=utf-8` và `Content-Encoding: gzip`. Mã băm tính trên chuỗi chưa nén, nên máy kiểm lại được sau khi trình duyệt giải nén (STY-104). `v1` là phiên bản định dạng tài liệu dưới đây.

**Định dạng tài liệu (phiên bản 1):**

```json
{
  "v": 1,
  "translated": 74,
  "total": 75,
  "blocks": [
    { "id": "…", "pos": 1, "kind": "heading", "text": "…" },
    { "id": "…", "pos": 2, "kind": "text", "text": "…", "n": 120 },
    { "id": "…", "pos": 3, "kind": "text", "text": "(chữ gốc)", "src": true, "marks": [{ "type": "bold", "start": 0, "length": 4 }] },
    { "id": "…", "pos": 4, "kind": "image", "asset_id": "…", "caption": "…" },
    { "id": "…", "pos": 5, "kind": "divider" }
  ]
}
```

- `id`, `pos`, `kind` lấy từ `story_paragraphs`; thứ tự theo `pos`. Hai bản ngôn ngữ của một chương ghép với nhau theo `id`.
- Bản gốc: mọi khối chữ mang `text` và `marks` của nguyên tác; không có `n`, không có `src`. Khoá rỗng không được ghi (`marks` rỗng, `caption` trống).
- Bản dịch: khối đã dịch mang `text` là bản dịch và `n` là số ký tự của chữ gốc; khối chưa dịch mang chữ gốc, `marks` và `src: true`. `translated` và `total` đếm khối chữ.
- Chú thích ảnh hiện chỉ có một ngôn ngữ (production đang có 0 chú thích); mọi bản mang chú thích gốc.
- `n` đếm theo `char_length` của PostgreSQL. Với ký tự ngoài BMP con số này lệch với độ dài chuỗi trên máy (I38); vì chỉ dùng để quy đổi tỉ lệ nên chấp nhận.

### 5.3 Dung lượng (đo 2026-12-26)

Ba hạn mức của gói free quyết định chỗ đặt thân bản đọc. Số "nếu thân ở Postgres" là của bản thiết kế đầu, giữ lại để thấy vì sao đổi.

| Hạn mức | Hiện tại | Nếu thân ở Postgres, đi qua PowerSync | Thân ở R2 (thiết kế này) |
|---|---|---|---|
| Supabase: database 500 MB, tính chung cả tổ chức; vượt thì request có thể bị trả 402 tới khi nâng gói hoặc sang kỳ tính tiền mới | 311 MB, trong đó bảng truyện 165 MB | thêm khoảng 60–90 MB (1.388 bản đọc, 93 MB JSONB trước nén); dịch nốt 10 bộ đang ẩn thêm khoảng 45 MB nữa | thêm dưới 1 MB (1.388 dòng mục lục) |
| PowerSync: 2 GB đồng bộ mỗi tháng, dùng chung với dữ liệu học | chữ của truyện đi qua đây | một bộ một ngôn ngữ khoảng 8 MB, tức khoảng 250 lượt tải bộ mỗi tháng cho mọi người dùng | chỉ dòng mục lục: 251 dòng cho Lộc Đỉnh Ký một ngôn ngữ, khoảng 50 kB |
| PowerSync: 500 MB lưu trên dịch vụ | chữ của truyện nằm ở đây | thêm khoảng 93 MB | thêm dưới 1 MB; chữ của truyện rời hẳn sau WP 5 |
| R2, gói free (bảng giá Cloudflare, tra 2026-12-26): 10 GB lưu trữ, 1 triệu thao tác loại A (ghi, liệt kê) và 10 triệu loại B (đọc) mỗi tháng, tải xuống không tính phí | chưa dùng cho truyện | chưa dùng | khoảng 93 MB trước nén cho 1.388 tài liệu; mỗi tài liệu phát hành là một thao tác loại A, mỗi chương một máy tải về là một thao tác loại B |
| Supabase Edge Function, gói free (tra 2026-12-26): 500.000 lượt gọi mỗi tháng; mỗi lượt 2 giây CPU, 150 giây, 256 MB | chưa đo | không dùng | cron gọi nhiều nhất một lượt mỗi phút và chỉ khi có dòng chờ; người đọc tốn một lượt cho mỗi lô tối đa 200 chương chưa có trên máy |

| | Hiện tại | Sau WP 2 | Sau đợt thu hẹp |
|---|---|---|---|
| Dòng đồng bộ về máy, Lộc Đỉnh Ký | 37.494 | 251 dòng mục lục mỗi ngôn ngữ (luồng cũ còn chạy cho bản app cũ) | 251 dòng mục lục mỗi ngôn ngữ |
| Tài liệu lớn nhất | 1 đoạn | 212.216 ký tự (chương dài nhất trong sáu bộ) | như trước |

Số đo production 2026-12-26: chữ thật của truyện đang hiển thị là 33 MB bản gốc và 29 MB bản dịch; hai bảng theo đoạn chiếm 165 MB vì mỗi đoạn một dòng và hai index. Phần soạn vẫn ở Postgres (cần sửa trong transaction); việc nén nó là quyết định của WP 5.

## 6. Server

| Routine | Thay đổi | WP |
|---|---|---|
| `private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint)` (mới) | Hàm thuần, trả tài liệu v1 của một (chương, ngôn ngữ) từ phần soạn. Hàm dựng và hàm kiểm dùng chung, nên hai bên đọc phần soạn theo cùng một cách. | 1 |
| `private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid)` (mới) | Đưa mục lục của một chương về đúng phần soạn: với mỗi ngôn ngữ đang hiển thị thì dựng tài liệu, tính SHA-256 và cỡ, ghi `content_hash`, `byte_size` nếu băm đổi (không đụng `published_*`); xoá dòng của ngôn ngữ không còn hiển thị hoặc khi chương không hiển thị. Trả số dòng đã ghi hoặc xoá. | 1 |
| `private.fc_stories_rebuild_story_editions(p_story_id uuid)` (mới) | Gọi hàm trên cho mọi chương của truyện. | 1 |
| `private.fc_stories_validate_chapter_editions(p_story_id uuid default null)` (mới) | Trả về (chương, ngôn ngữ, `missing` \| `extra` \| `stale`) cho mọi chỗ mục lục lệch phần soạn (`stale`: `content_hash` không phải băm của tài liệu dựng lúc này), của một truyện hoặc của tất cả. Không xét việc phát hành: dòng chờ phát hành là trạng thái bình thường, đếm riêng (§6.1). Dùng trong test SQL và sau mỗi lần áp migration lên production. | 1 |
| `private.fc_stories_rebuild_chapter_editions_trigger()` và hai trigger trên `story_chapters` (`trg_story_chapters__after_insert_editions`, `trg_story_chapters__after_update_editions`) | Chạy khi `is_visible` đổi (hoặc chương được chèn ở trạng thái hiển thị). `is_visible` đi theo trạng thái và việc xoá của chương lẫn của truyện, nên `fc_stories_set_chapter_status`, `fc_stories_publish_draft_chapters`, `fc_stories_set_story_status`, `fc_stories_delete_chapter`, `fc_stories_delete_story` không cần gọi hàm dựng. | 1 |
| `fc_stories_save_chapter_content` | Đầu hàm lấy `FOR SHARE` trên dòng truyện (ED4). Cuối hàm dựng lại chương (nội dung đổi không làm `is_visible` đổi). Từ đánh dấu tay ghi `language_id` của ngôn ngữ văn bản. Chữ ký giữ nguyên. | 1 |
| `fc_stories_set_chapter_status` | Lấy `FOR SHARE` trên dòng truyện trước khi khoá dòng chương (ED4); trigger theo `is_visible` dựng bản đọc bên trong khoá đó. Chữ ký giữ nguyên. | 1 |
| `fc_stories_save_story` | Khi danh sách ngôn ngữ hoặc ngôn ngữ văn bản đổi thì dựng lại cả truyện; ngôn ngữ văn bản đổi thì từ đánh dấu đổi `language_id` theo. Chữ ký giữ nguyên. | 1 |
| `private.fc_stories_match_chapter_terms` | Từ khớp theo bộ thẻ ghi `language_id` của ngôn ngữ văn bản. | 1 |
| `fc_stories_list_chapter_edition_keys(p_chapter_ids uuid[], p_language_id smallint)` (mới) | Với mỗi chương hỏi (tối đa 200): mã băm và cỡ của bản đọc **đã phát hành** ở ngôn ngữ hỏi; ngôn ngữ đó không hiển thị hoặc chưa phát hành thì của bản gốc (STY-103). Chương không hiển thị hoặc không tồn tại bị bỏ khỏi kết quả, không báo lỗi (AC-ST11). Cấp cho `authenticated`: Edge Function gọi bằng JWT của người đọc để quyết định ký URL cho ai. | 1 |
| `fc_stories_list_unpublished_chapter_editions(p_limit integer)` (mới) | Hàng chờ phát hành: các dòng có `published_hash` khác `content_hash`, cũ trước, kèm tài liệu dựng ngay lúc gọi (dạng chuỗi) và băm của chính chuỗi đó. Chỉ `service_role`. | 1 |
| `fc_stories_mark_chapter_edition_published(p_chapter_id uuid, p_language_id smallint, p_content_hash text)` (mới) | So-rồi-ghi: chỉ khi `content_hash` của dòng vẫn bằng `p_content_hash` thì đặt `published_hash`, `published_byte_size`, `published_at`. Trả `true` khi đã ghi. Chương bị sửa lần nữa trong lúc tải lên thì trả `false`, dòng vẫn chờ. Chỉ `service_role`. | 1 |
| `fc_stories_dispatch_edition_publish()` (mới) và lịch `pg_cron` mỗi phút | Khi có dòng chờ thì gọi Edge Function `media` một lần qua `pg_net`; URL, secret dùng chung và JWT qua cổng lấy từ Vault (ba secret, §6.1; theo mẫu `fc_srs_dispatch_reminders`); thiếu một secret thì không gọi, `pg_net` lỗi thì chỉ ghi cảnh báo. | 6 |
| `fc_stories_list_unreferenced_edition_hashes(p_hashes text[])` (mới) | Trong các mã băm đưa vào (tối đa 1.000), trả những mã không còn dòng nào dùng (cả `content_hash` lẫn `published_hash`), để lượt dọn xoá object mồ côi. Chỉ `service_role`. | 6 |
| `fc_stories_save_story_edition(p_story_id, p_language_id, p_title, p_description, p_status)` (mới) | Sửa tên, mô tả, trạng thái của một ngôn ngữ dịch; đổi trạng thái thì dựng lại cả truyện; ghi audit. Quyền `stories.edit`. Từ đây `fc_stories_save_story` ghi ngôn ngữ mới là `draft` (STY-91). | 4 |
| `fc_stories_save_chapter_titles(p_chapter_id, p_titles jsonb)` (mới) | Ghi `title_translations`; từ chối khoá không thuộc ngôn ngữ dịch của truyện. | 4 |
| `fc_stories_get_story_editor`, `fc_stories_get_chapter_editor` | Trả thêm tên, mô tả, trạng thái và tỉ lệ đã dịch theo ngôn ngữ; tên chương theo ngôn ngữ. | 4 |
| `fc_stories_get_chapter` | Giữ tới đợt thu hẹp cho bản app cũ. | 5 |

Migration dựng mục lục cho dữ liệu đang có (694 chương × 2 ngôn ngữ) lặp theo chương và tự chạy hàm kiểm ở cuối: lệch một dòng thì migration thất bại. Dựng tài liệu để tính băm mất khoảng 25 giây, kiểm chừng ấy nữa (đo 2026-12-26), nên migration nâng `statement_timeout` (production: 120 s) cho riêng nó. Nó ghi 1.388 dòng nhỏ, không ghi chữ. Sau khi áp, chạy lại `private.fc_stories_validate_chapter_editions()` và phải trả về 0 dòng; cả 1.388 dòng ở trạng thái chờ phát hành tới khi WP 6 triển khai.

### 6.1 Phát hành lên R2 (Edge Function `media`, WP 6)

`media` là cổng R2 duy nhất của app (giữ khoá R2, đã có lớp ký SigV4, cấu hình, CORS, lượt dọn), nên việc phát hành là hai action mới của nó, không thêm function và không thêm bộ khoá R2 thứ hai.

| Action | Ai gọi | Làm gì |
|---|---|---|
| `publish-story-editions` | `fc_stories_dispatch_edition_publish` (cron; secret dùng chung ở header `x-cleanup-secret`, cùng secret với `cleanup`), hoặc một editor đã đăng nhập | Lặp tới khi hàng chờ rỗng hoặc hết ngân sách của lượt (4 MiB tài liệu hoặc 40 giây, vì một worker chỉ có 2 giây CPU): lấy lô 10 dòng từ `fc_stories_list_unpublished_chapter_editions`; với mỗi dòng: kiểm SHA-256 của chuỗi nhận được đúng bằng băm kèm theo, nén gzip, `PUT` vào `v1/<băm>.json`, rồi gọi `fc_stories_mark_chapter_edition_published`. Một dòng lỗi được ghi log (không ghi chữ của chương) và bỏ qua, không chặn các dòng sau; mỗi dòng chỉ thử một lần trong một lượt. Trả `{ published, superseded, failed, drained }`: `superseded` là dòng đã tải lên nhưng chương bị sửa lần nữa nên chưa được ghi nhận, `drained` là lượt đã thấy hàng chờ rỗng. |
| `story-edition-urls` | người đọc đã đăng nhập (JWT) | Nhận `chapterIds` (1 đến 200 UUID) và `languageId`; gọi `fc_stories_list_chapter_edition_keys` bằng JWT của người gọi; trả `{ editions: [{ chapterId, languageId, hash, byteSize, url, expiresAt }] }` với URL `GET` ký hạn 300 giây. Chương không đọc được bị bỏ khỏi kết quả. |
| `cleanup` (mở rộng) | như hiện nay | Sau phần dọn của media: liệt kê bucket bản đọc, hỏi `fc_stories_list_unreferenced_edition_hashes`, xoá object mồ côi cũ hơn một ngày. Ngay trước khi xoá, đọc lại ngày của object: object vừa được tải lên lại (chương quay về nội dung cũ) thì giữ. Kết quả có thêm `storyEditionOrphansDeleted`, là `null` khi bucket bản đọc không hỏi được; phần dọn của media vẫn trả 200. |

- **Bảo đảm:** `PUT` cùng một nội dung vào cùng một khoá là lặp lại vô hại, và ghi nhận là so-rồi-ghi, nên hai lượt chạy chồng nhau hay một lượt chết giữa chừng không làm sai mục lục; không cần khoá thuê. Thứ tự "tải lên trước, ghi nhận sau" bảo đảm `published_hash` không bao giờ trỏ vào object chưa có.
- **Theo dõi:** số dòng chờ phải về 0 vài phút sau mỗi lần sửa: `select count(*) from story_chapter_editions where published_hash is distinct from content_hash`. Lần đầu sau khi triển khai, cron tự rút hết 1.388 dòng.
- **Việc của chủ dự án trên Cloudflare và Supabase** (runbook `media-r2.md` bổ sung ở WP 6): tạo bucket `memox-story-editions` (riêng tư), CORS cho `GET` từ origin của app, mở quyền của token R2 sang bucket này, ba secret trong Vault cho cron (`story_editions_publish_url`, `story_editions_publish_secret`, `story_editions_publish_jwt`: `media` bật `verify_jwt` nên lời gọi của cron phải mang một JWT của project). Triển khai function khi chủ dự án đồng ý.
- **Giới hạn đã biết:** hàng chờ xếp cũ trước và mỗi lô 10 dòng, nên nếu 10 dòng đầu hàng lỗi mãi thì các dòng sau không tới lượt. Số dòng chờ không về 0 là dấu hiệu; cách xem log và xử lý ở runbook.
- Test của R2 là giả (luật repo); phần cần Cloudflare thật ghi BLOCKED ở runbook tới khi chạy trên bucket thật.

## 7. Đồng bộ

```yaml
# global_story_catalogue: đổi hai câu đang có
- SELECT story_id || ':' || language_id AS id, story_id, language_id, position, title, description FROM story_translation_languages WHERE status = 'published' AND story_id IN (…truyện đã xuất bản…)
- SELECT id, story_id, position, title, title_translations, word_count, first_published_at, updated_at FROM story_chapters WHERE is_visible = true

# Luồng mới
story_reading:
  queries:
    - SELECT chapter_id || ':' || language_id AS id, chapter_id, story_id, language_id, published_hash, published_byte_size, published_at FROM story_chapter_editions WHERE story_id = subscription.parameter('story_id') AND language_id = subscription.parameter('language_id') AND published_hash IS NOT NULL
    - SELECT …các cột đang đồng bộ…, language_id FROM story_glossary_terms WHERE …điều kiện đang có… AND language_id = subscription.parameter('language_id') AND chapter_id IN (…chương hiển thị của truyện…)
```

- Tham số do máy gửi. Mục lục không cần lặp điều kiện hiển thị trong câu: bảng chỉ có dòng của chương và ngôn ngữ đang hiển thị (ED2), test SQL kiểm bất biến này sau mỗi đường ghi. Từ đánh dấu vẫn lặp `is_visible` như `story_content`.
- Luồng chỉ mang dòng đã phát hành và không mang `content_hash`, `byte_size`: máy không cần biết bản đang chờ, và một dòng trên máy luôn có tài liệu tương ứng ở R2.
- Cú pháp đã qua bộ phân tích của PowerSync (`@powersync/service-sync-rules` 0.45.6, chạy ngoài repo, 2026-12-26): không lỗi; hai cảnh báo mới thuộc cùng loại với các luồng nội dung đang có (tham số do máy chọn, dữ liệu là nội dung công khai với người đã đăng nhập). Chủ dự án vẫn bấm Validate ở dashboard trước khi Deploy.
- **Thứ tự:** áp migration trước, triển khai `sync-config.yaml` sau (config chọn các cột mới). Triển khai là việc của chủ dự án.
- Cùng thay đổi với migration (WP 1): publication, `apps/web/src/infrastructure/powersync/schema-stories.ts`, `sync-stream-names.ts`, test đối chiếu `schema-parity.contract.test.ts`. Luồng `story_content` cũng chọn thêm `language_id` của từ đánh dấu để hai luồng trả cùng cột.
- Máy đọc một chương bằng hai phép tra theo id, không nối bảng: mã băm từ `story_chapter_editions`, rồi thân từ kho chương trên máy (§8.1); cả hai thêm vào guard query plan đã có (bài học `story-chapter-opens-in-20-seconds`), ở WP 2.

## 8. App

### 8.1 Lớp dữ liệu và nghiệp vụ

- `domain/story-editions.ts` (mới, TypeScript thuần): kiểu `ReadingChoice { primary, secondary }`; `editionsOf(story, languages)`; `resolveChoice(...)` theo STY-95; `helperLanguageOf(...)` theo STY-98; `blocksFromEdition(document)`; `pairEditions(primary, secondary)` ghép theo `id`; quy đổi `char_offset` theo `n` (ED9).
- **Kho chương trên máy (ED17):** bảng chỉ-trên-máy `story_edition_documents` trong schema PowerSync (`localOnly`), id là mã băm, cột `body` (chuỗi tài liệu), `byte_size`, `fetched_at`. Không đồng bộ lên, không đồng bộ xuống.
- `data/`: tra mã băm ở mục lục rồi tra thân ở kho theo id; bộ tải: gọi action `story-edition-urls` của `media` cho một lô chương, `fetch` từng URL, kiểm SHA-256 bằng WebCrypto (STY-104), ghi vào kho; Zod cho tài liệu.
- **Hàng tải nền (STY-102):** với truyện trong thư viện, tải lần lượt mọi dòng mục lục chưa có thân trên máy, vài tài liệu cùng lúc, lùi dần khi lỗi, nối lại khi có mạng. Truyện ngoài thư viện chỉ tải chương đang mở và vài chương kế (STY-103). Dọn: xoá thân không còn dòng mục lục nào trên máy trỏ tới (STY-105).
- `hooks/use-chapter-blocks.ts` đổi nguồn sang bản đọc, giữ nguyên kiểu trả về; `use-story-library-sync.ts` đăng ký `story_reading` theo STY-102 và chạy hàng tải nền.
- Lựa chọn của truyện lưu ở `localStorage` (`memox.story.lang.<storyId>`, cùng kiểu với `memox.ebook.lang.<id>`); lựa chọn gần nhất lưu ở preferences `story.reader.language`, `story.reader.second_language` (đồng bộ theo tài khoản).
- Tiến độ chương (`chapterRatio`) tính bằng độ dài chữ gốc (`n`), nên phần trăm giống nhau ở mọi ngôn ngữ.

### 8.2 Màn hình (đăng ký ở `docs/screens` trước khi viết code)

| Màn | Thay đổi |
|---|---|
| SCR-C-STORY-READER | Nút "Bản dịch" trên thanh đọc thành nút ngôn ngữ, mở menu hai nhóm: "Đọc bằng" (một lựa chọn trong các bản ngôn ngữ) và "Kèm bản" (Không, hoặc một bản khác). Nhãn nút là tên ngôn ngữ chính; trên điện thoại chỉ còn biểu tượng. Dòng báo STY-96. Tiêu đề trong chương có bản dịch (đang bị bỏ sót). |
| SCR-C-STORY | Tên, mô tả, danh sách chương theo ngôn ngữ chính. Cùng menu ngôn ngữ như màn đọc, đặt cạnh nút thư viện, để chọn trước khi tải. |
| SCR-C-STORIES, trang Đọc | Tên truyện theo ngôn ngữ chính của từng truyện; nhãn các ngôn ngữ có sẵn trên thẻ truyện; bộ lọc thêm "Có bản <ngôn ngữ>". |
| SCR-A-STORY | Mỗi ngôn ngữ dịch một dòng: tên, mô tả, trạng thái, tỉ lệ đã dịch, nút xuất bản/thu về nháp. |
| SCR-A-STORY-CHAPTER | Ô tên chương theo ngôn ngữ đang chọn (STY-81). |

Menu dựng bằng `DropdownMenu` với nhóm radio của `components/ui`. Việc giao diện theo `DESIGN.md` và skill `ui`: đo `pnpm verify:site --route <route> --final yes` ở 360 và 1440 px, sáng và tối, giao diện `vi`, `en`, `ko`.

### 8.3 Ngôn ngữ giao diện ở lần mở đầu (ED13)

`appearance-store` lấy `initial.locale` từ cache; khi chưa có cache thì dò `navigator.languages`, lấy mã đầu tiên khớp `SUPPORTED_LOCALES`, không khớp thì `vi`. Người đã chọn ngôn ngữ trong Cài đặt không bị đổi.

## 9. Thứ tự triển khai

Mở rộng trước, thu hẹp sau, để bản app cũ và tab soạn đang mở vẫn chạy.

| WP | Nội dung | Ai triển khai lên production |
|---|---|---|
| 1 | Server mở rộng: cột mới, bảng mục lục `story_chapter_editions`, hàm dựng, hàm kiểm, gắn vào các đường ghi, dựng mục lục cho dữ liệu đang có, hàng chờ phát hành và hàm ghi nhận, `fc_stories_list_chapter_edition_keys`, publication; `sync-config.yaml` (luồng `story_reading`, cột danh mục) và schema máy, vì bảng được đồng bộ phải đổi cả ba nơi trong một thay đổi; test SQL. App chưa đổi hành vi. | Áp migration khi chủ dự án đồng ý; sau đó chủ dự án triển khai sync config |
| 6 | Phát hành lên R2 (§6.1), làm ngay sau WP 1: hai action mới và lượt dọn mở rộng của Edge Function `media`, bucket bản đọc trong lớp lưu trữ, hàm cron và lịch, hàm lọc mã băm mồ côi, runbook. | Chủ dự án tạo bucket, CORS, quyền token, secret; áp migration và triển khai function khi chủ dự án đồng ý |
| 2 | Lớp dữ liệu và nghiệp vụ của app: kho chương trên máy, bộ tải và hàng tải nền; màn đọc chạy trên bản đọc, **hành vi như cũ** (chính = gốc, kèm = bản dịch khi đang bật). | Vercel như thường lệ, sau khi sync config của WP 1 đã triển khai và WP 6 đã phát hành hết hàng chờ |
| 3 | Giao diện: menu ngôn ngữ ở màn đọc và trang truyện, tên theo ngôn ngữ ở kệ sách, bộ lọc, dòng báo, `dir`, tự nhận ngôn ngữ máy. | Vercel như thường lệ |
| 4 | Trang quản trị: tên, mô tả, trạng thái theo ngôn ngữ; tên chương theo ngôn ngữ; số bản đọc đang chờ phát hành của truyện; `tools/story-translate` đẩy được tên. Sau đó dịch tên của 6 truyện và 694 chương sang tiếng Hàn. | Áp migration khi chủ dự án đồng ý |
| 5 | Thu hẹp: bỏ luồng `story_content`, đưa `story_paragraphs` và `story_paragraph_translations` ra khỏi publication (từ đây chữ của truyện rời hẳn PowerSync), bỏ `fc_stories_get_chapter`. Rồi **quyết định có nén phần soạn không** (lưu bản dịch phía soạn theo chương thay cho 160.946 dòng) dựa trên số đo database lúc đó. | Chủ dự án triển khai sync config; áp migration khi đồng ý |

Thứ tự làm: 1 → 6 → 2 → 3 → 5; WP 4 sau WP 1, song song với 2–3. Số WP giữ nguyên để khớp `docs/plans/wbs.md`; WP 6 thêm sau nên mang số lớn dù làm thứ hai. Mỗi WP là một PR từ một nhánh riêng tách từ `main`, qua `pnpm gate`, không tự merge. WP 5 chỉ làm khi chủ dự án xác nhận không còn bản app cũ nào cần luồng cũ.

## 10. Ngoài phạm vi

| Mục | Lý do | Mở lại khi |
|---|---|---|
| Đánh dấu từ trên bản dịch (trình soạn), bộ thẻ gắn theo bản dịch | Sáu bộ đang có 0 từ đánh dấu. Cột `language_id` đã sẵn nên không phải đổi đồng bộ lần nữa. | Có truyện cần học từ trên bản dịch |
| Định dạng đậm, nghiêng trong bản dịch; chú thích ảnh theo ngôn ngữ | Production có 0 đoạn có định dạng, 0 chú thích | Có nội dung cần |
| Thông báo "chương mới" theo ngôn ngữ người nhận; tên thẻ và cấp độ theo ngôn ngữ | Thuộc khu thông báo và danh mục chung | Có người dùng giao diện `en`, `ko` đáng kể |
| Đọc thử không cần đăng nhập, SEO | Quyết định sản phẩm riêng | Chủ dự án yêu cầu |
| Bản quyền nội dung | Không phải việc kỹ thuật | — |
| Lọc bình luận theo ngôn ngữ | Bình luận dùng chung (STY-100) | Bình luận nhiều ngôn ngữ gây rối |

## 11. Tiêu chí chấp nhận

| # | Tiêu chí |
|---|---|
| AC-ED01 | Sau WP 1, `private.fc_stories_validate_chapter_editions()` trả 0 dòng trên production; số dòng mục lục = số chương hiển thị × số ngôn ngữ hiển thị. Sau WP 6, số dòng chờ phát hành về 0 và mỗi `published_hash` có object ở R2. |
| AC-ED02 | Lưu lại một chương không đổi gì: không dòng mục lục nào được ghi. Sửa một đoạn gốc: ghi đúng các dòng của chương đó. Sửa một bản dịch tiếng Hàn: chỉ dòng tiếng Hàn của chương đó được ghi. Dòng được ghi thành chờ phát hành, `published_hash` của nó giữ nguyên. |
| AC-ED03 | Chương nháp, chương ẩn, chương của truyện ẩn, ngôn ngữ `draft`: không có dòng mục lục; `fc_stories_list_chapter_edition_keys`, action `story-edition-urls` và luồng `story_reading` không trả gì. Thu một ngôn ngữ về nháp: dòng của nó biến mất khỏi máy sau đồng bộ. |
| AC-ED13 | Ghi nhận phát hành với mã băm cũ (chương vừa bị sửa lần nữa): không ghi gì, dòng vẫn chờ. Hai lượt phát hành chạy chồng nhau: mục lục đúng, không dòng nào trỏ vào object chưa có. |
| AC-ED14 | Sửa một đoạn của chương đã phát hành: trong vòng hai phút máy đang online nhận mã băm mới và tải lại đúng một tài liệu; trong lúc chờ vẫn đọc được bản cũ. Tài liệu sai mã băm không được hiện (STY-104). |
| AC-ED15 | Sau WP 5, đọc một bộ truyện không làm PowerSync truyền chữ của chương: luồng `story_reading` chỉ mang dòng mục lục và từ đánh dấu. |
| AC-ED04 | Sau WP 2, màn đọc cho kết quả như trước với mọi truyện đang có (so trên một chương của mỗi bộ, hai chế độ bật và tắt bản dịch). |
| AC-ED05 | Giao diện `ko`, mở một bộ Kim Dung lần đầu: nội dung chương, tên truyện, tên chương, mục lục đều là tiếng Hàn (sau WP 4), không có chữ Việt ngoài đoạn chưa dịch. |
| AC-ED06 | Chọn chính = 한국어, kèm = Tiếng Việt: mỗi đoạn tiếng Hàn có đoạn tiếng Việt chữ phụ bên dưới. Đảo lại cũng đúng. |
| AC-ED07 | Đang đọc giữa chương ở tiếng Việt, đổi sang tiếng Hàn: vẫn ở đúng đoạn. Đóng và mở lại trên máy khác: đúng đoạn, đúng ngôn ngữ mặc định của tài khoản. |
| AC-ED08 | Thêm Lộc Đỉnh Ký vào thư viện với một ngôn ngữ: máy nhận 251 dòng mục lục qua đồng bộ và tải 251 tài liệu từ R2. Tải xong, tắt mạng: đọc được mọi chương ở ngôn ngữ đó. Tắt mạng giữa chừng: đọc được các chương đã tải, có mạng lại thì tải tiếp. |
| AC-ED09 | Sáu bộ trong thư viện, mở một chương 600 đoạn: đọc dữ liệu từ máy dưới 50 ms trên Chromium (đo bằng script, như lần đo 2026-12-23). |
| AC-ED10 | Truyện học được có nguồn tiếng Hàn và bản tiếng Việt, giao diện `vi`: mặc định mở bản gốc; nút dịch từng đoạn hiện tiếng Việt cả khi offline. |
| AC-ED11 | Máy có ngôn ngữ hệ thống tiếng Hàn, mở app lần đầu: giao diện tiếng Hàn. Người đã chọn Tiếng Việt trong Cài đặt: không đổi. |
| AC-ED12 | Người soạn thêm ngôn ngữ `en`: người đọc chưa thấy. Xuất bản `en` khi mới dịch 3 chương: người đọc thấy; chương chưa dịch có dòng báo STY-96. |

## 12. Điểm cần chủ dự án quyết

1. **ED12 và sáu bộ Kim Dung.** Đề xuất: "học được" nghĩa là truyện dùng để học ngôn ngữ gốc của nó (mặc định mở bản gốc, có từ vựng và bộ thẻ). Sáu bộ Kim Dung là truyện đọc giải trí nên chuyển thành truyện thường; khi đó người dùng giao diện tiếng Hàn mở ra là bản Hàn. Sáu bộ không mất gì (0 từ đánh dấu, 0 bộ thẻ gắn).
2. **Ngân sách.** Đã chốt 2026-12-26: trần database 500 MB, thân bản đọc sang R2 (ED14). Còn mở: PowerSync có đang ở gói free không và dashboard báo "data hosted" bao nhiêu; tổ chức Supabase có project nào khác không (hạn mức 500 MB tính chung). Phần soạn (165 MB) vẫn lớn dần theo số truyện, nên việc nén ở WP 5 vẫn cần trước khi thêm nhiều bộ.
3. **Áp migration lên production**, **triển khai sync config** và **triển khai Edge Function**: mỗi lần tôi sẽ hỏi trước; sync config do chủ dự án triển khai.
4. **Bản app cũ.** WP 5 cần biết còn bản mobile nào đã phát hành đang dùng luồng `story_content` không.
5. **Việc trên Cloudflare và Supabase cho WP 6** (chỉ chủ dự án làm được): tạo bucket `memox-story-editions`, CORS `GET` cho origin của app, mở quyền token R2 sang bucket đó, ba secret trong Vault. Từng bước và thứ tự ở [`docs/runbooks/media-r2.md`](../../runbooks/media-r2.md), mục "Bản đọc của truyện".
6. **ED16: đã chốt 2026-12-26**, bucket riêng tư với URL ký. Cái giá là mỗi lô chương cần một lượt gọi Edge Function; công khai sau CDN vẫn đổi sau được mà không phải đổi tên object.
7. **Ebook cũng đưa tài liệu dài qua PowerSync** (ngoài phạm vi M42, ghi để không quên): `ebook_chapter_revisions.document_json` 18 MB và `ebook_chapter_translation_revisions.translations_json` 9,6 MB trong database (đo 2026-12-26), đồng bộ theo từng cuốn. Nhỏ hơn truyện sáu lần nên chưa gấp; khi số sách tăng thì xét cùng cách làm của ED14.

## 13. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Phần đọc lệch phần soạn vì một đường ghi quên gọi hàm dựng | Một hàm dựng duy nhất; hàm kiểm chạy trong `pnpm test:db` sau mỗi kịch bản ghi, và chạy trên production sau mỗi lần áp migration. |
| Hai người ghi cùng lúc (lưu chương trong khi đổi ngôn ngữ của truyện) làm mỗi lần dựng đọc dữ liệu thiếu phần của bên kia | Dòng truyện là khoá chung (ED4): ghi chương lấy `FOR SHARE`, ghi truyện lấy `FOR UPDATE`. Ca hai phiên trong `scripts/test-db.sh` giữ luật này. |
| Sửa một chữ làm máy tải lại cả chương (tối đa khoảng 231 kB trước nén) | Chấp nhận: sửa hiếm hơn đọc nhiều lần; trước đây một lần lưu từng gửi lại cả chương theo từng dòng. Tải từ R2, không tính vào hạn mức PowerSync. |
| Hai bản ngôn ngữ trên máy lệch phiên bản trong lúc đồng bộ | Ghép theo `id`; khối không có ở bản kèm thì không vẽ dòng kèm. |
| Dựng lại cả truyện khi đổi trạng thái ngôn ngữ chạm `statement_timeout` | Đã đo 2026-12-26: dựng cả 694 chương × 2 ngôn ngữ mất khoảng 25 giây, một truyện dài nhất (251 chương) chỉ là một phần của số đó, xa hạn 120 giây. |
| Postgres và R2 không có transaction chung | Tải lên trước, ghi nhận sau, bằng so-rồi-ghi (ED15): mục lục không bao giờ trỏ vào object chưa có; object thừa do lượt chết giữa chừng được lượt dọn xoá. |
| Phát hành đứng (cron tắt, thiếu secret, R2 lỗi, function chưa triển khai) | Người đọc vẫn đọc bản đã phát hành; bản sửa chưa tới. Theo dõi bằng số dòng chờ (§6.1); WP 4 hiện số này ở trang quản trị truyện. |
| Một tài liệu lỗi mãi khi tải lên | Lỗi của từng dòng được ghi log và bỏ qua trong lượt; hàng chờ xếp cũ trước nên dòng lỗi đứng đầu mỗi lô. Lô (10 dòng) lớn hơn số dòng lỗi thì các dòng khác vẫn đi; số dòng chờ không về 0 là dấu hiệu để xem log. |
| R2 hoặc Edge Function không gọi được lúc đọc | Chương đã có trên máy vẫn đọc được; chương chưa tải báo lỗi tải và thử lại. Không có đường dự phòng qua Postgres (ED17): một cơ chế cho một việc. |
| URL ký hết hạn trước khi tải xong một lô | Bộ tải xin URL theo lô nhỏ ngay trước khi tải; URL hết hạn thì xin lại. |
| Hạn mức lượt gọi Edge Function của gói free (500.000 lượt mỗi tháng, tra 2026-12-26) | Xin URL theo lô (tối đa 200 chương một lượt), tài liệu đã tải không xin lại. Cron chỉ gọi khi có dòng chờ; hàng chờ kẹt thì tốn 43.200 lượt mỗi tháng, nên số dòng chờ không về 0 phải được xử lý chứ không để đó. |
| Chương quay về đúng nội dung cũ trong lúc lượt dọn đang xoá object của nội dung đó | Lượt dọn đọc lại ngày của object ngay trước khi xoá, nên object vừa được tải lên lại thì giữ. Còn một khe rất ngắn giữa lần đọc đó và lệnh xoá; nếu rơi vào, URL ký của chương trả 404 và cách phát hành lại ở runbook. |
| Object mồ côi ở R2 tăng dần sau mỗi lần sửa | Lượt dọn của `media` xoá object không còn dòng nào dùng và cũ hơn một ngày (§6.1). |
| Người đọc đang bật bản dịch thấy khác sau khi lên bản mới | STY-95 đọc lựa chọn cũ thành song ngữ; AC-ED04 kiểm. |

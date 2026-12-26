# MemoX — Truyện theo bản ngôn ngữ (đọc trọn vẹn bằng bất kỳ ngôn ngữ nào đã dịch)

> **Trạng thái: chủ dự án duyệt thiết kế 2026-12-26** ("Duyệt, làm theo đề xuất"), sau khi chọn hướng C cùng ngày: "Tao nghĩ nên đưa ra một solution triệt để kiến trúc được tối ưu" → "Được, chọn C, hãy thực hiện". Kế hoạch: [`docs/plans/wbs.md`](../../plans/wbs.md) mốc M42; WP 1 (42.1) ở [`2026-12-26-stories-editions-server.md`](../../plans/2026-12-26-stories-editions-server.md). Mở rộng [`stories.md`](stories.md) (M21) và [`stories-multilingual.md`](stories-multilingual.md) (M25): luật nào không nhắc ở đây thì giữ nguyên. Các điểm ghi "agent chọn" là đề xuất của tài liệu này. Mã màn chốt lúc đăng ký.

## 1. Mục đích

Một truyện đọc được **trọn vẹn** bằng bất kỳ ngôn ngữ nào đã có bản dịch: nội dung chương, tên truyện, mô tả, tên chương, kệ sách. Thêm ngôn ngữ thứ tư, thứ năm không làm app chậm và không làm database phình theo cấp số.

**Vì sao mô hình hiện tại (M25) không đủ** (đo trên production 2026-12-26):

| Giới hạn | Số đo |
|---|---|
| Mỗi đoạn là một dòng; bản dịch là dòng phụ | 235.684 đoạn, 160.946 bản dịch; bảng truyện chiếm 165 MB trong 311 MB database; thêm một ngôn ngữ cho sáu bộ ≈ +55 MB |
| Máy tải theo dòng, mọi ngôn ngữ | Thêm Lộc Đỉnh Ký vào thư viện = 37.494 dòng. Hai lỗi 2026-12-23 (`story-chapter-opens-in-20-seconds`, `chapter-save-rewrites-every-paragraph`) đều từ số dòng này |
| Bản dịch là hạng hai | Màn đọc luôn vẽ bản gốc; tên truyện, mô tả, tên chương chỉ một ngôn ngữ; ngôn ngữ dịch không có trạng thái nháp |

## 2. Khái niệm

- **Bản ngôn ngữ của truyện**: một cặp (truyện, ngôn ngữ) có tên, mô tả, trạng thái. Bản gốc (ngôn ngữ văn bản) cũng là một bản ngôn ngữ, luôn có.
- **Bản đọc của chương**: một cặp (chương, ngôn ngữ) chứa toàn bộ chương ở ngôn ngữ đó dưới dạng một tài liệu JSON. Đây là thứ duy nhất màn đọc cần, cả online lẫn offline.
- **Phần soạn** (bảng theo đoạn hiện có) là nguồn sự thật. **Phần đọc** (bản đọc của chương) là dữ liệu dẫn xuất, do server dựng lại mỗi khi phần soạn đổi. Ebook của app đã dùng đúng cách tách này (`ebook_chapter_revisions`, `ebook_chapter_translation_revisions`).

## 3. Quyết định

| # | Quyết định |
|---|---|
| ED1 | **Tách phần soạn và phần đọc** (chủ dự án chọn hướng C). Phần soạn giữ nguyên bảng và RPC ở các đợt đầu; trình soạn và `tools/story-translate` không đổi cách lưu nội dung. |
| ED2 | **Bảng đọc `story_chapter_editions`**, một dòng cho mỗi (chương, ngôn ngữ). Dòng chỉ tồn tại khi chương đang hiển thị (`story_chapters.is_visible`) và ngôn ngữ đang hiển thị (ngôn ngữ văn bản, hoặc ngôn ngữ dịch `published`). |
| ED3 | **Tài liệu tự đủ** (agent chọn). Khối chưa dịch mang chữ gốc kèm cờ `src`, nên máy chỉ cần tải đúng ngôn ngữ đang đọc, và "đoạn chưa dịch thì hiện bản gốc" chạy được cả khi offline. |
| ED4 | **Một hàm dựng duy nhất** `private.fc_stories_rebuild_chapter_editions(p_chapter_id)`, là nơi duy nhất ghi bảng đọc. Mọi đường ghi đi qua nó (trigger theo `is_visible`, hai lời gọi trong RPC lưu); nó chỉ ghi dòng có nội dung đổi (bài học `chapter-save-rewrites-every-paragraph`). Hàm kiểm `private.fc_stories_validate_chapter_editions()` trả về mọi chỗ lệch giữa phần đọc và phần soạn. **Dòng truyện là khoá** của mọi thứ quyết định bản đọc: hàm ghi một chương lấy `FOR SHARE` trên dòng truyện rồi mới khoá dòng chương, hàm ghi cả truyện lấy `FOR UPDATE`; nhờ vậy lưu chương và đổi ngôn ngữ của cùng truyện chờ nhau, còn hai chương của cùng truyện vẫn lưu song song (sổ lỗi `2026-12-26-story-editions-stale-when-language-change-overlaps-chapter-save`). |
| ED5 | **Lưu là có hiệu lực ngay**, như hiện nay (agent chọn): lưu một chương đã xuất bản thì dựng lại bản đọc của chương đó trong cùng transaction. Không thêm bước "xuất bản bản sửa". |
| ED6 | **Tên theo ngôn ngữ ở danh mục** (agent chọn): `story_translation_languages` thêm `title`, `description`, `status`; `story_chapters` thêm `title_translations jsonb` (khoá là id ngôn ngữ dạng chuỗi, như `story_glossary_terms.meanings`). Thiếu tên ở một ngôn ngữ thì hiện tên gốc. |
| ED7 | **Mỗi ngôn ngữ dịch có trạng thái** `draft` hoặc `published` (theo mẫu `ebook_translation_languages.status`). Người đọc chỉ thấy ngôn ngữ `published`. Ngôn ngữ đang có của các truyện được chuyển thành `published`. Tới khi trang quản trị có nút nháp/xuất bản (WP 4), `fc_stories_save_story` vẫn ghi ngôn ngữ mới là `published` để hành vi không đổi. |
| ED8 | **Đồng bộ theo (truyện, ngôn ngữ)**: luồng mới `story_reading`. Máy chỉ tải ngôn ngữ đang dùng. Luồng cũ `story_content` giữ tới đợt thu hẹp. |
| ED9 | **Chỗ đang đọc không đổi bảng, không đổi RPC** (agent chọn). `char_offset` vẫn tính trên chữ gốc (STY-16). Khối đã dịch mang `n` là độ dài chữ gốc; máy quy đổi theo tỉ lệ khi lưu và khi mở lại. Đổi ngôn ngữ giữa chừng vẫn ở đúng đoạn, lệch tối đa vài dòng trong đoạn. |
| ED10 | **Từ đánh dấu vẫn là dòng riêng**, thêm cột `language_id` (bản ngôn ngữ mà từ bám vào; hiện có = ngôn ngữ văn bản). Trình soạn chưa cho đánh dấu từ trên bản dịch ở đợt này (§10). |
| ED11 | **Lựa chọn đọc gồm ngôn ngữ chính và ngôn ngữ kèm (tuỳ ý)**, nhớ theo truyện trên máy; lựa chọn gần nhất nhớ theo tài khoản làm mặc định cho truyện khác (agent chọn). |
| ED12 | **Mặc định khi chưa chọn** (agent chọn, cần chủ dự án xác nhận, §12): truyện "học được" mở bản gốc; truyện thường mở bản ngôn ngữ trùng giao diện nếu có, không thì bản gốc. Sáu bộ Kim Dung chuyển thành truyện thường. |
| ED13 | **App tự nhận ngôn ngữ của máy ở lần mở đầu** (`navigator.languages` khớp `vi`, `en`, `ko`), chỉ khi người dùng chưa từng chọn ngôn ngữ giao diện. |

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

- **STY-102** (thay ML5). Truyện trong thư viện tải: ngôn ngữ chính, ngôn ngữ kèm nếu có, và với truyện học được thì thêm ngôn ngữ trợ giúp (để nút dịch từng đoạn chạy offline). Đổi lựa chọn thì tải ngôn ngữ mới và bỏ ngôn ngữ không còn dùng.
- **STY-103.** Truyện không ở trong thư viện đọc online: máy hỏi server đúng bản đọc của chương ở ngôn ngữ cần, cùng định dạng với bản đã tải.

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
| `document jsonb` | toàn bộ chương ở ngôn ngữ này |
| `content_hash text` | `md5` của `document`; hàm dựng so băm để bỏ qua dòng không đổi; không đồng bộ xuống máy |
| `created_at`, `updated_at timestamptz` | `updated_at` đổi khi `document` đổi |

Khoá chính `(chapter_id, language_id)`. Bảng chỉ có dòng của chương đang hiển thị và ngôn ngữ đang hiển thị, nên bản thân bảng là bộ lọc; RLS (chỉ đọc cho `authenticated`, theo `story_chapters.is_visible`) là lớp khoá thứ hai. Ghi chỉ qua hàm dựng. Id đồng bộ: `chapter_id:language_id`.

**Định dạng `document` (phiên bản 1):**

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

| | Hiện tại | Sau đợt mở rộng | Sau đợt thu hẹp |
|---|---|---|---|
| Dòng tải về máy, Lộc Đỉnh Ký | 37.494 | 251 mỗi ngôn ngữ | 251 mỗi ngôn ngữ |
| Server | 165 MB bảng truyện | thêm khoảng 60–90 MB: 1.388 bản đọc (694 chương × 2 ngôn ngữ), 62 triệu ký tự, 93 MB JSONB trước nén (đo bằng câu đọc trên production 2026-12-26). Số thật sau nén đo ngay sau khi áp migration | xem §9, WP 5 |
| Khối lớn nhất của một dòng | 1 đoạn | 212.216 ký tự (chương dài nhất trong sáu bộ) | như trước |

## 6. Server

| Routine | Thay đổi | WP |
|---|---|---|
| `private.fc_stories_get_chapter_edition_document(p_chapter_id uuid, p_language_id smallint)` (mới) | Hàm thuần, trả tài liệu v1 của một (chương, ngôn ngữ) từ phần soạn. Hàm dựng và hàm kiểm dùng chung, nên hai bên đọc phần soạn theo cùng một cách. | 1 |
| `private.fc_stories_rebuild_chapter_editions(p_chapter_id uuid)` (mới) | Dựng lại mọi bản đọc của một chương: với mỗi ngôn ngữ đang hiển thị thì ghi dòng nếu băm đổi; xoá dòng của ngôn ngữ không còn hiển thị hoặc khi chương không hiển thị. Trả số dòng đã ghi hoặc xoá. | 1 |
| `private.fc_stories_rebuild_story_editions(p_story_id uuid)` (mới) | Gọi hàm trên cho mọi chương của truyện. | 1 |
| `private.fc_stories_validate_chapter_editions(p_story_id uuid default null)` (mới) | Trả về (chương, ngôn ngữ, `missing` \| `extra` \| `stale`) cho mọi chỗ phần đọc lệch phần soạn, của một truyện hoặc của tất cả. Dùng trong test SQL và sau mỗi lần áp migration lên production. | 1 |
| `private.fc_stories_rebuild_chapter_editions_trigger()` và hai trigger trên `story_chapters` (`trg_story_chapters__after_insert_editions`, `trg_story_chapters__after_update_editions`) | Chạy khi `is_visible` đổi (hoặc chương được chèn ở trạng thái hiển thị). `is_visible` đi theo trạng thái và việc xoá của chương lẫn của truyện, nên `fc_stories_set_chapter_status`, `fc_stories_publish_draft_chapters`, `fc_stories_set_story_status`, `fc_stories_delete_chapter`, `fc_stories_delete_story` không cần gọi hàm dựng. | 1 |
| `fc_stories_save_chapter_content` | Đầu hàm lấy `FOR SHARE` trên dòng truyện (ED4). Cuối hàm dựng lại chương (nội dung đổi không làm `is_visible` đổi). Từ đánh dấu tay ghi `language_id` của ngôn ngữ văn bản. Chữ ký giữ nguyên. | 1 |
| `fc_stories_set_chapter_status` | Lấy `FOR SHARE` trên dòng truyện trước khi khoá dòng chương (ED4); trigger theo `is_visible` dựng bản đọc bên trong khoá đó. Chữ ký giữ nguyên. | 1 |
| `fc_stories_save_story` | Khi danh sách ngôn ngữ hoặc ngôn ngữ văn bản đổi thì dựng lại cả truyện; ngôn ngữ văn bản đổi thì từ đánh dấu đổi `language_id` theo. Chữ ký giữ nguyên. | 1 |
| `private.fc_stories_match_chapter_terms` | Từ khớp theo bộ thẻ ghi `language_id` của ngôn ngữ văn bản. | 1 |
| `fc_stories_get_chapter_edition(p_chapter_id uuid, p_language_id smallint)` (mới) | Trả đúng dòng bản đọc (`chapter_id`, `story_id`, `language_id`, `document`, `updated_at`, cùng hình dạng với dòng đồng bộ) cho truyện không ở trong thư viện. Ngôn ngữ không hiển thị thì trả bản gốc. Chương không hiển thị đọc như không tồn tại (AC-ST11). | 1 |
| `fc_stories_save_story_edition(p_story_id, p_language_id, p_title, p_description, p_status)` (mới) | Sửa tên, mô tả, trạng thái của một ngôn ngữ dịch; đổi trạng thái thì dựng lại cả truyện; ghi audit. Quyền `stories.edit`. Từ đây `fc_stories_save_story` ghi ngôn ngữ mới là `draft` (STY-91). | 4 |
| `fc_stories_save_chapter_titles(p_chapter_id, p_titles jsonb)` (mới) | Ghi `title_translations`; từ chối khoá không thuộc ngôn ngữ dịch của truyện. | 4 |
| `fc_stories_get_story_editor`, `fc_stories_get_chapter_editor` | Trả thêm tên, mô tả, trạng thái và tỉ lệ đã dịch theo ngôn ngữ; tên chương theo ngôn ngữ. | 4 |
| `fc_stories_get_chapter` | Giữ tới đợt thu hẹp cho bản app cũ. | 5 |

Migration dựng bản đọc cho dữ liệu đang có (694 chương × 2 ngôn ngữ) lặp theo chương và tự chạy hàm kiểm ở cuối: lệch một dòng thì migration thất bại. Dựng mất khoảng 25 giây, kiểm chừng ấy nữa (đo 2026-12-26), nên migration nâng `statement_timeout` (production: 120 s) cho riêng nó. Sau khi áp, chạy lại `private.fc_stories_validate_chapter_editions()` và phải trả về 0 dòng.

## 7. Đồng bộ

```yaml
# global_story_catalogue: đổi hai câu đang có
- SELECT story_id || ':' || language_id AS id, story_id, language_id, position, title, description FROM story_translation_languages WHERE status = 'published' AND story_id IN (…truyện đã xuất bản…)
- SELECT id, story_id, position, title, title_translations, word_count, first_published_at, updated_at FROM story_chapters WHERE is_visible = true

# Luồng mới
story_reading:
  queries:
    - SELECT chapter_id || ':' || language_id AS id, chapter_id, story_id, language_id, document, updated_at FROM story_chapter_editions WHERE story_id = subscription.parameter('story_id') AND language_id = subscription.parameter('language_id')
    - SELECT …các cột đang đồng bộ…, language_id FROM story_glossary_terms WHERE …điều kiện đang có… AND language_id = subscription.parameter('language_id') AND chapter_id IN (…chương hiển thị của truyện…)
```

- Tham số do máy gửi. Bản đọc không cần lặp điều kiện hiển thị trong câu: bảng chỉ có dòng của chương và ngôn ngữ đang hiển thị (ED2), test SQL kiểm bất biến này sau mỗi đường ghi. Từ đánh dấu vẫn lặp `is_visible` như `story_content`.
- Cú pháp đã qua bộ phân tích của PowerSync (`@powersync/service-sync-rules` 0.45.6, chạy ngoài repo, 2026-12-26): không lỗi; hai cảnh báo mới thuộc cùng loại với các luồng nội dung đang có (tham số do máy chọn, dữ liệu là nội dung công khai với người đã đăng nhập). Chủ dự án vẫn bấm Validate ở dashboard trước khi Deploy.
- **Thứ tự:** áp migration trước, triển khai `sync-config.yaml` sau (config chọn các cột mới). Triển khai là việc của chủ dự án.
- Cùng thay đổi với migration (WP 1): publication, `apps/web/src/infrastructure/powersync/schema-stories.ts`, `sync-stream-names.ts`, test đối chiếu `schema-parity.contract.test.ts`. Luồng `story_content` cũng chọn thêm `language_id` của từ đánh dấu để hai luồng trả cùng cột.
- Máy đọc một chương bằng `SELECT document FROM story_chapter_editions WHERE id = ?` (tra theo id, không nối bảng), và thêm vào guard query plan đã có (bài học `story-chapter-opens-in-20-seconds`), ở WP 2.

## 8. App

### 8.1 Lớp dữ liệu và nghiệp vụ

- `domain/story-editions.ts` (mới, TypeScript thuần): kiểu `ReadingChoice { primary, secondary }`; `editionsOf(story, languages)`; `resolveChoice(...)` theo STY-95; `helperLanguageOf(...)` theo STY-98; `blocksFromEdition(document)`; `pairEditions(primary, secondary)` ghép theo `id`; quy đổi `char_offset` theo `n` (ED9).
- `data/`: đọc bản đọc từ máy theo id; RPC `fc_stories_get_chapter_edition`; Zod cho `document`.
- `hooks/use-chapter-blocks.ts` đổi nguồn sang bản đọc, giữ nguyên kiểu trả về; `use-story-library-sync.ts` đăng ký `story_reading` theo STY-102.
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
| 1 | Server mở rộng: cột mới, `story_chapter_editions`, hàm dựng, hàm kiểm, gắn vào các đường ghi, dựng dữ liệu đang có, `fc_stories_get_chapter_edition`, publication; `sync-config.yaml` (luồng `story_reading`, cột danh mục) và schema máy, vì bảng được đồng bộ phải đổi cả ba nơi trong một thay đổi; test SQL. App chưa đổi hành vi. | Áp migration khi chủ dự án đồng ý; sau đó chủ dự án triển khai sync config |
| 2 | Lớp dữ liệu và nghiệp vụ của app; màn đọc chạy trên bản đọc, **hành vi như cũ** (chính = gốc, kèm = bản dịch khi đang bật). | Vercel như thường lệ, sau khi sync config của WP 1 đã triển khai |
| 3 | Giao diện: menu ngôn ngữ ở màn đọc và trang truyện, tên theo ngôn ngữ ở kệ sách, bộ lọc, dòng báo, `dir`, tự nhận ngôn ngữ máy. | Vercel như thường lệ |
| 4 | Trang quản trị: tên, mô tả, trạng thái theo ngôn ngữ; tên chương theo ngôn ngữ; `tools/story-translate` đẩy được tên. Sau đó dịch tên của 6 truyện và 694 chương sang tiếng Hàn. | Áp migration khi chủ dự án đồng ý |
| 5 | Thu hẹp: bỏ luồng `story_content`, đưa `story_paragraphs` và `story_paragraph_translations` ra khỏi publication, bỏ `fc_stories_get_chapter`. Rồi **quyết định có nén phần soạn không** (lưu bản dịch phía soạn theo chương thay cho 160.946 dòng) dựa trên số đo sau WP 1. | Chủ dự án triển khai sync config; áp migration khi đồng ý |

Mỗi WP là một PR từ một nhánh riêng tách từ `main`, qua `pnpm gate`, không tự merge. WP 5 chỉ làm khi chủ dự án xác nhận không còn bản app cũ nào cần luồng cũ.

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
| AC-ED01 | Sau WP 1, `private.fc_stories_validate_chapter_editions()` trả 0 dòng trên production; số bản đọc = số chương hiển thị × số ngôn ngữ hiển thị. |
| AC-ED02 | Lưu lại một chương không đổi gì: không dòng bản đọc nào được ghi. Sửa một đoạn gốc: ghi đúng các dòng của chương đó. Sửa một bản dịch tiếng Hàn: chỉ dòng tiếng Hàn của chương đó được ghi. |
| AC-ED03 | Chương nháp, chương ẩn, chương của truyện ẩn, ngôn ngữ `draft`: không có dòng bản đọc; `fc_stories_get_chapter_edition` và luồng `story_reading` không trả gì. Thu một ngôn ngữ về nháp: dòng của nó biến mất khỏi máy sau đồng bộ. |
| AC-ED04 | Sau WP 2, màn đọc cho kết quả như trước với mọi truyện đang có (so trên một chương của mỗi bộ, hai chế độ bật và tắt bản dịch). |
| AC-ED05 | Giao diện `ko`, mở một bộ Kim Dung lần đầu: nội dung chương, tên truyện, tên chương, mục lục đều là tiếng Hàn (sau WP 4), không có chữ Việt ngoài đoạn chưa dịch. |
| AC-ED06 | Chọn chính = 한국어, kèm = Tiếng Việt: mỗi đoạn tiếng Hàn có đoạn tiếng Việt chữ phụ bên dưới. Đảo lại cũng đúng. |
| AC-ED07 | Đang đọc giữa chương ở tiếng Việt, đổi sang tiếng Hàn: vẫn ở đúng đoạn. Đóng và mở lại trên máy khác: đúng đoạn, đúng ngôn ngữ mặc định của tài khoản. |
| AC-ED08 | Thêm Lộc Đỉnh Ký vào thư viện với một ngôn ngữ: máy nhận 251 dòng bản đọc. Tắt mạng: đọc được mọi chương ở ngôn ngữ đó. |
| AC-ED09 | Sáu bộ trong thư viện, mở một chương 600 đoạn: đọc dữ liệu từ máy dưới 50 ms trên Chromium (đo bằng script, như lần đo 2026-12-23). |
| AC-ED10 | Truyện học được có nguồn tiếng Hàn và bản tiếng Việt, giao diện `vi`: mặc định mở bản gốc; nút dịch từng đoạn hiện tiếng Việt cả khi offline. |
| AC-ED11 | Máy có ngôn ngữ hệ thống tiếng Hàn, mở app lần đầu: giao diện tiếng Hàn. Người đã chọn Tiếng Việt trong Cài đặt: không đổi. |
| AC-ED12 | Người soạn thêm ngôn ngữ `en`: người đọc chưa thấy. Xuất bản `en` khi mới dịch 3 chương: người đọc thấy; chương chưa dịch có dòng báo STY-96. |

## 12. Điểm cần chủ dự án quyết

1. **ED12 và sáu bộ Kim Dung.** Đề xuất: "học được" nghĩa là truyện dùng để học ngôn ngữ gốc của nó (mặc định mở bản gốc, có từ vựng và bộ thẻ). Sáu bộ Kim Dung là truyện đọc giải trí nên chuyển thành truyện thường; khi đó người dùng giao diện tiếng Hàn mở ra là bản Hàn. Sáu bộ không mất gì (0 từ đánh dấu, 0 bộ thẻ gắn).
2. **Ngân sách database.** Database đang 311 MB. Nếu project ở gói có trần 500 MB thì WP 1 (thêm khoảng 60–90 MB) vẫn vừa, nhưng việc nén phần soạn ở WP 5 trở thành bắt buộc trước khi thêm ngôn ngữ thứ ba cho cả sáu bộ.
3. **Áp migration lên production** và **triển khai sync config**: mỗi lần tôi sẽ hỏi trước; sync config do chủ dự án triển khai.
4. **Bản app cũ.** WP 5 cần biết còn bản mobile nào đã phát hành đang dùng luồng `story_content` không.

## 13. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Phần đọc lệch phần soạn vì một đường ghi quên gọi hàm dựng | Một hàm dựng duy nhất; hàm kiểm chạy trong `pnpm test:db` sau mỗi kịch bản ghi, và chạy trên production sau mỗi lần áp migration. |
| Hai người ghi cùng lúc (lưu chương trong khi đổi ngôn ngữ của truyện) làm mỗi lần dựng đọc dữ liệu thiếu phần của bên kia | Dòng truyện là khoá chung (ED4): ghi chương lấy `FOR SHARE`, ghi truyện lấy `FOR UPDATE`. Ca hai phiên trong `scripts/test-db.sh` giữ luật này. |
| Sửa một chữ làm máy tải lại cả chương (tối đa khoảng 231 kB) | Chấp nhận: sửa hiếm hơn đọc nhiều lần; trước đây một lần lưu từng gửi lại cả chương theo từng dòng. |
| Hai bản ngôn ngữ trên máy lệch phiên bản trong lúc đồng bộ | Ghép theo `id`; khối không có ở bản kèm thì không vẽ dòng kèm. |
| Dựng lại cả truyện khi đổi trạng thái ngôn ngữ chạm `statement_timeout` | Đã đo 2026-12-26: dựng cả 694 chương × 2 ngôn ngữ mất khoảng 25 giây, một truyện dài nhất (251 chương) chỉ là một phần của số đó, xa hạn 120 giây. |
| Người đọc đang bật bản dịch thấy khác sau khi lên bản mới | STY-95 đọc lựa chọn cũ thành song ngữ; AC-ED04 kiểm. |

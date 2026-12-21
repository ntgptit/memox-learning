# MemoX — Truyện đa ngôn ngữ (một nguyên tác, nhiều bản dịch)

> **Trạng thái: chủ dự án duyệt 2026-12-12; đã cài đặt và lên production (WBS 25.1–25.8, 2026-12-12), kể cả bước thu hẹp xoá hai cột cũ.** Luật đã gộp vào [`stories.md`](stories.md) (mỗi luật cũ bị thay có ghi "Thay một phần bởi STY-xx"; quyết định khi cài đặt ở §14, I59–I65). Chủ dự án chọn hướng A ngày 2026-12-11: "Chọn A. Và chỉ làm những thứ nên làm, chỉ làm những trường hợp thường xuyên gặp trong thực tế. Giai đoạn này chưa cần đột phá. Tránh làm app phình to." Các điểm ghi "agent chọn" là đề xuất của tài liệu này. Đây là phần mở rộng của [`stories.md`](stories.md) (M21): luật nào không nhắc ở đây thì giữ nguyên. Kế hoạch: [`2026-12-11-stories-multilingual.md`](../../plans/2026-12-11-stories-multilingual.md); WBS: [`wbs.md`](../../plans/wbs.md) mục 25 (M25).

## 1. Mục đích và phạm vi

Hiện mỗi truyện có một ngôn ngữ văn bản và **một** ngôn ngữ dịch (`stories.translation_language_id`). Bản dịch đoạn, nghĩa từ đánh dấu, bộ thẻ gắn kèm và "Thêm vào bộ thẻ" đều theo cặp ngôn ngữ đó. Đợt này cho một truyện có **nhiều ngôn ngữ dịch** trên cùng một nguyên tác, và cho người soạn nhập bản dịch theo chương bằng bảng tính.

**Trường hợp thực tế cần phục vụ.** Mọi luật dưới đây chỉ nhắm vào bốn trường hợp này:

| # | Trường hợp |
|---|---|
| C1 | Truyện tiếng Hàn có bản dịch tiếng Việt (phần lớn truyện). Hành vi giữ như M21. |
| C2 | Thêm bản dịch tiếng Anh cho truyện đã có bản dịch tiếng Việt, để người dùng giao diện tiếng Anh đọc được. |
| C3 | Người dịch giao nguyên văn và bản dịch trong bảng tính. Người soạn nạp cả chương một lần thay vì dán từng đoạn. |
| C4 | Truyện được dịch dần, nên có chương chưa có bản dịch ở một ngôn ngữ. |

**Trong phạm vi:**

- Danh sách ngôn ngữ dịch của truyện.
- Bản dịch đoạn và nghĩa của từ đánh dấu theo từng ngôn ngữ.
- Bộ thẻ gắn kèm theo từng ngôn ngữ.
- Màn đọc, trang truyện và "Thêm vào bộ thẻ" theo ngôn ngữ của người đọc.
- Trình soạn chương: chọn ngôn ngữ đang dịch; xuất và nhập một chương bằng bảng tính; hỏi trước khi rời trang khi còn thay đổi chưa lưu.

**Ngoài phạm vi (đợt này).** Lý do và điều kiện mở lại ở §9.

- Bộ chọn ngôn ngữ bản dịch ở màn đọc; hiện hai bản dịch cùng lúc.
- Tên truyện, mô tả và tên chương theo ngôn ngữ.
- Dịch máy hoặc AI. Phiên bản, duyệt bản dịch, xuất bản riêng từng ngôn ngữ.
- Nhập hoặc xuất cả truyện một lần; tạo chương hay ảnh từ bảng tính.
- Đồng bộ riêng theo ngôn ngữ; font riêng cho chữ Nhật, chữ Trung.

## 2. Quyết định

| # | Quyết định |
|---|---|
| ML1 | **Hướng A** (chủ dự án, 2026-12-11): một nguyên tác (một ngôn ngữ văn bản), nhiều ngôn ngữ dịch. Những thứ sau gắn với nguyên tác và không đổi theo ngôn ngữ: văn bản, định dạng, khoảng của từ đánh dấu, bình luận theo đoạn, vị trí đọc. |
| ML2 | **Danh sách ngôn ngữ dịch có thứ tự** (agent chọn). Mỗi truyện có từ 0 tới `stories.max_translation_languages` ngôn ngữ (mặc định 3, lưu ở bảng cài đặt như STY-06). Ngôn ngữ đứng đầu là **ngôn ngữ dịch chính**. Lưu ở bảng `story_translation_languages` (theo mẫu `story_tags`), thay cột `stories.translation_language_id`. |
| ML3 | **Bản dịch lưu theo cặp (đoạn, ngôn ngữ). Nghĩa của từ theo ngôn ngữ nằm trong một cột JSON của từ** (agent chọn). Lý do: nghĩa ngắn và luôn được đọc, sửa cùng với từ, nên không cần thêm bảng đồng bộ thứ hai. Phiên âm, loại từ, dạng gốc, ghi chú thuộc về từ trong nguyên tác, không tách theo ngôn ngữ. |
| ML4 | **Ngôn ngữ đọc** (agent chọn). Màn đọc, trang truyện và "Thêm vào bộ thẻ" dùng một ngôn ngữ dịch chung cho cả truyện: ngôn ngữ trùng với ngôn ngữ giao diện nếu truyện có; nếu không thì ngôn ngữ dịch chính. "Trùng" nghĩa là phần chính của `languages.code` (trước dấu `-`, không phân biệt hoa thường) bằng mã ngôn ngữ giao diện (`vi`, `en`). Đợt này không có bộ chọn: ai cần ngôn ngữ khác thì đổi ngôn ngữ giao diện. |
| ML5 | **Ngoại tuyến tải mọi ngôn ngữ dịch** của truyện trong thư viện (agent chọn). Tối đa chỉ 3 ngôn ngữ, nên cách này đơn giản hơn thêm tham số đồng bộ theo ngôn ngữ, và đổi ngôn ngữ giao diện khi đang offline vẫn đọc được bản dịch. |
| ML6 | **Bỏ một ngôn ngữ dịch nghĩa là xoá dữ liệu của ngôn ngữ đó** (agent chọn); luôn hỏi xác nhận (STY-72). |
| ML7 | **Nhập và xuất theo chương, ngay trong trình soạn** (agent chọn). File được nạp vào trình soạn để xem trước rồi lưu bằng nút Lưu như khi sửa tay; không thêm RPC. Nhập hay xuất cả truyện để sau. |
| ML8 | **Bộ thẻ gắn kèm theo ngôn ngữ** (agent chọn). Mỗi bộ đi từ ngôn ngữ văn bản tới **một** ngôn ngữ dịch của truyện. Nghĩa ở ngôn ngữ nào thì lấy từ bộ của ngôn ngữ đó. |

## 3. Luật nghiệp vụ

Mã STY-70 trở đi nối tiếp `stories.md`. Ghi "thay STY-xx" nghĩa là luật M21 đó đổi theo luật mới; phần không nhắc tới vẫn giữ.

### 3.1 Ngôn ngữ dịch của truyện

- **STY-70** (thay vế đầu STY-05).
  - Truyện học được có từ 1 tới `stories.max_translation_languages` ngôn ngữ dịch; truyện thường có từ 0 tới mức đó.
  - Mọi ngôn ngữ dịch khác ngôn ngữ văn bản và không lặp lại.
  - Tắt cờ học được vẫn không xoá gì (vế sau STY-05 giữ nguyên).
- **STY-71.** Thứ tự là thứ tự thêm, và ngôn ngữ đầu là ngôn ngữ dịch chính (ML4). Không có thao tác đổi thứ tự; ngôn ngữ mới luôn thêm vào cuối.
- **STY-72.** Bỏ một ngôn ngữ dịch đã lưu. Bỏ trên form chưa đổi gì; khi bấm Lưu mà danh sách mất một ngôn ngữ đã lưu thì hỏi xác nhận, nêu tên ngôn ngữ. Sau khi người soạn đồng ý, server sẽ:
  - xoá mềm mọi bản dịch đoạn ở ngôn ngữ đó;
  - xoá nghĩa ở ngôn ngữ đó khỏi mọi từ đánh dấu của truyện;
  - bỏ gắn các bộ thẻ của ngôn ngữ đó, rồi khớp lại mọi chương.

  Từ đánh dấu thủ công không còn nghĩa nào thì chuyển sang "cần kiểm lại" (ẩn với người học, STY-61). Không bỏ được ngôn ngữ cuối cùng của truyện học được (STY-70). Thêm lại ngôn ngữ đó không khôi phục dữ liệu cũ.

### 3.2 Bản dịch đoạn

- **STY-73** (thay STY-50). Người soạn nhập bản dịch cho từng đoạn chữ, ở từng ngôn ngữ dịch của truyện.
  - Bản dịch là văn bản thuần, dài tối đa `stories.max_paragraph_chars` ký tự, và xuất bản cùng chương (I24).
  - Đoạn chưa dịch không chặn xuất bản.
  - Trình soạn hiện tỉ lệ đã dịch của ngôn ngữ đang chọn.
- **STY-74** (thay phần ngôn ngữ của STY-51). Màn đọc hiện bản dịch ở ngôn ngữ đọc (ML4).
  - Nút bật/tắt bản dịch chỉ hiện khi truyện học được và chương có ít nhất một đoạn đã dịch ở ngôn ngữ đọc (I25).
  - Bật/tắt cho cả chương và chạm từng đoạn vẫn như STY-51, I26.
  - Chương chưa dịch ở ngôn ngữ đọc thì không có nút, kể cả khi có bản dịch ở ngôn ngữ khác (C4).
- **STY-75.** Bản dịch mang thuộc tính `lang` là mã của ngôn ngữ đọc.

### 3.3 Từ đánh dấu và bộ thẻ gắn kèm

- **STY-76** (thay phần nghĩa của STY-60). Từ đánh dấu thủ công có nghĩa riêng cho từng ngôn ngữ dịch của truyện.
  - Mỗi nghĩa dài 1–500 ký tự; bắt buộc có nghĩa ở ít nhất một ngôn ngữ.
  - "Lấy nghĩa từ thẻ" điền vào nghĩa của ngôn ngữ ứng với bộ chứa thẻ đó.
- **STY-77** (thay STY-55). Bộ thẻ gắn kèm phải đã xuất bản, có mặt trước là ngôn ngữ văn bản và mặt sau là một trong các ngôn ngữ dịch của truyện. Giới hạn `stories.max_decks` tính chung cho mọi ngôn ngữ.
- **STY-78** (thay phần nghĩa của STY-56). Khi khớp từ (STY-56, STY-57), mọi bộ gắn kèm được gộp lại: mỗi mặt trước (đã chuẩn hoá) là một mục, nên một từ có thể khớp thẻ ở nhiều bộ.
  - Thẻ ở bộ gắn sớm nhất có mặt trước đó cho phiên âm và loại từ.
  - Nghĩa ở mỗi ngôn ngữ lấy từ bộ gắn sớm nhất **của ngôn ngữ đó** có thẻ cùng mặt trước.
  - Không có thẻ cùng mặt trước ở ngôn ngữ nào thì từ không có nghĩa ở ngôn ngữ đó.
- **STY-79** (thay phần nghĩa của STY-65). Người đọc chỉ thấy từ đánh dấu có nghĩa ở ngôn ngữ đọc; popover hiện nghĩa ở ngôn ngữ đó.

### 3.4 Thêm vào bộ thẻ

- **STY-80** (thay phần cặp ngôn ngữ của ST12, STY-66, STY-67). "Thêm vào bộ thẻ" và "Từ trong truyện" dùng cặp (ngôn ngữ văn bản → ngôn ngữ đọc).
  - Mặt sau của thẻ là nghĩa ở ngôn ngữ đọc.
  - Danh sách "Từ trong truyện" chỉ gồm từ có nghĩa ở ngôn ngữ đó.
  - Bộ mặc định "Từ truyện: <tên>" được tìm theo tên và đúng cặp đó (I39). Vì vậy người đổi ngôn ngữ giao diện có thể có hai bộ mặc định cho hai cặp.

### 3.5 Trình soạn chương

- **STY-81.** Khi truyện có từ hai ngôn ngữ dịch, trình soạn chương có thêm ô chọn ngôn ngữ dịch.
  - Ô bản dịch dưới mỗi đoạn, tỉ lệ đã dịch và phần xem trước đều theo ngôn ngữ đang chọn.
  - Đổi ngôn ngữ không làm mất phần đang sửa, vì mọi ngôn ngữ được lưu cùng một lần Lưu (I4).
  - Mở trình soạn thì ô chọn ở ngôn ngữ dịch chính.
  - Truyện chỉ có một ngôn ngữ dịch thì không có ô chọn, như M21.
- **STY-82.** Hộp đánh dấu từ có một ô nghĩa cho mỗi ngôn ngữ dịch của truyện; nhãn của ô là tên ngôn ngữ.
- **STY-83** (đóng I14 cho trình soạn chương). Khi trình soạn chương còn thay đổi chưa lưu (kể cả sau khi nhập file), rời trang phải xác nhận. Dùng `useLeaveGuard` trong `shared/hooks`.

### 3.6 Xuất và nhập một chương bằng bảng tính

- **STY-84. Xuất.** Trình soạn chương tải về một file XLSX chứa nội dung đang có trên trình soạn, kể cả phần chưa lưu.
  - Dòng đầu là tiêu đề cột; sau đó mỗi khối là một dòng, theo thứ tự.
  - Các cột:
    - `id`: mã khối;
    - `kind`: một trong `text`, `heading`, `quote`, `image`, `divider`;
    - `text`: nguyên văn, đậm viết `**…**`, nghiêng viết `*…*` như ô soạn;
    - mỗi ngôn ngữ dịch một cột, tiêu đề là mã ngôn ngữ (`vi`, `en`…), xếp theo thứ tự của truyện.
  - Dòng ảnh và dòng đường kẻ có `text` trống; chú thích ảnh không được xuất.
  - Từ đánh dấu không được xuất. Khi nhập, khối cũ giữ từ của nó (dời theo STY-88); khối mới chưa có từ nào.
- **STY-85. Nhập.** Nhận file CSV, XLSX, XLS.
  - Dòng đầu là tiêu đề. Cột được nhận theo tên, bỏ khoảng trắng hai đầu và không phân biệt hoa thường.
  - `text` là cột bắt buộc. `id`, `kind` và các cột mang mã ngôn ngữ dịch của truyện là tuỳ chọn. Cột khác bị bỏ qua và được nêu trong bản tóm tắt.
  - Dòng trống bị bỏ qua. Không giới hạn số dòng (STY-06, chủ dự án 2026-12-12).
- **STY-86.** File được coi là **toàn bộ chương**: thứ tự dòng là thứ tự khối mới.
  - Dòng có `id` trùng một khối của chương thì cập nhật khối đó.
  - Dòng không có `id`, hoặc có `id` không thuộc chương, thành khối mới với mã mới.
  - Khối của chương không có trong file bị bỏ.
  - `kind` trống được hiểu là `text`.
  - Khối cũ đổi giữa `text`, `heading`, `quote`, `divider` theo luật đổi loại của trình soạn: đổi sang `divider` thì mất chữ, bản dịch và từ của khối.
  - Dòng `kind = image` phải mang `id` của một khối ảnh của chương (không tạo ảnh từ file), và giữ nguyên ảnh cùng chú thích. Ngược lại, `id` của khối ảnh chỉ đi với `kind = image`.
- **STY-87.** Với bản dịch khi nhập:
  - Ngôn ngữ có cột trong file: ô của cột đó thay bản dịch ở ngôn ngữ đó; ô trống nghĩa là bỏ bản dịch.
  - Ngôn ngữ không có cột: giữ bản dịch đang có của khối.
- **STY-88.** Khi nguyên văn của một khối cũ đổi, từ đánh dấu của khối đó dời theo như khi gõ (STY-61): từ đứng trước hoặc sau chỗ đổi được dời theo; từ chạm vào chỗ đổi chuyển sang "cần kiểm lại".
- **STY-89.** Kiểm tra trước khi nạp, theo kiểu tất cả hoặc không có gì.
  - Các lỗi được kiểm:
    - `kind` không hợp lệ;
    - `id` lặp trong file;
    - dòng chữ thiếu `text`;
    - nguyên văn (sau khi bỏ dấu định dạng) hoặc bản dịch dài quá `stories.max_paragraph_chars`;
    - dòng ảnh không khớp khối ảnh nào, hoặc `id` của khối ảnh đi với `kind` khác `image`;
    - quá số dòng cho phép.
  - Có lỗi: báo theo số dòng của file và không đổi gì trên trình soạn.
  - Không lỗi: hiện bản tóm tắt gồm số khối giữ, thêm, bỏ, các ngôn ngữ có cột và các cột bị bỏ qua. Chỉ nạp khi người soạn đồng ý; nạp xong trình soạn ở trạng thái chưa lưu.

## 4. Màn hình (sổ đăng ký cập nhật ở đầu từng WP, mã chốt lúc đăng ký)

| Màn | Thay đổi |
|---|---|
| SCR-A-STORY | Ô "Ngôn ngữ dịch" thành danh sách: thêm, bỏ, ghi "chính" cạnh ngôn ngữ đầu. Hộp xác nhận bỏ ngôn ngữ (màn mới, đề xuất `SCR-A-STORY-REMOVE-LANGUAGE`). Bộ thẻ gắn kèm và bộ có thể gắn hiện ngôn ngữ mặt sau. |
| SCR-A-STORY-CHAPTER | Ô chọn ngôn ngữ dịch (STY-81); nút Xuất, Nhập (STY-84–STY-89); hộp rời trang (STY-83). Hộp nhập là màn mới (đề xuất `SCR-A-STORY-CHAPTER-IMPORT`), có hai trạng thái: danh sách lỗi và bản tóm tắt. |
| SCR-A-STORY-TERM | Một ô nghĩa cho mỗi ngôn ngữ (STY-82). |
| SCR-C-STORY-READER, SCR-C-STORY-TERM, SCR-C-STORY, SCR-C-STORY-ADD-WORDS | Không thêm điều khiển; hành vi theo ngôn ngữ đọc (ML4, STY-74–STY-80). |

## 5. Dữ liệu

| Đối tượng | Thay đổi |
|---|---|
| `story_translation_languages` (mới) | Cột: `story_id` (FK `stories`, xoá theo truyện), `language_id` (FK `languages`), `position`, `created_at`. Khoá chính `(story_id, language_id)`, duy nhất `(story_id, position)`. RLS chỉ cho đọc như `story_tags`; ghi qua RPC. Đồng bộ trong `global_story_catalogue`. |
| `story_paragraph_translations` | Thêm `language_id` (FK `languages`); khoá chính đổi thành `(paragraph_id, language_id)`. Id đồng bộ `paragraph_id:language_id`; đồng bộ thêm `paragraph_id`, `language_id`. |
| `story_glossary_terms` | Thêm `meanings jsonb`: đối tượng có khoá là id ngôn ngữ dạng chuỗi, giá trị là nghĩa. Cột này thay `meaning`. |
| `stories` | Bỏ `translation_language_id` cùng hai ràng buộc `stories_translation_language_check`, `stories_learnable_translation_check`. |
| Cài đặt | `stories.max_translation_languages`, mặc định 3, đọc qua `fc_stories_get_limit`. |

**Chuyển dữ liệu có sẵn** (agent chọn):

- Mỗi truyện có `translation_language_id` được một dòng ngôn ngữ ở vị trí 1.
- Bản dịch đoạn nhận ngôn ngữ đó.
- Nghĩa của từ thành `{"<ngôn ngữ đó>": nghĩa}`.
- Truyện không có ngôn ngữ dịch (chỉ là truyện thường):
  - Bản dịch bị xoá, vì chưa người học nào thấy và không gán được ngôn ngữ. Migration in ra số dòng bị xoá; câu đếm trước khi áp ghi trong kế hoạch.
  - Từ thủ công có nghĩa rỗng `{}` và chuyển "cần kiểm lại"; từ khớp từ bộ thẻ bị xoá mềm.

## 6. RPC

| RPC | Thay đổi |
|---|---|
| `fc_stories_save_story` | `p_translation_language_ids smallint[]` thay `p_translation_language_id`; thứ tự trong mảng là thứ tự ngôn ngữ. Kiểm STY-70; với ngôn ngữ bị bỏ thì chạy STY-72. Audit ghi danh sách ngôn ngữ trước và sau. |
| `fc_stories_get_story_editor` | Trả `translation_language_ids`. `decks` và `deck_options` mang `language_id`; `deck_options` gồm bộ của mọi ngôn ngữ dịch của truyện. |
| `fc_stories_set_story_decks` | Kiểm theo STY-77. |
| `private.fc_stories_match_chapter_terms` | Khớp theo STY-78 và ghi `meanings`. |
| `fc_stories_save_chapter_content` | Khối chữ mang `translations` (id ngôn ngữ → chữ). Gói là toàn bộ bản dịch của khối: ngôn ngữ thiếu khoá hoặc mang chuỗi trống thì không có bản dịch ở ngôn ngữ đó. Từ mang `meanings`. Từ chối (22023) khoá ngôn ngữ không thuộc truyện và khoá cũ `translation`, `meaning`. |
| `fc_stories_get_chapter_editor` | Trả `translation_languages` (id, mã, tên; theo thứ tự của truyện), vì trình soạn cần tên cho ô chọn, nhãn nghĩa và mã cho cột bảng tính. Khối mang `translations`; từ và khớp bộ thẻ mang `meanings`. |
| `fc_stories_get_chapter` | Thêm `p_language_id smallint default null`. Trả bản dịch và từ theo đúng một ngôn ngữ; nếu `null` hoặc ngôn ngữ không thuộc truyện thì dùng ngôn ngữ dịch chính. Từ không có nghĩa ở ngôn ngữ đó thì không trả về. Hình dạng kết quả giữ như M21. |
| `fc_stories_find_deck_cards` | Mỗi thẻ mang `language_id` của bộ chứa nó. |

## 7. Triển khai và tương thích

Đổi theo kiểu mở rộng rồi thu hẹp, để cấu hình đồng bộ cũ vẫn chạy trong lúc chuyển:

1. **Migration mở rộng.** Thêm bảng và cột mới, chuyển dữ liệu, thay RPC. Giữ `stories.translation_language_id` và `story_glossary_terms.meaning` (bỏ NOT NULL, không ghi nữa).
2. **Chủ dự án deploy sync config mới** (không còn chọn hai cột cũ).
3. **Merge web.** Làm ngay sau bước 2: giữa hai bước, đọc ngoại tuyến tạm không có bản dịch và từ đánh dấu.
4. **Migration thu hẹp** (sau bước 2): xoá hai cột cũ.

Từ bước 1 tới bước 3, tab soạn truyện cũ đang mở sẽ bị từ chối khi lưu truyện hoặc chương, vì chữ ký RPC và khoá dữ liệu đã đổi. Cần báo người soạn không sửa truyện trong lúc triển khai. Màn đọc cũ vẫn đọc online được, vì tham số mới có giá trị mặc định. Nếu M21 chưa lên production khi M25 xong, chủ dự án áp cả hai liền nhau và có thể gộp bước 4.

## 8. Tiêu chí chấp nhận

| # | Tiêu chí |
|---|---|
| AC-ML01 | Truyện M21 (một ngôn ngữ dịch) sau khi chuyển dữ liệu: màn đọc, từ đánh dấu, thêm từ, bộ thẻ gắn kèm và trình soạn chạy như trước, không có ô chọn ngôn ngữ. |
| AC-ML02 | Truyện có `vi` rồi `en`: giao diện `en` đọc bản dịch tiếng Anh, giao diện `vi` đọc tiếng Việt. Truyện chỉ có `vi`: giao diện `en` đọc tiếng Việt. |
| AC-ML03 | Chương chưa dịch tiếng Anh, giao diện `en`: không có nút bản dịch, kể cả khi chương có bản dịch tiếng Việt. |
| AC-ML04 | Từ chỉ có nghĩa tiếng Việt, giao diện `en`: từ không được gạch chân và không có trong "Từ trong truyện". |
| AC-ML05 | Thêm từ ở giao diện `en` tạo thẻ cặp `ko → en`, mặt sau là nghĩa tiếng Anh. |
| AC-ML06 | Bỏ `en` (đã có bản dịch, nghĩa và bộ `ko → en`): có hỏi xác nhận. Sau khi lưu, không còn bản dịch, nghĩa hay bộ của `en`; từ thủ công chỉ có nghĩa tiếng Anh chuyển "cần kiểm lại". |
| AC-ML07 | Server từ chối ba trường hợp: bỏ ngôn ngữ cuối của truyện học được; ngôn ngữ dịch trùng ngôn ngữ văn bản; quá `stories.max_translation_languages`. |
| AC-ML08 | Truyện có `vi`, `en`: gắn được bộ `ko → en`; bộ `ko → ja` bị từ chối. Từ khớp thẻ ở cả bộ `vi` và bộ `en` có nghĩa ở cả hai ngôn ngữ. |
| AC-ML09 | Xuất một chương rồi nhập lại chính file đó: trình soạn không đổi (không khối nào thêm hay bỏ, không bản dịch nào đổi). |
| AC-ML10 | File có dòng lỗi: báo theo số dòng, trình soạn không đổi. File hợp lệ: số khối giữ, thêm, bỏ trong tóm tắt là đúng; sau khi đồng ý, trình soạn ở trạng thái chưa lưu và rời trang phải xác nhận. |
| AC-ML11 | Người học offline, truyện ở trong thư viện, đổi giao diện từ `vi` sang `en`: vẫn thấy bản dịch tiếng Anh (ML5). |

## 9. Rủi ro và để sau

| Mục | Xử lý đợt này | Mở lại khi |
|---|---|---|
| Dung lượng ngoại tuyến tăng theo số ngôn ngữ (ML5) | Tối đa 3 ngôn ngữ. Chỉ truyện trong thư viện được tải (ST8). | Người dùng báo tải lâu, hoặc một truyện trong thư viện vượt mức chủ dự án đặt: khi đó đồng bộ theo ngôn ngữ. |
| Người dùng giao diện `en` đọc truyện chỉ dịch `vi` thì thấy tiếng Việt (ML4) | Chấp nhận. | Có người dùng cần đọc bản dịch khác ngôn ngữ giao diện: khi đó thêm bộ chọn ngôn ngữ ở màn đọc, nhớ theo truyện. |
| Tên, mô tả, tên chương chỉ có một ngôn ngữ | Người soạn viết mô tả bằng ngôn ngữ của nhóm người đọc chính. | Lượng người dùng giao diện `en` đáng kể: khi đó dịch cả danh mục cùng lúc. |
| Chữ Nhật, chữ Trung trong bản dịch dùng font hệ thống | Chấp nhận (C1–C4 chỉ gồm `vi`, `en`). | Có truyện cần ngôn ngữ đó. |
| Nhập nhầm file của chương khác | Tóm tắt cho thấy "giữ 0 khối" trước khi nạp; chưa Lưu thì rời trang hoặc tải lại là bỏ được. | — |
| Bỏ nhầm một ngôn ngữ (STY-72) | Có hỏi xác nhận. Dữ liệu chỉ xoá mềm, chủ dự án khôi phục được bằng SQL. | Việc này xảy ra thật: khi đó làm nút khôi phục. |
| Nhập hay xuất cả truyện; tạo chương mới từ bảng tính | Làm theo từng chương (ML7). | Phải chuyển một truyện dài có sẵn sang ngôn ngữ mới. |
| Offset của ký tự ngoài BMP (I38) | Giữ I38; hướng A không làm lỗi này nặng thêm. | Có văn bản chứa emoji hoặc chữ Hán hiếm. |

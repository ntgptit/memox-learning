# Dạng câu hỏi TOPIK và khe blueprint — thiết kế

> **Đã thay bởi** `docs/product/features/2026-11-15-exam-authoring-simple-design.md` và `docs/plans/2026-11-15-exam-authoring-simple.md` (chủ dự án 2026-11-15): dạng câu hỏi, khe blueprint và ngân hàng câu hỏi bị gỡ.

Trạng thái: bản thiết kế chờ chủ dự án duyệt (2026-11-15). Chưa có code.

## 1. Mục tiêu

Đề TOPIK do admin hoặc giáo viên soạn phải **trình bày giống đề thật** khi người học làm bài, và việc ghép đề phải được hệ thống kiểm tra theo đúng cấu trúc của kỳ thi. Cách làm: tách đề thành các **dạng câu hỏi** (item format), blueprint khai báo đề gồm những **khe** nào (dải số câu + dạng + điểm), đề lấp nhóm câu hỏi đúng dạng vào đúng khe.

Đã chốt với chủ dự án:

| # | Quyết định |
|---|---|
| D1 | Người học vẫn làm **từng câu một** (giữ màn hiện tại, hợp điện thoại), nhưng mỗi bước hiện đúng nội dung và cách bày của đề thật. Bố cục cuộn cả phần như tờ đề giấy: ngoài phạm vi. |
| D2 | Lời dẫn ※ và khung <보기> **thuộc nhóm câu hỏi** (mỗi nhóm tự mang), không thuộc dạng. |
| D3 | Blueprint **chia khe** theo dải câu; mỗi khe một dạng. Ghép đề kiểm tra từng khe; sai thì không xuất bản. |
| D4 | Điểm có ở **cả câu hỏi lẫn khe blueprint**; người tạo đề chọn đề dùng nguồn nào. |
| D5 | Phương án A: bảng dạng riêng (`question_formats`) + bảng khe (`exam_blueprint_slots`). |

Nguyên tắc giữ nguyên: TPK-PRN-01 (cấu trúc đề là dữ liệu có phiên bản, không ghi cứng quy định TOPIK trong app), TPK-PRN-02 (bản đề đã xuất bản bất biến), TPK-PRN-03 (nhóm được bảo toàn).

## 2. Đề thật trình bày thế nào (khảo sát topik.go.kr, đề 제102회)

Nguồn: trang 토픽 기출문제 풀어보기 (`/TWSTDY/TWSTDY0090.do`), đọc cấu trúc HTML của bốn đề: TOPIK I 듣기, TOPIK I 읽기, TOPIK II 듣기, TOPIK II 읽기. Chỉ rút cấu trúc trình bày, không chép nội dung đề vào app.

### 2.1 Khối lời dẫn (một dải câu)

- Dòng **lời dẫn** in đậm: `※ [7～10] 여기는 어디입니까? <보기>와 같이 알맞은 것을 고르십시오.` Lời dẫn có **gạch chân** từ khoá: `맞지 <u>않는</u> 것`, `<u>여자</u>의 중심 생각`.
- Khi mọi câu trong khối cùng điểm, điểm in một lần ở cuối lời dẫn: `(각 4점)` (Nghe I 15–16, 17–21, 22–24; Đọc I 40–42, 49–50; Đọc II 25–27, 39–41). Khi điểm khác nhau (Nghe I 1–4 là 4·4·3·3; 7–10 là 3·3·3·4), điểm in ở từng câu.
- Khung **<보기>** (tiêu đề `< 보 기 >` căn giữa): phần đề mẫu (một câu hoặc đoạn hội thoại `가 : … / 나 : ____`, hoặc câu có `( )`) và **bốn lựa chọn mẫu, lựa chọn đúng được đánh dấu**.
- **Bài đọc chung** của khối nằm trong khung viền (`question_outline`), ví dụ Đọc I 49–50, 59–60; có thể chứa chỗ trống `( ㉠ )` hay các mốc `( ㉠ ) … ( ㉣ )`.

### 2.2 Một câu

- Số câu `n.`; ngay sau đó là **điểm** `(n점)` nếu câu không có nội dung câu hỏi (Nghe I 1–14; Đọc I 34–39, 57–58), hoặc **nội dung câu hỏi rồi điểm ở cuối** (`25. 여자가 왜 … 고르십시오. (3점)`; `59. 다음 문장이 들어갈 곳으로 … (2점)`). Không in điểm khi lời dẫn đã có `(각 n점)`.
- Nội dung câu hỏi có thể **không có** (chỉ số câu và điểm).
- **Khung đề riêng của câu** (`question_outline`): đoạn văn của riêng câu đó (Đọc I 34–39, 43–48), các câu `（가）…（라）` mỗi câu một dòng (Đọc I 57–58), tít báo (Đọc II 25–27). Có câu **hai khung**: câu cho sẵn, rồi đoạn văn có `( ㉠ )…( ㉣ )` (Đọc II 39–41).
- **Ảnh làm đề** của câu (Đọc I 40–42; Đọc II 5–10).
- **Bốn lựa chọn** đánh số ①②③④, bày theo **4 cột, 2 cột hoặc 1 cột** (`answer_4`, `answer_2`, `answer_1`). Số cột là lựa chọn của người soạn, không suy ra được từ độ dài: Đọc II 23 có lựa chọn rất ngắn (`설레다`) vẫn bày 1 cột. Lựa chọn tranh (Nghe I 15–16, Nghe II 1–3) bày **2 cột** (lưới 2×2).
- Lựa chọn có thể là ký hiệu `㉠ ㉡ ㉢ ㉣` hoặc chuỗi `(가)－(나)－(다)－(라)`.

### 2.3 Hệ quả cho MemoX

| Đề thật có | MemoX hiện tại | Cần thêm |
|---|---|---|
| Lời dẫn có gạch chân | Không có trường riêng | `instruction` trên nhóm, cho phép gạch chân |
| `(각 n점)` hoặc điểm từng câu | Luôn hiện "Câu n · x điểm" | Quy tắc hiển thị điểm tự suy ra (§5.3) |
| <보기> có lựa chọn mẫu đúng | Không có | `example` có cấu trúc trên nhóm |
| Câu không có nội dung | `prompt` bắt buộc | Dạng quy định nội dung câu là `hidden` hay `shown` |
| Khung đề riêng của câu, có khi hai khung | Không có | `stem_boxes` trên câu hỏi |
| Lựa chọn 4/2/1 cột | Luôn xếp dọc | `option_columns` (mặc định theo dạng, sửa theo câu) |
| Lựa chọn tranh 2×2 | Ảnh lựa chọn có trong DB, admin chưa chọn được | Ô chọn ảnh ở admin; lưới 2 cột |

## 3. Mô hình dữ liệu

### 3.1 `question_formats` (mới)

| Cột | Kiểu | Ý nghĩa |
|---|---|---|
| `id` | uuid | |
| `code` | text unique | dạng `nghe-chon-tranh`, cùng quy ước với `exam_formats.code` |
| `name` | text | tên hiển thị trong admin |
| `skill` | text | `listening` / `reading` |
| `question_type` | text | `mcq` / `fill` |
| `option_style` | text | `text` / `image` (chỉ với `mcq`) |
| `option_count` | int | số lựa chọn bắt buộc (TOPIK: 4) |
| `option_columns` | int | `1` / `2` / `4`: cách bày mặc định; `image` luôn `2` |
| `prompt_mode` | text | `shown`: câu có nội dung; `hidden`: chỉ số câu và điểm |
| `group_kind` | text | `audio` / `passage` / `none`: nhóm thuộc dạng này phải là loại nào |
| `active` | boolean | tắt thì không hiện khi chọn mới |
| `created_by`, `created_at`, `updated_at` | | như các bảng admin khác |

Các thuộc tính `question_type`, `option_style`, `option_count`, `prompt_mode`, `group_kind` là **thuộc tính cấu trúc**: bị khoá khi dạng được một blueprint `active` trỏ tới (§4.4). `name`, `active`, `option_columns` luôn sửa được (`option_columns` chỉ là mặc định cho câu mới).

### 3.2 `exam_blueprint_slots` (mới)

| Cột | Kiểu | Ý nghĩa |
|---|---|---|
| `id` | uuid | |
| `blueprint_id` | uuid | blueprint |
| `skill` | text | phần thi (khớp một `exam_blueprint_sections.skill` của blueprint) |
| `position` | int | thứ tự khe trong phần |
| `question_count` | int | số câu của khe |
| `format_id` | uuid | dạng của khe; cùng kỹ năng với phần |
| `points` | int[] | điểm từng câu; độ dài bằng `question_count` |

Số câu bắt đầu của khe **không lưu**: tính từ tổng `question_count` các khe đứng trước trong cùng phần. Lưu bằng một RPC thay cả danh sách khe của blueprint (giống `editor_save_blueprint_sections`), chỉ khi blueprint là `draft`.

Một phần thi **không có khe** giữ hành vi hiện nay (chỉ đếm số câu và điểm), để blueprint đang dùng không hỏng. Phần có khe phải phủ kín (§4.3).

### 3.3 `question_groups` (thêm cột)

| Cột | Kiểu | Ý nghĩa |
|---|---|---|
| `format_id` | uuid null | dạng của nhóm; null = nhóm tự do như hiện nay (nhóm cũ, nhóm của giáo viên chưa chọn dạng) |
| `instruction` | text | lời dẫn `※ [..] …`, không kèm `(각 n점)` (app tự thêm, §5.3) |
| `example` | jsonb null | <보기>: `{ "stem": text, "options": [text…], "answer": int \| null }`; `options` rỗng khi <보기> chỉ có phần mẫu |

`body` giữ nghĩa hiện tại: bài đọc hoặc đoạn chung của nhóm, hiện trong khung viền. Khi nhóm có dạng, `kind` phải bằng `group_kind` của dạng.

### 3.4 `questions` (thêm cột, nới ràng buộc)

| Cột | Kiểu | Ý nghĩa |
|---|---|---|
| `stem_boxes` | text[] | các khung đề riêng của câu, theo thứ tự (0, 1 hoặc 2 khung) |
| `option_columns` | int null | null = lấy mặc định của dạng; `1`/`2`/`4` để ghi đè |

Ràng buộc bảng `prompt` (`btrim(prompt) <> ''`) đổi thành chỉ giới hạn độ dài. Việc "nội dung câu bắt buộc" chuyển vào RPC lưu câu (§4.1).

### 3.5 Định dạng chữ trong lời dẫn, <보기>, bài đọc và khung đề

Chữ thuần, giữ xuống dòng, cộng **một cú pháp duy nhất**: `__chữ__` là gạch chân. Một dãy từ ba dấu `_` trở lên là chữ thường (chỗ trống `나 : ______` của <보기>), và `__` không có cặp đóng cũng là chữ thường. Không cho HTML. Lý do: đề thật chỉ cần gạch chân (`맞지 않는`, `밑줄 친 부분`); in đậm của tờ đề là kiểu chữ cố định của từng vùng (lời dẫn luôn đậm), không phải định dạng của nội dung. Hàm tách cú pháp là hàm thuần trong `domain/`, có test; renderer dựng `<u>` bằng React, không dùng `dangerouslySetInnerHTML`.

### 3.6 `exam_items` và `exams` (thêm cột)

- `exam_items.slot_id uuid null`: khe mà nhóm được đặt vào. Một khe nhận một hoặc nhiều nhóm cùng dạng, miễn tổng số câu (không tính câu `retired`) bằng `question_count` của khe.
- `exams.points_source text not null default 'blueprint'` (`blueprint` / `question`): đổi được khi đề còn `draft`. Với blueprint không có khe, giá trị này không có tác dụng (luôn dùng điểm của câu).

### 3.7 Đồng bộ

Không thêm bảng vào PowerSync. Người học chỉ đọc bản đề (`exam_versions.snapshot`), và mọi thứ mới (thuộc tính dạng, lời dẫn, <보기>, khung đề, số cột, điểm theo khe) được chép vào bản đề lúc xuất bản (§4.2). Kiểm `schema-parity.test.ts` không đổi.

## 4. Luật nghiệp vụ

### 4.1 Lưu nhóm và câu (`editor_save_question_group`, `my_save_question_group`, `editor_save_question`, `my_save_question`)

Khi nhóm có `format_id`:

1. `kind` của nhóm phải bằng `group_kind` của dạng; dạng phải cùng kỹ năng với nhóm và đang `active` (nhóm đã có dạng đó từ trước thì giữ được dù dạng đã tắt).
2. Câu phải có `type` bằng `question_type`.
3. `mcq`: số lựa chọn bằng `option_count`; `option_style = image` thì mọi lựa chọn có `media_id` ảnh, chữ của lựa chọn là mô tả ảnh (bắt buộc, làm `alt`).
4. `prompt_mode = shown`: `prompt` không rỗng. `hidden`: `prompt` được rỗng.
5. `option_columns` của câu, nếu có, thuộc `{1, 2, 4}`; dạng `image` luôn 2.

Khi nhóm không có dạng: giữ nguyên luật hiện tại (TPK-QST-01), kể cả `prompt` bắt buộc.

Đổi dạng của nhóm chỉ khi nhóm còn sửa được (chưa có câu `approved`, như `assert_question_group_editable`). Duyệt câu (`editor_set_question_status` → `approved`) kiểm lại 1–5.

### 4.2 Xuất bản (`exam_build_snapshot`)

Bản đề chép thêm:

- Nhóm: `instruction`, `example`, `format` = `{ code, option_style, prompt_mode }` (null khi nhóm không có dạng).
- Câu: `stem_boxes`, `option_columns` (đã giải: của câu, hoặc mặc định của dạng, hoặc `1` khi không có dạng).
- Câu: `points` = `points[i]` của khe khi `exams.points_source = 'blueprint'` và phần có khe; ngược lại `questions.points`. Cùng giá trị ghi vào `keys`, nên chấm điểm (`exam_check_answer`, `local-exam-server`) không đổi.
- Thứ tự nhóm theo thứ tự khe, rồi thứ tự nhóm trong khe; số câu toàn đề tính như hiện nay.

### 4.3 Kiểm tra đề (`exam_check`) và kích hoạt blueprint

Kích hoạt blueprint (`editor_set_blueprint_status` → `active`, và `activationProblems` phía client), với mỗi phần thi có khe:

- tổng `question_count` các khe bằng `question_count` của phần (phủ kín từ câu 1, không chồng vì số bắt đầu được tính);
- mỗi khe có `points` đủ độ dài, mỗi điểm trong `1..100`;
- tổng mọi `points` bằng `max_score` của phần;
- dạng của khe cùng kỹ năng với phần.

`exam_check` thêm các lỗi (chỉ cho phần có khe):

| Mã | Khi nào |
|---|---|
| `slot_unfilled` | khe chưa đủ câu |
| `slot_overfilled` | các nhóm trong khe vượt số câu của khe |
| `format_mismatch` | nhóm trong khe có dạng khác dạng của khe |
| `item_without_slot` | nhóm thuộc phần có khe nhưng chưa gắn khe |
| `format_violation` | nhóm hoặc câu không còn đúng dạng (§4.1), ví dụ dạng bị sửa sau khi câu đã lưu |

Đề dùng điểm theo blueprint bỏ qua `score_mismatch` của phần có khe (tổng điểm đã kiểm khi kích hoạt). Các lỗi cũ giữ nguyên. Đề của giáo viên dùng chung blueprint nên chịu cùng luật.

### 4.4 Vòng đời của dạng

- Tạo, sửa, tắt: `admin` và `editor` (cùng quyền với `editor_save_exam_format`). Mọi thay đổi ghi `write_admin_audit`.
- Thuộc tính cấu trúc (§3.1) khoá khi có blueprint `active` trỏ tới dạng qua khe. Blueprint `draft` không khoá (sửa dạng chỉ làm khe/nhóm báo `format_violation`).
- Không xoá dạng đã được khe hoặc nhóm nào dùng; tắt thay cho xoá.

## 5. Màn người học

### 5.1 Một bước (một câu), từ trên xuống

1. **Lời dẫn** của nhóm, in đậm, phông bài thi tiếng Hàn (`useCardFontStyle('ko')`), gạch chân theo §3.5, cộng `(각 n점)` khi §5.3 bảo vậy.
2. **<보기>**: khung viền, tiêu đề `< 보 기 >` căn giữa; phần mẫu (giữ xuống dòng); các lựa chọn mẫu bày theo số cột của câu đang làm, lựa chọn đúng gạch chân và in đậm. Lựa chọn mẫu không bấm được.
3. **Bài đọc chung** (`body`) trong khung viền; ảnh của nhóm như hiện nay.
4. **Dòng câu**: `n.` rồi theo §5.3; với dạng `shown`, nội dung câu hỏi nằm trên dòng này, điểm ở cuối.
5. **Khung đề riêng** (`stem_boxes`), mỗi khung một khung viền, cách nhau một khoảng; rồi ảnh của câu.
6. **Lựa chọn**: số trong vòng tròn ①②③④ (giữ trạng thái chọn/đúng/sai hiện có), bày theo `option_columns`. Dạng `image`: lưới 2 cột, ảnh lấp ô, mô tả ảnh chỉ là `alt`.

Màn xem lại và màn kết quả dùng chung `QuestionView`, nên hiển thị giống vậy.

### 5.2 Số cột trên màn hẹp

`option_columns` là số cột tối đa. Giữ đúng số cột của đề khi đủ chỗ; khi ô không đủ rộng cho cỡ chữ người học đã chọn, tự xuống ít cột hơn (4 → 2 → 1) bằng CSS grid (`grid-template-columns: repeat(auto-fill, minmax(...))` với min theo số cột), không cắt chữ. Vùng chạm mỗi lựa chọn vẫn ≥ `min-h-touch`.

### 5.3 Quy tắc in điểm (suy ra, không cấu hình)

Trong một nhóm có dạng:

- Mọi câu của nhóm cùng điểm và nhóm có từ 2 câu: in `(각 n점)` cuối lời dẫn; không in điểm ở câu.
- Ngược lại: in điểm ở từng câu: `n. (x점)` khi câu không có nội dung; `n. <nội dung> (x점)` khi có.

Quy tắc xét theo nhóm, nên một khối ※ của đề thật nên là **một nhóm** (Nghe I 15–16 là một nhóm 2 câu, không phải hai nhóm 1 câu); hộp thoại nhóm nhắc điều này khi lời dẫn có dải câu.

Nhóm không có dạng: giữ dòng "Câu n · x điểm" như hiện nay. Chữ `점`, `각`, `< 보 기 >` là chữ của đề tiếng Hàn: đặt thành hằng trong renderer bài thi, không qua `useT()` (cùng lý do nội dung đề không dịch).

### 5.4 Đầu phần thi

Thanh trên của màn làm bài hiện tên phần theo kiểu đề: `TOPIK Ⅰ 듣기 (1번 ～ 30번)`, dựng từ `format.name`, kỹ năng và dải số câu của phần trong bản đề.

### 5.5 Tương thích bản đề cũ

`exam-payloads.ts` coi `instruction`, `example`, `format`, `stem_boxes`, `option_columns` là không bắt buộc (như `audio_start_ms`). Thiếu thì hiện như cũ. Đề đã tải về máy không cần tải lại.

## 6. Màn admin

Ghép từ các thành phần đã có (`Sb*`, hộp thoại, ô chọn file của nhóm). Không có widget tương tác mới đủ lớn để chạy quy trình chọn component (`docs/archive/component-selection.md`); lưới lựa chọn và khung <보기> là bố cục.

1. **Trang Đề thi**: mục gập **"Dạng câu hỏi (n)"** cạnh "Định dạng đề": danh sách (tên, kỹ năng, kiểu lựa chọn, cột, nội dung câu); hộp thoại tạo/sửa; thuộc tính bị khoá thì mờ kèm lý do.
2. **Blueprint**: dưới mỗi phần một bảng **Khe**: "Từ câu" (tự tính), "Số câu", "Dạng" (chỉ dạng cùng kỹ năng), "Điểm từng câu" (`4,4,3,3`). Dòng tổng `30/30 câu · 100/100 điểm`; lỗi hiện ngay bằng cùng hàm kiểm với lúc kích hoạt. Thêm/xoá/đổi thứ tự khe khi blueprint là `draft`.
3. **Hộp thoại nhóm**: ô **Dạng** (cùng kỹ năng, có "Không theo dạng"); chọn dạng thì loại nhóm tự đặt và khoá; ô **Lời dẫn**, ô **<보기>** (phần mẫu, các lựa chọn mẫu, lựa chọn đúng); ô nội dung đổi nhãn "Bài đọc chung". Ngân hàng câu hỏi lọc thêm theo dạng.
4. **Hộp thoại câu**: loại câu và số lựa chọn theo dạng, ẩn nút thêm/xoá lựa chọn khi cố định; dạng `hidden` thì ô câu hỏi không bắt buộc kèm gợi ý; ô **Khung đề** (thêm/xoá khung, tối đa 2); ô **Số cột** (mặc định của dạng); mỗi lựa chọn có ô chọn **ảnh** (bắt buộc với dạng `image`, chữ thành "Mô tả ảnh"); ô ảnh của câu. Ngân hàng của giáo viên giữ nút tải file lên.
5. **Ghép đề**: phần có khe hiện theo khe: `Câu 1–4 · Chọn câu trả lời · 0/4 câu · Thêm nhóm`; hộp thoại thêm nhóm chỉ liệt kê nhóm đúng dạng, đủ duyệt; thanh trạng thái hiện các lỗi §4.3; lựa chọn **"Điểm: theo blueprint / theo câu hỏi"**.
6. **Xem trước đề** (màn review của admin) dùng `QuestionView` như người học.

Mọi chữ giao diện mới qua `useT()`, đủ `vi` và `en` trong `messages.ts`.

## 7. Kiểm thử

- **Unit** (Vitest, cạnh file nguồn): kiểm khe (phủ kín, thiếu điểm, tổng điểm, sai kỹ năng); kiểm câu theo dạng (§4.1); quy tắc in điểm (§5.3); tách `__gạch chân__`; đọc bản đề cũ và mới (`exam-payloads`).
- **Component** (`renderWithIntl`): `QuestionView` với lời dẫn + <보기>, dạng `hidden`, hai khung đề, 4/2/1 cột, lựa chọn tranh; hộp thoại câu khoá theo dạng; bảng khe của blueprint.
- **SQL** (theo cách repo đang kiểm RPC): lưu câu sai dạng bị từ chối; khoá thuộc tính cấu trúc; `exam_build_snapshot` chép lời dẫn, <보기>, khung đề, số cột và điểm theo khe; `exam_check` ra đủ năm lỗi mới; blueprint không có khe vẫn chạy như cũ.
- **E2E** (Playwright): tạo dạng → blueprint có khe → nhóm theo dạng → ghép đề → xuất bản → làm thử câu có <보기> và câu chọn tranh; thêm màn đó vào `a11y-learner.spec.ts` và `a11y-admin.spec.ts`; cập nhật ảnh chụp mẫu các màn đề thi.
- Gate: `pnpm check`, `pnpm build`, `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers pnpm e2e`.

## 8. Tài liệu phải sửa cùng

- `docs/product/features/topik-exam-domain.md`: thuật ngữ "Dạng câu hỏi", "Khe"; luật §4.1–4.4 với mã mới (TPK-FMT-xx).
- `docs/architecture/database/topik-exam-design.md`: bảng, cột, RPC mới.
- `docs/product/features/topik-exam-client.md`: §5 trình bày một câu.
- WBS: thêm WP vào `docs/plans/wbs.md` và `docs/implementation/wbs/`.

## 9. Ngoài phạm vi

- Bố cục trang giấy cuộn cả phần (D1).
- Dạng Viết (쓰기): TPK-PRN-07 vẫn chừa chỗ.
- Ảnh trong <보기> (đề 102 không có).
- Bộ dạng mẫu TOPIK I/II nạp sẵn: admin tự tạo; nếu cần, một migration dữ liệu riêng sau.
- Sửa lại 10 nhóm TOPIK102 đã nhập thử trên production: làm bằng màn admin sau khi tính năng lên.

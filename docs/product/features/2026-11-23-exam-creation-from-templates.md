# Thảo luận nghiệp vụ: tạo đề từ template cố định (kỳ thi → cấp → hình thức → kỹ năng)

Ngày 2026-11-23. Người thảo luận: chủ dự án và agent. **Đây là biên bản thảo luận, chưa phải đặc tả đã duyệt**: mục "Quyết định" chỉ ghi những gì chủ dự án đã nói rõ; mọi thứ khác là đề xuất hoặc câu hỏi mở. Chưa sửa database hay mã.

Liên quan: `docs/product/features/2026-11-15-exam-authoring-simple-design.md` (tạo đề đơn giản, đã cài), `docs/product/features/topik-exam-domain.md` §4.1 (khung TPK-BPR-04), concept màn nhóm câu `docs/ui-redesign/explorations/question-group/`.

## 1. Quyết định của chủ dự án (nguyên ý, 2026-11-23)

1. Màn soạn nhóm câu (mobile): **chọn hướng M3** (một đường đi theo bước), kèm yêu cầu **các bước đã làm xong phải thu gọn được**. Desktop chưa chọn. Việc dựng bản thật tạm hoãn tới khi chốt nghiệp vụ dưới đây.
2. Chế độ tạo đề hiện **quá linh hoạt**. Chủ dự án sẽ **cố định sẵn data template trong database**, màn tạo đề chỉ nạp lên. Việc này **có thể phải đổi database hoặc chèn data master** cho các kỳ thi cố định.
3. Luồng tạo đề (theo thứ tự người dùng thấy):
   1. Nhập **tên đề**. **Mã đề tự sinh**, người dùng không cần biết.
   2. Dropdown **kỳ thi ngoại ngữ**: TOPIK, JLPT, "topic" (xem câu hỏi mở Q1), IELTS, HSK.
   3. Chọn kỳ thi xong thì hiện dropdown **cấp độ** (ví dụ TOPIK I, TOPIK II).
   4. Chọn **hình thức thi: giấy hoặc máy tính**; kỳ thi nào không có hình thức này thì **không hiện**.
   5. Dropdown **kỹ năng**: nghe, nói, đọc, viết.
4. **Cách làm master data đã chấp nhận (2026-11-23):** tạo bảng và chèn data bằng SQL (migration) là được, không có vấn đề. Đổi database không còn là rủi ro cần cân nhắc; các câu hỏi mở dưới đây chỉ còn là về nội dung và phạm vi.
5. **Trả lời câu hỏi mở (2026-11-23, hỏi bằng popup):**
   - **Q1:** "topic" = **TOEIC**.
   - **Q2:** dựng **cấu trúc đủ cho 5 kỳ thi + chèn data TOPIK**; kỳ thi khác thêm khi có số liệu chính thức.
   - **Q3:** **một đề một kỹ năng**.
   - **Q4 (cách đưa âm thanh đề Nghe):** **chưa quyết, thảo luận sau.** Hệ quả: đợt này **không thêm `default_audio_mode`** vào template và không đổi luật `fc_exams_assert_audio_mode`; luồng tạo đề nghe vẫn phải có `audio_mode` như hiện nay cho tới khi quyết.
   - Q5–Q10 chưa trả lời (dùng mặc định đề xuất ở §5 nếu cần đi tiếp).
6. **Kết thúc luồng tạo đề (2026-11-23): ba lối ra, thay cho một nút Tạo.** Khi đã chọn xong kỳ thi → cấp → hình thức → kỹ năng (đã đủ để lưu, xem §3):
   1. **Huỷ**: không tạo gì, đóng popup; **có hỏi xác nhận** nếu đã nhập dở (chốt cùng ngày).
   2. **Tạo đề trống**: sinh đề nháp rồi dừng ở màn đề (như hiện nay).
   3. **Tạo đề và tạo luôn nhóm câu hỏi**: sinh đề nháp rồi mở ngay hộp thoại tạo nhóm câu (concept M3) trên màn đề.
7. Chủ dự án hỏi: tới bước này, như flow màn hình hiện tại thì **có thể lưu được không** (trả lời ở §3).

## 2. Hiện trạng (đã đối chiếu mã và DB, 2026-11-23)

| Việc | Hiện trạng | Nguồn |
|---|---|---|
| Tạo đề | Hộp thoại "Soạn đề mới": tên, **mã (admin tự nhập; giáo viên sinh từ tên)**, cấp, kỹ năng, và với Nghe thì cách đưa âm thanh | `features/admin/ui/new-exam-dialog.tsx` dòng 55–120 |
| RPC tạo | `fc_exams_create_exam(p_title, p_code, p_blueprint_id, p_audio_mode, p_personal)`; đề sinh ra là **bản nháp trống** (chưa có nhóm), gắn một blueprint đang `active` | `supabase/schemas/public/functions/exams/fc_exams_create_exam.sql` |
| Âm thanh | Đề Nghe **bắt buộc** có `audio_mode` (`single` hoặc `per_group`); đề không phải Nghe thì phải rỗng | `fc_exams_assert_audio_mode.sql` |
| Template sẵn có | Có rồi nhưng hẹp: `exam_formats` (4 dòng: TOPIK I/II × giấy/máy, **bản máy `active = false`**), `exam_blueprints` (mỗi format 1–2 phiên bản), `exam_blueprint_sections` (mỗi blueprint **đúng một phần = một kỹ năng**, có số câu, thời gian, điểm tối đa, điểm từng câu) | `20261120101000_create_exams_tables.sql`, `20261120101600_seed_reference_data.sql` |
| "Kỳ thi" | **Không có tầng riêng.** `exam_formats.code` là `topik-i`/`topik-ii`, kỳ thi, cấp độ bị gộp trong một cột; hình thức là `delivery` (`pbt` giấy, `ibt` máy) | cùng file |
| Kỹ năng | CHECK chỉ cho `listening`, `reading`, `writing`; **không có `speaking`**. Giai đoạn này chỉ soạn Nghe/Đọc (TPK-BPR-01); Viết TOPIK II ngoài phạm vi | `exam_blueprint_sections_skill_check`; `topik-exam-domain.md` §4.1 |
| Đồng bộ | `exam_formats` có trong PowerSync: `SELECT id, code, delivery, name FROM exam_formats WHERE active = true`, và trong `schema.ts` | `powersync/sync-config.yaml:75`, `infrastructure/powersync/schema.ts:181` |
| Kỳ thi khác ngoài TOPIK | **Không có** dữ liệu hay đặc tả JLPT, HSK, IELTS, TOEIC trong `docs/product` và `docs/plans` | rg 2026-11-23 |

## 3. Trả lời câu 4: tới bước kỹ năng thì lưu được không?

**Về cơ chế: được**, giống flow hiện tại: bấm Tạo là sinh một **đề nháp trống** rồi vào màn đề để thêm nhóm câu. RPC chỉ cần: tên, mã, một blueprint đang `active`, và (đề Nghe) cách đưa âm thanh. Chưa cần nội dung nào khác; xuất bản mới đòi đủ số câu, đáp án, âm thanh như cũ.

Điều kiện để flow của chủ dự án thành "lưu được" đúng:

1. **Bốn lựa chọn phải ra đúng một blueprint đang `active`.** Kỳ thi + cấp + hình thức + kỹ năng = một dòng template; không có dòng thì không có chỗ lưu. Hiện chỉ TOPIK giấy × Nghe/Đọc có dữ liệu `active`.
2. **Mã đề phải tự sinh** (hiện admin còn tự nhập). Mã có ràng buộc `^[a-z0-9]+(-[a-z0-9]+)*$`, tối đa 40 ký tự, duy nhất; sinh phía server (trong RPC) để tránh đua nhau.
3. **Đề Nghe còn thiếu một câu hỏi mà flow chưa nhắc: cách đưa âm thanh** (`single` hay `per_group`); RPC từ chối nếu thiếu. Cần quyết (Q4).
4. **Kỹ năng chọn phải là kỹ năng soạn được.** Nói chưa có trong DB và chưa có màn soạn/chấm; Viết chưa có màn soạn. Nếu cho chọn thì người dùng tạo ra một đề không soạn tiếp được.

## 4. Đề xuất mô hình dữ liệu (chưa làm; cần chủ dự án xác nhận)

Nguyên tắc: **template là dữ liệu master, màn tạo đề chỉ đọc**; không có ô nhập nào làm thay đổi cấu trúc đề.

- Tách **kỳ thi** ra khỏi **cấp độ**: thêm bảng master `exam_types` (`code`, `name`, thứ tự, `active`) và gắn `exam_formats` vào kỳ thi và cấp (`type_code`, `level_code`, `level_name`); giữ `delivery` làm hình thức. Không sửa migration đã áp; thêm migration mới.
- Quy tắc hiện dropdown theo tầng, **suy từ dữ liệu**, không viết cứng theo từng kỳ thi: sau khi chọn tầng trước, tầng sau chỉ liệt kê giá trị có template `active`; **tầng chỉ có một giá trị thì tự chọn và ẩn** (ví dụ kỳ thi chỉ có thi máy thì không hiện "hình thức"; IELTS không có "cấp độ"). Đây là cách thực hiện ý "kì thi khác không có thì thôi".
- Kỹ năng liệt kê theo `exam_blueprint_sections.skill` của template; template Nói/Viết chưa dùng được để `active = false` nên dropdown không hiện.
- Cách đưa âm thanh: đưa vào template như một mặc định (`default_audio_mode`), người soạn vẫn đổi được ở màn thông tin của đề (hiện đã có `ExamInfoDialog`). Cần chủ dự án chốt (Q4).
- Mã đề: RPC tự sinh theo mẫu `<kỳ thi>-<cấp>-<hình thức>-<kỹ năng>-<4 ký tự ngẫu nhiên>` hoặc theo tên đề; thử lại khi trùng. Cần chủ dự án chốt dạng mã (Q5).
- **Ảnh hưởng đồng bộ:** `exam_formats` nằm trong PowerSync. Đổi cột ⇒ sửa **cùng lúc** migration (publication), `powersync/sync-config.yaml` (chọn cột rõ ràng) và `schema.ts` (`schema-parity.test.ts` kiểm). Triển khai `sync-config.yaml` lên PowerSync là việc của chủ dự án.
- **Chèn data master** là migration seed riêng (idempotent), không sửa seed cũ; số câu, thời gian, điểm từng câu và ngưỡng cấp của từng kỳ thi cần **nguồn chính thức** của kỳ thi đó (như `topik-exam-domain.md` §4.1 đã làm cho TOPIK). Agent không tự bịa số liệu JLPT/HSK/IELTS.

## 5. Câu hỏi mở cần chủ dự án quyết

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q1 | "topic" là kỳ thi nào? (TOEIC? hay viết nhầm TOPIK, đã có sẵn?) | Coi là TOEIC cho tới khi bạn xác nhận |
| Q2 | Phạm vi đợt này: seed đầy đủ template của **cả 5 kỳ thi**, hay chỉ dựng **cấu trúc + TOPIK**, các kỳ khác thêm dần khi có số liệu chính thức? | Cấu trúc + TOPIK trước; kỳ thi khác thêm khi có nguồn số liệu |
| Q3 | **Một đề = một kỹ năng** (như hiện nay, khớp dropdown "kỹ năng") hay một đề gồm nhiều kỹ năng (thi thật TOPIK/JLPT có Nghe + Đọc trong một lần)? Đổi sang nhiều kỹ năng là thay đổi lớn về mô hình đề | Giữ một đề một kỹ năng |
| Q4 | **ĐÃ TRẢ LỜI (§11).** Cách đưa âm thanh (`single`/`per_group`) cho đề Nghe: để người soạn chọn khi tạo, hay cố định theo template và chỉ đổi ở màn thông tin? | Template đặt mặc định `single`, đổi ở màn thông tin |
| Q5 | Dạng mã đề tự sinh; có cần người soạn thấy/sửa mã sau này (hiện admin sửa được ở màn thông tin) không? | Sinh ở server; vẫn hiển thị ở màn thông tin, chỉ admin sửa |
| Q6 | Kỹ năng Nói và Viết: đưa vào template ở trạng thái `active = false` (chưa soạn được), hay chưa seed? | Seed `active = false`; thêm `speaking` vào CHECK khi làm Nói |
| Q7 | Hình thức thi **máy tính**: hiện TOPIK máy có sẵn nhưng `active = false`. Bật khi nào? Đề thi máy có khác cấu trúc/điểm so với giấy không (cùng blueprint hay blueprint riêng)? | Giữ `active = false` tới khi có số liệu thi máy |
| Q8 | **ĐÃ TRẢ LỜI 2026-11-23: có** (xem §8). Hỏi gốc: template có cần đi xuống **cấp nhóm câu** không (ví dụ nhóm 1–4 mặc định có ※, kiểu lựa chọn, số cột)? Spec 2026-11-15 đã bỏ "khe blueprint" vì phức tạp; nếu cần thì màn nhóm (M3) sẽ bật sẵn cờ theo template | Chưa; giữ nhóm tự do, không template cấp nhóm |
| Q9 | Giáo viên (đề riêng) có dùng cùng template, hay được tạo đề tự do hơn? | Dùng cùng template |
| Q10 | Với đề đã tồn tại (gắn blueprint cũ): giữ nguyên, không di chuyển | Giữ nguyên |

## 6. Ảnh hưởng tới giao diện và quy trình

- **Ba lối ra ở cuối luồng tạo đề** (mục 1.6): nghiệp vụ hiểu như sau, chờ xác nhận.
  - Lối 2 và 3 cùng gọi **một lần** `fc_exams_create_exam`; lối 3 sau đó **chuyển tới màn đề và mở hộp thoại nhóm câu** (một nhóm mới, vị trí cuối). Không thêm RPC "tạo đề kèm nhóm" vì hai việc vẫn là hai bước ghi riêng; nếu bạn huỷ hộp thoại nhóm thì **đề trống vẫn tồn tại** (như lối 2), không rollback.
  - Lối 1 (**chủ dự án chốt 2026-11-23: có xác nhận**): khi đã nhập tên hoặc chọn dropdown thì hỏi xác nhận bỏ dở (`ConfirmDialog`) trước khi đóng; form còn trống thì đóng ngay. Áp cho mọi cách đóng (nút Huỷ, Esc, bấm ra ngoài, vuốt đóng trên mobile).
  - Với đề Nghe: nhóm câu cần âm thanh; ở `single` tệp âm thanh của đề chưa có lúc mới tạo nên ô "mốc bắt đầu" chưa lấy được từ trình phát (vẫn nhập tay được, tuỳ chọn). Liên quan Q4 (đang để sau).
  - Giao diện: ba hành động trong một hộp thoại là nhiều hơn luật "một hành động chính mỗi vùng"; đề xuất **"Tạo đề và thêm nhóm câu" là nút chính, "Tạo đề trống" là nút phụ, "Huỷ" là nút viền**, xếp dọc ở 360 px. `FormDialog` đã có chỗ cho nút phụ (`secondaryAction`). Chốt khi thiết kế lại màn.

- Màn tạo đề (`SCR-A-NEW-EXAM`, và bản giáo viên) đổi luồng: dropdown phân tầng thay hai `SegmentField`, bỏ ô mã. Đây là **thay đổi đáng kể ⇒ phải chạy đủ quy trình thiết kế** (Discovery, Brief, tra nguồn, 6 concept, cổng chất lượng) sau khi chốt nghiệp vụ này; chưa làm.
- Đăng ký sổ màn hình (`inventory/*.yaml`) cho state mới (dropdown rỗng vì chưa có template, đang tải template) trước khi viết mã.
- Màn nhóm câu: M3 đã chọn cho mobile; "bước xong thu gọn được" hiểu là: bước đã làm xong tự gập thành một dòng tóm tắt (đã có trong concept), bấm để mở lại; có thể gập tay bước đang mở. **Chưa xác nhận**: chủ dự án muốn gập tay không, hay chỉ tự gập.
- Thứ tự đề xuất: (1) chốt Q1–Q10, (2) migration + seed + sync + test (`pnpm test:db`), (3) thiết kế lại màn tạo đề, (4) dựng bản thật màn nhóm câu (M3).

## 7. Việc tiếp theo

Chờ chủ dự án trả lời Q1–Q10 (ít nhất Q1–Q4 để bắt đầu thiết kế dữ liệu). Chưa sửa database, mã hay sổ màn hình trong phiên này.

## 8. Template cấp nhóm câu (chủ dự án, 2026-11-23): danh sách nhóm do DB cấp, cờ theo từng nhóm

### 8.1 Quyết định

- Ở màn đề, **danh sách nhóm câu hỏi được load từ DB** (template), không còn do người soạn tự thêm từng nhóm.
- **Mỗi nhóm câu có các cờ dữ liệu** quyết định màn hình soạn của nhóm đó chỉ hiện những phần phù hợp. Nghĩa là **cờ không còn do người soạn bật/tắt** như concept M1–M3 đã vẽ (bước "Nhóm này có gì?"); cờ là dữ liệu master.
- **Trước mắt: TOPIK II Đọc**, 19 nhóm, liền nhau từ câu 1 tới câu 50:

| # | Nhóm | Số câu | Ghi chú của chủ dự án |
|---:|---|---:|---|
| 1 | 1~2 | 2 | |
| 2 | 3~4 | 2 | |
| 3 | 5~8 | 4 | |
| 4 | 9~10 | 2 | |
| 5 | 11~12 | 2 | |
| 6 | 13~15 | 3 | |
| 7 | 16~18 | 3 | |
| 8 | 19~20 | 2 | |
| 9 | 21~22 | 2 | |
| 10 | 23~24 | 2 | |
| 11 | 25~27 | 3 | |
| 12 | 28~31 | 4 | **cấu hình giống 16~18**, nhưng **vẫn lưu thành dòng riêng trong DB** cho rõ nghĩa (không dùng chung, không tham chiếu) |
| 13 | 32~34 | 3 | giống 11~12 |
| 14 | 35~38 | 4 | giống 32~34 nhưng khác câu hỏi (4 câu thay vì 3) |
| 15 | 39~41 | 3 | |
| 16 | 42~43 | 2 | giống 23~24 |
| 17 | 44~45 | 2 | |
| 18 | 46~47 | 2 | |
| 19 | 48~50 | 3 | |

Kiểm: các dải liền nhau, không chồng, không hở; tổng = 50 câu, khớp `question_count` của blueprint TOPIK II Đọc (seed hiện có). Khi seed, test SQL phải kiểm điều này.

### 8.2 Hệ quả (đề xuất, chờ xác nhận)

- **Dữ liệu:** thêm bảng master mới (đề xuất `exam_blueprint_groups`): thuộc một phần thi của blueprint, có thứ tự, câu đầu và số câu, và **các cờ là cột có kiểu và CHECK** (không dùng jsonb) để DB bắt sai. Các nhóm "giống nhau" là các dòng riêng cùng giá trị cờ.
- **Đảo ngược một quyết định cũ:** spec 2026-11-15 đã bỏ "khe blueprint" (`exam_blueprint_slots`, `exam_items.slot_position`) vì phức tạp. Quyết định mới của chủ dự án thay thế; thiết kế mới phải tránh lặp các điểm phức tạp cũ (xem Q11).
- **Màn đề:** danh sách nhóm cố định theo template; các hành động "Thêm nhóm câu", chèn nhóm, đưa lên/xuống, xoá nhóm của màn hiện tại không còn ý nghĩa nếu nhóm cố định (Q12).
- **Màn nhóm câu (M3):** bước "Nhóm này có gì?" **bỏ** (cờ từ template); các bước còn lại chỉ gồm phần mà cờ của nhóm bật, nên số bước thường ít hơn bản concept. Cần cập nhật concept/lab sau khi có bảng cờ.
- **Luồng tạo đề, lối 3 ("tạo đề và tạo luôn nhóm câu"):** thành "tạo đề và mở nhóm đầu tiên (1~2)".

### 8.3 Cờ của một nhóm: danh sách đề xuất (chưa chốt)

Các cờ lấy từ những gì `GroupDraft` đang có: câu dẫn ※ (có/không), `<보기>` (có/không), bài đọc dùng chung (có/không), ảnh của bài đọc (có/không), loại lựa chọn (chữ/tranh/tranh + chữ), số cột lựa chọn (4/2/1), in nội dung câu (có/không in), và với đề Nghe: lời thoại, âm thanh (Q4). Chưa biết nhóm nào bật cờ nào: chờ chủ dự án.

### 8.4 Câu hỏi mở mới

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q11 | **ĐÃ TRẢ LỜI (xem §9.1).** Hỏi gốc: Khi tạo đề: **sinh sẵn các nhóm rỗng** (kèm số câu rỗng) trong DB, hay chỉ đọc danh sách từ template và **tạo nhóm thật khi người soạn lưu lần đầu**? Số thứ tự câu hiện suy từ số câu thực có của các nhóm trước nên nhóm rỗng cần biết số câu của template | Sinh sẵn nhóm rỗng khi tạo đề, mang `template_group_id`; số câu lấy từ template |
| Q12 | **ĐÃ TRẢ LỜI: cố định hoàn toàn (§9.1).** Hỏi gốc: Danh sách nhóm của đề **cố định hoàn toàn** (không thêm/xoá/đổi chỗ nhóm), hay admin vẫn được ngoại lệ? | Cố định hoàn toàn; đổi cấu trúc là đổi template |
| Q13 | **ĐÃ TRẢ LỜI: tham khảo đề TOPIK II public trong DB (§9.2).** Hỏi gốc: Cờ từng nhóm: chủ dự án **gửi bảng** (nhóm × cờ), hay agent **soạn nháp từ định dạng TOPIK II Đọc** để chủ dự án sửa? (Nội dung nháp của agent chưa kiểm chứng với nguồn chính thức) | Chủ dự án gửi bảng; agent chỉ nhập vào SQL và kiểm |
| Q14 | **ĐÃ TRẢ LỜI: đúng, 2 điểm mỗi câu (§9.1).** Hỏi gốc: Điểm từng câu của TOPIK II Đọc: seed hiện ghi **2 điểm mỗi câu** (50 câu × 2 = 100). Có đúng với đề bạn dùng không, hay điểm khác nhau theo nhóm? Nếu khác nhau, đưa điểm vào template nhóm | Cần chủ dự án xác nhận (agent chưa kiểm chứng) |

## 9. Trả lời Q11–Q14 và dữ liệu tham khảo từ đề TOPIK II public (2026-11-23)

### 9.1 Quyết định

- **Q11 (cách dùng nhóm trong luồng):** màn hình **hỏi "muốn tạo đề với nhóm câu nào"**; bên dưới là **danh sách nhóm câu lưu trong DB, kèm config màn hình của từng nhóm**. Chọn một nhóm thì đi tới **màn hình tạo câu hỏi, màn chỉ hiện các component cần thiết cho nhóm đó**. Hiểu là: **không sinh sẵn 19 nhóm rỗng**; danh sách là template, nhóm thật được tạo khi người soạn lưu nhóm đó lần đầu.
- **Q12:** danh sách nhóm của đề **cố định hoàn toàn**; muốn đổi cấu trúc thì đổi template.
- **Q13:** cờ từng nhóm tham khảo từ **đề TOPIK II đã public trong DB** (xem 9.2).
- **Q14:** điểm **2 điểm mỗi câu**, đúng với seed hiện có (50 × 2 = 100).

### 9.2 Đọc từ đề `topik102-ii-doc` (TOPIK II 제102회 읽기, `published`)

Chỉ chạy `SELECT` trên DB dự án, không ghi. Đề này có **18 nhóm** trên 50 câu, 2 điểm mỗi câu, mọi câu là `mcq` với 4 lựa chọn dạng chữ.

| Cờ ở cấp nhóm | Giá trị tìm thấy |
|---|---|
| Câu dẫn ※ | **Có ở cả 18 nhóm** (chữ ※ chính thức, ví dụ `※ [1～2] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.`) |
| `<보기>` | **Không nhóm nào** |
| Bài đọc dùng chung (`body`) | **Có ở 7 nhóm: 19~20, 21~22, 23~24, 42~43, 44~45, 46~47, 48~50** (136 đến 485 ký tự); các nhóm khác không có |
| Ảnh của bài đọc (`media_id` của nhóm) | **Không nhóm nào** |
| Loại lựa chọn / số cột / in nội dung câu | **Mọi nhóm: `text` / 1 cột / `shown`** (mặc định) |

| Cờ ở cấp câu (phát hiện thêm, hiện chỉ cấu hình ở màn câu hỏi) | Giá trị tìm thấy |
|---|---|
| Câu có nội dung chữ (`prompt`) hay chỉ có ảnh (`media_id`) | **Nhóm 5~8: cả 4 câu chỉ có ảnh, không có chữ.** **Nhóm 9~12: 2 câu có ảnh, 2 câu có chữ.** Các nhóm còn lại: mọi câu có chữ, không ảnh |
| Ô trống/hộp trong đề (`stem_boxes`) | Không nhóm nào dùng |

**Đối chiếu với danh sách của chủ dự án:**

- Các cặp "giống nhau" khớp với dữ liệu: 28~31 giống 16~18 (cùng điền chỗ trống, không bài đọc); 32~34 giống 11~12 và 35~38 giống 32~34 (không bài đọc, câu có chữ); 42~43 giống 23~24 (cùng có bài đọc, độ dài 136 ký tự giống hệt).
- **Chênh lệch cần xác nhận (Q15):** đề public có **9~12 là một nhóm** (một câu dẫn `[9～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오`), còn danh sách của chủ dự án tách **9~10 và 11~12**. Dữ liệu ủng hộ cách tách: câu 9–10 là ảnh, câu 11–12 là chữ. Tức template mới có **19 nhóm** (đề public cũ 18 nhóm); đề public cũ vẫn giữ nguyên (không di chuyển, Q10).
- Nhóm 13~15, 25~27, 39~41 không có bài đọc ở cấp nhóm: nội dung nằm trong chữ của từng câu.

### 9.3 Cờ đề xuất cho TOPIK II Đọc (suy từ đề public, chờ chủ dự án sửa)

Ký hiệu: ※ = có câu dẫn; BĐ = có bài đọc dùng chung; câu = nội dung mỗi câu (chữ / ảnh / chữ + ảnh). Mọi nhóm: không `<보기>`, không ảnh bài đọc, lựa chọn chữ, 1 cột, in nội dung câu.

| # | Nhóm | Số câu | ※ | BĐ | Câu | Nguồn suy |
|---:|---|---:|:-:|:-:|---|---|
| 1 | 1~2 | 2 | ✓ | | chữ | nhóm 1 |
| 2 | 3~4 | 2 | ✓ | | chữ | nhóm 2 |
| 3 | 5~8 | 4 | ✓ | | **ảnh** | nhóm 3 |
| 4 | 9~10 | 2 | ✓ | | **ảnh** | 2 câu ảnh của nhóm 4 |
| 5 | 11~12 | 2 | ✓ | | chữ | 2 câu chữ của nhóm 4 |
| 6 | 13~15 | 3 | ✓ | | chữ | nhóm 5 |
| 7 | 16~18 | 3 | ✓ | | chữ | nhóm 6 |
| 8 | 19~20 | 2 | ✓ | ✓ | chữ | nhóm 7 |
| 9 | 21~22 | 2 | ✓ | ✓ | chữ | nhóm 8 |
| 10 | 23~24 | 2 | ✓ | ✓ | chữ | nhóm 9 |
| 11 | 25~27 | 3 | ✓ | | chữ | nhóm 10 |
| 12 | 28~31 | 4 | ✓ | | chữ | giống 16~18 |
| 13 | 32~34 | 3 | ✓ | | chữ | giống 11~12 |
| 14 | 35~38 | 4 | ✓ | | chữ | giống 32~34 |
| 15 | 39~41 | 3 | ✓ | | chữ | nhóm 14 |
| 16 | 42~43 | 2 | ✓ | ✓ | chữ | giống 23~24 |
| 17 | 44~45 | 2 | ✓ | ✓ | chữ | nhóm 16 |
| 18 | 46~47 | 2 | ✓ | ✓ | chữ | nhóm 17 |
| 19 | 48~50 | 3 | ✓ | ✓ | chữ | nhóm 18 |

**Hệ quả với thiết kế cờ:** ở TOPIK II Đọc, cờ ở cấp nhóm thực sự thay đổi chỉ có **bài đọc (có/không)** và **nội dung câu (chữ/ảnh)**; câu dẫn ※ luôn có, `<보기>`/ảnh bài đọc chưa dùng. Cờ khác vẫn giữ cho các kỳ thi/kỹ năng khác (Nghe, JLPT, HSK…).

### 9.4 Phát hiện về dữ liệu và câu hỏi mở mới

- **DB thật lệch với seed trong repo:** blueprint của đề public (`76d1c1cb…` Đọc, `7fd9b57d…` Nghe) **không trùng** các id trong migration seed của repo (`e8d8f388…`…). Migration viết mới **không được cứng id**; tìm blueprint theo (mã format, hình thức, kỹ năng). Chưa đối chiếu hết các khác biệt.
- **Câu dẫn ※ chính thức** lặp theo loại nhóm giữa các đề: có thể để template mang **câu dẫn mặc định** điền sẵn (Korean chính thức), người soạn chỉ sửa số câu/đổi chữ khi cần.

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q15 | **ĐÃ TRẢ LỜI: tách (§9.5).** Hỏi gốc: Template **tách 9~10 và 11~12** (19 nhóm) như danh sách của chủ dự án, trong khi đề public hiện có gộp 9~12? | Tách như danh sách của chủ dự án |
| Q16 | **ĐÃ TRẢ LỜI: điền sẵn, khoá, admin sửa ở màn quản lý (§9.5).** Hỏi gốc: Template mang **câu dẫn ※ mặc định** (điền sẵn, sửa được) hay người soạn tự gõ? Với 9~10 và 11~12 tách riêng thì ※ của mỗi nhóm viết thế nào (đề public dùng chung `[9～12]`)? | Điền sẵn, sửa được; chủ dự án đưa chữ ※ của 9~10 và 11~12 |
| Q17 | **ĐÃ TRẢ LỜI (§9.5).** Hỏi gốc: "Màn hình tạo câu hỏi" sau khi chọn nhóm có gồm **cả việc nhập từng câu** (nội dung/ảnh, 4 lựa chọn, đáp án), tức các câu trở thành bước của M3 (※ → bài đọc → câu 1 → câu 2…), hay vẫn là màn nhóm riêng rồi mở từng câu ở hộp thoại riêng như hiện nay? | Một luồng: các bước của nhóm rồi tới từng câu của nhóm |
| Q18 | Cờ "câu chỉ có ảnh" (5~8, 9~10) là cờ **cấp nhóm** trong template; có thêm cờ nào cho từng nhóm của TOPIK II Đọc mà dữ liệu đề 102 không thể hiện (ví dụ 39~41 có câu chèn vào bài, 13~15 sắp xếp thứ tự)? | Chưa; xem khi dựng màn câu hỏi |

### 9.5 Quyết định tiếp theo (2026-11-23)

- **Q15: tách 9~10 và 11~12** ⇒ template TOPIK II Đọc có **19 nhóm** như danh sách của chủ dự án.
- **Q16: câu dẫn ※ điền sẵn và khoá** trong màn soạn đề; **admin sửa ở một màn hình quản lý nhóm câu hỏi** (màn mới của site quản trị, sửa nội dung template). Hệ quả: template không còn chỉ sửa bằng SQL; cần một màn admin cho dữ liệu này và RLS/RPC ghi riêng cho admin. Chữ ※ chính thức của 9~10 và 11~12 chưa có (đề public dùng chung `[9～12]`): chờ chủ dự án đưa.
- **Q17: chọn nhóm xong là vào luôn phần tạo câu hỏi, mỗi câu hỏi một bước (số bước = số câu của nhóm trong template). Phải điền đủ các trường bắt buộc của câu thì mới sang được câu kế tiếp.** Ví dụ nhóm 1~2 có 2 bước, 5~8 có 4 bước.
- **Mobile: thao tác này phức tạp, dễ sai nên không làm trong popup.** Hoặc **một trang riêng**, hoặc nếu vẫn là popup thì **phải full màn hình và có nút X**. **Chỉ áp cho mobile; desktop xét sau.** Thay đổi so với concept M3 đã chọn (bottom sheet 92% chiều cao).

**Hệ quả nghiệp vụ cần làm rõ (hỏi tiếp):**

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q19 | **ĐÃ TRẢ LỜI (§9.6).** Màn quản lý nhóm câu hỏi của admin sửa được **những gì**: chỉ chữ ※, hay cả cờ (có bài đọc, câu chữ/ảnh), số câu, thứ tự? Số câu và dải câu đổi thì đụng blueprint nên đề xuất không cho sửa | Chỉ chữ ※ và nhãn; cờ, số câu, thứ tự chỉ đổi bằng SQL |
| Q20 | **ĐÃ TRẢ LỜI (§9.6).** **Bài đọc dùng chung** (7 nhóm của TOPIK II Đọc) nhập ở đâu khi mỗi bước là một câu? | Một bước đầu tiên của nhóm (trước Câu 1) chỉ có ở nhóm có cờ bài đọc |
| Q21 | **ĐÃ TRẢ LỜI (§9.6).** **Khi nào lưu**: lưu từng câu lúc bấm sang câu kế tiếp (bỏ dở giữa chừng vẫn còn các câu đã làm), hay chỉ lưu một lần ở bước cuối? Nút X giữa chừng thì hỏi xác nhận bỏ dở? | Lưu từng câu khi sang câu kế (tránh mất dữ liệu trên điện thoại); X có xác nhận |
| Q22 | **ĐÃ TRẢ LỜI (§9.6).** Mobile: **một trang riêng** (có URL, nút quay lại của trình duyệt, khôi phục khi tải lại) hay **popup full màn hình có nút X**? | Trang riêng |
| Q23 | **ĐÃ TRẢ LỜI (§9.7).** "Điền đủ trường mới sang được": **trường bắt buộc của một câu** là gì (nội dung chữ hoặc ảnh theo cờ của nhóm, đủ 4 lựa chọn, chọn đáp án; điểm điền sẵn 2)? Lời giải, tag có bắt buộc không? | Bắt buộc: nội dung (chữ hoặc ảnh theo cờ), đủ 4 lựa chọn, đáp án đúng; không bắt buộc: lời giải, tag |

### 9.6 Quyết định tiếp theo (2026-11-23)

- **Q19 (sửa lại cách hiểu):** "màn hình quản lý nhóm câu hỏi" của admin là **quản lý template của nhóm câu hỏi, không phải nội dung nhóm**. **Nội dung của nhóm (bài đọc, câu hỏi, lựa chọn, đáp án) chỉ sửa trực tiếp ở đề.** Chữ ※ là phần của template (điền sẵn và khoá trong màn soạn đề; sửa ở màn quản lý template). Chủ dự án **chưa chọn** template sửa được những trường nào (đề xuất của agent "chỉ ※ và nhãn" không được chọn): xem Q19b.
- **Q20:** bài đọc dùng chung nhập ở **một bước đầu tiên, trước Câu 1**, chỉ với nhóm có cờ bài đọc. Số bước của nhóm = số câu (+ 1 nếu có bài đọc).
- **Q21:** **lưu từng câu làm bản nháp** khi chuyển sang câu kế. Có **chức năng xem trước (preview) như người học thấy trong chế độ thi thật**; ở mỗi bước xem trước **tính tới câu hiện tại hoặc chỉ riêng câu đó** (hiểu là hai phạm vi để chọn, cần xác nhận: Q24).
- **Q22:** mobile làm **popup full màn hình có nút X**; **đóng phải xác nhận chặt chẽ**. Hiểu là: chỉ đóng bằng nút X, mọi cách đóng đều hỏi xác nhận (X, Esc, quay lại của trình duyệt/hệ điều hành), bấm ra ngoài hoặc vuốt xuống không đóng được. Bản nháp từng câu đã lưu nên xác nhận nói rõ phần nào chưa lưu. Đề xuất cho desktop vẫn để sau.

**Hệ quả:** concept M3 (bottom sheet 92%, bước theo phần của nhóm) **phải làm lại** cho luồng mới: một nhóm = các bước theo câu (+ bước bài đọc), preview, popup full màn hình với đóng chặt. Cờ chọn trước (bước "Nhóm này có gì?") đã bỏ (§8.2). Sẽ chạy lại quy trình thiết kế (concept mobile) sau khi chốt các câu hỏi dưới.

| # | Câu hỏi còn mở | Mặc định đề xuất |
|---|---|---|
| Q19b | **ĐÃ TRẢ LỜI (§9.7).** Màn quản lý template sửa được **trường nào** (chữ ※? cờ bài đọc/câu chữ-ảnh? nhãn nhóm? số câu và dải câu?) và **ai** được vào (admin, editor)? Đổi số câu/dải câu đụng blueprint và đề đang soạn | Chữ ※ và cờ; số câu, dải câu, thứ tự do SQL; chỉ admin |
| Q23 | Trường bắt buộc của một câu để sang câu kế (nội dung chữ hoặc ảnh theo cờ nhóm, đủ 4 lựa chọn, đáp án đúng; điểm điền sẵn 2); lời giải và tag có bắt buộc không? | Bắt buộc: nội dung, 4 lựa chọn, đáp án; không bắt buộc: lời giải, tag |
| Q24 | **ĐÃ TRẢ LỜI (§9.7).** Preview: **hai phạm vi** (từ đầu nhóm/đề tới câu hiện tại, và chỉ câu hiện tại) cho người soạn **chuyển qua lại**? Preview có hiện đáp án đúng không (chế độ thi thật thì không)? | Có công tắc hai phạm vi; mặc định chỉ câu hiện tại; không hiện đáp án |
| Q25 | **ĐÃ TRẢ LỜI (§9.7).** Chữ ※ của 9~10 và 11~12 (đề public dùng chung `[9～12]`): chủ dự án đưa, hay lấy từ `[9～12]` đổi dải câu? | Chủ dự án đưa |

### 9.7 Quyết định tiếp theo (2026-11-23, hỏi bằng popup)

- **Q19b:** admin sửa ở màn quản lý template: **chữ ※, cờ (bài đọc, câu chữ/ảnh), nhãn nhóm (ví dụ 1~2), số câu và dải câu**. **Chỉ admin** được vào (editor không).
- **Q23: để sang câu kế phải có:** nội dung (chữ hoặc ảnh theo cờ của nhóm), **đủ 4 lựa chọn**, **đáp án đúng**. Lời giải không bắt buộc (không được chọn); điểm điền sẵn 2.
- **Q24: preview có hai phạm vi** (tới câu hiện tại / chỉ câu hiện tại), chuyển qua lại, và **có thể hiện đáp án đúng** (khác chế độ thi thật; người soạn kiểm đáp án ngay).
- **Q25:** chữ ※ của 9~10 và 11~12 **lấy từ `[9～12]` của đề public, chỉ đổi dải câu** thành `[9～10]` và `[11～12]`; admin chỉnh tiếp ở màn quản lý template nếu cần.
- **Q26 (đổi template):** chỉ áp cho **nhóm chưa soạn**; nhóm đã có câu giữ cấu trúc cũ, không mất dữ liệu. Admin đổi template thì **phải lưu thành nhóm câu (template) mới với tên khác**, không ghi đè bản đang dùng. Hiểu là: template được tạo phiên bản/bản sao mới có tên riêng, bản cũ giữ nguyên cho các đề đã dùng.

**Hệ quả dữ liệu (đề xuất):** `exam_blueprint_groups` (template nhóm) **không sửa tại chỗ** khi đã được dùng; màn quản lý template "Lưu thành template mới" (tên mới bắt buộc, khác tên cũ), có thể ngừng dùng bản cũ (`active = false`) cho đề mới; nhóm thật trỏ về dòng template đã dùng. Khi đổi số câu/dải câu, tổng số câu các nhóm của một phần thi phải **khớp `question_count` của blueprint** và các dải liền nhau (kiểm ở RPC lưu và ở test SQL).

**Câu hỏi còn lại:** Q27: quy tắc "lưu thành template mới, tên khác" áp cho **mọi** sửa (kể cả chỉ đổi chữ ※/nhãn), hay chỉ khi đổi **cấu trúc** (cờ, số câu, dải câu)? Đề xuất: sửa chữ ※ và nhãn tại chỗ được (không đổi cấu trúc nhóm đã có câu); đổi cờ, số câu, dải câu thì bắt buộc lưu mới. Còn Q4 (âm thanh đề nghe) và Q5–Q10 chưa trả lời.

### 9.8 Mở lại Q19, Q19b: sửa cấu trúc template trên site quản trị (P4, 2026-12-12)

Lộ trình danh mục ([`2026-12-12-admin-catalogue-roadmap.md`](../../plans/2026-12-12-admin-catalogue-roadmap.md) §3 mục 1, phạm vi C) mở lại phần "số câu, dải câu, thứ tự do SQL" của Q19 và Q19b. Thiết kế: [`2026-12-12-admin-exam-catalogue-design.md`](../../plans/2026-12-12-admin-exam-catalogue-design.md) §6.3.

- Trên trang "Template nhóm câu", admin sửa **cả phần thi một lần**: thứ tự, nhãn, số câu, chữ ※, cờ bài đọc, câu chữ/ảnh; thêm và bớt nhóm (`fc_exams_save_section_templates`). Chỉ admin (Q19b giữ nguyên).
- Dải câu suy từ thứ tự và số câu, nên luôn liền nhau, không chồng, không hở; tổng phải bằng `question_count` của phần thi, sai thì không lưu gì.
- Nhóm chưa đề nào dùng: sửa tại chỗ; bỏ khỏi danh sách thì xoá. Nhóm đã có đề dùng: đổi chỗ, nhãn, ※ thì sửa tại chỗ (như Q16); đổi số câu hay cờ thì thành **template mới, tên khác** (Q26), dòng cũ `active = false` để đề đã dùng giữ cấu trúc cũ; bỏ khỏi danh sách thì `active = false`.
- Khung `retired` không sửa template. Khung nháp (phiên bản mới của khung đang dùng) dựng template ở đây trước khi kích hoạt (TPK-BPR-02).

## 10. Suy ra template nhóm TOPIK II Đọc từ đề public (2026-11-23)

Nguồn: đề `topik102-ii-doc` (TOPIK II 제102회 읽기, `published`), chỉ `SELECT`: chữ ※ đầy đủ của 18 nhóm, cờ cấp nhóm, và nội dung câu đầu mỗi nhóm (cách viết, loại lựa chọn). **Giới hạn:** chỉ **một đề** (kỳ 102) nên cấu hình suy ra có thể không đúng với mọi kỳ; **DB không có đề Đọc nào khác** (không có TOPIK I Đọc, đề nháp hay công khai), nên **không suy được template TOPIK I Đọc** từ dữ liệu.

### 10.1 Template 19 nhóm (đề xuất, chờ chủ dự án sửa)

Mọi nhóm giống nhau: có câu dẫn ※ (khoá, điền sẵn); không `<보기>`; không ảnh bài đọc; lựa chọn là **chữ**, **1 cột**, **in nội dung câu** (dữ liệu đề 102); 4 lựa chọn; 2 điểm mỗi câu. Chỉ khác nhau ở các cột dưới đây. **BĐ** = có bước bài đọc dùng chung; **Câu** = nội dung mỗi câu.

| # | Nhóm | Câu | ※ điền sẵn (từ đề 102) | BĐ | Câu | Loại câu hỏi (từ nội dung đề 102) | Ký hiệu cần trong ô soạn |
|---:|---|---:|---|:-:|---|---|---|
| 1 | 1~2 | 2 | `※ [1～2] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.` | | chữ | điền chỗ trống trong câu | chỗ trống ( ) |
| 2 | 3~4 | 2 | `※ [3～4] 밑줄 친 부분과 의미가 가장 비슷한 것을 고르십시오.` | | chữ | tìm nghĩa gần với phần gạch chân | gạch chân |
| 3 | 5~8 | 4 | `※ [5～8] 다음은 무엇에 대한 글인지 고르십시오.` | | **ảnh** | chọn vật/chủ đề theo hình (câu không có chữ) | — |
| 4 | 9~10 | 2 | `※ [9～10] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.` (đổi dải từ `[9～12]`) | | **ảnh** | nội dung giống ảnh/biểu đồ (lựa chọn là câu dài) | — |
| 5 | 11~12 | 2 | `※ [11～12] 다음 글 또는 그래프의 내용과 같은 것을 고르십시오.` (đổi dải từ `[9～12]`) | | chữ | nội dung giống đoạn văn trong câu | — |
| 6 | 13~15 | 3 | `※ [13～15] 다음을 순서에 맞게 배열한 것을 고르십시오.` | | chữ | sắp xếp (가)(나)(다)(라); lựa chọn là chuỗi thứ tự | nhãn (가)(나)… |
| 7 | 16~18 | 3 | `※ [16～18] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.` | | chữ | điền chỗ trống trong đoạn văn | chỗ trống ( ) |
| 8 | 19~20 | 2 | `※ [19～20] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | bài đọc chung: câu 1 điền chỗ trống, câu 2 hỏi nội dung | chỗ trống, gạch chân (bài đọc) |
| 9 | 21~22 | 2 | `※ [21～22] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | như trên | như trên |
| 10 | 23~24 | 2 | `※ [23～24] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | bài đọc có phần gạch chân; câu 1 hỏi tâm trạng "나" | gạch chân (bài đọc) |
| 11 | 25~27 | 3 | `※ [25～27] 다음 신문 기사의 제목을 가장 잘 설명한 것을 고르십시오.` | | chữ | tiêu đề báo; lựa chọn là câu giải thích | — |
| 12 | 28~31 | 4 | `※ [28～31] (   )에 들어갈 말로 가장 알맞은 것을 고르십시오.` | | chữ | **giống 16~18** (lưu dòng riêng) | chỗ trống ( ) |
| 13 | 32~34 | 3 | `※ [32～34] 다음을 읽고 글의 내용과 같은 것을 고르십시오.` | | chữ | **giống 11~12** | — |
| 14 | 35~38 | 4 | `※ [35～38] 다음을 읽고 글의 주제로 가장 알맞은 것을 고르십시오.` | | chữ | **giống 32~34 nhưng hỏi chủ đề, 4 câu** | — |
| 15 | 39~41 | 3 | `※ [39～41] 주어진 문장이 들어갈 곳으로 가장 알맞은 것을 고르십시오.` | | chữ | chèn câu cho sẵn; **lựa chọn chỉ là ㉠㉡㉢㉣** | ký hiệu ㉠~㉣ |
| 16 | 42~43 | 2 | `※ [42～43] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | **giống 23~24** (tâm trạng "그") | gạch chân (bài đọc) |
| 17 | 44~45 | 2 | `※ [44～45] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | bài đọc chung: câu 1 điền chỗ trống | chỗ trống |
| 18 | 46~47 | 2 | `※ [46～47] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | bài đọc chung: câu 1 hỏi thái độ người viết | — |
| 19 | 48~50 | 3 | `※ [48～50] 다음을 읽고 물음에 답하십시오.` | ✓ | chữ | bài đọc chung: câu 1 hỏi mục đích bài viết | — |

**Ghi chú phán đoán:**

- **Tách 9~12 thành 9~10 và 11~12 được dữ liệu ủng hộ:** câu 9–10 là ảnh (lựa chọn là câu dài), câu 11–12 là chữ; ※ chung `[9～12]` của đề 102 được tách bằng cách đổi dải câu (Q25).
- **Cờ cấp nhóm thật sự khác nhau chỉ là hai thứ: bài đọc (7 nhóm: 8, 9, 10, 16, 17, 18, 19) và câu ảnh (2 nhóm: 3, 4).** Mọi cờ còn lại (`<보기>`, ảnh bài đọc, loại lựa chọn, số cột, in nội dung câu) trùng nhau ở 19 nhóm.
- **"Loại câu hỏi" và "ký hiệu cần trong ô soạn" là suy luận từ nội dung đề 102, không phải cột trong DB hiện nay.** Dữ liệu cho thấy đề dùng cú pháp `__gạch chân__`, chỗ trống `(   )`, nhãn `（가）`…, ký hiệu `㉠㉡㉢㉣` (đã có trong thanh công cụ `ExamTextEditor`). Nếu muốn ô soạn chỉ hiện thanh công cụ phù hợp với nhóm thì cần thêm cờ (Q28).
- Nhóm 8 và 9 (19~20, 21~22) hai câu đầu cùng kiểu "điền chỗ trống từ bài đọc" như dữ liệu cho thấy; chưa kiểm chi tiết từng câu thứ hai của mỗi nhóm.

### 10.2 Câu hỏi mở mới

| # | Câu hỏi | Mặc định đề xuất |
|---|---|---|
| Q28 | **ĐÃ TRẢ LỜI (§10.3).** Template có **cờ công cụ soạn** (chỗ trống, gạch chân, nhãn (가)(나), ký hiệu ㉠~㉣) để ô soạn chỉ hiện công cụ cần cho nhóm, hay giữ thanh công cụ đầy đủ như hiện nay? | Giữ thanh công cụ đầy đủ (không thêm cờ) |
| Q29 | **ĐÃ TRẢ LỜI (§10.3).** Nhóm 39~41 (lựa chọn chỉ là ㉠㉡㉢㉣): dữ liệu đề 102 để **1 cột**; có đặt **4 cột** trong template cho đẹp và đúng bản in không? | Theo dữ liệu: 1 cột, chủ dự án đổi nếu muốn |
| Q30 | **ĐÃ TRẢ LỜI (§10.3).** **TOPIK I Đọc** (40 câu) và các đề Đọc khác chưa có dữ liệu public: chủ dự án **đưa cấu trúc nhóm** (hoặc đăng một đề mẫu lên DB) để suy, hay làm sau? | Làm sau, đợt này chỉ TOPIK II Đọc |

### 10.3 Duyệt template TOPIK II Đọc (chủ dự án, 2026-11-23, popup)

- **Duyệt toàn bộ 19 nhóm** của bảng §10.1 làm template TOPIK II Đọc (nhóm, số câu, cờ bài đọc, câu chữ/ảnh, ※ điền sẵn từ đề 102, 9~10 và 11~12 đổi dải từ `[9～12]`). Mọi nhóm: ※ khoá, không `<보기>`, không ảnh bài đọc, lựa chọn chữ, in nội dung câu, 4 lựa chọn, 2 điểm mỗi câu; tổng 50 câu khớp blueprint.
- **Q28:** giữ thanh công cụ soạn đầy đủ, **không thêm cờ công cụ**.
- **Q29:** nhóm **39~41 dùng 4 cột** lựa chọn (khác dữ liệu đề 102, vốn là 1 cột); 18 nhóm còn lại 1 cột.
- **Q30:** TOPIK I Đọc và các đề Đọc khác **làm sau**; đợt này chỉ TOPIK II Đọc.

**Trạng thái:** nội dung template TOPIK II Đọc đã đủ để viết seed SQL. Việc còn lại trước khi viết migration: Q27 (quy tắc "lưu template mới" áp cho sửa nào), Q4 (âm thanh đề nghe, chỉ liên quan đề Nghe), Q5–Q10 (dùng mặc định đề xuất nếu không trả lời). Chưa viết migration.

## 11. TOPIK II Nghe, Q4, Q27 (chủ dự án, 2026-11-23, popup)

- **Template TOPIK II Nghe: duyệt riêng lẻ từng nhóm.** Đã truy vấn đề `topik102-ii-nghe` (20 nhóm, 50 câu, 2 điểm mỗi câu, `single`) và ghi **mỗi nhóm một file** tại `docs/work/specs/topik-ii-listening-groups/` (có `overview.md`), trạng thái **CHỜ DUYỆT**. Chưa seed TOPIK II Nghe cho tới khi duyệt.
- **Cờ lời thoại (transcript):** có ở mọi nhóm Nghe, **không bắt buộc**.
- **Q4 (âm thanh đề Nghe): bước chọn âm thanh là bước cuối của luồng tạo đề.** Nếu chỉ **một tệp** nghe thì tải lên là xong (`single`). Nếu **nhiều tệp** thì thêm một bước **ghép tệp nào ứng với câu/nhóm câu nào** (`per_group`). Nghĩa là `single` hay `per_group` do **số tệp** quyết định, không hỏi người dùng chọn kiểu; luật `fc_exams_assert_audio_mode` giữ nguyên. Chưa rõ: bước âm thanh có bắt buộc trước khi lưu hay bỏ qua được (Q31).
- **Q27:** quy tắc "lưu thành template mới, tên khác" **chỉ áp khi đổi cấu trúc** (cờ, số câu, dải câu); sửa chữ ※ và nhãn sửa tại chỗ.
- **Chữ của câu (nhóm 6~20 Nghe) là nội dung của đề** (đổi theo từng đề), không đưa vào template.

| # | Câu hỏi còn mở | Mặc định đề xuất |
|---|---|---|
| Q31 | Bước âm thanh cuối luồng tạo đề: **bắt buộc** hay **bỏ qua được** (tạo đề nháp trước, tải tệp sau)? Ba lối ra (Huỷ / Tạo đề trống / Tạo đề và tạo nhóm) nằm sau bước này | Bỏ qua được (đề nháp trống vẫn tạo được; xuất bản mới đòi âm thanh) |

## 12. Đã làm ở tầng database (2026-11-23, trên nhánh, chưa áp lên DB thật)

Bảy migration mới (`supabase/migrations/20261123100000..100600`), file định nghĩa hàm trong `supabase/schemas/public/functions/exams/`, test `supabase/tests/sql/exam-templates.test.sql`. `pnpm test:db` xanh toàn bộ; `pnpm lint` và test `src/infrastructure` xanh. **Chưa áp lên project Supabase thật** (việc của chủ dự án; migration tìm blueprint theo mã format, hình thức, kỹ năng nên chạy được trên DB thật có id khác seed).

| Migration | Việc |
|---|---|
| `create_exam_types_table` | Bảng `exam_types`: topik (active), jlpt, toeic, ielts, hsk (chưa active vì chưa có số liệu) |
| `add_exam_format_type_and_level` + `backfill_...` | `exam_formats` thêm `type_id`, `level_code`, `level_name`; bốn format TOPIK được gán kỳ thi và cấp. Cột mới **không đưa vào PowerSync** (sync config chọn cột rõ ràng) nên máy offline không đổi |
| `create_exam_blueprint_groups_table` | Template nhóm: nhãn, câu đầu, số câu, ※ khoá, cờ (`has_example`, `has_passage`, `has_passage_image`, `has_transcript`, `question_content`, `option_kind`, `option_columns` 1/2/4, `prompt_mode`), CHECK và `updated_at` |
| `seed_topik_ii_reading_group_templates` | 19 nhóm đã duyệt; migration tự kiểm dải liền nhau và tổng 50 câu |
| `create_fc_exams_generate_exam_code` | Sinh mã `<format>-<hình thức>-<kỹ năng>-<6 ký tự>`, thử lại khi trùng |
| `alter_fc_exams_create_exam_generated_code` | `p_code` null hoặc rỗng = tự sinh; chữ ký không đổi nên nơi gọi cũ chạy như cũ |
| `create_fc_exams_list_group_templates` | RPC trả danh sách nhóm kèm cờ cho màn đề và luồng soạn |

**Chưa làm:** seed TOPIK II Nghe (chờ duyệt từng nhóm, mục 11); RPC liệt kê kỳ thi/cấp/hình thức cho dropdown và dùng `exam_types` ở `fc_exams_list_frames`; màn quản lý template của admin (kèm "lưu thành template mới" khi đổi cấu trúc, Q26/Q27); gắn nhóm thật với template (`template_group_id`) và các RPC lưu từng câu nháp; toàn bộ giao diện (tạo đề phân tầng, ba lối ra, luồng nhóm theo từng câu trên mobile, preview); Q31, Q5–Q10 dùng mặc định đề xuất. Không đăng ký màn mới trong sổ `inventory/` vì chưa có màn nào được dựng.

## 13. Duyệt 20 nhóm TOPIK II Nghe và seed (2026-11-23)

Chủ dự án yêu cầu in **dữ liệu cấu hình thật** của từng nhóm (không mô tả chung) rồi duyệt: bốn lượt popup (nhóm 1~5, 6~10, 11~15, 16~20) với chú thích từng cờ (`option_kind`, `option_columns`, `prompt_mode`, `has_*`) và chữ ※ đầy đủ. **Kết quả: "Đúng ý" cả 20 nhóm.** Các file `docs/work/specs/topik-ii-listening-groups/` đã chuyển sang **ĐÃ DUYỆT**.

Seed bằng migration `20261123100700_seed_topik_ii_listening_group_templates.sql` (tìm section theo mã format, hình thức, kỹ năng; tự kiểm dải liền nhau và tổng 50 câu). `supabase/tests/sql/exam-templates.test.sql` thêm kiểm tra 20 nhóm (nhãn, dải, 1~3 ảnh 2 cột, năm nhóm đầu `hidden`, mười lăm nhóm sau `shown`, ※ gạch chân 여자/남자, lời thoại bật ở mọi nhóm). `pnpm test:db` xanh toàn bộ.

Còn lại như mục 12 (trừ seed Nghe nay đã xong): RPC dropdown, màn quản lý template, `template_group_id` và RPC lưu từng câu nháp, giao diện, Q31.

## 14. Trả lời các câu hỏi còn lại và phần DB tiếp theo (2026-11-23, popup)

**Quyết định của chủ dự án:**

- **Q31:** bước âm thanh (cuối luồng tạo đề Nghe) **bỏ qua được**: tạo đề nháp trước, tải tệp sau; xuất bản mới đòi âm thanh.
- **Q5:** mã đề **hiển thị ở màn thông tin, chỉ admin sửa**.
- **Q6:** **chưa hỗ trợ Nói và Viết** (không seed template, dropdown kỹ năng chỉ có Nghe và Đọc).
- **Q7:** thi máy tính **giữ tắt** tới khi có số liệu thi máy.
- **Q9 (giáo viên dùng cùng template và luồng như admin):** **ghi lại, làm sau khi phát triển xong màn hình**; chưa làm gì cho giáo viên.
- **Q10:** đề đã tồn tại **giữ nguyên, không di chuyển** (không có liên kết template).
- **Việc làm tiếp:** hàm DB cho dropdown, gắn nhóm với template, lưu câu nháp.

**Đã làm (chưa áp lên DB thật; `pnpm test:db` xanh, lint xanh):** chín migration mới `20261123100800..101600`, các file hàm trong `supabase/schemas/public/functions/exams/`, test `supabase/tests/sql/exam-template-groups.test.sql`.

| Migration | Việc |
|---|---|
| `add_question_group_template_link` | `question_groups.template_group_id` (null = nhóm tự viết) |
| `create_fc_exams_apply_group_templates` | Từ đề mới tạo nhóm cho từng nhóm template (có liên kết) cùng các câu trống theo số câu của template (4 lựa chọn trống, điểm theo khung); chạy hai lần không đổi gì; frame không có template thì không tạo; đề đã có nhóm tự viết thì báo lỗi |
| `create_fc_exams_list_template_frames` | Danh sách cho dropdown: kỳ thi, cấp, hình thức, kỹ năng, số nhóm; chỉ kỳ thi/format đang bật, chỉ Nghe/Đọc, chỉ frame có template (nay chỉ TOPIK II giấy) |
| `alter_fc_exams_save_group_template_lock` | Nhóm từ template giữ nguyên ※, kiểu lựa chọn, số cột, chế độ in chữ câu dù payload gửi khác; không thêm nhóm vào đề đã theo template |
| `alter_fc_exams_delete_group_base_...`, `..._move_group_...` | Nhóm của template không xoá, không đổi chỗ |
| `alter_fc_exams_save_question_base_template_count`, `..._delete_question_base_...` | Nhóm từ template giữ đúng số câu của template: không thêm, không xoá câu |
| `alter_fc_exams_get_authoring_template_group` | Mỗi nhóm trả thêm `template_group_id` để màn đọc cờ |

**Quyết định thiết kế cần chủ dự án biết:** lưu "câu nháp" **dùng lại** cơ chế có sẵn (`fc_exams_save_question` đã nhận câu chưa đủ trường), nên không thêm RPC lưu mới. **Nhóm được sinh sẵn lúc áp template (không tạo khi lưu lần đầu)** vì số thứ tự câu của hệ thống suy ra từ các nhóm đứng trước: nếu nhóm đến sau tạo trước thì số câu lệch. Hệ quả: danh sách nhóm trên màn đề là các nhóm đã sinh; "chọn một nhóm để soạn" mở nhóm đó. Việc gọi `fc_exams_apply_group_templates` ngay sau `fc_exams_create_exam` là việc của giao diện mới (hai lệnh gọi, an toàn khi gọi lại); luồng cũ của app không tự gọi nên **không đổi hành vi**.

**Chưa làm:** màn quản lý template của admin (kèm "lưu thành template mới" khi đổi cấu trúc); kiểm "đủ trường mới sang câu kế" ở server (hiện kiểm ở giao diện qua `questionProblems`); mọi giao diện; xác nhận Q9 cho giáo viên.

## 15. Đã áp lên project Supabase thật (2026-11-23)

Theo yêu cầu của chủ dự án ("áp 16 migration lên project Supabase thật"; thực tế là **18 file** `20261123100000..101600`), đã áp lên project `zrzibcjffwozemjlmdcp` qua truy vấn SQL, **đúng phiên bản của repo** (ghi vào `supabase_migrations.schema_migrations` với `version` và `name` của từng file) để `supabase db push` về sau không áp lại.

**Kiểm trước khi áp:** remote chỉ có các migration baseline đến `20261120104600`; chưa có bảng mới; thân của 7 hàm bị thay (`fc_exams_save_group`, `..._delete_group_base`, `..._move_group`, `..._save_question_base`, `..._delete_question_base`, `..._get_authoring`, `..._create_exam`) **trùng từng byte** với bản trong repo (so md5), nên không đè mất thay đổi nào.

**Áp thành ba giao dịch** (bảng và seed Đọc; hàm sinh mã, tạo đề, liệt kê và seed Nghe; liên kết và các khoá), rồi lô cuối ba hàm. **Kiểm sau khi áp (chỉ đọc):** 18 migration đã ghi; 5 kỳ thi; template Nghe 20 nhóm / 50 câu, Đọc 19 nhóm / 50 câu; 0 nhóm liên kết (chưa đề nào áp template); **10 đề hiện có không bị đổi**; 4 hàm mới có mặt; 7 hàm dùng cột liên kết.

**Chưa kiểm trên DB thật:** gọi `fc_exams_apply_group_templates` và `fc_exams_list_template_frames` (cần phiên người dùng đăng nhập; công cụ SQL không có `auth.uid()`); hai hàm này đã được kiểm bằng `pnpm test:db` trên PostgreSQL cục bộ. Không tạo đề thử trên DB thật để tránh để lại dữ liệu rác.

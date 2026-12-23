# Màn Luyện thi: một khối tối chứa việc chính — thiết kế

Ngày: 2026-12-23. Chủ dự án duyệt cùng ngày ("Được, triển khai đi"). Kế hoạch: [`2026-12-23-exam-hub-stage-plan.md`](2026-12-23-exam-hub-stage-plan.md). Bản vẽ đã duyệt: màn S23 trong [`docs/process/ui-exemplars/client/`](../process/ui-exemplars/client/README.md) (`screens/S23.html`, `screens/S23-dark.html`, `shots/S23-*`).

## Tóm tắt

Màn Luyện thi chỉ còn một khối tối, và khối đó chứa việc chính: làm tiếp bài dở, hoặc làm đề mới nhất khi không có bài dở. TOPIK I và TOPIK II là hai thẻ màu nhạt, mỗi thẻ có một tờ giấy nằm trọn bên trong. Phần còn lại phẳng trên nền trắng.

Đây là hướng 1 với thẻ kiểu A, chốt ngày 2026-12-23. Bản này đã sửa theo góp ý cùng ngày: mọi hình nằm trọn trong khung và cách đều trên dưới.

Những chỗ khác với hình đã chốt lúc chọn hướng, đã duyệt cùng tài liệu:

| Chỗ | Hình đã chốt | Bản này | Lý do |
|---|---|---|---|
| Khi không có bài dở | Chưa vẽ | Mời làm đề mới nhất chưa làm | Khối tối luôn có một việc chính |
| Chế độ tối | Chưa vẽ | Giấy trên hai thẻ là giấy tối | Giấy trắng tạo ra ba điểm nhấn |
| Tờ đề trong khối tối | Khổ ngang, có một câu hỏi tiếng Hàn | Nhãn phần thi và các dòng xám | Khổ dọc để cách đều trên dưới; luật của repo: không bịa câu hỏi |
| Đặt mục tiêu | Nút ở đầu trang | Một hàng ngay trên danh sách đề | Cùng chỗ với Độ sẵn sàng sau khi đặt |
| Lịch sử thi | Nút ở đầu trang | Hàng cuối trang | Chỉ có một lối vào (quyết định 2026-12-12) |
| Chữ và số | Số mẫu, nhãn “Mới” và “Lớp 2A giao”, tiêu đề “Chọn kỳ thi” | Chữ và số app đang có, tiêu đề “Chọn loại đề” | Màn không đọc các thông tin kia |
| Giấy trên hai thẻ | Nhô khỏi mép trên, có số kỳ thi, cục tẩy hồng | Nằm trọn trong thẻ, không có số, cục tẩy tím | Nhô ra làm màn nặng; số kỳ là dữ liệu; app không dùng màu hồng |

## Vì sao đổi

Màn hiện tại kéo mắt vào một dải tối chỉ có câu mô tả, còn việc chính phải cuộn mới thấy. Với một bài đang làm dở, nút “Làm tiếp” nằm ở 1.415 px trên điện thoại 360 px và 1.012 px trên máy tính 1440 px.

Mục tiêu:

- Nút của việc chính nằm trong màn đầu, trên cả điện thoại và máy tính.
- Mắt đi theo một thứ tự: khối tối trước, hai thẻ TOPIK sau, phần còn lại phẳng.
- Giữ nét nhận diện đã chọn cho trang Học ngày 2026-12-12: nền chàm, quầng sáng, vật thể giấy.

Không làm trong đợt này:

- Không đổi dữ liệu, API, luật hết giờ hay thứ tự bài đang dở.
- Không sửa 45 màn khác đang có dải tối. Màn này duyệt trên máy thật xong mới nhân rộng.

## Bố cục

Điện thoại đọc từ trên xuống: khối tối, hai thẻ loại đề, lối tắt, mục tiêu, rồi các danh sách phẳng. Máy tính đưa lối tắt lên cạnh khối tối, phần còn lại giữ thứ tự đó. Nền trang là `bg-background` (trắng), thay cho nền tím nhạt hiện nay.

| Thứ tự | Khối | Dưới 768 px | 768 đến 1023 px | Từ 1024 px |
|---|---|---|---|---|
| 1 | Khối tối | Khối bo góc, cách mép 16 px | Hết chiều rộng nội dung | Bên trái, phần rộng còn lại |
| 2 | Chọn loại đề | Xếp chồng, chữ bên trái, hình nằm trọn bên phải | 2 cột, chữ bên trái, hình nằm trọn bên phải | Như bên trái, tên loại đề to hơn |
| 3 | Sáu lối tắt | Lưới 3 × 2: hình và tên ngắn | Một hàng 6 ô | Cột 320 px bên phải khối tối (352 px từ 1280), thêm một dòng mô tả |
| 4 | Bài ôn từ giáo viên | Chỉ hiện khi có bài | Như bên trái | Như bên trái |
| 5 | Mục tiêu | Chưa đặt: lời mời và nút viền. Đã đặt: Độ sẵn sàng | Như bên trái | Như bên trái, nút nằm bên phải |
| 6 | Đề thi mới nhất, Đề luyện tập | Xếp dọc | 2 cột | 2 cột, bộ lọc cùng dòng tiêu đề khi đủ chỗ |
| 7 | Lịch sử thi | Hàng cuối trang | Như bên trái | Như bên trái |

Từ khối 3 trở xuống không còn thẻ nổi, các hàng chỉ cách nhau bằng đường kẻ mảnh. Nội dung giữ nguyên: dòng gợi ý và bộ lọc của danh sách, phần “2 dạng bài giúp tăng điểm nhanh nhất” của Độ sẵn sàng, và đúng một lối vào Lịch sử thi ở cuối trang. Riêng câu mô tả dưới tiêu đề trang bỏ đi.

Thứ tự trong HTML theo bản máy tính (khối tối, lối tắt, loại đề), vì phím Tab dùng chủ yếu ở đó. Dưới 1024 px, CSS grid đổi chỗ hai khối sau để thẻ loại đề lên trước.

## Khối tối

Khối tối luôn chứa đúng một việc và một nút tím. Không có việc để mời thì không vẽ khối này.

| Trạng thái | Nội dung | Nút chính |
|---|---|---|
| Có bài đang dở | Nhãn “Đang làm dở”, tên đề, phạm vi, thời gian còn lại (hoặc “Không giới hạn giờ”), số câu đã trả lời, thanh tiến độ | “Làm tiếp”, mở lại bài đó |
| Không có bài dở | Nhãn “Đề mới nhất”, tên đề, “Bạn chưa làm đề này” (hoặc số lượt và điểm cao nhất), số câu, số phút | “Làm đề này”, mở trang của đề, nơi chọn chế độ trước khi bắt đầu (TPK-CLI-50) |
| Đang tải | Khung chờ nằm trong cùng khối tối, cùng chiều cao | Không có |
| Lỗi đọc dữ liệu | Không vẽ khối tối, dùng hộp lỗi hiện có | “Thử lại” |
| Chưa có đề nào | Không vẽ khối tối, dùng trạng thái rỗng hiện có | Không có |
| Mất mạng | Như khi có mạng, vì đề và bài làm nằm trên máy. Bài ôn từ giáo viên tạm ẩn | Như khi có mạng |

Luật chọn nội dung:

- Nhiều bài dở: lấy bài bắt đầu gần nhất, đúng luật TPK-CLI-02 và thứ tự hiện có. Các bài còn lại gom vào liên kết “N bài dở khác”, mở `/exams/open`.
- Không có bài dở: lấy đề thi mới nhất chưa làm, trong loại đề dùng gần nhất. Loại đó làm hết rồi thì lấy đề mới nhất của nó. Không có đề thi nào thì chọn trong đề luyện tập theo cùng cách.
- Trang Học cũng mời đề chưa làm trước, nhưng chỉ xét 4 đề mới nhất. Khi 4 đề đó đã làm hết, hai nơi có thể mời hai đề khác nhau.
- Mọi số lấy từ dữ liệu màn đang đọc sẵn. Không thêm truy vấn.

Hình thức:

- Tờ đề nằm trọn trong khối. Các lớp giấy xoè quanh cùng một tâm, nên khoảng hở trên và dưới bằng nhau: 42 px trên máy tính; 44 px trên điện thoại, tính tới thanh tiến độ. Mép phải cách khối bằng lề của chữ: 40 và 20 px.
- Tờ đề dùng `ExamPaper` với cỡ mới `stage`, khổ dọc: 92 × 124 px trên điện thoại, 164 × 208 px khi khối hẹp hơn 688 px, 236 × 296 px khi rộng hơn. Trên tờ chỉ có nhãn phần thi và các dòng xám; bản điện thoại thay nhãn bằng một vạch xanh.
- Nền dùng `bg-stage bg-stage-exam` có sẵn, thêm nét chữ MX màu trắng độ đậm 5%. Bóng dưới khối dùng `shadow-paper-lift`, đủ nhẹ để không lan xuống tiêu đề bên dưới.
- Nhãn trạng thái là viên nhỏ cùng kiểu với trang Học.
- Trên điện thoại, khối cách mép 16 px thay vì tràn mép như trang Học, vì tên màn nằm trên nền trắng phía trên nó.
- Tên đề tối đa 2 dòng. Nhãn đọc của nút luôn có tên đầy đủ.
- Số lớn dùng `type-score`: 56 px trên điện thoại, 80 px trên máy tính. Trình đọc màn hình bỏ qua số này, vì thanh tiến độ đã đọc “đã trả lời 23 trên 70”.
- Cỡ chữ Rất lớn: ẩn tờ đề.

## Hai thẻ TOPIK

Mỗi loại đề là một thẻ màu nhạt có một tờ giấy, và cả thẻ là một liên kết tới danh sách đề của loại đó. Loại dùng gần nhất vẫn đứng đầu (TPK-CLI-65), nên hai thẻ có thể đổi chỗ.

| Hình | Nền | Dùng cho |
|---|---|---|
| Phiếu trả lời tô ô tròn | `pillar-exam` (xanh nhạt) | Mặc định, kể cả loại đề thêm sau này |
| Giấy viết kẻ ô | `accent` (tím nhạt) | Loại đề có mã `topik-ii` |

- Giấy nằm trọn trong thẻ, không nhô ra và không bị cắt. Mọi thẻ xếp chữ bên trái, giấy bên phải, khoảng hở trên và dưới bằng nhau; mép phải cách thẻ bằng lề của chữ (32 px trên máy tính, 16 px trên điện thoại).
- Mỗi thẻ chỉ có một tờ, cao 120 px trên máy tính và 72 px trên điện thoại. Tờ giấy vẽ nét mảnh bằng một màu mực của thẻ, có góc gập, không dải đậm và không bóng.
- Trên thẻ có tên, cấp và các phần thi, đúng luật TPK-CLI-02. Từ 768 px có thêm số đề đang mở và chữ “Xem đề”.
- Phần thi viết thành chữ (Nghe, Đọc), không dùng chip như hiện nay.
- Chỉ có một loại đề: thẻ rộng hết hàng. Có ba loại: từ 768 px thẻ thứ ba chiếm cả hàng dưới.
- Tên dài xuống 2 dòng thì cả hai thẻ cùng cao thêm, hình không đè lên chữ.
- Khi rê chuột, thẻ nhấc nhẹ như hiện nay. Màn không có chuyển động mới nào khác.
- Cỡ chữ Rất lớn: dưới 1024 px, thẻ xếp thành một cột.
- Chữ Hàn và ô tô kín trên giấy là hình vẽ cố định, không phải dữ liệu. Trình đọc màn hình bỏ qua.

## Chế độ tối

Chế độ tối không cần màu mới. Khối tối và tờ đề trong đó giữ nguyên, nền trang và hai thẻ đổi theo token có sẵn. Riêng giấy trên hai thẻ chuyển sang giấy tối: nền `card`, ô tô kín dùng `pillar-exam-foreground`, kẻ ô dùng `accent-foreground`.

Giấy trắng ở hai thẻ sẽ tạo ra ba điểm nhấn ngang nhau: đo trên ảnh làm mờ, chúng mạnh bằng 83 đến 94% tờ đề chính, dù đã vẽ nhỏ lại. Giấy tối còn tối đa 31%. Đây là ngoại lệ với luật “vật thể giữ giấy sáng ở chế độ tối” trong `DESIGN.md`.

| Chữ trên nền | Sáng | Tối |
|---|---|---|
| Chữ phụ trên thẻ xanh | 5,4 : 1 | 6,5 : 1 |
| Chữ phụ trên thẻ tím | 5,4 : 1 | 7,3 : 1 |
| “Xem đề” trên thẻ xanh | 5,3 : 1 | 5,0 : 1 |
| “Xem đề” trên thẻ tím | 5,3 : 1 | 5,6 : 1 |
| Chữ phụ trên khối tối, chỗ sáng nhất | 5,9 : 1 | 5,9 : 1 |

Mức tối thiểu là 4,5 : 1. “Xem đề” phải dùng `accent-foreground`: màu `link` trên thẻ xanh ở chế độ tối chỉ đạt 4,0 : 1.

## Các cách đã cân nhắc

Bản này ghép hướng 1, thẻ kiểu A và cách dựng riêng trong khu thi. Hướng và kiểu thẻ do chủ dự án chọn ngày 2026-12-23. Cách dựng được duyệt cùng tài liệu.

| Điểm nhấn của màn | Được | Mất | Kết quả |
|---|---|---|---|
| 1. Khối tối chứa việc chính | Một điểm nhấn, có nút chính bên trong; giữ nét của trang Học | Màn này không dùng khuôn dải tối M31 nữa | Chọn |
| 2. Khối tím thương hiệu | Nhận diện mạnh nhất | Nút chính phải đổi sang trắng, khác mọi màn còn lại | Không |
| 3. Nền sáng, số lớn | Nhẹ mắt nhất | Vùng nổi nhất chỉ gom 29% độ nổi của màn, hướng 1 là 80% | Không |

Với thẻ loại đề, số đo là độ mạnh của thẻ so với khối tối khi làm mờ ảnh. Càng gần 100% thì thẻ càng tranh chỗ với việc chính.

| Kiểu thẻ | Độ mạnh | Kết quả |
|---|---|---|
| A, giấy nhô khỏi mép trên | 28 đến 42% | Chọn, rồi bỏ phần nhô vì làm màn nặng |
| A, giấy nằm trọn trong thẻ | 25 đến 37% | Bản này |
| B. Khối màu, số lớn | 74 đến 75% | Không |
| C. Cuốn đề | 60 đến 76% | Không |
| Thẻ xanh nhạt có cấp trong ô tròn | 32 đến 38% | Chủ dự án đã bỏ |

Về code, có ba cách dựng:

| Cách dựng trong code | Được | Mất | Kết quả |
|---|---|---|---|
| Khối tối và thẻ mới nằm trong `features/exams` | Chỉ đụng một màn, quay lại bằng một PR | Khi màn thứ hai dùng thì phải chuyển sang `shared/ui` | Chọn |
| Thêm kiểu mới vào `StagePageShell` | Màn sau dùng được ngay | 46 màn đang có dải tối phải kiểm lại | Không |
| Hai bản riêng cho điện thoại và máy tính | Dễ khớp từng hình | Mỗi lần đổi phải sửa hai chỗ và test gấp đôi | Không |

Cách được chọn theo đúng luật của `DESIGN.md`: không tạo component chung cho màn đầu tiên.

## Sửa ở đâu trong code

Sửa tài liệu trước, code sau, tất cả trong một PR. Đường dẫn không ghi gốc thì tính từ `apps/web/src/features/exams/`.

| Thứ tự | File | Thay đổi |
|---|---|---|
| 1 | `docs/product/features/topik-exam-client.md` | Ghi luật mới: không có bài dở thì mời đề mới nhất chưa làm. Hành động chính của trang gốc đổi theo |
| 2 | `docs/screens/screens.yaml`, `actions.yaml`, `screen-states.yaml` | “Resume attempt” lên chính, “Open format” xuống phụ, thêm hành động mở đề được mời. Viết lại LOADED, FORMATS, IN-PROGRESS và thêm trạng thái không có bài dở. Sinh lại sổ màn |
| 3 | `DESIGN.md` | Bỏ `/exams` khỏi khuôn M31 và ghi khuôn mới. Ghi hai ngoại lệ: giấy tối trên thẻ ở chế độ tối, ba vật thể trong một khung nhìn. File vẫn dưới 120 dòng |
| 4 | `screens/exam-hub-model.ts` | Hàm thuần chọn nội dung khối tối từ bài dở và danh sách đề, có test |
| 5 | `screens/exam-hub-screen.tsx` | Truyền kết quả xuống view |
| 6 | `ui/exam-hub-view.tsx` | Bố cục mới, không dùng `StagePageShell`. Giữ `data-launch-state` và hộp lỗi, hộp rỗng |
| 7 | `ui/exam-hub-stage.tsx` (mới) | Khối tối và khung chờ của nó. Thêm cỡ `stage` vào `ExamPaper` ở `shared/ui`, các cỡ cũ giữ nguyên, kèm mẫu ở `/dev`. Khối mang `data-part="band"` |
| 8 | `ui/exam-format-card.tsx`, `ui/exam-format-sheets.tsx` (mới) | Thẻ loại đề và hai tờ giấy. Thêm phiếu trả lời vào `OBJECT_PILLARS` của `scripts/check-ui.mjs` |
| 9 | `ui/exam-hub-quick-cards.tsx` | Sáu lối tắt dạng lưới, hàng và cột |
| 10 | `ui/exam-readiness-card.tsx` | Bỏ mặt thẻ nổi, giữ nội dung |
| 11 | `apps/web/src/l10n/messages/exams.ts`, `scripts/quantity-catalogue.mjs` | Chữ mới và chữ rút gọn, đủ Việt, Anh, Hàn |
| 12 | `ui/exam-hub-view.test.tsx`, `apps/web/e2e/exams.spec.ts`, `apps/web/e2e/visual-exams.spec.ts` | Viết lại 5 test đang khoá giao diện cũ, thêm test cho từng trạng thái của khối tối |

Link chính trong khối tối mang `data-primary-action`. Thiếu nó, bộ kiểm tra không nhận ra link dạng nút và luôn đếm được 0 nút chính.

Chữ đổi trên màn, trang đích giữ tên đầy đủ:

| Chỗ | Đang dùng | Đổi thành |
|---|---|---|
| Lối tắt 2 | Sổ câu sai SRS | Câu sai |
| Lối tắt 3 | Đấu trường thi | Đấu trường |
| Lối tắt 5 | Phòng luyện viết TOPIK II | Luyện viết |
| Lối tắt 6 | Phòng luyện nghe sâu | Luyện nghe |
| Lời mời đặt mục tiêu | Đặt mục tiêu & ngày thi để theo dõi độ sẵn sàng | Đặt mục tiêu và ngày thi |
| Khối tối | Chưa có | Đề mới nhất; Làm đề này; trên 70 câu; 1 bài dở khác |

Dòng mô tả của sáu lối tắt và của lời mời cũng rút còn một câu ngắn, như trong bản vẽ. Tên file mới, cách chia component bên trong và khoảng cách lẻ do người viết code tự chọn theo thang 4 px.

## Kiểm chứng và cách quay lại

Xong khi mọi dòng dưới đây đạt trên bản build thật.

| Kiểm tra | Mức đạt |
|---|---|
| Nút chính | Nằm trọn trong màn đầu ở 360 × 640, 390 × 640, và ở 768, 1024, 1280, 1440 × 900 |
| Điểm nhấn | Làm mờ ảnh màn đầu: vùng mạnh nhất nằm trong khối tối, hai thẻ loại đề dưới 50% (bản vẽ này: 25 đến 37%) |
| Bố cục | 16 tình huống × 6 bề rộng: không tràn ngang, chữ không đè hình, không hình nào ra ngoài khung, khoảng hở trên và dưới của hình lệch tối đa 4 px |
| Điện thoại | Tối đa 4 cỡ chữ, vùng chạm từ 44 px, khối tối cách thanh tab từ 48 px ở 360 × 640 |
| Tương phản | Chữ từ 4,5 : 1, cả sáng và tối |
| Khớp hình | Thay hình đích bằng bản vẽ đã duyệt rồi so cùng pixel (case `s23`) |
| Lệnh | `pnpm verify:screen --route /exams`, `pnpm verify:site --route /exams --final yes`, `pnpm gate` |

16 tình huống gồm: có và không có bài dở, tên đề dài, số câu ba chữ số, một và ba loại đề, cỡ chữ Lớn và Rất lớn, tiếng Anh, tiếng Hàn. Bản dựng thử bằng HTML đã đạt cả 96 lượt. Bản đó chỉ là khung rút gọn của phần đầu màn, chưa phải code của app, nên phải chạy lại trên bản build. Chưa có gì được thử trên điện thoại thật.

## Chỗ dựng khác bản duyệt

Ghi lại sau khi dựng trên code thật. Trừ hai thẻ loại đề trên điện thoại, không chỗ nào đổi bố cục, màu hay việc của khối tối.

| Chỗ | Bản duyệt | Đã dựng | Lý do |
|---|---|---|---|
| Hai thẻ loại đề, điện thoại | 2 cột, chữ ở trên, giấy ở góc dưới bên phải | Xếp chồng, chữ bên trái, giấy bên phải | Chủ dự án đề nghị cùng ngày, sau khi xem bản build: hai cột bị chật. Thẻ cao 104 px, cả phần vẫn cao 220 px như bản hai cột |
| Giấy trên hai thẻ | Giấy trắng có dải đậm, 48 ô tròn, bút chì vàng; cả hình cao 160 và 104 px | Nét mảnh một màu, 4 hàng ô tròn hoặc lưới 3 × 3; cả hình cao 120 và 72 px | Chủ dự án cùng ngày: hình cao và trông nặng. Đã thử thêm ô chữ 가, 글 và giấy mảng màu; nét mảnh vẫn là tờ đề và cùng nét với biểu tượng của lối tắt |
| Tên loại đề | “TOPIK I” | Phần trong ngoặc của tên chuyển xuống dòng cấp: “Cấp 1–2 (PBT)” | Tên thật trong dữ liệu là “TOPIK I (PBT)”, để nguyên thì gãy dòng trên điện thoại |
| Khối tối và thanh trên, điện thoại | Cách 4 px | Cách 16 px | Thanh trên của app có đường kẻ, 4 px nhìn dính |
| Tờ đề trong khối tối | Giấy trắng | Giấy tím rất nhạt như trang Học, nét kẻ đậm hơn | Hai màn cùng một loại giấy |
| Hàng trong hai danh sách | Không có chip, bản đang dùng thì có | Bỏ chip Nghe, Đọc; hàng xếp ngang khi rộng từ 448 px | Theo bản vẽ; bộ lọc phía trên vẫn lọc theo phần thi |
| “Đổi mục tiêu” | Nút viền trên máy tính, liên kết trên điện thoại | Liên kết ở mọi bề rộng | Một phần tử cho cả hai khung |
| Cỡ chữ Lớn | Chưa vẽ | “N bài dở khác” xuống dưới nút khi hẹp | Liên kết không gãy dòng |
| Cỡ chữ Rất lớn | Ẩn tờ đề, thẻ một cột | Thêm: lối tắt 2 cột trên điện thoại và 3 cột trên máy tính bảng, hai danh sách xếp dọc trên máy tính bảng | Như trên |
| Khối tối cách thanh tab 48 px | Mọi tình huống | Cỡ chữ thường; cỡ Lớn ở 360 × 640 còn 27 px | Luật của repo chỉ áp cho cỡ chữ thường |

Quay lại bằng cách revert một PR. Đợt này không có migration, không đổi dữ liệu hay API.

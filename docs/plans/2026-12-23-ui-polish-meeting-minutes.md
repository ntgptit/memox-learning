# Biên bản: polish UI MemoX, phiên làm việc 2026-12-23

Người tham gia: chủ dự án và Claude (agent). Hình thức: một cuộc trò chuyện kéo dài cả ngày, vừa bàn vừa làm trên repo `ntgptit/memox-learning`.

Nguồn của biên bản: lời của chủ dự án được chép nguyên văn từ cuộc trò chuyện. Phần bàn bạc ở mục 2.1 đến 2.9 và 2.13, 2.14 được đọc lại trực tiếp từ cuộc trò chuyện. Mục 2.10 đến 2.12 và 2.15 đến 2.17 viết theo ghi chép của phiên, hai bản thiết kế trong `docs/plans/`, sổ lỗi và nội dung PR #26, #28. Chỗ nào biên bản và git khác nhau thì git đúng.

## 1. Kết quả cuối phiên

| Việc | Trạng thái |
|---|---|
| Màn Luyện thi `/exams` dựng lại theo công thức "một khối tối chứa việc chính" | PR #26 đã merge vào `main` (commit `973bc3b`), Vercel báo `READY` |
| Màn Bộ thẻ `/decks` dựng lại theo cùng công thức (hướng C) | PR #28 đang mở trên nhánh `claude/decks-hub-stage`, chờ chủ dự án đồng ý merge |
| Cách triển khai các màn còn lại | Đã thống nhất: làm theo từng họ màn, mỗi họ một vòng (mục 4) |
| Hub tiếp theo (`/stories`, rồi `/classes`) | Chưa bắt đầu |

Chủ dự án chưa trả lời ba câu hỏi: có merge PR #28 không; có chấp nhận Nhập thẻ và Chọn bộ thẻ cần hai lần bấm trên điện thoại không; có giữ khối tối ở đúng sáu màn như đề xuất ở mục 2.8 không.

## 2. Diễn biến theo chủ đề

### 2.1 Chia giai đoạn cho việc polish

Chủ dự án: "Nếu mục tiêu là polish UI react vite shadcn của dự án thì chia làm mấy giai đoạn. hiện dự án đã khá lớn, số màn hình + state đã hơn 400 màn hình."

Claude đề xuất năm giai đoạn, sửa phần dùng chung trước, từng màn sau:

1. Kiểm kê: liệt kê route và state, gom theo kiểu layout, chụp hiện trạng bằng script.
2. Pilot để chốt chuẩn: polish 5 đến 8 màn đại diện rồi viết thành quy tắc.
3. Sửa token và component dùng chung, bật lint chặn hardcode.
4. Quét từng nhóm layout, mỗi PR 10 đến 20 màn, không đụng logic.
5. Khoá lại: rà nhất quán, accessibility, so ảnh trong CI.

Kế hoạch này sau đó được sửa hai lần: ở mục 2.6 (pilot trọn một template thay vì các màn rải rác) và ở mục 2.14 (làm theo họ màn).

### 2.2 Không tự giả định dự án

Claude mở đầu bằng việc tra ghi nhớ về một dự án khác. Chủ dự án ngắt: "Tao có bảo mày làm StudyBloom đâu?"

Kết luận: Claude tự suy ra và chưa đụng gì vào dự án đó. Từ đó chỉ làm trên dự án chủ dự án nêu tên.

### 2.3 Không có gu thẩm mỹ và thiếu từ khoá

Chủ dự án: "Chiến lược thì là thế, nhưng triển khai thì không dễ chút nào? Chỉnh thế nào là cân bằng, thế nào là đủ thẩm mĩ, thế nào là cân bằng giữa thâm mĩ và hiện đại thì tao lại không có thẩm mĩ làm điều đó, cũng như không đủ keyword để tìm hiểu do là một dev backend"

Claude trả lời rằng phần lớn cảm giác "cân" và "đẹp" quy được thành quy tắc đo được, phần còn lại chọn bằng so sánh:

- Cân bằng: nheo mắt nhìn ảnh chụp, thứ nổi nhất phải là việc quan trọng nhất. Từ khoá: `squint test`, `visual hierarchy`, `visual weight`, `proximity`, `spacing scale`.
- Đủ thẩm mỹ: ít chi tiết gây rối và trông quen như app cùng loại. Từ khoá: `visual complexity`, `prototypicality`, `color restraint`.
- Đẹp mà vẫn hiện đại: giữ bố cục quen, chỉ làm mới một hai điểm. Từ khoá: `MAYA principle`.

Cách làm khi không có gu: đo một sản phẩm tham chiếu để lấy chuẩn; mỗi màn pilot cho agent làm ba phương án cùng nội dung đặt cạnh nhau, chủ dự án chỉ chọn cái hơn; phần đo được giao cho script. Sách nên đọc nếu chỉ đọc một cuốn: Refactoring UI. Kèm theo là một ví dụ bấm được với năm quy tắc: visual hierarchy, spacing scale, alignment, color restraint, consistency.

### 2.4 Primitive ổn, ghép lại thì rối

Chủ dự án: "Khi Polish primitive component thì Ok. Agent làm rất tốt, đưa ra thành checklist thì có thể làm được và nhanh. nhưng khi ghép lại với nhau thành feature component, các feature component ghép lại thành màn hình, thì lại là vấn đề."

Claude: checklist primitive chấm từng món riêng lẻ, còn lỗi khi ghép nằm ở quan hệ giữa các món. Năm quy tắc ở tầng ghép: `focal point` (khối quan trọng nhất lên đầu và to nhất), `emphasis budget` (cả màn một nút đặc), `flat containers` (không khung lồng khung), `spacing levels` (trong khối 4 đến 8 px, giữa các khối 24 px), `less noise` (bỏ thông tin lặp và icon không mang nghĩa).

### 2.5 Adapt giữa desktop và mobile

Chủ dự án: "Vấn đề của tao là còn về adapt giữa desktop và mobile nữa"

Claude: hai vấn đề chung một gốc, không tầng nào giữ quyền quyết định cho cả màn. Đề xuất lúc đó:

- Thêm tầng page template giữ thứ tự khối, nút chính, khoảng cách và cách đổi giữa hai cỡ màn.
- Feature component chỉ chứa nội dung, co giãn theo khung chứa nó (`container queries`).
- Desktop không phải mobile kéo rộng: mượn ba bố cục chuẩn (`canonical layouts`: list-detail, supporting pane, feed).
- Checklist mức màn chấm trên ảnh chụp cả màn ở một cỡ mobile và một cỡ desktop.

Lời khuyên "thêm page template" bị rút lại ở mục 2.7 sau khi đọc code: repo đã có sẵn.

### 2.6 Tổng kết vấn đề và giải pháp

Chủ dự án: "Hãy tổng kết lại các vấn đề trong đoạn chat này rồi đề xuất lại các solution tương ứng phù hợp"

Năm vấn đề, hai gốc: chưa có chuẩn thẩm mỹ được viết ra (vấn đề 2, 3) và chưa có tầng nào quyết định cho cả màn (vấn đề 4, 5). Quy mô (vấn đề 1) chỉ nhân hai lỗi đó lên.

| # | Vấn đề | Giải pháp đề xuất |
|---|---|---|
| 1 | Hơn 400 màn và state | Gom theo kiểu layout, sửa token và template trước |
| 2 | Không có gu | Mượn chuẩn: đo sản phẩm tham chiếu, ba phương án, chọn cái hơn |
| 3 | Thiếu từ khoá | Bộ từ khoá ngắn trong file quy tắc, mỗi từ một tiêu chí kiểm được |
| 4 | Ghép lại thì rối | Tầng cả màn giữ thứ tự khối, nút chính, khoảng cách |
| 5 | Desktop và mobile không khớp | Mỗi template chốt sẵn hai bố cục |

Thay đổi so với mục 2.1: pilot trọn một template thay vì 5 đến 8 màn rải rác, vì chỗ khó nằm ở khâu ghép.

### 2.7 Đo trên code thật

Chủ dự án: "Đây là trạng thái hiện tại của code https://github.com/ntgptit/memox-learning"

Claude chạy app và đo 72 màn người học, chỉ đọc, không sửa. Kết luận: repo không thiếu template hay thiếu gu, mà code đã trôi khỏi bộ mẫu chủ dự án duyệt ngày 09/12 (`docs/process/ui-exemplars/client`, có bố cục hai cỡ cho 60 màn).

Claude rút lại hai lời khuyên trước: page template đã có (`StagePageShell`, `AdminPageShell`), và không màn nào có quá một nút đặc trong khung nhìn đầu.

Năm chỗ hỏng thật:

1. Một công thức cho mọi màn: 46/72 màn có dải tối ở đầu trang; ở 23 màn dải này chỉ có chữ nhưng lại nổi nhất màn.
2. Luật mâu thuẫn: `DESIGN.md` vừa bảo dựng theo bộ mẫu, vừa bắt dùng dải tối mà không ảnh mẫu nào có.
3. Template chỉ giữ khung, không giữ thứ tự khối: ở `/exams` trên điện thoại nút "Làm tiếp" nằm ở 1.415 px.
4. Component tự co giãn theo màn hình: 2.326 class kiểu `md:`, `lg:` trong code feature, chỉ 14 chỗ dùng container query.
5. Máy đo có điểm mù: script tìm nút chính theo `data-variant` nhưng `Button` không ghi thuộc tính này; `/notifications` vỡ chữ từ 768 px mà script vẫn báo sạch (Claude thử sửa một dòng trên bản sao thì hết lỗi).

Ba hướng xử lý được đưa ra: A (chỉ giữ dải tối ở `/study`, các màn khác quay về bộ mẫu; Claude khuyên), B (chỉ bỏ dải tối ở 23 màn toàn chữ), C (giữ giao diện, chỉ sửa thứ tự khối và lỗi). Các số đo bằng dữ liệu giả ở chế độ sáng, chưa đánh giá khu quản trị.

### 2.8 Giữ thương hiệu nhưng phải có điểm nhấn

Chủ dự án không chọn A, B hay C mà giải thích: "Trước đây, add dải tối và để các card nổi lên là vì tao muốn tạo branch cho app, và để app nhìn trông hiện đại, bắt mắt, cách thiết kế mới đúng là clean hơn, nhưng nhìn bị phẳng, không có điểm nhấn"

Claude nhận phương án A chưa đạt. Hai mong muốn không chống nhau: dải tối và thẻ nổi mất tác dụng vì nằm khắp nơi (46 màn có dải tối mà chỉ 11 dải chứa nút chính), còn bản sạch thì không có gì kéo mắt. Hướng mới: nền sạch, mỗi màn đúng một điểm nhấn mang nét thương hiệu, và điểm nhấn đó ôm việc chính.

Ba hướng cho `/exams`, vẽ cả điện thoại và máy tính trên bảng thiết kế "MemoX, ba hướng điểm nhấn" (https://claude.ai/artifact/1b7b6CWDGkNbuy8UUm8wJc):

| Hướng | Được | Mất |
|---|---|---|
| 1. Khối tối | Giữ chất hiện đại của trang Học, dùng lại nền tối và tờ đề | Màu tím thương hiệu chỉ còn ở nút và quầng sáng |
| 2. Khối tím | Dễ nhận ra MemoX nhất | Nút chính phải đổi sang trắng, màu mạnh dễ gắt |
| 3. Khối sáng, số lớn | Sạch nhất | Điểm nhấn yếu nhất |

Cả ba đưa nút "Làm tiếp" từ khoảng 1.400 px lên trong 400 px đầu trên điện thoại. Claude khuyên hướng 1.

Đề xuất đi kèm, chủ dự án chưa trả lời: chỉ giữ khối tối ở sáu màn (Học, Hôm nay, Luyện thi, Truyện và hai trang kết quả); các màn còn lại lấy một con số hoặc một hình thật lớn làm điểm nhấn.

### 2.9 Chọn hướng 1 và kiểu thẻ TOPIK

Chủ dự án, kèm ảnh khung máy tính của hướng 1: "Hướng này thì OK nhưng phần option topik I, II đang chưa nổi bật lắm thì phải"

Quyết định: chốt hướng 1. Claude đổi hai thẻ sang nền xanh có cấp độ vẽ trong ô tròn, đưa thẻ lên ngay dưới khối tối trên điện thoại, và sửa lỗi rớt chữ trên tờ đề.

Chủ dự án: "Chưa ổn, làm lại style khác"

Claude làm ba kiểu khác hẳn nhau thay vì sửa tiếp từng chút:

| Kiểu | Mô tả | Độ mạnh so với khối tối khi làm mờ ảnh |
|---|---|---|
| A. Tờ giấy nhô khỏi thẻ | Nền màu nhạt; TOPIK I có phiếu trả lời, TOPIK II có giấy viết và bút chì | 28 đến 42% |
| B. Khối màu, số lớn | Bắt mắt nhất, dễ làm nhất | 74 đến 75%, tranh chỗ với nút chính |
| C. Cuốn đề | Bìa màu có nét MX của logo | 60 đến 76%, cao hơn nên đẩy lối tắt xuống |

Chủ dự án: "Ừ chọn A đi"

### 2.10 Góp ý về bản thiết kế và lệnh triển khai

Chủ dự án, kèm ba ảnh chụp:

"1. Để thừa ra ngoài như vậy tao có cảm giác hơi bị nặng màn hình
2. Chỗ hero lại không cân đối trên dưới padding của ảnh đề thi,..."

Claude sửa bản thiết kế: mọi hình nằm trọn trong khung, khoảng hở trên và dưới của hình bằng nhau (tờ đề trong khối tối và giấy trên hai thẻ). Bản thiết kế: [`2026-12-23-exam-hub-stage-design.md`](2026-12-23-exam-hub-stage-design.md).

Chủ dự án: "Được, triển khai đi"

Claude viết kế hoạch ([`2026-12-23-exam-hub-stage-plan.md`](2026-12-23-exam-hub-stage-plan.md)), tự làm trong phiên (không mở subagent), viết test trước, rồi mở PR #26.

### 2.11 Hai thẻ TOPIK trên điện thoại

Chủ dự án, kèm ảnh điện thoại có hai thẻ đứng cạnh nhau: "Nếu chật quá thì để xếp chồng 2 kì thi lên nhau OK không?"

Quyết định: dưới 768 px hai thẻ xếp chồng, chữ bên trái, giấy bên phải. Mỗi thẻ cao 104 px lúc đó, cả phần vẫn cao 220 px như bản hai cột.

### 2.12 Hình trong thẻ thấp hơn và nhẹ hơn

Chủ dự án: "Giảm chiều cao của ảnh bên trong tao nghĩ đẹp hơn nữa. Ảnh đó đổi thành style khác để trông đỡ nặng hơn"

Claude thử ba kiểu ngay trên màn thật: A nét mảnh, B chữ Hàn lớn (가, 글 trong ô tập viết), C tờ giấy phẳng. Chọn A vì vẫn nhận ra tờ đề và cùng nét với biểu tượng lối tắt; có nói rõ chủ dự án thích B hoặc C thì đổi. Hình hạ từ 104 xuống 72 px trên điện thoại và từ 160 xuống 120 px trên máy tính; bỏ dải đậm, bóng và bút chì. Một lỗi nhỏ thấy khi nhìn gần (chấm đậm ở góc gập do hai nét trong suốt chồng nhau) được sửa kèm, test viết trước.

Chủ dự án không yêu cầu đổi sang B hay C.

### 2.13 Merge màn Luyện thi

Chủ dự án: "Ok, tạo pr và merge"

PR #26 đã có sẵn nên không tạo PR mới. Claude merge vào `main` (commit `973bc3b`), theo dõi Vercel tới `READY`, và nhờ chủ dự án mở https://memox-learning.vercel.app/exams trên điện thoại vì Claude mới đo trên trình duyệt giả lập. Quay lại bằng cách revert PR, không có thay đổi dữ liệu hay API.

### 2.14 Các màn khác triển khai thế nào

Chủ dự án: "Các màn hình khác sẽ triển khai thế nào?"

Claude: làm theo từng họ màn. Repo có 237 màn, riêng site học 124, `DESIGN.md` gom thành khoảng 8 họ. Thứ tự đề xuất:

1. Ba hub còn lại: `/decks`, `/stories`, `/classes`, mỗi hub một PR.
2. Khu thi bên trong: danh sách đề, lịch sử, chi tiết đề, kết quả.
3. Màn chi tiết và danh sách: bộ thẻ, truyện, lớp, hôm nay, thống kê.
4. Màn tập trung và biểu mẫu: học, ôn, phòng thi, tạo và sửa.
5. Cài đặt, thông báo, trợ giúp; rồi giảng dạy và admin (91 màn, làm theo lô).

Mỗi họ đi một vòng như `/exams` (mục 4). Claude đề nghị bắt đầu với Bộ thẻ vì có nhiều màn con nhất (10 màn).

Chủ dự án: "Ok, hãy thực hiện"

### 2.15 Màn Bộ thẻ: ba hướng, chọn C

Claude dựng bản nháp trên code thật và đưa ba hướng cho danh sách bộ thẻ:

| Hướng | Được | Mất |
|---|---|---|
| A. Bìa ở mọi bề rộng | Có chất riêng, hợp máy tính | Điện thoại: mỗi bộ cao khoảng 240 px, danh sách dài gần gấp ba |
| B. Hàng ở mọi bề rộng | Gọn, lướt nhanh | Máy tính phẳng, phí bề rộng |
| C. Điện thoại hàng, máy tính bìa | Mỗi bề rộng dùng kiểu hợp với nó | Hai kiểu vẽ cho một danh sách |

Chủ dự án: "Dùng bìa đang thấy phải đánh đổi là mất thanh progress nhỉ?"

Trả lời: không mất. Ảnh Claude gửi chụp khung nhìn đầu nên cắt mất thanh tiến độ; Claude gửi lại ảnh đã cuộn.

Chủ dự án: "Chọn C nhé"

Claude viết bản thiết kế ([`2026-12-23-decks-hub-stage-design.md`](2026-12-23-decks-hub-stage-design.md)), dựng và mở PR #28. Một điều Claude đã nói sai và sửa lại với chủ dự án: thẻ học trong khối tối chỉ để trang trí (từ đầu tiên của bộ có nhiều thẻ đến hạn nhất), không phải "thẻ sẽ ôn tiếp theo".

### 2.16 Hàng công cụ trên điện thoại

Chủ dự án, kèm ảnh trước và sau của màn Bộ thẻ: "Cái toolbar gồm của tôi/bộ thẻ mẫu, export,.... đang làm giao diện mất đi 1 dòng, here panel đang bị tụt 1 phần so với các màn khác, nên di chuyển các chức năng này vào đâu đó để gọn gàng hơn nhưng vẫn phải tiện để sử dụng"

Số đo trước khi sửa: khối tối bắt đầu ở 208 px, màn Luyện thi ở 92 px.

Đã sửa dưới 768 px (từ 768 px giữ nguyên):

- Bỏ hàng đầu trang. Khối tối đứng ngay dưới thanh trên như `/exams`.
- Một hàng dưới khối tối: tab "Của tôi / Bộ thẻ mẫu" bên trái; nút lọc và nút "+" bên phải.
- Nút "+" mở menu Tạo bộ thẻ, Nhập thẻ (thay hai biểu tượng cũ).
- Nút lọc chỉ còn biểu tượng. Số bộ lọc đang bật nằm ở góc nút; bản đầu đặt số cạnh biểu tượng làm hàng xuống dòng khi có bộ lọc, thấy khi nhìn ảnh bản build và đã sửa, test viết trước.
- "Chọn bộ thẻ" chuyển vào cuối tờ lọc; giữ lâu một hàng vẫn vào chế độ chọn.

Hệ quả đã báo chủ dự án, chưa được trả lời: Nhập thẻ và Chọn bộ thẻ cần hai lần bấm; ở cỡ chữ Rất lớn hàng công cụ xuống hai dòng.

Luật mới trong `DESIGN.md`: ở hub theo công thức khối tối, dưới `md` khối tối là phần tử đầu tiên dưới thanh trên.

### 2.17 Viên chuyển "Của tôi / Bộ thẻ mẫu" trông to

Chủ dự án: "của tôi/bộ thẻ mẫu có vẻ hơi lớn nhỉ? vấn đề này đến từ primitive component đúng không? hãy đánh giá toàn app có nên giảm chiều cao của component này"

Đánh giá (đọc code và đo, chưa sửa):

| Thành phần | Chiều cao cả khối | Nơi dùng |
|---|---|---|
| `TabsList` (primitive) | 44 px, viên bên trong 36 px | khoảng 20 chỗ |
| `ReadHubSwitcher` | 44 px | màn Đọc |
| `DeckAreaTabs` | 52 px điện thoại, 48 px máy tính | `/decks`, `/curated` |
| `TeachAreaTabs` | 54 px, nền trắng có viền | khu giáo viên |

Kết luận: không phải do primitive và không nên giảm primitive, vì 44 px là sàn vùng chạm của dự án. Hai bản vẽ tay bằng link bị lệch chuẩn vì link thường không nhận lớp vùng chạm 44 px của `behaviour.css`, nên mỗi ô bị vẽ hẳn 44 px rồi cộng viền đệm. Gốc: cùng một kiểu viên chuyển có ba bản vẽ tay.

Chủ dự án: "Hãy thực hiện"

Vì chủ dự án không chọn phạm vi, Claude làm phương án hẹp: chỉ hạ `DeckAreaTabs` về 44 px (viên 36 px, mỗi link có lớp vùng chạm 44 px) trong PR #28. `TeachAreaTabs` và việc gộp ba bản thành một component dùng chung lúc đó để lại. Luật mới trong `DESIGN.md`: viên chuyển dạng pill cao 44 px cả khối.

Sau khi nhận biên bản, chủ dự án: "Sửa nốt TeachAreaTabs đi"

Claude hạ `TeachAreaTabs` (`/teach/classes`, `/teach/exams`) về 44 px cùng cách và đổi nền trắng có viền sang nền xám chìm như các viên chuyển khác, cũng trong PR #28. Việc gộp ba bản thành một component chưa làm vì chủ dự án chỉ yêu cầu sửa `TeachAreaTabs`.

### 2.18 Biên bản và bàn giao

Chủ dự án: "Viết meeting minutes chi tiết toàn bộ các thảo luận bên trong chat này rồi push git, cũng đẩy lên git rồi cũng cung cấp prompt để tao run trên 1 session khác"

Kết quả là file này và prompt ở mục 8.

## 3. Quyết định đã chốt

| # | Quyết định | Ai quyết | Ghi ở đâu |
|---|---|---|---|
| 1 | Giữ nét thương hiệu tối, nhưng mỗi hub chỉ một khối tối và khối đó chứa việc chính cùng nút đặc màu duy nhất; phần còn lại phẳng (hướng 1) | Chủ dự án | `DESIGN.md`, bản thiết kế `/exams` |
| 2 | Thẻ loại đề kiểu A; mọi hình nằm trọn trong khung, hở trên dưới bằng nhau | Chủ dự án | Bản thiết kế `/exams` |
| 3 | Hai thẻ TOPIK xếp chồng trên điện thoại | Chủ dự án | Bản thiết kế `/exams`, mục "Chỗ dựng khác bản duyệt" |
| 4 | Hình trên thẻ thấp hơn và vẽ nét mảnh | Chủ dự án yêu cầu, Claude chọn kiểu nét mảnh | Như trên |
| 5 | Merge PR #26 vào `main` | Chủ dự án | Commit `973bc3b` |
| 6 | Các màn còn lại làm theo họ màn, theo thứ tự ở mục 2.14 | Chủ dự án ("Ok, hãy thực hiện") | Biên bản này |
| 7 | `/decks`: điện thoại xếp hàng, từ 768 px xếp bìa (hướng C) | Chủ dự án | Bản thiết kế `/decks` |
| 8 | Điện thoại: khối tối ngay dưới thanh trên, công cụ gom vào một hàng | Chủ dự án yêu cầu, Claude chọn cách gom | `DESIGN.md`, sổ lỗi |
| 9 | Viên chuyển dạng pill cao 44 px; không giảm primitive | Claude đề xuất, chủ dự án bảo thực hiện | `DESIGN.md`, sổ lỗi |

## 4. Cách làm đã thống nhất

Mỗi họ màn đi một vòng:

1. Claude dựng 2 đến 3 hướng trên một màn đại diện, trên code thật, gửi ảnh ở điện thoại và máy tính. Chủ dự án chỉ chọn bằng mắt.
2. Chốt thành luật trong `DESIGN.md`, bản thiết kế trong `docs/plans/` và ảnh đích trong `docs/process/ui-exemplars/`.
3. Dựng: test viết trước và phải thấy đỏ; đo bằng `pnpm verify:site --route <route> --final yes`, thêm `--text-size xl` và `--widths 768,1024`; nhìn ảnh bản build ở 360, 768, 1440 px, sáng và tối.
4. Một PR mỗi họ hoặc mỗi màn. Chủ dự án xem bản thật rồi mới làm tiếp.

Luật của repo ràng buộc mọi phiên (`AGENTS.md`, `CLAUDE.md`): không mở subagent khi chủ dự án chưa đồng ý từng lần; chỉ merge vào `main` khi chủ dự án nói rõ trong phiên đó, merge xong theo dõi Vercel tới `READY`; E2E đang tắt; lỗi tìm thấy và mọi lỗi chủ dự án báo đều ghi sổ lỗi kèm lời của chủ dự án; đăng ký màn và state trong `docs/screens/` cùng thay đổi.

## 5. Khẩu vị của chủ dự án rút ra từ các góp ý

- Muốn có thương hiệu, hiện đại, bắt mắt. Không chấp nhận màn phẳng, không có điểm nhấn.
- Không chấp nhận màn nặng: hình nhô ra khỏi khung, hình cao, hình nhiều chi tiết và đổ bóng.
- Hình phải nằm trọn trong khung và cân trên dưới.
- Không phí một dòng nào trên điện thoại; khối chính phải ở cùng vị trí giữa các màn.
- Gọn nhưng chức năng vẫn phải tiện dùng.
- Để ý chênh lệch kích thước giữa các điều khiển đứng cạnh nhau.
- Chọn bằng mắt từ ảnh đặt cạnh nhau; không tự chấm thẩm mỹ và không có từ vựng thiết kế.
- Trả lời ngắn, tiếng Việt, đọc được trên điện thoại.

## 6. Trạng thái code và kiểm chứng

PR #26 (`/exams`), đã merge:

- `pnpm gate` xanh trên `63a94bc`.
- `verify:site /exams` sạch ở cỡ chữ thường, Rất lớn và ở 768, 1024 px.
- 25 tình huống × 6 bề rộng: 144/150 đạt; sáu lượt không đạt đều là cỡ chữ Lớn trên điện thoại 640 px.

PR #28 (`/decks`, và viên chuyển của khu giáo viên), đang mở; số commit cuối xem trên PR:

- `pnpm gate` xanh trên commit cuối của nhánh.
- `verify:site /decks` sạch ở cỡ chữ thường, Rất lớn và ở 768, 1024 px, đo lại sau hai lần sửa cuối.
- Đã nhìn ảnh bản build: 360, 768, 1440 px; sáng, tối; tiếng Việt, Anh, Hàn; cỡ chữ Rất lớn; các trạng thái ôn, học mới, đã xong, số ba chữ số, thư viện trống, đang chọn, menu "+" mở, tờ lọc mở, hai bộ lọc đang bật.
- `/teach/classes`, `/teach/exams` (sau khi sửa `TeachAreaTabs`): cỡ chữ thường sạch; cỡ Rất lớn và 768 px còn lỗi của thanh trên (mục "Giảng dạy" chồng với ô tìm kiếm và biểu tượng đồng bộ), y hệt trước khi sửa, đã ghi thêm vào mục sổ lỗi mở `top-bar-last-tab-under-search-icon`.
- `/curated` (dùng chung `DeckAreaTabs`): cỡ chữ thường sạch; cỡ Rất lớn và 768 px mỗi lượt hai lỗi, có sẵn từ trước thay đổi này, đã ghi sổ lỗi ở trạng thái mở.
- Trang một bộ thẻ `/decks/…d002`: 7 lỗi, y hệt trên `main`, đã có mục sổ lỗi mở từ trước.

Chưa kiểm ở cả hai PR: điện thoại thật; E2E (đang tắt); lượt `verify:site --site all` cho PR #28 dừng ở 61/199 dòng vì quá chậm (60 sạch, dòng còn lại là trang bộ thẻ nói trên) và không chạy lại sau các lần sửa sau đó.

Script nháp và script chụp ảnh của phiên này nằm ngoài repo, phiên khác không có. Công cụ trong repo đủ để làm tiếp: `pnpm check:serve`, `pnpm verify:site`, bộ vẽ ảnh đích trong `docs/process/ui-exemplars/client/tools`.

## 7. Việc còn mở

Cập nhật ở phiên tiếp theo (2026-12-23, cùng ngày):

- PR #28 (màn Bộ thẻ) và PR #29 (màn Truyện, hướng B: điện thoại xếp hàng, máy tính bìa) đã merge. PR #31 (màn Lớp học, hướng A), PR #32 (bản sửa `/notifications`) và PR #33 (màn Sách, hướng B) đã merge ngày 2026-12-23 theo lời chủ dự án ("Merge PR 31 32 33"); bản deploy production của commit `519b518` đã READY.
- Nhập thẻ và Chọn bộ thẻ trên điện thoại: chủ dự án chốt **giữ** hai lần bấm.
- Bản sửa `/notifications`: chủ dự án đồng ý mở PR nhỏ riêng (PR #32).
- Màn không phải hub: chủ dự án yêu cầu "check xem làm thế nào để đồng bộ toàn hệ thống". Đã rà 78 màn của người học (50 màn có khối hoặc dải tối, 13 màn có nút đặc màu trong đó), gửi ba cách bằng ảnh; chủ dự án chọn **cách A**: chỉ màn có việc chính trong khối mới giữ khối tối (theo hình khối bo góc của hub), mọi màn còn lại dùng đầu trang phẳng. Đã dựng trên nhánh `claude/flat-page-heads` (xếp chồng trên PR #31, #32, #33): `StagePageShell` mặc định `surface="flat"`, tám view giữ khối tối khai `surface="stage"`. Thiết kế: [`2026-12-23-flat-page-heads-design.md`](2026-12-23-flat-page-heads-design.md).
- Màn Sách (`/ebooks`): chủ dự án chọn **hướng B** (một tủ sách; "Đã tải ngoại tuyến" là nút lọc và dấu trên từng cuốn; điện thoại xếp hàng, máy tính bìa). Thiết kế: [`2026-12-23-ebooks-hub-stage-design.md`](2026-12-23-ebooks-hub-stage-design.md).

Chờ chủ dự án quyết:

1. Merge PR #35 (khối tối cách A, đang là PR nháp).
2. Các lựa chọn Claude tự quyết, chủ dự án chưa xem riêng: luật mời truyện ở màn Truyện; ở màn Lớp học khối tối không có nút khi không còn việc, hàng lớp trên điện thoại không lặp bài sắp tới, tên mục "Bài giao khác"; ở màn Sách luật chọn cuốn để mời (đã tải trước, rồi cuốn đầu tủ).

Việc tiếp theo theo thứ tự đã thống nhất:

1. Sau khối tối cách A: trang chi tiết bộ thẻ và chi tiết đề của giáo viên (khối tối không có nút chính) giữ hay làm phẳng; cập nhật mô tả state trong sổ màn còn nhắc "dải tối".
2. `/curated`: còn dải tối cũ, chuyển tab từ `/decks` sang trông khác kiểu cho tới lượt của nó.
3. Khu thi bên trong, rồi các họ còn lại ở mục 2.14.

Nợ kỹ thuật đã ghi nhận:

- Gộp `ReadHubSwitcher`, `DeckAreaTabs`, `TeachAreaTabs` thành một component dùng chung (cả ba đã cao 44 px).
- Điểm mù của máy đo và các chỗ mâu thuẫn trong `DESIGN.md` từ lần đo ở mục 2.7 chưa được xử lý trọn.
- Sổ lỗi còn mở: `top-bar-last-tab-under-search-icon`, `admin-support-search-placeholder-cut`, `deck-detail-rows-near-miss-edges`, `curated-heading-wraps-and-band-spacing`.

## 8. Prompt bàn giao cho phiên khác

```text
Bạn tiếp tục việc polish UI của MemoX, repo ntgptit/memox-learning. Trả lời tôi bằng tiếng Việt, ngắn, đọc được trên điện thoại.

Trước khi làm gì:
1. Đọc AGENTS.md, CLAUDE.md, DESIGN.md.
2. Đọc hết docs/plans/2026-12-23-ui-polish-meeting-minutes.md. Nếu file chưa có trên main thì lấy ở nhánh claude/decks-hub-stage (PR #28).
3. Kiểm trạng thái thật bằng git và GitHub: PR #28 đã merge chưa, main có gì mới. Biên bản và git khác nhau thì git đúng.

Việc cần làm, theo thứ tự:
A. Nếu PR #28 chưa merge: báo tôi trạng thái của nó và hỏi tôi có merge không. Chỉ merge khi tôi nói rõ trong phiên này; merge xong theo dõi Vercel tới READY.
B. Hỏi tôi ba việc còn chờ ở mục 7 của biên bản (hai lần bấm cho Nhập thẻ và Chọn bộ thẻ, sáu màn giữ khối tối, bản sửa /notifications), mỗi việc một câu.
C. Làm hub tiếp theo /stories, sau đó /classes, đúng vòng ở mục 4 của biên bản: dựng 2 đến 3 hướng trên code thật, gửi tôi ảnh 360 và 1440 px đặt cạnh nhau để tôi chọn bằng mắt; tôi chọn xong mới viết bản thiết kế, test trước, code, đo bằng verify:site, nhìn ảnh bản build, rồi mở PR riêng cho từng hub.

Ràng buộc:
- Công thức đã chốt: mỗi hub một khối tối chứa việc chính và nút đặc màu duy nhất, phần còn lại phẳng; trên điện thoại khối tối nằm ngay dưới thanh trên; hình nằm trọn trong khung và cân trên dưới; viên chuyển dạng pill cao 44 px.
- Tôi không có gu thẩm mỹ: đừng hỏi tôi bằng từ ngữ thiết kế, hãy cho tôi xem ảnh và nêu được, mất của từng hướng.
- Không mở subagent khi tôi chưa đồng ý. Không merge, không deploy khi tôi chưa nói. E2E đang tắt.
- Lỗi tìm thấy và lỗi tôi báo đều ghi sổ lỗi kèm nguyên văn lời tôi.
- Báo cáo đúng những gì đã kiểm và chưa kiểm; chưa chạy thì nói chưa chạy.
```

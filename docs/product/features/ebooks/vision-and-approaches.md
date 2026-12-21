# Ebook — Tầm nhìn, Bài toán & Lý do chọn hướng

> Tài liệu thuộc bộ [`docs/product/features/ebooks/`](README.md). Xem tiếp: [Kiến trúc 4 cấp](architecture.md) · [Lộ trình & Rủi ro](roadmap-and-risks.md).

## 1. Bối cảnh thực tế

Đầu vào của phân hệ Ebook là **file PDF của các bộ giáo trình / sách bài tập in** do chủ dự án / đội nội dung cung cấp, cần chuyển đổi thành **sách tương tác bằng React** chạy trực tiếp trong MemoX trên Web Desktop, Tablet và Mobile (PWA / Capacitor).

Đặc thù cốt lõi khiến bài toán này cần một chiến lược dài hơi ngay từ đầu:
- **Một bộ sách gồm nhiều tập** (ví dụ 1A, 1B, 2A, 2B…), và về lâu dài hệ thống sẽ chứa **nhiều bộ sách của nhiều nhà xuất bản khác nhau**.
- **Mỗi tập có ngôn ngữ thiết kế riêng:** bảng màu riêng, kiểu tiêu đề/tab chương riêng, khung hội thoại/ví dụ riêng, và có thể xuất hiện những **component đặc thù chỉ riêng tập đó mới có**.
- **Cách triển khai thực tế là cuốn chiếu:** làm thật chắc **1 chương đầu của 1 cuốn** → hoàn thiện **cả cuốn 1** → nhân bản sang **các tập tiếp theo và các bộ sách khác**.

Vì vậy, chiến lược ban đầu phải chịu chi phí hợp lý để xây nền đúng ở Chương 1 Tập 1, đổi lại **giảm mạnh chi phí khi nhân bản Chương 2..N và Tập 2..M**, đồng thời vẫn giữ được cảm giác thẩm mỹ của sách xuất bản thật.

---

## 2. Năm cái bẫy nếu làm theo cách ngắn hạn

Nếu tiếp cận theo kiểu "convert từng trang PDF sang file JSX rồi copy sửa cho chương/tập tiếp theo", hệ thống sẽ nhanh chóng vỡ ở 5 điểm:

1. **Nội dung dính chặt vào mã nguồn React:** 10 cuốn × 120 trang thành hơn 1.000 file JSX chứa chữ cứng. Sửa một lỗi chính tả phải deploy lại app; không tìm kiếm được, không gắn được dữ liệu động (bản dịch đa ngôn ngữ, audio R2, lưu tiến độ/bài làm, giao bài theo trang cho lớp, nhặt từ vào SRS).
2. **Copy-paste template gây lệch hành vi (Drift):** Clone Tập 1 sang Tập 2 để đổi màu/khung, sau đó sửa 1 lỗi nhập đáp án, audio, bàn phím hoặc accessibility phải đi vá ở từng tập.
3. **Trừu tượng hóa cứng quá sớm (Premature Over-Abstraction):** Cố nhồi mọi biến thể của nhiều tập vào một bộ component duy nhất bằng hàng loạt nhánh `if (volume === ...)`. Khi gặp tập có thiết kế khác hẳn, component lõi phình to và gãy cấu trúc.
4. **Hỏng trải nghiệm trên điện thoại (360 px):** Trang sách in A4/B5 thu nhỏ lên màn hình điện thoại làm chữ còn ~6 px, không đọc và không gõ bài tập được; nhưng nếu phải nhập 2 bản nội dung riêng cho Desktop và Mobile thì nhân đôi công sức số hóa.
5. **Xung đột với luật kiến trúc hiện hành của MemoX:** `apps/web/src/features/<x>/` bị kiểm soát chặt bởi `scripts/check-structure.mjs` (6 thư mục phẳng, ≤ 300 dòng logic/file) và `scripts/check-ui.mjs` (`SC10` chỉ cho phép 2 file CSS, `SC23` cấm màu ngoài token app, `SC25` cấm giá trị tùy ý). Mỗi tập sách lại bắt buộc có bảng màu riêng trích từ PDF và nhiều mảnh đồ họa SVG.

---

## 3. Mục tiêu, Ngoài phạm vi và Anti-Goals

### Mục tiêu dài hơi
- Biến sách giấy PDF thành **tài nguyên học tương tác** nối liền với hệ sinh thái MemoX (SRS, Audio, Lớp học, Offline-first).
- Giữ được **đẳng cấp thị giác mang bản sắc riêng của từng tập**, không tạo cảm giác "trang web bài tập đơn điệu".
- Tách rạch ròi **mã nguồn giao diện (Template)** khỏi **dữ liệu chương (Content)** để nhân bản Chương 2..N chủ yếu tập trung vào dây chuyền dữ liệu và kiểm duyệt nội dung, hạn chế tối đa viết lại code React.
- Mở sẵn đường **nâng cấp chọn lọc từ Mức 1.5 lên Mức 1** mà vẫn **giữ nguyên dữ liệu ngữ nghĩa và bài làm của người học**, không làm lại bản đọc di động.

### Ngoài phạm vi giai đoạn đầu (khe mở rộng ở [`roadmap-and-risks.md`](roadmap-and-risks.md))
- Người học hoặc giáo viên tự tải file PDF lên để app tự chuyển đổi thành ebook ở runtime.
- Xuất ngược ebook ra PDF/EPUB để in.
- Cổng thanh toán / bán lẻ sách (chỉ để sẵn cột `access_mode` và hợp đồng quyền để nối sau với `monetization`/`classes`).
- Trình kéo-thả thiết kế template không cần code (No-code Template Builder).

### Anti-Goals (tuyệt đối không để xảy ra dù chức năng chạy được)
- Không để việc thêm nhiều tập sách làm phình ngân sách tải đầu trang hoặc ép Workbox precache toàn bộ chunk của các tập người học chưa mở (chi tiết cơ chế PWA tại [`architecture.md`](architecture.md) §4).
- Không commit file PDF gốc, văn bản bản quyền, hình minh họa bản quyền hoặc dữ liệu hình học nguồn hạn chế vào git repository.
- Không để việc nâng cấp giao diện hay xuất bản revision mới làm mất dữ liệu bài làm hay vị trí đọc của người học.
- Không tạo ngoại lệ tràn lan làm vô hiệu hóa `check-structure.mjs` và `check-ui.mjs` trong `apps/web/src`.

---

## 4. So sánh các phương án kiến trúc (EB1)

| Phương án | Cơ chế | Đánh đổi | Kết luận |
|---|---|---|---|
| **A. Kiến trúc 3 tầng: Dữ liệu ngữ nghĩa + Lõi hành vi & đọc + Gói giao diện tập sách** | Tách **Nội dung ngữ nghĩa (JSON/DB)** khỏi **Lõi hành vi & đọc mobile (Core)** và **Gói giao diện riêng từng tập (Template Pack, tải theo nhu cầu)**. | Chi phí đầu tư ban đầu cho nền và tập đầu cao hơn; đổi lại nội dung chương tách khỏi code React, mỗi tập vẫn có màu/style/component riêng, mượt cả Desktop lẫn Mobile và nối sâu được với SRS/PowerSync/Lớp học. | **Chọn** (chủ dự án duyệt 2026-12-15) |
| **B. PDF/SVG tĩnh làm nền + Lớp phủ tương tác (Overlay)** | Xuất mỗi trang PDF ra nền ảnh/SVG trên R2, chỉ đặt ô input/nút loa theo tọa độ `(x, y)` phía trên. | Ra sách nhanh và giống bản in, nhưng **trải nghiệm mobile rất kém** (phải phóng to thu nhỏ), không bật/tắt dịch tự nhiên, khó nhặt từ vào SRS, không đổi được cỡ chữ và rủi ro bản quyền hình trang gốc cao. | **Loại** |
| **C. Một bộ Template cố định cấu hình 100% bằng JSON** | Không viết React cho từng tập; dùng một bộ component cố định nhận file JSON mô tả toàn bộ giao diện. | Không cần viết React khi thêm tập, nhưng sách giáo trình có quá nhiều biến thể hình học/khung/bài tập; cấu hình JSON sẽ trở thành một ngôn ngữ nửa vời khó kiểm soát và chất lượng hình thức thấp. | **Loại** |

---

## 5. So sánh mức độ giống bản in PDF & Lý do chọn Mức 1.5 (EB2)

| Tiêu chí | Mức 2 thuần (Web Adaptive cơ bản) | **Mức 1.5 — Crafted Page Fidelity (Chuẩn mặc định)** | Mức 1 thuần (Print-Exact theo `pt`) |
|---|---|---|---|
| **Bảng màu & hệ chữ** | Chọn màu gần giống theo mắt | **Trích từ PDF thật** (CMYK→sRGB + tỷ lệ cỡ chữ/độ đậm theo font nguồn mở tương thích) | Trích từ PDF thật + đo khớp độ rộng dòng/hình học trên font đã chọn |
| **Khung trang Desktop** | Dạng thẻ web dàn ngang | **Giữ khung trang sách** (nền giấy, lề, tab chương, dải hatch/họa tiết gáy, nhãn trang chẵn/lẻ, chia cột đúng nhịp sách) | Khóa hình học trang theo đơn vị điểm in `pt` bằng hồ sơ hình học riêng |
| **Primitive & họa tiết** | CSS viền cơ bản | **SVG + CSS tinh xảo** (bong bóng có đuôi, khung gấp góc, nét kẻ mảnh `0.5px` thật, nhãn đè viền) + **Artwork riêng trên R2** | Đo tọa độ mọi góc/nét với dung sai chặt + kiểm zoom từng phần |
| **Bố cục bên trong khối** | Flexbox/Grid co giãn | **Flexbox/Grid co giãn trong khung trang** (bật dịch, gõ bài, đổi cỡ chữ, xuống Mobile 360 px đều mượt) | Tọa độ cứng theo `pt` trên Desktop + bắt buộc rơi về `crafted` cho Mobile và các ca tràn/bật dịch |
| **Chất lượng cảm nhận** | Dễ mang cảm giác "web bài tập" | **Giữ bản sắc sách NXB rõ nét**, trải nghiệm học số mượt hơn sách giấy | **Sát bản in giấy nhất** (chi phí tinh chỉnh từng trang rất cao) |

### Tại sao chọn **Mức 1.5 làm chuẩn + nâng cấp chọn lọc lên Mức 1**?

1. **Giải quyết nỗi lo chất lượng:** Cảm giác "cuốn sách xịn như sách NXB" đến chủ yếu từ **bảng màu chuẩn PDF, khung trang giấy Desktop, primitive SVG sắc nét và artwork riêng trên R2**, không phải từ sai số 0.1 pt ở đường lề.
2. **Nâng cấp chọn lọc lên Mức 1 không làm bỏ đi công sức giai đoạn đầu:** Ngay cả khi làm Mức 1 từ đầu (như bài học từ [`14-module-layout.md`](../../../archive/skills/pdf-to-ui-replica/references/14-module-layout.md)), một cuốn ebook vẫn **bắt buộc phải có chế độ co giãn** cho điện thoại, tăng cỡ chữ và bật dịch song song. Với Hướng A, giao diện Mức 1.5 dựng ở Giai đoạn 1 **tiếp tục là chế độ Adaptive/Mobile dùng lâu dài**. Khi một tập flagship hoặc một vài trang đặc thù (bìa, bảng luyện viết nét chữ, sơ đồ) cần nâng lên Mức 1, chỉ cần **bổ sung lớp `sheet/` + hồ sơ hình học riêng (`sheetLayoutProfile`)** mà **giữ nguyên toàn bộ dữ liệu ngữ nghĩa, bài làm người học và hạ tầng app** (chi tiết tại [`content-schema.md`](content-schema.md) §5).

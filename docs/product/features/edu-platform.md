# Nền tảng giáo dục: trung tâm, lớp học, giáo viên soạn đề

> **Trạng thái: bản nháp, chờ chủ dự án duyệt (2026-11-13).** Các quyết định E1–E38 ở §2 đã chốt. Bản này đã sửa theo hai lượt review của PR #249. Lượt 1: quyền giao bài tách khỏi quyền xem, kiểm lượt làm của bài giao ở server, giáo viên rời trung tâm mất quyền trên lớp, lọc đồng bộ có trước đề riêng, vòng đời đề và quyền ngân hàng câu hỏi theo không gian. Lượt 2: quyền tải tính theo phiên bản (§5.7), đình chỉ chỉ tắt tải mới chứ không xoá quyền đọc, giờ do máy gửi không là căn cứ (§6.4.1), điều kiện phiên bản và chế độ khi giao và khi nhận lượt, copy-on-write thống nhất (QB-03, QB-04), quyền lớp tách nhỏ, link chia sẻ chỉ xem/làm bài, AC-28..AC-39. Lượt 3: tách quyền tải nội dung (`can_download_version`) khỏi quyền đọc lịch sử, AC xác minh lượt offline chỉ dựa trên dữ kiện server, phụ thuộc giữa F1 và F3/F5, kỳ đích của bài giao riêng, quy tắc dùng lại link mời, giữ nội dung khi lượt chưa tải lên, AC-40..AC-44. Lượt 4: lượt làm không có căn cứ quyền không tạo được nguồn `attempt` (§6.4.2), sửa AC-07 và AC-40. Không còn điểm ⚠ chờ quyết định (§13). Chưa có migration hay code nào theo tài liệu này.

MemoX đang là app học từ vựng và thi thử cho **một người học**. Tài liệu này đặt nền móng để app thành **giải pháp quản lý giáo dục**: giáo viên tự soạn đề, tạo lớp, giao đề cho lớp và học viên, chia sẻ đề cho người khác; hiệu trưởng quản lý trung tâm của mình, thêm giáo viên, theo dõi lớp.

Chưa hình dung hết các đối tượng sẽ quản lý sau này (lịch học, điểm danh, học phí, báo cáo…). Vì vậy tài liệu chỉ chốt **phần khó đổi về sau**: ai sở hữu tài nguyên, quyền tính theo phạm vi nào, chia sẻ ra sao, kiểm quyền ở đâu, đồng bộ gì xuống máy. Các đối tượng mới sau này gắn vào nền này, không cần đổi lại nó.

Coin, Premium và quảng cáo (tạm hoãn 2026-11-14) chạm tới quyền của EDU ở 6 điểm chưa chốt (giáo viên và hiệu trưởng không nạp script quảng cáo, màn bài giao không có quảng cáo, ví là dữ liệu riêng tư, trung tâm mua gói): [`monetization.md`](monetization.md) §4. Tài liệu liên quan: vai trò hệ thống [`admin-platform.md`](admin-platform.md) §4, site quản trị [`infrastructure/admin-site.md`](../../runbooks/admin-site.md), học và thi offline [`offline-sync.md`](../../architecture/offline-sync.md), miền đề thi [`topik-exam-domain.md`](topik-exam-domain.md).

---

## 1. Phạm vi

**Trong phạm vi:** trung tâm, thành viên trung tâm (hiệu trưởng, giáo viên), lớp, thành viên lớp (giáo viên, học viên), giáo viên soạn đề trong không gian cá nhân hoặc của trung tâm, giao đề cho lớp hoặc học viên, chia sẻ đề cho người khác, hiệu trưởng xem lớp, đề và điểm trong trung tâm.

**Chưa làm, nhưng nền móng không được chặn (E28):** giao bộ thẻ cho lớp, bài đánh giá ngoài cấu trúc TOPIK (từ vựng, ngữ pháp, viết, nói), lịch học, điểm danh, học phí và gói dịch vụ theo trung tâm, vai trò trung tâm khác (giáo vụ, trợ giảng), báo cáo nâng cao.

**Ngoài phạm vi:** app riêng cho trung tâm (vẫn là một app `apps/web`), tên miền riêng cho từng trung tâm, chống gian lận khi làm bài (§11).

## 2. Quyết định của chủ dự án (2026-11-13)

| # | Quyết định |
|---|---|
| E1 | Giáo viên hoạt động được mà **không thuộc trung tâm nào**. Mỗi người có một không gian cá nhân; trung tâm là không gian thêm. |
| E2 | Đề và lớp tạo trong trung tâm **thuộc về trung tâm**. Giáo viên rời trung tâm thì mất quyền, nhưng được **sao chép đề mình soạn về không gian cá nhân** nếu trung tâm cho phép (thời hạn: E26). |
| E3 | Một học viên học được **ở nhiều trung tâm cùng lúc** bằng một tài khoản. Trung tâm nào chỉ thấy dữ liệu của học viên trong lớp của trung tâm đó. |
| E4 | Hiệu trưởng **xem được mọi lớp, mọi đề và điểm từng học viên** trong trung tâm của mình. Không thấy bộ thẻ cá nhân của học viên, không thấy dữ liệu của họ ở trung tâm khác hoặc ở không gian cá nhân. |
| E5 | Đề được giao vẫn **tải về máy và chấm trên máy** như `offline-sync.md` D2, D6. Không làm luồng chấm trên server. Rủi ro chấp nhận (§11). |
| E6 | Quyền thật do RLS và RPC quyết định. Menu ở client, **lọc theo danh sách quyền** (capability) server trả về cho phạm vi đang chọn, không lọc theo tên vai trò. Cấu trúc menu không lưu trong DB. |
| E7 | Kết quả làm đề **qua chia sẻ** là **của riêng người làm**; người chia sẻ không xem được. Chỉ **giao bài** cho lớp mới có người theo dõi kết quả. |
| E8 | **Hiệu trưởng cấp quyền cho từng giáo viên** trên kho đề của trung tâm: xem, thêm, sửa, xoá. Quyền áp cho **cả kho**, không theo từng đề. |
| E9 | **Người soạn luôn sửa và xoá được đề do chính mình soạn** trong trung tâm khi còn là thành viên. Quyền của E8 chỉ quyết định việc đụng vào đề của người khác. |
| E10 | Học viên vào lớp bằng mã lớp, link mời, hoặc giáo viên thêm bằng e-mail. |
| E11 | **Chỉ admin MemoX tạo trung tâm**, rồi giao cho hiệu trưởng. |
| E12 | Học viên rời hoặc bị xoá khỏi lớp: **giáo viên và hiệu trưởng vẫn thấy kết quả các bài đã giao trước đó**; học viên mất quyền vào bài giao mới. |
| E13 | Đề giáo viên soạn (cá nhân hoặc của trung tâm) **xuất bản không cần admin duyệt**, vì chỉ người được giao hoặc được chia sẻ mới thấy. |
| E14 | Học viên được thêm bằng e-mail **phải bấm nhận lời mời** mới thành thành viên lớp. Mã lớp và link mời thì vào thẳng. |
| E15 | **Chỉ người được cấp quyền mới tạo lớp.** Trong trung tâm: hiệu trưởng bật quyền tạo lớp cho từng giáo viên. Lớp cá nhân: **admin MemoX cấp vai trò hệ thống `teacher`**. |
| E16 | Giáo viên của trung tâm **chỉ thấy lớp mình dạy**; hiệu trưởng thấy mọi lớp. |
| E17 | Admin MemoX **xem được dữ liệu trung tâm** để hỗ trợ, chỉ qua trang quản trị, **mọi lần xem đều ghi audit**. Admin không tự có quyền sửa trong trung tâm. |
| E18 | Mã đề **duy nhất theo chủ sở hữu**. |
| E19 | Câu hỏi giáo viên tự soạn gắn **nguồn mặc định "do người soạn tự viết"**; đổi được khi lấy từ nguồn khác. |
| E20 | Thư mời người **chưa có tài khoản** làm trong F3, bằng `inviteUserByEmail` của Supabase Auth. Người đã có tài khoản nhận lời mời trong app (§5.4). |
| E21 | **Soạn đề trong không gian cá nhân cũng cần vai trò hệ thống `teacher`.** Người không có vai trò vẫn làm được đề được giao hoặc được chia sẻ. |
| E22 | **Học viên vào lớp sau khi đã có bài giao** chỉ nhận bài giao **cho cả lớp** đang mở, **chưa quá hạn hoặc không có hạn**, và chưa bị thu hồi. Bài giao riêng cho một số học viên không tự nhận. Bài đã quá hạn không tự giao cho người mới, kể cả khi bài cho nộp muộn. Bài không đủ điều kiện nhận **không tính là chưa hoàn thành** trong báo cáo. Quyền nhận bài xét theo **thời điểm vào lớp, phạm vi giao và trạng thái bài**, không suy ra từ danh sách thành viên hiện tại (§6.3). |
| E23 | **Số lượt và cách tính điểm đặt theo từng bài giao:** `max_attempts` (trống là không giới hạn) và `grading_policy` (`first`, `highest`, `latest`) nằm trên bài giao, không nằm trên đề. Mặc định: Luyện tập không giới hạn lượt, tính lượt cao nhất; Thi thử 1 lượt, tính lượt đầu. Giáo viên chỉnh khi muốn (cấu hình nâng cao). Học viên thấy mọi lượt của mình và biết lượt nào được tính. Giáo viên thấy mọi lượt; báo cáo chỉ dùng điểm theo chính sách. Chỉ lượt đã nộp hợp lệ mới được tính. Khi số lượt vượt `max_attempts`, **lượt nào server nhận trước được tính** và không bao giờ đổi; lượt đến sau thành lượt cá nhân. "Lượt đầu" của `first` cũng là lượt server nhận đầu tiên. Thứ tự không dựa vào giờ máy (§6.4). |
| E24 | **Trung tâm bị đình chỉ là chỉ đọc.** Hiệu trưởng và giáo viên vẫn đăng nhập và xem dữ liệu cũ, nhưng không tạo lớp, thêm học viên, soạn/sửa/xoá đề, giao bài hay đổi quyền. Học viên không bắt đầu lượt mới cho bài giao của trung tâm đó; **lượt đang làm vẫn được nộp**, kể cả offline. Không tải mới đề riêng của trung tâm; kết quả và lịch sử đã có vẫn xem được. Không gian cá nhân và trung tâm khác không bị ảnh hưởng. Mở lại thì dùng tiếp theo cấu hình cũ, không đổi thành viên hay quyền. `suspended` được kiểm trong hàm SQL/RPC và trong điều kiện đồng bộ, không chỉ ở giao diện. |
| E25 | **Chia sẻ đề gồm bốn quyền độc lập, kết hợp được:** `view` (xem đề), `take` (làm bài), `edit` (sửa), `assign` (giao cho lớp mình dạy). Chỉ người quản lý đề (§6.2) mới cấp quyền, kể cả `assign`. Không quyền nào cho xoá hoặc chia sẻ lại. **Link chia sẻ chỉ mang `view` / `take`**; `edit` và `assign` chỉ cấp cho một tài khoản cụ thể. Thu hồi `assign` thì không tạo bài giao mới; **bài đã giao giữ nguyên**. Bài giao luôn cố định phiên bản. **Phiên bản người được chia sẻ tải được:** phiên bản đang xuất bản của đề, cộng các phiên bản họ đã có lượt làm (để xem lại); bản nháp không bao giờ xuống máy. |
| E26 | **Sao chép khi rời trung tâm có thời hạn 30 ngày.** Rời (tự rời hoặc bị xoá) thì mất ngay mọi quyền trong trung tâm. Trong 30 ngày chỉ được sao chép đề do chính mình soạn, nếu trung tâm cho phép (`allow_copy_on_leave`). Hiệu trưởng thu hồi sớm được, không gia hạn vượt chính sách. Bản sao thuộc không gian cá nhân, có id riêng, không liên kết với lớp, bài giao hay kết quả ở trung tâm. Không giữ quyền đọc trung tâm trong 30 ngày: dùng một quyền sao chép riêng (`org_copy_grants`) do RPC kiểm; mọi lần sao chép ghi audit. |
| E27 | **Thu hồi quyền khi máy học viên offline là rủi ro chấp nhận.** Đề đã tải vẫn dùng được tới lần đồng bộ sau; có mạng thì đồng bộ quyền mới và xoá nội dung không còn quyền. Lượt làm không bao giờ bị mất: lượt không còn hợp lệ cho bài giao được giữ thành lượt cá nhân, học viên được báo rõ, không vào báo cáo lớp. Thu hồi quyền làm bài mới không xoá kết quả đã hoàn thành hợp lệ. **Mất quyền với một đề, học viên vẫn xem được điểm và xem lại các câu của những phiên bản mình đã có lượt làm** (nội dung và đáp án phiên bản đó ở lại trên máy); không bắt đầu được lượt mới. Còn nguồn cấp quyền khác thì không xoá đề khỏi máy. Server ghi mốc thời gian nhận (`received_at`) để không phụ thuộc hoàn toàn vào giờ máy (§6.4, §11). |
| E28 | **Ngoài TOPIK: ghi điểm mở rộng, chưa làm.** F1–F5 dùng hệ thống đề hiện có. Lớp, bài giao, quyền và báo cáo **không mã hoá cứng TOPIK**. `class_assignments` là **bài giao đề** (exam assignment), không phải mô hình giao mọi loại học liệu; khi cần giao bộ thẻ thì thêm `deck_assignments` hoặc một lớp bài giao chung lúc đó. Writing/Speaking và chấm tổng quát chưa làm. |
| E29 | **Học viên thuộc trung tâm qua lớp** trong F1–F5: đang học tại trung tâm khi có ít nhất một kỳ thành viên lớp còn hiệu lực ở lớp của trung tâm đó; rời mọi lớp thì không còn đang học, lịch sử bài giao và kết quả vẫn giữ. Không có bảng `org_students` ở giai đoạn này. Đây là **giới hạn phạm vi**, không phải luật cố định: khi làm tuyển sinh, học phí, chuyển lớp, học viên chưa xếp lớp thì thêm quan hệ học viên–trung tâm riêng. |
| E30 | **Thu hồi vai trò `teacher` chỉ chặn tạo mới.** Không soạn đề cá nhân mới, không tạo lớp cá nhân mới; đề và lớp đã có vẫn xem, sửa, xuất bản phiên bản mới, giao bài, thêm học viên, xem kết quả như cũ. Học viên và dữ liệu học cá nhân không bị ảnh hưởng. Cấp lại thì có lại quyền tạo mới. Thu hồi vai trò **không** dùng để xử lý vi phạm; việc đó dùng đình chỉ giảng dạy (E38) hoặc khoá tài khoản. |
| E31 | **Bài giao có giờ mở:** trước `opens_at` học viên thấy bài nhưng không bắt đầu được. App xét giờ theo **mốc giờ server** đã biết gần nhất cộng thời gian trôi trên đồng hồ đơn điệu trong cùng phiên chạy, không theo giờ máy một mình. Lượt gửi lên được xếp một trong ba trạng thái: `counted` (hợp lệ cho bài giao), `personal` (không hợp lệ, giữ làm lịch sử cá nhân), `pending_verification` (chưa đủ căn cứ, §6.4). |
| E32 | **Lượt chờ xác minh:** server tự chấp nhận khi có căn cứ tin cậy; còn lại giáo viên của lớp bấm Tính / Không tính, có ghi người duyệt, thời gian, quyết định, lý do. Lượt chờ **không vào báo cáo** tới khi được chấp nhận; bị từ chối thì vẫn giữ trong lịch sử cá nhân. Quy trình tối giản, không phải hệ thống duyệt bài. |
| E33 | ~~Bỏ 2026-11-15: ngân hàng câu hỏi bị gỡ (soạn đề trong đề).~~ **Giáo viên dùng được ngân hàng câu hỏi hệ thống** ngay từ F2, cả gia sư tự do lẫn trung tâm, nhưng **chỉ nội dung admin đánh dấu cho phép tái sử dụng** (`approved` không đồng nghĩa được sao chép). Dùng bằng cách **sao chép** câu hỏi, đáp án, lời giải và media được phép vào kho của mình; bản sao độc lập, có id và chủ riêng, giữ `cloned_from`. Không sửa bản gốc. Đáp án của ngân hàng gốc không bao giờ đồng bộ xuống máy học viên. Ba quyền tách: xem, sao chép, sửa nhóm câu hỏi. |
| E34 | **Sửa nhóm câu hỏi dùng chung qua chia sẻ là copy-on-write.** Người có chia sẻ `edit` sửa được cấu trúc đề (thêm, bớt, sắp xếp). Sửa nội dung một nhóm đang dùng ở đề khác thì **server** tạo bản sao cho riêng đề này và đổi tham chiếu của đề trong cùng transaction; đề khác giữ nhóm gốc. Bản sao thuộc **không gian của đề**, không thuộc người được chia sẻ, có `cloned_from`. `exam.edit` không cấp quyền sửa nhóm gốc. Phiên bản đã xuất bản không đổi. |
| E35 | **Giáo viên tải media riêng (ảnh, âm thanh) ngay trong F2.** Media thuộc **không gian** (cá nhân hoặc trung tâm), không thuộc người tải lên; xem/sửa/xoá theo quyền trong không gian. Dùng lại R2 và Edge Function `media` hiện có, hai bucket `studybloom-media-draft` / `studybloom-media-public`, không bucket theo người hay trung tâm. Media trong đề riêng đã xuất bản **không công khai**: URL tải luôn được cấp sau khi kiểm quyền. Không xoá vật lý media đang được đề hoặc câu hỏi dùng; media của đề đã giao vẫn dùng được để làm bài và xem lại, kể cả khi giáo viên rời trung tâm. Giới hạn dung lượng, định dạng và hạn mức theo người dùng/trung tâm. |
| E36 | **Danh sách bạn cùng lớp theo từng lớp:** `classes.show_student_list`, mặc định tắt. Tắt: học viên chỉ thấy lớp và giáo viên, không lấy được danh sách qua API hay đồng bộ. Bật: chỉ tên hiển thị, không e-mail, điện thoại hay điểm. Người quản lý lớp bật/tắt; hiệu trưởng luôn thấy đủ danh sách lớp của trung tâm; học viên đã rời lớp không thấy. |
| E37 | **Hạn mức lời mời e-mail:** mặc định 50 lời mời mỗi giáo viên mỗi ngày, tính trên mọi lớp và trung tâm; admin đổi trong `app_settings`, không cần deploy. Có thêm hạn mức tổng của hệ thống và giới hạn gửi lại cho cùng một địa chỉ. Mã lớp và link mời không tính. Chỉ lần gửi được dịch vụ thư nhận mới tính hạn mức; gửi thất bại không tiêu hạn mức. Kiểm hạn mức an toàn khi nhiều yêu cầu đồng thời. |
| E38 | **Hiệu trưởng đình chỉ giảng dạy một giáo viên trong trung tâm** (F4): `org_members.status = 'suspended'`, không lưu vào `user_roles`. Khi bị đình chỉ: vẫn đăng nhập và dùng không gian cá nhân; mất quyền quản lý lớp, giao bài, tạo và sửa đề của trung tâm đó; lớp, bài giao, học viên chạy bình thường; hiệu trưởng phân giáo viên khác tiếp quản. Khôi phục thì có lại quyền trước đó, trừ quyền hiệu trưởng đã đổi trong thời gian đình chỉ. Hàm `can_*` và đồng bộ kiểm trạng thái này. |

## 3. Khái niệm

| Khái niệm | Nghĩa |
|---|---|
| **Không gian** (scope) | Nơi một tài nguyên thuộc về: **hệ thống** (nội dung MemoX do admin/editor soạn, như hiện nay), **cá nhân** (một người), hoặc **trung tâm**. |
| **Trung tâm** (organization) | Một đơn vị giảng dạy, trạng thái `active` hoặc `suspended` (E24). Có thành viên là nhân sự (hiệu trưởng, giáo viên). |
| **Lớp** (class) | Một nhóm học viên và giáo viên. Thuộc về một người (lớp cá nhân) hoặc một trung tâm. |
| **Bài giao** (exam assignment) | Một phiên bản đề giao cho một lớp (cả lớp hoặc một số học viên), có hạn hoặc không, kèm số lượt và cách tính điểm (E23). **Giáo viên của lớp thấy kết quả.** |
| **Chia sẻ** (share) | Cấp cho một người hoặc một link các quyền `view` / `take` / `edit` / `assign` trên một đề (E25). **Kết quả làm qua chia sẻ là của riêng người làm** (E7). |
| **Nguồn quyền** (access source) | Một lý do người dùng được truy cập một phiên bản đề: là chủ, kho đề trung tâm, một bài giao, một lượt chia sẻ. Một người có thể có nhiều nguồn cho cùng một đề; mất một nguồn không làm mất quyền từ nguồn khác. |
| **Quyền kho đề** | Bốn quyền hiệu trưởng cấp cho một giáo viên trên toàn bộ đề của trung tâm: xem, thêm, sửa, xoá (E8). |
| **Quyền** (capability) | Một việc cụ thể trong một phạm vi, ví dụ `class.assign` trên lớp A. Menu và nút hiện theo quyền. |

## 4. Ba trục quyền

| Trục | Ví dụ | Lưu ở | Kiểm bằng |
|---|---|---|---|
| Hệ thống (đang có) | `super_admin`, `admin`, `editor`, thêm `teacher` (E15, E21) | `user_roles` | `is_admin()`, `is_content_editor()`, `has_role()` |
| Trung tâm | hiệu trưởng (`owner`), giáo viên (`teacher`) của trung tâm X | `org_members` | `org_role(org_id)` |
| Lớp | giáo viên, học viên của lớp A | `class_members` + `class_member_periods` | `is_class_teacher`, `is_class_student` |
| Tài nguyên | đề E chia cho người B, cho link | `exam_shares` | các hàm `can_*_exam` |

- **EDU-ROLE-01.** Vai trò trung tâm và vai trò lớp **không** vào `user_roles`. Vai trò hệ thống `teacher` chỉ có nghĩa "được tạo lớp cá nhân và soạn đề cá nhân", không cho quyền gì trong một lớp hay trung tâm cụ thể. Admin cấp và thu hồi `teacher` qua `admin_grant_role` / `admin_revoke_role` như `editor`.
- **EDU-ROLE-02 (E29).** Học viên thuộc trung tâm **qua lớp**, không là thành viên trung tâm, trong phạm vi F1–F5. "Học viên của trung tâm" (quan hệ hành chính) và "học viên đang trong một lớp" là hai khái niệm khác nhau; giai đoạn này chỉ mô hình cái thứ hai.
- **EDU-ROLE-03.** Một người giữ được nhiều vai trò ở nhiều phạm vi cùng lúc.
- **EDU-ROLE-04 (E17).** Các hàm `can_*` không trả đúng chỉ vì là admin. Admin xem dữ liệu trung tâm qua RPC `admin_get_org*` riêng, chỉ đọc, **mỗi lần gọi ghi một dòng `admin_audit_logs`**.
- **EDU-ROLE-05.** **Quyền giáo viên trên lớp của trung tâm phụ thuộc tư cách nhân sự đang hoạt động của trung tâm.** Giáo viên không còn trong `org_members`, hoặc đang bị đình chỉ (E38), thì không còn quyền giáo viên ở mọi lớp thuộc trung tâm, dù dòng `class_members` còn hay không (§6.1).
- **EDU-ROLE-06. Ba thao tác khác nhau, không thay nhau:**

  | Thao tác | Người làm | Tác động |
  |---|---|---|
  | Thu hồi vai trò `teacher` (E30) | admin MemoX | không tạo đề/lớp cá nhân mới; cái đã có vẫn quản lý được |
  | Đình chỉ giảng dạy trong trung tâm (E38) | hiệu trưởng | mất quyền quản lý lớp, giao bài, soạn/sửa đề **của trung tâm đó**; không gian cá nhân không đổi |
  | Khoá tài khoản (có sẵn) | admin MemoX | không dùng được tài khoản (`admin_deactivate_user`) |

## 5. Schema đề xuất

Phác thảo để duyệt, chưa phải migration. Cột thời gian và cột audit lược bớt.

### 5.1 Trung tâm

```sql
organizations (
  id uuid pk,
  name text,
  status text not null default 'active' check (status in ('active', 'suspended')),   -- E24
  allow_copy_on_leave boolean not null default true,                                   -- E2, E26
  created_by uuid
)

org_members (
  org_id uuid references organizations on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text check (role in ('owner', 'teacher')),         -- owner = hiệu trưởng
  library_view boolean not null default true,              -- E8; owner luôn có đủ
  library_create boolean not null default false,
  library_edit boolean not null default false,             -- sửa đề người khác soạn (E9)
  library_delete boolean not null default false,           -- xoá đề người khác soạn
  class_create boolean not null default false,             -- E15
  status text not null default 'active' check (status in ('active', 'suspended')),   -- E38, chỉ có nghĩa với teacher
  suspended_at timestamptz, suspended_by uuid,
  check (not (library_create or library_edit or library_delete) or library_view),
  check (role = 'teacher' or status = 'active'),          -- không đình chỉ hiệu trưởng
  primary key (org_id, user_id)
)

-- E26: quyền sao chép sau khi rời, không phải quyền đọc trung tâm
org_copy_grants (
  org_id uuid references organizations on delete cascade,
  user_id uuid references auth.users on delete cascade,
  expires_at timestamptz not null,                         -- lúc rời + 30 ngày
  revoked_at timestamptz, revoked_by uuid,
  primary key (org_id, user_id)
)
```

Luật trung tâm:

- **ORG-01. Luôn có hiệu trưởng.** Trigger trên `org_members` chặn xoá hoặc hạ vai trò `owner` cuối cùng của một trung tâm, kể cả khi xoá đến từ cascade của `auth.users`. Hệ quả: `admin_delete_user` báo lỗi rõ khi tài khoản là hiệu trưởng cuối cùng của một trung tâm, và admin phải chuyển quyền trước bằng `admin_transfer_org_owner` (có audit). Vô hiệu hoá (ban) tài khoản hiệu trưởng cuối cùng vẫn được, nhưng trang quản trị đánh dấu trung tâm "không có hiệu trưởng hoạt động" để admin gán người khác.
- **ORG-02. Rời trung tâm** (tự rời hoặc bị xoá) trong **một transaction**: xoá dòng `org_members`; đóng `class_member_periods` và đặt `left_at` cho mọi dòng giáo viên của người đó ở lớp thuộc trung tâm; tạo `org_copy_grants` nếu `allow_copy_on_leave` (E26); ghi audit.
- **ORG-03.** Trung tâm chỉ tạo qua `admin_create_organization` (E11). Đổi `status` chỉ qua RPC admin, có audit.
- **ORG-04 (E38).** Đình chỉ và khôi phục giáo viên chỉ qua RPC của hiệu trưởng, có audit. Đình chỉ không đụng tới `class_members` (khôi phục thì quyền về như cũ); quyền tắt vì `is_class_teacher` và các hàm kho đề kiểm `status = 'active'`. Bốn quyền kho đề và quyền tạo lớp giữ nguyên trong lúc đình chỉ; hiệu trưởng đổi được, và khôi phục thì theo giá trị đang có.
- **ORG-05. Đổi tên trung tâm** (chủ dự án, 2026-12-12). Hiệu trưởng đổi tên trung tâm của mình khi trung tâm đang hoạt động (E24); admin MemoX đổi được mọi trung tâm, kể cả trung tâm đình chỉ (`admin-platform.md` ADM-ORG-01). Một RPC cho cả hai (`fc_organizations_rename_organization`): tên 1–120 ký tự sau khi cắt khoảng trắng hai đầu, tên không đổi thì không ghi; mỗi lần đổi ghi audit `org.renamed` (tên cũ/mới), kể cả khi hiệu trưởng đổi. Giáo viên và người ngoài không đổi được. Màn của hiệu trưởng làm khi có khu hiệu trưởng (`SCR-O-ORG-HOME`).

### 5.2 Lớp và lịch sử thành viên

```sql
classes (
  id uuid pk,
  owner_user_id uuid references auth.users,               -- lớp cá nhân (E1)
  owner_org_id uuid references organizations,             -- lớp của trung tâm
  name text,
  join_code text unique, join_code_enabled boolean not null default true,   -- E10
  show_student_list boolean not null default false,       -- E36
  archived_at timestamptz,
  check (num_nonnulls(owner_user_id, owner_org_id) = 1)
)

-- Trạng thái hiện tại: một dòng mỗi người mỗi lớp
class_members (
  class_id uuid references classes on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text check (role in ('teacher', 'student')),
  left_at timestamptz,                                    -- null = đang trong lớp
  primary key (class_id, user_id)
)

-- Lịch sử: mỗi lần vào lớp một dòng; rời rồi vào lại có thêm dòng mới
class_member_periods (
  id uuid pk,
  class_id uuid references classes on delete cascade,
  user_id uuid references auth.users on delete cascade,
  role text check (role in ('teacher', 'student')),
  joined_via text check (joined_via in ('code', 'link', 'email', 'teacher', 'creator')),
  joined_at timestamptz not null default now(),            -- giờ server
  left_at timestamptz
)
-- Chỉ một kỳ đang mở mỗi người mỗi lớp: unique (class_id, user_id) where left_at is null.
```

**Lớp đã lưu trữ** (`archived_at`): chỉ đọc. Không thêm học viên, không mời, không giao bài, không đổi cài đặt; giáo viên, hiệu trưởng và học viên vẫn xem kết quả cũ; học viên không bắt đầu lượt mới cho bài giao của lớp. Bỏ lưu trữ thì dùng tiếp như cũ. Các hàm ghi ở §6.1 kiểm `archived_at is null`.

`class_members` trả lời "bây giờ ai trong lớp" cho RLS và đồng bộ; `class_member_periods` trả lời "ai trong lớp lúc nào" để xét quyền nhận bài (E22) và tính hợp lệ của lượt làm (§6.4). Hai bảng cập nhật cùng transaction trong RPC vào/rời lớp.

### 5.3 Đề, nhóm câu hỏi và chủ sở hữu

```sql
-- Cả hai null = nội dung hệ thống (mọi dòng hiện nay); không cần di chuyển dữ liệu.
alter table exams           add owner_user_id uuid, add owner_org_id uuid,
                            add archived_at timestamptz,
                            add check (num_nonnulls(owner_user_id, owner_org_id) <= 1);
alter table question_groups add owner_user_id uuid, add owner_org_id uuid, add check (...);
-- E18: bỏ unique toàn bảng trên exams.code, thay bằng unique theo (chủ, code).
-- question_groups.cloned_from đã có: dùng cho sao chép giữa không gian (§7).

-- E33: chỉ có nghĩa với nhóm hệ thống; admin bật để giáo viên sao chép được
alter table question_groups add reusable_by_teachers boolean not null default false;

-- E35: media có chủ như đề; cả hai null = media hệ thống (mọi dòng hiện nay)
alter table media_assets add owner_user_id uuid, add owner_org_id uuid, add check (...);

-- E35: hạn mức dung lượng theo không gian, cập nhật cùng transaction với complete-upload
media_quota_usage (
  owner_user_id uuid unique, owner_org_id uuid unique,    -- một dòng mỗi chủ
  used_bytes bigint not null default 0 check (used_bytes >= 0),
  check (num_nonnulls(owner_user_id, owner_org_id) = 1)
)
-- Giới hạn (byte mỗi người, mỗi trung tâm) nằm trong app_settings; loại tệp và cỡ tệp vẫn theo media_type_rules.
-- Giữ chỗ khi xin URL tải lên bằng một câu `update … set used_bytes = used_bytes + n where used_bytes + n <= limit
-- returning` (an toàn khi tải đồng thời); complete-upload điều chỉnh theo cỡ thật, upload hỏng hoặc hết hạn thì trả lại
-- (dọn cùng media_cleanup_tasks hiện có); xoá hay sao chép media cộng/trừ trong cùng transaction. Một việc đối soát định kỳ
-- so used_bytes với tổng size_bytes của media_assets theo chủ và sửa lệch.
```

**Danh sách bạn cùng lớp (E36)** không đồng bộ `class_members`: đọc qua một projection chỉ có cột công khai (`class_roster`: `class_id`, `user_id`, tên hiển thị), do RPC hoặc luồng đồng bộ trả về khi `can_view_class_roster` đúng. Không có cột e-mail, vai trò hay ngày vào lớp trong projection, nên không có gì để lọc ở client.

**Media riêng (E35):** luồng tải lên giữ như hiện nay (xin URL → PUT lên R2 → `complete-upload`), Edge Function kiểm thêm quyền soạn trong không gian đích và hạn mức. Media của không gian cá nhân/trung tâm **luôn ở bucket draft (riêng tư)**, kể cả khi đề đã xuất bản; chỉ media hệ thống mới sao sang bucket công khai như hiện nay. Học viên tải media của đề riêng qua URL ký sẵn do function cấp sau khi kiểm `can_read_media` (quyền tải phiên bản, §5.7), đúng lúc tải đề về máy (`offline-sync.md` D4, D7). Xoá media chỉ xoá metadata và tệp khi không còn đề, phiên bản đã xuất bản hay câu hỏi nào tham chiếu; media của phiên bản đã giao không bao giờ bị xoá vật lý khi bài giao còn kết quả.

### 5.4 Lời mời vào lớp

```sql
class_invites (
  id uuid pk,
  class_id uuid references classes on delete cascade,
  kind text check (kind in ('link', 'email')),
  token_hash text unique,                                 -- link: chỉ lưu hash của token
  invitee_user_id uuid references auth.users on delete cascade,   -- e-mail, người đã có tài khoản
  email_hash text,                                        -- e-mail, người chưa có tài khoản
  expires_at timestamptz, max_uses integer, used_count integer not null default 0,
  accepted_at timestamptz,                                -- chỉ lời mời e-mail: lúc người được mời bấm nhận
  revoked_at timestamptz,
  created_by uuid,
  check (kind = 'email' or accepted_at is null)
)

-- Link mời dùng được nhiều lần: mỗi lần vào lớp bằng link là một dòng (lịch sử đầy đủ)
class_invite_uses (
  id uuid pk,
  invite_id uuid references class_invites on delete cascade,
  user_id uuid references auth.users on delete cascade,
  used_at timestamptz not null default now()
)
-- max_uses là số NGƯỜI khác nhau đã dùng link (chủ dự án 2026-11-14): used_count = count(distinct user_id).
-- Người đã từng dùng link rồi rời lớp thì vào lại bằng đúng link đó được khi link còn hạn và chưa thu hồi,
-- không tốn thêm lượt; mỗi lần vẫn thêm một dòng. Người mới chỉ vào được khi used_count < max_uses, kiểm trong
-- cùng transaction với việc thêm thành viên, có khoá theo invite_id.
```

Mời bằng e-mail đi qua Edge Function `class-invite`, vì cần service role để biết e-mail đã có tài khoản chưa:

- **Đã có tài khoản:** tạo lời mời chờ với `invitee_user_id`; học viên thấy trong app và bấm nhận (E14). Không gọi `inviteUserByEmail`: các nguồn về hành vi của hàm này với e-mail đã đăng ký không thống nhất (có nơi báo lỗi, có nơi báo không lỗi), nên không dựa vào nó để phân biệt; F3 kiểm lại trên project thật.
- **Chưa có tài khoản:** gọi `inviteUserByEmail` (E20), tạo lời mời chờ với `email_hash`. Sau khi người đó đặt mật khẩu, lời mời được gắn vào tài khoản theo e-mail và học viên bấm nhận.
- **Giáo viên luôn nhận cùng một câu trả lời** ("đã gửi lời mời") ở cả hai trường hợp, để không lộ ai có tài khoản. Hạn mức theo E37: function giữ một bảng đếm `invite_quota(user_id, day, sent)`, tăng bằng một câu `update … where sent < limit returning` (an toàn khi đồng thời), giảm lại khi dịch vụ thư báo lỗi; hạn mức tổng của hệ thống và giới hạn gửi lại cho cùng `email_hash` (ví dụ một lần mỗi 24 giờ) kiểm cùng chỗ. SMTP mặc định của Supabase gửi rất ít thư mỗi giờ: trước khi dùng thật phải gắn SMTP riêng trong cấu hình Auth (việc của chủ dự án ở dashboard). Link trong thư đi qua `/auth/callback` như các thư hiện có.
- **Link mời và mã lớp** cần đăng nhập: mở link khi chưa đăng nhập thì qua đăng nhập/đăng ký với `next` rồi quay lại RPC `join_class_by_token` / `join_class_by_code`.

### 5.5 Bài giao

```sql
class_assignments (
  id uuid pk,
  class_id uuid references classes on delete cascade,
  version_id uuid not null references exam_versions,      -- cố định phiên bản lúc giao
  mode text check (mode in ('practice', 'mock')),
  scope text not null check (scope in ('class', 'targets')),   -- cả lớp hoặc một số học viên (E22)
  opens_at timestamptz, due_at timestamptz,
  max_attempts integer check (max_attempts > 0),          -- null = không giới hạn (E23)
  grading_policy text not null check (grading_policy in ('first', 'highest', 'latest')),
  revoked_at timestamptz,
  created_by uuid
)
-- Mặc định khi tạo (E23): practice → max_attempts null, 'highest'; mock → 1, 'first'.

-- Chỉ dùng khi scope = 'targets'. Mỗi lần thêm một học viên vào đích là một kỳ; bỏ ra rồi thêm lại thì có kỳ mới.
class_assignment_targets (
  id uuid pk,
  assignment_id uuid references class_assignments on delete cascade,
  user_id uuid references auth.users on delete cascade,
  added_at timestamptz not null default now(),            -- giờ server
  removed_at timestamptz
)
-- Một kỳ đang mở mỗi người mỗi bài: unique (assignment_id, user_id) where removed_at is null. Không sửa hay xoá kỳ cũ.

alter table exam_attempts
  add assignment_id uuid references class_assignments,   -- chỉ đặt lúc tạo, không đổi về sau
  add assignment_status text check (assignment_status in ('counted', 'personal', 'pending_verification')),   -- E31
  add assignment_note text,                               -- lý do không tính / chờ xác minh
  add started_server_time timestamptz,                    -- E31: giờ server app ước lượng lúc bắt đầu; chỉ để hiển thị, KHÔNG là căn cứ
  add registered_at timestamptz,                          -- giờ server ghi khi lượt được đăng ký lúc có mạng (§6.4.1)
  add verified_by uuid, add verified_at timestamptz,      -- E32: giáo viên duyệt lượt chờ
  add received_at timestamptz;                            -- giờ server nhận lượt (E27); thứ tự cấp suất làm bài (E23)
```

### 5.6 Chia sẻ đề

```sql
exam_shares (
  id uuid pk,
  exam_id uuid references exams on delete cascade,
  grantee_user_id uuid references auth.users on delete cascade,
  link_token_hash text unique,
  can_view boolean not null default true,                  -- E25: bốn quyền độc lập
  can_take boolean not null default false,
  can_edit boolean not null default false,
  can_assign boolean not null default false,
  expires_at timestamptz, revoked_at timestamptz,
  created_by uuid,
  check (num_nonnulls(grantee_user_id, link_token_hash) = 1),
  check (link_token_hash is null or not (can_edit or can_assign)),  -- E25: link chỉ view/take
  check (can_view or not (can_take or can_edit or can_assign))       -- mọi quyền khác đều kèm quyền xem
)

-- Người dùng mở link chia sẻ và đã đăng nhập: một dòng mỗi người
exam_share_redemptions (
  share_id uuid references exam_shares on delete cascade,
  user_id uuid references auth.users on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (share_id, user_id)
)
```

Link chia sẻ không gắn tài khoản nên không tự sinh quyền. Mở link → đăng nhập/đăng ký nếu cần → RPC `redeem_exam_share(token)` kiểm token, hạn, thu hồi rồi tạo `exam_share_redemptions`; từ đó người dùng có nguồn quyền "chia sẻ qua link". Thu hồi hoặc hết hạn link thì mọi nguồn quyền sinh từ nó mất cùng lúc.

### 5.7 Quyền tải phiên bản đề (dẫn xuất)

Quyền tải tính **theo phiên bản**, không theo đề: một bài giao phiên bản 1 không được mở đường tới nội dung và đáp án của phiên bản 2.

```sql
exam_version_access (
  user_id uuid,
  version_id uuid references exam_versions,
  exam_id uuid,                                           -- để tra nhanh; luôn = exam_versions.exam_id
  source_kind text check (source_kind in ('manager', 'org_library', 'assignment', 'share', 'share_link', 'attempt')),
  source_id uuid not null,                                -- xem bảng dưới
  active boolean not null default true,                   -- false: không tải mới, nhưng giữ để tra lịch sử
  primary key (user_id, version_id, source_kind, source_id)
)
```

| Nguồn | `source_id` | Phiên bản được cấp |
|---|---|---|
| `manager` (người quản lý đề, §6.2) | id của đề | mọi phiên bản đã xuất bản của đề; bản nháp chỉ đọc qua RPC soạn đề, không bao giờ đồng bộ |
| `org_library` (giáo viên có `library_view`) | id của trung tâm | như `manager` |
| `assignment` | id bài giao | **đúng** `class_assignments.version_id`, chỉ cho học viên được giao (§6.3) |
| `share` / `share_link` (`can_view` hoặc `can_take`) | id chia sẻ | phiên bản đang xuất bản (`unpublished_at is null`, không `trial`). Chủ đề xuất bản bản mới thì dòng chuyển sang bản mới (E25) |
| `attempt` | id lượt làm | phiên bản của mọi lượt người đó đã có, để xem lại sau khi mất các nguồn khác (E27). **Chỉ tạo cho lượt có căn cứ quyền** (§6.4.2); lượt không có căn cứ bị từ chối nên không bao giờ sinh dòng này |

Luật:

- Trigger duy trì bảng từ các bảng gốc (đề, phiên bản, thành viên, bài giao, đích giao, chia sẻ, lượt làm, trạng thái trung tâm và thành viên); không client nào ghi. Thu hồi một nguồn chỉ xoá dòng của nguồn đó.
- **Ba quyền tách nhau:** *đọc lịch sử* (xem kết quả và xem lại lượt đã có), *tải nội dung mới* (một phiên bản chưa có trên máy), *bắt đầu lượt mới*. Bảng này chỉ quyết định hai quyền đầu; bắt đầu lượt mới do §6.4 quyết định.
- **Đình chỉ không xoá quyền đọc (E24, E38):** khi trung tâm `suspended`, mọi dòng `manager`, `org_library`, `share`, `share_link` của đề trung tâm đó và mọi dòng `assignment` của lớp thuộc trung tâm đó chuyển `active = false` thay vì bị xoá; khi chỉ một giáo viên bị đình chỉ, chỉ các dòng `manager` và `org_library` của người đó ở trung tâm đó chuyển `false`. Hiệu trưởng và giáo viên vẫn đọc lịch sử qua RPC quản lý (không qua đồng bộ, §9). Dòng `attempt` không bao giờ chuyển `false` vì đình chỉ, nên học viên có lượt đang làm hoặc đã làm vẫn giữ nội dung phiên bản đó và nộp được lượt đang dở. Mở lại thì `active = true` như cũ.
- **Hai câu hỏi khác nhau, hai hàm khác nhau (§6.2):** `can_download_version` (có ít nhất một dòng `active = true`) quyết định mọi đường **cấp nội dung**: đồng bộ (§9) và URL ký cho media (`can_read_media`). `can_view_version` (có bất kỳ dòng nào, kể cả `active = false`) chỉ dùng cho **đọc lịch sử qua RPC** (màn quản lý, kết quả); nó không bao giờ cấp nội dung hay URL media. Phiên bản có lượt làm vẫn tải được vì dòng `attempt` luôn `active` (E27).

### 5.8 Lý do chọn

- **Hai cột chủ sở hữu** thay vì `owner_kind` + `owner_id`: có khoá ngoại thật, `check` kiểm "đúng một chủ".
- **Bảng chia sẻ riêng cho từng loại tài nguyên** thay vì `resource_shares` chung: có khoá ngoại tới tài nguyên, xoá đề không để lại dòng mồ côi.
- **Bốn quyền chia sẻ là bốn cột boolean** thay vì một giá trị: E25 cho kết hợp tự do; một cột `text[]` cũng được nhưng boolean cho `check` và index đơn giản hơn.
- **Giao bài tách khỏi chia sẻ:** luật hiển thị kết quả khác nhau (E7).
- **Số lượt và cách tính điểm trên bài giao:** cùng một phiên bản đề giao được cho nhiều lớp với chính sách khác nhau mà không nhân bản đề (E23).
- **Lịch sử thành viên tách bảng:** khoá chính `(class_id, user_id)` không giữ được nhiều lần rời rồi vào lại.
- **Bảng quyền tải phiên bản dẫn xuất** thay vì suy quyền mỗi lần đồng bộ: giới hạn đúng phiên bản, truy được vì sao một người thấy một phiên bản, và thu hồi đúng một nguồn. Cái giá: trigger phải test đủ mọi đường (§12). F0 so với cách viết thẳng truy vấn trong Sync Streams (§9).

## 6. Kiểm quyền: một cửa trong SQL

Mỗi câu hỏi "được làm gì với cái này" là **một hàm SQL**. Policy RLS và RPC chỉ gọi hàm. Theo mẫu `is_admin()` hiện có: `security definer`, `stable`, `set search_path = ''`, chỉ `authenticated` được `execute`; trong policy bọc `(select public.fn(...))`. Mọi hàm ghi (tạo, sửa, giao, mời) kiểm thêm **trung tâm sở hữu đang `active`** (E24); hàm đọc lịch sử thì không.

### 6.1 Trung tâm và lớp

| Hàm | Đúng khi |
|---|---|
| `org_role(org_id) → text` | vai trò hiện tại của người gọi trong trung tâm, hoặc null |
| `is_class_teacher(class_id)` | lớp cá nhân: là chủ lớp hoặc giáo viên đang trong lớp. Lớp của trung tâm: (là giáo viên đang trong lớp **và** là thành viên trung tâm với `status = 'active'`, EDU-ROLE-05, E38) **hoặc** là `owner` của trung tâm |
| `can_view_class_roster(class_id)` | `is_class_teacher`; hoặc học viên đang trong lớp và `show_student_list` bật (E36). Học viên chỉ nhận tên hiển thị. |
| `is_class_student(class_id)` | là học viên đang trong lớp |
| `can_manage_class(class_id)` | quản trị cả lớp (đổi tên, lưu trữ, xoá, phân giáo viên): chủ lớp cá nhân, hoặc `owner` của trung tâm sở hữu lớp |
| `can_manage_class_members(class_id)` | thêm/bớt học viên, tạo/thu hồi mã lớp và link mời, mời bằng e-mail: `is_class_teacher` |
| `can_update_class_settings(class_id)` | đổi cài đặt lớp như `show_student_list`: `is_class_teacher` |

Mọi hàm ghi của lớp (ba hàm trên, giao bài) còn đòi lớp chưa lưu trữ và trung tâm sở hữu `active`.
| `can_create_class(org_id)` | `org_id` null: có vai trò hệ thống `teacher`. Có `org_id`: `owner`, hoặc giáo viên có `class_create`; trung tâm `active`. Người tạo tự thành giáo viên của lớp. |

### 6.2 Đề

"Người quản lý đề": nội dung hệ thống → editor/admin như hiện nay; đề cá nhân → chủ (không cần còn vai trò `teacher`, E30); đề trung tâm → `owner` của trung tâm và người soạn khi còn là thành viên `active`. Mọi quyền kho đề của giáo viên trung tâm cũng cần `status = 'active'` (E38).

| Hàm | Đúng khi |
|---|---|
| `can_download_version(version_id)` | được **nhận nội dung mới** của phiên bản (đồng bộ, URL media): có dòng `exam_version_access` **`active = true`** của người gọi (§5.7); hoặc phiên bản hệ thống đã xuất bản |
| `can_view_version(version_id)` | được **đọc lịch sử** của phiên bản qua RPC (kết quả, màn quản lý): có bất kỳ dòng `exam_version_access` nào của người gọi, kể cả `active = false`; hoặc phiên bản hệ thống. Không cấp nội dung hay media. |
| `can_view_exam(exam_id)` | người quản lý đề; giáo viên `active` có `library_view` (đề trung tâm); hoặc chia sẻ còn hạn có `can_view`. Chỉ cho xem **thông tin đề** trong kho; nội dung phiên bản đi qua `can_view_version` |
| `can_create_personal_exam()` | có vai trò `teacher` (E21). Chỉ dùng cho **tạo mới**; quản lý đề đã có không xét vai trò (E30). |
| `can_create_org_exam(org_id)` | `owner`, hoặc giáo viên có `library_create`; trung tâm `active` |
| `can_edit_exam(exam_id)` | người quản lý đề; hoặc giáo viên có `library_edit` (đề trung tâm); hoặc chia sẻ có `can_edit` |
| `can_delete_exam(exam_id)` | người quản lý đề; hoặc giáo viên có `library_delete`. Chia sẻ không bao giờ cho xoá. |
| `can_share_exam(exam_id)` | chỉ người quản lý đề (E25: không chia sẻ lại) |
| `can_assign_exam(version_id, class_id)` | **Phiên bản giao được:** không `trial`, đã xuất bản và đang hiệu lực (`unpublished_at is null`), đề chưa lưu trữ. **Người giao:** `is_class_teacher(class_id)`, lớp chưa lưu trữ, trung tâm `active`, **và** một trong: là người quản lý đề; đề trung tâm cùng trung tâm với lớp và có `library_view`; chia sẻ cho chính tài khoản đó còn hạn có `can_assign`; đề hệ thống. Có quyền xem hay làm không đủ để giao. Bài đã giao trước khi phiên bản ngừng hiệu lực vẫn chạy (E25). |
| `can_take_exam(version_id)` | lượt **không thuộc bài giao**: phiên bản hệ thống đã xuất bản; hoặc chia sẻ còn hạn có `can_take` và phiên bản đang hiệu lực; hoặc người quản lý đề (làm thử). Làm bài **được giao** đi qua §6.4, không qua hàm này. |
| `can_view_attempt(attempt_id)` | là người làm; hoặc lượt có `assignment_status` là `counted` hoặc `pending_verification` và người gọi là `is_class_teacher` của lớp được giao. Không xét học viên còn trong lớp (E12). |

Nhóm câu hỏi và media (E33–E35):

| Hàm | Đúng khi |
|---|---|
| `can_view_question_group(group_id)` | nhóm hệ thống: `is_content_editor()`, hoặc `reusable_by_teachers` và người gọi soạn được đề ở đâu đó (vai trò `teacher`, hoặc `library_create` ở một trung tâm `active`). Cá nhân: là chủ. Trung tâm: `owner`, hoặc giáo viên `active` có `library_view`. |
| `can_clone_question_group(group_id, target_scope)` | `can_view_question_group` và người gọi soạn được trong không gian đích. Nhóm hệ thống không có `reusable_by_teachers` thì không. |
| `can_edit_question_group(group_id)` | sửa **nhóm gốc** từ ngân hàng câu hỏi: nhóm hệ thống: editor/admin như hiện nay. Cá nhân: là chủ. Trung tâm: `owner`, người soạn `active`, hoặc giáo viên có `library_edit`. Chia sẻ `edit` của đề **không** cho quyền này (E34). |
| `can_edit_exam_group(exam_id, group_id)` | sửa nhóm **trong ngữ cảnh một đề** (RPC `save_exam_group`): `can_edit_exam(exam_id)` và nhóm thuộc đề. RPC áp copy-on-write theo QB-03. |
| `can_upload_media(scope, exam_id?)` | còn hạn mức (E35) **và** một trong: tạo được đề trong không gian đó; hoặc `can_edit_exam(exam_id)` với một đề có sẵn của không gian đó (người bị thu hồi `teacher` vẫn thêm media cho đề cá nhân đã có, E30) |
| `can_read_media(media_id, exam_id?)` | cấp URL ký khi một trong: media hệ thống đã xuất bản; quản lý được kho media của không gian sở hữu (tạo đề được ở đó, hoặc người quản lý đề của không gian); **`can_edit_exam(exam_id)` và media đang được bản nháp hay phiên bản của đúng đề đó dùng** (người có chia sẻ `edit` xem trước media của đề mình sửa, không xem cả kho của chủ); hoặc media nằm trong một phiên bản người gọi **`can_download_version`**. Dòng quyền `active = false` không cấp URL. |

### 6.3 Quyền nhận bài giao (E22)

Xét theo **kỳ thành viên** (`class_member_periods`), không theo "đang trong lớp". Gọi P là kỳ học viên của U ở lớp C, A là bài giao chưa thu hồi của C, mọi mốc là giờ server.

- `scope = 'class'`: P **cấp** A khi P bắt đầu trước lúc A được tạo, hoặc P bắt đầu sau đó trong lúc A **chưa quá hạn hoặc không có hạn**; và P chưa kết thúc trước lúc A được tạo.
- `scope = 'targets'`: P cấp A khi U có **một kỳ đích** của A (`[added_at, removed_at)`) giao với P. Kỳ đích đang mở cộng kỳ thành viên đang mở mới cho "được giao bây giờ".

**U được giao A bây giờ** (thấy bài, bắt đầu lượt mới) khi **kỳ đang mở** của U cấp A. Kỳ cũ không cho nhận lại: học viên rời lớp rồi vào lại sau hạn của bài cũ thì kỳ mới không cấp bài đó, dù kỳ cũ từng cấp. Kết quả đã `counted` trong kỳ cũ vẫn giữ (E12).

**Báo cáo hoàn thành** của giáo viên đếm, cho mỗi bài, những học viên có ít nhất một kỳ cấp bài đó; học viên không có kỳ nào cấp bài không hiện là "chưa làm".

### 6.4 Lượt làm của bài giao

Lượt làm được tạo và chấm trên máy (E5), rồi tải lên qua `exam_save_attempt`. RPC hiện tại chỉ kiểm người làm, phiên bản và bản thử; nó phải thêm phần sau. Khi lượt mang `assignment_id`, server kiểm **lúc nhận**:

1. `assignment_id` chỉ được đặt khi tạo lượt; trigger chặn đổi về sau (không biến lượt cá nhân thành lượt của lớp hay ngược lại).
2. Bài giao tồn tại; `version_id` của lượt **bằng** `version_id` của bài giao; `mode` của lượt **bằng** `mode` của bài giao (một lượt luyện tập không tính cho bài thi thử và ngược lại).
3. `user_id` của lượt là chính người gọi và có một kỳ thành viên cấp bài đó (§6.3).
4. Lượt bắt đầu trong lúc kỳ đó còn mở, bài chưa thu hồi, lớp chưa lưu trữ, trung tâm chưa đình chỉ (lượt bắt đầu trước các mốc đó vẫn được nộp, E24, E27).
5. Lượt bắt đầu không trước `opens_at`. Nộp sau `due_at` vẫn nhận và đánh dấu nộp muộn.
6. Còn suất: số lượt đã `counted` của người đó cho bài giao nhỏ hơn `max_attempts`. Suất cấp theo **thứ tự server nhận** (`received_at`, rồi `id`), trong một transaction có khoá theo `(assignment_id, user_id)` để hai lượt đến cùng lúc không cùng lấy một suất. Lượt đã `counted` không bao giờ đổi trạng thái vì một lượt đến sau. Lượt vượt suất (thường do làm offline trên nhiều máy) vẫn lưu, thành `personal`.

Điều kiện 4 và 5 xét theo §6.4.1, vì giờ bắt đầu do máy báo không phải căn cứ.

Các điều kiện này chỉ xét lượt đã có căn cứ quyền (§6.4.2); lượt không có căn cứ bị từ chối trước đó. Đạt cả sáu: `counted`. Vi phạm rõ ràng (sai phiên bản, không được giao, vượt số lượt, bắt đầu chắc chắn trước giờ mở hoặc sau khi bị thu hồi): `personal`, `assignment_note` ghi lý do. Không đủ căn cứ để quyết điều kiện 4 hoặc 5: `pending_verification`. Ở cả hai trường hợp sau, lượt **vẫn lưu**, học viên thấy thông báo, lượt không vào báo cáo lớp (E27, E32). `received_at` luôn do server đặt.

#### 6.4.1 Xác minh thời điểm bắt đầu (E31, E32)

**Mọi giờ do máy gửi lên đều không phải căn cứ**, kể cả `started_server_time`: mốc giờ server cộng đồng hồ đơn điệu chỉ chống người dùng chỉnh giờ máy trong giao diện, còn một app bị sửa vẫn gửi được bất kỳ con số nào. Server chỉ tự quyết dựa trên dữ kiện **do server ghi**:

- **Lượt đăng ký lúc có mạng.** Khi bắt đầu một lượt bài giao mà có mạng, app gọi RPC `register_assignment_attempt(attempt_id, assignment_id)`; server kiểm điều kiện 2–5 ngay lúc đó và ghi `registered_at`. Lượt này được xét theo `registered_at`.
- **Không có mốc nào cần xét.** Lượt bắt đầu offline (không có `registered_at`) vẫn tự được chấp nhận khi điều kiện 4 và 5 đúng **với mọi thời điểm** từ lúc bài được giao cho người đó tới `received_at`: không có `opens_at` sau lúc giao, và không có thu hồi, đình chỉ, lưu trữ hay kết thúc kỳ thành viên nào trước `received_at`. Đây là trường hợp thường gặp, và nó chỉ dùng giờ server.
- **Còn lại là `pending_verification`:** lượt offline mà trong khoảng đó có một mốc làm điều kiện 4 hoặc 5 có thể sai. Giáo viên của lớp thấy danh sách lượt chờ trong màn bài giao, bấm Tính (thành `counted`, nếu còn suất) hoặc Không tính (thành `personal`), kèm lý do tuỳ chọn; ghi `verified_by`, `verified_at` và audit. Màn hiện kèm giờ máy và `started_server_time` để giáo viên tham khảo, ghi rõ là dữ liệu do máy báo.

App vẫn dùng mốc giờ server trên máy để khoá nút bắt đầu trước `opens_at` (E31): đó là trải nghiệm, không phải bằng chứng. `started_at` (giờ máy) vẫn lưu để hiển thị cho học viên.

**Đổi chính sách tính điểm sau khi đã có bài nộp** (E23): cho đổi. Báo cáo không lưu điểm đã tính mà tính lại từ các lượt `counted` lúc đọc, nên đổi chính sách thì báo cáo đổi theo; lần đổi ghi audit và màn bài giao hiện "chính sách đã đổi lúc …". Giảm `max_attempts` không chuyển lượt đã `counted` thành `personal`.

### 6.5 Ghi chú

- **E4 nằm ở `can_view_attempt`.** Hiệu trưởng thấy lượt làm vì là `owner` của trung tâm sở hữu lớp được giao, không vì học viên "thuộc" trung tâm.
- **RPC `editor_*` hiện có** kiểm `is_content_editor()`; `editor_publish_exam` và `editor_delete_exam` chỉ cho admin. Không chỉ đổi hàm kiểm quyền: vòng đời đề theo không gian ở §7.
- **Hiệu năng:** index theo cột các hàm tra: `class_members (user_id, class_id)`, `class_member_periods (class_id, user_id)`, `org_members (user_id, org_id)`, `classes (owner_org_id)`, `class_assignments (class_id)`, `exam_attempts (assignment_id)`, `exam_version_access (user_id, version_id) where active`, `exam_shares (grantee_user_id)`.

## 7. Vòng đời đề và ngân hàng câu hỏi theo không gian

Hiện tại chỉ có nội dung hệ thống: editor soạn bản nháp, chỉ admin xuất bản (`editor_publish_exam`) và chỉ admin xoá đề chưa từng xuất bản (`editor_delete_exam`); từng câu hỏi đi Draft → Review → Approved → Retired (`questions.status`), admin duyệt. Mỗi lần xuất bản tạo một `exam_versions` chụp lại nội dung và đáp án, nên học viên làm bài không cần quyền đọc nhóm câu hỏi.

| | Hệ thống | Cá nhân, trung tâm |
|---|---|---|
| Soạn, sửa bản nháp | editor, admin (như hiện nay) | `can_edit_exam` |
| Xuất bản (tạo phiên bản mới) | admin (như hiện nay) | `can_edit_exam`, không duyệt (E13); trung tâm `active` |
| Ngừng xuất bản | admin | `can_edit_exam`. Không ảnh hưởng bài đã giao (phiên bản cố định); chặn bài giao và chia sẻ mới cho tới khi xuất bản lại |
| Xoá | admin, chỉ đề chưa từng xuất bản | `can_delete_exam`. Chưa từng xuất bản: xoá thật. Đã xuất bản: **lưu trữ** (`archived_at`), ẩn khỏi kho, không giao hay chia sẻ mới; phiên bản, bài giao và kết quả giữ nguyên |
| Trạng thái duyệt | trên **từng câu hỏi** (`questions.status`: Draft → Review → Approved → Retired), như hiện nay; nhóm không có trạng thái riêng | cùng cột `questions.status`, nhưng không qua duyệt: câu hỏi của không gian cá nhân/trung tâm lưu thẳng ở `approved`; `retired` để ẩn một câu khỏi việc chọn vào đề mới. Không thêm cột trạng thái cho nhóm |

Code: hàm xuất bản, ngừng xuất bản, xoá và lưu nhóm câu hỏi rẽ theo không gian của đề. Nhánh hệ thống giữ nguyên hành vi hiện tại và test hiện có; nhánh cá nhân/trung tâm là đường mới, có test riêng. Không viết bộ RPC `teacher_*` song song làm cùng việc.

**Quyền trên nhóm câu hỏi:**

> **Cập nhật 2026-11-15 (chủ dự án, soạn đề trong đề, TPK-AUT-02):** ngân hàng câu hỏi bị gỡ, một nhóm thuộc đúng một đề và lấy chủ của đề. QB-01 vì vậy luôn đúng theo cấu trúc; QB-02 (sao chép từ ngân hàng, E33), QB-03 (copy-on-write), QB-04 (sửa nhóm gốc) không còn áp dụng. QB-05 giữ nguyên.

- **QB-01.** Nhóm câu hỏi có chủ như đề (§5.3). Một đề chỉ chứa nhóm **cùng không gian với đề**. Thêm vào đề một nhóm của không gian khác (ví dụ nhóm cá nhân vào đề trung tâm) thì **sao chép** nhóm đó sang không gian của đề (dùng `cloned_from`), không tham chiếu chéo.
- **QB-02.** Nhóm nguồn được đem vào phải `can_clone_question_group`: của chính mình, của trung tâm mà người đó có `library_view`, hoặc nhóm hệ thống có `reusable_by_teachers` (E33). Nhóm hệ thống luôn được sao chép, không tham chiếu; bản sao kèm câu hỏi, lựa chọn, đáp án, lời giải và media được phép. Đáp án của nhóm gốc chỉ đọc được qua RPC soạn đề, không bao giờ đồng bộ xuống máy học viên.
- **QB-03 (E34). Sửa trong ngữ cảnh đề** (RPC `save_exam_group`, quyền `can_edit_exam_group`), áp cho **mọi người sửa đề**, kể cả chủ: nhóm chỉ dùng ở đề này thì sửa thẳng; nhóm đang dùng ở đề khác thì RPC **tạo bản sao trong không gian của đề, đổi tham chiếu của đề sang bản sao rồi mới ghi nội dung**, tất cả trong một transaction. Sở hữu hay được sửa một đề **không** mở quyền đọc toàn bộ ngân hàng câu hỏi của chủ đề. Copy-on-write nằm ở RPC, không ở giao diện.
- **QB-04. Sửa nhóm gốc từ ngân hàng câu hỏi** (quyền `can_edit_question_group`, chỉ người quản lý ngân hàng của không gian, không bao giờ qua chia sẻ đề): sửa thẳng nhóm dùng chung, mọi **bản nháp** đang tham chiếu nhóm đó thấy thay đổi; màn sửa báo trước "nhóm này đang dùng ở N đề". Phiên bản đã xuất bản không đổi vì đã chụp lại.
- **QB-05. Sao chép đề sang không gian khác** (E26, hoặc giáo viên tự sao chép đề trung tâm về cá nhân khi được phép): sao chép sâu đề, nhóm, câu hỏi, lựa chọn, đáp án; nguồn (`content_sources`) giữ nguyên tham chiếu. Media hệ thống: giữ tham chiếu. Media của không gian nguồn: sao chép thành media mới của không gian đích (tệp R2 mới, tính vào hạn mức của đích), để không gian nguồn xoá được media của mình mà bản sao không hỏng (E35).

## 8. Ma trận quyền

`✓` được, `—` không, `(c)` có điều kiện ở cột cuối. Đây cũng là danh sách ca của bộ test (§12). Mọi dòng ghi đều cần trung tâm `active` (E24).

| Việc | Hiệu trưởng | GV của TT | GV của lớp | Học viên của lớp | Người được chia sẻ | Người khác | Điều kiện |
|---|---|---|---|---|---|---|---|
| Tạo trung tâm, đổi trạng thái | — | — | — | — | — | — | chỉ admin MemoX (E11) |
| Sửa thông tin trung tâm, thêm/bớt giáo viên, cấp quyền kho đề | ✓ | — | — | — | — | — | E8 |
| Đổi tên trung tâm | ✓ | — | — | — | — | — | ORG-05; admin MemoX cũng đổi được, kể cả khi trung tâm đình chỉ |
| Xem mọi lớp của trung tâm | ✓ | (c) | — | — | — | — | GV chỉ thấy lớp mình dạy (E16) |
| Tạo lớp trong trung tâm | ✓ | (c) | — | — | — | — | `class_create` (E15) |
| Thêm/bớt học viên, tạo mã và link mời | ✓ | — | ✓ | — | — | — | E10 |
| Xem kho đề của trung tâm | ✓ | (c) | — | — | — | — | `library_view` |
| Soạn đề mới của trung tâm | ✓ | (c) | — | — | — | — | `library_create` |
| Sửa / xoá đề do chính mình soạn | ✓ | ✓ | — | — | — | — | khi còn là thành viên (E9) |
| Sửa đề người khác soạn | ✓ | (c) | — | — | (c) | — | `library_edit`; hoặc chia sẻ `can_edit` |
| Xoá đề người khác soạn | ✓ | (c) | — | — | — | — | `library_delete` |
| Chia sẻ đề | (c) | (c) | — | — | — | — | người quản lý đề (E25) |
| Giao đề cho lớp | ✓ | — | (c) | — | (c) | — | `can_assign_exam`: GV của lớp đó và có nguồn quyền giao |
| Làm bài được giao | — | — | — | (c) | — | — | được giao theo §6.3 |
| Xem kết quả bài được giao | ✓ | — | ✓ | (c) | — | — | học viên chỉ thấy của mình; vẫn thấy sau khi học viên rời lớp (E12) |
| Làm đề được chia sẻ | — | — | — | — | (c) | — | `can_take` còn hạn |
| Xem kết quả làm đề qua chia sẻ | — | — | — | — | (c) | — | chỉ người làm (E7) |
| Xem bộ thẻ cá nhân của học viên | — | — | — | — | — | — | không ai ngoài chủ (E4) |
| Xem dữ liệu trung tâm từ site quản trị | — | — | — | — | — | — | chỉ admin, mỗi lần có audit (E17) |
| Sao chép đề mình soạn sau khi rời | — | (c) | — | — | — | — | `org_copy_grants` còn hạn (E26) |
| Đình chỉ / khôi phục giảng dạy của giáo viên | ✓ | — | — | — | — | — | E38 |
| Bật danh sách bạn cùng lớp | ✓ | — | ✓ | — | — | — | E36 |
| Xem danh sách bạn cùng lớp | ✓ | — | ✓ | (c) | — | — | học viên khi `show_student_list` bật, chỉ tên hiển thị |
| Duyệt lượt chờ xác minh | ✓ | — | ✓ | — | — | — | E32 |
| Sao chép câu hỏi hệ thống vào kho mình | (c) | (c) | — | — | — | (c) | `reusable_by_teachers` và soạn được trong không gian đích (E33) |
| Tải media riêng | (c) | (c) | — | — | — | (c) | soạn được trong không gian và còn hạn mức (E35) |

## 9. Đồng bộ xuống máy (PowerSync)

Nguyên tắc: **dữ liệu học viên dùng khi học thì đồng bộ** (lớp mình học, bài được giao, đề mình được tải). **Màn quản lý đọc qua RPC** (thành viên trung tâm, báo cáo, kết quả cả lớp), như site quản trị hiện nay (`offline-sync.md` D1).

**Vấn đề hiện tại:** luồng `exam_catalogue` đồng bộ **mọi** phiên bản đề không phải bản thử cho **mọi** người, và `exam_content` chỉ chặn bản thử. Sync rules không có RLS (PowerSync replicate bằng vai trò đặc quyền), nên điều kiện trong sync rules là thứ duy nhất ngăn tải đề không được phép.

**Luật thứ tự (sửa theo review):** điều kiện lọc của `exam_catalogue` và `exam_content` theo chủ sở hữu và nguồn quyền phải **có trên production và được kiểm chứng trước khi bất kỳ đề cá nhân hay trung tâm nào xuất bản được**. Vì vậy nó thuộc F1, không phải F3; ở F1 chưa có đề riêng nào nên thêm điều kiện không đổi gì với người học hiện tại. F2 không mở nút xuất bản cho đề riêng tới khi kiểm chứng này qua.

Hai cách viết điều kiện, F0 so sánh cả hai:

| Cách | Mô tả | Ghi chú |
|---|---|---|
| A. Truy vấn thẳng trong Sync Streams | `WHERE id IN (SELECT …)` lồng qua lớp, bài giao, chia sẻ | Sync Streams hỗ trợ subquery lồng nhiều tầng và một phần cú pháp JOIN; CTE không được tham chiếu CTE khác. Mỗi tầng qua bảng cha có thể tạo bucket theo từng dòng cha; có giới hạn bucket theo stream và theo người dùng. Luật E22 (thời điểm vào lớp, hạn bài) khó viết bằng sync rules. |
| **B. Bảng quyền tải phiên bản dẫn xuất (khuyến nghị)** | `exam_version_access` (§5.7) do trigger duy trì; stream chỉ `WHERE user_id = auth.user_id() AND active` | Một bucket theo người dùng; giới hạn đúng phiên bản; luật E22, E24, E27 nằm trong SQL có test; truy được vì sao một người thấy một phiên bản. Cái giá: trigger phải đúng ở mọi đường thêm và mất quyền. |

Với cách B:

- `exam_catalogue`: phiên bản của đề hệ thống, cộng **đúng những phiên bản** có dòng `active` trong `exam_version_access` của người dùng (không phải mọi phiên bản của đề đó).
- `exam_content` (bốn bảng nội dung, đáp án, lời thoại, chỉ mục; tải theo đề khi người học đồng ý, `offline-sync.md` D7): cùng một điều kiện theo `version_id`, viết một lần và dùng cho cả bốn câu.
- `class_data` (mới): `classes` và `class_assignments` của lớp mình đang học hoặc đang dạy; dòng `class_members` của chính người dùng; `class_roster` (chỉ tên hiển thị, §5.3) **chỉ khi** `show_student_list` bật (E36); `exam_attempts` mang thêm `assignment_status`, `assignment_note`.
- Trung tâm hoặc giáo viên bị đình chỉ (E24, E38): dòng quyền chuyển `active = false` (§5.7), nên phiên bản chưa tải không xuống được nữa; phiên bản có lượt làm vẫn ở lại nhờ nguồn `attempt`, nên lượt đang dở vẫn nộp được và kết quả vẫn xem lại được.
- Mất quyền (E27): nguồn `attempt` giữ lại phiên bản đã có lượt làm, nên học viên vẫn xem điểm và xem lại câu đã làm; phiên bản chưa từng làm thì rời khỏi máy ở lần đồng bộ sau.

**F0 phải kiểm chứng:** (1) không dòng nào ngoài phạm vi xuống máy, quan trọng hơn số bucket; (2) thu hồi một nguồn thì đề mất khỏi máy ở lần đồng bộ sau, còn nguồn khác thì không mất; (3) số bucket với một người học 5 lớp và 20 đề được chia sẻ, so với giới hạn của PowerSync; (4) trung tâm chuyển `suspended` thì đề riêng của trung tâm không tải mới được, còn phiên bản có lượt làm đang dở vẫn ở lại; (5) bài giao phiên bản 1 không làm phiên bản 2 xuống máy.

**Lượt chưa tải lên khi quyền bị thu hồi (E27).** Nguồn `attempt` chỉ có trên server sau khi lượt được tải lên, nên thứ tự quan trọng:

- PowerSync chỉ áp một checkpoint tải xuống khi hàng đợi tải lên trên máy đã trống, nên lượt làm (đang dở hay đã nộp) được gửi lên **trước** khi trạng thái mất quyền về tới máy. F0 phải kiểm chứng hành vi này trên bản SDK đang dùng, kể cả khi mạng chập chờn giữa chừng.
- `exam_save_attempt` **không từ chối** một lượt vì người làm đã **mất** quyền: lượt có căn cứ quyền (§6.4.2) luôn được lưu (thành `personal` hoặc `pending_verification`, §6.4) và trigger tạo nguồn `attempt` trong cùng transaction, nên phiên bản đó được giữ trên máy. Lượt **chưa từng** có căn cứ thì bị từ chối (§6.4.2).
- Lượt bị lỗi khi tải lên (lỗi khác quyền) ở lại hàng đợi; trong lúc đó checkpoint chưa được áp, nên nội dung không bị gỡ. Không có đường nào xoá nội dung của một lượt đang chờ tải lên trước khi server nhận lượt đó.

#### 6.4.2 Căn cứ quyền của lượt làm

Nguồn `attempt` cấp quyền tải nội dung và đáp án, nên một lượt chỉ được tạo nguồn đó khi server thấy người làm **đang có hoặc đã từng có** quyền hợp lệ với **đúng phiên bản** của lượt. Nếu không, ai biết `version_id` của một đề riêng cũng có thể gửi một lượt tự dựng rồi tải được đề.

`exam_save_attempt` xét căn cứ bằng dữ kiện do server ghi, trước khi lưu lượt mới (lượt đã lưu thì lần tải lên sau chỉ cập nhật, không xét lại). Có căn cứ khi **một** trong các điều sau đúng:

1. Phiên bản hệ thống đã xuất bản (như hiện nay).
2. Người làm có một dòng `exam_version_access` của phiên bản đó từ nguồn **khác `attempt`**, `active` hay không (đình chỉ chỉ tắt dòng, §5.7).
3. Lượt mang `assignment_id`; bài giao đó có `version_id` **bằng** phiên bản của lượt; và người làm từng có một kỳ được nhận bài đó theo §6.3 (kỳ thành viên lớp, và kỳ đích khi `scope = 'targets'`), kể cả kỳ đã kết thúc hay bài đã bị thu hồi. Đây là trường hợp AC-40: dòng `assignment` đã bị xoá khi thu hồi, nhưng lịch sử bài giao và kỳ thành viên vẫn còn.
4. Người làm từng có một chia sẻ `can_take` của đề đó (cho chính người đó, hoặc link người đó đã `redeem`), và phiên bản đó đang xuất bản vào một lúc nào đó trong thời gian chia sẻ còn hiệu lực (từ lúc tạo hoặc `redeemed_at` tới `revoked_at`/`expires_at`).

Không điều nào đúng: RPC **từ chối** (`no_version_access`), không lưu lượt, không tạo nguồn `attempt`. Người dùng thật không gặp trường hợp này, vì app chỉ có nội dung của phiên bản mà người đó từng được tải; connector coi lỗi này là lỗi vĩnh viễn: bỏ lượt khỏi hàng đợi tải lên (không thử lại mãi) và ghi log, giống các lỗi dữ liệu không hợp lệ khác.

Căn cứ được dựng dần theo kế hoạch: F1 có điều 1–2; F3 thêm điều 3; F5 thêm điều 4. Trước F3, mọi lượt mang `assignment_id` bị từ chối vì chưa có bài giao nào.

**Giới hạn chấp nhận (E27):** dữ liệu đã nằm trên máy đang offline không thể thu hồi tức thì, và dữ liệu đã từng tải có thể đã bị chép ra ngoài app.

Mỗi bảng mới được đồng bộ phải sửa cùng lúc publication, `powersync/sync-config.yaml` và `apps/web/src/infrastructure/powersync/schema.ts` (`schema-parity.test.ts`).

## 10. Menu và giao diện

- **Bộ chọn phạm vi:** "Cá nhân", "Trung tâm X", "Trung tâm Y". Chỉ hiện khi người dùng thuộc ít nhất một trung tâm hoặc dạy ít nhất một lớp.
- **RPC `my_capabilities()`** trả `(scope_kind, scope_id, capability)`; client nhớ trên máy như `useMyRoles`. Ánh xạ vai trò → quyền nằm trong một hàm SQL. Trung tâm `suspended` chỉ trả quyền đọc.
- **Hiệu trưởng:** màn giáo viên của trung tâm, mỗi người bốn quyền kho đề và quyền tạo lớp; màn thu hồi sớm quyền sao chép (E26).
- **Giáo viên giao bài:** mặc định theo Luyện tập/Thi thử (E23); số lượt và cách tính điểm ở phần "Tuỳ chỉnh" đóng sẵn.
- **Học viên:** danh sách lượt của một bài giao, đánh dấu lượt được tính; lượt `personal` hiện lý do, lượt chờ xác minh hiện "đang chờ giáo viên xác nhận" (E27, E32). Trước `opens_at` bài hiện với giờ mở, nút bắt đầu khoá (E31).
- **Giáo viên:** lượt chờ xác minh trong màn bài giao, mỗi lượt hai nút Tính / Không tính (E32); công tắc "Học viên thấy danh sách lớp" trong cài đặt lớp (E36).
- **Hiệu trưởng:** đình chỉ / khôi phục giáo viên và phân giáo viên khác tiếp quản lớp (E38).
- **Màn của giáo viên và hiệu trưởng nằm trong site học** (`_app`), ví dụ `/classes`, `/classes/$classId`, `/orgs/$orgId`. Màn soạn đề dùng lại component của site quản trị qua route riêng, như thử đề dùng `ExamRoutesContext`.
- Mọi màn mới theo "Thiết kế UI: khám phá bố cục trước" và "Màn hình gọn trên điện thoại" của `CLAUDE.md`/`AGENTS.md`.

## 11. Rủi ro chấp nhận

| Rủi ro | Vì sao chấp nhận | Khi nào xem lại |
|---|---|---|
| Đáp án đề được giao nằm trên máy học viên; điểm do app tính (E5, `offline-sync.md` D2, D6) | Học viên học để giỏi ngoại ngữ, không có động cơ mở database khi làm bài. Đổi lại làm bài được offline, một luồng chấm. | Khi điểm có hệ quả thật (chứng chỉ, xếp lớp có thu phí, đánh giá giáo viên) hoặc có trung tâm yêu cầu: thêm loại "bài kiểm tra" có đáp án không xuống máy và server chấm. |
| Hạn nộp và thời điểm bắt đầu của lượt **luyện tập, thi thử cá nhân** tin giờ máy (`offline-sync.md` D3). Lượt **của bài giao** dùng mốc giờ server, phần không xác minh được thành chờ xác minh (§6.4.1) | Cùng lý do; giờ máy không quyết định kết quả bài giao | Cùng điều kiện |
| Đề bị thu hồi quyền vẫn ở trên máy offline tới lần đồng bộ sau, và có thể đã bị chép ra ngoài (E27) | App dùng được offline là yêu cầu chính | Khi có đề cần bảo mật tuyệt đối (khi đó đề đó không tải xuống máy) |

## 12. Kiểm chứng và tiêu chí chấp nhận

**Ma trận quyền trong `pnpm test:db`** (file mới `supabase/tests/edu_permissions.sql`): mỗi dòng của §8 có ít nhất một ca cho phép và một ca từ chối, chạy dưới `authenticated` với `request.jwt.claims` của từng người. Trigger của `exam_version_access` có test cho mọi đường thêm, mất và tạm tắt quyền. Sync rules có e2e: học viên chỉ nhận đề hệ thống cộng đề có nguồn quyền.

Tiêu chí chấp nhận bắt buộc:

| # | Kịch bản | Kết quả bắt buộc |
|---|---|---|
| AC-01 | Giáo viên bị xoá khỏi trung tâm nhưng dòng `class_members` giáo viên còn (lỗi dữ liệu hoặc trước ORG-02) | Không đọc được lớp, đề, kết quả của trung tâm (EDU-ROLE-05) |
| AC-02 | Một học viên thuộc hai trung tâm | Hiệu trưởng mỗi trung tâm chỉ thấy lượt `counted` của bài giao thuộc trung tâm mình; không thấy lượt cá nhân hay qua chia sẻ (E3, E4) |
| AC-03 | Một đề có hai nguồn quyền (bài giao và chia sẻ) | Thu hồi một nguồn vẫn giữ quyền và đề trên máy từ nguồn còn lại |
| AC-04 | Học viên vào lớp sau khi đã có bài giao cả lớp còn hạn, đã quá hạn, không hạn, và bài giao riêng | Nhận bài còn hạn và không hạn; không nhận bài quá hạn và bài giao riêng; báo cáo không tính họ "chưa làm" bài không được nhận (E22) |
| AC-05 | Giáo viên có chia sẻ `can_take` (không có `can_assign`) | `can_assign_exam` sai; RPC tạo bài giao từ chối |
| AC-06 | Giáo viên có chia sẻ `can_assign` bị thu hồi | Không tạo bài giao mới; bài đã giao vẫn chạy (E25) |
| AC-07 | Client gửi lượt với `assignment_id` của bài không được giao, sai phiên bản, hoặc đổi `assignment_id` của lượt đã lưu; người dùng biết `version_id` của một đề riêng mà chưa từng có căn cứ quyền (§6.4.2) gửi một lượt tự dựng, có hoặc không có `assignment_id` | Lượt của người có căn cứ với phiên bản đó lưu thành `personal` với lý do; lượt không có căn cứ bị từ chối (`no_version_access`), không có lượt nào được lưu, không có dòng `attempt`, `can_download_version` vẫn sai và không xin được URL media; đổi `assignment_id` bị trigger chặn |
| AC-08 | Học viên làm offline trên hai máy, vượt `max_attempts` | Mọi lượt được lưu; các lượt server nhận trước, trong giới hạn, là `counted`; lượt đến sau là `personal` (E23) |
| AC-09 | Đổi `grading_policy` sau khi đã có bài nộp | Báo cáo tính lại theo chính sách mới; có audit |
| AC-10 | Thu hồi bài giao khi máy học viên offline; học viên làm một lượt trên máy | Lượt được lưu, không mất. Có `registered_at` sau lúc thu hồi: `personal`. Không có `registered_at`: `pending_verification` (server không biết lượt bắt đầu trước hay sau lúc thu hồi), không vào báo cáo tới khi giáo viên quyết. Phiên bản chỉ còn trên máy nhờ nguồn `attempt` (E27, §6.4.1) |
| AC-11 | Lượt bắt đầu trước khi bài bị thu hồi hoặc trung tâm bị đình chỉ, nộp sau | Có `registered_at` trước mốc đó: `counted`. Không có: `pending_verification`, giáo viên bấm Tính thì `counted`. Không trường hợp nào mất lượt (E24, E27) |
| AC-12 | Giáo viên sửa và xuất bản lại đề đã giao | Học viên tiếp tục làm phiên bản đã giao; kết quả cũ không đổi |
| AC-13 | Xoá tài khoản hoặc rời trung tâm của hiệu trưởng cuối cùng | Bị chặn với lỗi rõ; admin chuyển quyền được (ORG-01) |
| AC-14 | Mời bằng e-mail một tài khoản đã có và một e-mail chưa có | Hai trường hợp trả cùng câu trả lời; tài khoản đã có nhận lời mời trong app, không qua `inviteUserByEmail`; e-mail chưa có nhận thư mời (E14, E20) |
| AC-15 | Trung tâm chuyển `suspended` | Mọi RPC ghi của trung tâm bị từ chối; lượt đang làm nộp được; đề riêng của trung tâm không tải mới; mở lại thì quyền như cũ (E24) |
| AC-16 | Giáo viên rời trung tâm | Mất ngay mọi quyền; trong 30 ngày chỉ sao chép được đề mình soạn khi `allow_copy_on_leave`; hiệu trưởng thu hồi sớm được; mỗi lần sao chép có audit; bản sao không liên kết với lớp hay kết quả (E26) (E2) |
| AC-17 | Link chia sẻ mở khi chưa đăng nhập; link hết hạn hoặc bị thu hồi | Qua đăng nhập rồi nhận quyền; link hết hạn hoặc thu hồi không nhận được và làm mất nguồn quyền đã nhận |
| AC-18 | Đề riêng của giáo viên A, học viên không có nguồn quyền | Đề không có trong `exam_catalogue` hay `exam_content` trên máy học viên đó |
| AC-19 | Admin thu hồi `teacher` của gia sư đang có lớp và đề | Không tạo được đề hay lớp mới; vẫn sửa, xuất bản, giao bài, thêm học viên, xem kết quả trên cái đã có; học viên không bị ảnh hưởng (E30) |
| AC-20 | Học viên chỉnh giờ máy về trước để bắt đầu bài trước `opens_at` | App khoá nút bắt đầu theo mốc giờ server (E31); nếu một lượt vẫn tới server mà không có `registered_at` và `opens_at` nằm sau lúc giao thì lượt là `pending_verification`, không tự `counted` (§6.4.1) |
| AC-21 | Lượt bài giao bắt đầu offline (không có `registered_at`) | Nếu không có `opens_at` sau lúc giao và không có thu hồi, đình chỉ, lưu trữ, rời lớp nào trước `received_at`: `counted`; còn lại `pending_verification`, không vào báo cáo tới khi giáo viên bấm Tính; Không tính thì thành `personal`; mỗi quyết định có audit (E32) |
| AC-22 | Nhóm câu hỏi hệ thống `approved` nhưng không có `reusable_by_teachers` | Giáo viên không xem, không sao chép được; bật cờ thì sao chép được, bản sao có `cloned_from`, sửa bản sao không đổi bản gốc (E33) |
| AC-23 | Người có chia sẻ `edit` sửa một nhóm đang dùng ở hai đề của chủ | Đề đang sửa trỏ sang bản sao thuộc không gian của chủ đề; đề còn lại giữ nhóm gốc không đổi; phiên bản đã xuất bản không đổi (E34) |
| AC-24 | Giáo viên tải media vào đề riêng rồi xuất bản; người không có nguồn quyền xin URL | Bị từ chối; media vẫn ở bucket riêng tư; vượt hạn mức thì không tải lên được; media đang được dùng không xoá được; giáo viên rời trung tâm thì media của đề đã giao vẫn tải được (E35) |
| AC-25 | `show_student_list` tắt rồi bật | Tắt: học viên không lấy được danh sách qua RPC hay đồng bộ; bật: chỉ nhận tên hiển thị; học viên đã rời lớp không nhận (E36) |
| AC-26 | Giáo viên gửi lời mời thứ 51 trong ngày; hai yêu cầu đồng thời ở lời mời thứ 50; dịch vụ thư lỗi | Lời mời thứ 51 bị từ chối; đồng thời không vượt 50; gửi lỗi không tiêu hạn mức; admin đổi hạn mức trong `app_settings` có hiệu lực ngay (E37) |
| AC-27 | Hiệu trưởng đình chỉ giáo viên rồi khôi phục | Khi đình chỉ: mất quyền quản lý lớp, giao bài, soạn/sửa đề của trung tâm; lớp và học viên chạy bình thường; không gian cá nhân không đổi. Khôi phục: có lại quyền đang ghi trên `org_members` (E38) |
| AC-28 | Học viên chỉ được giao phiên bản V1, đề có thêm V2 | V2 không có trong `exam_catalogue` hay `exam_content` trên máy học viên đó; `can_read_media` từ chối media chỉ có ở V2 |
| AC-29 | Trung tâm bị đình chỉ khi học viên đang làm bài | Không bắt đầu được lượt mới; lượt đang làm nộp được và được lưu; nội dung phiên bản đó không bị gỡ khỏi máy. Lượt có `registered_at` trước lúc đình chỉ: `counted`; không có: `pending_verification` (§6.4.1) |
| AC-30 | Client gửi `started_server_time` hay `started_at` giả để né giờ mở hoặc lúc thu hồi | Không lượt nào tự `counted` chỉ nhờ giờ do máy gửi; lượt rơi vào `pending_verification` hoặc `personal` theo §6.4.1 |
| AC-31 | Giáo viên giao phiên bản thử, phiên bản đã ngừng hiệu lực, hoặc đề đã lưu trữ | RPC giao bài từ chối; bài đã giao trước đó vẫn chạy |
| AC-32 | Lượt có `mode` khác `mode` của bài giao | Lượt lưu thành `personal`, không vào báo cáo |
| AC-33 | Một nhóm câu hỏi đang dùng ở hai đề; người được chia sẻ `edit` sửa nhóm đó từ một đề | Chỉ đề được sửa trỏ sang bản sao; đề còn lại và mọi phiên bản đã xuất bản giữ nguyên; người đó gọi thẳng RPC sửa nhóm gốc thì bị từ chối |
| AC-34 | Học viên rời lớp rồi vào lại sau hạn của một bài giao cả lớp | Kỳ mới không cấp lại bài đó; kết quả `counted` của kỳ cũ vẫn trong báo cáo (E12) |
| AC-35 | Admin thu hồi `teacher`, giáo viên thêm media vào đề cá nhân có sẵn | Thêm được (trong hạn mức); không tạo được đề cá nhân mới |
| AC-36 | Hai lượt offline của cùng bài giao (`max_attempts = 1`) tới server theo thứ tự ngược với giờ bắt đầu trên máy | Lượt tới trước là `counted`, lượt sau là `personal`; kết quả không đổi dù lượt sau ghi giờ bắt đầu sớm hơn |
| AC-37 | Link chia sẻ được tạo với `can_edit` hoặc `can_assign` | Bị `check` của bảng từ chối; chia sẻ theo tài khoản thì được (E25) |
| AC-38 | Học viên mất quyền với đề sau khi đã làm phiên bản V1 | Vẫn xem điểm và xem lại câu của V1 trên máy, kể cả offline; không bắt đầu được lượt mới (E27) |
| AC-39 | Lớp bị lưu trữ | Không thêm học viên, không mời, không giao bài, không đổi cài đặt; kết quả cũ vẫn xem được |
| AC-40 | Học viên đang làm offline; giáo viên thu hồi bài; máy có mạng lại, đồng bộ quyền và tải lên lượt xen kẽ nhau (cả khi mạng rớt giữa chừng) | Nội dung phiên bản không bị gỡ trước khi server nhận lượt; lượt được lưu (`personal` hoặc `pending_verification`) nhờ căn cứ điều 3 của §6.4.2 (bài giao và kỳ nhận bài vẫn còn trong lịch sử dù dòng `assignment` đã xoá); sau đó phiên bản vẫn ở lại nhờ nguồn `attempt` |
| AC-41 | Bị bỏ khỏi đích của một bài giao riêng rồi được thêm lại | Hai kỳ đích được giữ; lượt trong khoảng bị bỏ ra không được tính tự động; lượt trong mỗi kỳ được xét theo kỳ đó |
| AC-42 | Link mời có `max_uses = 2`: người A vào, rời, vào lại; người B vào; người C vào | A vào lại được, không tốn lượt; B vào được; C bị từ chối; mỗi lần vào có một dòng `class_invite_uses` |
| AC-43 | Trung tâm bị đình chỉ; học viên chưa từng làm một phiên bản xin URL media của phiên bản đó; giáo viên có `library_view` xin URL media | Cả hai bị từ chối (dòng quyền `active = false`); hiệu trưởng vẫn xem được kết quả cũ qua RPC; học viên có lượt làm ở phiên bản đó vẫn xin được URL (nguồn `attempt`) |
| AC-44 | Người có chia sẻ `edit` xin URL của media riêng chưa xuất bản trong đề mình sửa, và của một media khác trong kho của chủ | Media của đề đó: được; media khác: từ chối |
| AC-45 | Tài khoản thường gọi `admin_create_organization`; admin gọi | Tài khoản thường bị từ chối; admin tạo được, có audit, và trung tâm có đúng một hiệu trưởng (E11, ORG-01) |
| AC-46 | Gia sư có vai trò `teacher` tạo đề và lớp trong không gian cá nhân, không thuộc trung tâm nào; xuất bản đề | Tạo được không cần trung tâm (E1); xuất bản không qua admin duyệt (E13); đề không hiện trong danh mục của ai chưa được giao hoặc chia sẻ (AC-18) |
| AC-47 | `my_capabilities()` của một người vừa là giáo viên trung tâm X (có `class_create`, không có `library_edit`), vừa là học viên một lớp ở trung tâm Y | Trả đúng quyền theo từng phạm vi; menu trên máy hiện theo danh sách này, kể cả offline (dùng bản nhớ); đổi quyền trên server thì lần tải lại sau menu đổi theo (E6) |
| AC-48 | Câu hỏi giáo viên tự soạn không chọn nguồn | Được gắn nguồn "do người soạn tự viết"; đổi sang nguồn khác được (E19) |
| AC-49 | Học viên học ở hai lớp của trung tâm X, rời một lớp, rồi rời nốt lớp còn lại | Vẫn là học viên đang học của X tới khi rời lớp cuối; sau đó hiệu trưởng X không còn thấy họ trong danh sách học viên đang học nhưng vẫn thấy kết quả bài giao cũ (E29, E12) |

Không có AC riêng, có lý do: E5 (chấm trên máy) là rủi ro chấp nhận (§11), được kiểm bởi các test hiện có của `offline-sync.md`; E28 là điểm mở rộng, chưa có hành vi để kiểm.

Các ca cũ vẫn giữ: giáo viên lớp A không đọc được lớp B cùng trung tâm (E16); người chia sẻ không đọc được lượt qua chia sẻ (E7); quyền kho đề E8/E9; không có vai trò `teacher` thì không tạo lớp cá nhân hay soạn đề cá nhân (E15, E21); admin không qua được hàm `can_*` và mỗi lần xem có đúng một dòng audit (E17); mã đề trùng giữa hai chủ được, cùng chủ thì không (E18); mã lớp tắt, link mời hết hạn, thu hồi, hết lượt không vào được lớp (E10).

## 13. Câu hỏi còn mở

Không còn câu hỏi sản phẩm mở: mọi điểm ⚠ của các bản trước đã chốt thành E29–E38. Các con số chi tiết (hạn mức dung lượng media mỗi người và mỗi trung tâm, hạn mức tổng thư mời của hệ thống, khoảng cách gửi lại cùng một e-mail) là cấu hình trong `app_settings`, agent đề xuất giá trị đầu ở bước có liên quan.

## 14. Thứ tự làm

Mỗi bước một PR, có migration (nếu có), test `pnpm test:db`, gate. Luật chung: **quyền và điều kiện đồng bộ đi trước tính năng tạo nội dung riêng**; RLS/RPC và sync rules không chờ UI của bước sau. Khi tài liệu được duyệt, thêm các bước vào [`wbs.md`](../../plans/wbs.md) và WBS YAML.

| Bước | Nội dung | Phụ thuộc |
|---|---|---|
| F0 | **Nền nghiệp vụ và bảo mật:** thử cách A và B của §9 trên PowerSync Development theo các tiêu chí ở §9, cả thứ tự tải lên trước khi áp checkpoint (AC-40); đề xuất giá trị đầu cho các hạn mức trong `app_settings`; ghi kết quả vào §9 | — |
| F1 | **Trung tâm, lớp, quyền:** `organizations`, `org_members`, `org_copy_grants`, ORG-01..03, `classes`, `class_members`, `class_member_periods`, vai trò `teacher`, cột chủ sở hữu và `archived_at`, `exam_version_access` với nguồn `manager`, `org_library`, `attempt` và cờ `active`, các hàm §6 **chỉ dựa trên bảng có ở F1** (trung tâm, lớp, đề: `org_role`, `is_class_teacher`, `can_manage_class*`, `can_create_*`, `can_view_exam`, `can_view_version`, `can_download_version`, `can_edit_exam`, `can_delete_exam`), `exam_save_attempt` xét căn cứ quyền (§6.4.2, điều 1–2), không từ chối lượt vì mất quyền và tạo nguồn `attempt`, `my_capabilities()`, **điều kiện lọc của `exam_catalogue` và `exam_content` lên production**, trang tạo trung tâm trong site quản trị, bộ test ma trận | F0 |
| F2 | **Soạn đề riêng:** vòng đời đề theo không gian (§7), quyền nhóm câu hỏi QB-01..05, sao chép từ ngân hàng hệ thống (E33), copy-on-write (E34), media riêng và hạn mức (E35), mã đề theo chủ (E18), nguồn mặc định (E19), màn soạn đề trong site học. Kèm `can_*_question_group`, `can_edit_exam_group`, `can_upload_media`, `can_read_media`. Xuất bản đề riêng chỉ mở sau khi AC-18 qua trên production | F1 |
| F3 | **Mời và giao bài:** `class_invites`, Edge Function `class-invite` (E14, E20), mã lớp và link, `class_assignments` và `class_assignment_targets` (kỳ đích) với E22/E23, `can_assign_exam`, quyền nhận bài §6.3, nguồn `assignment` của `exam_version_access`, `class_invite_uses`, RPC `register_assignment_attempt`, kiểm lượt §6.4 và căn cứ điều 3 của §6.4.2 trong `exam_save_attempt`, mốc giờ server trên máy và lượt chờ xác minh (E31, E32), hạn mức lời mời (E37), danh sách bạn cùng lớp (E36), luồng `class_data`, học viên làm bài, giáo viên xem kết quả | F2 |
| F4 | **Quản lý trung tâm:** hiệu trưởng mời giáo viên, cấp quyền kho đề và tạo lớp, đề và lớp của trung tâm, báo cáo, đình chỉ trung tâm (E24), đình chỉ giảng dạy (E38), rời trung tâm và sao chép (E26), admin xem dữ liệu có audit (E17) | F3 |
| F5 | **Chia sẻ:** `exam_shares` bốn quyền (E25), chia cho người, link và `redeem_exam_share`, thời hạn, thu hồi, nguồn `share` / `share_link` theo phiên bản đang xuất bản, link chỉ `view`/`take`, căn cứ điều 4 của §6.4.2; mở rộng `can_view_exam`, `can_edit_exam`, `can_take_exam`, `can_assign_exam` cho nguồn chia sẻ. Giao đề được chia sẻ (`can_assign`) cần F3 | F2, F3 |

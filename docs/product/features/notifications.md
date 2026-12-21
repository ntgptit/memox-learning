# MemoX — Hộp thư thông báo (Notification Inbox)

> **Trạng thái: đã duyệt (chủ dự án, 2026-11-20); chưa cài đặt.** Chủ dự án giao agent chọn phương án tốt nhất cho các điểm còn mở; những điểm đó ghi "agent chọn" kèm lý do ở §2 và có thể đổi. Chưa có migration hay code nào theo tài liệu này. Task đã thêm vào [`wbs.md`](../../plans/wbs.md) mục 13 (mốc M13) và WBS YAML capability `WBS-NTF` ([`implementation/wbs/tasks/notifications.yaml`](../../implementation/wbs/tasks/notifications.yaml), 27 task). Trước khi viết code: đăng ký đối tượng, màn và state vào `docs/screens/*.yaml` trước khi viết code (CLAUDE.md, "Sổ đăng ký màn hình").

Tài liệu này mô tả hộp thư cần làm gì và theo luật nào, không mô tả cách viết code. Nguồn tham khảo: nền giáo dục [`edu-platform.md`](edu-platform.md) (E1–E38), coin [`coins.md`](coins.md), vai trò [`admin-platform.md`](admin-platform.md), nhắc ôn [`reminder-wbs.md`](../../plans/reminder-wbs.md), cách đồng bộ [`offline-sync.md`](../../architecture/offline-sync.md). Mô hình UX tham khảo: hộp thông báo kiểu Facebook, mục 8.

---

## 1. Mục đích và phạm vi

Hiện người dùng **không có chỗ nào biết những việc xảy ra với họ**: lời mời vào lớp, bài giao mới, lượt làm được hay không được tính, bị bớt khỏi lớp, được thêm vào trung tâm, mất quyền, hết hạn Premium. Các RPC đã có (`create_class_assignment`, `decide_pending_attempt`, `remove_class_member`, `org_add_teacher`, `buy_coin_plan`…) nhưng không ghi lại gì cho người bị tác động. Nhắc ôn là một thứ khác: hệ điều hành tự bắn thông báo trên máy và app không biết đã bắn lúc nào.

**Trong phạm vi:** một hộp thư **lưu lịch sử** các sự kiện nghiệp vụ có người nhận cụ thể, ghi phía server, đồng bộ xuống máy, xem được cả khi offline; huy hiệu chưa xem; đánh dấu đã đọc; gộp sự kiện cùng loại; cài đặt theo nhóm; lối tắt tới màn xử lý.

**Ngoài phạm vi (đợt này):**

- **Push khi app đóng** (FCM/APNs): giai đoạn sau (N4, §11); cần bảng token thiết bị và Edge Function.
- **Xếp hạng bằng học máy** như Facebook: thông báo của MemoX là sự kiện có quyền và nghiệp vụ, không phải thứ để tối ưu tương tác; không ẩn hay hạ bậc theo điểm liên quan (§2, N9).
- **Trạng thái hệ thống** (có bản PWA mới, mất mạng, lỗi đồng bộ): giữ ở banner hiện có.
- **Thay thế nhắc ôn:** nhắc ôn giữ nguyên (BUSINESS_RULES §6). Hai thứ độc lập; không ghi từng lần nhắc ôn vào hộp thư.

## 2. Quyết định

| # | Quyết định |
|---|---|
| N1 | **Hộp thư là kênh một chiều từ server tới người nhận.** Chỉ một hàm `security definer` ghi (`notify`), gọi **trong cùng transaction** với sự kiện gây ra nó, như `admin_audit_logs`: trực tiếp trong RPC, hoặc bằng trigger trên bảng sự kiện khi nhiều đường RPC cùng ghi một bảng (bài giao, §4.1). Client không ghi nội dung; sự kiện và thông báo không bao giờ lệch nhau. |
| N2 | **Nguồn sự thật nằm ở bảng gốc, không ở hộp thư.** Lời mời nhận hay từ chối ở `class_invites`, duyệt lượt chờ ở `exam_attempts`… Mục trong hộp thư chỉ **trỏ tới** màn xử lý (deep link) và tự chuyển sang "đã xử lý" khi nguồn đổi (N6). Không có hai nơi quyết định một việc. |
| N3 | **Tách "đã thấy" và "đã đọc"** (kiểu Facebook). Mở hộp thư là đã thấy: huy hiệu về 0, mục vẫn chưa đọc. Bấm vào một mục là đã đọc. Có "đánh dấu tất cả đã đọc". |
| N4 | **Huy hiệu đếm số mục *đáng để ý* chưa thấy**, không đếm mọi thông báo, có trần hiển thị "9+". Mỗi loại sự kiện khai báo nó có tính huy hiệu hay không (§4). Huy hiệu sáng mãi sẽ bị người dùng phớt lờ. |
| N5 | **Gộp sự kiện cùng loại.** Sự kiện lặp nhiều (học viên nộp bài, học viên vào lớp) gộp thành một dòng có số đếm khi dòng đó **chưa đọc**; đã đọc thì sự kiện kế tiếp tạo dòng mới. |
| N6 | **Mục cần hành động** (lời mời, lượt chờ duyệt) hiện ở nhóm "Cần xử lý" dính đầu danh sách tới khi **được xử lý ở nguồn** (nhận, từ chối, thu hồi, hết hạn, đã duyệt). Mục đã xử lý giữ lại như lịch sử, không còn nút. |
| N7 | **Cài đặt theo nhóm, người dùng tắt được:** Lớp, Trung tâm, Đề thi, Coin và Premium, Học tập, Truyện (WBS 21.14). **Loại bắt buộc không tắt được** (quyền, đình chỉ, hết quyền sao chép). Nhóm tắt thì server **không tạo** dòng, không chỉ ẩn. |
| N8 | **Chuỗi hiển thị không lưu trong DB.** Dòng chỉ có `kind` và `payload` (id, số đếm, vài giá trị chụp lại như tên lớp, tên bài giao); client dựng câu bằng `useT()` theo ngôn ngữ hiện tại (vi/en, số nhiều). |
| N9 | **Sắp theo thời gian, không xếp hạng ML** (agent chọn: quy mô và nghiệp vụ hẹp, mọi mục đều có hệ quả thật; chỉ gộp, ghim mục cần xử lý, và cho tắt theo nhóm là đủ). |
| N10 | **Giữ lịch sử có giới hạn:** mục đã đọc lưu 30 ngày; mục cần xử lý giữ tới khi xong hoặc hết hạn; tối đa 200 dòng mỗi người (agent chọn: đủ dùng, và là trần cho luồng đồng bộ). |
| N11 | **Đợt đầu chỉ làm nhóm P0** (§4), P1 và P2 theo thứ tự ở §11 (agent chọn: P0 là những việc hiện không có kênh nào báo; P1/P2 có thể gắn thêm sự kiện mà không đổi nền). |
| N12 | **`org_add_teacher` giữ nguyên luật thêm thẳng** (hiệu trưởng thêm giáo viên theo e-mail, không cần nhận lời mời), **chỉ thêm thông báo** cho giáo viên được thêm (agent chọn: đổi sang lời mời là thay một hành vi đã cài đặt ở EDU BE-019, cần chủ dự án quyết riêng; nếu muốn thì thêm loại `org.invite` cần xử lý, không đổi nền). |
| N13 | **Push khi app đóng để giai đoạn sau (N4).** Hộp thư trước, vì push chỉ là một kênh chuyển bản ghi đã có tới thiết bị. |
| N14 | **Vị trí vào hộp thư (chuông, tab, trang con) để bước thiết kế quyết.** Phải theo luật hiện có: chip đồng bộ chỉ ở 4 trang gốc trên điện thoại, một hành động chính mỗi vùng ([`AGENTS.md`](../../../AGENTS.md)). Tài liệu này không chọn. |

## 3. Khái niệm

| Khái niệm | Nghĩa |
|---|---|
| **Thông báo** (notification) | Một dòng trong hộp thư của đúng một người nhận. |
| **Loại** (kind) | Mã sự kiện, ví dụ `class.invite`. Quyết định câu chữ, nhóm, có tính huy hiệu không, có hành động không, có gộp không. |
| **Nhóm** (category) | Dùng cho cài đặt và lọc: `class`, `org`, `exam`, `wallet`, `study`, `admin`. |
| **Đã thấy** | Mục tạo hoặc cập nhật trước lần mở hộp thư gần nhất của người nhận. Huy hiệu đếm mục chưa thấy. |
| **Đã đọc** | Người nhận đã bấm vào mục (hoặc "đánh dấu tất cả"). |
| **Cần xử lý** (actionable) | Mục chờ người nhận làm gì đó ở nguồn; xem N6. |
| **Tham chiếu** (ref) | Cặp `ref_kind`, `ref_id` trỏ tới bản ghi gốc để mở đúng màn và để đánh dấu đã xử lý. |

## 4. Danh mục sự kiện

Cột "Điều kiện" nói sự kiện chờ phần nào của EDU chưa làm. Sự kiện đã có RPC phát thì ghi RPC. Huy hiệu: ● có tính, ○ không. Ưu tiên: **P0** đợt đầu, P1, P2 (N11).

### 4.1 Lớp (`class`)

| Loại | Sự kiện (điểm phát) | Người nhận | Hành động | Gộp | Huy hiệu | Ưu | Điều kiện |
|---|---|---|---|---|---|---|---|
| `class.invite` | Lời mời vào lớp bằng e-mail cho tài khoản đã có (`class_invites`, E14) | Học viên | Nhận / từ chối | — | ● | P0 | EDU F3 (Edge Function `class-invite` chưa có) |
| `class.assignment_new` | Bài giao mới; bài mở cho người vào lớp sau (`create_class_assignment`, E22) | Học viên | Mở bài | theo lớp | ● | P0 | có |
| `class.assignment_changed` | Bài bị thu hồi, đổi hạn hoặc đối tượng (`revoke_class_assignment`, `set_class_assignment_targets`) | Học viên | — | — | ● | P0 | có |
| `class.assignment_due` | Bài sắp hết hạn (24 giờ trước), quá hạn mà chưa làm (E31) | Học viên | Mở bài | theo bài | ● | P0 | cần job theo giờ (§7.3) |
| `class.attempt_pending` | Lượt chờ xác minh cần duyệt (E32) | Giáo viên | Duyệt | theo bài | ● | P0 | có |
| `class.attempt_decided` | Lượt được tính, không tính, hoặc thành `personal` kèm lý do (`decide_pending_attempt`, E27) | Học viên | — | — | ● | P0 | có |
| `class.removed` | Bị bớt khỏi lớp (`remove_class_member`, E12) | Học viên | — | — | ● | P0 | có |
| `class.member_joined` | Học viên vào lớp bằng mã, link hoặc nhận lời mời | Giáo viên | — | theo lớp | ○ | P1 | có |
| `class.invite_answered` | Lời mời e-mail được nhận hoặc từ chối | Giáo viên | — | theo lớp | ○ | P1 | EDU F3 |
| `class.attempt_submitted` | Học viên nộp bài | Giáo viên | Mở kết quả | theo bài | ○ | P1 | có |
| `class.result_ready` | Có kết quả; đổi cách tính điểm (`set_assignment_grading_policy`, E23) | Học viên | Xem | theo bài | ○ | P1 | có |
| `class.code_rotated` | Đổi mã lớp (`rotate_class_join_code`); lớp bị lưu trữ (`set_class_archived`) | Giáo viên khác của lớp, học viên | — | — | ○ | P1 | có |

### 4.2 Trung tâm (`org`)

| Loại | Sự kiện | Người nhận | Hành động | Gộp | Huy hiệu | Ưu | Điều kiện |
|---|---|---|---|---|---|---|---|
| `org.added` | Được thêm vào trung tâm (`org_add_teacher`, N12) | Giáo viên | Mở trung tâm | — | ● | P0 | có |
| `org.rights_changed` | Đổi quyền kho đề hoặc quyền tạo lớp (`org_set_member_rights`) | Giáo viên | — | — | ● | P0 | có |
| `org.removed` | Bị xoá khỏi trung tâm (`org_remove_member`, `end_org_membership`) | Giáo viên | — | — | ● | P0 | có |
| `org.copy_expiring` | Còn 7 ngày và 1 ngày để sao chép đề đã soạn sau khi rời (E26) | Giáo viên đã rời | Sao chép | — | ● | P0 | EDU F4 (`org_copy_grants`) + job theo giờ |
| `org.status_changed` | Trung tâm bị đình chỉ hoặc mở lại (`admin_set_org_status`, E24) | Hiệu trưởng, giáo viên | — | — | ● | P0 | có |
| `org.teaching_suspended` | Bị đình chỉ giảng dạy hoặc được khôi phục (E38) | Giáo viên | — | — | ● | P0 | EDU F4 |
| `org.owner_changed` | Chuyển quyền hiệu trưởng (`admin_transfer_org_owner`) | Hiệu trưởng cũ và mới | — | — | ● | P1 | có |
| `org.teacher_left` | Giáo viên rời, lớp cần người tiếp quản | Hiệu trưởng | Mở lớp | theo trung tâm | ● | P1 | có |

### 4.3 Đề thi và chia sẻ (`exam`)

| Loại | Sự kiện | Người nhận | Hành động | Gộp | Huy hiệu | Ưu | Điều kiện |
|---|---|---|---|---|---|---|---|
| `exam.shared` | Được chia sẻ đề (view, take, edit, assign; E25) | Người nhận | Mở đề | — | ● | P1 | EDU F5 |
| `exam.share_revoked` | Bị thu hồi chia sẻ, hoặc mất quyền với một đề (E27) | Người nhận | — | — | ● | P1 | EDU F5 |
| `exam.unpublished` | Đề đã giao bị ngừng xuất bản (`editor_unpublish_exam`) | Giáo viên đã giao | — | — | ○ | P1 | có |

### 4.4 Coin và tài khoản (`wallet`)

| Loại | Sự kiện | Người nhận | Hành động | Gộp | Huy hiệu | Ưu | Điều kiện |
|---|---|---|---|---|---|---|---|
| `wallet.adjusted` | Admin nạp hoặc trừ coin (`admin_adjust_coins`) | Người dùng | Xem sổ | — | ○ | P1 | có |
| `wallet.plan_bought` | Mua gói thành công (`buy_coin_plan`) | Người dùng | — | — | ○ | P1 | có |
| `wallet.premium_expiring` | Premium sắp hết (3 ngày), đã hết (`coin_plan_purchases.ends_at`) | Người dùng | Gia hạn | — | ● | P1 | job theo giờ |
| `account.role_changed` | Được cấp hoặc thu hồi vai trò `teacher`, `editor` (`admin_grant_role`, `admin_revoke_role`, E30) | Người dùng | — | — | ● | P1 | có |

Sổ cái coin (`coin_transactions`) vẫn là nơi xem giao dịch; thông báo chỉ báo và trỏ tới đó, không nhân đôi số liệu.

### 4.5 Học tập và quản trị

| Loại | Sự kiện | Người nhận | Hành động | Gộp | Huy hiệu | Ưu | Điều kiện |
|---|---|---|---|---|---|---|---|
| `srs.review_reminder` | Tới mốc nhắc ôn và còn thẻ đến hạn (server, M41) | Người học | Mở `/study` | không | ● | P1 | có (M41); không actionable; NTF-13 |
| `study.streak_risk` | Streak sắp mất; đạt mốc streak | Người học | Học ngay | — | ○ | P2 | job theo giờ; cần chốt giờ theo múi giờ người học |
| `support.new_message` | Người dùng gửi tin hỗ trợ ([`support-chat.md`](support-chat.md) §7.5, SUP-18..22) | Nhân viên hỗ trợ (trừ người gửi) | Mở cuộc ở `/admin/support` | theo cuộc, khi chưa đọc | ● | P1 | có (2026-12-18); nhóm `admin`, được push |
| `admin.queue` | Hàng chờ: câu hỏi chờ duyệt, đề nháp, lỗi thiết bị tăng, media dọn lỗi | Admin, editor | Mở hàng chờ | theo loại | ○ | P2 | có (đếm đã có ở `admin_dashboard_stats`) |
| `story.comment_hidden` | Admin ẩn bình luận truyện của tôi (`fc_stories_moderate_comment`, [`stories.md`](stories.md) STY-38, I53) | Người viết bình luận | Mở chương | — | ● | P1 | có (WBS 21.13); nhóm `story` |
| `story.new_chapter` | Chương truyện xuất bản lần đầu (`fc_stories_set_chapter_status`, [`stories.md`](stories.md) STY-45, I55) | Người có truyện trong thư viện | Mở trang truyện | trong 30 phút từ thông báo chưa đọc đầu tiên | ● | P1 | có (WBS 21.14); nhóm `story` |
| `story.comment_reply` | Có người trả lời bình luận gốc của tôi (`fc_stories_add_comment`, STY-46, I56) | Người viết bình luận gốc | Mở chương | theo bình luận gốc | ● | P1 | có (WBS 21.14); nhóm `story` |

**Chưa đưa vào:** "bộ thẻ mẫu bạn đã sao chép có bản mới" (chưa có cơ chế phiên bản của bộ thẻ mẫu); thêm khi có.

**Loại bắt buộc (không tắt được, N7):** `org.removed`, `org.status_changed`, `org.teaching_suspended`, `org.rights_changed`, `org.copy_expiring`, `class.removed`, `exam.share_revoked`, `account.role_changed`, `story.comment_hidden` (stories.md I53).

## 5. Luật nghiệp vụ

- **NTF-01 (N1).** Mọi thông báo do server tạo, trong cùng transaction với sự kiện; sự kiện bị rollback thì thông báo cũng không có. Không ai gọi `notify` từ client (thu hồi quyền thực thi khỏi `public`, `anon`, `authenticated`).
- **NTF-02 (người nhận).** Mỗi thông báo có đúng một người nhận. Sự kiện cho nhiều người (lớp có 30 học viên) tạo nhiều dòng. Người nhận chỉ đọc được dòng của mình; **không ai khác, kể cả admin, đọc hộp thư của người khác** (khác E17: hộp thư là dữ liệu riêng tư).
- **NTF-03 (nội dung).** `payload` không chứa e-mail, số điện thoại hay điểm của người khác; thông báo cho giáo viên không cho học viên nhìn thấy danh tính ngoài những gì E36 và E7 đã cho phép. Tên lớp, tên bài giao là bản **chụp tại lúc tạo**, có thể cũ so với nguồn; khi mở mục, màn đích hiện dữ liệu thật.
- **NTF-04 (mở mục).** Mở một mục dẫn tới màn gốc theo `ref`. Nguồn đã xoá hoặc người nhận không còn quyền thì hiện trạng thái "Nội dung không còn", không lộ thông tin.
- **NTF-05 (đã thấy).** Mốc "đã thấy" là một giá trị theo người dùng (`last_opened_at`), không ghi từng dòng. Chưa thấy = `updated_at` sau mốc này. Mở hộp thư đặt mốc về `updated_at` mới nhất trong các mục đang hiện (giờ server, M40), không về giờ của thiết bị.
- **NTF-06 (đã đọc).** `read_at` theo dòng. Bấm một mục đặt `read_at`. "Đánh dấu tất cả đã đọc" đặt cho mọi dòng chưa đọc, **trừ mục cần xử lý chưa xong** (mục đó chỉ hết cần xử lý khi nguồn đổi, N6).
- **NTF-06a (mốc `seen`, M40).** Mỗi mark (`opened`, `read`, `read_all`) mang `seen` = `updated_at` của bản người học đã thấy (với `read`: của mục đó; với `read_all`, `opened`: lớn nhất trong các mục đang hiện). Server chỉ đánh dấu dòng có `updated_at` (so tới mili giây) `<= seen`, nên bản gộp hay dòng mới tới sau vẫn chưa đọc. Mark thiếu `seen` (app cũ) giữ luật cũ. Mark chờ tải lên đọc lại từ hàng đợi `ps_crud` nên còn sau khi tải lại trang khi offline; mark tạm trong bộ nhớ gắn với database đang mở, đổi tài khoản thì bỏ.
- **NTF-07 (gộp).** Hai sự kiện cùng người nhận, cùng `dedupe_key` và dòng cũ **chưa đọc** thì không tạo dòng mới: tăng số đếm, cập nhật `updated_at`, giữ các giá trị mới nhất trong `payload`. Dòng đã đọc thì sự kiện sau tạo dòng mới.
- **NTF-08 (xử lý).** RPC nguồn đổi trạng thái (nhận lời mời, duyệt lượt…) gọi `resolve_notifications(ref)` trong cùng transaction: đặt `resolved_at` và bỏ cờ cần xử lý cho mọi dòng trỏ tới nguồn đó, kể cả của người khác (giáo viên khác của lớp cũng thấy lượt đã được duyệt).
- **NTF-09 (cài đặt).** `notify` đọc `notifications.categories` của người nhận; nhóm tắt thì bỏ qua (không tạo dòng), trừ loại bắt buộc. Mặc định mọi nhóm bật. Đổi cài đặt chỉ áp cho sự kiện về sau, không xoá lịch sử.
- **NTF-10 (hết hạn và dọn).** Dòng có `expires_at` (ví dụ lời mời hết hạn) tự thôi cần xử lý khi hết hạn: máy tự tính theo đồng hồ phút (M40), không chờ job dọn của server. Dọn: dòng đã đọc quá 30 ngày bị xoá; dòng cần xử lý chưa xong thì giữ; mỗi người tối đa 200 dòng, vượt thì xoá dòng đã đọc cũ nhất, trước hết loại không tính huy hiệu. Việc dọn chạy trong `notify` (khi vượt trần) và theo job hằng ngày, không phụ thuộc client.
- **NTF-11 (khi xoá).** Xoá tài khoản thì xoá hộp thư (cascade). Lớp, trung tâm, bài giao bị xoá không làm mất lịch sử thông báo (NTF-03: bản chụp), chỉ làm màn đích hiện "Nội dung không còn".
- **NTF-12 (offline).** Hộp thư đọc được khi offline từ DB trên máy. Đánh dấu đã đọc và đã thấy khi offline được ghi cục bộ và tải lên khi có mạng (§7.2); thông báo **mới** chỉ tới khi máy đồng bộ.
- **NTF-13 (nhắc ôn vào hộp thư, thay luật cũ "không lặp nhắc ôn", chủ dự án 2026-12-18, M41).** Mỗi lần nhắc ôn logic có đúng một tin `srs.review_reminder` do server ghi khi tới mốc ([`business-rules.md`](../business-rules.md) §6, BR-SREM-H01..H08). Tin không cần hành động, tính vào huy hiệu, không gộp các lần nhắc khác nhau; bấm mở `/study` và đánh dấu đã đọc. Hộp thư giữ 30 tin nhắc mới nhất mỗi tài khoản, tách khỏi giới hạn 200 tin. Tin nhắc không đi qua trigger push của hộp thư: Web Push do scheduler nhắc ôn gửi, app native dùng nhắc cục bộ.

## 6. Cài đặt

Một nhóm cài đặt "Thông báo" (vị trí trong Cài đặt do bước thiết kế quyết), gồm:

- Công tắc theo nhóm: Lớp, Trung tâm, Đề thi, Coin và Premium, Học tập, Truyện. Admin và editor thêm nhóm Quản trị.
- Dòng ghi rõ "Thông báo về quyền và tư cách thành viên luôn được gửi" (loại bắt buộc).
- Cài đặt **nhắc ôn** (công tắc, khung giờ, quyền thông báo) giữ nguyên, nằm cạnh nhưng là cơ chế khác.

Lưu trong `user_preferences`, khoá `notifications.categories` (jsonb, ví dụ `{"class":true,"org":true,"exam":true,"wallet":true,"study":false}`), đồng bộ giữa các máy như `reminder.enabled`. Đổi cấu trúc thì sửa Zod và SQL cùng lúc.

## 7. Mô hình dữ liệu và đồng bộ (đề xuất, chưa phải migration)

### 7.1 Bảng

```sql
notifications (
  id uuid pk,
  recipient_id uuid not null references auth.users on delete cascade,
  category text not null check (category in ('class','org','exam','wallet','study','admin')),
  kind text not null,                                  -- 'class.invite', ...
  actionable boolean not null default false,           -- còn cần xử lý (N6)
  counts_badge boolean not null,                       -- chụp từ danh mục loại tại lúc tạo (N4)
  payload jsonb not null default '{}' check (pg_column_size(payload) <= 4096),
  ref_kind text, ref_id uuid,                          -- bản ghi gốc (N2)
  dedupe_key text,                                     -- gộp (N5)
  count integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),       -- tăng khi gộp
  read_at timestamptz,
  resolved_at timestamptz,
  expires_at timestamptz
)
-- gộp: chỉ một dòng chưa đọc cho mỗi (recipient_id, dedupe_key)
-- unique (recipient_id, dedupe_key) where dedupe_key is not null and read_at is null
-- index (recipient_id, updated_at desc), (ref_kind, ref_id)

notification_state (
  owner_id uuid pk references auth.users on delete cascade,
  last_opened_at timestamptz not null default 'epoch'
)
```

RPC-only: bật RLS; người nhận chỉ `select` dòng của mình; không `insert/update/delete` trực tiếp từ client.

### 7.2 Đồng bộ và đánh dấu

- **Xuống máy:** thêm hai bảng vào stream `user_data` của `powersync/sync-config.yaml`: `SELECT * FROM notifications WHERE recipient_id = auth.user_id()` và `notification_state` theo `owner_id`. Sửa cùng lúc publication, `sync-config.yaml` và `apps/web/src/infrastructure/powersync/schema.ts` (`schema-parity.test.ts` kiểm). Trần 200 dòng mỗi người (NTF-10) giữ khối lượng đồng bộ nhỏ.
- **Lên server (đánh dấu đã thấy, đã đọc):** agent chọn theo mẫu `client_logs` (đã có, [`infrastructure/client-logging.md`](../../runbooks/client-logging.md)): một bảng cục bộ chỉ-chèn `notification_marks` mà connector tải lên qua RPC `apply_notification_marks`, không đi xuống. Lý do: đánh dấu khi offline không mất, server vẫn là nơi duy nhất ghi `read_at`, và không cần mở quyền ghi trực tiếp vào bảng đồng bộ. Hàng đợi này không được chặn hàng đợi tải lên khác hay tăng số "thay đổi chờ".
- **Khi chưa thể đồng bộ:** hộp thư hiện dữ liệu cục bộ với trạng thái đồng bộ của app (chip hiện có); không tự suy ra thông báo ở client.

### 7.3 Sự kiện theo giờ

Sự kiện không do hành động nào gây ra (`class.assignment_due`, `org.copy_expiring`, `wallet.premium_expiring`, `study.streak_risk`) cần một job: `emit_due_notifications()` chạy định kỳ (mặc định 15 phút), idempotent nhờ `dedupe_key` (ví dụ `assignment:<id>:due24h`), tìm mốc sắp tới trong cửa sổ và gọi `notify`. Dùng `pg_cron` như `purge_client_logs()` (đã lên lịch nếu extension bật). **Chưa bật `pg_cron` thì các loại theo giờ không phát** (sự kiện tức thì vẫn chạy bình thường): ghi rõ là phụ thuộc cấu hình Supabase của chủ dự án, không ép hiểu là đã xong. Ngưỡng (24 giờ, 7 và 1 ngày, 3 ngày) là giá trị đầu, đổi trong `app_settings`.

### 7.4 RPC

| RPC | Việc | Ai gọi được |
|---|---|---|
| `notify(...)` | Tạo hoặc gộp một dòng; kiểm cài đặt nhóm (NTF-09) | chỉ hàm `security definer` khác |
| `resolve_notifications(ref_kind, ref_id)` | Đánh dấu đã xử lý (NTF-08) | chỉ hàm `security definer` khác |
| `apply_notification_marks(marks jsonb)` | Áp đã thấy, đã đọc, đọc tất cả từ client (idempotent) | người đã đăng nhập, chỉ cho dòng của mình |
| `emit_due_notifications()` | Job theo giờ (§7.3) | `pg_cron`, không client |
| `purge_notifications()` | Dọn theo NTF-10 | `pg_cron`, không client |

## 8. Giao diện (phạm vi, chưa có mockup)

Mô hình tham khảo là hộp thông báo kiểu Facebook, rút ra từ tài liệu công khai và các hướng dẫn UX chung (không chép giao diện): chuông kèm huy hiệu, danh sách tách "Cần xử lý", "Mới" và "Trước đó", mục chưa đọc nổi hơn mục đã đọc, gộp mục cùng loại, đánh dấu tất cả đã đọc, lọc theo nhóm, cài đặt theo nhóm. Phần xếp hạng ML của Facebook **không** áp dụng (N9).

Màn và trạng thái cần có (đăng ký vào inventory trước khi code):

- **Hộp thư:** danh sách (Cần xử lý, Mới, Trước đó), lọc theo nhóm, "đánh dấu tất cả đã đọc", huy hiệu, mục gộp có số đếm, hành động tại chỗ chỉ là điều hướng tới màn nguồn (N2).
- **Trạng thái:** đang tải, rỗng, lỗi, offline (hiện dữ liệu cục bộ), "Nội dung không còn", mục đã xử lý, nhóm đã tắt.
- **Cài đặt "Thông báo"** (§6).
- Luật giao diện hiện có áp dụng: 360 px và Full HD, một hành động chính mỗi vùng, không hover-only, token và `Sb*`/shadcn, chuỗi qua `useT()`. Quy trình thiết kế đầy đủ (tra nguồn, 6 concept, cổng chất lượng, chủ dự án chọn hướng) chạy **trước** khi sửa `features/`. Vị trí vào hộp thư: N14.

## 9. Bảo mật và riêng tư

- Bảng và hàm theo DoD của EDU: RLS bật; `revoke ... from public` rồi grant tường minh; hàm `security definer` với `search_path` rỗng; test âm trong `supabase/tests/*.sql` qua `pnpm test:db`.
- `payload` không chứa dữ liệu nhạy cảm (NTF-03); đáp án và lời giải không bao giờ có trong thông báo.
- Không có đường nào để một người đọc hộp thư của người khác; admin hỗ trợ không xem được (khác E17).
- Chống tràn: gộp (N5) và trần 200 dòng (NTF-10) giới hạn số dòng mỗi người; sự kiện cho cả lớp tạo tối đa một dòng cho mỗi thành viên.

## 10. Rủi ro và giới hạn chấp nhận

| Rủi ro | Xử lý |
|---|---|
| Thông báo mới chỉ tới khi máy đồng bộ; app đóng thì không biết | Chấp nhận ở N1–N3. Push khi app đóng là N4. |
| Loại theo giờ không phát khi chưa bật `pg_cron` | Ghi rõ trong cấu hình; sự kiện tức thì không bị ảnh hưởng. Nếu chủ dự án không muốn phụ thuộc, thay bằng tính khi người dùng mở app (đổi một dòng trong WBS). |
| Bản chụp tên lớp, tên bài giao có thể cũ | Chấp nhận; màn đích luôn đọc dữ liệu thật (NTF-03). |
| Đánh dấu đọc khi offline ghi trùng hoặc ngược thứ tự | `apply_notification_marks` idempotent, chỉ tiến (đã đọc không quay về chưa đọc). |
| Thêm sự kiện vào nhiều RPC làm RPC gốc phình | Mỗi RPC chỉ thêm một lời gọi `notify`; câu chữ và nhóm nằm ở danh mục loại, không rải trong RPC. |
| Sự kiện phụ thuộc EDU F3/F4/F5 chưa có code | Đánh dấu "Điều kiện" ở §4; loại đó phát khi RPC của nó có, không chặn các loại khác. |

## 11. Thứ tự làm

Mỗi bước một PR, có migration, test `pnpm test:db`, gate trước merge (một lần, CLAUDE.md "Harness chạy lâu"). Màn hình theo quy trình thiết kế đầy đủ.

| Bước | Nội dung | Phụ thuộc |
|---|---|---|
| N0 | ✅ Duyệt tài liệu (2026-11-20) và thêm task vào `wbs.md` và WBS YAML; còn đăng ký đối tượng, màn, state, hành động vào inventory. Chốt vị trí vào hộp thư (N14) ở bước thiết kế. | — |
| N1 | **Nền:** `notifications`, `notification_state`, `notify`, `resolve_notifications`, `apply_notification_marks`, `purge_notifications`, danh mục loại, cài đặt `notifications.categories`, đồng bộ (publication, sync rules, schema.ts, parity), bảng cục bộ `notification_marks`, test ma trận quyền và gộp | — |
| N2 | **Sự kiện P0 có RPC sẵn:** `class.assignment_new`, `class.assignment_changed`, `class.attempt_pending`, `class.attempt_decided`, `class.removed`, `org.added`, `org.rights_changed`, `org.removed`, `org.status_changed`; gắn `resolve_notifications` vào RPC nguồn | N1 |
| N3 | **Màn hộp thư và cài đặt "Thông báo"** (concept, chọn hướng, dựng, kiểm tra trên browser), huy hiệu | N1, N2 |
| N4 | **Job theo giờ:** `emit_due_notifications`, `class.assignment_due`, rồi `wallet.premium_expiring`; bật `pg_cron` (việc của chủ dự án) | N1 |
| N5 | **P0 chờ EDU:** `class.invite` (EDU F3), `org.copy_expiring` và `org.teaching_suspended` (EDU F4) | N1, EDU F3, F4 |
| N6 | **P1:** nhóm lớp P1, `org.owner_changed`, `org.teacher_left`, ví và vai trò, chia sẻ đề (EDU F5) | N2 |
| N7 | **P2:** `study.streak_risk`, `admin.queue` | N4 |
| N8 | **Push khi app đóng** (FCM/APNs): bảng token thiết bị, Edge Function, chọn loại nào được push, liên kết với cài đặt nhóm | N3; cần chủ dự án duyệt riêng. **Hạ tầng đã làm (2026-11-26, chủ dự án duyệt):** bảng `push_devices`, Edge Function `push` (FCM + Web Push), đăng ký thiết bị phía app; được push: `support.reply` và `support.new_message` (chủ dự án 2026-12-18, support-chat.md SUP-20); xem [`push-notifications.md`](../../runbooks/push-notifications.md) |

## 12. Kiểm chứng và tiêu chí chấp nhận

Test phía server qua `pnpm test:db`; unit cạnh file; kiểm giao diện bằng ảnh và tương tác thật.

- **AC-N01.** Chỉ hàm `security definer` ghi được `notifications`; `authenticated` gọi `notify` hoặc `insert` trực tiếp đều bị từ chối.
- **AC-N02.** Người dùng A không đọc được dòng của B, kể cả khi A là admin hoặc hiệu trưởng.
- **AC-N03.** Tạo bài giao cho lớp 30 học viên tạo đúng 30 dòng `class.assignment_new`, mỗi người một dòng; rollback RPC không để lại dòng nào.
- **AC-N04.** 12 học viên nộp bài trước khi giáo viên đọc thì giáo viên thấy **một** dòng `class.attempt_submitted` với số đếm 12; đã đọc rồi mới có người nộp thì tạo dòng mới.
- **AC-N05.** Mở hộp thư đưa huy hiệu về 0 mà mục vẫn chưa đọc; bấm mục thì đã đọc; "đánh dấu tất cả" không làm mất mục cần xử lý chưa xong.
- **AC-N06.** Nhận lời mời hoặc duyệt lượt chờ ở màn nguồn đổi mục tương ứng sang đã xử lý (cả ở hộp thư của giáo viên khác); bấm mục đã xử lý mở màn nguồn, không hiện hành động.
- **AC-N07.** Tắt nhóm "Lớp" thì sự kiện lớp tiếp theo không tạo dòng; `class.removed` (bắt buộc) vẫn tạo. Bật lại thì sự kiện về sau lại tạo; lịch sử không bị xoá.
- **AC-N08.** Offline: mở được hộp thư với dữ liệu cục bộ; đánh dấu đã đọc khi offline được tải lên khi có mạng, không đổi ngược chiều, không chặn hàng đợi tải lên khác.
- **AC-N09.** Dòng đã đọc quá 30 ngày bị dọn; người có hơn 200 dòng bị dọn dòng đã đọc cũ nhất; mục cần xử lý chưa xong không bị dọn.
- **AC-N10.** Mở mục khi nguồn đã xoá hoặc người nhận mất quyền hiện "Nội dung không còn", không lộ dữ liệu.
- **AC-N11.** `payload` của mọi loại không chứa e-mail, số điện thoại hay điểm của người khác (test duyệt cấu trúc payload theo danh mục loại).
- **AC-N12.** Mọi chuỗi qua `useT()` có đủ vi và en, kể cả số nhiều; không có câu chữ nào lưu trong DB.
- **AC-N13.** Giao diện: 360 px và Full HD đạt luật hiện có (một hành động chính mỗi vùng, axe sạch, ảnh đã xem).
- **AC-N14.** `schema-parity.test.ts` qua khi thêm hai bảng đồng bộ và bảng cục bộ chỉ-chèn.
- **AC-N15.** Job theo giờ idempotent: chạy `emit_due_notifications` hai lần liên tiếp không tạo dòng trùng; không tạo thông báo cho người đã làm bài, đã rời lớp hoặc ngoài đối tượng; chưa bật `pg_cron` thì loại theo giờ không phát và sự kiện tức thì không bị ảnh hưởng.

## 13. Câu hỏi còn mở cho chủ dự án

Không có điểm nào chặn việc làm N1–N3. Các điểm agent đã chọn mặc định ở §2 mà chủ dự án có thể đổi:

1. **N12:** muốn đổi `org_add_teacher` thành lời mời phải nhận (như học viên) không?
2. **N11:** có muốn đưa thêm sự kiện P1 vào đợt đầu không?
3. **N10:** 30 ngày và 200 dòng đã hợp lý chưa?
4. **N14:** vị trí vào hộp thư (để bước thiết kế quyết).
5. **§7.3:** đồng ý phụ thuộc `pg_cron` cho các loại theo giờ, hay muốn tính khi mở app?
6. **N8:** khi nào làm push (chưa lên kế hoạch).

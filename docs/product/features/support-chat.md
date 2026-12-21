# MemoX — Nhắn tin giữa người dùng và admin (Hộp thư hỗ trợ)

> **Trạng thái: đã duyệt (chủ dự án, 2026-11-25); đang cài đặt.** Nền DB (§7.3; 21 migration đã áp lên production ngày 2026-11-25 qua MCP, `support.enabled` còn tắt, `pg_cron` đã bật), đồng bộ, màn chat người học (`/help/chat`, M1 + D2) và hộp thư admin (`/admin/support?c=<id>`, M1 + D1, hộp thoại ẩn tin và chặn) đã dựng và có test; chưa chạy với backend thật, nút Nhắn tin ở chi tiết người dùng và dòng hàng đợi ở Tổng quan đã có; chưa có push. Các điểm ghi "agent chọn" ở §2 đã được duyệt cùng tài liệu; đổi về sau thì ghi ngày và người quyết. Chủ dự án đã trả lời mọi câu hỏi mở (§14, 2026-11-25). Các quyết định đã đối chiếu với best practice tra trên Internet ngày 2026-11-25 (chủ dự án yêu cầu): nguồn và kết luận từng chủ đề ở §15. Đã đăng ký vào inventory (PLANNED) và thêm vào `docs/plans/wbs.md` mục 16 (M16) cùng WBS YAML `WBS-SUP` ngày 2026-11-25; khi màn nào có code thì cập nhật mục đó (ID ổn định) và chạy lại `registry`.

Tài liệu nói chức năng làm gì, theo luật nào, đi đường kỹ thuật nào và chậm bao lâu; không phải thiết kế code chi tiết. Dựa trên kiến trúc hiện có: đồng bộ PowerSync ([`offline-sync.md`](../../architecture/offline-sync.md)), vai trò và quyền riêng tư ([`admin-platform.md`](admin-platform.md) §4, ADM-PRV), hộp thư thông báo đã cài ([`notifications.md`](notifications.md)), site quản trị ([`admin-site.md`](../../runbooks/admin-site.md)).

---

## 1. Mục đích và phạm vi

Hiện người dùng không có cách nào liên hệ đội vận hành trong app: báo lỗi, hỏi về đề thi, coin, tài khoản. Admin cũng không có kênh nào để trả lời hay chủ động hỏi lại một người dùng. Trang `/help` chỉ có bài hướng dẫn đọc một chiều.

**Trong phạm vi:**

- Người dùng site học nhắn cho **đội hỗ trợ** (không nhắn cho một admin cụ thể); admin trả lời trong site quản trị.
- Admin chủ động mở cuộc trò chuyện với một người dùng (từ trang chi tiết người dùng).
- Đọc lại lịch sử khi không có mạng ở phía người dùng; **gửi tin chỉ khi có mạng** (C16): mất mạng thì khoá nút Gửi và giữ bản nháp trên máy.
- Trạng thái tin: đang gửi, đã gửi, đã xem; trạng thái cuộc trò chuyện: mở, chờ người dùng, đã đóng.
- Báo tin mới qua hộp thư thông báo đã có (`notifications`) và hàng đợi việc ở Tổng quan admin.

**Ngoài phạm vi (đợt này):**

- Chat giữa hai người dùng, chat nhóm lớp. **Chat giáo viên ↔ học viên** chủ dự án muốn có về sau (Q3): làm bằng một tài liệu riêng vì khác hẳn về kiểm duyệt, quyền lớp và chặn; nên dùng lại nền của tài liệu này (bảng tin, RPC gửi, nhận qua PowerSync, mốc đã xem).
- Push khi app đóng: theo N8 của hộp thư thông báo (chưa lên kế hoạch).
- Bot hay AI tự trả lời, mẫu trả lời nhanh, gán ticket cho từng admin, SLA có đồng hồ đếm: để sau (§12).
- Gọi thoại, gọi video.

## 2. Quyết định

| # | Quyết định |
|---|---|
| C1 | **Đây là kênh hỗ trợ, không phải chat cá nhân.** Người dùng nói chuyện với "Đội hỗ trợ MemoX"; mọi admin có quyền hỗ trợ cùng thấy và cùng trả lời một hộp thư chung (agent chọn: một người dùng không cần biết admin nào đang trực; nhiều admin không phải chuyển tiếp). |
| C2 | **Mỗi người dùng có đúng một cuộc trò chuyện** với đội hỗ trợ, có trạng thái `open` / `waiting_user` / `closed` (agent chọn: đơn giản hơn ticket nhiều luồng; lịch sử liền mạch; người dùng gửi tin mới vào cuộc đã đóng thì cuộc mở lại). |
| C3 | **Mặc định là "để lại tin nhắn" (bất đồng bộ), có thêm "gần thời gian thực" khi hai bên cùng mở màn.** Không cam kết admin trả lời ngay; giao diện nói rõ thời gian phản hồi dự kiến. Lý do và số liệu ở §6. |
| C4 | **Hai phía đi hai đường khác nhau, theo kiến trúc đã chốt.** Phía người dùng **đọc** qua PowerSync (dữ liệu của chính họ, luồng `user_*`, đọc được khi offline) và **gửi** bằng RPC trực tiếp khi có mạng (C16), không qua hàng đợi tải lên. Phía admin đọc và ghi qua RPC, nhận tin mới qua **Supabase Realtime Broadcast** (bảng chỉ dùng ở site quản trị không đồng bộ, D1 của `offline-sync.md`). |
| C5 | **Không dùng Realtime cho mọi người dùng** (agent chọn): mỗi app đang mở sẽ giữ một kết nối WebSocket, trong khi gói Free chỉ có 200 kết nối đồng thời (Pro 500); PowerSync đã giữ sẵn một kết nối đồng bộ và đưa dòng mới xuống. Realtime chỉ cho phía admin (vài người) và, nếu đo thấy cần, cho đúng màn chat đang mở của người dùng (§6.4). |
| C6 | **Server là nơi duy nhất quyết định thứ tự và trạng thái.** Tin được sắp theo giờ server nhận (`created_at`); id do máy sinh (uuid) để gửi lại nhiều lần không tạo tin trùng. |
| C7 | **Không sửa, không thu hồi tin đã gửi ở đợt đầu** (agent chọn: đây là hồ sơ hỗ trợ; tránh cãi nhau "tôi đã nói khác"). Admin được **ẩn** tin vi phạm, có lý do, ghi audit; người gửi vẫn thấy tin của mình kèm nhãn "Đã bị ẩn". |
| C8 | **Đợt đầu chỉ có chữ** (tối đa 2 000 ký tự mỗi tin). Ảnh đính kèm là bước sau, đi qua Edge Function `media` như ảnh đại diện (§12). |
| C9 | **Chat không mở quyền xem dữ liệu riêng của người dùng.** Admin chỉ thấy những gì người dùng gửi trong chat và hồ sơ đã cho phép ở ADM-USR-02; xem bộ thẻ, bài làm vẫn cần `support_read` (ADM-PRV-02, chưa làm). |
| C10 | **Giao diện dùng thẳng component official của shadcn** (chủ dự án yêu cầu 2026-11-25: "UI lấy luôn của shadcn, đừng tham khảo nguồn khác"): `Message`, `Bubble`, `MessageScroller`, `Marker`, `Attachment` đã có trong `shared/ui/primitives/`, cùng `InputGroup`, `Textarea`, `Item`, `Empty`… (§9). Không tra Lucian cho chức năng này; khi tới bước dựng màn vẫn chạy phần còn lại của quy trình `studybloom-design` và ghi lệch này vào `DECISION.md` của màn. |
| C11 | **Đặt kỳ vọng thay vì hứa trả lời ngay** (§15.4): màn chat luôn hiện thời gian phản hồi dự kiến; tin đầu của mỗi lượt hỏi nhận ngay một tin hệ thống "Đã nhận, thường phản hồi trong …". Đội không có giờ trực cố định (Q8), nên không có câu "ngoài giờ"; khoá `support.office_hours` giữ lại để bật sau. |
| C12 | **Chống hai admin cùng trả lời một cuộc** (hộp thư chung, §15.4): màn cuộc ở site quản trị hiện "<tên> đang xem / đang soạn" bằng Realtime Presence trên kênh chỉ dành cho nhân viên; không khoá cứng, chỉ báo. Gán cuộc cho một người là bước sau. |
| C13 | **"Đã xem" bằng mốc đọc theo cuộc, gửi có debounce** (§15.3): một mốc mỗi phía, chỉ tiến; máy gửi mốc cao nhất sau khi màn đứng yên 1 s, không gửi theo từng tin. |
| C14 | **Realtime chỉ cho phép kênh riêng tư** (§15.2): bật chế độ "private-only" của Realtime ở dashboard; topic dùng uuid (`support:inbox`, `support:conv:<uuid>`), không dùng e-mail hay tên. |
| C15 | **Báo tin khi app đóng chỉ bằng đường miễn phí, Android trước** (chủ dự án, Q7, 2026-11-25): Supabase Realtime (WebSocket) và PowerSync chỉ nhận được khi app đang mở, vì app đóng hoặc ở nền thì hệ điều hành cắt kết nối và Supabase không có dịch vụ push riêng. Bước C7 có hai kênh, đều không mất phí: (1) **app Android (Capacitor, `com.studybloom`) qua FCM** bằng plugin official `@capacitor/push-notifications` (cùng họ với `@capacitor/local-notifications` đã dùng), Edge Function gửi bằng FCM HTTP v1 với service account của dự án Firebase (gói miễn phí); (2) **trình duyệt và PWA qua Web Push chuẩn** (Push API + service worker sẵn có, khoá VAPID tự sinh, không Firebase): Chrome/Edge/Firefox và PWA iOS 16.4+ đã thêm vào Màn hình chính. **App iOS native (APNs) hoãn**: cần tài khoản Apple Developer trả phí, chủ dự án cân nhắc sau. Không gửi e-mail qua nhà cung cấp ngoài. Người không bật thông báo vẫn thấy tin khi mở app (huy hiệu thông báo). |
| C16 | **Không gửi tin khi offline** (chủ dự án chọn phương án B, 2026-11-25): mất mạng thì đọc được lịch sử, soạn được (bản nháp giữ trên máy) nhưng nút Gửi bị khoá kèm lời giải thích; có mạng lại thì người dùng tự bấm Gửi. Không có hàng đợi tin chờ gửi. Lý do: với kênh hỗ trợ, người dùng phải biết chắc đội đã nhận hay chưa; xếp hàng kiểu WhatsApp dễ làm người dùng tưởng đã gửi, tin tới muộn lạc ngữ cảnh, và có thể bị từ chối vài giờ sau khi "gửi" (§15.10). |

## 3. Khái niệm và vai trò

| Khái niệm | Nghĩa |
|---|---|
| **Người dùng** | Tài khoản đăng nhập ở site học (người học, giáo viên, hiệu trưởng đều là người dùng ở đây). |
| **Nhân viên hỗ trợ** (agent) | Tài khoản có quyền `support.reply`. Mặc định là vai trò `admin` và `super_admin`; không có vai trò `support` riêng (chủ dự án, Q1). `editor` không có. |
| **Cuộc trò chuyện** (conversation) | Một dòng mỗi người dùng; giữ trạng thái, ai đọc tới đâu, tin cuối. |
| **Tin** (message) | Một dòng chữ, của người dùng, của nhân viên, hoặc của hệ thống (đóng cuộc, mở lại). |
| **Đã xem** | Bên kia đã mở cuộc trò chuyện tới sau tin này. Lưu bằng mốc "đọc tới" theo từng phía, không ghi từng tin. |

| Vai trò | Làm được |
|---|---|
| Người dùng | Gửi tin, đọc cuộc của mình, thấy "đã xem", đóng cuộc (P1). Không thấy tên tài khoản admin, chỉ thấy tên hiển thị hỗ trợ (§5, SUP-04). |
| Nhân viên hỗ trợ | Xem hộp thư chung, đọc và trả lời mọi cuộc, đổi trạng thái, mở cuộc với một người dùng, ẩn tin, chặn gửi. |
| `super_admin` | Như nhân viên; thêm xem audit ẩn/chặn (đã có trang audit). |

## 4. Luồng nghiệp vụ

### 4.1 Người dùng nhắn lần đầu

1. Vào **Trợ giúp** (`/help`) → "Nhắn cho đội hỗ trợ". Chưa có cuộc thì thấy màn rỗng: lời chào, thời gian phản hồi dự kiến (`support.reply_hint` trong `app_settings`: "Thường phản hồi trong vài giờ", Q4), ô soạn tin.
2. Gửi tin (chỉ khi có mạng, C16): tin hiện ngay dưới dạng **Đang gửi** trong lúc gọi RPC, đổi thành **Đã gửi** khi server trả về (thường dưới 1 giây, §6). Rớt mạng giữa chừng thì tin đổi thành **Không gửi được** kèm "Thử lại" (gửi lại đúng id, không tạo tin trùng) và "Xoá"; chữ không mất. Không có mạng từ trước thì nút Gửi bị khoá, ô soạn vẫn gõ được (§9).
3. Server tạo cuộc trò chuyện (lần đầu), lưu tin, đặt cuộc về `open`, báo cho mọi nhân viên đang mở site quản trị (Broadcast) và tăng số "Tin nhắn chờ trả lời" ở Tổng quan.

### 4.2 Admin trả lời

1. Admin thấy cuộc ở **Hỗ trợ** (`/admin/support`), lọc "Chờ trả lời" mặc định; mục nổi khi có tin chưa đọc.
2. Mở cuộc: đánh dấu phía hỗ trợ đã đọc tới tin cuối → người dùng thấy "Đã xem" ở lần đồng bộ sau.
3. Trả lời (cần mạng, gọi RPC): tin lưu, cuộc chuyển `waiting_user`, một thông báo `support.reply` tạo cho người dùng (hộp thư thông báo, huy hiệu ●).
4. Người dùng đang mở màn chat: tin hiện trong vài giây (PowerSync). Đang ở màn khác: huy hiệu thông báo và chấm ở mục Trợ giúp. App ở nền hoặc đóng: thấy khi mở lại (chưa có push).

### 4.3 Admin chủ động nhắn

Từ trang chi tiết người dùng (`/admin/users/$userId`) → "Nhắn tin": mở (hoặc tạo) cuộc của người đó, gửi tin đầu. Người dùng nhận thông báo `support.reply` như 4.2. Dùng cho: hỏi thêm về một lỗi trong nhật ký thiết bị, báo đã nạp coin bù.

### 4.4 Đóng và mở lại

- Nhân viên đóng cuộc (`closed`) khi xong việc; một tin hệ thống "Cuộc trò chuyện đã được đóng" hiện ở cả hai phía (`Marker`).
- Cuộc ở `waiting_user` quá 7 ngày (`support.auto_close_days`) tự đóng bởi job dọn hằng ngày (nếu có `pg_cron`; không có thì đóng lúc người dùng hoặc nhân viên mở cuộc).
- Người dùng gửi tin vào cuộc đã đóng: cuộc mở lại (`open`), tin hệ thống "Mở lại".

### 4.5 Chặn và ẩn

- Nhân viên **ẩn** một tin (lý do bắt buộc): phía nhân viên thấy nội dung mờ kèm lý do; phía người dùng thấy tin của mình kèm "Đã bị ẩn". Ghi `admin_audit_logs` (`support.message_hidden`).
- Nhân viên **chặn gửi** một người dùng có thời hạn (1 ngày, 7 ngày, vĩnh viễn), lý do bắt buộc, ghi audit (`support.user_blocked`). Người bị chặn vẫn đọc được lịch sử; ô soạn tin thay bằng thông báo "Bạn tạm thời không gửi được tin nhắn cho tới <ngày>". Máy chưa kịp biết mình bị chặn mà bấm Gửi thì RPC từ chối ngay, tin hiện "Không gửi được" kèm lý do (§7.3).

## 5. Luật nghiệp vụ

- **SUP-01 (một cuộc mỗi người).** Mỗi tài khoản có tối đa một cuộc trò chuyện hỗ trợ (`unique(user_id)`). Cuộc tạo lúc tin đầu tiên tới server, không tạo trước.
- **SUP-02 (ai ghi).** Client không `insert/update/delete` thẳng vào bảng. Người dùng gửi qua RPC `fc_support_send_message` (màn chat gọi trực tiếp khi có mạng, C16); nhân viên gửi qua `fc_support_create_reply`. Cả hai kiểm quyền trong DB, không tin gì từ trình duyệt (`security definer`, `search_path` rỗng, `revoke … from public`).
- **SUP-03 (ai đọc).** Người dùng chỉ đọc cuộc và tin của mình (sync rules lọc `user_id = auth.user_id()`, RLS cùng điều kiện). Nhân viên đọc mọi cuộc qua RPC có kiểm quyền `support.reply`. Không ai khác đọc được, kể cả giáo viên, hiệu trưởng hay `editor`.
- **SUP-04 (danh tính phía hỗ trợ).** Người dùng thấy tên hiển thị của nhân viên trả lời (tên trong `user_profiles`, không có thì "Đội hỗ trợ") và không bao giờ thấy e-mail hay id của nhân viên. DB vẫn lưu `sender_id` thật để truy vết. (chủ dự án chọn, Q2.)
- **SUP-05 (thứ tự và trùng).** Id tin do máy sinh (uuid v4, giữ nguyên qua mọi lần thử lại, như `txnId` của Matrix); gửi lại cùng id là thao tác không đổi gì (`insert … on conflict (id) do nothing`, trả về dòng đã có). Server không tin id hơn mức khoá chống trùng: id đã thuộc cuộc của người khác thì từ chối, không trả dòng đó. Thứ tự hiển thị theo `created_at` của server rồi theo `id`. Giờ máy chỉ dùng để hiện tin "Đang gửi" ở cuối danh sách, không lưu.
- **SUP-06 (giới hạn).** Tin 1–2 000 ký tự sau khi cắt khoảng trắng hai đầu; không gửi tin rỗng. Tối đa 20 tin mỗi phút và 200 tin mỗi ngày cho một người dùng (giá trị đầu, ở `app_settings`); vượt thì server từ chối với mã riêng, máy hiện "Bạn gửi quá nhanh, thử lại sau ít phút". Nhân viên không bị giới hạn này.
- **SUP-07 (đã xem).** Mỗi cuộc giữ hai mốc `user_read_at` và `agent_read_at`. Tin của bên A là "đã xem" khi mốc đọc của bên B ≥ `created_at` của tin. Mốc chỉ tiến, không lùi. Người dùng đánh dấu khi màn chat đang hiển thị và cuộn tới cuối (không đánh dấu khi app ở nền); máy gửi mốc cao nhất một lần sau khi màn đứng yên 1 s (C13). Mốc nằm ở server nên đúng trên mọi máy của người dùng. Không có công tắc tắt "đã xem" ở đợt đầu (agent chọn: kênh hỗ trợ, người dùng cần biết đội đã đọc).
- **SUP-16 (xác nhận đã nhận).** Tin đầu tiên của người dùng khi cuộc đang `closed` hoặc mới tạo sinh thêm một tin hệ thống `received` (C11), dựng câu theo `support.reply_hint` và giờ làm việc (`support.office_hours`). Không sinh lại cho các tin tiếp theo trong cùng lượt mở.
- **SUP-17 (va chạm giữa nhân viên).** Presence trên kênh nhân viên của cuộc chỉ để báo (C12); hai tin trả lời gần nhau đều được lưu. Presence không đi tới người dùng.
- **SUP-08 (trạng thái cuộc).** `open` = chờ hỗ trợ trả lời; `waiting_user` = hỗ trợ đã trả lời, chờ người dùng; `closed`. Tin của người dùng → `open`; tin của nhân viên → `waiting_user`; đóng bằng tay hoặc tự đóng (§4.4). Chuyển trạng thái chỉ trong RPC, cùng transaction với tin gây ra nó.
- **SUP-09 (thông báo).** Tin của nhân viên tạo thông báo loại `support.reply` (nhóm mới `support`, **bắt buộc**, không tắt được, có huy hiệu, gộp theo cuộc khi chưa đọc: "Đội hỗ trợ đã gửi 3 tin"). Thông báo trỏ tới màn chat (`ref_kind = 'support_conversation'`); mở màn chat thì `fc_notifications_resolve_notifications` cho cuộc đó. Không có thông báo cho nhân viên trong hộp thư cá nhân: phía hỗ trợ dùng hàng đợi Tổng quan và Broadcast (C4). Màn chat gọi `useReadSupportReplies` nên mở chat là đánh dấu đã đọc các `support.reply` (test ở mức màn, M40). Push (chủ dự án chọn 2026-12-18, M40 WP 40.7, phương án B): trả lời đầu tiên của một đợt chưa đọc luôn push; trả lời được gộp vào thông báo chưa đọc push lại chỉ khi trả lời trước đó của cuộc cách ít nhất 10 phút, nên một loạt tin gửi liền nhau chỉ có một push (trigger `trg_notifications__after_merge_push`, migration `20261218130000`).
- **SUP-10 (nội dung).** Nội dung tin là dữ liệu riêng tư của người dùng: không đưa vào `client_logs`, audit log (audit chỉ ghi id tin và lý do), log của Edge Function hay thông báo (payload `support.reply` chỉ có id cuộc và số đếm, không chép chữ). Chữ hiển thị đúng như gõ (không render HTML hay Markdown) để không có chèn mã.
- **SUP-11 (lưu giữ).** Cuộc đã đóng giữ 365 ngày rồi xoá cả cuộc (`support.retention_days`). Xoá tài khoản (cứng) xoá cuộc và tin (cascade). Vô hiệu hoá tài khoản giữ nguyên lịch sử; người bị vô hiệu hoá không đăng nhập nên không gửi được.
- **SUP-12 (giữ đồng bộ nhỏ, chốt 2026-11-25).** Sync Streams không có `LIMIT` theo nhóm, nên máy đồng bộ **toàn bộ tin của cuộc của mình**. Một cuộc hỗ trợ thường ngắn, cuộc đã đóng bị xoá sau 365 ngày (SUP-11) và gửi bị giới hạn 200 tin/ngày (SUP-06), nên khối lượng nhỏ. Nếu một cuộc dài bất thường thì màn chat chỉ vẽ phần mới nhất và nạp thêm khi cuộn lên (từ máy, không cần RPC); đổi sang giới hạn ở server khi số đo cho thấy cần (§15.9).
- **SUP-13 (offline).** Người dùng đọc lịch sử đã đồng bộ khi offline; **không gửi được tin** (C16): nút Gửi bị khoá, dòng "Không có kết nối. Bản nháp được giữ lại, gửi khi có mạng" hiện trên ô soạn, có mạng lại thì nút tự mở (người dùng tự bấm, app không tự gửi). Bản nháp (một mỗi tài khoản) lưu trên máy, xoá khi gửi thành công hoặc khi đăng xuất; không đồng bộ giữa các máy. Tin đang gửi mà rớt mạng thì thành "Không gửi được" ngay, không chờ ngầm. Đánh dấu đã đọc làm khi offline vẫn được ghi và tải lên sau (vô hại, chỉ tiến). Nhân viên cần mạng: site quản trị không có dữ liệu trên máy; mất mạng thì ô trả lời bị khoá và báo "Cần kết nối để trả lời".
- **SUP-14 (chặn).** Người đang bị chặn gửi thì `fc_support_send_message` từ chối; hết hạn chặn thì gửi lại được. Chặn không ẩn lịch sử, không xoá tin.
- **SUP-15 (tin hệ thống).** Đóng, mở lại, tự đóng, "nhân viên đã ẩn một tin" là tin `kind = 'system'` với mã sự kiện, client dựng câu bằng `useT()` (như N8 của thông báo: không lưu câu chữ giao diện trong DB).

## 6. Thời gian thực hay để lại tin nhắn: phân tích độ trễ

### 6.1 Ba cách đưa tin tới bên kia

| Cách | Cơ chế | Độ trễ khi hai bên đang mở app | Khi app ở nền / đóng | Chi phí, giới hạn | Phù hợp |
|---|---|---|---|---|---|
| **A. PowerSync** (đã có) | Postgres → logical replication → PowerSync service → máy nhận dòng qua kết nối đồng bộ đang mở (chỉ chiều xuống; chiều gửi đi bằng RPC, C16) | PowerSync công bố "< 1 s" (FAQ), cần đo thật (§6.2) | App ẩn thì **ngắt đồng bộ** (`sync-lifecycle.ts` ngắt khi trang ẩn để nhả Web Lock trên Android); nhận khi mở lại | Không thêm kết nối; dùng hạn mức PowerSync hiện có | Phía người dùng: nhận tin, đọc lịch sử khi offline |
| **B. Supabase Realtime Broadcast** | Trigger trong DB gọi `realtime.send(...)` vào kênh riêng tư, client đang nghe nhận sự kiện qua WebSocket; quyền nghe qua RLS trên `realtime.messages` | Dưới 1 s (đường đi ngắn: DB → Realtime → WebSocket) | Không nhận gì; không có hàng đợi; tin bị lỡ phải đọc lại qua RPC | Free: 200 kết nối đồng thời, 100 tin/giây, 2 triệu tin/tháng; Pro: 500 kết nối, 500 tin/giây, 5 triệu tin/tháng (vượt: 2,5 USD mỗi triệu tin, 10 USD mỗi 1 000 kết nối đỉnh); tin trong `realtime.messages` giữ 3 ngày | Phía admin (vài người); chỉ báo "có tin mới" và "đang gõ", không là nguồn dữ liệu |
| **C. Hỏi lại định kỳ** (polling RPC) | Màn admin gọi RPC mỗi N giây | Trung bình N/2 s | Như B | Mỗi admin 1 request/N giây; rẻ nhưng tốn khi để tab mở cả ngày | Dự phòng khi Broadcast lỗi hoặc chưa kết nối |

**Postgres Changes** (Realtime nghe thẳng thay đổi của bảng) **không dùng**: tài liệu Supabase ghi rõ mỗi thay đổi được kiểm quyền cho từng người đang nghe và xử lý trên một luồng để giữ thứ tự (nâng cấu hình máy cũng không nhanh hơn), và khuyên dùng Broadcast từ DB (`realtime.send`, `realtime.broadcast_changes`) thay thế.

### 6.2 Độ trễ theo từng chặng (ước tính, phải đo ở bước C0)

Người dùng → hỗ trợ:

| Chặng | Ước tính | Căn cứ |
|---|---|---|
| Hiện "Đang gửi" (trạng thái tạm trên màn) | tức thì | Không ghi DB |
| RPC `fc_support_send_message` → "Đã gửi" | 100–400 ms | Một lượt HTTPS tới Supabase + một transaction nhỏ; RPC trả dòng đã lưu nên không chờ đồng bộ |
| Trigger `realtime.send` → màn admin | < 500 ms | Broadcast |
| **Tổng tới màn admin đang mở** | **≈ 0,2–1 s** | |
| Dòng đã lưu về bảng của PowerSync trên máy người dùng | thêm < 1 s | Replication của PowerSync (FAQ); màn đổi tin tạm sang dòng thật theo cùng id |

Hỗ trợ → người dùng:

| Chặng | Ước tính |
|---|---|
| RPC `fc_support_create_reply` | 100–400 ms |
| Postgres → PowerSync service → máy người dùng đang mở app | < 1 s theo FAQ của PowerSync (đọc WAL qua replication slot, đẩy qua kết nối HTTP/2 hoặc WebSocket đang mở); chưa có benchmark độc lập |
| **Tổng tới màn chat đang mở** | **≈ 0,5–1,5 s** |
| App người dùng ở nền / đóng | Tới khi người dùng mở lại app (phút tới ngày). Không có push. |

Ngoài độ trễ truyền tin còn **độ trễ của con người**: đội hỗ trợ không trực 24/7, nên thời gian chờ trả lời thực tế là giờ hoặc ngày. Đây là lý do C3 chọn mô hình "để lại tin nhắn" làm nền: giao diện không được hứa "trả lời ngay".

### 6.3 Mục tiêu đo (SLO kỹ thuật, không phải SLA phản hồi)

| Chỉ số | Mục tiêu | Cách đo |
|---|---|---|
| Người dùng gửi → hiện ở màn admin đang mở | p95 ≤ 3 s | Ghi giờ gửi ở máy, giờ nhận ở admin (cùng đồng hồ server qua `created_at`), 50 lần thử ở bước C0 |
| Admin gửi → hiện ở màn chat người dùng đang mở | p95 ≤ 5 s | Như trên |
| Mất mạng → nút Gửi khoá; có mạng lại → nút mở | ≤ 2 s sau khi trạng thái kết nối đổi | Thủ công với mạng tắt bật; bản nháp còn nguyên |
| Không mất tin, không trùng tin | 0 | Test gửi lại cùng id, gửi trong lúc mất mạng giữa chừng |

### 6.4 Kết luận và điều kiện đổi hướng

1. **Đợt đầu:** người dùng chỉ dùng PowerSync (A); admin dùng RPC + Broadcast (B), có polling 30 s (C) làm dự phòng khi kênh Broadcast chưa `SUBSCRIBED`. Không thêm dependency: `@supabase/supabase-js` đã có sẵn client Realtime.
2. **Nếu đo ở C0 thấy chiều hỗ trợ → người dùng p95 > 5 s:** thêm Broadcast cho đúng màn chat đang mở của người dùng (kênh `support:user:<id>`, chỉ mở khi màn đang hiện, đóng khi rời màn). Kênh này chỉ báo "có tin", máy vẫn chờ dòng từ PowerSync hoặc đọc nhanh tin đó qua RPC; nguồn dữ liệu vẫn là PowerSync. Số kết nối đồng thời = số người đang mở màn chat, nhỏ hơn nhiều so với số người mở app.
3. **"Đang gõ…"** (P1): Broadcast thuần từ client (không qua DB), chỉ khi cả hai đang mở cuộc; gửi tối đa một sự kiện mỗi 3 s, tắt sau 5 s không gõ. Phía người dùng chỉ có khi đã làm điểm 2.
4. **Khi app đóng:** chỉ push (N8 của thông báo) giải quyết được; ngoài phạm vi.

## 7. Mô hình dữ liệu và đồng bộ (đề xuất, chưa phải migration)

Tên theo `database-conventions` và `supabase-routine-conventions` (miền `support`); viết lại cho đúng mẫu khi làm migration.

### 7.1 Bảng

```sql
support_conversations (
  id uuid pk default gen_random_uuid(),
  user_id uuid not null unique references auth.users on delete cascade,   -- SUP-01
  status text not null default 'open' check (status in ('open','waiting_user','closed')),
  last_message_at timestamptz not null,
  last_message_by text not null check (last_message_by in ('user','agent','system')),
  user_read_at timestamptz not null default 'epoch',                        -- SUP-07
  agent_read_at timestamptz not null default 'epoch',
  blocked_until timestamptz,                                                -- SUP-14; 'infinity' = vĩnh viễn
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
-- index (status, last_message_at desc) cho hộp thư admin

support_messages (
  id uuid pk,                                        -- máy sinh (SUP-05)
  conversation_id uuid not null references support_conversations on delete cascade,
  user_id uuid not null,                             -- chủ cuộc, chép để sync rules lọc không cần subquery
  sender_kind text not null check (sender_kind in ('user','agent','system')),
  sender_id uuid,                                    -- null với system; không đồng bộ xuống máy
  sender_name text,                                  -- tên hiển thị chụp lúc gửi (SUP-04), null với user/system
  body text check (char_length(body) between 1 and 2000),
  system_event text,                                 -- 'received' | 'closed' | 'reopened' | 'auto_closed' (SUP-15, SUP-16)
  hidden_at timestamptz, hidden_reason text,         -- C7
  created_at timestamptz not null default now()      -- giờ server (SUP-05)
)
-- index (conversation_id, created_at desc, id)
-- check: sender_kind = 'system' <=> system_event is not null and body is null
```

Cột `user_id` trên `support_messages` theo bài học ở `offline-sync.md` §3: lọc bằng subquery tạo một bucket mỗi dòng của subquery; trigger giữ `user_id` khớp cuộc.

RLS bật cho cả hai bảng; `authenticated` chỉ `select` dòng có `user_id = auth.uid()`; không `insert/update/delete` từ client.

### 7.2 Đồng bộ phía người dùng (PowerSync)

Thêm luồng `user_support` (`auto_subscribe: true`) vào `powersync/sync-config.yaml`, chọn cột rõ ràng:

- `support_conversations`: `id, user_id, status, last_message_at, last_message_by, user_read_at, agent_read_at, blocked_until, closed_at, updated_at` với `user_id = auth.user_id()`.
- `support_messages`: `id, conversation_id, user_id, sender_kind, sender_name, body (null nếu bị ẩn và không phải tin của chính người dùng), system_event, hidden_at, created_at` với `user_id = auth.user_id()`. **Không** đồng bộ `sender_id`, `hidden_reason`.
- Không có trần số tin (SUP-12): đồng bộ toàn bộ tin của cuộc. `body` của tin bị ẩn vẫn xuống máy (tin của nhân viên đã tới máy người dùng trước khi bị ẩn); màn chat vẽ tin bị ẩn là "đã bị ẩn", không vẽ chữ. Sync config chưa kiểm bằng bộ phân tích chính thức của PowerSync (`@powersync/service-sync-rules`, không có trong repo): cú pháp chỉ dùng loại truy vết có sẵn ở các luồng khác.

Sửa cùng lúc publication (migration), `sync-config.yaml`, `apps/web/src/infrastructure/powersync/schema.ts` (`schema-parity.test.ts`). Thứ tự triển khai như `offline-sync.md` §8: áp migration → chủ dự án deploy sync rules → merge client.

**Gửi tin từ máy người dùng (C16):** màn chat gọi thẳng `fc_support_send_message(p_id, p_body)` khi có mạng; `support_messages` và `support_conversations` nằm trong `READ_ONLY_TABLES` (máy không ghi vào bảng đồng bộ, connector không có nhánh tải lên cho chúng, không cần `upload-rejection`). Tin đang gửi chỉ là trạng thái tạm trên màn (id do máy sinh); RPC trả dòng đã lưu thì hiện "Đã gửi", dòng từ PowerSync về sau có cùng id nên thay vào chỗ đó, không nhân đôi. Lỗi nghiệp vụ (chặn, quá nhanh, quá dài) hiện ngay trên tin kèm lý do; lỗi mạng hiện "Không gửi được" + "Thử lại" với **cùng id** (SUP-05) + "Xoá". Bản nháp lưu trên máy theo tài khoản (không phải bảng đồng bộ; xoá khi đăng xuất, cùng chỗ xoá dữ liệu của tài khoản khác ở `sync-lifecycle.ts`). Đánh dấu đã đọc vẫn đi bằng bảng cục bộ chỉ-chèn `support_marks` (giống `notification_marks`) và RPC `fc_support_apply_marks`: offline thì tải lên sau, không chặn hàng đợi tải lên khác.

### 7.3 Phía admin (RPC + Broadcast)

| RPC | Việc | Ai gọi |
|---|---|---|
| `fc_support_send_message(p_id, p_body)` | Tạo cuộc nếu chưa có, lưu tin (idempotent), mở lại cuộc đóng, kiểm giới hạn và chặn; lỗi `SP001` bị chặn (kèm hạn trong `detail`), `SP002` gửi quá nhanh, `SP003` chức năng tắt; trả `{message, status, duplicate}` | `authenticated` (màn chat, khi có mạng) |
| `fc_support_apply_marks(p_marks)` | Tiến mốc `user_read_at`; mỗi mốc `{op:'read', through:<created_at của tin mới nhất máy đã hiện>}` (giờ server, không dùng giờ máy), tối đa 100 mốc, mốc tương lai bị cắt về giờ hiện tại, mốc hỏng bị bỏ qua | `authenticated` |
| `fc_support_list_conversations(p_status, p_query, p_before, p_limit)` | Hộp thư chung, phân trang theo `last_message_at`, kèm tên hiển thị và e-mail che một phần của người dùng, số tin chưa đọc | nhân viên |
| `fc_support_list_messages(p_conversation, p_before, p_limit)` | Tin của một cuộc, mới nhất trước, 50 tin mỗi trang (tối đa 100) | nhân viên; người dùng (chỉ cuộc của mình, để đọc tin cũ hơn trần đồng bộ) |
| `fc_support_create_reply(p_user_id, p_id, p_body)` | Lưu tin của nhân viên (tạo cuộc nếu nhân viên mở đầu, mở lại cuộc đóng), `waiting_user`, tạo hoặc gộp thông báo `support.reply` (payload chỉ có id cuộc); idempotent theo id | nhân viên |
| `fc_support_mark_read(p_conversation)` | Tiến `agent_read_at` | nhân viên |
| `fc_support_set_status(p_conversation, p_status)` | Đóng (`closed`) hoặc mở lại (`open`); tin hệ thống `closed` / `reopened` | nhân viên |
| `fc_support_hide_message(p_message, p_reason)` / `fc_support_block_user(p_user, p_until, p_reason)` | C7, SUP-14; ghi audit | nhân viên |
| `fc_support_purge()` | Tự đóng (§4.4), xoá theo SUP-11 | `pg_cron` |

Quyền nhân viên kiểm bằng một hàm riêng (`fc_support_check_agent()`), không rải `role_code in (...)` trong từng RPC.

**Đã cài đặt ở C1, C4 và C5 (2026-11-25):** migration `20261125100000..130300` (`supabase/migrations/20261125*`), định nghĩa trong `supabase/schemas/public/functions/support/`, test `supabase/tests/sql/support.test.sql`. Hai hàm nội bộ: `fc_support_check_agent()` (admin hoặc super_admin) và `fc_support_get_limit(key, fallback)` (đọc cài đặt số). Bảng cấp `select` theo cột cho `authenticated` (không có `sender_id` và `hidden_reason`), mọi ghi qua RPC. Chưa áp lên Supabase production (việc của chủ dự án duyệt).

**Broadcast:** trigger `after insert` trên `support_messages` và `after update` trên `support_conversations` gọi `realtime.send(payload, event, 'support:inbox', true)` với payload **chỉ có id** (`conversation_id`, `message_id`, `status`), không có nội dung (SUP-10). Màn admin nhận sự kiện rồi gọi RPC để lấy dữ liệu (quyền vẫn do RPC). Chính sách RLS trên `realtime.messages`: chỉ nhân viên hỗ trợ được nghe và gửi (Presence, C12) trên topic `support:inbox` và `support:conv:<uuid>`; bật "private-only" ở cài đặt Realtime để không kênh công khai nào vượt được RLS (C14). Client gọi `supabase.realtime.setAuth()` trước khi `channel('support:inbox', { config: { private: true } })`. Lưu ý của Supabase: `realtime.send` cần đã có client kết nối để tạo partition theo ngày; trigger phải bắt lỗi của `realtime.send` để **không bao giờ làm hỏng transaction gửi tin** (tin quan trọng hơn tín hiệu).

### 7.4 Thông báo và hàng đợi admin

- Migration thêm nhóm `support` vào ràng buộc `notifications_category_check` và loại `support.reply` vào `fc_notifications_get_kind_info` (bắt buộc, có huy hiệu, gộp được).
- `admin_dashboard_stats` thêm `support_waiting` (số cuộc `open`); hàng đợi Tổng quan (ADM-ANA-05) có dòng "Tin nhắn chờ trả lời" dẫn tới `/admin/support?status=open`, xếp ngay sau lỗi thiết bị.

### 7.5 Báo tin mới cho nhân viên hỗ trợ (chủ dự án, 2026-12-18)

**Vì sao:** trước đây tin người dùng gửi chỉ hiện ở `/admin/support` khi trang đang mở (Broadcast) và ở hàng đợi Tổng quan; admin không được báo trên thiết bị như Messenger (sổ lỗi `2026-12-18-support-new-message-no-push-to-agents`). Chủ dự án chọn: thêm loại thông báo riêng có push (phương án A), không báo cho chính người gửi.

**Phương án đã cân nhắc:** (A, chọn) loại mới `support.new_message`, gộp theo cuộc, có push, mở đúng cuộc; (B, loại) dùng lại `admin.queue` với `queue = support_waiting`: ít sửa hơn nhưng push `admin.queue` sẽ push cả thông báo duyệt câu hỏi và chỉ mở được trang Hỗ trợ chung.

**Luật:**

| # | Luật |
|---|---|
| SUP-18 | Mỗi tin `sender_kind = 'user'` mới lưu (không tính lần gửi lại trùng id, SUP-05) tạo thông báo `support.new_message` cho **mọi tài khoản có quyền `support.answer`**, trừ chính người gửi (người gửi là admin tự thử thì không nhận). |
| SUP-19 | Loại `support.new_message`: nhóm `admin` (admin tắt được trong Cài đặt thông báo, như `admin.queue`), có huy hiệu, bấm được, không bắt buộc, gộp được với khoá `support-agent:<conversation_id>`: nhiều tin của cùng một cuộc khi chưa đọc gộp thành một dòng (đếm tăng). Payload chỉ có `conversation_id` (SUP-10: không có nội dung tin, tên hay e-mail). |
| SUP-20 | Được push (N8) qua đường đã có (FCM cho Android, Web Push cho trình duyệt; trigger `fc_notifications_push_trigger` và Edge Function `push`). Lời push cố định, vi: "Có tin nhắn hỗ trợ mới"; chạm vào mở `/admin/support`. Dòng gộp chỉ push lại sau 10 phút yên như `support.reply`, nên một người gửi liên tiếp không dội push. |
| SUP-21 | Hộp thư là chung (C1): khi **một** nhân viên trả lời cuộc hoặc mở cuộc để đọc (`fc_support_mark_read` phía nhân viên, `fc_support_create_reply`), mọi thông báo `support.new_message` chưa đọc của cuộc đó, của mọi nhân viên, được đánh dấu đã đọc. |
| SUP-22 | Bấm thông báo trong hộp thư thông báo mở `/admin/support?c=<conversation_id>`. Người không còn quyền `support.answer` mà vẫn còn dòng cũ thì trang quản trị chặn như hiện nay (quyền thật do RPC). |

**Không làm:** không gửi nội dung tin lên push; không thêm cài đặt "giờ yên lặng" hay chọn admin trực; không báo cho admin khi chính admin khác trả lời; iOS native vẫn hoãn (C15).

**Chạm tới:** migration (kind trong `fc_notifications_get_kind_info`, gọi tạo thông báo trong `fc_support_send_message`, đánh dấu đã đọc trong `fc_support_mark_read` và `fc_support_create_reply`, thêm kind vào danh sách push của trigger), `supabase/functions/push/core/messages.ts`, chuỗi `notification.support.new_message` (vi, en, ko), `notification-view.ts` (mở cuộc), `category-setting.ts`, test SQL trong `supabase/tests/sql/support.test.sql`, unit test phía web và function. Áp migration và deploy lại `push` lên production chỉ khi chủ dự án đồng ý.

**Kiểm chứng:** test SQL: người dùng gửi → mỗi nhân viên trừ người gửi có đúng một dòng; gửi tiếp → gộp (count 2); gửi lại trùng id → không thêm; nhân viên tắt nhóm `admin` → không có dòng; một nhân viên mở cuộc → dòng của mọi nhân viên thành đã đọc. Thử thật: gửi từ một tài khoản người dùng thường, admin thấy push trên trình duyệt hoặc Android.

## 8. Cài đặt (`app_settings`)

| Khoá | Mặc định | Công khai | Ý nghĩa |
|---|---|---|---|
| `support.enabled` | `false` | có | Bật chức năng (tắt thì ẩn lối vào ở site học) |
| `support.reply_hint` | `""` (rỗng = dùng câu có sẵn trong app: "Thường phản hồi trong vài giờ", vi và en, chủ dự án Q4) | có | Câu dự kiến thời gian phản hồi; điền thì thay câu có sẵn (câu chữ giao diện không nằm trong DB, N8) |
| `support.rate_per_minute`, `support.rate_per_day` | 20, 200 | không | SUP-06 |
| `support.office_hours` | `null` (không có giờ làm việc cố định) | có | Giờ làm việc theo múi giờ `Asia/Ho_Chi_Minh`, ví dụ `{"days":[1,2,3,4,5],"from":"09:00","to":"18:00"}`; dùng cho C11 |
| `support.auto_close_days` | 7 | không | §4.4 |
| `support.retention_days` | 365 | không | SUP-11 |

## 9. Giao diện (phạm vi, chưa có mockup)

Theo C10: dựng bằng component official của shadcn (https://ui.shadcn.com/docs/components), đã có sẵn trong `shared/ui/primitives/` (`shadcn-registry.yaml` hiện ghi chúng là "Chat/AI or niche component; no MemoX requirement maps to it": sửa mục đó và `component-mapping.yaml` khi dựng). Không tham khảo Lucian hay nguồn khác.

| Nhu cầu | Component official |
|---|---|
| Khung danh sách tin, tự cuộn theo tin mới, nút "Tới tin mới nhất", giữ vị trí khi nạp tin cũ phía trên, `role="log"` cho trình đọc màn hình | `MessageScrollerProvider`, `MessageScroller`, `MessageScrollerViewport`, `MessageScrollerContent`, `MessageScrollerItem`, `MessageScrollerButton` (`preserveScrollOnPrepend` cho tin cũ) |
| Một tin: ảnh đại diện, tên, nội dung, giờ, trạng thái Đang gửi / Đã gửi / Đã xem | `MessageGroup`, `Message`, `MessageAvatar` (+ `Avatar`), `MessageHeader`, `MessageContent`, `MessageFooter` |
| Bong bóng tin: của mình căn phải, của bên kia căn trái, tin bị ẩn, tin không gửi được | `BubbleGroup`, `Bubble` (`align="end"` cho tin của mình; biến thể `muted`/`secondary` cho bên kia; `destructive` cho "Không gửi được"), `BubbleContent` |
| Dải ngày, "Cuộc trò chuyện đã đóng", "Mở lại" | `Marker`, `MarkerIcon`, `MarkerContent` |
| Ô soạn tin + nút gửi, đếm ký tự | `InputGroup` + `Textarea` + `Button`; `Field` cho lỗi |
| Hộp thư admin: danh sách cuộc, chưa đọc, trạng thái | `Item`, `Badge`, `Tabs` hoặc `ToggleGroup` cho lọc trạng thái, `Input` tìm kiếm, `Pagination` |
| Admin desktop hai cột (danh sách ↔ cuộc), điện thoại một cột | bố cục bằng grid; `Sheet` nếu cần thông tin người dùng bên cạnh |
| Menu thao tác (đóng, ẩn tin, chặn) | `DropdownMenu` / `ActionsMenu` hiện có; ẩn và chặn hỏi xác nhận bằng `ConfirmDialog` + lý do |
| Rỗng, đang tải, lỗi, offline (dòng báo trên ô soạn + nút Gửi `disabled`) | `Empty`, `Skeleton`, `Spinner`, `Alert` |
| Đính kèm ảnh (bước sau) | `Attachment`, `AttachmentGroup` |

Màn và state cần đăng ký (ID chọn khi đăng ký):

- **Site học:** lối vào ở Trợ giúp (`/help`, có chấm khi có tin chưa đọc); màn chat (route đề xuất `/help/chat`). State: chưa có cuộc (rỗng + gợi ý thời gian phản hồi), đang tải, có tin, đang gửi, không gửi được, offline (đọc được, nút Gửi khoá, giữ bản nháp), bị chặn, cuộc đã đóng, chức năng tắt.
- **Site quản trị:** mục menu "Hỗ trợ" (`/admin/support`, số cuộc chờ), cuộc (`/admin/support/$conversationId`), nút "Nhắn tin" ở chi tiết người dùng. State: rỗng ("Không có tin nhắn chờ"), đang tải, lỗi, mất kết nối Realtime (đang dùng hỏi lại định kỳ), offline (khoá trả lời), tin bị ẩn, người dùng bị chặn, người dùng đã bị xoá.
- Luật giao diện hiện có vẫn áp: 360 px và Full HD, một hành động chính mỗi vùng (ở màn chat là ô soạn + nút Gửi), không hover-only, token của `index.css`, chuỗi qua `useT()`, ô nhập giữ cỡ primitive official. Màn chat là màn con nên không có chip đồng bộ (AGENTS.md); ô soạn tin dính đáy và không bị bàn phím ảo che (kiểm trên điện thoại thật hoặc giả lập).

**Bàn phím ảo (§15.6).** `apps/web/index.html` đã có `interactive-widget=resizes-content`: Chrome Android và Firefox co cả trang khi bàn phím mở. Khung chat cao theo `dvh` (không theo `vh`); Safari iOS và PWA ở chế độ standalone chưa theo `interactive-widget`, nên ở đó đo `visualViewport` và đẩy ô soạn lên, chỉ khi `visualViewport.height` nhỏ hơn chiều cao cửa sổ. Khi viết phần này phải nạp skill `modern-web-guidance` (CLAUDE.md) và kiểm trên iOS thật.

**Trình đọc màn hình (§15.7).** `MessageScrollerContent` đã có `role="log"` (mặc định `aria-live="polite"`, chỉ đọc phần thêm vào): không thêm live region nào khác cho tin mới. Vùng tin có nhãn ("Tin nhắn với đội hỗ trợ"). Trạng thái "Đang gửi / Đã gửi / Đã xem" là chữ trong `MessageFooter`, không chỉ là icon; "Không gửi được" mới dùng thông báo nổi bật hơn (toast). Không đọc lại tin của chính mình. Kiểm bằng VoiceOver và TalkBack.

## 10. Bảo mật và riêng tư

- RLS bật; mọi RPC `security definer`, `search_path` rỗng, `revoke … from public` rồi grant tường minh; test âm trong `supabase/tests/sql/support.test.sql` (`pnpm test:db`).
- PowerSync không áp RLS (nó đọc bằng role replication): sync rules lọc `user_id = auth.user_id()` là hàng rào duy nhất cho phía người dùng, và không đồng bộ `sender_id`, `hidden_reason`.
- Payload Broadcast chỉ có id; ai nghe trộm được kênh cũng không đọc được nội dung, và RLS trên `realtime.messages` chặn người không phải nhân viên.
- Nội dung chat không vào log, audit, thông báo (SUP-10). Chữ hiển thị dạng văn bản thuần; đường link trong tin hiện dạng chữ (không tự thành liên kết ở đợt đầu, tránh lừa đảo bằng link).
- Chống spam: giới hạn tốc độ (SUP-06), chặn có thời hạn (SUP-14), độ dài tối đa.

## 11. Rủi ro và giới hạn chấp nhận

| Rủi ro | Xử lý |
|---|---|
| App người dùng ở nền hoặc đóng thì không nhận tin cho tới khi mở lại | Chấp nhận (C3); giao diện không hứa trả lời ngay; push là N8 của thông báo |
| Độ trễ PowerSync thực tế lớn hơn ước tính | Đo ở C0 (§6.3); vượt thì làm điểm 2 của §6.4 |
| Broadcast lỗi, kênh rớt, tin bị lỡ | Broadcast chỉ là tín hiệu; màn admin đọc lại qua RPC khi kết nối lại và hỏi định kỳ 30 s khi kênh chưa sẵn sàng |
| `realtime.send` lỗi làm hỏng transaction gửi tin | Trigger bắt lỗi và chỉ ghi cảnh báo; có test |
| Trần 300 tin trên máy khó làm bằng Sync Streams | Chốt ở C1: hoặc giữ toàn bộ tin của cuộc (cuộc hỗ trợ thường ngắn) kèm cảnh báo khi vượt, hoặc cờ dọn; ghi quyết định vào tài liệu này |
| Người dùng muốn gửi lúc mất mạng (C16) | Bản nháp giữ nguyên, nút tự mở khi có mạng; nếu thực tế cần gửi offline thì nâng lên phương án C (xếp hàng, hỏi lại khi tin chờ quá lâu, §15.10) |
| Rớt mạng đúng lúc đang gửi, không biết server đã nhận chưa | "Thử lại" dùng cùng id nên không tạo tin trùng; nếu server đã nhận thì dòng về qua PowerSync và tin tự thành "Đã gửi" |
| Hai máy của cùng người dùng gửi cùng lúc | Mỗi tin có id riêng; thứ tự theo giờ server; không xung đột |
| Admin đọc chat như "cửa sau" để xem dữ liệu khác | C9: chat không cấp quyền gì thêm; mọi thao tác quản trị trong chat ghi audit |

## 12. Thứ tự làm

Mỗi bước một PR, có migration, test `pnpm test:db`, gate một lần trước merge (CLAUDE.md "Harness chạy lâu").

| Bước | Nội dung | Phụ thuộc |
|---|---|---|
| C0 | ✅ Chủ dự án duyệt tài liệu và trả lời §14 (2026-11-25). ✅ Đã đăng ký vào inventory (`OBJ-SUPPORT-CONVERSATION`, 5 màn `SCR-C-SUPPORT-CHAT`, `SCR-A-SUPPORT-INBOX`, `SCR-A-SUPPORT-CONVERSATION`, `SCR-A-SUPPORT-HIDE-MESSAGE`, `SCR-A-SUPPORT-BLOCK-USER`, 32 state, 14 hành động, lifecycle PLANNED) và thêm M14 vào `wbs.md` mục 14 cùng WBS YAML `WBS-SUP` (14 task), 2026-11-25. Còn lại: **đo độ trễ PowerSync thật** (một bảng thử hoặc đo trên bảng `notifications` đã có: giờ `created_at` so với giờ dòng về máy) để xác nhận §6.2 | — |
| C1 | ✅ 2026-11-25 (chưa áp production) **Nền DB:** hai bảng, RLS, `fc_support_*` (gửi, đọc, trả lời, đánh dấu, trạng thái), `app_settings`, nhóm thông báo `support`, `admin_dashboard_stats.support_waiting`, test ma trận quyền, idempotent, giới hạn tốc độ | — |
| C2 | **Đồng bộ phía người dùng:** publication, `sync-config.yaml` (`user_support`), `schema.ts`, parity, bảng cục bộ `support_marks` và nhánh tải lên của nó trong connector (bảng tin chỉ đọc, C16) | C1 |
| C3 | **Màn chat site học** (theo C10: component shadcn official; kiểm 360 px, bàn phím ảo, offline) | C2 |
| C4 | **Hộp thư admin:** `/admin/support`, cuộc, nút "Nhắn tin" ở chi tiết người dùng, Broadcast `support:inbox` + RLS `realtime.messages`, polling dự phòng, hàng đợi Tổng quan | C1 |
| C5 | **Kiểm duyệt:** ẩn tin, chặn gửi, audit; job `fc_support_purge` (`pg_cron`, việc bật extension của chủ dự án) | C4 |
| C6 | **P1:** "đang gõ", Broadcast cho màn chat người dùng nếu C0 cho thấy cần, người dùng tự đóng cuộc, ảnh đính kèm qua `media` (không gian mới `support`), mẫu trả lời nhanh, chủ đề cho từng lượt hỏi (§15.4) | C3, C4 |
| C7 | **Push khi app đóng** (C15; là N8 của hộp thư thông báo): bảng đăng ký push theo thiết bị (`platform` = `android_fcm` hoặc `web_push`, token hoặc endpoint, gỡ khi đăng xuất hoặc khi FCM/Web Push báo hết hạn: FCM `UNREGISTERED`, Web Push HTTP 404/410), nút "Bật thông báo" xin quyền khi người dùng bấm (Android 13+ cần quyền `POST_NOTIFICATIONS`), Edge Function gửi khi có `support.reply`, bấm thông báo mở màn chat. Làm Android (FCM) và Web Push; iOS native hoãn | C4; chủ dự án tạo dự án Firebase (miễn phí), thêm `google-services.json` vào `apps/web/android/app`, đặt secret service account FCM và khoá riêng VAPID cho Edge Function; thêm dependency `@capacitor/push-notifications` |

## 13. Tiêu chí chấp nhận

- **AC-S01.** `authenticated` không `insert/update/delete` thẳng được `support_conversations`, `support_messages`; chỉ qua RPC.
- **AC-S02.** Người dùng A không đọc được cuộc hay tin của B qua RLS, RPC hay sync rules; giáo viên, hiệu trưởng, `editor` không mở được hộp thư admin hay gọi RPC nhân viên.
- **AC-S03.** Gửi cùng một id hai lần chỉ tạo một tin; rớt mạng sau khi server đã lưu rồi bấm "Thử lại" thì vẫn một tin; tin tạm và dòng PowerSync về sau không hiện thành hai tin.
- **AC-S04.** Tin của người dùng đặt cuộc về `open`; tin của nhân viên đặt `waiting_user` và tạo (hoặc gộp) đúng một thông báo `support.reply` chưa đọc; gửi tin vào cuộc đã đóng mở lại cuộc kèm tin hệ thống.
- **AC-S05.** "Đã xem" hiện khi mốc đọc của bên kia vượt giờ của tin; mốc không lùi khi đánh dấu đến muộn hoặc ngược thứ tự.
- **AC-S06.** Vượt 20 tin/phút hoặc tin quá 2 000 ký tự bị từ chối với mã riêng; máy hiện "Không gửi được" kèm lý do và Thử lại / Xoá; chữ đã gõ không mất.
- **AC-S07.** Người bị chặn không gửi được tới khi hết hạn; vẫn đọc được lịch sử; ẩn tin và chặn đều có dòng audit với lý do, không chứa nội dung tin.
- **AC-S08.** Payload Broadcast và payload thông báo không chứa nội dung tin; người không phải nhân viên không nghe được `support:inbox`.
- **AC-S09.** `realtime.send` lỗi không làm hỏng việc lưu tin.
- **AC-S10.** Độ trễ đo ở môi trường thật đạt §6.3, hoặc có ghi rõ số đo và quyết định ở §6.4.
- **AC-S11.** Offline: người dùng đọc được lịch sử, gõ được bản nháp, nút Gửi khoá kèm lời giải thích, không có tin nào được xếp hàng hay tự gửi khi có mạng lại; bản nháp còn sau khi tải lại trang và bị xoá khi đăng xuất. Admin khoá ô trả lời khi offline và báo rõ.
- **AC-S12.** Giao diện ở 360 px và Full HD đạt luật hiện có (một hành động chính, axe sạch, ô soạn không bị bàn phím che), kiểm bằng ảnh đã xem; mọi chuỗi qua `useT()` đủ vi và en.
- **AC-S13.** `schema-parity.test.ts` qua khi thêm hai bảng đồng bộ và bảng cục bộ chỉ-chèn; `sender_id`, `hidden_reason` không có trong schema client.

## 14. Quyết định của chủ dự án (2026-11-25)

Chủ dự án trả lời toàn bộ câu hỏi mở ngày 2026-11-25. Không còn điểm nào chặn C1.

| # | Câu hỏi | Quyết định | Áp vào |
|---|---|---|---|
| Q1 | Ai trả lời? | `admin` và `super_admin`; không thêm vai trò `support` | §3 |
| Q2 | Danh tính người trả lời | Tên hiển thị của admin (không có thì "Đội hỗ trợ"); không bao giờ lộ e-mail, id | SUP-04 |
| Q3 | Phạm vi lâu dài | Đợt này chỉ người dùng ↔ hỗ trợ; **sau này mở chat giáo viên ↔ học viên** bằng một tài liệu riêng | §1 |
| Q4 | Thời gian phản hồi hiển thị | "Thường phản hồi trong vài giờ" | `support.reply_hint` (§8) |
| Q5 | Ảnh đính kèm | Để sau, bước C6 | C8 |
| Q6 | Lưu giữ, tự đóng | Xoá 365 ngày sau khi đóng; tự đóng sau 7 ngày chờ người dùng | SUP-11, §4.4 |
| Q7 | Báo tin khi app đóng | **Chỉ dùng đường miễn phí**: WebSocket/PowerSync khi app mở; khi app đóng thì **FCM cho app Android làm trước** và Web Push chuẩn cho trình duyệt/PWA; **APNs (app iOS native) hoãn** vì phí Apple Developer, chủ dự án cân nhắc sau | C15, C7 |
| Q8 | Giờ trực | Không có giờ cố định: `support.office_hours = null`, không có câu "ngoài giờ" | C11 |

## 15. Best practice đã tra và phương án chọn (2026-11-25)

Tra trên Internet theo yêu cầu của chủ dự án. Mỗi mục: điều nguồn nói, phương án đã cân nhắc, phương án chọn. Nguồn từ nhà cung cấp (Supabase, PowerSync, Zendesk, Intercom, Chrome, MDN, W3C, WebKit) được tin hơn blog và diễn đàn; số liệu chỉ có ở blog hay diễn đàn thì ghi rõ.

### 15.1 Đường truyền tin: PowerSync, Realtime hay hỏi định kỳ

- **Nguồn:** PowerSync đọc thay đổi qua logical replication slot của Postgres và đẩy xuống máy qua kết nối đang mở, công bố "near real-time … (< 1s delay)" ([PowerSync FAQ](https://docs.powersync.com/resources/faq)); PowerSync có hướng dẫn chính thức dựng chat offline-first trên Supabase ([Flutter tutorial](https://powersync.com/blog/flutter-tutorial-building-an-offline-first-chat-app-with-supabase-and-powersync), [Supabase + PowerSync](https://docs.powersync.com/integration-guides/supabase-+-powersync)). Chưa tìm được benchmark độc lập có số đo.
- **Phương án:** (a) chỉ Realtime cho cả hai phía; (b) chỉ PowerSync cho cả hai phía; (c) PowerSync phía người dùng + RPC/Broadcast phía admin.
- **Chọn (c)** (C4, C5): (a) mất đọc lịch sử khi offline, mỗi app đang mở tốn một kết nối Realtime; (b) phải đồng bộ hộp thư của mọi người xuống máy admin, trái D1 của `offline-sync.md`. Độ trễ của (c) dưới mục tiêu §6.3 theo số công bố; bước C0 đo lại.

### 15.2 Supabase Realtime: Broadcast, kênh riêng tư, hạn mức

- **Nguồn:** Postgres Changes kiểm quyền mỗi sự kiện cho từng người nghe và xử lý một luồng; nên dùng Broadcast từ DB ([Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes)). Kênh riêng tư cấp quyền bằng RLS trên `realtime.messages`, cờ `private` của `realtime.send` phải khớp kênh ở client, gọi `setAuth()` trước khi đăng ký ([Broadcast](https://supabase.com/docs/guides/realtime/broadcast), [Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization), [Broadcast and Presence Authorization](https://supabase.com/blog/supabase-realtime-broadcast-and-presence-authorization)). Hạn mức Free 200 kết nối đỉnh, 2 triệu tin/tháng; Pro 500 kết nối, 5 triệu tin/tháng ([Realtime Pricing](https://supabase.com/docs/guides/realtime/pricing), [Realtime Limits](https://supabase.com/docs/guides/realtime/limits); trang Quotas ghi số khác cho gói Team, kiểm lại khi lên gói).
- **Chọn:** Broadcast từ trigger, payload chỉ id, kênh riêng tư, bật private-only, topic theo uuid (C14, §7.3). Lượng tin của kênh hỗ trợ (vài admin) nhỏ hơn hạn mức Free nhiều bậc.

### 15.3 Chống trùng, thứ tự, "đã xem"

- **Nguồn:** khoá chống trùng do client sinh (uuid v4), dùng lại khi thử lại ([Svix idempotency](https://docs.svix.com/idempotency)); Matrix yêu cầu client gửi `txnId` để server bảo đảm idempotent; server không nên tin id của client ngoài việc chống trùng ([thảo luận Vercel AI SDK](https://community.vercel.com/t/server-side-user-message-id-generation-in-ai-sdk-to-prevent-client-side-manipulation/35339)). "Đã xem" theo mốc mỗi người mỗi cuộc rẻ hơn ghi từng tin, tự idempotent, đúng khi dùng nhiều máy; gửi mốc cao nhất có debounce ([LLD Read Receipts](https://www.techinterview.org/post/3233472202/lld-read-receipts/), [PubNub Read Receipts](https://scalabl3.github.io/pubnub-design-patterns/2017/04/19/Read-Receipts.html)). Mốc không cho biết tin cũ bị bỏ qua, nhưng với hội thoại hai bên thì chấp nhận được.
- **Chọn:** uuid do máy sinh + kiểm chủ ở server (SUP-05); thứ tự theo giờ server rồi id; hai mốc đọc mỗi cuộc, debounce 1 s (SUP-07, C13).

### 15.4 Mô hình hộp thư hỗ trợ

- **Nguồn:** Zendesk mặc định một luồng liên tục cho mỗi khách, hợp khi khách quay lại cùng vấn đề; tách nhiều cuộc là lựa chọn của gói cao hơn, cần khi phải giao từng vấn đề cho người khác nhau ([Choosing your conversational style](https://support.zendesk.com/hc/en-us/articles/11033443163546-Choosing-and-implementing-your-conversational-style), [Designing your conversational messaging workflow](https://support.zendesk.com/hc/en-us/articles/5746068733338-Designing-your-conversational-messaging-workflow), [cộng đồng Zendesk](https://support.zendesk.com/hc/ko/community/posts/6452230615706-Messaging-create-a-new-separate-tickets-for-each-different-issues-reported-in-a-messaging-conversation)). Intercom: khách chờ được nếu biết khi nào có trả lời; đặt giờ làm việc và thời gian phản hồi dự kiến; tin tự động khi lâu chưa có người trả lời ([Intercom live chat support](https://www.intercom.com/blog/live-chat-support/), [cộng đồng Intercom](https://community.intercom.com/messenger-8/how-do-you-handle-customers-expecting-instant-replies-in-intercom-messenger-14016); hai nguồn sau là blog và diễn đàn). Nhu cầu chat thay đổi theo giờ, cần chuẩn bị nhân lực ([LiveChat](https://www.livechat.com/success/live-chat-average-response-time/)).
- **Chọn:** giữ một cuộc mỗi người (C2), thêm tin xác nhận và giờ làm việc (C11, SUP-16), báo va chạm giữa nhân viên (C12). Chủ đề cho từng lượt hỏi để ở C6 (dùng khi cần thống kê theo loại vấn đề).

### 15.5 Push khi app đóng

- **Nguồn:** iOS 16.4+ chỉ nhận Web Push khi web app đã thêm vào Màn hình chính, và phải xin quyền khi người dùng bấm ([WebKit: Web Push for Web Apps on iOS and iPadOS](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [Apple: Sending web push notifications](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)). Với Capacitor, các hướng dẫn 2026 dùng FCM qua plugin cộng đồng `@capacitor-firebase/messaging`, và đóng gói web vào app thay vì tải URL từ xa; Simulator iOS không nhận push ([DEV: Capacitor push guide](https://dev.to/saltorgil/the-complete-guide-to-capacitor-push-notifications-ios-android-firebase-bh4), [Apple Developer Forums](https://developer.apple.com/forums/thread/789719); nguồn cộng đồng, kiểm lại khi làm).
- **Vì sao cần Firebase (chỉ để dùng FCM):** trên Android, app không được tự giữ kết nối khi đóng hoặc ở nền (Doze và giới hạn chạy nền của hệ điều hành cắt nó; app này còn tự ngắt đồng bộ khi ẩn). Mọi push tới máy Android đi qua một đường duy nhất của Google: Google Play services giữ **một** kết nối chung cho mọi app và nhận tin từ máy chủ FCM. FCM nằm trong Firebase, nên phải tạo một dự án Firebase để có định danh của app (`google-services.json`) và quyền gửi (service account cho Edge Function). Không dùng database, đăng nhập hay dịch vụ nào khác của Firebase; dữ liệu vẫn ở Supabase. Luồng: admin trả lời → Edge Function → máy chủ FCM → điện thoại hiện thông báo → người dùng bấm → app mở, PowerSync tải tin thật. **Push không chứa nội dung tin** (SUP-10): chỉ "Đội hỗ trợ đã trả lời bạn". Web Push của trình duyệt cũng đi qua dịch vụ push của hãng trình duyệt nhưng không cần tạo dự án Firebase.
- **Chọn (chủ dự án, Q7: chỉ đường miễn phí, Android trước):** bước C7 làm FCM cho app Android bằng plugin official `@capacitor/push-notifications` và Web Push chuẩn (VAPID) cho trình duyệt/PWA; APNs cho app iOS native hoãn tới khi chủ dự án quyết về tài khoản Apple Developer; không e-mail ngoài; chỉ push loại `support.reply` trước.

### 15.6 Ô soạn tin và bàn phím ảo

- **Nguồn:** `interactive-widget=resizes-content` làm Chrome Android co cả trang khi bàn phím mở ([Chrome for Developers](https://developer.chrome.com/blog/viewport-resize-behavior), [HTMHell](https://htmhell.dev/adventcalendar/2024/4/)); `dvh` không tính bàn phím; Safari chưa hỗ trợ `interactive-widget` ([WebKit bug 259770](https://bugs.webkit.org/show_bug.cgi?id=259770)), PWA standalone trên iOS có lỗi riêng; `visualViewport` là cách đo bàn phím ([DEV: visualViewport](https://dev.to/franciscomoretti/fix-mobile-keyboard-overlap-with-visualviewport-3a4a)).
- **Chọn:** giữ meta đã có, khung theo `dvh`, đo `visualViewport` cho iOS (§9).

### 15.7 Khả năng tiếp cận

- **Nguồn:** chat dùng `role="log"` (mặc định `aria-live="polite"`, `aria-atomic="false"`, chỉ đọc phần thêm), có nhãn; `assertive` chỉ cho thông báo phải ngắt lời; VoiceOver và NVDA đọc khác nhau, phải thử thật ([MDN: log role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/log_role), [W3C ARIA23](https://w3.org/WAI/WCAG22/Techniques/aria/ARIA23.html), [GOV.UK: accessible webchats](https://accessibility.blog.gov.uk/2016/12/09/patterns-for-accessible-webchats/)).
- **Chọn:** dùng live region có sẵn của `MessageScroller` của shadcn, trạng thái bằng chữ, lỗi gửi bằng toast (§9).

### 15.8 "Đang gõ"

- **Nguồn:** throttle sự kiện gửi khoảng 3–5 s và tự tắt chỉ báo sau 3–5 s khi không có tín hiệu dừng ([Ably typing](https://ably.com/docs/chat/rooms/typing), [PubNub typing indicator](https://www.pubnub.com/docs/chat/chat-sdk/build/features/channels/typing-indicator), [Zulip typing indicators](https://zulip.readthedocs.io/en/latest/subsystems/typing-indicators.html)).
- **Chọn:** giữ §6.4 điểm 3 (gửi tối đa mỗi 3 s, tắt sau 5 s), vẫn là P1.

### 15.9 Chưa tra được

- Số đo độ trễ thật của PowerSync Cloud (có repo đo tải cộng đồng `powersync-community/powersync-load-testing-baseline`, chưa đọc được kết quả): thay bằng bước đo C0.
- Chưa so sánh với dịch vụ chat thuê ngoài (Intercom, Crisp, Stream): loại khỏi phạm vi vì đưa dữ liệu người học ra bên thứ ba và thêm phí; nếu chủ dự án muốn cân nhắc thì là một ADR riêng.

### 15.10 Gửi tin khi offline (chủ dự án chọn B, 2026-11-25)

- **Các app khác làm gì** (hiểu biết chung, lượt này không tra lại nguồn): app nhắn tin cá nhân như WhatsApp, Telegram, Messenger, iMessage, Signal xếp hàng tin gửi lúc mất mạng (biểu tượng đồng hồ / "Đang gửi…", tự gửi khi có mạng); Gmail giữ thư ở Hộp thư đi. Widget chat hỗ trợ nhúng trên web thường chỉ báo lỗi kết nối khi mất mạng.
- **Phương án:** A, xếp hàng như WhatsApp; B, khoá nút Gửi khi offline, vẫn đọc lịch sử và giữ bản nháp; C, xếp hàng nhưng tin chờ quá ngưỡng (ví dụ 1 giờ) thì hỏi người dùng gửi, sửa hay xoá.
- **Chọn B** (C16, SUP-13): kênh hỗ trợ cần người dùng biết chắc đội đã nhận; A gây ba rủi ro (tưởng đã gửi, tin tới muộn lạc ngữ cảnh, bị từ chối sau vài giờ). B cũng gọn hơn: không có nhánh tải lên và `upload-rejection` cho bảng tin, "Đã gửi" hiện ngay khi RPC trả về. Nâng lên C khi số liệu thật cho thấy người dùng cần gửi lúc mất mạng.

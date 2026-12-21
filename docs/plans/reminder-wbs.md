# StudyBloom — Kế hoạch: nhắc ôn trên điện thoại (Capacitor)

Kế hoạch cho WP **6.2** (vỏ Capacitor) và **6.9** (nhắc ôn) của [`wbs.md`](wbs.md). Nghiệp vụ: [`business-rules.md`](../product/business-rules.md) §6 "Nhắc ôn". Quyết định: MDEC-006 trong [`implementation/wbs/manifest.yaml`](../implementation/wbs/manifest.yaml) (chủ dự án 2026-11-14). Đã bắt đầu làm 2026-11-14 (`WBS-REL-REL-007..009`, `WBS-SRS-DOM-011`, `WBS-FND-COM-011`, `WBS-SRS-COM-001`, `WBS-SRS-DATA-005`, `WBS-SRS-DATA-006`, `WBS-SRS-DATA-007`, `WBS-SRS-INT-003`, `WBS-INT-INT-007`, `WBS-SRS-QA-004`, `WBS-SRS-UI-010`).

- **Nguồn chi tiết là YAML:** các task `WBS-SRS-*` trong [`tasks/srs.yaml`](../implementation/wbs/tasks/srs.yaml), `WBS-REL-REL-*` trong [`tasks/release.yaml`](../implementation/wbs/tasks/release.yaml), `WBS-FND-COM-011` và `WBS-INT-INT-007`. File này là bản tổng quan; sửa task thì sửa YAML trước rồi cập nhật bảng ở đây.
- **Trạng thái:** ⬜ chưa làm, 🔶 làm một phần. Chỉ ✅ khi có code và test trong repo, kèm bằng chứng trong YAML. Phần cần máy thật mà chưa có máy thì ghi BLOCKED, không đánh dấu xong bằng mock.

## 1. Mục tiêu và luật đã chốt

Người học được nhắc khi có thẻ đến hạn ôn, **nhưng chỉ trong khung giờ họ tự đặt**. Thẻ đến hạn ngoài khung thì thông báo được hoãn tới đầu khung kế tiếp. Luật đầy đủ ở `business-rules.md` §6; tóm tắt:

| Luật | Nội dung |
|---|---|
| Bật/tắt | Mặc định bật. Chỉ có trên app Android/iOS; bản web/PWA không có nhắc ôn (không lên lịch thông báo được nếu không có server push). |
| Khung giờ | Từ 1 tới 4 khung (chủ dự án 2026-11-14), mỗi khung có giờ bắt đầu và kết thúc, áp cho mọi ngày; mặc định một khung 08:00–21:00; theo múi giờ hiện tại của máy. Khung qua nửa đêm (22:00–02:00) hợp lệ; khung chồng nhau tính như hợp. |
| Khi nào báo | Có thẻ mới đến hạn kể từ lần báo trước; app không đang mở; người dùng không vắng từ 22 ngày. |
| Hoãn | Mốc đến hạn ngoài khung dời tới đầu khung kế tiếp; mọi mốc trong lúc đóng khung gộp thành một thông báo. |
| Giãn cách | Hai lần báo cách nhau ít nhất 60 phút, hoặc 5 phút nếu khoảng ôn nhỏ nhất của hộp 1..7 ≤ 60 phút (khoảng của Lexilize). Mốc rơi vào giữa thì dời tới hết khoảng giãn cách. |
| Nội dung | Danh sách bộ thẻ gốc kèm số thẻ quá hạn tại lúc báo (bộ ẩn vẫn tính, thẻ bị loại không tính). |
| Bấm vào | Mở app ở trang Hôm nay (ôn tập). |
| Quyền | Xin quyền thông báo sau phiên học đầu tiên trên app (khi đã có thẻ để nhắc) hoặc khi người dùng bật công tắc; không xin lúc mở app lần đầu. Bị từ chối thì công tắc hiện trạng thái tắt kèm lời nhắc mở cài đặt hệ thống. |

**Khác Lexilize:** Lexilize kiểm tra định kỳ trong nền (AlarmManager + WorkManager) và không có điều kiện giờ. StudyBloom thêm khung giờ và **tính trước lịch** rồi giao cho hệ điều hành giữ, không chạy nền.

## 2. Cách làm

```
[app xuống nền · trả lời thẻ · tải đồng bộ về · đổi cài đặt · đổi khoảng ôn]
    → đọc mốc đến hạn của thẻ đang học (SQL đóng gói, DB trên máy)
    → reminderPlan(...)            // domain thuần, srs/domain/reminder-plan.ts
    → huỷ lịch cũ + lên lịch mới   // @capacitor/local-notifications, tối đa 48 thông báo
[app lên foreground] → huỷ mọi thông báo đang chờ, ghi lần mở app
(đổi dữ liệu khi app đang mở: không làm gì, lần xuống nền tính lại một lần; đổi khi app ở nền: tính lại, gộp trong 2 giây)
```

- **Không chạy nền, không mở DB ngoài giao diện** (ISS-0012 không còn là rủi ro). Lịch chỉ được tính khi app chạy.
- **`reminderPlan` là hàm thuần** (`features/srs/domain/reminder-plan.ts`): vào là các mốc `dueAt` theo bộ gốc, `now`, khung giờ, khoảng giãn cách, lần mở app cuối, lần báo cuối; ra là danh sách `{at, decks[{id, name, count}], total}`. Test được bằng Vitest, không cần thiết bị.
- **Giới hạn:** tối đa 48 thông báo (iOS giữ tối đa 64 thông báo chờ) và không quá `lần mở app cuối + 22 ngày`.
- **Lần báo cuối:** hệ điều hành tự gửi nên app không biết lúc nào đã báo. Mỗi lần lên lịch, app lưu danh sách mốc đã đặt; lần tính sau lấy mốc lớn nhất ≤ `now` làm lần báo cuối. Khi lưu kế hoạch mới, mốc đó được giữ lại cùng các mốc mới, nếu không lần tính sau sẽ quên lần đã báo (`srs/data/reminder-device-state.ts`).
- **Nơi đặt code** (MDEC-014: không có lớp port giữa các feature): phần gọi plugin và kiểm tra nền tảng ở `infrastructure/capacitor/`; `features/srs` có domain (`reminder-plan.ts`), data (SQL đọc mốc đến hạn, bộ lập lịch), hook gắn sự kiện và component cài đặt.
- **Cài đặt** lưu trong bảng đồng bộ `user_preferences` (`reminder.enabled`, `reminder.windows`: 1–4 khung, chủ dự án 2026-11-14), không cần migration; lần mở app cuối và các mốc đã đặt là dữ liệu riêng của máy.

## 3. Rủi ro và giới hạn chấp nhận

| Rủi ro | Xử lý |
|---|---|
| Ôn trên máy khác: điện thoại vẫn báo theo lịch cũ cho tới lần mở app kế tiếp | Chấp nhận ở giai đoạn này. Giai đoạn 2 (chưa lên kế hoạch): push từ server qua FCM/APNs, cần bảng token thiết bị và Edge Function. |
| Doze/tiết kiệm pin làm trễ thông báo | Chấp nhận trễ vài phút; không khai báo quyền báo thức chính xác (`SCHEDULE_EXACT_ALARM`). Đo trên máy ở `WBS-SRS-REL-002`. |
| Đổi múi giờ khi app đóng | Lịch đã đặt theo thời điểm tuyệt đối; lần mở app kế tiếp tính lại theo múi giờ mới. |
| `@powersync/capacitor` đang beta, mã hoá trên native chưa hỗ trợ (README của 0.10.0) | Đã ghim 0.10.0 và ghi giới hạn ở [`capacitor-setup.md`](../runbooks/capacitor-setup.md); các kiểm trên máy của `WBS-REL-REL-008` còn chờ thiết bị. Repo hiện không mã hoá DB trên web. |
| Không có máy Android/iOS trong môi trường agent | Task trên máy thật chờ `EXT-ANDROID-DEVICE`, `EXT-IOS-DEVICE`; ghi BLOCKED tới khi có. |

## 4. Task

Thứ tự: vỏ Capacitor (6.2) và phần domain chạy song song; adapter và gắn sự kiện cần vỏ; kiểm trên máy sau cùng.

### 4.1 Vỏ Capacitor — WP 6.2

| ID | Task | Phụ thuộc | Cỡ | P | Trạng thái |
|---|---|---|---|---|---|
| `WBS-REL-REL-007` | Dự án Capacitor 8 (Android + iOS): `capacitor.config.ts`, `android/`, `ios/`, script build + `cap sync`, nhận biết nền tảng, không đăng ký service worker trong app native | — | M | P1 | 🔶 còn mở app trên máy (`WBS-REL-REL-010`); xem [`capacitor-setup.md`](../runbooks/capacitor-setup.md) |
| `WBS-REL-REL-008` | PowerSync trên SQLite native: `@powersync/capacitor` cho Android/iOS, giữ `@powersync/web` cho web; mở DB khi mất mạng, đồng bộ, đổi tài khoản | 007 | L | P1 | 🔶 chọn driver theo nền tảng đã có; còn các kiểm trên máy |
| `WBS-REL-REL-009` | Deep link đăng nhập Supabase, nút back Android, safe area, vòng đời app (`@capacitor/app`) | 007 | M | P1 | 🔶 code + test đã có; còn Redirect URL trên Supabase và kiểm trên máy |
| `WBS-REL-REL-010` | Kiểm khói trên máy Android và iOS: cài, đăng nhập, học offline, đồng bộ | 008, 009, thiết bị | S | P2 | BLOCKED (không có máy) |

### 4.2 Nhắc ôn — WP 6.9

| ID | Task | Phụ thuộc | Cỡ | P | Trạng thái |
|---|---|---|---|---|---|
| `WBS-SRS-DOM-011` | `reminderPlan`: khung giờ (kể cả qua nửa đêm), hoãn, gộp, giãn cách 5/60 phút, mốc 22 ngày, giới hạn 48, nội dung theo bộ gốc | — | M | P1 | 🔶 `srs/domain/reminder-plan.ts`: đủ tiêu chí và test; YAML giữ PARTIAL vì DOM-001, DOM-008 còn PARTIAL |
| `WBS-SRS-DOM-012` | Port và luật re-arm của Lexilize | — | — | — | DEFERRED (MDEC-014; luật bật/tắt nằm trong `reminderPlan`) |
| `WBS-FND-COM-011` | Kiểm tương thích `@capacitor/local-notifications` (quyền Android 13+, giới hạn iOS, thông báo không chính xác, payload khi app tắt hẳn) và viết wrapper `infrastructure/capacitor/local-notifications.ts` (trên web không làm gì) | REL-007 | S | P1 | 🔶 wrapper + test với plugin giả, kết quả kiểm ở `capacitor-setup.md`; còn chạy trên máy |
| `WBS-SRS-COM-001` | Thêm `@capacitor/local-notifications` (chủ dự án duyệt trong MDEC-006); chỉ `infrastructure/capacitor` được import; không thêm gói chạy nền | FND-COM-011, REL-007 | XS | P1 | 🔶 đã thêm 8.3.1, guard cùng major; còn build Android/iOS |
| `WBS-SRS-DATA-005` | Tuỳ chọn nhắc ôn: `reminder.enabled`, `reminder.windows` (đồng bộ); lần mở app cuối, các mốc đã đặt (riêng máy) | — | S | P1 | 🔶 phần nhắc ôn đã có (`srs/domain/reminder-setting.ts`, `srs/data/reminder-device-state.ts`); YAML giữ PARTIAL vì DOM-009 |
| `WBS-SRS-DATA-006` | Bộ lập lịch: huỷ + đặt lại theo kế hoạch qua wrapper, một channel Android, dải id riêng, payload mở Hôm nay; trên web không làm gì | COM-001, FND-COM-011 | M | P1 | 🔶 `srs/data/reminder-scheduler.ts` + test; YAML giữ PARTIAL vì COM-001, FND-COM-011 |
| `WBS-SRS-DATA-007` | Tính lại lịch khi app chạy: SQL đọc mốc đến hạn theo bộ gốc, gọi `reminderPlan`, chuỗi i18n (vi/en, số nhiều), gọi bộ lập lịch; lỗi thì ghi log, không làm hỏng app | DOM-011, DATA-005, DATA-006 | M | P1 | 🔶 `srs/data/reminder-replanner.ts` + SQL + chuỗi vi/en, có test; chưa gắn sự kiện (INT-003) |
| `WBS-SRS-UI-010` | Nhóm cài đặt "Nhắc ôn": công tắc, giờ bắt đầu, giờ kết thúc, trạng thái quyền; chỉ hiện trên app native. Theo quy trình "khám phá bố cục trước" của `CLAUDE.md` | DATA-005, DATA-006 | S | P2 | 🔶 chủ đề "Nhắc ôn", 1–4 khung giờ (chủ dự án), nút mở cài đặt máy; còn kiểm trên máy |
| `WBS-SRS-INT-003` | Gắn sự kiện: xuống nền → tính lại; lên foreground → huỷ + ghi lần mở; trả lời thẻ, tải đồng bộ, đổi cài đặt, đổi khoảng ôn → tính lại (gộp trong khoảng chờ ngắn); xin quyền sau phiên học đầu tiên | DATA-007, REL-009 | M | P1 | 🔶 `srs/data/reminder-lifecycle.ts` + `app/shell/review-reminders.tsx`, có test; còn chạy trên máy |
| `WBS-INT-INT-007` | Bấm thông báo mở trang Hôm nay, kể cả khi app đang tắt hẳn | REL-009 | M | P2 | 🔶 bấm nhắc ôn mở `/study` (Trang chủ), kể cả khi app tắt hẳn; phần trình phát chưa có |
| `WBS-SRS-REL-001` | Cấu hình Android (`POST_NOTIFICATIONS`, icon, không có quyền báo thức chính xác) và iOS (quyền thông báo) | COM-001, REL-007 | S | P2 | 🔶 đã bỏ `SCHEDULE_EXACT_ALARM` (và 2 quyền sinh trắc học thừa), icon `ic_stat_reminder`; iOS không cần thêm gì; còn kiểm trên máy |
| `WBS-SRS-QA-004` | Bộ test chấp nhận trên máy chủ (đồng hồ giả, bộ lập lịch giả) và danh sách kiểm trên máy | DATA-007, INT-003 | M | P2 | 🔶 bộ test chấp nhận + ánh xạ TC (§6); còn danh sách kiểm trên máy |
| `WBS-SRS-REL-002` | Đo trên máy: Doze, khởi động lại máy, tắt app, đổi múi giờ, khung giờ, giới hạn iOS, bấm thông báo khi app tắt hẳn | REL-001, INT-003, thiết bị | S | P3 | ⬜ |

Làm được ngay, chưa cần Capacitor: `WBS-SRS-DOM-011`, phần tuỳ chọn của `WBS-SRS-DATA-005`, câu SQL và phần tính của `WBS-SRS-DATA-007` (test trên SQLite như các repository khác).

## 5. DoD riêng

- `reminderPlan` có test cho: mốc trong khung, mốc ngoài khung, khung qua nửa đêm, gộp ban đêm, giãn cách 60 000 ms và 5 phút, mốc 22 ngày, giới hạn 48, tắt nhắc ôn, không có thẻ, thẻ đến hạn đúng `now`.
- Chuỗi thông báo qua `l10n/messages/` (vi là nguồn, en đủ khoá), không viết số hay giờ vào chuỗi.
- Không thêm gói chạy nền, không khai báo `SCHEDULE_EXACT_ALARM`/`USE_EXACT_ALARM`.
- Đổi cài đặt (thêm nhóm "Nhắc ôn") theo quy trình UI của `CLAUDE.md`, axe sạch, ảnh 360 px đã xem.
- Kết quả trên máy thật ghi vào PR; chưa có máy thì BLOCKED.

## 6. Ánh xạ test của Lexilize (`WBS-SRS-QA-004`)

Mỗi test của `FEAT-SRS-REMINDER` (và `TC-SRS-040`, `TC-SRS-081`) là một test chạy trên máy chủ, một bước kiểm trên máy (chờ thiết bị, `WBS-SRS-REL-002`), hoặc không áp dụng kèm lý do. Lexilize kiểm định kỳ trong nền; StudyBloom tính trước và giao hệ điều hành giữ (MDEC-006), nên các test về chu kỳ báo thức đổi thành test về lịch đã đặt. Bộ test chấp nhận: `apps/web/src/features/srs/reminder-acceptance.contract.test.ts` (chuỗi đầy đủ trên schema client: SQL → `reminderPlan` → chuỗi → bộ lập lịch → trạng thái máy, qua vòng đời app giả và đồng hồ giả).

| TC | Kết quả | Ở đâu |
|---|---|---|
| TC-SREM-001 (tắt công tắc) | Máy chủ: tắt thì lịch bị xoá | `reminder-acceptance.test.ts`, `reminder-replanner.test.ts` |
| TC-SREM-002 (nhắc do người dùng đặt) | Không áp dụng: StudyBloom không có nhắc theo giờ do người dùng đặt (ngoài Core) | |
| TC-SREM-003 (bật lại không xin quyền) | Máy chủ: bật/tắt chỉ đổi tuỳ chọn, quyền chỉ hỏi sau phiên đầu tiên | `reminder-lifecycle.test.ts`; phần công tắc ở `WBS-SRS-UI-010` |
| TC-SREM-004 (khoảng 5/60 phút) | Máy chủ | `reminder-plan.test.ts` (`reminderSpacingMs`), `reminder-acceptance.test.ts` |
| TC-SREM-005 (báo thức theo lưới giờ, một báo thức) | Đổi: không có báo thức định kỳ; lịch là danh sách thông báo, thay thế trọn mỗi lần (dải id riêng) | `reminder-scheduler.test.ts` |
| TC-SREM-006 (mở app) | Máy chủ: mở app thì huỷ thông báo chờ, ghi lần mở | `reminder-lifecycle.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-007 (đổi khoảng ôn) | Máy chủ: khoảng 45 phút cho giãn cách 5 phút; khoảng đổi từ máy khác tính lại khi app ở nền | `reminder-acceptance.test.ts`, `reminder-lifecycle.test.ts` |
| TC-SREM-008, TC-SREM-009 (khởi động lại máy) | Thiết bị: plugin đặt lại thông báo chờ sau khi khởi động (receiver `BOOT_COMPLETED`); app không tự xử lý | `WBS-SRS-REL-002`, BLOCKED |
| TC-SREM-010 (luồng báo đầy đủ) | Máy chủ | `reminder-acceptance.test.ts` |
| TC-SREM-011 (app đang mở, tắt, không có bộ) | Máy chủ | `reminder-acceptance.test.ts` |
| TC-SREM-012 (đến hạn đúng lúc chưa tính) | Máy chủ | `reminder-plan.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-013 (22 ngày) | Máy chủ | `reminder-plan.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-014 (60 000 ms, không báo lặp) | Máy chủ | `reminder-plan.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-015 (thiếu quyền) | Đổi: thiếu quyền thì không đặt gì và không tính là đã báo, nên cấp quyền xong vẫn được báo (Lexilize ghi là đã báo và bỏ qua) | `reminder-acceptance.test.ts`, `reminder-scheduler.test.ts` |
| TC-SREM-016 (đọc DB lỗi) | Máy chủ | `reminder-replanner.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-017 (bộ ẩn, bộ con, thẻ bị loại) | Máy chủ | `reminder-replanner.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-018 (tiến trình bị tắt) | Không áp dụng trên máy chủ: không có code chạy nền; hệ điều hành giữ và hiện thông báo. Thiết bị: hiện khi app bị tắt hẳn | `WBS-SRS-REL-002`, BLOCKED |
| TC-SREM-019 (nội dung) | Máy chủ: vi/en, số nhiều, tối đa 3 dòng | `reminder-replanner.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-020 (bấm thông báo) | Máy chủ: mở `/study`; thiết bị: từ app tắt hẳn | `native-navigation.test.tsx`; `WBS-SRS-REL-002` |
| TC-SREM-021 (vuốt bỏ, ôn từ icon, tắt) | Máy chủ: vuốt bỏ không báo lại cùng thẻ; tắt thì xoá lịch. Khác Lexilize: mở app huỷ thông báo chờ (thông báo đã hiện vẫn nằm đó tới khi người dùng xoá) | `reminder-acceptance.test.ts` |
| TC-SREM-022 (không có giờ yên lặng) | Đổi theo MDEC-006: có khung giờ; thẻ đến hạn ban đêm chờ tới đầu khung | `reminder-plan.test.ts`, `reminder-acceptance.test.ts` |
| TC-SREM-023 (xin quyền sau kết quả game lần 2) | Đổi: xin một lần sau phiên học đầu tiên đã hoàn thành, không hỏi khi hệ điều hành đã quyết định | `reminder-lifecycle.test.ts` |
| TC-SRS-040, TC-SRS-081 (thẻ đến hạn theo hộp) | Máy chủ: mốc đến hạn lấy từ `dueAt` | `reminder-replanner.test.ts` (cùng mốc với `dueAt`) |

**Kiểm trên máy** (`WBS-SRS-REL-002`, chờ `EXT-ANDROID-DEVICE`, `EXT-IOS-DEVICE`): Doze, khởi động lại máy, tắt hẳn app, đổi múi giờ, khung giờ thật, giới hạn 64 thông báo trên iOS, bấm thông báo khi app tắt hẳn, hộp thoại xin quyền, icon thông báo. Ghi VERIFIED / FAILED / BLOCKED vào đây khi có máy.

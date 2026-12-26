# MemoX — Quảng cáo

> **Trạng thái: đã chốt (2026-11-14; chủ dự án trả lời các câu hỏi chính và giao agent chọn phương án cho phần còn lại, các lựa chọn đó ghi "agent chọn" kèm lý do). Cài đặt một phần (2026-11-18): phần database (WBS 12.5, `20261122020000_ad_config.sql`) đã có trong repo và qua `pnpm test:db`, chưa áp lên Supabase thật; chưa có interface `infrastructure/ads/`, màn hình hay quảng cáo nào.** Quyết định gốc: MDEC-034 trong [`implementation/wbs/manifest.yaml`](../../implementation/wbs/manifest.yaml); MDEC-034 thay phần "không quảng cáo" của MDEC-002. Đi cùng [`coins.md`](coins.md) (Premium tắt quảng cáo, quảng cáo có thưởng cho coin). Kế hoạch: [`wbs.md`](../../plans/wbs.md) mốc M12. **Tạm hoãn 2026-11-14**; ghi chú đầy đủ, phần chưa chốt về EDU và việc khi làm tiếp: [`monetization.md`](monetization.md).

Tài liệu này mô tả quảng cáo làm gì và theo luật nào, không mô tả cách viết code. Không còn điểm nào chờ chốt; kết quả bước thử trên web (§2) có thể dẫn tới việc không chạy quảng cáo trên web.

---

## 1. Mục đích và phạm vi

**Mục đích (chủ dự án, 2026-11-14).** Người dùng không có Premium thấy quảng cáo. **Admin cài đặt trong site quản trị**, không phải sửa code hay phát hành bản mới:
- bật/tắt từng chỗ đặt quảng cáo trên từng màn;
- chạy từ khi nào đến khi nào;
- tần suất;
- ai thấy quảng cáo.

Code được viết trước, còn quảng cáo thì tắt cho tới khi chủ dự án có tài khoản quảng cáo và bật lên.

**Trong phạm vi**
- Ba loại quảng cáo:
  - **biểu ngữ** (banner): nằm cố định trong trang;
  - **toàn màn hình** (interstitial): hiện giữa hai việc;
  - **có thưởng** (rewarded): người dùng chủ động xem để nhận coin.
- Danh sách **chỗ đặt quảng cáo** (placement) cố định trong code; admin bật/tắt và cài đặt từng chỗ.
- Cài đặt chung: công tắc tổng, đối tượng thấy quảng cáo.
- Mã nhà quảng cáo và mã đơn vị quảng cáo, chỉ super admin sửa.
- Đồng thuận quảng cáo (CMP) theo yêu cầu của Google ở EEA, UK, Thuỵ Sĩ.

**Ngoài phạm vi**
- Báo cáo doanh thu trong app; xem ở dashboard của nhà cung cấp quảng cáo.
- Quảng cáo tự bán (nhà tài trợ tự đặt ảnh), quảng cáo gốc (native).
- Đặt quảng cáo ở chỗ code chưa khai báo. Thêm chỗ mới là việc của code và phải qua mockup.

## 2. Nền tảng, nhà cung cấp và rủi ro

| Nền tảng | Biểu ngữ | Toàn màn hình | Có thưởng |
|---|---|---|---|
| Web/PWA | Google AdSense hoặc Google Ad Manager | Google Ad Manager (web interstitial) | Google Ad Manager (rewarded web), **mặc định tắt** (coins.md COIN-53) |
| Android/iOS (Capacitor, WBS 6.2 chưa làm) | AdMob | AdMob | AdMob, có xác minh phía server (SSV) |

- **Một lớp chung:** code gọi một interface quảng cáo trong `infrastructure/ads/`, với cài đặt cho web và cho native. Màn hình không gọi thẳng SDK nào, giống cách `infrastructure/spreadsheet/` gói thư viện bảng tính.
- **Nạp script:** script hay SDK quảng cáo chỉ được nạp lúc chạy, khi có ít nhất một chỗ đặt được phép hiện (ADV-10). Nó không nằm trong bundle và không được service worker precache.
- **Mặc định theo nền tảng (chủ dự án, 2026-11-14):** trên web chỉ biểu ngữ được seed sẵn mã chỗ đặt để bật; toàn màn hình và có thưởng mặc định chỉ dành cho app Android/iOS. Super admin vẫn bật được toàn màn hình trên web bằng cách nhập mã đơn vị web, sau khi bước thử khả thi (dưới) cho kết quả tốt.

**Rủi ro phải thử trước khi làm phần web (WBS 12.7a):**

| # | Rủi ro | Đã biết gì (tra ngày 2026-11-14) | Cách xử lý |
|---|---|---|---|
| R1 | **AdSense không duyệt.** Toàn bộ app nằm sau đăng nhập và là SPA. | AdSense cho phép trang sau đăng nhập nếu khai "crawler login" (một tài khoản để Google đọc trang). Chính sách cấm quảng cáo trên màn "không có nội dung của nhà xuất bản" (ví dụ màn đăng nhập, màn trống). Các màn danh sách/thống kê của app có được coi là đủ nội dung hay không thì chỉ biết khi đăng ký. | Bước thử: đăng ký, khai crawler login bằng một tài khoản demo có dữ liệu, gắn một biểu ngữ ở Trang chủ. Không được duyệt thì web không có quảng cáo, chỉ làm trên app native. |
| R2 | **Toàn màn hình trên web không điều khiển được như trên app.** | Web interstitial của Google Ad Manager hỗ trợ SPA (tự nhận biết đổi trang, từ 6/2025). Google quyết lúc hiện theo các "trigger" của họ (đổi trang, quay lại tab); không có lệnh "hiện ngay bây giờ". Giới hạn tần suất đặt ở Ad Manager (mặc định 1 lần/10 phút, tối thiểu 1 lần/phút). | Trên web, app chỉ quyết **có đăng ký slot toàn màn hình hay không** ở màn đó (theo ADV-10 và bộ đếm của ADV-12); thời điểm hiện do Google. Trên app native thì code gọi hiện đúng điểm chuyển. |
| R3 | **Script quảng cáo chạy cùng origin với app.** | Script của bên thứ ba chạy trong trang đọc được `localStorage`, nơi Supabase lưu phiên đăng nhập. Đây là rủi ro chung của mọi trang web có quảng cáo, và chỉ có trên web (app native không bị). | **Chấp nhận có điều kiện (agent chọn), luật ADV-45.** Lý do: bỏ hẳn web thì không còn nơi nào chạy quảng cáo cho tới khi có app native; còn phiên bị lộ nguy hiểm nhất là phiên của admin, nên chặn hẳn ở đó. |

- **Khi chạy thật cần (việc của chủ dự án, không chặn việc viết code):**
  - tài khoản AdSense / Ad Manager / AdMob và thông tin thuế để nhận tiền;
  - **tên miền riêng** cho `ads.txt` ở gốc tên miền (đã có `https://memoxlearning.com` trên Cloudflare Workers từ 2026-12-26; đặt `ads.txt` trong `apps/web/public/`);
  - trang chính sách quyền riêng tư nói rõ có quảng cáo.

## 3. Luật nghiệp vụ

### 3.1 Chỗ đặt quảng cáo (placement)

- **ADV-01.** Danh sách placement cố định trong code. Mỗi placement là **một vị trí của một màn dành cho một loại quảng cáo**; một màn có thể có nhiều placement. Admin chọn loại quảng cáo cho một màn bằng cách bật placement tương ứng (chủ dự án, 2026-11-14: "làm cả, tuỳ màn hình, admin quản lý"). Danh sách ban đầu (agent chọn: đủ bốn màn chính với cả hai loại như chủ dự án yêu cầu, tất cả seed ở trạng thái tắt nên admin bật dần; toạ độ và hình thức từng chỗ vẽ ở bước mockup):

  | Màn | Biểu ngữ | Toàn màn hình | Có thưởng |
  |---|---|---|---|
  | Trang chủ `/study` | `home.banner`: cuối trang, dưới lưới "Tất cả" | `home.interstitial`: khi mở màn từ màn khác | |
  | Danh sách bộ thẻ | `decks.banner`: cuối danh sách | `decks.interstitial`: khi mở màn từ màn khác | |
  | Trang bộ thẻ | `deck.banner`: cuối danh sách thẻ | `deck.interstitial`: khi mở màn từ màn khác | |
  | Thống kê | `stats.banner`: cuối trang | `stats.interstitial`: khi mở màn từ màn khác | |
  | Kết thúc lượt học/ôn | | `study_end.interstitial`: khi rời màn kết thúc | |
  | Ví coin (coins.md) | | | `wallet.rewarded`: nút "Xem quảng cáo nhận coin" |

- **ADV-02.** **Không bao giờ có quảng cáo** ở các nơi sau, admin cũng không bật được (không có placement):
  - trong lúc học (5 game, Ôn tập, Tự phát);
  - trong lúc làm bài thi;
  - màn kết quả thi;
  - màn đăng nhập/đăng ký;
  - site quản trị;
  - hộp thoại xác nhận xoá hay đặt lại.

  Lý do: quảng cáo ở đó cắt ngang việc học hoặc đặt cạnh hành động mất dữ liệu.
- **ADV-03.** Quảng cáo toàn màn hình chỉ hiện ở **điểm chuyển** giữa hai màn, không bao giờ khi người dùng đang thao tác. Nó luôn có nút đóng, và đóng thì đi tiếp đúng nơi người dùng định tới. Trên web thời điểm hiện do nhà cung cấp quyết trong phạm vi màn đã bật (§2 R2).
- **ADV-04.** Quảng cáo có thưởng chỉ chạy khi người dùng **tự bấm** nút xem, không tự bật. Trước khi xem, app nói rõ số coin sẽ nhận và số lượt còn lại (coins.md COIN-51).

### 3.2 Admin cài đặt

- **ADV-10.** Một placement chỉ hiện quảng cáo khi **mọi** điều kiện sau đều đúng:
  1. app đã đọc được cấu hình quảng cáo (ADV-16);
  2. công tắc tổng `ads.enabled` đang bật;
  3. placement đang bật;
  4. thời điểm hiện tại nằm trong lịch chạy của placement (từ … đến …, bỏ trống là không giới hạn);
  5. người dùng thuộc đối tượng thấy quảng cáo (ADV-20);
  6. đã có đồng thuận khi khu vực yêu cầu (ADV-30);
  7. chưa vượt tần suất (ADV-12);
  8. nền tảng hiện tại có mã đơn vị quảng cáo cho placement đó.

  Thiếu một điều kiện, hoặc không chắc (chưa đọc được cấu hình, mất mạng), thì **không hiện**.
- **ADV-11.** Mỗi placement admin chỉnh được: bật/tắt, và lịch chạy (bắt đầu, kết thúc; lưu theo giờ server, hiển thị theo giờ của admin). Loại quảng cáo là thuộc tính cố định của placement (ADV-01). Mã đơn vị quảng cáo theo ADV-15.
- **ADV-12.** Tần suất, là cài đặt chung cho mỗi loại (không đặt riêng từng placement, để các placement không cộng dồn):
  - **Biểu ngữ:** không giới hạn số lần hiện. Làm mới tối thiểu sau 60 giây và chỉ khi trang đang hiện, đúng chính sách của nhà cung cấp.
  - **Toàn màn hình:** cách nhau ít nhất N phút (`ads.interstitial_min_minutes`, mặc định 10), tối đa M lần/ngày (`ads.interstitial_daily_limit`, mặc định 5), và chỉ sau K lượt học trong ngày (`ads.interstitial_after_sessions`, mặc định 1, để lượt đầu tiên không bị cắt ngang). Tính chung cho mọi placement toàn màn hình.
  - **Có thưởng:** tối đa R lượt nhận thưởng trong 24 giờ gần nhất, số coin mỗi lượt do admin đặt (coins.md COIN-50, COIN-51).
- **ADV-13.** Bộ đếm của toàn màn hình nằm **trên máy**, đếm theo ngày theo giờ máy, không đồng bộ: sai lệch chỉ làm người dùng thấy nhiều hay ít quảng cáo hơn một chút. Lượt nhận thưởng đếm **ở server** theo 24 giờ gần nhất, vì nó cộng coin; cách đếm này không phụ thuộc múi giờ.
- **ADV-14.** Mọi thay đổi đều ghi nhật ký thao tác admin, có giá trị trước và sau: cài đặt chung dùng mã có sẵn `setting.changed`; placement dùng `ads.placement_changed`; mã nhà quảng cáo và mã đơn vị dùng `ads.unit_changed`.
- **ADV-15.** **Quyền sửa:** admin sửa công tắc tổng, đối tượng, tần suất (là các khoá `ads.*` trong cấu hình hệ thống, qua màn và RPC cấu hình có sẵn) và bật/tắt, lịch chạy của placement. **Mã nhà quảng cáo và mã đơn vị quảng cáo chỉ super admin sửa được**, vì đổi mã là đổi nơi nhận tiền. Vì RPC cấu hình có sẵn cho mọi admin sửa mọi khoá, các mã này **không** nằm trong cấu hình hệ thống mà ở bảng riêng với RPC kiểm `is_super_admin()` (§4).
- **ADV-16.** App đọc cấu hình quảng cáo bằng một RPC riêng (`get_ad_config`) lúc khởi động và khi trở lại foreground. Đổi cấu hình thì có hiệu lực ở lần đọc sau, không cần phát hành bản mới. Mất mạng thì không đọc được và không có quảng cáo, nên không lưu cấu hình offline. Hiện site học **chưa có code nào đọc cấu hình hệ thống** (cờ `feature.exam` đã gỡ 2026-11-12); phần đọc này là việc mới của WBS 12.7b.

### 3.3 Ai thấy quảng cáo

- **ADV-20.** Hai nhóm **không bao giờ** thấy quảng cáo, và đây không phải cài đặt:
  - **tài khoản có Premium đang hiệu lực** (coins.md COIN-34), kể cả quảng cáo có thưởng: đây là quyền lợi của Premium (chủ dự án, 2026-11-14);
  - **tài khoản có vai trò `admin`, `editor` hoặc `super_admin`**, ở cả site học: app không nạp script quảng cáo cho các tài khoản này (ADV-45). (Agent chọn: thay cho công tắc "ẩn với nhân sự", vì đây là biện pháp bảo mật chứ không phải sở thích hiển thị.)

  Phần còn lại do admin cài đặt:

  | Cài đặt | Mặc định | Nghĩa |
  |---|---|---|
  | `ads.new_account_grace_hours` | 24 | Tài khoản mới tạo không thấy quảng cáo trong số giờ này (0 = không miễn) |

- **ADV-21.** Quyền Premium và việc thuộc đối tượng do server tính và trả trong `get_ad_config`. Vừa mua xong Premium thì app đọc lại cấu hình và quảng cáo tắt ngay trên mọi màn đang mở. Premium hết hạn giữa phiên thì quảng cáo hiện lại từ lần đọc cấu hình sau.
- **ADV-22.** **Chỉ chạy quảng cáo không cá nhân hoá.** App học có thể có người dùng dưới 18 và app không hỏi tuổi, nên mọi yêu cầu quảng cáo đều gắn chế độ không cá nhân hoá. Cài đặt `ads.non_personalized_only` mặc định **bật**; chỉ nên tắt khi app đã có cách xác định tuổi. (Agent chọn: doanh thu mỗi lượt thấp hơn, đổi lại không vi phạm chính sách về trẻ vị thành niên và giảm dữ liệu gửi cho bên quảng cáo.)

### 3.4 Đồng thuận

- **ADV-30.** Ở khu vực yêu cầu (EEA, UK, Thuỵ Sĩ), app chỉ xin quảng cáo sau khi người dùng trả lời biểu mẫu đồng thuận của CMP được Google chứng nhận (web: Google Privacy & messaging; native: UMP). Không đồng ý thì quảng cáo không cá nhân hoá hoặc không có quảng cáo, theo kết quả CMP.
- **ADV-31.** Cài đặt có mục "Quyền riêng tư quảng cáo" để người dùng đổi lựa chọn. Mục này chỉ hiện khi CMP báo khu vực có yêu cầu.
- **ADV-32.** Đồng thuận quảng cáo tách khỏi mọi đồng ý khác của app; từ chối quảng cáo không chặn tính năng nào.

### 3.5 Hiển thị và khi lỗi

- **ADV-40.** Biểu ngữ **chỉ chiếm chỗ khi quảng cáo đã tải xong** (chủ dự án, 2026-11-14). Mất mạng, không có quảng cáo hoặc tải lỗi thì chỗ đó thu gọn, màn hình trông như bản Premium. Để nội dung không nhảy, biểu ngữ chỉ đặt ở **cuối trang hoặc cuối danh sách** (ADV-01).
- **ADV-41.** Quảng cáo lỗi không bao giờ chặn người dùng:
  - toàn màn hình không tải được thì đi tiếp luôn;
  - có thưởng không tải được thì báo "Chưa có quảng cáo, thử lại sau" và không cộng coin.
- **ADV-42.** Quảng cáo luôn có nhãn "Quảng cáo" (qua `useT()`) và tách khỏi nội dung của app, không giả làm thẻ bộ, nút hay mục menu.
- **ADV-43.** Biểu ngữ tính vào luật "Màn hình gọn trên điện thoại": không được đẩy nội dung chính xuống dưới màn đầu ở khung 360 px. Vì thế biểu ngữ không đặt ở đầu trang.
- **ADV-44.** Lỗi quảng cáo ghi vào log thiết bị (`client_logs`) ở mức `info`, gồm mã placement và mã lỗi, không có dữ liệu người dùng.

### 3.6 Bảo mật trên web

- **ADV-45.** Quảng cáo trên web chỉ được bật khi đủ các điều kiện sau (xử lý rủi ro R3 ở §2):
  1. bước thử 12.7a đạt (AdSense duyệt);
  2. chỉ nạp script của Google (AdSense / Ad Manager / CMP của Google); không thêm mạng quảng cáo hay script đấu giá của bên khác;
  3. bản deploy có Content-Security-Policy giới hạn nguồn script và khung về chính app và các tên miền quảng cáo của Google (đặt trong `apps/web/public/_headers` của Cloudflare Workers);
  4. tài khoản có vai trò `admin`, `editor`, `super_admin` không bao giờ được nạp script quảng cáo (ADV-20), để phiên có quyền quản trị không nằm cùng trang với script bên ngoài;
  5. script chỉ được nạp sau khi ADV-10 cho phép ít nhất một placement, nên người có Premium và tài khoản trong giờ miễn cũng không nạp.

  Thiếu một điều kiện thì web không có quảng cáo; app Android/iOS không phụ thuộc các điều kiện này.

## 4. Dữ liệu

| Nơi lưu | Nội dung | Ai sửa |
|---|---|---|
| `app_settings` (có sẵn) | `ads.enabled` (tắt), `ads.new_account_grace_hours`, `ads.non_personalized_only`, ba khoá tần suất toàn màn hình (ADV-12), `ads.reward_coins`, `ads.reward_daily_limit` (coins.md §3.6). Đều là khoá **nội bộ** (không công khai); người học nhận giá trị cần thiết qua `get_ad_config` | Admin, qua `admin_set_setting` có sẵn |
| Bảng mới `ad_placements` | `code` (PK, chỉ các mã của ADV-01), `enabled`, `starts_at`, `ends_at`, `updated_at`, `updated_by` | Admin, qua `admin_save_ad_placement` |
| Bảng mới `ad_units` | với mỗi placement: mã đơn vị cho web, Android, iOS (mã nhà quảng cáo web và mã ứng dụng AdMob ở bảng `ad_accounts`) | **Super admin**, qua `admin_save_ad_unit` (mã đơn vị) và `admin_save_ad_account` (mã nhà quảng cáo / ứng dụng AdMob; bảng `ad_accounts`, tách khỏi `ad_units` để mỗi hàm chỉ ghi một bảng) |
| RPC `get_ad_config(platform)` | Người đăng nhập. Trả: công tắc tổng, người này có thuộc đối tượng không (đã tính Premium, tài khoản mới, nhân sự), chế độ không cá nhân hoá, các số tần suất, các placement đang bật và đang trong lịch kèm mã đơn vị của nền tảng đó | |
| Máy (`localStorage`) | Bộ đếm toàn màn hình theo ngày (ADV-13) | |

Seed sẵn các placement của ADV-01, tất cả đang **tắt**, chưa có mã đơn vị. Mã đơn vị quảng cáo là giá trị công khai (nằm trong trang web như mọi quảng cáo), không phải secret; giới hạn ở đây là quyền **sửa**.

## 5. Giao diện (phạm vi, chưa có mockup)

- **Site quản trị**, trang "Quảng cáo" trong nhóm Hệ thống:
  - công tắc tổng, đối tượng, tần suất;
  - bảng placement theo màn (loại, bật/tắt, lịch chạy, đã có mã đơn vị cho nền tảng nào);
  - phần mã nhà quảng cáo và mã đơn vị chỉ hiện ô sửa khi là super admin.
- **Site học:**
  - các biểu ngữ ở placement của ADV-01;
  - quảng cáo toàn màn hình;
  - nút nhận coin ở ví;
  - mục quyền riêng tư quảng cáo trong Cài đặt.

  Vị trí và hình thức chốt bằng mockup, theo quy trình "Thiết kế UI".

## 6. Kiểm chứng

- `pnpm test:db`:
  - người học đọc được `get_ad_config` nhưng không sửa được gì và không đọc thẳng bảng nào;
  - admin sửa placement nhưng không sửa được mã đơn vị; super admin sửa được;
  - lịch chạy và đối tượng tính đúng (Premium, tài khoản mới, tài khoản có vai trò quản trị);
  - mọi thay đổi có audit.
- Unit test cho hàm quyết định "placement này có hiện không" (ADV-10, TypeScript thuần trong `domain/`) và bộ đếm tần suất.
- E2E chặn mọi domain quảng cáo và dùng nhà cung cấp giả: kiểm placement hiện/ẩn theo cấu hình, thu gọn khi lỗi, Premium và tài khoản quản trị không nạp script quảng cáo. Axe và ảnh chụp không bị quảng cáo thật làm nhiễu.
- Phần cần tài khoản quảng cáo thật (duyệt AdSense, quảng cáo thật hiện ra, CMP, SSV) ghi **BLOCKED** cho tới khi có tài khoản; không đánh dấu PASS bằng nhà cung cấp giả.

## 7. Về sau

- Báo cáo doanh thu, thử A/B vị trí, quảng cáo gốc.
- Quảng cáo trên Android/iOS khi làm Capacitor (WBS 6.2): thêm cài đặt AdMob vào cùng interface, kèm SSV cho quảng cáo có thưởng (WBS 12.8).

## 8. Nguồn đã tra (2026-11-14)

- [Google Publisher Tag: web interstitial](https://developers.google.com/publisher-tag/samples/display-web-interstitial-ad?authuser=1), [ghi chú phát hành GPT (hỗ trợ SPA)](https://developers.google.com/publisher-tag/release-notes?hl=en), [Ad Manager: web interstitial](https://support.google.com/admanager/answer/9840201?hl=lt)
- [AdSense: crawler login cho trang sau đăng nhập](https://support.google.com/adsense/answer/161351?hl=en-GB), [chính sách "màn không có nội dung của nhà xuất bản"](https://support.google.com/publisherpolicies/answer/11112688)
- [AdMob: xác minh phía server (SSV)](https://developers.google.com/admob/android/ssv?authuser=7)

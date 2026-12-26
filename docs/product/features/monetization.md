# MemoX — Ghi chú kiếm tiền (coin, Premium, quảng cáo)

> **Trạng thái: tạm hoãn (chủ dự án, 2026-11-14).** App đang phát triển nhiều chức năng cùng lúc nên dừng thảo luận và chưa code phần này. Tài liệu này giữ mọi thứ đã nghiên cứu và phân tích, để lần sau đọc lại là tiếp được, không phải làm lại từ đầu.
>
> - Luật đã chốt: [`coins.md`](coins.md), [`ADS.md`](ads.md) (MDEC-033, MDEC-034 `decided`).
> - Kế hoạch: [`wbs.md`](../../plans/wbs.md) mốc M12 (tạm hoãn).
> - Phần **chưa chốt** nằm ở §4 (liên quan EDU) và §5 (việc khi làm tiếp).

---

## 1. Diễn biến và quyết định (2026-11-14)

| Bước | Nội dung | Kết quả |
|---|---|---|
| 1 | Tìm hiểu Premium và quảng cáo của Lexilize 5.1.23 (§2) | Tham khảo, không chép |
| 2 | Nghiên cứu cách làm tương thích công nghệ của dự án (§3) | Thanh toán thật hoãn: dính luật quốc gia, mã số thuế, hoá đơn |
| 3 | Chủ dự án chọn **coin nội bộ**: chỉ super admin nạp coin, người học dùng coin mua gói Premium | `coins.md`, MDEC-033 |
| 4 | Chủ dự án yêu cầu thêm **quảng cáo**, admin cài đặt mọi thứ | `ADS.md`, MDEC-034 |
| 5 | Rà soát hai tài liệu, sửa các chỗ sai và mâu thuẫn | commit `178f165b` |
| 6 | Chủ dự án giao agent chọn phương án cho các điểm còn mở | commit `daa724ca`; các lựa chọn ghi "agent chọn" kèm lý do |
| 7 | Phân tích quan hệ với nền tảng giáo dục EDU (§4) | **Chưa chốt**, tạm hoãn |

**Bài học quy trình:** ở bước 3 agent viết migration trước khi có tài liệu, và chủ dự án đã dừng lại. Đúng thứ tự là tài liệu được duyệt → database → giao diện. Bản nháp migration đó đã bỏ (nó lệch so với luật đã chốt); khi làm WBS 12.2 thì viết lại từ `coins.md`.

## 2. Tham khảo từ Lexilize

Nguồn: `apk/lexilize/analysis-rerun/dac-ta-nghiep-vu/objects/PREM.md`, `ADS.md`; `apk/lexilize/reconstruction/feature-packets/FEAT-PREMIUM`, `FEAT-ADS`. Chỉ đọc để rút luật, không chép.

**Premium của Lexilize**
- Gói: trọn đời, thuê bao tháng, thuê bao năm, mua qua Google Play. Không có dùng thử, không có nút "khôi phục giao dịch".
- Máy tự tính quyền Premium: giao dịch hợp lệ khi đã `PURCHASED`, đã acknowledge và chữ ký đúng.
- Lưu giao dịch trên máy để dùng offline. Một lượt làm mới bị lỗi có thể xoá mất bản lưu này (BR-PREM-009).
- 15 cổng giới hạn bản miễn phí:

  | Cổng | Giới hạn bản miễn phí |
  |---|---|
  | Cặp ngôn ngữ | 2 |
  | Lời nhắc | 1 |
  | Bộ con | 1 cấp |
  | Khoảng ôn | Không sửa được |
  | Sao lưu tự động | Không có |
  | Phát âm | Bị giới hạn |
  | Dịch, tìm ảnh | 3 lượt/ngày |
  | Nhập Google Sheets | Không có |
  | Đồng bộ nhiều máy | Không có |
  | Thống kê | Chỉ tab "Từ" |
  | Biểu tượng app | Chỉ biểu tượng thường |
  | Trình phát nền | Không có |

- Mất Premium không xoá dữ liệu đã tạo, chỉ chặn tạo thêm (BR-PREM-007).

**Quảng cáo của Lexilize**
- AdMob, gồm biểu ngữ (màn chính, danh sách từ, màn sửa từ) và quảng cáo có thưởng trước khi thêm cặp ngôn ngữ hoặc nhập dữ liệu. Không có quảng cáo toàn màn hình.
- Chỉ hiện khi thanh toán đã khởi tạo, người dùng không Premium, và không phải lần chạy đầu.
- Đồng thuận qua UMP. Người 13–17 tuổi không được cá nhân hoá.
- Quảng cáo có thưởng lỗi thì không chặn người dùng.

**Điều MemoX không lặp lại**
- Không tính quyền Premium trên máy: server quyết.
- Không đếm quota trên máy. Lexilize còn chưa rõ ranh giới ngày (BR-PREM-032).
- Không có quảng cáo có thưởng mà không xác minh được ở server.

## 3. Nghiên cứu công nghệ

Stack liên quan: SPA React + PWA trên Cloudflare Workers (`https://memoxlearning.com`); Capacitor 8 cho Android/iOS (WBS 6.2); Supabase là nguồn sự thật; PowerSync cho offline; Edge Function.

### 3.1 Thanh toán thật (hoãn)

| Nền tảng | Bắt buộc | Ghi chú |
|---|---|---|
| Android | Hàng số bán trong app phải qua Google Play Billing; không được dẫn ra cách trả tiền khác (kể cả webview) | Thanh toán thay thế chỉ ở nước nằm trong chương trình, chưa xác nhận có Việt Nam. Phí thuê bao khoảng 15% (nguồn thứ cấp) |
| iOS | StoreKit (guideline 3.1.1) | Storefront Mỹ được đặt link ra web từ 5/2025; hoa hồng còn tranh chấp |
| Web/PWA | Cần cổng thanh toán web | Theo nguồn thứ cấp, Stripe chưa mở cho doanh nghiệp đặt tại VN (chưa xác nhận trên trang chính thức của Stripe). Paddle (merchant of record, tự lo thuế) nhận người bán VN. Bán trong nước có thể dùng VNPay/MoMo |

- **Hướng gom khi làm:** RevenueCat (`@revenuecat/purchases-capacitor` 12.0.3 trở lên chạy với Capacitor 8; Web Billing có Paddle). Webhook → Edge Function → **nạp coin** (loại sổ cái mới, ví dụ `payment_credit`) hoặc cấp thẳng Premium. Ví và sổ cái của `coins.md` giữ nguyên.
- **Thứ tự hợp lý:** web trước, qua một webhook; Capacitor sau.

### 3.2 Quảng cáo

- Web: AdSense hoặc Google Ad Manager. Android/iOS: AdMob (plugin Capacitor; cần kiểm changelog xem có chạy với Capacitor 8 không). Chi tiết và rủi ro R1–R3: `ADS.md` §2.
- AdSense cho phép trang sau đăng nhập nếu khai "crawler login". Chính sách cấm quảng cáo trên màn ít nội dung.
- Web interstitial của Ad Manager hỗ trợ SPA, nhưng Google quyết lúc hiện.
- Quảng cáo có thưởng trên web không có callback cho server. AdMob có SSV: GET có chữ ký ECDSA, gồm `transaction_id`, `user_id`, `custom_data`; khoá công khai lưu không quá 24 giờ.

### 3.3 Nguồn đã tra

- [Google Play Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en), [Android Developers Blog 6/2026](https://android-developers.googleblog.com/2026/06/play-expanded-billing.html?hl=mk), [Adapty: Play billing changes](https://adapty.io/blog/google-play-billing-changes-subscriptions-fees/)
- [MacRumors: Apple US guidelines 5/2025](https://www.macrumors.com/2025/05/01/apple-updates-u-s-app-review-guidelines-epic/), [FKKS: Apple external purchase](https://fkks.com/news/court-finds-apple-violated-order-resulting-in-key-changes-for-ios-external-purchase-methods)
- [RevenueCat Web Billing](https://revenuecat.com/docs/web/web-billing), [Web SDK](https://www.revenuecat.com/docs/web/web-billing/web-sdk), [Capacitor SPM migration](https://www.revenuecat.com/docs/sdk-guides/capacitor-cocoapods-to-spm-migration)
- [Paddle supported countries](https://developer.paddle.com/concepts/sell/supported-countries-locales), [Airwallex vs Stripe tại VN](https://www.airwallex.com/vn/blog/airwallex-vs-stripe-so-sanh-phi-and-tinh-nang-tai-viet-nam)
- [Capgo: AdMob consent with Capacitor](https://capgo.app/blog/admob-gdpr-consent-capacitor/), [Capawesome AdMob](https://capawesome.io/docs/sdks/capacitor/admob/)
- Các nguồn quảng cáo web và AdMob SSV: `ADS.md` §8.

## 4. Liên quan EDU (chưa chốt)

[`edu-platform.md`](edu-platform.md) (mốc M11 trong `wbs.md`, đang làm: vai trò `teacher`, lớp cá nhân, `my_capabilities` đã có migration từ 2026-11-14) thêm trung tâm, lớp, giáo viên, hiệu trưởng. Khi đối chiếu, phần coin và quảng cáo chạm EDU ở 6 điểm. **Chưa sửa `coins.md`, `ADS.md` hay `edu-platform.md` theo các điểm này**; làm khi tiếp tục.

### 4.1 Premium là trục riêng, không phải vai trò (đề xuất, chưa chốt)

- EDU có 4 trục quyền: hệ thống, trung tâm, lớp, tài nguyên. Mỗi câu hỏi "được làm gì" là một hàm `can_*`. Premium trả lời câu hỏi khác: "đã trả cho cái này chưa".
- Đề xuất ghi thành luật:
  - Premium không nằm trong `user_roles`, và không nằm trong `my_capabilities()`;
  - các hàm `can_*` không đọc Premium; cổng tính năng sau này kiểm cả hai;
  - chỉ một hàm SQL `is_premium(user)` trả lời "có Premium không".

### 4.2 Lỗ hổng: "không nạp script quảng cáo" thiếu giáo viên và hiệu trưởng

ADV-20 và ADV-45 hiện chỉ có `admin`, `editor`, `super_admin`. Lý do của luật: phiên có quyền trên dữ liệu người khác không nằm cùng trang với script bên ngoài. Giáo viên và hiệu trưởng cũng đọc được điểm, danh sách lớp, đề và đáp án.

Đề xuất mở rộng luật cho tài khoản:
- có bất kỳ vai trò hệ thống nào (kể cả `teacher`);
- là thành viên trung tâm;
- đang dạy ít nhất một lớp.

Luật tính theo tài khoản, không theo phạm vi đang chọn. Hệ quả: giáo viên và hiệu trưởng dùng app không quảng cáo mà không cần Premium.

### 4.3 Lỗ hổng: màn EDU chưa có trong ADV-02

Cần thêm vào danh sách "không bao giờ có quảng cáo":
- màn quản lý lớp, trung tâm, soạn đề, báo cáo;
- màn bài giao của học viên (danh sách bài, làm bài được giao, kết quả bài giao);
- quảng cáo toàn màn hình khi rời một bài được giao.

Lý do: trung tâm không chấp nhận học viên bị chèn quảng cáo trong bài mình giao, và học viên dễ là người nhỏ tuổi.

### 4.4 Lỗ hổng: quyền riêng tư của ví

- Theo EDU E4, hiệu trưởng không thấy dữ liệu cá nhân của học viên. Ví, lịch sử ví và trạng thái Premium cũng vậy: giáo viên và hiệu trưởng không thấy, kể cả qua báo cáo lớp.
- `admin-platform.md` ADM-PRV-01 quy định admin mặc định không đọc dữ liệu riêng tư. `coins.md` lại cho admin xem ví người khác. Cần ghi rõ đây là ngoại lệ (để hỗ trợ nạp coin), chỉ gồm số dư, lịch sử, Premium.

### 4.5 Cần chủ dự án quyết: ai trả tiền khi có trung tâm

- **a. Trung tâm mua gói cho học viên?** Nếu có, Premium cần mô hình nhiều nguồn như "nguồn quyền" của EDU: tự mua, hoặc được trung tâm bao; rời hết lớp của trung tâm thì mất nguồn "được bao". Bảng `premium_entitlements` (mỗi tài khoản một dòng) vẫn dùng cho nguồn tự mua; nguồn "được bao" là bảng thêm sau, `is_premium()` gộp cả hai. Không cần đổi schema bây giờ, miễn là mọi nơi hỏi qua `is_premium()`.
- **b. Coin của trung tâm nằm ở đâu?** Nạp vào tài khoản cá nhân của hiệu trưởng thì đổi hiệu trưởng là coin đi theo người cũ. Trung tâm cần ví riêng, thuộc trung tâm (như đề và lớp ở EDU E2). Cần bảng trung tâm của EDU F1 trước.
- **c. Bán vai trò `teacher` hay hạn mức EDU** (dung lượng media E35, thư mời E37)? MDEC-002 hiện cấm khoá tính năng. Nếu bán, gói không chỉ khác nhau ở thời hạn, nên COIN-24 (tên gói tạo từ thời hạn) phải sửa, và gói cần thêm thuộc tính "bán cái gì, cho ai".

**Khuyến nghị của agent (chưa duyệt):**
- 4.1–4.4: ghi vào tài liệu ngay khi tiếp tục.
- 5a, 5b: không làm ở M12; chỉ ghi hai ràng buộc (mọi nơi hỏi qua `is_premium()`; ví trung tâm riêng, không dùng ví hiệu trưởng).
- 5c: không bán ở M12, giữ MDEC-002.

### 4.6 Thứ tự làm và điểm nối

- Nếu M12 làm trước EDU F1, luật 4.2 chỉ kiểm được `user_roles`. EDU F1 phải mở rộng hàm đó; cần một tiêu chí chấp nhận trong `edu-platform.md` §12 để không quên.
- `get_ad_config` (quảng cáo) và `my_capabilities()` (EDU) đều được đọc lúc khởi động. Nên ghi rõ hai RPC tách nhau.
- Trung tâm bị đình chỉ (E24), giáo viên bị đình chỉ (E38): chỉ cần luật khi có gói theo trung tâm (4.5a).

## 5. Khi làm tiếp

1. Chủ dự án chốt §4.5 (a, b, c). Agent đã có khuyến nghị ở trên.
2. Sửa tài liệu theo §4:
   - `ADS.md`: mở rộng ADV-02, ADV-20, ADV-45;
   - `coins.md`: thêm luật `is_premium()`, ngoại lệ admin xem ví, quyền riêng tư với giáo viên/hiệu trưởng;
   - `edu-platform.md`: thêm mục về coin, Premium, quảng cáo, kèm tiêu chí chấp nhận.

   Sau đó cập nhật MDEC-033/034 nếu luật đổi.
3. Đối chiếu với phần EDU đã làm (M11) trước khi sửa tài liệu: luật §4.2 phải dùng vai trò `teacher` và thành viên lớp/trung tâm như EDU đã cài đặt, và `my_capabilities` đã tồn tại nên ràng buộc §4.1 (Premium không nằm trong đó) ghi vào `edu-platform.md` ngay khi tiếp tục.
4. Bắt đầu WBS 12.2 (database coin), viết lại migration từ `coins.md`.
5. Việc của chủ dự án trước khi chạy quảng cáo thật:
   - tài khoản AdSense / Ad Manager / AdMob, thông tin thuế;
   - tên miền riêng (cho `ads.txt`);
   - trang chính sách quyền riêng tư;
   - giá thật của các gói.

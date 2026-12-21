# MemoX — Coin và gói Premium

> **Trạng thái: đã chốt (2026-11-14; chủ dự án trả lời các câu hỏi chính và giao agent chọn phương án cho phần còn lại, các lựa chọn đó ghi "agent chọn" kèm lý do). Cài đặt một phần (2026-11-18):** phần database (WBS 12.2: bảng, RPC, cờ `feature.coins`; `20261122010000_coin_wallet.sql`) đã có trong repo và qua `pnpm test:db`, chưa áp lên Supabase thật; chưa có màn hình nào, chưa có phần quảng cáo có thưởng (12.8). Quyết định gốc: MDEC-033 trong [`implementation/wbs/manifest.yaml`](../../implementation/wbs/manifest.yaml); MDEC-033 mở lại một phần MDEC-002. Quảng cáo: [`ADS.md`](ads.md) (Premium tắt quảng cáo; quảng cáo có thưởng cho coin, §3.6). Kế hoạch: [`wbs.md`](../../plans/wbs.md) mốc M12. **Tạm hoãn 2026-11-14**; ghi chú đầy đủ, phần chưa chốt về EDU và việc khi làm tiếp: [`monetization.md`](monetization.md).

Tài liệu này mô tả coin và gói Premium cần làm gì và theo luật nào, không mô tả cách viết code. Không còn điểm nào chờ chốt.

---

## 1. Mục đích và phạm vi

**Mục đích (chủ dự án, 2026-11-14).** Người dùng dùng coin để mua gói Premium. Chưa có thanh toán thật: thanh toán dính tới luật từng quốc gia, mã số thuế và hoá đơn, nên để sau. Trong lúc đó chỉ **super admin** nạp coin cho người dùng ở site quản trị. Không có tiền đi qua app nên ít rủi ro hơn. Code được viết trước, còn phía người học thì ẩn cho tới khi chủ dự án mở công khai.

**Trong phạm vi**
- Ví coin của mỗi tài khoản và sổ cái ghi mọi lần cộng/trừ.
- Super admin nạp và trừ coin, cấp và thu hồi Premium (§3.7); admin xem số dư và lịch sử.
- Admin quản lý danh sách gói (tên, giá coin, thời hạn, bán hay ngừng bán).
- Người học xem ví, xem gói, mua gói bằng coin. Mua xong được **quyền Premium** có thời hạn hoặc trọn đời; Premium đang hiệu lực tắt quảng cáo (ADS.md ADV-20).
- Người học xem quảng cáo có thưởng để nhận coin (§3.6). Phần này làm sau cùng, ở WBS 12.8, vì cần app Android/iOS; các bước trước không phụ thuộc vào nó.

**Ngoài phạm vi (không làm ở mốc này)**
- Thanh toán thật (cửa hàng ứng dụng, cổng thanh toán web), hoá đơn, thuế.
- Khoá tính năng theo Premium. MDEC-002 vẫn giữ: V1 không khoá tính năng nào; Premium chỉ được ghi nhận, hiển thị và dùng để tắt quảng cáo.
- Hoàn coin, huỷ gói, rút ngắn Premium một phần, coin hết hạn, chuyển coin giữa người dùng, mã khuyến mãi. (Super admin cấp và thu hồi Premium từ 2026-12-12, §3.7.)
- Đồng bộ ví hay quyền Premium xuống máy (PowerSync). Chưa có cổng nào cần đọc Premium khi offline.

## 2. Khái niệm

| Khái niệm | Nghĩa |
|---|---|
| **Coin** | Đơn vị nội bộ, số nguyên không âm. Không đổi ra tiền và không có tỉ giá trong app. |
| **Ví** | Số dư coin của một tài khoản. Tài khoản chưa từng được nạp thì có số dư 0. |
| **Sổ cái** | Danh sách mọi lần số dư thay đổi: loại, số coin (+/−), số dư sau thay đổi, lý do, người thực hiện, thời điểm. |
| **Gói** | Sản phẩm bán bằng coin, gồm mã, tên, giá coin và thời hạn tính theo ngày (bỏ trống là trọn đời). |
| **Lượt mua** | Một lần người học mua một gói. Lượt mua lưu lại gói **như lúc bán** (tên, giá, thời hạn) cùng khoảng hiệu lực. |
| **Quyền Premium** | Trạng thái của tài khoản: trọn đời, hoặc còn hạn đến một thời điểm. |

## 3. Luật nghiệp vụ

### 3.1 Ví và sổ cái

- **COIN-01.** Số dư không bao giờ âm. Mọi thao tác làm số dư xuống dưới 0 đều bị từ chối và không ghi gì.
- **COIN-02.** Số dư chỉ đổi qua bốn thao tác: super admin nạp, super admin trừ, người học mua gói, người học nhận thưởng từ quảng cáo có thưởng (§3.6). Không ai (kể cả admin) sửa thẳng số dư.
- **COIN-03.** Mỗi lần số dư đổi ghi đúng một dòng sổ cái, trong cùng giao dịch database với lần đổi đó: đổi thành công thì có dòng, thất bại thì không có gì.
- **COIN-04.** Sổ cái chỉ ghi thêm: không sửa, không xoá dòng đã ghi. Dòng chỉ mất khi chính tài khoản đó bị xoá cứng (ADM-USR-04). Vì vậy số dư luôn bằng tổng cột +/− của sổ cái, và dòng mới nhất giữ đúng số dư hiện tại.
- **COIN-05.** Mỗi thao tác mang một **mã yêu cầu**: màn hình tạo khi người dùng bấm, hoặc là mã giao dịch của nhà cung cấp quảng cáo (COIN-52). Gửi lại cùng mã (bấm hai lần, mạng chập rồi thử lại) thì không cộng hay trừ lần thứ hai, chỉ trả về trạng thái hiện tại.

### 3.2 Super admin nạp và trừ coin

- **COIN-10.** Chỉ tài khoản có vai trò `super_admin` được nạp hoặc trừ coin (chủ dự án, 2026-11-14). Admin và editor chỉ xem.
- **COIN-11.** Super admin không được nạp hay trừ coin của **chính mình**. Hệ quả: hiện chỉ có một super admin, nên tài khoản đó không tự có coin; muốn thử mua gói thì dùng một tài khoản khác.
- **COIN-12.** Mỗi lần nạp/trừ bắt buộc có **lý do** dài 1–300 ký tự, ví dụ "Chuyển khoản 50.000đ ngày 14/11", "Nạp nhầm". Lý do lưu ở sổ cái và ở nhật ký thao tác admin (`coins.adjusted`, có số dư trước và sau).
- **COIN-13.** Mỗi lần nạp/trừ khác 0 và có trị tuyệt đối không quá **1.000.000 coin**, để chặn gõ thừa số 0. Cần nhiều hơn thì làm nhiều lần.
- **COIN-14.** Không có thao tác "hoàn tác". Nạp nhầm thì trừ lại bằng một lần trừ kèm lý do; cả hai dòng đều nằm trong sổ cái.
- **COIN-15.** Chỉ nạp được cho tài khoản đang tồn tại. Tài khoản đang bị vô hiệu hoá vẫn nạp/trừ được, để sửa nhầm.

### 3.3 Gói

- **COIN-20.** Admin (không chỉ super admin) tạo và sửa gói trong site quản trị (chủ dự án, 2026-11-14). Mỗi lần tạo/sửa có thay đổi thật thì ghi nhật ký (`coin_plan.created`, `coin_plan.updated`).
- **COIN-21.** Một gói có:
  - **mã:** chữ thường, số và `_`, cố định sau khi tạo;
  - **tên:** 1–80 ký tự, là nhãn nội bộ (COIN-24);
  - **giá:** 1–1.000.000 coin;
  - **thời hạn:** 1–3650 ngày, hoặc trọn đời;
  - trạng thái bán hay ngừng bán, và thứ tự hiển thị.
- **COIN-22.** Gói **chưa có lượt mua** thì admin xoá được hẳn, sau khi hỏi xác nhận (chủ dự án, 2026-12-12; ví dụ gói tạo nhầm); ghi nhật ký `coin_plan.deleted` kèm bản chụp gói. Gói **đã có lượt mua** không bao giờ bị xoá, chỉ ngừng bán, vì lượt mua cũ trỏ tới nó; server từ chối (`23503`) kể cả khi lượt mua chen vào giữa lúc admin bấm xoá. Gói ngừng bán không hiện cho người học và không mua được.
- **COIN-23.** Đổi giá hay thời hạn chỉ áp cho lượt mua **sau**. Lượt mua cũ giữ giá và thời hạn lúc mua.
- **COIN-24.** Người học **không** thấy tên do admin nhập. Tên gói hiện cho người học do app tạo từ thời hạn, qua `useT()` theo ngôn ngữ giao diện ("Premium 30 ngày" / "Premium 30 days", "Premium trọn đời" / "Lifetime Premium"). Tên admin nhập là **nhãn nội bộ**, chỉ hiện ở site quản trị. (Agent chọn: mọi gói chỉ khác nhau ở thời hạn, nên tạo tên từ thời hạn thì không cần dịch, không cần thêm cột theo ngôn ngữ, và tên luôn khớp với thứ người học nhận được.) Hệ quả: lịch sử ví và lượt mua cũng hiện tên theo thời hạn đã lưu lúc mua.
- **COIN-25.** Gói mẫu khi tạo bảng (giá để thử, admin sửa được trước khi mở công khai): Premium 30 ngày = 100 coin, Premium 365 ngày = 1.000 coin, Premium trọn đời = 3.000 coin.

### 3.4 Mua gói và quyền Premium

- **COIN-30.** Người học mua gói bằng coin của mình. Mua phải có mạng; màn hình báo rõ khi mất mạng, không xếp hàng chờ.
- **COIN-31.** Khi mua, server kiểm theo thứ tự rồi trả về **một kết quả** để màn hình giải thích:

  | Kết quả | Khi nào | Có trừ coin |
  |---|---|---|
  | `purchased` | Mua thành công | Có |
  | `duplicate` | Mã yêu cầu này đã dùng (COIN-05) | Không |
  | `plan_unavailable` | Gói không tồn tại hoặc đã ngừng bán | Không |
  | `already_lifetime` | Tài khoản đã có Premium trọn đời | Không |
  | `insufficient_coins` | Số dư nhỏ hơn giá | Không |

- **COIN-32.** **Mua chồng thì cộng nối** (chủ dự án, 2026-11-14). Gói có thời hạn bắt đầu từ lúc Premium hiện tại hết hạn nếu nó còn hạn, ngược lại bắt đầu từ lúc mua. Hạn mới bằng điểm bắt đầu cộng số ngày của gói, tính bằng khoảng 24 giờ × số ngày trên mốc thời gian tuyệt đối (UTC), không theo lịch của máy.
- **COIN-33.** Gói trọn đời bắt đầu từ lúc mua và thay mọi hạn đang có; số ngày còn lại của gói có hạn mất đi, không bù coin (hộp thoại xác nhận nói rõ điều này). Đã có trọn đời thì không bán thêm gói nào (`already_lifetime`), để người học không mất coin vô ích.
- **COIN-34.** Premium **đang hiệu lực** khi là trọn đời, hoặc hạn còn sau thời điểm hiện tại. Server dùng giờ của server để quyết; màn hình hiện hạn theo giờ máy của người xem.
- **COIN-35.** Premium hết hạn thì quảng cáo hiện lại (ADS.md ADV-20); ngoài ra không có gì xảy ra, vì chưa có tính năng nào bị khoá (MDEC-002). Khi sau này có cổng, luật "mất Premium không xoá dữ liệu đã tạo, chỉ chặn tạo thêm" sẽ chốt cùng cổng đó.
- **COIN-36.** Lượt mua đã xong là cuối cùng: không huỷ, không hoàn coin. Trường hợp cần bù (mua nhầm, lỗi của hệ thống) thì super admin nạp lại coin kèm lý do (COIN-14). Super admin thu hồi được Premium, kể cả Premium đã mua bằng coin (COIN-63); thu hồi không hoàn coin và không xoá lượt mua khỏi sổ (chủ dự án, 2026-12-12).

### 3.5 Hiển thị phía người học

- **COIN-40.** Mọi màn coin/gói của người học ẩn sau cờ `feature.coins` trong cấu hình hệ thống (công khai, mặc định **tắt**), cho tới khi chủ dự án bật. Site học hiện chưa có code nào đọc cấu hình hệ thống (cờ `feature.exam` đã gỡ 2026-11-12), nên phần đọc cờ là việc mới của WBS 12.4. Khi cờ tắt, người học không thấy lối vào nào. Phía server vẫn chạy được nhưng vô hại, vì không ai có coin nếu super admin chưa nạp.
- **COIN-41.** Người học xem được: số dư, trạng thái Premium (trọn đời / còn hạn đến … / không có), lịch sử ví của chính mình (nạp, trừ kèm lý do, mua gói kèm tên gói theo COIN-24), danh sách gói đang bán. Không thấy ai đã nạp cho mình.
- **COIN-42.** Vị trí lối vào và bố cục màn hình chưa chốt. Chúng được quyết bằng mockup theo quy trình "Thiết kế UI" (CLAUDE.md) trước khi làm, và phải giữ luật "Màn hình gọn trên điện thoại" (một hành động chính; mua gói luôn hỏi xác nhận, ghi rõ giá và hạn mới).

### 3.6 Coin từ quảng cáo có thưởng

- **COIN-50.** Mỗi lượt xem hết một quảng cáo có thưởng (placement `wallet.rewarded`, ADS.md ADV-01) cộng một số coin cố định do admin đặt (`ads.reward_coins`, mặc định 5), ghi sổ cái loại `ad_reward`. Không cần lý do; người thực hiện là chính người học.
- **COIN-51.** Server giới hạn số lượt nhận thưởng trong **24 giờ gần nhất** (`ads.reward_daily_limit`, mặc định 5; đếm theo 24 giờ để không phụ thuộc múi giờ) và từ chối lượt vượt giới hạn. Tài khoản có Premium không nhận thưởng: Premium không bao giờ thấy quảng cáo (ADS.md ADV-20). Trước khi cho bấm xem, màn hình hỏi server số lượt còn lại (`get_ad_reward_status`), để người dùng không xem hết quảng cáo rồi mới bị từ chối.
- **COIN-52.** Coin chỉ được cộng khi **server xác minh** được lượt xem. Trên Android/iOS, AdMob gọi một Edge Function (callback SSV, một yêu cầu GET có chữ ký):
  - function này không dùng JWT của Supabase (tắt `verify_jwt`) mà tự kiểm chữ ký ECDSA bằng khoá công khai của AdMob, lưu khoá không quá 24 giờ;
  - tài khoản nhận thưởng lấy từ tham số `user_id` mà app gắn vào quảng cáo;
  - mã giao dịch `transaction_id` của AdMob làm mã yêu cầu (COIN-05), nên một lượt xem không cộng hai lần.

  Client không tự cộng coin.
- **COIN-53.** Quảng cáo có thưởng trên web (Google Ad Manager) chỉ báo kết quả **ở trình duyệt**, không có callback cho server, nên người dùng sửa được để nhận coin giả. Vì vậy trên web `wallet.rewarded` **mặc định tắt** và không có mã đơn vị (chủ dự án, 2026-11-14); coin từ quảng cáo chỉ có trên app Android/iOS.

### 3.7 Super admin cấp và thu hồi Premium

Chủ dự án chốt 2026-12-12 (thiết kế: `docs/plans/2026-12-12-admin-premium-and-org-rename-design.md`). Dùng để bù lỗi, tặng, hay xử lý lạm dụng mà không qua coin.

- **COIN-60.** Chỉ **super admin** cấp hay thu hồi Premium, và không làm cho chính mình (`42501`), như nạp/trừ coin (COIN-11). Mỗi lần bắt buộc có lý do 1–300 ký tự.
- **COIN-61.** Cấp **N ngày** (1–3650) cộng nối như mua gói (COIN-32): còn hạn thì cộng từ hạn cũ, hết hạn hoặc chưa có thì từ bây giờ; 24 giờ × N trên mốc thời gian tuyệt đối. Cấp **trọn đời** đặt Premium trọn đời. Tài khoản đang trọn đời thì không cấp thêm được (`23514`).
- **COIN-62.** Mỗi yêu cầu cấp/thu hồi mang một mã yêu cầu; cùng mã gửi lại cho cùng tài khoản không áp lần hai, chỉ trả trạng thái hiện tại (như COIN-05).
- **COIN-63.** **Thu hồi hết**: chỉ khi Premium đang hiệu lực (COIN-34), ngược lại từ chối (`23514`). Sau thu hồi Premium hết hiệu lực ngay (`premium_until` = lúc thu hồi, bỏ trọn đời). Không đụng ví, không hoàn coin, lượt mua cũ giữ nguyên trong sổ. Muốn bù thì nạp coin riêng (COIN-14).
- **COIN-64.** Mỗi lần cấp/thu hồi ghi một dòng sổ `premium_adjustments` (chỉ ghi thêm, trước/sau, lý do, người thực hiện) và một dòng nhật ký `premium.granted` / `premium.revoked` trong cùng transaction (ADM-AUD-03). Lượt cấp/thu hồi không hiện trong lịch sử ví của người học (lịch sử ví chỉ là coin).
- **COIN-65.** Không thông báo cho người học khi được cấp hay bị thu hồi (chủ dự án, 2026-12-12).
- **COIN-66.** Giao diện: khối "Coin và Premium" ở trang chi tiết người dùng có nút "Cấp Premium" (hộp thoại chọn số ngày hoặc trọn đời, lý do, hiện hạn mới trước khi lưu) và "Thu hồi Premium" (chỉ khi đang có Premium, hỏi xác nhận có lý do, nói rõ không hoàn coin); hai nút chỉ hiện cho super admin, không trên tài khoản của chính mình.

## 4. Quyền theo vai trò

| Thao tác | Người học | Editor | Admin | Super admin |
|---|---|---|---|---|
| Xem ví, lịch sử, Premium của chính mình | ✓ | ✓ | ✓ | ✓ |
| Xem gói đang bán, mua gói cho chính mình | ✓ | ✓ | ✓ | ✓ |
| Xem ví và lịch sử của người khác | | | ✓ | ✓ |
| Tạo, sửa, ngừng bán gói; xoá gói chưa có lượt mua | | | ✓ | ✓ |
| Nạp, trừ coin của người khác | | | | ✓ |
| Cấp, thu hồi Premium của người khác | | | | ✓ |
| Nạp, trừ coin, cấp, thu hồi Premium của chính mình | | | | |

Quyền thật do database quyết, bằng hàm `security definer` kiểm `is_admin()` / `is_super_admin()`. Client không có quyền trực tiếp trên bảng nào. Giao diện chỉ ẩn/hiện theo vai trò.

## 5. Mô hình dữ liệu

Mọi bảng bật RLS và thu hồi quyền của `anon`, `authenticated`; truy cập chỉ qua RPC.

| Bảng | Cột chính | Ghi chú |
|---|---|---|
| `coin_plans` | `id`, `code` (unique), `name` (nhãn nội bộ, COIN-24), `price_coins`, `duration_days` (null = trọn đời), `is_active`, `sort_order`, `updated_at`, `updated_by` | Chỉ xoá được khi chưa có lượt mua (COIN-22; trigger `coin_plans_guard` chặn xoá gói có lượt mua) |
| `coin_wallets` | `user_id` (PK, FK `auth.users` cascade), `balance` (`check >= 0`), `updated_at` | Tạo khi được nạp lần đầu, hoặc khi super admin cấp hay thu hồi Premium (hai RPC khoá ví trước để xếp hàng với lượt mua, COIN-61) |
| `coin_transactions` | `id` (identity), `user_id`, `request_id` (chuỗi), `kind` (`admin_credit` / `admin_debit` / `plan_purchase`; thêm `ad_reward` ở WBS 12.8), `delta`, `balance_after`, `reason`, `purchase_id`, `actor_id`, `created_at` | `unique (user_id, request_id)` cho COIN-05; trigger chặn update/delete/truncate (COIN-04); ràng buộc dấu của `delta` theo `kind`; nạp/trừ bắt buộc có `reason` |
| `coin_plan_purchases` | `id`, `user_id`, `plan_id`, `price_coins`, `duration_days` (bản chụp lúc mua; tên hiển thị tạo từ `duration_days`, COIN-24), `starts_at`, `ends_at` (null = trọn đời), `created_at` | Chỉ ghi thêm như sổ cái |
| `premium_entitlements` | `user_id` (PK), `premium_until`, `is_lifetime`, `updated_at` | Một dòng mỗi tài khoản đã từng mua hay được cấp. Tách bảng để sau này đồng bộ xuống máy cho cổng offline |
| `premium_adjustments` | `id` (identity), `user_id` (FK `auth.users` cascade), `request_id`, `kind` (`grant` / `revoke`), `days` (null khi trọn đời hoặc thu hồi), `before_until`, `before_lifetime`, `after_until`, `after_lifetime`, `reason`, `actor_id`, `created_at` | `unique (user_id, request_id)` cho COIN-62; chỉ ghi thêm như sổ cái; không đồng bộ xuống máy |

- `actor_id` không phải khoá ngoại, để dấu vết còn khi tài khoản admin bị xoá (giống `admin_audit_logs`).
- Index theo `(user_id, id desc)` cho lịch sử. Mọi khoá ngoại có index (`supabase/tests/foreign-key-indexes.sql`).
- **Đồng thời:** mọi hàm khoá theo cùng một thứ tự (ví → quyền Premium), nên hai lượt mua cùng lúc không deadlock. Lượt sau thấy số dư đã bị lượt trước trừ.

## 6. RPC

| Hàm | Ai gọi | Trả về |
|---|---|---|
| `get_my_wallet()` | Người đăng nhập | số dư, `premium_until`, `is_lifetime`, `is_premium` |
| `list_my_coin_transactions(limit, offset)` | Người đăng nhập | lịch sử của mình, mới nhất trước, kèm thời hạn của gói đã mua; tối đa 200 dòng mỗi trang |
| `list_coin_plans()` | Người đăng nhập | gói đang bán theo thứ tự hiển thị |
| `buy_coin_plan(plan_id, request_id)` | Người đăng nhập | kết quả (COIN-31), số dư và Premium sau đó |
| `get_ad_reward_status()` (WBS 12.8) | Người đăng nhập | số coin mỗi lượt, số lượt còn lại trong 24 giờ, có được nhận thưởng không |
| Edge Function `ad-reward` (WBS 12.8; callback SSV của AdMob) | Nhà cung cấp quảng cáo, có chữ ký | cộng coin `ad_reward` sau khi kiểm chữ ký, giới hạn 24 giờ (COIN-51) và mã giao dịch |
| `admin_get_user_wallet(user_id)` | Admin | như `get_my_wallet` cho một tài khoản |
| `admin_list_coin_transactions(user_id, limit, offset)` | Admin | lịch sử kèm e-mail người thực hiện |
| `admin_adjust_coins(user_id, delta, reason, request_id)` | Super admin | số dư mới; lỗi `42501` nếu không phải super admin hoặc tự nạp cho mình, `22023` nếu sai số/lý do, `23514` nếu trừ quá số dư, `23503` nếu không có tài khoản |
| `admin_list_coin_plans()` | Admin | mọi gói kèm số lượt đã mua |
| `admin_save_coin_plan(id, code, name, price, duration_days, is_active, sort_order)` | Admin | `id`; tạo khi `id` rỗng; đổi mã bị từ chối (`23514`) |
| `fc_wallet_delete_coin_plan(plan)` | Admin | không; `22023` gói không có, `23503` gói đã có lượt mua (COIN-22) |
| `fc_wallet_grant_premium(user, days, lifetime, reason, request_id)` | Super admin | Premium sau đó (như `admin_get_user_wallet`); `42501`, `22023`, `23503` như nạp coin; `23514` khi đang trọn đời (COIN-61) |
| `fc_wallet_revoke_premium(user, reason, request_id)` | Super admin | Premium sau đó; `23514` khi không có Premium đang hiệu lực (COIN-63) |

## 7. Giao diện (phạm vi, chưa có mockup)

- **Site quản trị:**
  - trang chi tiết người dùng có khối "Coin và Premium": số dư, trạng thái Premium, lịch sử; nút nạp/trừ chỉ hiện cho super admin, mở hộp thoại nhập số coin và lý do;
  - trang "Gói Premium" trong nhóm menu Hệ thống: danh sách gói, tạo/sửa, bật/tắt bán, xoá gói chưa có lượt mua (COIN-22);
  - khối "Coin và Premium" có thêm cấp/thu hồi Premium cho super admin (COIN-66).
- **Site học** (sau cờ `feature.coins`): ví và lịch sử, danh sách gói, hộp thoại xác nhận mua.
- Mọi chuỗi qua `useT()`; số coin và ngày hiện theo ngôn ngữ giao diện (`Intl`).

## 8. Kiểm chứng

- `pnpm test:db` với `supabase/tests/coin-wallet.sql`, gồm các ca:
  - người học không đọc/ghi được bảng;
  - admin không nạp được;
  - super admin không tự nạp cho mình;
  - thiếu lý do, số 0, số quá lớn;
  - trừ quá số dư;
  - gửi lại cùng mã yêu cầu;
  - mua thiếu coin, mua chồng cộng nối, trọn đời rồi mua thêm;
  - đổi giá không đổi lượt cũ, ngừng bán, đổi mã;
  - sổ cái chặn sửa/xoá kể cả với chủ bảng;
  - xoá tài khoản thì mang theo ví và sổ cái;
  - số dư bằng tổng sổ cái.
- Thêm cờ `feature.coins` thì sửa số đếm trong `supabase/tests/admin-settings.sql`.
- WBS 12.8 thêm ca nhận thưởng quảng cáo: đúng số coin, hết lượt trong 24 giờ thì từ chối, cùng mã giao dịch không cộng hai lần, Premium không nhận được; logic của Edge Function test bằng vitest như function `media`.
- Unit test cho domain và màn hình; e2e cho luồng admin nạp coin và người học mua gói.

## 9. Về sau (không làm bây giờ)

- **Thanh toán thật:** khi có, một nguồn mới (webhook của cửa hàng hoặc cổng thanh toán, qua Edge Function) **nạp coin** với loại sổ cái mới (ví dụ `payment_credit`) hoặc cấp thẳng quyền Premium. Ví, sổ cái và lượt mua giữ nguyên. Hướng nghiên cứu: Play Billing / StoreKit qua RevenueCat cho Capacitor, cổng web dạng merchant of record.
- **Cổng tính năng:** đồng bộ `premium_entitlements` xuống máy qua PowerSync (chỉ đi xuống), cổng đọc bản sao để chạy được offline; chốt danh sách tính năng bị khoá và luật khi hết hạn.
- **Hoàn coin, rút ngắn Premium một phần:** cần luật riêng, không suy ra từ tài liệu này. (Thu hồi hết đã có ở §3.7.)

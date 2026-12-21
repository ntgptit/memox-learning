# P2: đổi tên trung tâm, xoá gói Premium, cấp và thu hồi Premium

Dự án P2 của [lộ trình danh mục dùng chung](2026-12-12-admin-catalogue-roadmap.md). Chủ dự án mở 2026-12-12; thiết kế này ghi các quyết định đã chốt trong phiên và phần agent tự chọn (đánh dấu "Agent chọn").

## 1. Vì sao

Ba việc admin hôm nay phải làm bằng SQL: đổi tên một trung tâm, xoá một gói Premium tạo nhầm, và cấp hay thu hồi Premium cho một tài khoản (bù lỗi, tặng, xử lý lạm dụng). P2 đưa cả ba lên site quản trị, có kiểm quyền ở server và lịch sử thao tác.

## 2. Quyết định của chủ dự án (2026-12-12, qua hộp hỏi)

1. **Đổi tên trung tâm: admin và hiệu trưởng** của trung tâm đó.
2. **Cấp Premium: cộng nối số ngày** như mua gói (COIN-32): còn hạn thì cộng từ hạn cũ, hết hạn thì từ bây giờ; có lựa chọn cấp trọn đời.
3. **Thu hồi Premium: thu hồi hết, không hoàn coin**, kể cả Premium người học đã mua bằng coin. Muốn bù thì super admin nạp coin riêng (COIN-14).
4. **Không thông báo** cho người học khi được cấp hay bị thu hồi.
5. **Phần hiệu trưởng: cách 1** (agent đề xuất, chủ dự án bảo "làm tiếp"): server cho cả admin lẫn hiệu trưởng đổi tên; giao diện chỉ làm ở site quản trị. Hiệu trưởng có nút khi khu hiệu trưởng (`SITE-ORG`, `SCR-O-ORG-HOME`, đang `PLANNED / OUT_OF_SCOPE`) được làm, không phải sửa server.

Đã có từ lộ trình: xoá gói chỉ khi chưa có lượt mua; cấp, thu hồi chỉ super admin, bắt buộc lý do, lịch sử thao tác ghi trước/sau.

## 3. Mục tiêu, không làm, phản mục tiêu

**Mục tiêu**
- Admin đổi tên trung tâm trên trang chi tiết trung tâm; hiệu trưởng đổi được qua cùng RPC.
- Admin xoá được gói chưa có lượt mua trên trang Gói Premium.
- Super admin cấp N ngày hoặc trọn đời, và thu hồi Premium, trên khối "Coin và Premium" của trang chi tiết người dùng.

**Không làm**
- Màn của hiệu trưởng, lối vào khu hiệu trưởng.
- Hoàn coin, rút ngắn Premium một phần, thông báo cho người học.
- Hiện lượt cấp/thu hồi trong lịch sử ví của người học (lịch sử ví chỉ là coin).

**Phản mục tiêu**
- Xoá được gói đã có lượt mua (kể cả khi lượt mua chen vào giữa lúc admin bấm xoá).
- Một yêu cầu cấp Premium gửi lại (mạng chập chờn, bấm hai lần) cộng ngày hai lần.
- Giáo viên, hiệu trưởng của trung tâm khác, hay admin thường cấp được Premium; super admin tự cấp cho mình.
- Thao tác ghi không có dòng lịch sử thao tác trong cùng transaction (ADM-AUD-03).

## 4. Các phương án đã cân nhắc

**Đổi tên bởi hiệu trưởng.** (1) Server cho cả hai, giao diện chỉ ở site quản trị. (2) Làm luôn màn tối thiểu `/orgs/$orgId` cho hiệu trưởng: mở khu mới đang ngoài phạm vi, lớn gấp mấy lần phần còn lại. (3) Chỉ admin: trái quyết định của chủ dự án. Chọn **(1)**.

**Chống cộng ngày hai lần khi cấp Premium.** (a) Bảng sổ `premium_adjustments` chỉ ghi thêm, `unique (user_id, request_id)`, giống `coin_transactions` (COIN-05). (b) Chỉ dựa vào nút bị khoá khi đang gửi: không chặn được yêu cầu gửi lại ở tầng mạng. (c) Ghi `request_id` vào `admin_audit_logs`: bảng đó dùng chung cho mọi thao tác, thêm cột và ràng buộc riêng cho một loại thao tác là sai chỗ. Agent chọn **(a)**: cùng mẫu với nạp/trừ coin, và bảng sổ cũng trả lời "Premium này từ đâu ra" mà `premium_entitlements` không lưu.

## 5. Thiết kế

### 5.1 Đổi tên trung tâm

- RPC `fc_organizations_rename_organization(p_org uuid, p_name text) returns void`, `security definer`.
- Quyền: admin (`fc_accounts_check_admin()`) đổi được mọi trung tâm, kể cả trung tâm đang đình chỉ. Không phải admin thì phải là hiệu trưởng (`org_role = 'owner'`) **và** trung tâm đang hoạt động (`fc_organizations_assert_org_active`, cùng luật E24 với các thao tác khác của hiệu trưởng). Người khác: `42501`.
- Tên: `btrim`, 1–120 ký tự (đúng `organizations_name_check`); sai thì `22023`. Tên không đổi thì không ghi gì.
- Ghi `fc_admin_write_audit('org.renamed', 'organization', id, {name: cũ}, {name: mới})` cả khi hiệu trưởng đổi (Agent chọn: một nguồn tra lịch sử đổi tên cho admin; người thực hiện đã có trong dòng lịch sử).
- `organizations` không được đồng bộ xuống máy (không có trong `sync-config.yaml`): không đụng PowerSync.
- Giao diện: nút "Đổi tên" trên trang chi tiết trung tâm (`SCR-A-ORG`), mở hộp thoại một ô nhập tên, nút lưu tắt khi tên rỗng, quá 120 ký tự hoặc không đổi. Thành công: toast, nạp lại trang. Lỗi: toast theo mã.
- Luật: thêm vào `edu-platform.md` (hiệu trưởng đổi tên trung tâm của mình khi trung tâm đang hoạt động) và `admin-platform.md` (admin đổi tên mọi trung tâm).

### 5.2 Xoá gói Premium

- RPC `fc_wallet_delete_coin_plan(p_plan uuid) returns void`; quyền giống tạo, sửa gói (admin).
- Khoá dòng gói (`for update`) rồi đếm `coin_plan_purchases`; còn lượt mua thì từ chối (`23503`), không xoá. Không tồn tại: `22023`.
- Chen nhau với lượt mua (đã đối chiếu code): `fc_wallet_buy_coin_plan` đọc gói không khoá, nhưng câu `insert` lượt mua giữ khoá `for key share` trên dòng gói qua khoá ngoại `coin_plan_purchases_plan_id_fkey` (không `on delete`). Lượt mua chèn trước: lượt xoá chờ ở `for update`, rồi đếm lại thấy lượt mua và từ chối. Lượt xoá khoá trước: câu `insert` chờ, rồi lỗi khoá ngoại, cả lượt mua huỷ (không trừ coin). Không gói nào có lượt mua bị xoá, nên không sửa `fc_wallet_buy_coin_plan` (Agent chọn: trường hợp hiếm, người mua nhận lỗi chung thay vì `plan_unavailable`).
- Ghi `fc_admin_write_audit('coin_plan.deleted', 'coin_plan', id, <bản chụp gói>, null)`.
- Giao diện: trang Gói Premium (`SCR-A-COIN-PLANS`) có thao tác "Xoá" chỉ ở gói có `purchase_count = 0`; hỏi xác nhận bằng `ConfirmDialog` (AGENTS.md: hành động mất dữ liệu luôn hỏi).
- Luật: sửa COIN-22 thành "gói chưa có lượt mua thì admin xoá được hẳn (hỏi xác nhận); gói đã có lượt mua không bao giờ bị xoá, chỉ ngừng bán".

### 5.3 Cấp và thu hồi Premium

- Bảng mới `premium_adjustments`: `id` identity, `user_id` (FK `auth.users`, cascade), `request_id` text, `kind` (`grant` / `revoke`), `days` (null khi trọn đời hoặc thu hồi), `before_until`, `before_lifetime`, `after_until`, `after_lifetime`, `reason` (1–300 ký tự), `actor_id` (không phải FK, như `coin_transactions`), `created_at`; `unique (user_id, request_id)`; trigger chặn sửa/xoá như sổ coin; RLS bật, không policy, thu hồi quyền `anon`, `authenticated`; index `(user_id, id desc)`. Không đồng bộ xuống máy.
- RPC `fc_wallet_grant_premium(p_user uuid, p_days integer, p_lifetime boolean, p_reason text, p_request_id text)` và `fc_wallet_revoke_premium(p_user uuid, p_reason text, p_request_id text)`; cả hai trả về trạng thái Premium sau thao tác (cùng dạng `fc_wallet_get_user_wallet`).
- Kiểm theo thứ tự như `fc_wallet_adjust_coins`: super admin (`42501`); không tự làm cho mình (`42501`); lý do 1–300 ký tự, `request_id` 1–100 ký tự (`22023`); tài khoản tồn tại (`23503`). Cấp: đúng một trong `p_days` (1–3650) hoặc `p_lifetime = true` (`22023`).
- Khoá dòng `premium_entitlements` của tài khoản (tạo nếu chưa có, cùng thứ tự khoá với lượt mua: ví → quyền Premium, để không deadlock). `request_id` đã có trong sổ: không làm gì, trả trạng thái hiện tại.
- Cấp N ngày: điểm bắt đầu `greatest(now(), premium_until)`, hạn mới = điểm bắt đầu + 24 giờ × N (COIN-32). Đang trọn đời: từ chối (`23514`, như `already_lifetime`). Cấp trọn đời: `is_lifetime = true`; đang trọn đời thì từ chối.
- Thu hồi: chỉ khi Premium đang hiệu lực (COIN-34), ngược lại từ chối (`23514`). Sau thu hồi: `is_lifetime = false`, `premium_until = now()`. Không đụng ví, không hoàn coin; lượt mua cũ giữ nguyên trong sổ.
- Mỗi thao tác ghi một dòng `premium_adjustments` và một dòng `fc_admin_write_audit('premium.granted' | 'premium.revoked', 'user', id, trước, sau, lý do)`.
- Giao diện: khối "Coin và Premium" (`features/wallet`, `UserCoinsView`) có hai nút cho super admin, cạnh nút nạp/trừ coin: "Cấp Premium" (hộp thoại: số ngày hoặc trọn đời, lý do; hiện hạn mới sẽ là gì trước khi lưu) và "Thu hồi Premium" (chỉ hiện khi đang có Premium; `ConfirmDialog` có ô lý do, nói rõ không hoàn coin). Admin thường không thấy hai nút.
- Luật: `coins.md` bỏ "thu hồi Premium, quà tặng" khỏi "Ngoài phạm vi"; sửa COIN-36 (lượt mua vẫn là cuối cùng, không hoàn coin; super admin thu hồi được Premium, kể cả Premium đã mua); thêm luật cấp/thu hồi (mục mới §3.x), bảng quyền §4 và bảng dữ liệu §5.

## 6. Ràng buộc

- Đăng ký trước khi viết code: hành động mới trong `docs/screens/actions.yaml` (đổi tên trung tâm, xoá gói, cấp Premium, thu hồi Premium, cùng các nút xác nhận/huỷ của hộp thoại) và state nếu có hộp thoại mới.
- Migration chỉ thêm: một file cho bảng, một file cho mỗi routine mới (hoặc theo cách tách của các migration wallet hiện có); routine app gọi ghi vào `docs/backend-migration/rpc-signatures.json` và số đếm của `rpc-names.test.ts` (sửa 2026-12-12 sau review: `routine-mapping.csv` chỉ map tên cũ → mới, không ghi routine mới).
- Test SQL ở `supabase/tests/sql/` cho từng RPC: quyền (ai được, ai không), giới hạn, idempotent, chen nhau của xoá gói và mua gói (ít nhất là kiểm có khoá), lịch sử thao tác.
- Unit test cạnh file cho phần domain (kiểm hợp lệ hộp thoại, tính hạn mới để hiển thị) và màn.
- Giao diện theo `DESIGN.md`, skill `ui`; chỉ `components/ui`; chuỗi qua `useT()` (vi, en); không comment trong `apps/web/src`.
- Áp migration lên production là việc riêng, chờ chủ dự án.

## 7. Để lại cho người làm

- Mã lỗi cụ thể từng trường hợp từ chối phía client (bám mã đã có ở `user-coins-section.tsx`).
- Bố cục hộp thoại, chữ trên nút và toast, theo các hộp thoại coin đang có.
- Có hiện bảng sổ `premium_adjustments` trên trang người dùng hay không: không bắt buộc ở P2 (lịch sử thao tác đã có); làm nếu rẻ.

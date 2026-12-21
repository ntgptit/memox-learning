# StudyBloom — WBS chi tiết: nền tảng giáo dục (M11)

Phân rã mốc **M11** của [`wbs.md`](wbs.md). Nghiệp vụ: [`edu-platform.md`](../product/features/edu-platform.md) (quyết định E1–E38, tiêu chí AC-01..AC-50, merge ở PR #249). Đây là kế hoạch, chưa có code.

- **Nguồn chi tiết là YAML:** capability `WBS-EDU` trong [`implementation/wbs/tasks/education.yaml`](../implementation/wbs/tasks/education.yaml) (phạm vi, sản phẩm, tiêu chí chấp nhận, kịch bản test, trạng thái có bằng chứng). Validator `arp_web validate` kiểm ID, phụ thuộc và trạng thái. File này là bản tổng quan cho người đọc; ID ở đây trùng với YAML. Sửa task thì sửa YAML trước rồi cập nhật bảng ở đây.
- **Trạng thái:** ⬜ chưa làm (`NOT_STARTED`). Chỉ đổi thành ✅ (`VERIFIED_DONE`) khi có code và test trong repo, kèm bằng chứng trong YAML.
- **Priority:** P0 đường găng và cổng bảo mật · P1 cần cho luồng đầy đủ · P2 quản lý và chia sẻ · P3 hoàn thiện.
- **Layer:** UI = màn hình, route, component · BE = migration, RLS, RPC, Edge Function, test SQL · Fullstack = lớp dữ liệu phía client và kiểm chứng xuyên tầng · Infrastructure = PowerSync, cờ tính năng.
- **Cỡ:** S (≤ ½ ngày) · M (1–2 ngày) · L (3–5 ngày), như [`wbs.md`](wbs.md).
- **DoD chung** (thêm vào DoD của `wbs.md`): bảng mới RPC-only (RLS bật, `revoke` khỏi `anon`/`authenticated`), hàm `security definer` với `search_path` rỗng, `revoke ... from public` rồi grant tường minh, test âm trong `supabase/tests/*.sql` qua `pnpm test:db`; bảng đồng bộ sửa cùng lúc publication, `powersync/sync-rules.yaml` và `schema.ts`; màn mới theo quy trình "khám phá bố cục trước" của `CLAUDE.md` (`lucian-uxui` vẽ mockup 360 px, `impeccable` audit, chủ dự án duyệt trước khi code), gọn trên điện thoại, có trạng thái tải/rỗng/lỗi, axe sạch, ảnh 360 px và 1280 px đã xem (không cần 320 px); feature và spec mới đăng ký trong `apps/web/e2e/affected.json`; `pnpm gate` trên commit cuối.

## Cách chia và thứ tự

Chia theo **lát cắt dọc**: mỗi giai đoạn có BE (migration + RPC + test SQL), lớp dữ liệu client, UI và một task kiểm chứng, nên mỗi giai đoạn kết thúc bằng một luồng dùng được. Thứ tự không chép F0–F5 của `edu-platform.md` §14:

1. **11.1 Lớp học cá nhân** và **11.2 Giao đề có sẵn cho lớp** đi trước. Giao **đề hệ thống đã xuất bản** cho lớp không cần đề riêng, nên luồng giáo viên → học viên → kết quả chạy được trước khi có cổng bảo mật.
2. **11.3 Soạn đề riêng** chỉ tới bản nháp và thi thử. Bản thử (`trial`) không bao giờ đồng bộ xuống máy, nên làm được trên production mà không lộ đề.
3. **11.4 Cổng bảo mật** là điểm duy nhất phụ thuộc F0. Cổng có hai nửa: **đồng bộ** (`SYN-002`: quyền tải theo phiên bản, lọc trên production) và **RPC** (`BE-033`: các RPC thi còn trên server hiện trả nội dung cho mọi `version_id`, phải kiểm quyền). `QA-004` kiểm cả hai bằng một đề thử gán chủ sở hữu bằng SQL, **trước khi** RPC xuất bản đề riêng (`BE-016`) được viết. Sau đó mới xuất bản, giao đề riêng và bật cờ `feature.private_exam_publish`.
4. **11.5 Trung tâm** và **11.6 Chia sẻ, lời mời, hoàn thiện** là phần quản lý và phân quyền nâng cao.

**F0 (`SYN-001`) chạy song song từ ngày đầu** và chỉ chặn `BE-015` (đầu cổng 11.4). Không task UI/CRUD nào của 11.1–11.3 phải chờ phân quyền trung tâm, chia sẻ hay đồng bộ nâng cao.

### Quyền tối thiểu đi cùng CRUD (không hoãn)

Mỗi task BE tạo bảng hay RPC phải có ngay trong cùng PR: chỉ chủ đọc/sửa dữ liệu của mình, test âm đọc chéo giữa hai người, lớp lưu trữ chỉ đọc, lượt làm không bao giờ bị mất. Các phần **nâng cao** để sau: nhiều nguồn quyền, quyền kho đề trung tâm, đình chỉ, chia sẻ nhiều loại quyền, lịch sử đích giao, mời e-mail.

### Điều kiện lên production theo giai đoạn

| Giai đoạn | Lên production khi | Khoá bằng |
|---|---|---|
| 11.0 | Không đưa gì lên production; kết quả ghi vào `edu-platform.md` §9. Project Supabase và instance PowerSync hiện có **là production** (`infrastructure/production.md`), nên F0 cần môi trường thử riêng hoặc bảng/stream thử tách biệt | — |
| 11.1 | `QA-001` xanh; migration áp trước, client sau | Khu "Dạy học" chỉ hiện với vai trò `teacher` (admin cấp) |
| 11.2 | `QA-002` xanh; thứ tự migration → sync rules (cột mới của `exam_attempts`) → client | Chỉ đề hệ thống giao được |
| 11.3 | `QA-003` xanh; hạn mức media (`BE-014`) có trước khi mở tải media riêng | Không có đường xuất bản đề riêng (RPC từ chối) |
| 11.4 | `QA-004` có biên bản AC-07, AC-18, AC-28, AC-50 trên production (đồng bộ và RPC) trước khi làm `BE-016`; `QA-007` xanh trước khi bật cờ | Cờ `feature.private_exam_publish` mặc định tắt; chủ dự án bật sau khi đọc biên bản `QA-007` |
| 11.5 | `QA-005` xanh (ma trận quyền phần trung tâm) | Chỉ admin tạo trung tâm; chưa có trung tâm thì không ai thấy gì mới |
| 11.6 | `QA-006` xanh; mời e-mail cần SMTP riêng trên production | Mời e-mail chỉ bật khi SMTP sẵn sàng |

## Đường găng và nhóm chạy song song

```
Luồng dùng được đầu tiên (11.2):
BE-001 → BE-002 → BE-003 → BE-005 → BE-009 → BE-006 → BE-008 → DATA-003 → UI-005 → UI-007 → QA-002
                                              └→ BE-007 → DATA-002 → UI-006 ┘

Cổng bảo mật (11.4):
SYN-001 (song song từ đầu) ┐
BE-010 (11.3) ─────────────┼→ BE-015 → SYN-002 ┐
BE-006 (11.2) ─────────────┘         └→ BE-033 ┴→ QA-004 → BE-016 → BE-017 → UI-012 → QA-007
```

Chạy song song được:

- **Ngay từ đầu:** `SYN-001` (F0), `UI-008` (cho màn soạn đề của admin nhận đường dẫn từ ngoài, chỉ đụng frontend admin), `COM-001` (đọc cờ công khai), `BE-001`, `BE-034` (tên hiển thị).
- **Sau `BE-002`/`BE-003`:** `DATA-001` và `BE-004` song song; rồi `UI-002`, `UI-003`, `UI-004` song song (khác màn).
- **11.2:** `BE-007` và `BE-008` song song sau `BE-006`; `UI-005` bắt đầu khi có `DATA-003`.
- **11.3 song song với 11.2:** `BE-010` chỉ cần `BE-001`; `BE-011`/`BE-012` và `BE-013`/`BE-014` là hai nhánh song song.
- **11.5, 11.6** bắt đầu sau 11.4 nhưng các task không đụng đề riêng (`BE-019`, `BE-026`, `BE-028`, `BE-029`) chạy được sớm hơn nếu cần.

## 10 task nên làm đầu tiên

| # | Task | Vì sao trước |
|---|---|---|
| 1 | `WBS-EDU-BE-001` Vai trò `teacher` | Mọi thứ của giáo viên bắt đầu từ đây; S |
| 2 | `WBS-EDU-UI-022` Cấp vai trò `teacher` ở trang Người dùng | Danh sách vai trò của trang đó viết cứng `admin`, `editor`; không có task này thì chỉ cấp được bằng SQL |
| 3 | `WBS-EDU-SYN-001` F0 | Song song, gỡ rủi ro lớn nhất sớm; cần chốt môi trường thử trước |
| 4 | `WBS-EDU-BE-002` Bảng lớp và RPC lớp | Nền của 11.1 và 11.2 |
| 5 | `WBS-EDU-BE-034` Tên hiển thị | App chưa có trường tên nào; thiếu nó giáo viên không nhận ra học viên |
| 6 | `WBS-EDU-BE-003` Vào lớp bằng mã, thành viên | Học viên vào được lớp |
| 7 | `WBS-EDU-BE-004` `my_capabilities()` và `WBS-EDU-DATA-001` reader lớp | Song song; mở đường cho mọi màn |
| 8 | `WBS-EDU-UI-001` Mục "Dạy học" và khung | Lối vào khu giáo viên (cần mockup duyệt) |
| 9 | `WBS-EDU-UI-002` Danh sách và tạo lớp | Màn CRUD đầu tiên dùng được |
| 10 | `WBS-EDU-UI-004` Học viên vào lớp bằng mã | Hoàn tất vòng hai phía của 11.1 |

`WBS-EDU-UI-008` (màn soạn đề nhận đường dẫn từ ngoài) không phụ thuộc gì, làm xen kẽ được bất cứ lúc nào.

## Điểm cần chủ dự án chốt

Lộ ra khi đối chiếu WBS với code (2026-11-14). Không đổi quyết định E1–E38; mỗi điểm chặn đúng một task.

| # | Điểm | Vì sao | Chặn | Đề xuất |
|---|---|---|---|---|
| 1 | **Tên hiển thị lấy từ đâu** | App không có trường tên nào (chỉ e-mail). Danh sách lớp, bảng kết quả và E36 đều cần tên; không được lộ e-mail | `BE-034` | Một tên cho cả tài khoản, hỏi lần đầu vào lớp, sửa được trong Cài đặt |
| 2 | **Môi trường cho F0** | Project Supabase và instance PowerSync hiện có là production; thử sync rules ở đó ảnh hưởng người dùng thật | `SYN-001` | Tạo project và instance dev riêng (đã dự kiến trong `production.md`) |
| 3 | **Đề của giáo viên phải theo blueprint** | Mỗi đề gắn một blueprint và xuất bản phải khớp số câu, điểm từng phần. Giáo viên không tự làm được bài kiểm tra ngắn 10 câu nếu admin chưa tạo blueprint như vậy | `BE-012` (phần chọn blueprint) | F1–F5 giữ nguyên (E28); admin tạo thêm một vài blueprint ngắn khi có nhu cầu |

## Cố ý hoãn

| Hạng mục | Vì sao hoãn | Ở đâu |
|---|---|---|
| Trung tâm, hiệu trưởng, quyền kho đề, đình chỉ, sao chép khi rời | Phân quyền đa cấp; giáo viên cá nhân dùng được trước mà không cần | 11.5 |
| Chia sẻ đề nhiều loại quyền, link chia sẻ | Cần cổng 11.4 và nhiều nguồn quyền | 11.6 |
| Mời e-mail và hạn mức thư | Cần SMTP riêng trên production; mã lớp đủ cho bản đầu | 11.6 |
| Giao riêng một số học viên (kỳ đích) | Giao cả lớp đủ cho luồng đầu | 11.6 |
| Copy-on-write | Chỉ cần khi người khác sửa đề qua chia sẻ | 11.6 |
| Đồng bộ dữ liệu lớp offline (`class_data`) | Danh sách lớp và bài giao đọc qua RPC trước; đề vẫn làm offline được bằng luồng tải đề sẵn có | 11.6 |
| Ngân hàng câu hỏi hệ thống cho giáo viên | Giáo viên tự soạn được trước | 11.6 |
| Ngoài TOPIK (E28), Writing/AI, lịch học, học phí | Ngoài phạm vi `edu-platform.md` | Không có task |

**Giới hạn tạm thời có chủ ý:** từ 11.1 tới `SYN-003`, danh sách lớp và bài được giao của học viên cần mạng (đọc qua RPC); khi offline màn báo cần mạng. Làm bài vẫn offline được vì đề tải qua `exam_content` như hiện nay.

## Dùng lại từ code hiện có

| Thành phần | Dùng cho |
|---|---|
| `roles`, `user_roles`, `has_role`, `admin_grant_role`, trang Người dùng của admin | Vai trò `teacher` (`BE-001`) |
| Mẫu RPC-only của các migration exam/question bank; `supabase/tests` với `t.expect_error`, giả người dùng bằng `request.jwt.claim.sub` | Mọi task BE |
| `app_settings` + `get_public_settings` | Cờ `feature.private_exam_publish` (`COM-001`, `BE-016`) |
| Màn soạn đề, xem lại, ngân hàng câu hỏi, dialog (`features/admin`) | Soạn đề của giáo viên sau khi bỏ đường dẫn `/admin` viết cứng (`UI-008`) |
| `ExamRoutesContext`, `TrialExamProviders`, thi thử bản nháp (`editor_start_trial`) | Mẫu gắn màn ở route khác; thi thử đề cá nhân |
| Màn thi của học viên, kho thi trên máy, tải đề `exam_content`, connector `exam_save_attempt` | Học viên làm bài được giao (`DATA-002`, `UI-006`) |
| Edge Function `media` (R2, vé tải lên, URL ký), `content-media-panel` | Media riêng (`BE-013`, `UI-011`) |
| `useServerList`, `useServerRead`, `usePagedList`, mẫu reader RPC của `features/curated` | Màn quản lý lớp đọc qua RPC |
| `SbPageHeader`, `SbActionMenu`, `SbConfirmDialog`, `SbFormField`, `SbSelectField`, `SbEmptyState`, `SbInlineAlert`, `SbTag`, `SbFilterChips`, `Skeleton` | Mọi màn mới (chưa có widget bảng; danh sách là hàng/thẻ) |
| `openSignedIn` + `mocks`, `exam-fixture.ts`, `a11y-*`, `visual-*` | Kiểm chứng; cần thêm tuỳ chọn vai trò `teacher` cho phiên giả |

Chưa có trong code (làm mới): trung tâm, lớp, thành viên, bài giao, chia sẻ, lời mời, chủ sở hữu của đề/câu hỏi/media, quyền tải theo phiên bản.

## Task theo giai đoạn

### 11.0 F0: kiểm chứng đồng bộ (chạy song song)

Spike PowerSync: cách lọc đề theo phiên bản và thứ tự tải lên trước khi áp checkpoint. Không chặn UI/CRUD; chỉ chặn cổng 11.4.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-SYN-001` | F0: thử lọc đề theo phiên bản và thứ tự tải lên trên PowerSync | P0 | Infrastructure | M | — | E27, §9, AC-18, AC-28, AC-40 | ⬜ |

### 11.1 Lớp học cá nhân

Giáo viên (vai trò `teacher`) tạo, sửa, lưu trữ lớp; mã lớp; học viên vào lớp bằng mã, rời lớp; giáo viên xem và bớt học viên.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-001` | Vai trò hệ thống teacher và hàm kiểm vai trò | P0 | BE | S | — | E15, E21, E30, EDU-ROLE-01 | ✅ |
| `WBS-EDU-BE-002` | Bảng lớp cá nhân, lịch sử thành viên và RPC tạo/sửa/lưu trữ lớp | P0 | BE | M | BE-001 | E1, E15, E16, §5.2, §6.1, AC-39, AC-46 | ✅ |
| `WBS-EDU-BE-003` | Vào lớp bằng mã, rời lớp, danh sách và bớt học viên | P0 | BE | M | BE-002 | E10, E12, E29, §5.2, AC-49 | ✅ |
| `WBS-EDU-BE-004` | my_capabilities() cho phạm vi cá nhân và lớp | P0 | BE | S | BE-001, BE-002 | E6, §10, AC-47 | ✅ |
| `WBS-EDU-BE-034` | Tên hiển thị của người dùng | P0 | BE | S | — | E36, E29, §5.3 (class_roster) | ✅ |
| `WBS-EDU-DATA-001` | Lớp đọc/ghi lớp học qua RPC phía client | P0 | Fullstack | S | BE-002, BE-003 | E10, E15, §9 (màn quản lý đọc qua RPC) | ✅ |
| `WBS-EDU-UI-001` | Mục điều hướng và khung khu "Dạy học" trong site học | P0 | UI | M | BE-004 | E6, E15, §10 | ✅ |
| `WBS-EDU-UI-002` | Danh sách lớp đang dạy, tạo, sửa, lưu trữ lớp | P0 | UI | M | DATA-001, UI-001 | E15, AC-39, AC-46 | ✅ |
| `WBS-EDU-UI-003` | Trang lớp: mã lớp, danh sách học viên, bớt học viên | P0 | UI | M | UI-002, BE-034 | E10, E12, AC-39 | ✅ |
| `WBS-EDU-UI-004` | Học viên: vào lớp bằng mã và "Lớp của tôi" | P0 | UI | M | DATA-001, BE-034 | E10, E12, E29 | ✅ |
| `WBS-EDU-UI-022` | Trang Người dùng của admin: cấp và thu hồi vai trò teacher | P0 | UI | S | BE-001 | E15, E30 | ✅ |
| `WBS-EDU-QA-001` | Kiểm chứng 11.1: e2e, a11y, test DB, affected.json | P0 | Fullstack | S | UI-002, UI-003, UI-004, UI-022, BE-003 | AC-39, AC-46, AC-47, AC-49 | ✅ |

### 11.2 Giao đề có sẵn cho lớp

Giáo viên giao đề hệ thống đã xuất bản cho cả lớp; học viên thấy và làm bài được giao; server kiểm lượt; giáo viên xem kết quả. Không cần đề riêng nên không chờ cổng bảo mật.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-005` | Bài giao cho cả lớp (đề hệ thống) và quyền nhận bài theo kỳ thành viên | P0 | BE | M | BE-003 | E23, E25 (một phần), §5.5, §6.2, AC-31 | ✅ |
| `WBS-EDU-BE-006` | Gắn lượt làm với bài giao và kiểm lượt khi nhận (§6.4) | P0 | BE | M | BE-005, BE-009 | E23, E27, §6.4, AC-07, AC-08, AC-32, AC-36 | ✅ |
| `WBS-EDU-BE-007` | Đăng ký lượt lúc có mạng, xác minh giờ bắt đầu, lượt chờ xác minh | P0 | BE | M | BE-006 | E31, E32, §6.4.1, AC-10, AC-11, AC-20, AC-21, AC-30 | ✅ |
| `WBS-EDU-BE-008` | Kết quả bài giao cho giáo viên | P0 | BE | M | BE-006 | E7, E12, E22, E23, AC-02 (phần lớp cá nhân), AC-09 | ✅ |
| `WBS-EDU-BE-009` | Quyền nhận bài theo kỳ thành viên và danh sách bài được giao | P0 | BE | M | BE-005 | E22, E12, §6.3, AC-04, AC-34 | ✅ |
| `WBS-EDU-DATA-003` | Lớp đọc/ghi bài giao qua RPC phía client | P0 | Fullstack | S | BE-005, BE-008, BE-009, DATA-001 | E22, E23, E32 | ✅ |
| `WBS-EDU-DATA-002` | Kho bài thi trên máy: lượt làm của bài giao | P0 | Fullstack | M | BE-006, BE-007 | E5, E27, E31, §6.4.1 | ✅ |
| `WBS-EDU-UI-005` | Giao đề cho lớp và danh sách bài giao (giáo viên) | P0 | UI | M | DATA-003, UI-003 | E22, E23, AC-31 | ✅ |
| `WBS-EDU-UI-006` | Học viên: bài được giao và làm bài | P0 | UI | M | DATA-003, DATA-002, UI-004 | E23, E27, E31, E32 | ✅ |
| `WBS-EDU-UI-007` | Giáo viên: kết quả bài giao và duyệt lượt chờ | P0 | UI | M | DATA-003, BE-007, UI-005 | E7, E12, E23, E32, AC-09 | ✅ |
| `WBS-EDU-QA-002` | Kiểm chứng 11.2: luồng giao → làm → xem kết quả | P0 | Fullstack | M | UI-005, UI-006, UI-007 | AC-04, AC-07, AC-08, AC-09, AC-30, AC-32, AC-36 | ✅ |

### 11.3 Giáo viên soạn đề riêng (bản nháp và thi thử)

Đề, nhóm câu hỏi, media thuộc không gian cá nhân; soạn và thi thử bằng màn soạn đề có sẵn. Chưa xuất bản: bản thử không đồng bộ xuống máy ai.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-010` | Chủ sở hữu trên đề, nhóm câu hỏi, media; mã đề theo chủ; nguồn mặc định | P0 | BE | M | BE-001 | E18, E19, §5.3, AC-48 | ✅ |
| `WBS-EDU-BE-011` | Ngân hàng câu hỏi cá nhân: RPC theo không gian | P1 | BE | M | BE-010 | E21, E30, §7, QB-01, QB-04, AC-19 | ✅ |
| `WBS-EDU-BE-012` | Đề cá nhân: soạn nháp, xem trước, thi thử, xoá/lưu trữ | P1 | BE | M | BE-011 | E9, E13 (chưa mở), E21, E30, §7, QB-01, AC-19 | ✅ |
| `WBS-EDU-BE-013` | Media riêng: chủ sở hữu và quyền trong Edge Function media | P1 | BE | M | BE-010 | E30, E35, AC-35 | ✅ |
| `WBS-EDU-BE-014` | Hạn mức dung lượng media theo không gian | P1 | BE | S | BE-013 | E35, §5.3, AC-24 | ✅ |
| `WBS-EDU-UI-008` | Cho màn soạn đề và ngân hàng câu hỏi của admin nhận đường dẫn từ ngoài | P1 | UI | M | — | §10 (dùng lại màn soạn đề) | ✅ |
| `WBS-EDU-UI-009` | Giáo viên: "Đề của tôi" và soạn đề cá nhân | P1 | UI | M | UI-008, BE-012, UI-001 | E13 (chưa mở), E21, E30 | ✅ |
| `WBS-EDU-UI-010` | Giáo viên: ngân hàng câu hỏi cá nhân | P1 | UI | M | UI-008, BE-011, UI-001 | E21, QB-01, QB-04 | ✅ |
| `WBS-EDU-UI-011` | Giáo viên: media trong soạn câu hỏi | P1 | UI | S | BE-013, UI-010 | E35 | ✅ |
| `WBS-EDU-QA-003` | Kiểm chứng 11.3: soạn và thi thử đề cá nhân | P1 | Fullstack | S | UI-009, UI-010, UI-011, BE-014 | AC-19, AC-35, AC-48, AC-46 (phần soạn) | ✅ |

### 11.4 Cổng bảo mật và xuất bản đề riêng

Quyền tải theo phiên bản, lọc đồng bộ trên production, căn cứ quyền của lượt làm; sau đó mới mở xuất bản và giao đề riêng (cờ `feature.private_exam_publish`).

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-015` | Bảng quyền tải phiên bản (manager, attempt) và căn cứ quyền của lượt | P0 | BE | L | BE-010, SYN-001, BE-006 | E27, §5.7, §6.2, §6.4.2, AC-07, AC-50 | ⬜ |
| `WBS-EDU-SYN-002` | Lọc exam_catalogue và exam_content theo quyền tải phiên bản | P0 | Infrastructure | M | BE-015 | §9, AC-18, AC-28 | ⬜ |
| `WBS-EDU-BE-033` | RPC thi phía server kiểm quyền theo phiên bản | P0 | BE | M | BE-015 | §6.2, §9, AC-18, AC-28, AC-50 | ⬜ |
| `WBS-EDU-COM-001` | Đọc cờ tính năng công khai ở client | P1 | Infrastructure | S | — | E6 (ẩn hiện theo server) | ✅ |
| `WBS-EDU-BE-016` | Xuất bản, ngừng xuất bản đề cá nhân sau cờ | P1 | BE | M | QA-004, BE-012 | E13, §7, AC-12 | ⬜ |
| `WBS-EDU-BE-017` | Giao đề cá nhân: nguồn quyền assignment và căn cứ lượt điều 3 | P1 | BE | M | BE-016, BE-005 | E25, E27, §5.7, §6.4.2, AC-03, AC-28, AC-40 | ⬜ |
| `WBS-EDU-BE-018` | Học viên tải media của đề riêng theo quyền tải phiên bản | P1 | BE | S | BE-015, BE-013 | E35, §6.2, AC-24, AC-43, AC-44 | ⬜ |
| `WBS-EDU-UI-012` | Nút xuất bản đề cá nhân và giao đề cá nhân | P1 | UI | S | BE-016, BE-017, COM-001, UI-009, UI-005 | E13, E25 | ⬜ |
| `WBS-EDU-QA-004` | Cổng bảo mật: kiểm chứng trước khi có đường xuất bản đề riêng | P0 | Fullstack | M | SYN-002, BE-033 | AC-07, AC-18, AC-28, AC-50 | ⬜ |
| `WBS-EDU-QA-007` | Kiểm chứng 11.4: xuất bản, giao và làm đề riêng; checklist bật cờ | P1 | Fullstack | M | BE-017, BE-018, UI-012 | AC-03, AC-12, AC-24, AC-40, AC-43, AC-44 | ⬜ |

### 11.5 Trung tâm và phân quyền nâng cao

Trung tâm, hiệu trưởng, quyền kho đề và tạo lớp, lớp và đề của trung tâm, đình chỉ, sao chép khi rời, admin xem có audit.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-019` | Trung tâm, thành viên trung tâm, luôn có hiệu trưởng | P2 | BE | M | BE-001 | E11, ORG-01, ORG-03, AC-13, AC-45 | ✅ |
| `WBS-EDU-BE-020` | Lớp của trung tâm, quyền tạo lớp, giáo viên chỉ thấy lớp mình dạy, rời trung tâm | P2 | BE | M | BE-019, BE-003 | E2, E3, E4, E15, E16, EDU-ROLE-05, ORG-02, AC-01, AC-02, AC-16 | ✅ |
| `WBS-EDU-BE-021` | Đề của trung tâm và bốn quyền kho đề | P2 | BE | M | BE-020, BE-015 | E8, E9, E35, §6.2, §7 | ⬜ |
| `WBS-EDU-BE-032` | Nhóm câu hỏi và media của trung tâm | P2 | BE | M | BE-021 | E8, E9, E35, QB-01, QB-02 | ⬜ |
| `WBS-EDU-BE-022` | Đình chỉ trung tâm và đình chỉ giảng dạy | P2 | BE | M | BE-021 | E24, E38, §5.7, AC-15, AC-27, AC-29, AC-43 | ⬜ |
| `WBS-EDU-BE-023` | Quyền sao chép 30 ngày khi rời trung tâm | P3 | BE | M | BE-021 | E2, E26, QB-05, AC-16 | ⬜ |
| `WBS-EDU-BE-024` | Admin xem dữ liệu trung tâm có audit mỗi lần | P2 | BE | S | BE-020 | E17, EDU-ROLE-04 | ✅ |
| `WBS-EDU-DATA-004` | Lớp đọc/ghi trung tâm qua RPC phía client | P2 | Fullstack | S | BE-019, BE-020 | E3, E8, E15, E38 | ⬜ |
| `WBS-EDU-UI-013` | Site quản trị: tạo trung tâm, giao hiệu trưởng, xem trung tâm | P2 | UI | M | BE-019, BE-024 | E11, E17, E24 | ✅ |
| `WBS-EDU-UI-014` | Hiệu trưởng: giáo viên, quyền kho đề và tạo lớp, đình chỉ | P2 | UI | M | BE-022, UI-015, DATA-004 | E8, E15, E38 | ⬜ |
| `WBS-EDU-UI-015` | Bộ chọn phạm vi và lớp, kho đề của trung tâm | P2 | UI | M | DATA-004, BE-021, BE-032, UI-002, UI-009 | E3, E6, E16, §10, AC-47 | ⬜ |
| `WBS-EDU-UI-016` | Sao chép đề khi rời trung tâm | P3 | UI | S | BE-023, UI-015 | E26 | ⬜ |
| `WBS-EDU-QA-005` | Kiểm chứng 11.5: trung tâm đa người dùng | P2 | Fullstack | M | UI-013, UI-014, UI-015 | AC-01, AC-02, AC-13, AC-15, AC-27, AC-29, AC-45, AC-47, AC-49 | ⬜ |

### 11.6 Chia sẻ, lời mời và hoàn thiện

Chia sẻ đề, link mời và mời e-mail, danh sách bạn cùng lớp, giao riêng một số học viên, dùng ngân hàng câu hỏi hệ thống, copy-on-write, đồng bộ dữ liệu lớp offline.

| ID | Task | Priority | Layer | Size | Phụ thuộc | Tham chiếu | Trạng thái |
|---|---|---|---|---|---|---|---|
| `WBS-EDU-BE-025` | Chia sẻ đề cho người và qua link | P2 | BE | M | BE-017 | E7, E25, §5.6, AC-03, AC-05, AC-06, AC-17, AC-37, AC-38 | ⬜ |
| `WBS-EDU-BE-026` | Link mời vào lớp | P2 | BE | S | BE-003 | E10, §5.4, AC-42 | ✅ |
| `WBS-EDU-BE-027` | Mời bằng e-mail qua Edge Function và hạn mức | P3 | BE | M | BE-026 | E14, E20, E37, AC-14, AC-26 | ⬜ |
| `WBS-EDU-BE-028` | Giao riêng một số học viên (kỳ đích) | P3 | BE | S | BE-005 | E22, §5.5, AC-41 | ✅ |
| `WBS-EDU-BE-029` | Danh sách bạn cùng lớp theo cài đặt lớp | P3 | BE | S | BE-003 | E36, AC-25 | ✅ |
| `WBS-EDU-BE-030` | Dùng ngân hàng câu hỏi hệ thống: cờ cho phép và sao chép | P2 | BE | M | BE-011 | E33, QB-02, AC-22 | ✅ |
| `WBS-EDU-BE-031` | Copy-on-write khi sửa nhóm trong ngữ cảnh đề | P2 | BE | M | BE-025, BE-012 | E34, QB-03, QB-04, AC-23, AC-33 | ⬜ |
| `WBS-EDU-DATA-005` | Lớp đọc/ghi chia sẻ và lời mời qua RPC phía client | P2 | Fullstack | S | BE-025, BE-026 | E10, E14, E25 | 🔶 |
| `WBS-EDU-SYN-003` | Đồng bộ dữ liệu lớp xuống máy (class_data) | P2 | Infrastructure | M | SYN-002, BE-009 | E27, §9, OFFLINE_SYNC D1 | ⬜ |
| `WBS-EDU-UI-017` | Chia sẻ đề và nhận link chia sẻ | P2 | UI | M | DATA-005, UI-009 | E7, E25, AC-17, AC-37 | ⬜ |
| `WBS-EDU-UI-018` | Link mời và mời e-mail, hộp lời mời | P2 | UI | M | DATA-005, UI-003 | E10, E14 | 🔶 |
| `WBS-EDU-UI-019` | Công tắc danh sách lớp và màn bạn cùng lớp | P3 | UI | S | BE-029, UI-003, UI-004 | E36 | ✅ |
| `WBS-EDU-UI-020` | Duyệt và sao chép câu hỏi hệ thống trong soạn đề | P2 | UI | M | BE-030, UI-010 | E33 | ✅ |
| `WBS-EDU-UI-021` | Chọn học viên đích khi giao bài | P3 | UI | S | BE-028, UI-005 | E22 | ✅ |
| `WBS-EDU-QA-006` | Kiểm chứng 11.6: chia sẻ, lời mời, hoàn thiện | P2 | Fullstack | M | UI-017, UI-018, UI-020, BE-031, SYN-003 | AC-05, AC-06, AC-14, AC-17, AC-22, AC-23, AC-25, AC-26, AC-33, AC-37, AC-38, AC-41, AC-42, AC-44, AC-48 | ⬜ |

## Truy vết quyết định và tiêu chí chấp nhận

Mỗi quyết định E1–E38 và tiêu chí AC-01..AC-50 của `edu-platform.md` có ít nhất một task (trừ E28). Một task có thể phủ nhiều AC; không có task riêng cho từng AC.

| Quyết định | Task |
|---|---|
| E1 | BE-002 |
| E2 | BE-020, BE-023 |
| E3 | BE-020, DATA-004, UI-015 |
| E4 | BE-020 |
| E5 | DATA-002 |
| E6 | BE-004, UI-001, COM-001, UI-015 |
| E7 | BE-008, UI-007, BE-025, UI-017 |
| E8 | BE-021, BE-032, DATA-004, UI-014 |
| E9 | BE-012, BE-021, BE-032 |
| E10 | BE-003, DATA-001, UI-003, UI-004, BE-026, DATA-005, UI-018 |
| E11 | BE-019, UI-013 |
| E12 | BE-003, UI-003, UI-004, BE-008, BE-009, UI-007 |
| E13 | BE-012, UI-009, BE-016, UI-012 |
| E14 | BE-027, DATA-005, UI-018 |
| E15 | BE-001, BE-002, DATA-001, UI-001, UI-002, UI-022, BE-020, DATA-004, UI-014 |
| E16 | BE-002, BE-020, UI-015 |
| E17 | BE-024, UI-013 |
| E18 | BE-010 |
| E19 | BE-010 |
| E20 | BE-027 |
| E21 | BE-001, BE-011, BE-012, UI-009, UI-010 |
| E22 | BE-008, BE-009, DATA-003, UI-005, BE-028, UI-021 |
| E23 | BE-005, BE-006, BE-008, DATA-003, UI-005, UI-006, UI-007 |
| E24 | BE-022, UI-013 |
| E25 | BE-005, BE-017, UI-012, BE-025, DATA-005, UI-017 |
| E26 | BE-023, UI-016 |
| E27 | SYN-001, BE-006, DATA-002, UI-006, BE-015, BE-017, SYN-003 |
| E28 | Không có task: điểm mở rộng, chưa có hành vi để làm (EDU_PLATFORM §12) |
| E29 | BE-003, BE-034, UI-004 |
| E30 | BE-001, UI-022, BE-011, BE-012, BE-013, UI-009 |
| E31 | BE-007, DATA-002, UI-006 |
| E32 | BE-007, DATA-003, UI-006, UI-007 |
| E33 | BE-030, UI-020 |
| E34 | BE-031 |
| E35 | BE-013, BE-014, UI-011, BE-018, BE-021, BE-032 |
| E36 | BE-034, BE-029, UI-019 |
| E37 | BE-027 |
| E38 | BE-022, DATA-004, UI-014 |

| AC | Task |
|---|---|
| AC-01 | BE-020, QA-005 |
| AC-02 | BE-008, BE-020, QA-005 |
| AC-03 | BE-017, QA-007, BE-025 |
| AC-04 | BE-009, QA-002 |
| AC-05 | BE-021, BE-025, QA-006 |
| AC-06 | BE-025, QA-006 |
| AC-07 | BE-006, QA-002, BE-015, QA-004 |
| AC-08 | BE-006, QA-002 |
| AC-09 | BE-008, UI-007, QA-002 |
| AC-10 | BE-007 |
| AC-11 | BE-007 |
| AC-12 | BE-016, QA-007 |
| AC-13 | BE-019, QA-005 |
| AC-14 | BE-027, QA-006 |
| AC-15 | BE-022, QA-005 |
| AC-16 | BE-020, BE-023 |
| AC-17 | BE-025, UI-017, QA-006 |
| AC-18 | SYN-001, SYN-002, BE-033, QA-004 |
| AC-19 | BE-011, BE-012, QA-003 |
| AC-20 | BE-007 |
| AC-21 | BE-007 |
| AC-22 | BE-030, QA-006 |
| AC-23 | BE-031, QA-006 |
| AC-24 | BE-014, BE-018, QA-007 |
| AC-25 | BE-029, QA-006 |
| AC-26 | BE-027, QA-006 |
| AC-27 | BE-022, QA-005 |
| AC-28 | SYN-001, SYN-002, BE-033, BE-017, QA-004 |
| AC-29 | BE-022, QA-005 |
| AC-30 | BE-007, QA-002 |
| AC-31 | BE-005, UI-005 |
| AC-32 | BE-006, QA-002 |
| AC-33 | BE-031, QA-006 |
| AC-34 | BE-009 |
| AC-35 | BE-013, QA-003 |
| AC-36 | BE-006, QA-002 |
| AC-37 | BE-025, UI-017, QA-006 |
| AC-38 | BE-025, QA-006 |
| AC-39 | BE-002, UI-002, UI-003, QA-001 |
| AC-40 | SYN-001, BE-017, QA-007 |
| AC-41 | BE-028, QA-006 |
| AC-42 | BE-026, QA-006 |
| AC-43 | BE-017, BE-018, QA-007, BE-022 |
| AC-44 | BE-018, QA-007, QA-006 |
| AC-45 | BE-019, QA-005 |
| AC-46 | BE-002, UI-002, QA-001, QA-003 |
| AC-47 | BE-004, QA-001, UI-015, QA-005 |
| AC-48 | BE-010, QA-003, QA-006 |
| AC-49 | BE-003, QA-001, QA-005 |
| AC-50 | BE-015, BE-033, QA-004 |

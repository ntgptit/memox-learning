# Sổ đăng ký màn hình

Danh mục mọi site, đối tượng nghiệp vụ, màn hình, state và hành động của app. **YAML ở thư mục này là nguồn duy nhất**; [`../_generated/screen-registry.md`](../_generated/screen-registry.md) là bản đọc sinh ra từ YAML, không sửa tay. Luật đăng ký: `AGENTS.md` mục "Sổ đăng ký màn hình".

| File | Chứa | ID |
|---|---|---|
| `sites.yaml` | Site (học, quản trị, công khai…) | `SITE-<TÊN>` |
| `objects.yaml` | Đối tượng nghiệp vụ: `module`, `sites[].roles`, `sites[].operations` (đọc từ code, không mặc định CRUD), `permissions`, `lifecycle`; chưa có màn thì `no_screen_reason` | `OBJ-<TÊN>` |
| `screens.yaml` | Màn (`kind`: route, layout, dialog, sheet, popover, toast, tab, view, wizard): `site`, `object`, `route` (nhiều địa chỉ ngăn bằng ` \| `), `route_files`, `impl` (file vẽ và điều khiển màn), `parent`, `roles`, `layouts`, `tests`, `lifecycle`; state không áp dụng ghi `state_na` kèm lý do, màn không có hành động ghi `actions_na` | `SCR-<chữ site>-<TÊN>` |
| `screen-states.yaml` | State của màn: `screen`, `category` (data, interaction, access, connectivity, domain), `state`, `trigger`, `expected`, `verify` | `ST-<màn>-<TÊN>` |
| `actions.yaml` | Hành động: `screen`, `priority` (primary, secondary), `kind`, `expected`; màn không có hành động ghi `actions_na` | `ACT-<màn>-<TÊN>` |
| `exclusions.yaml` | Code hay yêu cầu có chủ đích không phải một màn riêng, kèm lý do | — |

- `lifecycle`: `EXISTING` (đang có), `PLANNED` (đăng ký trước khi làm), `DEPRECATED` (đã bỏ, giữ trong sổ kèm `reason`). ID ổn định: không đánh số lại, không dùng lại, không xoá mục.
- `status` chỉ dùng để **đóng** một mục: `N/A` (không áp dụng) hoặc `OUT_OF_SCOPE` (ngoài phạm vi), luôn kèm `reason`. Mục đang mở thì không ghi `status`. Sổ không ghi tiến độ làm việc; tiến độ của một đợt việc nằm ở `targets` của file task.
- `impl` là danh sách file vẽ và điều khiển màn (`screens/`, `ui/`, `hooks/`…). Máy kiểm dùng nó để biết file nào thuộc màn nào: mọi file màn (`features/*/screens/*.tsx`) và mọi file vẽ hộp thoại, sheet, popover, drawer phải nằm trong `impl` của một màn hoặc trong `exclusions.yaml` kèm lý do.

## Lệnh

Chạy từ gốc repo với `export PYTHONPATH=tools/ui-inventory`:

| Lệnh | Việc |
|---|---|
| `python3 -m ui_inventory registry` | Sinh lại `docs/_generated/screen-registry.md` |
| `python3 -m ui_inventory registry --check` | Bản sinh có khớp YAML không (phải "up to date") |
| `python3 -m ui_inventory validate` | Kiểm sổ: schema và ID, tham chiếu (site, object, parent, screen, đường dẫn `route_files`/`impl`/`tests`), độ phủ hai chiều với code (route, file màn, overlay, state theo 5 nhóm, hành động, đối tượng, feature của WBS, route nêu trong tài liệu nghiệp vụ) message trạng thái trong code phải có state tương ứng, và mỗi id message mà `expected` của state hay hành động nêu phải có trong `apps/web/src/l10n/messages` (được nêu gốc của cặp Title/Body như `deck.list.empty`, hay tiền tố như `exam.audio.*`; bỏ qua mục `PLANNED` và màn ngoài phạm vi). Tên có dấu chấm mà không phải message (preference, cài đặt hệ thống, loại thông báo) viết trong backtick: `` `speech.voices` ``. `pnpm gate` chạy lệnh này trên sổ thật (vùng `registry`, `scripts/gate.mjs`) khi diff đụng `apps/web/src`, sổ này, task WBS, `docs/product` hay `tools/ui-inventory` |
| `python3 -m ui_inventory list screens --site SITE-CLIENT` · `list states --screen <SCR-ID>` | Tra nhanh |
| `python3 -m ui_inventory stale` | Báo nghi vấn: route/state trong YAML mà code không còn. Chỉ báo; liệt kê cho chủ dự án xác nhận trước khi sửa YAML |
| `python3 -m ui_inventory task expand docs/tasks/<id>.yaml` · `task check` · `task list` | Task hàng loạt theo danh sách màn (`docs/tasks/_template.yaml`) |

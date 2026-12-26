# Tài liệu MemoX

Bản đồ thư mục `docs/` và quy ước đặt tên. Máy kiểm `scripts/check-structure.mjs` (trong `pnpm lint`) giữ các quy ước này (luật G1–G5).

## Bản đồ

| Thư mục | Chứa gì | Ví dụ |
|---|---|---|
| `product/` | Cái gì và tại sao: tầm nhìn, luật nghiệp vụ, đặc tả theo tính năng | `project-brief.md`, `business-rules.md`, `features/coins.md` |
| `process/` | Ảnh mẫu giao diện trong `ui-exemplars/`: thư mục của bốn loại màn (`start/`, `list/`, `focus/`, `operate/`; luật ở `DESIGN.md` gốc repo), trong đó `start/` chứa đích và số đo của khối nhận diện (bỏ mô-típ hoa theo ADR 0007, 24.N1 vẽ lại); gói concept site học `client/` (M23: `routes.md`, `screens/`, `shots/`, `tools/`). Ngoài `ui-exemplars/` còn bằng chứng theo đợt: rà soát `audit-2026-12-12/`, M24 (`m24-*`, `m24-lead-handover.md`), M26 (`m26/`), `logo-redesign/`; ảnh bằng chứng của một đợt ở `<đợt>/shots/` (mục "Ảnh" bên dưới) | `ui-exemplars/client/routes.md`, `audit-2026-12-12/README.md`, `m26/shots/26-05/README.md` |
| `architecture/` | Như thế nào: kiến trúc frontend, đồng bộ offline, cơ sở dữ liệu, quyết định đã chốt (ADR) | `frontend.md`, `offline-sync.md`, `database/`, `decisions/0006-shadcn-presentation-layer.md` |
| `screens/` | Sổ đăng ký màn hình (YAML nguồn): site, đối tượng nghiệp vụ, màn, state, hành động | `screens.yaml`, `README.md` |
| `plans/` | Khi nào: WBS và kế hoạch triển khai theo ngày | `wbs.md`, `admin-wbs.md` |
| `implementation/wbs/` | WBS YAML gắn với bản phân tích Lexilize (công cụ `tools/arp-web`) | `manifest.yaml`, `coverage-report.md` |
| `tasks/` | Task hàng loạt theo danh sách màn | `_template.yaml` |
| `runbooks/` | Vận hành: cài đặt, triển khai, hạ tầng | `cloudflare-setup.md`, `media-r2.md`, `powersync-setup.md` |
| `qa/` | Kiểm thử theo đặc tả (black-box): test plan, scenario, test case; công cụ `tools/qa-artifacts` | `master-test-plan.md`, `test-cases/deck/` |
| `defects/` | Sổ lỗi: mỗi lỗi một file YAML (nguồn); skill `defect-log` | `2026-11-25-deck-button-flash-on-tab-switch.yaml` |
| `_generated/` | **Bản sinh bằng script, không sửa tay** (sửa nguồn rồi sinh lại) | `screen-registry.md`, `defect-catalogue.md`, `qa/` |
| `archive/` | Tài liệu, skill và công cụ hết hiệu lực, chỉ để tra lịch sử. Không phải nguồn của việc mới | — |
| `arp-explorer/`, `backend-migration/` | Dữ liệu cho công cụ và kịch bản di chuyển database | `lexilize-business.json`, `routine-mapping.csv` |

## Nguồn sự thật

| Chủ đề | Tài liệu |
|---|---|
| Sản phẩm | `product/project-brief.md` |
| Luật nghiệp vụ | `product/business-rules.md`, `product/features/` |
| Thiết kế, số hóa & vận hành Ebook | `product/features/ebooks/README.md` (`book-design-guide.md`, `digitization-rules.md`, `lessons-learned.md`), [ADR-0011](architecture/decisions/0011-ebook-core-factory-and-strategy.md), CLI `tools/ebook-pipeline/README.md` và skill `ebook-production` |
| Giao diện | `DESIGN.md` (gốc repo) + skill `ui`; luật viết code shadcn ở `architecture/shadcn-rules.md`; chụp và đo màn ở `runbooks/verify-screen.md` |
| Danh mục màn, state, hành động | `screens/*.yaml` → `_generated/screen-registry.md` |
| Kiểm thử theo đặc tả | `qa/` → `_generated/qa/` |
| Lỗi đã gặp và cách phòng ngừa | `defects/*.yaml` → `_generated/defect-catalogue.md` |
| Kiến trúc frontend | `architecture/frontend.md` |
| Schema database | `supabase/migrations/` (bảng) và `supabase/schemas/` (routine); `architecture/database/schema-baseline-22-tables.sql` chỉ là ảnh chụp đầu dự án |
| Kế hoạch | `plans/wbs.md` + `implementation/wbs/` |

## Quy ước đặt tên

1. **`lower-kebab-case.md`**, chỉ gồm `a–z 0–9 -`; tên tiếng Anh, nội dung tiếng Việt.
2. **Tên theo chủ đề, không theo trạng thái.** Không `round2`, `final`, `new`, `old`, `tmp`, `notes`, `draft`. Phiên bản do git và ADR lo; hết hiệu lực thì chuyển vào `archive/`.
3. **Thư mục đã nói loại tài liệu thì tên file không lặp lại** (`runbooks/cloudflare-setup.md`, không phải `...-runbook.md`).
4. **Gốc `docs/` chỉ có `README.md`.**
5. **Tiền tố có chủ đích:** ADR là `NNNN-chu-de.md` (không dùng lại số); kế hoạch và nhật ký theo ngày là `YYYY-MM-DD-chu-de.md`; bản sinh nằm trong `_generated/` và có banner "Do not edit by hand".
6. **Ngoại lệ:** `README.md`, `AGENTS.md`, `CLAUDE.md`, `SKILL.md`.

## Ảnh

Theo QĐ-7 của [`plans/2026-12-12-remediation-roadmap.md`](plans/2026-12-12-remediation-roadmap.md) (luật G5 giữ):

1. Ảnh raster (`png`, `jpg`, `webp`, `gif`…) dưới `docs/` chỉ nằm ở hai chỗ: ảnh mẫu đã duyệt `process/ui-exemplars/`, và ảnh bằng chứng `process/<đợt>/shots/` (có thể chia thư mục con, ví dụ `m26/shots/26-05/`). SVG là bản vẽ, không thuộc luật này.
2. Ảnh trong `shots/` cần một `README.md` ở thư mục của ảnh hoặc ở trên nó, tới `process/<đợt>/`, ghi **commit** được chụp và **ngày** chụp (máy kiểm đòi một mã commit hex và một ngày `YYYY-MM-DD`; README ghi đúng ảnh nào ứng với commit nào thì người soát kiểm). Nên ghi cả lệnh chụp.
3. Việc mà ảnh chứng minh đã gộp `main` thì gỡ ảnh, giữ README và log. Ảnh có sẵn trong repo là ảnh cũ, không phải bằng chứng: chụp mới bằng `verify:screen` (`runbooks/verify-screen.md`).
4. Ảnh ở chỗ khác có từ trước luật G5 nằm trong `scripts/structure-baseline.json` (chỉ được ngắn đi). Ảnh đã gỡ vẫn nằm trong lịch sử git.

## Ngoài `docs/`

- `apk/`: bản phân tích Lexilize, chỉ đọc để rút luật nghiệp vụ. Còn `reconstruction/` (công cụ `arp-web`, `qa-artifacts` đọc), `analysis-rerun/dac-ta-nghiep-vu/`, `analysis-rerun/supplementary/jadx-src/` (`code_root` của `qa/lexilize-parity/verification/`), `sha256.csv`, `package-info.txt` và các báo cáo nhỏ. File APK, `analysis-rerun/supplementary/jadx-full/`, `analysis-rerun/.archify/`, hai thư mục `bundled-databases/` và `arp-trial/` đã gỡ ở bước 26.14 của M26 (QĐ-6); bản đầy đủ ở nhánh **`backup/main-2026-12-12`** (tạo ở commit `main` ngay trước khi gộp bước đó) và trong lịch sử git.
- `.claude/skills/`: skill của agent. Skill do repo viết là mọi skill không có trong `skills-lock.json` (danh mục code smell, kỹ thuật refactor, design pattern nằm trong `refactoring-workflow/references/`); skill trong `skills-lock.json` cài từ nguồn ngoài, không sửa tay. Mô tả skill nạp vào mọi phiên: giữ ngắn (≤ ~250 ký tự: làm gì, khi nào), giới hạn và chi tiết để trong thân skill.
- `AGENTS.md`: lệnh và quy ước cho mọi agent. `CLAUDE.md`: phần riêng cho Claude Code.

# AGENTS.md

Hướng dẫn cho mọi agent làm việc trong repo MemoX: app học từ vựng và luyện thi (web + mobile qua Capacitor), offline-first.

**Nguồn sự thật:** [`docs/product/project-brief.md`](docs/product/project-brief.md) (sản phẩm), [`docs/product/business-rules.md`](docs/product/business-rules.md) và [`docs/product/features/`](docs/product/features/) (nghiệp vụ), [`supabase/migrations/`](supabase/migrations/) và [`supabase/schemas/`](supabase/schemas/README.md) (schema: bảng và routine), [`docs/plans/wbs.md`](docs/plans/wbs.md) (kế hoạch), [`DESIGN.md`](DESIGN.md) (giao diện). Code hiện tại được đọc và đối chiếu với các tài liệu này, không tin tuyệt đối.

## Công nghệ

pnpm workspace. App web `apps/web`: React 19, Vite, TanStack Router, giao diện dựng bằng **shadcn** (điều khiển trong `components/ui` của `apps/web/src`) và thẻ HTML gốc với **Tailwind theo token**; vật thể và khối dùng chung ở `shared/ui` (luật: `DESIGN.md`, mục "Dựng bằng gì"; [ADR-0006](docs/architecture/decisions/0006-shadcn-presentation-layer.md)), dữ liệu cục bộ PowerSync (SQLite) đồng bộ với Supabase PostgreSQL. Ở gốc: `supabase/` (migration, routine, test SQL, Edge Function), `powersync/` (sync config), `scripts/`, `tools/` (công cụ Python của sổ đăng ký, sổ lỗi, QA, WBS), `docs/`.

## Dùng thư viện trước (library-first)

Chủ dự án chốt 2026-12-18. Trước khi tự viết một phần hạ tầng không thuộc nghiệp vụ (ngày giờ và múi giờ, push, hàng đợi, retry, đồng bộ, mã hoá…), xét theo thứ tự:

1. Tiện ích và dependency repo đang có.
2. API chính thức của nền tảng, SDK và plugin chính chủ.
3. Thư viện được bảo trì tốt hoặc dịch vụ managed.

Chỉ tự viết khi các lựa chọn trên không đáp ứng yêu cầu thật hoặc kéo theo độ phức tạp không tương xứng; ghi lý do vào tài liệu thiết kế. Code tự viết dành cho luật nghiệp vụ riêng của sản phẩm (luật SRS, khi nào nhắc, đồng bộ theo tài khoản, luật offline và đổi tài khoản). Khi chọn dependency: kiểm tương thích (Vite, Capacitor, Deno nếu dùng ở Edge Function), license, cỡ bundle, bảo mật, chạy offline. Không thêm dependency lớn chỉ để thay vài dòng logic dễ kiểm chứng; không dùng hai cơ chế cho cùng một việc; không tạo abstraction cho nhu cầu chưa có; không tự chuyển sang dịch vụ mới (ví dụ OneSignal, Firebase Messaging) khi chưa đánh giá chi phí, giới hạn gói free, khoá nhà cung cấp và ảnh hưởng lên repo.

### Dependency và chi phí (chủ dự án chốt 2026-12-18)

Ưu tiên thư viện mã nguồn mở, miễn phí, cho phép dùng thương mại, license dễ dãi (MIT, Apache-2.0, BSD, ISC); ưu tiên SDK chính chủ và gói đang được bảo trì; dùng lại dependency đã có trước khi thêm mới.

Không đưa vào khi chưa có chủ dự án đồng ý rõ: thư viện trả phí hay plugin premium; dependency chỉ dùng thử; dịch vụ tính phí theo MAU, thiết bị, tin nhắn hay request; SaaS mà gói free không đủ cho tải production dự kiến; dependency cần license thương mại; mọi chi phí hạ tầng định kỳ mới. Gói free không phải thư viện miễn phí.

Trước khi thêm dependency, kiểm: license và quyền dùng thương mại, giá và giới hạn sử dụng, tình trạng bảo trì, tương thích runtime, cỡ bundle và bảo mật, khoá nhà cung cấp. Chỉ tự viết cho luật nghiệp vụ riêng của sản phẩm, hoặc khi không có giải pháp miễn phí phù hợp. Hạ tầng đã duyệt (Supabase, PowerSync) phải nằm trong ngân sách đã thống nhất.

Thông báo: dùng `@capacitor/local-notifications`, Firebase Cloud Messaging (qua plugin push hiện có), Web Push VAPID (`web-push`), Supabase Cron. Không dùng OneSignal, Pusher Beams, Airship, AWS SNS hay SaaS thông báo tính phí theo MAU.

## Lệnh

```bash
pnpm install
pnpm dev               # dev server của apps/web
pnpm build             # build mọi app (apps/web: tsc -b && vite build)
pnpm typecheck | lint  # lint gồm máy kiểm cấu trúc scripts/check-structure.mjs và luật giao diện scripts/check-ui.mjs
pnpm check             # typecheck + lint + toàn bộ unit test
pnpm gate              # cổng trước merge (scripts/gate.mjs): chia diff theo vùng (web, edge, db, scripts, tools) rồi chỉ chạy bước của vùng đó, in thời gian từng bước; `--list` xem kế hoạch, `--all` chạy mọi vùng và toàn bộ unit test (lần chạy đầy đủ, không cần `pnpm check` sau nó), `--base <ref>` đổi nhánh so sánh, `--jobs <n>` số bước chạy song song (mặc định số nhân − 1, tối đa 3; `--jobs 1` chạy lần lượt và in log trực tiếp), `--keep-going` không dừng ở bước lỗi đầu tiên, `--timings <file>` ghi thời gian ra JSON; không có base cục bộ thì tự `git fetch` nhánh gốc
pnpm test:db           # test phía server trên PostgreSQL thật (migration + supabase/tests/sql + kiểm khớp với app)
pnpm test:scripts      # test của scripts/
pnpm check:serve      # build e2e chế độ watch (dist-e2e) + preview cổng 4173 cho vòng sửa giao diện; verify:screen chờ bản build mới
pnpm test:sp          # test của bộ so màn với concept (docs/process/ui-exemplars/client/tools)
pnpm verify:screen --route <route>   # kiểm một màn: 360/1440 px × sáng/tối (1920 px chỉ kiểm tràn ngang), tràn ngang, axe, font (cần server preview đang chạy)
pnpm verify:site --route <route> --final yes   # mọi dòng của route trong danh sách sinh từ sổ đăng ký (mọi seed, mọi state); tự build và mở preview nếu check:serve chưa chạy
pnpm --filter @memox/web <script>   # một script riêng của apps/web
```

**E2E (Playwright) đang tắt** tới khi chủ dự án bật lại: không chạy `pnpm e2e`, `e2e:affected`, `e2e:visual`, không viết hay sửa spec e2e làm điều kiện xong việc; báo cáo ghi "e2e đang tắt". Script Playwright ngắn để chụp ảnh hay đo một màn vẫn được dùng. Bật lại: `gate` trong `package.json` gốc thay bước `web-build` trong `scripts/gate.mjs` bằng `node scripts/e2e-affected.mjs --gate`, xoá `if: ${{ false }}` của job `e2e` trong `.github/workflows/ci.yml`, xoá đoạn này. Cơ chế e2e: [`apps/web/e2e/AGENTS.md`](apps/web/e2e/AGENTS.md).

Biến môi trường của web ở `apps/web/.env.local`, **có commit** vì chỉ chứa giá trị public (URL Supabase, publishable key `sb_publishable_…`, URL PowerSync). Không bao giờ đặt secret (`service_role`, secret key, mật khẩu DB) vào file này hay biến `VITE_*` nào. Override riêng cho máy: `apps/web/.env.development.local` (bị ignore).

## Kiểm chứng

**Trong lúc sửa và trước mỗi commit** chỉ chạy bước nhanh: `pnpm --filter @memox/web run typecheck`, `run lint`, unit test cạnh file đã đổi (`pnpm --filter @memox/web exec vitest run <đường dẫn>`), `VITE_E2E=1 vite build` khi cần sinh route tree (build thường ghi route tree vào `.tanstack/`), script Playwright ngắn để chụp hay đo một màn.

**Một lần trước merge**, trên commit cuối của nhánh sau khi đã merge `main` mới nhất. Chọn bước theo diff so với `origin/main` (gate tự `git fetch origin main` trước khi so; `node scripts/unit-affected.mjs --list` in ra base đã chọn), ví dụ `git diff --name-only origin/main...HEAD`:

| Diff đụng | Chạy |
|---|---|
| Chỉ `docs/` (trừ `docs/screens/*.yaml`), `.claude/`, `CLAUDE.md`, `AGENTS.md` | `node scripts/check-structure.mjs` (luật G1–G5: tên tài liệu, chỗ đặt ảnh và README của `shots/`; dưới 1 giây; gate không có vùng cho diff chỉ `docs/`) và test của phần đã đổi (ví dụ test của tool trong `tools/`, `pnpm test:scripts`); không `pnpm gate` |
| `docs/screens/*.yaml` (sổ đăng ký, `route-samples.yaml`) | `pnpm gate` (vùng `tools:ui-inventory` có `routes --check`, vùng `registry` chạy `ui_inventory validate` trên sổ thật, và test verify-screen đối chiếu id mẫu với seed) |
| `apps/web/` (FE) | `pnpm gate` (vùng web: typecheck, lint, unit theo diff, build; bỏ build khi mọi file đổi là test hoặc nằm trong `domain/`, `data/`, `stores/`, `hooks/`; file trong `apps/web/src` kéo thêm vùng `registry`: `ui_inventory validate`, khoảng 4–5 s chạy song song) |
| `supabase/migrations`, SQL, `powersync/` (BE) | `pnpm gate` (vùng db: `test:db` và các test đối chiếu client/server, không typecheck hay build web) |
| `supabase/functions/` (BE, Edge Function) | `pnpm gate` (vùng edge: typecheck, lint, test của function) |
| `packages/ebook-templates/` | `pnpm gate` (vùng `ebook-templates` và web; bước `ebook-layout` đo luật dễ đọc trên mọi volume bằng Chromium thật, khoảng 10 giây) |
| `scripts/`, `tools/<tool>/` | `pnpm gate` (chỉ test của `scripts/` hay của tool đó) |
| Cấu hình chung (`package.json`, lockfile, `pnpm-workspace.yaml`) | `pnpm gate` (chạy typecheck, lint, build của web, edge, scripts; unit **không** chạy toàn bộ, chủ dự án chốt 2026-12-02: build bắt lỗi cấu hình, `pnpm check` chạy toàn bộ khi cần). `.github/` (workflow CI) không kéo theo bước nào |

Không chạy `pnpm gate`, `pnpm check`, `pnpm test:db` sau từng sửa, và không nối `pnpm check` sau `pnpm gate` (chạy lại typecheck, lint và toàn bộ unit lần nữa). Trên nhánh tích hợp sống lâu, diff so với `main` là gần như cả repo, nên gate thành chạy toàn bộ: so với commit bắt đầu, ví dụ sau khi gộp một nhánh con `pnpm gate --base HEAD^1` (chủ dự án 2026-12-11: kiểm chứng trong lúc phát triển phải dưới 1 phút); toàn bộ (`pnpm gate --all`, khoảng 1,5–2 phút trên 4 nhân) chạy một lần trước khi gộp nhánh tích hợp vào `main`. Gate hỏng thì sửa rồi chạy lại riêng phần hỏng, chỉ chạy lại cả gate khi phần sửa đụng code dùng chung. Báo cáo ghi diff thuộc loại nào, đã chạy gì với kết quả thật, bỏ bước nào và vì sao; phần chưa chạy ghi "chưa chạy", không ghi PASS. Unit test của gate chọn theo tên export (`scripts/symbol-impact.mjs`): export nào diff đổi, file nào import đúng tên đó, lần tới file test; chỗ không đọc được tên thì theo đồ thị import (`vitest related`). `node scripts/unit-affected.mjs --list` in export đã đổi và test được chọn. Test đọc file bằng `fs` phải nằm trong danh sách `ALWAYS` của script.

## Merge và CI

- CI trên GitHub: `ci.yml` chỉ chạy tay (`workflow_dispatch`). Điều kiện merge vẫn là bước kiểm trước merge ở trên chạy qua ở local.
- Lượt đêm `nightly.yml` (QĐ-9 của M26): 19:17 UTC (02:17 giờ Việt Nam) mỗi đêm và chạy tay được, chạy `pnpm gate --all` rồi `pnpm verify:site --loop yes` (bước đo chạy cả khi gate đỏ); lượt theo lịch bỏ qua, vẫn xanh, khi `main` không có commit mới trong 24 giờ. Đọc kết quả: `gh api "repos/ntgptit/memox-learning/actions/workflows/nightly.yml/runs?per_page=5"` (`conclusion`), log từng job qua `actions/jobs/<id>/logs`; lượt đỏ có artifact `verify-screen` (thư mục `.verify-screen/`, giữ 7 ngày). Phiên nào thấy lượt đêm đỏ thì ghi sổ lỗi và báo chủ dự án.
- Chỉ phiên Lead merge vào `main`, và chỉ khi chủ dự án đồng ý trong phiên hoặc một phiên Reviewer ĐẠT (chủ dự án 2026-12-10; cách làm: skill `agent-team`; riêng file luật theo dòng dưới); mọi phiên khác chỉ tạo PR rồi báo. Merge xong theo dõi bản deploy Cloudflare Workers (`memox-learning`, `https://memoxlearning.com`; Vercel đã tạm dừng từ 2026-12-26, xem [`docs/runbooks/cloudflare-setup.md`](docs/runbooks/cloudflare-setup.md)).
- **File luật chỉ chủ dự án duyệt** (chủ dự án 2026-12-26): merge vào `main` một thay đổi đụng `packages/ebook-templates/series-conformance.json`, `packages/ebook-templates/tests/series-conformance*`, `packages/ebook-templates/tests/architecture-guard*` (guard của các tầng và pattern, [ADR-0016](docs/architecture/decisions/0016-ebook-guard-one-lint-command-and-pattern-rules.md)) hoặc `scripts/check-structure.mjs` thì phải có chủ dự án đồng ý trong phiên; hai file giữ luật này, `.claude/hooks/rule-files-merge.py` và `.claude/settings.json` (nơi đăng ký hook), cũng được tính là file luật để hook không bị gỡ lặng lẽ; Reviewer ĐẠT không đủ, vì nhánh sửa file luật là nhánh tự sửa trọng tài của mình. Hook `PreToolUse` `.claude/hooks/rule-files-merge.py` buộc hộp xác nhận cho lệnh merge PR và lệnh push vào `main` khi diff đụng các file đó (không đọc được diff thì cũng hỏi); không gỡ hook, không đổi tên file hay tách lệnh để lách. Test: `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`.

## Giao diện

- Luật hình thức chỉ ở [`DESIGN.md`](DESIGN.md); cách làm ở skill `ui` ([`.claude/skills/ui/SKILL.md`](.claude/skills/ui/SKILL.md)). Điều khiển chỉ dùng component trong `components/ui` của `apps/web/src`.
- Các màn hiện tại không phải mẫu: đọc để lấy dữ liệu, state, hành động; không chép bố cục.
- Hành động mất dữ liệu (xoá, đặt lại) luôn hỏi xác nhận (`ConfirmDialog`). Sửa lỗi ở màn cũ chỉ sửa đúng lỗi.
- Việc giao diện đo mọi dòng của route đã đổi bằng `pnpm verify:site --route <r> --final yes`; cả site chỉ khi sửa `components/ui`, `shared/ui` hoặc token. Chụp và đo một màn (`verify:screen`, `verify:site`): [`docs/runbooks/verify-screen.md`](docs/runbooks/verify-screen.md). Kiểm ảnh raster: [`docs/runbooks/art-check.md`](docs/runbooks/art-check.md). So màn với ảnh đích (bóc thành phần, so cùng pixel): [`docs/runbooks/screen-compare.md`](docs/runbooks/screen-compare.md).
- Máy kiểm `scripts/check-ui.mjs` (trong `pnpm lint`); điều hướng và quy ước code của web: [`apps/web/src/AGENTS.md`](apps/web/src/AGENTS.md).

## Sổ đăng ký màn hình

[`docs/screens/*.yaml`](docs/screens/README.md) là nguồn duy nhất của danh mục site, đối tượng nghiệp vụ, màn, state và hành động; [`docs/_generated/screen-registry.md`](docs/_generated/screen-registry.md) là bản sinh, không sửa tay. Thêm hoặc đổi một đối tượng, màn, state hay hành động thì đăng ký **trước khi viết code**, trong cùng thay đổi (không áp dụng cho sửa chuỗi i18n hay sửa căn chỉnh không đổi state). ID ổn định, không dùng lại; màn bị bỏ ghi `lifecycle: DEPRECATED`, không xoá; `stale` chỉ báo nghi vấn, không tự sửa YAML theo nó. Lệnh, cách sửa mục, task hàng loạt (`docs/tasks/<id>.yaml`): skill [`screen-registry`](.claude/skills/screen-registry/SKILL.md).

## Sổ lỗi

Lỗi bắt được trong lúc làm việc được ghi để không mắc lại; skill `defect-log` mô tả đủ cách làm. YAML là nguồn (`docs/defects/<YYYY-MM-DD>-<slug>.yaml`, mỗi lỗi một file); [`docs/_generated/defect-catalogue.md`](docs/_generated/defect-catalogue.md) là bản sinh.

1. **Trước khi sửa code ở một khu vực:** `PYTHONPATH=tools/defect-log python3 -m defect_log consult <file hoặc thư mục>`, làm theo `prevention` của các mục hiện ra; báo cáo nêu ID đã áp dụng.
2. **Khi bắt được lỗi** (tự thấy, test/gate đỏ, review, người dùng báo): ghi một mục trong cùng thay đổi với bản sửa (`new <slug>`, điền, `check --generated`, `generate`). Mục `FIXED` có phân tích v2: `direct_cause`, `why_chain` (≥ 3 bậc, bậc cuối là gốc về quy trình), `pattern` (`python3 -m defect_log patterns`), `escape`, `regression`, `similar` (chạy công thức `siblings` của pattern trên toàn app). Ưu tiên guard hay test theo pattern hơn lời dặn.
3. **Lỗi người dùng báo luôn được ghi** (`found_by: user`), kèm nguyên văn lời họ và vì sao các kiểm tra bỏ lọt, kể cả khi kết luận `NOT_A_BUG`.
4. Hook Stop `.claude/hooks/defect-log-stop.py` chặn kết thúc lượt khi người dùng vừa báo lỗi mà chưa có mục, khi có commit `fix…` mà chưa có mục, hoặc mục mới chưa qua `check --generated`. Hook đoán nhầm thì thêm đúng một dòng vào tin nhắn cuối: `Sổ lỗi: không ghi — <lý do cụ thể>`.

## Kế hoạch

[`docs/plans/wbs.md`](docs/plans/wbs.md) (mốc, trạng thái WP) và WBS YAML ở [`docs/implementation/wbs/`](docs/implementation/wbs/README.md). Xong hoặc đẩy tiến một WP thì cập nhật cả hai; `VERIFIED_DONE` chỉ khi mọi tiêu chí chấp nhận có code và test trong repo, làm dở là `PARTIAL` kèm `notes`. Lệnh: skill `wbs-update`.

## Tìm kiếm code

Dùng `rg` (hoặc Grep/Glob của agent), không `grep -r`, `git grep`, `find | xargs grep`; liệt kê file bằng `rg --files <đường dẫn>`. `rg` bỏ qua `.gitignore` và `.rgignore` (lockfile, route tree sinh, file nhị phân); cần tìm trong đó thì thêm `--no-ignore-dot`. **Luôn truyền đường dẫn**: trong shell không có TTY, `rg <pattern>` không đường dẫn đọc stdin và treo. Giới hạn đường dẫn hẹp nhất có thể, dùng `-w` cho tên symbol.

## Quy ước

- **Tài liệu (`docs/`):** bản đồ thư mục và quy ước tên ở [`docs/README.md`](docs/README.md) (máy kiểm: luật G1–G5 của `scripts/check-structure.mjs`; G5: ảnh chỉ ở `docs/process/ui-exemplars/` hoặc `docs/process/<đợt>/shots/` có README ghi commit và ngày).
- **Cấu trúc:** phẳng theo đối tượng nghiệp vụ `apps/web/src/features/<feature>/{domain,data,hooks,ui,screens,stores}`; Client, Teacher và Admin dùng chung business module, không tách `features/client/` hay `features/admin/<subfeature>/`; site composition, routing, layout và access control ở `app/` và `routes/`; `ui/` và `screens/` phẳng, không có `components/`. `domain/` là TypeScript thuần (không React, `infrastructure/`, package DB/router); `stores/` (Zustand) chỉ giữ state tạm của giao diện; `ui/` chỉ vẽ; `screens/`, `hooks/`, `domain/`, `data/` không import component giao diện (`components/ui`, `shared/ui`). Bố cục, tên file, vị trí test, cỡ file (≤ 300 dòng logic), hướng tầng do `scripts/check-structure.mjs` kiểm trong `pnpm lint`; luật đầy đủ và cách co baseline: skill `folder-architecture`, [`docs/architecture/frontend.md`](docs/architecture/frontend.md), [ADR-0002](docs/architecture/decisions/0002-flat-business-features-and-layer-boundaries.md).
- **Ranh giới module:** không tạo vòng import; không import vào bên trong feature khác, chỉ qua `@/features/<x>` (`index.ts`, không export màn hình; thêm export khi feature khác cần); business module không import `features/admin`; `app/` và `routes/` import thẳng `screens/` để giữ chunk riêng cho từng route. `src/architecture-guard.test.ts` (trong `pnpm check`) fail khi số trong `src/architecture-baseline.json` tăng; sửa vi phạm xong thì cập nhật baseline theo hướng dẫn trong file test.
- **Quy ước code của `apps/web`** (Shared UI, chữ trên thẻ học, bảng tính, `date-fns`, chuỗi hiển thị qua `useT()`, route và route tree, test): [`apps/web/src/AGENTS.md`](apps/web/src/AGENTS.md).
- **Không comment trong `apps/web/src`** (chủ dự án 2026-12-11, [ADR 0010](docs/architecture/decisions/0010-no-comments-in-web-source.md)): mọi `.ts`, `.tsx`, `.css`, kể cả test và `components/ui`. Lý do, quyết định, mã sổ lỗi, "chờ chủ dự án" ghi ở sổ lỗi, `docs/` hoặc commit message, không ghi trong code. Chỉ giữ comment có chức năng (danh sách `KEEP` của `scripts/strip-comments.mjs`: `/// <reference`, `eslint-`/`oxlint-disable`, `@ts-expect-error`…, `@vitest-environment`, `@vite-ignore`, `#__PURE__`). `pnpm lint` chặn (SC49); xoá hàng loạt: `node scripts/strip-comments.mjs --write`.
- **Hook e2e (`src/app/providers/e2e-hooks.ts`, chỉ có trong bản build e2e với `VITE_E2E=1`):** không dùng trong code sản phẩm. Cách viết e2e có đăng nhập: [`apps/web/e2e/AGENTS.md`](apps/web/e2e/AGENTS.md).
- **Database (dùng chung với StudyBloom v1):** thư mục `supabase/` và `powersync/` có bố cục giống v1; project Supabase `zrzibcjffwozemjlmdcp` dùng chung. Mọi hàm/thủ tục có tên `fc_<miền>_<hành động>_<đối tượng>` hoặc `sp_…`, **không có alias tên cũ**: app chỉ gọi tên mới (`apps/web/src/infrastructure/supabase/rpc-names.ts`, kiểm bằng `rpc-names.test.ts` và `docs/backend-migration/routine-mapping.csv`; tên cũ → mới tra ở file CSV đó). Không sửa migration đã áp, chỉ thêm. Vị trí và tên file (routine, migration, test SQL): [`supabase/AGENTS.md`](supabase/AGENTS.md), skill `database-conventions`, `supabase-routine-conventions`. Đổi cấu trúc snapshot `study_sessions.state` phải sửa cả Zod và SQL (`pnpm test:db` kiểm khớp). Đổi bảng được đồng bộ phải sửa cùng lúc publication (migration), `powersync/sync-config.yaml` (chọn cột rõ ràng, không `SELECT *`) và `apps/web/src/infrastructure/powersync/schema.ts` (`schema-parity.test.ts` kiểm danh sách bảng và cột). Triển khai `sync-config.yaml` lên PowerSync là việc của chủ dự án, không phải của agent.
- **Log từ thiết bị:** `createLogger` ghi vào bảng cục bộ chỉ-chèn `client_logs`, tải lên qua RPC `fc_admin_submit_client_logs` (không đồng bộ xuống). Đừng để log chặn hàng đợi tải lên hay làm tăng số "thay đổi chờ"; không ghi log trong đường ghi log; không đưa token, mật khẩu, e-mail hay nội dung thẻ vào message. Thiết kế, giới hạn, truy vấn: [`docs/runbooks/client-logging.md`](docs/runbooks/client-logging.md).
- **Khu thi thử (`features/exams`, route `/exams*`, thử đề ở `/admin/exams/$examId/trials*`):** đọc [`apps/web/src/features/exams/AGENTS.md`](apps/web/src/features/exams/AGENTS.md) trước khi sửa (kể cả route admin và `e2e/exam-fixture.ts`). Luôn áp dụng: người học chấm trên máy, server không chấm lại; trong `writeTransaction` chỉ ghi qua `transaction`, đọc hết trước (đọc qua `database` bên trong transaction làm PowerSync web treo); đáp án, lời giải, lời thoại chỉ hiện khi câu đã khoá hoặc bài đã nộp; không viết số câu, thời lượng, điểm hay ngưỡng cấp vào code hoặc chuỗi i18n. Đặc tả: [`docs/product/features/topik-exam-client.md`](docs/product/features/topik-exam-client.md).
- **Khu Ebook (`packages/ebook-templates/`, `apps/web/src/features/ebooks/`, `tools/ebook-pipeline/`):** nguồn sự thật và toàn bộ quy trình nằm tại [`docs/product/features/ebooks/README.md`](docs/product/features/ebooks/README.md) (thiết kế & Core v2: [`book-design-guide.md`](docs/product/features/ebooks/book-design-guide.md) + [ADR-0011](docs/architecture/decisions/0011-ebook-core-factory-and-strategy.md); số hóa & checklist `C1–C10`: [`digitization-rules.md`](docs/product/features/ebooks/digitization-rules.md); 83+ bài học thực tế: [`lessons-learned.md`](docs/product/features/ebooks/lessons-learned.md); bộ CLI kiểm định/triển khai: [`tools/ebook-pipeline/README.md`](tools/ebook-pipeline/README.md); quy trình cho agent: skill [`ebook-production`](.claude/skills/ebook-production/SKILL.md)). Mỗi tập chỉ là bảng màu (`index.ts`, `manifest.ts`, `styles/palette.css`), **kể cả tập đầu tiên và duy nhất của một bộ** (chủ dự án 2026-12-26: không chờ tới tập thứ hai); mọi hình vẽ nằm ở `series/<bộ>/` ngay từ cuốn đầu; bên trong `series/<bộ>/`, mọi bộ theo một khung chung (`index.ts`, `schema.ts`, `kit.tsx`, `fonts.ts`, `model/`, `ui/`, `strategies/`, `blocks/`, `styles/`, `fonts/`), import một chiều, tập và `registry.ts` chỉ đi qua cửa `index.ts` và `schema.ts` của bộ ([ADR-0015](docs/architecture/decisions/0015-ebook-series-skeleton.md)); không tự thêm ngoại lệ hay tăng baseline trong `packages/ebook-templates/series-conformance.json` (guard so với cây mã của `main`: ngoại lệ chỉ có hiệu lực khi đã vào `main` bằng PR riêng do chủ dự án duyệt); bộ mới cũng đi đường đó: dòng `classPrefix` của bộ vào `main` trước, rồi mới có tập đầu tiên; file code và CSS của series và tập không quá 300 dòng, file đã dài hơn trên `main` không được dài thêm ([ADR-0014](docs/architecture/decisions/0014-ebook-series-conformance.md)). Luôn áp dụng **EB8** (tuyệt đối không commit PDF, trang quét, văn bản bản quyền, `books.json` thật hay `admin-test.env` vào git — mọi tài liệu sách thật đặt tại `EBOOK_WORKSPACE` ngoài git).
- **Hai site (học `_app`, quản trị `_admin`) trong một app:** quyền thật do RLS (`public.is_admin()`) quyết định, giao diện chỉ ẩn/hiện; `AdminLayout` kiểm `app_metadata.role = 'admin'` một lần cho mọi trang con. Thêm trang admin = route trong `routes/_admin/admin/` + mục menu trong `AdminLayout`. Chọn site ở `/` và chi tiết: [`docs/runbooks/admin-site.md`](docs/runbooks/admin-site.md).
- **Media (Cloudflare R2):** tệp ở R2, không ở Supabase Storage. Trình duyệt chỉ gọi Edge Function `media` và URL R2 ký sẵn; không bao giờ đặt khoá R2 hay service-role vào web. Giới hạn tệp và loại MIME admin đổi trên trang Danh mục → Quy tắc media (`media_type_rules`, qua RPC có audit); định dạng kiểm nội dung mới cần code `supabase/functions/media/core/sniff.ts` và migration; loại MIME chỉ nhận theo bảng định dạng → MIME (ràng buộc `media_type_rules_mime_matches_format` và `core/media-types.ts`, đổi cả hai cùng lúc). Test của R2 là giả; phần cần Cloudflare thật ghi BLOCKED ở [`docs/runbooks/media-r2.md`](docs/runbooks/media-r2.md), không đánh dấu PASS bằng mock. Cấu trúc và cách test function: [`supabase/AGENTS.md`](supabase/AGENTS.md).
- **SQL đóng gói sẵn:** không viết SQL trong TypeScript ở `features/` (guard đếm và chặn); mỗi câu là một file `features/*/data/sql/*.sql` nạp qua `statements.ts`. Cách viết, bind tham số, test đi kèm: [`apps/web/src/features/AGENTS.md`](apps/web/src/features/AGENTS.md).
- **Lexilize:** repo không chứa bản phân tích hay mã dịch ngược của app khác. Luật nghiệp vụ viết bằng lời của mình trong `docs/product/business-rules.md`; không sao chép code, chuỗi giao diện hay tài nguyên của Lexilize vào repo.
- **Dữ liệu:** Supabase PostgreSQL là nguồn chính; UI đọc/ghi qua PowerSync SQLite. `study_sessions` chỉ lưu snapshot để resume, không quyết định việc lên box SRS.

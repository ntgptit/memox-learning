@AGENTS.md

# Riêng cho Claude Code

`AGENTS.md` (nạp ở trên) là luật chung cho mọi agent. Phần này thêm cách Claude Code làm việc trong repo. Việc giao diện theo `DESIGN.md` và skill `ui` (shadcn, [ADR-0006](docs/architecture/decisions/0006-shadcn-presentation-layer.md)).

## Quy trình mỗi việc

Plugin Superpowers (`superpowers@superpowers-dev`, ghim tag `v7.0.2` trong `.claude/settings.json`) điều phối quy trình: làm gì, theo thứ tự nào. Skill của repo là kiến thức chuyên môn cắm vào từng bước. Không có vòng lập kế hoạch thứ hai.

Quy trình chạy tự động, không chờ được nhắc: hook `SessionStart` của plugin nạp `using-superpowers` mỗi khi phiên mở, và phiên tự gọi skill đúng tình huống ở bảng dưới. Phiên không thấy skill `superpowers:*` thì làm theo [`docs/runbooks/claude-code-cloud.md`](docs/runbooks/claude-code-cloud.md) và báo chủ dự án.

| Tình huống | Superpowers | Cắm vào bước |
|---|---|---|
| Thêm/đổi hành vi, tính năng, màn | `brainstorming` → (việc nhiều bước) `writing-plans` → `executing-plans` | UI: skill `ui`; DB: `database-conventions` + `supabase-postgres-best-practices` |
| Lỗi, test/gate đỏ, hành vi sai | `systematic-debugging` | Lỗi giao diện ở màn cũ: skill `ui`, mục "Sửa nhỏ" (chỉ sửa đúng lỗi). Ghi sổ lỗi cùng bản sửa (`defect-log`) |
| Viết logic mới hoặc sửa hành vi | `test-driven-development` | Vitest cạnh file, hoặc `supabase/tests/sql/` + `pnpm test:db`; không ép cho thay đổi thuần trình bày, chuỗi i18n, docs, cấu hình |
| Trước khi báo xong | `verification-before-completion` | `AGENTS.md` mục "Kiểm chứng" (bước đúng cỡ theo loại diff) |
| Nhận góp ý review/PR | `receiving-code-review` | Kiểm chứng từng góp ý với code trước khi sửa |
| Chỉ đọc/hỏi đáp, docs, script, cấu hình | Không bắt buộc | — |

Khi một skill Superpowers đòi điều trái luật của repo (mở subagent, ghi file vào `docs/superpowers/`, tạo worktree, merge hay mở PR, chạy toàn bộ test, hỏi–chờ từng câu), không tự chọn bên nào: hỏi chủ dự án bằng AskUserQuestion (skill đòi gì, luật nào vướng, các phương án). Trong lúc chờ, luật của repo vẫn hiệu lực. `.superpowers/` bị git ignore.

Bước Superpowers đòi subagent mà chủ dự án chưa xác nhận (mục "Subagent và agent team"): builder check của `brainstorming` thì tự soát theo `builder-check-prompt.md` của skill; `writing-plans` mặc định `executing-plans` (chỉ hỏi khi kế hoạch thật sự lớn); không dùng `subagent-driven-development`, `dispatching-parallel-agents` (làm tuần tự); `requesting-code-review` thì tự review theo checklist của skill và nêu rõ là tự review.

## Chọn skill

Chọn theo tác động thực tế lên code, không theo từ khoá; không chọn skill nào cũng là lựa chọn hợp lệ. Nạp skill trước phần việc tương ứng và chỉ đọc phần reference cần dùng. Bảng dưới chỉ ghi skill có luật riêng của repo; skill khác (`folder-architecture`, `defect-log`, `database-conventions`, `screen-registry`, `wbs-update`…) chọn theo mô tả của chính nó và theo `AGENTS.md`. Báo cáo nêu rule đã áp kèm bằng chứng (file:line, test, ảnh); chỉ nêu tên skill thì coi như chưa áp.

| Skill / nguồn | Dùng khi |
|---|---|
| `ui` (`.claude/skills/ui/SKILL.md`; luật ở `DESIGN.md`) | Mọi việc giao diện: dựng, sửa, redesign, review màn, component, theme, ảnh. Điều khiển chỉ dùng component trong `components/ui` của `apps/web/src`, xem component có sẵn trước khi dùng, không đoán prop; luật viết code ở [`docs/architecture/shadcn-rules.md`](docs/architecture/shadcn-rules.md). Vẽ minh hoạ SVG: `tactile-clay-svg` (chỉ cách vẽ) |
| `vercel-react-best-practices` | Viết, sửa, review component, hook, luồng nạp dữ liệu React (app là Vite SPA: bỏ phần RSC/server/`next/*`) |
| `modern-web-guidance` (không cài skill vì mô tả của nó đòi chạy cho mọi việc HTML/CSS; dùng CLI) | Chỉ khi phải dùng API nền tảng web mà shadcn không phủ (`Intl`, ngày giờ, sanitize HTML, hiệu năng tải). CLI ghim: `pnpm dlx modern-web-guidance@1.0.0 search "<từ khoá>" --skill-version 2026_11_09-5bcc021b < /dev/null` |
| `webapp-testing` | Kiểm hành vi và giao diện trên trình duyệt thật bằng Playwright Node có sẵn (skill `agent-browser` tắt trong `.claude/settings.json` vì CLI của nó không được cài) |
| Chrome DevTools MCP (`.mcp.json`, server `chrome-devtools`, ghim `chrome-devtools-mcp@1.16.0`) | Gỡ lỗi trên trình duyệt thật khi cần DevTools: console, network, trace hiệu năng, snapshot DOM, Lighthouse. Chạy headless, hồ sơ tạm (`--isolated`), tắt gửi thống kê và CrUX; máy có màn hình muốn thấy trình duyệt thì đặt `CHROME_DEVTOOLS_MCP_HEADLESS=false`. Đo màn và ảnh vẫn dùng `verify:screen` và Playwright |
| `react-router`, `router-plugin` (liên kết từ package sau `pnpm install`) | Route, search params, loader, code splitting của TanStack Router |
| `refactoring-workflow` (tham chiếu code smell → kỹ thuật → design pattern trong `references/`) | Refactor, dọn code, giảm trùng; không đổi hành vi, từng bước nhỏ, tách commit khỏi tính năng |
| Thiết kế module: `refactoring-workflow/references/design-patterns/`, `improve-codebase-architecture` + `codebase-design` | Nêu trade-off và phương án đơn giản đã loại |
| `agent-team` (chỉ gọi bằng `/agent-team`; agent đọc thẳng `.claude/skills/agent-team/SKILL.md`) | Chỉ khi chủ dự án yêu cầu lập team hay tạo phiên con |

Thứ tự ưu tiên khi mâu thuẫn: (1) bảo mật và ràng buộc thực thi; (2) yêu cầu cụ thể của chủ dự án; (3) luật và quyết định của repo (`AGENTS.md`, `DESIGN.md`, `docs/`); (4) hướng dẫn của skill. Mâu thuẫn thì nói rõ trong báo cáo.

Thêm skill ở project scope: `npx skills@1.7.6 add <owner/repo> --skill <name> --agent claude-code -y` (nguồn và hash ghi ở `skills-lock.json`), đọc SKILL.md và script đi kèm trước khi commit. Khôi phục: `npx skills@1.7.6 experimental_install`.

## Subagent và agent team

- **Tự làm việc được giao trong phiên của mình.** Không tự mở subagent (Agent tool, workflow, fork) để giao lại việc soạn code, test hay tài liệu; chỉ mở khi chủ dự án yêu cầu rõ trong phiên. Review "Is my code good?" cũng do chính phiên làm.
- **Mọi việc dùng subagent phải được chủ dự án xác nhận trước** (chủ dự án chốt 2026-12-02), kể cả khi skill Superpowers đề xuất. Hỏi bằng AskUserQuestion: skill nào, bước nào, subagent làm gì, vì sao không tự làm, phương án làm trong phiên. Mỗi lần mở là một lần hỏi; đồng ý một lần không áp cho lần sau. Máy cũng chặn: `permissions.ask` và hook `PreToolUse` `.claude/hooks/subagent-confirm.py` buộc hộp xác nhận cho `Agent`, `Task`, `Workflow`, cả khi phiên tự duyệt công cụ. Chủ dự án từ chối hoặc chưa trả lời thì làm trong phiên theo bảng ở mục "Quy trình mỗi việc".
- **Phiên con cloud của team** (chủ dự án chốt 2026-12-09): phiên Lead mà chủ dự án đã mở bằng `/agent-team` tự tạo phiên con (`create_session`), không hỏi từng lần; tối đa 3 phiên con chạy cùng lúc, kể cả phiên soát (Reviewer). Phiên con không tự tạo phiên. Luật này chỉ cho phiên cloud con; subagent trong phiên (`Agent`, `Task`, `Workflow`) vẫn hỏi như mục trên.
- **Agent team** (`.claude/settings.json`; vai trò ở `.claude/agents/*.md`): chỉ lập team khi chủ dự án yêu cầu, và đọc skill `agent-team` (`.claude/skills/agent-team/SKILL.md`) trước. Lead chỉ điều phối: điều tra nghiệp vụ và so sánh công nghệ giao `sa-ba`; Lead tự đọc diff, chạy kiểm chứng, gộp nhánh, không báo PASS cho phần chưa kiểm chứng. Phiên Lead của team cloud không xin `confirm_repository_trust`. Phiên QA/deploy chỉ kiểm theo checklist: không deploy, push, merge, đổi secret.

## Deploy Cloudflare (và luật cũ của Vercel — đã tạm dừng từ 2026-12-26)

Từ 2026-12-26, hosting production chuyển sang **Cloudflare Workers Static Assets** (`memox-learning`, `https://memoxlearning.com`, xem [`docs/runbooks/cloudflare-setup.md`](docs/runbooks/cloudflare-setup.md)); project Vercel đã được chủ dự án tạm dừng.

Luật cũ cho connector Vercel (giữ nguyên hook nếu bật lại): bản deploy preview (chủ dự án 2026-12-10) không hỏi. Vercel là connector của claude.ai, nên có ba lớp quyền. **Lớp quyết định hộp hỏi** là mức quyền của từng tool trong connector, đặt ở claude.ai/customize/connectors. Chỉ chủ dự án đổi được lớp này; agent và repo không đổi được. Khi lớp này hỏi, log phiên ghi `decision_reason_rule_source: "mcpServerPolicy"` (sổ lỗi `2026-12-10-preview-deploy-via-connector-still-asks`). Hai lớp trong repo: `permissions.allow` trong `.claude/settings.json` có `mcp__Vercel__create_deployment` và `mcp__Vercel__get_deployment` (sổ lỗi `2026-12-10-preview-deploy-still-asked-owner`); hook `PreToolUse` `.claude/hooks/vercel-preview-deploy.py` thu hẹp luật đó: chỉ cho deploy project của repo từ một nhánh GitHub khác `main`, không `target`, không môi trường riêng, không redeploy, không tải file, và **chặn** (`deny`) mọi dạng khác (production, `main`, redeploy, project khác). Dạng bị chặn thì hỏi chủ dự án trong chat; không gỡ hook hay luật để lách. Sau mỗi lần deploy, đọc `list_events` (kinds `control_request`) của phiên, tìm yêu cầu `can_use_tool` cho `create_deployment`. Có yêu cầu đó thì báo chủ dự án là app đã hỏi, không báo "không hỏi". Test: `python3 -m unittest discover -s .claude/hooks -p 'test_*.py'`.

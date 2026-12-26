---
name: agent-team
description: >-
  Lập và điều phối agent team hay phiên cloud con của MemoX: brief, nhánh, gộp kết quả, QA trước merge. Chỉ khi chủ dự án yêu cầu; gọi bằng /agent-team.
disable-model-invocation: true
---

# Agent teams

> Chuyển nguyên văn từ CLAUDE.md (mục "Agent teams", 2026-11-18). Luật luôn áp dụng vẫn nằm trong CLAUDE.md.

Repo bật tính năng **agent teams** của Claude Code (thử nghiệm; khác subagent: mỗi teammate là một phiên Claude Code riêng, nhắn tin trực tiếp cho nhau và dùng chung task list). Cấu hình ở mức repo, ai pull về cũng có:

- `.claude/settings.json`: `env.CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS = "1"` (bật tính năng); `model: claude-opus-5-6` và `effortLevel: medium` cho phiên chính, tức là Lead.
- `.claude/agents/*.md`: định nghĩa vai trò teammate (`model`, `effort`, `tools`, thân file là chỉ dẫn của vai trò). Agent teams không có file cấu hình team ở mức project (`~/.claude/teams/` do Claude Code tự sinh lúc chạy, không sửa tay); vai trò dùng lại được định nghĩa bằng file agent.

| Vai trò | Agent type | Model | Effort | Việc có thể giao Haiku |
|---|---|---|---|---|
| Lead | phiên chính (team lead) | Opus 5.6 | medium | Tổng hợp status, phân loại task, lập báo cáo |
| SA/BA | `sa-ba` | Opus 5.6 | medium | Trích xuất AC, lập bảng traceability, đối chiếu WBS |
| UI Developer | `ui-developer` | Sonnet 5.6 | medium | i18n, sửa text, thay icon, thay đổi UI đơn giản |
| BE Developer | `be-developer` | Sonnet 5.6 | medium | CRUD đơn giản, mapping, boilerplate, sinh test theo mẫu |
| Tester | `tester` | Sonnet 5.6 | medium | Thu thập test result, phân loại lỗi, kiểm coverage cơ học |
| Deploy | `deploy` | Haiku 5.5 | medium | Check build, CI, báo cáo release, kiểm cấu hình theo checklist |

Có **hai cách chạy team**, chọn theo nơi Lead đang chạy:

**A. Phiên cloud (claude.ai/code, app điện thoại): mỗi vai trò là một phiên cloud con.** Phiên cloud chạy headless, nên agent teams không tạo được teammate: Agent tool có `name` vẫn chỉ ra subagent (đã thử 2026-11-16, phiên "Agent team setup"). Ở đây Lead dựng team bằng phiên con:

1. **Tạo phiên con** bằng `create_session` cho từng vai trò cần dùng. Lead (chủ dự án đã yêu cầu bằng `/agent-team`) tự tạo, không hỏi chủ dự án từng lần (chủ dự án chốt 2026-12-09); **tối đa 3 phiên con chạy cùng lúc**, kể cả phiên soát (Reviewer): đủ 3 thì chờ một phiên xong rồi mới tạo phiên mới. Phiên con không tự tạo phiên; trong `prompt` của phiên con ghi rõ điều này.
   - `model` và `effort` theo bảng trên (`claude-opus-5-6` / `claude-sonnet-5-6` / `claude-haiku-5-5`, `medium`). Việc ở cột Haiku: tạo phiên con của vai trò đó với `model: claude-haiku-5-5`.
   - `append_system_prompt`: thân file `.claude/agents/<role>.md` (bỏ frontmatter), rồi chép **nguyên văn** đoạn sau (thay `<…>`):
     > Bạn là phiên con vai trò <role> của Lead `<session id của Lead>`. Báo kết quả cho Lead bằng tool `mcp__claude-code-remote__send_message` với `session_id` = `<session id của Lead>` (nếu tool chưa có thì nạp bằng ToolSearch `select:mcp__claude-code-remote__send_message`). KHÔNG dùng tool `SendMessage`: nó chỉ nhắn agent trong cùng phiên và không tới được Lead. Gửi xong phải thấy kết quả thành công; nếu lỗi thì thử lại đúng tool trên, vẫn lỗi thì ghi rõ lỗi ở cuối câu trả lời. Tin của Lead tới trong lúc bạn đang làm nằm trong hàng đợi thông báo, không tự hiện ra: sau mỗi commit (và trước khi bắt đầu một màn hay một việc mới) gọi `ReadNotifications` (nạp bằng ToolSearch `select:ReadNotifications` nếu chưa có) và làm theo tin đổi thứ tự hay phạm vi ngay ở bước kế tiếp; không làm được thì trả lời lý do.
   - `source_url` của repo; `source_revision` là nhánh Lead đang làm (đã push), để phiên con thấy cùng code.
   - `title`: `[team] <role> · <việc>`; `tags`: `team:<session id của Lead>`, `role:<role>`.
   - Nhánh: mỗi phiên con commit và push lên nhánh riêng do Lead đặt (`outcome_branch`, ví dụ `<nhánh Lead>-<role>`). Phiên con không push lên nhánh của Lead, không mở PR, không merge.
   - `prompt`: việc cụ thể, phạm vi file được sửa, lệnh kiểm chứng cần chạy, định dạng báo cáo.
2. **Giao việc tiếp** bằng `mcp__claude-code-remote__send_message` tới phiên con (không dùng `SendMessage`, xem trên); phiên con trả lời bằng chính tool đó về Lead.
   - **Không chờ suông:** ngay sau khi tạo hoặc giao việc cho phiên con, Lead đặt một lần kiểm dự phòng bằng `send_later` (khoảng 10–15 phút, tuỳ độ dài việc). Khi tới giờ mà chưa có tin của phiên con, Lead kiểm `get_session` (`status_bucket`) và `list_events` (`kinds: ["assistant", "result"]`); phiên con đã xong thì lấy báo cáo từ câu trả lời cuối của nó, chưa xong thì hẹn lại. Có tin về rồi thì huỷ lần kiểm (`delete_trigger`).
   - **Tin đổi việc phải tới được và phải được xác nhận** (sổ lỗi `2026-12-10-child-kept-old-task-because-reorder-sat-in-notification-queue`): tin gửi với `priority` `next` hay `later` (mặc định là `next`) vào hàng đợi thông báo của phiên con; phiên con đang ở lượt dài và không gọi `ReadNotifications` thì không thấy tin cho tới khi hết lượt. Tin đổi thứ tự, đổi phạm vi, bảo dừng gửi với `priority: "now"` (ngắt lượt; phiên con làm tiếp từ commit cuối) và đòi phiên con trả lời một dòng xác nhận. Lead hẹn `send_later` 10 phút; chưa có xác nhận thì đọc `list_events` của phiên con xem nó đang làm gì. Tin chỉ để báo (đã gộp, ghi nhận) vẫn gửi `next`.
   - Lần lỗi đã gặp (2026-11-16): phiên con Haiku gọi `SendMessage` thay vì `mcp__claude-code-remote__send_message`, nhận lỗi "No agent named … is reachable", báo cáo chỉ nằm trong transcript của nó và Lead không biết.
3. **Gộp kết quả:** Lead fetch nhánh của phiên con, review, merge vào nhánh của mình, tự chạy kiểm chứng. Không báo PASS cho phần phiên con chưa kiểm chứng.
4. **Giữ phiên con, không tự archive (chủ dự án, 2026-11-17):** xong việc vẫn để phiên con mở để Lead giao tiếp việc bằng `send_message` khi task kéo dài (sửa theo review, việc kế tiếp cùng vai trò), khỏi phải dựng lại brief và ngữ cảnh. Lead chỉ `archive_session` khi chủ dự án yêu cầu, hoặc khi phiên con phải thay bằng phiên mới (lỗi, kẹt, chạm giới hạn; xem mục "Để phiên tự compact"). Báo cáo của Lead liệt kê các phiên con còn mở (id, vai trò, nhánh).

**Lead chỉ điều phối (chủ dự án, 2026-11-17).** Khi đang chạy team, việc điều tra nghiệp vụ (đối chiếu APK/ARP, `BUSINESS_RULES`, WBS) và việc đề xuất hoặc so sánh công nghệ, thư viện giao cho phiên con `sa-ba`; Lead không tự đọc ARP hay mã dịch ngược để kết luận. Lead viết brief, gom báo cáo của SA/BA, trình chủ dự án quyết, rồi giao việc code/test. Lead vẫn tự đọc diff, chạy kiểm chứng và gộp nhánh như mục 3.

Phiên con không dùng chung task list; Lead giữ danh sách việc và trạng thái từng phiên con trong báo cáo của mình. Chủ dự án mở được từng phiên con ở sidebar và nhắn trực tiếp cho nó.

**Điều phối phiên con**

- **Brief tự đủ.** Phiên con chỉ biết những gì có trong prompt. Prompt phải nêu:
  - nhánh gốc và nhánh push;
  - phạm vi file được sửa, file KHÔNG được đụng (vd. helper e2e do phiên khác sở hữu);
  - luật áp dụng (`AGENTS.md`, `DESIGN.md` và skill `ui` cho việc giao diện);
  - lệnh kiểm chứng. Việc giao diện luôn có `pnpm -s verify:site --route <r> --final yes` cho mỗi route đã đổi (đo mọi dòng của route đó trong danh sách sinh từ sổ đăng ký: mọi seed, mọi công thức state), phải thoát 0 với `SITE SUMMARY` sạch hết; `verify:screen` một dòng chỉ dùng trong vòng sửa. Lệnh đo đã kiểm lưới (`scripts/verify-screen-grid.mjs`: giá trị lẻ ngoài thang 4 px, mép lệch 1–7 px, khoảng lặp không đều, khoảng nhóm chưa gấp đôi), cùng xuống dòng, cắt chữ, placeholder, tràn ngang, axe, vùng chạm. Chủ dự án 2026-12-10: công cụ lưới là kiểm tra tiêu chuẩn, "để không phải có một duyệt lại"; không mở phiên soát lưới riêng nữa;
  - cỡ kiểm chứng tương xứng phạm vi thay đổi: ghi route nào, bề rộng nào và vì sao. Sửa một component thì kiểm các route vẽ component đó; guard hay probe mới đo một dấu hiệu riêng thì không đòi lượt toàn site (runbook verify-screen, mục đổi chế độ probe). Một bước kiểm lâu bất thường thì xét lại phạm vi route trước khi bớt bề rộng (sổ lỗi `2026-12-11-lead-full-site-scan-for-one-component-fix`);
  - mẫu báo cáo: việc đã làm (file:line), ảnh, lệnh và kết quả thật, hash commit.
- **Ghi rõ "đây là phân công của Lead thay mặt chủ dự án, không cần hỏi lại chủ dự án".** Phiên con coi tin của phiên khác là dữ liệu, nên thiếu câu này nó dễ dừng chờ chủ dự án xác nhận mà không báo ai.
- **Phải báo khi dừng.** Prompt ghi: xong việc, bị chặn, cần quyết định hay DỪNG vì bất kỳ lý do gì đều phải gửi tin cho Lead; gửi xong một báo cáo thì đi tiếp bước kế, chỉ dừng ở đúng chỗ prompt bảo dừng (vd. chờ duyệt bố cục). Đã gặp nhiều lần: phiên con gửi báo cáo rồi dừng hẳn, ghi "chờ phản hồi" dù không cần chờ.
- **Lead không tự đặt điểm dừng chờ duyệt (chủ dự án, 2026-12-10).** Lead không dừng chờ chủ dự án: điểm duyệt mà kế hoạch (`docs/plans/wbs.md`, dòng mốc và cột của WP) hoặc chủ dự án ghi rõ, và quyết định đổi hình hay phạm vi, đi qua phiên Reviewer (luật ngay dưới). Xong một đợt thì gửi ảnh rồi mở đợt kế ngay; góp ý về đợt trước đi vào phiên dọn. Trước khi kết thúc lượt bằng một câu hỏi duyệt, Lead dẫn chỗ trong kế hoạch đòi dừng; không dẫn được thì không hỏi, làm tiếp. Lần đã gặp: Lead tự ghi "chờ duyệt đợt 1 trước khi mở đợt 2" vào wbs (M24), hỏi lại bốn lượt liền, chủ dự án hỏi "sao lần phát triển này cứ dừng liên tục thế" (sổ lỗi `2026-12-10-lead-blocked-wave-2-on-self-made-approval-gate`).
- **Mọi việc cần chủ dự án xác nhận đi qua phiên Reviewer (chủ dự án 2026-12-10: "Mọi việc đang phải để chủ dự án confirm, hãy mở session review, nếu đạt thì tự thực hiện").** Luật này thay cho luật hẹp hơn cùng ngày ("các quyết định tương tự thế này… mở một session review, nếu đồng ý cứ làm tiếp, đừng hỏi"). Phạm vi gồm:
  - quyết định đổi hình hay phạm vi;
  - các điểm duyệt kế hoạch ghi, như màn admin đầu tiên và thiết kế 24.N5 của M24;
  - merge nhánh vào `main`.

  Cách làm:
  - Lead mở phiên Reviewer, tính vào giới hạn 3 phiên. Brief nêu: việc cần duyệt, các phương án, căn cứ (luật, số đo, ảnh, diff, kết quả gate), phương án Lead chọn.
  - Reviewer chỉ đọc, đo và chụp, rồi trả lời ĐẠT hoặc KHÔNG ĐẠT kèm căn cứ.
  - ĐẠT thì Lead tự làm, không hỏi chủ dự án.
  - KHÔNG ĐẠT có căn cứ thì Lead sửa theo, hoặc bàn lại một lượt. Hai bên vẫn không thống nhất thì mới hỏi chủ dự án.
  - Ghi vào wbs, DESIGN hay sổ lỗi: "Lead quyết, Reviewer `<session>` đạt". Không ghi là chủ dự án quyết.
  - Hết chỗ cho phiên mới thì phiên con vẫn làm theo phương án Lead chọn, vì việc đó đảo được. Reviewer chạy ngay khi có chỗ; KHÔNG ĐẠT thì sửa theo.
  - Riêng việc không đảo được, như merge `main`, phải chờ Reviewer ĐẠT rồi mới làm.
  - Ngoại lệ (chủ dự án 2026-12-26): nhánh đụng **file luật** (danh sách ở `AGENTS.md`, mục "Merge và CI") thì Reviewer không trả ĐẠT cho việc merge, vì nhánh đó tự sửa trọng tài của mình; Lead hỏi chủ dự án trong phiên và nêu rõ file luật nào đổi. Hook `.claude/hooks/rule-files-merge.py` buộc hộp xác nhận ở lệnh merge PR và lệnh push vào `main`. Brief cho Reviewer ghi sẵn điều này.

  Ngoài phạm vi luật này, vẫn như cũ:
  - Subagent trong phiên (`Agent`, `Task`, `Workflow`): hook vẫn bật hộp hỏi.
  - Việc chỉ chủ dự án làm được: triển khai `sync-config.yaml` lên PowerSync, áp migration lên Supabase thật, đổi quyền connector trên claude.ai, secret.
  - Deploy production: hook chặn, không gỡ.
- **Để phiên tự compact, không thay phiên vì đầy ngữ cảnh (chủ dự án, 2026-11-17; thay luật bàn giao ở 65%).** Phiên Lead và phiên con đều tự compact khi gần hết cửa sổ (`autocompact_state` trong `get_session`). Tạo phiên mới tốn hơn: phải đọc lại CLAUDE.md, đặc tả, code, cài lại dependency. Vì vậy brief không yêu cầu dừng hay bàn giao theo % ngữ cảnh; phiên con cứ làm tiếp. Thay vào đó brief ghi: **commit và push sau mỗi bước** có kết quả, để mọi thứ quan trọng (quyết định, phạm vi, hash) nằm trong git và `docs/`, compact có làm rơi chi tiết thì đọc lại được. Chỉ tạo phiên mới khi: phiên lỗi hoặc kẹt, chạm giới hạn 5 giờ/7 ngày (xem dưới), hoặc chuyển sang vai trò/việc khác hẳn mà ngữ cảnh cũ chỉ gây nhiễu.
- **Giới hạn 5 giờ / 7 ngày.** Chạm giới hạn thì mọi phiên con dừng giữa chừng (`list_events` cho thấy lỗi `rate_limit`). Hết giới hạn thì tạo phiên mới thay vì nhắn phiên cũ chạy tiếp, trừ khi phiên cũ còn nhỏ. Lead báo chủ dự án khi thấy cảnh báo `allowed_warning`.
- **Không tin trạng thái "đang làm".** Lead kiểm định kỳ bằng `get_session` (`status_bucket`, `post_turn_summary`) và đọc nhánh của phiên con (`git log`). Phiên `idle` mà không có tin thì đọc câu trả lời cuối bằng `list_events` (`kinds: ["result"]`) rồi nhắn tiếp việc.
- **Quyền thiết bị tin cậy (bẫy lớn).** Nhắn vào một phiên chạy trên máy của chủ dự án (môi trường `bridge`, Remote Control) cần `confirm_repository_trust`. Sau khi chủ dự án đồng ý, phiên Lead **bị giới hạn vĩnh viễn** trong thiết bị tin cậy, và từ đó **mọi phiên con chạy trên cloud gửi `send_message` về Lead đều bị từ chối** (`elevated_session_untrusted_device`). Báo cáo của chúng chỉ nằm trong transcript.
  - Cách tránh: dùng một phiên Lead riêng để điều phối phiên trên máy; phiên Lead của team cloud không xin quyền này.
  - Nếu đã lỡ xin quyền: Lead phải tự đọc kết quả của phiên con bằng `list_events` / `get_session` và nhánh git, không chờ tin nhắn.
- **Một chủ cho mỗi file dùng chung.** Helper e2e (`apps/web/e2e/support.ts`), primitive và mảnh dùng chung (`shared/ui`) giao cho đúng một phiên; phiên khác cần đổi thì nhắn Lead. Hai phiên cùng sửa một chỗ (vd. cùng vá một primitive) thì Lead giữ một bản, bỏ bản trùng khi gộp.
- **Việc của Lead khi gộp:**
  - fetch nhánh phiên con, đọc diff, và xem ảnh nếu có đổi giao diện;
  - tự chạy `pnpm gate --base <commit của nhánh đích trước khi gộp>` (thường `--base HEAD^1` ngay sau merge): typecheck, lint, build và unit chọn theo diff của nhánh con, kể cả theo id chuỗi i18n; validator. Không chạy vitest toàn bộ hay `pnpm check` sau mỗi lần gộp (chủ dự án 2026-12-11: kiểm chứng trong lúc phát triển phải dưới 1 phút; gộp 24.N5 với 138 file đổi mất 54 s). Toàn bộ (`pnpm gate --all`) chạy một lần trước khi gộp nhánh tích hợp vào `main`;
  - sửa xung đột theo mảnh dùng chung;
  - ghi rõ phần chưa kiểm chứng.
  Đổi giao diện thì xem ảnh trước khi gộp; gặp lỗi thì gửi lại phiên con kèm vị trí cụ thể.
- **QA (vai trò `tester`/`deploy` chạy Haiku) trước merge:**
  1. Merge `main` mới nhất vào nhánh đích (`git fetch --unshallow` trước khi kiểm `merge-base`; clone nông làm git tưởng "unrelated histories").
  2. Chạy `pnpm gate` **một lần**.
  3. Spec fail thì chạy lại riêng với `--workers=2 --retries=1`. Visual chạy riêng `visual.ts` + `visual-decks.spec.ts` với cả hai project visual.
  4. Báo ba nhóm: (A) lỗi thật (fail cả hai lần), (B) flaky (chỉ fail lần đầu), (C) visual lệch lặp lại, kèm hash đã chạy.
  QA không sửa code, không cập nhật baseline, không merge. Lead duyệt từng ảnh lệch rồi tự chụp lại baseline. Lỗi chỉ xảy ra dưới tải vẫn phải tìm nguyên nhân gốc, không chấp nhận "flaky" làm kết luận cho lỗi lặp lại.
- **Chỉ Lead merge vào `main` (chủ dự án, 2026-11-16).** Phiên con và mọi phiên khác, kể cả phiên chạy trên máy chủ dự án, chỉ tạo PR rồi báo Lead. Lead chạy gate hoặc nhờ QA, review, và chỉ merge khi chủ dự án đồng ý trong phiên hoặc phiên Reviewer ĐẠT (chủ dự án 2026-12-10, luật Reviewer ở trên); nhánh đụng file luật thì chỉ chủ dự án đồng ý mới merge (2026-12-26). Merge xong thì theo dõi bản deploy Cloudflare Workers (`memox-learning`, `https://memoxlearning.com`; Vercel đã tạm dừng từ 2026-12-26).
- **Sửa một lần ở mảnh dùng chung.** Lỗi giao diện lặp ở nhiều màn (cỡ nút, viền ô rỗng, z-index toast…) thì sửa ở mảnh dùng chung hoặc primitive (ghi `local_patches`) và thêm guard vào `apps/web/src/ui-guard.test.ts` chặn tái phạm. Không vá từng màn.

**B. CLI tương tác trên máy (`claude` trong terminal, có thể điều khiển từ điện thoại bằng `/remote-control`): agent teams thật.** Nói với Lead, ví dụ "Tạo agent team: một teammate dùng agent type `sa-ba` tên `ba`, một teammate `ui-developer` tên `ui`, một teammate `tester` tên `qa` để làm …". Model của teammate lấy theo thứ tự: model ghi trong lời yêu cầu → `model` của file agent → `CLAUDE_CODE_SUBAGENT_MODEL` → model của Lead; việc ở cột Haiku giao bằng cách ghi rõ trong lời yêu cầu, ví dụ "teammate `ui-developer` dùng Haiku để sửa chuỗi i18n". Không chạy với `claude -p` hay Agent SDK.

**Nhận biết đã ra team hay chỉ là subagent (cách B):** subagent và teammate cùng hiện trong agent panel, nên panel không đủ để phân biệt. Có team thì có thư mục `~/.claude/teams/session-<8 ký tự id>/config.json` với mảng `members`, và có task list chung (Ctrl+T). Muốn mỗi teammate một pane riêng: chạy `claude` trong tmux hoặc iTerm2 (đã cài `it2`); repo đặt `teammateMode: "auto"`, ngoài tmux/iTerm2 teammate vẫn chạy in-process (chọn bằng ↑/↓ rồi Enter trong agent panel). Có tmux mà không chạy trong tmux thì đặt `"teammateMode": "tmux"` trong `.claude/settings.local.json`.

**Luật khi làm theo team**

- Lead chỉ lập team khi chủ dự án yêu cầu trong phiên. Khi đã được yêu cầu, Lead tự tạo phiên cloud con (tối đa 3 chạy cùng lúc, mục A.1), không hỏi từng lần; subagent trong phiên (`Agent`, `Task`, `Workflow`, kể cả teammate ở cách B) vẫn phải hỏi chủ dự án từng lần theo `CLAUDE.md`. Phiên con không tự tạo phiên hay subagent.
- **Lập team đúng cách ở cách B:** mỗi teammate là một lần gọi Agent tool **có `name`** (tên ngắn, ví dụ `ba`, `ui`, `be`, `qa`, `deploy`) và `subagent_type` là agent type của vai trò; không dùng `subagent_type: "fork"`, không truyền `isolation`. Gọi không có `name` thì chỉ ra subagent, không ra teammate. Lead tạo task trong task list chung và giao việc qua `SendMessage` theo tên. Ngoài lúc được yêu cầu lập team, Lead không đặt `name` cho subagent (khi agent teams bật, subagent có tên sẽ thành teammate).
- Không thay Sonnet bằng Haiku cho toàn bộ UI Dev, BE Dev hay Tester; chỉ giao Haiku việc ở cột cuối. Teammate chạy Haiku gặp việc vượt phạm vi (bố cục, state, migration, RLS, transaction, sync) thì dừng và nhắn Lead để chuyển Sonnet.
- Mỗi teammate sở hữu một nhóm file riêng; hai teammate không sửa cùng một file.
- Lead chờ teammate xong, tự kiểm lại kết quả rồi mới báo cáo; không báo PASS cho phần teammate chưa kiểm chứng.
- Deploy chỉ kiểm theo checklist: không deploy, push, merge, không đổi secret. Lỗi CI phức tạp, thay đổi secret hoặc deploy thật do Lead (Opus) hoặc Sonnet xử lý, có chủ dự án duyệt.
- Teammate nhận quyền (permission mode) của Lead; prompt xin quyền của teammate hiện ở phiên Lead. Tắt tạm tính năng cho máy mình: đặt `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS` thành `"0"` trong `.claude/settings.local.json` (không commit).
- Frontmatter `skills` không áp cho teammate; teammate tự nạp skill của project qua Skill tool như phiên thường.

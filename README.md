# MemoX

Flashcard + Spaced Repetition (SRS) cho Web/PWA, Android và iOS. Tên cũ StudyBloom, đổi ngày 2026-12-10 ([ADR 0007](docs/architecture/decisions/0007-remove-flower-motif.md)); từ V0 định danh kỹ thuật là `memox`, `@memox/*`, app ID `com.memox.learning`, repo `memox-learning`; project Supabase vẫn giữ tên cũ.

- Brief và quyết định kỹ thuật: [`docs/product/project-brief.md`](docs/product/project-brief.md)
- Kế hoạch công việc (WBS, mốc, đường găng): [`docs/plans/wbs.md`](docs/plans/wbs.md)
- Design system: [`DESIGN.md`](DESIGN.md) và skill `ui` ([`.claude/skills/ui/SKILL.md`](.claude/skills/ui/SKILL.md)) · token: [`apps/web/src/index.css`](apps/web/src/index.css)
- Hướng dẫn cho AI agent (lệnh, tìm kiếm bằng ripgrep, quy ước): [`AGENTS.md`](AGENTS.md)
- Schema database: bảng ở [`supabase/migrations/`](supabase/migrations/), routine ở [`supabase/schemas/`](supabase/schemas/README.md). [`schema-baseline-22-tables.sql`](docs/architecture/database/schema-baseline-22-tables.sql) chỉ là ảnh chụp đầu dự án

## Phát triển

Yêu cầu: Node 22+, pnpm theo `packageManager` của `package.json` (pnpm 12).

Cấu trúc: pnpm workspace. `apps/web` là app React (Web/PWA); `supabase/` (migrations), `powersync/` (sync rules), `docs/`, `scripts/` ở gốc. Lệnh dưới đây chạy từ gốc repo.

```bash
pnpm install
pnpm dev          # http://localhost:5173; trang /dev hiện component và vật thể dùng chung
pnpm check        # typecheck + lint + test
pnpm build        # tsc -b && vite build
```

| Script | Việc |
|---|---|
| `pnpm typecheck` | TypeScript strict (`tsc -b`) |
| `pnpm lint` | oxlint, rồi `scripts/check-structure.mjs`, `check-ui.mjs`, `showcase-coverage.mjs`, `unused-messages.mjs --check`, `orphan-exports.mjs --check`, `unused-deps.mjs --check` (script `lint` của `apps/web`) |
| `pnpm test` | Vitest + React Testing Library (jsdom) |

`apps/web/src/app/routeTree.gen.ts` do TanStack Router plugin sinh ra khi chạy `dev`/`build`; được commit để `tsc -b` chạy được trước build.

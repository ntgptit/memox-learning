# `supabase/`: vị trí, tên file và Edge Function

> Chuyển từ AGENTS.md gốc, mục "Quy ước", bullet "Database" (2026-12-08). Luật chung (tên routine, không alias, không sửa migration đã áp, bảng đồng bộ) vẫn ở AGENTS.md gốc.

- Định nghĩa routine ở `supabase/schemas/<public|private>/<functions|procedures>/<miền>/<tên>.sql`; migration mới ở `supabase/migrations/<14 chữ số>_<động từ>_<đối tượng>.sql` (không sửa migration đã áp; chỉ thêm, nếu cần đổi routine thì sửa file `schemas/` cùng migration); test SQL ở `supabase/tests/sql/<đối tượng>.test.sql` (chạy `pnpm test:db`) hoặc pgTAP `supabase/tests/database/` (cần Docker). Skill: `database-conventions`, `supabase-routine-conventions`; tên file do `scripts/check-structure.mjs` kiểm.

## Edge Function (`functions/`)

> Chuyển từ AGENTS.md gốc, bullet "Media (Cloudflare R2)" (2026-12-08). Luật chung (không đặt khoá R2 hay service-role vào web, test R2 giả không phải PASS) vẫn ở AGENTS.md gốc.

- Logic function là TypeScript thuần ở `core/` (test bằng vitest, workspace `@memox/edge-functions`, chạy trong `pnpm check`); chỉ `index.ts` cần Deno (`deno check`).
- `pnpm test:db` cũng kiểm rollback của migration media.

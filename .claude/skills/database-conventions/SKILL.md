---
name: database-conventions
description: >-
  Naming, folder and SQL conventions for Supabase Postgres and PowerSync SQLite: migrations, tables, columns, indexes, RLS, triggers, RPCs, seeds, SQL tests, sync config, client schema, Edge Functions. Use for any DB file.
---

# Database conventions

Goal: any object seen in a log, error or dashboard can be traced to its file and purpose from the name alone. So names are explicit, prefixed by role, and never reused for a different meaning.

## Where things live

```
supabase/                      # Supabase CLI project (repo root); the same layout as v1, the database is shared
├─ schemas/<schema>/{functions,procedures}/<domain>/   # routine definitions, see supabase-routine-conventions
├─ migrations/                 # <timestamp>_<verb>_<object>.sql  (append-only)
├─ tests/database/             # pgTAP: <object>.test.sql (run: supabase test db, needs Docker)
├─ tests/sql/                  # plain-SQL tests: <object>.test.sql (run: pnpm test:db, needs PostgreSQL 16 binaries)
├─ functions/<kebab-name>/     # Edge Functions (index.ts + core/ plain TypeScript tested with vitest)
├─ cutover/                    # one-off history of the move to the v1 names; not extended
└─ config.toml
powersync/
└─ sync-config.yaml            # Server-side sync streams (what each user receives); the only file here
apps/web/src/infrastructure/
├─ supabase/                   # client + rpc-names.ts (the routine names the app calls)
└─ powersync/                  # schema.ts (client schema), connector, sql-statement.ts
apps/web/src/features/<feature>/data/
├─ <name>-repository.ts        # repositories that run local SQL
└─ sql/<verb>-<object>.sql     # packaged local SQLite statements, loaded through statements.ts (defineStatement)
```

- Migrations are append-only: never edit one that has been applied anywhere; add a new one. One concern per file (one table, or one function, or one policy set), so `git log` on a file explains one thing.
- Migration name = `<14-digit timestamp>_<verb>_<object>.sql` → `create_decks_table`, `add_deck_archived_at`, `add_rls_decks`, `create_fc_study_list_due_card`. Verbs: `create`, `add`, `alter`, `drop`, `backfill`, `rename`, `seed` (reference rows), `schedule` (cron jobs). `pnpm lint` checks the file name (`scripts/check-structure.mjs`, rules M1, M2).
- Local SQLite SQL lives in `features/*/data/sql/<verb>-<object>.sql` (one statement per file, numbered `?1..?n`), loaded with `defineStatement`; `packaged-sql.test.ts` compiles each one against the client schema. No SQL written inline in TypeScript under `features/` (architecture guard A5).
- The database is shared with v1 (project `zrzibcjffwozemjlmdcp`); every routine already has its `fc_`/`sp_` name and the app calls only those names (`rpc-names.test.ts` checks every name the app sends against `docs/backend-migration/rpc-signatures.json` and that no old name from `docs/backend-migration/routine-mapping.csv` is used). There are no aliases for the old names.

## SQL style (Postgres and SQLite)

- Lowercase keywords and identifiers; `snake_case`; no quoted identifiers, no reserved words as names.
- Tables: plural nouns (`decks`, `deck_cards`); join tables name both sides (`user_deck_follows`).
- Columns: singular. PK `id uuid primary key default gen_random_uuid()`. FK `<singular_table>_id`. Booleans `is_`/`has_`. Timestamps `<event>_at` (`timestamptz`). Never store a unit-less number: `duration_seconds`, `interval_days`.
- Grants: Supabase gives ALL (TRUNCATE included, which RLS does not check) on every new public table to `anon` and `authenticated`, and the test database does not mimic it. Start the grants of a new table with `revoke all on table ... from public, anon, authenticated;`, then grant only what the app needs.
- Every table has `created_at`, `updated_at`; user-owned data also `owner_id` (→ `auth.users`). Use `deleted_at` (soft delete) on synced tables so deletes propagate to offline clients.
- Explicit constraint/index names so errors point straight at the rule:

| Object | Pattern | Example |
|---|---|---|
| PK | `<table>_pkey` | `decks_pkey` |
| FK | `<table>_<col>_fkey` | `deck_cards_deck_id_fkey` |
| Unique | `<table>_<cols>_key` | `decks_owner_id_slug_key` |
| Check | `<table>_<rule>_check` | `decks_title_not_blank_check` |
| Index | `idx_<table>__<cols>` | `idx_deck_cards__deck_id` |
| Trigger | `trg_<table>__<when>_<event>` | `trg_decks__before_update` |
| RLS policy | `<table>__<operation>__<who>` | `decks__select__owner` |

- Comment everything that outlives a migration: `comment on table`, and on every non-obvious column (units, enum meaning, who writes it). Comments are the metadata investigators read first.
- Enums: prefer a lookup table or `text` + check constraint over Postgres `enum` (adding values to PG enums is painful and breaks sync schema changes).
- Migration header: first line comment with purpose; destructive statements (`drop`, `alter ... type`) get a comment stating the rollback plan.

## Functions, procedures, triggers

Defined in the `supabase-routine-conventions` skill (`fc_`/`sp_` names, schema scope, file layout, required `comment on` metadata). Do not use any other routine naming.

## PowerSync

- **Client schema** (`apps/web/src/infrastructure/powersync/schema.ts`): local table and column names are identical to Postgres. Never rename or alias in the schema; map to domain names in the repository or domain code that reads the row. PowerSync adds `id` itself — don't declare it. Store uuid/timestamptz as `text`, booleans as `integer` (0/1), and convert where the row is read.
- **Sync config** (`powersync/sync-config.yaml`): bucket names `<scope>_<entity>` — `user_decks`, `global_materials`. Select explicit columns, never `select *`, so a new Postgres column is not synced by accident. Only tables in the PowerSync publication (`powersync`) are replicated; add the table to it in the same migration that creates the table. The same migration grants SELECT on it to the `powersync_*` replication role (look the role up, its name differs per project; copy the loop of `20261207160000_add_powersync_select_grants.sql`); `powersync-grants.test.sql` fails otherwise.
- **Writes** go local first, then upload through the connector to Supabase: every synced table must therefore allow the owner's insert/update (RLS) and use soft delete. Design writes idempotent (client-generated `uuid`).
- **Local queries** (`features/*/data/sql/<verb>-<object>.sql`): numbered parameters `?1..?n` only, never string-concatenated values; list columns explicitly; a list of ids is bound as one JSON parameter (`IN (SELECT value FROM json_each(?n))`). Reads that drive UI use `watch`; one-off reads use `getAll`/`get`.
- Local SQLite is a cache of a subset of Postgres: no joins to tables outside the sync config, and no logic that must be authoritative (permissions, counters) — that stays in Postgres.
- Client schema changes are additive and shipped together with the sync-config and migration change in one change; offline devices on an old schema must still work, so never drop or retype a synced column in one step (add new → backfill → switch → drop later).

## Checks before finishing

Name follows its table; comment present; RLS enabled on every new public table (`alter table ... enable row level security`) with named policies; new synced table added to publication, `sync-config.yaml` and `schema.ts`; a routine the app calls is added to `docs/backend-migration/rpc-signatures.json` (with its `count`) and to the count in `apps/web/src/infrastructure/supabase/rpc-names.test.ts`; `routine-mapping.csv` only maps old v1 names to new ones, so a new routine never goes there (a new name in it would read as an old name).

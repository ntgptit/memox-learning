---
name: supabase-routine-conventions
description: >-
  Naming, file layout and COMMENT metadata for Postgres functions and procedures (fc_/sp_ prefix, domain, action, entity). Use when creating, renaming, reviewing or calling an RPC, function, procedure or trigger function.
---

# Supabase routine conventions

A routine's name alone must tell: its **type**, who **owns** it (domain), what it does (**action**) and to which **entity**. Schema, folder and metadata carry the rest. General SQL style, tables and PowerSync rules live in `database-conventions`; this skill owns routines and replaces any older routine naming there.

## Name formula

`<type>_<domain>_<action>_<entity>[_<qualifier>]` — all lowercase `snake_case` (Postgres lowercases unquoted identifiers; never quote them).

| Part | Rule | Example |
|---|---|---|
| `type` | `fc` = function, `sp` = procedure | `fc` |
| `domain` | Business module that **owns** the logic; plural; from the shared domain list (below) | `decks` |
| `action` | Meaningful verb: `get` `list` `count` `create` `update` `delete` `publish` `archive` `validate` `submit` `resume` `recalculate` `rebuild` | `publish` |
| `entity` | Main business object; singular | `deck` |
| `qualifier` | Only to distinguish cases | `by_id` |

Examples: `fc_decks_get_deck_by_id`, `fc_decks_publish_deck`, `fc_decks_count_cards`, `fc_study_resume_session`, `fc_exams_submit_attempt`, `sp_decks_rebuild_statistics`, `sp_exams_archive_attempts`.

- `domain` = who owns the logic, `entity` = what it acts on; they need not match (`fc_decks_count_cards` is owned by `decks` though it reads `cards`). One routine, one owning domain; list other tables in metadata.
- Name the business use case, not the technical table (`fc_decks_publish_deck`, not `fc_decks_update_decks_status`).
- Domains and entities come from one agreed list kept in `supabase/schemas/README.md` (add a domain there first). No ad-hoc abbreviations.
- Cross-cutting helpers use domain `common` (`fc_common_set_updated_at_trigger`).
- Trigger functions: `fc_<domain>_<action>_<entity>_trigger`, in `private`.
- Parameters `p_<name>`, local variables `v_<name>`.
- No overloads for public RPCs: one name = one signature (Postgres allows overloads, but they make API and incident investigation harder).

## Function vs procedure

| | `fc_` function | `sp_` procedure |
|---|---|---|
| Create / call | `create function` / `select` | `create procedure` / `call` |
| Reads & writes data | yes, including multi-table transactions | yes |
| Supabase `.rpc()` | **yes** | no (not callable like a function) |
| Use for | All application logic and RPC (default) | Batch/maintenance jobs that need transaction control (`commit`/`rollback` inside) |

Writing data does **not** by itself justify a procedure. Default to `fc_`; use `sp_` only when you need a procedure's capabilities.

## Schema = access scope (not part of the name)

- `public.fc_*`: may be exposed as RPC. Exposure is decided by API config, `grant execute` and RLS — never assume `public` means safe.
- `private.fc_*` / `private.sp_*`: internal helpers and jobs, not exposed through the Data API.

## File layout (declarative schemas)

```
supabase/schemas/
├─ public/
│  ├─ functions/<domain>/fc_<domain>_<action>_<entity>.sql
│  └─ procedures/<domain>/sp_...sql
└─ private/
   ├─ functions/<domain>/...sql
   └─ procedures/<domain>/...sql
supabase/migrations/<timestamp>_<verb>_<object>.sql   # change history only
```

- One routine per file; **file name = routine name**; folder = schema → kind → domain.
- The schema files are the source of truth for the current definition; migrations record changes over time and never replace them. Register the schema paths in `supabase/config.toml` (`schema_paths`) so the CLI diffs them in order.
- Two domains never own the same routine.

## Required metadata

Every routine has `comment on function|procedure ...` in its own file. Plain text, no secrets.

```sql
comment on function public.fc_decks_publish_deck(uuid) is '
domain: decks
primary_entity: deck
purpose: Publish a validated deck
reads: public.decks, public.cards
writes: public.decks
access: authenticated
sync_impact: decks
';
```

Keys are fixed: `domain`, `primary_entity`, `purpose`, `reads`, `writes`, `access`, `sync_impact` (PowerSync bucket/table affected, or `none`).

## Quality gates (database review checklist)

1. Name matches the formula, file name equals routine name, domain is in the agreed list.
2. Name format, `fc_` ⇔ function / `sp_` ⇔ procedure, and the metadata comment are checked automatically by `supabase/tests/database/routine_naming.test.sql` (pgTAP; run `supabase test db`). Keep it green.
3. Metadata comment present and complete (also covered by the test).
4. Review `grant execute`, `security invoker` (default) vs `definer` (only in `private`, with `set search_path = ''` and a comment why), RLS interaction, and `search_path`. Every public RPC re-checks `auth.uid()`.
5. On rename: update every caller — client and admin code, PowerSync upload connector, triggers, Edge Functions — in the same PR, and keep the old name only as an explicit, dated deprecation if clients may still be on an old build.

Investigation shortcuts: `fc_decks_` lists every function of Decks, `sp_decks_` every procedure; the `comment` tells what it reads, writes and which sync stream it affects.

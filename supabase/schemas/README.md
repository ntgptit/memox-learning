# Schemas

Source of truth for the current database definition (see the `database-conventions`
and `supabase-routine-conventions` skills). Layout:

```
schemas/<schema>/functions/<domain>/fc_<domain>_<action>_<entity>.sql
schemas/<schema>/procedures/<domain>/sp_<domain>_<action>_<entity>.sql
```

`config.toml` loads `schemas/**/*.sql` in lexical order (`private` before `public`).
If a file depends on another, make the order explicit with a numeric folder/file prefix
rather than relying on luck.

## Agreed domains

A routine's `<domain>` must be listed here first. Add a row before creating the routine.

| Domain | Owns |
|---|---|
| `common` | Cross-cutting helpers (triggers, utilities) |
| `decks` | Decks and their cards |
| `study` | Study sessions and progress |
| `srs` | Review reminders of the spaced-repetition schedule: per-learner schedule, dispatch, delivery receipts (M41) |
| `exams` | Exams and attempts |
| `accounts` | Users, roles, profiles, avatars, admin invites |
| `admin` | Admin console: audit log, app settings, dashboard, client logs |
| `ads` | Ad accounts, units, placements and their configuration |
| `classes` | Classes, invites, assignments, rosters |
| `content` | Curated decks, content tags and sources |
| `media` | Media library, uploads, quota, R2 tickets |
| `notifications` | Notification inbox, marks, due-job |
| `organizations` | Organizations and their members |
| `questions` | Question bank |
| `wallet` | Coin wallet, plans, premium state |
| `support` | Support chat between users and the support team |
| `stories` | Stories, chapters and paragraphs written by editors; learners' story library and reading position |
| `ebooks` | Ebook series, books, chapters, immutable revisions, audio track bindings, and learner reading progress and answers |
| `reference` | Shared reference catalogues: languages, genders, parts of speech, study games |

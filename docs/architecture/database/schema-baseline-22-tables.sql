-- ============================================================
-- Consolidated PostgreSQL / Supabase Table DDL
-- 22 tables: 16 business, 5 reference, 1 system
--
-- Scope: table definitions, indexes, and RLS enablement.
-- This script does not include RLS policies, synchronization
-- triggers, stored procedures, publications, or seed data.
-- Includes study session persistence for offline resume.
-- Study session JSON schema is validated in the application and RPC.
-- Run only on a fresh Supabase PostgreSQL database with auth.users.
-- ============================================================

BEGIN;

-- 1. System
CREATE TABLE public.deleted_rows (
  table_name text not null,
  id uuid not null,
  owner_id uuid not null,
  deleted_at timestamptz not null default now(),
  primary key (table_name, id)
);

-- 2. Catalogue
CREATE TABLE public.languages (
  id smallint primary key,
  code text not null unique,
  iso639_3 text,
  iso639_1 text,
  name text not null,
  native_name text not null,
  locale text,
  sort_group smallint not null,
  importance smallint not null,
  text_direction text not null check (text_direction in ('ltr', 'rtl')),
  kind text not null check (kind in ('language', 'topic', 'pseudo'))
);

CREATE TABLE public.genders (
  id smallint primary key,
  code text not null unique,
  abbreviation text not null
);

CREATE TABLE public.language_genders (
  language_id smallint not null references public.languages (id),
  gender_id smallint not null references public.genders (id),
  primary key (language_id, gender_id)
);

CREATE TABLE public.parts_of_speech (
  id smallint primary key,
  code text not null unique,
  abbreviation text not null
);

-- Reference catalogue for study-game codes. The New Learning flow uses
-- Review -> Match -> Guess -> Recall -> Fill, in that exact order.
-- Manage game IDs/codes and sort order through the separate seed pipeline.
-- The 5-step flow is a business rule; table rows alone do not enforce it.
CREATE TABLE public.study_games (
  id smallint primary key,
  code text not null unique,
  sort_order smallint not null,
  is_real_game boolean not null
);

-- 3. Decks and cards
CREATE TABLE public.decks (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  parent_id uuid,
  first_language_id smallint not null references public.languages (id),
  second_language_id smallint not null references public.languages (id),
  first_name text not null default '',
  second_name text not null default '',
  author text,
  place text,
  note text,
  link text,
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (parent_id, owner_id) references public.decks (id, owner_id) on delete cascade,
  check (parent_id <> id),
  check (btrim(first_name) <> '' or btrim(second_name) <> '')
);
CREATE INDEX decks_owner_parent_idx ON public.decks (owner_id, parent_id);

CREATE TABLE public.cards (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid not null,
  part_of_speech_id smallint references public.parts_of_speech (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (deck_id, owner_id) references public.decks (id, owner_id) on delete cascade
);
CREATE INDEX cards_owner_deck_idx ON public.cards (owner_id, deck_id);

CREATE TABLE public.card_sides (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null,
  side text not null check (side in ('first', 'second')),
  text text not null default '',
  transcription text,
  example text,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (card_id, side),
  foreign key (card_id, owner_id) references public.cards (id, owner_id) on delete cascade
);

CREATE TABLE public.card_side_genders (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_side_id uuid not null,
  gender_id smallint not null references public.genders (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_side_id, gender_id),
  foreign key (card_side_id, owner_id) references public.card_sides (id, owner_id) on delete cascade
);

-- 4. Spaced repetition system
CREATE TABLE public.srs_box_groups (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

CREATE TABLE public.srs_boxes (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  group_id uuid not null,
  -- 0 = new, 1..7 = learning, 100 = learned (seeded by original migrations)
  position smallint not null check (position in (0, 1, 2, 3, 4, 5, 6, 7, 100)),
  name text not null default '',
  has_custom_name boolean not null default false,
  review_interval_ms bigint not null default 0 check (review_interval_ms >= 0),
  progress_percent smallint not null default 0 check (progress_percent between 0 and 100),
  wrong_answer_action text not null default 'move_to_first_box'
    check (wrong_answer_action in ('nothing', 'move_to_first_box', 'reset_to_new', 'move_to_previous_box')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (group_id, position),
  foreign key (group_id, owner_id) references public.srs_box_groups (id, owner_id) on delete cascade
);

CREATE TABLE public.card_progress (
  -- id is the card's id
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  box_id uuid,
  attempt_count integer not null default 0 check (attempt_count >= 0),
  success_count integer not null default 0 check (success_count >= 0),
  is_excluded boolean not null default false,
  last_answered_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (id, owner_id) references public.cards (id, owner_id) on delete cascade,
  foreign key (box_id, owner_id) references public.srs_boxes (id, owner_id) on delete set null (box_id)
);
CREATE INDEX card_progress_owner_box_idx ON public.card_progress (owner_id, box_id);

-- Completion flags for a card and a game. A unique (card_id, game_id) key
-- represents one active completion state, not the history of repeat passes.
-- If a card can return to Box 0 and repeat New Learning, the domain/RPC must
-- explicitly reset/rotate these flags; the original table has no cycle ID.
-- Game pass criteria and reset rules are NOT defined by this DDL.
CREATE TABLE public.card_completed_games (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null,
  game_id smallint not null references public.study_games (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, game_id),
  foreign key (card_id, owner_id) references public.card_progress (id, owner_id) on delete cascade
);

CREATE TABLE public.card_check_marks (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null,
  source text not null
    check (source in ('repeat', 'repeat_intermediate', 'check', 'single_game', 'auto_play', 'game')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (card_id, source),
  foreign key (card_id, owner_id) references public.card_progress (id, owner_id) on delete cascade
);

-- 5. Study statistics
CREATE TABLE public.study_days (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  device_id text not null,
  total_ms bigint not null default 0 check (total_ms >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, day, device_id)
);

CREATE TABLE public.study_day_pair_stats (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  study_day_id uuid not null,
  lower_language_id smallint not null references public.languages (id),
  higher_language_id smallint not null references public.languages (id),
  right_count integer not null default 0 check (right_count >= 0),
  wrong_count integer not null default 0 check (wrong_count >= 0),
  right_repeat_count integer not null default 0 check (right_repeat_count >= 0),
  wrong_repeat_count integer not null default 0 check (wrong_repeat_count >= 0),
  learning_ms bigint not null default 0 check (learning_ms >= 0),
  repeating_ms bigint not null default 0 check (repeating_ms >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (study_day_id, lower_language_id, higher_language_id),
  check (lower_language_id <= higher_language_id),
  foreign key (study_day_id, owner_id) references public.study_days (id, owner_id) on delete cascade
);

CREATE TABLE public.study_day_cards (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pair_stat_id uuid not null,
  card_id uuid,
  status text not null check (status in ('learning', 'learned', 'repeated', 'added')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pair_stat_id, card_id, status),
  foreign key (pair_stat_id, owner_id) references public.study_day_pair_stats (id, owner_id) on delete cascade,
  foreign key (card_id, owner_id) references public.cards (id, owner_id) on delete set null (card_id)
);
CREATE INDEX study_day_cards_card_idx ON public.study_day_cards (card_id, owner_id);

-- 5b. Resumable study sessions
-- New Learning resumes from the persisted current step (review/match/guess/
-- recall/fill), card queue/order and per-step work-in-progress, all encoded
-- in the versioned JSON snapshot. No extra session-stage columns are needed.
-- Snapshot is NOT authoritative for SRS box promotion; only committed card
-- progress and game-completion records decide Box 0 -> Box 1 transition.
-- The session snapshot and progress must be persisted together locally and
-- reconciled with server updates safely, avoiding duplicate promotions.
-- Session state is a versioned JSON snapshot, not an SRS progress source.
-- State must include enough information to resume the card queue, current
-- game, round, position, and in-progress answers. Validate its shape with
-- a versioned domain schema, including on privileged server writes.
-- The revision is for optimistic concurrency; its atomic increment and
-- conflict policy must be implemented by a server-side write operation.
CREATE TABLE public.study_sessions (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  study_mode text not null check (btrim(study_mode) <> ''),
  status text not null default 'active'
    check (status in ('active', 'paused', 'completed')),
  state_schema_version integer not null default 1 check (state_schema_version > 0),
  state jsonb not null check (jsonb_typeof(state) = 'object'),
  revision bigint not null default 0 check (revision >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (
    (status = 'completed' and completed_at is not null)
    or (status <> 'completed' and completed_at is null)
  ),
  check (completed_at is null or completed_at >= started_at)
);
CREATE INDEX study_sessions_owner_status_updated_idx
  ON public.study_sessions (owner_id, status, updated_at DESC);

-- 6. Study settings
CREATE TABLE public.study_settings (
  -- id is the owner's id
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  shuffle_cards boolean not null default true,
  window_size smallint not null default 5 check (window_size > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (id = owner_id)
);

CREATE TABLE public.study_game_settings (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_id smallint not null references public.study_games (id),
  is_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, game_id)
);

-- 7. Synced user preferences
CREATE TABLE public.user_preferences (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  key text not null check (
    char_length(key) between 1 and 200
    and key ~ '^[a-z][a-z0-9_]*(\.[a-z0-9_-]+)*$'
  ),
  value jsonb not null check (pg_column_size(value) <= 8192),
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, key)
);

-- 8. RLS enablement (policies and grants require original migrations)
ALTER TABLE public.deleted_rows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.decks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_sides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_side_genders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.srs_box_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.srs_boxes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_completed_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_check_marks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_day_pair_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_day_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_game_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.deleted_rows FROM anon, authenticated;

COMMIT;

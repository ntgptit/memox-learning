-- Hybrid SRS reminders (M41, docs/plans/2026-12-18-srs-reminder-hybrid-design.md sections 3.3 and 3.5): the per-learner schedule the
-- server keeps, the internal delivery receipts, and the unique event key of srs.review_reminder in the inbox.
-- Rollback plan: drop index idx_notifications__recipient_id_dedupe_key_srs_reminder; drop table public.srs_reminder_receipts;
-- drop table public.srs_reminder_schedules (no other table refers to them).

create table public.srs_reminder_schedules (
  user_id uuid not null,
  time_zone text,
  next_reminder_at timestamptz,
  needs_recompute boolean not null default true,
  input_version bigint not null default 0,
  lease_id uuid,
  leased_until timestamptz,
  active_until timestamptz,
  last_active_at timestamptz,
  last_reminded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint srs_reminder_schedules_pkey primary key (user_id),
  constraint srs_reminder_schedules_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade,
  constraint srs_reminder_schedules_time_zone_length_check check (char_length(time_zone) between 1 and 64),
  constraint srs_reminder_schedules_lease_pair_check check ((lease_id is null) = (leased_until is null)),
  constraint srs_reminder_schedules_input_version_check check (input_version >= 0)
);

create index idx_srs_reminder_schedules__next_reminder_at on public.srs_reminder_schedules (next_reminder_at) where next_reminder_at is not null;
create index idx_srs_reminder_schedules__user_id_needs_recompute on public.srs_reminder_schedules (user_id) where needs_recompute;

alter table public.srs_reminder_schedules enable row level security;
revoke all on table public.srs_reminder_schedules from public, anon, authenticated;

comment on table public.srs_reminder_schedules is 'One row per learner: the next review reminder the server computed and the state of its computation. Written only by the srs routines (security definer); not synced to devices.';
comment on column public.srs_reminder_schedules.time_zone is 'IANA zone the device last sent through fc_srs_touch_activity; null until then (no server reminder without a zone).';
comment on column public.srs_reminder_schedules.next_reminder_at is 'Next slot the reminder engine computed; null when none.';
comment on column public.srs_reminder_schedules.needs_recompute is 'An input (cards, decks, progress, boxes, reminder.* preferences, activity) changed: the next run recomputes.';
comment on column public.srs_reminder_schedules.input_version is 'Bumped when an input changes while a run holds the row, so that run''s result is dropped as stale_input.';
comment on column public.srs_reminder_schedules.lease_id is 'Run that holds the row (fc_srs_claim_reminder_batch); with leased_until, 3 minutes.';
comment on column public.srs_reminder_schedules.active_until is 'Activity TTL: the learner is active until then (5 minutes after the last touch); no server reminder before.';
comment on column public.srs_reminder_schedules.last_active_at is 'Last activity; start of the 22-day inactivity horizon of the engine.';
comment on column public.srs_reminder_schedules.last_reminded_at is 'Slot of the last reminder the server wrote (lastNotifiedAt of the engine, with the inbox reminders).';

create table public.srs_reminder_receipts (
  notification_id uuid not null,
  kind text not null,
  first_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint srs_reminder_receipts_pkey primary key (notification_id, kind),
  constraint srs_reminder_receipts_notification_id_fkey foreign key (notification_id) references public.notifications (id) on delete cascade,
  constraint srs_reminder_receipts_kind_check check (kind in ('delivered', 'opened'))
);

alter table public.srs_reminder_receipts enable row level security;
revoke all on table public.srs_reminder_receipts from public, anon, authenticated;

comment on table public.srs_reminder_receipts is 'Internal evidence that a review reminder reached a device (delivered) or was opened; one row per reminder and kind, never shown to learners (Q-C). Goes with its notification.';
comment on column public.srs_reminder_receipts.first_at is 'Device time of the first receipt of that kind, never later than the server time it was recorded.';

-- One reminder per trigger due instant and learner, read or not (the existing dedupe index covers unread rows only).
create unique index idx_notifications__recipient_id_dedupe_key_srs_reminder on public.notifications (recipient_id, dedupe_key)
  where kind = 'srs.review_reminder';

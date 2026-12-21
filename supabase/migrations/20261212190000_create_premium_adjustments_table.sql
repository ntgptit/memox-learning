-- Ledger of Premium granted or revoked by a super admin (docs/product/features/coins.md COIN-60..66, P2 of the admin catalogue roadmap).
-- Append-only like coin_transactions; unique (user_id, request_id) makes a resent request a no-op (COIN-62). Not synced to devices.
-- Rollback: drop table public.premium_adjustments (no other object depends on it; fc_wallet_grant_premium / fc_wallet_revoke_premium first).

create table public.premium_adjustments (
  id bigint generated always as identity,
  user_id uuid not null,
  request_id text not null,
  kind text not null,
  days integer,
  before_until timestamp with time zone,
  before_lifetime boolean not null,
  after_until timestamp with time zone,
  after_lifetime boolean not null,
  reason text not null,
  actor_id uuid,
  created_at timestamp with time zone default now() not null,
  constraint premium_adjustments_pkey primary key (id),
  constraint premium_adjustments_user_id_request_id_key unique (user_id, request_id),
  constraint premium_adjustments_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade,
  constraint premium_adjustments_kind_check check (kind in ('grant', 'revoke')),
  constraint premium_adjustments_days_check check (days is null or days between 1 and 3650),
  constraint premium_adjustments_revoke_days_check check (kind = 'grant' or days is null),
  constraint premium_adjustments_reason_check check (char_length(reason) between 1 and 300),
  constraint premium_adjustments_request_id_check check (char_length(request_id) between 1 and 100)
);

create index idx_premium_adjustments__user_id_id on public.premium_adjustments using btree (user_id, id desc);

alter table public.premium_adjustments enable row level security;
revoke all on table public.premium_adjustments from public, anon, authenticated;

create trigger trg_premium_adjustments__before_update_delete before delete or update on public.premium_adjustments
  for each row execute function private.fc_wallet_guard_coin_append_only_trigger();
create trigger trg_premium_adjustments__before_truncate before truncate on public.premium_adjustments
  for each statement execute function private.fc_wallet_guard_coin_append_only_truncate_trigger();

comment on table public.premium_adjustments is 'Append-only ledger of Premium granted or revoked by a super admin (COIN-60..66). Written only by fc_wallet_grant_premium / fc_wallet_revoke_premium; no client access.';
comment on column public.premium_adjustments.request_id is 'Client-made id of one dialog; the same id for the same user is applied once (COIN-62).';
comment on column public.premium_adjustments.kind is 'grant: days or lifetime added; revoke: Premium ended now (COIN-63).';
comment on column public.premium_adjustments.days is 'Days granted (24 h each); null for a lifetime grant and for a revoke.';
comment on column public.premium_adjustments.before_until is 'premium_entitlements.premium_until before the change (null when there was none).';
comment on column public.premium_adjustments.after_until is 'premium_entitlements.premium_until after the change (null for lifetime).';
comment on column public.premium_adjustments.actor_id is 'Super admin who made the change; not a foreign key, so the trace survives the admin account (like coin_transactions.actor_id).';

-- Super admin grants and revokes Premium (docs/product/features/coins.md COIN-60..66), run by scripts/test-db.sh.
--   ...d1 super admin   ...d2 admin   ...d3 learner (granted)   ...d4 learner (buys, then revoked)   ...d5 learner (lifetime grant)

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_error(stmt text, state text) returns void language plpgsql as $$
declare got text;
begin
  begin
    execute stmt;
  exception when others then
    got := sqlstate;
  end;
  if got is distinct from state then
    raise exception 'expected SQLSTATE % but got % for: %', state, coalesce(got, 'success'), stmt;
  end if;
end;
$$;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'super@example.test'),
  ('00000000-0000-4000-8000-0000000000d2', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000d3', 'granted@example.test'),
  ('00000000-0000-4000-8000-0000000000d4', 'buyer@example.test'),
  ('00000000-0000-4000-8000-0000000000d5', 'lifetime@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000d2', 'admin');

-- 1. Only a super admin grants or revokes, never on their own account; no client reads the ledger (COIN-60).
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d3');
select t.expect_error($q$select * from public.premium_adjustments$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'x', 'g0')$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d3', 'x', 'r0')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000d2');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'x', 'g0')$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d3', 'x', 'r0')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000d1');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d1', 30, false, 'x', 'g0')$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d1', 'x', 'r0')$q$, '42501');

-- 2. Bad input is refused and writes nothing.
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, '   ', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, repeat('x', 301), 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'x', '')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'x', repeat('r', 101))$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, true, 'x', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', null, false, 'x', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', null, null, 'x', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 0, false, 'x', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 3651, false, 'x', 'g0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000ff', 30, false, 'x', 'g0')$q$, '23503');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d3', '', 'r0')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d3', 'x', '')$q$, '22023');
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000ff', 'x', 'r0')$q$, '23503');
-- Nothing to revoke yet (COIN-63).
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d3', 'x', 'r0')$q$, '23514');
do $$ begin
  assert not (select is_premium from public.fc_wallet_get_user_wallet('00000000-0000-4000-8000-0000000000d3')), 'refused calls granted nothing';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'premium.granted')) = 0, 'no audit from refused calls';
end $$;

-- 3. N days chain like a purchase (COIN-61, COIN-32); the same request never applies twice (COIN-62).
do $$
declare r record;
begin
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'Bù lỗi', 'g-1');
  assert r.is_premium and not r.is_lifetime and r.premium_until = now() + interval '30 days', 'first grant starts now';
  assert r.balance = 0, 'the wallet is untouched';
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 10, false, 'Tặng', 'g-2');
  assert r.premium_until = now() + interval '40 days', 'a running Premium is extended from its end';
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 30, false, 'Bù lỗi', 'g-1');
  assert r.premium_until = now() + interval '40 days', 'a repeated request adds nothing and returns the current state';
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d4', 7, false, 'Tặng', 'g-1');
  assert r.premium_until = now() + interval '7 days', 'the same request id on another account is applied';
end $$;

-- 4. An expired Premium restarts from now.
reset role;
update public.premium_entitlements set premium_until = now() - interval '1 day' where user_id = '00000000-0000-4000-8000-0000000000d3';
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare r record;
begin
  assert not (select is_premium from public.fc_wallet_get_user_wallet('00000000-0000-4000-8000-0000000000d3')), 'expired';
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d3', 5, false, 'Bù lỗi', 'g-3');
  assert r.premium_until = now() + interval '5 days', 'an expired Premium restarts from now, not from its old end';
end $$;

-- 5. Lifetime; nothing more can be granted on a lifetime account.
do $$
declare r record;
begin
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d5', null, true, 'Đối tác', 'g-l');
  assert r.is_lifetime and r.is_premium, 'lifetime granted';
end $$;
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d5', 30, false, 'x', 'g-l2')$q$, '23514');
select t.expect_error($q$select * from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d5', null, true, 'x', 'g-l3')$q$, '23514');
-- The repeat of the applied lifetime request is not an error: it returns the state.
do $$ begin
  assert (select is_lifetime from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d5', null, true, 'Đối tác', 'g-l')), 'repeat returns the state';
end $$;

-- 6. Revoke takes everything back, bought Premium too, with no refund (COIN-63, COIN-36).
do $$ begin
  perform public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000d4', 500, 'Chuyển khoản', 'credit-d4');
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d4');
do $$ begin
  assert (select result from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-d4')) = 'purchased', 'bought';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000d1');
do $$
declare
  r record;
  v_balance integer := (select balance from public.fc_wallet_get_user_wallet('00000000-0000-4000-8000-0000000000d4'));
begin
  select * into r from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d4', 'Lạm dụng', 'r-1');
  assert not r.is_premium and not r.is_lifetime and r.premium_until = now(), 'Premium ends now';
  assert r.balance = v_balance, 'no coin refunded';
  assert (select count(*) from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000d4')) = 2, 'the purchase stays in the ledger';
  select * into r from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d4', 'Lạm dụng', 'r-1');
  assert not r.is_premium, 'a repeated revoke returns the state, no error';
  select * into r from public.fc_wallet_grant_premium('00000000-0000-4000-8000-0000000000d4', 7, false, 'Tặng', 'g-1');
  assert not r.is_premium, 'replaying an old grant after a revoke does not bring Premium back';
  select * into r from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d5', 'Hết hợp đồng', 'r-2');
  assert not r.is_premium and not r.is_lifetime, 'a lifetime Premium is revoked too';
end $$;
select t.expect_error($q$select * from public.fc_wallet_revoke_premium('00000000-0000-4000-8000-0000000000d4', 'x', 'r-3')$q$, '23514');

-- 7. One ledger row and one audit row per applied change, in the same transaction (COIN-64).
reset role;
do $$ begin
  assert (select count(*) from public.premium_adjustments) = 7, 'grants g-1 d3, g-2, g-1 d4, g-3, g-l, revokes r-1, r-2';
  assert (select count(*) from public.premium_adjustments where kind = 'revoke') = 2, 'two revokes';
  assert (select days from public.premium_adjustments where user_id = '00000000-0000-4000-8000-0000000000d3' and request_id = 'g-2') = 10, 'days kept';
  assert (select after_until from public.premium_adjustments where user_id = '00000000-0000-4000-8000-0000000000d3' and request_id = 'g-2') = now() + interval '40 days', 'after state kept';
  assert (select before_lifetime and not after_lifetime from public.premium_adjustments where request_id = 'r-2'), 'lifetime before, not after';
  assert (select actor_id from public.premium_adjustments where request_id = 'r-2') = '00000000-0000-4000-8000-0000000000d1', 'actor kept';
  assert (select count(*) from public.admin_audit_logs where action = 'premium.granted') = 5, 'five grants audited, repeats not';
  assert (select count(*) from public.admin_audit_logs where action = 'premium.revoked') = 2, 'two revokes audited';
  assert (select reason from public.admin_audit_logs where action = 'premium.revoked' and target_id = '00000000-0000-4000-8000-0000000000d4') = 'Lạm dụng', 'audit has the reason';
  assert (select count(*) from public.notifications where recipient_id in ('00000000-0000-4000-8000-0000000000d3', '00000000-0000-4000-8000-0000000000d5')) = 0, 'no notification (COIN-65)';
end $$;

-- 8. The ledger is append-only, even for the table owner.
select t.expect_error($q$update public.premium_adjustments set reason = 'x'$q$, '23514');
select t.expect_error($q$delete from public.premium_adjustments$q$, '23514');
select t.expect_error($q$truncate public.premium_adjustments$q$, '23514');

-- 9. Deleting an account takes its ledger rows with it.
delete from auth.users where id = '00000000-0000-4000-8000-0000000000d3';
do $$ begin
  assert (select count(*) from public.premium_adjustments where user_id = '00000000-0000-4000-8000-0000000000d3') = 0, 'cascade';
end $$;

rollback;

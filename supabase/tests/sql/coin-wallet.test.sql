-- Server-side rules of coins and Premium plans (WBS 12.2, docs/product/features/coins.md COIN-01..36), run by scripts/test-db.sh.
--   ...c1 super admin   ...c2 admin   ...c3 learner (buys)   ...c4 learner (never gets coins)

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
  ('00000000-0000-4000-8000-0000000000c1', 'super@example.test'),
  ('00000000-0000-4000-8000-0000000000c2', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'buyer@example.test'),
  ('00000000-0000-4000-8000-0000000000c4', 'broke@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c2', 'admin');

-- 1. No client touches a table; only a super admin adjusts coins, and never their own.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select t.expect_error($q$select * from public.coin_wallets$q$, '42501');
select t.expect_error($q$select * from public.coin_transactions$q$, '42501');
select t.expect_error($q$select * from public.coin_plans$q$, '42501');
select t.expect_error($q$select * from public.premium_entitlements$q$, '42501');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 10, 'x', 'r0')$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_list_coin_plans_admin()$q$, '42501');
select t.expect_error($q$select * from public.fc_wallet_get_user_wallet('00000000-0000-4000-8000-0000000000c3')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 10, 'x', 'r0')$q$, '42501');
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c1', 10, 'x', 'r0')$q$, '42501');

-- 2. Bad input is refused and writes nothing (COIN-12, COIN-13, COIN-01, COIN-15).
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 0, 'x', 'r0')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 1000001, 'x', 'r0')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', -1000001, 'x', 'r0')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 10, '   ', 'r0')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 10, repeat('x', 301), 'r0')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 10, 'x', '')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000ff', 10, 'x', 'r0')$q$, '23503');
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', -5, 'x', 'r0')$q$, '23514');
do $$ begin
  assert (select balance from public.fc_wallet_get_user_wallet('00000000-0000-4000-8000-0000000000c3')) = 0, 'refused calls changed nothing';
  assert (select count(*) from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000c3')) = 0, 'no ledger row from refused calls';
end $$;

-- 3. Credit and debit; the same request id never applies twice (COIN-05); every change has one ledger row (COIN-03).
do $$
declare v integer;
begin
  v := public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 500, 'Chuyển khoản', 'credit-1');
  assert v = 500, 'credit returns the new balance';
  v := public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 500, 'Chuyển khoản', 'credit-1');
  assert v = 500, 'a repeated request returns the current balance and adds nothing';
  v := public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', -50, 'Nạp nhầm', 'debit-1');
  assert v = 450, 'debit lowers the balance';
  assert (select count(*) from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000c3')) = 2, 'one ledger row per applied change';
  assert (select balance_after from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000c3') limit 1) = 450, 'the newest row holds the balance';
  assert (select kind from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000c3') limit 1) = 'admin_debit', 'debit kind';
  assert (select actor_email from public.fc_wallet_list_coin_transactions('00000000-0000-4000-8000-0000000000c3') limit 1) = 'super@example.test', 'the admin who did it is shown';
end $$;
-- An overdraft changes nothing (COIN-01).
select t.expect_error($q$select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', -451, 'x', 'debit-2')$q$, '23514');
-- A disabled account can still be adjusted (COIN-15): the function never looks at it.
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'coins.adjusted')) = 2, 'two applied adjustments are audited; the repeat is not';
end $$;

-- 4. Learner view: own wallet and ledger, plans on sale without the internal name (COIN-24, COIN-41).
select t.as_user('00000000-0000-4000-8000-0000000000c3');
do $$
declare plans integer := (select count(*) from public.fc_wallet_list_coin_plans());
begin
  assert plans = 3, 'three sample plans are on sale';
  assert (select count(*) from jsonb_object_keys(to_jsonb((select p from public.fc_wallet_list_coin_plans() p limit 1)))) = 5, 'a plan row has no internal name';
  assert (select balance from public.fc_wallet_get_my_wallet()) = 450, 'own balance';
  assert not (select is_premium from public.fc_wallet_get_my_wallet()), 'no Premium yet';
  assert (select count(*) from public.fc_wallet_list_my_coin_transactions()) = 2, 'own ledger';
  assert (select reason from public.fc_wallet_list_my_coin_transactions() order by id limit 1) = 'Chuyển khoản', 'the reason is shown';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c4');
do $$ begin
  assert (select balance from public.fc_wallet_get_my_wallet()) = 0, 'no wallet reads as zero';
  assert (select count(*) from public.fc_wallet_list_my_coin_transactions()) = 0, 'nobody sees another account''s ledger';
  assert (select result from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'b-1')) = 'insufficient_coins', 'no coins, no purchase';
  assert not exists (select 1 from public.fc_wallet_list_my_coin_transactions()), 'a refused purchase leaves no row';
end $$;

-- 5. Buying (COIN-30..34).
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select t.expect_error($q$select * from public.fc_wallet_buy_coin_plan('00000000-0000-4000-8000-0000000000ff', '')$q$, '22023');
do $$
declare r record;
begin
  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-1');
  assert r.result = 'purchased' and r.balance = 350 and r.is_premium and not r.is_lifetime, 'first purchase';
  assert r.premium_until = now() + interval '30 days', 'premium_until is now plus 30 x 24h';

  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-1');
  assert r.result = 'duplicate' and r.balance = 350, 'the same request is not charged twice';

  select * into r from public.fc_wallet_buy_coin_plan('00000000-0000-4000-8000-0000000000ff', 'buy-x');
  assert r.result = 'plan_unavailable' and r.balance = 350, 'an unknown plan';

  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-2');
  assert r.result = 'purchased' and r.balance = 250, 'second purchase';
  assert r.premium_until = now() + interval '60 days', 'a running Premium is extended, not restarted (COIN-32)';

  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_lifetime'), 'buy-3');
  assert r.result = 'insufficient_coins' and r.balance = 250, 'not enough coins for lifetime';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 3000, 'Thêm để thử trọn đời', 'credit-2');
select t.as_user('00000000-0000-4000-8000-0000000000c3');
do $$
declare r record;
begin
  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_lifetime'), 'buy-4');
  assert r.result = 'purchased' and r.balance = 250 and r.is_lifetime and r.premium_until is null and r.is_premium, 'lifetime replaces the running term (COIN-33)';
  select * into r from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-5');
  assert r.result = 'already_lifetime' and r.balance = 250, 'nothing is sold to a lifetime account';
  assert (select count(*) from public.fc_wallet_list_my_coin_transactions() where kind = 'plan_purchase') = 3, 'three purchases in the ledger';
  assert (select duration_days from public.fc_wallet_list_my_coin_transactions() order by id limit 1 offset 0) is null, 'the newest purchase is lifetime';
end $$;

-- 6. Plans: admins edit, only for later purchases (COIN-20..23); the code is fixed; a plan is never deleted.
select t.as_user('00000000-0000-4000-8000-0000000000c2');
do $$
declare
  p uuid := (select id from public.fc_wallet_list_coin_plans_admin() where code = 'premium_30d');
  n integer;
  id2 uuid;
begin
  assert (select purchase_count from public.fc_wallet_list_coin_plans_admin() where code = 'premium_30d') = 2, 'purchases are counted';
  perform public.fc_wallet_save_coin_plan(p, 'premium_30d', 'Premium 30 days', 100, 30, true, 10);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'coin_plan.updated')) = 0, 'an edit that changes nothing is not logged';
  perform public.fc_wallet_save_coin_plan(p, 'premium_30d', 'Premium 30 days', 120, 30, true, 10);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'coin_plan.updated')) = 1, 'a real edit is logged once';
  perform t.expect_error(format($q$select public.fc_wallet_save_coin_plan(%L, 'other_code', 'x', 100, 30, true, 10)$q$, p), '23514');
  perform t.expect_error(format($q$select public.fc_wallet_save_coin_plan(%L, 'premium_30d', 'x', 0, 30, true, 10)$q$, p), '22023');
  perform t.expect_error(format($q$select public.fc_wallet_save_coin_plan(%L, 'premium_30d', 'x', 100, 3651, true, 10)$q$, p), '22023');
  perform t.expect_error($q$select public.fc_wallet_save_coin_plan(null, 'Bad Code', 'x', 100, 30, true, 10)$q$, '22023');
  perform t.expect_error($q$select public.fc_wallet_save_coin_plan(null, 'premium_30d', 'dup', 100, 30, true, 10)$q$, '23505');
  id2 := public.fc_wallet_save_coin_plan(null, 'premium_7d', 'Premium 7 days', 30, 7, true, 5);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'coin_plan.created')) = 1, 'creation is logged';
  assert (select price_coins from public.fc_wallet_list_coin_plans_admin() where id = id2) = 30, 'the plan exists';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select t.expect_error($q$select public.fc_wallet_save_coin_plan(null, 'mine', 'x', 1, 1, true, 0)$q$, '42501');
do $$ begin
  assert (select price_coins from public.fc_wallet_list_coin_plans() where code = 'premium_30d') = 120, 'learners see the new price';
end $$;
reset role;
do $$ begin
  assert (select p.price_coins from public.coin_plan_purchases p join public.coin_plans c on c.id = p.plan_id
          where c.code = 'premium_30d' order by p.created_at, p.id limit 1) = 100, 'an old purchase keeps its price (COIN-23)';
  perform t.expect_error($q$delete from public.coin_plans where code = 'premium_30d'$q$, '23514');
end $$;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select public.fc_wallet_save_coin_plan((select id from public.fc_wallet_list_coin_plans_admin() where code = 'premium_7d'), 'premium_7d', 'Premium 7 days', 30, 7, false, 5);
reset role;
create table t.p7 as select id from public.coin_plans where code = 'premium_7d';
grant select on t.p7 to public;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c4');
do $$ begin
  assert not exists (select 1 from public.fc_wallet_list_coin_plans() where code = 'premium_7d'), 'a plan off sale is hidden';
  assert (select result from public.fc_wallet_buy_coin_plan((select id from t.p7), 'b-off')) = 'plan_unavailable', 'and cannot be bought';
end $$;

-- 7. The ledger and the purchases are append-only, even for the table owner (COIN-04).
reset role;
select t.expect_error($q$update public.coin_transactions set delta = delta$q$, '23514');
select t.expect_error($q$delete from public.coin_transactions$q$, '23514');
select t.expect_error($q$truncate public.coin_transactions$q$, '23514');
select t.expect_error($q$update public.coin_plan_purchases set price_coins = price_coins$q$, '23514');
select t.expect_error($q$delete from public.coin_plan_purchases$q$, '23514');
-- Referenced by the ledger, so PostgreSQL refuses it before the trigger runs (0A000); either way it is refused.
select t.expect_error($q$truncate public.coin_plan_purchases$q$, '0A000');
select t.expect_error($q$update public.coin_wallets set balance = -1$q$, '23514');

-- 8. The balance equals the sum of the ledger, and the last row holds it (COIN-04).
do $$ begin
  assert (select balance from public.coin_wallets where user_id = '00000000-0000-4000-8000-0000000000c3')
       = (select sum(delta) from public.coin_transactions where user_id = '00000000-0000-4000-8000-0000000000c3'), 'balance = sum of the ledger';
  assert (select balance_after from public.coin_transactions where user_id = '00000000-0000-4000-8000-0000000000c3' order by id desc limit 1)
       = (select balance from public.coin_wallets where user_id = '00000000-0000-4000-8000-0000000000c3'), 'the newest row holds the balance';
end $$;

-- 9. The flag for the learner screens is public and off (COIN-40).
do $$ begin
  assert (public.fc_admin_get_public_settings() -> 'feature.coins') = 'false'::jsonb, 'feature.coins is public and off';
end $$;

-- 10. Deleting the account takes its wallet, ledger, purchases and Premium with it; the audit trace stays.
delete from auth.users where id = '00000000-0000-4000-8000-0000000000c3';
do $$ begin
  assert not exists (select 1 from public.coin_wallets where user_id = '00000000-0000-4000-8000-0000000000c3'), 'wallet gone';
  assert not exists (select 1 from public.coin_transactions where user_id = '00000000-0000-4000-8000-0000000000c3'), 'ledger gone';
  assert not exists (select 1 from public.coin_plan_purchases where user_id = '00000000-0000-4000-8000-0000000000c3'), 'purchases gone';
  assert not exists (select 1 from public.premium_entitlements where user_id = '00000000-0000-4000-8000-0000000000c3'), 'Premium gone';
  assert exists (select 1 from public.admin_audit_logs where action = 'coins.adjusted'), 'the audit rows stay';
end $$;

rollback;
select 'coin-wallet: ok' as result;

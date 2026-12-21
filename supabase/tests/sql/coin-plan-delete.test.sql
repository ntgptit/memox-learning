-- Admin deletes a Premium plan that nobody bought (docs/product/features/coins.md COIN-22), run by scripts/test-db.sh.
--   ...e1 admin   ...e2 learner (buys one plan)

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
  ('00000000-0000-4000-8000-0000000000e0', 'super@example.test'),
  ('00000000-0000-4000-8000-0000000000e1', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000e2', 'buyer@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000e1', 'admin');
create table t.plans (code text primary key, id uuid);
grant all on table t.plans to public;

set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
insert into t.plans
select 'unsold', public.fc_wallet_save_coin_plan(null, 'p2_unsold', 'Tạo nhầm', 10, 7, true, 90)
union all select 'sold', public.fc_wallet_save_coin_plan(null, 'p2_sold', 'Đã bán', 10, 7, true, 91);

select t.as_user('00000000-0000-4000-8000-0000000000e0');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000e2', 100, 'Chuyển khoản', 'c-1');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
do $$ begin
  assert (select result from public.fc_wallet_buy_coin_plan((select id from t.plans where code = 'sold'), 'b-1')) = 'purchased', 'bought';
end $$;

-- 1. Only an admin deletes.
select t.expect_error($q$select public.fc_wallet_delete_coin_plan((select id from t.plans where code = 'unsold'))$q$, '42501');

-- 2. An unknown plan is refused; a plan with a purchase is never deleted (COIN-22).
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select t.expect_error($q$select public.fc_wallet_delete_coin_plan('00000000-0000-4000-8000-0000000000ff')$q$, '22023');
select t.expect_error($q$select public.fc_wallet_delete_coin_plan((select id from t.plans where code = 'sold'))$q$, '23503');
do $$ begin
  assert (select count(*) from public.fc_wallet_list_coin_plans_admin() where code = 'p2_sold') = 1, 'the sold plan stays';
end $$;

-- 3. A plan nobody bought goes, with one audit row holding what it was.
select public.fc_wallet_delete_coin_plan((select id from t.plans where code = 'unsold'));
do $$ begin
  assert (select count(*) from public.fc_wallet_list_coin_plans_admin() where code = 'p2_unsold') = 0, 'deleted';
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'coin_plan.deleted')) = 1, 'audited';
  assert (select before ->> 'code' from public.fc_admin_list_audit_logs(p_action => 'coin_plan.deleted')) = 'p2_unsold', 'snapshot of the plan';
  assert (select after from public.fc_admin_list_audit_logs(p_action => 'coin_plan.deleted')) is null, 'nothing after';
end $$;
select t.expect_error($q$select public.fc_wallet_delete_coin_plan((select id from t.plans where code = 'unsold'))$q$, '22023');

-- 4. The table guard still refuses a direct delete of a sold plan, and a code change; the function locks the row it counts.
reset role;
select t.expect_error($q$delete from public.coin_plans where code = 'p2_sold'$q$, '23514');
select t.expect_error($q$update public.coin_plans set code = 'p2_other' where code = 'p2_sold'$q$, '23514');
do $$ begin
  assert pg_get_functiondef('public.fc_wallet_delete_coin_plan(uuid)'::regprocedure) ~* 'for update', 'the plan row is locked before the purchases are counted';
end $$;

rollback;

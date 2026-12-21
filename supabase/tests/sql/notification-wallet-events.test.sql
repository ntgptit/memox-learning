-- Notifications for coins, Premium and roles (WBS-NTF-BE-012, migration 20261123100000_notification_wallet_events.sql; docs/product/features/notifications.md
-- section 4.4, AC-N07, AC-N15). Run by scripts/test-db.sh with every migration applied.
--   ...c1 super admin   ...c2 admin   ...c3 learner (buys)   ...c4 learner (Premium runs out)   ...c5 learner (lifetime)   ...c6 teacher-to-be

begin;

create schema t;
grant usage on schema t to public;
create function t.expect_count(stmt text, want bigint) returns void language plpgsql as $$
declare got bigint;
begin
  execute stmt into got;
  if got is distinct from want then
    raise exception 'expected % but got % for: %', want, got, stmt;
  end if;
end;
$$;
grant execute on function t.expect_count(text, bigint) to public;
create function t.as_user(p uuid) returns void language sql as $$ select set_config('request.jwt.claim.sub', p::text, true) $$;
grant execute on function t.as_user(uuid) to public;
create function t.guard_payload() returns trigger language plpgsql as $g$
begin
  if new.payload::text ~ '@' or new.payload ?| array['email', 'phone', 'score', 'total_score', 'level', 'answer', 'answers', 'reason'] then
    raise exception 'personal data in a notification payload: %', new.payload;
  end if;
  return new;
end;
$g$;
create trigger notifications_guard_payload before insert or update on public.notifications for each row execute function t.guard_payload();

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-0000000000c1', 'super@example.test'), ('00000000-0000-4000-8000-0000000000c2', 'admin@example.test'),
  ('00000000-0000-4000-8000-0000000000c3', 'buyer@example.test'), ('00000000-0000-4000-8000-0000000000c4', 'ends@example.test'),
  ('00000000-0000-4000-8000-0000000000c5', 'life@example.test'), ('00000000-0000-4000-8000-0000000000c6', 'teach@example.test');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c2', 'admin');
-- Roles written straight in SQL tell nobody.
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

-- 1. A super admin credits and debits coins: the person is told with the amount, not the reason.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 500, 'thưởng kết quả tốt', 'r1');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', -20, 'sửa nhầm', 'r2');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c3', 500, 'thưởng kết quả tốt', 'r1');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.adjusted' and recipient_id = '00000000-0000-4000-8000-0000000000c3'
  and category = 'wallet' and not counts_badge and payload ->> 'change' = 'credit' and (payload ->> 'amount')::int = 500$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.adjusted' and payload ->> 'change' = 'debit' and (payload ->> 'amount')::int = 20$q$, 1);
-- The same request id applied twice writes one ledger row, so one notification.
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.adjusted'$q$, 2);

-- 2. A purchase tells the buyer how long it runs; a lifetime plan says so.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c3');
select public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'buy-1');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.plan_bought' and (payload ->> 'days')::int = 30 and payload ->> 'lifetime' = 'no'$q$, 1);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c1');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000c5', 100000, 'quà', 'r3');
select t.as_user('00000000-0000-4000-8000-0000000000c5');
select public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_lifetime'), 'buy-2');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.plan_bought' and recipient_id = '00000000-0000-4000-8000-0000000000c5' and payload ->> 'lifetime' = 'yes'$q$, 1);
-- A refused purchase (not enough coins) says nothing.
delete from public.notifications;
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c4');
select * from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'broke-1');
reset role;
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

-- 3. Premium running out (AC-N15): 'soon' within the window, 'ended' after it, once each; a lifetime one never; a renewal ends the notices.
-- c3 bought 30 days (so runs 30 days from now) and c5 bought a lifetime plan above; c4 gets an entitlement that ends in two days.
insert into public.premium_entitlements (user_id, premium_until, is_lifetime) values ('00000000-0000-4000-8000-0000000000c4', now() + interval '2 days', false);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.premium_expiring' and recipient_id = '00000000-0000-4000-8000-0000000000c4'
  and payload ->> 'phase' = 'soon' and counts_badge and ref_kind is null$q$, 1);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 0);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '1 day')$q$, 0);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '3 days')$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where kind = 'wallet.premium_expiring' and payload ->> 'phase' = 'ended'$q$, 1);
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '3 days')$q$, 0);
-- c3's Premium (30 days) is outside the window until 27 days pass; c5's lifetime one never ends.
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '27 days')$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c3' and kind = 'wallet.premium_expiring' and payload ->> 'phase' = 'soon'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c5' and kind = 'wallet.premium_expiring'$q$, 0);
-- A renewal is a new cycle: c4 extends, and the new end is announced when it comes near (the key carries the end time).
delete from public.notifications;
update public.premium_entitlements set premium_until = now() + interval '40 days' where user_id = '00000000-0000-4000-8000-0000000000c4';
select t.expect_count($q$select public.fc_notifications_emit_due_notifications(now() + interval '39 days')$q$, 1);
-- The window is a setting: 0 days notifies nobody.
delete from public.notifications;
update public.app_settings set value = '0' where key = 'notifications.premium_days';
update public.premium_entitlements set premium_until = now() + interval '1 day' where user_id = '00000000-0000-4000-8000-0000000000c3';
select t.expect_count($q$select public.fc_notifications_emit_due_notifications()$q$, 0);
update public.app_settings set value = '3' where key = 'notifications.premium_days';

-- 4. A role given or withdrawn by an admin tells the person (mandatory, even when they switched the group off); doing it to yourself does not.
delete from public.notifications;
insert into public.user_preferences (id, owner_id, key, value) values (gen_random_uuid(), '00000000-0000-4000-8000-0000000000c6', 'notifications.categories', '{"wallet": false}');
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000c6', 'teacher');
select public.fc_accounts_grant_role('00000000-0000-4000-8000-0000000000c6', 'teacher');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'account.role_changed' and recipient_id = '00000000-0000-4000-8000-0000000000c6'
  and payload ->> 'role' = 'teacher' and payload ->> 'change' = 'granted' and counts_badge$q$, 1);
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000c2');
select public.fc_accounts_revoke_role('00000000-0000-4000-8000-0000000000c6', 'teacher');
reset role;
select t.expect_count($q$select count(*) from public.notifications where kind = 'account.role_changed' and payload ->> 'change' = 'revoked'$q$, 1);
select t.expect_count($q$select count(*) from public.notifications where recipient_id = '00000000-0000-4000-8000-0000000000c2'$q$, 0);
-- Deleting the account takes its roles with it and tells nobody (and does not fail).
insert into public.user_roles (user_id, role_code) values ('00000000-0000-4000-8000-0000000000c6', 'editor');
delete from public.notifications;
delete from auth.users where id = '00000000-0000-4000-8000-0000000000c6';
select t.expect_count($q$select count(*) from public.notifications$q$, 0);

rollback;

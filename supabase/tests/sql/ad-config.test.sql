-- Server-side rules of the ad configuration (WBS 12.5, docs/product/features/ads.md ADV-01..ADV-22), run by scripts/test-db.sh.
--   ...e1 super admin   ...e2 admin   ...e3 learner   ...e4 learner with Premium   ...e5 brand-new learner   ...e6 editor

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

insert into auth.users (id, email, created_at) values
  ('00000000-0000-4000-8000-0000000000e1', 'super@example.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000000e2', 'admin@example.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000000e3', 'learner@example.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000000e4', 'premium@example.test', now() - interval '30 days'),
  ('00000000-0000-4000-8000-0000000000e5', 'new@example.test', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-0000000000e6', 'editor@example.test', now() - interval '30 days');
select public.fc_accounts_grant_super_admin('super@example.test');
insert into public.user_roles (user_id, role_code) values
  ('00000000-0000-4000-8000-0000000000e2', 'admin'),
  ('00000000-0000-4000-8000-0000000000e6', 'editor');

-- 1. No client touches a table; only admins read the config; only a super admin changes units and accounts.
set local role authenticated;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
select t.expect_error($q$select * from public.ad_placements$q$, '42501');
select t.expect_error($q$select * from public.ad_units$q$, '42501');
select t.expect_error($q$select * from public.ad_accounts$q$, '42501');
select t.expect_error($q$select public.fc_ads_list_ad_config()$q$, '42501');
select t.expect_error($q$select public.fc_ads_save_ad_placement('home.banner', true, null, null)$q$, '42501');
select t.expect_error($q$select public.fc_ads_save_ad_unit('home.banner', 'web', 'ca-pub-1/2')$q$, '42501');
select t.expect_error($q$select public.fc_ads_get_ad_config('smart-tv')$q$, '22023');
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select t.expect_error($q$select public.fc_ads_save_ad_unit('home.banner', 'web', 'ca-pub-1/2')$q$, '42501');
select t.expect_error($q$select public.fc_ads_save_ad_account('web', 'ca-pub-1')$q$, '42501');

-- 2. The seed: ten placements, all off, no units; every ads.* setting is internal.
do $$
declare c jsonb := public.fc_ads_list_ad_config();
begin
  assert jsonb_array_length(c -> 'placements') = 10, 'ten placements (ADV-01)';
  assert not exists (select 1 from jsonb_array_elements(c -> 'placements') p where (p ->> 'enabled')::boolean), 'all start off';
  assert not exists (select 1 from jsonb_array_elements(c -> 'placements') p where p -> 'units' <> '{}'::jsonb), 'no unit ids yet';
  assert (select count(*) from public.fc_admin_list_settings() where key like 'ads.%') = 8, 'eight ads settings';
  assert not exists (select 1 from public.fc_admin_list_settings() where key like 'ads.%' and is_public), 'ads settings are internal';
  assert not (public.fc_admin_get_public_settings() ? 'ads.enabled'), 'a learner cannot read them through public settings';
end $$;

-- 3. An admin sets placements; a no-op leaves no trace; bad input is refused (ADV-11, ADV-14).
do $$ begin
  perform public.fc_ads_save_ad_placement('home.banner', true, null, null);
  perform public.fc_ads_save_ad_placement('home.banner', true, null, null);
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'ads.placement_changed')) = 1, 'one audit row, none for the repeat';
  perform t.expect_error($q$select public.fc_ads_save_ad_placement('home.banner', true, now(), now() - interval '1 day')$q$, '22023');
  perform t.expect_error($q$select public.fc_ads_save_ad_placement('nowhere.banner', true, null, null)$q$, '23503');
  perform t.expect_error($q$select public.fc_ads_save_ad_placement('home.banner', null, null, null)$q$, '22023');
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin
  perform t.expect_error($q$select public.fc_ads_save_ad_unit('home.banner', 'web', 'bad id with spaces')$q$, '22023');
  perform t.expect_error($q$select public.fc_ads_save_ad_unit('home.banner', 'tv', 'ca-pub-1/2')$q$, '22023');
  perform t.expect_error($q$select public.fc_ads_save_ad_unit('nowhere.banner', 'web', 'ca-pub-1/2')$q$, '23503');
  perform public.fc_ads_save_ad_account('web', 'ca-pub-1234567890');
  perform public.fc_ads_save_ad_unit('home.banner', 'web', 'ca-pub-1234567890/111');
  perform public.fc_ads_save_ad_unit('home.banner', 'web', 'ca-pub-1234567890/111');
  perform public.fc_ads_save_ad_unit('home.interstitial', 'android', 'ca-app-pub-1/222');
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'ads.unit_changed')) = 3, 'account + two units, the repeat leaves none';
  assert (public.fc_ads_list_ad_config() -> 'accounts' ->> 'web') = 'ca-pub-1234567890', 'the account is listed';
end $$;

-- 4. get_ad_config: nothing while the master switch is off, however the placements are set (ADV-10 point 2).
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare c jsonb := public.fc_ads_get_ad_config('web');
begin
  assert not (c ->> 'enabled')::boolean, 'master switch off';
  assert c -> 'placements' = '[]'::jsonb, 'no placement while off';
  assert (c ->> 'non_personalized_only')::boolean, 'non-personalized by default (ADV-22)';
  assert (c -> 'interstitial' ->> 'min_minutes')::int = 10 and (c -> 'interstitial' ->> 'daily_limit')::int = 5 and (c -> 'interstitial' ->> 'after_sessions')::int = 1, 'frequency defaults (ADV-12)';
  assert (c -> 'reward' ->> 'coins')::int = 5 and (c -> 'reward' ->> 'daily_limit')::int = 5, 'reward defaults (COIN-50, COIN-51)';
  assert c ->> 'account_id' = 'ca-pub-1234567890', 'the web account id';
end $$;

-- 5. Switch on: a learner gets the placements that are on, in schedule and have a unit for the platform.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_admin_set_setting('ads.enabled', 'true');
select public.fc_ads_save_ad_placement('home.interstitial', true, null, null);
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$
declare c jsonb := public.fc_ads_get_ad_config('web');
begin
  assert (c ->> 'enabled')::boolean and (c ->> 'audience')::boolean, 'a long-standing learner is in the audience';
  assert jsonb_array_length(c -> 'placements') = 1 and c -> 'placements' -> 0 ->> 'code' = 'home.banner', 'only the banner has a web unit';
  assert c -> 'placements' -> 0 ->> 'unit_id' = 'ca-pub-1234567890/111' and c -> 'placements' -> 0 ->> 'kind' = 'banner', 'unit id and kind';
  assert public.fc_ads_get_ad_config('android') -> 'placements' -> 0 ->> 'code' = 'home.interstitial', 'the Android unit is for Android only';
  assert jsonb_array_length(public.fc_ads_get_ad_config('ios') -> 'placements') = 0, 'no iOS unit, no iOS ad (ADV-10 point 8)';
end $$;

-- 6. Schedule (ADV-11): not yet started and already ended both hide the placement.
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_ads_save_ad_placement('home.banner', true, now() + interval '1 day', null);
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert jsonb_array_length(public.fc_ads_get_ad_config('web') -> 'placements') = 0, 'not started'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_ads_save_ad_placement('home.banner', true, now() - interval '2 days', now() - interval '1 day');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert jsonb_array_length(public.fc_ads_get_ad_config('web') -> 'placements') = 0, 'ended'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_ads_save_ad_placement('home.banner', true, now() - interval '1 day', now() + interval '1 day');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert jsonb_array_length(public.fc_ads_get_ad_config('web') -> 'placements') = 1, 'inside the schedule'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_ads_save_ad_placement('home.banner', false, null, null);
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert jsonb_array_length(public.fc_ads_get_ad_config('web') -> 'placements') = 0, 'switched off'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_ads_save_ad_placement('home.banner', true, null, null);

-- 7. Who never sees ads (ADV-20, ADV-21): staff, a new account in its grace period, Premium, and Premium bought just now.
do $$ begin
  assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean and public.fc_ads_get_ad_config('web') -> 'placements' = '[]'::jsonb, 'an admin account';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e1');
do $$ begin assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'a super admin'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e6');
do $$ begin assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'an editor'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e5');
do $$ begin assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean and public.fc_ads_get_ad_config('web') -> 'placements' = '[]'::jsonb, 'a one-hour-old account is in its 24 h grace'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_admin_set_setting('ads.new_account_grace_hours', '0');
select t.as_user('00000000-0000-4000-8000-0000000000e5');
do $$ begin assert (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'no grace, the new account is in'; end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_admin_set_setting('ads.new_account_grace_hours', '24');
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_wallet_adjust_coins('00000000-0000-4000-8000-0000000000e4', 200, 'Thử Premium', 'ad-test-1');
select t.as_user('00000000-0000-4000-8000-0000000000e4');
do $$ begin
  assert (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean, 'before buying, the learner sees ads';
  assert (select result from public.fc_wallet_buy_coin_plan((select id from public.fc_wallet_list_coin_plans() where code = 'premium_30d'), 'ad-buy-1')) = 'purchased', 'bought Premium';
  assert not (public.fc_ads_get_ad_config('web') ->> 'audience')::boolean and public.fc_ads_get_ad_config('web') -> 'placements' = '[]'::jsonb, 'Premium turns ads off at the next read';
end $$;

-- 8. The settings are the ones in the config (a changed value shows at the next read).
select t.as_user('00000000-0000-4000-8000-0000000000e2');
select public.fc_admin_set_setting('ads.interstitial_min_minutes', '20');
select public.fc_admin_set_setting('ads.non_personalized_only', 'false');
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin
  assert (public.fc_ads_get_ad_config('web') -> 'interstitial' ->> 'min_minutes')::int = 20, 'new frequency';
  assert not (public.fc_ads_get_ad_config('web') ->> 'non_personalized_only')::boolean, 'new personalization flag';
end $$;

-- 9. Clearing a unit removes it (null or empty).
select t.as_user('00000000-0000-4000-8000-0000000000e1');
select public.fc_ads_save_ad_unit('home.banner', 'web', null);
select public.fc_ads_save_ad_unit('home.banner', 'web', '');
select public.fc_ads_save_ad_account('web', null);
do $$ begin
  assert (select count(*) from public.fc_admin_list_audit_logs(p_action => 'ads.unit_changed')) = 5, 'clearing the unit and the account are audited once each';
  assert (public.fc_ads_list_ad_config() -> 'accounts') = '{}'::jsonb, 'the account is gone';
end $$;
select t.as_user('00000000-0000-4000-8000-0000000000e3');
do $$ begin assert jsonb_array_length(public.fc_ads_get_ad_config('web') -> 'placements') = 0, 'no unit, no ad'; end $$;

rollback;
select 'ad-config: ok' as result;

-- Q4 (design section 12): no ads for an account holding any admin permission, custom roles included, in place of the list of role names.
-- teach.personal is not an admin permission, so teachers still see ads.
-- Rollback plan: re-run the body of fc_ads_get_ad_config in 20261120101900_create_ads_functions.sql.

CREATE OR REPLACE FUNCTION public.fc_ads_get_ad_config(p_platform text) RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
declare
  v_user uuid := (select auth.uid());
  v_enabled boolean;
  v_audience boolean;
  v_grace numeric := greatest(public.fc_ads_get_setting_number('ads.new_account_grace_hours', 24), 0);
  v_placements jsonb := '[]'::jsonb;
begin
  if v_user is null then
    raise exception 'sign-in required' using errcode = '42501';
  end if;
  if p_platform is null or p_platform not in ('web', 'android', 'ios') then
    raise exception 'the platform is web, android or ios' using errcode = '22023';
  end if;

  select coalesce((select s.value = 'true'::jsonb from public.app_settings s where s.key = 'ads.enabled'), false) into v_enabled;

  v_audience :=
    not (select p.is_premium from public.fc_wallet_get_premium_state(v_user) p)
    and not exists (
      select 1
      from public.user_roles r
      join public.role_permissions rp on rp.role_code = r.role_code
      where r.user_id = v_user and rp.permission_code <> 'teach.personal'
    )
    and exists (select 1 from auth.users u where u.id = v_user and u.created_at + make_interval(secs => v_grace * 3600) <= now());

  if v_enabled and v_audience then
    select coalesce(jsonb_agg(jsonb_build_object('code', a.code, 'kind', a.kind, 'unit_id', a.unit_id) order by a.code), '[]'::jsonb)
    into v_placements
    from (
      select pl.code, pl.kind, u.unit_id
      from public.ad_placements pl
      join public.ad_units u on u.placement_code = pl.code and u.platform = p_platform
      where pl.enabled
        and (pl.starts_at is null or pl.starts_at <= now())
        and (pl.ends_at is null or pl.ends_at > now())
    ) a;
  end if;

  return jsonb_build_object(
    'enabled', v_enabled,
    'audience', v_audience,
    'non_personalized_only', coalesce((select s.value = 'true'::jsonb from public.app_settings s where s.key = 'ads.non_personalized_only'), true),
    'account_id', (select a.account_id from public.ad_accounts a where a.platform = p_platform),
    'interstitial', jsonb_build_object(
      'min_minutes', greatest(public.fc_ads_get_setting_number('ads.interstitial_min_minutes', 10), 1),
      'daily_limit', greatest(public.fc_ads_get_setting_number('ads.interstitial_daily_limit', 5), 0),
      'after_sessions', greatest(public.fc_ads_get_setting_number('ads.interstitial_after_sessions', 1), 0)
    ),
    'reward', jsonb_build_object(
      'coins', greatest(public.fc_ads_get_setting_number('ads.reward_coins', 5), 0),
      'daily_limit', greatest(public.fc_ads_get_setting_number('ads.reward_daily_limit', 5), 0)
    ),
    'placements', v_placements
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ads_get_ad_config(p_platform text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_get_ad_config(p_platform text) TO authenticated;

comment on function public.fc_ads_get_ad_config(p_platform text) is '
domain: ads
primary_entity: ad_config
purpose: Get ad config; no ads for an account holding any admin permission (all but teach.personal, P5 5c Q4)
reads: app_settings, user_roles, role_permissions, auth.users, ad_placements, ad_units, ad_accounts
writes: none
access: authenticated
sync_impact: none
';

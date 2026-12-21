CREATE OR REPLACE FUNCTION public.fc_ads_list_ad_config() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
begin
  if not (select public.fc_accounts_check_permission('ads.manage')) then
    raise exception 'admin role required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'placements', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'code', pl.code, 'kind', pl.kind, 'enabled', pl.enabled, 'starts_at', pl.starts_at, 'ends_at', pl.ends_at,
        'units', (select coalesce(jsonb_object_agg(u.platform, u.unit_id), '{}'::jsonb) from public.ad_units u where u.placement_code = pl.code)
      ) order by pl.code), '[]'::jsonb)
      from public.ad_placements pl
    ),
    'accounts', (select coalesce(jsonb_object_agg(a.platform, a.account_id), '{}'::jsonb) from public.ad_accounts a)
  );
end;
$$;

REVOKE ALL ON FUNCTION public.fc_ads_list_ad_config() FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_list_ad_config() TO authenticated;

comment on function public.fc_ads_list_ad_config() is '
domain: ads
primary_entity: ad_config
purpose: List ad config
reads: ad_units, ad_placements, ad_accounts
writes: none
access: authenticated
sync_impact: none
';

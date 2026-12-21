CREATE OR REPLACE FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $_$
declare
  v_id text := nullif(btrim(coalesce(p_unit_id, '')), '');
  v_old text;
begin
  if not (select public.fc_accounts_check_permission('ads.accounts.manage')) then
    raise exception 'super admin role required' using errcode = '42501';
  end if;
  if p_platform is null or p_platform not in ('web', 'android', 'ios') then
    raise exception 'the platform is web, android or ios' using errcode = '22023';
  end if;
  if v_id is not null and (char_length(v_id) > 128 or v_id !~ '^[A-Za-z0-9_/~:.-]+$') then
    raise exception 'the unit id has characters an ad unit id never has' using errcode = '22023';
  end if;
  if not exists (select 1 from public.ad_placements where code = p_placement) then
    raise exception 'unknown placement %', p_placement using errcode = '23503';
  end if;
  select u.unit_id into v_old from public.ad_units u where u.placement_code = p_placement and u.platform = p_platform for update;
  if v_old is not distinct from v_id then
    return;
  end if;
  if v_id is null then
    delete from public.ad_units where placement_code = p_placement and platform = p_platform;
  else
    insert into public.ad_units (placement_code, platform, unit_id, updated_by)
    values (p_placement, p_platform, v_id, (select auth.uid()))
    on conflict (placement_code, platform) do update set unit_id = excluded.unit_id, updated_at = now(), updated_by = excluded.updated_by;
  end if;
  perform public.fc_admin_write_audit(
    'ads.unit_changed', 'ad_unit', p_placement || ':' || p_platform,
    jsonb_build_object('unit_id', v_old), jsonb_build_object('unit_id', v_id)
  );
end;
$_$;

REVOKE ALL ON FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) FROM PUBLIC, anon, authenticated;
GRANT ALL ON FUNCTION public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) TO authenticated;

comment on function public.fc_ads_save_ad_unit(p_placement text, p_platform text, p_unit_id text) is '
domain: ads
primary_entity: ad_unit
purpose: Save ad unit
reads: ad_placements, ad_units
writes: ad_units
access: authenticated
sync_impact: none
';
